const IS_DEMO_MODE = new URLSearchParams(window.location.search).get('demo') === '1';
const IS_EDIT_MODE = new URLSearchParams(window.location.search).get('edit') === '1';
const GAS_BRIDGE = typeof google !== 'undefined' && google.script && google.script.run;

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
    afterImg.src = proj.beforeImg;
    afterImg.style.filter = 'none';
    if (badge) badge.textContent = 'STAGE 1 • LOG FOOTAGE';
  } else if (stage === 'rec709') {
    afterImg.src = proj.rec709Img || proj.afterImg;
    afterImg.style.filter = proj.rec709Img ? 'none' : 'saturate(0.65) contrast(0.88) brightness(1.04)';
    if (badge) badge.textContent = 'STAGE 2 • REC.709';
  } else if (stage === 'base') {
    afterImg.src = proj.baseImg || proj.afterImg;
    afterImg.style.filter = proj.baseImg ? 'none' : 'saturate(0.84) contrast(0.95) brightness(1.01)';
    if (badge) badge.textContent = 'STAGE 3 • BASE GRADE';
  } else {
    afterImg.src = proj.afterImg;
    afterImg.style.filter = 'none';
    if (badge) badge.textContent = 'STAGE 4 • ADVANCED GRADE';
  }
}

document.getElementById('stageSelectorBar')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.stage-btn');
  if (!btn) return;
  setGradingStage(btn.dataset.stage);
});

function selectProject(id) {
  const proj = APP_DATA.before_after.find((p) => p.id === id);
  if (!proj) return;
  activeProjectId = id;
  beforeImg.src = proj.beforeImg;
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
  const baseList = isFullPage
    ? APP_DATA.before_after
    : APP_DATA.before_after.filter((p) => p.mainPage !== false);
  const filtered = activeFilter === 'all'
    ? baseList
    : baseList.filter((p) => p.category === activeFilter);

  grid.innerHTML = filtered.map((p) => `
    <div class="project-card ${p.id === activeProjectId ? 'active' : ''}" onclick="selectProject('${p.id}')">
      <div class="project-thumb-wrap">
        <img src="${p.afterImg}" alt="${p.title}" draggable="false" />
      </div>
      <div class="project-card-body">
        <span class="cat">${p.categoryLabel}</span>
        <h4>${p.title}</h4>
        <p>${p.camera}</p>
      </div>
    </div>
  `).join('');
}

document.getElementById('categoryTabs')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  activeFilter = btn.dataset.category;
  const firstMatch = activeFilter === 'all'
    ? APP_DATA.before_after[0]
    : APP_DATA.before_after.find((p) => p.category === activeFilter);
  if (firstMatch && baSlider) selectProject(firstMatch.id);
  else renderProjects();
  renderMultiBeforeAfter();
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
      <div class="node-box ${isOn ? 'active' : 'bypassed'}" onclick="toggleNode('${n.id}')">
        <div class="node-box-top">
          <span class="node-num">NODE ${n.num}</span>
          <span class="node-status">${isOn ? 'ON' : 'OFF'}</span>
        </div>
        <h5>${n.name}</h5>
        <p>${n.desc}</p>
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
  const grid = document.getElementById('aiGrid');
  if (!grid) return;
  const shots = APP_DATA.ai_shots || [];
  const capabilities = APP_DATA.ai_work || FALLBACK_DATA.ai_work;

  const shotCards = shots.map((item) => {
    const ytHref = buildYouTubeTimestampUrl(item.youtube_url, item.start_seconds);
    const timeLabel = item.start_seconds ? `Starts at ${formatSec(item.start_seconds)}` : 'Watch on YouTube';
    return `
      <div class="ai-card ai-shot-card">
        ${item.poster ? `<div class="ai-shot-thumb"><img src="${item.poster}" alt="${item.film}" draggable="false" /></div>` : ''}
        <div class="ai-shot-body">
          <span class="ai-tag">${item.shots || 'AI SHOTS & DI'}</span>
          <h4>${item.film}</h4>
          <p>${item.desc}</p>
          <a href="${ytHref}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="margin-top:12px;">
            Watch Exact Scene on YouTube (${timeLabel}) ↗
          </a>
        </div>
      </div>
    `;
  }).join('');

  const capCards = capabilities.map((item) => `
    <div class="ai-card">
      <span class="ai-tag">${item.tag}</span>
      <h4>${item.title}</h4>
      <p>${item.desc}</p>
    </div>
  `).join('');

  grid.innerHTML = shotCards + capCards;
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
  const badgeTxt = isImdb ? 'IMDb Listed' : (u.imdb_status || 'Independent Project');
  const detailUrl = getProjectDetailUrl(u.id || u.title, 'upcoming');
  const release = u.expected_release || u.year || '';
  const typeTxt = [u.project_type || u.format, u.language, release].filter(Boolean).join(' • ');
  return `
    <a href="${detailUrl}" class="upcoming-card ${u.poster ? '' : 'no-poster'}" style="text-decoration:none; color:inherit;">
      ${u.poster ? `<img src="${u.poster}" alt="${u.title}" draggable="false" />` : ''}
      <div class="upcoming-body">
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
          <span class="status-pill">${u.status || 'In Post-Production'}</span>
          <span class="status-pill" style="border-color:rgba(212,163,89,0.4); color:var(--amber);">${badgeTxt}</span>
        </div>
        <h4>${u.title}</h4>
        ${typeTxt ? `<span class="meta">${typeTxt}</span>` : ''}
        ${u.role ? `<div style="font-size:0.8rem; color:var(--amber); margin-top:4px;">Role: ${u.role}</div>` : ''}
        ${u.description ? `<p>${u.description}</p>` : (u.note ? `<p>${u.note}</p>` : '')}
      </div>
    </a>
  `;
}

