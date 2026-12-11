const IS_DEMO_MODE = new URLSearchParams(window.location.search).get('demo') === '1';
const IS_LOCAL_HOST = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
const GAS_BRIDGE = typeof google !== 'undefined' && google.script && google.script.run;
const IS_EDIT_MODE = Boolean(window.__AK_EDIT_FORCE__ && GAS_BRIDGE) || (IS_LOCAL_HOST && new URLSearchParams(window.location.search).get('edit') === '1');
const CLOUD_API_URL = 'https://script.google.com/macros/s/AKfycbwVQ12-lVERDIM464feLhvRfYKlScZgxNdS6fGNV2NojgPVcmBSa2ddi4weFq1wfhpc3A/exec';

function escapeHtml(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw, allowRelative = true) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('#')) return s;
  const low = s.toLowerCase();
  if (low.startsWith('javascript:') || low.startsWith('vbscript:') || low.startsWith('data:')) return '';
  if (allowRelative && (s.startsWith('assets/') || s.startsWith('demo_assets/') || /^[a-z0-9._-]+\.html(?:[?#].*)?$/i.test(s) || s.startsWith('?view='))) {
    return s;
  }
  if (low.startsWith('https://') || low.startsWith('http://') || low.startsWith('mailto:') || low.startsWith('tel:')) {
    return s;
  }
  return '';
}

function extractDriveFileId(src) {
  const s = String(src || '').trim();
  if (!s) return '';
  if (s.startsWith('drive://')) return s.slice(8).trim();
  const m1 = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (m1) return m1[1];
  const m2 = s.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (m2) return m2[1];
  return '';
}

window.__AK_DRIVE_IMG_CACHE = window.__AK_DRIVE_IMG_CACHE || {};
window.__AK_DRIVE_INFLIGHT = window.__AK_DRIVE_INFLIGHT || {};

function resolveMediaUrl(src, isVideo = false) {
  const s = String(src || '').trim();
  if (!s) return '';
  if (!isVideo && s.startsWith('data:image/')) return s;
  const fid = extractDriveFileId(s);
  if (fid) {
    if (!isVideo && window.__AK_DRIVE_IMG_CACHE && window.__AK_DRIVE_IMG_CACHE[fid]) {
      return window.__AK_DRIVE_IMG_CACHE[fid];
    }
    return isVideo
      ? `https://drive.google.com/file/d/${encodeURIComponent(fid)}/preview`
      : `https://drive.google.com/thumbnail?id=${encodeURIComponent(fid)}&sz=w1920`;
  }
  if (GAS_BRIDGE && (s.startsWith('assets/') || s.startsWith('demo_assets/'))) {
    return 'https://finaltouchpost-coder.github.io/ak-portfolio-preview/v2/' + s;
  }
  return safeUrl(s, true);
}

function applyStageImageSrc(imgEl, rawSrc) {
  if (!imgEl) return;
  const s = String(rawSrc || '').trim();
  const fid = extractDriveFileId(s);
  if (fid) {
    imgEl.dataset.akDriveFid = fid;
  } else {
    delete imgEl.dataset.akDriveFid;
  }
  delete imgEl.dataset.akDriveTriedFid;
  delete imgEl.dataset.akGasTried;
  imgEl.style.display = '';
  const url = resolveMediaUrl(s, false);
  if (url) imgEl.src = url;
}

function recoverDriveImageElement(img) {
  if (!img || img.tagName !== 'IMG') return false;
  const srcStr = String(img.getAttribute('src') || img.src || '');
  const m = srcStr.match(/drive\.google\.com\/thumbnail\?[^#]*\bid=([a-zA-Z0-9_-]+)/);
  const fid = (img.dataset && img.dataset.akDriveFid) || (m ? m[1] : '') || extractDriveFileId(srcStr);
  if (!fid) return false;
  if (window.__AK_DRIVE_IMG_CACHE && window.__AK_DRIVE_IMG_CACHE[fid]) {
    if (img.src !== window.__AK_DRIVE_IMG_CACHE[fid]) {
      img.src = window.__AK_DRIVE_IMG_CACHE[fid];
    }
    img.style.display = 'block';
    return true;
  }
  if (img.dataset.akDriveTriedFid === fid) return false;
  img.dataset.akDriveTriedFid = fid;
  if (GAS_BRIDGE && window.__AK_GAS_TOKEN__ && typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run.withSuccessHandler((dataOrUrl) => {
      if (dataOrUrl) {
        if (String(dataOrUrl).startsWith('data:image/')) {
          window.__AK_DRIVE_IMG_CACHE[fid] = dataOrUrl;
        }
        img.src = dataOrUrl;
        img.style.display = 'block';
      }
    }).getDriveMediaDataUrl(fid, window.__AK_GAS_TOKEN__);
    return true;
  }
  if (typeof CLOUD_API_URL !== 'undefined' && CLOUD_API_URL) {
    fetch(`${CLOUD_API_URL}?action=public_media&id=${encodeURIComponent(fid)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && j.ok && j.dataUrl) {
          if (String(j.dataUrl).startsWith('data:image/')) {
            window.__AK_DRIVE_IMG_CACHE[fid] = j.dataUrl;
            cachePutDriveMedia(fid, j.dataUrl);
          }
          img.src = j.dataUrl;
          img.style.display = 'block';
        }
      })
      .catch(() => {});
    return true;
  }
  return false;
}
window.recoverDriveImageElement = recoverDriveImageElement;

function cachePutDriveMedia(fid, dataUrl) {
  if (!fid || !dataUrl || !String(dataUrl).startsWith('data:image/')) return;
  try {
    if (typeof caches !== 'undefined' && caches.open) {
      caches.open('ak-pub-media-v1').then((c) => c.put('https://ak-media.local/' + encodeURIComponent(fid), new Response(dataUrl))).catch(() => {});
    }
  } catch (_) {}
}

function prewarmDriveImages() {
  const need = [];
  const seen = new Set();
  const addFid = (raw) => {
    const fid = extractDriveFileId(raw);
    if (!fid || seen.has(fid)) return;
    if (window.__AK_DRIVE_IMG_CACHE[fid] || window.__AK_DRIVE_INFLIGHT[fid]) return;
    seen.add(fid);
    need.push(fid);
  };
  document.querySelectorAll('img[data-ak-drive-fid]').forEach((img) => addFid(img.dataset.akDriveFid));
  document.querySelectorAll('.slider-stage-card[data-card-id], .ak-lb-collage-card[data-item-id]').forEach((card) => {
    const cid = card.getAttribute('data-card-id') || card.getAttribute('data-item-id');
    const p = (APP_DATA.before_after || []).find((x) => x && x.id === cid) || (APP_DATA.project_lookbooks || []).find((x) => x && x.id === cid);
    if (p) {
      addFid(p.beforeImg);
      addFid(p.afterImg);
      addFid(p.rec709Img);
      addFid(p.baseImg);
      if (Array.isArray(p.shots)) {
        p.shots.forEach((sh) => {
          if (sh) {
            addFid(sh.beforeImg);
            addFid(sh.afterImg);
            addFid(sh.rec709Img);
            addFid(sh.baseImg);
          }
        });
      }
    }
  });
  if (!need.length) return;
  const applyBatchItems = (items) => {
    if (!items || typeof items !== 'object') return;
    Object.keys(items).forEach((fid) => {
      const dataUrl = items[fid];
      if (!dataUrl) return;
      if (String(dataUrl).startsWith('data:image/')) {
        window.__AK_DRIVE_IMG_CACHE[fid] = dataUrl;
        cachePutDriveMedia(fid, dataUrl);
      }
      document.querySelectorAll('img[data-ak-drive-fid]').forEach((img) => {
        if (img.dataset.akDriveFid === fid && img.src !== dataUrl) {
          img.src = dataUrl;
          img.style.display = 'block';
        }
      });
    });
  };
  const fetchRemaining = (remaining) => {
    for (let i = 0; i < remaining.length; i += 8) {
      const chunk = remaining.slice(i, i + 8);
      chunk.forEach((f) => { window.__AK_DRIVE_INFLIGHT[f] = true; });
      if (GAS_BRIDGE && window.__AK_GAS_TOKEN__ && typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run.withSuccessHandler((items) => {
          chunk.forEach((f) => { delete window.__AK_DRIVE_INFLIGHT[f]; });
          applyBatchItems(items);
        }).withFailureHandler(() => {
          chunk.forEach((f) => { delete window.__AK_DRIVE_INFLIGHT[f]; });
        }).getDriveMediaDataUrlBatch(chunk, window.__AK_GAS_TOKEN__);
      } else if (typeof CLOUD_API_URL !== 'undefined' && CLOUD_API_URL) {
        fetch(`${CLOUD_API_URL}?action=public_media_batch&ids=${encodeURIComponent(chunk.join(','))}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            chunk.forEach((f) => { delete window.__AK_DRIVE_INFLIGHT[f]; });
            if (j && j.ok && j.items) applyBatchItems(j.items);
          })
          .catch(() => { chunk.forEach((f) => { delete window.__AK_DRIVE_INFLIGHT[f]; }); });
      }
    }
  };
  if (!GAS_BRIDGE && typeof caches !== 'undefined' && caches.open) {
    caches.open('ak-pub-media-v1').then(async (cache) => {
      const hits = {};
      const missing = [];
      for (const fid of need) {
        try {
          const m = await cache.match('https://ak-media.local/' + encodeURIComponent(fid));
          if (m) {
            const txt = await m.text();
            if (txt && txt.startsWith('data:image/')) { hits[fid] = txt; continue; }
          }
        } catch (_) {}
        missing.push(fid);
      }
      if (Object.keys(hits).length) applyBatchItems(hits);
      if (missing.length) fetchRemaining(missing);
    }).catch(() => fetchRemaining(need));
  } else {
    fetchRemaining(need);
  }
}
window.escapeHtml = escapeHtml;
window.safeUrl = safeUrl;
window.extractDriveFileId = extractDriveFileId;
window.resolveMediaUrl = resolveMediaUrl;

function buildAlignStyle(al) {
  if (!al) return '';
  const validFits = new Set(['cover', 'contain', 'fill', 'scale-down', 'none']);
  const fit = validFits.has(String(al.fit || '').toLowerCase()) ? String(al.fit).toLowerCase() : 'cover';
  const zoomNum = Number(al.zoom || 100);
  const zoom = Number.isFinite(zoomNum) ? Math.max(0.25, Math.min(4, zoomNum / 100)) : 1;
  const x = Number.isFinite(Number(al.posX)) ? Math.max(0, Math.min(100, Number(al.posX))) : 50;
  const y = Number.isFinite(Number(al.posY)) ? Math.max(0, Math.min(100, Number(al.posY))) : 50;
  return `object-fit:${fit};object-position:${x}% ${y}%;transform:scale(${zoom});transform-origin:${x}% ${y}%;`;
}

const FALLBACK_DATA = {
  profile: {
    name: 'Aryan Khan',
    role: 'Senior DI Colorist',
    tagline: 'Shaping Stories Through Colour.',
    skills: [
      'DaVinci Resolve Studio',
      'ACES / ACEScct Pipeline',
      'DaVinci Wide Gamut (DWG)',
      'Print Film Emulation'
    ],
    other_skills: [
      'Final Cut Pro',
      'Adobe Premiere Pro',
      'AI Visuals & Neural DI'
    ]
  },
  before_after: [],
  project_lookbooks: [],
  reels: {},
  advanced_nodes: [],
  ai_work: [],
  ai_shots: [],
  upcoming: [],
  imdb_credits: []
};

let APP_DATA = FALLBACK_DATA;
let activeProjectId = '';
let activeFilter = 'all';
let activeLookbookFilter = 'all';
window.__AK_ACTIVE_STACK_SHOT = window.__AK_ACTIVE_STACK_SHOT || {};
let nodeStates = { 'node-1': true, 'node-2': true, 'node-3': true, 'node-4': true, 'node-5': true };
let maskVisible = false;
let imdbManageMode = false;

const baSlider = document.getElementById('baSlider');
const baBeforeWrap = document.getElementById('baBeforeWrap');
const baDivider = document.getElementById('baDivider');
const beforeImg = document.getElementById('beforeImg');
const afterImg = document.getElementById('afterImg');

function snapMainSlider(pct) {
  if (!baBeforeWrap || !baDivider) return;
  baBeforeWrap.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  baDivider.style.left = `${pct}%`;
}

function setSliderPosition(clientX) {
  const rect = baSlider.getBoundingClientRect();
  let pct = ((clientX - rect.left) / rect.width) * 100;
  pct = Math.max(0, Math.min(100, pct));
  baBeforeWrap.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  baDivider.style.left = `${pct}%`;
}

let isDragging = false;
if (baSlider) {
  baSlider.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    isDragging = true;
    setSliderPosition(e.clientX);
  });
  window.addEventListener('mouseup', () => (isDragging = false));
  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    e.preventDefault();
    setSliderPosition(e.clientX);
  });
  baSlider.addEventListener('touchstart', (e) => { isDragging = true; setSliderPosition(e.touches[0].clientX); }, { passive: true });
  window.addEventListener('touchend', () => (isDragging = false));
  window.addEventListener('touchmove', (e) => { if (isDragging) setSliderPosition(e.touches[0].clientX); }, { passive: true });
}

let activeStage = 'advanced';
let activeMediaMode = 'stills';

document.getElementById('mediaModeBar')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.mode-btn');
  if (!btn) return;
  activeMediaMode = btn.dataset.mode;
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === activeMediaMode));
  const stillsEl = document.getElementById('stillsStage');
  const videoEl = document.getElementById('videoStage');
  if (stillsEl) stillsEl.style.display = activeMediaMode === 'stills' ? 'block' : 'none';
  if (videoEl) videoEl.style.display = activeMediaMode === 'video' ? 'block' : 'none';
  updateVideoPlayer();
});

function updateVideoPlayer() {
  const player = document.getElementById('baVideoPlayer');
  const empty = document.getElementById('baVideoEmpty');
  if (!player || !empty) return;
  const proj = APP_DATA.before_after.find((p) => p.id === activeProjectId);
  if (proj && proj.videoUrl) {
    if (player.getAttribute('src') !== proj.videoUrl) player.src = proj.videoUrl;
    player.style.display = 'block';
    empty.style.display = 'none';
  } else {
    player.pause();
    player.style.display = 'none';
    empty.style.display = 'block';
  }
}

