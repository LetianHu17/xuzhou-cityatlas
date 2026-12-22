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

const sourceTabs = [
  ['all', '全部来源'],
  ['A级旅游景区', '4A/5A景区'],
  ['文博与重点文保', '文博国保'],
  ['文旅部国家级旅游休闲街区', '国家级街区'],
  ['夜间文旅消费集聚区', '夜间集聚区'],
  ['大众点评必吃榜', '必吃榜'],
  ['商务部中华老字号', '中华老字号'],
  ['地方老字号', '地方老字号'],
  ['非遗传统饮食', '非遗饮食'],
  ['高德扫街榜', '高德扫街榜']
];

const culturalEras = [
  {
    id: 'xichu', num: '01', era: '秦末汉初 · 公元前 206 年',
    title: '西楚雄风 · 霸王定都彭城',
    desc: '项羽定都彭城，于南山之巅筑戏马台检阅兵马，留下一座“秋风戏马”的千年高台；城南汉王镇拔剑泉则传颂楚汉争锋遗韵。',
    color: '#a6422c',
    placeIds: ['xima', 'hubu', 'bajianquan'],
    foodIds: ['mashijie', 'diguo']
  },
  {
    id: 'han', num: '02', era: '两汉四百年 · 汉文化发祥地',
    title: '大汉气象 · 两汉三绝',
    desc: '“两汉文化看徐州”。从狮子山汉兵马俑、徐州博物馆金缕玉衣、汉画像石与龟山汉墓，向西北延伸至丰沛刘邦故里与汉城，串联起完整的两汉文化带。',
    color: '#8f3926',
    placeIds: ['museum', 'han', 'han_stone', 'guishan', 'beidongshan', 'liubang_hometown', 'peixian_hancheng'],
    foodIds: ['gaohuang', 'jiuli_yangtang']
  },
  {
    id: 'sushi', num: '03', era: '北宋元丰 · 1077—1079 年',
    title: '苏轼彭城 · 黄楼治水与云龙放鹤',
    desc: '苏轼任徐州太守两年，率民抗洪筑黄楼、题名快哉亭、登云龙山放鹤亭，把宋代文人的山水雅兴融入彭城肌理。',
    color: '#2e6f68',
    placeIds: ['huanglou', 'kuaizaiting', 'mountain'],
    foodIds: ['sugongwashe', 'qibaisui']
  },
  {
    id: 'mingqing', num: '04', era: '明清运河 · 古巷与市井烟火',
    title: '明清烟火 · 运河古镇与老城百味',
    desc: '户部山明清大院、回龙窝古街与大运河畔窑湾古镇延续商旅记忆，马市街饣它汤、两来风辣汤与地锅烧烤至今烟火不绝。',
    color: '#b67222',
    placeIds: ['huilong', 'folklore_museum', 'hubu', 'yaowan'],
    foodIds: ['mashijie', 'lianglaifeng_wenting', 'diguo', 'laojiadiguo']
  },
  {
    id: 'modern', num: '05', era: '当代徐州 · 一城青山半城湖',
    title: '现代湖山 · 山水画卷与生态蝶变',
    desc: '云龙湖与彭城广场隔山呼应，大龙湖舒展新城水岸，潘安湖从采煤塌陷区蝶变为国家湿地，吕梁山悬水湖续写山水新篇。',
    color: '#286493',
    placeIds: ['lake', 'nanhu', 'pengcheng', 'dalonghu', 'pananhu', 'pananshuizhen', 'lvliangshan'],
    foodIds: ['azhe', 'laoliuzhong']
  }
];

