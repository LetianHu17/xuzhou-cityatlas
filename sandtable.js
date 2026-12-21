(() => {
'use strict';

if (!window.THREE || !window.ATLAS || !window.XZ_3D_GEO) {
  document.body.innerHTML = '<div style="padding:40px;color:#fff;font-family:sans-serif">三维场景资源未加载完整，请刷新页面重试。</div>';
  return;
}

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const GEO = window.XZ_3D_GEO;
const PLACES = window.ATLAS.places;
const PLACE_MAP = new Map(PLACES.map(p => [p.id, p]));
const REF = GEO.ref;

// Geographic GCJ-02 -> 3D World Space (km, Y-up, North = -Z, East = +X)
function llToWorld(lat, lng) {
  return {
    x: (lng - REF.lng) * REF.kmLng,
    z: -(lat - REF.lat) * REF.kmLat
  };
}

function geoToWorld(gx, gy) {
  return { x: gx, z: -gy };
}

function distKm(a, b) {
  const dx = (a.lng - b.lng) * REF.kmLng;
  const dy = (a.lat - b.lat) * REF.kmLat;
  return Math.hypot(dx, dy);
}

// Precompute water polygon bounding boxes for ultra-fast lake terrain carving
const WATER_BOUNDS = GEO.waterPolys.map(poly => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const x = poly[i][0], y = poly[i][1];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return { poly, minX: minX - 0.12, maxX: maxX + 0.12, minY: minY - 0.12, maxY: maxY + 0.12 };
});

function pointInWater(gx, gy) {
  for (let p = 0; p < WATER_BOUNDS.length; p++) {
    const wb = WATER_BOUNDS[p];
    if (gx < wb.minX || gx > wb.maxX || gy < wb.minY || gy > wb.maxY) continue;
    const poly = wb.poly;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      if (((yi > gy) !== (yj > gy)) && (gx < (xj - xi) * (gy - yi) / (yj - yi + 1e-9) + xi)) {
        inside = !inside;
      }
    }
    if (inside) return true;
  }
  return false;
}

// Precompute world coordinates & sculpted terrain elevation (clamped flat inside lakes + organic ridge detail)
function sampleElevMeters(wx, wz) {
  const gx = wx;
  const gy = -wz;
  if (pointInWater(gx, gy)) return 0;
  let e = 0;
  for (let i = 0; i < GEO.peaks.length; i++) {
    const pk = GEO.peaks[i];
    const dx = gx - pk.x;
    const dy = gy - pk.y;
    const d2 = (dx * dx + dy * dy) / (pk.s * pk.s);
    if (d2 < 7.5) {
      // Subtle multi-frequency geological ridge modulation so hills read as natural mountain ranges
      const ridge = 1 + 0.14 * Math.sin(gx * 4.2 + gy * 2.7) * Math.cos(gy * 3.8 - gx * 1.9)
                      + 0.07 * Math.sin(gx * 8.5 - gy * 6.3);
      e += pk.h * Math.exp(-d2 * 1.05) * ridge;
    }
  }
  return Math.max(0, e);
}

PLACES.forEach(p => {
  const w = llToWorld(p.lat, p.lng);
  p._wx = w.x;
  p._wz = w.z;
  p._elevKm = sampleElevMeters(w.x, w.z) * 0.001;
});

// ===== Curated Data: Sources, Presets, and 5-Era Pengcheng Cultural Timeline =====
const SOURCE_OPTIONS = [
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

const DISTRICT_ORDER = ['泉山区', '云龙区', '鼓楼区', '铜山区', '贾汪区', '新沂市', '邳州市', '丰县', '睢宁县', '沛县'];

const PRESETS = [
  {
    id: 'all',
    label: '全域',
    icon: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5zM9 4v13.5M15 6.5V20"/>',
    cam: { x: 8, z: -2, dist: 86, yaw: 0.05, pitch: 0.90 }
  },
  {
    id: 'core',
    label: '主城',
    icon: '<path d="M4 20V9l4-2v13M10 20V4l5 2v14M17 20v-9l3 1v8M2 20h20"/>',
    cam: { x: 0.4, z: 1.0, dist: 12.8, yaw: -0.18, pitch: 0.68 }
  },
  {
    id: 'yunlong',
    label: '云龙湖山',
    icon: '<path d="M3 16c2.5-1.5 4.5-1.5 7 0s4.5 1.5 7 0 2.5-1.5 4 0M4 13l5-7 4 5 3-3 4 5"/>',
    cam: { x: -2.2, z: 2.3, dist: 6.2, yaw: -0.46, pitch: 0.58 }
  },
  {
    id: 'hubu',
    label: '户部山·回龙窝',
    icon: '<path d="M3 11l9-6 9 6M5 11v9h14v-9M9 20v-5h6v5"/>',
    cam: { x: 0.1, z: -0.15, dist: 3.1, yaw: 0.36, pitch: 0.58 }
  },
  {
    id: 'han',
    label: '汉文化',
    icon: '<path d="M4 19h16M6 19v-7h12v7M4 12h16l-2-5H6l-2 5zM9 7V4h6v3"/>',
    cam: { x: 1.9, z: 1.4, dist: 5.8, yaw: -0.28, pitch: 0.62 }
  },
  {
    id: 'guishan',
    label: '龟山',
    icon: '<path d="M3 18h18M5 18c1.5-6 4-9 7-9s5.5 3 7 9M10 18v-4h4v4"/>',
    cam: { x: -4.2, z: -5.4, dist: 5.0, yaw: 0.32, pitch: 0.62 }
  },
  {
    id: 'yaowan',
    label: '窑湾古镇',
    icon: '<path d="M3 17c3-1.5 6 1.5 9 0s6-1.5 9 0M6 14V8l6-3 6 3v6M10 14v-3h4v3"/>',
    cam: { x: 81.8, z: 9.2, dist: 15.5, yaw: -0.25, pitch: 0.66 }
  }
];

const TIMELINE_ERAS = [
  {
    id: 'xichu',
    num: '01',
    short: '西楚',
    era: '秦末汉初 · 公元前 206 年',
    title: '西楚雄风 · 霸王定都彭城',
    desc: '项羽自立西楚霸王、定都彭城，于南山之巅筑戏马台检阅兵马，留下一座“秋风戏马”的千年高台；城南汉王镇拔剑泉则传颂楚汉争锋遗韵。',
    placeIds: ['xima', 'hubu', 'bajianquan'],
    foodIds: ['mashijie', 'diguo'],
    cam: { x: -0.3, z: 1.2, dist: 5.4, yaw: 0.42, pitch: 0.56 }
  },
  {
    id: 'han',
    num: '02',
    short: '大汉',
    era: '两汉四百年 · 汉文化发祥地',
    title: '大汉气象 · 两汉三绝',
    desc: '“两汉文化看徐州”。从狮子山楚王陵兵马俑、徐州博物馆金缕玉衣，到龟山汉墓精度惊人的双甬道与汉画像石，再向西北延伸至丰沛刘邦故里与汉城，构成完整的两汉文明带。',
    placeIds: ['museum', 'han', 'han_stone', 'guishan', 'beidongshan', 'liubang_hometown', 'peixian_hancheng'],
    foodIds: ['gaohuang', 'jiuli_yangtang'],
    cam: { x: 0.5, z: -0.8, dist: 14.5, yaw: -0.24, pitch: 0.64 }
  },
  {
    id: 'sushi',
    num: '03',
    short: '宋韵',
    era: '北宋元丰 · 1077—1079 年',
    title: '苏轼彭城 · 黄楼治水与云龙放鹤',
    desc: '苏轼任徐州太守两年间，率军民抗御黄河大水、筑黄楼镇河，赋《快哉此风》名快哉亭，又常登云龙山寻张天骥放鹤亭，将诗意深深写进徐州山水。',
    placeIds: ['huanglou', 'kuaizaiting', 'mountain'],
    foodIds: ['sugongwashe', 'qibaisui'],
    cam: { x: -0.4, z: 0.4, dist: 6.4, yaw: -0.35, pitch: 0.60 }
  },
  {
    id: 'mingqing',
    num: '04',
    short: '烟火',
    era: '明清运河 · 古街与市井百味',
    desc: '明清以来，户部山大院依山错落，回龙窝街巷藏着彭城老城肌理，京杭大运河畔的窑湾古镇商贾云集；而马市街饣它汤、两来风辣汤与地锅烧烤至今热气腾腾。',
    placeIds: ['huilong', 'folklore_museum', 'hubu', 'yaowan'],
    foodIds: ['mashijie', 'lianglaifeng_wenting', 'diguo', 'laojiadiguo'],
    cam: { x: 0.15, z: -0.05, dist: 2.9, yaw: 0.28, pitch: 0.54 }
  },
  {
    id: 'modern',
    num: '05',
    short: '湖山',
    era: '当代徐州 · 一城青山半城湖',
    desc: '云龙湖烟波与苏宁广场天际线隔山相望，新城区大龙湖舒展现代水岸，昔日采煤塌陷区蝶变为潘安湖国家湿地与潘安水镇，吕梁山悬水湖续写徐州山水新篇。',
    placeIds: ['lake', 'nanhu', 'pengcheng', 'dalonghu', 'pananhu', 'pananshuizhen', 'lvliangshan'],
    foodIds: ['azhe', 'laoliuzhong'],
    cam: { x: 4.5, z: -1.8, dist: 26.0, yaw: -0.22, pitch: 0.66 }
  }
];

const LANDMARK_NAMES = new Set([
  'museum', 'lake', 'mountain', 'han', 'guishan', 'huanglou', 'huilong', 'hubu',
  'xima', 'pengcheng', 'dalonghu', 'pananhu', 'yaowan', 'liubang_hometown', 'peixian_hancheng', 'lvliangshan'
]);

const CAT_COLORS = {
  paper: {
    history: '#a6422c',
    nature: '#38796a',
    street: '#bd7c22',
    food: '#c65d2f',
    play: '#286493'
  },
  ink: {
    history: '#dc6b52',
    nature: '#58b39b',
    street: '#e0a244',
    food: '#e8824d',
    play: '#5aa8d0'
  }
};

function placePinColor(p, isInk) {
  const pal = isInk ? CAT_COLORS.ink : CAT_COLORS.paper;
  if (state.showPlay && !state.showFood) return pal.play;
  if (state.showFood && !state.showPlay) return pal.food;
  return pal[p.cat] || (p.resourceType === 'food' ? pal.food : pal.play);
}

// ===== App State =====
const state = {
  mode: 'sandtable',   // 'sandtable' | 'hex' | 'link' | 'timeline'
  theme: 'paper',      // 'paper' (default 宣纸青绿) | 'ink' (optional 墨黛夜游)
  showPlay: true,
  showFood: true,
  district: 'all',
  sourceTag: 'all',
  exag: 3.0,
  layers: { terrain: true, water: true, roads: true, buildings: true, districts: true },
  selectedId: null,
  selectedHexKey: null,
  linkRadiusKm: 1.0,
  eraIndex: 0,
  eraAutoPlay: false,
  autoOrbit: false,
  touring: false,
  presetId: 'core'
};

// Camera spherical controller state
const camCur = { x: 0.4, z: 1.0, dist: 12.8, yaw: -0.18, pitch: 0.68 };
const camDst = { ...camCur };
let flyAnim = null;

function flyTo(target, duration = 950) {
  flyAnim = {
    start: performance.now(),
    duration,
    from: { ...camCur },
    to: {
      x: target.x ?? camDst.x,
      z: target.z ?? camDst.z,
      dist: target.dist ?? camDst.dist,
      yaw: target.yaw ?? camDst.yaw,
      pitch: target.pitch ?? camDst.pitch
    }
  };
  Object.assign(camDst, flyAnim.to);
}

// ===== Three.js Scene Setup =====
const viewCanvas = $('#view');
const marksCanvas = $('#marks');
const marksCtx = marksCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({ canvas: viewCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.08, 450);

// Lights
const hemiLight = new THREE.HemisphereLight(0x88c8e8, 0x0b1c26, 0.95);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xfff0d6, 1.05);
dirLight.position.set(45, 75, 35);
scene.add(dirLight);
const rimLight = new THREE.DirectionalLight(0x4ac8e8, 0.42);
rimLight.position.set(-55, 40, -45);
scene.add(rimLight);

// Layer groups
const terrainGroup = new THREE.Group();
const waterGroup = new THREE.Group();
const roadsGroup = new THREE.Group();
const buildingsGroup = new THREE.Group();
const districtsGroup = new THREE.Group();
const hexGroup = new THREE.Group();
const linkGroup = new THREE.Group();
const storyGroup = new THREE.Group();

scene.add(terrainGroup, waterGroup, roadsGroup, buildingsGroup, districtsGroup, hexGroup, linkGroup, storyGroup);

// ===== 1. Build Sculpted Terrain + Crisp Elevation Contours =====
const terrainMats = [];
let contourMat = null;

function buildTerrainMesh(width, depth, segX, segZ, centerX, centerZ, yBias) {
  const geom = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geom.rotateX(-Math.PI / 2);
  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const elevs = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + centerX;
    const wz = pos.getZ(i) + centerZ;
    const elevM = sampleElevMeters(wx, wz);
    pos.setXYZ(i, wx, elevM * 0.001 + yBias, wz);
    elevs[i] = elevM;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.userData.elevs = elevs;
  geom.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: yBias < 0 ? 3 : 1,
    polygonOffsetUnits: 1
  });
  terrainMats.push({ geom, mat });
  return new THREE.Mesh(geom, mat);
}