function setGradingStage(stage) {
  activeStage = stage;
  document.querySelectorAll('.stage-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.stage === stage);
  });
  const proj = APP_DATA.before_after.find((p) => p.id === activeProjectId);
  if (!proj) return;

  const badge = document.getElementById('stageRightBadge');
  if (stage === 'log') {
    applyStageImageSrc(afterImg, proj.beforeImg || proj.afterImg);
    if (afterImg) afterImg.style.filter = 'none';
    if (badge) badge.textContent = 'STAGE 1 • LOG FOOTAGE';
  } else if (stage === 'rec709') {
    applyStageImageSrc(afterImg, proj.rec709Img || proj.afterImg);
    if (afterImg) afterImg.style.filter = proj.rec709Img ? 'none' : 'saturate(0.65) contrast(0.88) brightness(1.04)';
    if (badge) badge.textContent = 'STAGE 2 • REC.709';
  } else if (stage === 'base') {
    applyStageImageSrc(afterImg, proj.baseImg || proj.afterImg);
    if (afterImg) afterImg.style.filter = proj.baseImg ? 'none' : 'saturate(0.84) contrast(0.95) brightness(1.01)';
    if (badge) badge.textContent = 'STAGE 3 • BASE GRADE';
  } else {
    applyStageImageSrc(afterImg, proj.afterImg || proj.beforeImg);
    if (afterImg) afterImg.style.filter = 'none';
    if (badge) badge.textContent = 'STAGE 4 • ADVANCED GRADE';
  }
}

document.getElementById('stageSelectorBar')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.stage-btn');
  if (!btn) return;
  setGradingStage(btn.dataset.stage);
});

function isPublicItem(item) {
  if (!item || item.hidden) return false;
  if (IS_EDIT_MODE || IS_DEMO_MODE) return true;
  const v = String(item.visibility || 'PUBLISHED').toUpperCase();
  return v === 'PUBLISHED' || v === 'PUBLIC';
}

function selectProject(id) {
  const pool = (APP_DATA.before_after || []).filter(isPublicItem);
  const proj = pool.find((p) => p.id === id) || pool[0];
  if (!proj) return;
  activeProjectId = proj.id;
  applyStageImageSrc(beforeImg, proj.beforeImg);
  setGradingStage(activeStage);
  updateVideoPlayer();
  document.getElementById('activeCategoryLabel').textContent = proj.categoryLabel;
  document.getElementById('activeTitle').textContent = proj.title;
  document.getElementById('activeDesc').textContent = proj.desc;
  document.getElementById('activeCamera').textContent = proj.camera;
  document.getElementById('activePipeline').textContent = proj.pipeline;
  document.getElementById('activeDeliverable').textContent = proj.deliverable;
  baBeforeWrap.style.clipPath = 'inset(0 50% 0 0)';
  baDivider.style.left = '50%';
  renderProjects();
}

function renderProjects() {
  const grid = document.getElementById('projects');
  if (!grid) return;
  const isFullPage = Boolean(document.body.dataset.fullBeforeAfter);
  const visible = (APP_DATA.before_after || []).filter(isPublicItem);
  const baseList = isFullPage
    ? visible.filter((p) => p.archivePage !== false)
    : visible.filter((p) => p.mainPage !== false);
  const filtered = activeFilter === 'all'
    ? baseList
    : baseList.filter((p) => p.category === activeFilter);

  grid.innerHTML = filtered.map((p) => `
    <div class="project-card ${p.id === activeProjectId ? 'active' : ''}" data-select-project="${escapeHtml(p.id)}">
      <div class="project-thumb-wrap">
        <img src="${escapeHtml(resolveMediaUrl(p.afterImg))}" alt="${escapeHtml(p.title)}" draggable="false" />
      </div>
      <div class="project-card-body">
        <span class="cat">${escapeHtml(p.categoryLabel)}</span>
        <h4>${escapeHtml(p.title)}</h4>
        <p>${escapeHtml(p.camera)}</p>
      </div>
    </div>
  `).join('');
}

document.getElementById('categoryTabs')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  document.querySelectorAll('#categoryTabs .tab-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  activeFilter = btn.dataset.category;
  const visible = (APP_DATA.before_after || []).filter(isPublicItem);
  const firstMatch = activeFilter === 'all'
    ? visible[0]
    : visible.find((p) => p.category === activeFilter);
  if (firstMatch && baSlider) selectProject(firstMatch.id);
  else renderProjects();
  renderMultiBeforeAfter();
  if (typeof window.__akDecoratePage === 'function') window.__akDecoratePage();
});

/* Advanced Grading Node Tree */
function updateNodeVisual() {
  const img = document.getElementById('nodePreviewImg');
  const hud = document.getElementById('nodeHud');
  if (!img || !hud) return;
  const activeCount = Object.values(nodeStates).filter(Boolean).length;

  // If user uploaded 5 real stage images in Breakdown Studio -> Advanced Grading, show the exact active stage image!
  const advStages = APP_DATA.advanced_scene && APP_DATA.advanced_scene.stages;
  if (advStages) {
    let chosen = advStages.raw || advStages.final;
    if (nodeStates['node-5'] && advStages.final) chosen = advStages.final;
    else if (nodeStates['node-4'] && advStages.mask) chosen = advStages.mask;
    else if (nodeStates['node-3'] && advStages.base) chosen = advStages.base;
    else if (nodeStates['node-2'] && advStages.rec709) chosen = advStages.rec709;
    if (chosen) {
      img.src = chosen;
      img.style.filter = 'none';
    }
  } else {
    const sat = (nodeStates['node-1'] ? 0.55 : 0.25) + (nodeStates['node-3'] ? 0.25 : 0) + (nodeStates['node-4'] ? 0.2 : 0);
    const contrast = (nodeStates['node-2'] ? 1.05 : 0.6) + (nodeStates['node-5'] ? 0.08 : 0);
    const bright = nodeStates['node-2'] ? 1.0 : 1.1;
    const sepia = nodeStates['node-5'] ? 0.06 : 0;
    img.style.filter = `saturate(${sat.toFixed(2)}) contrast(${contrast.toFixed(2)}) brightness(${bright.toFixed(2)}) sepia(${sepia})`;
  }
  hud.textContent = activeCount === 5
    ? 'Active: 5 / 5 Nodes (Final DI Look)'
    : activeCount === 0
      ? 'Active: 0 / 5 Nodes (RAW Input)'
      : `Active: ${activeCount} / 5 Nodes (Layer Preview)`;
}

function toggleNode(id) {
  nodeStates[id] = !nodeStates[id];
  const node = APP_DATA.advanced_nodes.find((n) => n.id === id);
  if (node) {
    document.getElementById('activeNodeExplain').textContent =
      `${node.num} ${node.name} [${nodeStates[id] ? 'ON' : 'BYPASSED'}]: ${node.desc}`;
  }
  renderNodes();
  updateNodeVisual();
}

function setAllNodes(state) {
  APP_DATA.advanced_nodes.forEach((n) => { nodeStates[n.id] = state; });
  document.getElementById('activeNodeExplain').textContent = state
    ? 'All 5 grading layers active — click a node below to inspect individual layers.'
    : 'All nodes bypassed — showing flat camera Log input.';
  renderNodes();
  updateNodeVisual();
}

function toggleMaskOverlay() {
  maskVisible = !maskVisible;
  document.getElementById('maskOverlay').classList.toggle('visible', maskVisible);
  document.getElementById('toggleMaskBtn').textContent = maskVisible ? 'Hide Power Window Mask' : 'Show Power Window Mask';
}

function renderNodes() {
  const chain = document.getElementById('nodeChain');
  if (!chain) return;
  chain.innerHTML = APP_DATA.advanced_nodes.map((n) => {
    const isOn = nodeStates[n.id];
    return `
      <div class="node-box ${isOn ? 'active' : 'bypassed'}" data-toggle-node="${escapeHtml(n.id)}">
        <div class="node-box-top">
          <span class="node-num">NODE ${escapeHtml(n.num)}</span>
          <span class="node-status">${isOn ? 'ON' : 'OFF'}</span>
        </div>
        <h5>${escapeHtml(n.name)}</h5>
        <p>${escapeHtml(n.desc)}</p>
      </div>
    `;
  }).join('');
}

