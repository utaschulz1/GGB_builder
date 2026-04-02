// The entire SPA is a single HTML string exported from here.
// Keeping it in a .ts file avoids needing a static asset bundler.

export const FRONTEND_HTML = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<title>GGB Builder</title>
<style>
/* ── Reset & base ─────────────────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --bg: #1a1a1a;
  --surface: #242424;
  --border: #333;
  --text: #f0f0f0;
  --muted: #888;
  --accent: #4caf50;
  --accent-dim: #2e7d32;
  --danger: #e53935;
  --radius: 8px;
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
html, body { height: 100%; background: var(--bg); color: var(--text); font-family: var(--font); font-size: 16px; }
button { cursor: pointer; font-family: inherit; font-size: 1rem; border: none; border-radius: var(--radius); padding: 0.75rem 1.5rem; }
textarea, input { font-family: inherit; font-size: 0.95rem; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.75rem; width: 100%; }
textarea:focus, input:focus { outline: 2px solid var(--accent); border-color: var(--accent); }
a { color: var(--accent); }

/* ── Screens ──────────────────────────────────────────────────────────────── */
.screen { display: none; flex-direction: column; min-height: 100dvh; padding: 1.25rem; gap: 1rem; max-width: 600px; margin: 0 auto; }
.screen.active { display: flex; }