// Wide municipality base + high-resolution urban basin terrain
const outerTerrain = buildTerrainMesh(230, 175, 110, 88, 8, -4, -0.025);
const coreTerrain = buildTerrainMesh(58, 46, 170, 140, 6, -1, 0.0);
terrainGroup.add(outerTerrain, coreTerrain);

// Build crisp topographic contour rings around all 17 mountains (Marching Squares on core + outer peaks!)
function buildContourLines() {
  const verts = [];
  const levels = [22, 45, 70, 95, 125, 160, 200, 245, 300];

  function addGridContours(x0, x1, z0, z1, nx, nz) {
    const dx = (x1 - x0) / nx;
    const dz = (z1 - z0) / nz;
    const grid = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) {
      const wz = z0 + j * dz;
      for (let i = 0; i <= nx; i++) {
        grid[j * (nx + 1) + i] = sampleElevMeters(x0 + i * dx, wz);
      }
    }
    const stride = nx + 1;
    for (let li = 0; li < levels.length; li++) {
      const lv = levels[li];
      const y = lv * 0.001 + 0.006;
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const e00 = grid[j * stride + i];
          const e10 = grid[j * stride + i + 1];
          const e11 = grid[(j + 1) * stride + i + 1];
          const e01 = grid[(j + 1) * stride + i];
          const mn = Math.min(e00, e10, e11, e01);
          const mx = Math.max(e00, e10, e11, e01);
          if (lv <= mn || lv >= mx) continue;

          const pts = [];
          const xL = x0 + i * dx, xR = xL + dx;
          const zT = z0 + j * dz, zB = zT + dz;
          if ((e00 < lv) !== (e10 < lv)) pts.push([xL + (lv - e00) / (e10 - e00) * dx, zT]);
          if ((e10 < lv) !== (e11 < lv)) pts.push([xR, zT + (lv - e10) / (e11 - e10) * dz]);
          if ((e11 < lv) !== (e01 < lv)) pts.push([xR - (lv - e11) / (e01 - e11) * dx, zB]);
          if ((e01 < lv) !== (e00 < lv)) pts.push([xL, zB - (lv - e01) / (e00 - e01) * dz]);
          if (pts.length >= 2) {
            verts.push(pts[0][0], y, pts[0][1], pts[1][0], y, pts[1][1]);
            if (pts.length === 4) {
              verts.push(pts[2][0], y, pts[2][1], pts[3][0], y, pts[3][1]);
            }
          }
        }
      }
    }
  }

  // Dense contours across central urban + Jiawang + Lvliang mountains
  addGridContours(-14, 38, -26, 16, 150, 120);
  // Contours for eastern mountains (Aishan & Malingshan)
  addGridContours(60, 118, -36, 18, 64, 60);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  contourMat = new THREE.LineBasicMaterial({ color: 0x5dc4a2, transparent: true, opacity: 0.42 });
  terrainGroup.add(new THREE.LineSegments(g, contourMat));
}
buildContourLines();