function buildYouTubeTimestampUrl(baseUrl, startSec) {
  if (!baseUrl) return 'https://www.youtube.com/';
  const sec = Math.max(0, parseInt(startSec, 10) || 0);
  if (!sec) return baseUrl;
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}t=${sec}s`;
}

function formatSec(sec) {
  const s = Math.max(0, parseInt(sec, 10) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function renderAiWork() {
  const homeGrid = document.getElementById('aiGrid');
  const fullGrid = document.getElementById('fullAiGrid');
  if (!homeGrid && !fullGrid) return;
  const allShots = (APP_DATA.ai_shots || []).filter(isPublicItem);
  const capabilities = APP_DATA.ai_work || FALLBACK_DATA.ai_work;
  const aiSec = document.getElementById('ai-work');
  if (aiSec) aiSec.style.display = '';
  document.querySelectorAll('.nav-links a[href="ai-vfx.html"], .nav-links a[href="#ai-work"]').forEach((a) => {
    a.style.display = '';
  });

  const buildShotCards = (list) => list.map((item) => {
    const rawVid = String(item.videoUrl || item.youtube_url || '').trim();
    const isYoutube = /youtube\.com|youtu\.be/i.test(rawVid);
    const isDirectVid = rawVid && !isYoutube && (rawVid.endsWith('.mp4') || rawVid.endsWith('.mov') || rawVid.startsWith('assets/') || rawVid.startsWith('demo_assets/') || rawVid.startsWith('drive://'));
    const ytHref = safeUrl(buildYouTubeTimestampUrl(item.youtube_url, item.start_seconds), false);
    const timeLabel = item.start_seconds ? `Starts at ${formatSec(item.start_seconds)}` : 'Watch on YouTube';
    const cornerUrl = item.cornerLogo ? resolveMediaUrl(item.cornerLogo) : '';
    const cornerHtml = cornerUrl ? `<img src="${escapeHtml(cornerUrl)}" alt="Studio Logo" class="ai-corner-logo" draggable="false" />` : '';
    const vidSrc = resolveMediaUrl(rawVid, true);
    const posterSrc = resolveMediaUrl(item.poster);
    return `
      <div class="ai-card ai-shot-card" data-item-id="${escapeHtml(item.id)}">
        ${isDirectVid && vidSrc
          ? `<div class="ai-shot-thumb">${cornerHtml}${rawVid.startsWith('drive://')
              ? `<iframe src="${escapeHtml(vidSrc)}" allowfullscreen style="width:100%;height:100%;border:0;display:block;"></iframe>`
              : `<video src="${escapeHtml(vidSrc)}" ${posterSrc ? `poster="${escapeHtml(posterSrc)}"` : ''} controls playsinline controlsList="nodownload" preload="metadata" style="width:100%;height:100%;object-fit:cover;display:block;"></video>`}</div>`
          : (posterSrc ? `<div class="ai-shot-thumb">${cornerHtml}<img src="${escapeHtml(posterSrc)}" alt="${escapeHtml(item.film)}" draggable="false" /></div>` : '')}
        <div class="ai-shot-body">
          <span class="ai-tag">${escapeHtml(item.shots || 'AI VISUALS & DI')}</span>
          <h4>${escapeHtml(item.film)}</h4>
          <p>${escapeHtml(item.desc || '')}</p>
          ${isYoutube && ytHref ? `
          <a href="${escapeHtml(ytHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="margin-top:12px;">
            Watch Exact Scene on YouTube (${escapeHtml(timeLabel)}) ↗
          </a>` : ''}
        </div>
      </div>
    `;
  }).join('');

  const capCards = allShots.length ? '' : capabilities.map((item) => `
    <div class="ai-card">
      <span class="ai-tag">${escapeHtml(item.tag || 'AI WORKFLOW')}</span>
      <h4>${escapeHtml(item.title)}</h4>
      <p>${escapeHtml(item.desc)}</p>
    </div>
  `).join('');

  if (homeGrid) {
    const dl = APP_DATA.display_limits || {};
    const lim = dl.ai_home_limit !== undefined ? Number(dl.ai_home_limit) : 6;
    const selected = allShots.filter((x) => x.mainPage !== false);
    const limited = lim > 0 ? selected.slice(0, lim) : selected;
    homeGrid.innerHTML = buildShotCards(limited) + capCards;
  }
  if (fullGrid) {
    fullGrid.innerHTML = buildShotCards(allShots.filter((x) => x.archivePage !== false)) + capCards;
  }
}

function isUpcomingPublic(u) {
  if (!u || u.hidden) return false;
  if (IS_EDIT_MODE || IS_DEMO_MODE) return true;
  if (u.visibility === 'PRIVATE DRAFT' || u.visibility === 'ARCHIVED') return false;
  if (u.visibility && !['PUBLISHED', 'PUBLIC', 'PREVIEW'].includes(u.visibility)) return false;
  if (u.approved === false) return false;
  return true;
}

function getProjectDetailUrl(id, src) {
  const safeId = encodeURIComponent(id || '');
  const safeSrc = encodeURIComponent(src || 'upcoming');
  if (GAS_BRIDGE) return `?view=project&id=${safeId}&src=${safeSrc}`;
  return `project.html?id=${safeId}&src=${safeSrc}`;
}

function renderUpcomingCardHtml(u, isImdb) {
  const customStatus = u.imdb_status && u.imdb_status !== 'Independent Project' ? u.imdb_status : 'Pre-IMDb / In DI';
  const badgeTxt = isImdb ? 'IMDb Listed' : customStatus;
  const detailUrl = safeUrl(getProjectDetailUrl(u.id || u.title, u.__fromImdbCredits ? 'imdb' : 'upcoming'), true);
  const release = u.expected_release || u.year || '';
  const typeTxt = [u.project_type || u.format, u.language, release].filter(Boolean).join(' • ');
  const posterUrl = u.poster ? resolveMediaUrl(u.poster) : '';
  return `
    <a href="${escapeHtml(detailUrl || '#')}" data-item-id="${escapeHtml(u.id || '')}" class="upcoming-card ${posterUrl ? '' : 'no-poster'}" style="text-decoration:none; color:inherit;">
      ${posterUrl
        ? `<img src="${escapeHtml(posterUrl)}" alt="${escapeHtml(u.title)}" draggable="false" />`
        : `<div class="upcoming-mini-slate" aria-hidden="true"><span>UPCOMING</span><strong>${escapeHtml((u.language || 'FILM').toUpperCase().slice(0, 9))}</strong></div>`}
      <div class="upcoming-body">
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:2px;">
          <span class="status-pill">${escapeHtml(u.status || 'Upcoming')}</span>
          <span class="status-pill" style="border-color:rgba(212,163,89,0.4); color:var(--amber);">${escapeHtml(badgeTxt)}</span>
        </div>
        <h4>${escapeHtml(u.title)}</h4>
        ${typeTxt ? `<span class="meta">${escapeHtml(typeTxt)}</span>` : ''}
        ${u.cast ? `<div class="imdb-cast"><strong>Cast:</strong> ${escapeHtml(u.cast)}</div>` : (u.description ? `<p>${escapeHtml(u.description)}</p>` : (u.note ? `<p>${escapeHtml(u.note)}</p>` : ''))}
      </div>
    </a>
  `;
}

function renderUpcoming() {
  const imdbGrid = document.getElementById('upcomingImdbGrid');
  const indGrid = document.getElementById('upcomingIndependentGrid');
  const legacyGrid = document.getElementById('upcomingGrid');
  const items = (APP_DATA.upcoming || []).filter((u) => isUpcomingPublic(u) && u.archivePage !== false);

  if (imdbGrid && indGrid) {
    const isCompletedImdb = (u) => {
      if (u.stage_bucket === 'released' || u.stage_bucket === 'in_post') return false;
      if (u.stage_bucket === 'completed_imdb') return true;
      return u.imdb_status === 'IMDb Listed' && Boolean(u.imdb_url);
    };
    const activeUpcoming = items.filter((u) => u.stage_bucket !== 'released');
    const imdbList = activeUpcoming.filter(isCompletedImdb);
    const indList = activeUpcoming.filter((u) => !isCompletedImdb(u));

    const seenTts = new Set();
    const seenTitles = new Set();
    items.forEach((u) => {
      const m = String(u.imdb_url || '').match(/tt\d{5,12}/i);
      if (m) seenTts.add(m[0].toLowerCase());
      if (u.title) seenTitles.add(String(u.title).trim().toLowerCase());
    });

    (APP_DATA.imdb_credits || []).forEach((c) => {
      if (!c) return;
      if (!IS_EDIT_MODE && (c.visible === false || c.visibility === 'PRIVATE DRAFT')) return;
      if (c.archivePage === false) return;
      const isUp = String(c.type || '').toLowerCase().includes('upcoming') || String(c.year || '') === 'Upcoming';
      if (!isUp) return;
      const m = String(c.imdb_url || c.tt_id || '').match(/tt\d{5,12}/i);
      const tt = m ? m[0].toLowerCase() : '';
      const nt = String(c.title || '').trim().toLowerCase();
      if ((tt && seenTts.has(tt)) || (nt && seenTitles.has(nt))) return;
      if (tt) seenTts.add(tt);
      if (nt) seenTitles.add(nt);
      const roleParts = String(c.role || 'DI Colorist').split('•').map((s) => s.trim());
      imdbList.push({
        id: c.id || tt || nt,
        title: c.title,
        project_type: String(c.type || 'Feature Film').replace(/\s*\(Upcoming\)/i, '').trim(),
        year: c.year === 'Upcoming' ? 'Upcoming' : (c.year || 'Upcoming'),
        status: c.status || roleParts[1] || 'Upcoming on IMDb',
        imdb_status: 'IMDb Listed',
        imdb_url: c.imdb_url || '',
        role: roleParts[0] || 'DI Colorist',
        poster: c.poster || '',
        description: c.cast ? `Cast: ${c.cast}` : 'Synced directly from IMDb Filmography',
        __fromImdbCredits: true,
      });
    });

    const imdbWrap = document.getElementById('upcomingImdbWrap');
    const indWrap = document.getElementById('upcomingIndWrap');
    if (imdbWrap) imdbWrap.style.display = imdbList.length ? 'block' : 'none';
    if (indWrap) indWrap.style.display = indList.length ? 'block' : 'none';
    imdbGrid.innerHTML = imdbList.map((u) => renderUpcomingCardHtml(u, true)).join('');
    indGrid.innerHTML = indList.map((u) => renderUpcomingCardHtml(u, false)).join('');
    return;
  }
  if (legacyGrid) {
    legacyGrid.innerHTML = items.map((u) => renderUpcomingCardHtml(u, u.imdb_status === 'IMDb Listed' && Boolean(u.imdb_url))).join('');
  }
}

function renderProjectDetailPage() {
  const root = document.getElementById('projectDetailRoot');
  if (!root) return;
  const params = new URLSearchParams(window.location.search);
  const pid = (params.get('id') || '').trim().toLowerCase();
  const src = (params.get('src') || 'upcoming').trim().toLowerCase();

  let proj = null;
  if (src === 'imdb') {
    proj = (APP_DATA.imdb_credits || []).find((x) => String(x.id || x.title).toLowerCase() === pid);
  }
  if (!proj) {
    proj = (APP_DATA.upcoming || []).find((x) => String(x.id || x.title).toLowerCase() === pid)
      || (APP_DATA.imdb_credits || []).find((x) => String(x.id || x.title).toLowerCase() === pid);
  }
  if (!proj) {
    root.innerHTML = `<div class="top-resume-strip" style="grid-template-columns:1fr;"><h2>Project Not Found</h2><p style="color:var(--text-secondary);">This project is either private, archived, or not yet published.</p></div>`;
    return;
  }

  document.title = `${proj.title} — Aryan Khan | Senior DI Colorist`;
  const isImdbListed = Boolean(proj.imdb_url) && (proj.imdb_status === 'IMDb Listed' || src === 'imdb');
  const rawListing = (proj.imdb_status && proj.imdb_status !== 'Independent Project') ? proj.imdb_status : 'Pre-IMDb Project';
  const listingBadge = isImdbListed ? 'IMDb Listed Project' : rawListing;
  const metaFields = [
    ['My Professional Role', proj.role || 'Senior DI Colorist'],
    ['Project Status', proj.status],
    ['Project Type', proj.project_type || proj.format || proj.type],
    ['Expected Release / Year', proj.expected_release || proj.year],
    ['Language', proj.language],
    ['Genre', proj.genre],
    ['Director', proj.director],
    ['Cinematographer / DOP', proj.dop],
    ['Producer', proj.producer],
    ['Production House', proj.production_house],
    ['Cast', proj.cast],
  ].filter(([, v]) => Boolean(String(v || '').trim()));

  const linkedBa = (APP_DATA.before_after || []).filter((b) =>
    Array.isArray(proj.before_after_ids) && proj.before_after_ids.includes(b.id)
  );

  const banUrl = proj.banner ? resolveMediaUrl(proj.banner) : '';
  const posUrl = proj.poster ? resolveMediaUrl(proj.poster) : '';
  const trUrl = safeUrl(proj.trailer_url, false);
  const offUrl = safeUrl(proj.official_url, false);
  const imdbUrl = safeUrl(proj.imdb_url, false);
  root.innerHTML = `
    ${banUrl ? `<img src="${escapeHtml(banUrl)}" alt="${escapeHtml(proj.title)} Banner" class="proj-banner" />` : ''}
    <div class="proj-layout">
      <div>
        ${posUrl ? `<img src="${escapeHtml(posUrl)}" alt="${escapeHtml(proj.title)}" class="proj-poster" />` : ''}
      </div>
      <div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          ${proj.status ? `<span class="status-pill">${escapeHtml(proj.status)}</span>` : ''}
          <span class="status-pill" style="border-color:rgba(212,163,89,0.45); color:var(--amber);">${escapeHtml(listingBadge)}</span>
        </div>
        <h1 class="compact-h1" style="margin-bottom:10px;">${escapeHtml(proj.title)}</h1>
        ${proj.description ? `<p class="compact-bio" style="margin-bottom:16px;">${escapeHtml(proj.description)}</p>` : ''}
        <div class="proj-meta-grid">
          ${metaFields.map(([k, v]) => `<div class="proj-meta-box"><span class="proj-meta-k">${escapeHtml(k)}</span><div class="proj-meta-v">${escapeHtml(v)}</div></div>`).join('')}
        </div>
        <div class="hero-cta" style="margin-top:16px;">
          ${trUrl ? `<a href="${escapeHtml(trUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Watch Trailer / Teaser ↗</a>` : ''}
          ${offUrl ? `<a href="${escapeHtml(offUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Official Project Link ↗</a>` : ''}
          ${imdbUrl ? `<a href="${escapeHtml(imdbUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">View on IMDb ↗</a>` : ''}
        </div>
      </div>
    </div>
    ${linkedBa.length ? `
      <div style="margin-top:32px;">
        <h3 style="margin-bottom:14px;">Approved Before / After DI Stills</h3>
        <div class="multi-ba-grid">
          ${linkedBa.map((b) => {
            const bBefore = b.beforeImg ? resolveMediaUrl(b.beforeImg) : '';
            const bAfter = b.afterImg ? resolveMediaUrl(b.afterImg) : '';
            return `
            <div class="ba-card" style="padding:14px;">
              <h4 style="margin:0 0 8px;">${escapeHtml(b.title)}</h4>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                ${bBefore ? `<img src="${escapeHtml(bBefore)}" alt="Before" style="width:100%; border-radius:6px;" />` : ''}
                ${bAfter ? `<img src="${escapeHtml(bAfter)}" alt="After" style="width:100%; border-radius:6px;" />` : ''}
              </div>
            </div>
          `;
          }).join('')}
        </div>
      </div>` : ''}
  `;
}

let activeImdbFilter = 'all';

document.getElementById('imdbFilterTabs')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  document.querySelectorAll('#imdbFilterTabs .tab-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  activeImdbFilter = btn.dataset.imdbFilter;
  renderImdbCredits();
  if (typeof window.__akDecoratePage === 'function') window.__akDecoratePage();
});

function matchesImdbFilter(c) {
  const t = (c.type || '').toLowerCase();
  const cat = (c.category || '').toLowerCase();
  const isUp = t.includes('upcoming') || c.year === 'Upcoming';
  if (activeImdbFilter === 'all') return true;
  if (activeImdbFilter === 'upcoming') return isUp;
  if (isUp) return false;
  if (cat === activeImdbFilter) return true;
  const isSeries = t.includes('series');
  const isShortMv = t.includes('short') || t.includes('music video');
  if (activeImdbFilter === 'feature') return !isSeries && !isShortMv && !t.includes('documentary');
  if (activeImdbFilter === 'series') return isSeries;
  if (activeImdbFilter === 'short_mv') return isShortMv;
  return true;
}

function sortCreditsNewestFirst(list) {
  return [...list].sort((a, b) => {
    const aUp = String(a.type || '').toLowerCase().includes('upcoming') || a.year === 'Upcoming' ? 1 : 0;
    const bUp = String(b.type || '').toLowerCase().includes('upcoming') || b.year === 'Upcoming' ? 1 : 0;
    if (aUp !== bUp) return bUp - aUp; // Upcoming first
    const ay = parseInt(a.year, 10) || 9999;
    const by = parseInt(b.year, 10) || 9999;
    if (ay !== by) return by - ay; // Year descending (2026 -> 2025 -> 2024)
    const am = parseInt(a.month, 10) || 0;
    const bm = parseInt(b.month, 10) || 0;
    return bm - am; // Month descending (Dec 12 -> Nov 11 -> ...)
  });
}

function renderImdbCredits() {
  const grid = document.getElementById('imdbGrid');
  const strip = document.getElementById('imdbUpcomingStrip');
  const inPostWrap = document.getElementById('imdbInPostWrap');
  const inPostGrid = document.getElementById('imdbInPostPosters');
  const completedWrap = document.getElementById('imdbCompletedWrap');
  const upPosters = document.getElementById('imdbUpcomingPosters');
  const preDivider = document.getElementById('imdbPreDivider');
  const divider = document.getElementById('imdbPartitionDivider');
  const releasedWrap = document.getElementById('imdbReleasedWrap');
  const releasedTitle = document.getElementById('imdbReleasedTitle');
  const releasedTag = document.getElementById('imdbReleasedTag');
  if (!grid) return;

  const getStageBucket = (c, fromUpcoming) => {
    if (c.stage_bucket === 'in_post' || c.stage_bucket === 'completed_imdb' || c.stage_bucket === 'released') {
      return c.stage_bucket;
    }
    const t = String(c.type || c.format || '').toLowerCase();
    const y = String(c.year || '').toLowerCase();
    const isUp = fromUpcoming || t.includes('upcoming') || y === 'upcoming';
    if (!isUp) return 'released';
    const hasTt = /tt\d{5,12}/i.test(String(c.imdb_url || c.tt_id || ''));
    return (hasTt || c.imdb_status === 'IMDb Listed') ? 'completed_imdb' : 'in_post';
  };

  const isUpcomingItem = (c) => {
    if (c.stage_bucket === 'released') return false;
    if (c.stage_bucket === 'in_post' || c.stage_bucket === 'completed_imdb') return true;
    return String(c.type || '').toLowerCase().includes('upcoming') || c.year === 'Upcoming';
  };

  const visibleAll = APP_DATA.imdb_credits.filter((c) => (IS_EDIT_MODE || (c.visible !== false && c.visibility !== 'PRIVATE DRAFT')) && c.mainPage !== false);
  const imdbUpRaw = visibleAll.filter(isUpcomingItem);
  const indepUpcoming = (APP_DATA.upcoming || []).filter((u) => isUpcomingPublic(u) && u.stage_bucket !== 'released' && u.mainPage !== false);

  // Merge upcoming[] and upcoming imdb_credits cleanly into Partition 1 (In DI / Pre-IMDb) and Partition 2 (Post Complete / IMDb Listed)
  const mergedUp = [];
  const seenUpTts = new Set();
  const seenUpTitles = new Set();

  indepUpcoming.forEach((u) => {
    const ttM = String(u.imdb_url || '').match(/tt\d{5,12}/i);
    const tt = ttM ? ttM[0].toLowerCase() : '';
    const nt = String(u.title || '').trim().toLowerCase();
    if (tt) seenUpTts.add(tt);
    if (nt) seenUpTitles.add(nt);
    const matchImdb = visibleAll.find((c) => {
      const cTtM = String(c.tt_id || c.imdb_url || '').match(/tt\d{5,12}/i);
      const cTt = cTtM ? cTtM[0].toLowerCase() : '';
      return (tt && cTt === tt) || (nt && String(c.title || '').trim().toLowerCase() === nt);
    });
    const bucket = getStageBucket(u, true);
    mergedUp.push({
      id: u.id || (matchImdb && matchImdb.id) || nt,
      title: u.title || (matchImdb && matchImdb.title) || '',
      type: u.project_type || u.format || (matchImdb && matchImdb.type) || 'Feature Film',
      language: u.language || '',
      status: u.status || '',
      role: u.role || (matchImdb && matchImdb.role) || 'DI Colorist',
      cast: u.cast || (matchImdb && matchImdb.cast) || '',
      poster: u.poster || (matchImdb && matchImdb.poster) || '',
      imdb_url: u.imdb_url || (matchImdb && matchImdb.imdb_url) || '',
      stage_bucket: bucket,
      __fromUpcoming: true,
    });
  });

  imdbUpRaw.forEach((c) => {
    const cTtM = String(c.tt_id || c.imdb_url || '').match(/tt\d{5,12}/i);
    const tt = cTtM ? cTtM[0].toLowerCase() : '';
    const nt = String(c.title || '').trim().toLowerCase();
    if ((tt && seenUpTts.has(tt)) || (nt && seenUpTitles.has(nt))) return;
    if (tt) seenUpTts.add(tt);
    if (nt) seenUpTitles.add(nt);
    mergedUp.push(Object.assign({}, c, { stage_bucket: getStageBucket(c, false), __fromUpcoming: false }));
  });

  const orderWithPostersFirst = (arr) => [...arr.filter((x) => Boolean(x.poster)), ...arr.filter((x) => !x.poster)];
  const inPostCards = orderWithPostersFirst(mergedUp.filter((u) => u.stage_bucket === 'in_post'));
  const completedCards = orderWithPostersFirst(mergedUp.filter((u) => u.stage_bucket === 'completed_imdb'));
  const showUpcomingSection = activeImdbFilter === 'all' || activeImdbFilter === 'upcoming';

  if (strip) {
    strip.style.display = 'none';
    strip.innerHTML = '';
  }

  const renderHorizontalCompactCard = (u, isImdbPartition) => {
    const href = safeUrl(u.imdb_url, false) || safeUrl(getProjectDetailUrl(u.id || u.title, u.__fromUpcoming ? 'upcoming' : 'imdb'), true) || '#';
    const isExt = /^https?:\/\//i.test(href);
    const cleanType = String(u.type || 'Feature Film').replace(/\s*•\s*Upcoming/i, '').replace(/\s*\(Upcoming\)/i, '').trim();
    const langPrefix = u.language ? `${u.language} • ` : '';
    const posSrc = u.poster ? resolveMediaUrl(u.poster) : '';
    const stageKicker = isImdbPartition ? 'POST COMPLETE' : 'IN POST-PROD';
    const slateTop = isImdbPartition ? 'UPCOMING' : 'IN POST';
    return `
      <a href="${escapeHtml(href)}" data-item-id="${escapeHtml(u.id || '')}" data-item-src="${u.__fromUpcoming ? 'upcoming' : 'imdb_credits'}" ${isExt ? 'target="_blank" rel="noopener noreferrer"' : ''} class="imdb-card ${posSrc ? '' : 'is-blank-poster'}" title="${isExt ? 'Open on IMDb' : 'View ' + escapeHtml(u.title)}">
        ${posSrc
          ? `<div class="imdb-poster"><img src="${escapeHtml(posSrc)}" alt="${escapeHtml(u.title)}" draggable="false" /></div>`
          : `<div class="imdb-poster imdb-upcoming-blank" aria-hidden="true"><span>${slateTop}</span><strong>${escapeHtml((u.language || 'FILM').toUpperCase().slice(0, 9))}</strong></div>`}
        <div class="imdb-body">
          <span class="imdb-year">${stageKicker} • ${escapeHtml(langPrefix)}${escapeHtml(cleanType)}</span>
          <h4>${escapeHtml(u.title)}</h4>
          ${u.cast ? `<div class="imdb-cast"><strong>Cast:</strong> ${escapeHtml(u.cast)}</div>` : ''}
        </div>
      </a>
    `;
  };

  // Partition 1: Under Post-Production / In DI (Pre-IMDb, -10% compact horizontal cards)
  const showInPost = showUpcomingSection && inPostCards.length > 0;
  if (inPostGrid) {
    if (inPostWrap) inPostWrap.style.display = showInPost ? 'block' : 'none';
    inPostGrid.style.display = showInPost ? 'grid' : 'none';
    inPostGrid.innerHTML = showInPost ? inPostCards.map((u) => renderHorizontalCompactCard(u, false)).join('') : '';
  }

  // Partition 2: Post Complete / Upcoming Releases (IMDb Listed, -10% compact horizontal cards)
  const showCompleted = showUpcomingSection && completedCards.length > 0;
  const fallbackCombined = (!inPostGrid && showUpcomingSection) ? [...inPostCards, ...completedCards] : [];
  if (upPosters) {
    if (completedWrap) completedWrap.style.display = showCompleted ? 'block' : 'none';
    const cardsToRender = inPostGrid ? completedCards : fallbackCombined;
    upPosters.style.display = cardsToRender.length && showUpcomingSection ? 'grid' : 'none';
    upPosters.innerHTML = (cardsToRender.length && showUpcomingSection)
      ? cardsToRender.map((u) => renderHorizontalCompactCard(u, u.stage_bucket === 'completed_imdb')).join('')
      : '';
  }

  // Partition 3: Released Filmography on IMDb (+10% Larger Horizontal Cards with Full Top-Billed Star Casts)
  const filtered = visibleAll.filter((c) => !isUpcomingItem(c) && matchesImdbFilter(c));
  const list = sortCreditsNewestFirst(filtered);
  const showReleased = activeImdbFilter !== 'upcoming' && list.length > 0;

  if (preDivider) {
    preDivider.style.display = (showInPost && showCompleted) ? 'block' : 'none';
  }
  if (divider) {
    divider.style.display = ((showInPost || showCompleted) && showReleased) ? 'block' : 'none';
  }
  if (releasedWrap) {
    releasedWrap.style.display = showReleased ? 'block' : 'none';
  }
  if (releasedTitle && releasedTag) {
    const tabMap = {
      all: ['Released Filmography', '• Theatrical, OTT & Music Videos', `${list.length} IMDb Verified Credits`],
      feature: ['Released Feature Films', '• Theatrical & OTT Releases', `${list.length} Feature Film Credits`],
      series: ['Released Web & TV Series', '• OTT Episodic Works', `${list.length} Series Credits`],
      short_mv: ['Music Videos & Short Films', '• Digital & Festival Releases', `${list.length} Short & MV Credits`],
    };
    const [hd, acc, tg] = tabMap[activeImdbFilter] || tabMap.all;
    releasedTitle.innerHTML = `${hd} <span class="imdb-partition-accent">${acc}</span>`;
    releasedTag.textContent = tg;
  }

  const monthNames = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  grid.innerHTML = !showReleased ? '' : list.map((c) => {
    const mStr = c.month && monthNames[c.month] ? `${monthNames[c.month]} ` : '';
    const href = safeUrl(c.imdb_url, false) || 'https://www.imdb.com/name/nm14584826/';
    const posSrc = c.poster ? resolveMediaUrl(c.poster) : '';
    return `
      <a href="${escapeHtml(href)}" data-item-id="${escapeHtml(c.id || '')}" data-item-src="imdb_credits" target="_blank" rel="noopener noreferrer" class="imdb-card imdb-released-card ${c.knownFor ? 'known-for' : ''}" title="Open ${escapeHtml(c.title)} on IMDb">
        ${posSrc ? `
          <div class="imdb-poster">
            <img src="${escapeHtml(posSrc)}" alt="${escapeHtml(c.title)}" draggable="false" />
          </div>
        ` : `
          <div class="imdb-poster imdb-released-slate" aria-hidden="true">
            <span>${escapeHtml(mStr)}${escapeHtml(c.year)}</span>
            <strong>${escapeHtml((c.language || c.dept || 'DI').toUpperCase().slice(0, 9))}</strong>
            <small>RELEASED</small>
          </div>
        `}
        <div class="imdb-body">
          <div class="imdb-released-meta">
            <span class="imdb-year">${escapeHtml(mStr)}${escapeHtml(c.year)} • ${escapeHtml(c.type)}</span>
            ${c.knownFor ? `<span class="imdb-known-pill">KNOWN FOR</span>` : ''}
          </div>
          <h4>${escapeHtml(c.title)}</h4>
          <p class="imdb-role-line">${escapeHtml(c.role)} • <span style="color:var(--amber);">IMDb ↗</span></p>
          ${c.cast ? `<div class="imdb-cast"><strong>Cast:</strong> ${escapeHtml(c.cast)}</div>` : ''}
        </div>
      </a>
    `;
  }).join('');
}

function getSoftwareIconSvg(label, explicitIcon) {
  const t = String(label || '').toLowerCase();
  let path = explicitIcon ? String(explicitIcon).trim() : '';
  if (!path) {
    if (t.includes('davinci') && t.includes('resolve')) path = 'assets/icons/davinci_resolve.png';
    else if (t.includes('after effects')) path = 'assets/icons/after_effects.svg';
    else if (t.includes('motion')) path = 'assets/icons/apple_motion.png';
    else if (t.includes('premiere')) path = 'assets/icons/premiere_pro.png';
    else if (t.includes('fcp7') || t.includes('fcp 7') || t.includes('final cut pro 7')) path = 'assets/icons/fcp7.png';
    else if (t.includes('final cut') || t.includes('fcp')) path = 'assets/icons/final_cut_pro.png';
  }
  if (path) {
    const resolvedIcon = resolveMediaUrl(path);
    return resolvedIcon ? `<img class="skill-icon" src="${escapeHtml(resolvedIcon)}" alt="${escapeHtml(label)}" loading="lazy" />` : '';
  }
  return '';
}

function enableInlineEditing() {
  if (!IS_EDIT_MODE) return;
  if (!document.getElementById('editModeBanner')) {
    const bar = document.createElement('div');
    bar.id = 'editModeBanner';
    bar.className = 'edit-mode-bar';
    bar.innerHTML = 'FOR EDIT MODE — Double-click any text, title, bio, company, experience, or skill pill to edit &amp; auto-save.';
    document.body.prepend(bar);
  }

  const bindEditable = (el, onSave) => {
    if (!el || el.dataset.boundEdit) return;
    el.dataset.boundEdit = '1';
    el.classList.add('inline-editable');
    el.title = 'Double-click to edit';
    el.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.contentEditable = 'true';
      el.classList.add('inline-editing');
      el.focus();
    });
    const commit = async () => {
      if (el.contentEditable !== 'true') return;
      el.contentEditable = 'false';
      el.classList.remove('inline-editing');
      await onSave(el.textContent.trim());
    };
    el.addEventListener('blur', commit);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        el.blur();
      }
    });
  };

  bindEditable(document.querySelector('.compact-h1'), async (val) => {
    await saveInlinePatch({ hero_title: val });
  });
  bindEditable(document.getElementById('bioText'), async (val) => {
    await saveInlinePatch({ bio: val });
  });
  bindEditable(document.getElementById('bioTotalExp'), async (val) => {
    await saveInlinePatch({ total_experience: val });
  });
  document.querySelectorAll('#skillsChips .skill-pill').forEach((pill, idx) => {
    const span = pill.querySelector('.skill-label') || pill;
    bindEditable(span, async (val) => {
      const skills = [...(APP_DATA.profile?.skills || [])];
      if (val) skills[idx] = val;
      else skills.splice(idx, 1);
      await saveInlinePatch({ skills });
    });
  });
  document.querySelectorAll('#otherSkillsChips .skill-pill').forEach((pill, idx) => {
    const span = pill.querySelector('.skill-label') || pill;
    bindEditable(span, async (val) => {
      const other_skills = [...(APP_DATA.profile?.other_skills || [])];
      if (val) other_skills[idx] = val;
      else other_skills.splice(idx, 1);
      await saveInlinePatch({ other_skills });
    });
  });
}

async function saveInlinePatch(profilePatch) {
  try {
    const res = await fetch('/api/profile/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profilePatch),
    });
    const out = await res.json();
    if (out.ok) {
      APP_DATA.profile = out.profile;
      showDemoToast('Saved! (FOR EDIT)');
      renderSkills();
    }
  } catch (err) {
    showDemoToast('Save error: ' + err);
  }
}

function renderSkills() {
  const prof = APP_DATA.profile || {};

  // Ensure Hybrid DOM containers exist even on legacy/GAS skeleton if needed
  const aboutEl = document.getElementById('about');
  if (aboutEl && !document.getElementById('hybridCoreList')) {
    const rightEl = aboutEl.querySelector('.top-resume-right');
    if (rightEl) {
      rightEl.id = 'topResumeRight';
      rightEl.classList.add('hybrid-right-panel');
      rightEl.innerHTML = `
        <div class="hybrid-editorial-grid">
          <div class="hybrid-cat hybrid-cat-core">
            <div class="hybrid-cat-head">CORE DI EXPERTISE</div>
            <ul class="hybrid-list" id="hybridCoreList"></ul>
            <div class="hybrid-sec-note" id="hybridTechNote"></div>
          </div>
          <div class="hybrid-cat hybrid-cat-ai">
            <div class="hybrid-cat-head">AI &amp; POST-PRODUCTION</div>
            <ul class="hybrid-list hybrid-list-muted" id="hybridAiPostList"></ul>
          </div>
          <div class="hybrid-cat hybrid-cat-tools">
            <div class="hybrid-tools-primary" id="hybridGradingSoftwareBox">
              <div class="hybrid-cat-head" id="hybridGradingHead">COLOR GRADING SOFTWARE</div>
              <div class="hybrid-tools-list" id="hybridGradingList"></div>
            </div>
            <div class="hybrid-tools-secondary">
              <div class="hybrid-cat-head" id="hybridFamiliarHead">FAMILIAR SOFTWARE</div>
              <div class="hybrid-tools-list hybrid-familiar-grid" id="hybridToolsList"></div>
            </div>
          </div>
          <div class="hybrid-cat hybrid-cat-lang">
            <div class="hybrid-cat-head" id="hybridLangHeading">MULTILINGUAL CINEMA EXPERIENCE</div>
            <div class="hybrid-lang-list" id="hybridLangList"></div>
          </div>
        </div>`;
    }
  }

  const coreList = prof.core_expertise || [
    'Digital Intermediate (DI)',
    'Creative Colour Grading',
    'Cinematic Look Development',
    'Colour Science & Finishing'
  ];
  const coreEl = document.getElementById('hybridCoreList');
  if (coreEl) {
    coreEl.innerHTML = coreList.map((s) => `<li>${escapeHtml(s)}</li>`).join('');
  }

  const techList = prof.secondary_tech_skills || ['ACES / ACEScct Pipeline', 'DaVinci Wide Gamut (DWG)', 'Print Film Emulation'];
  const techNoteEl = document.getElementById('hybridTechNote');
  if (techNoteEl) {
    techNoteEl.textContent = techList.length ? 'Colour Science: ' + techList.join(' · ') : '';
    techNoteEl.style.display = techList.length ? '' : 'none';
  }

  const aiList = prof.ai_post_capabilities || [
    'AI-Generated Cinematic Visuals',
    'AI & Live-Action Integration',
    'VFX & Compositing Integration',
    'End-to-End Post-Production',
    'Editorial to Final Delivery'
  ];
  const aiEl = document.getElementById('hybridAiPostList');
  if (aiEl) {
    aiEl.innerHTML = aiList.map((s) => `<li>${escapeHtml(s)}</li>`).join('');
  }

  const gradingHeadingEl = document.getElementById('hybridGradingHead');
  if (gradingHeadingEl) {
    gradingHeadingEl.textContent = prof.color_grading_heading || 'COLOR GRADING SOFTWARE';
  }
  const gradingSw = prof.color_grading_software || {
    name: 'Mastering in DaVinci Resolve Studio',
    tag: 'Primary',
    icon: 'assets/icons/davinci_resolve.png'
  };
  const gradingEl = document.getElementById('hybridGradingList');
  if (gradingEl) {
    const g = typeof gradingSw === 'string'
      ? { name: gradingSw, tag: 'Primary', icon: 'assets/icons/davinci_resolve.png' }
      : (gradingSw || {});
    gradingEl.innerHTML = g.name
      ? `<div class="hybrid-tool-row">${getSoftwareIconSvg(g.name, g.icon)}<span>${escapeHtml(g.name)}</span>${g.tag ? ` <span class="hybrid-tool-tag">${escapeHtml(g.tag)}</span>` : ''}</div>`
      : '';
  }

  const familiarHeadEl = document.getElementById('hybridFamiliarHead');
  if (familiarHeadEl) {
    familiarHeadEl.textContent = prof.familiar_heading || 'FAMILIAR SOFTWARE';
  }
  const rawTools = prof.software_tools || [
    { name: 'Final Cut Pro', tag: '', icon: 'assets/icons/final_cut_pro.png' },
    { name: 'Final Cut Pro 7 (FCP 7)', tag: '', icon: 'assets/icons/fcp7.png' },
    { name: 'Adobe Premiere Pro', tag: '', icon: 'assets/icons/premiere_pro.png' },
    { name: 'Adobe After Effects', tag: '', icon: 'assets/icons/after_effects.svg' },
    { name: 'Apple Motion', tag: '', icon: 'assets/icons/apple_motion.png' }
  ];
  const tools = rawTools.filter((item) => {
    const nm = String(typeof item === 'string' ? item : (item && item.name) || '').toLowerCase();
    return nm && !nm.includes('davinci resolve');
  });
  const toolsEl = document.getElementById('hybridToolsList');
  if (toolsEl) {
    toolsEl.innerHTML = tools.map((item) => {
      const t = typeof item === 'string' ? { name: item, tag: '', icon: '' } : (item || {});
      return `<div class="hybrid-tool-row">${getSoftwareIconSvg(t.name, t.icon)}<span>${escapeHtml(t.name || '')}</span>${t.tag ? ` <span class="hybrid-tool-tag">${escapeHtml(t.tag)}</span>` : ''}</div>`;
    }).join('');
  }

  const langHeadingEl = document.getElementById('hybridLangHeading');
  if (langHeadingEl) {
    langHeadingEl.textContent = prof.multilingual_heading || 'MULTILINGUAL CINEMA EXPERIENCE';
  }
  const langs = prof.cinema_languages || [
    { language: 'Hindi', status: '' },
    { language: 'Marathi', status: '' },
    { language: 'Gujarati', status: '' },
    { language: 'English', status: '' },
    { language: 'Assamese', status: '' }
  ];
  const langEl = document.getElementById('hybridLangList');
  if (langEl) {
    langEl.innerHTML = langs.map((item, idx) => {
      const l = typeof item === 'string' ? { language: item, status: '' } : (item || {});
      const comma = idx < langs.length - 1 ? ',' : '';
      return `<span class="hybrid-lang-item"><span>${escapeHtml(l.language || '')}${comma}</span>${l.status ? ` <span class="hybrid-lang-status">${escapeHtml(l.status)}</span>` : ''}</span>`;
    }).join(' ');
  }

  const existingPipeBar = document.getElementById('hybridPipelineBar');
  if (existingPipeBar) existingPipeBar.remove();

  // Legacy containers fallback (if present on secondary pages)
  const chips = document.getElementById('skillsChips');
  if (chips) {
    const skills = prof.skills || [];
    chips.innerHTML = skills.map((s) => `<span class="skill-pill" style="border-color:rgba(245,158,11,0.45); color:#fde68a;">${getSoftwareIconSvg(s)}<span class="skill-label">${escapeHtml(s)}</span></span>`).join('');
  }
  const otherChips = document.getElementById('otherSkillsChips');
  if (otherChips) {
    const others = prof.other_skills || [];
    otherChips.innerHTML = others.map((s) => `<span class="skill-pill">${getSoftwareIconSvg(s)}<span class="skill-label">${escapeHtml(s)}</span></span>`).join('');
  }

  const eyebrowEl = document.getElementById('heroEyebrow');
  if (eyebrowEl && (prof.eyebrow || (prof.name && prof.role))) {
    eyebrowEl.textContent = prof.eyebrow || `${prof.name.toUpperCase()} • ${prof.role.toUpperCase()}`;
  }

  const company = prof.current_company || 'Ultra Media & Entertainment';
  const rawTenure = String(prof.current_tenure || '2024 – Present • 2+ Years').trim();
  const tenure = rawTenure.replace(/^\((.*)\)$/, '$1').replace(/\(([^()]+)\)/g, '• $1').replace(/\s+•\s+/g, ' • ').trim();
  const totalExp = prof.total_experience || 'DI Colourist Since 2020';
  const companyUrl = safeUrl(prof.company_url, false) || 'https://www.ultraindia.com/';
  const companyLink = `<a href="${escapeHtml(companyUrl)}" target="_blank" rel="noopener noreferrer" style="color:#fff; text-decoration:underline;"><strong>${escapeHtml(company)}</strong> ↗</a>`;

  const jobBadge = document.getElementById('currentJobBadge');
  if (jobBadge) {
    const ultraLogo = resolveMediaUrl('assets/ultra_logo.png');
    jobBadge.innerHTML = `<img src="${escapeHtml(ultraLogo)}" alt="Ultra Media & Entertainment" class="ultra-badge-logo" /><span>Currently Senior DI Colorist at ${companyLink} &bull; ${escapeHtml(tenure)}</span>`;
  }
  const bioComp = document.getElementById('bioCompany');
  if (bioComp) bioComp.innerHTML = `${companyLink} (${escapeHtml(tenure)})`;
  const bioTot = document.getElementById('bioTotalExp');
  if (bioTot) bioTot.textContent = totalExp;
  const bioEl = document.getElementById('bioText');
  if (bioEl && prof.bio) bioEl.textContent = prof.bio;
  const h1El = document.getElementById('heroHeadline') || document.querySelector('.compact-h1');
  if (h1El && (prof.hero_title || prof.tagline)) {
    const t = String(prof.hero_title || prof.tagline || 'Shaping Stories Through Colour.');
    if (t === 'Shaping Stories Through Colour.') {
      h1El.innerHTML = 'Shaping <span class="gradient-text">Stories Through Colour.</span>';
    } else {
      h1El.textContent = t;
    }
  }

  enableInlineEditing();
}

let toastTimer;
function showDemoToast(msg) {
  const toast = document.getElementById('demoToast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

function getItemShots(p) {
  if (p && Array.isArray(p.shots) && p.shots.length > 0) {
    return p.shots.map((sh, sIdx) => ({
      id: (sh && sh.id) || `shot-${sIdx + 1}`,
      shotTitle: (sh && (sh.shotTitle || sh.label || sh.title)) || `Shot ${String(sIdx + 1).padStart(2, '0')}`,
      beforeImg: (sh && sh.beforeImg) || (sIdx === 0 ? p.beforeImg : '') || '',
      rec709Img: (sh && sh.rec709Img) || (sIdx === 0 ? p.rec709Img : '') || '',
      baseImg: (sh && sh.baseImg) || (sIdx === 0 ? p.baseImg : '') || '',
      afterImg: (sh && sh.afterImg) || (sIdx === 0 ? p.afterImg : '') || '',
      videoUrl: (sh && sh.videoUrl) || (sIdx === 0 ? p.videoUrl : '') || '',
      beforeLabel: (sh && sh.beforeLabel) || p.beforeLabel || 'RAW',
      afterLabel: (sh && sh.afterLabel) || p.afterLabel || 'GRADED',
      beforeAlign: (sh && sh.beforeAlign) || p.beforeAlign || null,
      afterAlign: (sh && sh.afterAlign) || p.afterAlign || null,
      aspect: (sh && sh.aspect) || p.aspect || '2.35 / 1',
      camera: (sh && sh.camera) || p.camera || 'Digital Cinema',
      pipeline: (sh && sh.pipeline) || p.pipeline || 'DaVinci Wide Gamut',
      desc: (sh && sh.desc) || p.desc || ''
    }));
  }
  return [{
    id: 'shot-1',
    shotTitle: (p && (p.shotTitle || p.title)) || 'Shot 01',
    beforeImg: (p && p.beforeImg) || '',
    rec709Img: (p && p.rec709Img) || '',
    baseImg: (p && p.baseImg) || '',
    afterImg: (p && p.afterImg) || '',
    videoUrl: (p && p.videoUrl) || '',
    beforeLabel: (p && p.beforeLabel) || 'RAW',
    afterLabel: (p && p.afterLabel) || 'GRADED',
    beforeAlign: (p && p.beforeAlign) || null,
    afterAlign: (p && p.afterAlign) || null,
    aspect: (p && p.aspect) || '2.35 / 1',
    camera: (p && p.camera) || 'Digital Cinema',
    pipeline: (p && p.pipeline) || 'DaVinci Wide Gamut',
    desc: (p && p.desc) || ''
  }];
}

function findLookbookOrBaItem(projId, sourceKey) {
  const keys = sourceKey ? [sourceKey, sourceKey === 'project_lookbooks' ? 'before_after' : 'project_lookbooks'] : ['before_after', 'project_lookbooks'];
  for (const k of keys) {
    const found = (APP_DATA[k] || []).find((x) => x && String(x.id) === String(projId));
    if (found) return { item: found, sourceKey: k };
  }
  return { item: null, sourceKey: sourceKey || 'before_after' };
}

function bindSliderElement(sl, wr, dv, rawB, grdB) {
  if (!sl || !wr || !dv || sl.dataset.akSliderBound) return;
  sl.dataset.akSliderBound = '1';
  const updateB = (pct) => {
    if (rawB) rawB.style.opacity = pct < 12 ? '0.28' : '1';
    if (grdB) grdB.style.opacity = pct > 88 ? '0.28' : '1';
  };
  let down = false;
  const move = (cx) => {
    const r = sl.getBoundingClientRect();
    if (!r.width) return;
    const pct = Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100));
    wr.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    dv.style.left = `${pct}%`;
    updateB(pct);
  };
  sl.addEventListener('mousedown', (e) => {
    if (e.target.closest && e.target.closest('button, .ak-stack-top-badge')) return;
    e.preventDefault();
    down = true;
    move(e.clientX);
  });
  window.addEventListener('mouseup', () => { down = false; });
  window.addEventListener('mousemove', (e) => {
    if (!down) return;
    e.preventDefault();
    move(e.clientX);
  });
  sl.addEventListener('touchstart', (e) => {
    if (e.target.closest && e.target.closest('button, .ak-stack-top-badge')) return;
    down = true;
    move(e.touches[0].clientX);
  }, { passive: true });
  window.addEventListener('touchend', () => { down = false; });
  window.addEventListener('touchmove', (e) => { if (down) move(e.touches[0].clientX); }, { passive: true });
}

function buildSliderCardHtml(p, idx, prefix, sourceKey = 'before_after') {
  const shots = getItemShots(p);
  const cardStateKey = `${sourceKey}:${p.id}`;
  const rawStored = Number(window.__AK_ACTIVE_STACK_SHOT[cardStateKey] || 0);
  const sIdx = ((rawStored % shots.length) + shots.length) % shots.length;
  window.__AK_ACTIVE_STACK_SHOT[cardStateKey] = sIdx;
  const sh = shots[sIdx];
  const isStacked = shots.length > 1 || (sourceKey === 'project_lookbooks' && p.layoutStyle !== 'option2_collage');

  const hasImgs = Boolean(sh.beforeImg || sh.afterImg || sh.rec709Img || sh.baseImg);
  const hasVid = Boolean(sh.videoUrl);
  const mode = p.mediaMode || (hasVid && hasImgs ? 'both' : (hasVid && !hasImgs ? 'video' : 'image'));
  const showImgs = mode !== 'video' && (hasImgs || mode === 'image');
  const showVid = mode !== 'image' && hasVid;
  const afterSrc = resolveMediaUrl(sh.afterImg);
  const beforeSrc = resolveMediaUrl(sh.beforeImg);
  const vidSrc = resolveMediaUrl(sh.videoUrl, true);
  const aspectVal = sh.aspect || p.aspect || '2.35 / 1';
  const aspectStyle = aspectVal && /^[\d.\s/]+$/.test(String(aspectVal)) ? `aspect-ratio:${String(aspectVal).trim()};` : '';
  const rawBefore = String(sh.beforeLabel || '').trim();
  const beforeLbl = (!rawBefore || /^(original|edited)$/i.test(rawBefore)) ? 'RAW' : rawBefore;
  const rawAfter = String(sh.afterLabel || '').trim();
  const afterLbl = (!rawAfter || /^(original|edited)$/i.test(rawAfter)) ? 'GRADED' : rawAfter;
  const isDirectVideo = sh.videoUrl && (sh.videoUrl.endsWith('.mp4') || sh.videoUrl.endsWith('.mov') || sh.videoUrl.startsWith('assets/') || sh.videoUrl.startsWith('demo_assets/'));
  const hasAnyMultiStage = shots.some((s) => s.rec709Img || s.baseImg);

  const stackTopDotsHtml = shots.map((_, i) => `<span class="ak-stack-top-dot ${i === sIdx ? 'active' : ''}"></span>`).join('');
  const stackDotsHtml = shots.map((st, i) => `<button type="button" class="ak-stack-dot ${i === sIdx ? 'active' : ''}" data-stack-go="${i}" data-stack-prefix="${escapeHtml(prefix)}" data-stack-card-idx="${idx}" data-stack-id="${escapeHtml(p.id)}" data-stack-src="${escapeHtml(sourceKey)}" aria-label="${escapeHtml(st.shotTitle)}" title="${escapeHtml(st.shotTitle)}"></button>`).join('');
  const stackChipsHtml = shots.map((st, i) => {
    const chSrc = resolveMediaUrl(st.afterImg || st.beforeImg);
    return `
      <button type="button" class="ak-stack-chip ${i === sIdx ? 'active' : ''}" data-stack-go="${i}" data-stack-prefix="${escapeHtml(prefix)}" data-stack-card-idx="${idx}" data-stack-id="${escapeHtml(p.id)}" data-stack-src="${escapeHtml(sourceKey)}">
        ${chSrc ? `<img src="${escapeHtml(chSrc)}" alt="${escapeHtml(st.shotTitle)}" loading="lazy" />` : ''}
        <span>${i + 1}. ${escapeHtml(st.shotTitle)}</span>
      </button>`;
  }).join('');

  return `
  <div class="slider-stage-card ${isStacked ? 'is-stacked-ba' : ''} ${showVid && showImgs ? 'has-paired-video' : (mode === 'video' ? 'video-only-card' : '')}" data-card-id="${escapeHtml(p.id)}" data-item-src="${escapeHtml(sourceKey)}">
    <div class="${showVid && showImgs ? 'ba-media-pair' : ''}">
      ${showImgs ? `
      <div class="ba-slider multi-slider" id="${escapeHtml(prefix)}Slider_${idx}" ${aspectStyle ? `style="${escapeHtml(aspectStyle)}"` : ''}>
        <img id="${escapeHtml(prefix)}After_${idx}" src="${escapeHtml(afterSrc)}" data-ak-drive-fid="${escapeHtml(extractDriveFileId(sh.afterImg))}" alt="After" class="ba-img" draggable="false" style="${escapeHtml(buildAlignStyle(sh.afterAlign))}" />
        <div class="ba-before-wrap" id="${escapeHtml(prefix)}Wrap_${idx}">
          <img id="${escapeHtml(prefix)}Before_${idx}" src="${escapeHtml(beforeSrc)}" data-ak-drive-fid="${escapeHtml(extractDriveFileId(sh.beforeImg))}" alt="Before" class="ba-img" draggable="false" style="${escapeHtml(buildAlignStyle(sh.beforeAlign))}" />
        </div>
        <button type="button" class="ba-badge ba-badge-left" id="${escapeHtml(prefix)}RawBadge_${idx}" data-snap-prefix="${escapeHtml(prefix)}" data-snap-idx="${idx}" data-snap-pct="100">${escapeHtml(beforeLbl)}</button>
        <button type="button" class="ba-badge ba-badge-right" id="${escapeHtml(prefix)}Badge_${idx}" data-snap-prefix="${escapeHtml(prefix)}" data-snap-idx="${idx}" data-snap-pct="0">${escapeHtml(afterLbl)}</button>
        ${isStacked ? `<button type="button" class="ak-stack-top-badge" id="${escapeHtml(prefix)}StackBadge_${idx}" data-open-lookbook="${escapeHtml(p.id)}" data-open-src="${escapeHtml(sourceKey)}" title="Click to open all ${shots.length} stills side-by-side"><span>🗂 <span class="ak-stack-bnum">${sIdx + 1}</span> / ${shots.length} STILLS</span><span class="ak-stack-top-dots">${stackTopDotsHtml}</span></button>` : ''}
        <div class="ba-divider" id="${escapeHtml(prefix)}Div_${idx}">
          <div class="ba-handle">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M15 18l-6-6 6-6" transform="translate(-4, 0)" />
              <path d="M9 18l6-6-6-6" transform="translate(4, 0)" />
            </svg>
          </div>
        </div>
      </div>` : ''}
      ${showVid && vidSrc ? `
        <div class="ba-paired-video-box ${!showImgs ? 'standalone-video-box' : ''}" ${!showImgs && aspectStyle ? `style="${escapeHtml(aspectStyle)}"` : ''}>
          <div class="ba-paired-video-head">
            <span class="ba-paired-video-pill">GRADED VIDEO PREVIEW</span>
          </div>
          ${isDirectVideo
            ? `<video src="${escapeHtml(vidSrc)}" controls playsinline controlsList="nodownload" preload="metadata" class="ba-paired-video-el"></video>`
            : `<iframe src="${escapeHtml(vidSrc)}" allowfullscreen class="ba-paired-video-el"></iframe>`}
        </div>` : ''}
    </div>

    ${isStacked && shots.length > 1 ? `
    <div class="ak-stack-nav-bar" id="${escapeHtml(prefix)}StackNav_${idx}">
      <div class="ak-stack-controls">
        <button type="button" class="ak-stack-arrow" data-stack-step="-1" data-stack-prefix="${escapeHtml(prefix)}" data-stack-card-idx="${idx}" data-stack-id="${escapeHtml(p.id)}" data-stack-src="${escapeHtml(sourceKey)}" aria-label="Previous shot">‹</button>
        <div class="ak-stack-dots">${stackDotsHtml}</div>
        <button type="button" class="ak-stack-arrow" data-stack-step="1" data-stack-prefix="${escapeHtml(prefix)}" data-stack-card-idx="${idx}" data-stack-id="${escapeHtml(p.id)}" data-stack-src="${escapeHtml(sourceKey)}" aria-label="Next shot">›</button>
        <span class="ak-stack-counter" id="${escapeHtml(prefix)}StackCnt_${idx}">${sIdx + 1} / ${shots.length}</span>
        <span class="ak-stack-shot-name" id="${escapeHtml(prefix)}StackName_${idx}">• ${escapeHtml(sh.shotTitle)}</span>
      </div>
      <button type="button" class="ak-open-lookbook-btn" data-open-lookbook="${escapeHtml(p.id)}" data-open-src="${escapeHtml(sourceKey)}">⤢ Open All ${shots.length} Stills</button>
    </div>
    <div class="ak-stack-chips" id="${escapeHtml(prefix)}StackChips_${idx}">${stackChipsHtml}</div>` : ''}

    ${showImgs ? `
    <div class="stage-selector-bar">
      <div class="stage-btns" id="${escapeHtml(prefix)}StageBtns_${idx}">
        <button class="stage-btn" data-stage-prefix="${escapeHtml(prefix)}" data-stage-idx="${idx}" data-stage-id="${escapeHtml(p.id)}" data-stage-src="${escapeHtml(sourceKey)}" data-stage-shot="${sIdx}" data-stage-name="log">1. Log</button>
        <button class="stage-btn" data-stage-prefix="${escapeHtml(prefix)}" data-stage-idx="${idx}" data-stage-id="${escapeHtml(p.id)}" data-stage-src="${escapeHtml(sourceKey)}" data-stage-shot="${sIdx}" data-stage-name="rec709" style="${sh.rec709Img ? '' : 'display:none;'}">Rec.709</button>
        <button class="stage-btn" data-stage-prefix="${escapeHtml(prefix)}" data-stage-idx="${idx}" data-stage-id="${escapeHtml(p.id)}" data-stage-src="${escapeHtml(sourceKey)}" data-stage-shot="${sIdx}" data-stage-name="base" style="${sh.baseImg ? '' : 'display:none;'}">Base Grade</button>
        <button class="stage-btn active" data-stage-prefix="${escapeHtml(prefix)}" data-stage-idx="${idx}" data-stage-id="${escapeHtml(p.id)}" data-stage-src="${escapeHtml(sourceKey)}" data-stage-shot="${sIdx}" data-stage-name="advanced">${(sh.rec709Img || sh.baseImg || hasAnyMultiStage) ? 'Advanced' : 'Graded'}</button>
      </div>
    </div>` : ''}

    <div class="active-project-bar">
      <div class="proj-info">
        <span class="proj-cat-pill">${escapeHtml(p.categoryLabel || 'FEATURED DI')}</span>
        <h3>${escapeHtml(p.title)}</h3>
        <p>${escapeHtml(p.desc || '')}</p>
        ${p.testimonial ? `<blockquote style="margin:8px 0 0; padding:8px 12px; border-left:2px solid var(--amber); background:rgba(212,163,89,0.06); border-radius:0 6px 6px 0; font-size:0.82rem; font-style:italic; color:var(--text-primary);">"${escapeHtml(p.testimonial)}"</blockquote>` : ''}
      </div>
      <div class="proj-specs">
        <div class="spec-box"><span class="spec-k">Camera</span><span class="spec-v">${escapeHtml(sh.camera || 'Digital Cinema')}</span></div>
        <div class="spec-box"><span class="spec-k">Color Space</span><span class="spec-v">${escapeHtml(sh.pipeline || 'DaVinci Wide Gamut')}</span></div>
      </div>
    </div>
  </div>`;
}

function bindMultiSliders(list, prefix) {
  list.forEach((_, idx) => {
    bindSliderElement(
      document.getElementById(`${prefix}Slider_${idx}`),
      document.getElementById(`${prefix}Wrap_${idx}`),
      document.getElementById(`${prefix}Div_${idx}`),
      document.getElementById(`${prefix}RawBadge_${idx}`),
      document.getElementById(`${prefix}Badge_${idx}`)
    );
  });
}

function switchStackCardShot(prefix, cardIdx, projId, sourceKey, targetShotIdx, stepDelta) {
  const { item } = findLookbookOrBaItem(projId, sourceKey);
  if (!item) return;
  const shots = getItemShots(item);
  if (shots.length < 2) return;
  const stateKey = `${sourceKey}:${projId}`;
  const curIdx = Number(window.__AK_ACTIVE_STACK_SHOT[stateKey] || 0);
  const rawNext = stepDelta ? (curIdx + Number(stepDelta)) : Number(targetShotIdx);
  const nextIdx = ((rawNext % shots.length) + shots.length) % shots.length;
  window.__AK_ACTIVE_STACK_SHOT[stateKey] = nextIdx;
  const sh = shots[nextIdx];

  const afterEl = document.getElementById(`${prefix}After_${cardIdx}`);
  const beforeEl = document.getElementById(`${prefix}Before_${cardIdx}`);
  const rawBadge = document.getElementById(`${prefix}RawBadge_${cardIdx}`);
  const grdBadge = document.getElementById(`${prefix}Badge_${cardIdx}`);
  const rawBefore = String(sh.beforeLabel || '').trim();
  const beforeLbl = (!rawBefore || /^(original|edited)$/i.test(rawBefore)) ? 'RAW' : rawBefore;
  const rawAfter = String(sh.afterLabel || '').trim();
  const afterLbl = (!rawAfter || /^(original|edited)$/i.test(rawAfter)) ? 'GRADED' : rawAfter;

  if (afterEl) {
    applyStageImageSrc(afterEl, sh.afterImg || sh.beforeImg);
    afterEl.style.filter = 'none';
    afterEl.setAttribute('style', buildAlignStyle(sh.afterAlign));
  }
  if (beforeEl) {
    applyStageImageSrc(beforeEl, sh.beforeImg || sh.afterImg);
    beforeEl.setAttribute('style', buildAlignStyle(sh.beforeAlign));
  }
  if (rawBadge) rawBadge.textContent = beforeLbl;
  if (grdBadge) grdBadge.textContent = afterLbl;
  snapNamedSlider(prefix, cardIdx, 50);

  const stageBtnsWrap = document.getElementById(`${prefix}StageBtns_${cardIdx}`);
  if (stageBtnsWrap) {
    const recBtn = stageBtnsWrap.querySelector('[data-stage-name="rec709"]');
    const baseBtn = stageBtnsWrap.querySelector('[data-stage-name="base"]');
    if (recBtn) recBtn.style.display = sh.rec709Img ? '' : 'none';
    if (baseBtn) baseBtn.style.display = sh.baseImg ? '' : 'none';
    stageBtnsWrap.querySelectorAll('.stage-btn').forEach((b) => {
      b.dataset.stageShot = String(nextIdx);
      b.classList.toggle('active', b.dataset.stageName === 'advanced');
      if (b.dataset.stageName === 'advanced') {
        b.textContent = (sh.rec709Img || sh.baseImg) ? 'Advanced' : 'Graded';
      }
    });
  }

  const cntEl = document.getElementById(`${prefix}StackCnt_${cardIdx}`);
  if (cntEl) cntEl.textContent = `${nextIdx + 1} / ${shots.length}`;
  const nameEl = document.getElementById(`${prefix}StackName_${cardIdx}`);
  if (nameEl) nameEl.textContent = `• ${sh.shotTitle}`;
  const topBadge = document.getElementById(`${prefix}StackBadge_${cardIdx}`);
  if (topBadge) {
    const bnum = topBadge.querySelector('.ak-stack-bnum');
    if (bnum) bnum.textContent = String(nextIdx + 1);
    topBadge.querySelectorAll('.ak-stack-top-dot').forEach((d, i) => d.classList.toggle('active', i === nextIdx));
  }
  const navBar = document.getElementById(`${prefix}StackNav_${cardIdx}`);
  if (navBar) navBar.querySelectorAll('.ak-stack-dot').forEach((d, i) => d.classList.toggle('active', i === nextIdx));
  const chipsBar = document.getElementById(`${prefix}StackChips_${cardIdx}`);
  if (chipsBar) chipsBar.querySelectorAll('.ak-stack-chip').forEach((c, i) => c.classList.toggle('active', i === nextIdx));
}

function openLookbookCinemaModal(projId, sourceKey) {
  const resolved = findLookbookOrBaItem(projId, sourceKey);
  const item = resolved.item;
  if (!item) return;
  const resolvedSrc = resolved.sourceKey;
  const shots = getItemShots(item);

  let bd = document.getElementById('akLookbookCinemaBackdrop');
  if (!bd) {
    bd = document.createElement('div');
    bd.id = 'akLookbookCinemaBackdrop';
    bd.className = 'ak-lb-modal-backdrop';
    document.body.appendChild(bd);
    bd.addEventListener('click', (e) => {
      if (e.target === bd || e.target.closest('[data-close-lookbook]')) {
        bd.classList.remove('open');
      }
    });
  }

  const cardsHtml = shots.map((sh, sIdx) => {
    const afterSrc = resolveMediaUrl(sh.afterImg || sh.beforeImg);
    const beforeSrc = resolveMediaUrl(sh.beforeImg || sh.afterImg);
    const rawBefore = String(sh.beforeLabel || '').trim();
    const beforeLbl = (!rawBefore || /^(original|edited)$/i.test(rawBefore)) ? 'RAW' : rawBefore;
    const rawAfter = String(sh.afterLabel || '').trim();
    const afterLbl = (!rawAfter || /^(original|edited)$/i.test(rawAfter)) ? 'GRADED' : rawAfter;
    const asp = sh.aspect && /^[\d.\s/]+$/.test(String(sh.aspect)) ? String(sh.aspect).trim() : '2.35 / 1';
    return `
      <div class="ak-lb-shot-box">
        <div class="ba-slider" id="lbPopSlider_${sIdx}" style="aspect-ratio:${escapeHtml(asp)};">
          <img id="lbPopAfter_${sIdx}" src="${escapeHtml(afterSrc)}" data-ak-drive-fid="${escapeHtml(extractDriveFileId(sh.afterImg))}" alt="After" class="ba-img" draggable="false" style="${escapeHtml(buildAlignStyle(sh.afterAlign))}" />
          <div class="ba-before-wrap" id="lbPopWrap_${sIdx}">
            <img src="${escapeHtml(beforeSrc)}" data-ak-drive-fid="${escapeHtml(extractDriveFileId(sh.beforeImg))}" alt="Before" class="ba-img" draggable="false" style="${escapeHtml(buildAlignStyle(sh.beforeAlign))}" />
          </div>
          <button type="button" class="ba-badge ba-badge-left" id="lbPopRawBadge_${sIdx}" data-snap-prefix="lbPop" data-snap-idx="${sIdx}" data-snap-pct="100">${escapeHtml(beforeLbl)}</button>
          <button type="button" class="ba-badge ba-badge-right" id="lbPopBadge_${sIdx}" data-snap-prefix="lbPop" data-snap-idx="${sIdx}" data-snap-pct="0">${escapeHtml(afterLbl)}</button>
          <div class="ba-divider" id="lbPopDiv_${sIdx}">
            <div class="ba-handle">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M15 18l-6-6 6-6" transform="translate(-4, 0)" />
                <path d="M9 18l6-6-6-6" transform="translate(4, 0)" />
              </svg>
            </div>
          </div>
        </div>
        <div class="stage-selector-bar" style="padding:8px 12px;">
          <div class="stage-btns">
            <button class="stage-btn" data-stage-prefix="lbPop" data-stage-idx="${sIdx}" data-stage-id="${escapeHtml(item.id)}" data-stage-src="${escapeHtml(resolvedSrc)}" data-stage-shot="${sIdx}" data-stage-name="log">1. Log</button>
            ${sh.rec709Img ? `<button class="stage-btn" data-stage-prefix="lbPop" data-stage-idx="${sIdx}" data-stage-id="${escapeHtml(item.id)}" data-stage-src="${escapeHtml(resolvedSrc)}" data-stage-shot="${sIdx}" data-stage-name="rec709">Rec.709</button>` : ''}
            ${sh.baseImg ? `<button class="stage-btn" data-stage-prefix="lbPop" data-stage-idx="${sIdx}" data-stage-id="${escapeHtml(item.id)}" data-stage-src="${escapeHtml(resolvedSrc)}" data-stage-shot="${sIdx}" data-stage-name="base">Base Grade</button>` : ''}
            <button class="stage-btn active" data-stage-prefix="lbPop" data-stage-idx="${sIdx}" data-stage-id="${escapeHtml(item.id)}" data-stage-src="${escapeHtml(resolvedSrc)}" data-stage-shot="${sIdx}" data-stage-name="advanced">${(sh.rec709Img || sh.baseImg) ? 'Advanced' : 'Graded'}</button>
          </div>
        </div>
        <div class="ak-lb-shot-caption">
          <span>Frame ${sIdx + 1} / ${shots.length} • ${escapeHtml(sh.shotTitle)}</span>
          <span style="font-size:0.68rem;color:#9ca3af;font-weight:500;">${escapeHtml(sh.camera || 'DI Colour Grade')}</span>
        </div>
      </div>`;
  }).join('');

  const editBtnHtml = IS_EDIT_MODE
    ? `<button type="button" class="ak-ebtn primary xs" id="akLbPopEditBtn">🖼 Edit / Replace Stills</button>`
    : '';

  bd.innerHTML = `
    <div class="ak-lb-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(item.title)} Lookbook">
      <div class="ak-lb-modal-head">
        <div>
          <h3>${escapeHtml(item.title)} — Full Project Lookbook (${shots.length} Stills)</h3>
          <div class="ak-lb-modal-sub">${escapeHtml(item.categoryLabel || 'DI COLOUR GRADING')} • Drag Left / Right on any still to inspect RAW vs Graded</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${editBtnHtml}
          <button type="button" class="ak-ebtn xs" data-close-lookbook="1">✕ Close Lookbook</button>
        </div>
      </div>
      <div class="ak-lb-modal-grid">${cardsHtml}</div>
    </div>`;

  bd.classList.add('open');
  bindMultiSliders(shots, 'lbPop');
  const edBtn = document.getElementById('akLbPopEditBtn');
  if (edBtn) {
    edBtn.onclick = () => {
      bd.classList.remove('open');
      if (typeof window.__akOpenItemEditor === 'function') {
        window.__akOpenItemEditor(resolvedSrc, item.id);
      }
    };
  }
}

function _renderMultiGridInto(containerEl, list, prefix, sourceKey = 'before_after') {
  if (!containerEl) return;
  containerEl.innerHTML = list.map((p, idx) => buildSliderCardHtml(p, idx, prefix, sourceKey)).join('');
  bindMultiSliders(list, prefix);
}

function snapNamedSlider(prefix, idx, pct) {
  const wr = document.getElementById(`${prefix}Wrap_${idx}`);
  const dv = document.getElementById(`${prefix}Div_${idx}`);
  const rawB = document.getElementById(`${prefix}RawBadge_${idx}`);
  const grdB = document.getElementById(`${prefix}Badge_${idx}`);
  if (!wr || !dv) return;
  wr.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  dv.style.left = `${pct}%`;
  if (rawB) rawB.style.opacity = pct < 12 ? '0.28' : '1';
  if (grdB) grdB.style.opacity = pct > 88 ? '0.28' : '1';
}

function setNamedStage(prefix, idx, projId, stage, btnEl) {
  const srcKey = (btnEl && btnEl.dataset && btnEl.dataset.stageSrc) || 'before_after';
  const { item: parentProj } = findLookbookOrBaItem(projId, srcKey);
  if (!parentProj) return;
  const shots = getItemShots(parentProj);
  const shotIdxAttr = btnEl && btnEl.dataset ? Number(btnEl.dataset.stageShot || 0) : 0;
  const proj = shots[shotIdxAttr] || shots[0] || parentProj;
  const img = document.getElementById(`${prefix}After_${idx}`);
  const badge = document.getElementById(`${prefix}Badge_${idx}`);
  if (!img || !badge) return;
  btnEl.parentElement.querySelectorAll('.stage-btn').forEach((b) => b.classList.remove('active'));
  btnEl.classList.add('active');
  if (stage === 'log') {
    const rawBefore = proj.beforeImg || proj.afterImg;
    const beforeSibling = document.querySelector(`#${prefix}Wrap_${idx} img`);
    if (beforeSibling && beforeSibling.complete && beforeSibling.naturalWidth > 0 && String(beforeSibling.src || '').startsWith('data:image/')) {
      const bfFid = extractDriveFileId(rawBefore);
      if (bfFid) window.__AK_DRIVE_IMG_CACHE[bfFid] = beforeSibling.src;
    }
    applyStageImageSrc(img, rawBefore);
    img.style.filter = 'none';
    badge.textContent = String(proj.beforeLabel || 'LOG').toUpperCase() === 'RAW' ? 'LOG' : (proj.beforeLabel || 'LOG');
  } else if (stage === 'rec709') {
    applyStageImageSrc(img, proj.rec709Img || proj.afterImg);
    img.style.filter = proj.rec709Img ? 'none' : 'saturate(0.65) contrast(0.88) brightness(1.04)';
    badge.textContent = 'REC.709';
  } else if (stage === 'base') {
    applyStageImageSrc(img, proj.baseImg || proj.afterImg);
    img.style.filter = proj.baseImg ? 'none' : 'saturate(0.84) contrast(0.95) brightness(1.01)';
    badge.textContent = 'BASE GRADE';
  } else {
    applyStageImageSrc(img, proj.afterImg || proj.beforeImg);
    img.style.filter = 'none';
    badge.textContent = String(proj.afterLabel || 'GRADED').toUpperCase();
  }
}

