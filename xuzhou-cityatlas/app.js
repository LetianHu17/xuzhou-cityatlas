(() => {
'use strict';

const $ = s => document.querySelector(s);
const places = ATLAS.places;
const routes = ATLAS.routes;
const coords = XuzhouPlanner.coords;
const distanceKm = XuzhouPlanner.distance;

const cats = {
  all: ['全部', '#292e2a', '◉'],
  history: ['历史人文', '#a6422c', '古'],
  nature: ['湖山风景', '#38796a', '山'],
  street: ['街巷休闲', '#bd7c22', '巷'],
  food: ['徐州美食', '#c65d2f', '食']
};

const playStdCats = ['历史文化', '自然景观', '博物馆与展览', '公园与休闲', '商业与娱乐'];
const foodStdCats = ['正餐门店', '小吃门店', '饮品甜品门店'];

const state = {
  tab: 'places',
  view: 'all',       // 'all' | 'play' | 'food'
  district: 'all',   // 'all' | '云龙区' | '鼓楼区' | '泉山区' | '贾汪区'
  cat: 'all',        // in 'all' view: cats key; in 'play'/'food' view: 'all' or standardCategory
  query: '',
  selected: null,
  markFilter: 'want',
  marks: {},
  plan: null,
  planOrigin: '',
  activeRoute: null
};

try {
  const saved = JSON.parse(localStorage.getItem('xuzhou-atlas-marks-v1') || '{}');
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) state.marks = saved;
} catch {}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const external = (url, text, cls = '') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
const find = id => places.find(p => p.id === id);

const labelsAtOverview = new Set(['museum', 'lake', 'mountain', 'han', 'guishan', 'baolian', 'dazhang', 'huanglou', 'pengcheng', 'pananhu', 'dalonghu']);
let mapAdapter = null;
let lastRenderedItems = [];

function pinColor(p) {
  if (state.view === 'play') return '#286493';
  if (state.view === 'food') return '#c65d2f';
  return (cats[p.cat] || cats.all)[1];
}

function pinGlyph(p) {
  return (cats[p.cat] || cats.all)[2];
}

function showLabel(p) {
  const z = mapAdapter ? mapAdapter.getZoom() : 13;
  return z >= 15 || labelsAtOverview.has(p.id) || state.selected === p.id;
}

function matches(p) {
  const text = `${p.name || p.title} ${p.area || ''} ${p.tag || ''} ${p.originalCategory || ''} ${p.standardCategory || ''} ${p.desc || ''} ${p.address || ''}`.toLowerCase();
  return text.includes(state.query.toLowerCase());
}

function filtered() {
  return places.filter(p => {
    if (state.tab === 'places') {
      if (state.view !== 'all' && p.resourceType !== state.view) return false;
      if (state.district !== 'all' && p.area !== state.district) return false;
      if (state.cat !== 'all') {
        if (state.view === 'all') {
          if (p.cat !== state.cat) return false;
        } else {
          if (p.standardCategory !== state.cat) return false;
        }
      }
    } else if (state.tab === 'saved') {
      if (!state.marks[p.id]?.[state.markFilter]) return false;
      if (state.district !== 'all' && p.area !== state.district) return false;
    }
    return matches(p);
  });
}

function toast(s) {
  $('#toast').textContent = s;
  $('#toast').hidden = false;
  setTimeout(() => { $('#toast').hidden = true; }, 2600);
}

function mark(id, key) {
  state.marks[id] ??= {};
  state.marks[id][key] = !state.marks[id][key];
  try {
    localStorage.setItem('xuzhou-atlas-marks-v1', JSON.stringify(state.marks));
    toast(state.marks[id][key] ? '已记在这台设备上' : '已移除记录');
  } catch {
    toast('浏览器无法保存，记录仅在当前页面有效');
  }
  render();
  openPlace(id, false);
}

// ===== Map Engine Abstraction: AMap JS API 2.0 (primary) + Leaflet/OSM (fallback) =====
function createLeafletAdapter() {
  if (!window.L) throw new Error('Leaflet unavailable');
  const map = L.map('map', { zoomControl: false }).setView([34.258, 117.188], 13);
  const markers = L.layerGroup().addTo(map);
  const routeLayer = L.layerGroup().addTo(map);
  const pins = new Map();
  let tileLayer = null;

  function addTiles() {
    let loaded = 0, failed = 0;
    if (tileLayer) map.removeLayer(tileLayer);
    tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    tileLayer.on('tileload', () => { loaded++; $('#mapError').hidden = true; });
    tileLayer.on('tileerror', () => { if (++failed >= 4 && loaded === 0) $('#mapError').hidden = false; });
  }
  addTiles();

  map.on('zoomend', () => {
    pins.forEach((m, id) => {
      const tip = m.getTooltip();
      if (tip) {
        const content = tip.getContent();
        m.unbindTooltip();
        m.bindTooltip(content, { permanent: showLabel(find(id)), direction: 'bottom', offset: [0, 5], className: 'place-label' });
      }
    });
  });

  function markerIcon(p) {
    return L.divIcon({
      className: 'pin-wrap',
      html: `<div class="pin ${state.selected === p.id ? 'selected' : ''}" style="--c:${pinColor(p)}"><span>${pinGlyph(p)}</span></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 30]
    });
  }

  return {
    provider: 'OpenStreetMap',
    getZoom: () => map.getZoom(),
    zoomIn: () => map.zoomIn(),
    zoomOut: () => map.zoomOut(),
    retry: () => addTiles(),
    clearRoute: () => routeLayer.clearLayers(),
    renderMarkers(items) {
      markers.clearLayers();
      pins.clear();
      items.forEach(p => {
        const m = L.marker(coords(p), { icon: markerIcon(p), title: p.name, keyboard: true }).addTo(markers);
        m.bindTooltip(esc(p.name), { permanent: showLabel(p), direction: 'bottom', offset: [0, 5], className: 'place-label' });
        m.on('click', () => openPlace(p.id));
        pins.set(p.id, m);
      });
    },
    drawPolyline(points, color) {
      routeLayer.clearLayers();
      if (points.length >= 2) {
        L.polyline(points.map(coords), { color, weight: 3, dashArray: '8 9', opacity: 0.85 }).addTo(routeLayer);
      }
    },
    drawPlanBadges(planned, originId) {
      const numbered = new Map();
      planned.forEach((p, i) => {
        const key = `${p.lat},${p.lng}`;
        const group = numbered.get(key) || { p, n: [] };
        group.n.push(i + 1);
        numbered.set(key, group);
      });
      numbered.forEach(({ p, n }) => {
        L.marker(coords(p), {
          icon: L.divIcon({ className: 'plan-map-number', html: n.join('/'), iconSize: [n.length > 1 ? 36 : 24, 24], iconAnchor: [12, 48] }),
          interactive: false,
          keyboard: false
        }).addTo(routeLayer);
      });
      if (originId && !planned.some(p => p.id === originId)) {
        L.marker(coords(find(originId)), {
          icon: L.divIcon({ className: 'plan-map-number', html: '起', iconSize: [24, 24], iconAnchor: [12, 48] }),
          interactive: false,
          keyboard: false
        }).addTo(routeLayer);
      }
    },
    fit(items) {
      if (!items.length) return;
      map.fitBounds(L.latLngBounds(items.map(coords)), {
        paddingTopLeft: [50, 90],
        paddingBottomRight: [
          !$('#detail').hidden && innerWidth > 760 ? 380 : 50,
          matchMedia('(max-width:760px)').matches ? innerHeight * 0.42 : 80
        ],
        maxZoom: 14
      });
    },
    focus(p) {
      map.setView(coords(p), 15, { animate: !matchMedia('(prefers-reduced-motion:reduce)').matches });
      if (innerWidth > 760) map.panBy([165, 0], { animate: false });
      else map.panBy([0, innerHeight * 0.25], { animate: false });
    }
  };
}

async function createAmapAdapter(config) {
  if (config.amapProxyUrl) {
    window._AMapSecurityConfig = { serviceHost: config.amapProxyUrl };
  } else if (config.amapSecurityJsCode) {
    window._AMapSecurityConfig = { securityJsCode: config.amapSecurityJsCode };
  }
  await new Promise((resolve, reject) => {
    if (window.AMap) return resolve();
    const script = document.createElement('script');
    const timeout = setTimeout(() => reject(new Error('AMap load timeout')), 12000);
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(config.amapJsKey)}`;
    script.onload = () => { clearTimeout(timeout); window.AMap ? resolve() : reject(new Error('AMap unavailable')); };
    script.onerror = () => { clearTimeout(timeout); reject(new Error('AMap script failed')); };
    document.head.appendChild(script);
  });

  const map = new AMap.Map('map', {
    center: [117.188, 34.258],
    zoom: 13,
    viewMode: '2D',
    mapStyle: 'amap://styles/normal'
  });

  let markerObjs = [];
  let routeObjs = [];

  function syncLabels() {
    markerObjs.forEach(({ p, marker }) => {
      if (showLabel(p)) {
        marker.setLabel({ direction: 'bottom', offset: new AMap.Pixel(0, 4), content: esc(p.name) });
      } else {
        marker.setLabel(null);
      }
    });
  }
  map.on('zoomend', syncLabels);

  return {
    provider: '高德地图',
    getZoom: () => map.getZoom(),
    zoomIn: () => map.zoomIn(),
    zoomOut: () => map.zoomOut(),
    retry: () => location.reload(),
    clearRoute() {
      if (routeObjs.length) { map.remove(routeObjs); routeObjs = []; }
    },
    renderMarkers(items) {
      if (markerObjs.length) { map.remove(markerObjs.map(x => x.marker)); markerObjs = []; }
      items.forEach(p => {
        const marker = new AMap.Marker({
          position: [p.lng, p.lat],
          content: `<div class="pin ${state.selected === p.id ? 'selected' : ''}" style="--c:${pinColor(p)}"><span>${pinGlyph(p)}</span></div>`,
          offset: new AMap.Pixel(-16, -30),
          title: p.name,
          map
        });
        if (showLabel(p)) {
          marker.setLabel({ direction: 'bottom', offset: new AMap.Pixel(0, 4), content: esc(p.name) });
        }
        marker.on('click', () => openPlace(p.id));
        markerObjs.push({ p, marker });
      });
    },
    drawPolyline(points, color) {
      this.clearRoute();
      if (points.length >= 2) {
        const line = new AMap.Polyline({
          path: points.map(p => [p.lng, p.lat]),
          strokeColor: color,
          strokeWeight: 3,
          strokeStyle: 'dashed',
          strokeDasharray: [8, 9],
          strokeOpacity: 0.85,
          map
        });
        routeObjs.push(line);
      }
    },
    drawPlanBadges(planned, originId) {
      const numbered = new Map();
      planned.forEach((p, i) => {
        const key = `${p.lat},${p.lng}`;
        const group = numbered.get(key) || { p, n: [] };
        group.n.push(i + 1);
        numbered.set(key, group);
      });
      numbered.forEach(({ p, n }) => {
        const badge = new AMap.Marker({
          position: [p.lng, p.lat],
          content: `<div class="plan-map-number" style="width:${n.length > 1 ? 36 : 24}px;height:24px">${n.join('/')}</div>`,
          offset: new AMap.Pixel(-12, -52),
          clickable: false,
          map
        });
        routeObjs.push(badge);
      });
      if (originId && !planned.some(p => p.id === originId)) {
        const op = find(originId);
        const badge = new AMap.Marker({
          position: [op.lng, op.lat],
          content: '<div class="plan-map-number" style="width:24px;height:24px">起</div>',
          offset: new AMap.Pixel(-12, -52),
          clickable: false,
          map
        });
        routeObjs.push(badge);
      }
    },
    fit(items) {
      if (!items.length) return;
      const overlays = items.map(p => new AMap.Marker({ position: [p.lng, p.lat] }));
      map.setFitView(overlays, false, [90, 90, 60, !$('#detail').hidden && innerWidth > 760 ? 380 : 60], 14);
    },
    focus(p) {
      map.setZoomAndCenter(15, [p.lng, p.lat]);
      if (innerWidth > 760) map.panBy(-165, 0);
      else map.panBy(0, -innerHeight * 0.22);
    }
  };
}

async function initMap() {
  const config = window.XZ_ATLAS_CONFIG || {};
  if (config.amapJsKey && (config.amapProxyUrl || config.amapSecurityJsCode)) {
    try {
      mapAdapter = await createAmapAdapter(config);
      $('#mapProvider').textContent = mapAdapter.provider;
      render();
      fitInitial();
      return;
    } catch (err) {
      console.warn('AMap init failed, falling back to OpenStreetMap:', err);
    }
  }
  try {
    mapAdapter = createLeafletAdapter();
    $('#mapProvider').textContent = mapAdapter.provider;
    render();
    fitInitial();
  } catch (err) {
    console.error(err);
    $('#mapError').hidden = false;
    $('#mapProvider').textContent = '地图不可用';
  }
}

function fitInitial() {
  if (!mapAdapter) return;
  if (matchMedia('(max-width:760px)').matches) {
    mapAdapter.fit(places.filter(p => ['museum', 'lake', 'mountain', 'huilong', 'hubu', 'xima', 'pengcheng', 'huanglou', 'fuguo'].includes(p.id)));
  } else {
    mapAdapter.fit(places);
  }
}

// ===== Populate District Selector =====
function initDistrictSelect() {
  const counts = new Map();
  places.forEach(p => counts.set(p.area, (counts.get(p.area) || 0) + 1));
  const order = ['泉山区', '云龙区', '鼓楼区', '铜山区', '贾汪区'];
  const districts = [...counts.keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  $('#districtFilter').innerHTML = `<option value="all">全部区县 (${places.length})</option>` +
    districts.map(d => `<option value="${esc(d)}">${esc(d)} (${counts.get(d)})</option>`).join('');
}

function renderFilterChips() {
  if (state.view === 'all') {
    $('#filters').innerHTML = Object.entries(cats).map(([k, c]) =>
      `<button data-cat="${k}" class="${k === state.cat ? 'active' : ''}" aria-pressed="${k === state.cat}">${c[0]}</button>`
    ).join('');
  } else {
    const list = state.view === 'play' ? playStdCats : foodStdCats;
    const allLabel = state.view === 'play' ? '全部游玩' : '全部美食';
    $('#filters').innerHTML = `<button data-cat="all" class="${state.cat === 'all' ? 'active' : ''}" aria-pressed="${state.cat === 'all'}">${allLabel}</button>` +
      list.map(c => `<button data-cat="${esc(c)}" class="${c === state.cat ? 'active' : ''}" aria-pressed="${c === state.cat}">${esc(c)}</button>`).join('');
  }
}

function renderLegend() {
  if (state.view === 'play') {
    $('#legend').innerHTML = '<span><i style="--dot:#286493"></i>游玩点位（按统一大类筛选）</span>';
  } else if (state.view === 'food') {
    $('#legend').innerHTML = '<span><i style="--dot:#c65d2f"></i>徐州美食门店</span>';
  } else {
    $('#legend').innerHTML = '<span><i style="--dot:#a6422c"></i>历史人文</span><span><i style="--dot:#38796a"></i>湖山风景</span><span><i style="--dot:#bd7c22"></i>街巷休闲</span><span><i style="--dot:#c65d2f"></i>徐州美食</span>';
  }
}

function render() {
  document.body.classList.toggle('planning', state.tab === 'planner');
  $('#planner').hidden = state.tab !== 'planner';
  document.querySelectorAll('[data-tab]').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === state.tab);
    b.setAttribute('aria-pressed', String(b.dataset.tab === state.tab));
  });

  const playCount = places.filter(p => p.resourceType === 'play').length;
  const foodCount = places.filter(p => p.resourceType === 'food').length;
  $('#total').textContent = places.length;
  $('#countAll').textContent = places.length;
  $('#countPlay').textContent = playCount;
  $('#countFood').textContent = foodCount;

  $('#viewSwitch').hidden = state.tab !== 'places';
  $('#districtFilter').hidden = state.tab === 'routes';
  $('#filters').hidden = state.tab !== 'places';
  $('#savedFilters').hidden = state.tab !== 'saved';

  document.querySelectorAll('[data-view]').forEach(b => {
    b.classList.toggle('active', b.dataset.view === state.view);
    b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  });
  renderFilterChips();
  renderLegend();
  document.querySelectorAll('[data-mark-filter]').forEach(b => b.classList.toggle('active', b.dataset.markFilter === state.markFilter));

  const items = filtered();
  lastRenderedItems = items;

  if (state.tab === 'routes') {
    const rs = routes.filter(matches);
    $('#listTitle').textContent = '换一种方式，遇见徐州';
    $('#count').textContent = `${rs.length} 条路线`;
    $('#list').innerHTML = rs.map((r, i) => `
      <button class="card route-card" data-route="${r.id}">
        <div class="route-num">ROUTE 0${i + 1} / ${esc(r.sub)}</div>
        <h3>${esc(r.title)}</h3>
        <p>${esc(r.desc)}</p>
        <div class="meta"><span>${r.ids.length} 个地点</span><span>${esc(r.time)}</span></div>
      </button>
    `).join('') || '<p class="empty">没有找到匹配路线，换个关键词试试。</p>';
  } else {
    const viewTitles = { all: '把徐州装进旅途', play: '徐州文旅 · 游玩点位', food: '彭城烟火 · 实体美食门店' };
    $('#listTitle').textContent = state.tab === 'saved' ? '把喜欢的地方，慢慢走遍' : viewTitles[state.view];
    $('#count').textContent = `${items.length} 处地点`;
    $('#list').innerHTML = items.map(p => `
      <button class="card ${state.selected === p.id ? 'selected' : ''}" data-place="${p.id}" style="--c:${pinColor(p)}">
        <span class="card-icon">${pinGlyph(p)}</span>
        <span class="card-copy">
          <span class="card-top"><h3>${esc(p.name)}</h3><span class="area">${esc(p.area)}</span></span>
          <p>${esc(p.tag)}${p.amapScore ? ` · 高德 ${p.amapScore.toFixed(2)}` : ''}</p>
          <span class="meta">
            <span class="tag">${esc(p.standardCategory || p.originalCategory || cats[p.cat][0])}</span>
            <span>${esc(p.stay)}</span>
            ${state.marks[p.id]?.visited ? '<span>✓ 去过</span>' : state.marks[p.id]?.want ? '<span>♡ 想去</span>' : ''}
          </span>
        </span>
      </button>
    `).join('') || `<div class="empty">${state.tab === 'saved' ? '这里还没有记录。打开地点详情，标记“想去”或“去过”。' : '没有找到匹配地点。试试清空区县或关键词，或切换视图。'}<br><button id="clearFilters">返回全部地点</button></div>`;
  }

  if (!mapAdapter) return;
  if (state.tab === 'planner') {
    const planned = (state.plan || []).map(find).filter(Boolean);
    const mapItems = planned.length
      ? [...new Map([...(state.planOrigin ? [find(state.planOrigin)] : []), ...planned].filter(Boolean).map(p => [p.id, p])).values()]
      : places;
    mapAdapter.renderMarkers(mapItems);
    if (planned.length) {
      const points = [...(state.planOrigin ? [find(state.planOrigin)] : []), ...planned].filter(Boolean);
      mapAdapter.drawPolyline(points, '#a6422c');
      mapAdapter.drawPlanBadges(planned, state.planOrigin);
    } else {
      mapAdapter.clearRoute();
    }
    $('#routeCaption').hidden = !planned.length;
    $('#routeCaption').textContent = '我的行程 · 按数字顺序游览';
  } else {
    mapAdapter.renderMarkers(state.tab === 'routes' ? places : items);
  }
}

