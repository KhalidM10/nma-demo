// The Invisible Network — one persistent WebGL universe.
// Scroll drives a single camera journey through six connected chapters.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LOGO, logoTo3D, logoHit, accentAxis, BBOX } from './emblem.js';

const V3 = THREE.Vector3;
const EM = 0x02cf91;
const EMB_SCALE = 0.66; // hero emblem scale
const Z = [0, -70, -140, -210, -280, -350];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(140,255,215,.85)');
  gr.addColorStop(0.45, 'rgba(0,204,145,.22)');
  gr.addColorStop(1, 'rgba(0,204,145,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createScene(canvas, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const DPR_MAX = Math.min(window.devicePixelRatio || 1, 1.75);
  let DPR = DPR_MAX;
  renderer.setPixelRatio(DPR);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060d15);
  scene.fog = new THREE.FogExp2(0x060d15, 0.024);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 500);
  scene.add(new THREE.HemisphereLight(0x8798a6, 0x02060a, 0.4));
  const key = new THREE.DirectionalLight(0xeaf0f2, 1.5); key.position.set(-6, 10, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(EM, 0.9); rim.position.set(8, -3, -10); scene.add(rim);
  const sigLight = new THREE.PointLight(EM, 14, 22, 2); scene.add(sigLight);

  const GLOW = glowTexture();
  const titanium = (c = 0x1a2d3c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.92, roughness: 0.32, envMapIntensity: 1.15 });
  const edgeMat = (o = 0.35, c = EM) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o });

  // ---------- layout ----------
  let ox = 0, oy = 0, dist = 1;
  const A = [0, 1, 2, 3, 4, 5].map(() => new V3());
  function layout() {
    const aspect = innerWidth / innerHeight;
    const wide = innerWidth >= 900 && aspect > 1.05;
    ox = wide ? 3.9 : 0; oy = wide ? 2.2 : 2.6;
    dist = aspect < 0.8 ? 1.75 : aspect < 1.2 ? 1.3 : 1;
    A[0].set(ox, oy, Z[0]); A[1].set(ox * 0.4, 0, Z[1]); A[2].set(-ox, oy * 0.5, Z[2]);
    A[3].set(ox, oy * 0.5, Z[3]); A[4].set(0, 0, Z[4]); A[5].set(0, -5, Z[5]);
  }
  layout();

  // ================= EMBLEM =================
  function toShape(pts, holes = []) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...logoTo3D(p))));
    holes.forEach(h => s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...logoTo3D(p))))));
    return s;
  }
  function makeEmblem() {
    const group = new THREE.Group();
    const extr = { depth: 0.6, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.022, bevelSegments: 2, curveSegments: 1 };
    const metal = titanium(0x1b3044);
    const accMat = new THREE.MeshStandardMaterial({ color: EM, emissive: EM, emissiveIntensity: 0.22, metalness: 0.35, roughness: 0.25 });
    const parts = [];
    const add = (pts, holes, mat, z = 0) => {
      const geo = new THREE.ExtrudeGeometry(toShape(pts, holes), extr);
      geo.computeBoundingBox(); const cen = new V3(); geo.boundingBox.getCenter(cen);
      geo.translate(-cen.x, -cen.y, -0.3);
      const m = new THREE.Mesh(geo, mat); m.position.set(cen.x, cen.y, z);
      m.userData.home = m.position.clone();
      m.userData.from = new V3(rnd(-7, 7), rnd(-6, 6), rnd(-10, 3));
      m.userData.rot = new V3(rnd(-1.4, 1.4), rnd(-1.4, 1.4), rnd(-1, 1));
      group.add(m); parts.push(m); return m;
    };
    LOGO.body.forEach(sh => add(sh.outer, sh.holes, metal));
    const accent = add(LOGO.accent[0].outer, LOGO.accent[0].holes, accMat, 0.12);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(accent.geometry), edgeMat(0.9, 0x9fffe0));
    accent.add(edges);
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xbfffe9, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    spark.scale.set(1.1, 1.1, 1); group.add(spark);
    const a0 = new V3(...logoTo3D(accentAxis(0.12)), 0.5), a1 = new V3(...logoTo3D(accentAxis(0.95)), 0.5);
    return { group, parts, spark, a0, a1, accMat };
  }
  function assembleEmblem(e, t, time) {
    e.parts.forEach((m, i) => {
      const k = sstep(i * 0.12, 0.62 + i * 0.12, t);
      m.position.lerpVectors(m.userData.from, m.userData.home, k);
      m.rotation.set(m.userData.rot.x * (1 - k), m.userData.rot.y * (1 - k), m.userData.rot.z * (1 - k));
    });
    const s = (time * 0.35) % 1;
    e.spark.position.lerpVectors(e.a0, e.a1, sstep(0, 1, s));
    e.spark.material.opacity = Math.sin(s * Math.PI) * sstep(0.7, 1, t);
  }

  const emblem = makeEmblem();
  emblem.group.scale.setScalar(EMB_SCALE);
  const g0 = new THREE.Group(); g0.add(emblem.group); scene.add(g0);

  // origin network trails: nodes around the emblem, lines that draw in during the intro
  const trailNodes = [];
  for (let i = 0; i < 70; i++) { const d = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-.5, .5)).normalize().multiplyScalar(rnd(4.5, 11)); trailNodes.push(d); }
  const trailPos = [];
  trailNodes.forEach((n, i) => {
    let best = null, bd = 1e9; trailNodes.forEach((m, j) => { if (j !== i) { const d = n.distanceTo(m); if (d < bd) { bd = d; best = m; } } });
    if (best) trailPos.push(n.x, n.y, n.z, best.x, best.y, best.z);
  });
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(trailPos, 3));
  const trails = new THREE.LineSegments(trailGeo, edgeMat(0.14)); g0.add(trails);

  // ================= 01 SIGNAL — fibre optics =================
  const g1 = new THREE.Group(); scene.add(g1);
  const fibers = [];
  // Light-transmission shader: dark glass cladding with a fresnel edge, and pulses of light
  // travelling along the core (tube uv.x runs the length of each fibre).
  const fiberTime = { value: 0 }, fiberGain = { value: 1 };
  const fiberMaterial = seedV => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: fiberTime, uGain: fiberGain, uSeed: { value: seedV }, uEm: { value: new THREE.Color(EM) }, uBg: { value: new THREE.Color(0x060d15) } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; uniform float uGain; uniform float uSeed; uniform vec3 uEm; uniform vec3 uBg;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD;
      void main(){
        float fres = pow(1.-abs(dot(vN, vV)), 2.2);
        float core = 1.-fres;
        float x = vUv.x*5. - uTime*(.22+.12*uSeed) + uSeed*7.;
        float pulse = pow(1.-fract(x), 14.) + .55*pow(1.-fract(x*1.7+.3), 30.);
        vec3 glass = vec3(.035,.075,.1) + uEm*fres*.12;
        vec3 col = glass + uEm*pulse*core*1.6*uGain + vec3(.8,1.,.95)*pow(pulse,6.)*core*.9*uGain;
        float fog = exp(-pow(.024*vD, 2.));
        gl_FragColor = vec4(mix(uBg, col, fog), (.35 + fres*.3 + pulse*.5)*fog);
      }`,
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, r = rnd(1.4, 3.8), tw = rnd(1.2, 2.4);
    const pts = [];
    for (let s = 0; s <= 6; s++) {
      const u = s / 6, ang = a + u * tw, rr = r * (1 + Math.pow(Math.abs(u - .45) * 2, 2) * 1.8);
      pts.push(new V3(Math.cos(ang) * rr * 1.25, Math.sin(ang) * rr * 0.85, lerp(48, -46, u)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, rnd(0.035, 0.09), 8), fiberMaterial(Math.random()));
    g1.add(tube); fibers.push(curve);
  }
  // nodes at fibre ends, distant towers, buildings, long-haul arcs
  const nodeGeo = new THREE.OctahedronGeometry(0.28);
  const nodeMat = new THREE.MeshStandardMaterial({ color: 0x1a2d3c, emissive: EM, emissiveIntensity: 0.6, metalness: .8, roughness: .3 });
  fibers.forEach(c => { [0, 1].forEach(u => { const n = new THREE.Mesh(nodeGeo, nodeMat); n.position.copy(c.getPoint(u)); g1.add(n); }); });
  const towerGeo = new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.25, 1.6, 16, 4, 7, true));
  const towerTops = [];
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const t = new THREE.LineSegments(towerGeo, edgeMat(0.28, 0x8798a6));
    t.position.set(side * rnd(16, 34), -2, rnd(-60, 10)); g1.add(t);
    const top = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: EM, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    top.position.set(t.position.x, 6.4, t.position.z); top.scale.set(1.2, 1.2, 1); g1.add(top); towerTops.push(top);
  }
  const bGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  for (let i = 0; i < 26; i++) {
    const h = rnd(3, 14), b = new THREE.LineSegments(bGeo, edgeMat(0.14, 0x8798a6));
    b.scale.set(rnd(2, 5), h, rnd(2, 5)); b.position.set((i % 2 ? 1 : -1) * rnd(10, 40), -10 + h / 2, rnd(-70, 20)); g1.add(b);
  }
  const arcPts = [];
  for (let i = 0; i < towerTops.length; i++) for (let j = i + 1; j < towerTops.length; j++) {
    if (Math.random() > 0.28) continue;
    const p = towerTops[i].position, q = towerTops[j].position;
    const mid = p.clone().add(q).multiplyScalar(.5); mid.y += p.distanceTo(q) * 0.35;
    const pts = new THREE.QuadraticBezierCurve3(p, mid, q).getPoints(30);
    for (let k = 0; k < pts.length - 1; k++) arcPts.push(pts[k].x, pts[k].y, pts[k].z, pts[k + 1].x, pts[k + 1].y, pts[k + 1].z);
  }
  const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(arcPts, 3));
  g1.add(new THREE.LineSegments(arcGeo, edgeMat(0.22)));

  // ================= one visual language from here on =================
  // Everything after the emblem is drawn the same way: hairline light, points and glow on dark.
  // ================= 02 SHIELD — four wireframe layers around a core =================
  const g2 = new THREE.Group(); scene.add(g2);
  const LAYER_R = [4.6, 3.8, 3.0, 2.2]; // perimeter, access, endpoint, data (same order as the demo)
  const BLOCK = [0.5, 0.45, 0.4, 0.5];   // same illustrative rates as the demo text
  const TIER_Y = [3.3, 1.1, -1.0, -3.1]; // where the layers settle as application tiers
  const layers = LAYER_R.map((r, i) => {
    const geo = new THREE.IcosahedronGeometry(r, i === 0 ? 3 : 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0b1a24, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat(0.5));
    const grp = new THREE.Group(); grp.add(m, e); g2.add(grp);
    return { grp, mat, emat: e.material, on: 1, cur: 1, acur: 0, flash: 0, r, rx: 0, ry: 0, spin: (i % 2 ? -1 : 1) * (0.05 + i * 0.03) };
  });
  const membrane = new THREE.Mesh(new THREE.SphereGeometry(5.3, 64, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0.6 }, uColor: { value: new THREE.Color(EM) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform float uOpacity; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.-abs(dot(vN,vV)), 3.); gl_FragColor = vec4(uColor*f*uOpacity, f*uOpacity); }',
  }));
  g2.add(membrane);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), new THREE.MeshBasicMaterial({ color: 0xc8fff0 }));
  g2.add(core);
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: EM, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  coreGlow.scale.set(4.5, 4.5, 1); g2.add(coreGlow);
  const THREATS = 30;
  const threatMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: 0xffffff }), THREATS);
  const AMBER = new THREE.Color(0xf2a93b), RED = new THREE.Color(0xff5a4a);
  const threats = [...Array(THREATS)].map(() => spawnThreat({}, true));
  function spawnThreat(t, initial) {
    t.dir = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
    t.r = initial ? rnd(6, 14) : 14; t.v = rnd(1.3, 2.3); t.state = 0; t.hold = 0; t.next = 0; return t;
  }
  g2.add(threatMesh);
  let coreHit = 0;

  // ================= 03 SOFTWARE — the flattened layers become the tiers; requests travel the axis =================
  const g3 = new THREE.Group(); scene.add(g3);
  const busGeo = new THREE.BufferGeometry().setFromPoints([new V3(0, TIER_Y[0] + .4, 0), new V3(0, TIER_Y[3] - .4, 0)]);
  const bus = new THREE.LineSegments(busGeo, edgeMat(0.0)); g3.add(bus);
  const reqSpark = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xbfffe9, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  reqSpark.scale.set(1.8, 1.8, 1); g3.add(reqSpark);
  const flowDots = [...Array(10)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: EM, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); s.scale.set(.5, .5, 1); s.userData.o = i / 10; g3.add(s); return s; });

  // ================= 04 PARTNERS — five columns of light around the emblem =================
  const g4 = new THREE.Group(); scene.add(g4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color: 0x060e16, metalness: 0.75, roughness: 0.38 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -4; g4.add(floor);
  const ringGeo = r => new THREE.BufferGeometry().setFromPoints([...Array(129)].map((_, k) => new V3(Math.cos(k / 128 * Math.PI * 2) * r, 0, Math.sin(k / 128 * Math.PI * 2) * r)));
  [3.6, 6, 9, 12.5, 17, 23, 31].forEach((r, k) => { const l = new THREE.Line(ringGeo(r), edgeMat(0.16 - k * 0.016, 0x8798a6)); l.position.y = -3.98; g4.add(l); });
  const hallEmblem = makeEmblem(); hallEmblem.group.scale.setScalar(0.62); hallEmblem.group.position.set(0, 1.2, 0); g4.add(hallEmblem.group);
  hallEmblem.parts.forEach(m => { m.position.copy(m.userData.home); });
  const ANG = [-64, -32, 0, 32, 64].map(d => (d * Math.PI) / 180);
  const monoliths = ANG.map((a, i) => {
    const grp = new THREE.Group();
    const R = 12.5; grp.position.set(Math.sin(a) * R, -4, -Math.cos(a) * R + 3);
    // a bundle of fibres twisting upwards
    const pts = [];
    for (let s = 0; s < 9; s++) {
      const a0 = (s / 9) * Math.PI * 2, tw = 0.9 + (s % 3) * 0.25;
      const curve = new THREE.CatmullRomCurve3([...Array(7)].map((_, k) => { const u = k / 6, rr = 0.75 + 0.25 * Math.sin(u * Math.PI); return new V3(Math.cos(a0 + u * tw) * rr, u * 10, Math.sin(a0 + u * tw) * rr); }));
      const cp = curve.getPoints(40); for (let k = 0; k < cp.length - 1; k++) pts.push(cp[k], cp[k + 1]);
    }
    const lineMat = edgeMat(0.28);
    grp.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    [0.02, 10].forEach(y => { const l = new THREE.Line(ringGeo(y < 1 ? 1.25 : 0.95), edgeMat(0.4)); l.position.y = y; grp.add(l); });
    const pulses = [0, 1, 2].map(k => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: EM, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.set(1.1, 1.1, 1); s.userData.o = k / 3; grp.add(s); return s; });
    g4.add(grp);
    // pathway to the centre emblem
    const start = grp.position.clone().setY(-3.92), end = new V3(0, -3.92, 0);
    const mid = start.clone().lerp(end, .5);
    const curve = new THREE.CatmullRomCurve3([start, start.clone().lerp(mid, .6).add(new V3(Math.sign(start.x) * 1.5, 0, 0)), mid, end]);
    const path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)), edgeMat(0.25));
    g4.add(path);
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: EM, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); dot.scale.set(.9, .9, 1); g4.add(dot);
    // partner logo (unaltered platinum single-colour version) floating above its column
    const plaqueMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), plaqueMat);
    plaque.position.set(0, 11.4, 0); plaque.rotation.y = -a; plaque.visible = false; grp.add(plaque);
    new THREE.TextureLoader().load(`assets/partners/${['kone', 'cummins', 'perkins', 'hp', 'lenovo'][i]}-mono.png`, tex => {
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const asp = tex.image.width / tex.image.height, w = Math.min(2.4, 1.2 * asp), h = w / asp;
      plaque.scale.set(w, h, 1); plaque.position.y = 10.6 + h / 2; plaqueMat.map = tex; plaqueMat.needsUpdate = true; plaque.visible = true;
    });
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: EM, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 })); beacon.scale.set(3, 3, 1); beacon.position.set(0, 10, 0); grp.add(beacon);
    return { grp, curve, path, dot, beacon, lineMat, pulses, plaqueMat, hl: 0, i };
  });
  const hallLight = new THREE.PointLight(EM, 30, 30, 2); hallLight.position.set(0, 2, 2); g4.add(hallLight);

  // ================= 05 KILIMANI — the real buildings around The Arch Place (OpenStreetMap) =================
  const g5 = new THREE.Group(); scene.add(g5);
  const CITY_S = 0.036, HEIGHT_X = 1.7;
  const city = { ready: false, lines: null, arch: new V3(0, 0.6, 0), roofPts: [], count: 0, beam: null, rings: [] };
  [1, 2, 3].forEach(k => { const l = new THREE.Line(ringGeo(1), edgeMat(0.5)); l.position.y = 0.02; l.userData.o = k / 3; g5.add(l); city.rings.push(l); });
  const beamGeo = new THREE.BufferGeometry().setFromPoints([new V3(0, 0, 0), new V3(0, 16, 0)]);
  city.beam = new THREE.LineSegments(beamGeo, edgeMat(0.0, 0x9fffe0)); g5.add(city.beam);
  fetch('assets/data/kilimani.json').then(r => r.json()).then(d => {
    const hash = n => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const B = d.buildings.map((b, k) => {
      let cx = 0, cz = 0; b.p.forEach(([x, z]) => { cx += x; cz += z; }); cx /= b.p.length; cz /= b.p.length;
      const hm = b.h || (6 + Math.min(34, Math.sqrt(b.a) * 0.45) * (0.4 + hash(k + 1) * 0.9));
      return { p: b.p, h: hm * CITY_S * HEIGHT_X, d: Math.hypot(cx, cz), cx, cz };
    }).sort((a, b) => a.d - b.d);
    // The Arch Place: the footprint containing the pin, else the nearest one
    const inPoly = (x, z, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) o = !o; } return o; };
    const archIdx = Math.max(0, B.findIndex(b => inPoly(0, 0, b.p)));
    const pos = [], col = [], cA = new THREE.Color(0x8798a6), cE = new THREE.Color(0x5cffc8);
    const push = (a, b, c) => { pos.push(a.x, a.y, a.z, b.x, b.y, b.z); col.push(c.r, c.g, c.b, c.r, c.g, c.b); };
    const v = (x, y, z) => new V3(x * CITY_S, y, z * CITY_S);
    city.order = [];
    B.forEach((b, k) => {
      const c = k === archIdx ? cE : cA, n = b.p.length;
      for (let i = 0; i < n; i++) {
        const [x0, z0] = b.p[i], [x1, z1] = b.p[(i + 1) % n];
        push(v(x0, b.h, z0), v(x1, b.h, z1), c);              // roof outline
        if (i % 2 === 0 || k === archIdx) push(v(x0, 0, z0), v(x0, b.h, z0), c); // verticals
        if (city.roofPts.length < 60000) city.roofPts.push([x0 * CITY_S, b.h, z0 * CITY_S, x1 * CITY_S, z1 * CITY_S]);
      }
      city.order.push(pos.length / 6);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    city.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }));
    g5.add(city.lines);
    const ab = B[archIdx]; city.arch.set(ab.cx * CITY_S, ab.h, ab.cz * CITY_S);
    city.beam.position.set(city.arch.x, city.arch.y, city.arch.z);
    city.rings.forEach(r => r.position.set(city.arch.x, 0.02, city.arch.z));
    city.count = pos.length / 6; city.ready = true;
    buildCityParticles(); placeGroups();
  }).catch(err => console.warn('City data unavailable', err));

  // ================= SIGNAL (persistent) =================
  const signal = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xbfffe9, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  signal.scale.set(2.2, 2.2, 1); scene.add(signal);
  const signalCore = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), new THREE.MeshBasicMaterial({ color: 0xeafff7 })); scene.add(signalCore);

  // ================= PARTICLES — the signal, shared across every chapter =================
  const LOW = innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
  const N = LOW ? 3200 : 7000;
  const pos = new Float32Array(N * 3), size = new Float32Array(N), tone = new Float32Array(N);
  const delay = new Float32Array(N), seed = new Float32Array(N);
  const scatter = new Float32Array(N * 3);
  const S = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(N * 3));
  for (let i = 0; i < N; i++) {
    delay[i] = Math.random(); seed[i] = Math.random(); size[i] = rnd(0.6, 1.9);
    tone[i] = Math.random() < 0.38 ? 1 : 0;
    const d = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(18, 45));
    scatter.set([d.x, d.y, d.z - 10], i * 3);
  }
  // S0: logo assembly + halo network
  for (let i = 0; i < N; i++) {
    let x, y, z;
    if (i < N * 0.6) {
      let hit = 0, lx = 0, ly = 0;
      while (!hit) { lx = rnd(BBOX.x0, BBOX.x1); ly = rnd(BBOX.y0, BBOX.y1); hit = logoHit(lx, ly); }
      [x, y] = logoTo3D([lx, ly]); x *= EMB_SCALE; y *= EMB_SCALE; z = rnd(-0.25, 0.3);
      if (hit === 2) { tone[i] = 1; size[i] *= 1.3; } else if (Math.random() < .8) tone[i] = 0;
    } else {
      const d = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(4, 9));
      x = d.x; y = d.y * 0.8; z = d.z * 0.5;
    }
    S[0].set([x, y, z], i * 3);
  }
  // S1: fibres
  for (let i = 0; i < N; i++) { const p = fibers[i % fibers.length].getPoint(Math.random()); S[1].set([p.x + rnd(-.06, .06), p.y + rnd(-.06, .06), p.z], i * 3); }
  // S2: protective cloud (fibonacci shell + inner swirl)
  for (let i = 0; i < N; i++) {
    const k = i + 0.5, phi = Math.acos(1 - 2 * k / N), th = Math.PI * (1 + Math.sqrt(5)) * k;
    const r = Math.random() < 0.85 ? rnd(5.1, 5.6) : rnd(1.0, 1.6);
    S[2].set([Math.cos(th) * Math.sin(phi) * r, Math.sin(th) * Math.sin(phi) * r, Math.cos(phi) * r], i * 3);
  }
  // S3: rings of the four application tiers (the flattened shield layers)
  for (let i = 0; i < N; i++) {
    const t = i % 4, a = rnd(0, Math.PI * 2), rr = LAYER_R[t] * (0.86 + t * 0.08) * rnd(0.9, 1.02);
    S[3].set([Math.cos(a) * rr, TIER_Y[t] + rnd(-.06, .06), Math.sin(a) * rr], i * 3);
  }
  // S4: pathways, light columns and floor rings
  for (let i = 0; i < N; i++) {
    const r = Math.random(), mo = monoliths[i % 5];
    let p;
    if (r < 0.45) p = mo.curve.getPoint(Math.random()).add(new V3(rnd(-.08, .08), rnd(0, .25), rnd(-.08, .08)));
    else if (r < 0.8) { const a = rnd(0, Math.PI * 2), y = rnd(0, 10), rr = 0.75 + 0.25 * Math.sin(y / 10 * Math.PI); p = mo.grp.position.clone().add(new V3(Math.cos(a) * rr, y, Math.sin(a) * rr)); }
    else { const a = rnd(0, Math.PI * 2), rr = [6, 9, 12.5, 17, 23][i % 5] + rnd(-.1, .1); p = new V3(Math.cos(a) * rr, -3.95, Math.sin(a) * rr); }
    S[4].set([p.x, p.y, p.z], i * 3);
  }
  // S5: a halo until the city data arrives, then the roofs of Kilimani
  for (let i = 0; i < N; i++) {
    const a = rnd(0, Math.PI * 2), rr = rnd(2, 20);
    S[5].set([Math.cos(a) * rr, rnd(0, 0.4), Math.sin(a) * rr], i * 3);
  }
  function buildCityParticles() {
    const R = city.roofPts; if (!R.length) return;
    for (let i = 0; i < N; i++) {
      // half the points crowd the streets near The Arch Place, the rest spread over the district
      const e = R[i < N * 0.5 ? Math.floor(Math.pow(Math.random(), 2.2) * R.length) : Math.floor(Math.random() * R.length)];
      const u = Math.random();
      S[5].set([e[0] + (e[3] - e[0]) * u, e[1] + 0.02, e[2] + (e[4] - e[2]) * u], i * 3);
    }
  }

  // GPU morph: each particle's start (position) and end (aTo) state are uploaded only when the
  // chapter pair changes; the vertex shader does all per-frame motion.
  const W = S.map(() => new Float32Array(N * 3)), scatterW = new Float32Array(N * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pGeo.setAttribute('aTo', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pGeo.setAttribute('aScatter', new THREE.BufferAttribute(scatterW, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  pGeo.setAttribute('aTone', new THREE.BufferAttribute(tone, 1));
  pGeo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  let pairK = -1;
  function buildWorld() {
    S.forEach((src, si) => { const a = A[si], w = W[si]; for (let j = 0; j < N * 3; j += 3) { w[j] = src[j] + a.x; w[j + 1] = src[j + 1] + a.y; w[j + 2] = src[j + 2] + a.z; } });
    for (let j = 0; j < N * 3; j += 3) { scatterW[j] = scatter[j] + A[0].x; scatterW[j + 1] = scatter[j + 1] + A[0].y; scatterW[j + 2] = scatter[j + 2] + A[0].z; }
    pGeo.attributes.aScatter.needsUpdate = true; pairK = -1;
  }
  function setPair(k) {
    if (k === pairK) return; pairK = k;
    pGeo.attributes.position.array.set(W[k]); pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.aTo.array.set(W[k + 1]); pGeo.attributes.aTo.needsUpdate = true;
  }
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPixel: { value: DPR }, uOpacity: { value: 0 }, uScale: { value: innerHeight / 900 }, uF: { value: 0 }, uIntro: { value: 1 }, uFirst: { value: 1 },
      uTime: { value: 0 }, uAccel: { value: 1 }, uPush: { value: 0 }, uPointer: { value: new V3(999, 999, 0) } },
    vertexShader: `attribute vec3 aTo; attribute vec3 aScatter; attribute float aSize; attribute float aTone; attribute float aDelay; attribute float aSeed;
      uniform float uPixel, uScale, uF, uIntro, uFirst, uTime, uAccel, uPush; uniform vec3 uPointer;
      varying float vTone; varying float vFog;
      float ss(float a, float b, float x){ float t = clamp((x-a)/(b-a), 0., 1.); return t*t*(3.-2.*t); }
      void main(){
        vec3 s = position;
        if (uFirst > .5 && uIntro < 1.) s = mix(aScatter, s, ss(0., 1., (uIntro - aDelay*.45)/.55));
        float lt = ss(0., 1., (uF - aDelay*.4)/.6);
        vec3 p = mix(s, aTo, lt);
        float lift = sin(lt*3.14159)*(1.2 + aSeed*3.5);
        p.x += sin(aSeed*6.283)*lift + sin(uTime*.6 + aSeed*40.)*.04*uAccel;
        p.y += cos(aSeed*6.283)*lift + cos(uTime*.5 + aSeed*30.)*.04*uAccel;
        if (uPush > 0.) { vec2 d = p.xy - uPointer.xy; float r = length(d) + 1e-4; float push = (1.8 - r)*.55*uPush; if (push > 0.) { p.xy += d/r*push; p.z += push*.4; } }
        vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv; float dd = -mv.z;
        gl_PointSize = clamp(aSize*uPixel*uScale*(26./dd), 0., 14.); vTone = aTone; vFog = exp(-pow(.024*dd, 2.));
      }`,
    fragmentShader: `uniform float uOpacity; varying float vTone; varying float vFog;
      void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; float a = smoothstep(.5,.0,d);
        vec3 col = mix(vec3(.55,.63,.69), vec3(.1,1.,.72), vTone); gl_FragColor = vec4(col*a*vFog*uOpacity*(.55+vTone*.6), a); }`,
  });
  const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);

  // ================= camera path =================
  const camKeys = () => [
    [new V3(0, 0.3, 14 * dist), new V3(0, 0, 0)],
    [new V3(A[1].x - 1.2, 0.7, Z[1] + 10), new V3(A[1].x + 0.6, 0, Z[1] - 14)],
    [new V3(-0.5, 1.2, Z[2] + 17 * dist), new V3(0, 0, Z[2])],
    [new V3(-0.8, 2.2, Z[3] + 16 * dist), new V3(0, 0.3, Z[3])],
    [new V3(0, 4.5, Z[4] + 25 * dist), new V3(0, 2.2, Z[4])],
    cityKey(),
  ];
  // finale: aerial view of the Arch Place; on wide screens the frame slides so the beacon sits right of the contact text
  function cityKey() {
    const at = A[5].clone().add(city.arch);
    const slide = innerWidth > 900 ? new V3(-19, 0, 13).setLength(11 * dist) : new V3(0, 0, -2);
    return [at.clone().add(new V3(13 * dist, 15 * dist, 19 * dist)).add(slide), at.add(slide)];
  }
  let keys = camKeys();
  let camCurve = new THREE.CatmullRomCurve3(keys.map(k => k[0]), false, 'centripetal');
  const sigKeys = () => [
    A[0].clone().addScaledVector(emblem.a1, 0.6),
    A[1].clone().add(new V3(0.4, 0, -4)),
    A[2].clone(),
    A[3].clone().add(new V3(0, TIER_Y[2], 0.8)),
    A[4].clone().add(new V3(0, 4.6, 0.5)),
    A[5].clone().add(city.arch).add(new V3(0, 0.6, 0)),
  ];
  let sKeys = sigKeys();
  function placeGroups() {
    g0.position.copy(A[0]); g1.position.copy(A[1]); g2.position.copy(A[2]); g3.position.copy(A[3]); g4.position.copy(A[4]); g5.position.copy(A[5]);
    keys = camKeys(); camCurve = new THREE.CatmullRomCurve3(keys.map(k => k[0]), false, 'centripetal'); sKeys = sigKeys(); buildWorld();
  }
  placeGroups();

  // ================= post =================
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.55, 0.42);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ================= state =================
  const st = { c: 0, cT: 0, px: 0, py: 0, pxT: 0, pyT: 0, intro: reduced ? 1 : 0, time: 0, hl: -1, sec: [1, 1, 1, 1], arch: [0, 0, 0, 0], req: -1 };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new V3(0, 0, 1), 0), pWorld = new V3(), ndc = new THREE.Vector2();
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new V3(), tmpP = new V3(), lookT = new V3(), camP = new V3();
  let ACCEL = reduced ? 0 : 1;

  function update(dt) {
    const t = (st.time += dt * (reduced ? 0.25 : 1));
    if (st.intro < 1) { st.introStart ??= performance.now(); st.intro = Math.min(1, (performance.now() - st.introStart) / 3200); }
    st.c += (st.cT - st.c) * (reduced ? 1 : 1 - Math.exp(-dt * 3.2));
    st.px += (st.pxT - st.px) * (1 - Math.exp(-dt * 3)); st.py += (st.pyT - st.py) * (1 - Math.exp(-dt * 3));
    const c = clamp(st.c, 0, 5), k = Math.min(4, Math.floor(c)), f = c - k;
    const intro = st.intro;

    // ---- visibility culling per chapter
    g0.visible = c < 1.25; g1.visible = c > 0.05 && c < 2.2; g2.visible = c > 1.05 && c < 3.9; g3.visible = c > 2.05 && c < 4.2; g4.visible = c > 3.05 && c < 4.97; g5.visible = c > 4.02;

    // ---- chapter 0: emblem assembly, separation into strands
    if (g0.visible) {
      const sep = sstep(0.05, 0.75, c);
      assembleEmblem(emblem, sstep(0.25, 1, intro), t);
      emblem.parts.forEach((m, i) => { if (sep > 0) { m.position.addScaledVector(new V3((i - 1.5) * 1.2, (i % 2 ? 1 : -1) * .9, 6), sep * 2.2); m.rotation.z += sep * (i - 1.5) * .3; } m.visible = sep < 0.98; });
      emblem.group.rotation.y = lerp(emblem.group.rotation.y, st.px * 0.28 + Math.sin(t * 0.3) * 0.06 * ACCEL, 0.08);
      emblem.group.rotation.x = lerp(emblem.group.rotation.x, -st.py * 0.18, 0.08);
      trailGeo.setDrawRange(0, Math.floor(sstep(0.05, 0.7, intro) * trailPos.length / 3));
      trails.material.opacity = 0.14 * (1 - sep);
      emblem.accMat.emissiveIntensity = 0.16 + Math.sin(t * 2) * 0.05;
    }
    // ---- chapter 1: pulses on fibres
    if (g1.visible) {
      fiberTime.value += dt * (reduced ? 0.25 : 1);
      towerTops.forEach((s, i) => { s.material.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2 + i)); });
    }
    // ---- chapters 2 and 3: the shield, which flattens into the four application tiers
    if (g2.visible) {
      const tr = sstep(2.05, 2.95, c), leave = sstep(3.1, 3.8, c), spd = reduced ? 0.2 : 1;
      g2.position.lerpVectors(A[2], A[3], tr);
      let outer = -1;
      layers.forEach((L, i) => {
        L.on = tr > 0.5 ? 1 : st.sec[i]; L.cur += (L.on - L.cur) * (1 - Math.exp(-dt * 4));
        L.acur += (st.arch[i] - L.acur) * (1 - Math.exp(-dt * 3));
        L.rx += L.spin * 0.4 * dt * spd * (1 - tr); L.ry += L.spin * dt * spd * (1 - tr * 0.8);
        const s = lerp(1.25, 1, L.cur), w = s * lerp(1, 0.86 + i * 0.08, tr) * (1 + leave * (0.6 + i * 0.2));
        L.grp.scale.set(w, s * lerp(1, 0.035, tr), w);
        L.grp.rotation.set(L.rx * (1 - tr), L.ry, 0);
        L.grp.position.y = TIER_Y[i] * tr + leave * (3 - i) * 1.5;
        L.flash *= Math.exp(-dt * 5);
        const shieldO = 0.5 * L.cur + L.flash, tierO = 0.12 + 0.75 * L.acur;
        L.emat.opacity = lerp(shieldO, tierO, tr) * (1 - leave);
        L.mat.opacity = 0.12 * L.cur * (1 - tr * 0.6) * (1 - leave);
        L.grp.visible = L.cur > 0.01 && leave < 0.99;
        if (st.sec[i] && outer < 0) outer = i;
      });
      membrane.material.uniforms.uOpacity.value = 0.45 * (1 - tr);
      coreHit = Math.max(0, coreHit - dt * 1.5);
      core.scale.setScalar((1 + Math.sin(t * 2.2) * 0.06 + coreHit * 0.8) * (1 - tr));
      core.material.color.setRGB(lerp(0.78, 1, coreHit), lerp(1, 0.35, coreHit), lerp(0.94, 0.29, coreHit));
      coreGlow.material.color.set(coreHit > 0.05 ? 0xff5a4a : EM); coreGlow.material.opacity = (1 - tr) * (0.7 + coreHit * 0.3);
      threats.forEach((th, i) => {
        if (th.state === 0) {
          th.r -= th.v * dt * (reduced ? 0.4 : 1);
          // each layer, if switched on, stops an attempt with its illustrative probability
          while (th.next < 4 && th.r <= LAYER_R[th.next] + 0.12) {
            const L = layers[th.next];
            if (st.sec[th.next] && Math.random() < BLOCK[th.next]) { th.state = 1; th.hold = 0; th.r = LAYER_R[th.next] + 0.12; L.flash = Math.min(0.6, L.flash + 0.25); break; }
            th.next++;
          }
          if (th.state === 0 && th.r <= 0.4) { th.state = 2; th.hold = 0; coreHit = 1; }
        } else { th.hold += dt; if (th.hold > 0.9) spawnThreat(th); }
        const sc = th.state === 0 ? 1 : (1 + th.hold * 2.2) * (1 - th.hold / 0.9);
        tmpP.copy(th.dir).multiplyScalar(th.r); tmpS.setScalar(Math.max(0.001, sc)); tmpQ.identity();
        tmpM.compose(tmpP, tmpQ, tmpS); threatMesh.setMatrixAt(i, tmpM);
        threatMesh.setColorAt(i, th.state === 2 ? RED : AMBER);
      });
      threatMesh.instanceMatrix.needsUpdate = true; if (threatMesh.instanceColor) threatMesh.instanceColor.needsUpdate = true;
      threatMesh.visible = tr < 0.3;
    }
    // ---- chapter 3: requests travel down the tiers and back
    if (g3.visible) {
      const leave = sstep(3.1, 3.8, c), on = Math.min(...layers.map(L => L.acur));
      const all = st.arch.every(Boolean);
      bus.material.opacity = 0.5 * on * (1 - leave);
      flowDots.forEach(s => { const u = (t * 0.25 + s.userData.o) % 1; s.position.set(0, lerp(TIER_Y[0], TIER_Y[3], u), 0); s.material.opacity = all && st.req < 0 ? 0.7 * Math.sin(u * Math.PI) * (1 - leave) : 0; });
      if (st.req >= 0) { const tri = st.req < .5 ? st.req * 2 : (1 - st.req) * 2; reqSpark.position.set(0, lerp(TIER_Y[0], TIER_Y[3], tri), 0); reqSpark.material.opacity = 1; }
      else reqSpark.material.opacity *= 0.9;
    }
    // ---- chapter 4: partners
    if (g4.visible) {
      const rise = sstep(3.1, 3.95, c), conv = sstep(4.1, 4.9, c);
      monoliths.forEach((M, i) => {
        M.hl += ((st.hl === i ? 1 : 0) - M.hl) * (1 - Math.exp(-dt * 5));
        M.grp.position.y = -4 - (1 - sstep(i * 0.08, 0.6 + i * 0.08, rise)) * 12;
        M.path.material.opacity = 0.2 + 0.6 * M.hl + 0.3 * conv;
        const u = (t * (0.18 + M.hl * 0.25) + i * 0.2) % 1; M.curve.getPoint(u, M.dot.position); M.dot.position.y += 0.1; M.dot.material.opacity = rise * (0.6 + M.hl * 0.4);
        M.lineMat.opacity = 0.22 + 0.6 * M.hl;
        M.pulses.forEach(p => { const v = (t * (0.12 + M.hl * 0.35) + p.userData.o) % 1; p.position.set(0, v * 10, 0); p.material.opacity = Math.sin(v * Math.PI) * (0.35 + 0.65 * M.hl) * rise; });
        M.beacon.material.opacity = 0.12 + 0.6 * M.hl;
        M.plaqueMat.opacity = 0.45 + 0.55 * M.hl;
      });
      hallEmblem.group.rotation.y = Math.sin(t * 0.25) * 0.25 * ACCEL;
      assembleEmblem(hallEmblem, sstep(3.2, 3.9, c), t);
      hallLight.intensity = 25 + conv * 20;
    }
    // ---- chapter 5: Kilimani builds outward from The Arch Place; the signal lands there
    if (g5.visible && city.ready) {
      const grow = sstep(4.05, 4.85, c);
      city.lines.geometry.setDrawRange(0, Math.floor(city.count * grow) * 2);
      city.beam.material.opacity = sstep(4.6, 5, c) * (0.7 + 0.3 * Math.sin(t * 3));
      city.rings.forEach(r => { const v = (t * 0.25 + r.userData.o) % 1; r.scale.setScalar(0.5 + v * 9); r.material.opacity = (1 - v) * 0.5 * sstep(4.6, 5, c); });
    }

    // ---- particles
    const A0 = A[0], showP = sstep(0, 0.35, intro);
    pMat.uniforms.uOpacity.value = showP;
    const usePointer = c < 0.8 && !reduced;
    if (usePointer) {
      ndc.set(st.px, st.py); ray.setFromCamera(ndc, camera); plane.constant = -A0.z;
      if (!ray.ray.intersectPlane(plane, pWorld)) pWorld.set(999, 999, 999);
    }
    setPair(k);
    const U = pMat.uniforms;
    U.uF.value = f; U.uIntro.value = intro; U.uFirst.value = k === 0 ? 1 : 0; U.uTime.value = t; U.uAccel.value = ACCEL;
    U.uPush.value = usePointer ? 1 - c / 0.8 : 0; U.uPointer.value.copy(pWorld);

    // ---- signal
    const sf = sstep(0.1, 0.9, f);
    signal.position.lerpVectors(sKeys[k], sKeys[k + 1], sf);
    signal.position.y += Math.sin(sf * Math.PI) * 2.0;
    if (c < 0.05) { signal.position.copy(A0); if (intro >= 0.25) signal.position.addScaledVector(emblem.a1, 0.6); }
    const sp = intro < 0.25 ? 0.6 + Math.sin(t * 4) * 0.4 : 1;
    signal.scale.setScalar((c > 1.6 && c < 2.4 ? 0.5 : c < 0.6 ? 0.6 : 1.4) * sp);
    signal.material.opacity = c < 0.6 ? 0.5 : 1;
    signalCore.position.copy(signal.position); signalCore.visible = !(c > 1.6 && c < 2.4);
    sigLight.position.copy(signal.position);

    // ---- camera
    camCurve.getPoint(c / 5, camP);
    lookT.lerpVectors(keys[k][1], keys[k + 1][1], sstep(0, 1, f));
    if (intro < 1 && c < 0.1) camP.z += (1 - sstep(0, 1, intro)) * 10; // slow approach towards the signal
    const orbitW = (1 - sstep(0, 0.4, c)) * ACCEL;
    if (orbitW > 0) { const ang = Math.sin(t * 0.12) * 0.16 * orbitW; const off = camP.clone().sub(lookT); off.applyAxisAngle(new V3(0, 1, 0), ang); camP.copy(lookT).add(off); }
    camP.x += st.px * 0.7 * ACCEL; camP.y += st.py * 0.45 * ACCEL;
    if (c > 3.5 && c < 4.6) {
      // the camera turns towards the partner on show (or hovered), and drifts slightly towards it
      st.hlv = st.hlv || new V3(); st.hlw = (st.hlw || 0) + (((st.hl >= 0) ? 1 : 0) - (st.hlw || 0)) * (1 - Math.exp(-dt * 2.5));
      if (st.hl >= 0) { st.hlv.lerp(monoliths[st.hl].grp.position.clone().add(A[4]).setY(2.5), 1 - Math.exp(-dt * 2.5)); }
      if (st.hlw > 0.001) { lookT.lerp(st.hlv, 0.45 * st.hlw); camP.lerp(st.hlv.clone().setY(camP.y).setZ(camP.z), 0.18 * st.hlw); }
    }
    camera.position.copy(camP); camera.lookAt(lookT);
  }

  // Adaptive quality: watch real frame times and step resolution / bloom down (or back up).
  const TIERS = [1, 0.85, 0.7, 0.55];
  let tier = 0, acc = 0, frames = 0, slowWin = 0, fastWin = 0;
  function applyTier() {
    DPR = Math.max(0.75, DPR_MAX * TIERS[tier]);
    renderer.setPixelRatio(DPR); composer.setPixelRatio(DPR);
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
    bloom.enabled = tier < 3; pMat.uniforms.uPixel.value = DPR;
  }
  function adapt(ms) {
    acc += ms; frames++;
    if (acc < 1500) return;
    const avg = acc / frames; acc = 0; frames = 0;
    if (document.hidden || avg > 150) return; // throttled tab, not GPU load
    if (avg > 24) { slowWin++; fastWin = 0; } else if (avg < 14) { fastWin++; slowWin = 0; } else { slowWin = fastWin = 0; }
    if (slowWin >= 2 && tier < TIERS.length - 1) { tier++; slowWin = 0; applyTier(); }
    else if (fastWin >= 4 && tier > 0) { tier--; fastWin = 0; applyTier(); }
  }

  let raf = 0, last = performance.now(), running = false, paused = false, firstFrame = null;
  function frame(now) {
    const ms = now - last, dt = Math.min(0.1, ms / 1000); last = now;
    const t0 = performance.now(); update(dt); const t1 = performance.now(); composer.render();
    if (window.__nma) { const t2 = performance.now(); window.__nma.prof = { update: t1 - t0, render: t2 - t1, tier, dpr: DPR }; }
    if (firstFrame) { firstFrame(); firstFrame = null; } else adapt(ms);
    raf = paused ? 0 : requestAnimationFrame(frame);
  }
  function onResize() {
    layout(); placeGroups();
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
    pMat.uniforms.uScale.value = innerHeight / 900;
  }
  addEventListener('resize', onResize);
  if (new URLSearchParams(location.search).has('debug')) window.__nma = { scene, camera, emblem, st, A, renderer, bloom, composer };

  return {
    start(onFirst) { if (running) return; running = true; firstFrame = onFirst; last = performance.now(); raf = requestAnimationFrame(frame); },
    setChapter(c) { st.cT = c; },
    setPointer(x, y) { st.pxT = x; st.pyT = y; },
    highlightPartner(i) { st.hl = i; },
    setSecurity(flags) { st.sec = flags.map(Number); },
    setArch({ active, request }) { st.arch = active.map(Number); st.req = request == null ? -1 : request; },
    setPaused(v) { if (v === paused) return; paused = v; if (!v && running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
    setReduced(v) { reduced = v; ACCEL = v ? 0 : 1; if (v) st.intro = 1; },
  };
}
