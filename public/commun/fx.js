// Effets : obus, gerbes et explosions sur un seul canvas, plus les sons synthétisés.
const cv = document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'fx' })), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let W, H, parts = [], shells = [], last = 0, running = false;
function size() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', size); size();
function tick(t) {
  const dt = Math.min((t - last) / 1000, 0.04); last = t;
  g.clearRect(0, 0, W, H);
  shells = shells.filter(s => {
    const k = (t - s.t0) / s.ms; if (k >= 1) return false;
    if (k < 0) return true;
    const x = s.x0 + (s.x1 - s.x0) * k, y = s.y0 + (s.y1 - s.y0) * k, h = Math.sin(k * Math.PI);
    g.fillStyle = '#0004'; g.beginPath(); g.arc(x, y, s.r, 0, 7); g.fill();
    g.fillStyle = '#16303b'; g.beginPath(); g.arc(x, y - h * 70, s.r * (1 + h * 0.9), 0, 7); g.fill();
    g.fillStyle = '#fff9'; g.beginPath(); g.arc(x - s.r * 0.3, y - h * 70 - s.r * 0.4, s.r * 0.35, 0, 7); g.fill();
    return true;
  });
  parts = parts.filter(p => {
    p.age += dt; if (p.age >= p.life) return false;
    if (p.age < 0) return true;
    const k = p.age / p.life;
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    g.globalAlpha = 1 - k * k; 
    g.beginPath(); g.arc(p.x, p.y, Math.max(0.1, p.r + p.grow * k), 0, 7);
    if (p.ring) { g.lineWidth = 3 * (1 - k); g.strokeStyle = p.color; g.stroke(); } else { g.fillStyle = p.color; g.fill(); }
    return true;
  });
  g.globalAlpha = 1;
  running = shells.length + parts.length > 0;
  if (running) requestAnimationFrame(tick);
}
function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
const pick = a => a[Math.floor(Math.random() * a.length)];
function burst(n, x, y, u, o) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = u * (o.v0 + Math.random() * o.v);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - u * (o.up || 0), grav: u * (o.grav || 0), r: u * o.r * (0.5 + Math.random()), grow: u * (o.grow || 0), life: o.life * (0.6 + Math.random() * 0.6), age: -(o.wait || 0) * Math.random(), color: pick(o.colors) });
  }
}
export function shoot(x0, y0, x1, y1, u) {
  const ms = calm.matches ? 60 : 380;
  if (!calm.matches) { shells.push({ x0, y0, x1, y1, r: Math.max(3, u * 0.16), t0: performance.now(), ms }); wake(); }
  return new Promise(ok => setTimeout(ok, ms)); // pas rAF : doit aboutir même onglet caché
}
export function splash(x, y, u) {
  if (calm.matches) return;
  parts.push({ x, y, vx: 0, vy: 0, grav: 0, r: u * 0.1, grow: u * 0.8, life: 0.55, age: 0, color: '#fff', ring: 1 });
  burst(16, x, y, u, { v0: 0.4, v: 1.8, up: 3.6, grav: 11, r: 0.09, life: 0.6, colors: ['#fff', '#d5f3f0', '#fff3d6'] }); wake();
}
export function boom(x, y, u, big) {
  if (calm.matches) return;
  parts.push({ x, y, vx: 0, vy: 0, grav: 0, r: u * 0.2, grow: u * (big ? 2.6 : 1.3), life: 0.4, age: 0, color: '#fff3d6', ring: 1 });
  burst(big ? 14 : 8, x, y, u, { v0: 0.1, v: 0.7, up: 0.8, r: 0.24, grow: 0.4, life: 0.9, wait: 0.15, colors: ['#46616d', '#24404c', '#6d8791'] });
  burst(big ? 34 : 18, x, y, u, { v0: 0.8, v: big ? 5 : 3.4, up: 0.6, grav: 4, r: 0.13, grow: -0.08, life: 0.55, colors: ['#ffd15c', '#ff8a3c', '#e8452c', '#fff3d6'] }); wake();
}

let ac, master, muted = false;
export const setMuted = m => { muted = m; };
export function unlock() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination); }
    if (ac.state !== 'running') ac.resume();
  } catch { /* pas de son */ }
}
function noise(dur, f0, f1, vol) {
  const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime;
  s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.value = vol; s.connect(f).connect(v).connect(master); s.start();
}
function tone(f0, f1, dur, vol, type = 'sine', wait = 0) {
  const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + 0.01); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(v).connect(master); o.start(t); o.stop(t + dur);
}
const SOUNDS = {
  fire: () => { noise(0.15, 1800, 300, 0.5); tone(900, 420, 0.36, 0.08); },
  splash: () => noise(0.45, 2600, 500, 0.5),
  hit: () => { noise(0.5, 1400, 80, 1.3); tone(140, 40, 0.4, 0.9); },
  sunk: () => { noise(1, 1600, 50, 1.6); tone(110, 28, 0.9, 1); tone(300, 90, 0.8, 0.12, 'triangle', 0.2); },
  turn: () => { tone(620, 620, 0.09, 0.2); tone(830, 830, 0.12, 0.2, 'sine', 0.09); },
  tap: () => tone(500, 380, 0.06, 0.2),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 0.3, 'triangle', i * 0.13)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.4, 0.25, 'triangle', i * 0.2)),
};
export function play(name) { if (!muted && ac?.state === 'running') try { SOUNDS[name](); } catch { /* rien */ } }