window.AtlasMap = {
  showPlan(ids, origin) {
    state.plan = ids;
    state.planOrigin = origin;
    closeDetail();
    const points = [...(origin ? [find(origin)] : []), ...ids.map(find)].filter(Boolean);
    if (mapAdapter) mapAdapter.fit(points.length ? points : places);
  }
};

function closeDetail() {
  $('#detail').hidden = true;
  state.selected = null;
  state.activeRoute = null;
  if (mapAdapter && state.tab !== 'planner') mapAdapter.clearRoute();
  if (state.tab !== 'planner') $('#routeCaption').hidden = true;
  render();
}

function nearbyWithin1Km(p) {
  const targetType = p.resourceType === 'play' ? 'food' : 'play';
  return places
    .filter(other => other.id !== p.id && other.resourceType === targetType && !other.excludeFromMainTable)
    .map(other => ({ p: other, km: distanceKm(p, other) }))
    .filter(x => x.km <= 1.0)
    .sort((a, b) => a.km - b.km);
}

function openPlace(id, fly = true) {
  const p = find(id);
  if (!p) return;
  state.selected = id;
  $('#detail').hidden = false;
  $('#detail').setAttribute('aria-label', p.name + '详情');
  const keyword = encodeURIComponent('徐州 ' + p.name);
  const nav = p.poi
    ? 'https://www.amap.com/place/' + p.poi
    : `https://uri.amap.com/marker?position=${p.lng},${p.lat}&name=${encodeURIComponent(p.name)}`;

  const nearby = nearbyWithin1Km(p);
  const nearbyHeading = p.resourceType === 'play' ? `周边 1 km 美食（${nearby.length} 家）` : `周边 1 km 文旅点（${nearby.length} 处）`;
  const nearbyHtml = nearby.length
    ? `<h3>${nearbyHeading}</h3><div class="nearby-list">${nearby.slice(0, 6).map(({ p: o, km }) =>
        `<button class="nearby-item" data-place="${o.id}"><span>${esc(o.name)}</span><small>${esc(o.standardCategory || '')} · ${Math.round(km * 1000)} m</small></button>`
      ).join('')}</div>`
    : '';

  const sourcesHtml = (p.sources || []).map(s => external(s.url, s.label)).join('') +
    (p.dianping ? external(p.dianping, '大众点评来源') : '') +
    (p.moreSource ? external(p.moreSource, '景点介绍') : '');

  $('#detailContent').innerHTML = `
    <span class="eyebrow">${p.resourceType === 'food' ? '美食' : '游玩'} / ${esc(p.area)} · ${esc(p.standardCategory || p.originalCategory || '')}</span>
    <h2>${esc(p.name)}</h2>
    <p>${esc(p.desc)}</p>
    <div class="facts">
      <div><small>建议停留</small><b>${esc(p.stay)}</b></div>
      <div><small>${p.amapScore ? '高德综合分' : '原始类别'}</small><b>${p.amapScore ? p.amapScore.toFixed(2) + ' / 5' : esc(p.originalCategory || p.tag)}</b></div>
    </div>
    <h3>在这里</h3>
    <p class="address">${esc(p.address)}</p>
    <div class="actions">
      <button data-mark="want" data-id="${p.id}" class="${state.marks[p.id]?.want ? 'on' : ''}">♡ ${state.marks[p.id]?.want ? '已想去' : '想去'}</button>
      <button data-mark="visited" data-id="${p.id}" class="${state.marks[p.id]?.visited ? 'on' : ''}">✓ ${state.marks[p.id]?.visited ? '已去过' : '去过'}</button>
    </div>
    ${external(nav, '打开高德 · 查看与导航', 'link-btn')}
    ${nearbyHtml}
    <h3>游览提示</h3>
    <p>${esc(p.tip)}</p>
    <div class="source-links">
      ${external('https://www.xiaohongshu.com/search_result?keyword=' + keyword, '小红书搜索')}
      ${external(p.dianping || 'https://www.dianping.com/search/keyword/0/0_' + keyword, p.dianping ? '大众点评' : '大众点评搜索')}
    </div>
    <h3>相关链接</h3>
    <div class="source-links">${sourcesHtml}</div>
  `;

  if (fly && mapAdapter) mapAdapter.focus(p);
  render();
}

