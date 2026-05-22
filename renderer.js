import * as THREE from 'three';

const TOTAL_SWORDS = 170;
const BASE_SWORDS = 100;

let scene, camera, renderer, instancedMesh;
const dummy = new THREE.Object3D();
const swordsData = [];
let screenBounds = { x: 5, y: 3 };

// Reusable temp objects
const _force = new THREE.Vector3();
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _targetQuat = new THREE.Quaternion();
const _lookTarget = new THREE.Vector3();
const _spherePoint = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _ringPoint = new THREE.Vector3();
const _color = new THREE.Color();
const _white = new THREE.Color(1, 1, 1);

// Pre-computed data
const fibPoints = [];
const giantSwordPoints = [];

// Prayer ring layout: 7 rings, total 170 swords
const PRAYER_RINGS = [
  { radius: 0.50, count: 6,  startIdx: 0   },
  { radius: 1.15, count: 12, startIdx: 6   },
  { radius: 1.80, count: 19, startIdx: 18  },
  { radius: 2.45, count: 26, startIdx: 37  },
  { radius: 3.10, count: 33, startIdx: 63  },
  { radius: 3.75, count: 40, startIdx: 96  },
  { radius: 4.40, count: 34, startIdx: 136 },
];
const RING_APPEAR_DELAY = 0.8;
const RING_EXPAND_TIME = 0.5;

// Ribbon path
const ribbonPath = [];
const RIBBON_PATH_MAX = 250;
const RIBBON_ROW_GAP = 6;
const RIBBON_COLS = 3;
const RIBBON_COL_WIDTH = 0.35;
let lastWasRibbon = false;

// Rainbow mode
let rainbowActive = false;

// Prayer state
let prayerStartTime = -1;
let prayerActive = false;

// Heart random formation state
let heartFormIdx = 0;
let heartLastSwitch = 0;
const HEART_SWITCH_INTERVAL = 5;
const NUM_HEART_FORMATIONS = 5;