function colorTerrainForTheme(isInk) {
  // Paper (default): 宣纸暖白底 + 青绿山水 (#38796a)
  // Ink (optional night): 徽墨深黛底 + 苍松墨绿
  const cFlat = new THREE.Color(isInk ? 0x181e1b : 0xf0ece2);
  const cFoot = new THREE.Color(isInk ? 0x1e332c : 0xb3ccb9);
  const cMid  = new THREE.Color(isInk ? 0x285144 : 0x629682);
  const cPeak = new THREE.Color(isInk ? 0x387462 : 0x2c6859);
  const tmp = new THREE.Color();

  terrainMats.forEach(({ geom }) => {
    const elevs = geom.userData.elevs;
    const col = geom.attributes.color;
    for (let i = 0; i < elevs.length; i++) {
      const e = elevs[i];
      if (e < 6) {
        tmp.copy(cFlat);
      } else if (e < 46) {
        tmp.copy(cFlat).lerp(cFoot, (e - 6) / 40);
      } else if (e < 140) {
        tmp.copy(cFoot).lerp(cMid, (e - 46) / 94);
      } else {
        tmp.copy(cMid).lerp(cPeak, Math.min(1, (e - 140) / 180));
      }
      col.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    col.needsUpdate = true;
  });
  if (contourMat) {
    contourMat.color.setHex(isInk ? 0x6db8a0 : 0x2c6153);
    contourMat.opacity = isInk ? 0.36 : 0.34;
  }
}

// ===== 2. Build Ribbon Strip Helper (true physical width for rivers & highways) =====
function buildRibbonGeometry(polylines, widthKm, yHeight) {
  const positions = [];
  const half = widthKm * 0.5;
  for (let p = 0; p < polylines.length; p++) {
    const line = polylines[p];
    if (line.length < 2) continue;
    const pts = line.map(pt => geoToWorld(pt[0], pt[1]));
    const leftPts = [];
    const rightPts = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let dx = next.x - prev.x;
      let dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const nx = -dz;
      const nz = dx;
      leftPts.push([pts[i].x + nx * half, pts[i].z + nz * half]);
      rightPts.push([pts[i].x - nx * half, pts[i].z - nz * half]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const l0 = leftPts[i], r0 = rightPts[i];
      const l1 = leftPts[i + 1], r1 = rightPts[i + 1];
      positions.push(
        l0[0], yHeight, l0[1],
        r0[0], yHeight, r0[1],
        l1[0], yHeight, l1[1],
        r0[0], yHeight, r0[1],
        r1[0], yHeight, r1[1],
        l1[0], yHeight, l1[1]
      );
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

// ===== 3. Waterbodies (Lakes + Glowing Shorelines + Rivers/Canals) =====
const lakeFillMat = new THREE.MeshBasicMaterial({ color: 0x0d5d75, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
const lakeEdgeMat = new THREE.LineBasicMaterial({ color: 0x4be4f2, transparent: true, opacity: 0.85 });
const riverMat = new THREE.MeshBasicMaterial({ color: 0x20a4bd, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
const riverGlowMat = new THREE.LineBasicMaterial({ color: 0x62eefc, transparent: true, opacity: 0.72 });

GEO.waterPolys.forEach(poly => {
  if (poly.length < 4) return;
  const shape = new THREE.Shape();
  poly.forEach((pt, idx) => {
    // Shape is in XY; rotateX(-PI/2) maps (x, y) -> (x, 0, -y), matching geoToWorld(gx, gy)!
    if (idx === 0) shape.moveTo(pt[0], pt[1]);
    else shape.lineTo(pt[0], pt[1]);
  });
  const sGeom = new THREE.ShapeGeometry(shape);
  sGeom.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(sGeom, lakeFillMat);
  mesh.position.y = 0.018;
  waterGroup.add(mesh);

  const edgePts = poly.map(pt => new THREE.Vector3(pt[0], 0.024, -pt[1]));
  const eGeom = new THREE.BufferGeometry().setFromPoints(edgePts);
  waterGroup.add(new THREE.Line(eGeom, lakeEdgeMat));
});

// Rivers & Canals as crisp glowing ribbons + centerline highlights
const riverRibbon = new THREE.Mesh(buildRibbonGeometry(GEO.rivers, 0.115, 0.019), riverMat);
waterGroup.add(riverRibbon);
GEO.rivers.forEach(line => {
  const pts = line.map(pt => new THREE.Vector3(pt[0], 0.025, -pt[1]));
  waterGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), riverGlowMat));
});

// ===== 4. Arterial Road Network (Glowing Golden Highways + Urban Street Mesh) =====
const majorRoadMat = new THREE.MeshBasicMaterial({ color: 0xe6a647, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
const majorRoadGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
const minorRoadMat = new THREE.LineBasicMaterial({ color: 0x3f6172, transparent: true, opacity: 0.45 });

roadsGroup.add(new THREE.Mesh(buildRibbonGeometry(GEO.roadsMajor, 0.036, 0.030), majorRoadMat));
roadsGroup.add(new THREE.Mesh(buildRibbonGeometry(GEO.roadsMajor, 0.078, 0.027), majorRoadGlowMat));
GEO.roadsMinor.forEach(line => {
  const pts = line.map(pt => new THREE.Vector3(pt[0], 0.022, -pt[1]));
  roadsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), minorRoadMat));
});

// ===== 5. Official 10-District Administrative Boundaries =====
const districtLineMat = new THREE.LineBasicMaterial({ color: 0x4c8ca3, transparent: true, opacity: 0.56 });
GEO.districts.forEach(d => {
  d.rings.forEach(ring => {
    const pts = ring.map(pt => new THREE.Vector3(pt[0], 0.032, -pt[1]));
    districtsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), districtLineMat));
  });
});

// ===== 6. 3D Urban Buildings (Single GPU InstancedMesh + Architectural Facades) =====
function makeFacadeTexture(isInk) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isInk ? '#232a26' : '#e6e0d2';
  ctx.fillRect(0, 0, 128, 256);

  const cols = 8, rows = 20;
  const cw = 128 / cols, rh = 256 / rows;
  let seed = isInk ? 1731 : 8821;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  for (let r = 1; r < rows - 1; r++) {
    for (let col = 0; col < cols; col++) {
      const v = rand();
      if (isInk) {
        // Warm Pengcheng lantern-lit windows (warm amber & soft ivory)
        if (v > 0.72) ctx.fillStyle = v > 0.87 ? '#f5cb7d' : '#f2dfc0';
        else if (v > 0.50) ctx.fillStyle = '#474c45';
        else ctx.fillStyle = '#181d1a';
      } else {
        // Sunlit stone & subtle ink-glass architectural windows
        ctx.fillStyle = v > 0.35 ? '#9ea7a1' : '#c6c5bc';
      }
      ctx.fillRect(col * cw + 2.5, r * rh + 2.5, cw - 5, rh - 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const inkBldTex = makeFacadeTexture(true);
const paperBldTex = makeFacadeTexture(false);
const bldSideMat = new THREE.MeshLambertMaterial({ map: paperBldTex, color: 0xffffff });
const bldRoofMat = new THREE.MeshLambertMaterial({ color: 0xd8d2c5 });

const bldCount = GEO.buildings.length;
const bldBoxGeom = new THREE.BoxGeometry(1, 1, 1);
bldBoxGeom.translate(0, 0.5, 0);
const bldMesh = new THREE.InstancedMesh(bldBoxGeom, [bldSideMat, bldSideMat, bldRoofMat, bldRoofMat, bldSideMat, bldSideMat], bldCount);
const dummy = new THREE.Object3D();
const tmpCol = new THREE.Color();

function populateBuildings(isInk) {
  const bldScale = 0.75 + state.exag * 0.55;
  for (let i = 0; i < bldCount; i++) {
    const [gx, gy, w, d, hM, rot] = GEO.buildings[i];
    const p = geoToWorld(gx, gy);
    const baseY = sampleElevMeters(p.x, p.z) * 0.001 * state.exag;
    const hKm = hM * 0.001 * bldScale;
    dummy.position.set(p.x, baseY, p.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(w, hKm, d);
    dummy.updateMatrix();
    bldMesh.setMatrixAt(i, dummy.matrix);

    if (isInk) {
      if (hM > 140) tmpCol.setHex(0xf2cfa0);
      else if (hM > 70) tmpCol.setHex(0x9ea8a0);
      else if (hM < 18) tmpCol.setHex(0xb8967c);
      else tmpCol.setHex(0x7c867f);
    } else {
      // Sunlit Xuan-paper palette: limestone high-rises + subtle warm terracotta low-rise heritage blocks!
      if (hM > 140) tmpCol.setHex(0xd6d2c8);
      else if (hM > 70) tmpCol.setHex(0xe2ddd2);
      else if (hM < 18) tmpCol.setHex(0xdcc2b0);
      else tmpCol.setHex(0xebe6db);
    }
    bldMesh.setColorAt(i, tmpCol);
  }
  bldMesh.instanceMatrix.needsUpdate = true;
  if (bldMesh.instanceColor) bldMesh.instanceColor.needsUpdate = true;
}
populateBuildings(false);
buildingsGroup.add(bldMesh);

// ===== Filtering Helper =====
function getVisiblePlaces() {
  return PLACES.filter(p => {
    if (p.resourceType === 'play' && !state.showPlay) return false;
    if (p.resourceType === 'food' && !state.showFood) return false;
    if (state.district !== 'all' && p.area !== state.district) return false;
    if (state.sourceTag !== 'all' && !(p.dataSources || []).includes(state.sourceTag)) return false;
    return true;
  });
}

// ===== 7. Mode 2: 3D Hexagonal Density Towers ('hex' mode) =====
const HEX_R = 0.56; // ~1.12 km across
let hexCells = [];
let hexHitMeshes = [];
let peakHex = null;

function axialRound(qf, rf) {
  let q = Math.round(qf);
  let r = Math.round(rf);
  let s = Math.round(-qf - rf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - (-qf - rf));
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return [q, r];
}

function worldToHex(x, z) {
  const qf = (Math.sqrt(3) / 3 * x - 1 / 3 * z) / HEX_R;
  const rf = (2 / 3 * z) / HEX_R;
  return axialRound(qf, rf);
}

function hexToWorld(q, r) {
  return {
    x: HEX_R * Math.sqrt(3) * (q + r / 2),
    z: HEX_R * 1.5 * r
  };
}

function hexRampColor(ratio) {
  // Mineral Jade -> Lake Teal -> Glazed Amber -> Terracotta -> Han Seal Vermilion
  const stops = [
    new THREE.Color(0x6e9d8f),
    new THREE.Color(0x38796a),
    new THREE.Color(0xbd7c22),
    new THREE.Color(0xc65d2f),
    new THREE.Color(0xa6422c)
  ];
  const t = Math.max(0, Math.min(1, ratio)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t));
  return stops[i].clone().lerp(stops[i + 1], t - i);
}

function clearGroup(group) {
  while (group.children.length) {
    const ch = group.children.pop();
    if (ch.geometry) ch.geometry.dispose();
    if (ch.material) {
      if (Array.isArray(ch.material)) ch.material.forEach(m => m.dispose());
      else ch.material.dispose();
    }
  }
}

function rebuildHexTowers() {
  clearGroup(hexGroup);
  hexCells = [];
  hexHitMeshes = [];
  peakHex = null;

  if (state.mode !== 'hex') return;

  const items = getVisiblePlaces();
  const buckets = new Map();
  items.forEach(p => {
    const [q, r] = worldToHex(p._wx, p._wz);
    const key = `${q},${r}`;
    if (!buckets.has(key)) {
      const c = hexToWorld(q, r);
      buckets.set(key, { key, q, r, x: c.x, z: c.z, items: [] });
    }
    buckets.get(key).items.push(p);
  });

  hexCells = [...buckets.values()].sort((a, b) => b.items.length - a.items.length);
  const maxCount = hexCells.length ? hexCells[0].items.length : 1;
  peakHex = hexCells[0] || null;

  const cylGeom = new THREE.CylinderGeometry(HEX_R * 0.87, HEX_R * 0.91, 1, 6);
  cylGeom.translate(0, 0.5, 0);

  hexCells.forEach(cell => {
    const count = cell.items.length;
    const ratio = maxCount > 1 ? Math.pow(count / maxCount, 0.72) : 1;
    const h = 0.18 + ratio * 1.95 * (0.55 + state.exag * 0.16);
    const baseY = sampleElevMeters(cell.x, cell.z) * 0.001 * state.exag + 0.025;
    cell.topY = baseY + h;

    const col = hexRampColor(ratio);
    const isSel = state.selectedHexKey === cell.key;
    const isInk = state.theme === 'ink';
    const mat = new THREE.MeshLambertMaterial({
      color: isSel ? (isInk ? 0xf2c97d : 0x7c2918) : col,
      emissive: isSel ? 0x5c2314 : col.clone().multiplyScalar(isInk ? 0.28 : 0.08),
      transparent: true,
      opacity: isSel ? 0.98 : 0.90
    });
    const mesh = new THREE.Mesh(cylGeom.clone(), mat);
    mesh.position.set(cell.x, baseY, cell.z);
    mesh.scale.set(1, h, 1);
    mesh.userData.hexCell = cell;
    hexGroup.add(mesh);
    hexHitMeshes.push(mesh);

    const ringPts = [];
    for (let k = 0; k <= 6; k++) {
      const a = k * Math.PI / 3 + Math.PI / 6;
      ringPts.push(new THREE.Vector3(
        cell.x + Math.cos(a) * HEX_R * 0.88,
        cell.topY + 0.012,
        cell.z + Math.sin(a) * HEX_R * 0.88
      ));
    }
    const rim = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: isSel ? 0xffffff : (isInk ? 0xf5deb3 : 0xfaf8f3), transparent: true, opacity: isSel ? 1 : 0.8 })
    );
    hexGroup.add(rim);
  });
  cylGeom.dispose();
  updateModeContext();
}

// ===== 8. Mode 3: 3D Curved Spatial Coupling Arcs ('link' mode) =====
let animatedPulses = [];
let activeLinkTargets = [];

function getNearbyOpposite(anchor, radiusKm) {
  const targetType = anchor.resourceType === 'play' ? 'food' : 'play';
  return PLACES
    .filter(o => o.id !== anchor.id && o.resourceType === targetType && !o.excludeFromMainTable)
    .map(o => ({ place: o, km: distKm(anchor, o) }))
    .filter(x => x.km <= radiusKm)
    .sort((a, b) => a.km - b.km);
}

function rebuildLinkArcs() {
  clearGroup(linkGroup);
  animatedPulses = [];
  activeLinkTargets = [];

  if (state.mode !== 'link') return;

  let anchor = state.selectedId ? PLACE_MAP.get(state.selectedId) : null;
  if (!anchor) {
    anchor = PLACE_MAP.get('huilong') || PLACES[0];
    state.selectedId = anchor.id;
  }

  const r = state.linkRadiusKm;
  const ay = anchor._elevKm * state.exag + 0.04;
  const linked = getNearbyOpposite(anchor, r);
  activeLinkTargets = linked;

  const isInk = state.theme === 'ink';
  const ringHex = anchor.resourceType === 'play' ? (isInk ? 0x5aa8d0 : 0x286493) : (isInk ? 0xe8824d : 0xc65d2f);
  const discGeom = new THREE.CircleGeometry(r, 72);
  discGeom.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    color: ringHex,
    transparent: true,
    opacity: isInk ? 0.12 : 0.09,
    depthWrite: false
  });
  const disc = new THREE.Mesh(discGeom, discMat);
  disc.position.set(anchor._wx, 0.036, anchor._wz);
  linkGroup.add(disc);

  // Dashed 3D ring on ground
  const ringPts = [];
  const segs = 96;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(anchor._wx + Math.cos(a) * r, 0.045, anchor._wz + Math.sin(a) * r));
  }
  const ringGeom = new THREE.BufferGeometry().setFromPoints(ringPts);
  const ringLine = new THREE.Line(ringGeom, new THREE.LineDashedMaterial({
    color: ringHex,
    dashSize: 0.09,
    gapSize: 0.05,
    transparent: true,
    opacity: 0.92
  }));
  ringLine.computeLineDistances();
  linkGroup.add(ringLine);

  // Anchor vertical beacon in Han seal vermilion
  const beaconGeom = new THREE.CylinderGeometry(0.018, 0.042, 0.55, 12);
  beaconGeom.translate(0, 0.275, 0);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: isInk ? 0xe0785a : 0xa6422c,
    transparent: true,
    opacity: 0.90
  });
  const beacon = new THREE.Mesh(beaconGeom, beaconMat);
  beacon.position.set(anchor._wx, ay, anchor._wz);
  linkGroup.add(beacon);

  // Elevated 3D parabolic arcs matching main map Terracotta (#c65d2f) / Mineral Cerulean (#286493)
  const arcHex = anchor.resourceType === 'play' ? (isInk ? 0xe8824d : 0xc65d2f) : (isInk ? 0x5aa8d0 : 0x286493);
  const orbGeom = new THREE.SphereGeometry(0.026, 8, 8);

  linked.forEach(({ place: o, km }, idx) => {
    const oy = o._elevKm * state.exag + 0.04;
    const p0 = new THREE.Vector3(anchor._wx, ay + 0.05, anchor._wz);
    const p2 = new THREE.Vector3(o._wx, oy + 0.04, o._wz);
    const peakH = Math.max(ay, oy) + 0.28 + km * 0.42 * (0.65 + state.exag * 0.12);
    const p1 = new THREE.Vector3((p0.x + p2.x) * 0.5, peakH, (p0.z + p2.z) * 0.5);
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);

    const tubeGeom = new THREE.TubeGeometry(curve, 28, idx < 6 ? 0.014 : 0.009, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: arcHex,
      transparent: true,
      opacity: idx < 8 ? 0.86 : 0.54
    });
    linkGroup.add(new THREE.Mesh(tubeGeom, tubeMat));

    const orb = new THREE.Mesh(orbGeom.clone(), new THREE.MeshBasicMaterial({ color: isInk ? 0xfff5e0 : 0xa6422c }));
    linkGroup.add(orb);
    animatedPulses.push({ curve, mesh: orb, offset: (idx * 0.17) % 1, speed: 0.24 + (idx % 4) * 0.04 });
  });
  orbGeom.dispose();

  updateModeContext();
  openPlaceDrawer(anchor);
}

