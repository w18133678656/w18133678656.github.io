import * as THREE from 'three';
import { EffectComposer } from '../vendor/three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/examples/jsm/postprocessing/OutputPass.js';

const TREE_H = 7.3;
const TREE_R = 3.0;
const GOLD = 0xf3d18a;

const PET_DEFS = [
  { key: 'rabbit',   name: '小兔',   ribbon: 0xc9403f, glow: 0xffd6a0 },
  { key: 'fox',      name: '小狐狸', ribbon: 0xd06a2c, glow: 0xffc27a, type: 'gold' },
  { key: 'dog',      name: '小狗',   ribbon: 0x3f7d5a, glow: 0xa8e6c8 },
  { key: 'pig',      name: '小猪',   ribbon: 0xd98a9c, glow: 0xffc9d6 },
  { key: 'cat',      name: '小猫',   ribbon: 0x5a6ea8, glow: 0xb8c8ff },
  { key: 'sheep',    name: '小羊',   ribbon: 0xc9b06a, glow: 0xfff0c8 },
  { key: 'tiger',    name: '小虎',   ribbon: 0xb3542a, glow: 0xffb27a, type: 'gold' },
  { key: 'snake',    name: '小蛇',   ribbon: 0x4f8f5f, glow: 0xbff0b0, type: 'frost' },
  { key: 'frog',     name: '小蛙',   ribbon: 0x7f9c3e, glow: 0xd6f09a, type: 'frost' },
  { key: 'elephant', name: '小象',   ribbon: 0x4477a8, glow: 0xaad4ff },
  { key: 'duck',     name: '小鸭',   ribbon: 0xd9a441, glow: 0xffe7a8 },
  { key: 'parrot',   name: '小鹦鹉', ribbon: 0x3f8f7a, glow: 0x9ff0dc, type: 'gold' },
  { key: 'deer',     name: '小鹿',   ribbon: 0xa8653f, glow: 0xffd0a0 },
  { key: 'mouse',    name: '小鼠',   ribbon: 0x9a8f9c, glow: 0xe8dcf0 },
];

const GIFT_COLORS = [
  [0xa8142c, 0xf3d18a],
  [0x0e5138, 0xf3d18a],
  [0x1c3f8f, 0xdfe6ff],
  [0xd9a441, 0xa8142c],
  [0x8f2643, 0xf6eeda],
  [0x245c4a, 0xc9403f],
  [0x6f2a55, 0xf3d18a],
];

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/* ------------------------------------------------------------------ */
/*  small helpers                                                      */
/* ------------------------------------------------------------------ */

