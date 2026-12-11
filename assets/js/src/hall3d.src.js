/* =============================================================
   HOKKAI — The shop hall, real-time 3D (three.js)
   A walk-through gelateria / chocolaterie lit like a real room:
   polished stone or oak floor with reflections, plaster and
   fluted wainscot walls, glass gelato vitrines with steel pans,
   hand-sculpted gelato, truffles under a glass cloche, cups of
   hot chocolate, stone-ground bars and jars of drops.

   Scrolling walks you down the hall; the camera turns toward
   the counter you are passing. Tap a counter, its picture or
   its brass plate for the full product story.

   Same public API as the CSS hall (assets/js/hall.js), which
   stays as the fallback when a device has no WebGL.
   Source: assets/js/src/hall3d.src.js  →  built into hall3d.js
============================================================= */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import glyphs from './glyphs.json';

const CSSHall = window.HokkaiHall;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad = (n) => String(n).padStart(2, '0');
const DEG = Math.PI / 180;
const TEX = 'assets/img/hall/';

/* ---------- tiny deterministic noise ---------- */
function hash(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s = 0, o = 4) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * vnoise(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2; } return t / n; }
function rand(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0; s ^= s >>> 13; return ((s >>> 0) % 100000) / 100000; }; }

/* ---------- flavours (colours are real gelato, not candy) ---------- */
const GELATO = {
  'fior-di-latte': { c: '#f7f1e3', g: null },
  pistachio: { c: '#a3b552', g: 'pistachio' },
  strawberry: { c: '#f2808f', g: 'strawberry' },
  mango: { c: '#ffad1f', g: 'mango' },
  'dark-chocolate': { c: '#4a2a1b', g: 'shard' },
  'soft-serve': { c: '#f5eee0', g: null },
  stracciatella: { c: '#f1e8d6', g: null, fleck: '#2b170e' },
  hazelnut: { c: '#b07a48', g: null },
  lemon: { c: '#fbe46a', g: null, gloss: 1 },
  raspberry: { c: '#d8345c', g: null, gloss: 1 },
  caramel: { c: '#d58a3c', g: null },
  bluesky: { c: '#6fc7ee', g: null },
  mint: { c: '#9fe0c4', g: null, fleck: '#2b170e' },
  cookies: { c: '#e8dcc6', g: null, fleck: '#3a2418' },
};
const FILLER_TOP = { cookies: 'cookie', hazelnut: 'nut', stracciatella: 'shard', raspberry: 'berry', mint: 'shard' };
const FILLERS = ['stracciatella', 'lemon', 'bluesky', 'raspberry', 'mint', 'hazelnut', 'caramel', 'cookies'];
// bright lacquer for each gelato counter, like a real parlour
const ICE_ACC = ['#26b3a0', '#ffc23a', '#4fb0ee', '#ff7b5c', '#7fc65a', '#26b3a0'];

const THEMES = {
  ice: {
    bg: '#f8f3ea', fog: '#f7f1e7', plaster: '#f8f1e6', ceil: '#ffffff', wains: '#58682c', rail: '#c9985c',
    niche: '#f3ead9', front: '#f4eee2', top: 'oak', floor: 'stone-ice', floorRep: 2.4, floorRot: 0,
    frame: '#b98a52', brass: '#d2ad62', glow: '#fffaf0', hemiSky: '#ffffff', hemiGround: '#f3eee6', exposure: 1.06,
  },
  choc: {
    bg: '#e8d3ba', fog: '#e6d0b6', plaster: '#f1e1cc', ceil: '#f6ebdd', wains: '#8a5a3a', rail: '#c9a15c',
    niche: '#6b4129', front: '#7a4a2c', top: 'emperador', floor: 'floor-choc', floorRep: 1.1, floorRot: 45,
    frame: '#b8904e', brass: '#c49a52', glow: '#ffe2b8', hemiSky: '#fff1df', hemiGround: '#a8784f', exposure: 1.42,
  },
};

// the process walk-throughs: a bright dairy (ice) and a warm roastery (chocolate)
THEMES.iceProc = Object.assign({}, THEMES.ice, {
  bg: '#f3f7f8', fog: '#f1f6f7', plaster: '#fbfcfc', wains: '#ffffff', rail: '#c3ccd1', niche: '#eef4f6', front: '#eef2f4',
  top: 'calacatta', floor: 'terrazzo', floorRep: 1.4, frame: '#d9e0e4', brass: '#cfd6da', hemiGround: '#eef2f3', exposure: 1.08,
});
THEMES.chocProc = Object.assign({}, THEMES.choc, { bg: '#efdcc5', fog: '#ecd8bf', plaster: '#f5e7d6', exposure: 1.42 });

/* ---------- shared texture loading ---------- */
let loader;
const texCache = {};
function tex(name, { srgb = true, rep = [1, 1], rot = 0 } = {}) {
  loader = loader || new THREE.TextureLoader();
  const key = name + rep.join('x') + rot + srgb;
  if (texCache[key]) return texCache[key];
  const t = loader.load(name.includes('/') ? name : TEX + name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  if (rot) { t.center.set(0.5, 0.5); t.rotation = rot * DEG; }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  texCache[key] = t;
  return t;
}
function photo(src) {
  loader = loader || new THREE.TextureLoader();
  const t = loader.load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const paint = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; };
  paint();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  return t;
}
let glowTex;
function glow() {
  if (glowTex) return glowTex;
  glowTex = canvasTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  return glowTex;
}

/* ---------- materials ---------- */
function M(o) { return new THREE.MeshStandardMaterial(o); }
function P(o) { return new THREE.MeshPhysicalMaterial(o); }

class Hall3D {
  constructor(sec, items, onOpen) {
    this.sec = sec;
    this.kind = sec.dataset.hall;
    this.proc = sec.dataset.mode === 'process';
    this.T = THEMES[this.kind + (this.proc ? 'Proc' : '')];
    this.items = items;
    this.onOpen = onOpen;
    this.view = sec.querySelector('.hall__view');
    this.titleEl = sec.querySelector('.hall__title');
    this.stepEl = sec.querySelector('.hall__step');
    this.you = sec.querySelector('.hall__you');
    this.dotsEl = sec.querySelector('.hall__dots');
    this.countEl = sec.querySelector('.js-hall-count');
    this.view.querySelector('.hall__world').style.display = 'none';
    sec.classList.add('hall--gl');
    this.cur = -1; this.camZ = null; this.yaw = 0; this.camX = 0;
    this.mx = this.my = 0; this.lx = this.ly = 0;
    this.active = false; this.ready = false;
    this.lastT = performance.now();
    this.low = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760;
    this.G = this.geom();
    this.zs = items.map((_, i) => -(this.G.Z0 + i * this.G.GAP));
    this.L = this.G.Z0 + (items.length - 1) * this.G.GAP + 9;
    sec.querySelector('[data-hall-prev]').addEventListener('click', () => this.go(this.nearest() - 1));
    sec.querySelector('[data-hall-next]').addEventListener('click', () => this.go(this.nearest() + 1));
    new IntersectionObserver((es) => es.forEach((e) => {
      this.active = e.isIntersecting;
      if (e.isIntersecting) { if (!this.ready) this.init(); this.layout(); }
    }), { rootMargin: '80% 0px' }).observe(sec);
    window.addEventListener('pointermove', (e) => { this.mx = e.clientX / window.innerWidth - 0.5; this.my = e.clientY / window.innerHeight - 0.5; }, { passive: true });
    (window.__hokkaiHalls = window.__hokkaiHalls || []).push(this); // handy for debugging
    this.dotsEl.innerHTML = items.map((_, i) => `<circle cx="${this.mapX(-this.zs[i])}" cy="${i % 2 ? 42 : 22}" r="3.2"></circle>`).join('');
    this.layout();
  }

  geom() {
    const m = window.innerWidth <= 760;
    const portrait = window.innerHeight > window.innerWidth;
    return { m, W: 7.2, H: 3.9, GAP: 5.6, Z0: 6.4, SX: 1.75, ROT: 27, VIEW: m || portrait ? 4.2 : 3.15, FOV: m || portrait ? 62 : 50, EYE: 1.62, START: 2.2 };
  }

  /* ================= scene ================= */
  init() {
    this.ready = true;
    const T = this.T, G = this.G;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.low ? 1.3 : 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = T.exposure;
    r.shadowMap.enabled = !this.low;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.className = 'hall__gl';
    this.view.insertBefore(r.domElement, this.view.firstChild);

    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(T.bg);
    s.fog = new THREE.Fog(T.fog, 16, 46);
    this.cam = new THREE.PerspectiveCamera(G.FOV, 1, 0.05, 80);
    this.cam.rotation.order = 'YXZ';

    // image-based light from a lit "room" so metal, glass and stone reflect something real
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(this.envScene(), 0.035).texture;
    s.environmentIntensity = this.kind === 'ice' ? 1.0 : 0.95;
    pm.dispose();

    s.add(new THREE.HemisphereLight(T.hemiSky, T.hemiGround, this.kind === 'ice' ? 0.75 : 0.8));
    const sun = new THREE.DirectionalLight(this.kind === 'ice' ? '#fff3e2' : '#ffe2bd', this.kind === 'ice' ? 1.0 : 0.9);
    sun.position.set(-3, 6, -20); s.add(sun); s.add(sun.target); sun.target.position.set(0, 0, 0);
    // a key light that casts real soft shadows around wherever you stand
    const key = this.key = new THREE.DirectionalLight(this.kind === 'ice' ? '#fff8ee' : '#ffe4c0', this.kind === 'ice' ? 2.0 : 1.4);
    key.castShadow = !this.low;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 4;
    s.add(key); s.add(key.target);
    // a pool of spotlights follows the counters closest to you
    this.spots = [0, 1, 2].map(() => {
      const l = new THREE.SpotLight(this.kind === 'ice' ? '#fff4e6' : '#ffd9a6', this.kind === 'ice' ? 26 : 30, 9, 0.62, 0.85, 1.6);
      s.add(l); s.add(l.target); return l;
    });

    this.pick = [];
    this.buildRoom();
    this.stations = this.items.map((it, i) => (this.proc ? this.buildProcStation(it, i) : this.buildStation(it, i)));
    s.traverse((o) => {
      if (!o.isMesh || o === this.reflector) return;
      const m = o.material;
      const clear = m && (m.transparent && m.opacity < 0.5 || m.blending === THREE.AdditiveBlending || m.depthWrite === false);
      o.receiveShadow = !(m && m.blending === THREE.AdditiveBlending);
      o.castShadow = !clear && !o.userData.noShadow;
    });
    this.resize();
    this.onResize = () => { if (this.active) this.resize(); };
    window.addEventListener('resize', this.onResize);
    this.bindPointer();
  }