function applyBaDisplaySettings(el) {
  if (!el) return;
  const s = (APP_DATA && APP_DATA.ba_settings) || {};
  const h = Number(s.media_height || 0);
  if (h >= 200 && h <= 800) {
    el.classList.add('has-custom-height');
    el.style.setProperty('--ba-media-height', `${h}px`);
  } else {
    el.classList.remove('has-custom-height');
    el.style.removeProperty('--ba-media-height');
  }
  const w = Number(s.card_width_pct || 100);
  if (w >= 50 && w <= 100) {
    el.style.setProperty('--ba-card-max-width', `${w}%`);
  } else {
    el.style.removeProperty('--ba-card-max-width');
  }
}

function renderMultiBeforeAfter() {
  const visible = (APP_DATA.before_after || []).filter(isPublicItem);
  const multiGrid = document.getElementById('fullMultiBaGrid') || document.getElementById('multiBaGrid');
  if (multiGrid) {
    applyBaDisplaySettings(multiGrid);
    const archiveVisible = visible.filter((p) => p.archivePage !== false);
    const list = activeFilter === 'all'
      ? archiveVisible
      : archiveVisible.filter((p) => p.category === activeFilter);
    _renderMultiGridInto(multiGrid, list, 'full');
  }
  const mainGrid = document.getElementById('mainMultiBaGrid');
  if (mainGrid) {
    applyBaDisplaySettings(mainGrid);
    const dl = APP_DATA.display_limits || {};
    const mainLimit = dl.ba_home_limit !== undefined
      ? Number(dl.ba_home_limit)
      : (APP_DATA.ba_settings && Number(APP_DATA.ba_settings.main_limit) ? Number(APP_DATA.ba_settings.main_limit) : 6);
    const featured = visible.filter((p) => p.mainPage !== false);
    const adminShowAll = IS_EDIT_MODE && !window.__AK_PREVIEW_MAIN_ONLY__;
    const pool = adminShowAll
      ? visible
      : (window.__AK_PREVIEW_MAIN_ONLY__
        ? featured.filter((p) => !p.hidden && p.visibility !== 'PRIVATE DRAFT')
        : featured);
    const catTabs = !multiGrid ? document.getElementById('categoryTabs') : null;
    if (catTabs) {
      catTabs.querySelectorAll('.tab-btn[data-category]').forEach((btn) => {
        const cat = btn.dataset.category;
        if (cat === 'all') {
          btn.style.display = '';
          return;
        }
        const count = pool.filter((p) => p.category === cat).length;
        const show = IS_EDIT_MODE || count > 0;
        btn.style.display = show ? '' : 'none';
        if (!show && activeFilter === cat) {
          activeFilter = 'all';
          catTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
          catTabs.querySelector('.tab-btn[data-category="all"]')?.classList.add('active');
        }
      });
    }
    const filtered = activeFilter === 'all' ? pool : pool.filter((p) => p.category === activeFilter);
    const list = (!adminShowAll && mainLimit > 0) ? filtered.slice(0, mainLimit) : filtered;
    _renderMultiGridInto(mainGrid, list, 'main');
  }
}