/* ── Typography ───────────────────────────────────────────────────────────── */
h1 { font-size: 1.4rem; font-weight: 700; }
h2 { font-size: 1rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
.slug-badge { font-size: 0.8rem; background: var(--surface); border: 1px solid var(--border); border-radius: 4px; padding: 2px 8px; color: var(--muted); font-family: monospace; }

/* ── Buttons ──────────────────────────────────────────────────────────────── */
.btn-primary { background: var(--accent); color: #000; font-weight: 600; }
.btn-primary:disabled { background: var(--accent-dim); opacity: 0.5; cursor: not-allowed; }
.btn-secondary { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.btn-danger { background: var(--danger); color: #fff; }
.btn-full { width: 100%; }

/* ── Spinner ──────────────────────────────────────────────────────────────── */
.spinner { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1rem; flex: 1; }
.spinner-ring { width: 48px; height: 48px; border: 4px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* ── Review screen split ─────────────────────────────────────────────────── */
.review-tabs { display: flex; gap: 0.5rem; }
.tab-btn { flex: 1; background: var(--surface); color: var(--muted); border: 1px solid var(--border); padding: 0.5rem; border-radius: var(--radius); font-size: 0.9rem; }
.tab-btn.active { background: var(--accent-dim); color: var(--text); border-color: var(--accent); }
.tab-panel { display: none; flex: 1; overflow: auto; }
.tab-panel.active { display: flex; flex-direction: column; }
#md-edit { flex: 1; resize: none; min-height: 300px; font-family: monospace; font-size: 0.85rem; line-height: 1.5; }
#md-preview { flex: 1; overflow: auto; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 1rem; font-size: 0.9rem; line-height: 1.6; }
#md-preview h1 { font-size: 1.2rem; margin-bottom: 0.5rem; }
#md-preview h2 { font-size: 1rem; color: var(--accent); margin: 1rem 0 0.4rem; text-transform: none; letter-spacing: 0; }
#md-preview table { border-collapse: collapse; width: 100%; font-size: 0.85rem; }
#md-preview td { padding: 3px 6px; border: 1px solid var(--border); }
#md-preview code { background: #333; padding: 1px 4px; border-radius: 3px; font-size: 0.85em; }
#md-preview ol { padding-left: 1.5rem; }
#md-preview li { margin-bottom: 0.3rem; }

/* ── Image upload ─────────────────────────────────────────────────────────── */
.drop-zone { border: 2px dashed var(--border); border-radius: var(--radius); padding: 1.5rem; text-align: center; color: var(--muted); font-size: 0.9rem; cursor: pointer; transition: border-color 0.15s; }
.drop-zone:hover, .drop-zone.drag-over { border-color: var(--accent); color: var(--text); }
.drop-zone input[type=file] { display: none; }
.thumb-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.thumb-wrap { position: relative; aspect-ratio: 1; border-radius: 4px; overflow: hidden; background: var(--surface); border: 1px solid var(--border); }
.thumb-wrap img { width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.thumb-wrap .remove-btn { position: absolute; top: 2px; right: 2px; background: rgba(0,0,0,0.7); color: #fff; border: none; border-radius: 50%; width: 20px; height: 20px; font-size: 12px; line-height: 1; padding: 0; display: flex; align-items: center; justify-content: center; }
.thumb-wrap .move-btn { position: absolute; bottom: 2px; background: rgba(0,0,0,0.7); color: #fff; border: none; border-radius: 4px; width: 24px; height: 20px; font-size: 12px; line-height: 1; padding: 0; display: flex; align-items: center; justify-content: center; }
.thumb-wrap .move-btn.left { left: 2px; }
.thumb-wrap .move-btn.right { right: 2px; }
.hero-preview { width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: var(--radius); border: 1px solid var(--border); background: var(--surface); }
.grid-preview { width: 100%; border-radius: var(--radius); border: 1px solid var(--border); }
.note { font-size: 0.82rem; color: var(--muted); line-height: 1.4; }

/* ── Done screen ──────────────────────────────────────────────────────────── */
.success-icon { font-size: 3rem; text-align: center; }
.commit-link { word-break: break-all; font-size: 0.85rem; }
</style>
</head>
<body>

<!-- ── Screen 1: Slug / Title ─────────────────────────────────────────────── -->
<div class="screen active" id="screen-slug">
  <h1>GGB Builder</h1>
  <h2>New Recipe</h2>
  <div>
    <label style="display:block;margin-bottom:0.4rem;font-size:0.9rem;">Recipe title</label>
    <input id="title-input" type="text" placeholder="e.g. Quinoa Carrot Chickpea Salad" autocomplete="off">
  </div>
  <div>
    <label style="display:block;margin-bottom:0.4rem;font-size:0.9rem;color:var(--muted)">Slug (auto-generated, edit if needed)</label>
    <input id="slug-input" type="text" placeholder="quinoa-carrot-chickpea-salad" autocomplete="off" spellcheck="false">
  </div>
  <button class="btn-primary btn-full" id="btn-next-draft">Next →</button>
</div>

<!-- ── Screen 2: Paste Draft ──────────────────────────────────────────────── -->
<div class="screen" id="screen-draft">
  <h1>Paste Draft</h1>
  <span class="slug-badge" id="draft-slug-badge"></span>
  <p class="note">Paste your rough notes — mixed language, informal format, anything goes.</p>
  <textarea id="draft-input" rows="14" placeholder="4 servings&#10;250g Quinoa&#10;400g chickpeas&#10;..."></textarea>
  <button class="btn-primary btn-full" id="btn-submit-draft">Generate recipe →</button>
  <button class="btn-secondary btn-full" id="btn-back-slug">← Back</button>
</div>

<!-- ── Screen 3: Generating (spinner) ─────────────────────────────────────── -->
<div class="screen" id="screen-generating">
  <div class="spinner">
    <div class="spinner-ring"></div>
    <p>Rewriting recipe…</p>
    <p class="note" id="gen-status-text">Sending to Workers AI</p>
  </div>
  <button class="btn-secondary btn-full" id="btn-discard-generating">✕ Discard &amp; start over</button>
</div>

<!-- ── Screen 4: Review MD ────────────────────────────────────────────────── -->
<div class="screen" id="screen-review">
  <h1>Review</h1>
  <span class="slug-badge" id="review-slug-badge"></span>
  <div class="review-tabs">
    <button class="tab-btn active" data-tab="edit">Edit</button>
    <button class="tab-btn" data-tab="preview">Preview</button>
  </div>
  <div class="tab-panel active" id="tab-edit">
    <textarea id="md-edit" spellcheck="false"></textarea>
  </div>
  <div class="tab-panel" id="tab-preview">
    <div id="md-preview"></div>
  </div>
  <button class="btn-primary btn-full" id="btn-approve">Approve →</button>
  <button class="btn-secondary btn-full" id="btn-discard">✕ Discard &amp; start over</button>
</div>

<!-- ── Screen 5: Upload Images ────────────────────────────────────────────── -->
<div class="screen" id="screen-images">
  <h1>Images</h1>
  <span class="slug-badge" id="images-slug-badge"></span>

  <h2>Hero (16:9)</h2>
  <div class="drop-zone" id="hero-drop">
    <input type="file" id="hero-file" accept="image/*">
    Tap to choose hero image
  </div>
  <img class="hero-preview" id="hero-preview" style="display:none">

  <h2>Step photos</h2>
  <p class="note">Add 1–4 or 6–9 photos (5 not allowed, max 9). Use ← → to reorder — grid order = step order.</p>
  <div class="drop-zone" id="steps-drop">
    <input type="file" id="steps-files" accept="image/*" multiple>
    Tap to add step photos
  </div>
  <div class="thumb-grid" id="steps-thumbs"></div>

  <h2>Grid preview</h2>
  <canvas id="grid-canvas" style="display:none"></canvas>
  <img class="grid-preview" id="grid-preview" style="display:none">
  <p class="note" id="grid-status"></p>

  <button class="btn-primary btn-full" id="btn-upload-images" disabled>Upload &amp; commit →</button>
  <button class="btn-secondary btn-full" id="btn-discard-images">✕ Discard &amp; start over</button>
  <p class="note" id="upload-status"></p>
</div>

<!-- ── Screen 6: Uploading ─────────────────────────────────────────────────── -->
<div class="screen" id="screen-uploading">
  <div class="spinner">
    <div class="spinner-ring"></div>
    <p>Uploading &amp; committing…</p>
    <p class="note" id="upload-progress-text">Preparing images</p>
  </div>
  <button class="btn-secondary btn-full" id="btn-discard-uploading">✕ Discard &amp; start over</button>
</div>

<!-- ── Screen 7: Done ─────────────────────────────────────────────────────── -->
<div class="screen" id="screen-done">
  <div class="success-icon">✓</div>
  <h1>Done!</h1>
  <p>Recipe committed to GGB-pipeline.</p>
  <div>
    <p class="note" style="margin-bottom:0.4rem">Commit</p>
    <a id="done-commit-link" class="commit-link" target="_blank" rel="noopener"></a>
  </div>
  <button class="btn-secondary btn-full" id="btn-new-recipe">New recipe</button>
</div>

<script>
// ── State ─────────────────────────────────────────────────────────────────────
const state = {
  slug: '',
  instanceId: '',
  stepFiles: [],   // { file: File, dataUrl: string }[]
  heroFile: null,  // { file: File, dataUrl: string } | null
  pollTimer: null,
};

// ── Screen navigation ─────────────────────────────────────────────────────────
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ── Slug generation ───────────────────────────────────────────────────────────
function titleToSlug(title) {
  return title.toLowerCase().trim()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

document.getElementById('title-input').addEventListener('input', e => {
  document.getElementById('slug-input').value = titleToSlug(e.target.value);
});

document.getElementById('btn-next-draft').addEventListener('click', () => {
  const slug = document.getElementById('slug-input').value.trim();
  if (!slug) { alert('Please enter a recipe title.'); return; }
  state.slug = slug;
  document.getElementById('draft-slug-badge').textContent = slug;
  show('screen-draft');
});

document.getElementById('btn-back-slug').addEventListener('click', () => show('screen-slug'));

// ── Submit draft ──────────────────────────────────────────────────────────────
document.getElementById('btn-submit-draft').addEventListener('click', async () => {
  const draft = document.getElementById('draft-input').value.trim();
  if (!draft) { alert('Please paste your recipe notes.'); return; }
  show('screen-generating');
  document.getElementById('gen-status-text').textContent = 'Sending to Workers AI…';
  try {
    const res = await fetch('/api/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: document.getElementById('title-input').value.trim(), draft }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Start failed');
    state.instanceId = data.instanceId;
    state.slug = data.slug;
    localStorage.setItem('ggb-instance', JSON.stringify({ instanceId: data.instanceId, slug: data.slug }));
    pollForApproval();
  } catch (err) {
    alert('Error: ' + err.message);
    show('screen-draft');
  }
});

// ── Poll for AI output ────────────────────────────────────────────────────────
function pollForApproval() {
  clearInterval(state.pollTimer);
  state.pollTimer = setInterval(async () => {
    try {
      const res = await fetch('/api/status?instanceId=' + encodeURIComponent(state.instanceId));
      const data = await res.json();
      document.getElementById('gen-status-text').textContent = 'Stage: ' + data.stage;
      if (data.stage === 'awaiting-approval' && data.generatedMd) {
        clearInterval(state.pollTimer);
        loadReviewScreen(data.generatedMd);
      } else if (data.stage === 'error') {
        clearInterval(state.pollTimer);
        alert('Workflow error: ' + (data.error || 'unknown'));
        show('screen-draft');
      }
    } catch (e) { /* retry */ }
  }, 2500);
}

// ── Review screen ─────────────────────────────────────────────────────────────
function loadReviewScreen(md) {
  document.getElementById('md-edit').value = md;
  renderPreview(md);
  document.getElementById('review-slug-badge').textContent = state.slug;
  show('screen-review');
}

function renderPreview(md) {
  // Minimal markdown→HTML renderer (no external deps)
  let html = md
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    // Restore intentional HTML tags from the template (table, tr, td)
    .replace(/&lt;(\\/?(table|tbody|tr|td|br)[^&]*)&gt;/gi, '<$1>')
    .replace(/^---[\\s\\S]*?---/, '') // strip frontmatter
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^\\d+\\. (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\\/li>\\n?)+/g, s => '<ol>' + s + '</ol>')
    .replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>')
    .replace(/\\*(.+?)\\*/g, '<em>$1</em>')
    .replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, '<a href="$2">$1</a>')
    .replace(/^\\|(.+)$/gm, row => '<tr>' + row.split('|').filter(Boolean).map(c => '<td>' + c.trim() + '</td>').join('') + '</tr>')
    .replace(/(<tr>.*<\\/tr>\\n?)+/g, s => '<table>' + s + '</table>')
    .replace(/\\n\\n/g, '</p><p>')
    .replace(/^(?!<[hotp])/gm, '');
  document.getElementById('md-preview').innerHTML = '<p>' + html + '</p>';
}

document.getElementById('md-edit').addEventListener('input', e => {
  if (document.querySelector('.tab-btn[data-tab="preview"]').classList.contains('active')) {
    renderPreview(e.target.value);
  }
});

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'preview') {
      renderPreview(document.getElementById('md-edit').value);
    }
  });
});

function discardAndReset() {
  if (!confirm('Discard this recipe and start over?')) return;
  clearInterval(state.pollTimer);
  if (state.instanceId) {
    fetch('/api/discard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instanceId: state.instanceId }),
    }).catch(() => {});
  }
  localStorage.removeItem('ggb-instance');
  state.slug = ''; state.instanceId = ''; state.stepFiles = []; state.heroFile = null;
  document.getElementById('title-input').value = '';
  document.getElementById('slug-input').value = '';
  document.getElementById('draft-input').value = '';
  document.getElementById('hero-preview').style.display = 'none';
  document.getElementById('hero-drop').style.display = '';
  document.getElementById('steps-thumbs').innerHTML = '';
  document.getElementById('grid-preview').style.display = 'none';
  show('screen-slug');
}
document.getElementById('btn-discard').addEventListener('click', discardAndReset);
document.getElementById('btn-discard-generating').addEventListener('click', discardAndReset);
document.getElementById('btn-discard-images').addEventListener('click', discardAndReset);
document.getElementById('btn-discard-uploading').addEventListener('click', discardAndReset);

document.getElementById('btn-approve').addEventListener('click', async () => {
  const editedMd = document.getElementById('md-edit').value.trim();
  if (!editedMd) return;
  try {
    const res = await fetch('/api/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instanceId: state.instanceId, editedMd }),
    });
    if (!res.ok) throw new Error((await res.json()).error);
    document.getElementById('images-slug-badge').textContent = state.slug;
    show('screen-images');
  } catch (err) {
    alert('Error: ' + err.message);
  }
});

