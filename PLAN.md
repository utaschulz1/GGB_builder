# GGB Builder — Cloudflare Implementation Plan

## Decisions log

| Question | Decision |
|---|---|
| Output destination | Commit final `recipe.md` + images to GGB-pipeline GitHub repo via GitHub API |
| Auth | Cloudflare Access (free, personal Google login — configure in dashboard, no code needed) |
| Image grid | **Client-side Canvas API** in the browser (phone does the compositing, Worker only receives the finished grid) |
| Language | English only for now |
| LLM | `@cf/openai/gpt-oss-20b` on Workers AI |
| First step | App asks for recipe title → auto-suggests slug → user confirms |
| Frontmatter image path | Relative path (`images/{slug}/hero.jpg`) — compatible with existing Pandoc pipeline |
| GitHub auth | GitHub App (token stored as Cloudflare Worker secret after app is created) |

### Image grid approach

The phone browser has a `<canvas>` element. JavaScript loads the uploaded step images, center-crops each to square, tiles them into a grid (same logic as `make_grid.py`), then calls `canvas.toBlob()` to get the JPEG. That blob is uploaded to R2 alongside the individual images. No Wasm, no server-side image library needed — the phone's GPU does the compositing instantly.

---

## Architecture Overview

```
Phone browser
    │
    ▼
Cloudflare Worker (static frontend + API router)
    │
    ├─► Cloudflare Workflow  ◄──── waitForEvent (approval gate + image gate)
    │       │
    │       ├─► Workers AI  (@cf/openai/gpt-oss-20b)
    │       ├─► jimp (in-Worker image grid composition)
    │       └─► GitHub API  (commit recipe.md + images to GGB-pipeline repo)
    │
    ├─► R2 Bucket  (temporary image staging during the workflow)
    └─► KV  (instanceId ↔ session, workflow state for frontend polling)
```

---

## The 6-Stage Workflow

### Stage 0 — Slug entry
- First screen: user types or pastes a slug (e.g. `quinoa-carrot-chickpea-salad`)
- Slug is validated (lowercase, hyphens, no spaces), then used everywhere:
  - R2 key prefix: `{slug}/...`
  - GitHub path: `text/en/recipes/{slug}.md` and `images/{slug}/...`
  - `image:` field in the recipe frontmatter

### Stage 1 — Draft submission
- User pastes free-form recipe notes (mixed language, rough format — like the quinoa draft)
- Worker triggers a new **Workflow instance**, returns an `instanceId`
- Frontend stores `instanceId` in localStorage and polls `/status/{instanceId}`

### Stage 2 — AI rewrite (automated)
- Workflow `step.do('rewrite')`:
  - Sends draft to Workers AI with a system prompt embedding the canonical recipe template
  - System prompt includes: the green-dhal.md structure, the ingredient table HTML format, the "Why this dish" GGB pillar framing, the macros table format
  - Also calculates macros/kcal (LLM handles this from its training data, same as the skill does)
  - Returns generated `.md` text
- Workflow calls `waitForEvent('md-approved', { timeout: '24h' })`

### Stage 3 — Review & approval (human gate)
- Frontend polls and receives the generated `.md`
- Shows **split view**:
  - Left: editable textarea (the raw `.md`)
  - Right: rendered HTML preview (client-side markdown rendering)
  - Bottom: **Approve** button
- User edits if needed, taps Approve
- Frontend POSTs `{ approved: true, editedMd: "..." }` → Worker resumes workflow

### Stage 4 — Image upload (human gate)
- Workflow `step.do('save-draft')`: saves approved `.md` to R2 as `{slug}/recipe_draft.md`
- Workflow calls `waitForEvent('images-ready', { timeout: '48h' })`
- Frontend shows two upload zones:
  - **Hero image** — single file; app will auto-crop to 16:9 center-crop
  - **Step images** — multiple files; user can drag to reorder (order = grid order)
- Files upload directly to R2 via presigned Worker endpoint
- Once uploads confirmed, frontend POSTs resume signal with R2 image keys

### Stage 5 — Grid composition & image processing (automated)
- Workflow `step.do('make-grid')`:
  - Fetches step images from R2
  - **jimp** (same logic as `make_grid.py`):
    1. Center-crop each step image to square
    2. Resize all to same cell size
    3. Compose into grid (4×2 if 8 images, 4×1 if 4, auto-detected from count)
    4. Save `steps_grid.jpg` to R2
  - **Hero**: center-crop to 16:9, save `hero.jpg` to R2