// ============================================================
//  DETAILED 3D SWORD GEOMETRY — ICE CRYSTAL FANTASY BLADE
//  Procedural BufferGeometry: diamond blade, ornate wings,
//  central gem, wrapped grip, pommel crystal.
// ============================================================
function createSmallSwordGeometry() {
  const P = [], C = [], I = []; // positions, colors, indices
  let vo = 0;

  // ---- BLADE: diamond cross-section, 30 rings ----
  const BSEGS = 30, BVR = 8;
  const bRings = [];
  for (let s = 0; s < BSEGS; s++) {
    const t = s / (BSEGS - 1);
    const y = -t * 1.50;
    // Blade shape: constant-width rectangle + smooth tip taper (top 12%)
    const tipZone = 0.12;
    const tN = Math.min(1, t / tipZone);
    const ease = tN * tN * (3 - 2 * tN); // smoothstep for rounded tip
    const hw = ease * 0.065;              // half-width: 0 at tip → 0.065 constant
    const rh = 0.008 + ease * 0.052;     // ridge height: thin point → full thickness
    const rs = vo;
    bRings.push(rs);
    const off = [
      [0, rh*1.18], [hw*0.42, rh*0.52], [hw, 0], [hw*0.42, -rh*0.52],
      [0, -rh*1.18], [-hw*0.42, -rh*0.52], [-hw, 0], [-hw*0.42, rh*0.52],
    ];
    for (let v = 0; v < BVR; v++) {
      P.push(off[v][0], y, off[v][1]);
      const tip = 1 - t;
      const isR = v===0||v===4, isE = v===2||v===6;
      if (isR) C.push(0.55+tip*0.40, 0.82+tip*0.16, 1.0);
      else if (isE) C.push(0.40+tip*0.50, 0.68+tip*0.28, 0.98);
      else C.push(0.18+tip*0.50, 0.42+tip*0.40, 0.86+tip*0.12);
      vo++;
    }
    if (s > 0) {
      const pv = bRings[s-1];
      for (let v = 0; v < BVR; v++) {
        const v2 = (v+1)%BVR;
        I.push(pv+v, rs+v, pv+v2, pv+v2, rs+v, rs+v2);
      }
    }
  }
  P.push(0, 0, 0); C.push(0.95, 0.98, 1.0);
  const tipC = vo++;
  for (let v = 0; v < BVR; v++) I.push(tipC, bRings[0]+v, bRings[0]+(v+1)%BVR);

  // ---- CROSS-GUARD WINGS (parametric curved surfaces) ----
  function addWing(side, span, yC, sweep, thick, segs, bc) {
    const wr = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = side * span * Math.pow(t, 0.58);
      const y = yC + sweep * Math.sin(t * Math.PI * 0.8);
      const th = thick * Math.pow(1-t, 1.5);
      const rs = vo;
      wr.push(rs);
      P.push(x, y+th, 0, x, y, th*0.65, x, y-th, 0, x, y, -th*0.65);
      const g = Math.pow(t, 0.35);
      for (let v = 0; v < 4; v++) C.push(bc[0]+g*0.18, bc[1]+g*0.22, bc[2]+g*0.10);
      vo += 4;
      if (i > 0) {
        const pv = wr[i-1];
        for (let v = 0; v < 4; v++) {
          const v2 = (v+1)%4;
          I.push(pv+v, rs+v, pv+v2, pv+v2, rs+v, rs+v2);
        }
      }
    }
    const last = wr[wr.length-1];
    P.push(side * span * 1.05, yC + sweep * 0.55, 0);
    C.push(0.50, 0.85, 1.0);
    const tipV = vo++;
    for (let v = 0; v < 4; v++) I.push(tipV, last+v, last+(v+1)%4);
  }
  addWing(+1, 0.50, -1.555, 0.18, 0.055, 14, [0.48, 0.62, 0.86]);
  addWing(-1, 0.50, -1.555, 0.18, 0.055, 14, [0.48, 0.62, 0.86]);
  addWing(+1, 0.32, -1.62, 0.08, 0.035, 10, [0.42, 0.58, 0.82]);
  addWing(-1, 0.32, -1.62, 0.08, 0.035, 10, [0.42, 0.58, 0.82]);
  addWing(+1, 0.20, -1.50, 0.12, 0.025, 8, [0.52, 0.68, 0.90]);
  addWing(-1, 0.20, -1.50, 0.12, 0.025, 8, [0.52, 0.68, 0.90]);

  // ---- CENTRAL GEM (octahedron) ----
  const gR = 0.050, gY = -1.57, gs = vo;
  [[0,gY+gR,0],[0,gY-gR,0],[gR,gY,0],[-gR,gY,0],[0,gY,gR],[0,gY,-gR]].forEach(v => {
    P.push(v[0],v[1],v[2]); C.push(0.25, 0.90, 1.0); vo++;
  });
  I.push(gs,gs+4,gs+2, gs,gs+3,gs+4, gs,gs+5,gs+3, gs,gs+2,gs+5);
  I.push(gs+1,gs+2,gs+4, gs+1,gs+4,gs+3, gs+1,gs+3,gs+5, gs+1,gs+5,gs+2);

  // ---- GUARD COLLAR (ring connecting wings to blade) ----
  const GS = 12, gRad = 0.080, gRings = [];
  for (let r = 0; r < 3; r++) {
    const y = -1.53 - r * 0.04, rad = gRad - r * 0.006, rs = vo;
    gRings.push(rs);
    for (let v = 0; v < GS; v++) {
      const a = (v/GS)*Math.PI*2;
      P.push(Math.cos(a)*rad, y, Math.sin(a)*rad);
      C.push(0.35+r*0.04, 0.52+r*0.04, 0.78+r*0.03); vo++;
    }
    if (r > 0) {
      const pv = gRings[r-1];
      for (let v = 0; v < GS; v++) {
        const v2 = (v+1)%GS;
        I.push(pv+v, rs+v, pv+v2, pv+v2, rs+v, rs+v2);
      }
    }
  }

  // ---- GRIP (octagonal, wrap-textured) ----
  const GRSEGS = 12, GRSIDES = 8, grRings = [];
  for (let s = 0; s <= GRSEGS; s++) {
    const t = s/GRSEGS, y = -1.65-t*0.32, r = 0.032-t*0.006, rs = vo;
    grRings.push(rs);
    for (let v = 0; v < GRSIDES; v++) {
      const a = (v/GRSIDES)*Math.PI*2;
      P.push(Math.cos(a)*r, y, Math.sin(a)*r);
      const w = Math.sin(t*Math.PI*7)*0.025;
      C.push(0.05+w, 0.09+w, 0.22+w); vo++;
    }
    if (s > 0) {
      const pv = grRings[s-1];
      for (let v = 0; v < GRSIDES; v++) {
        const v2 = (v+1)%GRSIDES;
        I.push(pv+v, rs+v, pv+v2, pv+v2, rs+v, rs+v2);
      }
    }
  }

  // ---- POMMEL (sphere + crystal spike) ----
  const pY = -2.00, pR = 0.048, PSIDES = 8;
  const pTop = vo; P.push(0, pY+pR*0.7, 0); C.push(0.55,0.72,0.92); vo++;
  const pBot = vo; P.push(0, pY-pR*0.7, 0); C.push(0.55,0.72,0.92); vo++;
  const pRing = vo;
  for (let v = 0; v < PSIDES; v++) {
    const a = (v/PSIDES)*Math.PI*2;
    P.push(Math.cos(a)*pR, pY, Math.sin(a)*pR); C.push(0.50,0.68,0.88); vo++;
  }
  for (let v = 0; v < PSIDES; v++) {
    const v2 = (v+1)%PSIDES;
    I.push(pTop, pRing+v, pRing+v2, pBot, pRing+v2, pRing+v);
  }
  const SSIDES = 6, sR = 0.020, sBY = pY-pR*0.7, sBs = vo;
  for (let v = 0; v < SSIDES; v++) {
    const a = (v/SSIDES)*Math.PI*2;
    P.push(Math.cos(a)*sR, sBY, Math.sin(a)*sR); C.push(0.38,0.78,1.0); vo++;
  }
  P.push(0, -2.18, 0); C.push(0.55, 0.92, 1.0);
  const sTip = vo++;
  for (let v = 0; v < SSIDES; v++) I.push(sBs+v, sTip, sBs+(v+1)%SSIDES);

  // ---- ASSEMBLE ----
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(C), 3));
  geo.setIndex(I);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  geo.translate(0, -(bb.max.y+bb.min.y)/2, -(bb.max.z+bb.min.z)/2);
  geo.rotateX(Math.PI / 2);
  geo.scale(0.35, 0.35, 0.35);
  return geo;
}