// ── Image upload screen ───────────────────────────────────────────────────────

// Hero
const heroDropZone = document.getElementById('hero-drop');
const heroFileInput = document.getElementById('hero-file');
heroDropZone.addEventListener('click', () => heroFileInput.click());
heroDropZone.addEventListener('dragover', e => { e.preventDefault(); heroDropZone.classList.add('drag-over'); });
heroDropZone.addEventListener('dragleave', () => heroDropZone.classList.remove('drag-over'));
heroDropZone.addEventListener('drop', e => { e.preventDefault(); heroDropZone.classList.remove('drag-over'); handleHeroFile(e.dataTransfer.files[0]); });
heroFileInput.addEventListener('change', e => { if (e.target.files[0]) handleHeroFile(e.target.files[0]); });

function handleHeroFile(file) {
  const reader = new FileReader();
  reader.onload = e => {
    state.heroFile = { file, dataUrl: e.target.result };
    const img = document.getElementById('hero-preview');
    img.src = e.target.result;
    img.style.display = 'block';
    heroDropZone.style.display = 'none';
    checkUploadReady();
    drawGrid();
  };
  reader.readAsDataURL(file);
}

// Steps
const stepsDropZone = document.getElementById('steps-drop');
const stepsFilesInput = document.getElementById('steps-files');
stepsDropZone.addEventListener('click', () => stepsFilesInput.click());
stepsDropZone.addEventListener('dragover', e => { e.preventDefault(); stepsDropZone.classList.add('drag-over'); });
stepsDropZone.addEventListener('dragleave', () => stepsDropZone.classList.remove('drag-over'));
stepsDropZone.addEventListener('drop', e => { e.preventDefault(); stepsDropZone.classList.remove('drag-over'); handleStepFiles(e.dataTransfer.files); });
stepsFilesInput.addEventListener('change', e => handleStepFiles(e.target.files));