const state = {
  tab: 'places',
  view: 'all',       // 'all' | 'play' | 'food'
  district: 'all',
  sourceTag: 'all',
  cat: 'all',
  query: '',
  selected: null,
  markFilter: 'want',
  marks: {},
  plan: null,
  planOrigin: '',
  activeRoute: null,
  activeEra: null,
  is3D: false,
  isNight: false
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
let stage3D = null;
let lastRenderedItems = [];

function ensureStage3D() {
  if (stage3D) return stage3D;
  if (!window.createXuzhou3DStage) {
    toast('三维引擎加载中，请稍候重试');
    return null;
  }
  stage3D = window.createXuzhou3DStage($('#map3d'), {
    eras: culturalEras,
    onSelectPlace(id, fly) { openPlace(id, fly); },
    onSelectEra(id) {
      state.tab = 'timeline';
      openEra(id);
    },
    onExit3D() { toggle3DView(false); }
  });
  stage3D.setNight(state.isNight);
  return stage3D;
}

function setMobileSheetCollapsed(collapsed) {
  document.body.classList.toggle('list-collapsed', collapsed);
  $('#mobileToggle').textContent = collapsed ? '展开列表' : '收起列表';
}

function toggle3DView(on, presetMode = null) {
  if (on) {
    const s3 = ensureStage3D();
    if (!s3) return;
    state.is3D = true;
    document.body.classList.add('mode-3d');
    $('#toggle3d').classList.add('active');
    $('#toggle3d').textContent = '2D';
    $('#toggle3d').title = '切回二维地图';
    $('#context').textContent = '宣 纸 青 绿 三 维 舆 图';
    if (matchMedia('(max-width:760px)').matches) {
      setMobileSheetCollapsed(true);
      if (!window._xzMobile3dHint) {
        window._xzMobile3dHint = true;
        toast('单指拖动平移 · 双指捏合缩放与旋转视角');
      }
    }
    s3.setActive(true);
    s3.setNight(state.isNight);
    syncStage3DData();
    if (presetMode) {
      s3.setMode(presetMode);
    } else if (state.activeEra) {
      const idx = culturalEras.findIndex(e => e.id === state.activeEra);
      if (idx >= 0) s3.setEraIndex(idx);
      s3.setMode('era');
    } else if (state.selected && find(state.selected)) {
      s3.focusPlace(find(state.selected), false);
    } else if (state.district !== 'all' && lastRenderedItems.length) {
      s3.fitItems(lastRenderedItems);
    }
  } else {
    state.is3D = false;
    document.body.classList.remove('mode-3d');
    $('#toggle3d').classList.remove('active');
    $('#toggle3d').textContent = '3D';
    $('#toggle3d').title = '原地切换宣纸青绿三维沙盘';
    $('#context').textContent = '城 市 探 索 地 图';
    if (stage3D) stage3D.setActive(false);
  }
}

function syncStage3DData() {
  if (!stage3D) return;
  if (state.tab === 'planner') {
    const planned = (state.plan || []).map(find).filter(Boolean);
    const points = [...(state.planOrigin ? [find(state.planOrigin)] : []), ...planned].filter(Boolean);
    const mapItems = planned.length
      ? [...new Map(points.map(p => [p.id, p])).values()]
      : places;
    stage3D.syncItems(mapItems, state.view, state.selected);
    if (planned.length) {
      const badges = planned.map((p, i) => ({ p, label: String(i + 1) }));
      if (state.planOrigin && !planned.some(p => p.id === state.planOrigin) && find(state.planOrigin)) {
        badges.unshift({ p: find(state.planOrigin), label: '起' });
      }
      stage3D.setRoute(points, '#a6422c', badges);
    } else {
      stage3D.clearRoute();
    }
  } else {
    stage3D.syncItems(state.tab === 'routes' || state.tab === 'timeline' ? places : lastRenderedItems, state.view, state.selected);
  }
}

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
  const text = `${p.name || p.title} ${p.area || ''} ${p.tag || ''} ${(p.dataSources || []).join(' ')} ${p.originalCategory || ''} ${p.standardCategory || ''} ${p.desc || ''} ${p.address || ''}`.toLowerCase();
  return text.includes(state.query.toLowerCase());
}

