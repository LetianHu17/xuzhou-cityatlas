(() => {
'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SECTIONS = {
  overview: { title: '总览' },
  nanjing: {
    title: '南京', author: '闫石', summary: '9 幅 · 游玩 195 / 餐饮 202',
    mapHref: 'https://ys-do-better.github.io/nanjing/jinling/', mapLabel: '南京互动地图',
    groups: ['全部', '金陵城势', '金陵百味', '景食交织']
  },
  hangzhou: {
    title: '杭州', author: '凌睿', summary: '10 幅 · 游玩 211 / 餐饮 244',
    mapHref: 'https://dingzhenv5.github.io/hangzhou-atlas/', mapLabel: '杭州互动地图',
    groups: ['全部', '空间与热点', '餐饮与业态', '距离与路线']
  },
  xuzhou: {
    title: '徐州', author: '胡乐天', summary: '10 幅 · 游玩 59 / 餐饮 94',
    mapHref: 'https://letianhu17.github.io/xuzhou-cityatlas/', mapLabel: '徐州互动地图',
    groups: ['全部', '基础总览', '专题进阶']
  },
  compare: {
    title: '横向比较', author: '何钱堃', summary: '5 幅 · 三城合计 1,005',
    groups: ['全部', '样本与结构', '空间与可达性']
  }
};

const FIGURES = [
  // 南京 · 闫石（9 幅单图）
  { id: 'nj-01a', num: 1, section: 'nanjing', city: '南京', author: '闫石', group: '金陵城势',
    name: '主城景食分布', title: '图 1 主城景食分布', png: 'assets/nanjing/01a_主城景食分布.png', svg: 'assets/nanjing/01a_主城景食分布.svg' },
  { id: 'nj-01b', num: 2, section: 'nanjing', city: '南京', author: '闫石', group: '金陵城势',
    name: '新街口周边的方位', title: '图 2 新街口周边的方位', png: 'assets/nanjing/01b_新街口周边的方位.png', svg: 'assets/nanjing/01b_新街口周边的方位.svg' },
  { id: 'nj-01c', num: 3, section: 'nanjing', city: '南京', author: '闫石', group: '金陵城势',
    name: '距新街口的累积占比', title: '图 3 距新街口的累积占比', png: 'assets/nanjing/01c_距新街口的累积占比.png', svg: 'assets/nanjing/01c_距新街口的累积占比.svg' },
  { id: 'nj-02a', num: 4, section: 'nanjing', city: '南京', author: '闫石', group: '金陵百味',
    name: '从平台到行政区', title: '图 4 从平台到行政区', png: 'assets/nanjing/02a_从平台到行政区.png', svg: 'assets/nanjing/02a_从平台到行政区.svg' },
  { id: 'nj-02b', num: 5, section: 'nanjing', city: '南京', author: '闫石', group: '金陵百味',
    name: '门店细分口味', title: '图 5 门店细分口味', png: 'assets/nanjing/02b_门店细分口味.png', svg: 'assets/nanjing/02b_门店细分口味.svg' },
  { id: 'nj-02c', num: 6, section: 'nanjing', city: '南京', author: '闫石', group: '金陵百味',
    name: '各区餐饮构成', title: '图 6 各区餐饮构成', png: 'assets/nanjing/02c_各区餐饮构成.png', svg: 'assets/nanjing/02c_各区餐饮构成.svg' },
  { id: 'nj-03a', num: 7, section: 'nanjing', city: '南京', author: '闫石', group: '景食交织',
    name: '跨区的景食配对', title: '图 7 跨区的景食配对', png: 'assets/nanjing/03a_跨区的景食配对.png', svg: 'assets/nanjing/03a_跨区的景食配对.svg' },
  { id: 'nj-03b', num: 8, section: 'nanjing', city: '南京', author: '闫石', group: '景食交织',
    name: '双向最近邻距离', title: '图 8 双向最近邻距离', png: 'assets/nanjing/03b_双向最近邻距离.png', svg: 'assets/nanjing/03b_双向最近邻距离.svg' },
  { id: 'nj-03c', num: 9, section: 'nanjing', city: '南京', author: '闫石', group: '景食交织',
    name: '六处地标的一公里', title: '图 9 六处地标的一公里', png: 'assets/nanjing/03c_六处地标的一公里.png', svg: 'assets/nanjing/03c_六处地标的一公里.svg' },

  // 杭州 · 凌睿（10 幅）
  { id: 'hz-3-1', num: 1, section: 'hangzhou', city: '杭州', author: '凌睿', group: '空间与热点',
    name: '区县份额差', title: '图 1 区县份额差', png: 'assets/hangzhou/图3.1_区县份额差.png', svg: 'assets/hangzhou/图3.1_区县份额差.svg' },
  { id: 'hz-3-2', num: 2, section: 'hangzhou', city: '杭州', author: '凌睿', group: '距离与路线',
    name: '就餐距离与覆盖', title: '图 2 就餐距离与覆盖', png: 'assets/hangzhou/图3.2_就餐距离与覆盖.png', svg: 'assets/hangzhou/图3.2_就餐距离与覆盖.svg' },
  { id: 'hz-3-3', num: 3, section: 'hangzhou', city: '杭州', author: '凌睿', group: '空间与热点',
    name: '西湖周边热点', title: '图 3 西湖周边热点', png: 'assets/hangzhou/图3.3_西湖周边热点.png', svg: 'assets/hangzhou/图3.3_西湖周边热点.svg' },
  { id: 'hz-3-4', num: 4, section: 'hangzhou', city: '杭州', author: '凌睿', group: '餐饮与业态',
    name: '游玩与餐饮流向', title: '图 4 游玩与餐饮流向', png: 'assets/hangzhou/图3.4_游玩与餐饮流向.png', svg: 'assets/hangzhou/图3.4_游玩与餐饮流向.svg' },
  { id: 'hz-3-5', num: 5, section: 'hangzhou', city: '杭州', author: '凌睿', group: '餐饮与业态',
    name: '餐饮风味', title: '图 5 餐饮风味', png: 'assets/hangzhou/图3.5_餐饮风味.png', svg: 'assets/hangzhou/图3.5_餐饮风味.svg' },
  { id: 'hz-3-6', num: 6, section: 'hangzhou', city: '杭州', author: '凌睿', group: '餐饮与业态',
    name: '区县类别构成', title: '图 6 区县类别构成', png: 'assets/hangzhou/图3.6_区县类别构成.png', svg: 'assets/hangzhou/图3.6_区县类别构成.svg' },
  { id: 'hz-3-7', num: 7, section: 'hangzhou', city: '杭州', author: '凌睿', group: '空间与热点',
    name: '景点周边餐厅分布', title: '图 7 景点周边餐厅分布', png: 'assets/hangzhou/图3.7_景点周边餐厅_高德地图截图.png', svg: null },
  { id: 'hz-3-8', num: 8, section: 'hangzhou', city: '杭州', author: '凌睿', group: '距离与路线',
    name: '路线共站', title: '图 8 路线共站', png: 'assets/hangzhou/图3.8_路线共站.png', svg: 'assets/hangzhou/图3.8_路线共站.svg' },
  { id: 'hz-3-9', num: 9, section: 'hangzhou', city: '杭州', author: '凌睿', group: '空间与热点',
    name: '空间聚类', title: '图 9 空间聚类', png: 'assets/hangzhou/图3.9_空间聚类.png', svg: 'assets/hangzhou/图3.9_空间聚类.svg' },
  { id: 'hz-3-10', num: 10, section: 'hangzhou', city: '杭州', author: '凌睿', group: '距离与路线',
    name: '就餐距离分布', title: '图 10 就餐距离分布', png: 'assets/hangzhou/图3.10_就餐距离分布.png', svg: 'assets/hangzhou/图3.10_就餐距离分布.svg' },

  // 徐州 · 胡乐天（10 幅：按 1–10 顺序编排，基础总览 1–4 在前、专题进阶 5–10 在后）
  { id: 'xz-5-1', num: 1, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '基础总览',
    name: '徐州点位空间分布', title: '图 1 徐州点位空间分布', png: 'assets/xuzhou/fig5_1_xuzhou_distribution.png', svg: 'assets/xuzhou/fig5_1_xuzhou_distribution.svg' },
  { id: 'xz-5-2', num: 2, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '基础总览',
    name: '徐州类别结构', title: '图 2 徐州类别结构', png: 'assets/xuzhou/fig5_2_xuzhou_categories.png', svg: 'assets/xuzhou/fig5_2_xuzhou_categories.svg' },
  { id: 'xz-5-3', num: 3, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '基础总览',
    name: '徐州区县分布', title: '图 3 徐州区县分布', png: 'assets/xuzhou/fig5_3_xuzhou_districts.png', svg: 'assets/xuzhou/fig5_3_xuzhou_districts.svg' },
  { id: 'xz-5-4', num: 4, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '基础总览',
    name: '核心景点 1 km 美食', title: '图 4 核心景点 1 km 美食', png: 'assets/xuzhou/fig5_4_xuzhou_1km_food.png', svg: 'assets/xuzhou/fig5_4_xuzhou_1km_food.svg' },
  { id: 'xz-5-5', num: 5, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '专题进阶', wide: true,
    name: '空间集聚、方位与圈层', title: '图 5 空间集聚、方位与圈层', png: 'assets/xuzhou/fig5_5_spatial_density_anisotropy.png', svg: 'assets/xuzhou/fig5_5_spatial_density_anisotropy.svg' },
  { id: 'xz-5-6', num: 6, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '专题进阶', wide: true,
    name: '业态谱系与风味构成', title: '图 6 业态谱系与风味构成', png: 'assets/xuzhou/fig5_6_hierarchical_taxonomy_flow.png', svg: 'assets/xuzhou/fig5_6_hierarchical_taxonomy_flow.svg' },
  { id: 'xz-5-7', num: 7, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '专题进阶', wide: true,
    name: '区县份额与空间集中度', title: '图 7 区县份额与空间集中度', png: 'assets/xuzhou/fig5_7_district_asymmetry_structure.png', svg: 'assets/xuzhou/fig5_7_district_asymmetry_structure.svg' },
  { id: 'xz-5-8', num: 8, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '专题进阶', wide: true,
    name: '多半径可达性与景食耦合', title: '图 8 多半径可达性与景食耦合', png: 'assets/xuzhou/fig5_8_play_food_coupling_accessibility.png', svg: 'assets/xuzhou/fig5_8_play_food_coupling_accessibility.svg' },
  { id: 'xz-5-9', num: 9, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '专题进阶', wide: true,
    name: '九大数据源共现与评分', title: '图 9 九大数据源共现与评分', png: 'assets/xuzhou/fig5_9_multisource_reputation_matrix.png', svg: 'assets/xuzhou/fig5_9_multisource_reputation_matrix.svg' },
  { id: 'xz-5-10', num: 10, section: 'xuzhou', city: '徐州', author: '胡乐天', group: '专题进阶', wide: true,
    name: '区县业态与五幕文脉', title: '图 10 区县业态与五幕文脉', png: 'assets/xuzhou/fig5_10_district_flavor_timeline.png', svg: 'assets/xuzhou/fig5_10_district_flavor_timeline.svg' },

  // 横向比较 · 何钱堃（5 幅）
  { id: 'cmp-6-1', num: 1, section: 'compare', city: '横向比较', author: '何钱堃', group: '样本与结构',
    name: '三城样本构成', title: '图 1 三城样本构成', png: 'assets/compare/图6.1_样本构成.png', svg: 'assets/compare/图6.1_样本构成.svg' },
  { id: 'cmp-6-2', num: 2, section: 'compare', city: '横向比较', author: '何钱堃', group: '样本与结构',
    name: '三城类别构成', title: '图 2 三城类别构成', png: 'assets/compare/图6.2_类别构成.png', svg: 'assets/compare/图6.2_类别构成.svg' },
  { id: 'cmp-6-3', num: 3, section: 'compare', city: '横向比较', author: '何钱堃', group: '空间与可达性', wide: true,
    name: '三城空间分布', title: '图 3 三城空间分布', png: 'assets/compare/图6.3_空间分布.png', svg: 'assets/compare/图6.3_空间分布.svg' },
  { id: 'cmp-6-4', num: 4, section: 'compare', city: '横向比较', author: '何钱堃', group: '空间与可达性',
    name: '三城区县份额差', title: '图 4 三城区县份额差', png: 'assets/compare/图6.4_区县份额差.png', svg: 'assets/compare/图6.4_区县份额差.svg' },
  { id: 'cmp-6-5', num: 5, section: 'compare', city: '横向比较', author: '何钱堃', group: '空间与可达性',
    name: '三城双向最近邻', title: '图 5 三城双向最近邻', png: 'assets/compare/图6.5_双向最近邻.png', svg: 'assets/compare/图6.5_双向最近邻.svg' }
];

const FIG_MAP = new Map(FIGURES.map(f => [f.id, f]));

const state = {
  section: 'overview',
  group: '全部',
  query: '',
  singleCol: false,
  compareIds: ['nj-01a', 'xz-5-5'],
  lbList: [],
  lbIdx: 0,
  lbScale: 1,
  lbX: 0,
  lbY: 0
};

function showToast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.hidden = true; }, 1900);
}

