# GGB Builder

A mobile-first web app for creating recipe files for the **GGB Vegan Meal Prep** cookbook project. Paste rough notes, get a finished recipe markdown file committed directly to the GGB-pipeline GitHub repo.

---

## What it does

1. You paste a rough recipe draft on your phone (mixed language, informal notes)
2. A Cloudflare Workers AI model rewrites it into the GGB `.md` format
3. You review and edit the generated markdown in a split-view editor
4. You upload a hero photo and step photos — the browser composes the step grid automatically
5. Everything is committed to the `GGB-pipeline` GitHub repo in one atomic commit

---

## Architecture

```
Phone browser
    │
    ▼
Cloudflare Worker  (ggb-builder)
    ├── serves the single-page frontend
    ├── API router (/api/*)
    └── R2 upload proxy (/r2/upload/*)
         │
         ▼
Cloudflare Workflow  (RecipeWorkflow)
    ├── step: load system prompt from KV
    ├── step: Workers AI rewrite  (@cf/openai/gpt-oss-20b)
    ├── step: save generated MD to R2 + KV state
    ├── waitForEvent: md-approved  ← human gate (review screen)
    ├── step: save approved MD to R2 + KV state
    ├── waitForEvent: images-ready  ← human gate (image upload screen)
    ├── step: get GitHub HEAD + base tree SHA
    ├── step: create blob — recipe.md
    ├── step: create blob — hero.jpg
    ├── step: create blob — steps_grid.jpg
    ├── step: create blob — step_01.jpg … step_N.jpg  (one step per blob)
    ├── step: create tree → commit → update HEAD ref
    └── step: delete all R2 objects for this slug (MD + images)
         │
         ▼
GitHub repo: GGB-pipeline
    text/en/recipes/{slug}.md
    images/{slug}/hero.jpg
    images/{slug}/steps_grid.jpg
    images/{slug}/step_01.jpg …
```

### Cloudflare services used

| Service | Purpose |
|---|---|
| **Workers** | Frontend serving, API routing, R2 upload proxy |
| **Workflows** | Durable multi-step pipeline with human-in-the-loop `waitForEvent` gates |
| **Workers AI** | LLM rewrite of draft notes → finished recipe markdown |
| **R2** | Temporary image staging during the workflow — deleted after commit |
| **KV** | Workflow state cache for frontend polling + system prompt storage |

### Image processing

All image processing happens in the browser (no server-side image library):
- **Hero crop**: Canvas API center-crops the uploaded image to 16:9
- **Step grid**: Canvas API center-crops each step photo to square, tiles them into a 4×N grid, exports as JPEG — same logic as the `make_grid.py` script in the pipeline

---

## Project structure

```
GGB_builder/
  src/
    index.ts          Worker entry point — request router
    workflow.ts       RecipeWorkflow class (all pipeline stages)
    github.ts         GitHub App JWT auth + Git Data API (blob/tree/commit)
    prompts.ts        LLM system prompt (runtime copy, stored in KV)
    frontend/
      html.ts         Full single-page app as a TS string (all screens + JS + CSS)
  prompts/
    system-prompt.md  Human-readable system prompt — edit this, keep prompts.ts in sync
  wrangler.toml       Cloudflare bindings (Workflow, R2, KV, AI, vars)
  package.json
  tsconfig.json
  PLAN.md             Original architecture plan and decision log
```

---

## Setup

### Prerequisites

- Cloudflare account (free tier works)
- GitHub account with the GGB-pipeline repo
- Node.js + npm

### 1. Install dependencies

```bash
npm install
```

### 2. Create Cloudflare resources

```bash
# Log in
npx wrangler login

# KV namespace — copy the ID into wrangler.toml
npx wrangler kv namespace create ggb-builder-kv

# R2 bucket
npx wrangler r2 bucket create ggb-builder
```

Update `wrangler.toml`:
- `kv_namespaces[0].id` → paste the KV namespace ID
- `GITHUB_REPO_OWNER` → your GitHub username

### 3. Create a GitHub App

1. Go to github.com/settings/apps → **New GitHub App**
2. Name: `ggb-builder` (or anything)
3. Homepage URL: your Worker URL (or any URL)
4. **Webhook**: uncheck Active, leave URL empty
5. **Permissions** → Repository permissions → **Contents**: Read and write
6. **Where can this be installed**: Only on this account
7. Create the app → note the **App ID**
8. Generate a private key → download the `.pem` file
9. Install the app on the GGB-pipeline repo → note the **Installation ID** from the URL

### 4. Set secrets

```bash
echo "YOUR_APP_ID" | npx wrangler secret put GITHUB_APP_ID
npx wrangler secret put GITHUB_APP_PRIVATE_KEY < /path/to/your-key.pem
echo "YOUR_INSTALLATION_ID" | npx wrangler secret put GITHUB_INSTALLATION_ID
```

### 5. Deploy

```bash
npx wrangler deploy
```

### 6. Lock down access with Cloudflare Access

The app has no built-in authentication. Protect it using **Cloudflare Zero Trust Access** (free for up to 50 users):

1. Go to [dash.cloudflare.com/one](https://dash.cloudflare.com/one) → **Access → Applications → Add an application**
2. Choose **Self-hosted**
3. **Application name**: GGB Builder
4. **Application domain**: your `*.workers.dev` hostname (e.g. `ggb-builder.your-account.workers.dev`)
5. Click Next → **Add a policy**
6. Policy name: Owner only
7. Action: Allow
8. Include rule → **Emails** → add your email address
9. Save

From now on, every visit to the Worker URL will require a one-time email verification or Google login. No code changes needed — Cloudflare handles it entirely in front of the Worker.

---

## Development

```bash
npx wrangler dev
```

Local dev uses your real Cloudflare R2 and Workflows (no local simulation). Workers AI also runs remotely. The GitHub commit is the only step that requires the secrets — everything else works without them.

---

## Updating the system prompt

The LLM system prompt lives in two places:
- `prompts/system-prompt.md` — human-readable source, edit this one
- `src/prompts.ts` — runtime copy embedded in the Worker

After editing, update `src/prompts.ts` to match and bump `SYSTEM_PROMPT_VERSION` in `src/index.ts` by 1. On next deploy, KV will be refreshed automatically on the first request.

---

## Output format

Each recipe is committed to GGB-pipeline as:

```
text/en/recipes/{slug}.md       ← recipe markdown with YAML frontmatter
images/{slug}/hero.jpg          ← 16:9 cropped hero image
images/{slug}/steps_grid.jpg    ← composed step grid
images/{slug}/step_01.jpg       ← individual step photos
images/{slug}/step_02.jpg
...
```

The recipe frontmatter uses relative image paths (`images/{slug}/hero.jpg`) compatible with the existing Pandoc pipeline in GGB-pipeline.

TODO 
- Systemprompt in one place only
- image ordering before grid making: test on phone if this is a browser function. Otherwise upload imgs one by one?
- calories api instead of model knowledge, red cabbage salad varied between 110 and 200 kcal last time.