### Stage 6 — GitHub commit (automated)
- Workflow `step.do('finalize')`:
  - Injects R2-hosted image URLs into `.md` (or GitHub raw URLs, depending on how images are served — see open question below)
  - Commits to GGB-pipeline repo via GitHub API:
    - `text/en/recipes/{slug}.md`
    - `images/{slug}/hero.jpg`
    - `images/{slug}/steps_grid.jpg`
    - Individual step images: `images/{slug}/step_01.jpg`, etc.
  - Single commit: `"Add recipe: {slug}"`
- Frontend shows **Done screen**: link to the committed file on GitHub + copy button for the `.md`

---

## File & Storage Structure

### R2 (temporary staging)
```
ggb-builder/
  {slug}/
    recipe_draft.md       ← AI output after approval
    hero_original.jpg     ← raw upload
    hero.jpg              ← 16:9 cropped
    step_01.jpg
    step_02.jpg
    ...
    steps_grid.jpg        ← composed grid
```

### GitHub (GGB-pipeline repo, final output)
```
text/en/recipes/{slug}.md
images/{slug}/hero.jpg
images/{slug}/steps_grid.jpg
images/{slug}/step_01.jpg
...
```

---

## Cloudflare Services Used

| Service | Purpose |
|---|---|
| **Workers** | Frontend serving, API routing, R2 presigned uploads |
| **Workflows** | Durable pipeline with `waitForEvent` human gates |
| **Workers AI** | LLM rewrite of draft → recipe `.md` |
| **R2** | Temporary image staging during workflow |
| **KV** | `instanceId` ↔ session token, workflow state cache |
| **Cloudflare Access** | Auth — protects the Worker URL, only you can access it |

---

## Frontend Screens (mobile-first)

1. **Slug** — input field + "Start" button
2. **Paste Draft** — full-screen textarea + submit
3. **Review MD** — editable textarea (left) + rendered preview (right) + Approve
4. **Upload Images** — hero dropzone + step images dropzone (drag to reorder) + Done
5. **Done** — "Committed to GitHub" confirmation + link + copy button

Single HTML file served from the Worker. No framework — vanilla JS + CSS. Designed for phone use: large touch targets, no hover-dependent UI.

---

## Project File Structure

```
GGB_builder/
  src/
    index.ts              ← Worker entry: route handler
    workflow.ts           ← Workflow class (all 6 stages)
    grid.ts               ← jimp grid composition (imported into workflow)
    github.ts             ← GitHub API client (commit files)
    frontend/
      index.html          ← single-page app (all 5 screens)
      app.js              ← screen transitions, polling, upload logic
      styles.css          ← mobile-first styles
  prompts/
    system-prompt.md      ← LLM system prompt with recipe template + example
  wrangler.toml           ← bindings: Workflow, R2, KV, Workers AI
  package.json
  tsconfig.json
```

---

## Open Questions Before Building

1. **GitHub auth**: The Worker will need a GitHub token to commit to GGB-pipeline. Do you want to:
   - Store a Personal Access Token (PAT) in a Cloudflare Worker secret (`wrangler secret put GITHUB_TOKEN`)
   - Or use a GitHub App (more secure, scoped to one repo)?
   PAT is simpler to start with.

2. **Image serving in the recipe**: The `image:` field in the recipe frontmatter currently points to a relative path (`images/{slug}/hero.jpg`). After committing to GitHub, should this stay as a relative path (works with the existing Pandoc pipeline) or become a GitHub raw URL? Relative path is almost certainly correct — keep it.

3. **Workers AI model ID**: You mentioned `@cf/openai/gpt-oss-20b` — double-check the exact ID in the Cloudflare AI dashboard (some model IDs have changed). We'll verify when wiring it up.

4. **Slug validation**: Should the app suggest a slug from the recipe title (auto-generated, user confirms), or always manual entry?

---

## Build Order

1. `wrangler.toml` + project scaffold + `package.json`
2. Workflow skeleton (all stages, stubs only) — verify Cloudflare Workflows work
3. Workers AI integration — verify LLM output quality with the quinoa draft as test input
4. Frontend (all 5 screens, polling loop)
5. R2 upload + presigned URLs
6. jimp grid composition
7. GitHub API commit
8. Cloudflare Access setup (dashboard, no code)
9. End-to-end test with the quinoa draft