function openRoute(id) {
  const r = routes.find(x => x.id === id);
  if (!r) return;
  closeDetail();
  state.activeRoute = id;
  $('#detail').hidden = false;
  $('#detail').setAttribute('aria-label', r.title + '路线详情');
  const routePlaces = r.ids.map(find).filter(Boolean);
  $('#detailContent').innerHTML = `
    <span class="eyebrow">${esc(r.sub)}</span>
    ${r.id === 'lakeside' && ATLAS.photo ? `<img class="route-image" src="${esc(ATLAS.photo.src)}" alt="云龙湖湖岸与城市风景">` : ''}
    <h2>${esc(r.title)}</h2>
    <p>${esc(r.desc)}</p>
    <div class="facts">
      <div><small>建议安排</small><b>${esc(r.time)}</b></div>
      <div><small>沿途停留</small><b>${routePlaces.length} 处</b></div>
    </div>
    ${routePlaces.map((p, i) => `<button class="route-step" data-place="${p.id}"><span>${i + 1}</span>${esc(p.name)}</button>`).join('')}
    <h3>怎么安排</h3>
    <p>${esc(r.tip)}</p>
    <p class="source-note">点击上方站点可查看详情与高德导航。</p>
  `;
  if (mapAdapter) {
    mapAdapter.drawPolyline(routePlaces, r.color);
    mapAdapter.fit(routePlaces);
  }
  $('#routeCaption').hidden = false;
  $('#routeCaption').textContent = r.title;
}

