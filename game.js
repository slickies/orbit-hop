// Orbit Hop: tap to flip orbit direction, grab gems, dodge meteors.
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let W, H, R, cx, cy;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx = W / 2; cy = H / 2; R = Math.min(W, H) * 0.32;
}
addEventListener('resize', resize);
resize();

let state, best = +localStorage.getItem('orbitHopBest') || 0;

function reset() {
  state = { mode: 'title', a: -Math.PI / 2, dir: 1, score: 0, gem: Math.PI / 2, meteors: [], spawn: 1, t: 0 };
}
reset();

function angDist(a, b) {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}
console.assert(Math.abs(angDist(0.1, 2 * Math.PI - 0.1) - 0.2) < 1e-9, 'angDist wraps');

function tap(e) {
  e.preventDefault();
  if (state.mode === 'play') state.dir *= -1;
  else if (state.mode === 'over' && state.t > 0.6) { reset(); state.mode = 'play'; }
  else if (state.mode === 'title') state.mode = 'play';
}
cv.addEventListener('pointerdown', tap);
addEventListener('keydown', e => { if (e.code === 'Space') tap(e); });

function update(dt) {
  const s = state;
  s.t += dt;
  if (s.mode !== 'play') return;
  s.a += s.dir * (2.2 + s.score * 0.05) * dt;
  const px = cx + Math.cos(s.a) * R, py = cy + Math.sin(s.a) * R;

  if (angDist(s.a, s.gem) < 0.18) {
    s.score++;
    if (navigator.vibrate) navigator.vibrate(15);
    do { s.gem = Math.random() * 2 * Math.PI; } while (angDist(s.gem, s.a) < 1.2);
  }

  s.spawn -= dt;
  if (s.spawn <= 0) {
    s.spawn = Math.max(0.35, 1.3 - s.score * 0.04);
    const ang = Math.random() * 2 * Math.PI, d = Math.hypot(W, H) / 2 + 20;
    s.meteors.push({ x: cx + Math.cos(ang) * d, y: cy + Math.sin(ang) * d, ang, v: 90 + Math.random() * 60 + s.score * 3, r: 7 + Math.random() * 6 });
  }

  for (const m of s.meteors) {
    m.x -= Math.cos(m.ang) * m.v * dt;
    m.y -= Math.sin(m.ang) * m.v * dt;
    if (Math.hypot(m.x - px, m.y - py) < m.r + 9) {
      s.mode = 'over'; s.t = 0;
      if (navigator.vibrate) navigator.vibrate(200);
      if (s.score > best) { best = s.score; localStorage.setItem('orbitHopBest', best); }
    }
  }
  s.meteors = s.meteors.filter(m => Math.hypot(m.x - cx, m.y - cy) > 14);
}

function text(str, y, size, color = '#fff') {
  ctx.fillStyle = color; ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText(str, cx, y);
}

function draw() {
  const s = state;
  ctx.fillStyle = '#0b0d1a'; ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#2a2f55'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 2 * Math.PI); ctx.fill();

  ctx.fillStyle = '#5ef2c2';
  const gx = cx + Math.cos(s.gem) * R, gy = cy + Math.sin(s.gem) * R, pulse = 7 + Math.sin(s.t * 6) * 1.5;
  ctx.beginPath(); ctx.moveTo(gx, gy - pulse); ctx.lineTo(gx + pulse, gy); ctx.lineTo(gx, gy + pulse); ctx.lineTo(gx - pulse, gy); ctx.fill();

  ctx.fillStyle = '#ff5d73';
  for (const m of s.meteors) { ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 2 * Math.PI); ctx.fill(); }

  ctx.fillStyle = '#8fb8ff';
  ctx.beginPath(); ctx.arc(cx + Math.cos(s.a) * R, cy + Math.sin(s.a) * R, 9, 0, 2 * Math.PI); ctx.fill();

  text(s.score, 70, 48);
  text(`best ${best}`, 100, 16, '#6b7299');
  if (s.mode === 'title') { text('ORBIT HOP', cy - R - 50, 34); text('tap to flip direction', cy + R + 60, 18, '#aab'); text('tap to start', cy + R + 90, 18, '#5ef2c2'); }
  if (s.mode === 'over') { text('GAME OVER', cy - R - 50, 34, '#ff5d73'); text('tap to retry', cy + R + 70, 18, '#aab'); }
}

let last = performance.now();
function loop(now) {
  update(Math.min(0.05, (now - last) / 1000));
  last = now;
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