// ===== 9. Mode 4: Pengcheng Cultural Timeline Story Arcs ('timeline' mode) =====
let storyPulses = [];

function rebuildStoryArcs() {
  clearGroup(storyGroup);
  storyPulses = [];
  if (state.mode !== 'timeline') return;

  const era = TIMELINE_ERAS[state.eraIndex];
  const stops = era.placeIds.map(id => PLACE_MAP.get(id)).filter(Boolean);
  const foods = era.foodIds.map(id => PLACE_MAP.get(id)).filter(Boolean);

  const isInk = state.theme === 'ink';
  const arcColor = isInk ? 0xdc7654 : 0xa6422c;
  const foodRingColor = isInk ? 0xe8824d : 0xc65d2f;

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const d = Math.hypot(a._wx - b._wx, a._wz - b._wz);
    const p0 = new THREE.Vector3(a._wx, a._elevKm * state.exag + 0.06, a._wz);
    const p2 = new THREE.Vector3(b._wx, b._elevKm * state.exag + 0.06, b._wz);
    const peak = Math.max(p0.y, p2.y) + Math.min(6.5, 0.35 + d * 0.22);
    const p1 = new THREE.Vector3((p0.x + p2.x) * 0.5, peak, (p0.z + p2.z) * 0.5);
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 36, Math.min(0.11, 0.016 + d * 0.0025), 6, false),
      new THREE.MeshBasicMaterial({ color: arcColor, transparent: true, opacity: 0.86 })
    );
    storyGroup.add(tube);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(Math.min(0.18, 0.035 + d * 0.004), 8, 8),
      new THREE.MeshBasicMaterial({ color: isInk ? 0xfff0d4 : 0xbd7c22 })
    );
    storyGroup.add(orb);
    storyPulses.push({ curve, mesh: orb, offset: (i * 0.23) % 1, speed: 0.22 });
  }

  [...stops, ...foods].forEach(p => {
    const isFood = p.resourceType === 'food';
    const r = Math.max(0.16, camDst.dist * 0.018);
    const ringGeom = new THREE.RingGeometry(r * 0.65, r, 32);
    ringGeom.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeom,
      new THREE.MeshBasicMaterial({
        color: isFood ? foodRingColor : arcColor,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide
      })
    );
    ring.position.set(p._wx, p._elevKm * state.exag + 0.05, p._wz);
    storyGroup.add(ring);
  });
}

// ===== Theme Application ('paper' 宣纸青绿 default | 'ink' 墨黛夜游 optional) =====
function applyTheme(theme) {
  state.theme = theme;
  const isInk = theme === 'ink';
  document.body.classList.toggle('theme-paper', !isInk);
  document.body.classList.toggle('theme-ink', isInk);

  const bgHex = isInk ? 0x171b19 : 0xf1ede4;
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, isInk ? 0.0052 : 0.0040);

  hemiLight.color.setHex(isInk ? 0xc2c8be : 0xfffcf5);
  hemiLight.groundColor.setHex(isInk ? 0x141a17 : 0xc4bfb0);
  hemiLight.intensity = isInk ? 0.72 : 0.68;
  dirLight.color.setHex(isInk ? 0xffdfb8 : 0xfff7e8);
  dirLight.intensity = isInk ? 0.68 : 0.56;
  rimLight.color.setHex(isInk ? 0x6ea696 : 0x9ec0b4);
  rimLight.intensity = isInk ? 0.24 : 0.14;

  colorTerrainForTheme(isInk);

  // Water: soft mineral lake blue (#7bb5c7 fill + #286493 shore) in paper mode; moonlit teal-slate in ink mode
  lakeFillMat.color.setHex(isInk ? 0x224c5c : 0x7eb6c8);
  lakeEdgeMat.color.setHex(isInk ? 0x5ca3ba : 0x286493);
  riverMat.color.setHex(isInk ? 0x2d6275 : 0x7ab2c4);
  riverGlowMat.color.setHex(isInk ? 0x6ab4cc : 0x286493);

  // Roads: glazed antique amber (#bd7c22) echoing main map's street tone
  majorRoadMat.color.setHex(isInk ? 0xd99b43 : 0xc68b33);
  majorRoadGlowMat.color.setHex(isInk ? 0xf5cc80 : 0xebd7b0);
  majorRoadGlowMat.opacity = isInk ? 0.20 : 0.30;
  minorRoadMat.color.setHex(isInk ? 0x3b443f : 0xcbc5b7);

  // Official 10-district boundaries: warm ink-stone hairline
  districtLineMat.color.setHex(isInk ? 0x7a857c : 0x998e7c);
  districtLineMat.opacity = isInk ? 0.55 : 0.62;

  bldSideMat.map = isInk ? inkBldTex : paperBldTex;
  bldSideMat.needsUpdate = true;
  bldRoofMat.color.setHex(isInk ? 0x2d3530 : 0xdbd5c8);
  populateBuildings(isInk);

  $('#iconTheme').innerHTML = isInk
    ? '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>'
    : '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11z"/>';

  if (state.mode === 'hex') rebuildHexTowers();
  if (state.mode === 'link') rebuildLinkArcs();
  if (state.mode === 'timeline') rebuildStoryArcs();
}

// ===== 2D Screen-Space Marker, Cluster & Label Engine =====
let hitTargets = []; // [{ x, y, r, kind, data }]
const projVec = new THREE.Vector3();

function projectToScreen(wx, wy, wz, w, h) {
  projVec.set(wx, wy, wz).project(camera);
  if (projVec.z > 1 || projVec.z < -1) return null;
  return {
    sx: (projVec.x * 0.5 + 0.5) * w,
    sy: (-projVec.y * 0.5 + 0.5) * h,
    depth: projVec.z
  };
}