function buildLookbookCollageCardHtml(lb) {
  const shots = getItemShots(lb);
  const s0 = shots[0] || {};
  const s1 = shots[1] || s0;
  const s2 = shots[2] || s1;
  const p0 = resolveMediaUrl(s0.afterImg || s0.beforeImg);
  const p1 = resolveMediaUrl(s1.afterImg || s1.beforeImg);
  const p2 = resolveMediaUrl(s2.afterImg || s2.beforeImg);
  const extraCount = Math.max(0, shots.length - 3);
  const dots = shots.map((_, i) => `<span class="ak-stack-top-dot ${i === 0 ? 'active' : ''}"></span>`).join('');
  return `
    <div class="ak-lb-collage-card" data-item-id="${escapeHtml(lb.id)}" data-item-src="project_lookbooks">
      <div class="ak-lb-collage-media" data-open-lookbook="${escapeHtml(lb.id)}" data-open-src="project_lookbooks" title="Click to open all ${shots.length} stills with interactive RAW ↔ Graded sliders">
        <span class="ak-lb-collage-pill">OPTION 2 • ${shots.length} STILLS</span>
        <div class="ak-lb-collage-main">
          ${p0 ? `<img src="${escapeHtml(p0)}" data-ak-drive-fid="${escapeHtml(extractDriveFileId(s0.afterImg || s0.beforeImg))}" alt="${escapeHtml(lb.title)}" loading="lazy" />` : ''}
        </div>
        <div class="ak-lb-collage-side">
          <div class="ak-lb-collage-sub">
            ${p1 ? `<img src="${escapeHtml(p1)}" data-ak-drive-fid="${escapeHtml(extractDriveFileId(s1.afterImg || s1.beforeImg))}" alt="Shot 2" loading="lazy" />` : ''}
          </div>
          <div class="ak-lb-collage-sub">
            ${p2 ? `<img src="${escapeHtml(p2)}" data-ak-drive-fid="${escapeHtml(extractDriveFileId(s2.afterImg || s2.beforeImg))}" alt="Shot 3" loading="lazy" />` : ''}
            ${extraCount > 0 ? `<div class="ak-lb-more-tile">+${extraCount} more</div>` : ''}
          </div>
        </div>
      </div>
      <div class="ak-lb-collage-body">
        <div class="ak-lb-collage-meta">
          <span class="proj-cat-pill" style="display:inline-block;margin:0;">${escapeHtml(lb.categoryLabel || 'PROJECT LOOKBOOK')}</span>
          <span style="display:inline-flex;align-items:center;gap:5px;font-size:0.7rem;color:#fde68a;font-weight:700;">
            <span class="ak-stack-top-dots">${dots}</span> ${shots.length} Stills
          </span>
        </div>
        <h3>${escapeHtml(lb.title)}</h3>
        <p>${escapeHtml(lb.desc || '')}</p>
        <div style="margin-top:4px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="ak-open-lookbook-btn" data-open-lookbook="${escapeHtml(lb.id)}" data-open-src="project_lookbooks">⤢ Open All ${shots.length} Stills ↗</button>
          <span style="font-size:0.68rem;color:#9ca3af;">Click to launch full RAW ↔ Graded sliders</span>
        </div>
      </div>
    </div>`;
}

