// Arrow Safari (3D). Walk around base camp in first person (joystick + drag to look), train Range on the dummy,
// step into the shooting zone for a 45° view of the range, tap an animal to shoot it, roll luck dice for size and
// mutations, then lead your catch into the pen where it earns $/s.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let M = null; // procedural models (models.js); simple placeholders if it fails to load
try { M = await import('./models.js?v=18'); } catch (e) { console.warn('models.js failed to load', e); }

const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- game data ----
const RARITY = [
  { n: 'Common', w: 100, m: 1, c: '#c9d1dc' },
  { n: 'Uncommon', w: 45, m: 1.5, c: '#5ee06e' },
  { n: 'Rare', w: 18, m: 2.4, c: '#4da3ff' },
  { n: 'Epic', w: 7, m: 4, c: '#c07bff' },
  { n: 'Legendary', w: 2.5, m: 7, c: '#ffc23d' },
];
// One species per rarity, in RARITY order.
const ZONES = [
  { n: 'Meadow', gate: 0, base: 10, ground: '#5f9e4a', wall: '#6d6a58', a: ['Bunny', 'Calf', 'Hen', 'Duck', 'Unicorn'] },
  { n: 'Forest', gate: 25, base: 60, ground: '#3f7a3e', wall: '#5a5646', a: ['Squirrel', 'Fox', 'Deer', 'Owl', 'Bear'] },
  { n: 'Savanna', gate: 150, base: 360, ground: '#c4a85a', wall: '#a8865a', a: ['Zebra', 'Giraffe', 'Rhino', 'Elephant', 'Lion'] },
  { n: 'Jungle', gate: 900, base: 2200, ground: '#2f7a4e', wall: '#4d5a48', a: ['Monkey', 'Parrot', 'Sloth', 'Tiger', 'Gorilla'] },
  { n: 'Arctic', gate: 5000, base: 13000, ground: '#e6f0f5', wall: '#9fb3c2', a: ['Penguin', 'Seal', 'Bison', 'Mammoth', 'Ice Dragon'] },
];
const DICE = { W: 1.25, G: 1.5, D: 2, R: 3, C: 5, O: 6, P: 8, X: 12 }; // O gold, P rainbow, X glitch
const BOWS = [['Twig Bow', 0, ''], ['Oak Bow', 500, 'W'], ['Hunter Bow', 950, 'WW'], ['Recurve', 1800, 'GW'], ['Longbow', 3400, 'GG'],
  ['Composite', 6500, 'DG'], ['Elven Bow', 12300, 'DDG'], ['Dragon Bow', 23400, 'RDG'], ['Star Bow', 44500, 'CRD'], ['Golden Bow', 85000, 'OCD'], ['Rainbow Bow', 165000, 'POC'], ['Glitch Bow', 320000, 'XPOC']]; // [name, cost, luck dice]
const BOW_COLORS = ['#8a5a2b', '#a0522d', '#6b4423', '#7a3b1d', '#5c3a21', '#4a6b8a', '#3f8f5a', '#b03a2e', '#e0b23a', '#ffcf3a', '#ff5ec4', '#00ffe1'];
const DUMMIES = [[2, 0], [5, 250], [12, 1500], [30, 8000], [75, 40000], [190, 200000], [470, 1e6]]; // [Range per hit, cost]
const PENS = [[4, 0], [6, 5000], [8, 25000], [10, 120000], [12, 600000], [14, 3e6]]; // [slots, cost]
const SIZES = [['', 1, 1], ['Big', 1.5, 1.15], ['Huge', 2.5, 1.3], ['Giant', 4, 1.5], ['Titanic', 8, 1.8]]; // [label, income mult, model scale]
const MUTS = [ // [name, income mult, color, base chance (multiplied by total luck)]
  ['', 1, null, 0], ['Golden', 2, '#ffd23f', 0.08], ['Radioactive', 3, '#5dff3d', 0.03], ['Rainbow', 5, 'rainbow', 0.01], ['Cosmic', 10, '#9b5cff', 0.0025],
];
const SAVE_KEY = 'arrowSafari';

function short(n) {
  if (n < 1000) return String(Math.floor(n));
  const u = ['', 'K', 'M', 'B', 'T', 'Qa'], i = Math.min(u.length - 1, Math.floor(Math.log10(n) / 3)), v = n / 1000 ** i;
  return (v < 10 ? Math.floor(v * 10) / 10 : Math.floor(v)) + u[i];
}
console.assert(short(999) === '999' && short(1500) === '1.5K' && short(2.5e6) === '2.5M', 'short()');

// ---- save ----
let S = { money: 0, range: 0, bow: 0, dummy: 0, pen: 0, pets: [], t: Date.now() };
try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) {}
const income = () => S.pets.reduce((s, p) => s + p.inc, 0);
S.money += income() * Math.min(Math.max(0, (Date.now() - S.t) / 1000), 7200); // offline earnings, max 2h
function save() { S.t = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
setInterval(save, 5000);
addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('pagehide', save);

// ---- rules ----
const reach = () => ZONES.reduce((z, Z, i) => (S.range >= Z.gate ? i : z), 0);
const slots = () => PENS[S.pen][0];
function pickRarity() {
  let r = Math.random() * RARITY.reduce((s, x) => s + x.w, 0);
  for (let i = 0; i < RARITY.length; i++) if ((r -= RARITY[i].w) < 0) return i;
  return 0;
}
// Dice multiply into one luck total; luck raises the odds of bigger sizes and rarer mutations.
function rollCatch(z, r) {
  let luck = 1;
  const rolls = [...BOWS[S.bow][2]].map(ch => {
    const m = DICE[ch], p = Math.random();
    const got = p < 0.3 ? m : p < 0.75 ? 1 + (m - 1) / 2 : 1; // LUCKY 30%, GOOD 45%, else x1
    luck *= got;
    return got;
  });
  let size = 0;
  while (size < SIZES.length - 1 && Math.random() < Math.min(0.9, 0.3 * luck ** 0.6) * 0.8 ** size) size++;
  let mut = 0;
  for (let i = MUTS.length - 1; i > 0; i--) if (Math.random() < MUTS[i][3] * luck) { mut = i; break; }
  return { z, r, size, mut, rolls, luck, inc: ZONES[z].base * RARITY[r].m * SIZES[size][1] * MUTS[mut][1] };
}
for (let i = 0; i < 200; i++) {
  const c = rollCatch(0, pickRarity());
  console.assert(c.inc >= 10 && c.r >= 0 && c.r < RARITY.length && c.mut >= 0 && c.mut < MUTS.length, 'rollCatch bounds');
}

// ---- sound (synthesized, no files) ----
let AC = null;
function sfx(f, d = 0.12, type = 'square', v = 0.06, to = 0, delay = 0) {
  try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) {}
}
const SFX = {
  shoot: () => { sfx(220, 0.18, 'triangle', 0.12, 880); sfx(1400, 0.3, 'sawtooth', 0.02, 300, 0.05); },
  draw: () => sfx(180, 0.25, 'triangle', 0.05, 120),
  hit: () => { sfx(160, 0.25, 'square', 0.1, 40); sfx(90, 0.3, 'sine', 0.2, 30); },
  thunk: () => sfx(240, 0.08, 'square', 0.06, 120),
  tick: () => sfx(700 + Math.random() * 500, 0.035, 'square', 0.035),
  good: () => sfx(660, 0.15, 'triangle', 0.08, 990),
  lucky: () => [880, 1109, 1319, 1760].forEach((f, i) => sfx(f, 0.2, 'triangle', 0.08, 0, i * 0.06)),
  coin: () => { sfx(988, 0.08, 'square', 0.05); sfx(1319, 0.2, 'square', 0.05, 0, 0.07); },
  crit: () => sfx(520, 0.08, 'square', 0.03, 1040),
  rare: () => [523, 659, 784, 1047, 1319].forEach((f, i) => sfx(f, 0.3, 'sine', 0.07, 0, i * 0.08)),
  x2: () => [440, 660, 880].forEach((f, i) => sfx(f, 0.12, 'square', 0.06, 0, i * 0.07)),
};

// ---- music: synthesized loops, calm in camp, intense while hunting in the range view ----
const midi = n => 440 * 2 ** ((n - 69) / 12);
const SONGS = { // 4 bars of 16 steps; chords as midi notes
  camp: { bpm: 96, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], lead: 'triangle', bass: 'sine', kick: 'x.......x.......', hat: '....x.......x...', arp: [0, 1, 2, 1], every: 2, vol: 0.035 },
  hunt: { bpm: 136, chords: [[45, 48, 52], [45, 48, 52], [41, 45, 48], [44, 47, 50]], lead: 'sawtooth', bass: 'square', kick: 'x...x...x...x...', hat: '..x...x...x...xx', arp: [0, 2, 1, 2], every: 1, vol: 0.022 },
};
let noiseBuf = null, mStep = 0, mNext = 0, mRate = 1;
function hat(t, v) {
  noiseBuf ||= (() => { const b = AC.createBuffer(1, AC.sampleRate * 0.05, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(f); f.connect(g); g.connect(AC.destination); src.start(t);
}
function playStep(s, i, t) {
  const st = i % 16, ch = s.chords[Math.floor(i / 16) % 4].map(n => n - (mRate < 1 ? 7 : 0)), step = 60 / s.bpm / mRate / 4, d = t - AC.currentTime;
  if (st % (s.every === 1 ? 4 : 8) === 0) sfx(midi(ch[0] - 12), step * (s.every === 1 ? 3 : 6), s.bass, s.vol * 2.2, 0, d);
  if (st % s.every === 0) sfx(midi(ch[s.arp[(st / s.every) % 4]] + 12), step * 1.6, s.lead, s.vol, 0, d);
  if (s.kick[st] === 'x') sfx(150, 0.18, 'sine', s.vol * 5, 45, d);
  if (s.hat[st] === 'x') hat(t, s.vol * 1.2);
}
setInterval(() => { // lookahead scheduler
  if (!AC || AC.state !== 'running') return;
  const s = SONGS[mode === 'range' ? 'hunt' : 'camp'];
  if (mNext < AC.currentTime) mNext = AC.currentTime + 0.05;
  while (mNext < AC.currentTime + 0.12) { playStep(s, mStep, mNext); mStep = (mStep + 1) % 64; mNext += 60 / s.bpm / mRate / 4; }
}, 25);
addEventListener('pointerdown', () => sfx(20, 0.01, 'sine', 0.0001), { once: true }); // browsers only start audio after a touch

// ---- renderer ----
const SKY = '#9fd8ff';
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cdeeff', 45, 130);
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 300);
camera.rotation.order = 'YXZ';
scene.add(camera);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; // filmic contrast + soft highlights
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; // reflections for standard (metal, gem, fur) materials
scene.add(new THREE.HemisphereLight('#dff1ff', '#5f7a3a', 1.25)); // sky-blue from above, grass bounce from below
const sun = new THREE.DirectionalLight('#fff1d0', 2.8); sun.position.set(20, 40, 10); scene.add(sun, sun.target);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix();
const castAll = o => { o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };

// sky dome (gradient, follows the camera), sun, drifting clouds, distant mountains
const sky = new THREE.Mesh(new THREE.SphereGeometry(250, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vp; void main() { vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 vp; void main() { float h = normalize(vp).y; gl_FragColor = vec4(mix(vec3(0.80, 0.93, 1.0), vec3(0.22, 0.52, 0.98), smoothstep(0.0, 0.55, h)), 1.0); }',
}));
sky.renderOrder = -1; scene.add(sky);
for (const [r, o] of [[14, 1], [26, 0.25]]) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: o, fog: false, depthWrite: false }));
  disc.position.set(80, 140, -170).setLength(230); disc.lookAt(0, 0, 0); sky.add(disc);
}