function drawMarksOverlay() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (marksCanvas.width !== Math.floor(w * dpr) || marksCanvas.height !== Math.floor(h * dpr)) {
    marksCanvas.width = Math.floor(w * dpr);
    marksCanvas.height = Math.floor(h * dpr);
  }
  marksCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  marksCtx.clearRect(0, 0, w, h);
  hitTargets = [];

  const isInk = state.theme === 'ink';
  const playCol = isInk ? CAT_COLORS.ink.play : CAT_COLORS.paper.play;
  const foodCol = isInk ? CAT_COLORS.ink.food : CAT_COLORS.paper.food;
  const sealCol = isInk ? '#d4654b' : '#a6422c';

  // Reserve safe HUD zones so canvas labels never bleed behind brand title or mode bar
  const labelBoxes = [
    [0, 0, 265, 185],
    [w / 2 - 230, 0, w / 2 + 230, 76]
  ];
  function canPlaceLabel(x, y, textW, textH) {
    const pad = 4;
    const x1 = x - textW / 2 - pad, x2 = x + textW / 2 + pad;
    const y1 = y - textH / 2 - pad, y2 = y + textH / 2 + pad;
    for (let i = 0; i < labelBoxes.length; i++) {
      const b = labelBoxes[i];
      if (!(x2 < b[0] || x1 > b[2] || y2 < b[1] || y1 > b[3])) return false;
    }
    labelBoxes.push([x1, y1, x2, y2]);
    return true;
  }

  function drawLabel(text, x, y, size = 12, color = null, force = false) {
    marksCtx.font = `600 ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    const tw = marksCtx.measureText(text).width;
    if (!force && !canPlaceLabel(x, y, tw, size + 2)) return false;
    if (force) labelBoxes.push([x - tw / 2 - 4, y - size / 2 - 4, x + tw / 2 + 4, y + size / 2 + 4]);
    marksCtx.textAlign = 'center';
    marksCtx.textBaseline = 'middle';
    marksCtx.lineWidth = 3.6;
    marksCtx.strokeStyle = isInk ? 'rgba(20, 24, 22, 0.90)' : 'rgba(250, 248, 243, 0.94)';
    marksCtx.strokeText(text, x, y);
    marksCtx.fillStyle = color || (isInk ? '#f3efe6' : '#292e2a');
    marksCtx.fillText(text, x, y);
    return true;
  }

  // District labels when zoomed wide out
  if (state.layers.districts && camCur.dist > 28) {
    GEO.districts.forEach(d => {
      const wPos = geoToWorld(d.center[0], d.center[1]);
      const sc = projectToScreen(wPos.x, 0.12, wPos.z, w, h);
      if (!sc || sc.sx < 20 || sc.sx > w - 20 || sc.sy < 60 || sc.sy > h - 60) return;
      drawLabel(d.name, sc.sx, sc.sy, 11.5, isInk ? 'rgba(218, 214, 202, 0.72)' : 'rgba(115, 118, 108, 0.88)');
    });
  }

  // Subtle lake names at medium zoom
  if (camCur.dist <= 22 && camCur.dist >= 2.2 && state.mode !== 'hex') {
    GEO.waterLabels.slice(0, 7).forEach(wl => {
      const wp = geoToWorld(wl.x, wl.y);
      const sc = projectToScreen(wp.x, 0.04, wp.z, w, h);
      if (!sc || sc.sx < 40 || sc.sx > w - 40 || sc.sy < 80 || sc.sy > h - 90) return;
      drawLabel(wl.name, sc.sx, sc.sy, 11, isInk ? 'rgba(134, 198, 218, 0.82)' : 'rgba(40, 100, 147, 0.88)');
    });
  }

  // ---- MODE: HEX ----
  if (state.mode === 'hex') {
    hexCells.forEach(cell => {
      const sc = projectToScreen(cell.x, cell.topY + 0.08, cell.z, w, h);
      if (!sc || sc.sx < 10 || sc.sx > w - 10 || sc.sy < 10 || sc.sy > h - 10) return;
      const isPeak = peakHex && cell.key === peakHex.key;
      const isSel = state.selectedHexKey === cell.key;
      if (cell.items.length >= 2 || isSel || camCur.dist < 14) {
        drawLabel(
          String(cell.items.length),
          sc.sx,
          sc.sy,
          isPeak || isSel ? 13 : 11,
          isPeak || isSel ? sealCol : (isInk ? '#f5efe2' : '#292e2a'),
          isPeak || isSel
        );
      }
      hitTargets.push({ x: sc.sx, y: sc.sy, r: 16, kind: 'hex', data: cell });
    });
    return;
  }

  // ---- MODE: LINK ----
  if (state.mode === 'link') {
    const anchor = PLACE_MAP.get(state.selectedId);
    if (!anchor) return;
    const asc = projectToScreen(anchor._wx, anchor._elevKm * state.exag + 0.62, anchor._wz, w, h);
    const linkedSet = new Set(activeLinkTargets.map(x => x.place.id));

    getVisiblePlaces().forEach(p => {
      if (p.id === anchor.id || linkedSet.has(p.id)) return;
      const sc = projectToScreen(p._wx, p._elevKm * state.exag + 0.06, p._wz, w, h);
      if (!sc || sc.sx < 0 || sc.sx > w || sc.sy < 0 || sc.sy > h) return;
      marksCtx.globalAlpha = 0.25;
      marksCtx.fillStyle = placePinColor(p, isInk);
      marksCtx.beginPath();
      marksCtx.arc(sc.sx, sc.sy, 3.2, 0, Math.PI * 2);
      marksCtx.fill();
      marksCtx.globalAlpha = 1;
      hitTargets.push({ x: sc.sx, y: sc.sy, r: 9, kind: 'place', data: p });
    });

    activeLinkTargets.forEach(({ place: p, km }, idx) => {
      const sc = projectToScreen(p._wx, p._elevKm * state.exag + 0.08, p._wz, w, h);
      if (!sc || sc.sx < 0 || sc.sx > w || sc.sy < 0 || sc.sy > h) return;
      drawPin(sc.sx, sc.sy, p.resourceType, placePinColor(p, isInk), false, isInk);
      if (idx < 7) {
        drawLabel(`${p.name} · ${Math.round(km * 1000)}m`, sc.sx, sc.sy - 14, 11, isInk ? '#f2d8b8' : '#543b2c');
      }
      hitTargets.push({ x: sc.sx, y: sc.sy, r: 12, kind: 'place', data: p });
    });

    if (asc) {
      drawPin(asc.sx, asc.sy, anchor.resourceType, sealCol, true, isInk);
      drawLabel(anchor.name, asc.sx, asc.sy - 18, 13.5, sealCol, true);
      hitTargets.push({ x: asc.sx, y: asc.sy, r: 16, kind: 'place', data: anchor });
    }
    return;
  }

  // ---- MODE: TIMELINE ----
  if (state.mode === 'timeline') {
    const era = TIMELINE_ERAS[state.eraIndex];
    const eraPlaceSet = new Set(era.placeIds);
    const eraFoodSet = new Set(era.foodIds);

    PLACES.forEach(p => {
      if (eraPlaceSet.has(p.id) || eraFoodSet.has(p.id)) return;
      const sc = projectToScreen(p._wx, p._elevKm * state.exag + 0.05, p._wz, w, h);
      if (!sc || sc.sx < 0 || sc.sx > w || sc.sy < 0 || sc.sy > h) return;
      marksCtx.globalAlpha = 0.20;
      marksCtx.fillStyle = placePinColor(p, isInk);
      marksCtx.beginPath();
      marksCtx.arc(sc.sx, sc.sy, 2.8, 0, Math.PI * 2);
      marksCtx.fill();
      marksCtx.globalAlpha = 1;
      hitTargets.push({ x: sc.sx, y: sc.sy, r: 8, kind: 'place', data: p });
    });

    era.foodIds.forEach(id => {
      const p = PLACE_MAP.get(id);
      if (!p) return;
      const sc = projectToScreen(p._wx, p._elevKm * state.exag + 0.10, p._wz, w, h);
      if (!sc) return;
      drawPin(sc.sx, sc.sy, 'food', foodCol, state.selectedId === p.id, isInk);
      drawLabel(p.name, sc.sx, sc.sy - 15, 11.5, foodCol);
      hitTargets.push({ x: sc.sx, y: sc.sy, r: 13, kind: 'place', data: p });
    });

    era.placeIds.forEach((id, idx) => {
      const p = PLACE_MAP.get(id);
      if (!p) return;
      const sc = projectToScreen(p._wx, p._elevKm * state.exag + 0.14, p._wz, w, h);
      if (!sc) return;
      marksCtx.save();
      marksCtx.beginPath();
      marksCtx.arc(sc.sx, sc.sy, 12, 0, Math.PI * 2);
      marksCtx.fillStyle = sealCol;
      marksCtx.fill();
      marksCtx.lineWidth = 2.2;
      marksCtx.strokeStyle = '#faf8f3';
      marksCtx.stroke();
      marksCtx.fillStyle = '#ffffff';
      marksCtx.font = '700 11px Inter, sans-serif';
      marksCtx.textAlign = 'center';
      marksCtx.textBaseline = 'middle';
      marksCtx.fillText(String(idx + 1), sc.sx, sc.sy + 0.5);
      marksCtx.restore();

      drawLabel(p.name, sc.sx, sc.sy - 19, 12.5, sealCol, true);
      hitTargets.push({ x: sc.sx, y: sc.sy, r: 16, kind: 'place', data: p });
    });
    return;
  }

  // ---- MODE: SANDTABLE (4-Category Colors Matching Main Map + Clean Clustering) ----
  const visible = getVisiblePlaces();
  const projected = [];
  for (let i = 0; i < visible.length; i++) {
    const p = visible[i];
    const baseY = p._elevKm * state.exag + 0.08;
    const sc = projectToScreen(p._wx, baseY, p._wz, w, h);
    if (!sc || sc.sx < -24 || sc.sx > w + 24 || sc.sy < -24 || sc.sy > h + 24) continue;
    if (sc.sx < 260 && sc.sy < 126) continue;
    const groundSc = projectToScreen(p._wx, p._elevKm * state.exag, p._wz, w, h);
    projected.push({ p, sx: sc.sx, sy: sc.sy, gy: groundSc ? groundSc.sy : sc.sy, depth: sc.depth });
  }

  const clusterPx = camCur.dist < 3.6 ? 0 : camCur.dist < 8 ? 22 : camCur.dist < 22 ? 32 : 38;
  const clusters = [];

  if (clusterPx > 0) {
    projected.forEach(item => {
      if (item.p.id === state.selectedId) {
        clusters.push({ sx: item.sx, sy: item.sy, items: [item], forceSingle: true });
        return;
      }
      let merged = null;
      for (let i = 0; i < clusters.length; i++) {
        const c = clusters[i];
        if (c.forceSingle) continue;
        if (camCur.dist < 24 && c.items[0].p.resourceType !== item.p.resourceType) continue;
        if (Math.hypot(c.sx - item.sx, c.sy - item.sy) < clusterPx) {
          merged = c;
          break;
        }
      }
      if (merged) {
        const n = merged.items.length;
        merged.sx = (merged.sx * n + item.sx) / (n + 1);
        merged.sy = (merged.sy * n + item.sy) / (n + 1);
        merged.items.push(item);
      } else {
        clusters.push({ sx: item.sx, sy: item.sy, items: [item] });
      }
    });
  } else {
    projected.forEach(item => clusters.push({ sx: item.sx, sy: item.sy, items: [item] }));
  }

  clusters.forEach(c => {
    if (c.items.length === 1) {
      const item = c.items[0];
      const p = item.p;
      const isSel = state.selectedId === p.id;
      const col = placePinColor(p, isInk);

      if (Math.abs(item.gy - item.sy) > 2) {
        marksCtx.strokeStyle = isInk ? 'rgba(255,255,255,0.28)' : 'rgba(41,46,42,0.28)';
        marksCtx.lineWidth = 1;
        marksCtx.beginPath();
        marksCtx.moveTo(item.sx, item.sy);
        marksCtx.lineTo(item.sx, item.gy);
        marksCtx.stroke();
      }
      drawPin(item.sx, item.sy, p.resourceType, isSel ? sealCol : col, isSel, isInk);

      if (isSel || LANDMARK_NAMES.has(p.id) || camCur.dist < 5.5) {
        drawLabel(p.name, item.sx, item.sy - (isSel ? 17 : 13), isSel ? 13 : 11.5, isSel ? sealCol : null, isSel);
      }
      hitTargets.push({ x: item.sx, y: item.sy, r: isSel ? 15 : 11, kind: 'place', data: p });
    } else {
      const playCnt = c.items.filter(x => x.p.resourceType === 'play').length;
      const foodCnt = c.items.length - playCnt;
      const ringCol = playCnt >= foodCnt ? (isInk ? '#58b39b' : '#38796a') : foodCol;
      const r = c.items.length >= 15 ? 16 : c.items.length >= 6 ? 14 : 12;

      marksCtx.save();
      marksCtx.beginPath();
      marksCtx.arc(c.sx, c.sy, r, 0, Math.PI * 2);
      marksCtx.fillStyle = isInk ? 'rgba(26, 31, 28, 0.92)' : 'rgba(250, 248, 243, 0.95)';
      marksCtx.fill();
      marksCtx.lineWidth = 2.4;
      marksCtx.strokeStyle = ringCol;
      marksCtx.stroke();

      marksCtx.fillStyle = isInk ? '#f3efe6' : '#292e2a';
      marksCtx.font = '700 11.5px Inter, sans-serif';
      marksCtx.textAlign = 'center';
      marksCtx.textBaseline = 'middle';
      marksCtx.fillText(String(c.items.length), c.sx, c.sy + 0.5);
      marksCtx.restore();

      const landmark = c.items.find(x => LANDMARK_NAMES.has(x.p.id));
      if (landmark && camCur.dist < 26) {
        drawLabel(landmark.p.name, c.sx, c.sy - r - 9, 11.5);
      }
      hitTargets.push({ x: c.sx, y: c.sy, r: r + 4, kind: 'cluster', data: c.items.map(x => x.p) });
    }
  });
}

function drawPin(sx, sy, type, color, selected, isInk) {
  marksCtx.save();
  if (selected) {
    marksCtx.beginPath();
    marksCtx.arc(sx, sy, 13, 0, Math.PI * 2);
    marksCtx.fillStyle = isInk ? 'rgba(212, 101, 75, 0.28)' : 'rgba(166, 66, 44, 0.20)';
    marksCtx.fill();
  }
  marksCtx.shadowColor = isInk ? 'rgba(0,0,0,0.45)' : 'rgba(41,46,42,0.22)';
  marksCtx.shadowBlur = 4;
  marksCtx.fillStyle = color;
  marksCtx.strokeStyle = '#faf8f3';
  marksCtx.lineWidth = selected ? 2.4 : 1.8;

  if (type === 'play') {
    const r = selected ? 8.2 : 6.0;
    marksCtx.beginPath();
    marksCtx.moveTo(sx, sy - r);
    marksCtx.lineTo(sx + r * 0.84, sy);
    marksCtx.lineTo(sx, sy + r);
    marksCtx.lineTo(sx - r * 0.84, sy);
    marksCtx.closePath();
    marksCtx.fill();
    marksCtx.stroke();
  } else {
    const r = selected ? 7.2 : 5.2;
    marksCtx.beginPath();
    marksCtx.arc(sx, sy, r, 0, Math.PI * 2);
    marksCtx.fill();
    marksCtx.stroke();
  }
  marksCtx.restore();
}

// ===== Dynamic Scale Bar & Compass Sync =====
function updateScaleAndCompass() {
  const fovRad = camera.fov * Math.PI / 180;
  const worldHeightAtTarget = 2 * camCur.dist * Math.tan(fovRad * 0.5);
  const kmPerPx = worldHeightAtTarget / Math.max(1, window.innerHeight);
  const targetKm = kmPerPx * 92;
  const steps = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
  let best = steps[steps.length - 1];
  for (let i = 0; i < steps.length; i++) {
    if (steps[i] >= targetKm * 0.65) { best = steps[i]; break; }
  }
  const barPx = Math.max(46, Math.min(130, best / kmPerPx));
  $('#scaleBar').style.width = `${Math.round(barPx)}px`;
  $('#scaleText').textContent = best < 1 ? `${Math.round(best * 1000)} m` : `${best} km`;

  const deg = (camCur.yaw * 180) / Math.PI;
  $('#compassNeedle').style.transform = `rotate(${deg.toFixed(1)}deg)`;
}

// ===== UI Rendering: Drawers, Mode Context, Timeline Card, Presets =====
function renderBadges(p) {
  const tags = p.dataSources || [];
  const labels = [];
  if (tags.includes('文旅部国家级旅游休闲街区')) labels.push('国家级街区');
  else if (tags.includes('夜间文旅消费集聚区')) labels.push('夜间集聚区');
  if (tags.includes('A级旅游景区')) labels.push('A级景区');
  if (tags.includes('文博与重点文保')) labels.push('文博国保');
  if (tags.includes('大众点评必吃榜')) labels.push('必吃榜');
  if (tags.includes('商务部中华老字号')) labels.push('中华老字号');
  else if (tags.includes('地方老字号')) labels.push('地方老字号');
  if (tags.includes('非遗传统饮食')) labels.push('非遗饮食');
  return labels.length ? `<div class="badges-row">${labels.map(t => `<span class="badge">${esc(t)}</span>`).join('')}</div>` : '';
}

function openPlaceDrawer(p) {
  state.selectedId = p.id;
  const radius = state.mode === 'link' ? state.linkRadiusKm : 1.0;
  const nearby = getNearbyOpposite(p, radius);
  const navUrl = p.poi
    ? `https://www.amap.com/place/${p.poi}`
    : `https://uri.amap.com/marker?position=${p.lng},${p.lat}&name=${encodeURIComponent(p.name)}`;
  const radiusLabel = radius < 1 ? `${Math.round(radius * 1000)} m` : '1 km';
  const relTitle = p.resourceType === 'play'
    ? `周边 ${radiusLabel} 美食门店（${nearby.length} 家）`
    : `周边 ${radiusLabel} 文旅景点（${nearby.length} 处）`;

  $('#drawerBody').innerHTML = `
    <span class="eyebrow">${p.resourceType === 'food' ? '徐州美食' : '徐州文旅'} · ${esc(p.area)}</span>
    <h2>${esc(p.name)}</h2>
    ${renderBadges(p)}
    <p>${esc(p.desc)}</p>
    <div class="facts-grid">
      <div><small>分类</small><b>${esc(p.standardCategory || p.originalCategory || p.tag)}</b></div>
      <div><small>${p.amapScore ? '高德综合分' : '建议停留'}</small><b>${p.amapScore ? p.amapScore.toFixed(2) + ' / 5' : esc(p.stay)}</b></div>
    </div>
    <p style="font-size:12px">地址：${esc(p.address)}</p>
    <div class="drawer-actions">
      ${state.mode !== 'link'
        ? `<button class="primary-btn" id="drawerJumpLink" data-id="${esc(p.id)}">查看 1 km 景食光弧</button>`
        : `<button class="ghost-btn" id="drawerFocusPlace" data-id="${esc(p.id)}">拉近观察</button>`}
      <a class="ghost-btn" href="${esc(navUrl)}" target="_blank" rel="noopener noreferrer">高德导航 ↗</a>
    </div>
    <h3>${relTitle}</h3>
    <div class="rel-list">
      ${nearby.length
        ? nearby.slice(0, 12).map(({ place: o, km }) => `
            <button class="rel-item" data-jump-place="${esc(o.id)}">
              <span class="rel-name"><i class="${o.resourceType === 'play' ? 'dot-play' : 'dot-food'}"></i><span>${esc(o.name)}</span></span>
              <small>${Math.round(km * 1000)} m</small>
            </button>`).join('')
        : '<p style="font-size:12px">当前范围内暂无另一类点位，可切换至 1 km 范围或选择主城核心区点位。</p>'}
    </div>
  `;
  $('#detailDrawer').hidden = false;
}