function getSectionFigures() {
  return FIGURES.filter(f => {
    if (f.section !== state.section) return false;
    if (state.group !== '全部' && f.group !== state.group) return false;
    if (state.query) {
      const hay = `${f.title} ${f.group} ${f.city} ${f.author}`.toLowerCase();
      if (!hay.includes(state.query.toLowerCase())) return false;
    }
    return true;
  });
}

function renderPlate(f) {
  const isPinned = state.compareIds.includes(f.id);
  const wideCls = (!state.singleCol && f.wide) ? 'wide' : '';
  return `
    <article class="plate ${wideCls}" data-fig-id="${esc(f.id)}">
      <div class="plate-mat" data-open-lb="${esc(f.id)}" title="点击放大">
        <img src="${esc(f.png)}" alt="${esc(f.title)}" loading="lazy">
      </div>
      <div class="plate-meta">
        <div class="plate-title">
          <h3><span class="plate-no">图 ${f.num}</span>${esc(f.name)}</h3>
          <span class="plate-author">${esc(f.author)} 绘</span>
        </div>
        <div class="plate-ops">
          <button type="button" class="${isPinned ? 'pinned' : ''}" data-pin-cmp="${esc(f.id)}">${isPinned ? '已选对比' : '对比'}</button>
          ${f.svg ? `<a href="${esc(f.svg)}" target="_blank" rel="noopener">SVG</a>` : ''}
          <a href="${esc(f.png)}" download>PNG</a>
        </div>
      </div>
    </article>
  `;
}