// ambient particles that change with the zone in view: pollen, fireflies, dust, leaves, snow
const AMB_N = 180, ambPos = new Float32Array(AMB_N * 3), ambGeo = new THREE.BufferGeometry();
ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
const ambMat = new THREE.PointsMaterial({ size: 0.25, map: canvasTex((g, S) => { const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.35, '#fffc'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, S, S); }, 1, 1, 32), color: '#fff3a0', transparent: true, opacity: 0.85, depthWrite: false });
const amb = new THREE.Points(ambGeo, ambMat); amb.frustumCulled = false; scene.add(amb);
const AMB = [{ c: '#fff3a0', vy: 0.25, sway: 1 }, { c: '#d9ff5a', vy: 0.15, sway: 1.6, blink: 1 }, { c: '#f0d9a0', vy: 0.05, sway: 3 }, { c: '#7dff9a', vy: -0.5, sway: 1.3 }, { c: '#ffffff', vy: -1.6, sway: 0.7 }];
for (let i = 0; i < AMB_N; i++) ambPos.set([rnd(-20, 20), rnd(0, 9), rnd(-20, 20)], i * 3);
function updateAmbient(dt, f) {
  const k = clamp(Math.floor(-f.z / 40), 0, 4), A = AMB[k];
  ambMat.color.set(A.c); ambMat.opacity = A.blink ? 0.5 + 0.45 * Math.sin(clock * 3) : 0.85;
  for (let i = 0; i < AMB_N; i++) {
    let x = ambPos[i * 3], y = ambPos[i * 3 + 1], z = ambPos[i * 3 + 2];
    x += Math.sin(clock * A.sway + i) * dt * 0.6; y += A.vy * dt; z += Math.cos(clock * A.sway * 0.7 + i) * dt * 0.4;
    if (y < 0 || y > 9 || Math.abs(x - f.x) > 20 || Math.abs(z - f.z) > 20) { x = f.x + rnd(-20, 20); z = f.z + rnd(-20, 20); y = A.vy < 0 ? 9 : rnd(0, 2); }
    ambPos[i * 3] = x; ambPos[i * 3 + 1] = y; ambPos[i * 3 + 2] = z;
  }
  ambGeo.attributes.position.needsUpdate = true;
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
resize();

const MATS = {};
const mat = (c, basic) => MATS[c + (basic ? 'b' : '')] ||= basic ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c });
const CLOUD_GEO = new THREE.BoxGeometry(1, 1, 1), clouds = [];
for (let i = 0; i < 12; i++) {
  const g = new THREE.Group();
  for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(CLOUD_GEO, mat('#ffffff')); m.position.set(j * 4 - 6, j * 0.55, rnd(-1.5, 1.5)); m.scale.set(rnd(6, 11), 1.6, rnd(4, 8)); g.add(m); } // stepped tops: no shared planes
  g.position.set(rnd(-100, 100), rnd(62, 76), rnd(-230, 60)); scene.add(g); clouds.push(g);
}
for (let i = 0; i < 26; i++) {
  const h = rnd(22, 48), m = new THREE.Mesh(new THREE.ConeGeometry(rnd(12, 22), h, 5), mat(i % 2 ? '#7f93ad' : '#6f86a3'));
  m.position.set((i % 2 ? 1 : -1) * rnd(82, 115), h / 2 - 2, rnd(-240, 60)); m.rotation.y = rnd(0, 6); scene.add(m);
  if (h > 34) { const cap = new THREE.Mesh(new THREE.ConeGeometry(m.geometry.parameters.radius * 0.35, h * 0.35, 5), mat('#f4f8ff')); cap.position.y = h * 0.33; cap.rotation.y = m.rotation.y; m.add(cap); }
}
function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); m.position.set(x, y, z); scene.add(m); return m;
}
function plane(w, d, color, x, z, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color)); m.receiveShadow = true; m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m;
}
function label(text, color = '#fff', scale = 1) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 128;
  g.font = 'bold 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#000a'; g.strokeText(text, 256, 64); g.fillStyle = color; g.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); // labels keep their exact colours
  s.scale.set(4 * scale, scale, 1);
  return s;
}

// ---- world (meters): base camp at z 0..HUB, range zone k spans z -k*ZW .. -(k+1)*ZW ----
const ZW = 40, HALF = 20, HUB = 26, END = -ZONES.length * ZW;
const PLATFORM = new THREE.Vector3(0, 0, 3);
const PEN = { x1: -18, x2: -6, z1: 8, z2: 20, gate1: 12, gate2: 16 }; // opening on the east side
const DUMMY_POS = new THREE.Vector3(12, 0, 12);
const colliders = []; // {x, z, r}
const fences = []; // segments {x1, z1, x2, z2}

// ---- map: flat trench range boxed in by stepped terraces (Shoot Arrows for Animals style) ----
// Clean-build rules: no two visible faces share a plane. Terrace boxes stop 0.1 under their cap,
// drips/specks/props sit in grid slots that never overlap, and floor markings are painted into the floor texture.
function canvasTex(draw, rx, ry, size = 256, h = size) {
  const c = document.createElement('canvas'); c.width = size; c.height = h; const g = c.getContext('2d'); draw(g, size, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
const pixTex = (w, h, draw) => { const t = canvasTex(draw, 1, 1, w, h); t.magFilter = THREE.NearestFilter; return t; }; // crisp 0.5m voxels up close
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const css = c => '#' + c.getHexString();
const mottle = (g, x, y, c, k = 0.08) => { g.fillStyle = css(c.clone().multiplyScalar(1 - k + Math.random() * k * 2)); g.fillRect(x, y, 1, 1); };
const VOX = pixTex(32, 32, g => { for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) { const v = Math.random() < 0.08 ? rnd(185, 205) : rnd(222, 255); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } });
const VOXM = {};
const voxMat = c => VOXM[c] ||= new THREE.MeshLambertMaterial({ color: c, map: VOX });
function vbox(w, h, d, color, x, y, z) { // box whose voxel texture keeps 0.5m texels on every face
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; uv.setXY(i, uv.getX(i) * a / 16, uv.getY(i) * b / 16); }
  const m = new THREE.Mesh(g, voxMat(color)); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
}
const lighten = (c, l) => '#' + new THREE.Color(c).offsetHSL(0, 0, l).getHexString();
// per-zone floor: mottled grass, pixel-stepped dirt and grass patches, flowers toward the sides,
// a coloured stripe where the zone starts and a white distance line half way (all painted, nothing stacked)
function floorTex(Z) {
  return pixTex(80, 80, g => {
    const base = new THREE.Color(lighten(Z.ground, 0.05)), dirt = new THREE.Color('#b8925a').lerp(new THREE.Color(Z.ground), 0.25);
    for (let x = 0; x < 80; x++) for (let y = 0; y < 80; y++) mottle(g, x, y, base);
    for (let b = 0; b < 9; b++) {
      const c = b % 3 ? new THREE.Color(Z.ground).multiplyScalar(b % 2 ? 0.86 : 1.12) : dirt, cx = rnd(4, 70) | 0, cy = rnd(4, 70) | 0;
      for (let r = 0; r < 3 + (b % 3); r++) { // 3-5 rects on a 1m grid
        const x0 = cx + ((rnd(-3, 3) | 0) << 1), y0 = cy + ((rnd(-3, 3) | 0) << 1), w = (rnd(1, 4) | 0) << 1, h = (rnd(1, 4) | 0) << 1;
        for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) if (x >= 0 && x < 80 && y >= 0 && y < 80) mottle(g, x, y, c, 0.05);
      }
    }
    const FL = ['#ff5e7a', '#ffd84d', '#ffffff', '#9b7bff'];
    for (let f = 0; f < 22; f++) { const x = (f % 2 ? rnd(64, 77) : rnd(1, 14)) | 0, y = rnd(1, 77) | 0; g.fillStyle = FL[f % 4]; g.fillRect(x, y, 1, 1); g.fillRect(x + 1, y + 1, 1, 1); g.fillRect(x + 2, y, 1, 1); }
    g.fillStyle = lighten(Z.wall, 0.18); g.fillRect(0, 78, 80, 2); // zone-start stripe (canvas bottom = near edge)
    g.fillStyle = '#ffffffd0'; g.fillRect(0, 40, 80, 1); // 20m line
  });
}
// camp floor: checker lawn, yellow/orange checker shooting strip, dirt paths, the pen's sand yard
const HUB_TEX = pixTex(80, 52, g => {
  const A = new THREE.Color('#86c95e'), B = new THREE.Color('#77bb52'), Y = new THREE.Color('#ffd23f'), O = new THREE.Color('#ff9f2e');
  const D = new THREE.Color('#c9a46a'), P = new THREE.Color('#e0cb8a');
  const path = (x, y) => (y >= 10 && y < 30 && Math.abs(x - 40) < 2 + (hash(x, y) < 0.2)) || // pad → middle
    (y >= 26 && y < 30 + (hash(x, y) < 0.2) && x >= 34 && x < 62) || // middle → pen gate and dummy
    (x >= 58 && x < 62 + (hash(y, x) < 0.2) && y >= 22 && y < 30);
  for (let x = 0; x < 80; x++) for (let y = 0; y < 52; y++) {
    const wx = x / 2 - 20, wz = y / 2;
    let c = ((x >> 2) + (y >> 2)) % 2 ? A : B; // 2m checker
    if (wz >= 1 && wz < 5) c = ((x >> 1) + (y >> 1)) % 2 ? Y : O; // shooting strip across the mouth
    else if (wx > PEN.x1 && wx < PEN.x2 && wz > PEN.z1 && wz < PEN.z2) c = P;
    else if (path(x, y) || (wz > PEN.gate1 && wz < PEN.gate2 && wx >= PEN.x2 && wx < 2)) c = D;
    mottle(g, x, y, c, 0.06);
  }
});
{ const h = plane(ZW, HUB, '#ffffff', 0, HUB / 2); h.material = new THREE.MeshLambertMaterial({ map: HUB_TEX }); }
ZONES.forEach((Z, k) => { const p = plane(ZW, ZW, '#ffffff', 0, -k * ZW - ZW / 2); p.material = new THREE.MeshLambertMaterial({ map: floorTex(Z) }); });