// ===== Events =====
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab) {
    state.tab = b.dataset.tab;
    state.cat = 'all';
    state.query = '';
    $('#search').value = '';
    closeDetail();
    render();
  }
  if (b.dataset.view) {
    state.view = b.dataset.view;
    state.cat = 'all';
    closeDetail();
    render();
    if (mapAdapter) mapAdapter.fit(filtered());
  }
  if (b.dataset.cat) {
    state.cat = b.dataset.cat;
    closeDetail();
    render();
    if (mapAdapter) mapAdapter.fit(filtered());
  }
  if (b.dataset.markFilter) {
    state.markFilter = b.dataset.markFilter;
    render();
  }
  if (b.dataset.place) openPlace(b.dataset.place);
  if (b.dataset.route) openRoute(b.dataset.route);
  if (b.dataset.mark) mark(b.dataset.id, b.dataset.mark);
  if (b.id === 'clearFilters') {
    state.tab = 'places';
    state.view = 'all';
    state.district = 'all';
    state.cat = 'all';
    state.query = '';
    $('#search').value = '';
    $('#districtFilter').value = 'all';
    render();
    if (mapAdapter) mapAdapter.fit(places);
  }
});

$('#districtFilter').addEventListener('change', e => {
  state.district = e.target.value;
  closeDetail();
  render();
  if (mapAdapter) mapAdapter.fit(filtered());
});