function renderProjectLookbooksInto(containerEl, list, prefix) {
  if (!containerEl) return;
  if (!list.length) {
    containerEl.innerHTML = IS_EDIT_MODE
      ? '<div style="grid-column:1/-1; text-align:center; padding:28px; border:1px dashed rgba(212,163,89,0.4); border-radius:12px; color:var(--text-secondary);">No Project Lookbooks yet. Click <strong>+ Add Option 3 Lookbook</strong> or <strong>+ Add Option 2 Collage</strong> above to create one.</div>'
      : '';
    return;
  }
  const sliderItems = [];
  containerEl.innerHTML = list.map((lb) => {
    if (lb.layoutStyle === 'option2_collage') {
      return buildLookbookCollageCardHtml(lb);
    }
    const sIdx = sliderItems.length;
    sliderItems.push(lb);
    return buildSliderCardHtml(lb, sIdx, prefix, 'project_lookbooks');
  }).join('');
  bindMultiSliders(sliderItems, prefix);
}

function renderProjectLookbooks() {
  const allLb = (APP_DATA.project_lookbooks || []).filter(isPublicItem);
  const homeGrid = document.getElementById('lookbookGrid');
  const fullGrid = document.getElementById('fullLookbookGrid');
  if (homeGrid) {
    const dl = APP_DATA.display_limits || {};
    const lim = dl.lookbooks_home_limit !== undefined ? Number(dl.lookbooks_home_limit) : 4;
    const adminShowAll = IS_EDIT_MODE && !window.__AK_PREVIEW_MAIN_ONLY__;
    const pool = adminShowAll ? allLb : allLb.filter((x) => x.mainPage !== false);
    const list = (!adminShowAll && lim > 0) ? pool.slice(0, lim) : pool;
    renderProjectLookbooksInto(homeGrid, list, 'lbHome');
  }
  if (fullGrid) {
    const arc = allLb.filter((x) => x.archivePage !== false);
    const filtered = activeLookbookFilter === 'all'
      ? arc
      : arc.filter((x) => (x.layoutStyle || 'option3_stack') === activeLookbookFilter);
    renderProjectLookbooksInto(fullGrid, filtered, 'lbFull');
  }
}