// terraces: tier boxes overlap outward (each runs to the outer edge) so there are no seams between tiers
const TIER_X = [0, 6, 14], OUTER = 30, drips = [], specks = [];
function terraceRun(sx, z1, z2, hs, cap, wall) { // one side, z1 > z2
  const d = z1 - z2, zc = (z1 + z2) / 2;
  hs.forEach((h, i) => {
    const x0 = HALF + TIER_X[i], w = HALF + OUTER - x0, xe = i < 2 ? HALF + TIER_X[i + 1] + 0.5 : HALF + OUTER - 0.2;
    vbox(w, h - 0.1, d, wall, sx * (x0 + w / 2), (h - 0.1) / 2, zc);
    vbox(xe - x0 + 0.3, 0.7, d, cap, sx * (x0 - 0.3 + (xe - x0 + 0.3) / 2), h + 0.25, zc); // grass cap overhangs 0.3
    drips.push({ x: sx * (x0 - 0.25), y: h + 0.57, z: zc, w: 0.16, h: 0.12, d, c: lighten(cap, 0.1) }); // light bevel lip along the cap edge (proud of both faces)
    const lo = i ? hs[i - 1] + 0.9 : 0.6; // only the part of the face that shows above the lower tier
    for (let z = z1 - 0.75; z > z2 + 0.75; z -= 1.5) { // one drip slot per 1.5m: never overlapping
      if (hash(z * 3.1, sx * 7 + i) < 0.45) continue;
      const len = Math.min(rnd(0.6, 3), h - 0.1 - lo - 0.6); if (len < 0.4) continue;
      const wd = rnd(0.5, 1.3);
      drips.push({ x: sx * (x0 - 0.1), y: h - 0.1 - len / 2 + 0.05, z, w: 0.3, h: len + 0.1, d: wd, c: cap });
      if (len > 1) drips.push({ x: sx * (x0 - 0.075), y: h - 0.1 - len - 0.25 + 0.05, z, w: 0.25, h: 0.6, d: wd * 0.5, c: cap }); // narrower tip
    }
    for (let y = lo + 0.25; y < h - 0.6; y += 0.5) for (let z = z1 - 0.25; z > z2 + 0.25; z -= 0.5) { // odd light/dark voxels on the face
      const r = hash(z * 1.7 + i, y * 2.3 + sx); if (r > 0.06) continue;
      specks.push({ x: sx * (x0 - 0.03 + 0.04), y, z, w: 0.14, h: 0.42, d: 0.42, c: lighten(wall, r < 0.03 ? 0.08 : -0.08) });
    }
  });
}
for (const sx of [-1, 1]) {
  terraceRun(sx, HUB, 0, [5, 8, 11], '#7fc35a', '#9a7a52');
  ZONES.forEach((Z, k) => terraceRun(sx, -k * ZW, k === ZONES.length - 1 ? END - 6 : -(k + 1) * ZW,
    [7, 10 + (hash(k, sx) - 0.5) * 2, 14.5 + (hash(sx, k + 9) - 0.5) * 2.4], Z.ground, Z.wall));
}
// camp's back wall: three tiers stepping away from camp, heights offset from the side tiers
[5.5, 8.5, 11.5].forEach((h, i) => {
  const z0 = HUB + TIER_X[i], dd = OUTER - TIER_X[i], ze = i < 2 ? HUB + TIER_X[i + 1] + 0.5 : HUB + OUTER - 0.2, W = 2 * (HALF + OUTER);
  vbox(W, h - 0.1, dd, '#9a7a52', 0, (h - 0.1) / 2, z0 + dd / 2);
  vbox(W, 0.7, ze - z0 + 0.3, '#7fc35a', 0, h + 0.25, z0 - 0.3 + (ze - z0 + 0.3) / 2);
});
// end of the range: one tall wall above every tier, with a painted bullseye
{
  const W = 2 * (HALF + OUTER), Z = ZONES[ZONES.length - 1];
  vbox(W, 19, 6, Z.wall, 0, 9.5, END - 3); vbox(W, 0.7, 6.3, Z.ground, 0, 19.25, END - 2.85); // cap overhangs the face by 0.3
  const eye = new THREE.Mesh(new THREE.CircleGeometry(7, 40), new THREE.MeshLambertMaterial({ map: canvasTex((g, S) => {
    ['#e23', '#fff', '#e23', '#fff', '#e23'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(S / 2, S / 2, S / 2 * (1 - i / 5), 0, 7); g.fill(); });
  }, 1, 1, 128) }));
  eye.position.set(0, 9.5, END + 0.2); scene.add(eye);
}
// side-lane flowers and grass clumps (|x| 18–19.4: outside the animal area and clear of the deco slots)
{
  const PET = ['#ff5e7a', '#ffd84d', '#ffffff', '#9b7bff', '#ff9a3d'];
  for (let z = -2; z > END + 2; z -= 1.3) for (const sx of [-1, 1]) {
    const r = hash(z * 2.3, sx * 5); if (r < 0.35) continue;
    const x = sx * (18.2 + hash(z, sx) * 1.2), Z = ZONES[clamp(Math.floor(-z / ZW), 0, ZONES.length - 1)];
    if (r > 0.7 && Z.n !== 'Arctic') { // flower: stem + 4-block bloom
      specks.push({ x, y: 0.2, z, w: 0.05, h: 0.4, d: 0.05, c: '#3c8a3c' });
      specks.push({ x, y: 0.43, z, w: 0.2, h: 0.1, d: 0.2, c: PET[(r * 50 | 0) % PET.length] }, { x, y: 0.5, z, w: 0.08, h: 0.06, d: 0.08, c: '#ffe680' });
    } else for (let k = 0; k < 3; k++) { // grass clump: three blades of different heights
      const hh = 0.22 + k * 0.08;
      specks.push({ x: x + (k - 1) * 0.07, y: hh / 2, z: z + (k % 2) * 0.05, w: 0.05, h: hh, d: 0.05, c: lighten(Z.ground, -0.06 + k * 0.05) });
    }
  }
}
// drips and specks: two instanced meshes, plain colour so they read as solid voxels
for (const [list, cast] of [[drips, true], [specks, false]]) {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), list.length), o = new THREE.Object3D();
  list.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color(b.c)); });
  im.castShadow = cast; im.receiveShadow = true; scene.add(im);
}
// lantern posts on the first ledge every 8m, plus zone signs between them
{
  const spots = [];
  for (const sx of [-1, 1]) {
    for (let z = 4; z < HUB; z += 8) spots.push([sx * (HALF + 1.2), 5.6, z]);
    for (let z = -4; z > END; z -= 8) spots.push([sx * (HALF + 1.2), 7.6, z]);
  }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1.9, 0.22), new THREE.MeshLambertMaterial({ color: '#7a5230' }), spots.length);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), spots.length), o = new THREE.Object3D();
  spots.forEach(([x, y, z], i) => {
    o.position.set(x, y + 0.9, z); o.updateMatrix(); posts.setMatrixAt(i, o.matrix);
    o.position.y = y + 2.05; o.updateMatrix(); lamps.setMatrixAt(i, o.matrix);
  });
  posts.castShadow = true; scene.add(posts, lamps);
  const hp = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap(([x, y, z]) => [x, y + 2.05, z]), 3));
  scene.add(new THREE.Points(hp, new THREE.PointsMaterial({ map: ambMat.map, color: '#ffcc66', size: 1.3, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); // lantern glow
  ZONES.forEach((Z, k) => { for (const sx of [-1, 1]) { const s = label(Z.n.toUpperCase(), '#fff', 1.1); s.position.set(sx * (HALF + 3.2), 8.9, -k * ZW - 8); scene.add(s); } });
}
const decorated = new Set();
function decorate(k) { // scenery is only built for zones you can see
  if (decorated.has(k) || !M) return;
  decorated.add(k);
  for (let i = 0; i < 14; i++) {
    const d = M.makeDeco(k, i % 3), x = (i % 2 ? 1 : -1) * rnd(15.5, 17.5), z = -k * ZW - 3.5 - (i >> 1) * 5.6 + rnd(-1, 1); // 7 slots a side, never overlapping
    d.position.set(x, 0, z); d.rotation.y = rnd(0, 6.3); scene.add(castAll(d));
  }
}

function fence(x1, z1, x2, z2, solid = true) {
  if (solid) fences.push({ x1, z1, x2, z2 });
  const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
  let f;
  if (M) f = M.makeFence(len);
  else { f = new THREE.Group(); const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.1), mat('#8a5a2b')); rail.position.set(len / 2, 0.9, 0); f.add(rail); }
  f.position.set(x1, 0, z1); f.rotation.y = -ang; scene.add(f);
}
// railing between camp and range: you can't leave camp
fence(-HALF, 0, HALF, 0);
// pen
fence(PEN.x1, PEN.z1, PEN.x2, PEN.z1); fence(PEN.x1, PEN.z2, PEN.x2, PEN.z2); fence(PEN.x1, PEN.z1, PEN.x1, PEN.z2);
fence(PEN.x2, PEN.z1, PEN.x2, PEN.gate1); fence(PEN.x2, PEN.gate2, PEN.x2, PEN.z2);
const penSign = label('🏡 PEN', '#ffd84d', 0.8); penSign.position.set(PEN.x2, 2.4, (PEN.gate1 + PEN.gate2) / 2); scene.add(penSign);
const inPen = (x, z) => x > PEN.x1 && x < PEN.x2 && z > PEN.z1 && z < PEN.z2;
// shooting zone
const pad = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshBasicMaterial({ color: '#ffb800', transparent: true, opacity: 0.55 }));
pad.rotation.x = -Math.PI / 2; pad.position.set(PLATFORM.x, 0.04, PLATFORM.z); scene.add(pad);
const padRing = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.85, 32), mat('#ffffff', true));
padRing.rotation.x = -Math.PI / 2; padRing.position.set(PLATFORM.x, 0.05, PLATFORM.z); scene.add(padRing);
const padSign = label('🏹 SHOOTING ZONE', '#ffd84d', 0.7); padSign.position.set(PLATFORM.x, 2.2, PLATFORM.z); scene.add(padSign);
// training dummy
let dummy = M ? M.makeDummy(S.dummy) : (() => {
  const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.15, 20), mat('#e33'));
  t.rotation.x = Math.PI / 2; t.position.y = 1.3; g.add(t); g.userData = { radius: 0.6, hit() {}, update() {} }; return g;
})();
dummy.position.copy(DUMMY_POS); scene.add(castAll(dummy));
function rebuildDummy() { if (!M) return; scene.remove(dummy); dummy = M.makeDummy(S.dummy); dummy.position.copy(DUMMY_POS); scene.add(castAll(dummy)); }
const dummySign = label('🎯 TRAIN RANGE', '#ffb27a', 0.6); dummySign.position.set(DUMMY_POS.x, 2.6, DUMMY_POS.z); scene.add(dummySign);
colliders.push({ x: DUMMY_POS.x, z: DUMMY_POS.z, r: 0.6 });

// ---- dice: CSS 3D cubes, coloured per die type ----
const DIE_COL = { W: '#f4efe2', G: '#62e070', D: '#58aeff', R: '#ff6161', C: 'linear-gradient(135deg, #7a3cff, #ff5ec4)',
  O: 'linear-gradient(135deg, #fff3a0, #ffc800 40%, #b07800 75%, #ffe680)', P: 'linear-gradient(135deg, #ff4d4d, #ffb84d, #fff04d, #4dff88, #4dc3ff, #a64dff)', X: '#0b0b12' };
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const pips = n => `<b class="pips">${[...Array(9)].map((_, k) => `<s class="${PIPS[n - 1].includes(k) ? 'on' : ''}"></s>`).join('')}</b>`;
const die3d = (ch, label, cls = '') => `<div class="d3 t-${ch} ${cls}" style="--dc:${DIE_COL[ch] || '#fff'}"><div class="cube"><i class="f f-1">${label}</i>${[6, 3, 4, 5, 2].map((n, i) => `<i class="f f-${i + 2}">${pips(n)}</i>`).join('')}</div></div>`;