// Pre-compute Fibonacci sphere
function precomputeFibSphere() {
  for (let i = 0; i < BASE_SWORDS; i++) {
    const phi = Math.acos(1 - 2 * (i + 0.5) / BASE_SWORDS);
    const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5);
    fibPoints.push(new THREE.Vector3(
      Math.cos(theta) * Math.sin(phi), Math.cos(phi), Math.sin(theta) * Math.sin(phi)
    ));
  }
}

// ============================================================
//  GIANT SWORD SILHOUETTE (100 swords forming one big sword shape)
// ============================================================
function precomputeGiantSword() {
  // Blade: 68 swords in a tapered column (tip at y=3.5, guard at y≈-0.3)
  let count = 0, rowIdx = 0;
  while (count < 68) {
    const t = rowIdx / 28;
    const y = 3.5 - t * 3.8;
    const halfW = 0.02 + t * 0.14;
    let numCols;
    if (t < 0.12) numCols = 1;
    else if (t < 0.35) numCols = 2;
    else numCols = 3;
    for (let c = 0; c < numCols && count < 68; c++) {
      let x;
      if (numCols === 1) x = 0;
      else if (numCols === 2) x = (c - 0.5) * halfW * 1.6;
      else x = (c - 1) * halfW;
      giantSwordPoints.push(new THREE.Vector3(x, y, 0));
      count++;
    }
    rowIdx++;
  }
  // Cross-guard: 17 swords — wide curved wings
  const guardY = -0.5;
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const x = (t - 0.5) * 2.2;
    const wingCurve = Math.pow(Math.abs(t - 0.5) * 2, 1.5) * 0.5;
    giantSwordPoints.push(new THREE.Vector3(x, guardY + wingCurve, 0));
  }
  // Hilt: 10 swords — narrow column
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const y = -0.8 - t * 1.1;
    const x = (i % 2 === 0) ? -0.06 : 0.06;
    giantSwordPoints.push(new THREE.Vector3(x, y, 0));
  }
  // Pommel: 5 swords — diamond crystal
  giantSwordPoints.push(new THREE.Vector3(0, -2.1, 0));
  giantSwordPoints.push(new THREE.Vector3(-0.18, -2.2, 0));
  giantSwordPoints.push(new THREE.Vector3(0.18, -2.2, 0));
  giantSwordPoints.push(new THREE.Vector3(-0.10, -2.35, 0));
  giantSwordPoints.push(new THREE.Vector3(0.10, -2.35, 0));
  // Total: 68 + 17 + 10 + 5 = 100
}