function handleStepFiles(files) {
  for (const file of files) {
    if (state.stepFiles.length >= 9) { alert('Maximum 9 step photos.'); break; }
    const reader = new FileReader();
    reader.onload = e => {
      state.stepFiles.push({ file, dataUrl: e.target.result });
      if (state.stepFiles.length === 5) {
        state.stepFiles.pop();
        alert('5 photos is not allowed. Add one more or remove one.');
        return;
      }
      renderThumbs();
      checkUploadReady();
      drawGrid();
    };
    reader.readAsDataURL(file);
  }
}

function moveStep(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= state.stepFiles.length) return;
  const tmp = state.stepFiles[i];
  state.stepFiles[i] = state.stepFiles[j];
  state.stepFiles[j] = tmp;
  renderThumbs();
  drawGrid();
}

function renderThumbs() {
  const grid = document.getElementById('steps-thumbs');
  grid.innerHTML = '';
  state.stepFiles.forEach((item, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-wrap';
    const img = document.createElement('img');
    img.src = item.dataUrl;
    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', e => { e.stopPropagation(); state.stepFiles.splice(i, 1); renderThumbs(); drawGrid(); checkUploadReady(); });
    wrap.appendChild(img);
    wrap.appendChild(removeBtn);
    if (i > 0) {
      const leftBtn = document.createElement('button');
      leftBtn.className = 'move-btn left';
      leftBtn.textContent = '←';
      leftBtn.addEventListener('click', e => { e.stopPropagation(); moveStep(i, -1); });
      wrap.appendChild(leftBtn);
    }
    if (i < state.stepFiles.length - 1) {
      const rightBtn = document.createElement('button');
      rightBtn.className = 'move-btn right';
      rightBtn.textContent = '→';
      rightBtn.addEventListener('click', e => { e.stopPropagation(); moveStep(i, 1); });
      wrap.appendChild(rightBtn);
    }
    grid.appendChild(wrap);
  });
}


