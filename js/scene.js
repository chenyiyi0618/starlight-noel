// Starlight Noel — Cinema-grade 3D WebGL Christmas Particle & Ornament Universe.
// Built on self-hosted Three.js r170 with custom GLSL bokeh starlight shaders,
// 18,000 morphing particles, 220 metallic 3D gift boxes, 240 gleaming glass baubles,
// blazing 5-point crown star, falling snow, shooting stars, and dynamic 3D particle calligraphy.

import * as THREE from "../vendor/three.module.min.js";

const PARTICLE_COUNT = 18000;
const SNOW_COUNT = 2200;
const GIFT_COUNT = 180;
const BAUBLE_COUNT = 240;

const VERTEX_SHADER = `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBeat;
  uniform float uPointScale;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    float tw = 0.74 + 0.26 * sin(uTime * 2.8 + aPhase);
    vTwinkle = tw;
    vec3 pos = position * (1.0 + uBeat * 0.032);
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float distScale = (128.0 * uPointScale) / max(1.5, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * distScale * (0.88 + 0.22 * tw), 1.4, 24.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    // Crisp jewel-sparkle core + delicate luminous halo (zero white blowout!)
    float core = exp(-d * d * 34.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.8) * 0.42;
    float alpha = (core + halo) * vTwinkle * uAlpha;
    vec3 col = mix(vColor, vec3(1.0, 0.97, 0.90), core * 0.18);
    gl_FragColor = vec4(col, alpha);
  }
`;

const SNOW_VERTEX = `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    p.y = mod(p.y - uTime * (0.65 + 0.25 * sin(aPhase)) + 16.0, 32.0) - 16.0;
    p.x += sin(uTime * 0.55 + aPhase) * 0.55;
    p.z += cos(uTime * 0.48 + aPhase * 1.3) * 0.55;
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(2.0, -mvPos.z)), 1.2, 16.0);
    vAlpha = 0.35 + 0.45 * sin(uTime * 1.4 + aPhase);
  }
`;

const SNOW_FRAGMENT = `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float a = pow(1.0 - d * 2.0, 2.0) * vAlpha;
    gl_FragColor = vec4(0.88, 0.94, 1.0, a);
  }
`;