function makeGlowTexture(size = 128, inner = 1.0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(255,255,255,${inner})`);
  g.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.05)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStarGlowTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.translate(size / 2, size / 2);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.1, 'rgba(255,255,255,0.7)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
  ctx.fill();
  // crossed rays
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    const r = ctx.createLinearGradient(-size / 2, 0, size / 2, 0);
    r.addColorStop(0, 'rgba(255,255,255,0)');
    r.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r;
    ctx.fillRect(-size / 2, -size * 0.012, size, size * 0.024);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGroundTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, '#e8eeff');
  g.addColorStop(0.35, '#c3d2f2');
  g.addColorStop(0.7, '#7186b8');
  g.addColorStop(1, '#1b2745');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // faint drifts
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.pow(Math.random(), 0.6) * size * 0.46;
    const x = size / 2 + Math.cos(a) * r;
    const y = size / 2 + Math.sin(a) * r;
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.random() * 22 + 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCandyTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f1e3';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#c22b3e';
  ctx.lineWidth = 26;
  ctx.lineCap = 'butt';
  for (let i = -128; i < 256; i += 52) {
    ctx.beginPath();
    ctx.moveTo(i, 128);
    ctx.lineTo(i + 128, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  return tex;
}

function makeNeedleTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0a2a1b';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 520; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 16;
    ctx.fillStyle = `rgba(${6 + Math.random() * 12},${30 + Math.random() * 24},${18 + Math.random() * 18},0.35)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.3;
    const len = 3 + Math.random() * 10;
    const g = 28 + Math.random() * 75;
    ctx.strokeStyle = `rgba(${g * 0.45},${g + 22},${g * 0.72},${0.22 + Math.random() * 0.5})`;
    ctx.lineWidth = 0.6 + Math.random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(210,230,255,${0.08 + Math.random() * 0.3})`;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 0.6 + Math.random() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeMoonTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const r = size * 0.42;
  const g = ctx.createRadialGradient(cx - r * 0.25, cx - r * 0.25, r * 0.1, cx, cx, r);
  g.addColorStop(0, '#fffdf2');
  g.addColorStop(0.55, '#e8edf7');
  g.addColorStop(1, '#b9c6de');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.sqrt(Math.random()) * r * 0.78;
    const x = cx + Math.cos(a) * rr;
    const y = cx + Math.sin(a) * rr;
    const cr = 3 + Math.random() * 16;
    ctx.fillStyle = `rgba(120,134,158,${0.12 + Math.random() * 0.18})`;
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBarkTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a2618';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256;
    const w = 2 + Math.random() * 9;
    const shade = 20 + Math.random() * 45;
    ctx.strokeStyle = `rgba(${shade},${shade * 0.68},${shade * 0.45},${0.25 + Math.random() * 0.4})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    let y = -10;
    ctx.moveTo(x, y);
    while (y < 522) {
      y += 20 + Math.random() * 40;
      ctx.lineTo(x + Math.sin(y * 0.03 + i) * 3, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(10,6,3,${0.2 + Math.random() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 256, Math.random() * 512, 2 + Math.random() * 5, 8 + Math.random() * 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.2);
  return tex;
}

function makeLogTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4b2f1b';
  ctx.fillRect(0, 0, 256, 256);
  const logH = 42;
  for (let y = 0; y < 256; y += logH) {
    const shade = 62 + Math.random() * 26;
    ctx.fillStyle = `rgb(${shade},${shade * 0.62},${shade * 0.38})`;
    ctx.fillRect(0, y + 2, 256, logH - 4);
    ctx.fillStyle = 'rgba(15,8,4,0.75)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(255,210,160,0.12)';
    ctx.fillRect(0, y + 4, 256, 2);
    // grain
    for (let i = 0; i < 7; i++) {
      ctx.strokeStyle = `rgba(30,16,8,${0.12 + Math.random() * 0.18})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      const yy = y + 8 + Math.random() * (logH - 16);
      ctx.moveTo(0, yy);
      for (let x = 0; x <= 256; x += 32) ctx.lineTo(x, yy + Math.sin(x * 0.04 + i) * 2);
      ctx.stroke();
    }
    // knot
    if (Math.random() < 0.5) {
      const kx = Math.random() * 256;
      const ky = y + logH / 2;
      ctx.fillStyle = 'rgba(28,14,6,0.7)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,22,10,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 9, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.6, 1.2);
  return tex;
}

function makeFrostTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 40 + Math.random() * 88;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    const rad = 4 + Math.random() * 22;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(235,248,255,${0.35 + Math.random() * 0.4})`);
    g.addColorStop(1, 'rgba(200,235,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // crystalline needles
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 60 + Math.random() * 65;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (8 + Math.random() * 18), y + Math.sin(a) * (8 + Math.random() * 18));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function starShape(outer = 0.5, inner = 0.2, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/* ------------------------------------------------------------------ */
/*  World                                                              */
/* ------------------------------------------------------------------ */

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    // Touch devices go straight into the conservative tier before the first
    // frame — there is no "sample the frame rate, then switch" pass.
    let coarsePointer = false;
    try {
      coarsePointer =
        window.matchMedia('(pointer: coarse)').matches ||
        (navigator.maxTouchPoints || 0) > 0 ||
        'ontouchstart' in window;
    } catch {
      coarsePointer = (navigator.maxTouchPoints || 0) > 0;
    }
    this.isTouch = coarsePointer;
    this.lowPower = coarsePointer || window.innerWidth < 760 || window.innerHeight < 520;
    this.time = 0;
    this.mode = 'title';
    this.pointer = new THREE.Vector2(0, 0);
    this.pointerSmooth = new THREE.Vector2(0, 0);
    this.lit = 1;
    this.litTarget = 1;
    this.placedCount = 0;
    this.snowBoost = 1;
    this.aurora = 0;
    this.auroraTarget = 0;
    this.auroraBases = [];
    this.motionTime = 0;
    this.hovered = null;
    this.pets = [];
    this.collectibles = [];
    this.tweens = [];
    this.fireworkQueue = [];
    this.onPetPlaced = null;
    this.onCollectibleDone = null;
    this.raycaster = new THREE.Raycaster();
    this.isPortrait = window.innerHeight > window.innerWidth * 1.15;
    this.cameraBase = new THREE.Vector3(0, 3.75, 14.7);
    this.cameraTarget = new THREE.Vector3(0, 3.4, 0);
    this.cameraPos = this.cameraBase.clone();
    this._ndc = new THREE.Vector2();
    this._tmpV = new THREE.Vector3();
    this._qA = new THREE.Quaternion();
    this._qB = new THREE.Quaternion();
  }

  async init() {
    this._initRenderer();
    await this._loadTextures();
    this._initEnvironment();
    this._buildSky();
    this._buildGround();
    this._buildDistantForest();
    this._buildCabin();
    this._buildTree();
    this._buildGifts();
    this._buildStockings();
    this._buildCandyCanes();
    this._buildPets();
    this._buildCollectibles();
    this._buildParticles();
    this._buildSnow();
    this.setLit(1, true);
    this.setMode('title');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /* ---------------- renderer ---------------- */

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x04060e, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x060b18, 0.0155);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 220);
    this.camera.position.copy(this.cameraBase);
    this.camera.lookAt(this.cameraTarget);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Conservative tier: half-resolution bloom, lower strength and a higher
    // threshold so only the brightest lights bloom.
    const bloomScale = this.lowPower ? 0.5 : 1;
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.round(window.innerWidth * bloomScale)),
        Math.max(1, Math.round(window.innerHeight * bloomScale))
      ),
      this.lowPower ? 0.38 : 0.55,
      0.62,
      this.lowPower ? 0.9 : 0.8
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.bloomTarget = this.lowPower ? 0.38 : 0.55;

    this._addLights();
  }

  _addLights() {
    const hemi = new THREE.HemisphereLight(0x6d8dff, 0x0a0f1c, 0.7);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight(0xa8c4ff, 1.25);
    moon.position.set(-9, 14, 7);
    moon.castShadow = true;
    moon.shadow.mapSize.set(this.lowPower ? 1024 : 2048, this.lowPower ? 1024 : 2048);
    moon.shadow.camera.left = -15;
    moon.shadow.camera.right = 15;
    moon.shadow.camera.top = 16;
    moon.shadow.camera.bottom = -8;
    moon.shadow.camera.near = 1;
    moon.shadow.camera.far = 42;
    moon.shadow.bias = -0.0004;
    moon.shadow.normalBias = 0.035;
    this.scene.add(moon);
    this.moonLight = moon;

    const warm = new THREE.PointLight(0xffb066, 26, 14, 2);
    warm.position.set(0, 1.1, 2.4);
    this.scene.add(warm);
    this.warmLight = warm;

    this.starLight = new THREE.PointLight(0xffd9a0, 20, 12, 2);
    this.starLight.position.set(0, TREE_H + 0.6, 0);
    this.scene.add(this.starLight);

    const rim = new THREE.PointLight(0x7fb0ff, 16, 16, 2);
    rim.position.set(4.5, 3.2, -4.5);
    this.scene.add(rim);

    this.auroraLight = new THREE.PointLight(0x66ffd0, 0, 20, 2);
    this.auroraLight.position.set(0, 4.0, 3.0);
    this.scene.add(this.auroraLight);
  }

  _initEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x060a14);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(8, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0x0a1526, side: THREE.BackSide })
    );
    env.add(shell);

    const blobs = [
      [0xffc37a, 2.6, 1.2, 2.2, 0.9],
      [0x8fb8ff, -3.2, 2.4, -1.2, 1.0],
      [0xfff3d6, 0.4, 5.2, 0.6, 0.8],
      [0x6fe0c0, 2.4, 3.0, -2.6, 0.6],
      [0xffffff, -1.6, 3.6, 2.4, 0.5],
    ];
    for (const [color, x, y, z, s] of blobs) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(s, 16, 12),
        new THREE.MeshBasicMaterial({ color })
      );
      m.position.set(x, y, z);
      env.add(m);
    }
    const rt = pmrem.fromScene(env, 0.03);
    this.scene.environment = rt.texture;
    pmrem.dispose();
  }

  /* ---------------- textures ---------------- */

  async _loadTextures() {
    this.tex = {
      glow: makeGlowTexture(128),
      glowBig: makeGlowTexture(256),
      starGlow: makeStarGlowTexture(256),
      ground: makeGroundTexture(512),
      candy: makeCandyTexture(),
      bark: makeBarkTexture(),
      frost: makeFrostTexture(),
      logs: makeLogTexture(),
      moon: makeMoonTexture(),
      needles: makeNeedleTexture(),
    };

    const loader = new THREE.TextureLoader();
    this.petTextures = {};
    await Promise.all(
      PET_DEFS.map(async (def) => {
        const tex = await loader.loadAsync(`./assets/pets/${def.key}.webp`);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this.petTextures[def.key] = tex;
      })
    );
  }

  /* ---------------- sky ---------------- */

  _buildSky() {
    const skyGeo = new THREE.SphereGeometry(95, 48, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x02030a) },
        uMid: { value: new THREE.Color(0x071129) },
        uBottom: { value: new THREE.Color(0x11203a) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform vec3 uTop, uMid, uBottom;
        void main() {
          float h = vDir.y;
          vec3 col = mix(uBottom, uMid, smoothstep(-0.08, 0.22, h));
          col = mix(col, uTop, smoothstep(0.16, 0.72, h));
          float warm = pow(clamp(1.0 - abs(h + 0.02), 0.0, 1.0), 7.0);
          col += vec3(0.055, 0.035, 0.03) * warm;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.sky);

    // aurora
    this.auroraUniforms = [];
    for (let i = 0; i < 2; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uSeed: { value: i * 4.7 + 1.3 },
        uColorA: { value: new THREE.Color(i === 0 ? 0x2fbfa0 : 0x6f7bff) },
        uColorB: { value: new THREE.Color(i === 0 ? 0x7a6cff : 0x2fd6b0) },
        uOpacity: { value: i === 0 ? 0.5 : 0.32 },
      };
      this.auroraUniforms.push(uniforms);
      this.auroraBases.push(uniforms.uOpacity.value);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uTime, uSeed, uOpacity;
          uniform vec3 uColorA, uColorB;
          void main() {
            float x = vUv.x;
            float y = vUv.y;
            float wave = sin(x * 3.4 + uTime * 0.16 + uSeed) * 0.12
                       + sin(x * 7.1 - uTime * 0.11 + uSeed * 1.7) * 0.06;
            float band = smoothstep(0.0, 0.22, y) * smoothstep(1.0, 0.5, y);
            float edge = smoothstep(0.0, 0.14, x) * smoothstep(1.0, 0.86, x);
            float ribbon = exp(-pow((y - 0.58 - wave) * 4.2, 2.0));
            float curtain = 0.5 + 0.5 * sin(x * 26.0 + uTime * 0.5 + y * 9.0 + uSeed);
            float fine = 0.5 + 0.5 * sin(x * 61.0 - uTime * 0.7 + uSeed * 3.0);
            float a = ribbon * band * edge * (0.42 + 0.32 * curtain + 0.18 * fine) * uOpacity;
            vec3 col = mix(uColorA, uColorB, clamp(y * 0.9 + curtain * 0.2, 0.0, 1.0));
            gl_FragColor = vec4(col, a);
          }
        `,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(150, 52, 1, 1), mat);
      plane.position.set(i === 0 ? -6 : 10, 13.5 + i * 2.2, -38 - i * 6);
      plane.rotation.z = i === 0 ? 0.05 : -0.08;
      plane.renderOrder = -2;
      this.scene.add(plane);
    }

    // stars
    const count = this.lowPower ? 620 : 1150;
    const pos = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random() * 0.92 + 0.04;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(v);
      const r = 70 + Math.random() * 12;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 4;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      const warm = Math.random();
      c.setHSL(warm > 0.82 ? 0.09 : 0.58, warm > 0.82 ? 0.5 : 0.25, 0.72 + Math.random() * 0.2);
      color[i * 3] = c.r;
      color[i * 3 + 1] = c.g;
      color[i * 3 + 2] = c.b;
      size[i] = 0.1 + Math.pow(Math.random(), 3) * 0.36;
      phase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.starUniforms = { uTime: { value: 0 }, uScale: { value: 900 } };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.starUniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aSize; attribute float aPhase;
        uniform float uTime, uScale;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float tw = 0.55 + 0.45 * sin(uTime * (0.7 + mod(aPhase, 1.3)) + aPhase * 3.0);
          vAlpha = 0.25 + 0.75 * tw;
          gl_PointSize = aSize * uScale / -mv.z * (0.7 + 0.5 * tw);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.0, length(d));
          a *= a;
          gl_FragColor = vec4(vColor, a * vAlpha);
        }
      `,
    });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);

    // moon
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.glowBig,
        color: 0xbcd2ff,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    moonHalo.position.set(-17, 17, -36);
    moonHalo.scale.set(8, 8, 1);
    this.scene.add(moonHalo);

    const moonDisc = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.moon,
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
        blending: THREE.NormalBlending,
      })
    );
    moonDisc.position.set(-17, 17, -36);
    moonDisc.scale.set(2.5, 2.5, 1);
    this.scene.add(moonDisc);
  }

  /* ---------------- ground ---------------- */

  _buildGround() {
    const geo = new THREE.PlaneGeometry(64, 64, 120, 120);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = Math.sqrt(x * x + z * z);
      const edge = THREE.MathUtils.smoothstep(d, 3.0, 8.0);
      const drift =
        Math.sin(x * 0.31 + 1.7) * Math.cos(z * 0.27 - 0.8) * 0.16 +
        Math.sin(x * 0.87 + z * 0.61) * 0.055 +
        Math.cos(x * 1.63 - z * 1.12) * 0.022;
      const rise = THREE.MathUtils.smoothstep(d, 12, 30) * 1.4;
      pos.setY(i, drift * edge + rise - 0.02);
    }
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(
      geo,
      new THREE.MeshPhysicalMaterial({
        map: this.tex.ground,
        roughness: 0.86,
        metalness: 0.0,
        clearcoat: 0.28,
        clearcoatRoughness: 0.72,
        color: 0x8ba1c9,
      })
    );
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.ground = ground;

    // soft contact darkening under the tree
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({
        map: this.tex.glowBig,
        color: 0x000000,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.008;
    this.scene.add(contact);

    // warm pool under the tree
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 13),
      new THREE.MeshBasicMaterial({
        map: this.tex.glowBig,
        color: 0xffb877,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.015;
    this.scene.add(pool);

    // glints
    const n = 320;
    const glintPos = new Float32Array(n * 3);
    const glintSize = new Float32Array(n);
    const glintPhase = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.2 + Math.pow(Math.random(), 0.7) * 11;
      glintPos[i * 3] = Math.cos(a) * r;
      glintPos[i * 3 + 1] = 0.02 + Math.random() * 0.02;
      glintPos[i * 3 + 2] = Math.sin(a) * r;
      glintSize[i] = 0.02 + Math.random() * 0.065;
      glintPhase[i] = Math.random() * Math.PI * 2;
    }
    const glintGeo = new THREE.BufferGeometry();
    glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
    glintGeo.setAttribute('aSize', new THREE.BufferAttribute(glintSize, 1));
    glintGeo.setAttribute('aPhase', new THREE.BufferAttribute(glintPhase, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: 900 } },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aPhase;
        uniform float uTime, uScale;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vAlpha = 0.15 + 0.85 * pow(0.5 + 0.5 * sin(uTime * 1.6 + aPhase), 3.0);
          gl_PointSize = aSize * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.0, length(d));
          gl_FragColor = vec4(vec3(1.0, 0.96, 0.88), a * a * vAlpha * 0.7);
        }
      `,
    });
    this.groundGlints = new THREE.Points(glintGeo, mat);
    this.scene.add(this.groundGlints);
  }

  _makeForestTreeGeometry(variant) {
    const L = 5 + (variant % 3);
    const S = 8;
    const H = 3.4;
    const R = 0.85;
    const positions = [];
    const colors = [];
    const indices = [];
    const cTop = new THREE.Color(0x07161f);
    const cBot = new THREE.Color(0x0c2430);
    const cSnow = new THREE.Color(0xbdd2ee);
    const cTrunk = new THREE.Color(0x1b1410);
    const tmp = new THREE.Color();
    const yBase = 0.12;
    const spacing = (H - yBase) / L;

    for (let i = 0; i < L; i++) {
      const yB = yBase + i * spacing;
      const yT = Math.min(H, yB + spacing * 1.55);
      const t = i / L;
      const rB = R * Math.pow(1 - t, 0.95) * (0.9 + Math.random() * 0.16);
      const rT = Math.max(0.025, rB * 0.22);
      const phase = Math.random() * Math.PI * 2;
      const base = positions.length / 3;
      for (let j = 0; j <= S; j++) {
        const theta = (j / S) * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const lobe =
          0.78 +
          0.16 * Math.sin(theta * (4 + (i % 2)) + phase) +
          0.08 * Math.sin(theta * 9 + phase * 1.7);
        const rb = rB * Math.min(1.1, Math.max(0.6, lobe));
        const yb = yB - (0.08 + Math.random() * 0.05) * (0.6 + 0.4 * Math.sin(theta * 6 + phase));

        positions.push(cos * rb, yb, sin * rb);
        if (Math.random() < 0.22) tmp.copy(cBot).lerp(cSnow, 0.2 + Math.random() * 0.35);
        else tmp.copy(cBot).lerp(cSnow, Math.random() * 0.08);
        colors.push(tmp.r, tmp.g, tmp.b);

        positions.push(cos * rT, yT, sin * rT);
        tmp.copy(cTop).lerp(cSnow, i === L - 1 ? 0.35 : 0.04);
        colors.push(tmp.r, tmp.g, tmp.b);

        if (j < S) {
          const b0 = base + j * 2;
          indices.push(b0, b0 + 2, b0 + 1, b0 + 2, b0 + 3, b0 + 1);
        }
      }
    }

    // small trunk under the lowest branches
    const trunkBase = positions.length / 3;
    const tSeg = 5;
    for (let j = 0; j <= tSeg; j++) {
      const theta = (j / tSeg) * Math.PI * 2;
      positions.push(Math.cos(theta) * 0.055, 0, Math.sin(theta) * 0.055);
      positions.push(Math.cos(theta) * 0.075, 0.52, Math.sin(theta) * 0.075);
      colors.push(cTrunk.r, cTrunk.g, cTrunk.b, cTrunk.r, cTrunk.g, cTrunk.b);
      if (j < tSeg) {
        const b0 = trunkBase + j * 2;
        indices.push(b0, b0 + 2, b0 + 1, b0 + 2, b0 + 3, b0 + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _buildDistantForest() {
    const variants = [0, 1, 2].map((v) => this._makeForestTreeGeometry(v));
    const nearMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      flatShading: true,
    });
    const farMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      flatShading: true,
      color: 0xaabdd8,
      emissive: 0x0a1624,
      emissiveIntensity: 0.35,
    });

    const nearCount = this.lowPower ? 30 : 46;
    const farCount = this.lowPower ? 24 : 38;
    const lists = [[], [], [], [], [], []];

    const addRing = (count, rMin, rMax, sMin, sMax, offset) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.22;
        const r = rMin + Math.pow(Math.random(), 0.75) * (rMax - rMin);
        lists[offset + (i % 3)].push({
          x: Math.cos(a) * r,
          z: Math.sin(a) * r,
          scale: sMin + Math.random() * (sMax - sMin),
          rot: Math.random() * Math.PI * 2,
        });
      }
    };
    addRing(nearCount, 16, 34, 0.65, 2.0, 0);
    addRing(farCount, 34, 60, 1.1, 3.2, 3);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const axis = new THREE.Vector3(0, 1, 0);

    for (let v = 0; v < 3; v++) {
      for (const [listIndex, mat] of [[v, nearMat], [v + 3, farMat]]) {
        const list = lists[listIndex];
        if (!list.length) continue;
        const mesh = new THREE.InstancedMesh(variants[v], mat, list.length);
        list.forEach((item, i) => {
          p.set(item.x, -0.05, item.z);
          s.setScalar(item.scale);
          q.setFromAxisAngle(axis, item.rot);
          m.compose(p, q, s);
          mesh.setMatrixAt(i, m);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        this.scene.add(mesh);
      }
    }
  }

  /* ---------------- log cabin ---------------- */

  _buildCabin() {
    const cabin = new THREE.Group();
    cabin.position.set(-11.6, 0.05, -8.6);
    cabin.rotation.y = 0.52;

    const logMat = new THREE.MeshStandardMaterial({
      map: this.tex.logs,
      color: 0xd7b892,
      roughness: 0.88,
      metalness: 0,
    });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x2e1a0e, roughness: 0.85 });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xe7f0ff,
      roughness: 0.9,
      metalness: 0,
      emissive: 0x1a2438,
      emissiveIntensity: 0.3,
    });

    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.4, 3.2), logMat);
    walls.position.y = 1.2;
    cabin.add(walls);

    // gable prism
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.02, 0);
    gableShape.lineTo(2.02, 0);
    gableShape.lineTo(0, 1.55);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 3.2, bevelEnabled: false });
    gableGeo.translate(0, 2.4, -1.6);
    const gable = new THREE.Mesh(gableGeo, logMat);
    cabin.add(gable);

    // roof + snow
    for (const side of [-1, 1]) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.16, 2.35), darkWood);
      roof.position.set(0, 2.78, side * 0.62);
      roof.rotation.x = side * 0.56;
      cabin.add(roof);
      const snow = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 2.4), snowMat);
      snow.position.set(0, 2.89, side * 0.62);
      snow.rotation.x = side * 0.56;
      cabin.add(snow);
    }

    // chimney
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 1.5, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x5a4a40, roughness: 0.95 })
    );
    chimney.position.set(1.15, 3.35, 0.45);
    cabin.add(chimney);
    const chimneySnow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.68), snowMat);
    chimneySnow.position.set(1.15, 4.14, 0.45);
    cabin.add(chimneySnow);

    // door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.45, 0.1), darkWood);
    door.position.set(0, 0.78, 1.63);
    cabin.add(door);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf3d18a, metalness: 0.9, roughness: 0.2 })
    );
    knob.position.set(0.26, 0.78, 1.7);
    cabin.add(knob);

    // warm windows
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x2a1405,
      emissive: 0xffb45e,
      emissiveIntensity: 2.6,
      roughness: 0.4,
    });
    for (const side of [-1, 1]) {
      const winX = side * 1.05;
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.08), darkWood);
      border.position.set(winX, 1.42, 1.63);
      cabin.add(border);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.74), windowMat);
      glass.position.set(winX, 1.42, 1.68);
      cabin.add(glass);
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.74, 0.02), darkWood);
      mullV.position.set(winX, 1.42, 1.69);
      cabin.add(mullV);
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.02), darkWood);
      mullH.position.set(winX, 1.42, 1.69);
      cabin.add(mullH);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.16), snowMat);
      sill.position.set(winX, 0.96, 1.7);
      cabin.add(sill);
    }

    // warm light spilling from the cabin
    const windowLight = new THREE.PointLight(0xffb066, 30, 12, 2);
    windowLight.position.set(0, 1.5, 2.4);
    cabin.add(windowLight);

    // snow drifts against the walls
    for (let i = 0; i < 5; i++) {
      const drift = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), snowMat);
      drift.scale.set(0.5 + Math.random() * 0.7, 0.18 + Math.random() * 0.12, 0.4 + Math.random() * 0.5);
      drift.position.set(-1.8 + i * 0.95, 0.08, 1.55 + Math.random() * 0.3);
      cabin.add(drift);
    }

    cabin.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.scene.add(cabin);
    this.cabin = cabin;

    // chimney smoke
    const smokeCount = 88;
    const pos = new Float32Array(smokeCount * 3);
    const phase = new Float32Array(smokeCount);
    const size = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.14;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = Math.sin(a) * r;
      phase[i] = Math.random();
      size[i] = 0.5 + Math.random() * 0.6;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    smokeGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.smokeUniforms = { uTime: { value: 0 }, uScale: { value: 900 }, uMap: { value: this.tex.glowBig } };
    const smokeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: this.smokeUniforms,
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime, uScale;
        varying float vAlpha;
        void main() {
          float yy = mod(uTime * 0.32 + aPhase * 5.0, 5.0);
          vec3 p = position;
          p.y += yy;
          p.x += sin(uTime * 0.5 + aPhase * 6.28) * 0.16 * yy + yy * 0.06;
          p.z += cos(uTime * 0.42 + aPhase * 4.0) * 0.11 * yy;
          float fade = smoothstep(0.0, 0.5, yy) * (1.0 - smoothstep(2.6, 5.0, yy));
          vAlpha = 0.13 * fade;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = max(1.0, aSize * (0.5 + yy * 0.2) * uScale / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vAlpha;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a;
          gl_FragColor = vec4(vec3(0.64, 0.7, 0.8), a * vAlpha);
        }
      `,
    });
    const smoke = new THREE.Points(smokeGeo, smokeMat);
    smoke.position.set(1.15, 4.22, 0.45);
    smoke.frustumCulled = false;
    cabin.add(smoke);
    this.cabinSmoke = smoke;
  }

  /* ---------------- tree ---------------- */

  _tierBottomY(tier, theta) {
    return tier.yB - tier.droop * (0.55 + 0.45 * Math.sin(theta * (tier.lobes + 2) + tier.phase * 1.9));
  }

  _tierBottomR(tier, theta) {
    const lobe =
      0.8 +
      0.12 * Math.sin(theta * tier.lobes + tier.phase) +
      0.07 * Math.sin(theta * (tier.lobes * 2 + 3) + tier.phase * 1.7) +
      0.035 * Math.sin(theta * 17.0 + tier.phase * 0.7);
    return tier.Rbot * Math.min(1.1, Math.max(0.62, lobe));
  }

  _buildTreeLayers() {
    const low = this.lowPower;
    const T = low ? 8 : 10;
    const yBase = 0.42;
    const yTopMax = TREE_H - 0.3;
    const spacing = (yTopMax - yBase) / T;
    const tiers = [];
    for (let i = 0; i < T; i++) {
      const yB = yBase + i * spacing;
      const yT = Math.min(TREE_H - 0.16, yB + spacing * 1.72);
      const t = yB / TREE_H;
      const Rbot = TREE_R * Math.pow(1 - t, 1.03) * (0.94 + Math.random() * 0.1);
      const Rtop = Math.max(0.13, Rbot * (0.27 + Math.random() * 0.08));
      tiers.push({
        yB,
        yT,
        Rbot,
        Rtop,
        phase: Math.random() * Math.PI * 2,
        lobes: 4 + (i % 4),
        droop: 0.07 + Math.random() * 0.09,
      });
    }
    this.treeTiers = tiers;

    const segs = low ? 26 : 40;
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    const snowPos = [];
    const snowIdx = [];
    const cTop = new THREE.Color(0x91a397);
    const cMid = new THREE.Color(0xbacdbd);
    const cLow = new THREE.Color(0xddecdd);
    const c = new THREE.Color();

    for (const tier of tiers) {
      const base = positions.length / 3;
      const snowBase = snowPos.length / 3;
      for (let j = 0; j <= segs; j++) {
        const theta = (j / segs) * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const rB = this._tierBottomR(tier, theta);
        const yBv = this._tierBottomY(tier, theta);

        // bottom edge of the branch layer
        positions.push(cos * rB, yBv, sin * rB);
        c.copy(cMid).lerp(cLow, 0.25 + Math.random() * 0.55);
        colors.push(c.r, c.g, c.b);
        uvs.push((j / segs) * 3, 0);

        // top edge, tucked toward the trunk
        positions.push(cos * tier.Rtop, tier.yT, sin * tier.Rtop);
        c.copy(cTop).lerp(cMid, Math.random() * 0.35);
        colors.push(c.r, c.g, c.b);
        uvs.push((j / segs) * 3, 1.6);

        // snow ribbon along the branch tips
        const innerR = rB * 0.84;
        snowPos.push(cos * innerR, yBv + 0.055, sin * innerR);
        snowPos.push(cos * rB * 1.015, yBv + 0.015, sin * rB * 1.015);

        if (j < segs) {
          const b0 = base + j * 2;
          const t0 = b0 + 1;
          const b1 = b0 + 2;
          const t1 = b0 + 3;
          indices.push(b0, b1, t0, b1, t1, t0);
          const s0 = snowBase + j * 2;
          snowIdx.push(s0, s0 + 2, s0 + 1, s0 + 2, s0 + 3, s0 + 1);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const layerMat = new THREE.MeshStandardMaterial({
      map: this.tex.needles,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0,
      side: THREE.DoubleSide,
      emissive: 0x051b10,
      emissiveIntensity: 0.75,
    });
    const layers = new THREE.Mesh(geo, layerMat);
    layers.castShadow = true;
    layers.receiveShadow = true;
    this.scene.add(layers);

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snowPos, 3));
    snowGeo.setIndex(snowIdx);
    snowGeo.computeVertexNormals();
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xd8e7ff,
      roughness: 0.9,
      metalness: 0,
      emissive: 0x1a2438,
      emissiveIntensity: 0.38,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    const snowRims = new THREE.Mesh(snowGeo, snowMat);
    snowRims.castShadow = true;
    snowRims.receiveShadow = true;
    this.scene.add(snowRims);

    // short branch tips poking out of every layer
    {
      const branches = low ? 5 : 7;
      const tipGeo = new THREE.ConeGeometry(0.075, 0.5, 5, 1);
      tipGeo.translate(0, 0.25, 0);
      const tipMat = new THREE.MeshStandardMaterial({
        color: 0x082418,
        roughness: 1,
        metalness: 0,
        flatShading: true,
        emissive: 0x020c07,
        emissiveIntensity: 0.4,
      });
      const tips = new THREE.InstancedMesh(tipGeo, tipMat, tiers.length * branches);
      const m = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      const dir = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      const quat = new THREE.Quaternion();
      let idx = 0;
      for (const tier of tiers) {
        for (let k = 0; k < branches; k++) {
          const theta = tier.phase + (k / branches) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
          const rB = this._tierBottomR(tier, theta);
          const yBv = this._tierBottomY(tier, theta);
          pos.set(Math.cos(theta) * rB * 0.98, yBv + 0.03, Math.sin(theta) * rB * 0.98);
          dir.set(Math.cos(theta), -0.5, Math.sin(theta)).normalize();
          quat.setFromUnitVectors(up, dir);
          const k2 = 0.75 + Math.random() * 0.65;
          scl.set(0.9, k2, 0.9);
          m.compose(pos, quat, scl);
          tips.setMatrixAt(idx++, m);
        }
      }
      tips.instanceMatrix.needsUpdate = true;
      tips.castShadow = true;
      this.scene.add(tips);
    }

    // dark inner core, so gaps between branch layers never show the sky
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x061a12,
      roughness: 1,
      metalness: 0,
      emissive: 0x020d08,
      emissiveIntensity: 0.5,
      side: THREE.DoubleSide,
    });
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(TREE_R * 0.5, TREE_H * 0.98, 14, 8, true),
      coreMat
    );
    core.position.y = TREE_H * 0.49;
    core.castShadow = true;
    core.receiveShadow = true;
    this.scene.add(core);

    // tapered leader at the top
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 9), coreMat);
    tip.position.y = TREE_H - 0.04;
    tip.castShadow = true;
    tip.receiveShadow = true;
    this.scene.add(tip);
  }

  _buildTree() {
    const low = this.lowPower;
    const N = low ? 5000 : 8200;
    const GAR = low ? 900 : 1500;

    this._buildTreeLayers();

    // trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.34, 0.9, 12),
      new THREE.MeshStandardMaterial({
        map: this.tex.bark,
        color: 0x8a6a4a,
        roughness: 0.92,
        metalness: 0,
      })
    );
    trunk.position.y = 0.4;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.scene.add(trunk);

    const glowMap = this.tex.glow;

    // foliage points
    {
      const positions = new Float32Array(N * 3);
      const colors = new Float32Array(N * 3);
      const sizes = new Float32Array(N);
      const phases = new Float32Array(N);
      const c = new THREE.Color();
      const palette = [0x0f6b48, 0x148a5c, 0x1fa874, 0x2fc98c, 0x4fe0aa, 0x187a52];
      const tiers = this.treeTiers;
      for (let i = 0; i < N; i++) {
        const tier = tiers[Math.min(tiers.length - 1, Math.floor(Math.pow(Math.random(), 1.5) * tiers.length))];
        const a = Math.random() * Math.PI * 2;
        const f = Math.pow(Math.random(), 0.75);
        const rB = this._tierBottomR(tier, a);
        const yBv = this._tierBottomY(tier, a);
        const y = yBv * (1 - f) + tier.yT * f + (Math.random() - 0.5) * 0.07;
        const rSurf = rB * (1 - f) + tier.Rtop * f;
        let rr = rSurf * (0.52 + 0.48 * Math.sqrt(Math.random()));
        if (Math.random() < 0.06) rr *= 1.06;
        positions[i * 3] = Math.cos(a) * rr;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(a) * rr;

        const roll = Math.random();
        if (roll < 0.055) c.setHex(0xffd27a);
        else if (roll < 0.085) c.setHex(0xfff1d0);
        else if (roll < 0.1) c.setHex(0xff7f7f);
        else c.setHex(palette[(Math.random() * palette.length) | 0]);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;

        sizes[i] = 0.038 + Math.pow(Math.random(), 2) * 0.07;
        phases[i] = Math.random() * Math.PI * 2;
      }
      this.treeUniforms = {
        uTime: { value: 0 },
        uScale: { value: 900 },
        uLit: { value: 1 },
        uPulseY: { value: 0 },
        uPulseT: { value: 0 },
        uMap: { value: glowMap },
      };
      const shared = this.treeUniforms;
      const makeTreeMaterial = (additive, gain, alphaScale) =>
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
          uniforms: Object.assign({}, shared, {
            uGain: { value: gain },
            uAlphaScale: { value: alphaScale },
          }),
          vertexShader: /* glsl */ `
            attribute vec3 aColor;
            attribute float aSize;
            attribute float aPhase;
            uniform float uTime, uScale, uLit, uPulseY, uPulseT;
            uniform float uAlphaScale;
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
              vec3 p = position;
              float h = clamp(p.y / ${TREE_H.toFixed(2)}, 0.0, 1.0);
              float lit = 1.0 - smoothstep(uLit - 0.09, uLit + 0.06, h);
              float brightness = mix(0.22, 1.0, lit);
              float pulse = exp(-pow((h - uPulseY) * 5.5, 2.0)) * uPulseT;
              brightness += pulse * 1.8;
              float tw = 0.55 + 0.45 * sin(uTime * (1.1 + fract(aPhase) * 2.2) + aPhase * 6.283 + p.y * 1.4);
              vColor = aColor * (0.7 + 0.45 * tw);
              vAlpha = (0.3 + 0.5 * tw) * brightness * uAlphaScale;
              vec4 mv = modelViewMatrix * vec4(p, 1.0);
              gl_PointSize = max(1.0, aSize * uScale / -mv.z * (0.85 + 0.3 * tw));
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform sampler2D uMap;
            uniform float uGain;
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
              float a = texture2D(uMap, gl_PointCoord).a;
              if (a < 0.012) discard;
              gl_FragColor = vec4(vColor * uGain, a * vAlpha);
            }
          `,
        });
      this.makeTreeMaterial = makeTreeMaterial;
      this.treeMat = makeTreeMaterial(false, 1.45, 1.3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      this.treePoints = new THREE.Points(geo, this.treeMat);
      this.scene.add(this.treePoints);
    }

    // spiral garland lights
    {
      const strands = 3;
      const per = Math.floor(GAR / strands);
      const total = per * strands;
      const positions = new Float32Array(total * 3);
      const colors = new Float32Array(total * 3);
      const sizes = new Float32Array(total);
      const phases = new Float32Array(total);
      const c = new THREE.Color();
      const warmPalette = [0xffd27a, 0xffe9bd, 0xff9d6e, 0xff6f6f, 0x9ff0d0];
      let idx = 0;
      for (let s = 0; s < strands; s++) {
        for (let i = 0; i < per; i++) {
          const t = (i / per + s * 0.333) % 1;
          const y = 0.5 + t * (TREE_H - 1.0);
          const coneR = TREE_R * (1 - y / TREE_H);
          const a = t * Math.PI * 2 * 8.0 + s * 2.1;
          const rr = coneR * 1.05 + 0.03;
          positions[idx * 3] = Math.cos(a) * rr;
          positions[idx * 3 + 1] = y;
          positions[idx * 3 + 2] = Math.sin(a) * rr;
          c.setHex(warmPalette[(Math.random() * warmPalette.length) | 0]);
          colors[idx * 3] = c.r;
          colors[idx * 3 + 1] = c.g;
          colors[idx * 3 + 2] = c.b;
          sizes[idx] = 0.04 + Math.pow(Math.random(), 2) * 0.07;
          phases[idx] = Math.random() * Math.PI * 2;
          idx++;
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      this.garlandMat = this.makeTreeMaterial(true, 1.4, 2.1);
      this.garland = new THREE.Points(geo, this.garlandMat);
      this.scene.add(this.garland);
    }

    // real little bulbs along the spirals
    {
      const count = low ? 54 : 108;
      const bulbGeo = new THREE.SphereGeometry(0.034, 8, 6);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0x2a1804,
        emissive: 0xffc46a,
        emissiveIntensity: 1.9,
        roughness: 0.35,
        metalness: 0.15,
      });
      const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, count);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3(1, 1, 1);
      const p = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        const strand = i % 3;
        const t = ((i / count) * 3 + strand * 0.333) % 1;
        const y = 0.6 + t * (TREE_H - 1.2);
        const a = t * Math.PI * 2 * 8.0 + strand * 2.1 + 0.2;
        const coneR = TREE_R * (1 - y / TREE_H);
        const rr = coneR * 1.035 + 0.02;
        p.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
        q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, 0));
        m.compose(p, q, s);
        bulbs.setMatrixAt(i, m);
      }
      bulbs.instanceMatrix.needsUpdate = true;
      bulbs.castShadow = false;
      this.scene.add(bulbs);
    }

    // snow resting on the branches
    {
      const count = low ? 36 : 64;
      const geoClump = new THREE.SphereGeometry(1, 8, 6);
      const matClump = new THREE.MeshStandardMaterial({
        color: 0xcfddf5,
        roughness: 0.9,
        metalness: 0,
        emissive: 0x101a30,
        emissiveIntensity: 0.25,
        flatShading: true,
      });
      const clumps = new THREE.InstancedMesh(geoClump, matClump, count);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const p = new THREE.Vector3();
      const s = new THREE.Vector3();
      const tiers = this.treeTiers;
      for (let i = 0; i < count; i++) {
        const tier = tiers[Math.floor(Math.random() * tiers.length)];
        const a = Math.random() * Math.PI * 2;
        const rb = this._tierBottomR(tier, a);
        const yb = this._tierBottomY(tier, a);
        p.set(Math.cos(a) * rb * 0.97, yb + 0.045, Math.sin(a) * rb * 0.97);
        s.set(0.028 + Math.random() * 0.052, 0.012 + Math.random() * 0.024, 0.028 + Math.random() * 0.052);
        q.setFromEuler(new THREE.Euler(0, Math.random() * Math.PI, 0));
        m.compose(p, q, s);
        clumps.setMatrixAt(i, m);
      }
      clumps.instanceMatrix.needsUpdate = true;
      clumps.castShadow = false;
      this.scene.add(clumps);
    }

    // drifting light dust around the cone
    {
      const count = low ? 280 : 520;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const phases = new Float32Array(count);
      const speeds = new Float32Array(count);
      const c = new THREE.Color();
      const dustColors = [0xffd27a, 0xffe9bd, 0xfff6e0, 0x9ff0d0, 0xffb27a];
      for (let i = 0; i < count; i++) {
        const t = Math.random();
        const y = 0.3 + t * (TREE_H - 0.4);
        const a = Math.random() * Math.PI * 2;
        const coneR = TREE_R * (1 - y / TREE_H);
        const rr = coneR * (0.95 + Math.random() * 0.5) + 0.1;
        positions[i * 3] = Math.cos(a) * rr;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(a) * rr;
        c.setHex(dustColors[(Math.random() * dustColors.length) | 0]);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
        sizes[i] = 0.02 + Math.random() * 0.055;
        phases[i] = Math.random() * Math.PI * 2;
        speeds[i] = 0.12 + Math.random() * 0.35;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: this.treeUniforms.uTime,
          uScale: this.treeUniforms.uScale,
          uMap: { value: glowMap },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aPhase;
          attribute float aSpeed;
          uniform float uTime, uScale;
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            vec3 p = position;
            p.y = mod(p.y + uTime * aSpeed, ${TREE_H.toFixed(2)});
            p.x += sin(uTime * 0.35 + aPhase) * 0.12;
            p.z += cos(uTime * 0.28 + aPhase * 1.3) * 0.12;
            float fade = smoothstep(0.0, 0.8, p.y) * (1.0 - smoothstep(${(TREE_H * 0.72).toFixed(2)}, ${TREE_H.toFixed(2)}, p.y));
            vColor = aColor;
            vAlpha = (0.3 + 0.35 * sin(uTime * 1.7 + aPhase * 3.0)) * fade;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = max(1.0, aSize * uScale / -mv.z);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            float a = texture2D(uMap, gl_PointCoord).a;
            gl_FragColor = vec4(vColor, a * vAlpha);
          }
        `,
      });
      this.treeDust = new THREE.Points(geo, mat);
      this.scene.add(this.treeDust);
    }

    // topper star
    const starGeo = new THREE.ExtrudeGeometry(starShape(0.5, 0.205), {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    starGeo.center();
    this.starMat = new THREE.MeshStandardMaterial({
      color: 0xffe3a0,
      emissive: 0xffc25e,
      emissiveIntensity: 2.6,
      metalness: 0.55,
      roughness: 0.22,
    });
    this.star = new THREE.Mesh(starGeo, this.starMat);
    this.star.scale.setScalar(1.05);
    this.star.position.set(0, TREE_H + 0.45, 0);
    this.scene.add(this.star);

    this.starGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.starGlow,
        color: 0xffd9a0,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.starGlow.position.copy(this.star.position);
    this.starGlow.scale.set(1.55, 1.55, 1);
    this.scene.add(this.starGlow);
    this.starGlowHome = 1.55;
  }

  setLit(value, instant = false) {
    this.litTarget = clamp01(value);
    if (instant) this.lit = this.litTarget;
  }

  pulseAt(y) {
    this.treeUniforms.uPulseY.value = clamp01(y / TREE_H);
    this.treeUniforms.uPulseT.value = 1;
  }

  setAurora(active) {
    this.auroraTarget = active ? 1 : 0;
    if (active) {
      this.burst(new THREE.Vector3(0, 3.4, 3.2), [0x9ff0d0, 0xffe6b0, 0xaec4ff, 0xffffff], 130, {
        speed: 3.2,
        up: 1.2,
        gravity: 0.7,
        drag: 1.1,
        life: 2.2,
        size: 0.09,
      });
      this.burst(this.star.position.clone(), [0xffe6b0, 0x9ff0d0, 0xffffff], 80, {
        speed: 2.6,
        up: 0.8,
        gravity: 0.6,
        drag: 0.9,
        life: 2.4,
        size: 0.1,
      });
      this.ringScatter(new THREE.Vector3(0, 0, 0), {
        radius: 2.7,
        thickness: 0.5,
        count: 220,
        speed: 3.4,
        up: 1.2,
        gravity: 0.9,
        drag: 1.0,
        life: 2.0,
        size: 0.085,
        colors: [0x9ff0d0, 0xffe6b0, 0xaec4ff, 0xffffff],
      });
    }
  }

  _applyAurora() {
    for (let i = 0; i < this.auroraUniforms.length; i++) {
      this.auroraUniforms[i].uOpacity.value = this.auroraBases[i] * (1 + this.aurora * 1.7);
    }
    if (this.auroraLight) this.auroraLight.intensity = this.aurora * 26;
  }

  /* ---------------- gifts ---------------- */

  _makeGift(w, h, d, boxColor, ribbonColor) {
    const g = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({
      color: boxColor,
      roughness: 0.55,
      metalness: 0.12,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: ribbonColor,
      roughness: 0.34,
      metalness: 0.55,
      emissive: new THREE.Color(ribbonColor).multiplyScalar(0.12),
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
    box.position.y = h / 2;
    g.add(box);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, h * 0.16, d * 1.06), boxMat);
    lid.position.y = h + h * 0.08 - h * 0.02;
    g.add(lid);

    const bandA = new THREE.Mesh(new THREE.BoxGeometry(w * 1.015, h * 1.02, d * 0.14), ribbonMat);
    bandA.position.y = h / 2;
    g.add(bandA);
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, h * 1.02, d * 1.015), ribbonMat);
    bandB.position.y = h / 2;
    g.add(bandB);

    const bowMat = ribbonMat;
    const petal = new THREE.SphereGeometry(1, 12, 8);
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(petal, bowMat);
      b.scale.set(w * 0.24, h * 0.14, d * 0.14);
      b.position.set(side * w * 0.2, h + h * 0.08, 0);
      b.rotation.z = side * 0.35;
      g.add(b);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bowMat);
    knot.scale.set(w * 0.9, h * 0.55, d * 0.8);
    knot.position.y = h + h * 0.08;
    g.add(knot);

    // a small drift of snow on the lid
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xe8f1ff,
      roughness: 0.92,
      metalness: 0,
    });
    const snow = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), snowMat);
    snow.scale.set(w * 0.26, h * 0.07, d * 0.22);
    snow.position.set(w * 0.2, h + h * 0.1, -d * 0.22);
    g.add(snow);

    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    return g;
  }

  _buildGifts() {
    const spots = [
      [-2.35, 2.15, 0.55, 0.95, 0.62, 0.75],
      [2.5, 2.05, -0.4, 0.8, 0.55, 0.62],
      [-3.4, 1.7, -1.5, 0.62, 0.45, 0.52],
      [3.55, 1.45, 1.2, 0.7, 0.5, 0.58],
      [1.55, 2.5, 1.8, 0.55, 0.62, 0.5],
      [-1.2, 2.0, -2.4, 0.72, 0.5, 0.62],
      [3.9, 1.2, -1.9, 0.5, 0.38, 0.46],
      [-4.0, 1.15, 2.0, 0.55, 0.42, 0.5],
    ];
    spots.forEach((s, i) => {
      const [x, z, rot, w, h, d] = s;
      const [boxC, ribC] = GIFT_COLORS[i % GIFT_COLORS.length];
      const gift = this._makeGift(w, h, d, boxC, ribC);
      gift.position.set(x, 0, z);
      gift.rotation.y = rot;
      this.scene.add(gift);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 3.2, d * 3.2),
        new THREE.MeshBasicMaterial({
          map: this.tex.glowBig,
          color: 0x000000,
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
        })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(x, 0.012, z);
      this.scene.add(shadow);
    });

    // a couple of larger gifts behind the trunk
    const big = this._makeGift(0.95, 0.72, 0.85, 0x8f1d33, 0xf3d18a);
    big.position.set(0.4, 0, -1.9);
    big.rotation.y = -0.35;
    this.scene.add(big);
    const big2 = this._makeGift(0.8, 0.62, 0.7, 0x123f5c, 0xf6eeda);
    big2.position.set(-1.1, 0, -1.6);
    big2.rotation.y = 0.5;
    this.scene.add(big2);
  }

  /* ---------------- stockings ---------------- */

  _makeStocking(color) {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-0.16, 0);
    shape.lineTo(0.16, 0);
    shape.lineTo(0.16, -0.42);
    shape.quadraticCurveTo(0.38, -0.44, 0.5, -0.46);
    shape.quadraticCurveTo(0.63, -0.47, 0.63, -0.57);
    shape.quadraticCurveTo(0.63, -0.69, 0.5, -0.7);
    shape.quadraticCurveTo(0.38, -0.71, 0.3, -0.66);
    shape.lineTo(0.16, -0.62);
    shape.lineTo(-0.16, -0.62);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
      curveSegments: 12,
    });
    geo.translate(0, 0, -0.05);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.78,
      metalness: 0.02,
    });
    g.add(new THREE.Mesh(geo, mat));

    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.13, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.92 })
    );
    cuff.position.y = 0.04;
    g.add(cuff);

    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.012, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xf3d18a, metalness: 0.8, roughness: 0.3 })
    );
    loop.position.y = 0.13;
    g.add(loop);

    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  }

  _buildStockings() {
    const defs = [
      { color: 0xb32037, ang: -0.78, y: 2.25 },
      { color: 0x0e5a3e, ang: 0.62, y: 1.85 },
      { color: 0xd8c9a8, ang: 1.12, y: 1.55 },
    ];
    for (const d of defs) {
      const coneR = TREE_R * (1 - d.y / TREE_H);
      const r = coneR + 0.18;
      const x = Math.sin(d.ang) * r;
      const z = Math.cos(d.ang) * r;
      const s = this._makeStocking(d.color);
      s.position.set(x, d.y, z);
      s.rotation.y = d.ang;
      s.rotation.z = (d.ang > 0 ? -1 : 1) * 0.06;
      this.scene.add(s);

      const top = new THREE.Vector3(x, d.y + 0.14, z);
      const branch = new THREE.Vector3(0, d.y + 0.55, 0);
      const pts = [top, branch];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({
          color: 0xd9b06a,
          transparent: true,
          opacity: 0.35,
        })
      );
      this.scene.add(line);
    }
  }

  /* ---------------- candy canes ---------------- */

  _buildCandyCanes() {
    const mat = new THREE.MeshStandardMaterial({
      map: this.tex.candy,
      roughness: 0.38,
      metalness: 0.05,
    });
    const make = (x, z, ry, s) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.55, 0),
        new THREE.Vector3(0, 0.92, 0),
        new THREE.Vector3(0.02, 1.1, 0),
        new THREE.Vector3(0.17, 1.19, 0),
        new THREE.Vector3(0.33, 1.13, 0),
        new THREE.Vector3(0.41, 0.98, 0),
        new THREE.Vector3(0.39, 0.86, 0),
      ]);
      const geo = new THREE.TubeGeometry(curve, 60, 0.075, 10, false);
      const cane = new THREE.Mesh(geo, mat);
      cane.position.set(x, 0, z);
      cane.rotation.y = ry;
      cane.scale.setScalar(s);
      cane.castShadow = true;
      cane.receiveShadow = true;
      this.scene.add(cane);
    };
    make(-2.9, 2.9, 0.4, 1.0);
    make(3.1, 2.5, -0.5, 0.85);
    make(-3.9, -0.6, 1.9, 0.75);
  }

  /* ---------------- pet baubles ---------------- */

  _computeFloatSlots() {
    const n = PET_DEFS.length;
    const slots = [];
    for (let i = 0; i < n; i++) {
      const a = this.isPortrait
        ? -1.08 + (i / (n - 1)) * 2.16 + Math.sin(i * 3.1) * 0.04
        : -1.2 + (i / (n - 1)) * 2.4 + Math.sin(i * 3.1) * 0.05;
      const r = this.isPortrait ? 2.3 + (i % 3) * 0.5 : 5.0 + (i % 3) * 0.8;
      const y = this.isPortrait
        ? 1.55 + ((i * 0.6180339887 + 0.11) % 1) * 4.5
        : 1.7 + ((i * 0.6180339887 + 0.11) % 1) * 4.0;
      slots.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
    }
    this.floatSlots = slots;
    return slots;
  }

  _buildPets() {
    const slots = this._computeFloatSlots();

    for (let i = 0; i < PET_DEFS.length; i++) {
      const def = PET_DEFS[i];
      const pivot = new THREE.Group();
      const ball = this._makeBauble(def, this.petTextures[def.key]);
      pivot.add(ball);
      this.scene.add(pivot);

      // home anchor on the tree (front arc)
      const ang = -1.15 + (i / (PET_DEFS.length - 1)) * 2.3 + Math.sin(i * 5.7) * 0.06;
      const y = 1.6 + ((i * 0.6180339887 + 0.17) % 1) * (TREE_H - 3.2);
      const coneR = TREE_R * (1 - y / TREE_H);
      const r = coneR + 0.6;
      const anchor = new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r);

      // hanging string
      const stringGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.13, 0),
      ]);
      const string = new THREE.Line(
        stringGeo,
        new THREE.LineBasicMaterial({ color: 0xe4be7c, transparent: true, opacity: 0.55 })
      );
      pivot.add(string);

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 12, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.userData = { kind: 'pet', ref: null };
      ball.add(hit);

      const pet = {
        def,
        type: def.type || 'normal',
        cracked: false,
        index: i,
        pivot,
        ball,
        hit,
        string,
        anchor,
        slot: slots[i],
        state: 'hanging',
        phase: Math.random() * Math.PI * 2,
        hoverScale: 1,
        tween: null,
        glow: ball.userData.glow,
        petMesh: ball.userData.petMesh,
        sparkle: ball.userData.sparkle,
        frostShell: ball.userData.frostShell,
      };
      hit.userData.ref = pet;
      this.pets.push(pet);

      // title state — everything is hung and lit
      pivot.position.copy(anchor);
      ball.position.set(0, -0.5, 0);
      pivot.rotation.set(0, Math.atan2(anchor.x, anchor.z), 0);
    }
  }

  _makeBauble(def, texture) {
    const group = new THREE.Group();
    const type = def.type || 'normal';
    const gold = type === 'gold';
    const frosty = type === 'frost';

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.glowBig,
        color: gold ? 0xffcf7a : frosty ? 0xbfe8ff : def.glow,
        transparent: true,
        opacity: type === 'normal' ? 0.0 : 0.12,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      })
    );
    glow.scale.set(1.18, 1.18, 1);
    glow.renderOrder = 6;
    group.add(glow);

    // pet portrait inside the glass — an opaque cut-out so the refraction can see it
    const petMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.54),
      new THREE.MeshBasicMaterial({
        map: texture,
        color: 0xd2d2d2,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        toneMapped: true,
      })
    );
    petMesh.position.set(0, 0.02, 0.02);
    group.add(petMesh);

    // snow mound and specks inside the globe
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 8),
      new THREE.MeshStandardMaterial({
        color: 0xe9f3ff,
        roughness: 0.88,
        metalness: 0,
        emissive: 0x1d2a42,
        emissiveIntensity: 0.35,
      })
    );
    mound.scale.set(0.2, 0.075, 0.2);
    mound.position.y = -0.31;
    group.add(mound);

    const speckCount = 9;
    const specks = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.011, 6, 4),
      new THREE.MeshBasicMaterial({ color: 0xe6f2ff }),
      speckCount
    );
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3(1, 1, 1);
    const q = new THREE.Quaternion();
    for (let i = 0; i < speckCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(Math.random() * 2 - 1);
      const r = 0.13 + Math.random() * 0.18;
      p.set(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * 0.8, Math.sin(b) * Math.sin(a) * r);
      m.compose(p, q, s);
      specks.setMatrixAt(i, m);
    }
    specks.instanceMatrix.needsUpdate = true;
    group.add(specks);

    // Real refraction on desktop; a cheap fake-glass shell in the
    // conservative tier (transmission is a full extra scene pass).
    const glassMat = this.lowPower
      ? new THREE.MeshStandardMaterial({
          color: gold ? 0xffe2b0 : frosty ? 0xd6efff : 0xdceeff,
          metalness: 0.08,
          roughness: 0.14,
          transparent: true,
          opacity: frosty ? 0.5 : 0.34,
          depthWrite: false,
          envMapIntensity: 1.15,
          side: THREE.FrontSide,
        })
      : new THREE.MeshPhysicalMaterial({
          color: gold ? 0xffe2b0 : frosty ? 0xd6efff : 0xffffff,
          metalness: 0,
          roughness: 0.025,
          transmission: frosty ? 0.88 : 0.98,
          thickness: 0.3,
          ior: 1.46,
          clearcoat: 0.75,
          clearcoatRoughness: 0.03,
          envMapIntensity: 1.0,
          specularIntensity: 1,
          attenuationColor: new THREE.Color(gold ? 0xffcf8a : frosty ? 0xcfeaff : 0xd8eeff),
          attenuationDistance: 5.0,
          side: THREE.FrontSide,
        });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.43, 32, 24), glassMat);
    glass.receiveShadow = true;
    group.add(glass);

    // subtle fresnel rim
    const rimMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      uniforms: {
        uColor: { value: new THREE.Color(gold ? 0xffdf9e : frosty ? 0xcfeaff : 0xbfe0ff) },
        uPower: { value: 2.8 },
        uIntensity: { value: 0.4 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vN = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        uniform vec3 uColor;
        uniform float uPower, uIntensity;
        void main() {
          float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
          f = pow(clamp(f, 0.0, 1.0), uPower);
          gl_FragColor = vec4(uColor, f * uIntensity);
        }
      `,
    });
    const rim = new THREE.Mesh(new THREE.SphereGeometry(0.434, 32, 24), rimMat);
    rim.renderOrder = 4;
    group.add(rim);

    // reflected highlights
    const hi = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.glow,
        color: 0xffffff,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      })
    );
    hi.scale.set(0.16, 0.25, 1);
    hi.position.set(-0.18, 0.23, 0.28);
    hi.renderOrder = 5;
    group.add(hi);
    const hi2 = hi.clone();
    hi2.material = hi.material.clone();
    hi2.material.opacity = 0.28;
    hi2.scale.set(0.09, 0.12, 1);
    hi2.position.set(0.17, -0.22, 0.3);
    group.add(hi2);

    // gold cap + ring + bow
    const metal = new THREE.MeshStandardMaterial({
      color: gold ? 0xffd487 : 0xe9c078,
      metalness: 0.92,
      roughness: 0.24,
      emissive: 0x2a1a05,
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.1, 18), metal);
    cap.position.y = 0.45;
    cap.castShadow = true;
    group.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 8, 20), metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.51;
    group.add(ring);

    const ribbonColor = new THREE.Color(gold ? 0xffc94f : def.ribbon);
    const ribbon = new THREE.MeshStandardMaterial({
      color: ribbonColor,
      roughness: 0.42,
      metalness: 0.35,
      emissive: ribbonColor.clone().multiplyScalar(0.14),
    });
    for (const side of [-1, 1]) {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), ribbon);
      petal.scale.set(0.085, 0.045, 0.03);
      petal.position.set(side * 0.085, 0.5, 0.01);
      petal.rotation.z = side * 0.5;
      group.add(petal);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), ribbon);
    knot.position.y = 0.5;
    group.add(knot);

    // special aura sparkle
    let sparkle = null;
    if (type !== 'normal') {
      sparkle = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.tex.starGlow,
          color: gold ? 0xffd27a : 0xcfeaff,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sparkle.scale.set(0.26, 0.26, 1);
      sparkle.position.set(0.3, 0.26, 0.18);
      sparkle.renderOrder = 7;
      group.add(sparkle);
    }

    // frost crust, removed when the player cracks it
    let frostShell = null;
    if (frosty) {
      frostShell = new THREE.Mesh(
        new THREE.SphereGeometry(0.446, 32, 24),
        new THREE.MeshBasicMaterial({
          map: this.tex.frost,
          color: 0xb9e2ff,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          side: THREE.FrontSide,
        })
      );
      frostShell.renderOrder = 8;
      group.add(frostShell);
    }

    // all visual parts shrink together; the invisible hit sphere stays large
    const content = new THREE.Group();
    content.scale.setScalar(0.72);
    while (group.children.length) content.add(group.children[0]);
    group.add(content);

    group.userData = { glow, petMesh, sparkle, frostShell, type };
    return group;
  }

  /* ---------------- collectibles ---------------- */

  _treatSpots() {
    const p = this.isPortrait;
    const gifts = p
      ? [
          new THREE.Vector3(-2.6, 1.5, 1.7),
          new THREE.Vector3(2.7, 1.2, 1.6),
          new THREE.Vector3(-2.9, 2.0, -0.7),
          new THREE.Vector3(2.9, 2.1, -0.8),
          new THREE.Vector3(-2.2, 1.0, 2.7),
          new THREE.Vector3(2.3, 1.6, 2.6),
        ]
      : [
          new THREE.Vector3(-4.9, 1.35, 2.6),
          new THREE.Vector3(5.3, 1.1, 2.1),
          new THREE.Vector3(-5.6, 1.9, -1.3),
          new THREE.Vector3(5.6, 2.0, -1.6),
          new THREE.Vector3(-3.9, 0.95, 4.2),
          new THREE.Vector3(4.1, 1.5, 4.0),
        ];
    const stockings = p
      ? [
          new THREE.Vector3(-2.8, 2.35, 1.5),
          new THREE.Vector3(2.75, 2.4, 1.4),
          new THREE.Vector3(-2.35, 1.0, 2.75),
        ]
      : [
          new THREE.Vector3(-5.2, 2.3, 2.4),
          new THREE.Vector3(5.0, 2.45, 2.2),
          new THREE.Vector3(-4.6, 1.0, 4.4),
        ];
    return { gifts, stockings };
  }

  _buildCollectibles() {
    const { gifts: giftSpots, stockings: stockingSpots } = this._treatSpots();

    const make = (kind, groupObj, spots, i) => {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.tex.glowBig,
          color: kind === 'gift' ? 0xffcf9e : 0xffb0b0,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.scale.set(1.25, 1.25, 1);
      groupObj.add(glow);

      const spark = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.tex.starGlow,
          color: kind === 'gift' ? 0xffe6b0 : 0xffd0d8,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      spark.scale.set(0.26, 0.26, 1);
      spark.position.set(0.22, 0.52, 0);
      groupObj.add(spark);

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 10, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      groupObj.add(hit);

      const obj = {
        kind,
        group: groupObj,
        glow,
        spark,
        hit,
        spots,
        active: false,
        collecting: false,
        collectT: 0,
        base: spots[i % spots.length].clone(),
        phase: Math.random() * Math.PI * 2,
        index: i,
        scale: 1,
        baseScale: groupObj.scale.x || 1,
      };
      hit.userData = { kind, ref: obj };
      groupObj.visible = false;
      groupObj.scale.setScalar(0.001);
      this.scene.add(groupObj);
      this.collectibles.push(obj);
      return obj;
    };

    for (let i = 0; i < 3; i++) {
      const [boxC, ribC] = GIFT_COLORS[(i + 2) % GIFT_COLORS.length];
      const gift = this._makeGift(0.46, 0.38, 0.46, boxC, ribC);
      gift.scale.setScalar(1.35);
      make('gift', gift, giftSpots, i);
    }
    for (let i = 0; i < 2; i++) {
      const s = this._makeStocking(i === 0 ? 0xb32037 : 0x0e5a3e);
      s.position.y = 0;
      const wrap = new THREE.Group();
      wrap.add(s);
      s.position.y = -0.3;
      wrap.scale.setScalar(1.1);
      make('stocking', wrap, stockingSpots, i);
    }
  }

  setCollectibleActive(obj, active, delay = 0) {
    obj.active = active;
    obj.collecting = false;
    obj.collectT = 0;
    if (active) {
      obj.group.visible = true;
      obj.group.position.copy(obj.base);
      obj.group.rotation.set(0, Math.random() * Math.PI * 2, 0);
      obj.scale = 0.001;
      obj.appearDelay = delay;
      obj.group.scale.setScalar(0.001);
    } else {
      obj.group.visible = false;
    }
  }

  collectCollectible(obj) {
    if (!obj.active || obj.collecting) return;
    obj.collecting = true;
    obj.collectT = 0;
    obj.active = false;
    this.burst(obj.group.position, obj.kind === 'gift' ? [0xffd27a, 0xff9d6e, 0xfff1d0] : [0xff9d9d, 0xfff1d0, 0x9ff0d0], 46);
    if (this.onCollectibleDone) this.onCollectibleDone(obj);
  }

  /* ---------------- particles ---------------- */

  _buildParticles() {
    const MAX = 3600;
    this.fxMax = MAX;
    this.fxPos = new Float32Array(MAX * 3);
    this.fxVel = new Float32Array(MAX * 3);
    this.fxCol = new Float32Array(MAX * 3);
    this.fxSize = new Float32Array(MAX);
    this.fxLife = new Float32Array(MAX);
    this.fxMaxLife = new Float32Array(MAX);
    this.fxDrag = new Float32Array(MAX);
    this.fxGrav = new Float32Array(MAX);
    this.fxAlpha = new Float32Array(MAX);
    this.fxHead = 0;
    this.fxActive = 0;

    const geo = new THREE.BufferGeometry();
    this.fxPosAttr = new THREE.BufferAttribute(this.fxPos, 3);
    this.fxColAttr = new THREE.BufferAttribute(this.fxCol, 3);
    this.fxSizeAttr = new THREE.BufferAttribute(this.fxSize, 1);
    this.fxAlphaAttr = new THREE.BufferAttribute(this.fxAlpha, 1);
    this.fxPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.fxColAttr.setUsage(THREE.DynamicDrawUsage);
    this.fxSizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.fxAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.fxPosAttr);
    geo.setAttribute('aColor', this.fxColAttr);
    geo.setAttribute('aSize', this.fxSizeAttr);
    geo.setAttribute('aAlpha', this.fxAlphaAttr);
    geo.setDrawRange(0, 0);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 900 }, uMap: { value: this.tex.glow } },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = max(1.0, aSize * uScale / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a;
          gl_FragColor = vec4(vColor, a * vAlpha);
        }
      `,
    });
    this.fx = new THREE.Points(geo, mat);
    this.fx.frustumCulled = false;
    this.scene.add(this.fx);
    this.fxMat = mat;
  }

  burst(pos, colors, count = 60, opts = {}) {
    const {
      speed = 2.2,
      up = 1.2,
      gravity = 2.6,
      drag = 1.8,
      life = 1.4,
      size = 0.09,
      spread = 1,
    } = opts;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const idx = this.fxHead;
      this.fxHead = (this.fxHead + 1) % this.fxMax;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const sp = speed * (0.25 + Math.random() * 0.75);
      const vx = Math.sin(phi) * Math.cos(theta) * sp * spread;
      const vy = Math.cos(phi) * sp * 0.8 + up * (0.4 + Math.random() * 0.8);
      const vz = Math.sin(phi) * Math.sin(theta) * sp * spread;
      this.fxPos[idx * 3] = pos.x + vx * 0.02;
      this.fxPos[idx * 3 + 1] = pos.y + vy * 0.02;
      this.fxPos[idx * 3 + 2] = pos.z + vz * 0.02;
      this.fxVel[idx * 3] = vx;
      this.fxVel[idx * 3 + 1] = vy;
      this.fxVel[idx * 3 + 2] = vz;
      c.setHex(colors[(Math.random() * colors.length) | 0]);
      this.fxCol[idx * 3] = c.r;
      this.fxCol[idx * 3 + 1] = c.g;
      this.fxCol[idx * 3 + 2] = c.b;
      this.fxSize[idx] = size * (0.5 + Math.random());
      this.fxLife[idx] = life * (0.6 + Math.random() * 0.65);
      this.fxMaxLife[idx] = this.fxLife[idx];
      this.fxDrag[idx] = drag * (0.7 + Math.random() * 0.6);
      this.fxGrav[idx] = gravity;
      this.fxAlpha[idx] = 1;
    }
    this.fxActive = Math.min(this.fxMax, this.fxActive + count);
  }

  ringScatter(center, opts = {}) {
    const {
      radius = 2.6,
      thickness = 0.45,
      count = 180,
      speed = 3.0,
      up = 1.0,
      gravity = 1.1,
      drag = 1.1,
      life = 1.9,
      size = 0.08,
      colors = [0xffd27a, 0xfff1d0, 0x9ff0d0, 0xaec4ff],
    } = opts;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const idx = this.fxHead;
      this.fxHead = (this.fxHead + 1) % this.fxMax;
      const theta = Math.random() * Math.PI * 2;
      const rr = radius + (Math.random() - 0.5) * thickness;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const sp = speed * (0.65 + Math.random() * 0.65);
      this.fxPos[idx * 3] = center.x + cos * rr;
      this.fxPos[idx * 3 + 1] = center.y + 0.2 + Math.random() * 0.5;
      this.fxPos[idx * 3 + 2] = center.z + sin * rr;
      this.fxVel[idx * 3] = cos * sp;
      this.fxVel[idx * 3 + 1] = up * (0.3 + Math.random() * 0.8);
      this.fxVel[idx * 3 + 2] = sin * sp;
      c.setHex(colors[(Math.random() * colors.length) | 0]);
      this.fxCol[idx * 3] = c.r;
      this.fxCol[idx * 3 + 1] = c.g;
      this.fxCol[idx * 3 + 2] = c.b;
      this.fxSize[idx] = size * (0.55 + Math.random());
      this.fxLife[idx] = life * (0.65 + Math.random() * 0.6);
      this.fxMaxLife[idx] = this.fxLife[idx];
      this.fxDrag[idx] = drag * (0.7 + Math.random() * 0.6);
      this.fxGrav[idx] = gravity;
      this.fxAlpha[idx] = 1;
    }
    this.fxActive = Math.min(this.fxMax, this.fxActive + count);
  }

  _updateParticles(dt) {
    const max = this.fxMax;
    let alive = 0;
    for (let i = 0; i < max; i++) {
      if (this.fxLife[i] <= 0) {
        this.fxAlpha[i] = 0;
        continue;
      }
      this.fxLife[i] -= dt;
      if (this.fxLife[i] <= 0) {
        this.fxAlpha[i] = 0;
        continue;
      }
      alive++;
      const k = Math.exp(-this.fxDrag[i] * dt);
      this.fxVel[i * 3] *= k;
      this.fxVel[i * 3 + 1] = this.fxVel[i * 3 + 1] * k - this.fxGrav[i] * dt;
      this.fxVel[i * 3 + 2] *= k;
      this.fxPos[i * 3] += this.fxVel[i * 3] * dt;
      this.fxPos[i * 3 + 1] += this.fxVel[i * 3 + 1] * dt;
      this.fxPos[i * 3 + 2] += this.fxVel[i * 3 + 2] * dt;
      const t = this.fxLife[i] / this.fxMaxLife[i];
      this.fxAlpha[i] = Math.min(1, t * 1.6) * t;
    }
    this.fxActive = alive;
    this.fxPosAttr.needsUpdate = true;
    this.fxColAttr.needsUpdate = true;
    this.fxSizeAttr.needsUpdate = true;
    this.fxAlphaAttr.needsUpdate = true;
    this.fx.geometry.setDrawRange(0, max);
  }

  /* ---------------- snow ---------------- */

  _buildSnow() {
    const low = this.lowPower;
    const n = low ? 900 : 1700;
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const speed = new Float32Array(n);
    const phase = new Float32Array(n);
    this.snowData = { n, speed, baseX: new Float32Array(n), baseZ: new Float32Array(n) };
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 36;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 34 + 2;
      size[i] = 0.022 + Math.pow(Math.random(), 2.2) * 0.055;
      speed[i] = 0.35 + Math.random() * 0.85;
      phase[i] = Math.random() * Math.PI * 2;
    }
    this.snowData.pos = pos;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.snowUniforms = { uTime: { value: 0 }, uScale: { value: 900 } };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.snowUniforms,
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime, uScale;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float tw = 0.65 + 0.35 * sin(uTime * 1.5 + aPhase);
          vAlpha = 0.55 * tw;
          gl_PointSize = max(1.0, aSize * uScale / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.1, length(d));
          gl_FragColor = vec4(vec3(0.85, 0.92, 1.0), a * vAlpha);
        }
      `,
    });
    this.snow = new THREE.Points(geo, mat);
    this.snow.frustumCulled = false;
    this.scene.add(this.snow);
  }

  _updateSnow(dt, t) {
    const d = this.snowData;
    const p = d.pos;
    const boost = this.snowBoost * (1 + this.aurora * 0.55);
    for (let i = 0; i < d.n; i++) {
      const sp = d.speed[i] * boost;
      p[i * 3 + 1] -= sp * dt;
      p[i * 3] += Math.sin(t * 0.6 + i * 0.7) * 0.045 * dt + 0.02 * dt;
      p[i * 3 + 2] += Math.cos(t * 0.45 + i * 0.3) * 0.03 * dt;
      if (p[i * 3 + 1] < 0.02) {
        p[i * 3 + 1] = 15 + Math.random() * 2;
        p[i * 3] = (Math.random() - 0.5) * 36;
        p[i * 3 + 2] = (Math.random() - 0.5) * 34 + 2;
      }
      if (p[i * 3] > 19) p[i * 3] = -19;
      if (p[i * 3] < -19) p[i * 3] = 19;
    }
    this.snow.geometry.attributes.position.needsUpdate = true;
  }

  /* ---------------- state transitions ---------------- */

  setMode(mode) {
    this.mode = mode;
    const bloomScale = this.lowPower ? 0.66 : 1;
    if (mode === 'title') {
      this.bloomTarget = 0.58 * bloomScale;
      this.snowBoost = 1;
    } else if (mode === 'play') {
      this.bloomTarget = 0.5 * bloomScale;
      this.snowBoost = 1;
    } else if (mode === 'finale') {
      this.bloomTarget = 0.8 * bloomScale;
      this.snowBoost = 1.7;
    }
    this._layoutCamera();
  }

  _layoutCamera() {
    const p = this.isPortrait;
    if (this.mode === 'title') {
      this.cameraBase.set(0, p ? 4.1 : 3.75, p ? 19.2 : 14.7);
      this.cameraTarget.set(0, p ? 3.7 : 3.4, 0);
    } else if (this.mode === 'play') {
      this.cameraBase.set(0, p ? 3.95 : 3.65, p ? 18.4 : 14.55);
      this.cameraTarget.set(0, p ? 3.55 : 3.38, 0);
    } else {
      this.cameraBase.set(0, p ? 4.4 : 4.35, p ? 17.6 : 13.6);
      this.cameraTarget.set(0, p ? 3.7 : 3.8, 0);
    }
  }

  startRound() {
    this.setMode('play');
    this.placedCount = 0;
    this.auroraTarget = 0;
    this.setLit(0.16);
    this.pets.forEach((pet, i) => {
      pet.state = 'toFloat';
      pet.tween = {
        t: -i * 0.045,
        dur: 1.15,
        from: pet.pivot.position.clone(),
        fromBallY: pet.ball.position.y,
        to: pet.slot.clone(),
        arc: 0.8 + Math.random() * 0.4,
        side: Math.random() > 0.5 ? 1 : -1,
      };
      pet.string.visible = false;
    });
    this.collectibles.forEach((c, i) => {
      this.setCollectibleActive(c, true, 0.7 + i * 0.08);
    });
    this.snowBoost = 1;
  }

  resetRound() {
    this.setMode('play');
    this.placedCount = 0;
    this.aurora = 0;
    this.auroraTarget = 0;
    this._applyAurora();
    this.setLit(0.16, true);
    this.tweens.length = 0;
    this.fireworkQueue.length = 0;
    this.pets.forEach((pet) => {
      pet.state = 'floating';
      pet.tween = null;
      pet.cracked = false;
      if (pet.frostShell) pet.frostShell.visible = true;
      pet.pivot.position.copy(pet.slot);
      pet.pivot.rotation.set(0, 0, 0);
      pet.ball.position.set(0, 0, 0);
      pet.ball.scale.setScalar(1);
      pet.hoverScale = 1;
      pet.string.visible = false;
    });
    this.collectibles.forEach((c, i) => {
      c.group.visible = false;
      c.active = false;
      c.collecting = false;
      c.scale = 1;
      this.setCollectibleActive(c, true, 0.15 + i * 0.05);
    });
    this.starMat.emissiveIntensity = 2.6;
    this.starGlow.material.opacity = 0.45;
    this.starGlow.scale.set(1.55, 1.55, 1);
    this.snowBoost = 1;
    this.clearFx();
  }

  clearFx() {
    for (let i = 0; i < this.fxMax; i++) {
      this.fxLife[i] = 0;
      this.fxAlpha[i] = 0;
    }
    this._updateParticles(0.016);
  }

  crackPet(pet) {
    if (!pet || pet.type !== 'frost' || pet.cracked || pet.state !== 'floating') return false;
    pet.cracked = true;
    if (pet.frostShell) pet.frostShell.visible = false;
    const p = pet.ball.getWorldPosition(new THREE.Vector3());
    this.burst(p, [0xdff4ff, 0xffffff, 0x9fd8ff, 0x7fb8ff], 52, {
      speed: 1.8,
      up: 0.5,
      gravity: 2.4,
      drag: 1.4,
      life: 1.1,
      size: 0.065,
    });
    return true;
  }

  collectPet(pet) {
    if (pet.state !== 'floating') return false;
    pet.hoverScale = 1;
    pet.ball.scale.setScalar(1);
    pet.state = 'flying';
    pet.tween = {
      t: 0,
      dur: 0.85,
      from: pet.pivot.position.clone(),
      fromBallY: pet.ball.position.y,
      to: pet.anchor.clone(),
      arc: 0.7,
    };
    pet.string.visible = true;
    pet.string.material.opacity = 0;
    return true;
  }

  finale() {
    this.setMode('finale');
    this.setLit(1);
    this.starMat.emissiveIntensity = 3.6;
    this.starGlow.material.opacity = 0.62;
    this.starGlow.scale.set(2.0, 2.0, 1);
    const starPos = this.star.position.clone();
    this.burst(starPos, [0xffe6b0, 0xffd27a, 0xfff8e8], 160, {
      speed: 4.5,
      up: 1.5,
      gravity: 0.9,
      drag: 0.9,
      life: 2.6,
      size: 0.12,
    });
    this.ringScatter(new THREE.Vector3(0, 0, 0), {
      radius: 3.2,
      thickness: 0.6,
      count: 300,
      speed: 4.8,
      up: 1.6,
      gravity: 1.0,
      drag: 0.9,
      life: 2.6,
      size: 0.1,
      colors: [0xffd27a, 0xfff1d0, 0x9ff0d0, 0xaec4ff, 0xffffff],
    });
    // schedule fireworks
    this.fireworkQueue = [];
    const colors = [
      [0xffd27a, 0xfff3d0, 0xffb066],
      [0x9ff0d0, 0x6fe0c0, 0xd8fff0],
      [0xff9d9d, 0xffd0d0, 0xff6f7a],
      [0xaec4ff, 0xdce6ff, 0x7f9dff],
      [0xfff1d0, 0xffd27a, 0xffe6b0],
    ];
    for (let i = 0; i < 10; i++) {
      this.fireworkQueue.push({
        t: 0.35 + i * 0.42 + Math.random() * 0.2,
        pos: new THREE.Vector3(
          (Math.random() - 0.5) * 15,
          7.4 + Math.random() * 4.5,
          -5 - Math.random() * 7
        ),
        colors: colors[i % colors.length],
      });
    }
    this.fireworkClock = 0;
  }

  /* ---------------- picking ---------------- */

  pick(ndcX, ndcY) {
    this._ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this._ndc, this.camera);
    const petHits = [];
    for (const pet of this.pets) {
      if (pet.state === 'floating') petHits.push(pet.hit);
    }
    // pets always win a tie — they are the goal of the round
    const petInter = this.raycaster.intersectObjects(petHits, false);
    if (petInter.length) {
      const ud = petInter[0].object.userData;
      return { kind: ud.kind, ref: ud.ref };
    }
    const treatHits = [];
    for (const c of this.collectibles) {
      if (c.active) treatHits.push(c.hit);
    }
    const treatInter = this.raycaster.intersectObjects(treatHits, false);
    if (!treatInter.length) return null;
    const ud = treatInter[0].object.userData;
    return { kind: ud.kind, ref: ud.ref };
  }

  setHover(target) {
    this.hoverTarget = target;
  }

  /* ---------------- camera / projection ---------------- */

  setPointer(nx, ny) {
    this.pointer.set(nx, ny);
  }

  getScreenPos(v3) {
    this._tmpV.copy(v3).project(this.camera);
    return {
      x: (this._tmpV.x * 0.5 + 0.5) * window.innerWidth,
      y: (-this._tmpV.y * 0.5 + 0.5) * window.innerHeight,
      visible: this._tmpV.z < 1,
    };
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.75 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    // EffectComposer resets every pass to full size; put the bloom chain back
    // on its half-resolution budget in the conservative tier.
    if (this.lowPower && this.bloom && this.bloom.setSize) {
      this.bloom.setSize(
        Math.max(1, Math.round(w * dpr * 0.5)),
        Math.max(1, Math.round(h * dpr * 0.5))
      );
    }
    this.camera.aspect = w / h;

    const portrait = h > w * 1.15;
    this.camera.fov = portrait ? 48 : 38;
    if (this.pets) {
      for (const pet of this.pets) {
        if (pet.hit) pet.hit.scale.setScalar(portrait ? 1.35 : 1);
      }
    }
    if (portrait !== this.isPortrait) {
      this.isPortrait = portrait;
      if (this.pets && this.pets.length) {
        const slots = this._computeFloatSlots();
        this.pets.forEach((pet, i) => {
          pet.slot.copy(slots[i]);
          if (pet.hit) pet.hit.scale.setScalar(portrait ? 1.35 : 1);
          if (pet.state === 'floating') pet.pivot.position.copy(pet.slot);
        });
      }
      if (this.collectibles && this.collectibles.length) {
        const sets = this._treatSpots();
        this.collectibles.forEach((c) => {
          const list = c.kind === 'gift' ? sets.gifts : sets.stockings;
          c.spots = list;
          c.base.copy(list[c.index % list.length]);
          if (c.active) c.group.position.copy(c.base);
        });
      }
      this._layoutCamera();
    }
    this.camera.updateProjectionMatrix();

    const scale = (h * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.uScale = scale;
    this.treeUniforms.uScale.value = scale;
    this.starUniforms.uScale.value = scale;
    this.snowUniforms.uScale.value = scale;
    this.fxMat.uniforms.uScale.value = scale;
    this.groundGlints.material.uniforms.uScale.value = scale;
    if (this.smokeUniforms) this.smokeUniforms.uScale.value = scale;
  }

  /* ---------------- update ---------------- */

  update(dt, elapsed) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const t = this.time;
    this.aurora += (this.auroraTarget - this.aurora) * Math.min(1, dt * 1.5);
    this._applyAurora();
    this.motionTime += dt * (1 - this.aurora * 0.45);
    const mt = this.motionTime;

    // lit animation
    this.lit += (this.litTarget - this.lit) * Math.min(1, dt * 2.6);
    this.treeUniforms.uLit.value = this.lit;
    this.treeUniforms.uTime.value = t;
    this.treeUniforms.uPulseT.value = Math.max(0, this.treeUniforms.uPulseT.value - dt * 1.25);

    this.starUniforms.uTime.value = t;
    this.snowUniforms.uTime.value = t;
    if (this.smokeUniforms) this.smokeUniforms.uTime.value = t;
    this.groundGlints.material.uniforms.uTime.value = t;
    for (const u of this.auroraUniforms) u.uTime.value = t;

    this.star.rotation.y = Math.sin(t * 0.32) * 0.14;
    this.star.rotation.z = Math.sin(t * 0.5) * 0.05;
    const starPulse = 1 + Math.sin(t * 1.6) * 0.035;
    this.star.scale.setScalar(1.05 * starPulse);
    this.starLight.intensity = 20 + this.lit * 16 + Math.sin(t * 1.9) * 2;

    this.warmLight.intensity = 22 + this.lit * 8 + Math.sin(t * 2.1) * 1.5 + this.aurora * 8;
    const bloomGoal = this.bloomTarget + this.aurora * 0.16;
    this.bloom.strength += (bloomGoal - this.bloom.strength) * Math.min(1, dt * 2);
    this.bloom.strength += Math.sin(t * 8.0) * 0.004;

    // pets
    for (const pet of this.pets) {
      if (pet.state === 'toFloat' && pet.tween) {
        const tw = pet.tween;
        tw.t += dt;
        if (tw.t < 0) continue;
        const k = clamp01(tw.t / tw.dur);
        const e = easeInOutCubic(k);
        const from = tw.from;
        const to = tw.to;
        pet.pivot.position.lerpVectors(from, to, e);
        const mid = from.clone().lerp(to, 0.5);
        mid.y += 1.1;
        mid.x += (to.x > 0 ? 1 : -1) * 0.5;
        // quadratic-ish arc
        pet.pivot.position.lerp(mid, Math.sin(k * Math.PI) * 0.55);
        pet.ball.position.y = THREE.MathUtils.lerp(tw.fromBallY, 0, easeOutCubic(k));
        pet.pivot.rotation.z = Math.sin(k * Math.PI) * 0.25 * tw.side;
        if (k >= 1) {
          pet.state = 'floating';
          pet.tween = null;
          pet.pivot.position.copy(pet.slot);
          pet.pivot.rotation.set(0, 0, 0);
          pet.ball.position.set(0, 0, 0);
        }
      } else if (pet.state === 'flying' && pet.tween) {
        const tw = pet.tween;
        tw.t += dt;
        const k = clamp01(tw.t / tw.dur);
        const e = easeInOutCubic(k);
        const from = tw.from;
        const to = tw.to;
        const ctrl = from.clone().lerp(to, 0.5);
        ctrl.y += 1.5;
        ctrl.x *= 1.18;
        ctrl.z *= 1.18;
        const a = 1 - e;
        pet.pivot.position
          .copy(from)
          .multiplyScalar(a * a)
          .addScaledVector(ctrl, 2 * a * e)
          .addScaledVector(to, e * e);
        pet.ball.position.y = THREE.MathUtils.lerp(tw.fromBallY, -0.5, easeOutCubic(k));
        pet.pivot.rotation.z = Math.sin(k * Math.PI) * 0.3;
        pet.pivot.rotation.y = Math.sin(k * Math.PI) * 0.6;
        pet.ball.rotation.y += dt * 6;
        if (Math.random() < dt * 40) {
          this.burst(pet.pivot.position, [pet.def.glow, 0xfff1d0], 2, {
            speed: 0.5,
            up: 0.15,
            gravity: 0,
            life: 0.7,
            size: 0.05,
          });
        }
        if (k >= 1) {
          pet.state = 'hanging';
          pet.tween = null;
          pet.pivot.position.copy(pet.anchor);
          pet.pivot.rotation.set(0, 0, 0);
          pet.ball.position.set(0, -0.5, 0);
          pet.ball.rotation.set(0, 0, 0);
          pet.string.material.opacity = 0.55;
          pet.string.visible = true;
          this.placedCount += 1;
          this.setLit(0.16 + 0.84 * (this.placedCount / this.pets.length));
          this.pulseAt(pet.anchor.y);
          this.burst(pet.anchor, [pet.def.glow, 0xfff1d0, 0xffd27a], 28, {
            speed: 1.4,
            up: 0.7,
            gravity: 1.4,
            life: 1.1,
            size: 0.075,
          });
          if (this.onPetPlaced) this.onPetPlaced(pet);
        }
      } else if (pet.state === 'hanging') {
        pet.pivot.rotation.z = Math.sin(mt * 0.9 + pet.phase) * 0.045;
        pet.pivot.rotation.x = Math.cos(mt * 0.7 + pet.phase) * 0.025;
      } else if (pet.state === 'floating') {
        const bob = Math.sin(mt * 1.15 + pet.phase) * 0.16;
        const drift = Math.sin(mt * 0.32 + pet.phase * 1.7) * 0.12;
        pet.pivot.position.set(
          pet.slot.x * (1 + drift * 0.03),
          pet.slot.y + bob,
          pet.slot.z
        );
        pet.pivot.rotation.z = Math.sin(mt * 0.8 + pet.phase) * 0.08;
        pet.pivot.rotation.y = Math.sin(mt * 0.45 + pet.phase) * 0.14;
        const baseGlow = pet.type === 'normal' ? 0.0 : 0.1;
        pet.glow.material.opacity = baseGlow + (pet.type === 'normal' ? 0 : 0.04 * Math.sin(t * 2.4 + pet.phase));
      }

      // hover scale
      const isHover = !!(
        this.hoverTarget &&
        this.hoverTarget.kind === 'pet' &&
        this.hoverTarget.ref === pet &&
        pet.state === 'floating'
      );
      const target = isHover ? 1.13 : 1;
      pet.hoverScale += (target - pet.hoverScale) * Math.min(1, dt * 10);
      if (pet.state === 'floating' || pet.state === 'hanging') {
        pet.ball.scale.setScalar(pet.hoverScale);
        pet.glow.scale.setScalar(1.18 * pet.hoverScale);
      }
      if (pet.petMesh) {
        const wq = pet.ball.getWorldQuaternion(this._qA);
        pet.petMesh.quaternion.copy(wq.invert().multiply(this.camera.quaternion));
      }
      if (pet.sparkle) {
        pet.sparkle.material.rotation = t * 0.7 + pet.phase;
        pet.sparkle.material.opacity = 0.6 + 0.3 * Math.sin(t * 3.0 + pet.phase);
      }
    }

    // collectibles
    for (const c of this.collectibles) {
      if (!c.active && !c.collecting) continue;
      if (c.appearDelay > 0) {
        c.appearDelay -= dt;
        continue;
      }
      if (c.collecting) {
        c.collectT += dt;
        const k = clamp01(c.collectT / 0.5);
        c.group.position.y += dt * 2.4;
        c.group.rotation.y += dt * 9;
        c.group.scale.setScalar(Math.max(0.001, c.baseScale * (1 - k)));
        c.glow.material.opacity = 0.5 * (1 - k);
        if (k >= 1) {
          c.collecting = false;
          c.group.visible = false;
          c.group.scale.setScalar(0.001);
        }
        continue;
      }
      c.scale += (1 - c.scale) * Math.min(1, dt * 6);
      c.group.position.y = c.base.y + Math.sin(mt * 1.25 + c.phase) * 0.16;
      c.group.rotation.y += dt * 0.7;
      const isHover = this.hoverTarget && this.hoverTarget.ref === c;
      const target = isHover ? 1.16 : 1;
      c.group.scale.setScalar(c.scale * target * c.baseScale);
      c.glow.material.opacity = 0.42 + 0.1 * Math.sin(t * 2.2 + c.phase);
      if (c.spark) {
        const pulse = 0.75 + 0.25 * Math.sin(t * 3.4 + c.phase);
        c.spark.material.opacity = pulse;
        c.spark.material.rotation = t * 0.8 + c.phase;
        c.spark.position.y = 0.52 + Math.sin(t * 2.0 + c.phase) * 0.05;
      }
    }

    // fireworks
    if (this.fireworkQueue.length) {
      this.fireworkClock += dt;
      for (let i = this.fireworkQueue.length - 1; i >= 0; i--) {
        const f = this.fireworkQueue[i];
        if (this.fireworkClock >= f.t) {
          this.burst(f.pos, f.colors, 130, {
            speed: 4.2,
            up: 0,
            gravity: 1.3,
            drag: 1.0,
            life: 2.2,
            size: 0.1,
          });
          this.fireworkQueue.splice(i, 1);
        }
      }
    }

    if (this.aurora > 0.55 && Math.random() < dt * 4.5) {
      const a = Math.random() * Math.PI * 2;
      const rr = 2.4 + Math.random() * 3.2;
      this.burst(
        new THREE.Vector3(Math.cos(a) * rr, 1.2 + Math.random() * 4.6, Math.sin(a) * rr),
        [0x9ff0d0, 0xffe6b0, 0xaec4ff, 0xffffff],
        2,
        { speed: 0.7, up: 0.4, gravity: 0.12, drag: 0.8, life: 1.4, size: 0.045 }
      );
    }

    this._updateParticles(dt);
    this._updateSnow(dt, mt);

    // camera
    this.pointerSmooth.x += (this.pointer.x - this.pointerSmooth.x) * Math.min(1, dt * 3);
    this.pointerSmooth.y += (this.pointer.y - this.pointerSmooth.y) * Math.min(1, dt * 3);
    const sway = this.mode === 'title' ? Math.sin(t * 0.13) * 0.9 : 0;
    const desired = this._tmpV
      .copy(this.cameraBase)
      .setX(this.cameraBase.x + this.pointerSmooth.x * 0.55 + sway)
      .setY(this.cameraBase.y + this.pointerSmooth.y * 0.22);
    this.cameraPos.lerp(desired, Math.min(1, dt * 2.2));
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraTarget);

    this.composer.render();
  }
}