function renderShowreelSection() {
  const wrap = document.getElementById('showreelPlayerWrap');
  const box = document.getElementById('showreelPlayer');
  if (!wrap || !box) return;
  const reels = APP_DATA.reels || {};
  const items = (reels.items || []).filter((r) => r && r.url && (IS_EDIT_MODE || (!r.hidden && r.visibility !== 'PRIVATE DRAFT')));
  const primary = items.find((r) => r.is_primary) || items[0] || reels.main_showreel || Object.values(reels).find((r) => r && r.url && !Array.isArray(r)) || null;
  const url = primary && primary.url ? String(primary.url).trim() : '';
  if (!url) {
    if (!IS_EDIT_MODE && !IS_DEMO_MODE) {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = '';
    box.innerHTML = `<div class="showreel-placeholder"><p class="placeholder-title">2026 DI Colorist Showreel</p><p class="placeholder-sub">Add a master MP4 or Vimeo/YouTube link using the Showreel editor.</p></div>`;
    return;
  }
  wrap.style.display = '';
  const resolved = resolveMediaUrl(url, true);
  if (!resolved) {
    wrap.style.display = 'none';
    return;
  }
  if (url.endsWith('.mp4') || url.endsWith('.mov') || url.startsWith('assets/') || url.startsWith('demo_assets/')) {
    box.innerHTML = `<video src="${escapeHtml(resolved)}" controls playsinline controlsList="nodownload" preload="metadata" style="width:100%; height:100%; display:block;"></video>`;
  } else {
    box.innerHTML = `<iframe src="${escapeHtml(resolved)}" allowfullscreen title="${escapeHtml(primary.title || '2026 DI Colorist Showreel')}" style="width:100%; height:100%; border:0; display:block;"></iframe>`;
  }
}

function renderContactAndCv() {
  const p = APP_DATA.profile || {};
  document.querySelectorAll('.brand-name').forEach((el) => { if (p.name) el.textContent = p.name.toUpperCase(); });
  document.querySelectorAll('.brand-role').forEach((el) => { if (p.role) el.textContent = p.role.toUpperCase(); });
  const safeImdb = safeUrl(p.imdb_url, false);
  if (safeImdb) {
    document.querySelectorAll('a[href*="imdb.com/name/"]').forEach((a) => { a.href = safeImdb; });
  }
  const safeIg = safeUrl(p.instagram_url, false);
  if (safeIg) {
    document.querySelectorAll('a[href*="instagram.com/"]').forEach((a) => {
      if (!a.classList.contains('ig-tile')) a.href = safeIg;
    });
  }
  const resumeBtn = document.getElementById('resumePdfBtn');
  if (resumeBtn) {
    const safePdf = safeUrl(p.resume_pdf, true);
    if (safePdf) {
      resumeBtn.href = safePdf;
      resumeBtn.style.display = '';
    } else {
      resumeBtn.style.display = 'none';
    }
  }
  const c = APP_DATA.contact || {};
  const detailsEl = document.getElementById('contactDetails');
  if (detailsEl) {
    const loc = c.location || 'Mumbai, India';
    const phoneRaw = String(c.phone || '').trim();
    const emailRaw = String(c.email || '').trim();
    const parts = [`<span>${escapeHtml(loc)}</span>`];
    if (phoneRaw) {
      const phones = phoneRaw.split(/[,;|/]+/).map((s) => s.trim()).filter(Boolean);
      const phoneLinks = phones.map((num) => {
        const cleanTel = num.replace(/[^\d+]/g, '');
        return cleanTel ? `<a href="tel:${escapeHtml(cleanTel)}" class="contact-detail-link">${escapeHtml(num)}</a>` : escapeHtml(num);
      }).join(' &bull; ');
      if (phoneLinks) parts.push(`<span>Phone: ${phoneLinks}</span>`);
    }
    if (emailRaw) {
      const emails = emailRaw.split(/[,;|]+/).map((s) => s.trim()).filter(Boolean);
      const emailLinks = emails.map((em) => `<a href="mailto:${escapeHtml(em)}" class="contact-detail-link">${escapeHtml(em)}</a>`).join(' &bull; ');
      if (emailLinks) parts.push(`<span>Email: ${emailLinks}</span>`);
    }
    detailsEl.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;">${parts.join('<span style="opacity:0.45;">•</span>')}</div>`;
  }
}

function applyPublicSectionVisibility() {
  const sv = APP_DATA.section_visibility || {};
  const hasBa = (APP_DATA.before_after || []).length > 0;
  const hasLb = (APP_DATA.project_lookbooks || []).filter(isPublicItem).length > 0;
  const hasAi = (APP_DATA.ai_shots || []).length > 0;
  const baSec = document.getElementById('before-after');
  if (baSec) {
    if (sv.before_after === false || (!hasBa && !IS_EDIT_MODE && !IS_DEMO_MODE)) {
      baSec.style.display = 'none';
    }
  }
  const lbSec = document.getElementById('project-lookbooks');
  const showLbPublic = sv.project_lookbooks !== false && (hasLb || IS_EDIT_MODE || IS_DEMO_MODE);
  if (lbSec) {
    lbSec.style.display = showLbPublic ? '' : 'none';
  }
  document.querySelectorAll('.nav-links a[href="lookbooks.html"], .nav-links a[href="#project-lookbooks"]').forEach((a) => {
    a.style.display = showLbPublic ? '' : 'none';
  });
  const aiSec = document.getElementById('ai-work');
  if (aiSec) {
    if (sv.ai_vfx === false || (!hasAi && !IS_EDIT_MODE && !IS_DEMO_MODE)) {
      aiSec.style.display = 'none';
    }
  }
  const heroBaBtn = document.getElementById('heroBaBtn');
  if (heroBaBtn && !hasBa && !IS_EDIT_MODE && !IS_DEMO_MODE) {
    heroBaBtn.style.display = 'none';
  }
}

function scrollBrands(dir) {
  const grid = document.getElementById('brandPartnersGrid');
  if (!grid) return;
  grid.scrollBy({ left: dir * 320, behavior: 'smooth' });
}

function renderInstagramFeed() {
  const grid = document.getElementById('igTriptychGrid');
  if (!grid) return;
  const isSeparateIg = document.body.dataset.fullInstagram === '1';
  const list = (APP_DATA.instagram_posts || []).filter((x) => (IS_EDIT_MODE || !x.hidden) && (isSeparateIg ? x.archivePage !== false : x.mainPage !== false));
  if (!list.length) {
    grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:32px; color:var(--text-secondary);">No Instagram posts added yet.</div>';
    return;
  }
  grid.innerHTML = list.map((item) => {
    const igHref = safeUrl(item.url, false) || safeUrl(APP_DATA.profile && APP_DATA.profile.instagram_url, false) || 'https://www.instagram.com/finaltouchpost/';
    const igThumb = resolveMediaUrl(item.thumb);
    const asp = /^[\d.\s/]+$/.test(String(item.aspect || '')) ? String(item.aspect).trim() : '1 / 1';
    return `
    <a href="${escapeHtml(igHref)}" data-item-id="${escapeHtml(item.id || '')}" target="_blank" rel="noopener noreferrer" class="ig-tile" style="aspect-ratio: ${escapeHtml(asp)};">
      <img src="${escapeHtml(igThumb)}" alt="Instagram Post" loading="lazy" />
      <span class="ig-tile-badge">${item.is_reel !== false ? '▶' : '⊞'}</span>
    </a>
  `;
  }).join('');
}

function renderBrandPartners() {
  const wrap = document.getElementById('brandPartnersWrap');
  const grid = document.getElementById('brandPartnersGrid');
  if (!wrap || !grid) return;
  const list = (APP_DATA.brand_partners || []).filter((b) => IS_EDIT_MODE || !b.hidden);
  if (!list.length && !IS_EDIT_MODE) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = '';
  grid.innerHTML = list.map((b) => {
    const bLogo = resolveMediaUrl(b.logo);
    return `
    <div class="brand-partner-pill ${b.hidden ? 'is-hidden-item' : ''}" data-item-id="${escapeHtml(b.id || '')}" title="${escapeHtml(b.name)}">
      <img src="${escapeHtml(bLogo)}" alt="${escapeHtml(b.name)}" class="brand-partner-logo" loading="lazy" />
      <span class="brand-partner-name">${escapeHtml(b.name)}</span>
    </div>
  `;
  }).join('');
}

async function initApp() {
  const menuBtn = document.getElementById('mobileMenuBtn');
  const nav = document.getElementById('navLinks');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        nav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const isPublicSyncNeeded = !GAS_BRIDGE && !IS_DEMO_MODE && !IS_EDIT_MODE && CLOUD_API_URL;
  const cloudFetchPromise = isPublicSyncNeeded
    ? fetch(`${CLOUD_API_URL}?action=public_data&t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
    : null;

  try {
    if (window.__AK_PRELOADED_DATA__) {
      APP_DATA = window.__AK_PRELOADED_DATA__;
    } else if (GAS_BRIDGE) {
      APP_DATA = await new Promise((resolve, reject) => {
        google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).getPortfolioForPreview('');
      });
    } else {
      const dataFile = IS_DEMO_MODE ? 'demo_portfolio_data.json' : 'portfolio_data.json';
      const res = await fetch(`${dataFile}?t=${Date.now()}`);
      if (res.ok) {
        APP_DATA = await res.json();
      }
    }
  } catch (_) {}

  function ensureStableIds() {
    [['before_after','ba'],['project_lookbooks','lb'],['imdb_credits','imdb'],['upcoming','up'],['ai_shots','ai'],['brand_partners','br'],['instagram_posts','ig']].forEach(([k, pfx]) => {
      (APP_DATA[k] || []).forEach((item, idx) => {
        if (item && !item.id) item.id = `${pfx}-${idx}-${(item.title || item.name || item.film || '').toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,12) || 'item'}`;
      });
    });
  }

  function renderAllSections() {
    ensureStableIds();
    activeProjectId = (APP_DATA.before_after && APP_DATA.before_after[0]) ? APP_DATA.before_after[0].id : '';
    renderShowreelSection();
    renderBrandPartners();
    renderInstagramFeed();
    renderProjects();
    renderMultiBeforeAfter();
    renderProjectLookbooks();
    renderNodes();
    updateNodeVisual();
    renderAiWork();
    renderUpcoming();
    renderImdbCredits();
    renderProjectDetailPage();
    renderSkills();
    renderContactAndCv();
    applyPublicSectionVisibility();
    if (GAS_BRIDGE) {
      document.querySelectorAll('img[src]').forEach((img) => {
        const raw = img.getAttribute('src') || '';
        if (raw.startsWith('assets/') || raw.startsWith('demo_assets/')) {
          img.src = resolveMediaUrl(raw, false);
        }
      });
    }
    prewarmDriveImages();
  }

  window.renderAllSections = renderAllSections;
  renderAllSections();

  if (IS_EDIT_MODE && IS_LOCAL_HOST && !window.__AK_EDITOR_LOADED__) {
    window.__AK_EDITOR_LOADED__ = true;
    const s = document.createElement('script');
    s.src = 'editor.js?v=20261210k';
    document.body.appendChild(s);
  }

  let _lastPublicSyncAt = Date.now();
  const applyPublicSnapshotIfNewer = (cloudJson, allowSameRevDiff = false) => {
    if (!cloudJson || !cloudJson.ok || !cloudJson.portfolio) return false;
    const cp = cloudJson.portfolio;
    const localRev = Number(APP_DATA.revision || 0);
    const cloudRev = Number(cp.revision || 0);
    if (cloudRev <= 0 || cloudRev < localRev) return false;
    const changed = cloudRev > localRev || (allowSameRevDiff && String(cp.updated_at || '') !== String(APP_DATA.updated_at || ''));
    if (cloudRev === localRev && !allowSameRevDiff) {
      // Initial boot: hydrate authoritative Drive payload if static baseline rev equals Drive rev
      APP_DATA = cp;
      renderAllSections();
      if (typeof window.__akDecoratePage === 'function') window.__akDecoratePage();
      return true;
    }
    if (changed) {
      APP_DATA = cp;
      renderAllSections();
      if (typeof window.__akDecoratePage === 'function') window.__akDecoratePage();
      return true;
    }
    return false;
  };

  // Live Cloud Sync: started in parallel at page boot with <0.5s CacheService GAS cache
  if (cloudFetchPromise) {
    try {
      const cloudJson = await cloudFetchPromise;
      applyPublicSnapshotIfNewer(cloudJson, false);
      _lastPublicSyncAt = Date.now();
    } catch (_) {}
  }

  // Live auto-refresh when switching back to Client Preview tab (catches new uploads, edits & deletes immediately)
  if (isPublicSyncNeeded && !window.__AK_PUBLIC_LIVE_FOCUS_BOUND__) {
    window.__AK_PUBLIC_LIVE_FOCUS_BOUND__ = true;
    let _syncInFlight = false;
    const syncPublicNow = async (forceCheck = false) => {
      if (_syncInFlight || document.hidden) return;
      if (!forceCheck && Date.now() - _lastPublicSyncAt < 6000) return;
      _syncInFlight = true;
      _lastPublicSyncAt = Date.now();
      try {
        const res = await fetch(`${CLOUD_API_URL}?action=public_data&t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const j = await res.json();
          applyPublicSnapshotIfNewer(j, true);
        }
      } catch (_) {} finally {
        _syncInFlight = false;
      }
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncPublicNow(false);
    });
    window.addEventListener('focus', () => syncPublicNow(false));
  }
}