function openHexDrawer(cell) {
  state.selectedHexKey = cell.key;
  rebuildHexTowers();
  const playCnt = cell.items.filter(p => p.resourceType === 'play').length;
  const foodCnt = cell.items.length - playCnt;
  const sorted = [...cell.items].sort((a, b) => (a.resourceType === b.resourceType ? 0 : a.resourceType === 'play' ? -1 : 1));
  const areaNames = [...new Set(cell.items.map(p => p.area))].join(' · ');

  $('#drawerBody').innerHTML = `
    <span class="eyebrow">三维蜂窝网格 · ${esc(areaNames)}</span>
    <h2>共集聚 ${cell.items.length} 处点位</h2>
    <div class="facts-grid">
      <div><small>文旅景点</small><b>${playCnt} 处</b></div>
      <div><small>美食门店</small><b>${foodCnt} 家</b></div>
    </div>
    <h3>网格内全部点位（点击切换至景食关联）</h3>
    <div class="rel-list">
      ${sorted.map(p => `
        <button class="rel-item" data-hex-pick="${esc(p.id)}">
          <span class="rel-name"><i class="${p.resourceType === 'play' ? 'dot-play' : 'dot-food'}"></i><span>${esc(p.name)}</span></span>
          <small>${esc(p.standardCategory || p.tag)}</small>
        </button>`).join('')}
    </div>
  `;
  $('#detailDrawer').hidden = false;
}

function closeDrawer() {
  $('#detailDrawer').hidden = true;
  state.selectedHexKey = null;
  if (state.mode === 'hex') rebuildHexTowers();
}

function updateModeContext() {
  const ctxEl = $('#modeContext');
  if (state.mode === 'hex' && peakHex) {
    const sampleName = peakHex.items[0]?.name || '主城核心';
    ctxEl.hidden = false;
    ctxEl.innerHTML = `
      <span>当前最高集聚网格：<strong>${peakHex.items.length} 处</strong>（${esc(peakHex.items[0]?.area || '')} · ${esc(sampleName)}周边）</span>
      <button class="ctx-btn" id="btnFlyPeakHex">查看最高值网格 ↗</button>
    `;
  } else if (state.mode === 'link') {
    const anchor = PLACE_MAP.get(state.selectedId);
    ctxEl.hidden = false;
    ctxEl.innerHTML = `
      <span>关联中心：<strong>${esc(anchor?.name || '点击任意点位')}</strong>（联动 ${activeLinkTargets.length} 处）</span>
      <button class="ctx-btn ${state.linkRadiusKm === 0.5 ? 'active' : ''}" data-radius="0.5">500 m</button>
      <button class="ctx-btn ${state.linkRadiusKm === 1.0 ? 'active' : ''}" data-radius="1.0">1 km</button>
    `;
  } else {
    ctxEl.hidden = true;
  }
}

