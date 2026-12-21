// Arrow Safari: tap animals to shoot and catch them, keep them in your pen for $/s, train Range to reach farther zones.
const $ = id => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');

const RARITY = [
  { n: 'Common', w: 100, m: 1, c: '#c9d1dc' },
  { n: 'Uncommon', w: 45, m: 1.5, c: '#5ee06e' },
  { n: 'Rare', w: 18, m: 2.4, c: '#4da3ff' },
  { n: 'Epic', w: 7, m: 4, c: '#c07bff' },
  { n: 'Legendary', w: 2.5, m: 7, c: '#ffc23d' },
];
// One species per rarity, in RARITY order.
const ZONES = [
  { n: 'Meadow', gate: 0, base: 10, bg: '#3f7a3a', a: [['🐰', 'Bunny'], ['🐄', 'Calf'], ['🐔', 'Hen'], ['🦆', 'Duck'], ['🦄', 'Unicorn']] },
  { n: 'Forest', gate: 25, base: 60, bg: '#2c5a32', a: [['🐿️', 'Squirrel'], ['🦊', 'Fox'], ['🦌', 'Deer'], ['🦉', 'Owl'], ['🐻', 'Bear']] },
  { n: 'Savanna', gate: 150, base: 360, bg: '#9a7d3a', a: [['🦓', 'Zebra'], ['🦒', 'Giraffe'], ['🦏', 'Rhino'], ['🐘', 'Elephant'], ['🦁', 'Lion']] },
  { n: 'Jungle', gate: 900, base: 2200, bg: '#1f6b4a', a: [['🐒', 'Monkey'], ['🦜', 'Parrot'], ['🦥', 'Sloth'], ['🐅', 'Tiger'], ['🦍', 'Gorilla']] },
  { n: 'Arctic', gate: 5000, base: 13000, bg: '#5d86a3', a: [['🐧', 'Penguin'], ['🦭', 'Seal'], ['🦬', 'Bison'], ['🦣', 'Mammoth'], ['🐉', 'Ice Dragon']] },
];
const DICE = { W: 1.25, G: 1.5, D: 2, R: 3, C: 5 };
const BOWS = [['Twig Bow', 0, ''], ['Oak Bow', 500, 'W'], ['Hunter Bow', 950, 'WW'], ['Recurve', 1800, 'GW'], ['Longbow', 3400, 'GG'],
  ['Composite', 6500, 'DG'], ['Elven Bow', 12300, 'DDG'], ['Dragon Bow', 23400, 'RDG'], ['Star Bow', 44500, 'CRD']]; // [name, cost, luck dice]
const DUMMIES = [[2, 0], [5, 250], [12, 1500], [30, 8000], [75, 40000], [190, 200000], [470, 1e6]]; // [Range per hit, cost]
const PENS = [[4, 0], [6, 5000], [8, 25000], [10, 120000], [12, 600000], [14, 3e6]]; // [slots, cost]
const SIZES = [['', 1], ['Big', 1.5], ['Huge', 2.5], ['Giant', 4], ['Titanic', 8]];
const SAVE_KEY = 'arrowSafari';
const DECO = [['🌼', '🌷', '🌱'], ['🌲', '🌳', '🍄'], ['🌵', '🪨', '🌾'], ['🌴', '🌿', '🌺'], ['❄️', '🏔️', '🧊']];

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

function rollCatch(z, r) {
  let luck = 1;
  const rolls = [...BOWS[S.bow][2]].map(ch => {
    const m = DICE[ch], p = Math.random();
    const got = p < 0.3 ? m : p < 0.75 ? 1 + (m - 1) / 2 : 1; // LUCKY 30%, GOOD 45%, else x1
    luck *= got;
    return got;
  });
  const luck01 = S.bow / (BOWS.length - 1);
  let size = 0;
  while (size < SIZES.length - 1 && Math.random() < (0.35 + 0.45 * luck01) * 0.8 ** size) size++;
  return { z, r, size, rolls, inc: ZONES[z].base * RARITY[r].m * SIZES[size][1] * luck };
}
for (let i = 0; i < 200; i++) {
  const c = rollCatch(0, pickRarity());
  console.assert(c.inc >= 10 && c.r >= 0 && c.r < RARITY.length, 'rollCatch bounds');
}