$('#search').addEventListener('input', e => {
  state.query = e.target.value.trim();
  closeDetail();
  render();
});

$('#closeDetail').onclick = closeDetail;
$('#reset').onclick = () => {
  closeDetail();
  if (!mapAdapter) return;
  const target = state.tab === 'planner' && state.plan?.length
    ? state.plan.map(find).filter(Boolean)
    : state.tab === 'routes'
      ? places
      : lastRenderedItems.length ? lastRenderedItems : places;
  mapAdapter.fit(target);
};
$('#zoomIn').onclick = () => mapAdapter?.zoomIn();
$('#zoomOut').onclick = () => mapAdapter?.zoomOut();
$('#retryMap').onclick = () => mapAdapter ? mapAdapter.retry() : initMap();
$('#about').onclick = () => $('#aboutDialog').showModal();
$('#closeAbout').onclick = () => $('#aboutDialog').close();
$('#mobileToggle').onclick = () => {
  document.body.classList.toggle('list-collapsed');
  $('#mobileToggle').textContent = document.body.classList.contains('list-collapsed') ? '展开列表' : '收起列表';
};

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeDetail();
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    e.preventDefault();
    $(state.tab === 'planner' ? '#planQuery' : '#search').focus();
  }
});

if (ATLAS.photo) {
  $('#photoCredit').innerHTML = `<p class="small">云龙湖照片：${external(ATLAS.photo.url, ATLAS.photo.credit)} · ${external('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}</p>`;
}