// ── Canvas grid composition ───────────────────────────────────────────────────
const GRID_LAYOUT = {
  1: [1], 2: [2], 3: [3], 4: [4],
  6: [3,3], 7: [4,3], 8: [4,4], 9: [3,3,3],
};

function drawGrid() {
  const items = state.stepFiles;
  if (items.length < 1) {
    document.getElementById('grid-preview').style.display = 'none';
    document.getElementById('grid-status').textContent = '';
    return;
  }
  const n = items.length;
  const rowWidths = GRID_LAYOUT[n];
  if (!rowWidths) return; // e.g. 5 photos — blocked by handleStepFiles
  const maxCols = Math.max(...rowWidths);
  const cell = 300; // px per cell
  const canvas = document.getElementById('grid-canvas');
  canvas.width = maxCols * cell;
  canvas.height = rowWidths.length * cell;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  let loaded = 0;
  let photoIndex = 0;
  rowWidths.forEach((colCount, rowIdx) => {
    for (let colIdx = 0; colIdx < colCount; colIdx++) {
      const idx = photoIndex++;
      const item = items[idx];
      const img = new Image();
      img.onload = () => {
        // Centre-crop to square
        const s = Math.min(img.width, img.height);
        const sx = (img.width - s) / 2;
        const sy = (img.height - s) / 2;
        ctx.drawImage(img, sx, sy, s, s, colIdx * cell, rowIdx * cell, cell, cell);
        loaded++;
        if (loaded === items.length) {
          const preview = document.getElementById('grid-preview');
          preview.src = canvas.toDataURL('image/jpeg', 0.9);
          preview.style.display = 'block';
          document.getElementById('grid-status').textContent = rowWidths.join('+') + ' grid, ' + n + ' photos';
        }
      };
      img.src = item.dataUrl;
    }
  });
}

