import { RecipeWorkflow, Env } from './workflow';
import { FRONTEND_HTML } from './frontend/html';
import { SYSTEM_PROMPT } from './prompts';

export { RecipeWorkflow };
export type { Env };

// ── Request router ─────────────────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // Seed system prompt into KV on first request (cheap, idempotent)
    await seedSystemPrompt(env);

    // ── Static frontend ──────────────────────────────────────────────────────
    if (path === '/' || path === '/index.html') {
      return new Response(FRONTEND_HTML, {
        headers: { 'Content-Type': 'text/html;charset=UTF-8' },
      });
    }

    // ── R2 image proxy ───────────────────────────────────────────────────────
    if (path.startsWith('/r2/upload/') && (request.method === 'PUT' || request.method === 'POST')) {
      const key = decodeURIComponent(path.replace('/r2/upload/', ''));
      const contentType = request.headers.get('content-type') ?? 'application/octet-stream';
      await env.R2.put(key, request.body, { httpMetadata: { contentType } });
      return json({ ok: true, key });
    }

    if (path.startsWith('/r2/') && request.method === 'GET') {
      const key = decodeURIComponent(path.replace('/r2/', ''));
      const obj = await env.R2.get(key);
      if (!obj) return new Response('Not found', { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set('etag', obj.httpEtag);
      return new Response(obj.body, { headers });
    }

    // ── API routes ───────────────────────────────────────────────────────────

    if (path === '/api/start' && request.method === 'POST') {
      return handleStart(request, env);
    }

    if (path === '/api/status' && request.method === 'GET') {
      return handleStatus(url, env);
    }

    if (path === '/api/approve' && request.method === 'POST') {
      return handleApprove(request, env);
    }

    if (path === '/api/images-ready' && request.method === 'POST') {
      return handleImagesReady(request, env);
    }

    if (path === '/api/discard' && request.method === 'POST') {
      return handleDiscard(request, env);
    }

    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

// ── Handlers ───────────────────────────────────────────────────────────────────

async function handleStart(request: Request, env: Env): Promise<Response> {
  const body = await request.json() as { slug?: string; title?: string; draft?: string };
  if (!body.draft) return jsonError('draft is required', 400);

  // Derive slug from title if provided, otherwise use slug directly
  let slug = '';
  if (body.title) {
    slug = body.title
      .toLowerCase()
      .trim()
      .replace(/[äÄ]/g, 'ae').replace(/[öÖ]/g, 'oe').replace(/[üÜ]/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  } else if (body.slug) {
    slug = body.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-|-$/g, '');
  }
  if (!slug) return jsonError('title or slug is required', 400);

  const today = new Date().toISOString().split('T')[0];

  const instance = await env.RECIPE_WORKFLOW.create({
    params: { slug, draft: body.draft, today },
  });

  return json({ instanceId: instance.id, slug });
}

async function handleStatus(url: URL, env: Env): Promise<Response> {
  const instanceId = url.searchParams.get('instanceId');
  if (!instanceId) return jsonError('instanceId required', 400);

  const raw = await env.KV.get(`state:${instanceId}`);
  if (!raw) return json({ stage: 'rewriting' });
  return json(JSON.parse(raw));
}

async function handleApprove(request: Request, env: Env): Promise<Response> {
  const body = await request.json() as { instanceId?: string; editedMd?: string };
  if (!body.instanceId || !body.editedMd) {
    return jsonError('instanceId and editedMd are required', 400);
  }
  const instance = await env.RECIPE_WORKFLOW.get(body.instanceId);
  await instance.sendEvent({
    type: 'md-approved',
    payload: { approved: true, editedMd: body.editedMd },
  });
  return json({ ok: true });
}

async function handleDiscard(request: Request, env: Env): Promise<Response> {
  const body = await request.json() as { instanceId?: string };
  if (!body.instanceId) return jsonError('instanceId required', 400);
  try {
    const instance = await env.RECIPE_WORKFLOW.get(body.instanceId);
    await instance.terminate();
    await env.KV.delete(`state:${body.instanceId}`);
  } catch (e) {
    // Instance may already be gone — not an error
  }
  return json({ ok: true });
}

async function handleImagesReady(request: Request, env: Env): Promise<Response> {
  const body = await request.json() as {
    instanceId?: string;
    heroKey?: string;
    gridKey?: string;
    stepKeys?: string[];
  };
  if (!body.instanceId || !body.heroKey || !body.gridKey || !body.stepKeys) {
    return jsonError('instanceId, heroKey, gridKey, stepKeys are required', 400);
  }
  const instance = await env.RECIPE_WORKFLOW.get(body.instanceId);
  await instance.sendEvent({
    type: 'images-ready',
    payload: { heroKey: body.heroKey, gridKey: body.gridKey, stepKeys: body.stepKeys },
  });
  return json({ ok: true });
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function jsonError(message: string, status: number): Response {
  return json({ error: message }, status);
}

const SYSTEM_PROMPT_VERSION = '4';

async function seedSystemPrompt(env: Env): Promise<void> {
  const version = await env.KV.get('system-prompt-version');
  if (version !== SYSTEM_PROMPT_VERSION) {
    await env.KV.put('system-prompt', SYSTEM_PROMPT);
    await env.KV.put('system-prompt-version', SYSTEM_PROMPT_VERSION);
  }
}