function filtered() {
  return places.filter(p => {
    if (state.tab === 'places') {
      if (state.view !== 'all' && p.resourceType !== state.view) return false;
      if (state.district !== 'all' && p.area !== state.district) return false;
      if (state.sourceTag !== 'all' && !(p.dataSources || []).includes(state.sourceTag)) return false;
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

function renderBadges(p) {
  const tags = p.dataSources || [];
  const out = [];
  if (tags.includes('文旅部国家级旅游休闲街区')) out.push('<span class="src-badge national">国家级街区</span>');
  else if (tags.includes('夜间文旅消费集聚区')) out.push('<span class="src-badge national">夜间集聚区</span>');
  if (tags.includes('A级旅游景区')) out.push('<span class="src-badge scenic">A级景区</span>');
  if (tags.includes('文博与重点文保')) out.push('<span class="src-badge museum">文博国保</span>');
  if (tags.includes('大众点评必吃榜')) out.push('<span class="src-badge">必吃榜</span>');
  if (tags.includes('商务部中华老字号')) out.push('<span class="src-badge heritage">中华老字号</span>');
  else if (tags.includes('地方老字号')) out.push('<span class="src-badge heritage">地方老字号</span>');
  if (tags.includes('非遗传统饮食')) out.push('<span class="src-badge ich">非遗饮食</span>');
  return out.join('');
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
    supports3D: false,
    set3D(on) {
      if (on) toast('当前为二维备用底图，可点击右上角「三维沙盘」体验完整三维视图');
      return false;
    },
    setNight(on) {
      document.body.classList.toggle('leaflet-night', on);
      return on;
    },
    drawNearbyLinks(anchor, nearbyList) {
      routeLayer.clearLayers();
      const ringColor = anchor.resourceType === 'play' ? '#286493' : '#c65d2f';
      L.circle(coords(anchor), {
        radius: 1000,
        color: ringColor,
        weight: 1.5,
        dashArray: '6 6',
        fillColor: ringColor,
        fillOpacity: 0.06,
        interactive: false
      }).addTo(routeLayer);
      nearbyList.slice(0, 10).forEach(({ p: o }) => {
        L.polyline([coords(anchor), coords(o)], {
          color: anchor.resourceType === 'play' ? '#c65d2f' : '#286493',
          weight: 1.8,
          dashArray: '4 5',
          opacity: 0.72,
          interactive: false
        }).addTo(routeLayer);
      });
    },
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
    viewMode: '3D',
    pitch: 0,
    rotation: 0,
    showBuildingBlock: true,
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
    supports3D: true,
    getZoom: () => map.getZoom(),
    zoomIn: () => map.zoomIn(),
    zoomOut: () => map.zoomOut(),
    retry: () => location.reload(),
    set3D(on) {
      map.setPitch(on ? 52 : 0, false, 600);
      map.setRotation(on ? -14 : 0, false, 600);
      if (on && map.getZoom() < 14) map.setZoom(14.5, false, 600);
      return on;
    },
    setNight(on) {
      map.setMapStyle(on ? 'amap://styles/dark' : 'amap://styles/normal');
      return on;
    },
    clearRoute() {
      if (routeObjs.length) { map.remove(routeObjs); routeObjs = []; }
    },
    drawNearbyLinks(anchor, nearbyList) {
      this.clearRoute();
      const ringColor = anchor.resourceType === 'play' ? '#286493' : '#c65d2f';
      const circle = new AMap.Circle({
        center: [anchor.lng, anchor.lat],
        radius: 1000,
        strokeColor: ringColor,
        strokeWeight: 1.5,
        strokeStyle: 'dashed',
        strokeDasharray: [6, 6],
        fillColor: ringColor,
        fillOpacity: 0.06,
        bubble: true,
        map
      });
      routeObjs.push(circle);
      nearbyList.slice(0, 10).forEach(({ p: o }) => {
        const line = new AMap.Polyline({
          path: [[anchor.lng, anchor.lat], [o.lng, o.lat]],
          strokeColor: anchor.resourceType === 'play' ? '#c65d2f' : '#286493',
          strokeWeight: 1.8,
          strokeStyle: 'dashed',
          strokeDasharray: [4, 5],
          strokeOpacity: 0.72,
          map
        });
        routeObjs.push(line);
      });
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
  const order = ['泉山区', '云龙区', '鼓楼区', '铜山区', '贾汪区', '新沂市', '邳州市', '丰县', '睢宁县', '沛县'];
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
  $('#districtFilter').hidden = state.tab === 'routes' || state.tab === 'timeline';
  $('#sourceFilters').hidden = state.tab !== 'places';
  $('#filters').hidden = state.tab !== 'places';
  $('#savedFilters').hidden = state.tab !== 'saved';
  document.querySelector('.search-row').hidden = state.tab === 'timeline';

  document.querySelectorAll('[data-view]').forEach(b => {
    b.classList.toggle('active', b.dataset.view === state.view);
    b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  });
  $('#sourceFilters').innerHTML = sourceTabs.map(([k, label]) =>
    `<button data-source="${esc(k)}" class="${k === state.sourceTag ? 'active' : ''}" aria-pressed="${k === state.sourceTag}">${esc(label)}</button>`
  ).join('');
  renderFilterChips();
  renderLegend();
  document.querySelectorAll('[data-mark-filter]').forEach(b => b.classList.toggle('active', b.dataset.markFilter === state.markFilter));

  const items = filtered();
  lastRenderedItems = items;

  if (state.tab === 'timeline') {
    $('#listTitle').textContent = '彭城文脉时间轴 · 穿越两千六百年';
    $('#count').textContent = `${culturalEras.length} 幕历史画卷`;
    $('#list').innerHTML = `
      <div class="timeline-intro-bar">
        <span>按历史脉络漫游徐州地标与老城烟火</span>
        <button class="inline-3d-trigger" data-open-3d="era">${state.is3D ? '已在三维视图' : '三维飞镜漫游 ↗'}</button>
      </div>
      ${culturalEras.map(e => {
        const stops = e.placeIds.map(find).filter(Boolean);
        return `
          <button class="card route-card era-card ${state.activeEra === e.id ? 'selected' : ''}" data-era="${e.id}" style="--c:${e.color}">
            <div class="route-num">ERA ${e.num} / ${esc(e.era)}</div>
            <h3>${esc(e.title)}</h3>
            <p>${esc(e.desc)}</p>
            <div class="meta"><span>${stops.length} 处地标</span><span>${e.foodIds.length} 处联动美食</span></div>
          </button>`;
      }).join('')}
    `;
  } else if (state.tab === 'routes') {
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
          <p>${renderBadges(p)}${esc(p.tag)}${p.amapScore ? ` · 高德 ${p.amapScore.toFixed(2)}` : ''}</p>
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
    mapAdapter.renderMarkers(state.tab === 'routes' || state.tab === 'timeline' ? places : items);
  }
  syncStage3DData();
}

window.AtlasMap = {
  showPlan(ids, origin) {
    state.plan = ids;
    state.planOrigin = origin;
    closeDetail();
    const points = [...(origin ? [find(origin)] : []), ...ids.map(find)].filter(Boolean);
    if (mapAdapter) mapAdapter.fit(points.length ? points : places);
    if (stage3D && state.is3D) stage3D.fitItems(points.length ? points : places);
  }
};

function closeDetail() {
  $('#detail').hidden = true;
  document.body.classList.remove('has-detail');
  state.selected = null;
  state.activeRoute = null;
  state.activeEra = null;
  if (mapAdapter && state.tab !== 'planner') mapAdapter.clearRoute();
  if (stage3D && state.tab !== 'planner') stage3D.clearRoute();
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
  document.body.classList.add('has-detail');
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
    ${renderBadges(p) ? `<div style="margin:-6px 0 12px">${renderBadges(p)}</div>` : ''}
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
    <button class="sandtable-inline-btn" data-open-3d="link" data-place-id="${esc(p.id)}">${state.is3D ? '聚焦三维 1 km 景食光弧' : '切换三维视图 · 查看 1 km 光弧'}</button>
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

  if (mapAdapter) {
    if (fly) mapAdapter.focus(p);
    if (state.tab !== 'planner' && !state.activeRoute && !state.activeEra) {
      mapAdapter.drawNearbyLinks(p, nearby);
    }
  }
  if (stage3D && state.is3D && fly) {
    stage3D.focusPlace(p, false);
  }
  render();
}

function openEra(id) {
  const idx = culturalEras.findIndex(x => x.id === id);
  if (idx < 0) return;
  const e = culturalEras[idx];
  closeDetail();
  state.activeEra = id;
  $('#detail').hidden = false;
  document.body.classList.add('has-detail');
  $('#detail').setAttribute('aria-label', e.title);
  const stops = e.placeIds.map(find).filter(Boolean);
  const foods = e.foodIds.map(find).filter(Boolean);
  const prevEra = culturalEras[(idx - 1 + culturalEras.length) % culturalEras.length];
  const nextEra = culturalEras[(idx + 1) % culturalEras.length];

  $('#detailContent').innerHTML = `
    <span class="eyebrow">ERA ${e.num} · ${esc(e.era)}</span>
    <h2>${esc(e.title)}</h2>
    <p>${esc(e.desc)}</p>
    <div class="era-pager">
      <button data-era="${prevEra.id}">← ${prevEra.num} ${esc(prevEra.title.split(' · ')[0])}</button>
      <button data-era="${nextEra.id}">${nextEra.num} ${esc(nextEra.title.split(' · ')[0])} →</button>
    </div>
    <h3>本幕核心地标</h3>
    ${stops.map((p, i) => `<button class="route-step" data-place="${p.id}"><span>${i + 1}</span>${esc(p.name)}</button>`).join('')}
    ${foods.length ? `<h3>联动地道烟火</h3><div class="nearby-list">${foods.map(f =>
      `<button class="nearby-item" data-place="${f.id}"><span>${esc(f.name)}</span><small>${esc(f.area)} · 美食</small></button>`
    ).join('')}</div>` : ''}
    ${!state.is3D ? '<button class="sandtable-inline-btn" style="margin-top:16px" data-open-3d="era">在三维立体画卷中沉浸漫游</button>' : ''}
  `;

  if (mapAdapter && stops.length) {
    mapAdapter.drawPolyline(stops, e.color);
    mapAdapter.drawPlanBadges(stops, null);
    mapAdapter.fit(stops);
  }
  if (stage3D && stops.length) {
    stage3D.setEraIndex(idx);
    stage3D.setRoute(stops, e.color, stops.map((p, i) => ({ p, label: String(i + 1) })));
    if (state.is3D) stage3D.fitItems(stops);
  }
  $('#routeCaption').hidden = false;
  $('#routeCaption').textContent = `彭城文脉 ${e.num} · ${e.title}`;
  render();
}

function openRoute(id) {
  const r = routes.find(x => x.id === id);
  if (!r) return;
  closeDetail();
  state.activeRoute = id;
  $('#detail').hidden = false;
  document.body.classList.add('has-detail');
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
  if (stage3D && routePlaces.length) {
    stage3D.setRoute(routePlaces, r.color, routePlaces.map((p, i) => ({ p, label: String(i + 1) })));
    if (state.is3D) stage3D.fitItems(routePlaces);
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
    if (stage3D && state.is3D) stage3D.fitItems(filtered());
  }
  if (b.dataset.source) {
    state.sourceTag = b.dataset.source;
    closeDetail();
    render();
    if (mapAdapter) mapAdapter.fit(filtered());
    if (stage3D && state.is3D) stage3D.fitItems(filtered());
  }
  if (b.dataset.cat) {
    state.cat = b.dataset.cat;
    closeDetail();
    render();
    if (mapAdapter) mapAdapter.fit(filtered());
    if (stage3D && state.is3D) stage3D.fitItems(filtered());
  }
  if (b.dataset.markFilter) {
    state.markFilter = b.dataset.markFilter;
    render();
  }
  if (b.dataset.open3d) {
    if (b.dataset.placeId) state.selected = b.dataset.placeId;
    toggle3DView(true, b.dataset.open3d);
    return;
  }
  if (b.dataset.place) openPlace(b.dataset.place);
  if (b.dataset.route) openRoute(b.dataset.route);
  if (b.dataset.era) openEra(b.dataset.era);
  if (b.dataset.mark) mark(b.dataset.id, b.dataset.mark);
  if (b.id === 'clearFilters') {
    state.tab = 'places';
    state.view = 'all';
    state.district = 'all';
    state.sourceTag = 'all';
    state.cat = 'all';
    state.query = '';
    $('#search').value = '';
    $('#districtFilter').value = 'all';
    render();
    if (mapAdapter) mapAdapter.fit(places);
    if (stage3D && state.is3D) stage3D.fitItems(places);
  }
});

$('#districtFilter').addEventListener('change', e => {
  state.district = e.target.value;
  closeDetail();
  render();
  if (mapAdapter) mapAdapter.fit(filtered());
  if (stage3D && state.is3D) stage3D.fitItems(filtered());
});

$('#search').addEventListener('input', e => {
  state.query = e.target.value.trim();
  closeDetail();
  render();
});

$('#closeDetail').onclick = closeDetail;
$('#reset').onclick = () => {
  closeDetail();
  const target = state.tab === 'planner' && state.plan?.length
    ? state.plan.map(find).filter(Boolean)
    : state.tab === 'routes'
      ? places
      : lastRenderedItems.length ? lastRenderedItems : places;
  if (state.is3D && stage3D) {
    stage3D.fitItems(target);
    return;
  }
  if (mapAdapter) mapAdapter.fit(target);
};
$('#zoomIn').onclick = () => state.is3D ? stage3D?.zoomIn() : mapAdapter?.zoomIn();
$('#zoomOut').onclick = () => state.is3D ? stage3D?.zoomOut() : mapAdapter?.zoomOut();
$('#toggle3d').onclick = () => toggle3DView(!state.is3D);
$('#toggleNight').onclick = () => {
  state.isNight = !state.isNight;
  if (mapAdapter) mapAdapter.setNight(state.isNight);
  if (stage3D) stage3D.setNight(state.isNight);
  $('#toggleNight').classList.toggle('active', state.isNight);
  $('#toggleNight').textContent = state.isNight ? '日' : '夜';
};
$('#retryMap').onclick = () => mapAdapter ? mapAdapter.retry() : initMap();
$('#about').onclick = () => $('#aboutDialog').showModal();
$('#closeAbout').onclick = () => $('#aboutDialog').close();
$('#mobileToggle').onclick = () => {
  setMobileSheetCollapsed(!document.body.classList.contains('list-collapsed'));
};
(() => {
  const handle = $('#sheetHandle');
  if (!handle) return;
  let sy = 0;
  handle.addEventListener('click', () => setMobileSheetCollapsed(!document.body.classList.contains('list-collapsed')));
  handle.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true });
  handle.addEventListener('touchend', e => {
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dy) > 24) setMobileSheetCollapsed(dy > 0);
  }, { passive: true });
})();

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
