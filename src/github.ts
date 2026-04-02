/**
 * GitHub App authentication + Git Data API helpers.
 *
 * Secrets required (set via `wrangler secret put`):
 *   GITHUB_APP_ID           e.g. "123456"
 *   GITHUB_APP_PRIVATE_KEY  PEM content of the App's private key
 *   GITHUB_INSTALLATION_ID  e.g. "78901234"
 */

export interface GitHubEnv {
  GITHUB_APP_ID: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_INSTALLATION_ID: string;
  GITHUB_REPO_OWNER: string;
  GITHUB_REPO_NAME: string;
}

// ── JWT helpers ────────────────────────────────────────────────────────────────

function b64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function encodeJson(obj: unknown): string {
  return b64url(new TextEncoder().encode(JSON.stringify(obj)).buffer as ArrayBuffer);
}

async function importRsaKey(pem: string): Promise<CryptoKey> {
  const b64 = pem
    .replace(/-----BEGIN RSA PRIVATE KEY-----|-----END RSA PRIVATE KEY-----/g, '')
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----/g, '')
    .replace(/\s/g, '');
  const der = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return crypto.subtle.importKey(
    'pkcs8',
    der.buffer as ArrayBuffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

async function signJwt(payload: Record<string, unknown>, key: CryptoKey): Promise<string> {
  const header = encodeJson({ alg: 'RS256', typ: 'JWT' });
  const body = encodeJson(payload);
  const signing = new TextEncoder().encode(`${header}.${body}`);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, signing);
  return `${header}.${body}.${b64url(sig)}`;
}

async function makeJwt(appId: string, privateKeyPem: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const key = await importRsaKey(privateKeyPem);
  return signJwt({ iat: now - 60, exp: now + 600, iss: appId }, key);
}

// ── Installation access token ──────────────────────────────────────────────────

async function getInstallationToken(env: GitHubEnv): Promise<string> {
  const jwt = await makeJwt(env.GITHUB_APP_ID, env.GITHUB_APP_PRIVATE_KEY);
  const res = await fetch(
    `https://api.github.com/app/installations/${env.GITHUB_INSTALLATION_ID}/access_tokens`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwt}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ggb-builder/1.0',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub token exchange failed (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { token: string };
  return data.token;
}

function makeHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ggb-builder/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

// ── Granular Git Data API functions ───────────────────────────────────────────
// These are called from separate workflow steps so each gets its own CPU budget.

/** Get the current HEAD commit SHA and its base tree SHA. */
export async function getHeadAndTree(env: GitHubEnv): Promise<{ headSha: string; baseTreeSha: string }> {
  const token = await getInstallationToken(env);
  const base = `https://api.github.com/repos/${env.GITHUB_REPO_OWNER}/${env.GITHUB_REPO_NAME}`;
  const headers = makeHeaders(token);

  const refRes = await fetch(`${base}/git/ref/heads/main`, { headers });
  if (!refRes.ok) throw new Error(`Get ref failed (${refRes.status}): ${await refRes.text()}`);
  const refData = (await refRes.json()) as { object: { sha: string } };
  const headSha = refData.object.sha;

  const commitRes = await fetch(`${base}/git/commits/${headSha}`, { headers });
  if (!commitRes.ok) throw new Error(`Get commit failed (${commitRes.status}): ${await commitRes.text()}`);
  const commitData = (await commitRes.json()) as { tree: { sha: string } };

  return { headSha, baseTreeSha: commitData.tree.sha };
}

/** Create a single blob and return its SHA. */
export async function createBlob(
  env: GitHubEnv,
  content: string | Uint8Array,
  encoding: 'utf-8' | 'base64',
): Promise<string> {
  const token = await getInstallationToken(env);
  const base = `https://api.github.com/repos/${env.GITHUB_REPO_OWNER}/${env.GITHUB_REPO_NAME}`;
  const headers = makeHeaders(token);

  let blobContent: string;
  if (typeof content === 'string') {
    blobContent = content;
  } else {
    let bin = '';
    content.forEach(b => (bin += String.fromCharCode(b)));
    blobContent = btoa(bin);
  }

  const res = await fetch(`${base}/git/blobs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ content: blobContent, encoding }),
  });
  if (!res.ok) throw new Error(`Create blob failed (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { sha: string };
  return data.sha;
}

/** Create tree → commit → update ref. Returns the new commit SHA. */
export async function createTreeAndCommit(
  env: GitHubEnv,
  headSha: string,
  baseTreeSha: string,
  items: { path: string; sha: string }[],
  message: string,
): Promise<string> {
  const token = await getInstallationToken(env);
  const base = `https://api.github.com/repos/${env.GITHUB_REPO_OWNER}/${env.GITHUB_REPO_NAME}`;
  const headers = makeHeaders(token);

  const treeItems = items.map(f => ({ path: f.path, mode: '100644', type: 'blob', sha: f.sha }));

  const treeRes = await fetch(`${base}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeItems }),
  });
  if (!treeRes.ok) throw new Error(`Create tree failed (${treeRes.status}): ${await treeRes.text()}`);
  const treeData = (await treeRes.json()) as { sha: string };

  const commitRes = await fetch(`${base}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message, tree: treeData.sha, parents: [headSha] }),
  });
  if (!commitRes.ok) throw new Error(`Create commit failed (${commitRes.status}): ${await commitRes.text()}`);
  const commitData = (await commitRes.json()) as { sha: string };

  const updateRes = await fetch(`${base}/git/refs/heads/main`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ sha: commitData.sha }),
  });
  if (!updateRes.ok) throw new Error(`Update ref failed (${updateRes.status}): ${await updateRes.text()}`);

  return commitData.sha;
}
