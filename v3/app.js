const FALLBACK_DATA = {
  profile: {
    skills: [
      'DaVinci Resolve Studio',
      'Final Cut Pro X (FCP 10)',
      'Final Cut Pro 7 (FCP 7)',
      'Adobe Premiere Pro',
      'ACES / ACEScct',
      'DaVinci Wide Gamut (DWG)',
      'AI Visual Design & DI'
    ]
  },
  before_after: [
    {
      id: 'bajaj-tvc',
      category: 'tvc',
      categoryLabel: 'TVC / ADS',
      title: 'Mumbai Dusk — Commercial TVC (Demo)',
      desc: 'Teal & amber commercial grade on a rain-slicked Indian boulevard with controlled speculars and crisp subject separation.',
      camera: 'ARRI Alexa Mini LF • LogC4',
      pipeline: 'ACEScct • DaVinci Resolve',
      deliverable: 'Rec.709 • 4K Master',
      beforeImg: 'assets/tvc_before.png',
      afterImg: 'assets/tvc_after.png'
    },
    {
      id: 'neon-song',
      category: 'songs',
      categoryLabel: 'SONGS / MUSIC VIDEOS',
      title: 'Indie Stage — Music Video (Demo)',
      desc: 'Vibrant magenta and cyan volumetric stage lighting with rich shadow roll-off and natural Indian skin tones.',
      camera: 'RED V-Raptor 8K • IPP2',
      pipeline: 'DaVinci Wide Gamut',
      deliverable: 'Rec.709 / P3 • 4K',
      beforeImg: 'assets/song_before.png',
      afterImg: 'assets/song_after.png'
    },
    {
      id: 'shadow-film',
      category: 'films',
      categoryLabel: 'WEB SERIES & FILMS',
      title: 'Mumbai Noir — Thriller Series (Demo)',
      desc: 'Moody rain-soaked night look balancing warm tungsten practicals against deep teal shadows and 35mm grain.',
      camera: 'Sony VENICE 2 • S-Gamut3.Cine',
      pipeline: 'ACEScct • 35mm Print Emulation',
      deliverable: 'HDR10 & Rec.709 • OTT',
      beforeImg: 'assets/film_before.png',
      afterImg: 'assets/film_after.png'
    }
  ],
  advanced_nodes: [
    { id: 'node-1', num: '01', name: 'CST / ACEScct Input', layer: 'Layer 1 • Color Space', desc: 'Transforms camera LogC4 / S-Gamut3.Cine into DaVinci Wide Gamut / ACEScct working space.' },
    { id: 'node-2', num: '02', name: 'Primary Exposure & Contrast', layer: 'Layer 2 • Balance', desc: 'Sets theatrical toe/shoulder roll-off, neutralizes black levels, and balances highlight headroom.' },
    { id: 'node-3', num: '03', name: 'Skin Qualifier + Mask', layer: 'Layer 3 • Isolation', desc: '3D Keyer + soft tracked Power Window isolating Indian skin tones for natural warmth.' },
    { id: 'node-4', num: '04', name: 'Power Window Relight', layer: 'Layer 4 • Depth', desc: 'Directional gradient vignette & teal-cyan shadow separation to guide viewer attention.' },
    { id: 'node-5', num: '05', name: 'Halation & 35mm Grain', layer: 'Layer 5 • Finishing', desc: 'Subtle filmic halation on practical highlights + 2383 print curve & fine 35mm grain.' }
  ],
  ai_work: [
    { tag: 'AI VISUAL DESIGN', title: 'AI Concept Art & Look-Dev', desc: 'Designing cinematic mood-boards, key art, and generative visual sequences integrated seamlessly into live-action films and commercials.' },
    { tag: 'AI-ASSISTED DI', title: 'Neural Masking, Relight & Cleanup', desc: 'Using AI Magic Mask, Depth Map relighting, SuperScale 4K/8K upscaling, and temporal noise reduction inside DaVinci Resolve Studio.' },
    { tag: 'AK STUDIO AI PIPELINE', title: 'Automated DI & Finishing Tools', desc: 'Building custom AI-powered studio workflows for RAW/Video conversion, watermark cleanup, and rapid look-matching across cameras.' }
  ],
  upcoming: [
    {
      title: 'Upcoming Feature / Web Series (Slot 1)',
      format: 'Feature Film • DI & AI in Progress',
      status: 'Director Approved Teaser',
      note: 'Poster & approved BTS grabs will auto-sync from Drive folder: 03_UPCOMING_PROJECTS',
      poster: 'assets/film_after.png'
    },
    {
      title: 'Upcoming Brand TVC Campaign (Slot 2)',
      format: 'Commercial TVC • Finishing',
      status: 'In DI Suite',
      note: 'Ready to publish after client/agency sign-off via Mac or OnePlus 12 Manager.',
      poster: 'assets/tvc_after.png'
    }
  ],
  imdb_credits: [
    { id: 'gangubai', title: 'Gangubai Kathiawadi', year: 'Feature Film', type: 'Theatrical Feature', role: 'DI Team / Color Pipeline', poster: 'assets/film_after.png', visible: true },
    { id: 'night-manager', title: 'The Night Manager', year: 'Web Series', type: 'OTT Series', role: 'DI Colorist / Finishing', poster: 'assets/tvc_after.png', visible: true },
    { id: 'khotachiwadi', title: 'Khotachiwadi', year: 'Film Project', type: 'Cinema / Feature', role: 'DI Colorist', poster: 'assets/song_after.png', visible: true },
    { id: 'montage', title: 'Montage', year: 'Film Project', type: 'Feature / Short', role: 'DI Colorist & AI Design', poster: 'assets/film_after.png', visible: true }
  ]
};