function createGiftTexture(baseHex, ribbonHex) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle metallic satin sheen
  const g = ctx.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,0.22)");
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Crisp satin cross ribbon
  ctx.fillStyle = ribbonHex;
  ctx.fillRect(52, 0, 24, 128);
  ctx.fillRect(0, 52, 128, 24);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillRect(55, 0, 4, 128);
  ctx.fillRect(0, 55, 128, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const cx = 128, cy = 128;

  // Seamless radial golden aura fading cleanly to 0 well inside canvas bounds
  const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 112);
  rad.addColorStop(0, "rgba(255, 252, 232, 0.98)");
  rad.addColorStop(0.16, "rgba(255, 224, 130, 0.75)");
  rad.addColorStop(0.42, "rgba(255, 178, 52, 0.22)");
  rad.addColorStop(0.75, "rgba(255, 150, 20, 0.04)");
  rad.addColorStop(1, "rgba(255, 150, 20, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle anamorphic cross lens flare
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const hFlare = ctx.createLinearGradient(10, cy, 246, cy);
  hFlare.addColorStop(0, "rgba(255,230,150,0)");
  hFlare.addColorStop(0.5, "rgba(255,248,220,0.75)");
  hFlare.addColorStop(1, "rgba(255,230,150,0)");
  ctx.fillStyle = hFlare;
  ctx.fillRect(10, cy - 3, 236, 6);

  const vFlare = ctx.createLinearGradient(cx, 16, cx, 240);
  vFlare.addColorStop(0, "rgba(255,230,150,0)");
  vFlare.addColorStop(0.5, "rgba(255,248,220,0.65)");
  vFlare.addColorStop(1, "rgba(255,230,150,0)");
  ctx.fillStyle = vFlare;
  ctx.fillRect(cx - 2.5, 16, 5, 224);

  // Sharp 5-point crown star
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 44 : 18;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#fff9df";
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sampleTextPoints(text, count) {
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 560;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);

  const display = text && text.trim() ? text.trim() : "Merry Christmas";
  const hasTwoLines = display.length > 9 && !display.includes("\n") && /[\u4e00-\u9fa5]/.test(display);
  const lines = display.includes("\n")
    ? display.split("\n").slice(0, 2)
    : hasTwoLines
      ? [display.slice(0, Math.ceil(display.length / 2)), display.slice(Math.ceil(display.length / 2))]
      : [display];

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (lines.length === 1) {
    const len = lines[0].length;
    const fs = Math.min(182, Math.max(82, Math.floor(1380 / Math.max(4.5, len * 0.78))));
    ctx.font = `700 ${fs}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.fillText(lines[0], c.width / 2, c.height / 2);
  } else {
    const fs1 = Math.min(138, Math.max(76, Math.floor(1360 / Math.max(5, lines[0].length * 0.75))));
    const fs2 = Math.min(176, Math.max(92, Math.floor(1200 / Math.max(2.6, lines[1].length * 1.05))));
    ctx.font = `600 ${fs1}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.fillText(lines[0], c.width / 2, c.height * 0.30);
    ctx.font = `700 ${fs2}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.fillText(lines[1], c.width / 2, c.height * 0.72);
  }

  const img = ctx.getImageData(0, 0, c.width, c.height).data;
  const pts = [];
  const step = 3;
  for (let y = 0; y < c.height; y += step) {
    for (let x = 0; x < c.width; x += step) {
      const a = img[(y * c.width + x) * 4 + 3];
      if (a > 135) {
        pts.push([
          ((x - c.width / 2) / c.width) * 16.8,
          ((c.height / 2 - y) / c.height) * 5.9 + 0.55,
        ]);
      }
    }
  }

  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const nText = Math.min(count - 3600, Math.floor(count * 0.74));

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    if (i < nText && pts.length > 0) {
      const p = pts[(i * 7919) % pts.length];
      pos[i3] = p[0] + (Math.random() - 0.5) * 0.045;
      pos[i3 + 1] = p[1] + (Math.random() - 0.5) * 0.045;
      pos[i3 + 2] = (Math.random() - 0.5) * 0.24;
      // Champagne gold on line 1, rose-gold / sparkling diamond gold on custom name line 2
      const isLowerLine = p[1] < 0.35;
      if (isLowerLine) {
        col[i3] = 1.0;
        col[i3 + 1] = 0.72 + Math.random() * 0.18;
        col[i3 + 2] = 0.42 + Math.random() * 0.22;
      } else {
        col[i3] = 0.98;
        col[i3 + 1] = 0.85 + Math.random() * 0.12;
        col[i3 + 2] = 0.48 + Math.random() * 0.28;
      }
    } else {
      // Wide elliptical stardust halo framing the floating calligraphy
      const ang = Math.random() * Math.PI * 2;
      const rad = 6.8 + Math.random() * 6.5;
      pos[i3] = Math.cos(ang) * rad * 1.38;
      pos[i3 + 1] = Math.sin(ang) * rad * 0.58 + (Math.random() - 0.5) * 2.8;
      pos[i3 + 2] = (Math.random() - 0.5) * 5.5 - 2.2;
      col[i3] = 0.45 + Math.random() * 0.45;
      col[i3 + 1] = 0.72 + Math.random() * 0.26;
      col[i3 + 2] = 1.0;
    }
  }
  return { pos, col };
}

export class ChristmasUniverse {
  constructor(container) {
    this.container = container;
    this.mode = "tree";
    this.customName = "";
    this.reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x02040a, 0.018);

    this.camera = new THREE.PerspectiveCamera(48, container.clientWidth / container.clientHeight, 0.1, 160);
    this.camera.position.set(0, 0.8, 16.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", alpha: false });
    this.renderer.setClearColor(0x02040a, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    // Lighting for 3D metallic gifts & baubles
    this.scene.add(new THREE.AmbientLight(0xdbe8ff, 0.65));
    const key = new THREE.PointLight(0xffcf77, 65, 45, 1.5);
    key.position.set(5, 8, 9);
    this.scene.add(key);
    const rim = new THREE.PointLight(0x52c8ff, 48, 45, 1.5);
    rim.position.set(-7, 3, -6);
    this.scene.add(rim);
    const warm = new THREE.PointLight(0xff4a6a, 34, 35, 1.6);
    warm.position.set(0, -4, 7);
    this.scene.add(warm);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Camera orbit & spring physics state
    this.rotY = 0;
    this.rotX = 0.06;
    this.targetRotY = 0;
    this.targetRotX = 0.06;
    this.zoom = 16.5;
    this.targetZoom = 16.5;
    this.handTarget = null;
    this.isDragging = false;
    this.lastPtr = { x: 0, y: 0 };

    this._buildFormations();
    this._buildParticles();
    this._buildCrownStar();
    this._buildGiftsAndBaubles();
    this._buildSnow();
    this._buildShootingStars();
    this._bindInteractions();

    this.clock = new THREE.Clock();
    this._onResize = () => this.resize();
    window.addEventListener("resize", this._onResize);
    this.resize();
    this._animate();
  }

  _buildFormations() {
    this.targets = {};
    this.colors = {};

    // 1) TREE FORMATION: Lush 7-tier conifer + dual spiral champagne-gold light ribbons + base stardust ring
    const tPos = new Float32Array(PARTICLE_COUNT * 3);
    const tCol = new Float32Array(PARTICLE_COUNT * 3);
    const H = 9.2;
    const Y_BOT = -4.05;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const rRoll = Math.random();

      if (rRoll < 0.15) {
        // Dual spiral golden light garlands wrapping up the tree
        const u = Math.random();
        const strand = i % 2;
        const turns = 6.0;
        const angle = u * Math.PI * 2 * turns + strand * Math.PI;
        const radius = (1.0 - u) * 3.58 + 0.16;
        const droop = Math.sin(u * Math.PI * 7.0) * 0.12;
        tPos[i3] = Math.cos(angle) * (radius + (Math.random() - 0.5) * 0.12);
        tPos[i3 + 1] = Y_BOT + u * H + droop + (Math.random() - 0.5) * 0.10;
        tPos[i3 + 2] = Math.sin(angle) * (radius + (Math.random() - 0.5) * 0.12);
        // Glowing champagne gold & warm incandescent amber
        tCol[i3] = 1.0;
        tCol[i3 + 1] = 0.76 + Math.random() * 0.14;
        tCol[i3 + 2] = 0.22 + Math.random() * 0.18;
      } else if (rRoll < 0.21) {
        // Shimmering snow-lit ground aurora ring under tree
        const ang = Math.random() * Math.PI * 2;
        const rad = 1.8 + Math.pow(Math.random(), 0.75) * 4.5;
        tPos[i3] = Math.cos(ang) * rad;
        tPos[i3 + 1] = Y_BOT - 0.22 + (Math.random() - 0.5) * 0.16;
        tPos[i3 + 2] = Math.sin(ang) * rad;
        const gold = Math.random() < 0.35;
        tCol[i3] = gold ? 0.92 : 0.45;
        tCol[i3 + 1] = gold ? 0.72 : 0.72;
        tCol[i3 + 2] = gold ? 0.32 : 0.95;
      } else {
        // Lush layered pine boughs (7 distinct sculpted tiers!)
        const u = Math.pow(Math.random(), 0.85);
        const tierFrac = (u * 7.0) % 1.0;
        const tierFlare = 0.68 + 0.42 * (1.0 - tierFrac);
        const maxR = (1.0 - u) * 3.45 * tierFlare + 0.08;
        const shell = Math.pow(Math.random(), 0.36); // hollower interior prevents white blowout!
        const r = maxR * shell;
        const ang = Math.random() * Math.PI * 2;
        const boughSag = -0.20 * shell * (1.0 - u);

        tPos[i3] = Math.cos(ang) * r;
        tPos[i3 + 1] = Y_BOT + u * H + boughSag;
        tPos[i3 + 2] = Math.sin(ang) * r;

        // Emerald pine needles + twinkling ruby/gold/ice-cyan holiday lights embedded on outer tips
        const spark = shell > 0.86 && Math.random() < 0.22;
        if (spark) {
          const pick = Math.random();
          if (pick < 0.45) { // warm gold bulb
            tCol[i3] = 1.0; tCol[i3 + 1] = 0.76; tCol[i3 + 2] = 0.20;
          } else if (pick < 0.80) { // ruby crimson ornament light
            tCol[i3] = 0.98; tCol[i3 + 1] = 0.14; tCol[i3 + 2] = 0.24;
          } else { // frosty diamond blue-white tip
            tCol[i3] = 0.48; tCol[i3 + 1] = 0.88; tCol[i3 + 2] = 1.0;
          }
        } else {
          // Saturated deep forest-to-emerald pine gradient (stays vivid green!)
          const bright = 0.32 + 0.68 * shell;
          tCol[i3] = 0.02 + 0.06 * bright;
          tCol[i3 + 1] = 0.26 + 0.44 * bright;
          tCol[i3 + 2] = 0.08 + 0.16 * bright;
        }
      }
    }
    this.targets.tree = tPos;
    this.colors.tree = tCol;

    // 2) GALAXY FORMATION: Explosive full-screen 3D spiral starfield (viral hand-open spectacle!)
    const gPos = new Float32Array(PARTICLE_COUNT * 3);
    const gCol = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const arm = i % 3;
      const radius = 1.2 + Math.pow(Math.random(), 0.68) * 14.5;
      const swirl = radius * 0.38 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 1.45;
      const elev = (Math.random() - 0.5) * (6.8 + radius * 0.42);
      gPos[i3] = Math.cos(swirl) * radius * 1.15;
      gPos[i3 + 1] = elev;
      gPos[i3 + 2] = Math.sin(swirl) * radius * 0.95;

      // Deep emerald aurora core + dazzling holiday stardust spectrum
      const p = Math.random();
      if (radius < 4.5 && p < 0.6) {
        gCol[i3] = 0.18; gCol[i3 + 1] = 0.88; gCol[i3 + 2] = 0.68;
      } else if (p < 0.34) {
        gCol[i3] = 1.0; gCol[i3 + 1] = 0.85; gCol[i3 + 2] = 0.42;
      } else if (p < 0.56) {
        gCol[i3] = 1.0; gCol[i3 + 1] = 0.30; gCol[i3 + 2] = 0.46;
      } else if (p < 0.78) {
        gCol[i3] = 0.48; gCol[i3 + 1] = 0.86; gCol[i3 + 2] = 1.0;
      } else {
        gCol[i3] = 0.95; gCol[i3 + 1] = 0.97; gCol[i3 + 2] = 1.0;
      }
    }
    this.targets.galaxy = gPos;
    this.colors.galaxy = gCol;

    // 3) HEART FORMATION: Plump 3D rose-gold & ruby holographic heart + stardust aura
    const hPos = new Float32Array(PARTICLE_COUNT * 3);
    const hCol = new Float32Array(PARTICLE_COUNT * 3);
    const nCore = Math.floor(PARTICLE_COUNT * 0.74);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      if (i < nCore) {
        const t = Math.random() * Math.PI * 2;
        const fill = Math.pow(Math.random(), 0.48); // lush bright rim + volumetric fill
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        const thickness = Math.sqrt(Math.max(0.02, 1.0 - fill * fill * 0.78)) * 2.55;
        const scale = 0.255 * fill;

        hPos[i3] = hx * scale + (Math.random() - 0.5) * 0.12;
        hPos[i3 + 1] = hy * scale + 1.18 + (Math.random() - 0.5) * 0.12;
        hPos[i3 + 2] = (Math.random() - 0.5) * thickness * (0.45 + 0.55 * (1 - fill * 0.4));

        // Deep ruby-crimson heart body + rose-gold jewel highlights (rich color, zero white washout!)
        const edge = fill;
        if (Math.random() < 0.18) {
          hCol[i3] = 1.0; hCol[i3 + 1] = 0.76; hCol[i3 + 2] = 0.36;
        } else {
          hCol[i3] = 0.96;
          hCol[i3 + 1] = 0.08 + 0.22 * (1.0 - edge);
          hCol[i3 + 2] = 0.22 + 0.24 * (1.0 - edge);
        }
      } else {
        // Dreamy floating bokeh stardust surrounding the beating heart
        const ang = Math.random() * Math.PI * 2;
        const rad = 5.4 + Math.random() * 8.2;
        hPos[i3] = Math.cos(ang) * rad;
        hPos[i3 + 1] = (Math.random() - 0.5) * 10.0;
        hPos[i3 + 2] = Math.sin(ang) * rad * 0.85 - 1.2;
        const warm = Math.random() < 0.55;
        hCol[i3] = warm ? 1.0 : 0.65;
        hCol[i3 + 1] = warm ? 0.72 : 0.86;
        hCol[i3 + 2] = warm ? 0.58 : 1.0;
      }
    }
    this.targets.heart = hPos;
    this.colors.heart = hCol;

    // 4) TEXT FORMATION: Dynamic 3D particle calligraphy (defaults to Merry Christmas, updates with custom name!)
    const txt = sampleTextPoints("Merry Christmas", PARTICLE_COUNT);
    this.targets.text = txt.pos;
    this.colors.text = txt.col;
  }

  setCustomName(name) {
    this.customName = (name || "").trim();
    const label = this.customName ? `Merry Christmas\n${this.customName}` : "Merry Christmas";
    const txt = sampleTextPoints(label, PARTICLE_COUNT);
    this.targets.text = txt.pos;
    this.colors.text = txt.col;
  }

  _buildParticles() {
    const geom = new THREE.BufferGeometry();
    this.curPos = new Float32Array(this.targets.tree);
    this.curCol = new Float32Array(this.colors.tree);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const phases = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      sizes[i] = 0.22 + Math.pow(Math.random(), 2.2) * 0.78;
      phases[i] = Math.random() * Math.PI * 2;
    }

    geom.setAttribute("position", new THREE.BufferAttribute(this.curPos, 3));
    geom.setAttribute("aColor", new THREE.BufferAttribute(this.curCol, 3));
    geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    this.particleMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uBeat: { value: 0 },
        uPointScale: { value: 1.0 },
        uAlpha: { value: 0.42 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geom, this.particleMat);
    this.root.add(this.points);
  }

  _buildCrownStar() {
    const tex = createStarSpriteTexture();
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.crownStar = new THREE.Sprite(mat);
    this.crownStar.position.set(0, 5.45, 0);
    this.crownStar.scale.set(2.55, 2.55, 1);
    this.root.add(this.crownStar);
  }

  _buildGiftsAndBaubles() {
    // 3 palette groups of glossy wrapped 3D gift boxes (crimson+gold, emerald+gold, ivory+red)
    const palettes = [
      ["#c91f37", "#ffd875"],
      ["#12704a", "#ffd875"],
      ["#1d4f91", "#f4f6fb"],
      ["#b8822a", "#fff2d0"],
    ];
    const boxGeo = new THREE.BoxGeometry(0.46, 0.42, 0.46);
    this.giftGroups = [];
    const perGroup = Math.floor(GIFT_COUNT / palettes.length);

    palettes.forEach(([bg, rib], gi) => {
      const mat = new THREE.MeshStandardMaterial({
        map: createGiftTexture(bg, rib),
        roughness: 0.28,
        metalness: 0.32,
        emissive: new THREE.Color(bg).multiplyScalar(0.18),
      });
      const mesh = new THREE.InstancedMesh(boxGeo, mat, perGroup);
      const items = [];
      for (let i = 0; i < perGroup; i++) {
        // Tree position: cozy pile around the base of the tree + a few tiny nestled ornaments
        const onBase = i < perGroup * 0.65;
        let tx, ty, tz, tScale;
        if (onBase) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 1.2 + Math.random() * 2.4;
          tx = Math.cos(ang) * rad;
          ty = -4.1 + Math.random() * 0.5;
          tz = Math.sin(ang) * rad;
          tScale = 0.60 + Math.random() * 0.72;
        } else {
          const u = 0.08 + Math.random() * 0.72;
          const ang = Math.random() * Math.PI * 2;
          const rad = (1.0 - u) * 3.35;
          tx = Math.cos(ang) * rad;
          ty = -3.95 + u * 8.8;
          tz = Math.sin(ang) * rad;
          tScale = 0.34 + Math.random() * 0.24;
        }
        // Galaxy exploded position: floating vibrantly across the 3D starfield (z capped so none clips lens!)
        const ga = Math.random() * Math.PI * 2;
        const gr = 3.2 + Math.random() * 10.2;
        const gx = Math.cos(ga) * gr * 1.15;
        const gy = (Math.random() - 0.5) * 8.8;
        const gz = Math.min(7.8, Math.sin(ga) * gr * 0.78 - 1.2);

        // Ring position for Heart / Text mode (keeps center 100% crisp & hero-focused)
        const ra = (i / perGroup) * Math.PI * 2 + gi * 0.7;
        const rr = 7.4 + Math.random() * 4.2;
        const rx = Math.cos(ra) * rr * 1.15;
        const ry = (Math.random() - 0.5) * 7.8;
        const rz = Math.sin(ra) * rr * 0.85 - 2.0;

        items.push({
          cur: new THREE.Vector3(tx, ty, tz),
          tree: new THREE.Vector3(tx, ty, tz),
          galaxy: new THREE.Vector3(gx, gy, gz),
          ring: new THREE.Vector3(rx, ry, rz),
          rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
          spin: new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.6),
          tScale,
          gScale: 0.58 + Math.random() * 0.72,
          curScale: tScale,
        });
      }
      this.giftGroups.push({ mesh, items });
      this.root.add(mesh);
    });

    // Glossy metallic holiday baubles
    const sphereGeo = new THREE.SphereGeometry(0.16, 16, 14);
    const baubleMat = new THREE.MeshStandardMaterial({
      roughness: 0.14,
      metalness: 0.85,
      emissive: new THREE.Color(0x281808),
    });
    this.baubleMesh = new THREE.InstancedMesh(sphereGeo, baubleMat, BAUBLE_COUNT);
    this.baubles = [];
    const baubleColors = [0xffcf56, 0xe62947, 0x5ee0ff, 0xff9f40, 0xfff3d1];
    const tmpCol = new THREE.Color();

    for (let i = 0; i < BAUBLE_COUNT; i++) {
      const u = 0.05 + Math.pow(Math.random(), 0.92) * 0.88;
      const ang = Math.random() * Math.PI * 2;
      const rad = (1.0 - u) * 3.45 + 0.14;
      const tx = Math.cos(ang) * rad;
      const ty = -3.95 + u * 9.0;
      const tz = Math.sin(ang) * rad;

      const ga = Math.random() * Math.PI * 2;
      const gr = 2.4 + Math.random() * 10.5;
      const gx = Math.cos(ga) * gr * 1.2;
      const gy = (Math.random() - 0.5) * 8.8;
      const gz = Math.min(7.5, Math.sin(ga) * gr * 0.8 - 1.2);

      const ra = Math.random() * Math.PI * 2;
      const rr = 6.8 + Math.random() * 5.0;
      const rx = Math.cos(ra) * rr;
      const ry = (Math.random() - 0.5) * 8.4;
      const rz = Math.sin(ra) * rr * 0.85 - 1.5;

      tmpCol.setHex(baubleColors[i % baubleColors.length]);
      this.baubleMesh.setColorAt(i, tmpCol);

      this.baubles.push({
        cur: new THREE.Vector3(tx, ty, tz),
        tree: new THREE.Vector3(tx, ty, tz),
        galaxy: new THREE.Vector3(gx, gy, gz),
        ring: new THREE.Vector3(rx, ry, rz),
        scale: 0.72 + Math.random() * 0.85,
      });
    }
    this.baubleMesh.instanceColor.needsUpdate = true;
    this.root.add(this.baubleMesh);
    this._dummy = new THREE.Object3D();
  }

  _buildSnow() {
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(SNOW_COUNT * 3);
    const sizes = new Float32Array(SNOW_COUNT);
    const phases = new Float32Array(SNOW_COUNT);
    for (let i = 0; i < SNOW_COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 36;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 32;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 28 - 2;
      sizes[i] = 0.25 + Math.random() * 0.65;
      phases[i] = Math.random() * Math.PI * 2;
    }
    geom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    this.snowMat = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERTEX,
      fragmentShader: SNOW_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.snow = new THREE.Points(geom, this.snowMat);
    this.scene.add(this.snow);
  }

  _buildShootingStars() {
    // Glowing diagonal meteor streaking periodically across the dark obsidian sky
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array([0, 0, 0, -2.4, 1.35, -0.4]);
    geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xe6f4ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    this.meteor = new THREE.Line(geo, mat);
    this.scene.add(this.meteor);
    this.meteorState = { active: false, t: 0, nextAt: 2.5, start: new THREE.Vector3(), vel: new THREE.Vector3() };
  }

  _bindInteractions() {
    const dom = this.renderer.domElement;
    let holdTimer = null;
    let explodedByHold = false;

    const down = (x, y) => {
      this.isDragging = true;
      this.lastPtr = { x, y };
      if (this.mode === "tree") {
        holdTimer = setTimeout(() => {
          if (this.isDragging && this.mode === "tree") {
            explodedByHold = true;
            this.setMode("galaxy", true);
          }
        }, 380);
      }
    };

    const move = (x, y) => {
      if (!this.isDragging) return;
      const dx = x - this.lastPtr.x;
      const dy = y - this.lastPtr.y;
      if (Math.hypot(dx, dy) > 8 && holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      this.lastPtr = { x, y };
      this.targetRotY += dx * 0.0068;
      this.targetRotX = Math.max(-0.55, Math.min(0.55, this.targetRotX + dy * 0.0045));
    };

    const up = () => {
      this.isDragging = false;
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (explodedByHold) {
        explodedByHold = false;
        this.setMode("tree", true);
      }
    };

    dom.addEventListener("pointerdown", (e) => down(e.clientX, e.clientY));
    window.addEventListener("pointermove", (e) => move(e.clientX, e.clientY));
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);

    dom.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.targetZoom = Math.max(9.5, Math.min(24.0, this.targetZoom + e.deltaY * 0.01));
      },
      { passive: false }
    );
  }

  setMode(mode, notify = false) {
    if (!this.targets[mode]) return;
    const changed = this.mode !== mode;
    this.mode = mode;
    // Gently center camera rotation when presenting calligraphy or heart
    if (mode === "text" || mode === "heart") {
      this.targetRotY = Math.round(this.targetRotY / (Math.PI * 2)) * Math.PI * 2;
      this.targetRotX = 0.02;
    }
    if (changed && notify && this.onExternalMode) {
      this.onExternalMode(mode);
    }
  }

  setHandSteer(pt) {
    this.handTarget = pt;
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    // Automatically pull camera slightly back on narrow portrait phones so the full tree & text breathe cleanly!
    const portraitBoost = w / h < 0.85 ? 5.2 : w / h < 1.15 ? 2.4 : 0;
    this.baseZoom = 16.2 + portraitBoost;
    if (!this.userZoomed) this.targetZoom = this.baseZoom;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    if (this.particleMat) this.particleMat.uniforms.uPixelRatio.value = pr;
    if (this.snowMat) this.snowMat.uniforms.uPixelRatio.value = pr;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    this.particleMat.uniforms.uTime.value = elapsed;
    this.snowMat.uniforms.uTime.value = elapsed;
    // Soft romantic heartbeat in heart mode + per-mode optimal point size & alpha (prevents additive blowout!)
    const beat = this.mode === "heart" ? Math.pow(Math.max(0, Math.sin(elapsed * 2.9)), 6) : 0;
    this.particleMat.uniforms.uBeat.value = beat;
    const modeScale = this.mode === "galaxy" ? 1.45 : this.mode === "text" ? 0.58 : this.mode === "heart" ? 0.86 : 0.96;
    const modeAlpha = this.mode === "galaxy" ? 0.88 : this.mode === "text" ? 0.62 : this.mode === "heart" ? 0.36 : 0.42;
    this.particleMat.uniforms.uPointScale.value += (modeScale - this.particleMat.uniforms.uPointScale.value) * Math.min(1, dt * 5);
    this.particleMat.uniforms.uAlpha.value += (modeAlpha - this.particleMat.uniforms.uAlpha.value) * Math.min(1, dt * 5);

    // Gentle auto-rotation or hand steering
    if (!this.isDragging && !this.reducedMotion) {
      if (this.handTarget && this.mode === "galaxy") {
        this.targetRotY += this.handTarget.x * dt * 1.45;
        this.targetRotX += (this.handTarget.y * 0.35 - this.targetRotX) * dt * 2.5;
      } else if (this.mode === "tree") {
        this.targetRotY += dt * 0.28;
      } else if (this.mode === "galaxy") {
        this.targetRotY += dt * 0.14;
      } else if (this.mode === "heart") {
        this.targetRotY = Math.sin(elapsed * 0.45) * 0.32;
      } else if (this.mode === "text") {
        this.targetRotY = Math.sin(elapsed * 0.35) * 0.14;
      }
    }

    this.rotY += (this.targetRotY - this.rotY) * Math.min(1, dt * 5.2);
    this.rotX += (this.targetRotX - this.rotX) * Math.min(1, dt * 5.2);
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 4.5);

    this.root.rotation.y = this.rotY;
    this.root.rotation.x = this.rotX;
    this.camera.position.z = this.zoom;

    // Smooth 3D particle morphing toward active target formation
    const tPos = this.targets[this.mode];
    const tCol = this.colors[this.mode];
    const lerpSpeed = Math.min(1, dt * (this.mode === "galaxy" ? 3.8 : 4.6));
    const curP = this.curPos;
    const curC = this.curCol;

    for (let i = 0; i < curP.length; i++) {
      curP[i] += (tPos[i] - curP[i]) * lerpSpeed;
      curC[i] += (tCol[i] - curC[i]) * lerpSpeed;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.aColor.needsUpdate = true;

    // Crown Star blooms brightly on Tree mode, shrinks cleanly away on other modes
    const starTargetScale = this.mode === "tree" ? 2.85 + Math.sin(elapsed * 3.1) * 0.24 : 0.001;
    const ns = this.crownStar.scale.x + (starTargetScale - this.crownStar.scale.x) * Math.min(1, dt * 6);
    this.crownStar.scale.set(ns, ns, 1);
    this.crownStar.material.opacity = this.mode === "tree" ? 1.0 : Math.max(0, this.crownStar.material.opacity - dt * 4);

    // Animate 3D metallic gift boxes & baubles
    const dummy = this._dummy;
    const objLerp = Math.min(1, dt * 3.6);
    for (const grp of this.giftGroups) {
      grp.items.forEach((it, idx) => {
        const dest = this.mode === "tree" ? it.tree : this.mode === "galaxy" ? it.galaxy : it.ring;
        const scDest = this.mode === "tree" ? it.tScale : this.mode === "galaxy" ? it.gScale : it.tScale * 0.45;
        it.cur.lerp(dest, objLerp);
        it.curScale += (scDest - it.curScale) * objLerp;
        if (this.mode !== "tree") {
          it.rot.x += it.spin.x * dt;
          it.rot.y += it.spin.y * dt;
        } else {
          it.rot.x *= 0.92;
          it.rot.z *= 0.92;
          it.rot.y += dt * 0.08;
        }
        dummy.position.copy(it.cur);
        dummy.rotation.copy(it.rot);
        dummy.scale.setScalar(it.curScale);
        dummy.updateMatrix();
        grp.mesh.setMatrixAt(idx, dummy.matrix);
      });
      grp.mesh.instanceMatrix.needsUpdate = true;
    }

    this.baubles.forEach((b, idx) => {
      const dest = this.mode === "tree" ? b.tree : this.mode === "galaxy" ? b.galaxy : b.ring;
      b.cur.lerp(dest, objLerp);
      const sc = this.mode === "tree" ? b.scale : this.mode === "galaxy" ? b.scale * 1.15 : b.scale * 0.55;
      dummy.position.copy(b.cur);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      this.baubleMesh.setMatrixAt(idx, dummy.matrix);
    });
    this.baubleMesh.instanceMatrix.needsUpdate = true;

    // Periodic luminous shooting star
    const ms = this.meteorState;
    if (!ms.active && elapsed >= ms.nextAt) {
      ms.active = true;
      ms.t = 0;
      ms.start.set(-10 + Math.random() * 14, 7 + Math.random() * 4, -8 - Math.random() * 5);
      ms.vel.set(16 + Math.random() * 6, -9 - Math.random() * 4, 1.5);
    }
    if (ms.active) {
      ms.t += dt;
      this.meteor.position.copy(ms.start).addScaledVector(ms.vel, ms.t);
      const fade = Math.sin(Math.min(1, ms.t / 0.95) * Math.PI);
      this.meteor.material.opacity = fade * 0.9;
      if (ms.t >= 0.95) {
        ms.active = false;
        this.meteor.material.opacity = 0;
        ms.nextAt = elapsed + 3.8 + Math.random() * 4.5;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