// ---- layout ----
let W, H, fieldTop, bot, bandH, scenery, navH, P = null;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  navH = $('nav').offsetHeight; fieldTop = $('hud').offsetHeight; bot = H - navH - 80;
  if (P) { P.x = Math.min(P.x, W - 20); P.y = Math.min(P.y, H - navH - 12); } else P = { x: W / 2, y: bot + 50, face: 1, walk: 0, moving: false };
  bandH = (bot - fieldTop) / ZONES.length;
  scenery = ZONES.flatMap((_, z) => Array.from({ length: 7 }, (_, i) => ({ e: DECO[z][i % 3], z, i: i % 3,
    x: (i + 0.2 + Math.random() * 0.6) * W / 7, y: bot - (z + 1) * bandH + 24 + Math.random() * (bandH - 34) })));
}
addEventListener('resize', resize);
resize();
const bandY = z => bot - (z + 0.5) * bandH;
const BOW = () => ({ x: P.x + 10 * P.face, y: P.y - 26 }), DUMMY = () => ({ x: W - 44, y: bot + 40 }); // BOW = player's hand
const JOY_R = 46, joyBase = () => ({ x: 80, y: H - navH - 80 });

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
  hit: () => { sfx(160, 0.25, 'square', 0.1, 40); sfx(90, 0.3, 'sine', 0.2, 30); },
  tick: () => sfx(700 + Math.random() * 500, 0.035, 'square', 0.035),
  good: () => sfx(660, 0.15, 'triangle', 0.08, 990),
  lucky: () => [880, 1109, 1319, 1760].forEach((f, i) => sfx(f, 0.2, 'triangle', 0.08, 0, i * 0.06)),
  coin: () => { sfx(988, 0.08, 'square', 0.05); sfx(1319, 0.2, 'square', 0.05, 0, 0.07); },
  crit: () => sfx(520, 0.08, 'square', 0.03, 1040),
  rare: () => [523, 659, 784, 1047, 1319].forEach((f, i) => sfx(f, 0.3, 'sine', 0.07, 0, i * 0.08)),
  x2: () => [440, 660, 880].forEach((f, i) => sfx(f, 0.12, 'square', 0.06, 0, i * 0.07)),
};

// ---- sprites (assets/*.svg; emoji until they load) ----
const IMG = {};
function img(src) {
  if (!IMG[src]) { const i = new Image(); i.onload = () => { i.ok = true; }; i.src = src; IMG[src] = i; }
  return IMG[src].ok ? IMG[src] : null;
}
const animalSrc = (z, r) => `assets/animals/z${z}r${r}.svg`;
ZONES.forEach((Z, z) => Z.a.forEach((_, r) => img(animalSrc(z, r))));
const icon = (z, r) => img(animalSrc(z, r)) ? `<img class="icon" src="${animalSrc(z, r)}" alt="">` : ZONES[z].a[r][0];
const BOW_COLORS = ['#8a5a2b', '#a0522d', '#6b4423', '#7a3b1d', '#5c3a21', '#4a6b8a', '#3f8f5a', '#b03a2e', '#e0b23a'];

// ---- field ----
let animals = [], floats = [], parts = [], arrow = null, spawnT = ZONES.map(() => 0);
let clock = 0, shake = 0, flash = 0, bars = 0, hitStop = 0, caught = null, banner = null, aim = -Math.PI / 2;
let x2 = 0, x2Btn = null, x2T = 12, drag = null, joy = null, dummyHit = 0, wallT = 0, aimedA = null;
const float = (x, y, txt, c = '#fff', big = false) => floats.push({ x, y, txt, c, t: 0, big });
function burst(x, y, c, n = 18, sp = 220) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 7, v = sp * (0.3 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.5 + Math.random() * 0.5, c, s: 2 + Math.random() * 3 });
  }
}

function spawn(z, quiet) {
  const r = pickRarity(), dir = Math.random() < 0.5 ? -1 : 1;
  animals.push({ z, r, x: 30 + Math.random() * (W - 60), dy: (Math.random() - 0.5) * 0.4, y: 0,
    vx: dir * (20 + Math.random() * 25), life: 45 + Math.random() * 75, ph: Math.random() * 6 });
  if (r >= 3 && !quiet) { banner = { txt: `${r === 4 ? '🌟' : '✨'} ${RARITY[r].n} ${ZONES[z].a[r][1]} in ${ZONES[z].n}!`, c: RARITY[r].c, t: 0 }; SFX.rare(); }
}
ZONES.forEach((_, z) => { spawn(z, true); spawn(z, true); });

