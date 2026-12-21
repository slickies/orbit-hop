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
let W, H, fieldTop, bot, bandH;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fieldTop = $('hud').offsetHeight; bot = H - $('nav').offsetHeight - 80;
  bandH = (bot - fieldTop) / ZONES.length;
}
addEventListener('resize', resize);
resize();
const bandY = z => bot - (z + 0.5) * bandH;
const BOW = () => ({ x: W / 2, y: bot + 42 }), DUMMY = () => ({ x: 44, y: bot + 42 });

// ---- field ----
let animals = [], floats = [], arrow = null, trainT = 0.6, spawnT = ZONES.map(() => 0);
const float = (x, y, txt, c = '#fff') => floats.push({ x, y, txt, c, t: 0 });

function spawn(z) {
  const r = pickRarity(), dir = Math.random() < 0.5 ? -1 : 1;
  animals.push({ z, r, x: 30 + Math.random() * (W - 60), y: bandY(z) + (Math.random() - 0.5) * bandH * 0.4,
    vx: dir * (20 + Math.random() * 25), life: 45 + Math.random() * 75, ph: Math.random() * 6 });
}
ZONES.forEach((_, z) => { spawn(z); spawn(z); });

cv.addEventListener('pointerdown', e => {
  if (arrow) return;
  let best = null, bd = 36;
  for (const a of animals) { const d = Math.hypot(a.x - e.clientX, a.y - e.clientY); if (d < bd) { bd = d; best = a; } }
  if (!best) return;
  if (best.z > reach()) return float(best.x, best.y - 24, `Needs ${short(ZONES[best.z].gate)} Range`, '#ff7a7a');
  arrow = { a: best, t: 0 };
});

function update(dt) {
  S.money += income() * dt;

  if ((trainT -= dt) <= 0) {
    trainT = 0.6;
    const crit = Math.random() < 0.1, gain = DUMMIES[S.dummy][0] * (crit ? 2 : 1);
    S.range += gain;
    const d = DUMMY();
    float(d.x + 10, d.y - 26, crit ? `CRIT +${short(gain)}` : `+${short(gain)}`, crit ? '#ffd84d' : '#ffb27a');
  }

  ZONES.forEach((_, z) => {
    if ((spawnT[z] -= dt) > 0) return;
    spawnT[z] = 6 + Math.random() * 4;
    if (animals.filter(a => a.z === z).length < 4) spawn(z);
  });

  for (const a of animals) {
    a.x += a.vx * dt; a.ph += dt * 8; a.life -= dt;
    if (a.x < 24 || a.x > W - 24) { a.vx *= -1; a.x = Math.max(24, Math.min(W - 24, a.x)); }
  }
  animals = animals.filter(a => a.life > 0 || a === arrow?.a);

  if (arrow && (arrow.t += dt / 0.3) >= 1) {
    const a = arrow.a;
    animals = animals.filter(x => x !== a);
    arrow = null;
    if (navigator.vibrate) navigator.vibrate(30);
    showCard(rollCatch(a.z, a.r));
  }

  for (const f of floats) { f.t += dt; f.y -= 30 * dt; }
  floats = floats.filter(f => f.t < 1.2);
}

function draw() {
  ctx.fillStyle = '#1b2a1e'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const rz = reach();

  ZONES.forEach((Z, z) => {
    const y0 = bot - (z + 1) * bandH;
    ctx.fillStyle = Z.bg; ctx.fillRect(0, y0, W, bandH);
    ctx.fillStyle = '#0003'; ctx.fillRect(0, y0, W, 1);
    ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fffa';
    ctx.fillText(`${z + 1}. ${Z.n}`, 8, y0 + 12);
    ctx.textAlign = 'center';
  });

  ctx.font = '30px system-ui';
  for (const a of animals) {
    const fade = Math.min(1, a.life / 2), hop = Math.abs(Math.sin(a.ph)) * 5;
    ctx.globalAlpha = Math.max(0.2, fade);
    ctx.fillStyle = RARITY[a.r].c + '88';
    ctx.beginPath(); ctx.ellipse(a.x, a.y + 14, 16, 5, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(a.x, a.y - hop); if (a.vx > 0) ctx.scale(-1, 1);
    ctx.fillText(ZONES[a.z].a[a.r][0], 0, 0); ctx.restore();
  }
  ctx.globalAlpha = 1;

  ZONES.forEach((Z, z) => {
    if (z <= rz) return;
    const y0 = bot - (z + 1) * bandH;
    ctx.fillStyle = '#000a'; ctx.fillRect(0, y0, W, bandH);
    ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#fff';
    ctx.fillText(`🔒 ${Z.n} · needs ${short(Z.gate)} Range`, W / 2, y0 + bandH / 2);
  });

  ctx.fillStyle = '#5b4426'; ctx.fillRect(0, bot, W, H - bot);
  const b = BOW(), d = DUMMY();
  ctx.font = '40px system-ui'; ctx.fillText('🏹', b.x, b.y); ctx.fillText('🎯', d.x, d.y);
  ctx.font = '11px system-ui'; ctx.fillStyle = '#fffc'; ctx.fillText('training', d.x, d.y + 28);

  if (arrow) {
    const t = arrow.t, x = b.x + (arrow.a.x - b.x) * t, y = b.y + (arrow.a.y - b.y) * t;
    const ang = Math.atan2(arrow.a.y - b.y, arrow.a.x - b.x);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = '#f3e2c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(0, 0); ctx.stroke();
    ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-3, -5); ctx.lineTo(-3, 5); ctx.fill();
    ctx.restore();
  }

  ctx.font = 'bold 15px system-ui';
  for (const f of floats) { ctx.globalAlpha = 1 - f.t / 1.2; ctx.fillStyle = f.c; ctx.fillText(f.txt, f.x, f.y); }
  ctx.globalAlpha = 1;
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
let pending = null;
const petName = p => `${SIZES[p.size][0]} ${ZONES[p.z].a[p.r][1]}`.trim();
function showCard(c) {
  pending = c;
  $('cEm').textContent = ZONES[c.z].a[c.r][0];
  $('cName').textContent = petName(c);
  $('cRar').textContent = RARITY[c.r].n; $('cRar').style.color = RARITY[c.r].c;
  $('cDice').textContent = c.rolls.length ? '🎲 ' + c.rolls.map(m => `x${+m.toFixed(3)}`).join('  ') : '';
  $('cInc').textContent = `$${short(c.inc)}/s`;
  const full = S.pets.length >= slots();
  $('cKeep').textContent = full ? 'Pen full' : 'Keep';
  $('cKeep').disabled = full;
  $('cSell').textContent = `Sell $${short(c.inc * 10)}`;
  $('card').hidden = false;
}
$('cKeep').onclick = () => { S.pets.push({ z: pending.z, r: pending.r, size: pending.size, inc: pending.inc }); $('card').hidden = true; save(); };
$('cSell').onclick = () => { S.money += pending.inc * 10; $('card').hidden = true; save(); };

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
          row(ZONES[p.z].a[p.r][0], petName(p), `<span style="color:${RARITY[p.r].c}">${RARITY[p.r].n}</span> · $${short(p.inc)}/s`, `Sell $${short(p.inc * 10)}`, 'sell' + i)).join('')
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
  update(Math.min(0.05, (now - last) / 1000));
  last = now;
  draw(); hud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