document.addEventListener('error', (e) => {
  const t = e.target;
  if (!t || t.tagName !== 'IMG') return;
  if (t.classList && t.classList.contains('skill-icon')) {
    t.style.display = 'none';
    return;
  }
  recoverDriveImageElement(t);
}, true);

document.addEventListener('click', (e) => {
  const brandBtn = e.target.closest && e.target.closest('[data-brand-scroll]');
  if (brandBtn) {
    scrollBrands(Number(brandBtn.dataset.brandScroll || 0));
    return;
  }
  const projCard = e.target.closest && e.target.closest('[data-select-project]');
  if (projCard) {
    selectProject(projCard.dataset.selectProject);
    return;
  }
  const nodeBox = e.target.closest && e.target.closest('[data-toggle-node]');
  if (nodeBox) {
    toggleNode(nodeBox.dataset.toggleNode);
    return;
  }
  const snapBtn = e.target.closest && e.target.closest('[data-snap-prefix]');
  if (snapBtn) {
    snapNamedSlider(snapBtn.dataset.snapPrefix, Number(snapBtn.dataset.snapIdx), Number(snapBtn.dataset.snapPct));
    return;
  }
  const stageBtn = e.target.closest && e.target.closest('[data-stage-prefix]');
  if (stageBtn) {
    setNamedStage(stageBtn.dataset.stagePrefix, Number(stageBtn.dataset.stageIdx), stageBtn.dataset.stageId, stageBtn.dataset.stageName, stageBtn);
    return;
  }
  const stackDotBtn = e.target.closest && e.target.closest('[data-stack-go]');
  if (stackDotBtn) {
    switchStackCardShot(stackDotBtn.dataset.stackPrefix, Number(stackDotBtn.dataset.stackCardIdx), stackDotBtn.dataset.stackId, stackDotBtn.dataset.stackSrc || 'before_after', Number(stackDotBtn.dataset.stackGo), 0);
    return;
  }
  const stackStepBtn = e.target.closest && e.target.closest('[data-stack-step]');
  if (stackStepBtn) {
    switchStackCardShot(stackStepBtn.dataset.stackPrefix, Number(stackStepBtn.dataset.stackCardIdx), stackStepBtn.dataset.stackId, stackStepBtn.dataset.stackSrc || 'before_after', 0, Number(stackStepBtn.dataset.stackStep));
    return;
  }
  const openLbBtn = e.target.closest && e.target.closest('[data-open-lookbook]');
  if (openLbBtn && !e.target.closest('.ak-card-ctrls')) {
    openLookbookCinemaModal(openLbBtn.dataset.openLookbook, openLbBtn.dataset.openSrc || 'project_lookbooks');
    return;
  }
  const lbFilterBtn = e.target.closest && e.target.closest('[data-lb-filter]');
  if (lbFilterBtn) {
    activeLookbookFilter = lbFilterBtn.dataset.lbFilter || 'all';
    document.querySelectorAll('#lookbookFilterTabs .tab-btn').forEach((b) => b.classList.remove('active'));
    lbFilterBtn.classList.add('active');
    renderProjectLookbooks();
    if (typeof window.__akDecoratePage === 'function') window.__akDecoratePage();
  }
});

initApp();