initDistrictSelect();
render();
initMap();

// WebMCP read-only/navigation tool registration
if (document.modelContext?.registerTool) {
  try {
    const lifecycle = new AbortController();
    window.addEventListener('pagehide', () => lifecycle.abort(), { once: true });
    const register = tool => Promise.resolve(document.modelContext.registerTool(tool, { signal: lifecycle.signal })).catch(() => {});
    register({
      name: 'search_xuzhou_places',
      description: 'Search the curated Xuzhou map and return place IDs, names, districts, and categories. Does not change the page.',
      inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'], additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute(input) {
        if (!input || typeof input.query !== 'string' || input.query.length > 200) throw new Error('query must be a string of at most 200 characters');
        return places
          .filter(p => `${p.name} ${p.area} ${p.tag} ${p.standardCategory || ''} ${p.address}`.includes(input.query))
          .map(p => ({ id: p.id, name: p.name, district: p.area, resourceType: p.resourceType, standardCategory: p.standardCategory }));
      }
    });
    register({
      name: 'open_xuzhou_place',
      description: 'Open an existing Xuzhou place detail on the map. Does not save a visit or a bookmark.',
      inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
      annotations: { readOnlyHint: false },
      execute(input) {
        if (!input || typeof input.id !== 'string' || !find(input.id)) throw new Error('Unknown place id');
        closeDetail();
        state.tab = 'places';
        state.view = 'all';
        state.district = 'all';
        state.cat = 'all';
        state.query = '';
        $('#search').value = '';
        $('#districtFilter').value = 'all';
        openPlace(input.id);
        return { id: input.id, name: find(input.id).name, opened: true };
      }
    });
  } catch {}
}
})();