const pull = () => {
  if (!drag) return null;
  const dx = drag.sx - drag.x, dy = drag.sy - drag.y, len = Math.hypot(dx, dy);
  return len < 25 ? null : { ux: dx / len, uy: dy / len, power: Math.min(1, len / 140) };
};
// First animal along the aim ray (for the aim preview).
function rayHit(ux, uy) {
  const b = BOW();
  for (let d = 30; d < 1400; d += 8) {
    const x = b.x + ux * d, y = b.y + uy * d;
    if (x < 0 || x > W || y < fieldTop) return { x, y, a: null };
    for (const a of animals) if (Math.hypot(a.x - x, a.y - y) < 24) return { x, y, a };
    const dm = DUMMY(); if (Math.hypot(dm.x - x, dm.y - y) < 26) return { x, y, a: null };
  }
  return null;
}

cv.addEventListener('pointerdown', e => {
  const px = e.clientX, py = e.clientY;
  if (x2Btn && Math.hypot(px - x2Btn.x, py - x2Btn.y) < 34) {
    x2 = 10; x2Btn = null; SFX.x2(); burst(px, py, '#ffd84d', 24); float(px, py - 30, 'TRAINING x2!', '#ffd84d', true);
    return;
  }
  const jb = joyBase();
  if (!joy && Math.hypot(px - jb.x, py - jb.y) < 90) { joy = { id: e.pointerId, x: px, y: py }; try { cv.setPointerCapture(e.pointerId); } catch (err) {} return; }
  if (drag || arrow || hitStop > 0 || !$('card').hidden) return;
  drag = { sx: px, sy: py, x: px, y: py, id: e.pointerId };
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  sfx(180, 0.25, 'triangle', 0.04, 120); // bow creak
});
cv.addEventListener('pointermove', e => {
  if (joy && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; }
  if (drag && e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; }
});
function release(e) {
  if (joy && e.pointerId === joy.id) joy = null;
  if (!drag || e.pointerId !== drag.id) return;
  const p = pull(), b = BOW();
  drag = null;
  if (!p) return float(b.x, b.y - 50, 'Drag back to aim!', '#fff');
  const spd = 700 + 900 * p.power;
  arrow = { x: b.x, y: b.y, vx: p.ux * spd, vy: p.uy * spd, trail: [], bullet: !!aimedA };
  aim = Math.atan2(p.uy, p.ux);
  SFX.shoot();
}
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) drag = null; if (joy && e.pointerId === joy.id) joy = null; });

function hitDummy() {
  const d = DUMMY();
  arrow = null;
  const crit = Math.random() < 0.1, gain = DUMMIES[S.dummy][0] * (crit ? 2 : 1) * (x2 > 0 ? 2 : 1);
  S.range += gain; dummyHit = 0.4;
  float(d.x, d.y - 34, crit ? `CRIT +${short(gain)} Range` : `+${short(gain)} Range`, crit ? '#ffd84d' : '#ffb27a', crit);
  burst(d.x, d.y, crit ? '#ffd84d' : '#ffb27a', crit ? 16 : 8, 140);
  crit ? SFX.crit() : sfx(240, 0.08, 'square', 0.06, 120);
  if (navigator.vibrate) navigator.vibrate(15);
}

function hitAnimal(a) {
  arrow = null;
  if (a.z > reach()) {
    sfx(150, 0.15, 'square', 0.06, 90); burst(a.x, a.y, '#999', 8, 120);
    return float(a.x, a.y - 26, `Needs ${short(ZONES[a.z].gate)} Range`, '#ff7a7a');
  }
  animals = animals.filter(x => x !== a);
  caught = rollCatch(a.z, a.r);
  hitStop = 0.35; shake = 0.35; flash = 1;
  burst(a.x, a.y, RARITY[a.r].c, 30, 260); burst(a.x, a.y, '#fff', 12, 140);
  float(a.x, a.y - 30, 'HIT!', '#fff', true);
  SFX.hit();
  if (navigator.vibrate) navigator.vibrate(40);
}