function renderOverview() {
  const chapters = [
    { section: 'nanjing',  cn: '壹', name: '南京',       author: '闫石',   stat: '9 幅 · 397 样本' },
    { section: 'hangzhou', cn: '贰', name: '杭州',       author: '凌睿',   stat: '10 幅 · 455 样本' },
    { section: 'xuzhou',   cn: '叁', name: '徐州',       author: '胡乐天', stat: '10 幅 · 153 样本' },
    { section: 'compare',  cn: '肆', name: '三城横向比较', author: '何钱堃', stat: '5 幅 · 1,005 合计' }
  ];

  $('#sectionHead').innerHTML = `
    <div class="frontispiece">
      <div>
        <span class="course-kicker">可视化技术与应用服务 · 课程作业</span>
        <h1>南京、杭州与徐州<span>城市文旅与美食空间图谱</span></h1>
      </div>
      <div class="ledger" aria-label="图谱概要">
        <div class="ledger-row"><small>三城样本</small><b>1,005</b></div>
        <div class="ledger-row"><small>收录图幅</small><b>34</b></div>
        <div class="ledger-row"><small>游玩地点</small><b>465</b></div>
        <div class="ledger-row"><small>美食门店</small><b>540</b></div>
      </div>
    </div>
  `;

  $('#toolbar').hidden = true;
  $('#contentArea').innerHTML = `
    <div class="directory-head">
      <span>目录</span>
      <span>点击章节进入</span>
    </div>
    <div class="directory">
      ${chapters.map(c => `
        <button class="dir-row" type="button" data-jump-section="${c.section}">
          <span class="dir-num">${c.cn}</span>
          <span class="dir-name">${esc(c.name)}</span>
          <span class="dir-author">${esc(c.author)}<small>绘</small></span>
          <span class="dir-stat">${esc(c.stat)}</span>
          <span class="dir-arrow">→</span>
        </button>
      `).join('')}
    </div>
  `;
}