// ============================================================
//  INIT
// ============================================================
export function initRenderer(canvasElement) {
  const w = window.innerWidth, h = window.innerHeight;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
  camera.position.z = 15;
  updateScreenBounds();

  renderer = new THREE.WebGLRenderer({ canvas: canvasElement, alpha: false, antialias: true });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  // 6-point lighting for rich metallic ice-blue response
  scene.add(new THREE.AmbientLight(0x4466aa, 1.8));
  const kl = new THREE.DirectionalLight(0xaaccff, 3.0); kl.position.set(3, 6, 10); scene.add(kl);
  const fl = new THREE.DirectionalLight(0x6699cc, 1.3); fl.position.set(-6, 2, 5); scene.add(fl);
  const rl = new THREE.DirectionalLight(0x88bbff, 2.0); rl.position.set(-2, -4, -8); scene.add(rl);
  const tl = new THREE.DirectionalLight(0x88aadd, 0.8); tl.position.set(0, 10, 0); scene.add(tl);
  const pl = new THREE.PointLight(0x4488ff, 2.0, 30); pl.position.set(0, 0, 8); scene.add(pl);

  // Procedural environment map — icy blue reflections for metallic surfaces
  {
    const pmg = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.BoxGeometry(30,30,30),
      new THREE.MeshBasicMaterial({ color: 0x0a1828, side: THREE.BackSide })));
    [[0x5588cc,2.5,6,5,6],[0x88bbff,2.0,-5,4,-6],[0x335599,1.5,0,-5,8]].forEach(([c,r,x,y,z]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r), new THREE.MeshBasicMaterial({color:c}));
      m.position.set(x,y,z); es.add(m);
    });
    scene.environment = pmg.fromScene(es).texture;
    pmg.dispose();
  }

  const swordGeo = createSmallSwordGeometry();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, emissive: 0x1155aa, emissiveIntensity: 0.50,
    metalness: 0.80, roughness: 0.15, envMapIntensity: 1.2,
  });
  instancedMesh = new THREE.InstancedMesh(swordGeo, material, TOTAL_SWORDS);
  instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  instancedMesh.instanceColor = new THREE.InstancedBufferAttribute(
    new Float32Array(TOTAL_SWORDS * 3).fill(1), 3
  );
  scene.add(instancedMesh);

  precomputeFibSphere();
  precomputeGiantSword();

  for (let i = 0; i < TOTAL_SWORDS; i++) {
    const angle = (i / TOTAL_SWORDS) * Math.PI * 2;
    const radius = 2 + Math.random() * 4;
    const pos = new THREE.Vector3(
      Math.cos(angle) * radius + (Math.random() - 0.5) * 2,
      Math.sin(angle) * radius + (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 6
    );
    swordsData.push({
      basePosition: pos.clone(), position: pos.clone(),
      velocity: new THREE.Vector3(), target: new THREE.Vector3(),
      smoothDir: new THREE.Vector3(0, 0, 1), quaternion: new THREE.Quaternion(),
    });
  }

  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = BASE_SWORDS; i < TOTAL_SWORDS; i++) instancedMesh.setMatrixAt(i, zeroMat);
  instancedMesh.instanceMatrix.needsUpdate = true;

  window.addEventListener('resize', () => {
    const nw = window.innerWidth, nh = window.innerHeight;
    camera.aspect = nw / nh; camera.updateProjectionMatrix();
    renderer.setSize(nw, nh); updateScreenBounds();
  });
}