let APP_DATA = FALLBACK_DATA;
let activeProjectId = FALLBACK_DATA.before_after[0].id;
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

function renderUpcoming() {
  const grid = document.getElementById('upcomingGrid');
  if (!grid) return;
  grid.innerHTML = APP_DATA.upcoming.map((u) => `
    <div class="upcoming-card ${u.poster ? '' : 'no-poster'}">
      ${u.poster ? `<img src="${u.poster}" alt="${u.title}" draggable="false" />` : ''}
      <div class="upcoming-body">
        <span class="status-pill">${u.status}</span>
        <h4>${u.title}</h4>
        <span class="meta">${u.format}</span>
        <p>${u.note}</p>
      </div>
    </div>
  `).join('');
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
      <a href="${href}" target="_blank" rel="noopener noreferrer" class="imdb-card ${c.knownFor ? 'known-for' : ''}" title="View ${c.title} on IMDb">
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
    // DaVinci Resolve RGB Color Wheel Icon
    return `<svg class="skill-icon" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4.2" fill="#ef4444"/><circle cx="7.6" cy="15" r="4.2" fill="#22c55e"/><circle cx="16.4" cy="15" r="4.2" fill="#3b82f6"/></svg>`;
  }
  if (t.includes('aces')) {
    return `<svg class="skill-icon" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" fill="#f59e0b"/><text x="12" y="15.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#000">AC</text></svg>`;
  }
  if (t.includes('wide gamut') || t.includes('dwg')) {
    return `<svg class="skill-icon" viewBox="0 0 24 24"><polygon points="12,3 22,20 2,20" fill="none" stroke="#22d3ee" stroke-width="2.2"/><circle cx="12" cy="14" r="2.5" fill="#f59e0b"/></svg>`;
  }
  if (t.includes('ai')) {
    return `<svg class="skill-icon" viewBox="0 0 24 24"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" fill="#22d3ee"/></svg>`;
  }
  if (t.includes('premiere')) {
    return `<svg class="skill-icon" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="4" fill="#1e1b4b" stroke="#a78bfa" stroke-width="1.5"/><text x="12" y="16" text-anchor="middle" font-size="10.5" font-weight="800" fill="#c4b5fd">Pr</text></svg>`;
  }
  if (t.includes('final cut') || t.includes('fcp')) {
    return `<svg class="skill-icon" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3" fill="#1f2937" stroke="#f59e0b" stroke-width="1.5"/><path d="M3 8h18M7 4l3 4M14 4l3 4" stroke="#f59e0b" stroke-width="1.5"/></svg>`;
  }
  return `<svg class="skill-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#9ca3af"/></svg>`;
}