function render() {
  $$('#topNav button').forEach(b => {
    const on = b.dataset.section === state.section;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });

  $('#btnLayout').classList.toggle('active', state.singleCol);
  $('#btnLayout').textContent = state.singleCol ? '双列' : '单列';
  $('#btnLayout').hidden = state.section === 'overview';
  document.querySelector('.tool-sep').hidden = state.section === 'overview';

  const badge = $('#compareBadge');
  badge.hidden = state.compareIds.length === 0;
  badge.textContent = String(state.compareIds.length);

  if (state.section === 'overview') {
    renderOverview();
    return;
  }

  const sec = SECTIONS[state.section];
  $('#sectionHead').innerHTML = `
    <div class="chapter-head">
      <div class="chapter-left">
        <h1>${esc(sec.title)}</h1>
        <span class="chapter-author"><b>${esc(sec.author)}</b> 绘</span>
        ${sec.mapHref ? `<a class="chapter-link" href="${esc(sec.mapHref)}" target="_blank" rel="noopener">${esc(sec.mapLabel || '互动地图')} ↗</a>` : ''}
      </div>
      <div class="chapter-right">${esc(sec.summary)}</div>
    </div>
  `;

  $('#toolbar').hidden = false;
  $('#subChips').innerHTML = (sec.groups || ['全部']).map(g =>
    `<button type="button" data-group="${esc(g)}" class="${g === state.group ? 'active' : ''}">${esc(g)}</button>`
  ).join('');

  const items = getSectionFigures();
  if (!items.length) {
    $('#contentArea').innerHTML = '<div class="empty-state">未检得匹配图幅</div>';
  } else {
    const cls = state.singleCol ? 'gallery single-col' : 'gallery';
    $('#contentArea').innerHTML = `<div class="${cls}">${items.map(renderPlate).join('')}</div>`;
  }
}