function checkUploadReady() {
  const ready = state.heroFile && state.stepFiles.length >= 1;
  document.getElementById('btn-upload-images').disabled = !ready;
}

// ── Upload & commit ───────────────────────────────────────────────────────────
document.getElementById('btn-upload-images').addEventListener('click', async () => {
  show('screen-uploading');
  const progress = document.getElementById('upload-progress-text');
  try {
    const slug = state.slug;

    // 1. Upload hero (original)
    progress.textContent = 'Uploading hero image…';
    const heroKey = slug + '/hero_original.jpg';
    await uploadFile(state.heroFile.file, heroKey);

    // 2. Crop hero to 16:9 and upload
    progress.textContent = 'Cropping hero to 16:9…';
    const heroBlob = await cropTo169(state.heroFile.dataUrl);
    const heroCroppedKey = slug + '/hero.jpg';
    await uploadBlob(heroBlob, heroCroppedKey, 'image/jpeg');

    // 3. Upload step photos
    const stepKeys = [];
    for (let i = 0; i < state.stepFiles.length; i++) {
      progress.textContent = 'Uploading step ' + (i + 1) + ' of ' + state.stepFiles.length + '…';
      const key = slug + '/step_' + String(i + 1).padStart(2, '0') + '.jpg';
      await uploadFile(state.stepFiles[i].file, key);
      stepKeys.push(key);
    }

    // 4. Upload grid
    progress.textContent = 'Uploading step grid…';
    const gridBlob = await canvasToBlob(document.getElementById('grid-canvas'));
    const gridKey = slug + '/steps_grid.jpg';
    await uploadBlob(gridBlob, gridKey, 'image/jpeg');

    // 5. Resume workflow
    progress.textContent = 'Committing to GitHub…';
    const res = await fetch('/api/images-ready', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instanceId: state.instanceId, heroKey: heroCroppedKey, gridKey, stepKeys }),
    });
    if (!res.ok) throw new Error((await res.json()).error);

    // 6. Poll for done
    pollForDone();
  } catch (err) {
    alert('Upload error: ' + err.message);
    show('screen-images');
  }
});