function updateScreenBounds() {
  const vFOV = THREE.MathUtils.degToRad(camera.fov);
  const halfH = Math.tan(vFOV / 2) * camera.position.z;
  screenBounds = { x: halfH * camera.aspect, y: halfH };
}

export function screenToWorld(x, y, zDepth = 0) {
  const ndcX = -((x * 2) - 1), ndcY = -((y * 2) - 1);
  const vec = new THREE.Vector3(ndcX, ndcY, 0).unproject(camera);
  const dir = vec.sub(camera.position).normalize();
  const dist = (zDepth - camera.position.z) / dir.z;
  return camera.position.clone().add(dir.multiplyScalar(dist));
}

// ============================================================
//  HEART RANDOM FORMATIONS
// ============================================================
function heartFormation(i, time, formIdx) {
  const t = i / BASE_SWORDS;
  let x = 0, y = 0, z = 0;
  switch (formIdx) {
    case 0: { // DNA Double Helix
      const strand = (i % 2 === 0) ? 0 : Math.PI;
      const ha = t * Math.PI * 6 + time * 1.5;
      x = Math.cos(ha + strand) * 1.5; y = (t - 0.5) * 8; z = Math.sin(ha + strand) * 1.5;
      break;
    }
    case 1: { // Pentagram Star
      const ray = i % 5, posInRay = Math.floor(i / 5);
      const sa = (ray / 5) * Math.PI * 2 - Math.PI / 2 + time * 0.3;
      const sr = 0.2 + posInRay * 0.25;
      x = Math.cos(sa) * sr; y = Math.sin(sa) * sr; z = Math.sin(time + posInRay * 0.3) * 0.5;
      break;
    }
    case 2: { // Galaxy Spiral
      const ga = t * Math.PI * 6 + time * 0.4;
      const gr = 0.2 + t * 4;
      x = Math.cos(ga) * gr; y = Math.sin(ga) * gr; z = Math.sin(t * Math.PI * 4 + time) * 1.2;
      break;
    }
    case 3: { // Wave Grid 10x10
      const row = Math.floor(i / 10), col = i % 10;
      x = (col - 4.5) * 0.7; z = (row - 4.5) * 0.7;
      y = Math.sin(x * 2 + time * 2) * Math.cos(z * 2 + time * 1.5) * 1.5;
      break;
    }
    case 4: { // Phoenix Wings
      const wing = i < 50 ? -1 : 1;
      const wi = i < 50 ? i : i - 50;
      const wt = wi / 50;
      const wa = wt * Math.PI * 0.8;
      const wr = 0.5 + wt * 3.5;
      x = Math.cos(wa) * wr * wing;
      y = Math.sin(wa) * wr * 0.6 + Math.sin(time * 2 + wt * 3) * 0.3;
      z = Math.sin(wt * Math.PI) * 1.5;
      break;
    }
  }
  return { x, y, z };
}