const IS_EDIT_MODE = new URLSearchParams(window.location.search).get('edit') === '1';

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
    <div class="slider-stage-card" data-card-id="${p.id}">
      <div class="ba-slider multi-slider" id="${prefix}Slider_${idx}" oncontextmenu="return false;">
        <img id="${prefix}After_${idx}" src="${p.afterImg}" alt="After" class="ba-img" draggable="false" />
        <div class="ba-before-wrap" id="${prefix}Wrap_${idx}">
          <img src="${p.beforeImg}" alt="Before" class="ba-img" draggable="false" />
        </div>
        <button type="button" class="ba-badge ba-badge-left" onclick="snapNamedSlider('${prefix}', ${idx}, 100)">RAW</button>
        <button type="button" class="ba-badge ba-badge-right" id="${prefix}Badge_${idx}" onclick="snapNamedSlider('${prefix}', ${idx}, 0)">GRADED</button>
        <div class="ba-divider" id="${prefix}Div_${idx}">
          <div class="ba-handle">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M15 18l-6-6 6-6" transform="translate(-4, 0)" />
              <path d="M9 18l6-6-6-6" transform="translate(4, 0)" />
            </svg>
          </div>
        </div>
      </div>

      <div class="stage-selector-bar">
        <div class="stage-btns">
          <button class="stage-btn" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'log', this)">1. Log</button>
          <button class="stage-btn" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'rec709', this)">2. Rec.709</button>
          <button class="stage-btn" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'base', this)">3. Base</button>
          <button class="stage-btn active" onclick="setNamedStage('${prefix}', ${idx}, '${p.id}', 'advanced', this)">4. Advanced</button>
        </div>
        ${p.videoUrl ? `<a href="${p.videoUrl}" target="_blank" class="btn btn-secondary btn-sm">Video ↗</a>` : ''}
      </div>

      <div class="active-project-bar">
        <div class="proj-info">
          <span class="proj-cat-pill">${p.categoryLabel}</span>
          <h3>${p.title}</h3>
          <p>${p.desc}</p>
        </div>
        <div class="proj-specs">
          <div class="spec-box"><span class="spec-k">Camera</span><span class="spec-v">${p.camera}</span></div>
          <div class="spec-box"><span class="spec-k">Color Space</span><span class="spec-v">${p.pipeline}</span></div>
        </div>
      </div>
    </div>
  `).join('');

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
  if (!wr || !dv) return;
  wr.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  dv.style.left = `${pct}%`;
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
    img.style.filter = proj.rec709Img ? 'none' : 'saturate(0.65) contrast(0.88) brightness(1.04)';
    badge.textContent = 'REC.709';
  } else if (stage === 'base') {
    img.src = proj.baseImg || proj.afterImg;
    img.style.filter = proj.baseImg ? 'none' : 'saturate(0.84) contrast(0.95) brightness(1.01)';
    badge.textContent = 'BASE GRADE';
  } else {
    img.src = proj.afterImg; img.style.filter = 'none'; badge.textContent = 'GRADED';
  }
}

function renderMultiBeforeAfter() {
  const multiGrid = document.getElementById('multiBaGrid');
  if (multiGrid) {
    const list = activeFilter === 'all'
      ? APP_DATA.before_after
      : APP_DATA.before_after.filter((p) => p.category === activeFilter);
    _renderMultiGridInto(multiGrid, list, 'full');
  }
  const mainGrid = document.getElementById('mainMultiBaGrid');
  if (mainGrid) {
    const featured = APP_DATA.before_after.filter((p) => p.mainPage !== false);
    const list = (activeFilter === 'all'
      ? featured
      : featured.filter((p) => p.category === activeFilter)).slice(0, 4);
    _renderMultiGridInto(mainGrid, list, 'main');
  }
}

async function initApp() {
  try {
    const res = await fetch('portfolio_data.json');
    if (res.ok) {
      APP_DATA = await res.json();
      activeProjectId = APP_DATA.before_after[0].id;
    }
  } catch (_) {}
  renderProjects();
  renderMultiBeforeAfter();
  renderNodes();
  updateNodeVisual();
  renderAiWork();
  renderUpcoming();
  renderImdbCredits();
  renderSkills();
}

initApp();