function renderTimelineCard() {
  const card = $('#timelineCard');
  if (state.mode !== 'timeline') {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  const era = TIMELINE_ERAS[state.eraIndex];
  $('#tlSteps').innerHTML = TIMELINE_ERAS.map((e, i) => `
    <button class="tl-step-btn ${i === state.eraIndex ? 'active' : ''}" data-era="${i}">
      <b>${e.num}</b>${esc(e.short)}
    </button>
  `).join('');

  const landmarkPills = era.placeIds.map(id => PLACE_MAP.get(id)).filter(Boolean).map(p =>
    `<button class="tl-pill" data-tl-place="${esc(p.id)}"><i class="dot-play"></i>${esc(p.name)}</button>`
  ).join('');
  const foodPills = era.foodIds.map(id => PLACE_MAP.get(id)).filter(Boolean).map(p =>
    `<button class="tl-pill" data-tl-place="${esc(p.id)}"><i class="dot-food"></i>${esc(p.name)}</button>`
  ).join('');

  $('#tlBody').innerHTML = `
    <div class="tl-head"><h3>${esc(era.title)}</h3><span>${esc(era.era)}</span></div>
    <p class="tl-desc">${esc(era.desc)}</p>
    <div class="tl-pills">${landmarkPills}${foodPills}</div>
    <div class="tl-nav">
      <button id="tlPrev">← 上一章</button>
      <button id="tlAuto" class="tl-play ${state.eraAutoPlay ? 'playing' : ''}">${state.eraAutoPlay ? '⏸ 暂停漫游' : '▶ 自动漫游'}</button>
      <button id="tlNext">下一章 →</button>
    </div>
  `;
}

function setEra(idx, fly = true) {
  state.eraIndex = (idx + TIMELINE_ERAS.length) % TIMELINE_ERAS.length;
  renderTimelineCard();
  rebuildStoryArcs();
  if (fly) flyTo(TIMELINE_ERAS[state.eraIndex].cam, 1150);
}

let eraTimer = null;
function setEraAutoPlay(on) {
  state.eraAutoPlay = on;
  clearInterval(eraTimer);
  if (on) {
    eraTimer = setInterval(() => {
      if (state.mode !== 'timeline') { setEraAutoPlay(false); return; }
      setEra(state.eraIndex + 1, true);
    }, 6800);
  }
  renderTimelineCard();
}

function setMode(mode) {
  if (state.mode === mode) return;
  stopTour();
  setEraAutoPlay(false);
  state.mode = mode;

  $$('.hud-modes button').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  clearGroup(hexGroup);
  clearGroup(linkGroup);
  clearGroup(storyGroup);
  animatedPulses = [];
  storyPulses = [];

  if (mode === 'sandtable') {
    updateModeContext();
    renderTimelineCard();
  } else if (mode === 'hex') {
    $('#detailDrawer').hidden = true;
    renderTimelineCard();
    rebuildHexTowers();
    flyTo({ x: 0.4, z: 0.5, dist: 11.5, yaw: -0.26, pitch: 0.62 }, 950);
  } else if (mode === 'link') {
    renderTimelineCard();
    if (!state.selectedId) state.selectedId = 'huilong';
    const anchor = PLACE_MAP.get(state.selectedId) || PLACES[0];
    rebuildLinkArcs();
    flyTo({ x: anchor._wx, z: anchor._wz, dist: 3.4, yaw: 0.28, pitch: 0.58 }, 950);
  } else if (mode === 'timeline') {
    $('#detailDrawer').hidden = true;
    updateModeContext();
    setEra(state.eraIndex, true);
  }
}

function updateCountsAndFilters() {
  const vis = getVisiblePlaces();
  $('#cntPlay').textContent = vis.filter(p => p.resourceType === 'play').length;
  $('#cntFood').textContent = vis.filter(p => p.resourceType === 'food').length;
  if (state.mode === 'hex') rebuildHexTowers();
}

// ===== Tour ('城市巡航') =====
const TOUR_STOPS = ['core', 'yunlong', 'hubu', 'han', 'guishan', 'yaowan', 'all'];
let tourTimer = null;
let tourIdx = 0;

function stopTour() {
  if (!state.touring) return;
  state.touring = false;
  clearInterval(tourTimer);
  $('#btnTour').classList.remove('active');
  $('#iconTour').innerHTML = '<polygon points="8,5 19,12 8,19" fill="currentColor" stroke="none"/>';
}

function toggleTour() {
  if (state.touring) { stopTour(); return; }
  state.touring = true;
  state.autoOrbit = true;
  $('#camOrbit').classList.add('active');
  $('#btnTour').classList.add('active');
  $('#iconTour').innerHTML = '<rect x="7" y="6" width="3.5" height="12" fill="currentColor" stroke="none"/><rect x="13.5" y="6" width="3.5" height="12" fill="currentColor" stroke="none"/>';

  const runStop = () => {
    const pid = TOUR_STOPS[tourIdx % TOUR_STOPS.length];
    tourIdx++;
    activatePreset(pid);
  };
  runStop();
  tourTimer = setInterval(runStop, 7200);
}

function activatePreset(id) {
  const p = PRESETS.find(x => x.id === id);
  if (!p) return;
  state.presetId = id;
  $$('.preset-btn').forEach(b => b.classList.toggle('active', b.dataset.preset === id));
  flyTo(p.cam, 1100);
}

// ===== Populate Static UI Controls =====
function initControls() {
  // Districts
  const counts = new Map();
  PLACES.forEach(p => counts.set(p.area, (counts.get(p.area) || 0) + 1));
  const sortedDistricts = [...counts.keys()].sort((a, b) => (DISTRICT_ORDER.indexOf(a) + 1 || 99) - (DISTRICT_ORDER.indexOf(b) + 1 || 99));
  $('#districtSelect').innerHTML = `<option value="all">徐州全市</option>` +
    sortedDistricts.map(d => `<option value="${esc(d)}">${esc(d)} (${counts.get(d)})</option>`).join('');

  // Sources
  $('#sourcePills').innerHTML = SOURCE_OPTIONS.map(([k, label]) =>
    `<button data-source="${esc(k)}" class="${k === 'all' ? 'active' : ''}">${esc(label)}</button>`
  ).join('');

  // Presets
  $('#presetBar').innerHTML = PRESETS.map(p => `
    <button class="preset-btn ${p.id === state.presetId ? 'active' : ''}" data-preset="${p.id}">
      <svg viewBox="0 0 24 24">${p.icon}</svg>
      <span>${esc(p.label)}</span>
    </button>
  `).join('');

  updateCountsAndFilters();
}

// ===== Pointer / Orbit / Pan / Zoom / Picking Interaction =====
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let dragMode = null; // 'pan' | 'orbit'
let downX = 0, downY = 0, lastX = 0, lastY = 0, moved = false;

marksCanvas.addEventListener('contextmenu', e => e.preventDefault());

marksCanvas.addEventListener('pointerdown', e => {
  stopTour();
  flyAnim = null;
  marksCanvas.setPointerCapture(e.pointerId);
  downX = lastX = e.clientX;
  downY = lastY = e.clientY;
  moved = false;
  dragMode = (e.button === 2 || e.shiftKey) ? 'orbit' : 'pan';
  marksCanvas.classList.add('dragging');
});

marksCanvas.addEventListener('pointermove', e => {
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;

  if (dragMode) {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 4) moved = true;
    if (dragMode === 'orbit') {
      camDst.yaw -= dx * 0.0065;
      camDst.pitch = Math.max(0.28, Math.min(1.48, camDst.pitch + dy * 0.006));
    } else {
      const panScale = camCur.dist * 0.00145;
      const cosY = Math.cos(camCur.yaw);
      const sinY = Math.sin(camCur.yaw);
      // Right vector = (cosY, -sinY), Forward vector = (-sinY, -cosY)
      camDst.x += (-cosY * dx - sinY * dy) * panScale;
      camDst.z += (sinY * dx - cosY * dy) * panScale;
      camDst.x = Math.max(-85, Math.min(115, camDst.x));
      camDst.z = Math.max(-92, Math.min(58, camDst.z));
    }
    $('#hoverTip').hidden = true;
    return;
  }

  // Hover hit testing
  const hit = findHit(e.clientX, e.clientY);
  marksCanvas.classList.toggle('pointing', !!hit);
  if (hit) {
    const tip = $('#hoverTip');
    if (hit.kind === 'place') {
      tip.innerHTML = `<b>${esc(hit.data.name)}</b><small>${esc(hit.data.area)} · ${esc(hit.data.standardCategory || hit.data.tag)}</small>`;
    } else if (hit.kind === 'cluster') {
      tip.innerHTML = `<b>${hit.data.length} 处点位聚合</b><small>点击放大展开查看</small>`;
    } else if (hit.kind === 'hex') {
      tip.innerHTML = `<b>三维集聚网格 · ${hit.data.items.length} 处</b><small>点击查看网格内全部点位</small>`;
    }
    tip.style.left = `${Math.min(window.innerWidth - 250, e.clientX + 14)}px`;
    tip.style.top = `${Math.max(12, e.clientY - 12)}px`;
    tip.hidden = false;
  } else {
    $('#hoverTip').hidden = true;
  }
});

marksCanvas.addEventListener('pointerup', e => {
  const wasDrag = moved;
  dragMode = null;
  marksCanvas.classList.remove('dragging');
  if (!wasDrag) handleCanvasClick(e.clientX, e.clientY);
});

marksCanvas.addEventListener('wheel', e => {
  e.preventDefault();
  stopTour();
  flyAnim = null;
  const factor = Math.exp(e.deltaY * 0.0011);
  camDst.dist = Math.max(1.25, Math.min(132, camDst.dist * factor));
}, { passive: false });