// ============================================================
//  MAIN UPDATE LOOP
// ============================================================
export function updateSwords(gesture, handPos3D) {
  const time = performance.now() * 0.001;
  const isPrayer = (gesture === 'prayer' || gesture === 'double_fist_both');
  const swordCount = isPrayer ? TOTAL_SWORDS : BASE_SWORDS;

  // --- Ribbon path ---
  if (gesture === 'sword_finger') {
    const np = new THREE.Vector3(handPos3D.x, handPos3D.y, handPos3D.z);
    ribbonPath.unshift(np);
    if (ribbonPath.length > RIBBON_PATH_MAX) ribbonPath.pop();
    if (!lastWasRibbon) {
      for (let p = ribbonPath.length; p < RIBBON_PATH_MAX; p++) ribbonPath.push(np.clone());
    }
    lastWasRibbon = true;
  } else {
    lastWasRibbon = false;
    if (ribbonPath.length > 0) ribbonPath.length = 0;
  }

  // --- Prayer state ---
  if (isPrayer) {
    if (!prayerActive) { prayerStartTime = time; prayerActive = true; }
  } else {
    prayerActive = false;
  }

  // --- Rainbow colors ---
  if (gesture === 'seven') {
    for (let i = 0; i < BASE_SWORDS; i++) {
      _color.setHSL((i / BASE_SWORDS + time * 0.15) % 1, 0.85, 0.55);
      instancedMesh.setColorAt(i, _color);
    }
    instancedMesh.instanceColor.needsUpdate = true;
    rainbowActive = true;
  } else if (rainbowActive) {
    for (let i = 0; i < TOTAL_SWORDS; i++) instancedMesh.setColorAt(i, _white);
    instancedMesh.instanceColor.needsUpdate = true;
    rainbowActive = false;
  }

  // --- Heart formation switching ---
  if (gesture === 'heart') {
    if (time - heartLastSwitch > HEART_SWITCH_INTERVAL) {
      heartFormIdx = Math.floor(Math.random() * NUM_HEART_FORMATIONS);
      heartLastSwitch = time;
    }
  }

  // =============================================
  //  PER-SWORD UPDATE
  // =============================================
  for (let i = 0; i < swordCount; i++) {
    const sword = swordsData[i];
    let customLookAt = null;
    let forceDownward = false;
    let drag = 0.88, attraction = 0.06, rotSlerp = 0.08;
    let swordScale = 1;

    if (gesture === 'prayer' || gesture === 'double_fist_both') {
      // === PRAYER / DOUBLE-FIST CONCENTRIC RINGS ===
      const elapsed = time - prayerStartTime;
      let assigned = false;
      for (let ri = 0; ri < PRAYER_RINGS.length; ri++) {
        const ring = PRAYER_RINGS[ri];
        if (i >= ring.startIdx && i < ring.startIdx + ring.count) {
          const ringAge = elapsed - ri * RING_APPEAR_DELAY;
          if (ringAge < 0) {
            swordScale = 0;
            sword.target.set(0, 0, 0);
          } else {
            const expandProgress = Math.min(1, ringAge / RING_EXPAND_TIME);
            const currentR = ring.radius * expandProgress;
            const localIdx = i - ring.startIdx;
            const dir = (ri % 2 === 0) ? 1 : -1;
            const angle = (localIdx / ring.count) * Math.PI * 2 + time * 1.2 * dir;

            if (gesture === 'double_fist_both') {
              const tiltAxes = [_axisX, _axisY, _axisZ, _axisX, _axisY, _axisZ, _axisX];
              const tiltSpeed = 0.3 + ri * 0.08;
              _ringPoint.set(Math.cos(angle) * currentR, Math.sin(angle) * currentR, 0);
              _ringPoint.applyAxisAngle(tiltAxes[ri], time * tiltSpeed);
              _ringPoint.applyAxisAngle(_axisY, time * 0.15);
              sword.target.set(_ringPoint.x, _ringPoint.y, _ringPoint.z);
            } else {
              sword.target.set(Math.cos(angle) * currentR, Math.sin(angle) * currentR, 0);
            }
            customLookAt = new THREE.Vector3(
              sword.target.x * 1.5, sword.target.y * 1.5, sword.target.z * 1.5
            );
            swordScale = expandProgress;
          }
          assigned = true;
          break;
        }
      }
      if (!assigned) { swordScale = 0; sword.target.set(0, 0, -50); }
      drag = 0.55; attraction = 0.45; rotSlerp = 0.18;

    } else if (gesture === 'palm') {
      // === FLAT CONCENTRIC RINGS ===
      let r, li, rs;
      if (i < 20)      { r = 1.2; li = i;      rs = 20; }
      else if (i < 50) { r = 2.2; li = i - 20; rs = 30; }
      else             { r = 3.2; li = i - 50; rs = 50; }
      const a = (li / rs) * Math.PI * 2 + time * 1.2;
      sword.target.set(handPos3D.x + Math.cos(a) * r, handPos3D.y + Math.sin(a) * r, handPos3D.z);
      customLookAt = new THREE.Vector3(
        handPos3D.x + Math.cos(a) * (r + 2), handPos3D.y + Math.sin(a) * (r + 2), handPos3D.z
      );
      drag = 0.60; attraction = 0.40; rotSlerp = 0.18;

    } else if (gesture === 'palm_back') {
      // === 3D ARMILLARY SPHERE ===
      let r, li, rs, tiltAxis, tiltSpd, orbitSpd;
      if (i < 20)      { r = 1.5; li = i;      rs = 20; tiltAxis = _axisX; tiltSpd = 0.4; orbitSpd = 0.8; }
      else if (i < 50) { r = 2.5; li = i - 20; rs = 30; tiltAxis = _axisY; tiltSpd = 0.3; orbitSpd = 0.6; }
      else             { r = 3.5; li = i - 50; rs = 50; tiltAxis = _axisZ; tiltSpd = 0.5; orbitSpd = 0.5; }
      const a = (li / rs) * Math.PI * 2 + time * orbitSpd;
      _ringPoint.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      _ringPoint.applyAxisAngle(tiltAxis, time * tiltSpd);
      _ringPoint.applyAxisAngle(_axisY, time * 0.2);
      sword.target.set(handPos3D.x + _ringPoint.x, handPos3D.y + _ringPoint.y, handPos3D.z + _ringPoint.z);
      customLookAt = new THREE.Vector3(
        sword.target.x + _ringPoint.x * 0.5, sword.target.y + _ringPoint.y * 0.5, sword.target.z + _ringPoint.z * 0.5
      );
      drag = 0.55; attraction = 0.45; rotSlerp = 0.15;

    } else if (gesture === 'fist') {
      // === FIBONACCI SPHERE ===
      _spherePoint.copy(fibPoints[i]);
      _spherePoint.applyAxisAngle(_axisY, time * 0.4);
      _spherePoint.applyAxisAngle(_axisX, time * 0.15);
      _spherePoint.multiplyScalar(2.0);
      sword.target.set(handPos3D.x + _spherePoint.x, handPos3D.y + _spherePoint.y, handPos3D.z + _spherePoint.z);
      customLookAt = new THREE.Vector3(
        sword.target.x + _spherePoint.x * 0.5, sword.target.y + _spherePoint.y * 0.5, sword.target.z + _spherePoint.z * 0.5
      );
      drag = 0.55; attraction = 0.45; rotSlerp = 0.15;

    } else if (gesture === 'sword_finger') {
      // === RIBBON ===
      const row = Math.floor(i / RIBBON_COLS), col = i % RIBBON_COLS;
      const pIdx = Math.min(row * RIBBON_ROW_GAP, ribbonPath.length - 2);
      const nIdx = Math.min(pIdx + RIBBON_ROW_GAP, ribbonPath.length - 1);
      const p0 = ribbonPath[pIdx], p1 = ribbonPath[nIdx];
      _tangent.subVectors(p0, p1);
      if (_tangent.lengthSq() < 0.0001) _tangent.set(1, 0, 0);
      _tangent.normalize();
      _perp.set(-_tangent.y, _tangent.x, 0);
      if (_perp.lengthSq() < 0.0001) _perp.set(0, 1, 0);
      _perp.normalize();
      const stagger = (row % 2) * 0.5;
      const colOff = (col - (RIBBON_COLS - 1) / 2 + stagger) * RIBBON_COL_WIDTH;
      sword.target.copy(p0);
      sword.target.x += _perp.x * colOff;
      sword.target.y += _perp.y * colOff;
      customLookAt = new THREE.Vector3(
        sword.target.x + _tangent.x * 2, sword.target.y + _tangent.y * 2, sword.target.z + _tangent.z * 2
      );
      drag = 0.58; attraction = 0.42; rotSlerp = 0.20;

    } else if (gesture === 'six_sign') {
      // === GIANT SWORD SILHOUETTE (100 swords forming one big sword shape) ===
      const pt = giantSwordPoints[i];
      _ringPoint.copy(pt);
      _ringPoint.applyAxisAngle(_axisY, time * 0.5); // Slow axial rotation
      sword.target.set(
        handPos3D.x + _ringPoint.x,
        handPos3D.y + _ringPoint.y,
        handPos3D.z + _ringPoint.z
      );
      // All swords point upward along the giant sword's axis
      const tipDir = new THREE.Vector3(0, 1, 0);
      tipDir.applyAxisAngle(_axisY, time * 0.5);
      customLookAt = new THREE.Vector3(
        sword.target.x + tipDir.x * 2,
        sword.target.y + tipDir.y * 2,
        sword.target.z + tipDir.z * 2
      );
      drag = 0.50; attraction = 0.50; rotSlerp = 0.20;

    } else if (gesture === 'hurricane') {
      // === INVERTED TORNADO ===
      const t = i / BASE_SWORDS;
      sword.target.set(
        handPos3D.x + Math.cos(t * Math.PI * 8 + time * 5) * (0.5 + t * 2.5),
        handPos3D.y + (t - 0.5) * 6,
        handPos3D.z + Math.sin(t * Math.PI * 8 + time * 5) * (0.5 + t * 2.5)
      );
      forceDownward = true;
      drag = 0.72; attraction = 0.22; rotSlerp = 0.18;

    } else if (gesture === 'seven') {
      // === RAINBOW WAVE ===
      const phase = i * 0.18;
      sword.target.set(
        Math.sin(time * 0.7 + phase) * screenBounds.x * 0.8,
        Math.sin(time * 0.5 + phase * 1.3 + Math.PI / 3) * screenBounds.y * 0.8,
        Math.cos(time * 0.4 + phase * 0.8) * 3
      );
      attraction = 0.06; drag = 0.90; rotSlerp = 0.06;

    } else if (gesture === 'heart') {
      // === RANDOM FORMATIONS ===
      const fp = heartFormation(i, time, heartFormIdx);
      sword.target.set(fp.x, fp.y, fp.z);
      drag = 0.78; attraction = 0.12; rotSlerp = 0.08;

    } else {
      // === IDLE FLOAT ===
      const phase = i * 0.37;
      sword.target.set(
        sword.basePosition.x + Math.sin(time * 0.3 + phase) * 0.8,
        sword.basePosition.y + Math.cos(time * 0.25 + phase * 1.3) * 0.8,
        sword.basePosition.z + Math.sin(time * 0.2 + phase * 0.7) * 0.5
      );
      attraction = 0.03; drag = 0.92; rotSlerp = 0.04;
    }

    // ---- PHYSICS ----
    _force.subVectors(sword.target, sword.position).multiplyScalar(attraction);
    sword.velocity.add(_force);
    sword.velocity.multiplyScalar(drag);
    sword.position.add(sword.velocity);

    const bx = screenBounds.x - 1, by = screenBounds.y - 1;
    if (sword.position.x > bx)  sword.velocity.x -= (sword.position.x - bx) * 0.15;
    if (sword.position.x < -bx) sword.velocity.x -= (sword.position.x + bx) * 0.15;
    if (sword.position.y > by)  sword.velocity.y -= (sword.position.y - by) * 0.15;
    if (sword.position.y < -by) sword.velocity.y -= (sword.position.y + by) * 0.15;

    // ---- ORIENTATION ----
    dummy.position.copy(sword.position);
    dummy.scale.set(swordScale, swordScale, swordScale);

    if (forceDownward) {
      dummy.rotation.set(Math.PI / 2, time * 3 + i * 0.5, 0);
      _targetQuat.copy(dummy.quaternion);
    } else if (customLookAt) {
      dummy.lookAt(customLookAt);
      _targetQuat.copy(dummy.quaternion);
    } else {
      if (sword.velocity.lengthSq() > 0.002) {
        const vl = sword.velocity.length();
        sword.smoothDir.lerp(
          { x: sword.velocity.x / vl, y: sword.velocity.y / vl, z: sword.velocity.z / vl }, 0.06
        );
        sword.smoothDir.normalize();
      }
      _lookTarget.copy(sword.position).add(sword.smoothDir);
      dummy.lookAt(_lookTarget);
      _targetQuat.copy(dummy.quaternion);
    }

    sword.quaternion.slerp(_targetQuat, rotSlerp);
    dummy.quaternion.copy(sword.quaternion);
    dummy.updateMatrix();
    instancedMesh.setMatrixAt(i, dummy.matrix);
  }

  // Hide extra swords when not in prayer
  if (!isPrayer) {
    dummy.scale.set(0, 0, 0);
    dummy.position.set(0, 0, -50);
    dummy.updateMatrix();
    for (let i = BASE_SWORDS; i < TOTAL_SWORDS; i++) {
      instancedMesh.setMatrixAt(i, dummy.matrix);
    }
  }

  instancedMesh.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
}