async function uploadFile(file, key) {
  const res = await fetch('/r2/upload/' + encodeURIComponent(key), {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'image/jpeg' },
    body: file,
  });
  if (!res.ok) throw new Error('Upload failed for ' + key);
}

async function uploadBlob(blob, key, contentType) {
  const res = await fetch('/r2/upload/' + encodeURIComponent(key), {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: blob,
  });
  if (!res.ok) throw new Error('Upload failed for ' + key);
}

async function cropTo169(dataUrl) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const targetRatio = 16 / 9;
      let sw, sh, sx, sy;
      if (img.width / img.height > targetRatio) {
        sh = img.height; sw = Math.round(sh * targetRatio);
      } else {
        sw = img.width; sh = Math.round(sw / targetRatio);
      }
      sx = Math.floor((img.width - sw) / 2);
      sy = Math.floor((img.height - sh) / 2);
      const c = document.createElement('canvas');
      c.width = sw; c.height = sh;
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      c.toBlob(resolve, 'image/jpeg', 0.92);
    };
    img.src = dataUrl;
  });
}

function canvasToBlob(canvas) {
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}

function pollForDone() {
  clearInterval(state.pollTimer);
  state.pollTimer = setInterval(async () => {
    try {
      const res = await fetch('/api/status?instanceId=' + encodeURIComponent(state.instanceId));
      const data = await res.json();
      document.getElementById('upload-progress-text').textContent = 'Stage: ' + data.stage;
      if (data.stage === 'done') {
        clearInterval(state.pollTimer);
        const sha = data.commitSha || '';
        const owner = ''; // filled server-side; link constructed from sha
        const link = document.getElementById('done-commit-link');
        link.textContent = sha ? sha.slice(0, 12) + '…' : 'committed';
        link.href = sha ? 'https://github.com/' + encodeURIComponent(owner) + '/GGB-pipeline/commit/' + sha : '#';
        show('screen-done');
        localStorage.removeItem('ggb-instance');
      } else if (data.stage === 'error') {
        clearInterval(state.pollTimer);
        alert('Commit error: ' + (data.error || 'unknown'));
        show('screen-images');
      }
    } catch (e) { /* retry */ }
  }, 2500);
}

// ── New recipe ────────────────────────────────────────────────────────────────
document.getElementById('btn-new-recipe').addEventListener('click', () => {
  clearInterval(state.pollTimer);
  localStorage.removeItem('ggb-instance');
  state.slug = ''; state.instanceId = ''; state.stepFiles = []; state.heroFile = null;
  document.getElementById('title-input').value = '';
  document.getElementById('slug-input').value = '';
  document.getElementById('draft-input').value = '';
  document.getElementById('hero-preview').style.display = 'none';
  document.getElementById('hero-drop').style.display = '';
  document.getElementById('steps-thumbs').innerHTML = '';
  document.getElementById('grid-preview').style.display = 'none';
  show('screen-slug');
});

// ── Resume from localStorage ──────────────────────────────────────────────────
(function resumeIfNeeded() {
  const saved = localStorage.getItem('ggb-instance');
  if (!saved) return;
  try {
    const { instanceId, slug } = JSON.parse(saved);
    if (!instanceId) return;
    state.instanceId = instanceId;
    state.slug = slug;
    fetch('/api/status?instanceId=' + encodeURIComponent(instanceId))
      .then(r => r.json())
      .then(data => {
        if (data.stage === 'awaiting-approval' && data.generatedMd) {
          loadReviewScreen(data.generatedMd);
        } else if (data.stage === 'awaiting-images') {
          document.getElementById('images-slug-badge').textContent = slug;
          show('screen-images');
        } else if (data.stage === 'done') {
          localStorage.removeItem('ggb-instance');
        }
      }).catch(() => {});
  } catch (e) {}
})();
</script>
</body>
</html>`;