function setSection(sec) {
  if (!SECTIONS[sec]) return;
  state.section = sec;
  state.group = '全部';
  state.query = '';
  $('#searchInput').value = '';
  if (location.hash !== '#' + sec) history.replaceState(null, '', '#' + sec);
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== Lightbox =====
function applyLbTransform() {
  $('#lbImg').style.transform = `translate(${state.lbX}px, ${state.lbY}px) scale(${state.lbScale})`;
  $('#lbZoomVal').textContent = `${Math.round(state.lbScale * 100)}%`;
  $('#lbCanvas').classList.toggle('zoomed', state.lbScale > 1.02);
}
function resetLbZoom() {
  state.lbScale = 1; state.lbX = 0; state.lbY = 0;
  applyLbTransform();
}

function showLightboxAt(idx) {
  const list = state.lbList;
  if (!list.length) return;
  state.lbIdx = (idx + list.length) % list.length;
  const f = list[state.lbIdx];
  resetLbZoom();
  $('#lbCity').textContent = f.city;
  $('#lbName').textContent = f.title;
  $('#lbAuthor').textContent = `${f.author} 绘`;
  $('#lbCounter').textContent = `${state.lbIdx + 1} / ${list.length}`;
  $('#lbImg').src = f.png;
  $('#lbImg').alt = f.title;
  $('#lbPngLink').href = f.png;
  $('#lbPngLink').download = f.png.split('/').pop();
  $('#lbSvgLink').hidden = !f.svg;
  if (f.svg) $('#lbSvgLink').href = f.svg;
  $('#lbAddCompare').textContent = state.compareIds.includes(f.id) ? '已选对比' : '对比';
  $('#lightbox').hidden = false;
  document.body.style.overflow = 'hidden';
}

function openLightbox(figId) {
  const list = state.section === 'overview' ? FIGURES : getSectionFigures();
  state.lbList = list.some(f => f.id === figId) ? list : FIGURES;
  const idx = state.lbList.findIndex(f => f.id === figId);
  showLightboxAt(idx >= 0 ? idx : 0);
}

function closeLightbox() {
  $('#lightbox').hidden = true;
  if ($('#compareModal').hidden) document.body.style.overflow = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

let lbDrag = false, lbDownX = 0, lbDownY = 0;
const lbCanvas = $('#lbCanvas');

lbCanvas.addEventListener('wheel', e => {
  e.preventDefault();
  const next = Math.max(1, Math.min(4.5, state.lbScale * Math.exp(-e.deltaY * 0.0014)));
  state.lbScale = next;
  if (next <= 1.02) { state.lbScale = 1; state.lbX = 0; state.lbY = 0; }
  applyLbTransform();
}, { passive: false });

lbCanvas.addEventListener('pointerdown', e => {
  if (state.lbScale <= 1.02) return;
  lbDrag = true;
  lbDownX = e.clientX - state.lbX;
  lbDownY = e.clientY - state.lbY;
  lbCanvas.classList.add('dragging');
  lbCanvas.setPointerCapture(e.pointerId);
});
lbCanvas.addEventListener('pointermove', e => {
  if (!lbDrag) return;
  state.lbX = e.clientX - lbDownX;
  state.lbY = e.clientY - lbDownY;
  applyLbTransform();
});
lbCanvas.addEventListener('pointerup', () => { lbDrag = false; lbCanvas.classList.remove('dragging'); });
lbCanvas.addEventListener('dblclick', () => {
  if (state.lbScale > 1.05) resetLbZoom();
  else { state.lbScale = 2.2; state.lbX = 0; state.lbY = 0; applyLbTransform(); }
});

let lbTouchX = 0;
lbCanvas.addEventListener('touchstart', e => {
  if (e.touches.length === 1 && state.lbScale <= 1.02) lbTouchX = e.touches[0].clientX;
}, { passive: true });
lbCanvas.addEventListener('touchend', e => {
  if (state.lbScale > 1.02 || !e.changedTouches.length) return;
  const dx = e.changedTouches[0].clientX - lbTouchX;
  if (Math.abs(dx) > 55) showLightboxAt(state.lbIdx + (dx < 0 ? 1 : -1));
}, { passive: true });

// ===== Side-by-Side Comparison =====
function populateCompareSelects() {
  const groups = [
    ['南京 · 闫石', FIGURES.filter(f => f.section === 'nanjing')],
    ['杭州 · 凌睿', FIGURES.filter(f => f.section === 'hangzhou')],
    ['徐州 · 胡乐天', FIGURES.filter(f => f.section === 'xuzhou')],
    ['横向比较 · 何钱堃', FIGURES.filter(f => f.section === 'compare')]
  ];
  const opts = groups.map(([label, arr]) =>
    `<optgroup label="${esc(label)}">${arr.map(f => `<option value="${esc(f.id)}">${esc(f.city)} · ${esc(f.title)}（${esc(f.author)}）</option>`).join('')}</optgroup>`
  ).join('');
  $('#cmpSelectA').innerHTML = opts;
  $('#cmpSelectB').innerHTML = opts;
  $('#cmpSelectA').value = state.compareIds[0] || 'nj-01a';
  $('#cmpSelectB').value = state.compareIds[1] || 'xz-5-5';
}

function renderComparePanes() {
  const slot = (id, el) => {
    const f = FIG_MAP.get(id);
    if (!f) { el.innerHTML = ''; return; }
    el.innerHTML = `
      <img src="${esc(f.png)}" alt="${esc(f.title)}" data-open-lb="${esc(f.id)}">
      <small>${esc(f.city)} · ${esc(f.title)}　${esc(f.author)} 绘</small>
    `;
  };
  slot(state.compareIds[0], $('#cmpViewA'));
  slot(state.compareIds[1], $('#cmpViewB'));
}

function openCompareModal() {
  populateCompareSelects();
  renderComparePanes();
  $('#compareModal').hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeCompareModal() {
  $('#compareModal').hidden = true;
  if ($('#lightbox').hidden) document.body.style.overflow = '';
}
function pinToCompare(figId) {
  if (state.compareIds.includes(figId)) {
    state.compareIds = state.compareIds.filter(x => x !== figId);
    showToast('已移出对照');
  } else {
    if (state.compareIds.length >= 2) state.compareIds.shift();
    state.compareIds.push(figId);
    showToast('已加入双图对照');
  }
  render();
}

// ===== Events =====
document.addEventListener('click', e => {
  const navBtn = e.target.closest('#topNav button');
  if (navBtn) { setSection(navBtn.dataset.section); return; }
  const jumpBtn = e.target.closest('[data-jump-section]');
  if (jumpBtn) { setSection(jumpBtn.dataset.jumpSection); return; }
  const grpBtn = e.target.closest('[data-group]');
  if (grpBtn) { state.group = grpBtn.dataset.group; render(); return; }
  const pinBtn = e.target.closest('[data-pin-cmp]');
  if (pinBtn) { pinToCompare(pinBtn.dataset.pinCmp); return; }
  const lbBtn = e.target.closest('[data-open-lb]');
  if (lbBtn) { openLightbox(lbBtn.dataset.openLb); return; }
});

$('#brandHome').onclick = () => setSection('overview');
$('#btnLayout').onclick = () => { state.singleCol = !state.singleCol; render(); };
$('#btnCompare').onclick = openCompareModal;
$('#searchInput').addEventListener('input', e => { state.query = e.target.value.trim(); render(); });

$('#lbClose').onclick = closeLightbox;
$('#lbPrev').onclick = () => showLightboxAt(state.lbIdx - 1);
$('#lbNext').onclick = () => showLightboxAt(state.lbIdx + 1);
$('#lbZoomIn').onclick = () => { state.lbScale = Math.min(4.5, state.lbScale * 1.35); applyLbTransform(); };
$('#lbZoomOut').onclick = () => {
  state.lbScale = Math.max(1, state.lbScale / 1.35);
  if (state.lbScale <= 1.02) resetLbZoom(); else applyLbTransform();
};
$('#lbZoomReset').onclick = resetLbZoom;
$('#lbAddCompare').onclick = () => {
  const f = state.lbList[state.lbIdx];
  if (!f) return;
  pinToCompare(f.id);
  $('#lbAddCompare').textContent = state.compareIds.includes(f.id) ? '已选对比' : '对比';
};
$('#lbFullscreen').onclick = () => {
  if (!document.fullscreenElement) $('#lightbox').requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
};

$('#cmpClose').onclick = closeCompareModal;
$('#cmpSwap').onclick = () => {
  state.compareIds = [state.compareIds[1], state.compareIds[0]];
  populateCompareSelects();
  renderComparePanes();
};
$('#cmpSelectA').addEventListener('change', e => { state.compareIds[0] = e.target.value; renderComparePanes(); });
$('#cmpSelectB').addEventListener('change', e => { state.compareIds[1] = e.target.value; renderComparePanes(); });

document.addEventListener('keydown', e => {
  if (!$('#lightbox').hidden) {
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') showLightboxAt(state.lbIdx - 1);
    else if (e.key === 'ArrowRight') showLightboxAt(state.lbIdx + 1);
    else if (e.key === '+' || e.key === '=') { state.lbScale = Math.min(4.5, state.lbScale * 1.25); applyLbTransform(); }
    else if (e.key === '-') { state.lbScale = Math.max(1, state.lbScale / 1.25); if (state.lbScale <= 1.02) resetLbZoom(); else applyLbTransform(); }
    else if (e.key === '0') resetLbZoom();
  } else if (!$('#compareModal').hidden && e.key === 'Escape') {
    closeCompareModal();
  }
});

const initHash = location.hash.replace('#', '');
if (SECTIONS[initHash]) state.section = initHash;
render();
})();