// ---- upgrade stations: walk up to one and its menu opens ----
const PIP_TEX = {};
function dieMats(ch) { // 6 faces with pips, for the 3D dice on the shop counter
  const grads = { C: ['#7a3cff', '#ff5ec4'], O: ['#fff3a0', '#ffc800', '#b07800', '#ffe680'], P: ['#ff4d4d', '#ffb84d', '#fff04d', '#4dff88', '#4dc3ff', '#a64dff'] };
  return [1, 6, 2, 5, 3, 4].map(n => new THREE.MeshLambertMaterial({ map: PIP_TEX[ch + n] ||= canvasTex((g, S) => {
    if (grads[ch]) { const l = g.createLinearGradient(0, 0, S, S); grads[ch].forEach((c, k, a) => l.addColorStop(k / (a.length - 1), c)); g.fillStyle = l; } else g.fillStyle = DIE_COL[ch];
    g.fillRect(0, 0, S, S); g.strokeStyle = '#0003'; g.lineWidth = 6; g.strokeRect(3, 3, S - 6, S - 6);
    if (ch === 'X') for (let y = 0; y < S; y += 4) { g.fillStyle = y % 8 ? '#00ffe122' : '#ff00e622'; g.fillRect(0, y, S, 2); } // scanlines
    g.fillStyle = { O: '#6a4200', P: '#ffffff', X: '#ff00e6' }[ch] || '#222'; for (const k of PIPS[n - 1]) { g.beginPath(); g.arc(S * (0.25 + (k % 3) * 0.25), S * (0.25 + ((k / 3) | 0) * 0.25), S * 0.08, 0, 7); g.fill(); }
  }, 1, 1, 64) }));
}
const DIE_GEO = new THREE.BoxGeometry(0.3, 0.3, 0.3), shopDice = [], stallBows = new THREE.Group();
// ---- bows & arrows: Astra's models (models.js makeBow/makeArrow), with simple fallbacks ----
function makeBowAny(i, string = true) {
  if (M?.makeBow) return M.makeBow(i, { string });
  const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 6, 20, Math.PI * 0.8), mat(BOW_COLORS[i] || BOW_COLORS[0]));
  t.rotation.set(0, Math.PI / 2, Math.PI * 0.6); t.position.z = -0.48; g.add(t); // arc from tip to tip through the grip
  g.userData = { tipY: 0.5 * Math.sin(Math.PI * 0.4), tipZ: -0.48 + 0.5 * Math.cos(Math.PI * 0.4) }; return g;
}
const makeArrowAny = i => M?.makeArrow ? M.makeArrow(i) : arrowMesh();
const ticking = new Set(); // models with userData.tick (glow, hue, glitch)
const track = o => { o.traverse(c => c.userData.tick && ticking.add(c)); return o; };
const untrack = o => o?.traverse(c => ticking.delete(c));
function refreshStallBows() {
  stallBows.children.slice().forEach(c => { untrack(c); stallBows.remove(c); });
  const first = clamp(S.bow + 1, 1, BOWS.length - 3);
  for (let k = 0; k < 3; k++) {
    const b = track(makeBowAny(first + k)), sc = 0.65 / (b.userData.tipY || 0.5);
    b.scale.setScalar(sc); b.rotation.y = Math.PI / 2; b.position.set(-1.3 + k * 1.3, 1.9, 0.8); stallBows.add(b); // profile faces the counter, clear of the board (front face z 0.94)
  }
}
// bow thumbnails for the shop: rendered once by a throwaway renderer
let BOW_THUMBS = null;
function bowThumbs() {
  if (BOW_THUMBS || !M?.makeBow) return BOW_THUMBS;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(160, 160, false);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
  sc.add(new THREE.HemisphereLight('#ffffff', '#556070', 1.3)); const dl = new THREE.DirectionalLight('#fff4d6', 1.6); dl.position.set(2, 3, 1); sc.add(dl);
  cam.position.set(2.5, 0.25, -0.1); cam.lookAt(0, 0, -0.1);
  BOW_THUMBS = BOWS.map((_, i) => {
    const b = M.makeBow(i, { string: true }); b.scale.setScalar(0.5 / (b.userData.tipY || 0.5)); b.rotation.y = 0.35; b.userData.tick?.(1.3); sc.add(b);
    r.render(sc, cam); const url = r.domElement.toDataURL(); sc.remove(b); return url;
  });
  r.dispose(); r.forceContextLoss?.();
  return BOW_THUMBS;
}
function solidBox(x1, z1, x2, z2) { fences.push({ x1, z1, x2, z2: z1 }, { x1: x2, z1, x2, z2 }, { x1, z1: z2, x2, z2 }, { x1, z1, x2: x1, z2 }); } // walls the player can't pass
function lectern(x, z, ang, col, glyph) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ang;
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.8, 0.14, 0.7), mat('#5c3f24'), 0, 0.07, 0);
  add(new THREE.CylinderGeometry(0.16, 0.2, 1.0, 8), mat('#8a6440'), 0, 0.64, 0);
  const top = add(new THREE.BoxGeometry(0.95, 0.1, 0.7), mat('#6b4a2c'), 0, 1.2, 0); top.rotation.x = 0.38;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.56), new THREE.MeshBasicMaterial({ map: canvasTex((c, S) => {
    const r = c.createLinearGradient(0, 0, 0, S); r.addColorStop(0, col); r.addColorStop(1, '#111'); c.fillStyle = r; c.fillRect(0, 0, S, S);
    c.font = `${S * 0.5}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(glyph, S / 2, S * 0.45);
    c.fillStyle = '#fff'; c.font = `bold ${S * 0.16}px system-ui`; c.fillText('▲ UPGRADE', S / 2, S * 0.86);
  }, 1, 1, 128) }));
  scr.rotation.x = -Math.PI / 2; scr.position.y = 0.056; top.add(scr); // sits 6mm above the wood: no shared plane
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.03, 1.3); g.add(ring);
  scene.add(g); colliders.push({ x, z, r: 0.5 });
  return ring;
}
const STATIONS = [
  { id: 'bows', x: 13, z: 22.2, ang: Math.PI, label: '🏹 BOW SHOP', col: '#ffb800' },
  { id: 'dummy', x: 15.5, z: 7.5, ang: -Math.PI * 0.75, label: '🎯 DUMMY UPGRADES', col: '#ff7a3d' },
  { id: 'penup', x: -3.6, z: 19.6, ang: Math.PI * 0.75, label: '🏡 PEN UPGRADES', col: '#5ee06e' },
];
for (const st of STATIONS) { // the spot in front where the player stands
  st.fx = st.x + Math.sin(st.ang) * 1.3; st.fz = st.z + Math.cos(st.ang) * 1.3; st.armed = true;
  if (st.id === 'bows') st.fx = st.x, st.fz = 20; // in front of the counter
  const l = label(st.label, '#fff', 0.75); l.position.set(st.x, st.id === 'bows' ? 4.1 : 2.3, st.z); scene.add(l);
  if (st.id !== 'bows') st.ring = lectern(st.x, st.z, st.ang, st.col, st.label.split(' ')[0]);
}
{ // market stall: counter, posts, striped awning, bows on a back board, 3D luck dice on the counter
  const X = 13, Z = 22.2, g = new THREE.Group(); g.position.set(X, 0, Z);
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(4.6, 1.0, 1.0), voxMat('#9a6a3c'), 0, 0.5, -0.9);
  add(new THREE.BoxGeometry(4.8, 0.1, 1.2), voxMat('#6b4a2c'), 0, 1.05, -0.9); // counter top overhangs the front
  for (const [px, pz] of [[-2.25, -1.3], [2.25, -1.3], [-2.25, 1.0], [2.25, 1.0]]) add(new THREE.BoxGeometry(0.2, 3.2, 0.2), mat('#7a5230'), px, 1.6, pz);
  add(new THREE.BoxGeometry(4.3, 2.0, 0.12), voxMat('#b08a5a'), 0, 1.9, 1.0); // back board (sits between the back posts)
  const stripes = canvasTex((c, S) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff4dc' : '#e8463b'; c.fillRect(i * S / 8, 0, S / 8, S); } }, 1, 1, 128);
  const aw = add(new THREE.BoxGeometry(5.2, 0.1, 2.9), new THREE.MeshLambertMaterial({ map: stripes }), 0, 3.35, -0.15); aw.rotation.x = -0.22;
  for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.56, 0.28, 0.06), mat(i % 2 ? '#fff4dc' : '#e8463b'), -2.3 + i * 0.575, 2.95, -1.66); // scalloped front edge
  g.add(stallBows); // the next three bows you can buy hang on the board (refreshStallBows)
  'WGDRCOPX'.split('').forEach((ch, i) => { const d = add(DIE_GEO, dieMats(ch), -1.925 + i * 0.55, 1.27, -0.9); d.userData.base = i; shopDice.push(d); });
  scene.add(g);
  solidBox(X - 2.4, Z - 1.45, X + 2.4, Z + 1.15);
}
function updateStations(dt) {
  for (const o of ticking) o.userData.tick(clock);
  shopDice.forEach(d => { d.rotation.x += dt * 0.7; d.rotation.y += dt * (0.9 + d.userData.base * 0.1); d.position.y = 1.27 + Math.abs(Math.sin(clock * 2 + d.userData.base)) * 0.12; });
  for (const st of STATIONS) {
    if (st.ring) st.ring.material.opacity = 0.45 + Math.sin(clock * 4) * 0.25;
    const d = Math.hypot(P.x - st.fx, P.z - st.fz);
    if (d > 2) st.armed = true;
    if (st.armed && d < 1.1 && mode === 'walk' && !cine && !paused()) { st.armed = false; openPanel(st.id); SFX.good(); }
  }
}

// locked zones are hidden behind a dark wall
let cover = null, shownReach = -1;
function placeCover() {
  const r = reach();
  if (r === shownReach) return;
  if (shownReach >= 0 && r > shownReach) { // a new zone just unlocked: the wall explodes
    const z0 = -(shownReach + 1) * ZW;
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(DEBRIS_GEO, mat(i % 5 ? '#1d232b' : '#ffd84d')); m.position.set(rnd(-20, 20), rnd(0, 14), z0 - rnd(0, 2)); scene.add(m);
      parts.push({ m, v: new THREE.Vector3(rnd(-4, 4), rnd(2, 9), rnd(-8, 1)), life: rnd(1.5, 2.6) });
    }
    burst(new THREE.Vector3(0, 6, z0), '#ffd84d', 40, 8); shake = 0.5;
    toast(`🔓 NEW ZONE UNLOCKED: ${ZONES[r].n}!`, '#7dff9a'); SFX.rare(); SFX.lucky();
  }
  shownReach = r;
  for (let k = 0; k <= r; k++) decorate(k);
  if (cover) scene.remove(cover);
  const nx = ZONES[r + 1];
  if (!nx) { cover = null; return; }
  const z0 = -(r + 1) * ZW, depth = z0 - END + 2;
  cover = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(2 * (HALF + OUTER) + 2, 21, depth), mat('#1d232b')); b.position.set(0, 10.5, z0 + 0.1 - depth / 2); cover.add(b);
  const l = label(`🔒 ${nx.n}: ${short(nx.gate)} Range`, '#fff', 2.2); l.position.set(0, 6, z0 + 0.4); cover.add(l);
  scene.add(cover);
}

// ---- models ----
function applyMut(o, m) {
  if (!m) return o;
  const color = MUTS[m][2], mats = [];
  o.traverse(x => { if (x.isMesh && x.material?.color && !x.material.isMeshBasicMaterial) { x.material = x.material.clone(); mats.push(x.material); } });
  if (color === 'rainbow') o.userData.rainbow = mats;
  else for (const mt of mats) { mt.color.lerp(new THREE.Color(color), 0.55); if (mt.emissive) mt.emissive = new THREE.Color(color).multiplyScalar(0.3); }
  return o;
}
function animalModel(z, r, scale = 1, mut = 0) {
  let o;
  if (M) o = M.makeAnimal(z, r);
  else {
    o = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.5, 4, 8), mat(RARITY[r].c)); b.position.y = 0.6; o.add(b);
    o.userData = { radius: 0.45, height: 1.2, update() {} };
  }
  applyMut(o, mut);
  castAll(o); o.scale.setScalar(scale);
  if (r >= 3) { // glowing ring under epic/legendary animals
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 28), new THREE.MeshBasicMaterial({ color: RARITY[r].c, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; o.add(ring); o.userData.ring = ring;
  }
  return o;
}
const BEAM_GEO = new THREE.CylinderGeometry(0.7, 0.7, 60, 16, 1, true);
function animate(o, dt, speed) {
  if (o.userData.beam) o.userData.beam.material.opacity = 0.22 + 0.14 * Math.sin(clock * 4);
  o.userData.update?.(dt, speed);
  if (o.userData.ring) o.userData.ring.rotation.z += dt;
  if (o.userData.rainbow) o.userData.rainbow.forEach((m, i) => { m.color.setHSL((clock * 0.3 + i * 0.07) % 1, 0.8, 0.6); m.emissive.setHSL((clock * 0.3 + i * 0.07) % 1, 0.9, 0.2); });
}

// ---- state ----
const P = { x: 0, z: 9, yaw: 0, pitch: -0.05 }; // yaw 0 looks toward -z (the range)
let mode = 'walk', camX = 0, smoothT = 0, cine = null, emitters = [], armed = true, rangeV = 0, shot = null, select = null;
let animals = [], arrows = [], parts = [], floats = [], followers = [], penPets = [];
let spawnT = ZONES.map(() => 0), cool = 0, shake = 0, hitStop = 0, caught = null, bowKick = 0, ready = 1, raise = 1;
let x2 = 0, x2T = 15, x2On = 0, held = false, msgT = 0, toastT = 0, clock = 0;
const keys = {};
const paused = () => !$('card').hidden || !$('panel').hidden;

function toast(txt, color) { const t = $('toast'); t.textContent = txt; t.style.color = color; t.classList.add('on'); toastT = 3.5; }
function msg(txt) { const m = $('msg'); m.textContent = txt; m.classList.add('on'); msgT = 2.4; }
function float3(pos, txt, color = '#fff', big = false) {
  const el = document.createElement('div'); el.className = 'float' + (big ? ' big' : ''); el.textContent = txt; el.style.color = color;
  $('floats').appendChild(el); floats.push({ el, p: pos.clone(), t: 0 });
}
const PG = new THREE.BoxGeometry(0.09, 0.09, 0.09), DEBRIS_GEO = new THREE.BoxGeometry(0.6, 0.6, 0.6);
const PG2 = new THREE.BoxGeometry(0.16, 0.16, 0.16);
const BOW_FX = [ // trail kind + palette per bow tier
  { pal: ['#b8a888'], kind: 'dust', rate: 0.15 }, { pal: ['#ffffff'], kind: 'streak', rate: 0.35 }, { pal: ['#5ec95e', '#3c8a3c'], kind: 'leaf', rate: 0.5 },
  { pal: ['#ffb347', '#ff7a1f'], kind: 'spark', rate: 0.6 }, { pal: ['#ffffff', '#dff6ff'], kind: 'streak', rate: 0.6 }, { pal: ['#bfe8ff', '#58aeff'], kind: 'ice', rate: 0.7 },
  { pal: ['#7dff9a', '#d9ffb0'], kind: 'leaf', rate: 0.8 }, { pal: ['#ff6a00', '#ffb000', '#ff2a00'], kind: 'fire', rate: 1 }, { pal: ['#fff3a0', '#ffffff', '#ffd84d'], kind: 'star', rate: 0.9 },
  { pal: ['#ffd84d', '#ffb800', '#fff6c0'], kind: 'gold', rate: 1 }, { pal: null, kind: 'rainbow', rate: 1 }, { pal: ['#00ffe1', '#ff00e6', '#ffffff'], kind: 'glitch', rate: 1 },
];
const fxCol = F => F.pal ? F.pal[(Math.random() * F.pal.length) | 0] : '#' + new THREE.Color().setHSL(Math.round((clock * 0.6 + Math.random() * 0.3) * 12) % 12 / 12, 1, 0.6).getHexString(); // 12 hues: bounded material cache
function puff(pos, col, v, life, float, geo = PG) { const m = new THREE.Mesh(geo, mat(col, true)); m.position.copy(pos); scene.add(m); parts.push({ m, v, life, float }); }
const V = (a, b, c) => new THREE.Vector3(a, b, c);
function trailFx(i, p, k = 1) {
  const F = BOW_FX[i] || BOW_FX[0]; if (Math.random() > F.rate * k) return;
  const c = fxCol(F);
  switch (F.kind) {
    case 'dust': return puff(p, c, V(rnd(-0.3, 0.3), rnd(0, 0.4), rnd(-0.3, 0.3)), 0.6, false);
    case 'streak': return puff(p, c, V(0, 0, 0), 0.35, true);
    case 'leaf': return puff(p, c, V(rnd(-0.5, 0.5), rnd(-0.2, 0.3), rnd(-0.5, 0.5)), 1, true);
    case 'spark': return puff(p, c, V(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)), 0.5, false);
    case 'fire': puff(p, '#ffb000', V(rnd(-0.2, 0.2), rnd(0.4, 1), rnd(-0.2, 0.2)), 0.5, true); return puff(p, c, V(rnd(-0.3, 0.3), rnd(0.6, 1.4), rnd(-0.3, 0.3)), 0.7, true, PG2);
    case 'gold': return puff(p, c, V(rnd(-0.6, 0.6), rnd(0.5, 1.5), rnd(-0.6, 0.6)), 0.8, false, PG2);
    case 'glitch': return puff(p.clone().add(V(rnd(-0.25, 0.25), rnd(-0.25, 0.25), rnd(-0.25, 0.25)).multiplyScalar(10).round().multiplyScalar(0.1)), c, V(0, 0, 0), 0.4, true, PG2);
    default: return puff(p, c, V(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4)), 0.9, true, PG2); // ice, star, rainbow
  }
}
function impactFx(i, p, k = 1) {
  const F = BOW_FX[i] || BOW_FX[0], n = Math.round((14 + i * 3) * k), geo = i >= 5 ? PG2 : PG, floaty = ['fire', 'star', 'glitch', 'rainbow', 'leaf', 'ice'].includes(F.kind);
  for (let j = 0; j < n; j++) puff(p, fxCol(F), V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 6) * (0.6 + i * 0.05)), rnd(0.5, 1.1), floaty, geo);
  if (F.kind === 'fire') for (let j = 0; j < 14 * k; j++) puff(p, '#ff6a00', V(rnd(-0.6, 0.6), rnd(1.5, 3), rnd(-0.6, 0.6)), rnd(0.8, 1.4), true, PG2);
  if (['star', 'gold', 'rainbow'].includes(F.kind)) for (let j = 0; j < 18 * k; j++) { const a = j / 18 * 6.28; puff(p, fxCol(F), V(Math.cos(a) * 5, 0.3, Math.sin(a) * 5), 0.8, true, PG2); } // ring
  if (F.kind === 'glitch') for (let j = 0; j < 20 * k; j++) puff(p.clone().add(V(rnd(-1.5, 1.5), rnd(0, 1.8), rnd(-1.5, 1.5)).multiplyScalar(5).round().multiplyScalar(0.2)), fxCol(F), V(0, 0, 0), rnd(0.2, 0.7), true, PG2);
}
function burst(pos, color, n = 20, sp = 4) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(PG, mat(color, true)); m.position.copy(pos); scene.add(m);
    parts.push({ m, v: new THREE.Vector3(rnd(-1, 1), rnd(0.3, 1.3), rnd(-1, 1)).multiplyScalar(sp * rnd(0.4, 1)), life: rnd(0.5, 1) });
  }
}

// ---- animals (only in unlocked zones) ----
const zoneBounds = k => ({ z1: -(k + 1) * ZW + 3, z2: -k * ZW - 3 });
function spawnAnimal(k, quiet) {
  const r = pickRarity(), o = animalModel(k, r), b = zoneBounds(k);
  if (r >= 3) {
    const beam = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: RARITY[r].c, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 30; beam.scale.x = beam.scale.z = r === 4 ? 1 : 0.55; o.add(beam); o.userData.beam = beam;
  }
  const a = { k, r, o, x: rnd(-13, 13), z: rnd(b.z1, b.z2), tx: 0, tz: 0, speed: 0, base: rnd(1.2, 2.2), wait: rnd(0, 2), life: rnd(45, 120), heading: rnd(0, 6.3) };
  a.tx = a.x; a.tz = a.z;
  o.position.set(a.x, 0, a.z); scene.add(o); animals.push(a);
  if (r === 4 && !quiet) { toast(`🌟 LEGENDARY ${ZONES[k].a[r]} spawned in ${ZONES[k].n}!`, RARITY[4].c); SFX.rare(); }
}
function removeAnimal(a) { scene.remove(a.o); animals = animals.filter(x => x !== a); if (select?.a === a) select = null; }
for (let k = 0; k <= reach(); k++) { spawnAnimal(k, true); spawnAnimal(k, true); spawnAnimal(k, true); }

function updateAnimals(dt) {
  for (let k = 0; k <= reach(); k++) {
    if ((spawnT[k] -= dt) > 0) continue;
    spawnT[k] = rnd(5, 9);
    if (animals.filter(a => a.k === k).length < 5) spawnAnimal(k);
  }
  for (const a of [...animals]) {
    const b = zoneBounds(a.k), dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
    if (a === shot?.a) a.speed = 0; // freeze the target while the arrow flies
    else if (a.wait > 0) { a.wait -= dt; a.speed = 0; }
    else if (d < 0.3) { a.wait = rnd(1, 4); const lim = 14.5 - (a.o.userData.radius || 1) * a.o.scale.x; a.tx = clamp(a.x + rnd(-8, 8), -lim, lim); a.tz = clamp(a.z + rnd(-8, 8), b.z1, b.z2); a.speed = 0; }
    else {
      a.speed = a.base;
      a.x += dx / d * a.speed * dt; a.z += dz / d * a.speed * dt;
      const want = Math.atan2(dx, dz);
      a.heading += Math.atan2(Math.sin(want - a.heading), Math.cos(want - a.heading)) * Math.min(1, dt * 6);
    }
    a.o.position.set(a.x, 0, a.z); a.o.rotation.y = a.heading;
    animate(a.o, dt, a.speed);
    if (a !== shot?.a && (a.life -= dt) < 1) a.o.scale.setScalar(Math.max(0.01, a.life));
    if (a.life <= 0) removeAnimal(a);
  }
}

// ---- range view: drag to look around; the animal nearest the centre reticle is aimed; 🏹 shoots ----
const selRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.35, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
selRing.rotation.x = -Math.PI / 2; selRing.visible = false; scene.add(selRing);
function pickAnimal(px, py, maxD = 60) {
  let best = null, bd = maxD;
  for (const a of animals) {
    const v = new THREE.Vector3(a.x, (a.o.userData.height || 1) / 2, a.z).project(camera);
    if (v.z > 1) continue;
    const d = Math.hypot((v.x + 1) / 2 * innerWidth - px, (1 - v.y) / 2 * innerHeight - py);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// the archer standing in the shooting zone (seen in the cinematics)
const hero = M?.makePlayer ? M.makePlayer() : (() => {
  const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1, 4, 8), mat('#6b8f3a')), m = new THREE.Object3D();
  b.position.y = 0.85; g.add(b); m.position.set(0, 1.4, 0.6); g.add(m);
  g.userData = { play() {}, update() {}, setBowColor() {}, muzzle: m }; return g;
})();
hero.position.copy(PLATFORM); hero.rotation.y = Math.PI; hero.visible = false; scene.add(castAll(hero));
hero.userData.play?.('hidden');

// cinematic camera: while `cine` is set the camera follows cineCam instead of the normal view
const cineCam = new THREE.Camera();
const up = new THREE.Vector3(0, 1, 0);
function heroLook(fwd, back, side, height) { // over-the-shoulder spot behind the hero
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  return hero.position.clone().addScaledVector(fwd, -back).addScaledVector(right, side).setY(height);
}
function startShot() {
  const a = select?.a;
  if (cine || shot || paused()) return;
  if (!a) return msg('Aim the reticle at an animal');
  shot = { a, t: 0, phase: 'draw' };
  cine = { kind: 'shot', t: 0 };
  hero.rotation.y = Math.atan2(a.x - hero.position.x, a.z - hero.position.z);
  hero.userData.play?.('draw'); SFX.draw();
  document.body.classList.add('cine');
}
function updateShot(dt) {
  if (!shot) return;
  const a = shot.a, to = new THREE.Vector3(a.x, (a.o.userData.height || 1) * a.o.scale.x * 0.55, a.z);
  shot.t += shot.slow ? dt * 0.03 : dt; shot.real = (shot.real || 0) + dt; shot.dtReal = dt;
  if (shot.phase === 'draw') { // close-up over the shoulder while the bow is drawn
    const fwd = to.clone().sub(hero.position).setY(0).normalize();
    cineCam.position.copy(heroLook(fwd, 2.2 - shot.t * 0.6, 0.75, 1.9)); cineCam.lookAt(to);
    if (shot.t > 0.75) {
      hero.userData.play?.('release'); SFX.shoot(); bowKick = 1;
      const from = new THREE.Vector3(); hero.userData.muzzle.getWorldPosition(from);
      shot.o = track(makeArrowAny(S.bow)); shot.o.position.copy(from); scene.add(shot.o);
      Object.assign(shot, { c: rollCatch(a.k, a.r), real: 0, from, t: 0, phase: 'fly', dur: clamp(from.distanceTo(to) / 16, 1, 2.6) });
      burst(from, '#fff4c0', 8, 2); impactFx(S.bow, from, 0.4); // release flash in the bow's colours
      cine.snap = true;
    }
    return;
  }
  const arc = Math.min(6, shot.from.distanceTo(to) * 0.12);
  const at = u => shot.from.clone().lerp(to, u).addScaledVector(up, Math.sin(Math.PI * u) * arc);
  const t = Math.min(1, shot.t / shot.dur), p = at(t), n = at(Math.min(1, t + 0.02)), dir = n.clone().sub(p).normalize();
  shot.o.position.copy(p); if (n.distanceTo(p) > 1e-4) shot.o.lookAt(n);
  // camera swings from behind the arrow to a tight side-on close-up
  const k = clamp(shot.real / 0.5, 0, 1), side = new THREE.Vector3().crossVectors(dir, up).normalize();
  cineCam.position.copy(p).addScaledVector(dir, -2.4 * (1 - k) + 0.2 * k).addScaledVector(side, 1.5 * k).addScaledVector(up, 0.6 * (1 - k) + 0.12 * k);
  const look = p.clone().addScaledVector(dir, 4 * (1 - k) + 0.25 * k);
  if (shot.rolled && !shot.slow) { // luck is known: pull out wide to watch the arrow land
    shot.w = Math.min(1, (shot.w || 0) + shot.dtReal * 1.6); const w = shot.w * shot.w * (3 - 2 * shot.w);
    const back = shot.from.clone().sub(to).setY(0).normalize(), sideH = new THREE.Vector3(-back.z, 0, back.x);
    const wide = to.clone().addScaledVector(back, 4.5).addScaledVector(sideH, 4).setY(3.2);
    cineCam.position.lerp(wide, w); look.lerp(p.clone().lerp(to, 0.5), w);
  }
  cineCam.lookAt(look);
  if (!shot.rolled && t >= 0.35) { shot.rolled = shot.slow = true; mRate = 0.5; rollDice(shot); }
  trailFx(S.bow, p);
  if (t >= 1) { const shot0 = shot; shot = null; cine.snap = false; hitAnimal(a, shot0.c, shot0.o); }
}

// ---- egg: grows with the size roll, wobbles, hatches; mutations get their own effects ----
const EGG_TOP = new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), EGG_BOT = new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
function makeEgg(r) {
  if (M?.makeEgg) return M.makeEgg(r);
  const g = new THREE.Group(), inner = new THREE.Group(); inner.scale.set(1, 1.3, 1); inner.position.y = 0.65; g.add(inner);
  const top = new THREE.Mesh(EGG_TOP, mat('#fff6e0')), bot = new THREE.Mesh(EGG_BOT, mat('#fff6e0')); inner.add(top, bot);
  for (let i = 0; i < 7; i++) { // rarity-coloured spots
    const sp = new THREE.Mesh(PG, mat(RARITY[r].c)), th = rnd(0, 6.3), ph = rnd(0.5, 2.6);
    sp.scale.setScalar(1.4); sp.position.set(Math.sin(ph) * Math.cos(th) * 0.49, Math.cos(ph) * 0.49, Math.sin(ph) * Math.sin(th) * 0.49);
    (ph < Math.PI / 2 ? top : bot).add(sp); sp.position.y -= 0;
  }
  return { g, top, bot };
}
function mutFx(pos, mut, dur = 3.5) { if (mut) emitters.push({ pos: pos.clone(), mut, t: dur }); }
function updateEmitters(dt) {
  for (const e of [...emitters]) {
    if ((e.t -= dt) <= 0) { emitters = emitters.filter(x => x !== e); continue; }
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, 6.3), r = rnd(0.3, 1.1), c = e.mut === 3 ? `hsl(${(Math.floor(clock * 6) * 30 + i * 120) % 360}, 90%, 60%)`
        : e.mut === 4 ? (Math.random() < 0.5 ? '#9b5cff' : '#ffffff') : MUTS[e.mut][2];
      const m = new THREE.Mesh(PG, mat(c, true)); m.position.set(e.pos.x + Math.cos(a) * r, e.pos.y + rnd(0, 0.4), e.pos.z + Math.sin(a) * r); scene.add(m);
      const v = e.mut === 2 ? new THREE.Vector3(0, rnd(1.5, 3), 0) // radioactive: bubbling column
        : e.mut === 3 ? new THREE.Vector3(Math.cos(a) * 3, rnd(2, 4), Math.sin(a) * 3) // rainbow: spiralling fountain
        : e.mut === 4 ? new THREE.Vector3(-Math.sin(a) * 2, rnd(0.5, 1.5), Math.cos(a) * 2) // cosmic: swirl
        : new THREE.Vector3(rnd(-0.5, 0.5), rnd(1, 2.5), rnd(-0.5, 0.5)); // golden sparkles
      parts.push({ m, v, life: rnd(0.6, 1.2), float: e.mut === 2 || e.mut === 4 });
    }
  }
}
function updateCine(dt) {
  if (!cine) return;
  cine.t += dt;
  if (cine.kind === 'equip') { // hero pulls the bow off their back, camera circles in front
    const ang = 0.7 - cine.t * 0.6;
    cineCam.position.set(hero.position.x + Math.sin(ang) * 2.6, 1.5, hero.position.z - Math.cos(ang) * 2.6);
    cineCam.lookAt(hero.position.x, 1.15, hero.position.z);
    if (!cine.fx && cine.t > 0.95) {
      cine.fx = true; SFX.x2(); shake = 0.15;
      for (let i = 0; i < 28; i++) { const a = i / 28 * 6.3, m = new THREE.Mesh(PG, mat('#ffd84d', true)); m.position.set(PLATFORM.x + Math.cos(a) * 1.7, 0.2, PLATFORM.z + Math.sin(a) * 1.7); scene.add(m); parts.push({ m, v: new THREE.Vector3(Math.cos(a) * 2, 3, Math.sin(a) * 2), life: 0.9 }); }
      float3(hero.position.clone().setY(2.3), 'READY!', '#ffd84d', true);
    }
    if (cine.t > 1.8) { cine = null; smoothT = 1; document.body.classList.remove('cine'); hero.userData.play?.('ready'); msg('Drag to look around · 🏹 to shoot'); }
  } else if (cine.kind === 'egg') {
    const eg = cine.egg, k = 1 - Math.exp(-dt * 10), v = cine.victim;
    if (v && !eg) v.rotation.z = Math.sin(cine.t * 30) * 0.12 * Math.max(0, 1 - cine.t); // stunned wobble
    if (v && eg) { // spun and shrunk into the egg
      v.scale.multiplyScalar(1 - Math.min(1, dt * 2.6)); v.rotation.y += dt * 14;
      v.position.lerp(cine.pos.clone().setY(0.6), Math.min(1, dt * 4));
      if (Math.random() < 0.7) burst(v.position.clone().setY(0.8), cine.col, 2, 1.5);
      if (v.scale.x < 0.03) { untrack(v); scene.remove(v); cine.victim = null; burst(cine.pos.clone().setY(0.7), '#ffffff', 18, 3); SFX.good(); }
    }
    if (eg) eg.g.scale.setScalar(eg.g.scale.x + (cine.scale - eg.g.scale.x) * k);
    if (eg) eg.g.rotation.z = Math.sin(cine.t * 38) * cine.shake * 0.22;
    if (eg?.open) { // shell halves fly apart
      eg.top.position.y += dt * 3; eg.top.rotation.x += dt * 4; eg.bot.position.y -= dt * 0.6;
      eg.top.scale.multiplyScalar(1 - dt * 1.5); eg.bot.scale.multiplyScalar(1 - dt * 1.5);
    }
    if (cine.model) {
      const s = cine.model.userData.finalScale; cine.model.scale.setScalar(cine.model.scale.x + (s - cine.model.scale.x) * k);
      cine.model.rotation.y += dt * 0.8; animate(cine.model, dt, 0);
    }
    const sz = cine.scale, dist = eg ? 2.6 + sz * 1.4 : 6, ang = cine.ang0 + cine.t * 0.25;
    cineCam.position.set(cine.pos.x + Math.sin(ang) * dist, 1.1 + sz * 0.9, cine.pos.z + Math.cos(ang) * dist);
    cineCam.lookAt(cine.pos.x, 0.55 * sz + 0.2, cine.pos.z);
  }
}

// ---- training arrows (walk mode, shoot button) ----
const ARROW_GEOS = { shaft: new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5), tip: new THREE.ConeGeometry(0.03, 0.1, 6), fl: new THREE.BoxGeometry(0.005, 0.06, 0.12) };
function arrowMesh() { // points along +z, nock at z=0
  const g = new THREE.Group();
  const s = new THREE.Mesh(ARROW_GEOS.shaft, mat('#e8d3a8')); s.rotation.x = Math.PI / 2; s.position.z = 0.4; g.add(s);
  const t = new THREE.Mesh(ARROW_GEOS.tip, mat('#cccccc')); t.rotation.x = Math.PI / 2; t.position.z = 0.83; g.add(t);
  for (const r of [0, Math.PI / 2]) { const f = new THREE.Mesh(ARROW_GEOS.fl, mat('#e33')); f.rotation.z = r; f.position.z = 0.06; g.add(f); }
  return g;
}
function fire() {
  if (mode === 'range') return startShot();
  if (cool > 0 || paused() || hitStop > 0) return;
  cool = 0.5; ready = 0; bowKick = 1;
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const pos = camera.position.clone().addScaledVector(dir, 0.6); pos.y -= 0.08;
  const o = makeArrowAny(S.bow); o.position.copy(pos); scene.add(o);
  arrows.push({ o, pos, vel: dir.multiplyScalar(45), life: 4, stuck: false });
  SFX.shoot();
}
function updateArrows(dt) {
  for (const ar of [...arrows]) {
    if (ar.stuck) { if ((ar.life -= dt) <= 0) { scene.remove(ar.o); arrows = arrows.filter(x => x !== ar); } continue; }
    for (let k = 0; k < 4 && !ar.stuck; k++) {
      ar.vel.y -= 5 * dt / 4; ar.pos.addScaledVector(ar.vel, dt / 4);
      if (Math.hypot(ar.pos.x - DUMMY_POS.x, ar.pos.z - DUMMY_POS.z) < 0.7 && ar.pos.y > 0.5 && ar.pos.y < 1.9) { ar.stuck = true; ar.life = 2; hitDummy(ar.pos); }
      else if (ar.pos.y < 0.03 || Math.abs(ar.pos.x) > HALF || ar.pos.z > HUB || ar.pos.z < END) { ar.pos.y = Math.max(ar.pos.y, 0.03); ar.stuck = true; ar.life = 3; }
    }
    ar.o.position.copy(ar.pos);
    if (!ar.stuck) { ar.o.lookAt(ar.pos.clone().add(ar.vel)); trailFx(S.bow, ar.pos, 0.5); }
  }
}
function hitDummy(pos) {
  const crit = Math.random() < 0.1, gain = DUMMIES[S.dummy][0] * (crit ? 2 : 1) * (x2 > 0 ? 2 : 1);
  S.range += gain;
  dummy.userData.hit?.();
  float3(pos.clone().setY(2), crit ? `CRIT +${short(gain)} Range` : `+${short(gain)} Range`, crit ? '#ffd84d' : '#ffb27a', crit);
  burst(pos, crit ? '#ffd84d' : '#ffb27a', crit ? 16 : 8, 3);
  crit ? SFX.crit() : SFX.thunk();
  if (navigator.vibrate) navigator.vibrate(15);
  impactFx(S.bow, pos, 0.35);
}
// slow-mo dice reveal under the arrow: each die lands, then they merge into one hidden multiplier
async function rollDice(sh) {
  const c = sh.c, letters = BOWS[S.bow][2], roll = $('roll'), box = $('rDice'), tot = $('rTotal');
  box.innerHTML = ''; tot.textContent = ''; tot.className = ''; roll.hidden = false;
  sfx(70, 2.5, 'sine', 0.18, 35); // slow-mo whoom
  await sleep(450);
  if (!c.rolls.length) box.innerHTML = die3d('W', 'x1', 'land dull'); // Twig Bow has no luck dice
  for (let i = 0; i < c.rolls.length; i++) {
    box.insertAdjacentHTML('beforeend', die3d(letters[i], '?', 'roll')); const el = box.lastElementChild, face = el.querySelector('.f-1');
    for (let n = 0; n < 8; n++) { face.textContent = letters[i] === 'X' ? '#%?▓@'[n % 5] + (Math.random() * 99 | 0) : 'x' + (1 + Math.floor(Math.random() * 40) / 10); SFX.tick(); await sleep(60); } // glitch dice spin garbage
    const m = c.rolls[i], lucky = m === DICE[letters[i]], good = !lucky && m > 1;
    face.textContent = `x${+m.toFixed(2)}`; el.className = `d3 t-${letters[i]} land ${lucky ? 'lucky' : good ? 'good' : 'dull'}`;
    lucky ? SFX.lucky() : good ? SFX.good() : SFX.tick(); shake = lucky ? 0.12 : 0;
    await sleep(lucky ? 420 : 260);
  }
  await sleep(300);
  let prod = 1; tot.textContent = 'x1'; tot.className = 'orb';
  for (const [i, el] of [...box.children].entries()) { // dice fly together, the total multiplies up
    const r = el.getBoundingClientRect(); el.style.setProperty('--mx', `${innerWidth / 2 - r.left - r.width / 2}px`); el.classList.add('merge');
    prod *= c.rolls[i] ?? 1; tot.textContent = `x${+prod.toFixed(2)}`;
    sfx(500 + 140 * i, 0.12, 'triangle', 0.06, 1200); await sleep(220);
  }
  tot.className = ''; void tot.offsetWidth; tot.className = 'boom'; tot.textContent = `x${+c.luck.toFixed(2)} LUCK!`;
  c.luck >= 3 ? SFX.rare() : SFX.lucky(); shake = 0.25;
  const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  await sleep(1100);
  roll.hidden = true;
  sh.slow = false; mRate = 1; sfx(1200, 0.35, 'sawtooth', 0.04, 200); // time snaps back
}
function hitAnimal(a, c, arrow) {
  const p = new THREE.Vector3(a.x, 0.8, a.z);
  animals = animals.filter(x => x !== a); select = null; // the model stays: it gets drawn into the egg
  if (arrow) a.o.attach(arrow); // arrow sticks in
  caught = c || rollCatch(a.k, a.r);
  hitStop = 1; shake = 0.6; mRate = 1; $('roll').hidden = true;
  burst(p, '#ffd84d', 30, 6); burst(p, '#ff8a3d', 18, 5);
  const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  burst(p, RARITY[a.r].c, 30, 5); burst(p, '#ffffff', 12, 3);
  float3(p.clone().setY(1.8), 'HIT!', '#fff', true);
  SFX.hit();
  if (navigator.vibrate) navigator.vibrate(40);
  impactFx(S.bow, p); const fl = $('flash'); fl.style.background = BOW_FX[S.bow]?.pal?.[0] || '#fff';
  cine = { kind: 'egg', t: 0, pos: new THREE.Vector3(a.x, 0, a.z), scale: 1, shake: 0, victim: a.o, col: RARITY[a.r].c,
    ang0: Math.atan2(camera.position.x - a.x, camera.position.z - a.z) };
}

// ---- followers & pen ----
function addFollower(c) {
  const o = animalModel(c.z, c.r, SIZES[c.size][2] * 0.9, c.mut);
  const f = { c, o, x: PLATFORM.x + rnd(-1, 1), z: PLATFORM.z + 2, heading: 0, speed: 0 };
  o.position.set(f.x, 0, f.z); scene.add(o); followers.push(f);
  burst(new THREE.Vector3(f.x, 1, f.z), '#ffffff', 16, 3);
  msg(`Your ${petName(c)} is waiting at the shooting zone — lead it into the 🏡 pen!`);
}
function updateFollowers(dt) {
  followers.forEach((f, i) => {
    const lead = i === 0 ? P : followers[i - 1], dx = lead.x - f.x, dz = lead.z - f.z, d = Math.hypot(dx, dz);
    f.speed = mode === 'walk' && d > 2 ? Math.min(9, (d - 2) * 3) : 0;
    if (f.speed > 0) {
      f.x += dx / d * f.speed * dt; f.z += dz / d * f.speed * dt;
      const want = Math.atan2(dx, dz);
      f.heading += Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading)) * Math.min(1, dt * 8);
    }
    f.o.position.set(f.x, 0, f.z); f.o.rotation.y = f.heading; animate(f.o, dt, f.speed);
  });
  for (const f of [...followers]) if (inPen(f.x, f.z)) {
    followers = followers.filter(x => x !== f); scene.remove(f.o);
    S.pets.push({ z: f.c.z, r: f.c.r, size: f.c.size, mut: f.c.mut, inc: f.c.inc }); save(); syncPen();
    SFX.coin(); burst(new THREE.Vector3(f.x, 1, f.z), '#ffd84d', 20, 3);
    msg(`${petName(f.c)} is in the pen! +$${short(f.c.inc)}/s`);
  }
}
function syncPen() {
  penPets.forEach(p => scene.remove(p.o));
  penPets = S.pets.map(p => {
    const o = animalModel(p.z, p.r, SIZES[p.size][2] * 0.8, p.mut || 0);
    const q = { o, p, coinT: rnd(2, 6), x: rnd(PEN.x1 + 1.5, PEN.x2 - 1.5), z: rnd(PEN.z1 + 1.5, PEN.z2 - 1.5), tx: 0, tz: 0, wait: rnd(0, 3), heading: rnd(0, 6.3) };
    q.tx = q.x; q.tz = q.z; o.position.set(q.x, 0, q.z); scene.add(o); return q;
  });
}
function updatePen(dt) {
  for (const q of penPets) {
    const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz);
    let sp = 0;
    if (q.wait > 0) q.wait -= dt;
    else if (d < 0.2) { q.wait = rnd(2, 6); q.tx = rnd(PEN.x1 + 1.2, PEN.x2 - 1.2); q.tz = rnd(PEN.z1 + 1.2, PEN.z2 - 1.2); }
    else {
      sp = 0.8; q.x += dx / d * sp * dt; q.z += dz / d * sp * dt;
      const want = Math.atan2(dx, dz); q.heading += Math.atan2(Math.sin(want - q.heading), Math.cos(want - q.heading)) * Math.min(1, dt * 4);
    }
    q.o.position.set(q.x, 0, q.z); q.o.rotation.y = q.heading; animate(q.o, dt, sp);
    if ((q.coinT -= dt) <= 0) { // visual only: income already ticks continuously
      q.coinT = rnd(4, 8); const top = new THREE.Vector3(q.x, (q.o.userData.height || 1) * q.o.scale.x + 0.4, q.z);
      float3(top, `🪙 +$${short(q.p.inc * 6)}`, '#ffd84d'); burst(top, '#ffd84d', 6, 1.5);
    }
  }
}
syncPen();

// ---- first-person bow (child of the camera) ----
const bowG = new THREE.Group(); camera.add(bowG);
const limbWrap = new THREE.Group(); limbWrap.rotation.y = Math.PI / 2; bowG.add(limbWrap);
const limb = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 6, 24, Math.PI * 0.9), mat(BOW_COLORS[0])); limb.rotation.z = -Math.PI * 0.45; limbWrap.add(limb);
const TIP_Y = 0.32 * Math.sin(Math.PI * 0.45), TIP_Z = -0.32 * Math.cos(Math.PI * 0.45);
const stringGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, TIP_Y, TIP_Z, 0, 0, TIP_Z, 0, -TIP_Y, TIP_Z], 3));
bowG.add(new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: '#eeeeee' })));
let nocked = arrowMesh(); nocked.rotation.y = Math.PI; bowG.add(nocked);
const fpMount = new THREE.Group(); fpMount.rotation.y = Math.PI; bowG.add(fpMount); // bow models face +Z; first person looks down -Z
const HB = hero.userData.bowMount, HA = hero.userData.arrowMount;
const heroBowG = HB || hero.userData.muzzle?.parent?.parent, heroArrowG = HA || hero.userData.muzzle?.parent, heroMount = new THREE.Group();
heroBowG?.add(heroMount);
function equipBow() {
  const i = S.bow;
  for (const g of [fpMount, heroMount]) g.children.slice().forEach(c => { untrack(c); g.remove(c); });
  const fb = track(makeBowAny(i, false)), s1 = TIP_Y / (fb.userData.tipY || 0.5);
  fb.scale.setScalar(s1); fb.position.z = -TIP_Z - (fb.userData.tipZ || -0.2) * s1; fpMount.add(fb); // tips land on the drawn string (rotated 180°)
  limbWrap.visible = false;
  untrack(nocked); bowG.remove(nocked); nocked = track(makeArrowAny(i)); nocked.rotation.y = Math.PI; bowG.add(nocked);
  if (heroBowG && M?.makeBow) { // swap the character's bow and nocked arrow for this tier's models
    const fin = heroBowG.children.filter(c => c.isMesh).map(c => c.material), uses = m => fin.filter(x => x === m).length;
    if (!HB) heroBowG.children.forEach((c, k) => { if (c.isMesh && (k === 0 || uses(c.material) >= 4)) c.visible = false; }); // old player: hide grip + limbs; strings stay
    const hb = track(makeBowAny(i, false)), s2 = 0.55 / (hb.userData.tipY || 0.5);
    hb.scale.setScalar(s2); hb.position.z = -0.205 - (hb.userData.tipZ || -0.2) * s2; heroMount.add(hb);
    if (!HA) heroArrowG.children.forEach(c => { if (c.isMesh) c.visible = false; });
    heroArrowG.children.filter(c => c.userData.tierArrow).forEach(c => { untrack(c); heroArrowG.remove(c); });
    const ha = track(makeArrowAny(i)); ha.scale.setScalar(0.8); ha.userData.tierArrow = true; heroArrowG.add(ha);
  }
  hero.userData.setBowColor?.(BOW_COLORS[i]);
  refreshStallBows();
}
equipBow();
function updateBow(dt) {
  if (cool <= 0.2 && !shot) ready = Math.min(1, ready + dt * 5);
  const pull = 0.12 * ready, nz = TIP_Z + pull;
  stringGeo.attributes.position.setZ(1, nz); stringGeo.attributes.position.needsUpdate = true;
  nocked.visible = ready > 0.05; nocked.position.set(0, 0, nz);
  bowKick = Math.max(0, bowKick - dt * 6);
  raise = Math.min(1, raise + dt * 2.5); // bow rises back into view after leaving the range
  bowG.visible = mode === 'walk';
  bowG.position.set(0.26, -0.28 - (1 - raise) * 0.5, -0.7 + bowKick * 0.08); bowG.rotation.set(0, 0, 0.25);
}

// ---- modes: walk <-> range view ----
function enterRange() {
  mode = 'range'; armed = false; held = false; joyEnd(); select = null; camX = 0;
  document.body.classList.add('range', 'cine');
  hero.visible = true; hero.position.copy(PLATFORM); hero.rotation.y = Math.PI;
  hero.userData.play?.('equip');
  cine = { kind: 'equip', t: 0 };
  SFX.draw();
}
function leaveRange() {
  if (cine || shot) return;
  mode = 'walk'; raise = 0; select = null; smoothT = 0.8;
  hero.visible = false; hero.userData.play?.('hidden');
  P.z = PLATFORM.z + 2.6; P.yaw = 0; P.pitch = -0.05;
  document.body.classList.remove('range');
}
$('leave').onclick = leaveRange;
const fpObj = new THREE.Object3D(), rangeObj = new THREE.Camera(); // a Camera so lookAt() aims its -z like the real camera
fpObj.rotation.order = 'YXZ';
const rangeSpan = () => Math.max(1, (reach() + 1) * ZW - 16);
function rangeZ() { return -8 - rangeV * (rangeSpan() - 1); }
function updateCamera(dt) {
  const bob = mode === 'walk' && joy && Math.hypot(joy.x, joy.y) > 0.1 ? Math.sin(clock * 10) * 0.04 : 0;
  fpObj.position.set(P.x, 1.6 + bob, P.z); fpObj.rotation.set(P.pitch, P.yaw, 0);
  const rz = rangeZ();
  rangeObj.position.set(camX, 12, rz + 12); rangeObj.lookAt(camX, 0, rz);
  const tgt = cine ? cineCam : mode === 'range' ? rangeObj : fpObj;
  if (cine?.snap || (mode === 'walk' && !cine && smoothT <= 0)) { camera.position.copy(tgt.position); camera.quaternion.copy(tgt.quaternion); }
  else { const k = 1 - Math.exp(-dt * 5); camera.position.lerp(tgt.position, k); camera.quaternion.slerp(tgt.quaternion, k); }
  smoothT -= dt;
  const f = cine?.pos || (cine || shot ? hero.position : mode === 'range' ? new THREE.Vector3(camX, 0, rangeZ()) : new THREE.Vector3(P.x - Math.sin(P.yaw) * 8, 0, P.z - Math.cos(P.yaw) * 8));
  sun.target.position.copy(f); sun.position.set(f.x + 20, 40, f.z + 10);
  sky.position.copy(camera.position);
  for (const c of clouds) { c.position.x += dt * 1.5; if (c.position.x > 110) c.position.x = -110; }
  updateAmbient(dt, f);
  if (shake > 0) camera.position.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(shake * 0.25));
}

// ---- input ----
const JOY_R = 45;
let joy = null, look = null;
const joyEl = $('joy'), knob = $('knob');
joyEl.addEventListener('pointerdown', e => {
  const r = joyEl.getBoundingClientRect();
  joy = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, x: 0, y: 0 };
  joyEl.setPointerCapture(e.pointerId); moveJoy(e);
});
function moveJoy(e) {
  if (!joy || e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const l = Math.hypot(dx, dy);
  if (l > JOY_R) { dx *= JOY_R / l; dy *= JOY_R / l; }
  joy.x = dx / JOY_R; joy.y = dy / JOY_R;
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
function joyEnd() { joy = null; knob.style.transform = ''; }
joyEl.addEventListener('pointermove', moveJoy);
joyEl.addEventListener('pointerup', e => { if (joy?.id === e.pointerId) joyEnd(); });
joyEl.addEventListener('pointercancel', e => { if (joy?.id === e.pointerId) joyEnd(); });

const cv = $('c');
let pan = null;
cv.addEventListener('pointerdown', e => {
  if (mode === 'range') { if (!cine && !pan) { pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (err) {} } return; }
  if (!look) { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
});
cv.addEventListener('pointermove', e => {
  if (pan && e.pointerId === pan.id) { // the view follows your thumb around the range
    camX = clamp(camX + (e.clientX - pan.x) * 0.05, -14, 14);
    rangeV = clamp(rangeV - (e.clientY - pan.y) * 0.05 / rangeSpan(), 0, 1);
    pan.x = e.clientX; pan.y = e.clientY;
  }
  if (!look || e.pointerId !== look.id || mode !== 'walk') return;
  P.yaw -= (e.clientX - look.x) * 0.006; P.pitch = clamp(P.pitch - (e.clientY - look.y) * 0.006, -1.2, 1.2);
  look.x = e.clientX; look.y = e.clientY;
});
const endPtr = e => { if (look && e.pointerId === look.id) look = null; if (pan && e.pointerId === pan.id) pan = null; };
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);

const shootEl = $('shoot');
shootEl.addEventListener('pointerdown', e => { held = true; shootEl.setPointerCapture(e.pointerId); fire(); });
for (const ev of ['pointerup', 'pointercancel']) shootEl.addEventListener(ev, () => { held = false; });
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space') { held = true; fire(); } if (e.code === 'Escape' && mode === 'range') leaveRange(); });
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') held = false; });
$('x2').onclick = () => { x2 = 10; x2On = 0; $('x2').hidden = true; SFX.x2(); msg('x2 Range from the dummy for 10s!'); };

const slider = $('slider'), thumb = $('thumb');
let slide = null;
function moveSlide(e) {
  if (!slide || e.pointerId !== slide) return;
  const r = slider.getBoundingClientRect();
  rangeV = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
}
slider.addEventListener('pointerdown', e => { slide = e.pointerId; slider.setPointerCapture(e.pointerId); moveSlide(e); });
slider.addEventListener('pointermove', moveSlide);
for (const ev of ['pointerup', 'pointercancel']) slider.addEventListener(ev, () => { slide = null; });

// ---- player (camp only) ----
function collide(x, z) {
  for (const c of colliders) { const d = Math.hypot(x - c.x, z - c.z), m = c.r + 0.4; if (d < m && d > 0) { x = c.x + (x - c.x) / d * m; z = c.z + (z - c.z) / d * m; } }
  for (const s of fences) {
    const vx = s.x2 - s.x1, vz = s.z2 - s.z1, t = clamp(((x - s.x1) * vx + (z - s.z1) * vz) / (vx * vx + vz * vz), 0, 1);
    const cx = s.x1 + vx * t, cz = s.z1 + vz * t, d = Math.hypot(x - cx, z - cz);
    if (d < 0.45 && d > 0) { x = cx + (x - cx) / d * 0.45; z = cz + (z - cz) / d * 0.45; }
  }
  return [x, z];
}
function updatePlayer(dt) {
  let mx = joy ? joy.x : 0, my = joy ? joy.y : 0;
  if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1; if (keys.KeyW) my -= 1; if (keys.KeyS) my += 1;
  if (keys.ArrowLeft) P.yaw += dt * 2; if (keys.ArrowRight) P.yaw -= dt * 2;
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const sp = 6;
  let x = P.x + (-Math.sin(P.yaw) * -my + Math.cos(P.yaw) * mx) * sp * dt, z = P.z + (-Math.cos(P.yaw) * -my - Math.sin(P.yaw) * mx) * sp * dt;
  [x, z] = collide(x, z);
  P.x = clamp(x, -HALF + 0.5, HALF - 0.5); P.z = clamp(z, 0.6, HUB - 0.5);
  const dp = Math.hypot(P.x - PLATFORM.x, P.z - PLATFORM.z);
  if (dp > 2.2) armed = true;
  if (armed && dp < 1.4 && !paused()) enterRange();
}

// ---- update ----
function update(dt) {
  clock += dt;
  S.money += income() * dt;
  placeCover();
  cool -= dt; shake = Math.max(0, shake - dt);
  if (held) fire();
  if (mode === 'walk' && !paused()) updatePlayer(dt);
  if (hitStop > 0) { if ((hitStop -= dt) <= 0) catchSequence(caught); }
  else { updateAnimals(shot ? dt * (shot.slow ? 0.02 : 0.2) : dt); updateArrows(dt); updateShot(dt); } // bullet time while the arrow flies
  if (mode === 'range' && !cine) { const a = pickAnimal(innerWidth / 2, innerHeight / 2, 110); if (a !== select?.a) { select = a ? { a } : null; if (a) SFX.tick(); } }
  updateCine(dt); updateEmitters(dt); hero.userData.update?.(dt);
  updateFollowers(dt); updatePen(dt); updateStations(dt); updateBow(dt); updateCamera(dt);
  dummy.userData.update?.(dt, 0);
  pad.material.opacity = 0.4 + Math.sin(clock * 4) * 0.15;
  const tag = $('aimTag'), ta = select?.a;
  if (ta && mode === 'range' && !cine) {
    const v = new THREE.Vector3(ta.x, (ta.o.userData.height || 1) * ta.o.scale.x + 0.4, ta.z).project(camera);
    tag.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px, ${(1 - v.y) / 2 * innerHeight}px) translate(-50%, -100%)`;
    if (tag.dataset.for !== String(ta.o.id)) {
      tag.dataset.for = ta.o.id;
      tag.style.setProperty("--rc", RARITY[ta.r].c); tag.innerHTML = `<b>${ZONES[ta.k].a[ta.r]}</b><span style="color:${RARITY[ta.r].c}">${RARITY[ta.r].n}</span><span class="cash">$${short(ZONES[ta.k].base * RARITY[ta.r].m)}/s</span>`;
    }
    tag.hidden = false;
  } else tag.hidden = true;
  if (select?.a && !cine) { selRing.visible = true; selRing.position.set(select.a.x, 0.06, select.a.z); selRing.rotation.z += dt * 3; } else selRing.visible = false;

  if (x2 > 0) x2 -= dt;
  if (x2On > 0) { if ((x2On -= dt) <= 0) $('x2').hidden = true; }
  else if (x2 <= 0 && (x2T -= dt) <= 0) { x2T = rnd(15, 25); x2On = 5; $('x2').hidden = false; }

  for (const p of [...parts]) {
    p.v.y -= (p.float ? 0 : 9) * dt; p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(Math.max(0.01, p.life));
    const half = (p.m.geometry.parameters?.height || 0.1) * p.m.scale.y / 2, pos = p.m.position;
    if (pos.y < half && p.v.y < 0) { pos.y = half; p.v.y *= -0.35; p.v.x *= 0.7; p.v.z *= 0.7; }
    if (Math.abs(pos.x) > HALF - half) { pos.x = Math.sign(pos.x) * (HALF - half); p.v.x *= -0.5; }
    if ((p.life -= dt) <= 0) { scene.remove(p.m); parts = parts.filter(x => x !== p); }
  }
  for (const f of [...floats]) {
    f.t += dt; f.p.y += dt * 0.8;
    const v = f.p.clone().project(camera);
    f.el.style.opacity = v.z < 1 ? 1 - f.t / 1.3 : 0;
    f.el.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px, ${(1 - v.y) / 2 * innerHeight}px) translate(-50%, -50%)`;
    if (f.t > 1.3) { f.el.remove(); floats = floats.filter(x => x !== f); }
  }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on');
}

// ---- HUD ----
let hudT = 0;
function hud(dt) {
  thumb.style.top = `${(1 - rangeV) * 100}%`;
  if ((hudT -= dt) > 0) return;
  hudT = 0.1;
  $('money').textContent = '$' + short(S.money);
  $('income').textContent = `+$${short(income())}/s`;
  $('penInfo').textContent = `🏡 ${S.pets.length}/${slots()} pets` + (followers.length ? ` · ${followers.length} following` : '');
  $('bowInfo').textContent = `🏹 ${BOWS[S.bow][0]} · 🎯 +${DUMMIES[S.dummy][0]}/hit`;
  $('range').textContent = short(S.range);
  const rz = reach(), nx = ZONES[rz + 1];
  $('bar').style.width = nx ? (100 * (S.range - ZONES[rz].gate) / (nx.gate - ZONES[rz].gate)) + '%' : '100%';
  $('next').textContent = nx ? `${nx.n} unlocks at ${short(nx.gate)}` : 'All zones unlocked';
  $('zone').textContent = mode === 'range' ? `📍 ${ZONES[clamp(Math.floor(-rangeZ() / ZW), 0, rz)].n}` : '📍 Base camp';
  $('x2Info').textContent = x2 > 0 ? `⚡ x2 Range ${Math.ceil(x2)}s` : '';
}

// ---- catch card ----
let pending = null, rolling = 0;
const petName = p => `${MUTS[p.mut || 0][0]} ${SIZES[p.size][0]} ${ZONES[p.z].a[p.r]}`.replace(/\s+/g, ' ').trim();
const icon = (z, r) => `<img class="icon" src="assets/animals/z${z}r${r}.svg" alt="">`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function catchSequence(c) {
  pending = c;
  const id = ++rolling, alive = () => id === rolling, card = $('card'), sheet = card.firstElementChild, dice = $('cDice'), letters = BOWS[S.bow][2];
  held = false;
  const egg = makeEgg(c.r); egg.g.position.copy(cine.pos); egg.g.scale.setScalar(0.01); scene.add(egg.g); cine.egg = egg;
  $('cName').textContent = `🥚 ${ZONES[c.z].a[c.r]} egg`;
  $('cRar').textContent = RARITY[c.r].n; $('cRar').style.color = RARITY[c.r].c;
  card.style.setProperty('--rc', RARITY[c.r].c);
  card.classList.toggle('rare', c.r >= 2 || c.size >= 2 || c.mut > 0);
  $('cTotal').textContent = ''; $('cMut').innerHTML = ''; $('cInc').textContent = '';
  $('cKeep').disabled = $('cSell').disabled = true; $('cKeep').textContent = 'Keep'; $('cSell').textContent = 'Sell';
  dice.innerHTML = ''; $('roll').hidden = true;
  card.hidden = false;
  sheet.style.animation = 'none'; void sheet.offsetWidth; sheet.style.animation = '';
  burst(cine.pos.clone().setY(0.6), '#ffffff', 16, 3); SFX.good();
  await sleep(1500); if (!alive()) return; // animal gets drawn into the egg

  $('cTotal').textContent = `🎲 TOTAL LUCK x${+c.luck.toFixed(2)}`;

  // the egg grows once per size step
  for (let s = 1; s <= c.size; s++) {
    cine.scale = SIZES[s][2]; shake = 0.15; SFX.lucky();
    burst(cine.pos.clone().setY(0.7 * cine.scale), '#ffd84d', 14, 3);
    $('cMut').innerHTML = `<span class="tag">📏 ${SIZES[s][0]}! x${SIZES[s][1]}</span>`;
    await sleep(550); if (!alive()) return;
  }
  if (!c.size) { $('cMut').innerHTML = '<span class="tag">📏 Normal size</span>'; await sleep(300); if (!alive()) return; }

  cine.shake = 1; // wobble...
  for (let n = 0; n < 6; n++) { sfx(300 + n * 60, 0.06, 'square', 0.04); await sleep(180); if (!alive()) return; }
  cine.shake = 0; egg.open = true; shake = 0.3; // ...and hatch
  const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  burst(cine.pos.clone().setY(0.7 * cine.scale), '#fff6e0', 24, 4); burst(cine.pos.clone().setY(0.7 * cine.scale), RARITY[c.r].c, 20, 4);
  SFX.hit(); SFX.rare();
  const model = animalModel(c.z, c.r, 0.01, c.mut); model.userData.finalScale = SIZES[c.size][2];
  model.position.copy(cine.pos); scene.add(model); cine.model = model;
  mutFx(cine.pos, c.mut);
  const mu = MUTS[c.mut];
  $('cMut').innerHTML += mu[0] ? ` <span class="tag mut" style="--mc:${mu[2] === 'rainbow' ? '#ff5ec4' : mu[2]}">🧬 ${mu[0]} x${mu[1]}</span>` : ' <span class="tag">🧬 No mutation</span>';
  $('cName').textContent = petName(c);
  await sleep(700); if (!alive()) return;

  const t0 = performance.now();
  while (true) { // count up the income
    const k = Math.min(1, (performance.now() - t0) / 600);
    $('cInc').textContent = `$${short(c.inc * k)}/s`;
    if (k >= 1) break;
    await sleep(30); if (!alive()) return;
  }
  SFX.coin();
  const full = S.pets.length + followers.length >= slots();
  $('cKeep').textContent = full ? 'Pen full' : 'Keep → lead to pen';
  $('cKeep').disabled = full; $('cSell').disabled = false;
  $('cSell').textContent = `Sell $${short(c.inc * 10)}`;
}
function endCatch() {
  $('card').hidden = true; pending = null; select = null;
  if (cine?.egg) scene.remove(cine.egg.g);
  if (cine?.victim) scene.remove(cine.victim);
  if (cine?.model) scene.remove(cine.model);
  cine = null; document.body.classList.remove('cine'); hero.userData.play?.('ready');
}
$('cKeep').onclick = () => { if (!pending) return; const c = pending; endCatch(); addFollower(c); SFX.coin(); };
$('cSell').onclick = () => {
  if (!pending) return;
  S.money += pending.inc * 10; msg(`Sold for $${short(pending.inc * 10)}`);
  endCatch(); SFX.coin(); save();
};

// ---- panels ----
let panel = null;
const BOW_RAR = ['Common', 'Common', 'Common', 'Uncommon', 'Uncommon', 'Rare', 'Rare', 'Epic', 'Epic', 'Legendary', 'Mythic', 'Secret'];
const RAR_HEX = { Common: ['#c8d4ec', '#92a2c8', '#60709a'], Uncommon: ['#8cf07a', '#3cc44a', '#1e8a34'], Rare: ['#7cc8ff', '#3a8cf0', '#1e56c0'], Epic: ['#d4a8ff', '#9a5cf0', '#6430c0'],
  Legendary: ['#ffe070', '#ffb02a', '#d8780e'], Mythic: ['#ffa0e4', '#f050c0', '#a82a9a'], Secret: ['#5a5f70', '#2a2d3a', '#0e0f16'] }; // same card colours as the Roblox game
function row(em, title, sub, btn, data) {
  return `<div class="row"><span class="em">${em}</span><div><b>${title}</b><small>${sub}</small></div>${btn ? `<button data-act="${data}">${btn}</button>` : ''}</div>`;
}
function tierRows(list, key, title, sub) { // every tier: owned / buy next / locked
  return list.map((t, i) => {
    const own = i <= S[key], next = i === S[key] + 1;
    return `<div class="row ${own ? 'own' : next ? 'next' : 'locked'}"><span class="em">${i === S[key] ? '⭐' : own ? '✅' : next ? '🛒' : '🔒'}</span>` +
      `<div><b>${title(t, i)}</b><small>${sub(t, i)}</small></div>` +
      (next ? `<button data-act="${key}">$${short(t[1])}</button>` : `<button disabled>${i === S[key] ? 'Equipped' : own ? 'Owned' : 'Locked'}</button>`) + '</div>';
  }).join('');
}
const petRows = () => S.pets.length
  ? S.pets.map((p, i) => [p, i]).sort((a, b) => b[0].inc - a[0].inc).map(([p, i]) =>
      row(icon(p.z, p.r), petName(p), `<span style="color:${RARITY[p.r].c}">${RARITY[p.r].n}</span> · $${short(p.inc)}/s`, `Sell $${short(p.inc * 10)}`, 'sell' + i)).join('')
  : '<p class="empty">No animals yet. Step into the 🏹 shooting zone, aim at an animal and shoot, then lead it into the pen.</p>';
function render() {
  if (panel === 'bows') {
    $('ptitle').innerHTML = `<span class="shopIcon">🏹</span> Bow Shop <span class="cash">$${short(S.money)}</span>`;
    const th = bowThumbs();
    $('pbody').innerHTML = '<div class="cards">' + BOWS.map((b, i) => {
      const rar = BOW_RAR[i], [c1, c2, c3] = RAR_HEX[rar], own = i <= S.bow, eq = i === S.bow, next = i === S.bow + 1;
      const max = [...b[2]].reduce((m, ch) => m * DICE[ch], 1);
      return `<div class="bcard ${eq ? 'eq' : ''} ${i > S.bow + 1 ? 'locked' : ''} ${i >= 7 ? 'rare' : ''}" style="--c1:${c1};--c2:${c2};--c3:${c3}">` +
        `<div class="bname">${b[0]}</div><div class="brar">${rar}</div>` +
        `<div class="bart"><i class="rays"></i>${th ? `<img src="${th[i]}" alt="">` : '<span class="bemoji">🏹</span>'}</div>` +
        `<div class="bwell">${b[2] ? [...b[2]].map(ch => die3d(ch, 'x' + DICE[ch], 'mini')).join('') : '<small>no dice</small>'}</div>` +
        `<div class="bluck">🍀 luck up to x${+max.toFixed(2)}</div>` +
        (eq ? '<button class="equipped" disabled>✔ EQUIPPED</button>' : own ? '<button disabled>OWNED</button>' : next ? `<button data-act="bow">$${short(b[1])}</button>` : `<button disabled>🔒 $${short(b[1])}</button>`) + '</div>';
    }).join('') + '</div>';
    const cards = $('pbody').firstElementChild; cards.scrollLeft = Math.max(0, cards.children[S.bow].offsetLeft - 16);
  } else if (panel === 'dummy') {
    $('ptitle').textContent = '🎯 Dummy Upgrades';
    $('pbody').innerHTML = tierRows(DUMMIES, 'dummy', (d, i) => `Dummy Mk ${i + 1}`, d => `+${short(d[0])} Range per hit`);
  } else if (panel === 'penup') {
    $('ptitle').textContent = '🏡 Pen Upgrades';
    $('pbody').innerHTML = tierRows(PENS, 'pen', (p, i) => `Pen level ${i + 1}`, p => `${p[0]} animal slots`) + `<h3>Your animals ${S.pets.length}/${slots()}</h3>` + petRows();
  } else {
    $('ptitle').textContent = `🏡 Pen ${S.pets.length}/${slots()}`;
    $('pbody').innerHTML = petRows();
  }
}
function openPanel(id) { panel = id; $('panel').classList.toggle('shop', id === 'bows'); render(); $('panel').hidden = false; held = false; joyEnd(); }
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openPanel(b.dataset.open));
$('pclose').onclick = () => { $('panel').hidden = true; panel = null; };
$('panel').onclick = e => { if (e.target === $('panel')) $('pclose').onclick(); }; // tap outside to close
$('pbody').onclick = e => {
  const act = e.target.dataset?.act;
  if (!act) return;
  if (act.startsWith('sell')) {
    const p = S.pets.splice(+act.slice(4), 1)[0];
    if (p) { S.money += p.inc * 10; SFX.coin(); syncPen(); }
  } else {
    const list = { bow: BOWS, dummy: DUMMIES, pen: PENS }[act], next = list[S[act] + 1];
    if (!next) return;
    if (S.money < next[1]) { e.target.textContent = 'Need $' + short(next[1] - S.money); e.target.classList.add('no'); return; }
    S.money -= next[1]; S[act]++; SFX.coin(); SFX.rare();
    if (act === 'bow') equipBow();
    if (act === 'dummy') rebuildDummy();
  }
  save(); render();
};

// ---- loop ----
let last = performance.now();
function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  renderer.render(scene, camera);
  hud(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if (!M) msg('3D models failed to load — using placeholders');
window.__game = { S, P, get mode() { return mode; }, get cine() { return cine; }, startShot, get select() { return select; }, get animals() { return animals; }, get followers() { return followers; }, get shot() { return shot; }, enterRange, leaveRange, update, camera, renderer, scene }; // for testing