function update(dt) {
  clock += dt;
  S.money += income() * dt;
  const wdt = hitStop > 0 ? 0 : arrow?.bullet ? dt * 0.3 : aimedA ? dt * 0.45 : dt; // bullet time when aiming at an animal, freeze on impact

  if (x2 > 0) x2 -= dt;
  dummyHit = Math.max(0, dummyHit - dt);

  // player movement (joystick); locked zones block the way
  P.moving = false;
  if (joy) {
    const jb = joyBase(); let dx = joy.x - jb.x, dy = joy.y - jb.y; const l = Math.hypot(dx, dy);
    if (l > JOY_R) { dx *= JOY_R / l; dy *= JOY_R / l; }
    if (l > 6) {
      P.moving = true; P.walk += dt * 9;
      P.x += dx / JOY_R * 170 * dt; P.y += dy / JOY_R * 170 * dt;
      if (!drag && Math.abs(dx) > 4) P.face = Math.sign(dx);
    }
  }
  const minY = bot - (reach() + 1) * bandH + 30;
  if (P.y < minY) {
    P.y = minY;
    const nx = ZONES[reach() + 1];
    if (nx && (wallT -= dt) <= 0) { wallT = 1.5; float(P.x, P.y - 70, `🔒 ${nx.n} needs ${short(nx.gate)} Range`, '#ff7a7a'); }
  }
  P.x = Math.max(20, Math.min(W - 20, P.x)); P.y = Math.min(H - navH - 12, P.y);
  const pp = pull(); if (pp && Math.abs(pp.ux) > 0.05) P.face = Math.sign(pp.ux);
  if (!x2Btn && x2 <= 0 && (x2T -= dt) <= 0) { x2T = 12 + Math.random() * 8; const d = DUMMY(); x2Btn = { x: d.x + 6, y: d.y - 64, t: 5 }; }
  if (x2Btn && (x2Btn.t -= dt) <= 0) x2Btn = null;

  ZONES.forEach((_, z) => {
    if ((spawnT[z] -= wdt) > 0) return;
    spawnT[z] = 6 + Math.random() * 4;
    if (animals.filter(a => a.z === z).length < 4) spawn(z);
  });

  for (const a of animals) {
    a.x += a.vx * wdt; a.ph += wdt * 8; a.life -= wdt;
    a.y = bandY(a.z) + a.dy * bandH; // follows its band when the screen resizes
    if (a.x < 24 || a.x > W - 24) { a.vx *= -1; a.x = Math.max(24, Math.min(W - 24, a.x)); }
    if (a.r >= 3 && Math.random() < dt * 5)
      parts.push({ x: a.x + (Math.random() - 0.5) * 30, y: a.y + (Math.random() - 0.5) * 24, vx: 0, vy: -30, life: 0.7, c: RARITY[a.r].c, s: 2 });
  }
  animals = animals.filter(a => a.life > 0);

  const p = pull();
  if (p) aim = Math.atan2(p.uy, p.ux);
  else if (!arrow && !drag) aim += (-Math.PI / 2 - aim) * Math.min(1, dt * 3);
  if (arrow) {
    const n = Math.ceil(Math.hypot(arrow.vx, arrow.vy) * dt / 8); // substeps so fast arrows can't skip animals
    for (let k = 0; k < n && arrow; k++) {
      arrow.x += arrow.vx * dt / n; arrow.y += arrow.vy * dt / n;
      const a = animals.find(a => Math.hypot(a.x - arrow.x, a.y - arrow.y) < 24), dm = DUMMY();
      if (a) hitAnimal(a);
      else if (Math.hypot(dm.x - arrow.x, dm.y - arrow.y) < 26) hitDummy();
    }
    if (arrow) {
      arrow.trail.push({ x: arrow.x, y: arrow.y }); if (arrow.trail.length > 12) arrow.trail.shift();
      if (arrow.x < -30 || arrow.x > W + 30 || arrow.y < fieldTop - 30 || arrow.y > H) { arrow = null; float(P.x, P.y - 70, 'Miss!', '#ccc'); }
    }
  }

  if (hitStop > 0 && (hitStop -= dt) <= 0) showCard(caught);
  shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt * 3);
  bars += ((hitStop > 0 || arrow?.bullet ? 1 : aimedA ? 0.6 : 0) - bars) * Math.min(1, dt * 10);
  if (banner && (banner.t += dt) > 3.5) banner = null;

  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.vx *= 0.98; p.life -= dt; }
  parts = parts.filter(p => p.life > 0);
  for (const f of floats) { f.t += dt; f.y -= 30 * dt; }
  floats = floats.filter(f => f.t < 1.2);
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 36, (Math.random() - 0.5) * shake * 36);
  ctx.fillStyle = '#1b2a1e'; ctx.fillRect(-30, -30, W + 60, H + 60);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const rz = reach();

  ZONES.forEach((Z, z) => {
    const y0 = bot - (z + 1) * bandH, g = ctx.createLinearGradient(0, y0, 0, y0 + bandH);
    g.addColorStop(0, '#ffffff22'); g.addColorStop(1, '#00000044');
    ctx.fillStyle = Z.bg; ctx.fillRect(-30, y0, W + 60, bandH);
    ctx.fillStyle = g; ctx.fillRect(-30, y0, W + 60, bandH);
    ctx.fillStyle = '#0004'; ctx.fillRect(-30, y0, W + 60, 2);
  });
  ctx.font = '20px system-ui'; ctx.globalAlpha = 0.6;
  for (const s of scenery) { const i = img(`assets/deco/z${s.z}d${s.i}.svg`); i ? ctx.drawImage(i, s.x - 16, s.y - 20, 32, 32) : ctx.fillText(s.e, s.x, s.y); }
  ctx.globalAlpha = 1;
  ZONES.forEach((Z, z) => {
    ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fffc';
    ctx.fillText(`${z + 1}. ${Z.n.toUpperCase()}`, 8, bot - (z + 1) * bandH + 13);
    ctx.textAlign = 'center';
  });

  const pl = pull(), ray = pl && rayHit(pl.ux, pl.uy), aimed = aimedA = ray?.a || null;
  ctx.font = '30px system-ui';
  for (const a of animals) {
    const fade = Math.min(1, a.life / 2), hop = Math.abs(Math.sin(a.ph)) * 5;
    ctx.globalAlpha = Math.max(0.2, fade);
    ctx.fillStyle = RARITY[a.r].c + '88';
    ctx.beginPath(); ctx.ellipse(a.x, a.y + 14, 16 - hop, 5, 0, 0, 7); ctx.fill();
    const im = img(animalSrc(a.z, a.r));
    ctx.save(); ctx.translate(a.x, a.y - hop); if ((a.vx > 0) === !im) ctx.scale(-1, 1); // SVGs face right, emoji face left
    if (a.r >= 3) { ctx.shadowColor = RARITY[a.r].c; ctx.shadowBlur = 14 + Math.sin(clock * 6) * 6; }
    if (a === aimed) ctx.scale(1.2, 1.2);
    if (im) { const sz = a.r === 4 ? 56 : 48; ctx.drawImage(im, -sz / 2, 14 - sz * 0.92, sz, sz); } else ctx.fillText(ZONES[a.z].a[a.r][0], 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  ZONES.forEach((Z, z) => {
    if (z <= rz) return;
    const y0 = bot - (z + 1) * bandH;
    ctx.fillStyle = '#000b'; ctx.fillRect(-30, y0, W + 60, bandH);
    ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#fff';
    ctx.fillText(`🔒 ${Z.n} · needs ${short(Z.gate)} Range`, W / 2, y0 + bandH / 2);
  });

  const gg = ctx.createLinearGradient(0, bot, 0, H);
  gg.addColorStop(0, '#6b4f2c'); gg.addColorStop(1, '#2e2113');
  ctx.fillStyle = gg; ctx.fillRect(-30, bot, W + 60, H - bot + 30);
  ctx.fillStyle = '#7fae45'; ctx.fillRect(-30, bot, W + 60, 4);
  const b = BOW(), d = DUMMY();
  if (pl) { // aim preview: dotted line to the first animal in the path
    const end = ray || { x: b.x + pl.ux * 1400, y: b.y + pl.uy * 1400 };
    ctx.save(); ctx.setLineDash([4, 10]); ctx.lineDashOffset = -clock * 40; ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.5 * pl.power})`;
    ctx.beginPath(); ctx.moveTo(b.x + pl.ux * 40, b.y + pl.uy * 40); ctx.lineTo(end.x, end.y); ctx.stroke(); ctx.restore();
    if (aimed) {
      ctx.strokeStyle = aimed.z > reach() ? '#ff5d5d' : RARITY[aimed.r].c; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(aimed.x, aimed.y, 28 + Math.sin(clock * 12) * 3, 0, 7); ctx.stroke();
    }
  }
  ctx.font = '40px system-ui';
  const di = img('assets/dummy.svg');
  ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(Math.sin(clock * 30) * dummyHit * 0.4);
  di ? ctx.drawImage(di, -24, -28, 48, 48) : ctx.fillText('🎯', 0, 0); ctx.restore();
  ctx.font = 'bold 11px system-ui'; ctx.fillStyle = x2 > 0 ? '#ffd84d' : '#fffc';
  ctx.fillText(x2 > 0 ? `x2 RANGE ${Math.ceil(x2)}s` : 'shoot to train', d.x - 6, d.y + 30);

  // player
  const pim = img(`assets/player/${P.moving ? (Math.floor(P.walk) % 2 ? 'walk1' : 'walk2') : 'idle'}.svg`);
  ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(P.x, P.y, 16, 5, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(P.x, P.y); if (P.face < 0) ctx.scale(-1, 1);
  if (pim) ctx.drawImage(pim, -32, -61, 64, 64);
  else { ctx.font = '44px system-ui'; ctx.fillText('🧍', 0, -24 - (P.moving ? Math.abs(Math.sin(P.walk * Math.PI)) * 3 : 0)); }
  ctx.restore();
  drawBow(b, pl ? pl.power : 0, !arrow && hitStop <= 0 && $('card').hidden);

  if (x2Btn) {
    const p = 1 + Math.sin(clock * 10) * 0.08;
    ctx.save(); ctx.translate(x2Btn.x, x2Btn.y); ctx.scale(p, p);
    ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffb800'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#3a2a00'; ctx.font = 'bold 17px system-ui'; ctx.fillText('x2', 0, 1);
    ctx.restore();
    ctx.font = 'bold 10px system-ui'; ctx.fillStyle = '#ffd84d'; ctx.fillText('TAP!', x2Btn.x, x2Btn.y - 34);
  }

  if (arrow) {
    const tr = arrow.trail;
    for (let i = 1; i < tr.length; i++) {
      ctx.strokeStyle = `rgba(255,240,200,${i / tr.length * 0.6})`; ctx.lineWidth = i / tr.length * 6;
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
    ctx.save(); ctx.translate(arrow.x, arrow.y); ctx.rotate(Math.atan2(arrow.vy, arrow.vx));
    ctx.shadowColor = '#fff'; ctx.shadowBlur = 10; drawArrow(); ctx.restore();
  }

  for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  for (const f of floats) {
    ctx.globalAlpha = 1 - f.t / 1.2; ctx.font = `bold ${f.big ? 20 : 14}px system-ui`;
    ctx.lineWidth = 3; ctx.strokeStyle = '#0008'; ctx.strokeText(f.txt, f.x, f.y);
    ctx.fillStyle = f.c; ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (bars > 0.01) {
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    v.addColorStop(0, '#0000'); v.addColorStop(1, `rgba(0,0,0,${0.6 * bars})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#000'; ctx.fillRect(0, fieldTop, W, 26 * bars); ctx.fillRect(0, bot - 26 * bars, W, 26 * bars);
  }
  const jb = joyBase(); let kx = 0, ky = 0;
  if (joy) { kx = joy.x - jb.x; ky = joy.y - jb.y; const l = Math.hypot(kx, ky); if (l > JOY_R) { kx *= JOY_R / l; ky *= JOY_R / l; } }
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(jb.x, jb.y, JOY_R + 10, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = joy ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.arc(jb.x + kx, jb.y + ky, 22, 0, 7); ctx.fill();

  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.45})`; ctx.fillRect(0, 0, W, H); }

  if (banner) {
    const k = Math.min(1, banner.t * 4, (3.5 - banner.t) * 4), y = fieldTop + 30 * k - 6;
    ctx.globalAlpha = k; ctx.font = 'bold 15px system-ui';
    const w = ctx.measureText(banner.txt).width + 28;
    ctx.fillStyle = '#000c'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W / 2 - w / 2, y - 16, w, 32, 16) : ctx.rect(W / 2 - w / 2, y - 16, w, 32); ctx.fill();
    ctx.strokeStyle = banner.c; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = banner.c; ctx.fillText(banner.txt, W / 2, y + 1);
    ctx.globalAlpha = 1;
  }
}

function drawArrow(x = 0) {
  ctx.strokeStyle = '#f3e2c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 34, 0); ctx.lineTo(x, 0); ctx.stroke();
  ctx.fillStyle = '#e33'; ctx.fillRect(x - 36, -4, 8, 3); ctx.fillRect(x - 36, 1, 8, 3);
  ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(x + 8, 0); ctx.lineTo(x - 3, -5); ctx.lineTo(x - 3, 5); ctx.fill();
}

// Bow drawn in code so the string can stretch; it points along +x before rotation.
function drawBow(b, power, loaded) {
  const tip = 30 * Math.sin(1.25), tx = -10 + 30 * Math.cos(1.25), nock = tx - power * 34;
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(aim); ctx.scale(0.7, 0.7);
  ctx.strokeStyle = '#eee'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(tx, -tip); ctx.lineTo(nock, 0); ctx.lineTo(tx, tip); ctx.stroke();
  if (loaded) drawArrow(nock + 34);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1d1a16'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(-10, 0, 30, -1.25, 1.25); ctx.stroke();
  ctx.strokeStyle = BOW_COLORS[S.bow] || BOW_COLORS[0]; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-10, 0, 30, -1.25, 1.25); ctx.stroke();
  ctx.fillStyle = '#2b1d10'; ctx.fillRect(16, -7, 7, 14);
  ctx.restore();
}

// ---- HUD ----
function hud() {
  $('money').textContent = '$' + short(S.money);
  $('income').textContent = `+$${short(income())}/s`;
  $('range').textContent = short(S.range);
  const rz = reach(), nx = ZONES[rz + 1];
  $('bar').style.width = nx ? (100 * (S.range - ZONES[rz].gate) / (nx.gate - ZONES[rz].gate)) + '%' : '100%';
  $('next').textContent = nx ? `${nx.n} at ${short(nx.gate)}` : 'All zones unlocked';
  $('penCount').textContent = `${S.pets.length}/${slots()}`;
}

// ---- catch card ----
let pending = null, rolling = 0;
const petName = p => `${SIZES[p.size][0]} ${ZONES[p.z].a[p.r][1]}`.trim();
function showCard(c) {
  pending = c;
  const id = ++rolling, card = $('card'), sheet = card.firstElementChild, dice = $('cDice'), letters = BOWS[S.bow][2];
  $('cEm').innerHTML = icon(c.z, c.r);
  $('cName').textContent = petName(c);
  $('cRar').textContent = RARITY[c.r].n; $('cRar').style.color = RARITY[c.r].c;
  card.style.setProperty('--rc', RARITY[c.r].c);
  card.classList.toggle('rare', c.r >= 2 || c.size >= 2);
  $('cInc').textContent = '$?/s';
  $('cKeep').disabled = $('cSell').disabled = true;
  $('cKeep').textContent = 'Keep'; $('cSell').textContent = 'Sell';
  dice.innerHTML = c.rolls.map(() => '<span class="die">🎲</span>').join('');
  card.hidden = false;
  sheet.style.animation = 'none'; void sheet.offsetWidth; sheet.style.animation = '';

  let i = 0;
  const step = () => {
    if (id !== rolling) return;
    if (i >= c.rolls.length) return reveal();
    const el = dice.children[i];
    let n = 0;
    const spin = setInterval(() => {
      if (id !== rolling) return clearInterval(spin);
      el.textContent = 'x' + (1 + Math.floor(Math.random() * 40) / 10); SFX.tick();
      if (++n < 7) return;
      clearInterval(spin);
      const m = c.rolls[i], lucky = m === DICE[letters[i]], good = !lucky && m > 1;
      el.textContent = `x${+m.toFixed(3)}`;
      el.className = 'die ' + (lucky ? 'lucky' : good ? 'good' : 'dull');
      el.dataset.tag = lucky ? 'LUCKY!' : good ? 'GOOD' : '';
      lucky ? SFX.lucky() : good ? SFX.good() : SFX.tick();
      i++; setTimeout(step, 220);
    }, 55);
  };
  const reveal = () => {
    const t0 = performance.now();
    const up = now => {
      if (id !== rolling) return;
      const k = Math.min(1, (now - t0) / 600);
      $('cInc').textContent = `$${short(c.inc * k)}/s`;
      if (k < 1) return requestAnimationFrame(up);
      c.r >= 3 || c.size >= 3 ? SFX.rare() : SFX.coin();
      const full = S.pets.length >= slots();
      $('cKeep').textContent = full ? 'Pen full' : 'Keep';
      $('cKeep').disabled = full; $('cSell').disabled = false;
      $('cSell').textContent = `Sell $${short(c.inc * 10)}`;
    };
    requestAnimationFrame(up);
  };
  step();
}
$('cKeep').onclick = () => {
  S.pets.push({ z: pending.z, r: pending.r, size: pending.size, inc: pending.inc });
  $('card').hidden = true; SFX.coin(); float(W / 2, bot - 20, `+$${short(pending.inc)}/s`, '#b9e8a0', true); save();
};
$('cSell').onclick = () => {
  S.money += pending.inc * 10;
  $('card').hidden = true; SFX.coin(); burst(W / 2, fieldTop + 10, '#ffd84d', 24); float(W / 2, fieldTop + 30, `+$${short(pending.inc * 10)}`, '#ffd84d', true); save();
};

// ---- panels ----
let panel = null;
function row(em, title, sub, btn, data) {
  return `<div class="row"><span class="em">${em}</span><div><b>${title}</b><small>${sub}</small></div>${btn ? `<button data-act="${data}">${btn}</button>` : ''}</div>`;
}
function render() {
  if (panel === 'shop') {
    $('ptitle').textContent = '🛒 Shop';
    const nb = BOWS[S.bow + 1], nd = DUMMIES[S.dummy + 1], np = PENS[S.pen + 1];
    const dice = s => s ? [...s].map(c => `🎲x${DICE[c]}`).join(' ') : 'no luck dice';
    $('pbody').innerHTML =
      row('🏹', `Bow: ${BOWS[S.bow][0]}`, nb ? `Next: ${nb[0]} (${dice(nb[2])})` : dice(BOWS[S.bow][2]), nb && `$${short(nb[1])}`, 'bow') +
      row('🎯', `Dummy: +${DUMMIES[S.dummy][0]} Range/hit`, nd ? `Next: +${nd[0]} Range/hit` : 'Maxed', nd && `$${short(nd[1])}`, 'dummy') +
      row('🏡', `Pen: ${slots()} slots`, np ? `Next: ${np[0]} slots` : 'Maxed', np && `$${short(np[1])}`, 'pen');
  } else {
    $('ptitle').textContent = `🏡 Pen ${S.pets.length}/${slots()}`;
    $('pbody').innerHTML = S.pets.length
      ? S.pets.map((p, i) => [p, i]).sort((a, b) => b[0].inc - a[0].inc).map(([p, i]) =>
          row(icon(p.z, p.r), petName(p), `<span style="color:${RARITY[p.r].c}">${RARITY[p.r].n}</span> · $${short(p.inc)}/s`, `Sell $${short(p.inc * 10)}`, 'sell' + i)).join('')
      : '<p>No animals yet. Tap an animal on the field to shoot it.</p>';
  }
}
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { panel = b.dataset.open; render(); $('panel').hidden = false; });
$('pclose').onclick = () => { $('panel').hidden = true; panel = null; };
$('pbody').onclick = e => {
  const act = e.target.dataset?.act;
  if (!act) return;
  if (act.startsWith('sell')) {
    const p = S.pets.splice(+act.slice(4), 1)[0];
    if (p) S.money += p.inc * 10;
  } else {
    const list = { bow: BOWS, dummy: DUMMIES, pen: PENS }[act], next = list[S[act] + 1];
    const cost = next[1];
    if (S.money < cost) { e.target.textContent = 'Need $' + short(cost - S.money); return; }
    S.money -= cost; S[act]++;
  }
  save(); render();
};

// ---- loop ----
let last = performance.now();
function loop(now) {
  update(Math.max(0, Math.min(0.05, (now - last) / 1000)));
  last = now;
  draw(); hud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
