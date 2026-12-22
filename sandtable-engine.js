(() => {
'use strict';

/**
 * Xuzhou3DAtlas — High-Detail Xuan-Paper & Mineral-Green 3D Architectural Sand Table
 * Features:
 * - Soft directional sunlight shadows (desktop) & 60fps mobile lightweight path
 * - Multi-typology instanced buildings: CBD towers w/ crowns, urban slabs w/ penthouses,
 *   and genuine pitched-roof traditional courtyards (Hubushan / Huilongwo / Yaowan)
 * - 8 sculpted multi-part Xuzhou hero landmarks (Suning Tower, Ximatai, Huanglou,
 *   Xuzhou Museum, Huaihai Monument, Yunlong Concert Hall + Yudai Bridge, Han Que Gates, Baolian Temple)
 * - 2,239 miniature hillside & parkland evergreen trees + lake islands + urban parklands
 * - Full multi-touch gestures: 1-finger pan, 2-finger pinch zoom + twist orbit + tilt pitch
 */
window.createXuzhou3DStage = function createXuzhou3DStage(container, options = {}) {
  if (!window.THREE || !window.ATLAS || !window.XZ_3D_GEO) {
    throw new Error('Three.js or Xuzhou 3D geo data unavailable');
  }

  const GEO = window.XZ_3D_GEO;
  const ALL_PLACES = window.ATLAS.places;
  const PLACE_MAP = new Map(ALL_PLACES.map(p => [p.id, p]));
  const REF = GEO.ref;
  const isSmallScreen = () => window.innerWidth <= 760;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const onSelectPlace = options.onSelectPlace || (() => {});
  const onSelectEra = options.onSelectEra || (() => {});

  function llToWorld(lat, lng) {
    return { x: (lng - REF.lng) * REF.kmLng, z: -(lat - REF.lat) * REF.kmLat };
  }
  function geoToWorld(gx, gy) { return { x: gx, z: -gy }; }
  function distKm(a, b) {
    return Math.hypot((a.lng - b.lng) * REF.kmLng, (a.lat - b.lat) * REF.kmLat);
  }

  // Water polygon masking so lakes sit crystal-flat (except lake islands!)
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
        const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
        if (((yi > gy) !== (yj > gy)) && (gx < (xj - xi) * (gy - yi) / (yj - yi + 1e-9) + xi)) {
          inside = !inside;
        }
      }
      if (inside) return true;
    }
    return false;
  }

  function sampleElevMeters(wx, wz) {
    const gx = wx, gy = -wz;
    if (pointInWater(gx, gy)) return 0;
    let e = 0;
    for (let i = 0; i < GEO.peaks.length; i++) {
      const pk = GEO.peaks[i];
      const dx = gx - pk.x, dy = gy - pk.y;
      const d2 = (dx * dx + dy * dy) / (pk.s * pk.s);
      if (d2 < 7.5) {
        const ridge = 1 + 0.15 * Math.sin(gx * 4.4 + gy * 2.8) * Math.cos(gy * 3.9 - gx * 2.1)
                        + 0.08 * Math.sin(gx * 9.2 - gy * 6.8);
        e += pk.h * Math.exp(-d2 * 1.05) * ridge;
      }
    }
    return Math.max(0, e);
  }

  ALL_PLACES.forEach(p => {
    const w = llToWorld(p.lat, p.lng);
    p._wx = w.x;
    p._wz = w.z;
    p._elevKm = sampleElevMeters(w.x, w.z) * 0.001;
  });

  const PAL = {
    paper: { history: '#a6422c', nature: '#38796a', street: '#bd7c22', food: '#c65d2f', play: '#286493', seal: '#a6422c' },
    ink:   { history: '#dc6b52', nature: '#5eb09c', street: '#e0a244', food: '#e8824d', play: '#5aa8d0', seal: '#d4654b' }
  };

  const XUZHOU_PRESETS = [
    { id: 'all',     label: '全域十县', cam: { x: 8, z: -2, dist: 86, yaw: 0.04, pitch: 0.90 } },
    { id: 'core',    label: '主城画卷', cam: { x: 0.3, z: 0.9, dist: 11.4, yaw: -0.16, pitch: 0.64 } },
    { id: 'yunlong', label: '一城青山半城湖', cam: { x: -2.0, z: 2.2, dist: 5.8, yaw: -0.45, pitch: 0.54 } },
    { id: 'hubu',    label: '户部山·回龙窝', cam: { x: 0.1, z: -0.15, dist: 2.6, yaw: 0.34, pitch: 0.52 } },
    { id: 'han',     label: '两汉三绝', cam: { x: 1.8, z: 1.3, dist: 5.5, yaw: -0.26, pitch: 0.58 } },
    { id: 'yaowan',  label: '大运河窑湾', cam: { x: 81.8, z: 9.2, dist: 14.5, yaw: -0.24, pitch: 0.62 } }
  ];

  const ERAS = options.eras || [];
  const LANDMARK_NAMES = new Set([
    'museum', 'lake', 'mountain', 'han', 'guishan', 'huanglou', 'huilong', 'hubu',
    'xima', 'pengcheng', 'dalonghu', 'pananhu', 'yaowan', 'liubang_hometown', 'peixian_hancheng', 'lvliangshan'
  ]);

  container.innerHTML = `
    <canvas class="xz3d-view" aria-label="徐州宣纸青绿三维立体画卷"></canvas>
    <canvas class="xz3d-marks" aria-label="徐州三维地点标注"></canvas>

    <div class="xz3d-modes" role="tablist" aria-label="三维专题视图">
      <button data-m3d="atlas" class="active" title="宣纸青绿三维城市舆图">山水舆图</button>
      <button data-m3d="hex" title="三维蜂窝烟火集聚柱">烟火热力</button>
      <button data-m3d="link" title="周边 1 km / 500 m 景食三维光弧">景食光弧</button>
      <button data-m3d="era" title="彭城两千六百年文脉飞镜">两汉文脉</button>
    </div>

    <div class="xz3d-subbar" hidden></div>

    <div class="xz3d-mini-tools" aria-label="三维辅助控制">
      <button data-act="north" class="xz3d-mini-btn" title="正北朝向">
        <svg class="xz3d-compass" viewBox="0 0 24 24"><polygon points="12,3 15.5,12 12,10.5 8.5,12" fill="var(--red)"/><polygon points="12,21 15.5,12 12,13.5 8.5,12" fill="currentColor" opacity="0.38"/></svg>
      </button>
      <button data-act="tilt" class="xz3d-mini-btn" title="切换斜视 / 俯视">俯仰</button>
      <button data-act="orbit" class="xz3d-mini-btn" title="缓慢环绕">环绕</button>
      <button data-act="exag" class="xz3d-mini-btn" title="切换山势起伏高度">山势3×</button>
    </div>

    <div class="xz3d-presets" aria-label="徐州三维特色视角">
      ${XUZHOU_PRESETS.map(p => `<button data-p3d="${p.id}" class="${p.id === 'core' ? 'active' : ''}">${esc(p.label)}</button>`).join('')}
    </div>

    <div class="xz3d-hex-popover" hidden>
      <button class="xz3d-pop-close" aria-label="关闭网格清单">×</button>
      <div class="xz3d-pop-body"></div>
    </div>

    <div class="xz3d-tip" hidden></div>
  `;

  const viewCanvas = container.querySelector('.xz3d-view');
  const marksCanvas = container.querySelector('.xz3d-marks');
  const marksCtx = marksCanvas.getContext('2d');
  const subbarEl = container.querySelector('.xz3d-subbar');
  const hexPopEl = container.querySelector('.xz3d-hex-popover');
  const hexPopBody = container.querySelector('.xz3d-pop-body');
  const tipEl = container.querySelector('.xz3d-tip');
  const compassSvg = container.querySelector('.xz3d-compass');

  const st = {
    active: false,
    mode: 'atlas',
    night: false,
    exag: 3.0,
    viewFilter: 'all',
    items: ALL_PLACES,
    selectedId: null,
    selectedHexKey: null,
    linkRadiusKm: 1.0,
    routePoints: [],
    routeColor: '#a6422c',
    routeBadges: [],
    eraIndex: 0,
    autoOrbit: false,
    presetId: 'core'
  };

  const camCur = { x: 0.3, z: 0.9, dist: 11.4, yaw: -0.16, pitch: 0.64 };
  const camDst = { ...camCur };
  let flyAnim = null;

  function flyTo(target, duration = 900) {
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

  // ===== Three.js Renderer with Soft Architectural Shadows (Desktop) =====
  const enableShadows = !isSmallScreen();
  const renderer = new THREE.WebGLRenderer({ canvas: viewCanvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallScreen() ? 1.75 : 2));
  renderer.shadowMap.enabled = enableShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.06, 460);

  const hemiLight = new THREE.HemisphereLight(0xfffcf5, 0xc4bfb0, 0.64);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff6e5, 0.62);
  dirLight.position.set(16, 28, 12);
  if (enableShadows) {
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 75;
    dirLight.shadow.camera.left = -16;
    dirLight.shadow.camera.right = 16;
    dirLight.shadow.camera.top = 16;
    dirLight.shadow.camera.bottom = -16;
    dirLight.shadow.bias = -0.0006;
  }
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x9ec0b4, 0.16);
  rimLight.position.set(-45, 32, -38);
  scene.add(rimLight);

  const terrainGroup = new THREE.Group();
  const waterGroup = new THREE.Group();
  const greenGroup = new THREE.Group();
  const roadsGroup = new THREE.Group();
  const buildingsGroup = new THREE.Group();
  const treesGroup = new THREE.Group();
  const landmarkGroup = new THREE.Group();
  const districtsGroup = new THREE.Group();
  const hexGroup = new THREE.Group();
  const linkGroup = new THREE.Group();
  const routeGroup = new THREE.Group();

  scene.add(terrainGroup, waterGroup, greenGroup, roadsGroup, buildingsGroup, treesGroup, landmarkGroup, districtsGroup, hexGroup, linkGroup, routeGroup);

  // ===== 1. High-Resolution Sculpted Terrain + Mineral-Jade Contours =====
  const terrainMats = [];
  let contourMat = null;

  function buildTerrainMesh(width, depth, segX, segZ, cx, cz, yBias) {
    const geom = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const elevs = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const eM = sampleElevMeters(wx, wz);
      pos.setXYZ(i, wx, eM * 0.001 + yBias, wz);
      elevs[i] = eM;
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
    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = enableShadows;
    return mesh;
  }

  terrainGroup.add(
    buildTerrainMesh(230, 175, 110, 88, 8, -4, -0.025),
    buildTerrainMesh(56, 44, isSmallScreen() ? 140 : 210, isSmallScreen() ? 115 : 170, 5.5, -1, 0.0)
  );

  // Crisp topographic contour lines
  (() => {
    const verts = [];
    const levels = [20, 42, 66, 92, 122, 156, 196, 240, 295];
    function trace(x0, x1, z0, z1, nx, nz) {
      const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
      const grid = new Float32Array((nx + 1) * (nz + 1));
      for (let j = 0; j <= nz; j++) {
        const wz = z0 + j * dz;
        for (let i = 0; i <= nx; i++) grid[j * (nx + 1) + i] = sampleElevMeters(x0 + i * dx, wz);
      }
      const stride = nx + 1;
      for (let li = 0; li < levels.length; li++) {
        const lv = levels[li], y = lv * 0.001 + 0.0055;
        for (let j = 0; j < nz; j++) {
          for (let i = 0; i < nx; i++) {
            const e00 = grid[j * stride + i], e10 = grid[j * stride + i + 1];
            const e11 = grid[(j + 1) * stride + i + 1], e01 = grid[(j + 1) * stride + i];
            if (lv <= Math.min(e00, e10, e11, e01) || lv >= Math.max(e00, e10, e11, e01)) continue;
            const pts = [];
            const xL = x0 + i * dx, xR = xL + dx, zT = z0 + j * dz, zB = zT + dz;
            if ((e00 < lv) !== (e10 < lv)) pts.push([xL + (lv - e00) / (e10 - e00) * dx, zT]);
            if ((e10 < lv) !== (e11 < lv)) pts.push([xR, zT + (lv - e10) / (e11 - e10) * dz]);
            if ((e11 < lv) !== (e01 < lv)) pts.push([xR - (lv - e11) / (e01 - e11) * dx, zB]);
            if ((e01 < lv) !== (e00 < lv)) pts.push([xL, zB - (lv - e01) / (e00 - e01) * dz]);
            if (pts.length >= 2) {
              verts.push(pts[0][0], y, pts[0][1], pts[1][0], y, pts[1][1]);
              if (pts.length === 4) verts.push(pts[2][0], y, pts[2][1], pts[3][0], y, pts[3][1]);
            }
          }
        }
      }
    }
    trace(-14, 38, -26, 16, 155, 125);
    trace(60, 118, -36, 18, 60, 56);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    contourMat = new THREE.LineBasicMaterial({ color: 0x245649, transparent: true, opacity: 0.40 });
    terrainGroup.add(new THREE.LineSegments(g, contourMat));
  })();

  function colorTerrain(isInk) {
    const cFlat = new THREE.Color(isInk ? 0x181e1b : 0xf0ece2);
    const cFoot = new THREE.Color(isInk ? 0x1e332c : 0xb3ccb9);
    const cMid  = new THREE.Color(isInk ? 0x285144 : 0x629682);
    const cPeak = new THREE.Color(isInk ? 0x387462 : 0x2c6859);
    const tmp = new THREE.Color();
    terrainMats.forEach(({ geom }) => {
      const elevs = geom.userData.elevs, col = geom.attributes.color;
      for (let i = 0; i < elevs.length; i++) {
        const e = elevs[i];
        if (e < 6) tmp.copy(cFlat);
        else if (e < 42) tmp.copy(cFlat).lerp(cFoot, (e - 6) / 36);
        else if (e < 125) tmp.copy(cFoot).lerp(cMid, (e - 42) / 83);
        else tmp.copy(cMid).lerp(cPeak, Math.min(1, (e - 125) / 160));
        col.setXYZ(i, tmp.r, tmp.g, tmp.b);
      }
      col.needsUpdate = true;
    });
    contourMat.color.setHex(isInk ? 0x6db8a0 : 0x245649);
    contourMat.opacity = isInk ? 0.36 : 0.40;
  }

  // ===== 2. Smooth Curve & Terrain-Draped Ribbon Helpers =====
  function smoothLinePts(line, segPerSpan = 4) {
    const raw = line.map(pt => new THREE.Vector3(pt[0], 0, -pt[1]));
    if (raw.length < 3) return raw;
    const isClosed = raw.length >= 4 && raw[0].distanceTo(raw[raw.length - 1]) < 0.02;
    const ctrl = isClosed ? raw.slice(0, -1) : raw;
    const curve = new THREE.CatmullRomCurve3(ctrl, isClosed, 'centripetal', 0.45);
    const total = Math.min(260, Math.max(ctrl.length * segPerSpan, 12));
    return curve.getPoints(total);
  }

  function buildRibbon(polylines, widthKm, yOffset, smooth = true, drape = false) {
    const pos = [], half = widthKm * 0.5;
    for (let p = 0; p < polylines.length; p++) {
      const line = polylines[p];
      if (line.length < 2) continue;
      const pts = smooth ? smoothLinePts(line, 4) : line.map(pt => geoToWorld(pt[0], pt[1]));
      const L = [], R = [], Y = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len; dz /= len;
        L.push([pts[i].x - dz * half, pts[i].z + dx * half]);
        R.push([pts[i].x + dz * half, pts[i].z - dx * half]);
        Y.push(drape ? (sampleElevMeters(pts[i].x, pts[i].z) * 0.001 * st.exag + yOffset) : yOffset);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        pos.push(L[i][0], Y[i], L[i][1], R[i][0], Y[i], R[i][1], L[i+1][0], Y[i+1], L[i+1][1],
                 R[i][0], Y[i], R[i][1], R[i+1][0], Y[i+1], R[i+1][1], L[i+1][0], Y[i+1], L[i+1][1]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }

  function buildDrapedLines(polylines, yOffset, smooth = false, segPerSpan = 3) {
    const verts = [];
    for (let p = 0; p < polylines.length; p++) {
      const line = polylines[p];
      if (line.length < 2) continue;
      const pts = smooth ? smoothLinePts(line, segPerSpan) : line.map(pt => geoToWorld(pt[0], pt[1]));
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const ya = sampleElevMeters(a.x, a.z) * 0.001 * st.exag + yOffset;
        const yb = sampleElevMeters(b.x, b.z) * 0.001 * st.exag + yOffset;
        verts.push(a.x, ya, a.z, b.x, yb, b.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return g;
  }

  // ===== 3. Waterbodies (Specular Sunlit Sheen) + Lake Islands + Urban Parklands =====
  const lakeFillMat = new THREE.MeshPhongMaterial({
    color: 0x7cb5c8, specular: 0xdff2f8, shininess: 46,
    transparent: true, opacity: 0.94, side: THREE.DoubleSide
  });
  const lakeEdgeMat = new THREE.LineBasicMaterial({ color: 0x286493, transparent: true, opacity: 0.72 });
  const riverMat = new THREE.MeshPhongMaterial({
    color: 0x78b1c4, specular: 0xd8eff5, shininess: 35,
    transparent: true, opacity: 0.92, side: THREE.DoubleSide
  });
  const parkFillMat = new THREE.MeshLambertMaterial({ color: 0xb7d1bc, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  const parkEdgeMat = new THREE.LineBasicMaterial({ color: 0x5c8f7b, transparent: true, opacity: 0.50 });

  function addFlatPoly(poly, fillMat, edgeMat, yFill, yEdge, targetGroup) {
    if (poly.length < 4) return;
    const shape = new THREE.Shape();
    poly.forEach((pt, i) => i === 0 ? shape.moveTo(pt[0], pt[1]) : shape.lineTo(pt[0], pt[1]));
    const sg = new THREE.ShapeGeometry(shape);
    sg.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(sg, fillMat);
    m.position.y = yFill;
    m.receiveShadow = enableShadows;
    targetGroup.add(m);
    if (edgeMat) {
      const ep = poly.map(pt => new THREE.Vector3(pt[0], yEdge, -pt[1]));
      targetGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ep), edgeMat));
    }
  }

  GEO.waterPolys.forEach(poly => addFlatPoly(poly, lakeFillMat, lakeEdgeMat, 0.017, 0.022, waterGroup));
  let riverMesh = null;

  // Lush green lake islands & urban parklands
  (GEO.islands || []).forEach(poly => addFlatPoly(poly, parkFillMat, parkEdgeMat, 0.025, 0.028, greenGroup));
  (GEO.parks || []).forEach(poly => addFlatPoly(poly, parkFillMat, parkEdgeMat, 0.016, 0.020, greenGroup));

  // ===== 4 & 5. Terrain-Draped Rivers, Roads + Single-Stroke Topological District Boundaries =====
  const majorRoadMat = new THREE.MeshBasicMaterial({ color: 0xc68b33, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
  const highwayRoadMat = new THREE.MeshBasicMaterial({ color: 0xc8a974, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  const minorRoadMat = new THREE.LineBasicMaterial({ color: 0xcbc5b7, transparent: true, opacity: 0.24 });
  const districtLineMat = new THREE.LineBasicMaterial({ color: 0x998e7c, transparent: true, opacity: 0.0 });
  let highwayMesh = null, minorRoadLines = null;

  function rebuildRoadsAndDistricts() {
    if (riverMesh) { waterGroup.remove(riverMesh); riverMesh.geometry.dispose(); }
    riverMesh = new THREE.Mesh(buildRibbon(GEO.rivers, 0.11, 0.019, true, true), riverMat);
    waterGroup.add(riverMesh);

    clearGroup(roadsGroup);
    clearGroup(districtsGroup);
    roadsGroup.add(new THREE.Mesh(buildRibbon(GEO.roadsMajor, 0.026, 0.024, true, true), majorRoadMat));
    if (GEO.roadsHighway && GEO.roadsHighway.length) {
      highwayMesh = new THREE.Mesh(buildRibbon(GEO.roadsHighway, 0.022, 0.021, true, true), highwayRoadMat);
      roadsGroup.add(highwayMesh);
    }
    minorRoadLines = new THREE.LineSegments(buildDrapedLines(GEO.roadsMinor, 0.018, false), minorRoadMat);
    roadsGroup.add(minorRoadLines);

    const arcs = (GEO.districtArcs && GEO.districtArcs.length)
      ? GEO.districtArcs
      : GEO.districts.flatMap(d => d.rings);
    districtsGroup.add(new THREE.LineSegments(buildDrapedLines(arcs, 0.028, false), districtLineMat));
  }
  rebuildRoadsAndDistricts();

  // ===== 6. High-Craft Multi-Typology Architectural Buildings (4 InstancedMesh Layers!) =====
  function makeFacadeTex(isInk, kind) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    if (kind === 'tower') {
      ctx.fillStyle = isInk ? '#202928' : '#d8dde0';
      ctx.fillRect(0, 0, 256, 512);
      const cols = 10, rows = 28, cw = 256 / cols, rh = 512 / rows;
      let s = isInk ? 3191 : 9011;
      const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      for (let r = 1; r < rows - 1; r++) {
        // Horizontal architectural floor spandrel band
        ctx.fillStyle = isInk ? '#171d1b' : '#eef1f2';
        ctx.fillRect(0, r * rh, 256, 2.5);
        for (let col = 0; col < cols; col++) {
          const v = rand();
          if (isInk) ctx.fillStyle = v > 0.80 ? '#f6d48a' : v > 0.60 ? '#dce5de' : '#263130';
          else ctx.fillStyle = v > 0.45 ? '#8aa6b8' : '#a7bcc9';
          ctx.fillRect(col * cw + 3, r * rh + 4, cw - 6, rh - 6);
        }
      }
    } else if (kind === 'courtyard') {
      // Cream white-plaster wall with dark timber lintels & warm carved lattice windows
      ctx.fillStyle = isInk ? '#302b26' : '#f2ece0';
      ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = isInk ? '#4a3d33' : '#b7a896';
      ctx.fillRect(0, 440, 256, 72); // stone plinth base
      const cols = 6, rows = 8, cw = 256 / cols, rh = 420 / rows;
      for (let r = 1; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          ctx.fillStyle = isInk ? ((r + col) % 3 === 0 ? '#f0be6e' : '#241e1a') : '#6e5c4d';
          ctx.fillRect(col * cw + 10, r * rh + 12, cw - 20, rh - 24);
        }
      }
    } else {
      // Mid-rise urban slab: warm Xuan-paper limestone with recessed dark-jade/slate window bays
      ctx.fillStyle = isInk ? '#252c28' : '#eae4d7';
      ctx.fillRect(0, 0, 256, 512);
      const cols = 8, rows = 20, cw = 256 / cols, rh = 512 / rows;
      let s = isInk ? 1731 : 8821;
      const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      for (let r = 1; r < rows - 1; r++) {
        for (let col = 0; col < cols; col++) {
          const v = rand();
          if (isInk) ctx.fillStyle = v > 0.85 ? '#f5cb7d' : v > 0.70 ? '#efe0c6' : v > 0.48 ? '#454b44' : '#191f1c';
          else ctx.fillStyle = v > 0.35 ? '#96a19b' : '#c2c0b6';
          ctx.fillRect(col * cw + 4, r * rh + 5, cw - 8, rh - 9);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  // Build custom pitched gabled-roof prism geometry (unit base 1x1, ridge along X, height 1 from y=0..1)
  function makeGableRoofGeom() {
    const s = new THREE.Shape();
    s.moveTo(-0.56, 0);
    s.lineTo(0.56, 0);
    s.lineTo(0, 1.0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.10, bevelEnabled: false });
    g.translate(0, 0, -0.55);
    g.rotateY(Math.PI / 2); // ridge aligned along X
    g.computeVertexNormals();
    return g;
  }

  const texSlabPaper = makeFacadeTex(false, 'slab');
  const texSlabInk   = makeFacadeTex(true, 'slab');
  const texTwrPaper  = makeFacadeTex(false, 'tower');
  const texTwrInk    = makeFacadeTex(true, 'tower');
  const texCtyPaper  = makeFacadeTex(false, 'courtyard');
  const texCtyInk    = makeFacadeTex(true, 'courtyard');

  const slabSideMat  = new THREE.MeshLambertMaterial({ map: texSlabPaper });
  const slabRoofMat  = new THREE.MeshLambertMaterial({ color: 0xdad3c5 });
  const pentMat      = new THREE.MeshLambertMaterial({ color: 0xc8c0b1 });
  const twrSideMat   = new THREE.MeshLambertMaterial({ map: texTwrPaper });
  const twrRoofMat   = new THREE.MeshLambertMaterial({ color: 0xcbd6dc });
  const twrCrownMat  = new THREE.MeshLambertMaterial({ color: 0x9ebbc9 });
  const ctyWallMat   = new THREE.MeshLambertMaterial({ map: texCtyPaper });
  const ctyRoofMat   = new THREE.MeshLambertMaterial({ color: 0x676d6a }); // Pengcheng grey-slate Ming/Qing tile!

  const slabList = [], towerList = [], courtyardList = [];
  GEO.buildings.forEach(b => {
    const bt = b.length >= 7 ? b[6] : 0;
    if (bt === 1) towerList.push(b);
    else if (bt === 2) courtyardList.push(b);
    else slabList.push(b);
  });

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  unitBox.translate(0, 0.5, 0);
  const gableGeom = makeGableRoofGeom();

  const slabMesh = new THREE.InstancedMesh(unitBox, [slabSideMat, slabSideMat, slabRoofMat, slabRoofMat, slabSideMat, slabSideMat], Math.max(1, slabList.length));
  const pentMesh = new THREE.InstancedMesh(unitBox, pentMat, Math.max(1, slabList.length));
  const twrMesh  = new THREE.InstancedMesh(unitBox, [twrSideMat, twrSideMat, twrRoofMat, twrRoofMat, twrSideMat, twrSideMat], Math.max(1, towerList.length));
  const crwnMesh = new THREE.InstancedMesh(unitBox, twrCrownMat, Math.max(1, towerList.length));
  const ctyWMesh = new THREE.InstancedMesh(unitBox, ctyWallMat, Math.max(1, courtyardList.length));
  const ctyRMesh = new THREE.InstancedMesh(gableGeom, ctyRoofMat, Math.max(1, courtyardList.length));

  [slabMesh, twrMesh, ctyWMesh, ctyRMesh].forEach(m => {
    m.castShadow = enableShadows;
    m.receiveShadow = enableShadows;
  });
  buildingsGroup.add(slabMesh, pentMesh, twrMesh, crwnMesh, ctyWMesh, ctyRMesh);

  // ===== 7. Miniature Hillside & Parkland Evergreen Trees (2,239 Trees in 2 GPU Calls!) =====
  const treeList = GEO.trees || [];
  const coneLowerG = new THREE.ConeGeometry(0.036, 0.085, 6);
  coneLowerG.translate(0, 0.042, 0);
  const coneUpperG = new THREE.ConeGeometry(0.024, 0.068, 6);
  coneUpperG.translate(0, 0.082, 0);
  const treeLowMat = new THREE.MeshLambertMaterial({ color: 0x3b7666 });
  const treeTopMat = new THREE.MeshLambertMaterial({ color: 0x569682 });

  const treeLowMesh = new THREE.InstancedMesh(coneLowerG, treeLowMat, Math.max(1, treeList.length));
  const treeTopMesh = new THREE.InstancedMesh(coneUpperG, treeTopMat, Math.max(1, treeList.length));
  treeLowMesh.castShadow = enableShadows;
  treesGroup.add(treeLowMesh, treeTopMesh);

  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  function populateBuildingsAndTrees(isInk) {
    const bldScale = 0.72 + st.exag * 0.54;

    // Urban slabs + rooftop mechanical penthouses
    for (let i = 0; i < slabList.length; i++) {
      const [gx, gy, w, d, hM, rot] = slabList[i];
      const p = geoToWorld(gx, gy);
      const baseY = sampleElevMeters(p.x, p.z) * 0.001 * st.exag;
      const hKm = hM * 0.001 * bldScale;
      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(w, hKm, d);
      dummy.updateMatrix();
      slabMesh.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(isInk ? (hM > 40 ? 0x9aa49c : 0x7b857e) : (hM > 40 ? 0xe5dfd3 : 0xeee9de));
      slabMesh.setColorAt(i, tmpCol);

      // Rooftop penthouse box on taller slabs
      if (hM > 26) {
        dummy.position.set(p.x, baseY + hKm, p.z);
        dummy.scale.set(w * 0.42, Math.min(0.024, hKm * 0.14), d * 0.45);
        dummy.updateMatrix();
      } else {
        dummy.scale.set(0.0001, 0.0001, 0.0001);
        dummy.updateMatrix();
      }
      pentMesh.setMatrixAt(i, dummy.matrix);
    }
    slabMesh.instanceMatrix.needsUpdate = true;
    if (slabMesh.instanceColor) slabMesh.instanceColor.needsUpdate = true;
    pentMesh.instanceMatrix.needsUpdate = true;

    // CBD high-rise towers + recessed glass crowns
    for (let i = 0; i < towerList.length; i++) {
      const [gx, gy, w, d, hM, rot] = towerList[i];
      const p = geoToWorld(gx, gy);
      const baseY = sampleElevMeters(p.x, p.z) * 0.001 * st.exag;
      const hKm = hM * 0.001 * bldScale;
      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(w, hKm, d);
      dummy.updateMatrix();
      twrMesh.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(isInk ? (hM > 130 ? 0xf2d2a0 : 0xa5b4b0) : (hM > 130 ? 0xd8dfe3 : 0xe3e7e8));
      twrMesh.setColorAt(i, tmpCol);

      // Stepped architectural glass crown
      dummy.position.set(p.x, baseY + hKm, p.z);
      dummy.scale.set(w * 0.72, hKm * 0.14, d * 0.72);
      dummy.updateMatrix();
      crwnMesh.setMatrixAt(i, dummy.matrix);
    }
    twrMesh.instanceMatrix.needsUpdate = true;
    if (twrMesh.instanceColor) twrMesh.instanceColor.needsUpdate = true;
    crwnMesh.instanceMatrix.needsUpdate = true;

    // Historic pitched-roof courtyards (Hubushan, Huilongwo, Yaowan, Pan'an Water Town)
    for (let i = 0; i < courtyardList.length; i++) {
      const [gx, gy, w, d, hM, rot] = courtyardList[i];
      const p = geoToWorld(gx, gy);
      const baseY = sampleElevMeters(p.x, p.z) * 0.001 * st.exag;
      const wallH = hM * 0.00072 * bldScale;
      const roofH = hM * 0.00055 * bldScale;
      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(w, wallH, d);
      dummy.updateMatrix();
      ctyWMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, baseY + wallH, p.z);
      dummy.scale.set(w, roofH, d);
      dummy.updateMatrix();
      ctyRMesh.setMatrixAt(i, dummy.matrix);
      // Mix authentic Ming/Qing charcoal-slate tiles with subtle warm terracotta heritage accents
      tmpCol.setHex(isInk ? (i % 4 === 0 ? 0xa66a54 : 0x5c6460) : (i % 4 === 0 ? 0xb06c55 : 0x626b67));
      ctyRMesh.setColorAt(i, tmpCol);
    }
    ctyWMesh.instanceMatrix.needsUpdate = true;
    ctyRMesh.instanceMatrix.needsUpdate = true;
    if (ctyRMesh.instanceColor) ctyRMesh.instanceColor.needsUpdate = true;

    // 2,239 miniature evergreen pines on hills & parklands
    const tScale = 0.78 + st.exag * 0.14;
    for (let i = 0; i < treeList.length; i++) {
      const [gx, gy, sc] = treeList[i];
      const p = geoToWorld(gx, gy);
      const baseY = sampleElevMeters(p.x, p.z) * 0.001 * st.exag + 0.012;
      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0, (i * 1.17) % Math.PI, 0);
      dummy.scale.set(sc, sc * tScale, sc);
      dummy.updateMatrix();
      treeLowMesh.setMatrixAt(i, dummy.matrix);
      treeTopMesh.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(isInk ? (i % 3 === 0 ? 0x2f5e4f : 0x264b3f) : (i % 3 === 0 ? 0x357463 : 0x458875));
      treeLowMesh.setColorAt(i, tmpCol);
    }
    treeLowMesh.instanceMatrix.needsUpdate = true;
    if (treeLowMesh.instanceColor) treeLowMesh.instanceColor.needsUpdate = true;
    treeTopMesh.instanceMatrix.needsUpdate = true;
  }

  // ===== 8. Eight Sculpted Multi-Part Miniature Xuzhou Hero Landmarks =====
  function clearGroup(g) {
    while (g.children.length) {
      const ch = g.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (Array.isArray(ch.material)) ch.material.forEach(m => m.dispose());
        else ch.material.dispose();
      }
    }
  }

  function addCast(mesh) {
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    landmarkGroup.add(mesh);
  }

  function rebuildLandmarks() {
    clearGroup(landmarkGroup);
    const vermilion = new THREE.MeshLambertMaterial({ color: st.night ? 0xdc6b52 : 0xa6422c });
    const yellowTile = new THREE.MeshLambertMaterial({ color: st.night ? 0xe5b24d : 0xd2972e });
    const slateTile  = new THREE.MeshLambertMaterial({ color: st.night ? 0x525b58 : 0x535e5a });
    const stone      = new THREE.MeshLambertMaterial({ color: st.night ? 0xdad2c0 : 0xf6f1e6 });
    const plinthMat  = new THREE.MeshLambertMaterial({ color: st.night ? 0x7c7b72 : 0xc7c0b0 });
    const glassMat   = new THREE.MeshPhongMaterial({ color: st.night ? 0x7aa4b5 : 0x8db4c4, specular: 0xffffff, shininess: 80 });
    const bronze     = new THREE.MeshLambertMaterial({ color: st.night ? 0xe6ad4c : 0xbd7c22 });
    const s = 0.72 + st.exag * 0.44;

    // 1) 苏宁广场主塔 (Pengcheng Square 266m signature crystalline skyscraper + commercial podium)
    const sn = llToWorld(34.2655, 117.1886);
    const snBy = sampleElevMeters(sn.x, sn.z) * 0.001 * st.exag;
    const snPodium = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055 * s, 0.16), stone);
    snPodium.position.set(sn.x, snBy + 0.0275 * s, sn.z);
    const snShaft1 = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.36 * s, 8), glassMat);
    snShaft1.position.set(sn.x, snBy + 0.235 * s, sn.z);
    const snShaft2 = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.050, 0.14 * s, 8), glassMat);
    snShaft2.position.set(sn.x, snBy + 0.485 * s, sn.z);
    const snSpire = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.08 * s, 8), bronze);
    snSpire.position.set(sn.x, snBy + 0.595 * s, sn.z);
    [snPodium, snShaft1, snShaft2, snSpire].forEach(addCast);

    // 2) 戏马台 (Hubushan Summit: 3-tier stone citadel platform + stairs + double-eave vermilion hall)
    const xm = PLACE_MAP.get('xima');
    if (xm) {
      const by = xm._elevKm * st.exag + 0.01;
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04 * s, 0.20), plinthMat);
      t1.position.set(xm._wx, by + 0.02 * s, xm._wz);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035 * s, 0.15), stone);
      t2.position.set(xm._wx, by + 0.058 * s, xm._wz);
      const hall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065 * s, 0.10), vermilion);
      hall.position.set(xm._wx, by + 0.105 * s, xm._wz);
      const rf1 = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.048 * s, 4), vermilion);
      rf1.rotation.y = Math.PI / 4; rf1.position.set(xm._wx, by + 0.158 * s, xm._wz);
      const rf2 = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.040 * s, 4), bronze);
      rf2.rotation.y = Math.PI / 4; rf2.position.set(xm._wx, by + 0.198 * s, xm._wz);
      [t1, t2, hall, rf1, rf2].forEach(addCast);
    }

    // 3) 黄楼 (Old Yellow River Bank: bluestone terrace + Song yellow-glazed double-eave tower)
    const hl = PLACE_MAP.get('huanglou');
    if (hl) {
      const by = hl._elevKm * st.exag + 0.01;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055 * s, 0.18), plinthMat);
      wall.position.set(hl._wx, by + 0.0275 * s, hl._wz);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075 * s, 0.12), vermilion);
      body.position.set(hl._wx, by + 0.092 * s, hl._wz);
      const yrf1 = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.048 * s, 4), yellowTile);
      yrf1.rotation.y = Math.PI / 4; yrf1.position.set(hl._wx, by + 0.150 * s, hl._wz);
      const yrf2 = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.044 * s, 4), yellowTile);
      yrf2.rotation.y = Math.PI / 4; yrf2.position.set(hl._wx, by + 0.194 * s, hl._wz);
      [wall, body, yrf1, yrf2].forEach(addCast);
    }

    // 4) 徐州博物馆 (North Foot of Yunlong Mountain: symmetrical wings + grand central hall)
    const ms = PLACE_MAP.get('museum');
    if (ms) {
      const by = ms._elevKm * st.exag + 0.01;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025 * s, 0.14), plinthMat);
      base.position.set(ms._wx, by + 0.0125 * s, ms._wz);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.055 * s, 0.095), stone);
      wings.position.set(ms._wx, by + 0.052 * s, ms._wz);
      const center = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.082 * s, 0.115), stone);
      center.position.set(ms._wx, by + 0.066 * s, ms._wz);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016 * s, 0.14), slateTile);
      canopy.position.set(ms._wx, by + 0.112 * s, ms._wz);
      [base, wings, center, canopy].forEach(addCast);
    }

    // 5) 淮海战役烈士纪念塔 (Three-tier plaza + slender tapered white obelisk + golden star crest + relief walls)
    const ht = PLACE_MAP.get('huaita');
    if (ht) {
      const by = ht._elevKm * st.exag + 0.012;
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.03 * s, 8), plinthMat);
      plaza.position.set(ht._wx, by + 0.015 * s, ht._wz);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06 * s, 0.10), stone);
      ped.position.set(ht._wx, by + 0.06 * s, ht._wz);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.042, 0.40 * s, 4), stone);
      spire.rotation.y = Math.PI / 4; spire.position.set(ht._wx, by + 0.28 * s, ht._wz);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.026), bronze);
      star.position.set(ht._wx, by + 0.50 * s, ht._wz);
      const flankL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045 * s, 0.022), stone);
      flankL.position.set(ht._wx - 0.10, by + 0.05 * s, ht._wz);
      const flankR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045 * s, 0.022), stone);
      flankR.position.set(ht._wx + 0.10, by + 0.05 * s, ht._wz);
      [plaza, ped, spire, star, flankL, flankR].forEach(addCast);
    }

    // 6) 云龙湖音乐厅 (Layered sculptural white lotus shell) + 湖中路玉带桥 (Arched bridge across Yunlong Lake!)
    const ch = llToWorld(34.2432, 117.1434);
    const domePts = [
      new THREE.Vector2(0.001, 0.105 * s),
      new THREE.Vector2(0.055, 0.095 * s),
      new THREE.Vector2(0.105, 0.062 * s),
      new THREE.Vector2(0.132, 0.018 * s),
      new THREE.Vector2(0.145, 0)
    ];
    const concertDome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 20), stone);
    concertDome.scale.set(1.25, 1.0, 0.86);
    concertDome.position.set(ch.x, 0.028, ch.z);
    addCast(concertDome);

    // 玉带桥 (Yudai Arch Bridge mid-causeway on Yunlong Lake)
    const br = llToWorld(34.2368, 117.1517);
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(br.x - 0.04, 0.030, br.z - 0.18),
      new THREE.Vector3(br.x - 0.04, 0.082, br.z),
      new THREE.Vector3(br.x - 0.04, 0.030, br.z + 0.18)
    ]);
    const archL = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 18, 0.011, 6, false), stone);
    const archR = archL.clone();
    archR.position.x = 0.08;
    [archL, archR].forEach(addCast);

    // 7) 狮子山汉兵马俑馆 (Han truncated-pyramid hall + twin Que towers) & 龟山汉墓 (Twin Han Que gates)
    const sh = PLACE_MAP.get('han');
    if (sh) {
      const by = sh._elevKm * st.exag + 0.012;
      const hall = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.125, 0.075 * s, 4), plinthMat);
      hall.rotation.y = Math.PI / 4; hall.position.set(sh._wx, by + 0.0375 * s, sh._wz);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.016 * s, 0.105), bronze);
      top.position.set(sh._wx, by + 0.082 * s, sh._wz);
      [hall, top].forEach(addCast);
    }
    ['han', 'guishan'].forEach(id => {
      const p = PLACE_MAP.get(id);
      if (!p) return;
      const by = p._elevKm * st.exag + 0.012;
      const zOff = id === 'han' ? 0.15 : 0;
      [-0.075, 0.075].forEach(dx => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13 * s, 0.042), stone);
        pil.position.set(p._wx + dx, by + 0.065 * s, p._wz + zOff);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.042 * s, 4), bronze);
        cap.rotation.y = Math.PI / 4; cap.position.set(p._wx + dx, by + 0.150 * s, p._wz + zOff);
        [pil, cap].forEach(addCast);
      });
    });

    // 8) 宝莲寺大雄宝殿 (Tiered golden-tile grand monastery hall)
    const bl = PLACE_MAP.get('baolian');
    if (bl) {
      const by = bl._elevKm * st.exag + 0.01;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035 * s, 0.18), stone);
      base.position.set(bl._wx, by + 0.0175 * s, bl._wz);
      const hall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08 * s, 0.13), vermilion);
      hall.position.set(bl._wx, by + 0.075 * s, bl._wz);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.075 * s, 4), yellowTile);
      roof.rotation.y = Math.PI / 4; roof.position.set(bl._wx, by + 0.150 * s, bl._wz);
      [base, hall, roof].forEach(addCast);
    }
  }

  // ===== Mode: 烟火热力 (3D Hex Towers) =====
  const HEX_R = 0.56;
  let hexCells = [], hexHitMeshes = [], peakHex = null;

  function axialRound(qf, rf) {
    let q = Math.round(qf), r = Math.round(rf), s = Math.round(-qf - rf);
    const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - (-qf - rf));
    if (dq > dr && dq > ds) q = -r - s;
    else if (dr > ds) r = -q - s;
    return [q, r];
  }
  function worldToHex(x, z) { return axialRound((Math.sqrt(3) / 3 * x - 1 / 3 * z) / HEX_R, (2 / 3 * z) / HEX_R); }
  function hexToWorld(q, r) { return { x: HEX_R * Math.sqrt(3) * (q + r / 2), z: HEX_R * 1.5 * r }; }
  function hexRampColor(ratio) {
    const stops = [0x6e9d8f, 0x38796a, 0xbd7c22, 0xc65d2f, 0xa6422c].map(c => new THREE.Color(c));
    const t = Math.max(0, Math.min(1, ratio)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    return stops[i].clone().lerp(stops[i + 1], t - i);
  }

  function rebuildHex() {
    clearGroup(hexGroup);
    hexCells = []; hexHitMeshes = []; peakHex = null;
    if (st.mode !== 'hex') return;
    const buckets = new Map();
    st.items.forEach(p => {
      const [q, r] = worldToHex(p._wx, p._wz);
      const key = `${q},${r}`;
      if (!buckets.has(key)) {
        const c = hexToWorld(q, r);
        buckets.set(key, { key, q, r, x: c.x, z: c.z, items: [] });
      }
      buckets.get(key).items.push(p);
    });
    hexCells = [...buckets.values()].sort((a, b) => b.items.length - a.items.length);
    const maxC = hexCells.length ? hexCells[0].items.length : 1;
    peakHex = hexCells[0] || null;

    const baseGeom = new THREE.CylinderGeometry(HEX_R * 0.87, HEX_R * 0.91, 1, 6);
    baseGeom.translate(0, 0.5, 0);

    hexCells.forEach(cell => {
      const ratio = maxC > 1 ? Math.pow(cell.items.length / maxC, 0.72) : 1;
      const h = 0.18 + ratio * 1.95 * (0.55 + st.exag * 0.16);
      const by = sampleElevMeters(cell.x, cell.z) * 0.001 * st.exag + 0.025;
      cell.topY = by + h;
      const col = hexRampColor(ratio);
      const isSel = st.selectedHexKey === cell.key;
      const mat = new THREE.MeshLambertMaterial({
        color: isSel ? (st.night ? 0xf2c97d : 0x7c2918) : col,
        emissive: isSel ? 0x5c2314 : col.clone().multiplyScalar(st.night ? 0.25 : 0.07),
        transparent: true, opacity: isSel ? 0.98 : 0.90
      });
      const mesh = new THREE.Mesh(baseGeom.clone(), mat);
      mesh.position.set(cell.x, by, cell.z);
      mesh.scale.set(1, h, 1);
      mesh.castShadow = enableShadows;
      mesh.userData.hexCell = cell;
      hexGroup.add(mesh);
      hexHitMeshes.push(mesh);

      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const a = k * Math.PI / 3 + Math.PI / 6;
        pts.push(new THREE.Vector3(cell.x + Math.cos(a) * HEX_R * 0.88, cell.topY + 0.012, cell.z + Math.sin(a) * HEX_R * 0.88));
      }
      hexGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: isSel ? 0xffffff : 0xfaf8f3, transparent: true, opacity: 0.82 })
      ));
    });
    baseGeom.dispose();
    renderSubbar();
  }

  // ===== Mode: 景食光弧 =====
  let linkPulses = [], activeLinkTargets = [];
  function getNearbyOpposite(anchor, radiusKm) {
    const tType = anchor.resourceType === 'play' ? 'food' : 'play';
    return ALL_PLACES
      .filter(o => o.id !== anchor.id && o.resourceType === tType && !o.excludeFromMainTable)
      .map(o => ({ place: o, km: distKm(anchor, o) }))
      .filter(x => x.km <= radiusKm)
      .sort((a, b) => a.km - b.km);
  }

  function rebuildLinks() {
    clearGroup(linkGroup);
    linkPulses = []; activeLinkTargets = [];
    const anchor = st.selectedId ? PLACE_MAP.get(st.selectedId) : (st.mode === 'link' ? (PLACE_MAP.get('huilong') || ALL_PLACES[0]) : null);
    if (!anchor) return;
    if (st.mode === 'link') st.selectedId = anchor.id;
    if (st.mode !== 'link' && st.mode !== 'atlas') return;
    if (st.mode === 'atlas' && st.routePoints.length >= 2) return;

    const r = st.mode === 'link' ? st.linkRadiusKm : 1.0;
    const ay = anchor._elevKm * st.exag + 0.04;
    const linked = getNearbyOpposite(anchor, r);
    activeLinkTargets = linked;

    const ringHex = anchor.resourceType === 'play' ? (st.night ? 0x5aa8d0 : 0x286493) : (st.night ? 0xe8824d : 0xc65d2f);
    const discG = new THREE.CircleGeometry(r, 72);
    discG.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(discG, new THREE.MeshBasicMaterial({ color: ringHex, transparent: true, opacity: st.night ? 0.12 : 0.09, depthWrite: false }));
    disc.position.set(anchor._wx, 0.036, anchor._wz);
    linkGroup.add(disc);

    const ringPts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(anchor._wx + Math.cos(a) * r, 0.045, anchor._wz + Math.sin(a) * r));
    }
    const rLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineDashedMaterial({ color: ringHex, dashSize: 0.09, gapSize: 0.05, transparent: true, opacity: 0.92 })
    );
    rLine.computeLineDistances();
    linkGroup.add(rLine);

    const beaconG = new THREE.CylinderGeometry(0.016, 0.038, 0.52, 12);
    beaconG.translate(0, 0.26, 0);
    const beacon = new THREE.Mesh(beaconG, new THREE.MeshBasicMaterial({ color: st.night ? 0xe0785a : 0xa6422c, transparent: true, opacity: 0.90 }));
    beacon.position.set(anchor._wx, ay, anchor._wz);
    linkGroup.add(beacon);

    const arcHex = anchor.resourceType === 'play' ? (st.night ? 0xe8824d : 0xc65d2f) : (st.night ? 0x5aa8d0 : 0x286493);
    const orbG = new THREE.SphereGeometry(0.025, 8, 8);
    linked.forEach(({ place: o, km }, idx) => {
      const oy = o._elevKm * st.exag + 0.04;
      const p0 = new THREE.Vector3(anchor._wx, ay + 0.05, anchor._wz);
      const p2 = new THREE.Vector3(o._wx, oy + 0.04, o._wz);
      const peakH = Math.max(ay, oy) + 0.28 + km * 0.42 * (0.65 + st.exag * 0.12);
      const curve = new THREE.QuadraticBezierCurve3(p0, new THREE.Vector3((p0.x + p2.x) * 0.5, peakH, (p0.z + p2.z) * 0.5), p2);
      linkGroup.add(new THREE.Mesh(
        new THREE.TubeGeometry(curve, 26, idx < 6 ? 0.013 : 0.0085, 6, false),
        new THREE.MeshBasicMaterial({ color: arcHex, transparent: true, opacity: idx < 8 ? 0.86 : 0.52 })
      ));
      const orb = new THREE.Mesh(orbG.clone(), new THREE.MeshBasicMaterial({ color: st.night ? 0xfff5e0 : 0xa6422c }));
      linkGroup.add(orb);
      linkPulses.push({ curve, mesh: orb, offset: (idx * 0.17) % 1, speed: 0.24 + (idx % 4) * 0.04 });
    });
    orbG.dispose();
    renderSubbar();
  }

  // ===== Routes / Planner / Cultural Era 3D Arcs =====
  let routePulses = [];
  function rebuildRoutes() {
    clearGroup(routeGroup);
    routePulses = [];
    const pts = st.routePoints;
    if (!pts || pts.length < 2) return;
    const colHex = new THREE.Color(st.routeColor || '#a6422c');
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const d = Math.hypot(a._wx - b._wx, a._wz - b._wz);
      const p0 = new THREE.Vector3(a._wx, a._elevKm * st.exag + 0.06, a._wz);
      const p2 = new THREE.Vector3(b._wx, b._elevKm * st.exag + 0.06, b._wz);
      const peak = Math.max(p0.y, p2.y) + Math.min(5.5, 0.30 + d * 0.20);
      const curve = new THREE.QuadraticBezierCurve3(p0, new THREE.Vector3((p0.x + p2.x) * 0.5, peak, (p0.z + p2.z) * 0.5), p2);
      routeGroup.add(new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, Math.min(0.10, 0.016 + d * 0.0024), 6, false),
        new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.88 })
      ));
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(Math.min(0.16, 0.032 + d * 0.0038), 8, 8),
        new THREE.MeshBasicMaterial({ color: st.night ? 0xfff0d4 : 0xbd7c22 })
      );
      routeGroup.add(orb);
      routePulses.push({ curve, mesh: orb, offset: (i * 0.22) % 1, speed: 0.22 });
    }
  }

  // ===== Theme Application =====
  function applyTheme(isNight) {
    st.night = !!isNight;
    container.classList.toggle('xz3d-ink', st.night);
    const bgHex = st.night ? 0x171b19 : 0xf1ede4;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, st.night ? 0.0052 : 0.0038);

    hemiLight.color.setHex(st.night ? 0xc2c8be : 0xfffcf5);
    hemiLight.groundColor.setHex(st.night ? 0x141a17 : 0xc4bfb0);
    hemiLight.intensity = st.night ? 0.70 : 0.64;
    dirLight.color.setHex(st.night ? 0xffdfb8 : 0xfff6e5);
    dirLight.intensity = st.night ? 0.66 : 0.62;
    rimLight.color.setHex(st.night ? 0x6ea696 : 0x9ec0b4);
    rimLight.intensity = st.night ? 0.24 : 0.16;

    colorTerrain(st.night);
    lakeFillMat.color.setHex(st.night ? 0x224c5c : 0x7cb5c8);
    lakeFillMat.specular.setHex(st.night ? 0x5c8fa0 : 0xdff2f8);
    lakeEdgeMat.color.setHex(st.night ? 0x5ca3ba : 0x286493);
    riverMat.color.setHex(st.night ? 0x2d6275 : 0x78b1c4);
    parkFillMat.color.setHex(st.night ? 0x234237 : 0xb7d1bc);
    parkEdgeMat.color.setHex(st.night ? 0x457564 : 0x5c8f7b);
    majorRoadMat.color.setHex(st.night ? 0xd99b43 : 0xc68b33);
    highwayRoadMat.color.setHex(st.night ? 0x9c8256 : 0xc8a974);
    minorRoadMat.color.setHex(st.night ? 0x3b443f : 0xcbc5b7);
    districtLineMat.color.setHex(st.night ? 0x7a857c : 0x998e7c);

    slabSideMat.map = st.night ? texSlabInk : texSlabPaper; slabSideMat.needsUpdate = true;
    slabRoofMat.color.setHex(st.night ? 0x2d3530 : 0xdad3c5);
    pentMat.color.setHex(st.night ? 0x262d29 : 0xc8c0b1);
    twrSideMat.map = st.night ? texTwrInk : texTwrPaper; twrSideMat.needsUpdate = true;
    twrRoofMat.color.setHex(st.night ? 0x3b4d52 : 0xcbd6dc);
    twrCrownMat.color.setHex(st.night ? 0x56717a : 0x9ebbc9);
    ctyWallMat.map = st.night ? texCtyInk : texCtyPaper; ctyWallMat.needsUpdate = true;
    ctyRoofMat.color.setHex(st.night ? 0x595f5b : 0x676d6a);
    treeTopMat.color.setHex(st.night ? 0x39705e : 0x569682);

    populateBuildingsAndTrees(st.night);
    rebuildLandmarks();
    if (st.mode === 'hex') rebuildHex();
    rebuildLinks();
    rebuildRoutes();
  }

  // ===== Context Subbar & Hex Popover =====
  function renderSubbar() {
    if (st.mode === 'hex' && peakHex) {
      subbarEl.hidden = false;
      subbarEl.innerHTML = `
        <span>峰值 <strong>${peakHex.items.length} 处</strong>（${esc(peakHex.items[0]?.area || '')}）</span>
        <button class="xz3d-sub-btn" data-sub="peak">定位峰值 ↗</button>
      `;
    } else if (st.mode === 'link') {
      const anchor = PLACE_MAP.get(st.selectedId);
      subbarEl.hidden = false;
      subbarEl.innerHTML = `
        <span><strong>${esc(anchor?.name || '点击地点')}</strong>（联动 ${activeLinkTargets.length}）</span>
        <button class="xz3d-sub-btn ${st.linkRadiusKm === 0.5 ? 'active' : ''}" data-rad="0.5">500 m</button>
        <button class="xz3d-sub-btn ${st.linkRadiusKm === 1.0 ? 'active' : ''}" data-rad="1.0">1 km</button>
      `;
    } else if (st.mode === 'era' && ERAS.length) {
      subbarEl.hidden = false;
      subbarEl.innerHTML = ERAS.map((e, i) => `
        <button class="xz3d-sub-btn ${i === st.eraIndex ? 'active' : ''}" data-era-idx="${i}">${e.num} ${esc(e.title.split(' · ')[0])}</button>
      `).join('');
    } else {
      subbarEl.hidden = true;
    }
  }

  function showHexPopover(cell) {
    st.selectedHexKey = cell.key;
    rebuildHex();
    const playC = cell.items.filter(p => p.resourceType === 'play').length;
    const foodC = cell.items.length - playC;
    const sorted = [...cell.items].sort((a, b) => (a.resourceType === b.resourceType ? 0 : a.resourceType === 'play' ? -1 : 1));
    hexPopBody.innerHTML = `
      <div class="xz3d-pop-eyebrow">三维蜂窝热力格 · ${esc([...new Set(cell.items.map(p => p.area))].join(' / '))}</div>
      <h4>共集聚 ${cell.items.length} 处（游玩 ${playC} · 美食 ${foodC}）</h4>
      <div class="xz3d-pop-list">
        ${sorted.map(p => `
          <button data-pick-place="${esc(p.id)}">
            <i style="background:${(st.night ? PAL.ink : PAL.paper)[p.cat] || '#a6422c'}"></i>
            <span>${esc(p.name)}</span>
            <small>${esc(p.standardCategory || p.tag)}</small>
          </button>`).join('')}
      </div>
    `;
    hexPopEl.hidden = false;
  }

  function setMode(mode) {
    st.mode = mode;
    hexPopEl.hidden = true;
    st.selectedHexKey = null;
    container.querySelectorAll('[data-m3d]').forEach(b => b.classList.toggle('active', b.dataset.m3d === mode));

    clearGroup(hexGroup);
    clearGroup(linkGroup);
    linkPulses = [];

    if (mode === 'hex') {
      rebuildHex();
      flyTo({ x: 0.4, z: 0.5, dist: 11.0, yaw: -0.22, pitch: 0.60 }, 900);
    } else if (mode === 'link') {
      if (!st.selectedId) st.selectedId = 'huilong';
      const anchor = PLACE_MAP.get(st.selectedId) || ALL_PLACES[0];
      rebuildLinks();
      flyTo({ x: anchor._wx, z: anchor._wz, dist: 3.3, yaw: 0.28, pitch: 0.56 }, 900);
      if (!isSmallScreen()) onSelectPlace(anchor.id, false);
    } else if (mode === 'era' && ERAS.length) {
      const era = ERAS[st.eraIndex] || ERAS[0];
      onSelectEra(era.id);
      renderSubbar();
    } else {
      rebuildLinks();
      renderSubbar();
    }
  }

  // ===== 2D Screen-Space Markers & Labels =====
  let hitTargets = [];
  const projVec = new THREE.Vector3();

  function placeColor(p) {
    const pal = st.night ? PAL.ink : PAL.paper;
    if (st.viewFilter === 'play') return pal.play;
    if (st.viewFilter === 'food') return pal.food;
    return pal[p.cat] || (p.resourceType === 'food' ? pal.food : pal.play);
  }

  function project(wx, wy, wz, w, h) {
    projVec.set(wx, wy, wz).project(camera);
    if (projVec.z > 1 || projVec.z < -1) return null;
    return { sx: (projVec.x * 0.5 + 0.5) * w, sy: (-projVec.y * 0.5 + 0.5) * h };
  }

  function drawPin(sx, sy, type, color, selected) {
    marksCtx.save();
    if (selected) {
      marksCtx.beginPath();
      marksCtx.arc(sx, sy, 13, 0, Math.PI * 2);
      marksCtx.fillStyle = st.night ? 'rgba(212,101,75,0.28)' : 'rgba(166,66,44,0.20)';
      marksCtx.fill();
    }
    marksCtx.shadowColor = st.night ? 'rgba(0,0,0,0.45)' : 'rgba(41,46,42,0.22)';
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
      marksCtx.fill(); marksCtx.stroke();
    } else {
      const r = selected ? 7.2 : 5.2;
      marksCtx.beginPath();
      marksCtx.arc(sx, sy, r, 0, Math.PI * 2);
      marksCtx.fill(); marksCtx.stroke();
    }
    marksCtx.restore();
  }

  function drawOverlay() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (marksCanvas.width !== Math.floor(w * dpr) || marksCanvas.height !== Math.floor(h * dpr)) {
      marksCanvas.width = Math.floor(w * dpr);
      marksCanvas.height = Math.floor(h * dpr);
    }
    marksCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    marksCtx.clearRect(0, 0, w, h);
    hitTargets = [];

    const pal = st.night ? PAL.ink : PAL.paper;
    const mobile = isSmallScreen();
    const boxes = mobile
      ? [[0, 0, w, 64]]
      : [[0, 0, 210, 86], [w / 2 - 220, 0, w / 2 + 220, 74]];

    function canPlace(x, y, tw, th) {
      const x1 = x - tw / 2 - 4, x2 = x + tw / 2 + 4, y1 = y - th / 2 - 4, y2 = y + th / 2 + 4;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (!(x2 < b[0] || x1 > b[2] || y2 < b[1] || y1 > b[3])) return false;
      }
      boxes.push([x1, y1, x2, y2]);
      return true;
    }
    function label(text, x, y, size = 12, color = null, force = false) {
      marksCtx.font = `600 ${mobile ? Math.max(10.5, size - 1) : size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      const tw = marksCtx.measureText(text).width;
      if (!force && !canPlace(x, y, tw, size + 2)) return false;
      if (force) boxes.push([x - tw / 2 - 4, y - size / 2 - 4, x + tw / 2 + 4, y + size / 2 + 4]);
      marksCtx.textAlign = 'center';
      marksCtx.textBaseline = 'middle';
      marksCtx.lineWidth = 3.5;
      marksCtx.strokeStyle = st.night ? 'rgba(20,24,22,0.92)' : 'rgba(250,248,243,0.95)';
      marksCtx.strokeText(text, x, y);
      marksCtx.fillStyle = color || (st.night ? '#f3efe6' : '#292e2a');
      marksCtx.fillText(text, x, y);
      return true;
    }

    if (camCur.dist > 28) {
      GEO.districts.forEach(d => {
        const wp = geoToWorld(d.center[0], d.center[1]);
        const sc = project(wp.x, 0.12, wp.z, w, h);
        if (sc && sc.sx > 24 && sc.sx < w - 24 && sc.sy > 70 && sc.sy < h - 70) {
          label(d.name, sc.sx, sc.sy, 11.5, st.night ? 'rgba(218,214,202,0.72)' : 'rgba(115,118,108,0.88)');
        }
      });
    }
    if (camCur.dist <= 22 && camCur.dist >= 2.2 && st.mode !== 'hex') {
      GEO.waterLabels.slice(0, 7).forEach(wl => {
        const wp = geoToWorld(wl.x, wl.y);
        const sc = project(wp.x, 0.04, wp.z, w, h);
        if (sc && sc.sx > 40 && sc.sx < w - 40 && sc.sy > 80 && sc.sy < h - 90) {
          label(wl.name, sc.sx, sc.sy, 11, st.night ? 'rgba(134,198,218,0.82)' : 'rgba(40,100,147,0.88)');
        }
      });
    }

    if (st.mode === 'hex') {
      hexCells.forEach(cell => {
        const sc = project(cell.x, cell.topY + 0.08, cell.z, w, h);
        if (!sc || sc.sx < 10 || sc.sx > w - 10 || sc.sy < 10 || sc.sy > h - 10) return;
        const hi = (peakHex && cell.key === peakHex.key) || st.selectedHexKey === cell.key;
        if (cell.items.length >= 2 || hi || camCur.dist < 14) {
          label(String(cell.items.length), sc.sx, sc.sy, hi ? 13 : 11, hi ? pal.seal : (st.night ? '#f5efe2' : '#292e2a'), hi);
        }
        hitTargets.push({ x: sc.sx, y: sc.sy, r: mobile ? 22 : 16, kind: 'hex', data: cell });
      });
      return;
    }

    if (st.mode === 'link') {
      const anchor = PLACE_MAP.get(st.selectedId);
      if (!anchor) return;
      const asc = project(anchor._wx, anchor._elevKm * st.exag + 0.58, anchor._wz, w, h);
      const linkedSet = new Set(activeLinkTargets.map(x => x.place.id));
      st.items.forEach(p => {
        if (p.id === anchor.id || linkedSet.has(p.id)) return;
        const sc = project(p._wx, p._elevKm * st.exag + 0.06, p._wz, w, h);
        if (!sc) return;
        marksCtx.globalAlpha = 0.26;
        marksCtx.fillStyle = placeColor(p);
        marksCtx.beginPath(); marksCtx.arc(sc.sx, sc.sy, 3.2, 0, Math.PI * 2); marksCtx.fill();
        marksCtx.globalAlpha = 1;
        hitTargets.push({ x: sc.sx, y: sc.sy, r: mobile ? 15 : 9, kind: 'place', data: p });
      });
      activeLinkTargets.forEach(({ place: p, km }, idx) => {
        const sc = project(p._wx, p._elevKm * st.exag + 0.08, p._wz, w, h);
        if (!sc) return;
        drawPin(sc.sx, sc.sy, p.resourceType, placeColor(p), false);
        if (idx < (mobile ? 4 : 7)) label(`${p.name} · ${Math.round(km * 1000)}m`, sc.sx, sc.sy - 14, 11, st.night ? '#f2d8b8' : '#543b2c');
        hitTargets.push({ x: sc.sx, y: sc.sy, r: mobile ? 18 : 12, kind: 'place', data: p });
      });
      if (asc) {
        drawPin(asc.sx, asc.sy, anchor.resourceType, pal.seal, true);
        label(anchor.name, asc.sx, asc.sy - 18, 13.5, pal.seal, true);
        hitTargets.push({ x: asc.sx, y: asc.sy, r: mobile ? 22 : 16, kind: 'place', data: anchor });
      }
      return;
    }

    const badgeMap = new Map(st.routeBadges.map(b => [b.p.id, b.label]));
    const projected = [];
    for (let i = 0; i < st.items.length; i++) {
      const p = st.items[i];
      const sc = project(p._wx, p._elevKm * st.exag + 0.08, p._wz, w, h);
      if (!sc || sc.sx < -24 || sc.sx > w + 24 || sc.sy < -24 || sc.sy > h + 24) continue;
      if (!mobile && sc.sx < 195 && sc.sy < 82) continue;
      const gsc = project(p._wx, p._elevKm * st.exag, p._wz, w, h);
      projected.push({ p, sx: sc.sx, sy: sc.sy, gy: gsc ? gsc.sy : sc.sy });
    }

    const clusterPx = camCur.dist < 3.4 ? 0 : camCur.dist < 8 ? (mobile ? 26 : 22) : camCur.dist < 22 ? 32 : 38;
    const clusters = [];
    if (clusterPx > 0) {
      projected.forEach(item => {
        if (item.p.id === st.selectedId || badgeMap.has(item.p.id)) {
          clusters.push({ sx: item.sx, sy: item.sy, items: [item], forceSingle: true });
          return;
        }
        let merged = null;
        for (let i = 0; i < clusters.length; i++) {
          const c = clusters[i];
          if (c.forceSingle) continue;
          if (camCur.dist < 24 && c.items[0].p.resourceType !== item.p.resourceType) continue;
          if (Math.hypot(c.sx - item.sx, c.sy - item.sy) < clusterPx) { merged = c; break; }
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
        const item = c.items[0], p = item.p;
        const badgeText = badgeMap.get(p.id);
        const isSel = st.selectedId === p.id;
        if (badgeText) {
          marksCtx.save();
          marksCtx.beginPath();
          marksCtx.arc(item.sx, item.sy, 12, 0, Math.PI * 2);
          marksCtx.fillStyle = st.routeColor || pal.seal;
          marksCtx.fill();
          marksCtx.lineWidth = 2.2; marksCtx.strokeStyle = '#faf8f3'; marksCtx.stroke();
          marksCtx.fillStyle = '#ffffff';
          marksCtx.font = '700 11px Inter, sans-serif';
          marksCtx.textAlign = 'center'; marksCtx.textBaseline = 'middle';
          marksCtx.fillText(badgeText, item.sx, item.sy + 0.5);
          marksCtx.restore();
          label(p.name, item.sx, item.sy - 18, 12.5, st.routeColor || pal.seal, true);
          hitTargets.push({ x: item.sx, y: item.sy, r: mobile ? 22 : 16, kind: 'place', data: p });
        } else {
          if (Math.abs(item.gy - item.sy) > 2) {
            marksCtx.strokeStyle = st.night ? 'rgba(255,255,255,0.28)' : 'rgba(41,46,42,0.26)';
            marksCtx.lineWidth = 1;
            marksCtx.beginPath(); marksCtx.moveTo(item.sx, item.sy); marksCtx.lineTo(item.sx, item.gy); marksCtx.stroke();
          }
          drawPin(item.sx, item.sy, p.resourceType, isSel ? pal.seal : placeColor(p), isSel);
          if (isSel || LANDMARK_NAMES.has(p.id) || camCur.dist < 5.5) {
            label(p.name, item.sx, item.sy - (isSel ? 17 : 13), isSel ? 13 : 11.5, isSel ? pal.seal : null, isSel);
          }
          hitTargets.push({ x: item.sx, y: item.sy, r: mobile ? 20 : (isSel ? 15 : 11), kind: 'place', data: p });
        }
      } else {
        const playC = c.items.filter(x => x.p.resourceType === 'play').length;
        const ringCol = playC >= c.items.length - playC ? pal.nature : pal.food;
        const r = c.items.length >= 15 ? 16 : c.items.length >= 6 ? 14 : 12;
        marksCtx.save();
        marksCtx.beginPath(); marksCtx.arc(c.sx, c.sy, r, 0, Math.PI * 2);
        marksCtx.fillStyle = st.night ? 'rgba(26,31,28,0.92)' : 'rgba(250,248,243,0.95)';
        marksCtx.fill();
        marksCtx.lineWidth = 2.4; marksCtx.strokeStyle = ringCol; marksCtx.stroke();
        marksCtx.fillStyle = st.night ? '#f3efe6' : '#292e2a';
        marksCtx.font = '700 11.5px Inter, sans-serif';
        marksCtx.textAlign = 'center'; marksCtx.textBaseline = 'middle';
        marksCtx.fillText(String(c.items.length), c.sx, c.sy + 0.5);
        marksCtx.restore();
        const lm = c.items.find(x => LANDMARK_NAMES.has(x.p.id));
        if (lm && camCur.dist < 26) label(lm.p.name, c.sx, c.sy - r - 9, 11.5);
        hitTargets.push({ x: c.sx, y: c.sy, r: r + (mobile ? 8 : 4), kind: 'cluster', data: c.items.map(x => x.p) });
      }
    });
  }

  // ===== Full Desktop + Multi-Touch Mobile Interaction (1-finger Pan, 2-finger Pinch + Twist + Tilt) =====
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointers = new Map();
  let dragMode = null, downX = 0, downY = 0, lastX = 0, lastY = 0, moved = false;
  let prevPinchDist = 0, prevPinchAng = 0, prevPinchMidY = 0;

  marksCanvas.addEventListener('contextmenu', e => e.preventDefault());

  marksCanvas.addEventListener('pointerdown', e => {
    flyAnim = null;
    marksCanvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1) {
      downX = lastX = e.clientX; downY = lastY = e.clientY;
      moved = false;
      dragMode = (e.button === 2 || e.shiftKey) ? 'orbit' : 'pan';
      marksCanvas.classList.add('dragging');
    } else if (pointers.size === 2) {
      moved = true;
      dragMode = 'pinch';
      const [p1, p2] = [...pointers.values()];
      prevPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      prevPinchAng = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      prevPinchMidY = (p1.y + p2.y) * 0.5;
    }
  });

  marksCanvas.addEventListener('pointermove', e => {
    const rect = container.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;

    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointers.size === 2 && dragMode === 'pinch') {
      const [p1, p2] = [...pointers.values()];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const midY = (p1.y + p2.y) * 0.5;

      if (prevPinchDist > 12 && dist > 12) {
        camDst.dist = Math.max(1.25, Math.min(132, camDst.dist * (prevPinchDist / dist)));
      }
      let dAng = ang - prevPinchAng;
      if (dAng > Math.PI) dAng -= Math.PI * 2;
      if (dAng < -Math.PI) dAng += Math.PI * 2;
      camDst.yaw += dAng * 0.9;
      camDst.pitch = Math.max(0.28, Math.min(1.48, camDst.pitch + (midY - prevPinchMidY) * 0.005));

      prevPinchDist = dist;
      prevPinchAng = ang;
      prevPinchMidY = midY;
      tipEl.hidden = true;
      return;
    }

    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;

    if (dragMode && pointers.size === 1) {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) moved = true;
      if (dragMode === 'orbit') {
        camDst.yaw -= dx * 0.0065;
        camDst.pitch = Math.max(0.28, Math.min(1.48, camDst.pitch + dy * 0.006));
      } else {
        const s = camCur.dist * 0.00145, cosY = Math.cos(camCur.yaw), sinY = Math.sin(camCur.yaw);
        camDst.x = Math.max(-85, Math.min(115, camDst.x + (-cosY * dx - sinY * dy) * s));
        camDst.z = Math.max(-92, Math.min(58, camDst.z + (sinY * dx - cosY * dy) * s));
      }
      tipEl.hidden = true;
      return;
    }

    // Desktop hover tooltip only
    if (e.pointerType === 'mouse') {
      const hit = findHit(cx, cy);
      marksCanvas.classList.toggle('pointing', !!hit);
      if (hit) {
        if (hit.kind === 'place') tipEl.innerHTML = `<b>${esc(hit.data.name)}</b><small>${esc(hit.data.area)} · ${esc(hit.data.standardCategory || hit.data.tag)}</small>`;
        else if (hit.kind === 'cluster') tipEl.innerHTML = `<b>${hit.data.length} 处地点聚合</b><small>点击放大展开</small>`;
        else tipEl.innerHTML = `<b>烟火热力格 · ${hit.data.items.length} 处</b><small>点击查看全部点位</small>`;
        tipEl.style.left = `${Math.min(rect.width - 230, cx + 14)}px`;
        tipEl.style.top = `${Math.max(12, cy - 12)}px`;
        tipEl.hidden = false;
      } else {
        tipEl.hidden = true;
      }
    }
  });

  function onPointerEnd(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      const wasDrag = moved;
      dragMode = null;
      marksCanvas.classList.remove('dragging');
      if (!wasDrag) {
        const rect = container.getBoundingClientRect();
        handleClick(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
      }
    } else if (pointers.size === 1) {
      const [rem] = [...pointers.values()];
      lastX = rem.x; lastY = rem.y;
      dragMode = 'pan';
    }
  }
  marksCanvas.addEventListener('pointerup', onPointerEnd);
  marksCanvas.addEventListener('pointercancel', onPointerEnd);

  marksCanvas.addEventListener('wheel', e => {
    e.preventDefault();
    flyAnim = null;
    camDst.dist = Math.max(1.25, Math.min(132, camDst.dist * Math.exp(e.deltaY * 0.0011)));
  }, { passive: false });

  function findHit(cx, cy) {
    let best = null, bestD = Infinity;
    for (let i = hitTargets.length - 1; i >= 0; i--) {
      const t = hitTargets[i], d = Math.hypot(cx - t.x, cy - t.y);
      if (d <= t.r && d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  function handleClick(cx, cy, w, h) {
    if (st.mode === 'hex' && hexHitMeshes.length) {
      ndc.x = (cx / w) * 2 - 1;
      ndc.y = -(cy / h) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(hexHitMeshes, false);
      if (hits.length) {
        const cell = hits[0].object.userData.hexCell;
        showHexPopover(cell);
        flyTo({ x: cell.x, z: cell.z, dist: Math.min(camDst.dist, 7.2) }, 750);
        return;
      }
    }
    const hit = findHit(cx, cy);
    if (!hit) return;
    if (hit.kind === 'cluster') {
      const arr = hit.data;
      flyTo({
        x: arr.reduce((s, p) => s + p._wx, 0) / arr.length,
        z: arr.reduce((s, p) => s + p._wz, 0) / arr.length,
        dist: Math.max(2.2, camCur.dist * 0.44)
      }, 750);
    } else if (hit.kind === 'hex') {
      showHexPopover(hit.data);
      flyTo({ x: hit.data.x, z: hit.data.z, dist: Math.min(camDst.dist, 7.2) }, 750);
    } else if (hit.kind === 'place') {
      st.selectedId = hit.data.id;
      onSelectPlace(hit.data.id, true);
    }
  }

  container.addEventListener('click', e => {
    const mBtn = e.target.closest('[data-m3d]');
    if (mBtn) { setMode(mBtn.dataset.m3d); return; }

    const pBtn = e.target.closest('[data-p3d]');
    if (pBtn) {
      const preset = XUZHOU_PRESETS.find(x => x.id === pBtn.dataset.p3d);
      if (preset) {
        st.presetId = preset.id;
        container.querySelectorAll('[data-p3d]').forEach(b => b.classList.toggle('active', b.dataset.p3d === preset.id));
        flyTo(preset.cam, 1000);
      }
      return;
    }

    const actBtn = e.target.closest('[data-act]');
    if (actBtn) {
      const act = actBtn.dataset.act;
      if (act === 'north') flyTo({ yaw: 0 }, 600);
      else if (act === 'tilt') flyTo({ pitch: camDst.pitch > 1.05 ? 0.54 : 1.36 }, 650);
      else if (act === 'orbit') { st.autoOrbit = !st.autoOrbit; actBtn.classList.toggle('active', st.autoOrbit); }
      else if (act === 'exag') {
        const steps = [1.5, 3.0, 4.5];
        st.exag = steps[(steps.indexOf(st.exag) + 1) % steps.length];
        actBtn.textContent = `山势${st.exag}×`;
        terrainGroup.scale.y = st.exag;
        rebuildRoadsAndDistricts();
        populateBuildingsAndTrees(st.night);
        rebuildLandmarks();
        if (st.mode === 'hex') rebuildHex();
        rebuildLinks();
        rebuildRoutes();
      }
      return;
    }

    if (e.target.closest('[data-sub="peak"]') && peakHex) {
      showHexPopover(peakHex);
      flyTo({ x: peakHex.x, z: peakHex.z, dist: 5.4, yaw: 0.30, pitch: 0.54 }, 900);
      return;
    }
    const radBtn = e.target.closest('[data-rad]');
    if (radBtn) { st.linkRadiusKm = parseFloat(radBtn.dataset.rad); rebuildLinks(); return; }

    const eraBtn = e.target.closest('[data-era-idx]');
    if (eraBtn) {
      st.eraIndex = parseInt(eraBtn.dataset.eraIdx, 10);
      const era = ERAS[st.eraIndex];
      if (era) onSelectEra(era.id);
      renderSubbar();
      return;
    }

    if (e.target.closest('.xz3d-pop-close')) { hexPopEl.hidden = true; st.selectedHexKey = null; rebuildHex(); return; }
    const pickBtn = e.target.closest('[data-pick-place]');
    if (pickBtn) {
      hexPopEl.hidden = true;
      st.selectedId = pickBtn.dataset.pickPlace;
      setMode('link');
      return;
    }
  });

  // ===== ResizeObserver + Render Loop =====
  function syncSize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', () => { if (st.active) syncSize(); });
  if (window.ResizeObserver) {
    new ResizeObserver(() => { if (st.active) syncSize(); }).observe(container);
  }

  let rafId = 0, lastT = performance.now();
  function tick(now) {
    if (!st.active) { rafId = 0; return; }
    rafId = requestAnimationFrame(tick);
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
      if (st.autoOrbit && !dragMode) camDst.yaw += dt * 0.14;
      const damp = 1 - Math.exp(-9.5 * dt);
      camCur.x += (camDst.x - camCur.x) * damp;
      camCur.z += (camDst.z - camCur.z) * damp;
      camCur.dist += (camDst.dist - camCur.dist) * damp;
      camCur.yaw += (camDst.yaw - camCur.yaw) * damp;
      camCur.pitch += (camDst.pitch - camCur.pitch) * damp;
    }

    const hDist = camCur.dist * Math.cos(camCur.pitch);
    camera.position.set(
      camCur.x + hDist * Math.sin(camCur.yaw),
      Math.max(0.25, camCur.dist * Math.sin(camCur.pitch)),
      camCur.z + hDist * Math.cos(camCur.yaw)
    );
    camera.lookAt(camCur.x, 0.05, camCur.z);
    camera.updateMatrixWorld();

    const sec = now * 0.001;
    for (let i = 0; i < linkPulses.length; i++) {
      linkPulses[i].curve.getPoint((sec * linkPulses[i].speed + linkPulses[i].offset) % 1, linkPulses[i].mesh.position);
    }
    for (let i = 0; i < routePulses.length; i++) {
      routePulses[i].curve.getPoint((sec * routePulses[i].speed + routePulses[i].offset) % 1, routePulses[i].mesh.position);
    }

    // Zoom-responsive visual decluttering:
    // - District borders fade in smoothly only at wider urban/county zoom (clean close-up lakes & hills!)
    // - Inter-county highways whisper up close and emerge cleanly at regional scale
    // - Downtown minor street grid fades out cleanly at wide county scale
    const dFade = Math.max(0, Math.min(1, (camCur.dist - 16) / 18));
    districtLineMat.opacity = dFade * (st.night ? 0.42 : 0.46);
    districtsGroup.visible = dFade > 0.01;

    const hwFade = Math.max(0, Math.min(1, (camCur.dist - 12) / 18));
    highwayRoadMat.opacity = hwFade * (st.night ? 0.46 : 0.44);
    if (highwayMesh) highwayMesh.visible = hwFade > 0.01;

    const minFade = Math.max(0, Math.min(1, (30 - camCur.dist) / 14));
    minorRoadMat.opacity = minFade * (st.night ? 0.22 : 0.24);
    if (minorRoadLines) minorRoadLines.visible = minFade > 0.01;

    if (compassSvg) compassSvg.style.transform = `rotate(${(camCur.yaw * 180 / Math.PI).toFixed(1)}deg)`;
    renderer.render(scene, camera);
    drawOverlay();
  }

  terrainGroup.scale.y = st.exag;
  applyTheme(false);

  return {
    setActive(on) {
      st.active = !!on;
      container.hidden = !st.active;
      if (st.active) {
        syncSize();
        lastT = performance.now();
        if (!rafId) rafId = requestAnimationFrame(tick);
      }
    },
    setNight(on) { applyTheme(on); },
    setMode(m) { setMode(m); },
    setEraIndex(i) { st.eraIndex = i; renderSubbar(); },
    zoomIn() { flyAnim = null; camDst.dist = Math.max(1.25, camDst.dist * 0.72); },
    zoomOut() { flyAnim = null; camDst.dist = Math.min(132, camDst.dist * 1.38); },
    syncItems(items, viewFilter, selectedId) {
      st.items = items || ALL_PLACES;
      st.viewFilter = viewFilter || 'all';
      st.selectedId = selectedId || null;
      if (st.mode === 'hex') rebuildHex();
      rebuildLinks();
    },
    focusPlace(p, openLinkMode = false) {
      if (!p) return;
      st.selectedId = p.id;
      if (openLinkMode) setMode('link');
      else {
        rebuildLinks();
        flyTo({ x: p._wx, z: p._wz, dist: 3.3, pitch: 0.54 }, 850);
      }
    },
    setRoute(points, color, badges = []) {
      st.routePoints = points || [];
      st.routeColor = color || '#a6422c';
      st.routeBadges = badges;
      rebuildRoutes();
      rebuildLinks();
    },
    clearRoute() {
      st.routePoints = [];
      st.routeBadges = [];
      clearGroup(routeGroup);
      routePulses = [];
    },
    fitItems(items) {
      if (!items || !items.length) { flyTo(XUZHOU_PRESETS[1].cam, 900); return; }
      if (items.length === 1) {
        flyTo({ x: items[0]._wx, z: items[0]._wz, dist: 3.4, pitch: 0.54 }, 850);
        return;
      }
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      items.forEach(p => {
        if (p._wx < minX) minX = p._wx; if (p._wx > maxX) maxX = p._wx;
        if (p._wz < minZ) minZ = p._wz; if (p._wz > maxZ) maxZ = p._wz;
      });
      const span = Math.max(2.2, Math.hypot(maxX - minX, maxZ - minZ));
      const dist = Math.max(3.4, Math.min(92, span * 1.15));
      flyTo({ x: (minX + maxX) * 0.5, z: (minZ + maxZ) * 0.5, dist, pitch: dist > 35 ? 0.86 : 0.62 }, 950);
    }
  };
};
})();