  envScene() {
    const T = this.T, e = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 30), new THREE.MeshBasicMaterial({ color: this.kind === 'ice' ? '#e4ddd2' : '#b48a66', side: THREE.BackSide }));
    room.position.y = 3; e.add(room);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 30), new THREE.MeshBasicMaterial({ color: this.kind === 'ice' ? '#d8d0c4' : '#8a5e3e' }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; e.add(floor);
    const lamp = (w, h, x, y, z, ry, rx, c, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0); e.add(m);
    };
    for (let z = -12; z <= 12; z += 4) { lamp(0.5, 2.6, -2.2, 5.9, z, 0, Math.PI / 2, T.glow, 6); lamp(0.5, 2.6, 2.2, 5.9, z, 0, Math.PI / 2, T.glow, 6); }
    lamp(2.6, 3.4, -6.9, 2.6, -4, Math.PI / 2, 0, '#ffffff', this.kind === 'ice' ? 3.5 : 1.5);
    lamp(2.6, 3.4, 6.9, 2.6, 4, -Math.PI / 2, 0, '#ffffff', this.kind === 'ice' ? 3.5 : 1.5);
    lamp(4, 3, 0, 2.5, -14.9, 0, 0, this.kind === 'ice' ? '#eaf3ff' : '#ffc78a', 4);
    return e;
  }

  add(geo, mat, x = 0, y = 0, z = 0, parent = this.scene) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
  }

  buildRoom() {
    const T = this.T, G = this.G, K = this.kind, s = this.scene, PR = this.proc;
    const W = G.W, H = G.H, L = this.L, back = G.START + 2;
    const len = L + back, zc = back - len / 2;
    const fr = T.floorRep;

    // ---- floor: stone / oak with a soft mirror underneath ----
    const floorTex = tex(T.floor + '.webp', { rot: T.floorRot });
    const floorMat = M({ map: floorTex, emissive: K === 'ice' ? '#000000' : '#ffffff', emissiveMap: K === 'ice' ? null : floorTex, emissiveIntensity: K === 'ice' ? 0 : 0.28, roughness: K === 'ice' ? 0.34 : 0.38, metalness: 0, transparent: !this.low, opacity: this.low ? 1 : (K === 'ice' ? 0.965 : 0.9) });
    const fgeo = new THREE.PlaneGeometry(W, len);
    const fuv = fgeo.attributes.uv; for (let k = 0; k < fuv.count; k++) fuv.setXY(k, fuv.getX(k) * W / fr, fuv.getY(k) * len / fr);
    const floor = this.add(fgeo, floorMat, 0, 0.002, zc);
    floor.rotation.x = -Math.PI / 2; floor.renderOrder = -2;
    if (!this.low) {
      const ref = new Reflector(new THREE.PlaneGeometry(W, len), { textureWidth: 512, textureHeight: 512, color: K === 'ice' ? 0x55524c : 0x8a7a6a, clipBias: 0.003 });
      ref.rotation.x = -Math.PI / 2; ref.position.set(0, 0, zc); s.add(ref); this.reflector = ref;
    }

    // ---- ceiling ----
    const ceilMat = M({ color: T.ceil, map: tex('plaster.webp', { rep: [W / 3, len / 3] }), roughness: 0.95, emissive: T.ceil, emissiveIntensity: K === 'ice' ? 0.5 : 0.25 });
    const ceil = this.add(new THREE.PlaneGeometry(W, len), ceilMat, 0, H, zc); ceil.rotation.x = Math.PI / 2;
    // recessed linear light slots + coffer beams
    if (K === 'ice') {
      // a bright, back-lit ceiling of light panels held in a thin oak grid
      ceilMat.map = null; ceilMat.color.set('#ffffff'); ceilMat.emissive.set('#fffaf0'); ceilMat.emissiveIntensity = 1.15;
      const oakGrid = PR ? M({ color: '#dfe5e8', metalness: 0.6, roughness: 0.3 }) : M({ map: tex('oak.webp', { rep: [4, 1] }), color: '#d9a86c', roughness: 0.5 });
      for (let x = -W / 2 + 1.2; x < W / 2 - 0.1; x += 1.2) this.add(new THREE.BoxGeometry(0.03, 0.04, len), oakGrid, x, H - 0.025, zc);
      for (let z = back; z > -L; z -= 1.2) this.add(new THREE.BoxGeometry(W, 0.04, 0.03), oakGrid, 0, H - 0.025, z);
      // a soft pink terrazzo path down the middle, edged in terracotta (shop) / pale blue guide lines (dairy)
      const pathW = 1.5;
      if (PR) {
        const line = M({ color: '#7fb6d9', roughness: 0.4 });
        [-1, 1].forEach((k) => this.add(new THREE.BoxGeometry(0.05, 0.01, len), line, k * (pathW / 2), 0.006, zc));
      } else {
      const pm = M({ map: tex('terrazzo-pink.webp', { rep: [pathW / 1.2, len / 1.2] }), roughness: 0.4 });
      const path = this.add(new THREE.PlaneGeometry(pathW, len), pm, 0, 0.006, zc); path.rotation.x = -Math.PI / 2; path.renderOrder = -1;
      const edge = M({ color: '#a8603c', roughness: 0.5 });
      [-1, 1].forEach((k) => this.add(new THREE.BoxGeometry(0.035, 0.012, len), edge, k * (pathW / 2 + 0.017), 0.006, zc));
      }
    } else {
      const slot = M({ color: '#ffffff', emissive: T.glow, emissiveIntensity: 2.2 });
      [-1.6, 1.6].forEach((x) => { this.add(new THREE.BoxGeometry(0.09, 0.02, len - 2), slot, x, H - 0.005, zc); });
      const beamMat = M({ map: tex('walnut.webp', { rep: [4, 1] }), color: '#8a6040', roughness: 0.6 });
      for (let z = back - 1; z > -L; z -= 2.8) this.add(new THREE.BoxGeometry(W, 0.16, 0.16), beamMat, 0, H - 0.08, z);
    }

    // ---- walls ----
    const plaster = M({ color: T.plaster, map: tex('plaster.webp', { rep: [len / 3, H / 3] }), roughness: 0.92, emissive: T.plaster, emissiveIntensity: K === 'ice' ? 0.2 : 0.08 });
    const WH = 1.18; // wainscot height
    const wainMat = K === 'ice'
      ? P({ color: '#ffffff', map: tex(PR ? 'tiles-white.webp' : 'tiles-green.webp', { rep: [len / 0.6, WH / 0.6] }), roughness: 0.2, clearcoat: 0.85, clearcoatRoughness: 0.12 })
      : P({ map: tex('walnut.webp', { rep: [len / 0.9, 1] }), color: '#9a6a48', roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    const railMat = K === 'ice' && PR ? M({ color: '#d9dfe3', metalness: 1, roughness: 0.25 }) : K === 'ice' ? M({ map: tex('oak.webp', { rep: [len / 1.2, 1] }), color: '#ffffff', roughness: 0.45 }) : M({ color: T.brass, metalness: 1, roughness: 0.3 });
    const skirtMat = K === 'ice' ? M({ color: PR ? '#aab6bc' : '#46551f', roughness: 0.35 }) : M({ color: '#2a170d', roughness: 0.5 });
    const crownMat = K === 'ice' ? M({ map: tex('oak.webp', { rep: [len / 1.2, 1] }), roughness: 0.5 }) : M({ color: '#4a2c1c', roughness: 0.7 });
    [-1, 1].forEach((side) => {
      const x = side * W / 2;
      const up = this.add(new THREE.PlaneGeometry(len, H - WH), plaster, x, WH + (H - WH) / 2, zc); up.rotation.y = -side * Math.PI / 2;
      const lo = this.add(new THREE.PlaneGeometry(len, WH), wainMat, x - side * 0.03, WH / 2, zc); lo.rotation.y = -side * Math.PI / 2;
      this.add(new THREE.BoxGeometry(0.07, 0.06, len), railMat, x - side * 0.035, WH, zc);
      this.add(new THREE.BoxGeometry(0.06, 0.12, len), skirtMat, x - side * 0.04, 0.06, zc);
      this.add(new THREE.BoxGeometry(0.12, 0.14, len), crownMat, x - side * 0.06, H - 0.07, zc);
      if (K === 'choc') for (let z = back; z > -L; z -= 0.9) this.add(new THREE.BoxGeometry(0.02, WH - 0.2, 0.012), railMat, x - side * 0.036, WH / 2, z);
      // soft contact shadow where wall meets floor
      const ao = this.add(new THREE.PlaneGeometry(len, 0.7), new THREE.MeshBasicMaterial({ map: this.aoTex(), transparent: true, depthWrite: false, opacity: K === 'ice' ? 0.35 : 0.55 }), x - side * 0.35, 0.004, zc);
      ao.rotation.set(-Math.PI / 2, 0, side * Math.PI / 2); ao.renderOrder = -1;
    });

    // ---- wall dressing between counters: arched windows (ice) / antique mirrors (choc), sconces, photos ----
    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(K === 'ice' ? '#fbfaf6' : '#ffd29a').multiplyScalar(K === 'ice' ? 1.6 : 1.25), toneMapped: true });
    const mirrorMat = M({ color: '#3a2c22', metalness: 1, roughness: 0.12, envMapIntensity: 1.4 });
    const archFrame = K === 'ice' ? M({ color: '#f7f2ea', roughness: 0.5 }) : M({ color: T.brass, metalness: 1, roughness: 0.32 });
    const mullion = M({ color: K === 'ice' ? '#f4efe7' : '#6b4a2a', roughness: 0.5, metalness: K === 'ice' ? 0 : 0.6 });
    const sconceGlass = M({ color: '#ffffff', emissive: T.glow, emissiveIntensity: 1.7 });
    const brass = M({ color: T.brass, metalness: 1, roughness: 0.3 });
    const archW = 1.5, archH = 2.4, archY = 1.32;
    const zsAll = this.zs;
    for (let z = back - 3; z > -L + 4; z -= G.GAP / 2) {
      [-1, 1].forEach((side) => {
        // keep clear of the counter on this wall
        const near = zsAll.some((zc2, i) => ((i % 2 ? 1 : -1) === side) && Math.abs(zc2 - z) < 2.4);
        if (near) return;
        const x = side * (W / 2 - 0.012);
        const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -side * Math.PI / 2; s.add(g);
        if (K === 'ice' && !PR) { this.plant(-(archW / 2 + 0.75), 0.4, g, z * 7 + side); this.plant(archW / 2 + 0.75, 0.4, g, z * 3 - side); this.shelfWall(g, z * 5 + side); return; }
        if (PR) { this.plant(-(archW / 2 + 0.75), 0.4, g, z * 7 + side); this.plant(archW / 2 + 0.75, 0.4, g, z * 3 - side); }
        const shape = this.archShape(archW, archH);
        const pane = this.add(new THREE.ShapeGeometry(shape, 24), K === 'ice' || PR ? winMat : mirrorMat, 0, archY, 0.004, g);
        if (K === 'ice' || PR) {
          // mullions
          this.add(new THREE.BoxGeometry(0.035, archH, 0.03), mullion, 0, archY + archH / 2, 0.02, g);
          [0.62, 1.32, 1.9].forEach((h) => this.add(new THREE.BoxGeometry(archW, 0.035, 0.03), mullion, 0, archY + h, 0.02, g));
          const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#fff7e8', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
          gl.scale.set(3.4, 4, 1); gl.position.set(0, archY + archH * 0.5, 0.25); g.add(gl);
        }
        const ring = new THREE.Shape(); this.archPath(ring, archW + 0.22, archH + 0.11);
        ring.holes.push(this.archShapePath(archW, archH));
        const fr2 = this.add(new THREE.ExtrudeGeometry(ring, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 24 }), archFrame, 0, archY - 0.055, 0, g);
        this.add(new THREE.BoxGeometry(archW + 0.36, 0.06, 0.14), archFrame, 0, archY - 0.06, 0.05, g);
        // sconces either side
        [-1, 1].forEach((k) => {
          const sx = k * (archW / 2 + 0.55);
          this.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 24), brass, sx, 2.05, 0.01, g).rotation.x = Math.PI / 2;
          this.add(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), brass, sx, 2.05, 0.08, g).rotation.x = Math.PI / 2;
          this.add(new THREE.SphereGeometry(0.075, 24, 16), sconceGlass, sx, 2.12, 0.17, g);
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: T.glow, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
          sp.scale.set(0.9, 0.9, 1); sp.position.set(sx, 2.12, 0.2); g.add(sp);
          const wash = this.add(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshBasicMaterial({ map: glow(), color: T.glow, transparent: true, opacity: K === 'ice' ? 0.22 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false }), sx, 2.2, 0.006, g);
        });
      });
    }

    // ---- far wall: brass HOKKAI letters, arched doorway with daylight, menu boards ----
    const endZ = -L;
    const endMat = K === 'ice' ? plaster.clone() : M({ map: tex('walnut.webp', { rep: [6, 2] }), color: '#8a5c3c', roughness: 0.5 });
    endMat.map = tex('plaster.webp', { rep: [2, 1.2] });
    if (K === 'choc') endMat.map = tex('walnut.webp', { rep: [6, 2] });
    this.add(new THREE.PlaneGeometry(W, H), endMat, 0, H / 2, endZ);
    const door = this.add(new THREE.ShapeGeometry(this.archShape(1.7, 2.9), 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(K === 'ice' ? '#f4f8ff' : '#ffcf92').multiplyScalar(1.7) }), 0, 0, endZ + 0.01);
    const dr = new THREE.Shape(); this.archPath(dr, 1.95, 3.03); dr.holes.push(this.archShapePath(1.7, 2.9));
    this.add(new THREE.ExtrudeGeometry(dr, { depth: 0.08, bevelEnabled: false, curveSegments: 24 }), archFrame, 0, 0, endZ + 0.01);
    const dg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: K === 'ice' ? '#ffffff' : '#ffc27a', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    dg.scale.set(5, 5.5, 1); dg.position.set(0, 1.5, endZ + 0.6); s.add(dg);
    if (K === 'ice') {
      this.add(new THREE.PlaneGeometry(W, 1.18), P({ map: tex(PR ? 'tiles-white.webp' : 'tiles-green.webp', { rep: [W / 0.6, 1.18 / 0.6] }), roughness: 0.2, clearcoat: 0.85 }), 0, 0.59, endZ + 0.005);
      loader = loader || new THREE.TextureLoader();
      const logo = loader.load('assets/img/hall/logo-wall.png'); logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 8;
      this.add(new THREE.PlaneGeometry(2.3, 2.3 * 166 / 640), new THREE.MeshStandardMaterial({ map: logo, transparent: true, roughness: 0.6, depthWrite: false }), 0, 3.15, endZ + 0.02);
    }
    // brass letters
    const font = new Font(glyphs);
    const tg = new TextGeometry('HOKKAI', { font, size: 0.34, depth: 0.04, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
    tg.computeBoundingBox(); const bw = tg.boundingBox.max.x - tg.boundingBox.min.x;
    const letters = K === 'ice' ? null : this.add(tg, M({ color: K === 'ice' ? '#c9a466' : '#d8b06a', metalness: 1, roughness: 0.25, emissive: K === 'ice' ? '#000000' : '#5a3510', emissiveIntensity: 0.4 }), -bw / 2, 3.08, endZ + 0.03);
    if (K !== 'ice') this.add(new THREE.PlaneGeometry(bw * 1.6, 0.9), new THREE.MeshBasicMaterial({ map: glow(), color: K === 'ice' ? '#fff3dd' : '#ffb867', transparent: true, opacity: K === 'ice' ? 0.35 : 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 3.25, endZ + 0.015);
    // menu boards
    let rows = this.items.map((it) => [it.name, it.price]);
    const extra = K === 'ice'
      ? [['Single', '₹ 180'], ['Double', '₹ 320'], ['Waffle cone', '+ ₹ 40'], ['Pint', '₹ 650']]
      : [['Bar · 80 g', '₹ 450'], ['Drops · 250 g', '₹ 340'], ['Drinking · 250 g', '₹ 620'], ['Gift tin', '₹ 1,250']];
    let boards = [[-1, K === 'ice' ? 'Today’s flavours' : 'Tonight’s pours', rows], [1, K === 'ice' ? 'Cones & cups' : 'Take home', extra]];
    if (PR) {
      const half = Math.ceil(rows.length / 2);
      rows = this.items.map((it, n) => [`${pad(n + 1)}  ${it.name}`, it.price]);
      boards = [[-1, K === 'ice' ? 'Pasture to spoon' : 'Bean to cup', rows.slice(0, half)], [1, 'and then…', rows.slice(half)]];
    }
    boards.forEach(([side, title, list]) => {
      const t = this.boardTex(title, list);
      const bwid = 1.25, bh = 1.6;
      this.add(new THREE.BoxGeometry(bwid + 0.08, bh + 0.08, 0.04), K === 'ice' ? M({ map: tex('oak.webp'), roughness: 0.5 }) : brass, side * 2.25, 1.75, endZ + 0.03);
      this.add(new THREE.PlaneGeometry(bwid, bh), M({ map: t, roughness: 0.85 }), side * 2.25, 1.75, endZ + 0.052);
      const sp = this.add(new THREE.PlaneGeometry(1.8, 2.2), new THREE.MeshBasicMaterial({ map: glow(), color: T.glow, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }), side * 2.25, 2.0, endZ + 0.02);
    });
  }


  /* parlour wall (ice): oak floating shelves with cups, cones and jars,
     trailing plants, half-moon wall lights and a bar ledge with stools */
  shelfWall(g, seed) {
    const R = rand(Math.abs(Math.round(seed * 100)) + 3);
    const oak = M({ map: tex('oak.webp', { rep: [2, 1] }), roughness: 0.48 });
    const cup = P({ color: '#fbf8f1', roughness: 0.35, clearcoat: 0.4 });
    const glass = P({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false });
    const fills = ['#e9c27a', '#7a4a2c', '#c9d88f', '#f2b3c2', '#e6dcc8', '#b98b5a'];
    const cone = M({ color: '#d39a55', roughness: 0.8 });
    [1.62, 2.12].forEach((y, row) => {
      this.add(new THREE.BoxGeometry(1.7, 0.045, 0.26), oak, 0, y, 0.13, g);
      for (let k = 0; k < 7; k++) {
        const x = -0.72 + k * 0.24 + (R() - 0.5) * 0.04;
        if (row === 0) {
          if (k % 3 === 2) {
            for (let c = 0; c < 3; c++) this.add(new THREE.ConeGeometry(0.028, 0.16, 16), cone, x - 0.04 + c * 0.04, y + 0.1, 0.12, g).rotation.x = Math.PI;
          } else {
            const n = 3 + Math.floor(R() * 3);
            this.add(new THREE.CylinderGeometry(0.05, 0.04, 0.05 + n * 0.022, 24), cup, x, y + 0.045 + n * 0.011, 0.12, g);
          }
        } else {
          const h = 0.14 + R() * 0.06;
          this.add(new THREE.CylinderGeometry(0.048, 0.048, h * 0.7, 20), M({ color: fills[(k + Math.abs(Math.floor(seed))) % fills.length], roughness: 0.8 }), x, y + 0.023 + h * 0.35, 0.12, g);
          this.add(new THREE.CylinderGeometry(0.055, 0.055, h, 20), glass, x, y + 0.023 + h / 2, 0.12, g);
          this.add(new THREE.CylinderGeometry(0.057, 0.057, 0.025, 20), oak, x, y + 0.035 + h, 0.12, g);
        }
      }
    });
    this.trail(0.7, 2.15, 0.13, g, seed);
    this.trail(-0.75, 1.65, 0.13, g, seed + 9);
    [-1.25, 1.25].forEach((x) => {
      const l = this.add(new THREE.SphereGeometry(0.11, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 1.6 }), x, 2.55, 0.02, g);
      l.rotation.x = Math.PI / 2;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#fff2dc', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.set(0.9, 0.9, 1); sp.position.set(x, 2.55, 0.2); g.add(sp);
    });
    this.add(new THREE.BoxGeometry(1.5, 0.045, 0.34), oak, 0, 1.02, 0.17, g);
    const fabric = P({ color: '#7f8f3a', roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color('#b8c47a') });
    const copper = M({ color: '#a8643c', metalness: 0.8, roughness: 0.35 });
    [-0.42, 0.42].forEach((x) => {
      this.add(new THREE.CylinderGeometry(0.19, 0.18, 0.11, 32), fabric, x, 0.74, 0.62, g);
      this.add(new THREE.CylinderGeometry(0.025, 0.03, 0.68, 12), copper, x, 0.34, 0.62, g);
      this.add(new THREE.CylinderGeometry(0.16, 0.17, 0.02, 32), copper, x, 0.01, 0.62, g);
      this.add(new THREE.TorusGeometry(0.11, 0.009, 8, 32), copper, x, 0.3, 0.62, g).rotation.x = Math.PI / 2;
    });
  }

  /* a trailing pothos: leaves on a few hanging vines */
  trail(x, y, z, parent, seed) {
    const R = rand(Math.abs(Math.round(seed * 37)) + 11);
    this.add(new THREE.CylinderGeometry(0.075, 0.06, 0.13, 20), P({ color: '#f1ece2', roughness: 0.4, clearcoat: 0.4 }), x, y + 0.088, z, parent);
    const leaf = new THREE.SphereGeometry(0.05, 10, 6); leaf.scale(1, 0.12, 1.25);
    const n = this.low ? 32 : 64;
    const im = new THREE.InstancedMesh(leaf, P({ color: '#4a8a3a', roughness: 0.45, clearcoat: 0.35 }), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const vine = k % 4, t = (k >> 2) / (n / 4);
      const L = 0.35 + vine * 0.2;
      const px = x + (vine - 1.5) * 0.06 + Math.sin(t * 6 + vine) * 0.03;
      const py = y + 0.14 - t * L;
      q.setFromEuler(new THREE.Euler(R() * 1.2 - 0.3, R() * 6.28, R() - 0.5));
      const sc = 0.8 + R() * 0.5;
      m4.compose(new THREE.Vector3(px, py, z + 0.05 + R() * 0.1), q, new THREE.Vector3(sc, sc, sc));
      im.setMatrixAt(k, m4);
      im.setColorAt(k, c.set('#4a8a3a').offsetHSL((R() - 0.5) * 0.05, 0, (R() - 0.5) * 0.14));
    }
    parent.add(im);
  }

  /* a leafy potted plant (fiddle-leaf style) */
  plant(x, zOff, parent, seed) {
    const R = rand(Math.abs(Math.round(seed * 100)) + 7);
    const grp = new THREE.Group(); grp.position.set(x, 0, zOff); parent.add(grp);
    const pot = [[0, 0], [0.19, 0], [0.22, 0.05], [0.24, 0.48], [0.25, 0.5], [0.22, 0.5], [0.21, 0.46], [0, 0.46]].map(([a, b]) => new THREE.Vector2(a, b));
    this.add(new THREE.LatheGeometry(pot, 40), P({ color: '#f4f1ea', roughness: 0.35, clearcoat: 0.5 }), 0, 0, 0, grp);
    this.add(new THREE.CircleGeometry(0.21, 24), M({ color: '#3a2a1e', roughness: 1 }), 0, 0.47, 0, grp).rotation.x = -Math.PI / 2;
    const stem = M({ color: '#5a4630', roughness: 0.9 });
    this.add(new THREE.CylinderGeometry(0.015, 0.02, 1.1, 8), stem, 0, 1.0, 0, grp);
    const leaf = new THREE.SphereGeometry(0.11, 12, 8); leaf.scale(0.75, 0.06, 1.15); leaf.translate(0, 0, 0.1);
    const n = this.low ? 26 : 44;
    const im = new THREE.InstancedMesh(leaf, P({ color: '#3f7d3a', roughness: 0.45, clearcoat: 0.4, sheen: 0.3 }), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const h = 0.75 + (k / n) * 0.95, a = k * 2.399 + R() * 0.4, rr = 0.06 + R() * 0.12;
      q.setFromEuler(new THREE.Euler(-0.5 - R() * 0.6, a, (R() - 0.5) * 0.5, 'YXZ'));
      const sc = 0.7 + R() * 0.5;
      m4.compose(new THREE.Vector3(Math.cos(a) * rr, h, Math.sin(a) * rr), q, new THREE.Vector3(sc, sc, sc));
      im.setMatrixAt(k, m4);
      im.setColorAt(k, c.set('#3f7d3a').offsetHSL((R() - 0.5) * 0.04, 0, (R() - 0.5) * 0.12));
    }
    grp.add(im);
  }

  aoTex() {
    if (this._ao) return this._ao;
    this._ao = canvasTex(8, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    this._ao.colorSpace = THREE.NoColorSpace;
    return this._ao;
  }

  archPath(p, w, h) { const r = w / 2; p.moveTo(-r, 0); p.lineTo(-r, h - r); p.absarc(0, h - r, r, Math.PI, 0, true); p.lineTo(r, 0); p.lineTo(-r, 0); return p; }
  archShape(w, h) { return this.archPath(new THREE.Shape(), w, h); }
  archShapePath(w, h) { return this.archPath(new THREE.Path(), w, h); }

  boardTex(title, rows) {
    const K = this.kind;
    return canvasTex(640, 820, (g, w, h) => {
      g.fillStyle = K === 'ice' ? '#2f3d33' : '#1d1a17'; g.fillRect(0, 0, w, h);
      // chalk dust
      for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.fillStyle = '#f4efe4'; g.textAlign = 'center';
      g.font = 'italic 500 58px "Source Serif 4", Georgia, serif'; g.fillText(title, w / 2, 110);
      g.strokeStyle = 'rgba(244,239,228,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(170, 140); g.lineTo(w - 170, 140); g.stroke();
      g.font = '600 34px Manrope, system-ui, sans-serif';
      rows.forEach(([a, b], i) => {
        const y = 230 + i * 92;
        g.textAlign = 'left'; g.fillText(a, 56, y); g.textAlign = 'right'; g.fillText(b, w - 56, y);
        g.setLineDash([3, 8]); g.beginPath(); g.moveTo(56, y + 24); g.lineTo(w - 56, y + 24); g.stroke(); g.setLineDash([]);
      });
    });
  }


  /* ================= a step of the process (process walk-through) ================= */
  buildProcStation(it, i) {
    const T = this.T, G = this.G, K = this.kind;
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    g.position.set(side * G.SX, 0, this.zs[i]);
    g.rotation.y = -side * G.ROT * DEG;
    g.userData.station = i;
    this.scene.add(g);
    const add = (geo, mat, x, y, z) => this.add(geo, mat, x, y, z, g);
    const metal = K === 'ice' ? M({ color: '#dfe4e7', metalness: 1, roughness: 0.26 }) : M({ color: T.brass, metalness: 1, roughness: 0.3 });
    const sh = add(new THREE.PlaneGeometry(3.8, 2.8), new THREE.MeshBasicMaterial({ map: tex('shadow.png', { srgb: false }), transparent: true, opacity: K === 'ice' ? 0.38 : 0.55, depthWrite: false, color: '#000' }), 0, 0.006, -0.35);
    sh.rotation.x = -Math.PI / 2; sh.renderOrder = -1;

    // the wall behind: white tiles (dairy) / walnut (roastery)
    const BW = 3.3, BH = 3.15, BZ = -1.0;
    const backMat = K === 'ice'
      ? P({ color: '#ffffff', map: tex('tiles-white.webp', { rep: [BW / 0.6, BH / 0.6] }), roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.1 })
      : P({ map: tex('walnut.webp', { rep: [3, 1.5] }), color: '#a87650', roughness: 0.45, clearcoat: 0.4 });
    add(new RoundedBoxGeometry(BW, BH, 0.16, 3, 0.02), backMat, 0, BH / 2, BZ - 0.08);

    // the step itself: a big lit photograph from the footage
    const fw = 2.5, fh = fw * 9 / 16, fy = 2.24;
    const frame = add(new RoundedBoxGeometry(fw + 0.16, fh + 0.16, 0.07, 2, 0.01), metal, 0, fy, BZ + 0.04);
    frame.userData.click = true;
    const ph = photo(it.img);
    const phMat = M({ map: ph, emissiveMap: ph, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.55 });
    const pic = add(new THREE.PlaneGeometry(fw, fh), phMat, 0, fy, BZ + 0.077);
    pic.userData.click = true;
    add(new THREE.PlaneGeometry(fw, fh), P({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.07, depthWrite: false }), 0, fy, BZ + 0.08).userData.click = true;
    const wash = add(new THREE.PlaneGeometry(fw * 1.5, fh * 1.5), new THREE.MeshBasicMaterial({ map: glow(), color: T.glow, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }), 0, fy + fh * 0.2, BZ + 0.002);
    // number, name and line, painted on the wall under the photo
    const board = add(new THREE.PlaneGeometry(2.4, 0.6), M({ map: this.stepTex(it, i), transparent: true, roughness: 0.7 }), 0, fy - fh / 2 - 0.4, BZ + 0.012);
    board.userData.click = true;

    // a plinth with a few real things from this part of the making
    const PW = 2.2, PH = 0.42, PD = 0.7;
    const plMat = K === 'ice' ? P({ color: '#eef2f4', roughness: 0.35, clearcoat: 0.5 }) : P({ map: tex('walnut.webp', { rep: [2, 1] }), color: '#a87650', roughness: 0.45, clearcoat: 0.45 });
    add(new RoundedBoxGeometry(PW, PH, PD, 2, 0.02), plMat, 0, PH / 2, 0);
    const topMat = P({ map: tex(T.top + '.webp', { rep: [1.4, 0.55] }), roughness: 0.16, clearcoat: 0.7, clearcoatRoughness: 0.12 });
    add(new RoundedBoxGeometry(PW + 0.08, 0.04, PD + 0.08, 2, 0.01), topMat, 0, PH + 0.02, 0);
    this.procProps(g, i, PH + 0.04);

    this.pick.push(g);
    return { g, side, z: this.zs[i], frameMats: [phMat], wash, base: 0.3, name: it.name };
  }

  procProps(g, i, y) {
    const K = this.kind, add = (geo, mat, x, yy, z) => this.add(geo, mat, x, yy, z, g);
    if (K === 'ice') {
      const steel = M({ color: '#e3e8eb', metalness: 1, roughness: 0.22 });
      const can = [[0, 0], [0.15, 0], [0.16, 0.02], [0.16, 0.34], [0.11, 0.42], [0.085, 0.45], [0.085, 0.52], [0.105, 0.54], [0, 0.54]].map(([a, b]) => new THREE.Vector2(a, b));
      add(new THREE.LatheGeometry(can, 40), steel, -0.78, y, 0.08).scale.setScalar(0.72);
      add(new THREE.LatheGeometry(can, 40), steel, -0.5, y, 0.16).scale.setScalar(0.6);
      const bottle = [[0, 0], [0.055, 0], [0.06, 0.01], [0.06, 0.16], [0.03, 0.23], [0.025, 0.27], [0, 0.27]].map(([a, b]) => new THREE.Vector2(a, b));
      const milk = M({ color: '#fbfaf6', roughness: 0.35 });
      const glass = P({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false });
      [0.18, 0.34, 0.5].forEach((x, n) => {
        add(new THREE.CylinderGeometry(0.052, 0.052, 0.15, 24), milk, x, y + 0.08, 0.05 - n * 0.04);
        add(new THREE.LatheGeometry(bottle, 32), glass, x, y, 0.05 - n * 0.04);
        add(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 16), M({ color: ['#26b3a0', '#4fb0ee', '#ffc23a'][n], roughness: 0.4 }), x, y + 0.275, 0.05 - n * 0.04);
      });
      // a cup of the finished gelato at the front corner
      add(new THREE.CylinderGeometry(0.075, 0.055, 0.1, 24), P({ color: '#ffffff', roughness: 0.4 }), 0.78, y + 0.05, 0.12);
      add(new THREE.SphereGeometry(0.075, 24, 16), M({ color: ['#fbf3df', '#c9de95', '#f6b5c5', '#f6c56b'][i % 4], roughness: 0.75 }), 0.78, y + 0.13, 0.12);
    } else {
      const wood = M({ map: tex('walnut.webp'), color: '#b07a50', roughness: 0.5 });
      const bowl = [[0, 0], [0.12, 0], [0.2, 0.05], [0.24, 0.12], [0.23, 0.13], [0.19, 0.07], [0, 0.04]].map(([a, b]) => new THREE.Vector2(a, b));
      add(new THREE.LatheGeometry(bowl, 40), wood, -0.55, y, 0);
      const bean = new THREE.SphereGeometry(0.03, 10, 8); bean.scale(1, 0.55, 1.5);
      const n = this.low ? 24 : 46;
      const im = new THREE.InstancedMesh(bean, P({ color: '#6b3a22', roughness: 0.45, clearcoat: 0.3 }), n);
      const R = rand(i * 7 + 3), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let k = 0; k < n; k++) {
        const a = R() * 6.28, r = Math.sqrt(R()) * 0.17;
        q.setFromEuler(new THREE.Euler(R() * 0.6, R() * 6.28, R() * 0.6));
        m4.compose(new THREE.Vector3(-0.55 + Math.cos(a) * r, y + 0.09 + (0.17 - r) * 0.25 + R() * 0.02, Math.sin(a) * r), q, new THREE.Vector3(1, 1, 1));
        im.setMatrixAt(k, m4);
      }
      g.add(im);
      const choc = P({ color: '#3a1b0e', roughness: 0.32, clearcoat: 0.5 });
      [0, 1, 2].forEach((k) => add(new RoundedBoxGeometry(0.34, 0.025, 0.16, 2, 0.006), choc, 0.12 + k * 0.02, y + 0.013 + k * 0.026, -0.05 + k * 0.01).rotation.y = k * 0.18);
      // a glass mug of the finished hot chocolate
      add(new THREE.CylinderGeometry(0.07, 0.065, 0.15, 28), M({ color: '#5a2c17', roughness: 0.4 }), 0.66, y + 0.075, 0.1);
      add(new THREE.CylinderGeometry(0.072, 0.07, 0.03, 28), M({ color: '#d9b892', roughness: 0.9 }), 0.66, y + 0.16, 0.1);
      add(new THREE.CylinderGeometry(0.078, 0.072, 0.18, 28, 1, true), P({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }), 0.66, y + 0.09, 0.1);
    }
  }

  stepTex(it, i) {
    const K = this.kind;
    return canvasTex(1200, 300, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const ink = K === 'ice' ? '#1d2a30' : '#f6e3c4', soft = K === 'ice' ? 'rgba(29,42,48,.68)' : 'rgba(246,227,196,.78)';
      c.fillStyle = K === 'ice' ? '#1d2a30' : '#e2b56a';
      c.beginPath(); c.arc(130, 150, 96, 0, Math.PI * 2); c.fill();
      c.fillStyle = K === 'ice' ? '#ffffff' : '#2b160c'; c.textAlign = 'center';
      c.font = '800 84px Manrope, system-ui, sans-serif'; c.fillText(pad(i + 1), 130, 180);
      c.textAlign = 'left'; c.fillStyle = ink;
      c.font = '500 92px "Source Serif 4", Georgia, serif'; c.fillText(it.name, 270, 132);
      c.fillStyle = soft; c.font = '600 42px Manrope, system-ui, sans-serif'; c.fillText(it.line, 274, 202);
      c.font = '800 34px Manrope, system-ui, sans-serif'; c.fillText(it.stat.join('  ·  ').toUpperCase(), 274, 262);
    });
  }

  /* ================= a counter ================= */
  buildStation(it, i) {
    const T = this.T, G = this.G, K = this.kind;
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    g.position.set(side * G.SX, 0, this.zs[i]);
    g.rotation.y = -side * G.ROT * DEG;
    g.userData.station = i;
    this.scene.add(g);
    const add = (geo, mat, x, y, z) => this.add(geo, mat, x, y, z, g);
    const brass = M({ color: T.brass, metalness: 1, roughness: 0.28 });
    const CW = 2.1, CD = 0.74, CH = 0.98;
    const ACC = K === 'ice' ? ICE_ACC[i % ICE_ACC.length] : T.front;

    // floor shadow under the whole unit
    const sh = add(new THREE.PlaneGeometry(3.6, 2.8), new THREE.MeshBasicMaterial({ map: tex('shadow.png', { srgb: false }), transparent: true, opacity: K === 'ice' ? 0.42 : 0.6, depthWrite: false, color: '#000' }), 0, 0.006, -0.35);
    sh.rotation.x = -Math.PI / 2; sh.renderOrder = -1;

    // ---- back bar wall with arched niche + framed photograph ----
    const BW = 2.8, BH = 3.05, BZ = -1.0;
    const backMat = K === 'ice'
      ? P({ color: '#f6efe3', map: tex('plaster.webp', { rep: [1, 1] }), roughness: 0.85 })
      : P({ map: tex('walnut.webp', { rep: [3, 1.5] }), color: '#9a6a48', roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.35 });
    add(new RoundedBoxGeometry(BW, BH, 0.16, 3, 0.02), backMat, 0, BH / 2, BZ - 0.08);
    const nicheW = 1.62, nicheH = 2.1, nicheY = 0.92;
    const niche = add(new THREE.ShapeGeometry(this.archShape(nicheW, nicheH), 32), M({ color: K === 'ice' ? new THREE.Color(ACC).lerp(new THREE.Color('#ffffff'), 0.72) : T.niche, map: K === 'ice' ? tex('plaster.webp') : null, roughness: K === 'ice' ? 0.85 : 0.6, emissive: K === 'ice' ? new THREE.Color(ACC).lerp(new THREE.Color('#ffffff'), 0.8) : '#000', emissiveIntensity: K === 'ice' ? 0.12 : 0 }), 0, nicheY, BZ + 0.005);
    const ring = new THREE.Shape(); this.archPath(ring, nicheW + 0.16, nicheH + 0.08); ring.holes.push(this.archShapePath(nicheW, nicheH));
    add(new THREE.ExtrudeGeometry(ring, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, curveSegments: 32 }), K === 'ice' ? M({ map: tex('oak.webp'), roughness: 0.45 }) : brass, 0, nicheY - 0.04, BZ);
    if (K === 'ice') this.canopy(g, BW, BH, BZ);
    if (K === 'choc') { // brass inlay lines on the walnut
      [[-1.25, BH / 2], [1.25, BH / 2]].forEach(([x, y]) => add(new THREE.BoxGeometry(0.012, BH - 0.3, 0.01), brass, x, y, BZ + 0.005));
    }
    // framed photograph
    const [rw, rh] = it.ratio.split('/').map(Number);
    const maxW = 1.18, maxH = 0.86;
    let fw = maxW, fh = (maxW * rh) / rw; if (fh > maxH) { fh = maxH; fw = (maxH * rw) / rh; }
    const fy = 1.98;
    const frameMat = K === 'ice' ? P({ color: T.frame, roughness: 0.35, clearcoat: 0.6 }) : M({ color: T.frame, metalness: 1, roughness: 0.32 });
    const frame = add(new RoundedBoxGeometry(fw + 0.13, fh + 0.13, 0.05, 2, 0.008), frameMat, 0, fy, BZ + 0.035);
    frame.userData.click = true;
    add(new THREE.PlaneGeometry(fw + 0.07, fh + 0.07), M({ color: '#f8f4ec', roughness: 0.95 }), 0, fy, BZ + 0.0605).userData.click = true;
    const ph = photo(it.img);
    const phMat = M({ map: ph, emissiveMap: ph, emissive: '#ffffff', emissiveIntensity: 0.16, roughness: 0.6 });
    const pic = add(new THREE.PlaneGeometry(fw, fh), phMat, 0, fy, BZ + 0.062);
    pic.userData.click = true;
    // glass over the print
    add(new THREE.PlaneGeometry(fw + 0.07, fh + 0.07), P({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.08, depthWrite: false }), 0, fy, BZ + 0.064).userData.click = true;
    // picture light
    add(new THREE.CylinderGeometry(0.018, 0.018, Math.min(0.7, fw * 0.7), 16), brass, 0, fy + fh / 2 + 0.16, BZ + 0.16).rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), brass, 0, fy + fh / 2 + 0.12, BZ + 0.09).rotation.x = Math.PI / 2.6;
    const wash = add(new THREE.PlaneGeometry(fw * 1.7, fh * 1.4), new THREE.MeshBasicMaterial({ map: glow(), color: T.glow, transparent: true, opacity: K === 'ice' ? 0.28 : 0.4, blending: THREE.AdditiveBlending, depthWrite: false }), 0, fy + fh * 0.25, BZ + 0.066);
    // small engraved label under the print
    const lab = add(new THREE.PlaneGeometry(0.6, 0.12), M({ map: this.labelTex(it), transparent: true, roughness: 0.6 }), 0, fy - fh / 2 - 0.16, BZ + 0.012);
    lab.userData.click = true;

    // ---- counter cabinet ----
    const topMat = P({ map: tex(T.top + '.webp', { rep: [1.4, 0.55] }), roughness: K === 'ice' ? 0.16 : 0.14, clearcoat: 0.7, clearcoatRoughness: 0.12 });
    add(new THREE.BoxGeometry(CW - 0.12, 0.09, CD - 0.1), M({ color: '#1e1712', roughness: 0.8 }), 0, 0.045, -0.04);
    const bodyMat = K === 'ice' ? P({ color: '#f4eee2', roughness: 0.4, clearcoat: 0.4 }) : P({ map: tex('walnut.webp', { rep: [2, 1] }), color: '#9a6a48', roughness: 0.45, clearcoat: 0.45 });
    add(new THREE.BoxGeometry(CW, CH - 0.09 - 0.045, CD), bodyMat, 0, 0.09 + (CH - 0.135) / 2, 0);
    const fl = K === 'ice'
      ? P({ color: '#f6f1e6', normalMap: tex('flute-n.webp', { srgb: false, rep: [CW / 0.07, 1] }), normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 })
      : P({ map: tex('walnut.webp', { rep: [3, 1] }), color: '#9a6a48', normalMap: tex('flute-n.webp', { srgb: false, rep: [CW / 0.12, 1] }), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 });
    add(new THREE.BoxGeometry(CW - 0.06, CH - 0.22, 0.02), fl, 0, 0.12 + (CH - 0.22) / 2 + 0.01, CD / 2 + 0.008);
    add(new RoundedBoxGeometry(CW + 0.1, 0.05, CD + 0.1, 2, 0.012), topMat, 0, CH + 0.025, 0.02);
    if (K === 'ice') { // olive tile plinth + an oak band, like the parlour counter
      add(new THREE.BoxGeometry(CW + 0.02, 0.26, CD + 0.03), P({ map: tex('tiles-green.webp', { rep: [CW / 0.6, 0.26 / 0.6] }), roughness: 0.2, clearcoat: 0.85 }), 0, 0.13, 0.005);
      add(new THREE.BoxGeometry(CW + 0.04, 0.035, CD + 0.05), M({ map: tex('oak.webp', { rep: [2, 1] }), roughness: 0.45 }), 0, 0.275, 0.005);
    }
    // brass foot rail
    add(new THREE.CylinderGeometry(0.02, 0.02, CW - 0.2, 20), brass, 0, 0.16, CD / 2 + 0.11).rotation.z = Math.PI / 2;
    [-0.8, 0.8].forEach((x) => add(new THREE.BoxGeometry(0.03, 0.03, 0.11), brass, x, 0.16, CD / 2 + 0.055));
    // brass plate with engraved name
    const plate = add(new RoundedBoxGeometry(0.66, 0.2, 0.012, 2, 0.004), M({ map: this.plateTex(it), metalness: 0.55, roughness: 0.38 }), 0, 0.62, CD / 2 + 0.026);
    plate.userData.click = true;

    if (K === 'ice') this.gelatoCase(g, it, i, CW, CD, CH, brass);
    else this.chocTop(g, it, i, CW, CD, CH, brass);

    // ---- pendant lamps ----
    [-0.62, 0.62].forEach((x) => {
      const y = 2.48;
      add(new THREE.CylinderGeometry(0.006, 0.006, G.H - y, 6), brass, x, y + (G.H - y) / 2, 0.05);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), brass, x, G.H - 0.015, 0.05);
      if (K === 'ice') {
        add(new THREE.SphereGeometry(0.15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), P({ color: '#fffaf0', emissive: '#fff1da', emissiveIntensity: 0.9, roughness: 0.3, side: THREE.DoubleSide }), x, y - 0.02, 0.05);
        add(new THREE.CircleGeometry(0.145, 32), M({ color: '#ffffff', emissive: '#fff6e6', emissiveIntensity: 2.2 }), x, y - 0.021, 0.05).rotation.x = Math.PI / 2;
      } else {
        const shade = add(new THREE.CylinderGeometry(0.05, 0.16, 0.18, 32, 1, true), M({ color: T.brass, metalness: 1, roughness: 0.25, side: THREE.DoubleSide }), x, y + 0.05, 0.05);
        add(new THREE.CircleGeometry(0.14, 32), M({ color: '#fff', emissive: '#ffd59a', emissiveIntensity: 2.2 }), x, y - 0.035, 0.05).rotation.x = Math.PI / 2;
      }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: T.glow, transparent: true, opacity: K === 'ice' ? 0.55 : 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.set(0.95, 0.95, 1); sp.position.set(x, y - 0.02, 0.09); g.add(sp);
    });

    this.pick.push(g);
    return { g, side, z: this.zs[i], frameMats: [phMat], wash, plate, name: it.name };
  }


  /* a curved oak canopy over the back bar with dome lights underneath (ice) */
  canopy(g, BW, BH, BZ) {
    const sh = new THREE.Shape();
    const w = BW + 0.3, d = 0.95, r = 0.42;
    sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, d - r); sh.absarc(w / 2 - r, d - r, r, 0, Math.PI / 2, false);
    sh.lineTo(-w / 2 + r, d); sh.absarc(-w / 2 + r, d - r, r, Math.PI / 2, Math.PI, false); sh.lineTo(-w / 2, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 24 });
    const oak = M({ map: tex('oak.webp', { rep: [0.6, 0.6] }), color: '#e0ad70', roughness: 0.42 });
    const m = this.add(geo, oak, 0, BH + 0.02, BZ, g); m.rotation.x = Math.PI / 2;
    [-0.7, 0, 0.7].forEach((x) => {
      const dome = this.add(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: '#ffffff', emissive: '#fff3dc', emissiveIntensity: 1.8 }), x, BH - 0.15, BZ + 0.55, g);
      dome.rotation.x = Math.PI;
    });
  }

  /* striped parlour awning over the back bar (ice cream) */
  awning(g, acc, BW, BH, BZ) {
    const t = canvasTex(1024, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const n = 12, sw = w / n;
      for (let k = 0; k < n; k++) {
        c.fillStyle = k % 2 ? '#ffffff' : acc;
        c.beginPath(); c.moveTo(k * sw, 0); c.lineTo((k + 1) * sw, 0); c.lineTo((k + 1) * sw, h * 0.72);
        c.arc(k * sw + sw / 2, h * 0.72, sw / 2, 0, Math.PI, false); c.closePath(); c.fill();
      }
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.12)'); gr.addColorStop(0.3, 'rgba(0,0,0,0)');
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
    });
    const mat = P({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, sheen: 0.4 });
    const a = this.add(new THREE.PlaneGeometry(BW + 0.1, 0.62), mat, 0, BH - 0.32, BZ + 0.26, g);
    a.rotation.x = 0.72;
    // a slim bar the awning hangs from
    this.add(new THREE.BoxGeometry(BW + 0.12, 0.04, 0.05), P({ color: acc, roughness: 0.3, clearcoat: 0.7 }), 0, BH - 0.12, BZ + 0.02, g);
  }

  labelTex(it) {
    const K = this.kind;
    return canvasTex(600, 120, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = K === 'ice' ? '#1d3b36' : '#e9cf9c'; g.textAlign = 'center';
      g.font = 'italic 500 52px "Source Serif 4", Georgia, serif'; g.fillText(it.name, w / 2, 62);
      g.font = '700 22px Manrope, sans-serif'; g.globalAlpha = 0.7; g.fillText(`${it.cat.toUpperCase()}  ·  ${it.year.toUpperCase()}`, w / 2, 104);
    });
  }

  plateTex(it) {
    return canvasTex(660, 200, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#b88f4c'); gr.addColorStop(0.45, '#e9cd8d'); gr.addColorStop(0.55, '#d8b46d'); gr.addColorStop(1, '#a87c3c');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(0, Math.random() * h, w, 1); }
      g.strokeStyle = 'rgba(60,36,10,.55)'; g.lineWidth = 2; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#3a2410'; g.textAlign = 'center';
      g.font = '500 54px "Source Serif 4", Georgia, serif'; g.fillText(it.name, w / 2, 86);
      g.font = '700 21px Manrope, sans-serif'; g.fillText(`${it.cat.toUpperCase()} · ${it.year.toUpperCase()}`, w / 2, 126);
      g.font = '800 30px Manrope, sans-serif'; g.fillText(it.price, w / 2, 172);
    });
  }

  /* ---------- gelato vitrine: steel pans, sculpted gelato, curved glass ---------- */
  gelatoCase(g, it, i, CW, CD, CH, brass) {
    const add = (geo, mat, x, y, z) => this.add(geo, mat, x, y, z, g);
    const steel = M({ color: '#d7dadb', metalness: 1, roughness: 0.22 });
    const top = CH + 0.05;
    // stainless well
    add(new THREE.BoxGeometry(CW - 0.18, 0.012, CD - 0.18), M({ color: '#9fa4a6', metalness: 1, roughness: 0.35 }), 0, top + 0.004, -0.02);
    const feat = it.slug in GELATO ? it.slug : 'fior-di-latte';
    const fill = (k) => FILLERS[(i * 2 + k) % FILLERS.length];
    const flavours = [fill(0), fill(1), feat, feat, fill(2), fill(3)];
    const PW = 0.168, PD = 0.36, PH = 0.11, gap = 0.1;
    const total = flavours.length * PW + (flavours.length - 1) * gap;
    flavours.forEach((f, k) => {
      const x = -total / 2 + PW / 2 + k * (PW + gap);
      const pan = new THREE.Group(); pan.position.set(x, top + 0.012, -0.03); pan.rotation.x = 13 * DEG; g.add(pan);
      // pan walls + rolled rim
      const t = 0.004;
      [[PW, PH, t, 0, PH / 2 - PH, PD / 2], [PW, PH, t, 0, PH / 2 - PH, -PD / 2], [t, PH, PD, PW / 2, PH / 2 - PH, 0], [t, PH, PD, -PW / 2, PH / 2 - PH, 0]].forEach(([a, b, c, px, py, pz]) => this.add(new THREE.BoxGeometry(a, b, c), steel, px, py + 0.02, pz, pan));
      const rim = new THREE.Mesh(this.rimGeo(PW + 0.016, PD + 0.016), steel); rim.position.y = 0.02; pan.add(rim);
      // the gelato
      const def = GELATO[f];
      const big = f === feat;
      const geo = this.gelatoGeo(PW - 0.008, PD - 0.008, (i + 1) * 13 + k * 7, big ? 0.13 : 0.1, def);
      const mat = P({ vertexColors: true, roughness: def.gloss ? 0.3 : 0.48, clearcoat: def.gloss ? 0.5 : 0.18, clearcoatRoughness: 0.5, sheen: 0.5, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff'), normalMap: tex('cream-n.webp', { srgb: false, rep: [2, 4] }), normalScale: new THREE.Vector2(0.35, 0.35) });
      const ge = new THREE.Mesh(geo, mat); ge.position.y = 0.02 - PH * 0.2; pan.add(ge);
      if (def.g) this.garnish(pan, def.g, PW, PD, (i + 3) * 31 + k, ge.position.y, geo.userData.h, big ? 1 : 0.5);
      else if (FILLER_TOP[f]) this.garnish(pan, FILLER_TOP[f], PW, PD, (i + 5) * 17 + k, ge.position.y, geo.userData.h, 0.55);
      if (big && k === 3) this.wafers(pan, ge.position.y, geo.userData.h);
      // a little flavour flag at the front of each pan, like a real counter
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.05), M({ map: this.flagTex(f), roughness: 0.7, side: THREE.DoubleSide }));
      flag.position.set(0, 0.075, PD / 2 - 0.02); flag.rotation.x = -0.35; flag.userData.noShadow = true; pan.add(flag);
      const pick = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.07, 6), steel); pick.position.set(0, 0.04, PD / 2 - 0.012); pan.add(pick);
      if (big && k === 2) { // paddle spatula resting in the featured pan
        const sp = this.spatula(steel); sp.position.set(0.01, 0.07, 0.05); sp.rotation.set(-1.0, 0.25, 0.15); pan.add(sp);
      }
    });
    // curved front glass + flat top + side panes, with chrome edges
    const glass = P({ color: '#ffffff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false });
    const gw = CW - 0.08, R = 0.36;
    const curve = new THREE.CylinderGeometry(R, R, gw, 48, 1, true, 0, Math.PI / 2);
    curve.rotateZ(Math.PI / 2);
    const zc = CD / 2 - R - 0.02;
    const cg = add(curve, glass, 0, top, zc); cg.renderOrder = 2;
    const topGlass = add(new THREE.PlaneGeometry(gw, 0.36), glass, 0, top + R, zc - 0.18);
    topGlass.rotation.x = -Math.PI / 2; topGlass.renderOrder = 2;
    const sideShape = new THREE.Shape();
    sideShape.moveTo(0, 0); sideShape.lineTo(R, 0); sideShape.absarc(0, 0, R, 0, Math.PI / 2, false); sideShape.lineTo(-0.36, R); sideShape.lineTo(-0.36, 0); sideShape.lineTo(0, 0);
    [-1, 1].forEach((sx) => {
      const sg = add(new THREE.ShapeGeometry(sideShape, 24), glass, sx * gw / 2, top, zc);
      sg.rotation.y = -Math.PI / 2; sg.renderOrder = 2;
      const edge = new THREE.Shape(); edge.moveTo(R + 0.012, 0); edge.absarc(0, 0, R + 0.012, 0, Math.PI / 2, false); edge.lineTo(-0.36, R + 0.012); edge.lineTo(-0.36, R - 0.006); edge.lineTo(0, R - 0.006); edge.absarc(0, 0, R - 0.006, Math.PI / 2, 0, true); edge.lineTo(R + 0.012, 0);
      const e = add(new THREE.ExtrudeGeometry(edge, { depth: 0.014, bevelEnabled: false, curveSegments: 24 }), steel, sx > 0 ? gw / 2 + 0.014 : -gw / 2, top, zc);
      e.rotation.y = -Math.PI / 2;
    });
    // warm LED line under the top glass
    add(new THREE.BoxGeometry(gw - 0.04, 0.012, 0.02), M({ color: '#fff', emissive: '#fff4e0', emissiveIntensity: 2.4 }), 0, top + R - 0.012, zc - 0.03);
    // a cup of the featured flavour, presented on the counter end
    if (feat === 'soft-serve') this.softServe(g, CW / 2 - 0.12, top + 0.37, 0.05);
    this.caseProps(g, top + 0.36, CD / 2 - 0.36 - 0.02 - 0.18, CW, i, feat === 'soft-serve');
  }

  rimGeo(w, d) {
    const shape = new THREE.Shape();
    const r = 0.012; const hw = w / 2, hd = d / 2;
    shape.moveTo(-hw + r, -hd); shape.lineTo(hw - r, -hd); shape.quadraticCurveTo(hw, -hd, hw, -hd + r); shape.lineTo(hw, hd - r); shape.quadraticCurveTo(hw, hd, hw - r, hd); shape.lineTo(-hw + r, hd); shape.quadraticCurveTo(-hw, hd, -hw, hd - r); shape.lineTo(-hw, -hd + r); shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const inner = new THREE.Path(); const iw = hw - 0.01, id = hd - 0.01;
    inner.moveTo(-iw, -id); inner.lineTo(-iw, id); inner.lineTo(iw, id); inner.lineTo(iw, -id); inner.lineTo(-iw, -id);
    shape.holes.push(inner);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  /* hand-sculpted gelato: a heaped mound with spatula ruffles, creamy noise and colour depth */
  gelatoGeo(w, d, seed, peak, def) {
    const sx = this.low ? 18 : 30, sz = this.low ? 36 : 60;
    const geo = new THREE.PlaneGeometry(w, d, sx, sz);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const base = new THREE.Color(def.c), dark = base.clone().multiplyScalar(0.72), fleck = def.fleck ? new THREE.Color(def.fleck) : null;
    const cols = new Float32Array(pos.count * 3);
    const hs = [];
    const ang = (hash(seed, 1, 3) - 0.5) * 1.2;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v) / w, z = pos.getZ(v) / d; // -0.5..0.5
      const bx = clamp(1 - Math.pow(Math.abs(2 * x), 2.4)), bz = clamp(1 - Math.pow(Math.abs(2 * z), 3.2));
      const e = Math.pow(bx, 0.5) * Math.pow(bz, 0.35);
      const n1 = fbm(x * 3 + seed, z * 3, seed, 3);
      const dome = e * peak * (1 - z * 0.25);
      const wave = (Math.sin(z * Math.PI * 5.2 + x * 6 + n1 * 3.5 + seed) * 0.5 + 0.5) * 0.042 * e + Math.pow(Math.max(0, Math.sin(z * Math.PI * 2.1 + seed * 0.7)), 3) * 0.03 * e;
      const rib = Math.pow(Math.abs(Math.sin((z * Math.cos(ang) + x * Math.sin(ang)) * 26 + n1 * 7)), 0.6) * 0.016 * e;
      const fine = (fbm(x * 18, z * 18, seed + 9, 3) - 0.5) * 0.005 * e;
      const h = dome + wave + rib + fine;
      pos.setY(v, h);
      hs.push(h);
      const t = clamp(0.55 + h / (peak * 1.8) + (n1 - 0.5) * 0.25);
      const c = dark.clone().lerp(base, t);
      if (fleck && fbm(x * 40, z * 40, seed + 4, 2) > 0.68) c.lerp(fleck, 0.85);
      cols[v * 3] = c.r; cols[v * 3 + 1] = c.g; cols[v * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    geo.userData.h = (x, z) => { // height sampler for garnish
      const xx = clamp(x / w + 0.5) * sx, zz = clamp(z / d + 0.5) * sz;
      const ix = Math.round(xx), iz = Math.round(zz);
      return hs[iz * (sx + 1) + ix] || 0;
    };
    return geo;
  }

  garnish(pan, type, PW, PD, seed, y0, hAt, dens = 1) {
    const R = rand(seed);
    const count = Math.max(4, Math.round((this.low ? 10 : 20) * dens));
    let geo, mats;
    if (type === 'pistachio') {
      geo = new THREE.IcosahedronGeometry(0.0065, 0); geo.scale(1, 0.7, 1.4);
      mats = P({ color: '#8fa24a', roughness: 0.55, clearcoat: 0.2 });
    } else if (type === 'strawberry') {
      geo = new THREE.SphereGeometry(0.013, 16, 12); const p = geo.attributes.position;
      for (let v = 0; v < p.count; v++) { const y = p.getY(v); p.setX(v, p.getX(v) * (1 - Math.max(0, -y) * 22)); p.setZ(v, p.getZ(v) * (1 - Math.max(0, -y) * 22)); }
      geo.computeVertexNormals(); geo.scale(1, 1.25, 0.6);
      mats = P({ color: '#c5172e', roughness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.15 });
    } else if (type === 'mango') {
      geo = new RoundedBoxGeometry(0.014, 0.014, 0.014, 2, 0.003);
      mats = P({ color: '#f39a1a', roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.3 });
    } else if (type === 'cookie') {
      geo = new THREE.DodecahedronGeometry(0.008, 0); geo.scale(1.3, 0.6, 1);
      mats = M({ color: '#2b1a12', roughness: 0.85 });
    } else if (type === 'nut') {
      geo = new THREE.SphereGeometry(0.007, 10, 8); geo.scale(1, 0.85, 1.1);
      mats = M({ color: '#9a6236', roughness: 0.6 });
    } else if (type === 'berry') {
      geo = new THREE.IcosahedronGeometry(0.008, 1);
      mats = P({ color: '#8f1530', roughness: 0.35, clearcoat: 0.7 });
    } else {
      geo = new THREE.BoxGeometry(0.022, 0.002, 0.013);
      mats = P({ color: '#2a150c', roughness: 0.3, clearcoat: 0.6 });
    }
    const im = new THREE.InstancedMesh(geo, mats, count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
    for (let k = 0; k < count; k++) {
      const x = (R() - 0.5) * PW * 0.6, z = (R() - 0.5) * PD * 0.7;
      const h = hAt(x, z);
      e.set(R() * 6, R() * 6, R() * 6);
      if (type === 'shard') e.set((R() - 0.5) * 1.6, R() * 6, (R() - 0.5) * 1.6);
      if (type === 'strawberry') e.set(Math.PI + (R() - 0.5) * 0.8, R() * 6, (R() - 0.5) * 0.8);
      q.setFromEuler(e); const s = 0.75 + R() * 0.5; sc.set(s, s, s);
      m4.compose(new THREE.Vector3(x, y0 + h + 0.004, z), q, sc);
      im.setMatrixAt(k, m4);
    }
    pan.add(im);
  }

  wafers(pan, y0, hAt) {
    const wf = M({ map: this.waffleTex(), color: '#e6b878', roughness: 0.7 });
    [[-0.03, 0.4], [0.035, -0.3]].forEach(([x, rz]) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.006), wf);
      w.position.set(x, y0 + hAt(x, 0.02) + 0.03, 0.02); w.rotation.set(-0.2, 0.2, rz); pan.add(w);
    });
  }

  flagTex(f) {
    const name = { 'fior-di-latte': 'Fior di Latte', 'dark-chocolate': 'Cioccolato', 'soft-serve': 'Fior di Latte', bluesky: 'Blue Sky', mint: 'Mint Choc' }[f] || f.charAt(0).toUpperCase() + f.slice(1);
    return canvasTex(256, 116, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = GELATO[f].c; g.fillRect(0, h - 16, w, 16);
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#2a2420'; g.textAlign = 'center';
      g.font = 'italic 500 34px "Source Serif 4", Georgia, serif'; g.fillText(name, w / 2, 58);
    });
  }

  /* cones, cups and tasting spoons standing on top of the gelato case */
  caseProps(g, y, z, CW, i, soft) {
    const steel = M({ color: '#d7dadb', metalness: 1, roughness: 0.25 });
    const waffle = M({ map: this.waffleTex(), roughness: 0.75, side: THREE.DoubleSide });
    const x0 = -CW / 2 + 0.22;
    // a stack of waffle cones in a steel ring
    const ring = this.add(new THREE.CylinderGeometry(0.06, 0.05, 0.05, 28, 1, true), steel, x0, y + 0.06, z, g); ring.material.side = THREE.DoubleSide;
    this.add(new THREE.CylinderGeometry(0.06, 0.06, 0.008, 28), steel, x0, y + 0.004, z, g);
    for (let k = 0; k < 6; k++) {
      const c = this.add(new THREE.ConeGeometry(0.038, 0.15, 24, 1, true), waffle, x0 + (k % 3 - 1) * 0.022, y + 0.13 + Math.floor(k / 3) * 0.02, z + (k < 3 ? -0.012 : 0.014), g);
      c.rotation.x = Math.PI; c.rotation.z = (k % 3 - 1) * 0.12;
    }
    // striped paper cups, stacked
    const cupTex = this.cupTex(ICE_ACC[i % ICE_ACC.length]);
    const cupG = new THREE.CylinderGeometry(0.04, 0.03, 0.055, 28, 1, true);
    for (let k = 0; k < 7; k++) this.add(cupG, M({ map: cupTex, roughness: 0.6, side: THREE.DoubleSide }), x0 + 0.2, y + 0.03 + k * 0.012, z, g);
    // jar of coloured tasting spoons
    if (!soft) {
      const jx = CW / 2 - 0.24;
      const jar = this.add(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 24, 1, true), P({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), jx, y + 0.045, z, g);
      const cols = ['#26b3a0', '#ffc23a', '#4fb0ee', '#ff7b5c', '#7fc65a'];
      for (let k = 0; k < 10; k++) {
        const sp = this.add(new THREE.BoxGeometry(0.006, 0.11, 0.002), M({ color: cols[k % 5], roughness: 0.4 }), jx + Math.cos(k) * 0.015, y + 0.07, z + Math.sin(k) * 0.015, g);
        sp.rotation.set(Math.sin(k * 2) * 0.25, k, Math.cos(k * 3) * 0.25);
      }
      // a little brass bell for service
      this.add(new THREE.SphereGeometry(0.03, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: '#d2ad62', metalness: 1, roughness: 0.22 }), jx - 0.16, y + 0.004, z, g);
    }
  }

  cupTex(acc) {
    return canvasTex(256, 64, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      c.fillStyle = acc; for (let k = 0; k < w; k += 32) { c.beginPath(); c.moveTo(k, h); c.lineTo(k + 12, h); c.lineTo(k + 26, 0); c.lineTo(k + 14, 0); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, 0, w, 4);
    });
  }

  spatula(steel) {
    const g = new THREE.Group();
    const blade = new THREE.Shape();
    blade.moveTo(-0.03, 0); blade.lineTo(0.03, 0); blade.quadraticCurveTo(0.036, 0.06, 0.02, 0.09); blade.lineTo(-0.02, 0.09); blade.quadraticCurveTo(-0.036, 0.06, -0.03, 0);
    const b = new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.002, bevelEnabled: false }), steel); b.position.y = -0.09; g.add(b);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.2, 12), M({ color: '#2a2622', roughness: 0.4 })); h.position.y = 0.1; g.add(h);
    return g;
  }

  softServe(g, x, y, z) {
    // waffle cones in a little brass holder on top of the case
    const cone = new THREE.ConeGeometry(0.035, 0.14, 24, 1, true); cone.rotateX(Math.PI);
    const waffle = M({ map: this.waffleTex(), roughness: 0.75, side: THREE.DoubleSide });
    const swirl = this.swirlGeo();
    const cream = P({ color: '#f6efe2', roughness: 0.4, clearcoat: 0.25, sheen: 0.5, normalMap: tex('cream-n.webp', { srgb: false, rep: [3, 3] }), normalScale: new THREE.Vector2(0.25, 0.25) });
    [-0.06, 0.06].forEach((dx, k) => {
      const c = this.add(cone, waffle, x + dx - 0.05, y + 0.07, z, g);
      const s = this.add(swirl, cream, x + dx - 0.05, y + 0.14, z, g); s.rotation.y = k * 2;
    });
  }

  swirlGeo() {
    if (this._swirl) return this._swirl;
    const pts = [];
    const turns = 3.3, N = 160;
    for (let k = 0; k <= N; k++) {
      const t = k / N; const a = t * turns * Math.PI * 2; const r = 0.032 * (1 - t * 0.85);
      pts.push(new THREE.Vector3(Math.cos(a) * r, t * 0.11, Math.sin(a) * r));
    }
    const path = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(path, 240, 0.017, 14, false);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    // taper the tube toward the tip
    for (let v = 0; v < p.count; v++) {
      const u = uv.getX(v); const c = path.getPoint(u); const k = 1 - u * 0.75;
      p.setXYZ(v, c.x + (p.getX(v) - c.x) * k, c.y + (p.getY(v) - c.y) * k, c.z + (p.getZ(v) - c.z) * k);
    }
    geo.computeVertexNormals();
    this._swirl = geo; return geo;
  }

  waffleTex() {
    if (this._waffle) return this._waffle;
    this._waffle = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#d29a55'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#a8692e'; g.lineWidth = 7;
      for (let i = -w; i < w * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
    });
    return this._waffle;
  }

  /* ---------- chocolaterie counter top ---------- */
  chocTop(g, it, i, CW, CD, CH, brass) {
    const top = CH + 0.05;
    const add = (geo, mat, x, y, z) => this.add(geo, mat, x, y, z, g);
    const wood = P({ map: tex('walnut.webp', { rep: [1, 0.4] }), color: '#a87850', roughness: 0.5, clearcoat: 0.3 });
    // left: glass cloche over a board of truffles
    const cl = new THREE.Group(); cl.position.set(-0.66, top, 0); cl.scale.setScalar(1.15); g.add(cl);
    this.cloche(cl, 0, 0, 0.0, i);
    // right: secondary product
    const hero = it.slug;
    if (hero === 'bar') { this.bars(g, 0.0, top, 0.02, true, 1.45); this.jar(g, 0.66, top, 0.0, 1.3); }
    else if (hero === 'drops') { this.jar(g, -0.02, top, 0.0, 1.6); this.bowlDrops(g, 0.62, top, 0.08, 1.4); }
    else {
      // a walnut board with cups
      add(new RoundedBoxGeometry(0.78, 0.025, 0.36, 2, 0.008), wood, 0.12, top + 0.0125, 0.06);
      const s0 = 1;
      const style = hero === 'dark-pour' ? 'dark' : hero === 'cloud' ? 'cloud' : hero === 'molten' ? 'milk' : 'signature';
      const cups = style === 'dark' ? [[-0.1, 0.05, 0.75], [0.12, 0.08, 0.75]] : [[-0.12, 0.05, 1], [0.16, 0.09, 1]];
      cups.forEach(([x, z, s], k) => this.cup(g, 0.12 + x * 1.2, top + 0.025, z, s * 1.35, style, i * 5 + k));
      if (style === 'dark') this.jug(g, 0.46, top + 0.025, 0.02, 1.35);
      this.bars(g, 0.74, top, 0.02, false, 1.3);
    }
  }

  cloche(g, x, y, z, seed) {
    const add = (geo, mat, px, py, pz) => this.add(geo, mat, px, py, pz, g);
    const wood = P({ map: tex('walnut.webp', { rep: [1, 1] }), color: '#a87850', roughness: 0.45, clearcoat: 0.4 });
    add(new THREE.CylinderGeometry(0.25, 0.26, 0.03, 48), wood, x, y + 0.015, z);
    // truffles: cocoa-dusted, glossy dark, and white drizzle
    const R = rand(seed * 97 + 3);
    const tGeo = new THREE.SphereGeometry(0.019, 20, 14); const p = tGeo.attributes.position;
    for (let v = 0; v < p.count; v++) { const s = 1 + (vnoise(p.getX(v) * 300, p.getZ(v) * 300 + p.getY(v) * 200, 2) - 0.5) * 0.12; p.setXYZ(v, p.getX(v) * s, p.getY(v) * s * 0.92, p.getZ(v) * s); }
    tGeo.computeVertexNormals();
    const kinds = [
      P({ color: '#5a3322', roughness: 0.95, normalMap: tex('cocoa-n.webp', { srgb: false, rep: [1, 1] }), normalScale: new THREE.Vector2(0.8, 0.8) }),
      P({ color: '#2a140b', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }),
      P({ color: '#efe3cf', roughness: 0.5, clearcoat: 0.3 }),
    ];
    const per = this.low ? 6 : 9;
    kinds.forEach((mat, k) => {
      const im = new THREE.InstancedMesh(tGeo, mat, per);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let n = 0; n < per; n++) {
        const idx = k * per + n; const a = idx * 2.399 + R() * 0.2; const rr = 0.04 + Math.sqrt(idx / (per * 3)) * 0.17;
        const yy = idx < per * 3 - 4 ? 0 : 0.035;
        q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6));
        m4.compose(new THREE.Vector3(x + Math.cos(a) * rr, y + 0.03 + 0.018 + yy, z + Math.sin(a) * rr), q, new THREE.Vector3(1, 1, 1));
        im.setMatrixAt(n, m4);
      }
      g.add(im);
    });
    // glass dome (lathe) + brass knob
    const prof = [];
    for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI / 2; prof.push(new THREE.Vector2(Math.cos(a) * 0.235 + 0.0001, Math.sin(a) * 0.3)); }
    const dome = add(new THREE.LatheGeometry(prof, 48), P({ color: '#ffffff', roughness: 0.02, transparent: true, opacity: 0.14, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false }), x, y + 0.03, z);
    dome.renderOrder = 2;
    add(new THREE.SphereGeometry(0.022, 20, 14), M({ color: this.T.brass, metalness: 1, roughness: 0.25 }), x, y + 0.345, z);
  }

  cupGeo() {
    if (this._cup) return this._cup;
    const pts = [[0, 0], [0.026, 0], [0.03, 0.004], [0.034, 0.02], [0.043, 0.055], [0.048, 0.078], [0.046, 0.08], [0.041, 0.056], [0.032, 0.022], [0.026, 0.008], [0, 0.008]]
      .map(([a, b]) => new THREE.Vector2(a, b));
    const cup = new THREE.LatheGeometry(pts, 48);
    const handle = new THREE.TorusGeometry(0.02, 0.0045, 10, 24, Math.PI * 1.2); handle.rotateZ(-Math.PI * 0.6); handle.translate(0.052, 0.045, 0);
    const saucer = new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.078, 0.006], [0.08, 0.01], [0.074, 0.008], [0.03, 0.004], [0, 0.004]].map(([a, b]) => new THREE.Vector2(a, b)), 48);
    this._cup = { cup: mergeGeometries([cup, handle]), saucer };
    return this._cup;
  }

  cup(g, x, y, z, s, style, seed) {
    const add = (geo, mat, px, py, pz) => this.add(geo, mat, px, py, pz, g);
    const C = this.cupGeo();
    const ceramic = P({ color: '#f6f1ea', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.scale.setScalar(s); grp.rotation.y = seed * 1.3; g.add(grp);
    const a = (geo, mat, px, py, pz) => this.add(geo, mat, px, py, pz, grp);
    a(C.saucer, ceramic, 0, 0, 0);
    a(C.cup, ceramic, 0, 0.006, 0);
    const choc = P({ color: style === 'milk' ? '#7a4a2c' : '#3e2014', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const liquid = a(new THREE.CircleGeometry(0.0445, 40), choc, 0, 0.078, 0); liquid.rotation.x = -Math.PI / 2;
    const R = rand(seed * 13 + 1);
    if (style === 'signature' || style === 'cloud') {
      // whipped cocoa cream dome + shavings
      const domeG = new THREE.SphereGeometry(style === 'cloud' ? 0.046 : 0.036, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const p = domeG.attributes.position;
      for (let v = 0; v < p.count; v++) { const n = vnoise(p.getX(v) * 160, p.getZ(v) * 160, seed) - 0.5; const k = 1 + n * 0.16; p.setXYZ(v, p.getX(v) * k, p.getY(v) * (style === 'cloud' ? 1.2 : 0.8) * k, p.getZ(v) * k); }
      domeG.computeVertexNormals();
      a(domeG, P({ color: style === 'cloud' ? '#e7d2bd' : '#f4ece0', roughness: 0.62, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), normalMap: tex('cream-n.webp', { srgb: false, rep: [2, 2] }), normalScale: new THREE.Vector2(0.5, 0.5) }), 0, 0.077, 0);
      const sh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.0015, 0.004), P({ color: '#3a1d10', roughness: 0.35, clearcoat: 0.5 }), 14);
      const m4 = new THREE.Matrix4();
      for (let k = 0; k < 14; k++) { const ang = R() * 6.28, rr = R() * 0.025; m4.compose(new THREE.Vector3(Math.cos(ang) * rr, 0.077 + (style === 'cloud' ? 0.05 : 0.026) - rr * 0.6, Math.sin(ang) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 1.2, R() * 6, (R() - 0.5) * 1.2)), new THREE.Vector3(1, 1, 1)); sh.setMatrixAt(k, m4); }
      grp.add(sh);
    } else if (style === 'milk') {
      // marshmallows
      const mm = new THREE.InstancedMesh(new RoundedBoxGeometry(0.016, 0.014, 0.016, 2, 0.005), P({ color: '#fbf6ef', roughness: 0.75, sheen: 0.6 }), 6);
      const m4 = new THREE.Matrix4();
      for (let k = 0; k < 6; k++) { const ang = k * 1.05 + R(), rr = 0.012 + R() * 0.018; m4.compose(new THREE.Vector3(Math.cos(ang) * rr, 0.082, Math.sin(ang) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler(R(), R() * 6, R())), new THREE.Vector3(1, 1, 1)); mm.setMatrixAt(k, m4); }
      grp.add(mm);
    } else {
      // dark pour: a glossy ring of crema on the surface
      const ring = a(new THREE.RingGeometry(0.028, 0.044, 40), P({ color: '#5a321e', roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0.7 }), 0, 0.0785, 0); ring.rotation.x = -Math.PI / 2;
    }
    // a teaspoon on the saucer
    const spoon = new THREE.Group();
    const bowl = new THREE.SphereGeometry(0.009, 16, 10); bowl.scale(1, 0.3, 1.5);
    this.add(bowl, M({ color: '#d8dadb', metalness: 1, roughness: 0.2 }), 0, 0.006, 0, spoon);
    const handle = this.add(new THREE.BoxGeometry(0.004, 0.002, 0.06), M({ color: '#d8dadb', metalness: 1, roughness: 0.2 }), 0, 0.007, 0.04, spoon);
    spoon.position.set(0.058, 0.004, 0.0); spoon.rotation.y = 0.5; grp.add(spoon);
    // steam
    if (!this.low) {
      const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.steamTex(), transparent: true, opacity: 0.0, depthWrite: false, color: '#ffffff' }));
      st.scale.set(0.09, 0.2, 1); st.position.set(0, 0.18, 0); grp.add(st);
      (this.steam = this.steam || []).push({ s: st, seed: R() * 10 });
    }
  }

  steamTex() {
    if (this._steam) return this._steam;
    this._steam = canvasTex(64, 160, (g, w, h) => {
      for (let i = 0; i < 26; i++) {
        const y = h - i * 6, x = w / 2 + Math.sin(i * 0.5) * 8;
        const r = g.createRadialGradient(x, y, 0, x, y, 14 + i * 0.4);
        r.addColorStop(0, `rgba(255,255,255,${0.12 * (1 - i / 26)})`); r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r; g.fillRect(0, 0, w, h);
      }
    });
    return this._steam;
  }

  jug(g0, x0, y0, z0, sc = 1) {
    const g = new THREE.Group(); g.position.set(x0, y0, z0); g.scale.setScalar(sc); g0.add(g);
    const x = 0, y = 0, z = 0;
    const pts = [[0, 0], [0.032, 0], [0.036, 0.01], [0.036, 0.06], [0.03, 0.085], [0.034, 0.1], [0.031, 0.1], [0.027, 0.085], [0.032, 0.06], [0.032, 0.01], [0, 0.006]].map(([a, b]) => new THREE.Vector2(a, b));
    const m = this.add(new THREE.LatheGeometry(pts, 40), M({ color: '#c47a4c', metalness: 1, roughness: 0.25 }), x, y, z, g);
    const h = this.add(new THREE.TorusGeometry(0.022, 0.004, 8, 20, Math.PI), M({ color: '#c47a4c', metalness: 1, roughness: 0.25 }), x - 0.038, y + 0.055, z, g); h.rotation.z = Math.PI / 2;
  }

  barGeo() {
    if (this._bar) return this._bar;
    const parts = [new RoundedBoxGeometry(0.075, 0.006, 0.15, 2, 0.002)];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
      const b = new RoundedBoxGeometry(0.0225, 0.007, 0.0225, 2, 0.003); b.translate(-0.025 + c * 0.025, 0.006, -0.0625 + r * 0.025); parts.push(b);
    }
    this._bar = mergeGeometries(parts.map((p) => p.toNonIndexed ? p.toNonIndexed() : p));
    return this._bar;
  }

  bars(g0, x0, y0, z0, big, sc = 1) {
    const g = new THREE.Group(); g.position.set(x0, y0, z0); g.scale.setScalar(sc); g0.add(g);
    const x = 0, y = 0, z = 0;
    const chocMat = P({ color: '#341a0e', roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.18 });
    const wrap = M({ map: this.wrapTex(), roughness: 0.85 });
    const band = M({ color: this.T.brass, metalness: 1, roughness: 0.3 });
    const stack = big ? 5 : 3;
    for (let k = 0; k < stack; k++) {
      const w = this.add(new THREE.BoxGeometry(0.082, 0.012, 0.158), wrap, x + (k % 2 ? 0.004 : -0.004), y + 0.006 + k * 0.0125, z, g);
      w.rotation.y = (k % 2 ? 1 : -1) * 0.05;
    }
    this.add(new THREE.BoxGeometry(0.084, 0.0125, 0.03), band, x, y + 0.006 + (stack - 1) * 0.0125, z + 0.035, g);
    // an unwrapped, snapped bar leaning on the stack
    const b = this.add(this.barGeo(), chocMat, x + (big ? 0.13 : 0.1), y + 0.04, z + 0.02, g);
    b.rotation.set(-0.15, 0.3, 1.2);
    if (big) { const b2 = this.add(this.barGeo(), chocMat, x - 0.15, y + 0.004, z + 0.06, g); b2.rotation.y = 0.5; }
  }

  wrapTex() {
    if (this._wrap) return this._wrap;
    this._wrap = canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#c8a77c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '90,60,30' : '255,240,220'},${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.fillStyle = '#2a170d'; g.textAlign = 'center';
      g.font = '500 44px "Source Serif 4", Georgia, serif'; g.fillText('HOKKAI', w / 2, h / 2 - 10);
      g.font = '700 22px Manrope, sans-serif'; g.fillText('100% PURE CACAO', w / 2, h / 2 + 28);
    });
    return this._wrap;
  }

  dropsMesh(count, placer, seed) {
    const geo = new THREE.SphereGeometry(0.0075, 12, 8); geo.scale(1, 0.55, 1);
    const im = new THREE.InstancedMesh(geo, P({ color: '#2c150b', roughness: 0.3, clearcoat: 0.7 }), count);
    const R = rand(seed), m4 = new THREE.Matrix4();
    for (let k = 0; k < count; k++) { m4.compose(placer(R, k), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(k, m4); }
    return im;
  }

  jar(g, x, y, z, s = 1) {
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.scale.setScalar(s); g.add(grp);
    const pts = [[0, 0], [0.055, 0], [0.06, 0.008], [0.06, 0.15], [0.05, 0.165], [0.048, 0.175]].map(([a, b]) => new THREE.Vector2(a, b));
    const glass = this.add(new THREE.LatheGeometry(pts, 40), P({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.18, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, grp);
    glass.renderOrder = 2;
    this.add(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 40), M({ color: this.T.brass, metalness: 1, roughness: 0.28 }), 0, 0.186, 0, grp);
    const label = this.add(new THREE.CylinderGeometry(0.0605, 0.0605, 0.05, 40, 1, true, -0.7, 1.4), M({ map: this.wrapTex(), roughness: 0.8 }), 0, 0.08, 0, grp);
    grp.add(this.dropsMesh(this.low ? 70 : 140, (R, k) => { const a = R() * 6.28, r = Math.sqrt(R()) * 0.05; return new THREE.Vector3(Math.cos(a) * r, 0.01 + (k / 140) * 0.13, Math.sin(a) * r); }, 77));
  }

  bowlDrops(g0, x0, y0, z0, sc = 1) {
    const g = new THREE.Group(); g.position.set(x0, y0, z0); g.scale.setScalar(sc); g0.add(g);
    const x = 0, y = 0, z = 0;
    const pts = [[0, 0], [0.04, 0], [0.07, 0.03], [0.08, 0.05], [0.076, 0.05], [0.066, 0.032], [0.038, 0.006], [0, 0.006]].map(([a, b]) => new THREE.Vector2(a, b));
    this.add(new THREE.LatheGeometry(pts, 40), P({ color: '#f3eee6', roughness: 0.2, clearcoat: 1 }), x, y, z, g);
    g.add(this.dropsMesh(40, (R) => { const a = R() * 6.28, r = Math.sqrt(R()) * 0.06; return new THREE.Vector3(x + Math.cos(a) * r, y + 0.012 + (0.06 - r) * 0.5 + R() * 0.01, z + Math.sin(a) * r); }, 55));
  }

  /* ================= interaction ================= */
  bindPointer() {
    const el = this.renderer.domElement;
    const ray = new THREE.Raycaster(), v = new THREE.Vector2();
    const tip = document.createElement('div');
    tip.className = 'hall__tip'; tip.setAttribute('aria-hidden', 'true');
    tip.innerHTML = this.proc ? '<b></b><span>Walk to this step →</span>' : '<b></b><span>View details ↗</span>';
    this.view.appendChild(tip);
    const tipName = tip.querySelector('b');
    const hit = (e) => {
      const r = el.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, this.cam);
      // ignore light glows, sprites and see-through glass; the first solid thing
      // under the pointer decides. Anything that belongs to a counter — its photo,
      // name plate, gelato, glass case or the counter itself — opens that product.
      const h = ray.intersectObjects(this.pick, true).find((x) => {
        const m = x.object.material;
        if (x.object.isSprite || !m) return false;
        if (m.blending === THREE.AdditiveBlending) return false;
        if (m.transparent && m.opacity < 0.6 && !x.object.userData.click) return false;
        if (m.depthWrite === false && !x.object.userData.click) return false;
        return true;
      });
      if (!h || h.distance > 16) return -1;
      let o = h.object; while (o && o.userData.station === undefined) o = o.parent;
      return o ? o.userData.station : -1;
    };
    let down = null;
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    el.addEventListener('pointerup', (e) => {
      if (!down) return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
      if (d > 10) return; const i = hit(e); if (i >= 0) { this.opened = performance.now(); this.open(i); }
    });
    el.addEventListener('click', (e) => {
      if (this.opened && performance.now() - this.opened < 400) return;
      const i = hit(e); if (i >= 0) this.open(i);
    });
    let raf = 0;
    el.addEventListener('pointermove', (e) => {
      if (raf || e.pointerType === 'touch') return;
      const ev = { clientX: e.clientX, clientY: e.clientY };
      raf = requestAnimationFrame(() => {
        raf = 0; const i = hit(ev);
        el.style.cursor = i >= 0 ? 'pointer' : '';
        this.view.classList.toggle('is-pointing', i >= 0);
        this.hover = i;
        if (i >= 0) {
          const r = this.view.getBoundingClientRect();
          tip.style.transform = `translate3d(${(ev.clientX - r.left + 16).toFixed(0)}px, ${(ev.clientY - r.top + 18).toFixed(0)}px, 0)`;
          tipName.textContent = this.items[i].name;
        }
      });
    });
    el.addEventListener('pointerleave', () => { this.hover = -1; el.style.cursor = ''; this.view.classList.remove('is-pointing'); });
  }

  /* ================= camera / scroll ================= */
  mapX(dist) { return 14 + (dist / (this.L - 4)) * 172; }

  resize() {
    if (!this.renderer) return;
    const w = this.view.clientWidth, h = this.view.clientHeight;
    const g = this.geom();
    this.G.VIEW = g.VIEW; this.G.FOV = g.FOV;
    this.cam.fov = g.FOV; this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
    if (this.reflector) {
      const pr = this.renderer.getPixelRatio();
      this.reflector.getRenderTarget().setSize(Math.round(w * pr * 0.5), Math.round(h * pr * 0.5));
    }
    this.layout();
  }

  layout() {
    const vh = window.innerHeight;
    this.top = this.sec.getBoundingClientRect().top + window.scrollY;
    this.len = Math.max(1, this.sec.offsetHeight - vh);
    const G = this.G;
    this.camMax = -this.zs[this.zs.length - 1] + G.START - G.VIEW;
    this.stops = this.zs.map((z) => clamp((-z + G.START - G.VIEW) / this.camMax));
  }

  nearest() {
    const p = clamp((window.scrollY - this.top) / this.len);
    let best = 0, bd = 9;
    this.stops.forEach((s, i) => { const d = Math.abs(s - p); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  go(i) {
    i = Math.max(0, Math.min(this.items.length - 1, i));
    const y = this.top + this.stops[i] * this.len;
    window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo(0, y);
  }

  open(i) { if (this.onOpen) this.onOpen(this.items, i); else this.go(i); }
  snap() { this.layout(); this.camZ = null; }

  tick(now) {
    const dt = Math.min(3, (now - this.lastT) / 16.67);
    this.lastT = now;
    if (!this.active || !this.ready || this.sec.closest('[hidden]')) return;
    const G = this.G;
    const p = clamp((window.scrollY - this.top) / this.len);
    const target = p * this.camMax;
    const k = reduce ? 1 : 1 - Math.pow(1 - 0.06, dt);
    if (this.camZ == null) this.camZ = target;
    this.camZ += (target - this.camZ) * k;
    const camWorldZ = G.START - this.camZ;

    // turn toward the counter you are approaching, drift to its side
    let yawT = 0, xT = 0, near = 0, nd = 1e9;
    this.stations.forEach((st, i) => {
      const dist = camWorldZ - st.z;
      const w = smooth(G.VIEW + 4.2, G.VIEW, dist) * (1 - smooth(G.VIEW - 0.6, G.VIEW - 2.6, dist));
      yawT += -st.side * 19 * w;
      xT += st.side * 0.55 * w;
      if (Math.abs(dist - G.VIEW) < nd) { nd = Math.abs(dist - G.VIEW); near = i; }
    });
    this.lx += (this.mx - this.lx) * 0.05; this.ly += (this.my - this.ly) * 0.05;
    yawT += -this.lx * 4;
    const kk = reduce ? 1 : 1 - Math.pow(1 - 0.05, dt);
    this.yaw += (yawT - this.yaw) * kk;
    this.camX += (xT - this.camX) * kk;
    const bob = reduce ? 0 : Math.sin(this.camZ * 1.4) * 0.008;
    this.cam.position.set(this.camX, G.EYE + bob, camWorldZ);
    this.cam.rotation.set((-6 - this.ly * 3) * DEG, this.yaw * DEG, 0);

    // spotlights follow the three closest counters
    const order = this.stations.map((st, i) => [Math.abs(camWorldZ - G.VIEW - st.z), i]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    order.forEach(([, i], n) => {
      const st = this.stations[i], l = this.spots[n];
      const fx = Math.sin(-st.side * G.ROT * DEG), fz = Math.cos(-st.side * G.ROT * DEG);
      l.position.set(st.g.position.x + fx * 1.2, G.H - 0.1, st.z + fz * 1.2);
      l.target.position.set(st.g.position.x - fx * 0.2, 0.9, st.z - fz * 0.2);
    });

    // hover glow on the framed photograph
    this.stations.forEach((st, i) => {
      const on = this.hover === i ? 1 : 0;
      st.hv = (st.hv || 0) + (on - (st.hv || 0)) * 0.12;
      st.frameMats[0].emissiveIntensity = (st.base || 0.16) + st.hv * 0.1;
      st.wash.material.opacity = (this.kind === 'ice' ? 0.28 : 0.4) + st.hv * 0.2;
    });
    if (this.steam) this.steam.forEach((o, n) => {
      const t = now / 1000 + o.seed;
      o.s.material.opacity = 0.35 + Math.sin(t * 0.9) * 0.15;
      o.s.position.x = Math.sin(t * 0.7) * 0.01;
      o.s.material.rotation = Math.sin(t * 0.5) * 0.15;
    });

    // key light + its shadow box travel with you
    const fx = Math.sin(this.cam.rotation.y), fz = Math.cos(this.cam.rotation.y);
    const tx = this.cam.position.x - fx * 3.2, tz = this.cam.position.z - fz * 3.2;
    this.key.target.position.set(tx, 0, tz);
    this.key.position.set(tx - 2.5, 9, tz + 3.5);
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.cam);

    this.titleEl.style.opacity = (1 - smooth(0.02, 0.12, p)).toFixed(3);
    if (this.stepEl) this.stepEl.style.opacity = smooth(0.08, 0.16, p).toFixed(3);
    this.titleEl.style.transform = `translate3d(0, ${(smooth(0.02, 0.12, p) * -20).toFixed(1)}px, 0)`;
    this.you.setAttribute('cx', this.mapX(this.camZ + G.VIEW).toFixed(1));
    this.you.setAttribute('cy', (32 + (this.camX / 0.5) * 9).toFixed(1));
    if (near !== this.cur) {
      this.cur = near;
      this.countEl.textContent = `${pad(near + 1)} / ${pad(this.items.length)}`;
      [...this.dotsEl.children].forEach((c, i) => c.classList.toggle('is-on', i === near));
    }
  }
}

function hasGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

window.HokkaiHall = function HokkaiHall(sec, items, onOpen) {
  // opened straight from the folder (file://) browsers block photos inside WebGL — use the CSS hall
  if (hasGL() && !window.__cssHall && location.protocol !== 'file:') { try { return new Hall3D(sec, items, onOpen); } catch (e) { console.warn('3D hall unavailable, using CSS hall', e); } }
  return new CSSHall(sec, items, onOpen);
};