function findHit(cx, cy) {
  let best = null, bestD = Infinity;
  for (let i = hitTargets.length - 1; i >= 0; i--) {
    const t = hitTargets[i];
    const d = Math.hypot(cx - t.x, cy - t.y);
    if (d <= t.r && d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function handleCanvasClick(cx, cy) {
  // In hex mode, first test 3D raycast against actual hex prisms
  if (state.mode === 'hex' && hexHitMeshes.length) {
    pointerNdc.x = (cx / window.innerWidth) * 2 - 1;
    pointerNdc.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hexHitMeshes, false);
    if (hits.length) {
      const cell = hits[0].object.userData.hexCell;
      openHexDrawer(cell);
      flyTo({ x: cell.x, z: cell.z, dist: Math.min(camDst.dist, 7.2) }, 750);
      return;
    }
  }

  const hit = findHit(cx, cy);
  if (!hit) return;

  if (hit.kind === 'cluster') {
    const items = hit.data;
    const avgX = items.reduce((s, p) => s + p._wx, 0) / items.length;
    const avgZ = items.reduce((s, p) => s + p._wz, 0) / items.length;
    flyTo({ x: avgX, z: avgZ, dist: Math.max(2.2, camCur.dist * 0.44) }, 750);
  } else if (hit.kind === 'hex') {
    openHexDrawer(hit.data);
    flyTo({ x: hit.data.x, z: hit.data.z, dist: Math.min(camDst.dist, 7.2) }, 750);
  } else if (hit.kind === 'place') {
    const p = hit.data;
    state.selectedId = p.id;
    if (state.mode === 'link') {
      rebuildLinkArcs();
      flyTo({ x: p._wx, z: p._wz, dist: 3.4, pitch: 0.58 }, 800);
    } else {
      openPlaceDrawer(p);
      flyTo({ x: p._wx, z: p._wz, dist: Math.min(camCur.dist, 4.6) }, 800);
    }
  }
}

// ===== DOM Event Wiring =====
document.addEventListener('click', e => {
  const modeBtn = e.target.closest('.hud-modes button');
  if (modeBtn) { setMode(modeBtn.dataset.mode); return; }

  const presetBtn = e.target.closest('.preset-btn');
  if (presetBtn) { stopTour(); activatePreset(presetBtn.dataset.preset); return; }

  const srcBtn = e.target.closest('#sourcePills button');
  if (srcBtn) {
    state.sourceTag = srcBtn.dataset.source;
    $$('#sourcePills button').forEach(b => b.classList.toggle('active', b.dataset.source === state.sourceTag));
    updateCountsAndFilters();
    return;
  }

  if (e.target.closest('#btnFlyPeakHex') && peakHex) {
    openHexDrawer(peakHex);
    flyTo({ x: peakHex.x, z: peakHex.z, dist: 5.4, yaw: 0.32, pitch: 0.58 }, 950);
    return;
  }

  const radBtn = e.target.closest('[data-radius]');
  if (radBtn) {
    state.linkRadiusKm = parseFloat(radBtn.dataset.radius);
    rebuildLinkArcs();
    return;
  }

  const jumpLink = e.target.closest('#drawerJumpLink');
  if (jumpLink) {
    state.selectedId = jumpLink.dataset.id;
    setMode('link');
    return;
  }

  const focusBtn = e.target.closest('#drawerFocusPlace');
  if (focusBtn) {
    const p = PLACE_MAP.get(focusBtn.dataset.id);
    if (p) flyTo({ x: p._wx, z: p._wz, dist: 2.6, pitch: 0.54 }, 750);
    return;
  }

  const jumpPlace = e.target.closest('[data-jump-place]');
  if (jumpPlace) {
    const p = PLACE_MAP.get(jumpPlace.dataset.jumpPlace);
    if (p) {
      state.selectedId = p.id;
      if (state.mode === 'link') rebuildLinkArcs();
      else openPlaceDrawer(p);
      flyTo({ x: p._wx, z: p._wz, dist: 3.4 }, 800);
    }
    return;
  }

  const hexPick = e.target.closest('[data-hex-pick]');
  if (hexPick) {
    state.selectedId = hexPick.dataset.hexPick;
    setMode('link');
    return;
  }

  const eraBtn = e.target.closest('[data-era]');
  if (eraBtn) { setEraAutoPlay(false); setEra(parseInt(eraBtn.dataset.era, 10), true); return; }

  const tlPlace = e.target.closest('[data-tl-place]');
  if (tlPlace) {
    const p = PLACE_MAP.get(tlPlace.dataset.tlPlace);
    if (p) {
      openPlaceDrawer(p);
      flyTo({ x: p._wx, z: p._wz, dist: 3.6, pitch: 0.56 }, 850);
    }
    return;
  }

  if (e.target.closest('#tlPrev')) { setEraAutoPlay(false); setEra(state.eraIndex - 1, true); return; }
  if (e.target.closest('#tlNext')) { setEraAutoPlay(false); setEra(state.eraIndex + 1, true); return; }
  if (e.target.closest('#tlAuto')) { setEraAutoPlay(!state.eraAutoPlay); return; }

  const searchItem = e.target.closest('[data-search-pick]');
  if (searchItem) {
    const p = PLACE_MAP.get(searchItem.dataset.searchPick);
    if (p) {
      $('#searchPanel').hidden = true;
      state.selectedId = p.id;
      if (state.mode === 'link') rebuildLinkArcs();
      else openPlaceDrawer(p);
      flyTo({ x: p._wx, z: p._wz, dist: 3.6, pitch: 0.56 }, 900);
    }
    return;
  }
});

$('#togglePlay').onclick = () => {
  state.showPlay = !state.showPlay;
  $('#togglePlay').classList.toggle('active', state.showPlay);
  $('#togglePlay').setAttribute('aria-pressed', String(state.showPlay));
  updateCountsAndFilters();
};
$('#toggleFood').onclick = () => {
  state.showFood = !state.showFood;
  $('#toggleFood').classList.toggle('active', state.showFood);
  $('#toggleFood').setAttribute('aria-pressed', String(state.showFood));
  updateCountsAndFilters();
};

$('#districtSelect').addEventListener('change', e => {
  state.district = e.target.value;
  updateCountsAndFilters();
  if (state.district === 'all') {
    activatePreset('all');
  } else {
    const d = GEO.districts.find(x => x.name === state.district);
    if (d) {
      const wp = geoToWorld(d.center[0], d.center[1]);
      const isOuter = !['泉山区', '云龙区', '鼓楼区'].includes(state.district);
      flyTo({ x: wp.x, z: wp.z, dist: isOuter ? 26 : 9.5, pitch: 0.66 }, 950);
    }
  }
});

$('#btnLayers').onclick = () => {
  const dr = $('#layerDrawer');
  dr.hidden = !dr.hidden;
  $('#btnLayers').classList.toggle('active', !dr.hidden);
};
$('#resetSource').onclick = () => {
  state.sourceTag = 'all';
  $$('#sourcePills button').forEach(b => b.classList.toggle('active', b.dataset.source === 'all'));
  updateCountsAndFilters();
};

$('#exagSlider').addEventListener('input', e => {
  state.exag = parseFloat(e.target.value);
  $('#exagVal').textContent = `${state.exag.toFixed(1)}×`;
  terrainGroup.scale.y = state.exag;
  populateBuildings(state.theme === 'ink');
  if (state.mode === 'hex') rebuildHexTowers();
  if (state.mode === 'link') rebuildLinkArcs();
  if (state.mode === 'timeline') rebuildStoryArcs();
});

$('#chkTerrain').onchange = e => { state.layers.terrain = e.target.checked; terrainGroup.visible = e.target.checked; };
$('#chkWater').onchange = e => { state.layers.water = e.target.checked; waterGroup.visible = e.target.checked; };
$('#chkRoads').onchange = e => { state.layers.roads = e.target.checked; roadsGroup.visible = e.target.checked; };
$('#chkBuildings').onchange = e => { state.layers.buildings = e.target.checked; buildingsGroup.visible = e.target.checked; };
$('#chkDistricts').onchange = e => { state.layers.districts = e.target.checked; districtsGroup.visible = e.target.checked; };

$('#btnTheme').onclick = () => applyTheme(state.theme === 'paper' ? 'ink' : 'paper');
$('#btnTour').onclick = toggleTour;
$('#btnInfo').onclick = () => $('#infoDialog').showModal();
$('#closeInfo').onclick = () => $('#infoDialog').close();
$('#closeDrawer').onclick = closeDrawer;

// Search Panel
$('#btnSearch').onclick = () => {
  const sp = $('#searchPanel');
  sp.hidden = !sp.hidden;
  if (!sp.hidden) {
    $('#searchInput').focus();
    renderSearchResults($('#searchInput').value);
  }
};
$('#closeSearch').onclick = () => { $('#searchPanel').hidden = true; };
$('#searchInput').addEventListener('input', e => renderSearchResults(e.target.value));

function renderSearchResults(q) {
  const kw = q.trim().toLowerCase();
  const matched = PLACES.filter(p =>
    !kw || `${p.name} ${p.area} ${p.tag} ${p.standardCategory || ''} ${p.address}`.toLowerCase().includes(kw)
  ).slice(0, 24);
  $('#searchResults').innerHTML = matched.map(p => `
    <button class="search-item" data-search-pick="${esc(p.id)}">
      <i class="${p.resourceType === 'play' ? 'dot-play' : 'dot-food'}"></i>
      <span class="si-copy">
        <b>${esc(p.name)}</b>
        <small>${esc(p.area)} · ${esc(p.standardCategory || p.tag)}</small>
      </span>
    </button>
  `).join('') || '<p style="padding:14px;font-size:12px;color:var(--muted)">未找到匹配地点</p>';
}

// Camera Side Controls
$('#camNorth').onclick = () => { stopTour(); flyTo({ yaw: 0 }, 650); };
$('#camIn').onclick = () => { stopTour(); flyAnim = null; camDst.dist = Math.max(1.25, camDst.dist * 0.72); };
$('#camOut').onclick = () => { stopTour(); flyAnim = null; camDst.dist = Math.min(132, camDst.dist * 1.38); };
$('#camTilt').onclick = () => {
  stopTour();
  const nextPitch = camDst.pitch > 1.05 ? 0.58 : 1.36;
  flyTo({ pitch: nextPitch }, 700);
};
$('#camOrbit').onclick = () => {
  state.autoOrbit = !state.autoOrbit;
  $('#camOrbit').classList.toggle('active', state.autoOrbit);
};
$('#camReset').onclick = () => {
  stopTour();
  state.autoOrbit = false;
  $('#camOrbit').classList.remove('active');
  activatePreset('core');
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    $('#searchPanel').hidden = true;
    $('#layerDrawer').hidden = true;
    $('#btnLayers').classList.remove('active');
    closeDrawer();
  }
});

// ===== Main Render Loop =====
terrainGroup.scale.y = state.exag;
initControls();
applyTheme('paper');

// Optional URL deep-linking (?mode=timeline|hex|link&place=huilong)
(() => {
  const qs = new URLSearchParams(location.search);
  const pid = qs.get('place');
  const m = qs.get('mode');
  if (pid && PLACE_MAP.has(pid)) {
    state.selectedId = pid;
    const p = PLACE_MAP.get(pid);
    if (!m || m === 'sandtable') {
      openPlaceDrawer(p);
      flyTo({ x: p._wx, z: p._wz, dist: 3.8, pitch: 0.58 }, 800);
    }
  }
  if (m && ['sandtable', 'hex', 'link', 'timeline'].includes(m)) {
    setMode(m);
  }
})();

let lastT = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastT) * 0.001);
  lastT = now;

  if (flyAnim) {
    const p = Math.min(1, (now - flyAnim.start) / flyAnim.duration);
    const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    camCur.x = flyAnim.from.x + (flyAnim.to.x - flyAnim.from.x) * ease;
    camCur.z = flyAnim.from.z + (flyAnim.to.z - flyAnim.from.z) * ease;
    camCur.dist = flyAnim.from.dist + (flyAnim.to.dist - flyAnim.from.dist) * ease;
    camCur.yaw = flyAnim.from.yaw + (flyAnim.to.yaw - flyAnim.from.yaw) * ease;
    camCur.pitch = flyAnim.from.pitch + (flyAnim.to.pitch - flyAnim.from.pitch) * ease;
    if (p >= 1) flyAnim = null;
  } else {
    if (state.autoOrbit && !dragMode) camDst.yaw += dt * 0.14;
    const damp = 1 - Math.exp(-9.5 * dt);
    camCur.x += (camDst.x - camCur.x) * damp;
    camCur.z += (camDst.z - camCur.z) * damp;
    camCur.dist += (camDst.dist - camCur.dist) * damp;
    camCur.yaw += (camDst.yaw - camCur.yaw) * damp;
    camCur.pitch += (camDst.pitch - camCur.pitch) * damp;
  }

  // Position Three.js Camera from spherical coordinates around (camCur.x, 0, camCur.z)
  const hDist = camCur.dist * Math.cos(camCur.pitch);
  camera.position.set(
    camCur.x + hDist * Math.sin(camCur.yaw),
    Math.max(0.25, camCur.dist * Math.sin(camCur.pitch)),
    camCur.z + hDist * Math.cos(camCur.yaw)
  );
  camera.lookAt(camCur.x, 0.05, camCur.z);
  camera.updateMatrixWorld();

  // Animate traveling light pulses along 3D coupling arcs & story arcs
  const sec = now * 0.001;
  for (let i = 0; i < animatedPulses.length; i++) {
    const ap = animatedPulses[i];
    const t = (sec * ap.speed + ap.offset) % 1;
    ap.curve.getPoint(t, ap.mesh.position);
  }
  for (let i = 0; i < storyPulses.length; i++) {
    const sp = storyPulses[i];
    const t = (sec * sp.speed + sp.offset) % 1;
    sp.curve.getPoint(t, sp.mesh.position);
  }

  renderer.render(scene, camera);
  drawMarksOverlay();
  updateScaleAndCompass();
}
requestAnimationFrame(tick);
})();