function renderUpcoming() {
  const imdbGrid = document.getElementById('upcomingImdbGrid');
  const indGrid = document.getElementById('upcomingIndependentGrid');
  const legacyGrid = document.getElementById('upcomingGrid');
  const items = (APP_DATA.upcoming || []).filter(isUpcomingPublic);

  if (imdbGrid && indGrid) {
    const imdbList = items.filter((u) => u.imdb_status === 'IMDb Listed' && Boolean(u.imdb_url));
    const indList = items.filter((u) => !(u.imdb_status === 'IMDb Listed' && Boolean(u.imdb_url)));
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
  const listingBadge = isImdbListed ? 'IMDb Listed Project' : (proj.imdb_status || 'Independently Added Project');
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

  root.innerHTML = `
    ${proj.banner ? `<img src="${proj.banner}" alt="${proj.title} Banner" class="proj-banner" />` : ''}
    <div class="proj-layout">
      <div>
        ${proj.poster ? `<img src="${proj.poster}" alt="${proj.title}" class="proj-poster" />` : ''}
      </div>
      <div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          ${proj.status ? `<span class="status-pill">${proj.status}</span>` : ''}
          <span class="status-pill" style="border-color:rgba(212,163,89,0.45); color:var(--amber);">${listingBadge}</span>
        </div>
        <h1 class="compact-h1" style="margin-bottom:10px;">${proj.title}</h1>
        ${proj.description ? `<p class="compact-bio" style="margin-bottom:16px;">${proj.description}</p>` : ''}
        <div class="proj-meta-grid">
          ${metaFields.map(([k, v]) => `<div class="proj-meta-box"><span class="proj-meta-k">${k}</span><div class="proj-meta-v">${v}</div></div>`).join('')}
        </div>
        <div class="hero-cta" style="margin-top:16px;">
          ${proj.trailer_url ? `<a href="${proj.trailer_url}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Watch Trailer / Teaser ↗</a>` : ''}
          ${proj.official_url ? `<a href="${proj.official_url}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Official Project Link ↗</a>` : ''}
          ${proj.imdb_url ? `<a href="${proj.imdb_url}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">View on IMDb ↗</a>` : ''}
        </div>
      </div>
    </div>
    ${linkedBa.length ? `
      <div style="margin-top:32px;">
        <h3 style="margin-bottom:14px;">Approved Before / After DI Stills</h3>
        <div class="multi-ba-grid">
          ${linkedBa.map((b) => `
            <div class="ba-card" style="padding:14px;">
              <h4 style="margin:0 0 8px;">${b.title}</h4>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                ${b.beforeImg ? `<img src="${b.beforeImg}" alt="Before" style="width:100%; border-radius:6px;" />` : ''}
                ${b.afterImg ? `<img src="${b.afterImg}" alt="After" style="width:100%; border-radius:6px;" />` : ''}
              </div>
            </div>
          `).join('')}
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
});

function matchesImdbFilter(c) {
  const t = (c.type || '').toLowerCase();
  if (activeImdbFilter === 'all') return true;
  if (activeImdbFilter === 'feature') return t.includes('feature') && !t.includes('upcoming');
  if (activeImdbFilter === 'series') return t.includes('series');
  if (activeImdbFilter === 'short_mv') return t.includes('short') || t.includes('music video');
  if (activeImdbFilter === 'upcoming') return t.includes('upcoming') || c.year === 'Upcoming';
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
  const upPosters = document.getElementById('imdbUpcomingPosters');
  if (!grid) return;

  const isUpcomingItem = (c) =>
    String(c.type || '').toLowerCase().includes('upcoming') || c.year === 'Upcoming';

  const visibleAll = APP_DATA.imdb_credits.filter((c) => c.visible !== false);
  const upAll = visibleAll.filter(isUpcomingItem);
  const upNoPoster = upAll.filter((u) => !u.poster);
  const upWithPoster = upAll.filter((u) => Boolean(u.poster));
  const showUpcomingSection = activeImdbFilter === 'all' || activeImdbFilter === 'upcoming';

  // Tier 1: Tiny Pills for Upcoming WITHOUT posters
  if (strip) {
    const showStrip = showUpcomingSection && upNoPoster.length > 0;
    strip.style.display = showStrip ? 'flex' : 'none';
    strip.innerHTML = showStrip
      ? `<span class="upcoming-strip-label">UPCOMING (ANNOUNCED):</span>` +
        upNoPoster.map((u) => {
          const cleanType = String(u.type || 'Feature Film').replace(/\s*\(Upcoming\)/i, '');
          const href = u.imdb_url || 'https://www.imdb.com/name/nm14584826/';
          const castTxt = u.cast ? ` • ${u.cast}` : '';
          return `
            <a href="${href}" target="_blank" rel="noopener noreferrer" class="upcoming-mini-pill" title="Open on IMDb">
              <span class="mini-icon">◆</span>
              <strong>${u.title}</strong>
              <span class="mini-type">• ${cleanType}${castTxt} ↗</span>
            </a>
          `;
        }).join('')
      : '';
  }

  // Tier 2: Small Compact Poster Cards for Upcoming WITH posters
  if (upPosters) {
    const showUpGrid = showUpcomingSection && upWithPoster.length > 0;
    upPosters.style.display = showUpGrid ? 'grid' : 'none';
    upPosters.innerHTML = showUpGrid
      ? upWithPoster.map((u) => {
          const href = u.imdb_url || 'https://www.imdb.com/name/nm14584826/';
          const cleanType = String(u.type || 'Feature Film').replace(/\s*\(Upcoming\)/i, '');
          return `
            <a href="${href}" target="_blank" rel="noopener noreferrer" class="imdb-card" title="View ${u.title} on IMDb">
              <div class="imdb-poster">
                <img src="${u.poster}" alt="${u.title}" draggable="false" />
              </div>
              <div class="imdb-body">
                <span class="imdb-year">UPCOMING • ${cleanType}</span>
                <h4>${u.title}</h4>
                ${u.cast ? `<div class="imdb-cast"><strong>Cast:</strong> ${u.cast}</div>` : ''}
              </div>
            </a>
          `;
        }).join('')
      : '';
  }

  // Tier 3: Main Big 2:3 Poster Grid for Released Credits
  const filtered = visibleAll.filter((c) => !isUpcomingItem(c) && matchesImdbFilter(c));
  const list = sortCreditsNewestFirst(filtered);

  const monthNames = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  grid.innerHTML = activeImdbFilter === 'upcoming' ? '' : list.map((c) => {
    const mStr = c.month && monthNames[c.month] ? `${monthNames[c.month]} ` : '';
    const href = c.imdb_url || 'https://www.imdb.com/name/nm14584826/';
    return `
      <a href="${href}" target="_blank" rel="noopener noreferrer" class="imdb-card ${c.knownFor ? 'known-for' : ''}" title="Open ${c.title} on IMDb">
        ${c.poster ? `
          <div class="imdb-poster">
            <img src="${c.poster}" alt="${c.title}" draggable="false" />
          </div>
        ` : `
          <div class="imdb-slate">
            <div class="imdb-slate-top">
              <span class="imdb-year">${mStr}${c.year}</span>
              ${c.knownFor ? `<span class="imdb-known-pill">KNOWN FOR</span>` : `<span class="imdb-year">${c.dept || 'Color'}</span>`}
            </div>
            <div class="imdb-slate-center">${c.title}</div>
            <span class="imdb-year">${c.type}</span>
          </div>
        `}
        <div class="imdb-body">
          <span class="imdb-year">${mStr}${c.year} • ${c.type}</span>
          <h4>${c.title}</h4>
          <p>${c.role} • <span style="color:var(--amber);">IMDb ↗</span></p>
          ${c.cast ? `<div class="imdb-cast"><strong>Cast:</strong> ${c.cast}</div>` : ''}
        </div>
      </a>
    `;
  }).join('');
}

function getSoftwareIconSvg(label) {
  const t = String(label || '').toLowerCase();
  if (t.includes('davinci') && t.includes('resolve')) {
    return `<img class="skill-icon" src="assets/icons/davinci_resolve.png" alt="DaVinci Resolve Studio" loading="lazy" />`;
  }
  if (t.includes('premiere')) {
    return `<img class="skill-icon" src="assets/icons/premiere_pro.png" alt="Adobe Premiere Pro" loading="lazy" />`;
  }
  if (t.includes('final cut') || t.includes('fcp')) {
    return `<img class="skill-icon" src="assets/icons/final_cut_pro.png" alt="Final Cut Pro" loading="lazy" />`;
  }
  // No official standalone icon for ACES, DWG, Print Film Emulation, or AI workflows -> clean text only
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
  const chips = document.getElementById('skillsChips');
  if (!chips) return;
  const prof = APP_DATA.profile || {};
  const skills = prof.skills || [
    'DaVinci Resolve Studio (Mastering & Masking)',
    'ACES / ACEScct Pipeline',
    'DaVinci Wide Gamut (DWG)',
    'AI Visuals & Neural DI'
  ];
  chips.innerHTML = skills.map((s) => `<span class="skill-pill" style="border-color:rgba(245,158,11,0.45); color:#fde68a;">${getSoftwareIconSvg(s)}<span class="skill-label">${s}</span></span>`).join('');

  const otherChips = document.getElementById('otherSkillsChips');
  if (otherChips) {
    const others = prof.other_skills || [
      'Final Cut Pro X (FCP 10)',
      'Final Cut Pro 7 (FCP 7)',
      'Adobe Premiere Pro'
    ];
    otherChips.innerHTML = others.map((s) => `<span class="skill-pill">${getSoftwareIconSvg(s)}<span class="skill-label">${s}</span></span>`).join('');
  }

  const company = prof.current_company || 'Ultra Media & Entertainment';
  const tenure = prof.current_tenure || '2024 – Present (2+ Years)';
  const totalExp = prof.total_experience || '6+ Years in DI & Post-Production';
  const companyUrl = prof.company_url || 'https://www.ultraindia.com/';
  const companyLink = `<a href="${companyUrl}" target="_blank" rel="noopener noreferrer" style="color:#fff; text-decoration:underline;"><strong>${company}</strong> ↗</a>`;

  const jobBadge = document.getElementById('currentJobBadge');
  if (jobBadge) {
    jobBadge.innerHTML = `<img src="assets/ultra_logo.png" alt="Ultra Media & Entertainment" class="ultra-badge-logo" /><span>Currently Senior DI Colorist at ${companyLink} &bull; ${tenure}</span>`;
  }
  const bioComp = document.getElementById('bioCompany');
  if (bioComp) bioComp.innerHTML = `${companyLink} (${tenure})`;
  const bioTot = document.getElementById('bioTotalExp');
  if (bioTot) bioTot.textContent = totalExp;
  const bioEl = document.getElementById('bioText');
  if (bioEl && prof.bio) bioEl.textContent = prof.bio;
  const h1El = document.querySelector('.compact-h1');
  if (h1El && prof.hero_title) h1El.textContent = prof.hero_title;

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

function _renderMultiGridInto(containerEl, list, prefix) {
  if (!containerEl) return;
  containerEl.innerHTML = list.map((p, idx) => `
    <div class="slider-stage-card ${p.videoUrl ? 'has-paired-video' : ''}" data-card-id="${p.id}">
      <div class="${p.videoUrl ? 'ba-media-pair' : ''}">
        <div class="ba-slider multi-slider" id="${prefix}Slider_${idx}" oncontextmenu="return false;">
          <img id="${prefix}After_${idx}" src="${p.afterImg}" alt="After" class="ba-img" draggable="false" />
          <div class="ba-before-wrap" id="${prefix}Wrap_${idx}">
            <img src="${p.beforeImg}" alt="Before" class="ba-img" draggable="false" />
          </div>
          <button type="button" class="ba-badge ba-badge-left" id="${prefix}RawBadge_${idx}" onclick="snapNamedSlider('${prefix}', ${idx}, 100)">RAW</button>
          <button type="button" class="ba-badge ba-badge-right" id="${prefix}Badge_${idx}" onclick="snapNamedSlider('${prefix}', ${idx}, 0)">GRADED</button>
          <img src="${p.logoUrl || 'assets/finaltouchpost_logo_cropped.png'}" alt="Final Touch Post" class="ba-corner-watermark-logo" draggable="false" />
          <div class="ba-divider" id="${prefix}Div_${idx}">
            <div class="ba-handle">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M15 18l-6-6 6-6" transform="translate(-4, 0)" />
                <path d="M9 18l6-6-6-6" transform="translate(4, 0)" />
              </svg>
            </div>
          </div>
        </div>
        ${p.videoUrl ? `
          <div class="ba-paired-video-box">
            <div class="ba-paired-video-head">
              <span class="ba-paired-video-pill">GRADED VIDEO PREVIEW</span>
              <span class="ba-head-logo-wrap">
                <img src="${p.logoUrl || 'assets/finaltouchpost_logo_cropped.png'}" alt="Studio / Project Logo" class="ba-head-logo" />
              </span>
            </div>
            ${(p.videoUrl.endsWith('.mp4') || p.videoUrl.endsWith('.mov') || p.videoUrl.startsWith('assets/') || p.videoUrl.startsWith('demo_assets/'))
              ? `<video src="${p.videoUrl}" controls playsinline controlsList="nodownload" preload="metadata" class="ba-paired-video-el"></video>`
              : `<iframe src="${p.videoUrl}" allowfullscreen class="ba-paired-video-el"></iframe>`}
          </div>` : ''}
      </div>

      <div class="stage-selector-bar">
        <div class="stage-btns">
          <button class="stage-btn" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'log', this)">1. Log</button>
          ${p.rec709Img ? `<button class="stage-btn" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'rec709', this)">Rec.709</button>` : ''}
          ${p.baseImg ? `<button class="stage-btn" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'base', this)">Base Grade</button>` : ''}
          <button class="stage-btn active" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'advanced', this)">${(p.rec709Img || p.baseImg) ? 'Advanced' : 'Graded'}</button>
        </div>
      </div>

      <div class="active-project-bar">
        <div class="proj-info">
          ${!p.videoUrl && p.logoUrl ? `<img src="${p.logoUrl}" alt="${p.title} Logo" class="ba-proj-logo-badge" />` : ''}
          <span class="proj-cat-pill">${p.categoryLabel || 'FEATURED DI'}</span>
          <h3>${p.title}</h3>
          <p>${p.desc || ''}</p>
          ${p.testimonial ? `<blockquote style="margin:8px 0 0; padding:8px 12px; border-left:2px solid var(--amber); background:rgba(212,163,89,0.06); border-radius:0 6px 6px 0; font-size:0.82rem; font-style:italic; color:var(--text-primary);">"${p.testimonial}"</blockquote>` : ''}
        </div>
        <div class="proj-specs">
          <div class="spec-box"><span class="spec-k">Camera</span><span class="spec-v">${p.camera || 'Digital Cinema'}</span></div>
          <div class="spec-box"><span class="spec-k">Color Space</span><span class="spec-v">${p.pipeline || 'DaVinci Wide Gamut'}</span></div>
        </div>
      </div>
    </div>
  `).join('');

  const updateBadges = (prefix, idx, pct) => {
    const rawB = document.getElementById(`${prefix}RawBadge_${idx}`);
    const grdB = document.getElementById(`${prefix}Badge_${idx}`);
    if (rawB) rawB.style.opacity = pct < 12 ? '0.28' : '1';
    if (grdB) grdB.style.opacity = pct > 88 ? '0.28' : '1';
  };

  list.forEach((_, idx) => {
    const sl = document.getElementById(`${prefix}Slider_${idx}`);
    const wr = document.getElementById(`${prefix}Wrap_${idx}`);
    const dv = document.getElementById(`${prefix}Div_${idx}`);
    if (!sl || !wr || !dv) return;
    let down = false;
    const move = (cx) => {
      const r = sl.getBoundingClientRect();
      const pct = Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100));
      wr.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      dv.style.left = `${pct}%`;
      updateBadges(prefix, idx, pct);
    };
    sl.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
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
    sl.addEventListener('touchstart', (e) => { down = true; move(e.touches[0].clientX); }, { passive: true });
    window.addEventListener('touchend', () => { down = false; });
    window.addEventListener('touchmove', (e) => { if (down) move(e.touches[0].clientX); }, { passive: true });
  });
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
  const proj = APP_DATA.before_after.find((p) => p.id === projId);
  if (!proj) return;
  const img = document.getElementById(`${prefix}After_${idx}`);
  const badge = document.getElementById(`${prefix}Badge_${idx}`);
  btnEl.parentElement.querySelectorAll('.stage-btn').forEach((b) => b.classList.remove('active'));
  btnEl.classList.add('active');
  if (stage === 'log') {
    img.src = proj.beforeImg; img.style.filter = 'none'; badge.textContent = 'LOG';
  } else if (stage === 'rec709') {
    img.src = proj.rec709Img || proj.afterImg;
    img.style.filter = 'none';
    badge.textContent = 'REC.709';
  } else if (stage === 'base') {
    img.src = proj.baseImg || proj.afterImg;
    img.style.filter = 'none';
    badge.textContent = 'BASE GRADE';
  } else {
    img.src = proj.afterImg; img.style.filter = 'none'; badge.textContent = 'GRADED';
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
  const multiGrid = document.getElementById('fullMultiBaGrid') || document.getElementById('multiBaGrid');
  if (multiGrid) {
    applyBaDisplaySettings(multiGrid);
    const list = activeFilter === 'all'
      ? APP_DATA.before_after
      : APP_DATA.before_after.filter((p) => p.category === activeFilter);
    _renderMultiGridInto(multiGrid, list, 'full');
  }
  const mainGrid = document.getElementById('mainMultiBaGrid');
  if (mainGrid) {
    applyBaDisplaySettings(mainGrid);
    const mainLimit = (APP_DATA.ba_settings && Number(APP_DATA.ba_settings.main_limit) === 8) ? 8 : 4;
    const featured = APP_DATA.before_after.filter((p) => p.mainPage !== false);
    const list = (activeFilter === 'all'
      ? featured
      : featured.filter((p) => p.category === activeFilter)).slice(0, mainLimit);
    _renderMultiGridInto(mainGrid, list, 'main');
  }
}

function renderShowreelSection() {
  const wrap = document.getElementById('showreelPlayerWrap');
  const box = document.getElementById('showreelPlayer');
  if (!wrap || !box) return;
  const reels = APP_DATA.reels || {};
  const primary = reels.main_showreel || Object.values(reels).find((r) => r && r.url) || null;
  const url = primary && primary.url ? String(primary.url).trim() : '';
  if (!url) {
    if (!IS_EDIT_MODE && !IS_DEMO_MODE) {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = '';
    box.innerHTML = `<div class="showreel-placeholder"><p class="placeholder-title">2026 DI Colorist Showreel</p><p class="placeholder-sub">Upload a master MP4 or Vimeo/YouTube link in Manager V18 / Web Admin.</p></div>`;
    return;
  }
  wrap.style.display = '';
  if (url.endsWith('.mp4') || url.endsWith('.mov') || url.startsWith('assets/') || url.startsWith('demo_assets/')) {
    box.innerHTML = `<video src="${url}" controls playsinline controlsList="nodownload" preload="metadata" style="width:100%; height:100%; display:block;"></video>`;
  } else {
    box.innerHTML = `<iframe src="${url}" allowfullscreen title="${primary.title || '2026 DI Colorist Showreel'}" style="width:100%; height:100%; border:0; display:block;"></iframe>`;
  }
}

function renderContactAndCv() {
  const p = APP_DATA.profile || {};
  const resumeBtn = document.getElementById('resumePdfBtn');
  if (resumeBtn) {
    if (p.resume_pdf) {
      resumeBtn.href = p.resume_pdf;
      resumeBtn.style.display = '';
    } else {
      resumeBtn.style.display = 'none';
    }
  }
  const c = APP_DATA.contact || {};
  const detailsEl = document.getElementById('contactDetails');
  if (detailsEl) {
    const parts = [
      c.location || 'Mumbai, India',
      c.email ? `Email: ${c.email}` : '',
      c.phone ? `Phone: ${c.phone}` : '',
    ].filter(Boolean);
    detailsEl.textContent = parts.join(' • ');
  }
}

function applyPublicSectionVisibility() {
  const sv = APP_DATA.section_visibility || {};
  const hasBa = (APP_DATA.before_after || []).length > 0;
  const hasAi = (APP_DATA.ai_shots || []).length > 0;
  const baSec = document.getElementById('before-after');
  if (baSec) {
    if (sv.before_after === false || (!hasBa && !IS_EDIT_MODE && !IS_DEMO_MODE)) {
      baSec.style.display = 'none';
    }
  }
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
  const list = APP_DATA.instagram_posts || [];
  if (!list.length) {
    grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:32px; color:var(--text-secondary);">No Instagram posts added yet. Add 3-part triptych tiles in AK Studio Manager or Web Admin.</div>';
    return;
  }
  grid.innerHTML = list.map((item) => `
    <a href="${item.url || 'https://www.instagram.com/finaltouchpost/'}" target="_blank" rel="noopener noreferrer" class="ig-tile" title="${item.title || 'Watch on Instagram'}">
      <img src="${item.thumb}" alt="${item.title || 'Instagram Reel'}" loading="lazy" />
      <span class="ig-tile-badge">${item.is_reel !== false ? '▶ Reel' : '⊞ Post'}</span>
      ${item.title ? `<div class="ig-tile-overlay">${item.title}</div>` : ''}
    </a>
  `).join('');
}

function renderBrandPartners() {
  const wrap = document.getElementById('brandPartnersWrap');
  const grid = document.getElementById('brandPartnersGrid');
  if (!wrap || !grid) return;
  const list = APP_DATA.brand_partners || [];
  if (!list.length) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = '';
  grid.innerHTML = list.map((b) => `
    <div class="brand-partner-pill" title="${b.name}">
      <img src="${b.logo}" alt="${b.name}" class="brand-partner-logo" loading="lazy" />
      <span class="brand-partner-name">${b.name}</span>
    </div>
  `).join('');
}

async function initApp() {
  const menuBtn = document.getElementById('mobileMenuBtn');
  const nav = document.getElementById('navLinks');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  try {
    if (GAS_BRIDGE) {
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

  activeProjectId = (APP_DATA.before_after && APP_DATA.before_after[0]) ? APP_DATA.before_after[0].id : '';
  renderShowreelSection();
  renderBrandPartners();
  renderInstagramFeed();
  renderProjects();
  renderMultiBeforeAfter();
  renderNodes();
  updateNodeVisual();
  renderAiWork();
  renderUpcoming();
  renderImdbCredits();
  renderProjectDetailPage();
  renderSkills();
  renderContactAndCv();
  applyPublicSectionVisibility();
}

initApp();
