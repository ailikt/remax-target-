/* RE/MAX Target – "Burada kimse yalnız yürümez" recruiting film
   Deterministik kare çizici: render(t) verilen saniyedeki kareyi çizer. 1080x1920 (9:16) */
'use strict';
const W = 1080, H = 1920;
const cv = document.getElementById('c');
const X = cv.getContext('2d');

const C = {
  deep: '#040B1E', navy: '#0A1A3F', navy2: '#0E2352', ink: '#0B1736', blue: '#0047BB', blue2: '#1F6BFF',
  sky: '#6E9BF2', red: '#DC1C2E', red2: '#FF4256', white: '#FFFFFF', paper: '#F5F7FB', gray: '#8592B0', gold: '#E8C36A',
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const P = (t, a, b) => clamp((t - a) / (b - a));
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eio2 = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const eo = t => 1 - Math.pow(1 - t, 3);
const eoE = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
const eback = t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const SC = {}; TL.scenes.forEach(s => SC[s.id] = s);
const L = (id, i) => SC[id].lines[i];
const font = (sz, wt = 700) => `${wt} ${sz}px IDisp`;
const LOGO_T = L('s8', 2).start;

/* ---------- metin ---------- */
// lines: string | [[text,color],...]
function revealLines(g, lines, o) {
  const { x = W / 2, y, size = 88, weight = 700, color = '#fff', t, t0, stagger = .16, dur = 1.0, lh = 1.14, align = 'center', track = 0, out = null, weights = null, sizes = null } = o;
  let yy = y;
  lines.forEach((ln, i) => {
    const sz = sizes ? sizes[i] : size, wt = weights ? weights[i] : weight;
    if (i > 0) yy += (sizes ? (sizes[i - 1] * .5 + sz * .62) : size) * lh;
    const st = Array.isArray(t0) ? t0[i] : t0 + i * stagger;
    let p = eoE(P(t, st, st + dur));
    if (out) p *= 1 - eio(P(t, out, out + .5));
    if (p <= 0.001) return;
    g.save();
    g.font = font(sz, wt); g.textBaseline = 'alphabetic';
    const tr = track + (1 - p) * sz * .10;
    g.letterSpacing = tr + 'px';
    const segs = Array.isArray(ln) ? ln : [[ln, typeof color === 'function' ? color(i) : color]];
    let total = 0; segs.forEach(s => total += g.measureText(s[0]).width);
    total -= tr;
    let sx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    g.beginPath(); g.rect(0, yy - sz * 1.0, W, sz * 1.32); g.clip();
    g.globalAlpha *= clamp(p * 1.3);
    const dy = (1 - p) * sz * 1.05;
    segs.forEach(s => { g.fillStyle = s[1]; g.textAlign = 'left'; g.fillText(s[0], sx, yy + dy); sx += g.measureText(s[0]).width; });
    g.restore();
  });
}
function txt(g, s, x, y, sz, wt, col, align = 'center', track = 0, alpha = 1) {
  g.save(); g.font = font(sz, wt); g.fillStyle = col; g.textAlign = align; g.letterSpacing = track + 'px'; g.globalAlpha *= alpha;
  g.fillText(s, x + (align === 'center' ? track / 2 : 0), y); g.restore();
}

/* ---------- figürler ---------- */
function limb(g, ax, ay, bx, by, cx, cy, w) { g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(bx, by, cx, cy); g.stroke(); }
// Ayakta figür (önden/arkadan siluet). y = ayak hizası
function person(g, o) {
  const { x, y, h, color = C.ink, phase = null, armL = 0, armR = 0, clap = null, hair = 'short', hairColor = null, alpha = 1, build = 1, skirt = false } = o;
  if (alpha <= 0) return;
  const r = h * .062;
  let bob = 0, sw = 0;
  if (phase !== null) { bob = Math.abs(Math.sin(phase)) * h * .012; sw = Math.sin(phase); }
  const headY = y - h + r - bob, shY = y - h * .835 - bob, hipY = y - h * .48 - bob * .6;
  const shW = h * .112 * build, hipW = h * .080 * build, lw = h * .056 * build;
  g.save(); g.globalAlpha *= alpha;
  g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  // bacaklar
  const legW = lw * 1.42;
  [[-1, sw], [1, -sw]].forEach(([s, k]) => {
    const fx = x + s * hipW * .62 + k * h * .006, fy = y - Math.max(0, k) * h * .035;
    limb(g, x + s * hipW * .52, hipY - lw * .5, x + s * hipW * .62 + k * h * .01, (hipY + fy) / 2 + Math.max(0, k) * h * .01, fx, fy - legW * .4, legW);
  });
  if (skirt) { g.beginPath(); g.moveTo(x - hipW - lw * .4, hipY - lw); g.lineTo(x + hipW + lw * .4, hipY - lw); g.lineTo(x + hipW * 1.5, hipY + h * .16); g.lineTo(x - hipW * 1.5, hipY + h * .16); g.closePath(); g.fill(); }
  // gövde
  g.beginPath();
  g.moveTo(x - shW, shY + lw * .5);
  g.quadraticCurveTo(x - shW, shY - lw * .35, x - shW + lw * .8, shY - lw * .4);
  g.lineTo(x + shW - lw * .8, shY - lw * .4);
  g.quadraticCurveTo(x + shW, shY - lw * .35, x + shW, shY + lw * .5);
  g.quadraticCurveTo(x + shW * .92, (shY + hipY) / 2, x + hipW + lw * .45, hipY + lw * .3);
  g.lineTo(x - hipW - lw * .45, hipY + lw * .3);
  g.quadraticCurveTo(x - shW * .92, (shY + hipY) / 2, x - shW, shY + lw * .5);
  g.closePath(); g.fill();
  g.fillRect(x - r * .5, headY + r * .5, r * 1.0, shY - headY);
  // kollar
  const arm = (s, a) => {
    const sx = x + s * (shW - lw * .55), sy = shY + lw * .45;
    let hx, hy, ex, ey;
    if (clap !== null) {
      const c = Math.sin(clap) * .5 + .5;
      hx = x + s * h * (.02 + .05 * c); hy = shY + h * .06; ex = x + s * (shW + h * .06); ey = shY + h * .2;
    } else {
      const swing = phase !== null ? s * sw * h * .025 : 0;
      const dx = s * (shW + h * .012), dy = h * .34;
      const ux = s * (shW + h * .13), uy = -h * .30;
      hx = x + lerp(dx, ux, a); hy = sy + lerp(dy + swing, uy, a);
      ex = x + s * (shW + h * .022 + Math.sin(a * Math.PI) * h * .09); ey = sy + lerp(h * .17, -h * .10, a);
    }
    limb(g, sx, sy, ex, ey, hx, hy, lw);
    g.beginPath(); g.arc(hx, hy, lw * .62, 0, 7); g.fill();
  };
  arm(-1, armL); arm(1, armR);
  // baş
  g.beginPath(); g.arc(x, headY, r, 0, 7); g.fill();
  if (hair === 'long') { g.beginPath(); g.ellipse(x, headY + r * .5, r * 1.12, r * 1.65, 0, 0, 7); g.fill(); }
  if (hair === 'bun') { g.beginPath(); g.arc(x, headY - r * .95, r * .5, 0, 7); g.fill(); }
  if (hairColor) { g.fillStyle = hairColor; g.beginPath(); g.arc(x, headY, r * 1.0, Math.PI * .85, Math.PI * 2.15); g.fill(); }
  g.restore();
}
// Işık kenarlı figür (rim light)
function personLit(g, o, rim, rimA = .6, off = 3) {
  if (rimA > 0) {
    g.save(); g.globalAlpha *= rimA;
    person(g, { ...o, color: rim, x: o.x - off }); person(g, { ...o, color: rim, x: o.x + off }); person(g, { ...o, color: rim, y: o.y - off });
    g.restore();
  }
  person(g, o);
}
// Yandan, oturan figür
function seated(g, o) {
  const { x, y, h, color = C.ink, facing = 1, gest = 0, nod = 0, hair = 'short' } = o;
  const f = facing, r = h * .07, lw = h * .065;
  const hipX = x, hipY = y - h * .27, shX = x + f * h * .03, shY = hipY - h * .30;
  g.save(); g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  // sandalye
  g.save(); g.globalAlpha *= .55; g.lineWidth = h * .022;
  g.beginPath(); g.moveTo(hipX - f * h * .12, hipY - h * .30); g.lineTo(hipX - f * h * .1, hipY + h * .03); g.lineTo(hipX + f * h * .14, hipY + h * .03);
  g.moveTo(hipX - f * h * .02, hipY + h * .03); g.lineTo(hipX - f * h * .02, y); g.stroke(); g.restore();
  // bacak
  limb(g, hipX, hipY, hipX + f * h * .2, hipY, hipX + f * h * .22, hipY + h * .02, lw * 1.2);
  limb(g, hipX + f * h * .22, hipY, hipX + f * h * .23, hipY + h * .12, hipX + f * h * .22, y - lw * .4, lw * 1.05);
  // gövde
  g.lineWidth = h * .17; g.beginPath(); g.moveTo(hipX, hipY - h * .05); g.lineTo(shX, shY + h * .05); g.stroke();
  // kol (masaya)
  const hx = shX + f * h * (.27 + .03 * Math.sin(gest)), hy = shY + h * (.17 - .05 * Math.max(0, Math.sin(gest * 1.3)));
  limb(g, shX, shY, shX + f * h * .08, shY + h * .2, hx, hy, lw);
  // baş
  const hxh = shX + f * h * .03, hyh = shY - h * .1 + Math.sin(nod) * h * .006;
  g.beginPath(); g.arc(hxh, hyh, r, 0, 7); g.fill();
  if (hair === 'long') { g.beginPath(); g.ellipse(hxh - f * r * .35, hyh + r * .55, r * .9, r * 1.5, 0, 0, 7); g.fill(); }
  g.restore();
}
// Büst (önden)
function bust(g, x, y, w, color, head = color) {
  g.save(); g.fillStyle = color;
  g.beginPath(); g.moveTo(x - w * .5, y); g.bezierCurveTo(x - w * .5, y - w * .42, x - w * .36, y - w * .52, x, y - w * .52); g.bezierCurveTo(x + w * .36, y - w * .52, x + w * .5, y - w * .42, x + w * .5, y); g.closePath(); g.fill();
  g.fillRect(x - w * .07, y - w * .7, w * .14, w * .25);
  g.fillStyle = head; g.beginPath(); g.ellipse(x, y - w * .78, w * .17, w * .205, 0, 0, 7); g.fill();
  g.restore();
}
// Üstten görünüm kişi
function topPerson(g, x, y, s, ang, shirt, hairC, armsOut = 0) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = 'rgba(10,26,63,.10)'; g.beginPath(); g.ellipse(6, 10, s * 1.05, s * .62, 0, 0, 7); g.fill();
  g.fillStyle = shirt; g.strokeStyle = shirt; g.lineCap = 'round'; g.lineWidth = s * .34;
  g.beginPath(); g.moveTo(-s * .72, 0); g.lineTo(-s * .78, -s * (.55 + armsOut)); g.moveTo(s * .72, 0); g.lineTo(s * .78, -s * (.55 + armsOut * .6)); g.stroke();
  g.beginPath(); g.ellipse(0, 0, s, s * .48, 0, 0, 7); g.fill();
  g.fillStyle = hairC; g.beginPath(); g.arc(0, s * .05, s * .42, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(-s * .12, -s * .06, s * .16, 0, 7); g.fill();
  g.restore();
}

/* ---------- genel öğeler ---------- */
function makeSkyline(seed, w, h, o) {
  const { minH, maxH, color, win = null, winP = .3, minW = 50, maxW = 150, gap = 8 } = o;
  const r = rng(seed), c = mk(w, h), g = c.getContext('2d'); const outlines = [];
  let x = -20;
  while (x < w) {
    const bw = minW + r() * (maxW - minW), bh = minH + Math.pow(r(), 1.6) * (maxH - minH), top = h - bh;
    g.fillStyle = color; g.fillRect(x, top, bw, bh);
    let pts = [[x, h], [x, top], [x + bw, top], [x + bw, h]];
    if (r() < .38) {
      const sw = bw * (.4 + r() * .3), sh = 20 + r() * 70, sx = x + (bw - sw) / 2;
      g.fillRect(sx, top - sh, sw, sh);
      pts = [[x, h], [x, top], [sx, top], [sx, top - sh], [sx + sw, top - sh], [sx + sw, top], [x + bw, top], [x + bw, h]];
    }
    if (r() < .15) g.fillRect(x + bw / 2 - 2, top - 150, 4, 160);
    if (win) {
      for (let wy = top + 16; wy < h - 12; wy += 19) for (let wx = x + 9; wx < x + bw - 12; wx += 15) {
        if (r() < winP) { g.fillStyle = win[(r() * win.length) | 0]; g.globalAlpha = .3 + r() * .7; g.fillRect(wx, wy, 6, 9); }
      }
      g.globalAlpha = 1;
    }
    outlines.push({ pts, bh, x, bw });
    x += bw + gap * r();
  }
  return { c, outlines, h };
}
function polyLen(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }
function strokePartial(g, pts, p) {
  if (p <= 0) return; const total = polyLen(pts); let left = total * p;
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d >= left) { const k = left / d; g.lineTo(lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)); break; }
    g.lineTo(pts[i][0], pts[i][1]); left -= d;
  }
  g.stroke();
}
function pointAt(pts, p) {
  const total = polyLen(pts); let left = total * clamp(p);
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d >= left) { const k = d ? left / d : 0; return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; }
    left -= d;
  }
  return pts[pts.length - 1];
}
function catmull(ctrl, n = 24) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => .5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(ctrl[ctrl.length - 1]); return out;
}
function glow(g, x, y, r, col, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.globalAlpha *= a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function vGrad(g, stops, y0 = 0, y1 = H) { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([p, c]) => gr.addColorStop(p, c)); return gr; }
function particles(g, t, seed, n, col, { a = .5, speed = 20, size = 3 } = {}) {
  const r = rng(seed);
  g.save(); g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x0 = r() * W, y0 = r() * H, s = .3 + r(), ph = r() * 6.28;
    const x = (x0 + Math.sin(t * .3 + ph) * 30) % W, y = ((y0 - t * speed * s) % H + H) % H;
    g.globalAlpha = a * (.4 + .6 * Math.sin(t * 1.3 + ph) ** 2);
    g.beginPath(); g.arc(x, y, size * s, 0, 7); g.fill();
  }
  g.restore();
}

/* ---------- ön hazırlık ---------- */
const cityFar = makeSkyline(11, 1700, 520, { minH: 120, maxH: 420, color: '#1B2D5C', win: ['#8FB2FF'], winP: .06, minW: 60, maxW: 160 });
const cityMid = makeSkyline(23, 1700, 620, { minH: 140, maxH: 520, color: '#122149', win: ['#FFD9A0', '#CFE0FF'], winP: .12, minW: 55, maxW: 140 });
const cityNear = makeSkyline(37, 1700, 760, { minH: 160, maxH: 700, color: '#091430', win: ['#FFD9A0', '#FFFFFF', '#9CC3FF', '#FFE7C2'], winP: .22, minW: 70, maxW: 170 });
const cityDawn = makeSkyline(51, 1400, 360, { minH: 60, maxH: 330, color: '#1C2F62', win: ['#FFD9A0'], winP: .05, minW: 40, maxW: 120, gap: 4 });
const cityDoor = makeSkyline(71, 600, 260, { minH: 40, maxH: 230, color: '#B8CCF2', minW: 30, maxW: 80, gap: 3 });
const grid = (() => {
  const c = mk(W, H), g = c.getContext('2d');
  for (let x = 0; x <= W; x += 60) { g.strokeStyle = x % 300 === 0 ? 'rgba(120,160,255,.10)' : 'rgba(120,160,255,.045)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
  for (let y = 0; y <= H; y += 60) { g.strokeStyle = y % 300 === 0 ? 'rgba(120,160,255,.10)' : 'rgba(120,160,255,.045)'; g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
  return c;
})();
const dots = (() => {
  const c = mk(W, H), g = c.getContext('2d'); g.fillStyle = 'rgba(10,40,110,.07)';
  for (let y = 30; y < H; y += 48) for (let x = 30; x < W; x += 48) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
  return c;
})();
const grains = [0, 1, 2, 3].map(k => {
  const c = mk(540, 960), g = c.getContext('2d'), im = g.createImageData(540, 960), r = rng(900 + k);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (r() - .5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
});
const stars = (() => { const r = rng(5); return Array.from({ length: 140 }, () => [r() * W, r() * 1100, r() * 1.8 + .4, r() * 6.28]); })();

/* ================= SAHNE 1 – Güçlü başlangıç ================= */
function s1(g, t) {
  const L1 = L('s1', 1).start, pB = eio(P(t, L1 - .7, L1 + .3));
  if (pB < 1) cityScene(g, t, pB);
  if (pB > 0) { const b = sub(1); b.clearRect(0, 0, W, H); lobby(b, t); g.save(); g.globalAlpha = pB; g.drawImage(b.canvas, 0, 0); g.restore(); }
}
function cityScene(g, t, z) {
  const dawn = P(t, 0, 8);
  g.fillStyle = vGrad(g, [[0, '#030817'], [.45, '#0A1838'], [.68, '#1C3266'], [.74, '#2E3F6E']]); g.fillRect(0, 0, W, H);
  stars.forEach(([x, y, s, ph]) => { g.fillStyle = '#fff'; g.globalAlpha = (1 - dawn * .7) * (.35 + .35 * Math.sin(t * 2 + ph)); g.fillRect(x, y, s, s); });
  g.globalAlpha = 1;
  glow(g, 540, 1350, 900, 'rgba(255,170,110,0.40)', .45 + .4 * dawn);
  glow(g, 540, 1300, 520, 'rgba(120,160,255,0.35)', .8);
  const s = 1 + .07 * eio(P(t, 0, 3.6)) + .6 * z * z;
  g.save(); g.translate(540, 1150); g.scale(s, s); g.translate(-540, -1150 - 30 * eio(P(t, 0, 3.6)));
  const base = 1360;
  g.drawImage(cityFar.c, -300 - t * 8, base - cityFar.h + 10);
  glow(g, 540, base - 60, 700, 'rgba(90,130,230,0.22)');
  g.drawImage(cityMid.c, -260 - t * 16, base - cityMid.h + 20);
  g.drawImage(cityNear.c, -200 - t * 26, base - cityNear.h + 30);
  // dijital mimari çizgiler
  const ox = -200 - t * 26, oy = base - cityNear.h + 30;
  const tall = [...cityNear.outlines].filter(o => o.x + ox > -50 && o.x + o.bw + ox < W + 50).sort((a, b) => b.bh - a.bh).slice(0, 6);
  g.save(); g.translate(ox, oy); g.strokeStyle = '#4E8BFF'; g.lineWidth = 2.2; g.shadowColor = '#4E8BFF'; g.shadowBlur = 12;
  tall.forEach((o, i) => { g.globalAlpha = .85; strokePartial(g, o.pts, eio(P(t, .3 + i * .22, 2.4 + i * .22))); });
  g.restore();
  // su / körfez yansıması
  g.fillStyle = vGrad(g, [[0, '#0B1A3C'], [1, '#02060F']], base, H); g.fillRect(-400, base, W + 800, H);
  g.save(); g.globalAlpha = .22; g.translate(0, base * 2 + 40); g.scale(1, -.55); g.drawImage(cityNear.c, -200 - t * 26, base - cityNear.h + 30 + base * .82); g.restore();
  const r = rng(3);
  for (let i = 0; i < 70; i++) { const y = base + 8 + Math.pow(r(), 1.5) * 520, x = r() * W, w = 30 + r() * 140; g.fillStyle = r() < .6 ? 'rgba(255,214,160,.18)' : 'rgba(140,180,255,.16)'; g.fillRect(x + Math.sin(t * 1.5 + i) * 12, y, w * (y - base) / 400, 2); }
  g.restore();
  g.fillStyle = vGrad(g, [[0, 'rgba(4,11,30,0)'], [1, 'rgba(4,11,30,.85)']], 1500, H); g.fillRect(0, 1500, W, H);
  g.fillStyle = `rgba(255,255,255,${z * z * .6})`; g.fillRect(0, 0, W, H);
}
function lobby(g, t) {
  const L1 = L('s1', 1).start, op = eio(P(t, L1 - .2, L1 + 1.9));
  const dx0 = 330, dx1 = 750, dT = 600, dB = 1260, dw = dx1 - dx0;
  g.fillStyle = vGrad(g, [[0, '#091430'], [1, '#050B1C']]); g.fillRect(0, 0, W, H);
  // duvar panelleri
  g.strokeStyle = 'rgba(120,150,220,.07)'; g.lineWidth = 2;
  for (let x = 60; x < W; x += 120) { if (x > dx0 - 40 && x < dx1 + 40) continue; g.beginPath(); g.moveTo(x, 260); g.lineTo(x, dB); g.stroke(); }
  // kapının ardındaki ışık
  const li = .45 + .55 * op;
  const gr = g.createRadialGradient(540, 1050, 20, 540, 950, 620);
  gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(.35, '#E8F0FF'); gr.addColorStop(.8, '#8FB0EE'); gr.addColorStop(1, '#4A6CB8');
  g.save(); g.globalAlpha = li; g.fillStyle = gr; g.fillRect(dx0, dT, dw, dB - dT);
  g.beginPath(); g.rect(dx0, dT, dw, dB - dT); g.clip(); g.globalAlpha = li * .55; g.drawImage(cityDoor.c, dx0 - 90, dB - 260 - 60);
  g.restore();
  // ışık dökülmesi
  g.save(); g.globalCompositeOperation = 'lighter';
  const fl = g.createLinearGradient(0, dB, 0, H); fl.addColorStop(0, `rgba(190,215,255,${.40 * li})`); fl.addColorStop(1, 'rgba(190,215,255,0)');
  g.fillStyle = fl; g.beginPath(); g.moveTo(dx0, dB); g.lineTo(dx1, dB); g.lineTo(W + 300, H); g.lineTo(-300, H); g.closePath(); g.fill();
  glow(g, 540, dB - 200, 700, 'rgba(160,195,255,.35)', op);
  g.restore();
  // zemin
  g.save(); g.globalAlpha = .9; g.fillStyle = vGrad(g, [[0, 'rgba(10,20,45,.55)'], [1, 'rgba(2,6,15,.9)']], dB, H); g.fillRect(0, dB, W, H - dB); g.restore();
  g.strokeStyle = 'rgba(150,180,255,.07)'; g.lineWidth = 2;
  for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(540 + i * 40, dB); g.lineTo(540 + i * 260, H); g.stroke(); }
  for (let k = 1; k < 9; k++) { const y = dB + Math.pow(k / 9, 1.8) * (H - dB); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // cam kapılar
  const hw = dw / 2;
  g.save(); g.beginPath(); g.rect(dx0, dT, dw, dB - dT); g.clip();
  [[-1, dx0], [1, 540]].forEach(([s, x0]) => {
    const px = x0 + s * op * hw * .98;
    g.fillStyle = 'rgba(150,185,255,.20)'; g.fillRect(px, dT, hw, dB - dT);
    g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(px + 30, dT); g.lineTo(px + 110, dT); g.lineTo(px + 10, dB); g.lineTo(px - 70, dB); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(160,185,230,.85)'; g.lineWidth = 4; g.strokeRect(px + 2, dT + 2, hw - 4, dB - dT - 4);
    g.fillStyle = '#C8D6F5'; g.fillRect(s < 0 ? px + hw - 26 : px + 18, 880, 8, 140);
  });
  g.restore();
  // kasa
  g.strokeStyle = '#18264A'; g.lineWidth = 22; g.strokeRect(dx0 - 11, dT - 11, dw + 22, dB - dT + 11);
  g.strokeStyle = 'rgba(170,200,255,.35)'; g.lineWidth = 2; g.strokeRect(dx0 - 22, dT - 22, dw + 44, dB - dT + 22);
  // yürüyen figürler
  const d = P(t, L1 - .7, SC.s1.end - .3), e = 1 - Math.pow(1 - d, 1.5);
  const fy = lerp(1960, 1330, e), fh = lerp(900, 330, e), ph = t * 6.4;
  const tJ = L('s1', 2).start, cp = eo(P(t, tJ - .3, tJ + 2.0));
  const rimA = .35 + .55 * op;
  const reflect = (o) => { g.save(); g.globalAlpha = .12; g.translate(0, o.y * 2); g.scale(1, -1); person(g, { ...o, color: '#8FB0EE' }); g.restore(); };
  const figs = [];
  if (cp > 0) {
    figs.push({ x: lerp(-260, 540 - fh * .40, cp), y: fy + 8, h: fh * .96, phase: ph + 1.3, hair: 'long', color: '#050A18' });
    figs.push({ x: lerp(1340, 540 + fh * .41, cp), y: fy + 4, h: fh * 1.04, phase: ph + 2.4, build: 1.08, color: '#050A18' });
  }
  figs.push({ x: 540, y: fy, h: fh, phase: ph, color: '#050A18' });
  figs.forEach(reflect);
  figs.forEach(o => personLit(g, o, '#A9C4FF', rimA, Math.max(2, fh * .005)));
  // başlık
  revealLines(g, ['BURADA KİMSE', [['YALNIZ YÜRÜMEZ', '#fff'], ['.', C.red2]]], { y: 372, size: 90, weight: 800, t, t0: tJ + .25, track: 4, stagger: .22 });
  const ul = eio(P(t, tJ + .9, tJ + 1.8));
  if (ul > 0) { g.fillStyle = C.red; g.fillRect(540 - 90 * ul, 540, 180 * ul, 6); }
}

/* ================= SAHNE 2 – Kişiye özel destek ================= */
const roadCtrl = [[540, 925], [520, 850], [340, 780], [310, 670], [520, 600], [770, 540], [770, 440], [540, 380], [320, 320], [400, 230], [600, 190]];
const road = catmull(roadCtrl, 30);
const roadNodes = [.22, .40, .58, .76, .93];
function icon(g, k, x, y, s, col) {
  g.save(); g.translate(x, y); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * .12; g.lineCap = 'round'; g.lineJoin = 'round';
  if (k === 0) { g.beginPath(); g.arc(0, 0, s * .55, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, s * .28, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, s * .08, 0, 7); g.fill(); }
  if (k === 1) { [[-.4, .3], [-.05, .05], [.3, -.25]].forEach(([bx, by], i) => g.fillRect(bx * s - s * .1, by * s, s * .2, (.45 - by) * s)); }
  if (k === 2) { g.beginPath(); g.arc(-s * .25, -s * .15, s * .17, 0, 7); g.arc(s * .25, -s * .15, s * .17, 0, 7); g.fill(); g.beginPath(); g.ellipse(-s * .25, s * .32, s * .28, s * .2, 0, Math.PI, 0); g.ellipse(s * .25, s * .32, s * .28, s * .2, 0, Math.PI, 0); g.fill(); }
  if (k === 3) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * .24 : s * .55; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); }
  if (k === 4) { g.beginPath(); g.moveTo(-s * .3, s * .55); g.lineTo(-s * .3, -s * .55); g.stroke(); g.beginPath(); g.moveTo(-s * .3, -s * .55); g.lineTo(s * .45, -s * .35); g.lineTo(-s * .3, -s * .1); g.closePath(); g.fill(); }
  g.restore();
}
function s2(g, t) {
  const s = SC.s2, lt = t - s.start;
  g.fillStyle = vGrad(g, [[0, '#FFFFFF'], [1, '#E6ECF6']]); g.fillRect(0, 0, W, H);
  g.drawImage(dots, 0, 0);
  glow(g, 800, 400, 700, 'rgba(31,107,255,.08)'); glow(g, 200, 1400, 700, 'rgba(220,28,46,.05)');
  const zoom = 1.06 - .06 * eio(P(lt, 0, 10));
  g.save(); g.translate(540, 700); g.scale(zoom, zoom); g.translate(-540, -700 - 20 * eio(P(lt, 0, 10)));
  // masa ve görüşme
  const fy = 1190, fh = 480, ty = fy - .443 * fh;
  g.fillStyle = 'rgba(10,26,63,.08)'; g.beginPath(); g.ellipse(540, fy + 5, 330, 22, 0, 0, 7); g.fill();
  seated(g, { x: 335, y: fy, h: fh, facing: 1, color: C.navy, gest: lt * 2.2, nod: lt * 3 });
  seated(g, { x: 745, y: fy, h: fh * .97, facing: -1, color: C.blue, gest: lt * 1.7 + 2, nod: lt * 2.4 + 1, hair: 'long' });
  g.fillStyle = '#C9D4E8'; g.fillRect(380, ty, 320, 14); g.fillRect(420, ty + 14, 9, fy - ty - 14); g.fillRect(651, ty + 14, 9, fy - ty - 14);
  g.fillStyle = C.ink; g.save(); g.translate(500, ty); g.rotate(-.12); g.fillRect(-50, -6, 100, 6); g.restore();
  g.fillStyle = '#1F6BFF'; g.globalAlpha = .9; g.beginPath(); g.moveTo(500, ty - 4); g.lineTo(512, ty - 62); g.lineTo(582, ty - 72); g.lineTo(570, ty - 4); g.closePath(); g.fill(); g.globalAlpha = 1;
  // konuşma halkaları
  for (let i = 0; i < 3; i++) { const k = (((lt * .7 + i / 3) % 1) + 1) % 1; g.strokeStyle = `rgba(31,107,255,${.25 * (1 - k)})`; g.lineWidth = 3; g.beginPath(); g.arc(540, ty - 120, 30 + k * 120, 0, 7); g.stroke(); }
  // yol haritası
  const p = eio2(P(lt, 1.0, 9.6));
  g.save(); g.strokeStyle = 'rgba(31,107,255,.25)'; g.lineWidth = 3; g.setLineDash([10, 14]);
  [[.32, 160, -40], [.52, -170, -60], [.72, 180, -50]].forEach(([np, bx, by]) => {
    if (p > np) { const [x, y] = pointAt(road, np), q = eo(P(p, np, np + .12)); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + bx * .5, y, x + bx * q, y + by * q); g.stroke(); g.fillStyle = 'rgba(31,107,255,.3)'; g.beginPath(); g.arc(x + bx * q, y + by * q, 7, 0, 7); g.fill(); }
  });
  g.restore();
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(220,28,46,.18)'; g.lineWidth = 26; strokePartial(g, road, p);
  g.strokeStyle = C.red; g.lineWidth = 9; strokePartial(g, road, p);
  const [hx, hy] = pointAt(road, p); if (p > 0 && p < 1) { glow(g, hx, hy, 60, 'rgba(255,66,86,.6)'); g.fillStyle = '#fff'; g.beginPath(); g.arc(hx, hy, 8, 0, 7); g.fill(); }
  g.restore();
  roadNodes.forEach((np, i) => {
    const q = P(p, np, np + .06); if (q <= 0) return;
    const [x, y] = pointAt(road, np), sc = eback(q);
    const pr = P(p, np, np + .25);
    if (pr < 1) { g.strokeStyle = `rgba(31,107,255,${.5 * (1 - pr)})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 50 + pr * 70, 0, 7); g.stroke(); }
    g.save(); g.translate(x, y); g.scale(sc, sc);
    g.shadowColor = 'rgba(10,26,63,.18)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = i === 4 ? C.red : C.blue; g.lineWidth = 5; g.stroke();
    icon(g, i, 0, 0, 44, i === 4 ? C.red : C.blue);
    g.restore();
  });
  g.restore();
  g.fillStyle = vGrad(g, [[0, 'rgba(236,241,249,0)'], [.3, 'rgba(236,241,249,.85)'], [1, 'rgba(232,238,247,1)']], 1170, H); g.fillRect(0, 1170, W, H - 1170);
  revealLines(g, ['Size özel.', 'Sizin hedefleriniz için.'], { y: 1400, t, t0: [L('s2', 1).start + .2, L('s2', 2).start + .3], color: C.ink, sizes: [104, 62], weights: [800, 300], lh: 1.35 });
}

/* ================= SAHNE 3 – Sürekli eğitim ================= */
function s3(g, t) {
  const s = SC.s3, lt = t - s.start;
  g.fillStyle = vGrad(g, [[0, '#061230'], [1, '#030919']]); g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = .9; g.translate(0, -lt * 6); g.drawImage(grid, 0, 0); g.drawImage(grid, 0, H); g.restore();
  // izometrik bina tel çizimi
  g.save(); g.strokeStyle = 'rgba(78,139,255,.35)'; g.lineWidth = 2;
  const iso = (x, y, z) => [820 + (x - y) * 52, 1160 + (x + y) * 30 - z * 60];
  const box = (x, y, w, d, h0, h1) => {
    const c = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
    const top = c.map(([a, b]) => iso(a, b, h1)), bot = c.map(([a, b]) => iso(a, b, h0));
    return [[...top, top[0]], [top[1], bot[1], bot[2], top[2]], [top[2], bot[2], bot[3], top[3]]];
  };
  const parts = [...box(0, 0, 2, 2, 0, 5), ...box(2, 0, 1.5, 2, 0, 3), ...box(.5, .5, 1, 1, 5, 7)];
  parts.forEach((pts, i) => strokePartial(g, pts, eio(P(lt, .2 + i * .25, 1.6 + i * .25))));
  g.restore();
  // ekran
  const sx = 120, sy = 300, sw = 840, sh = 480;
  glow(g, 540, 540, 700, 'rgba(31,107,255,.28)');
  g.save(); g.shadowColor = 'rgba(31,107,255,.7)'; g.shadowBlur = 50;
  g.fillStyle = '#0D2050'; rrect(g, sx, sy, sw, sh, 22); g.fill(); g.restore();
  g.strokeStyle = 'rgba(150,190,255,.55)'; g.lineWidth = 3; rrect(g, sx, sy, sw, sh, 22); g.stroke();
  g.save(); rrect(g, sx, sy, sw, sh, 22); g.clip();
  g.fillStyle = vGrad(g, [[0, '#13306E'], [1, '#0B1D48']], sy, sy + sh); g.fillRect(sx, sy, sw, sh);
  const ph1 = 1 - eio(P(t, L('s3', 1).start - .3, L('s3', 1).start + .3));
  const ph3 = eio(P(t, L('s3', 2).start - .3, L('s3', 2).start + .3));
  const ph2 = (1 - ph1) * (1 - ph3);
  if (ph1 > 0) { // grafik slaytı
    g.save(); g.globalAlpha = ph1; g.translate(-(1 - ph1) * 80, 0);
    for (let i = 0; i < 6; i++) { const q = eo(P(lt, .3 + i * .18, 1.4 + i * .18)), bh = (70 + i * 48) * q; g.fillStyle = i === 5 ? C.red : 'rgba(110,155,242,.9)'; rrect(g, sx + 90 + i * 80, sy + sh - 70 - bh, 48, bh, 6); g.fill(); }
    g.strokeStyle = '#fff'; g.lineWidth = 4; const pts = Array.from({ length: 6 }, (_, i) => [sx + 114 + i * 80, sy + sh - 120 - i * 48 - Math.sin(i) * 14]); strokePartial(g, pts, eio(P(lt, .8, 2.6)));
    g.fillStyle = 'rgba(255,255,255,.85)'; rrect(g, sx + 610, sy + 70, 170, 18, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; [0, 1, 2].forEach(k => { rrect(g, sx + 610, sy + 110 + k * 34, 150 - k * 30, 12, 6); g.fill(); });
    g.restore();
  }
  if (ph2 > 0) { // dijital eğitim platformu
    g.save(); g.globalAlpha = ph2; const tt = t - L('s3', 1).start;
    g.fillStyle = '#0A1A40'; rrect(g, sx + 40, sy + 40, 500, 300, 14); g.fill();
    glow(g, sx + 290, sy + 190, 220, 'rgba(31,107,255,.5)');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(sx + 290, sy + 190, 54, 0, 7); g.fill();
    g.fillStyle = C.red; g.beginPath(); g.moveTo(sx + 275, sy + 162); g.lineTo(sx + 275, sy + 218); g.lineTo(sx + 322, sy + 190); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.2)'; rrect(g, sx + 40, sy + 380, 500, 10, 5); g.fill();
    g.fillStyle = C.red; rrect(g, sx + 40, sy + 380, 500 * clamp(tt / 3.5), 10, 5); g.fill();
    for (let k = 0; k < 4; k++) {
      const yy = sy + 50 + k * 95, done = tt > .5 + k * .7;
      g.fillStyle = 'rgba(255,255,255,.08)'; rrect(g, sx + 580, yy, 220, 74, 12); g.fill();
      g.fillStyle = done ? C.sky : 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(sx + 618, yy + 37, 18, 0, 7); g.fill();
      if (done) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(sx + 609, yy + 37); g.lineTo(sx + 616, yy + 45); g.lineTo(sx + 629, yy + 29); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.5)'; rrect(g, sx + 650, yy + 24, 120, 10, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; rrect(g, sx + 650, yy + 42, 80, 8, 4); g.fill();
    }
    g.restore();
  }
  if (ph3 > 0) { // basamaklar
    g.save(); g.globalAlpha = ph3; const tt = t - L('s3', 2).start;
    for (let i = 0; i < 5; i++) { const q = eo(P(tt, i * .2, .5 + i * .2)); g.fillStyle = i === 4 ? C.red : `rgba(110,155,242,${.5 + i * .1})`; g.fillRect(sx + 120 + i * 125, sy + sh - 60 - (i + 1) * 64 * q, 118, (i + 1) * 64 * q); }
    const k = clamp(tt / 2.2) * 4, ki = Math.floor(k), kf = k - ki;
    const px = sx + 180 + (ki + kf) * 125, py = sy + sh - 60 - (Math.min(4, ki) + 1) * 64 - (kf > .5 ? 64 * (kf - .5) * 2 * (ki < 4) : 0);
    person(g, { x: px, y: py, h: 90, color: '#fff', phase: tt * 9 });
    g.restore();
  }
  g.restore();
  // eğitmen
  const pr = lt * 1.3;
  personLit(g, { x: 905, y: 1110, h: 430, color: '#081435', armL: .55 + .12 * Math.sin(pr), armR: 0, hair: 'short' }, '#6E9BF2', .7, 3);
  // izleyiciler
  const rr = rng(8);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
    const x = 120 + i * 170 + row * 85 + (rr() - .5) * 30, y = 1150 + row * 70, w = 175 + row * 20;
    if (x > 830 && row === 0) continue;
    g.save(); g.globalAlpha = .9; bust(g, x, y + 60, w * 1.02, 'rgba(110,155,242,.45)'); bust(g, x, y + 62, w, row ? '#030918' : '#06102A'); g.restore();
  }
  g.fillStyle = vGrad(g, [[0, 'rgba(3,9,25,0)'], [.3, 'rgba(3,9,25,.92)'], [1, 'rgba(3,9,25,1)']], 1140, H); g.fillRect(0, 1140, W, H);
  // kelimeler
  const l0 = L('s3', 0), l1 = L('s3', 1);
  const times = [l0.start + .1, l0.start + (l0.end - l0.start) * .72, l1.start + (l1.end - l1.start) * .28, l1.start + (l1.end - l1.start) * .64];
  const words = ['EĞİTİM', 'MENTORLUK', 'UZMANLIK', 'GELİŞİM'];
  const lx = 150, y0 = 1250, step = 98;
  const lineP = eio(P(t, times[0] - .2, times[3] + .4));
  g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(lx - 48, y0 - 40, 3, step * 3 * lineP);
  g.fillStyle = C.red; const cur = words.reduce((a, _, i) => t >= times[i] ? i : a, -1);
  if (cur >= 0) g.fillRect(lx - 49, y0 - 40, 5, step * (cur + eo(P(t, times[cur], times[cur] + .4)) * (cur < 3 ? 0 : 0)) + step * cur * 0 + step * clamp(cur));
  words.forEach((w, i) => {
    const q = P(t, times[i], times[i] + .8); if (q <= 0) return;
    const isLast = i === 3, active = i === cur;
    const col = isLast ? C.red2 : active ? '#FFFFFF' : 'rgba(200,215,245,.55)';
    g.save(); g.fillStyle = C.red; g.globalAlpha = eo(q); g.beginPath(); g.arc(lx - 47, y0 + i * step - 26, active ? 10 : 7, 0, 7); g.fill(); g.restore();
    revealLines(g, [w], { x: lx, y: y0 + i * step, size: 74, weight: 800, align: 'left', color: col, t, t0: times[i], track: 10, dur: .8 });
  });
}

/* ================= SAHNE 4 – Ekip kültürü ================= */
const teamShirts = [C.navy, C.blue, '#C9D3E6', C.red, C.navy2, '#5E7FC7', C.ink, '#E7EBF3'];
const teamHair = ['#2B1D14', '#0F0F14', '#6B4A2E', '#3A2A1E', '#B8B8BE', '#1A1410', '#8A6A48', '#2A2A2A'];
function table(g, cx, cy, sc, rot, t, k, links) {
  g.save(); g.translate(cx, cy); g.scale(sc, sc); g.rotate(rot);
  g.fillStyle = 'rgba(10,26,63,.10)'; g.beginPath(); g.arc(14, 22, 262, 0, 7); g.fill();
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.fill();
  g.strokeStyle = 'rgba(10,26,63,.08)'; g.lineWidth = 3; g.stroke();
  const n = 8, R = 325;
  const pos = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + .2; return [Math.cos(a) * R, Math.sin(a) * R, a]; });
  pos.forEach(([x, y, a], i) => {
    const rx = Math.cos(a) * 175, ry = Math.sin(a) * 175;
    g.save(); g.translate(rx, ry); g.rotate(a + Math.PI / 2);
    if (i % 2 === 0) { g.fillStyle = '#1B2B55'; rrect(g, -46, -30, 92, 60, 6); g.fill(); g.fillStyle = '#6E9BF2'; rrect(g, -40, -24, 80, 40, 4); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; }
    else { g.fillStyle = '#E9EDF5'; g.save(); g.rotate(.2); g.fillRect(-32, -40, 64, 80); g.restore(); g.fillStyle = '#7A4E2D'; g.beginPath(); g.arc(46, 20, 15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(46, 20, 10, 0, 7); g.fill(); }
    g.restore();
  });
  // bağlantılar
  if (links > 0) {
    const pairs = [[0, 4], [1, 5], [2, 6], [3, 7], [0, 3], [1, 6], [2, 5], [4, 7], [0, 2], [5, 7], [1, 3], [4, 6]];
    pairs.forEach(([a, b], i) => {
      const q = eio(P(links, i * .06, i * .06 + .3)); if (q <= 0) return;
      const [x1, y1] = pos[a], [x2, y2] = pos[b];
      const col = i % 3 === 0 ? 'rgba(220,28,46,' : 'rgba(31,107,255,';
      g.strokeStyle = col + '.45)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x1 * .78, y1 * .78); g.lineTo(lerp(x1 * .78, x2 * .78, q), lerp(y1 * .78, y2 * .78, q)); g.stroke();
      if (q >= 1) { const m = ((t * .6 + i * .37) % 1); g.fillStyle = col + '1)'; const px = lerp(x1, x2, m) * .78, py = lerp(y1, y2, m) * .78; glow(g, px, py, 26, col + '.6)'); g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill(); }
    });
  }
  pos.forEach(([x, y, a], i) => {
    const talk = Math.max(0, Math.sin(t * 1.6 + i * 1.7));
    topPerson(g, x, y, 62, a - Math.PI / 2, teamShirts[(i + k) % 8], teamHair[(i + k * 3) % 8], talk * .25);
    if (talk > .85 && links > 0) { const q = (talk - .85) / .15; g.strokeStyle = `rgba(31,107,255,${.5 * (1 - q)})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 60 + q * 50, 0, 7); g.stroke(); }
  });
  g.restore();
}
function s4(g, t) {
  const s = SC.s4, lt = t - s.start;
  g.fillStyle = vGrad(g, [[0, '#FBFCFE'], [1, '#EAEFF7']]); g.fillRect(0, 0, W, H);
  glow(g, 540, 780, 1000, 'rgba(255,255,255,1)');
  g.save(); g.globalAlpha = .6; g.drawImage(dots, 0, 0); g.restore();
  const out = eio(P(t, L('s4', 2).start - .4, L('s4', 2).start + 2.2));
  const sc = lerp(1.18 - .1 * P(lt, 0, 6), .52, out), rot = lt * .05;
  const cx = 540, cy = lerp(800, 760, out);
  // ağ (diğer masalar)
  if (out > 0) {
    const others = [[-620, -560], [620, -560], [-640, 600], [640, 600], [0, -1180]];
    g.save(); g.translate(cx, cy); g.scale(sc, sc);
    others.forEach(([ox, oy], i) => {
      const q = eio(P(out, .2 + i * .08, .7 + i * .08));
      g.strokeStyle = `rgba(220,28,46,${.4 * q})`; g.lineWidth = 6; g.setLineDash([2, 18]); g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(ox * q, oy * q); g.stroke(); g.setLineDash([]);
    });
    g.restore();
    others.forEach(([ox, oy], i) => { const q = eo(P(out, .3 + i * .08, .8 + i * .08)); if (q > 0) { g.save(); g.globalAlpha = q; table(g, cx + ox * sc, cy + oy * sc, sc * .8 * (.6 + .4 * q), -rot * .7 + i, t, i + 1, 1); g.restore(); } });
  }
  table(g, cx, cy, sc, rot, t, 0, P(t, L('s4', 0).start + .2, L('s4', 1).end));
  g.fillStyle = vGrad(g, [[0, 'rgba(232,237,246,0)'], [.5, 'rgba(232,237,246,.9)'], [1, 'rgba(228,233,243,1)']], 1240, H); g.fillRect(0, 1240, W, H);
  revealLines(g, ['Birlikte', [['daha güçlüyüz', C.ink], ['.', C.red]]], { y: 1395, t, t0: L('s4', 2).start + .25, color: C.ink, sizes: [64, 104], weights: [300, 800], lh: 1.3 });
}

/* ================= SAHNE 5 – Başarı kültürü ================= */
function confetti(g, t, t0, seed, n, ox, oy) {
  const dt = t - t0; if (dt < 0) return; const r = rng(seed);
  const cols = [C.red, C.red2, C.blue2, '#fff', C.gold, C.sky];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (r() - .5) * 2.6, sp = 500 + r() * 1300, k = 1.6 + r() * .8;
    const vx = Math.cos(a) * sp, vy = Math.sin(a) * sp, f = (1 - Math.exp(-k * dt)) / k;
    const x = ox + vx * f + Math.sin(dt * 3 + i) * 30 * dt, y = oy + vy * f + 260 * dt * dt * .5 + 120 * dt;
    if (y > H + 40) continue;
    const rot = dt * (3 + r() * 6) + i, w = 10 + r() * 12, hh = 6 + r() * 6;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, Math.cos(dt * 6 + i));
    g.globalAlpha = clamp(1 - (dt - 3.5) / 1.5); g.fillStyle = cols[i % cols.length]; g.fillRect(-w / 2, -hh / 2, w, hh); g.restore();
  }
}
function s5(g, t) {
  const s = SC.s5, lt = t - s.start;
  g.fillStyle = vGrad(g, [[0, '#0A1A44'], [.6, '#06102C'], [1, '#030818']]); g.fillRect(0, 0, W, H);
  const r1 = s.start + .02, r2 = L('s5', 2).start + .2;
  // sahne ışıkları
  g.save(); g.globalCompositeOperation = 'lighter';
  [[-60, 1900, 1], [1140, 1900, -1]].forEach(([bx, by, d], i) => {
    const a = -Math.PI / 2 + d * (.45 + .18 * Math.sin(t * .7 + i));
    const len = 2200, wd = .11;
    const gr = g.createLinearGradient(bx, by, bx + Math.cos(a) * len, by + Math.sin(a) * len); gr.addColorStop(0, 'rgba(110,155,242,.22)'); gr.addColorStop(1, 'rgba(110,155,242,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a - wd) * len, by + Math.sin(a - wd) * len); g.lineTo(bx + Math.cos(a + wd) * len, by + Math.sin(a + wd) * len); g.closePath(); g.fill();
  });
  glow(g, 540, 520, 650, 'rgba(232,195,106,.20)');
  g.restore();
  // halka dalgaları
  [r1, r2].forEach(rt => { for (let k = 0; k < 4; k++) { const q = P(t, rt + k * .18, rt + k * .18 + 1.8); if (q > 0 && q < 1) { g.strokeStyle = `rgba(232,195,106,${.45 * (1 - q)})`; g.lineWidth = 4 * (1 - q) + 1; g.beginPath(); g.arc(540, 560, 160 + q * 650, 0, 7); g.stroke(); } } });
  // zil
  const sw = [r1, r2].reduce((a, rt) => a + (t > rt ? .38 * Math.exp(-(t - rt) * 1.4) * Math.sin((t - rt) * 8.5) : 0), 0);
  g.save(); g.translate(540, 210); g.rotate(sw);
  g.strokeStyle = '#C9A24E'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, -260); g.lineTo(0, 60); g.stroke();
  const bg = g.createLinearGradient(-150, 0, 150, 0); bg.addColorStop(0, '#9C7428'); bg.addColorStop(.35, '#F6DC8E'); bg.addColorStop(.55, '#E8C36A'); bg.addColorStop(1, '#8A6420');
  g.fillStyle = bg; g.beginPath(); g.moveTo(-40, 70); g.bezierCurveTo(-60, 70, -95, 110, -100, 210); g.bezierCurveTo(-105, 300, -150, 330, -165, 360); g.lineTo(165, 360); g.bezierCurveTo(150, 330, 105, 300, 100, 210); g.bezierCurveTo(95, 110, 60, 70, 40, 70); g.closePath(); g.fill();
  g.fillStyle = '#7A5518'; g.fillRect(-170, 352, 340, 18); g.fillStyle = '#F6DC8E'; g.beginPath(); g.arc(0, 62, 22, 0, 7); g.fill();
  g.restore();
  g.save(); g.translate(540, 210); g.rotate(sw * .6 - Math.sin(t * 9) * .02 * (Math.abs(sw) > .02)); g.fillStyle = '#5E420F'; g.beginPath(); g.arc(0, 390, 26, 0, 7); g.fill(); g.restore();
  // insanlar
  const ppl = [[140, .92, 'long'], [300, 1.04, 'short'], [450, .97, 'bun'], [630, 1.05, 'short'], [790, .95, 'long'], [945, 1.0, 'short']];
  ppl.forEach(([x, k, hair], i) => {
    const up = eo(P(t, r1 + .15 + i * .07, r1 + .6 + i * .07)) * (i % 2 === 0 ? 1 : .0);
    const up2 = eo(P(t, r2 + .1 + i * .05, r2 + .6 + i * .05));
    const a = Math.max(up, up2 * (i % 2 ? 1 : .9)) * (.85 + .15 * Math.sin(t * 5 + i));
    const clapOn = i % 2 === 1 && up2 < .5 && t > r1 + .3;
    personLit(g, { x, y: 1830 + (i % 2) * 30, h: 560 * k, color: '#040A1C', armL: a, armR: a * (i === 2 ? .6 : 1), clap: clapOn ? t * 14 + i : null, hair }, '#6E9BF2', .55, 3);
  });
  confetti(g, t, r1 + .05, 77, 190, 540, 640);
  confetti(g, t, r2 + .05, 78, 160, 540, 640);
  confetti(g, t, r2 + .3, 79, 90, 160, 1500);
  confetti(g, t, r2 + .35, 80, 90, 920, 1500);
  revealLines(g, ['Sizin başarınız,', [['bizim başarımız', '#fff'], ['.', C.red2]]], { y: 1040, t, t0: L('s5', 1).start - .15, sizes: [64, 100], weights: [300, 800], lh: 1.3, stagger: .35 });
}

/* ================= SAHNE 6 – Bireysel marka ve teknoloji ================= */
function house(g, x, y, s, wire = 0, fill = 1, t = 0) {
  // modern ev (önden), x,y = taban ortası
  g.save(); g.translate(x, y); g.scale(s, s);
  const shapes = [
    { p: [[-200, 0], [-200, -160], [40, -160], [40, 0]], c: '#FFFFFF' },
    { p: [[40, 0], [40, -240], [200, -240], [200, 0]], c: '#E3EAF7' },
    { p: [[-220, -160], [60, -160], [60, -178], [-220, -178]], c: '#0A1A3F' },
    { p: [[20, -240], [220, -240], [220, -258], [20, -258]], c: '#0A1A3F' },
  ];
  shapes.forEach(sh => {
    if (fill > 0) { g.globalAlpha = fill; g.fillStyle = sh.c; g.beginPath(); sh.p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill(); g.globalAlpha = 1; }
    if (wire > 0) { g.strokeStyle = C.blue2; g.lineWidth = 2.5 / s; strokePartial(g, [...sh.p, sh.p[0]], wire); }
  });
  if (fill > 0) {
    g.globalAlpha = fill;
    g.fillStyle = '#7EA6F0'; g.fillRect(-170, -130, 90, 100); g.fillRect(-60, -130, 80, 100); g.fillRect(70, -210, 100, 80); g.fillRect(70, -110, 100, 80);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(-170, -130); g.lineTo(-140, -130); g.lineTo(-170, -90); g.fill();
    g.fillStyle = '#2C3E66'; g.fillRect(-35, -95, 40, 95);
    g.fillStyle = '#5DBB7E'; [-240, 240].forEach(px => { g.beginPath(); g.arc(px, -40, 42, 0, 7); g.fill(); });
    g.globalAlpha = 1;
  }
  g.restore();
}
function phone(g, x, y, w, h, drawScreen) {
  g.save(); g.shadowColor = 'rgba(10,26,63,.35)'; g.shadowBlur = 60; g.shadowOffsetY = 30;
  g.fillStyle = '#0B1736'; rrect(g, x, y, w, h, 64); g.fill(); g.restore();
  g.save(); rrect(g, x + 14, y + 14, w - 28, h - 28, 52); g.clip(); g.fillStyle = '#fff'; g.fillRect(x, y, w, h); drawScreen(x + 14, y + 14, w - 28, h - 28); g.restore();
  g.fillStyle = '#0B1736'; rrect(g, x + w / 2 - 60, y + 26, 120, 30, 15); g.fill();
}
function heart(g, x, y, s, col) { g.save(); g.translate(x, y); g.scale(s / 30, s / 30); g.fillStyle = col; g.beginPath(); g.moveTo(0, 10); g.bezierCurveTo(-30, -10, -15, -32, 0, -16); g.bezierCurveTo(15, -32, 30, -10, 0, 10); g.fill(); g.restore(); }
function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function drone(g, x, y, s, t, tilt = 0) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  g.fillStyle = 'rgba(10,26,63,.25)'; g.beginPath(); g.ellipse(0, 70, 70, 10, 0, 0, 7); g.globalAlpha = .4; g.fill(); g.globalAlpha = 1;
  g.strokeStyle = '#0B1736'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-70, -10); g.lineTo(70, -10); g.stroke();
  [-78, 78].forEach(px => { g.fillStyle = '#0B1736'; g.fillRect(px - 4, -24, 8, 16); g.save(); g.translate(px, -26); g.scale(1, .18); g.fillStyle = 'rgba(31,107,255,.35)'; g.beginPath(); g.arc(0, 0, 48 + 4 * Math.sin(t * 40), 0, 7); g.fill(); g.restore(); });
  g.fillStyle = '#0B1736'; rrect(g, -38, -22, 76, 30, 12); g.fill();
  g.fillStyle = C.red; g.beginPath(); g.arc(28, -8, 5, 0, 7); g.fill();
  g.fillStyle = '#22325C'; g.beginPath(); g.arc(0, 18, 14, 0, 7); g.fill(); g.fillStyle = '#6E9BF2'; g.beginPath(); g.arc(0, 18, 6, 0, 7); g.fill();
  g.restore();
}
function corners(g, x, y, w, h, len, col, lw = 6) {
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
  [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([a, b, sx, sy]) => { g.beginPath(); g.moveTo(a, b + sy * len); g.lineTo(a, b); g.lineTo(a + sx * len, b); g.stroke(); });
  g.restore();
}
function portrait(g, x, y, w) { // stilize danışman portresi (büst)
  g.save();
  g.fillStyle = C.navy; g.beginPath(); g.moveTo(x - w * .5, y); g.bezierCurveTo(x - w * .5, y - w * .42, x - w * .36, y - w * .52, x, y - w * .52); g.bezierCurveTo(x + w * .36, y - w * .52, x + w * .5, y - w * .42, x + w * .5, y); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - w * .1, y - w * .5); g.lineTo(x + w * .1, y - w * .5); g.lineTo(x, y - w * .22); g.closePath(); g.fill();
  g.fillStyle = C.red; g.beginPath(); g.moveTo(x - w * .025, y - w * .47); g.lineTo(x + w * .025, y - w * .47); g.lineTo(x + w * .035, y - w * .28); g.lineTo(x, y - w * .24); g.lineTo(x - w * .035, y - w * .28); g.closePath(); g.fill();
  g.fillStyle = '#E2B896'; g.fillRect(x - w * .07, y - w * .66, w * .14, w * .17);
  g.beginPath(); g.ellipse(x, y - w * .8, w * .16, w * .2, 0, 0, 7); g.fill();
  g.fillStyle = '#2B1D14'; g.beginPath(); g.ellipse(x, y - w * .9, w * .17, w * .12, 0, Math.PI, 0); g.fill(); g.fillRect(x - w * .17, y - w * .9, w * .04, w * .1);
  g.restore();
}
function s6(g, t) {
  const s = SC.s6, a0 = L('s6', 0).start, b0 = L('s6', 1).start, c0 = L('s6', 2).start, d0 = L('s6', 3).start;
  g.fillStyle = vGrad(g, [[0, '#F6F8FC'], [1, '#E3E9F4']]); g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = .5; g.drawImage(dots, 0, 0); g.restore();
  glow(g, 900, 500, 800, 'rgba(31,107,255,.10)'); glow(g, 150, 1300, 700, 'rgba(220,28,46,.06)');
  const A = 1 - eio(P(t, b0 - .35, b0 + .25)), B = eio(P(t, b0 - .35, b0 + .25)) * (1 - eio(P(t, c0 - .35, c0 + .25))), Cc = eio(P(t, c0 - .35, c0 + .25)) * (1 - eio(P(t, d0 - .35, d0 + .25))), D = eio(P(t, d0 - .35, d0 + .25));
  // (a) vizör / portre
  if (A > 0) {
    const lt = t - s.start; g.save(); g.globalAlpha = A; g.translate(-(1 - A) * 300, 0); const zz = 1 + .04 * lt; g.translate(540, 900); g.scale(zz, zz); g.translate(-540, -900);
    const fx = 170, fy = 360, fw = 740, fh = 940;
    g.save(); rrect(g, fx, fy, fw, fh, 30); g.clip();
    g.fillStyle = vGrad(g, [[0, '#DCE6F8'], [1, '#B9CBEE']], fy, fy + fh); g.fillRect(fx, fy, fw, fh);
    glow(g, 540, 700, 500, 'rgba(255,255,255,.8)');
    portrait(g, 540, fy + fh + 10, 640);
    g.restore();
    corners(g, fx, fy, fw, fh, 70, '#fff', 7);
    const fq = eo(P(lt, .5, 1.1)), fs = lerp(300, 170, fq);
    g.strokeStyle = fq < 1 ? 'rgba(255,255,255,.9)' : '#5DE08A'; g.lineWidth = 4; g.strokeRect(540 - fs / 2, 690 - fs / 2, fs, fs);
    if (Math.floor(lt * 2) % 2 === 0) { g.fillStyle = C.red; g.beginPath(); g.arc(fx + 60, fy + 64, 13, 0, 7); g.fill(); }
    txt(g, 'REC', fx + 86, fy + 76, 32, 700, '#fff', 'left', 3);
    txt(g, '4K · 60', fx + fw - 50, fy + 76, 30, 600, '#fff', 'right', 2);
    const fl = P(lt, 1.35, 1.75); if (fl > 0 && fl < 1) { g.fillStyle = `rgba(255,255,255,${Math.sin(fl * Math.PI) * .9})`; g.fillRect(0, 0, W, H); }
    // marka kartı
    const cq = eback(P(lt, 1.7, 2.3));
    if (cq > 0) {
      g.save(); g.translate(540, 1240); g.scale(cq, cq);
      g.shadowColor = 'rgba(10,26,63,.25)'; g.shadowBlur = 40; g.shadowOffsetY = 16; g.fillStyle = '#fff'; rrect(g, -330, -90, 660, 180, 28); g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = C.navy; g.beginPath(); g.arc(-235, 0, 58, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(-235, 0, 58, 0, 7); g.clip(); g.fillStyle = '#DCE6F8'; g.fillRect(-300, -60, 130, 120); portrait(g, -235, 62, 120); g.restore();
      g.fillStyle = C.ink; rrect(g, -150, -42, 260, 22, 11); g.fill(); g.fillStyle = '#B5C1DA'; rrect(g, -150, 0, 190, 16, 8); g.fill();
      g.fillStyle = C.blue2; g.beginPath(); g.arc(150, -31, 17, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(142, -31); g.lineTo(148, -25); g.lineTo(159, -38); g.stroke();
      for (let k = 0; k < 5; k++) { g.save(); g.translate(-140 + k * 36, 46); g.fillStyle = C.gold; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 6 : 14; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); g.restore(); }
      g.restore();
    }
    g.restore();
  }
  // (b) telefon / sosyal medya
  if (B > 0) {
    const lt = t - b0; g.save(); g.globalAlpha = B; g.translate((1 - B) * (t < c0 ? 300 : -300), 0);
    const px = 250, py = 300, pw = 580, ph = 1120;
    phone(g, px, py, pw, ph, (x, y, w, h) => {
      g.fillStyle = '#F3F6FB'; g.fillRect(x, y, w, h);
      g.fillStyle = C.navy; g.beginPath(); g.arc(x + 80, y + 130, 44, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(x + 80, y + 130, 44, 0, 7); g.clip(); g.fillStyle = '#DCE6F8'; g.fillRect(x + 30, y + 80, 100, 100); portrait(g, x + 80, y + 178, 92); g.restore();
      g.strokeStyle = C.red; g.lineWidth = 4; g.beginPath(); g.arc(x + 80, y + 130, 50, 0, 7); g.stroke();
      g.fillStyle = C.ink; rrect(g, x + 145, y + 105, 180, 18, 9); g.fill(); g.fillStyle = '#B5C1DA'; rrect(g, x + 145, y + 136, 120, 14, 7); g.fill();
      const fol = 1200 + 11800 * eio(P(lt, .3, 2.8));
      txt(g, fmt(fol), x + w - 36, y + 130, 40, 800, C.ink, 'right'); g.fillStyle = '#B5C1DA'; rrect(g, x + w - 136, y + 148, 100, 10, 5); g.fill();
      // gönderi
      const iy = y + 210; g.fillStyle = vGrad(g, [[0, '#9EC1FF'], [1, '#E9F1FF']], iy, iy + 520); g.fillRect(x, iy, w, 520);
      glow(g, x + w * .75, iy + 120, 160, 'rgba(255,230,180,.9)');
      g.fillStyle = '#CFE0C8'; g.fillRect(x, iy + 440, w, 80);
      house(g, x + w / 2, iy + 450, .95, 0, 1);
      g.fillStyle = 'rgba(10,26,63,.75)'; rrect(g, x + 24, iy + 24, 150, 46, 23); g.fill(); txt(g, 'SATILIK', x + 99, iy + 56, 24, 700, '#fff', 'center', 3);
      const lk = 40 + 2400 * eio(P(lt, .2, 2.6));
      heart(g, x + 50, iy + 580, 34, C.red); txt(g, fmt(lk), x + 86, iy + 592, 32, 700, C.ink, 'left');
      g.fillStyle = '#C3CDE0'; rrect(g, x + 24, iy + 630, w - 120, 14, 7); g.fill(); rrect(g, x + 24, iy + 660, w - 220, 14, 7); g.fill();
      for (let i = 0; i < 14; i++) { const st = .2 + i * .17, q = P(lt, st, st + 1.6); if (q > 0 && q < 1) heart(g, x + 70 + ((i * 97) % (w - 140)), iy + 560 - q * 520, 26 + (i % 3) * 8, i % 4 === 0 ? C.blue2 : C.red); }
    });
    // erişim kartı
    const q = eback(P(lt, .6, 1.2));
    if (q > 0) {
      g.save(); g.translate(790, 600); g.scale(q, q); g.shadowColor = 'rgba(10,26,63,.22)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = '#fff'; rrect(g, -150, -110, 300, 220, 26); g.fill(); g.shadowColor = 'transparent';
      const pts = Array.from({ length: 8 }, (_, i) => [-110 + i * 31, 60 - Math.pow(i / 7, 1.8) * 110 + Math.sin(i * 1.7) * 8]);
      g.strokeStyle = C.blue2; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; strokePartial(g, pts, eio(P(lt, .8, 2.6)));
      txt(g, '↑ ' + Math.round(320 * eio(P(lt, .8, 2.6))) + '%', -110, -64, 32, 800, C.red, 'left');
      g.restore();
    }
    g.restore();
  }
  // (c) drone + dijital mimari
  if (Cc > 0) {
    const lt = t - c0; g.save(); g.globalAlpha = Cc; g.translate((1 - Cc) * (t < d0 ? 300 : -300), 0);
    g.fillStyle = vGrad(g, [[0, '#DCE8FF'], [.6, '#F4F7FC'], [1, '#E3E9F4']]); g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,26,63,.08)'; g.beginPath(); g.ellipse(560, 1290, 420, 90, 0, 0, 7); g.fill();
    const bx = 540, by = 1180;
    // izometrik bina (tel -> dolu)
    const iso = (x, y, z) => [bx + (x - y) * 120, by + (x + y) * 70 - z * 120];
    const wire = eio(P(lt, .1, 1.8)), fill = eio(P(lt, 1.6, 2.8));
    const blocks = [[-1.2, -1, 2.4, 2, 0, 2.2, '#FFFFFF', '#DCE5F5', '#C3D1EA'], [-.6, -.4, 1.4, 1.4, 2.2, 4.0, '#FFFFFF', '#D5E0F3', '#B9C9E6'], [1.2, -1, 1.2, 1.4, 0, 1.2, '#F2F5FB', '#CBD7EE', '#B0C2E3']];
    blocks.forEach(([x, y, w, d, z0, z1, ct, cl, cr], bi) => {
      const T = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(([a, b]) => iso(a, b, z1));
      const Bt = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(([a, b]) => iso(a, b, z0));
      const faces = [[T[3], T[2], Bt[2], Bt[3], cl], [T[2], T[1], Bt[1], Bt[2], cr], [T[0], T[1], T[2], T[3], ct]];
      faces.forEach(f => { if (fill > 0) { g.globalAlpha = Cc * fill; g.fillStyle = f[4]; g.beginPath(); f.slice(0, 4).forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill(); g.globalAlpha = Cc; } });
      // pencereler
      if (fill > 0) { g.globalAlpha = Cc * fill; for (let zz = z0 + .35; zz < z1 - .2; zz += .5) for (let k = .2; k < w - .1; k += .45) { const p1 = iso(x + k, y + d, zz), p2 = iso(x + k + .28, y + d, zz), p3 = iso(x + k + .28, y + d, zz + .3), p4 = iso(x + k, y + d, zz + .3); g.fillStyle = 'rgba(110,155,242,.75)'; g.beginPath(); [p1, p2, p3, p4].forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.fill(); } g.globalAlpha = Cc; }
      g.strokeStyle = C.blue2; g.lineWidth = 3; g.globalAlpha = Cc * (1 - fill * .6);
      [[...T, T[0]], [T[1], Bt[1], Bt[2], T[2]], [T[3], Bt[3], Bt[2]]].forEach((pts, i) => strokePartial(g, pts, clamp(wire * 1.3 - bi * .15 - i * .05)));
      g.globalAlpha = Cc;
    });
    // drone
    const dq = eio(P(lt, 0, 3.2)), ang = lerp(-2.6, -.6, dq);
    const dx = 540 + Math.cos(ang) * 360, dy = 500 + Math.sin(ang) * 120 + Math.sin(lt * 2) * 12;
    // tarama konisi
    g.save(); g.globalAlpha = Cc * .9; const cg = g.createLinearGradient(dx, dy, bx, by - 300); cg.addColorStop(0, 'rgba(31,107,255,.28)'); cg.addColorStop(1, 'rgba(31,107,255,.04)');
    g.fillStyle = cg; g.beginPath(); g.moveTo(dx, dy + 20); g.lineTo(bx - 330, by - 120); g.lineTo(bx + 330, by - 40); g.closePath(); g.fill();
    const sl = ((lt * .8) % 1 + 1) % 1; g.strokeStyle = 'rgba(31,107,255,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(lerp(dx, bx - 330, sl), lerp(dy + 20, by - 120, sl)); g.lineTo(lerp(dx, bx + 330, sl), lerp(dy + 20, by - 40, sl)); g.stroke();
    g.restore();
    drone(g, dx, dy, 1.25, t, Math.cos(ang) * .12);
    corners(g, 90, 260, 900, 1180, 60, 'rgba(11,23,54,.55)', 5);
    g.fillStyle = C.red; g.beginPath(); g.arc(140, 315, 11, 0, 7); g.fill(); txt(g, 'DRONE', 162, 326, 28, 700, C.ink, 'left', 4, .8);
    txt(g, 'ALT ' + Math.round(80 + 40 * dq) + ' m', 940, 326, 28, 600, C.ink, 'right', 2, .8);
    g.restore();
  }
  // (d) altyapı paneli
  if (D > 0) {
    const lt = t - d0; g.save(); g.globalAlpha = D; g.translate((1 - D) * 300, 0);
    const card = (x, y, w, h, st, from, fn) => {
      const q = eoE(P(lt, st, st + .8)); if (q <= 0) return;
      g.save(); g.translate(from[0] * (1 - q), from[1] * (1 - q)); g.globalAlpha *= q;
      g.shadowColor = 'rgba(10,26,63,.16)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = '#fff'; rrect(g, x, y, w, h, 28); g.fill(); g.shadowColor = 'transparent';
      fn(x, y, w, h); g.restore();
    };
    card(90, 260, 900, 400, 0, [0, -120], (x, y, w, h) => {
      g.fillStyle = C.ink; rrect(g, x + 44, y + 44, 200, 20, 10); g.fill(); g.fillStyle = '#B5C1DA'; rrect(g, x + 44, y + 78, 130, 14, 7); g.fill();
      const n = 12, pts = Array.from({ length: n }, (_, i) => [x + 50 + i * (w - 100) / (n - 1), y + h - 60 - Math.pow(i / (n - 1), 1.6) * 210 - Math.sin(i * 1.3) * 18]);
      const q = eio(P(lt, .3, 2.4)), k = Math.max(2, Math.ceil(q * n));
      const ar = g.createLinearGradient(0, y + 100, 0, y + h); ar.addColorStop(0, 'rgba(31,107,255,.35)'); ar.addColorStop(1, 'rgba(31,107,255,0)');
      g.save(); g.beginPath(); g.rect(x, y, 50 + (w - 100) * q, h); g.clip();
      g.fillStyle = ar; g.beginPath(); g.moveTo(pts[0][0], y + h - 40); pts.forEach(([a, b]) => g.lineTo(a, b)); g.lineTo(pts[n - 1][0], y + h - 40); g.closePath(); g.fill();
      g.strokeStyle = C.blue2; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); g.restore();
      const [ex, ey] = pts[Math.min(n - 1, k - 1)]; glow(g, ex, ey, 40, 'rgba(220,28,46,.5)'); g.fillStyle = C.red; g.beginPath(); g.arc(ex, ey, 10, 0, 7); g.fill();
    });
    card(90, 700, 430, 330, .25, [-160, 0], (x, y, w, h) => {
      const q = eio(P(lt, .5, 2.2)); g.lineCap = 'round';
      g.strokeStyle = '#E3E9F4'; g.lineWidth = 24; g.beginPath(); g.arc(x + w / 2, y + h / 2, 105, 0, 7); g.stroke();
      g.strokeStyle = C.red; g.beginPath(); g.arc(x + w / 2, y + h / 2, 105, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 1.7); g.stroke();
      txt(g, Math.round(q * 85) + '%', x + w / 2, y + h / 2 + 18, 54, 800, C.ink);
    });
    card(560, 700, 430, 330, .45, [160, 0], (x, y, w, h) => {
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const on = ((r * 6 + c) * 7) % 5 === 0, q = P(lt, .6 + (r * 6 + c) * .04, .9 + (r * 6 + c) * .04); g.fillStyle = on ? (c % 2 ? C.blue2 : C.red) : '#E8EDF6'; g.globalAlpha = q * D; rrect(g, x + 40 + c * 60, y + 50 + r * 62, 46, 46, 10); g.fill(); }
      g.globalAlpha = D;
    });
    revealLines(g, ['Kendi işiniz.', 'Kendi markanız.', [['Güçlü bir altyapı', C.blue], ['.', C.red]]], { y: 1185, t, t0: d0 + .35, stagger: .45, color: C.ink, size: 84, weight: 800, lh: 1.16 });
    g.restore();
  }
}

/* ================= SAHNE 7 – Kariyer yolculuğu ================= */
function s7(g, t) {
  const s = SC.s7, lt = t - s.start, dur = s.end - s.start;
  const hy = 940, rise = eio(P(lt, 0, dur));
  g.fillStyle = vGrad(g, [[0, '#0B1E4A'], [.25, '#1D3F8C'], [.40, '#4F78C8'], [.47, '#E9A98A'], [.49, '#FFD9B0']], 0, H); g.fillRect(0, 0, W, hy + 5);
  const sunY = lerp(hy + 60, hy - 120, rise);
  glow(g, 540, sunY, 900, 'rgba(255,190,140,.55)'); glow(g, 540, sunY, 300, 'rgba(255,240,215,.95)');
  g.fillStyle = '#FFF6E8'; g.beginPath(); g.arc(540, sunY, 70, 0, 7); g.fill();
  g.save(); g.globalAlpha = .9; g.drawImage(cityDawn.c, -160 - lt * 4, hy - cityDawn.h + 4); g.restore();
  g.fillStyle = vGrad(g, [[0, 'rgba(255,210,170,0)'], [1, 'rgba(255,210,170,.35)']], hy - 90, hy); g.fillRect(0, hy - 90, W, 90);
  // zemin + yol
  g.fillStyle = vGrad(g, [[0, '#24407E'], [.2, '#13285A'], [1, '#060E26']], hy, H); g.fillRect(0, hy, W, H - hy);
  const vx = 540;
  const rd = g.createLinearGradient(0, hy, 0, H); rd.addColorStop(0, 'rgba(255,200,160,.55)'); rd.addColorStop(.25, 'rgba(90,110,170,.45)'); rd.addColorStop(1, 'rgba(30,45,90,.55)');
  g.fillStyle = rd; g.beginPath(); g.moveTo(vx - 10, hy); g.lineTo(vx + 10, hy); g.lineTo(W + 140, H); g.lineTo(-140, H); g.closePath(); g.fill();
  // kenar çizgileri (hareket)
  const zf = z => hy + 1000 / z;
  for (let i = 0; i < 26; i++) {
    const z = ((i * .9 - lt * 1.6) % 23.4 + 23.4) % 23.4 + 1.1; const y1 = zf(z), y2 = zf(z + .45); if (y1 > H + 50) continue;
    const s1 = 1 / z, s2 = 1 / (z + .45);
    g.fillStyle = `rgba(255,255,255,${.35 * clamp(4 / z)})`;
    [-1, 1].forEach(d => { g.beginPath(); g.moveTo(vx + d * 760 * s1 - 4 * s1 * 6, y1); g.lineTo(vx + d * 760 * s1 + 4 * s1 * 6, y1); g.lineTo(vx + d * 760 * s2 + 4 * s2 * 6, y2); g.lineTo(vx + d * 760 * s2 - 4 * s2 * 6, y2); g.closePath(); g.fill(); });
  }
  // kırmızı yol çizgisi
  g.save(); g.globalCompositeOperation = 'lighter'; const rg = g.createLinearGradient(0, hy, 0, H); rg.addColorStop(0, 'rgba(255,90,100,.9)'); rg.addColorStop(1, 'rgba(220,28,46,.9)');
  g.fillStyle = rg; g.beginPath(); g.moveTo(vx - 1, hy); g.lineTo(vx + 1, hy); g.lineTo(vx + 14, H); g.lineTo(vx - 14, H); g.closePath(); g.fill();
  g.globalAlpha = .35; g.beginPath(); g.moveTo(vx - 3, hy); g.lineTo(vx + 3, hy); g.lineTo(vx + 60, H); g.lineTo(vx - 60, H); g.closePath(); g.fill(); g.restore();
  // figürler (perspektif)
  const l0 = L('s7', 0).start, l1 = L('s7', 1).start, l2 = L('s7', 2).start;
  const walkers = [
    { xw: -.30, t0: l0 - .2, z0: 1.05, hair: 'long', h: 1.0 },
    { xw: .34, t0: l1 - .1, z0: 1.1, hair: 'short', h: 1.06, hairColor: '#4A5368', build: 1.1 },
    { xw: -.78, t0: l2 - .3, z0: 1.25, hair: 'short', h: 1.03 },
    { xw: .82, t0: l2 + .1, z0: 1.3, hair: 'bun', h: .97 },
  ];
  const list = walkers.map((w, i) => { const dt = t - w.t0; if (dt < 0) return null; const z = w.z0 + dt * .42 + .25 * (1 - Math.exp(-dt * 2)); return { ...w, z, dt, i }; }).filter(Boolean).sort((a, b) => b.z - a.z);
  list.forEach(w => {
    const y = zf(w.z), sc = 1 / w.z, x = vx + w.xw * 760 * sc;
    const a = clamp(w.dt * 2);
    g.save(); g.globalAlpha = .35 * a; g.fillStyle = '#020611'; g.beginPath(); g.ellipse(x, y, 120 * sc, 18 * sc, 0, 0, 7); g.fill(); g.restore();
    personLit(g, { x, y, h: 900 * sc * w.h, color: '#060D24', phase: w.dt * 6.6 + w.i, hair: w.hair, hairColor: w.hairColor, build: w.build || 1, alpha: a }, '#FFC9A0', .7, Math.max(2, 5 * sc));
    // ilk adım ışığı
    if (w.i === 0 && w.dt < 1.6) { const q = w.dt / 1.6; g.strokeStyle = `rgba(255,90,100,${.8 * (1 - q)})`; g.lineWidth = 4; g.beginPath(); g.ellipse(vx + w.xw * 760 / w.z0, zf(w.z0), 60 + q * 220, (60 + q * 220) * .22, 0, 0, 7); g.stroke(); }
  });
  // BUGÜN / YARIN
  const bq = eo(P(t, l2 + .5, l2 + 1.3)), yq = eo(P(t, L('s7', 3).start - .1, L('s7', 3).start + .8));
  if (bq > 0) { g.save(); g.globalAlpha = bq * (1 - .55 * yq); g.fillStyle = '#fff'; g.beginPath(); g.arc(vx, 1560, 12, 0, 7); g.fill(); txt(g, 'BUGÜN', vx + 40, 1574, 40, 700, '#fff', 'left', 12); g.restore(); }
  if (yq > 0) { g.save(); g.globalAlpha = yq; glow(g, vx, hy - 4, 120, 'rgba(255,66,86,.8)'); g.fillStyle = C.red; g.beginPath(); g.arc(vx, hy + 2, 11, 0, 7); g.fill(); txt(g, 'YARIN', vx, hy - 300, 56, 800, '#fff', 'center', 18); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(vx - 1, hy - 270, 2, 250 * yq); g.restore(); }
}

/* ================= SAHNE 8 – Final ================= */
function s8(g, t) {
  const s = SC.s8, lt = t - s.start;
  g.fillStyle = vGrad(g, [[0, '#FFFFFF'], [1, '#E9EEF7']]); g.fillRect(0, 0, W, H);
  glow(g, 540, 820, 900, 'rgba(31,107,255,.07)');
  particles(g, t, 4, 40, C.blue2, { a: .25, speed: 30, size: 4 });
  // dijital şehir silueti (çizgi)
  g.save(); g.translate(-100, 1920 - cityNear.h * .9); g.scale(.9, .9); g.strokeStyle = 'rgba(31,107,255,.22)'; g.lineWidth = 2.5;
  cityNear.outlines.forEach((o, i) => { if (o.x > 1500) return; strokePartial(g, o.pts, eio(P(t, s.start + i * .05, s.start + 1.8 + i * .05)) * (1 - .7 * P(t, LOGO_T, LOGO_T + 1))); });
  g.restore();
  const p = eo(P(t, s.start - .2, LOGO_T - .1));
  const conv = eio(P(t, LOGO_T - .6, LOGO_T + .6));
  const tgt = [540, 520];
  const mkPath = (ph, amp, side) => Array.from({ length: 140 }, (_, i) => { const u = i / 139; const y = lerp(2000, tgt[1], u); const a = amp * (1 - u) * (1 - u * .3); return [540 + side * a * Math.sin(u * Math.PI * 2.6 + ph) + side * 260 * (1 - u) * (1 - u), y]; });
  const pr = mkPath(0, 300, 1), pb = mkPath(.6, 300, -1);
  const fade = 1 - eio(P(t, LOGO_T + .1, LOGO_T + 1.2)) * .93;
  g.save(); g.lineCap = 'round'; g.globalAlpha = fade;
  [[pb, C.blue2], [pr, C.red]].forEach(([pts, col]) => {
    g.strokeStyle = col; g.globalAlpha = fade * .15; g.lineWidth = 30; strokePartial(g, pts, p);
    g.globalAlpha = fade; g.lineWidth = 9; strokePartial(g, pts, p);
    if (p > 0 && p < 1) { const [x, y] = pointAt(pts, p); glow(g, x, y, 60, col); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  });
  // yol üstündeki insanlar (noktalar)
  for (let i = 0; i < 10; i++) {
    const u = .08 + i * .085, pts = i % 2 ? pr : pb, q = P(p, u, u + .05); if (q <= 0) continue;
    const [x, y] = pointAt(pts, u); g.globalAlpha = fade * eo(q);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.strokeStyle = i % 2 ? C.red : C.blue2; g.lineWidth = 5; g.stroke();
  }
  g.restore();
  // birleşme patlaması
  const bq = P(t, LOGO_T - .05, LOGO_T + 1.4);
  if (bq > 0 && bq < 1) { g.strokeStyle = `rgba(220,28,46,${.6 * (1 - bq)})`; g.lineWidth = 6 * (1 - bq) + 1; g.beginPath(); g.arc(tgt[0], tgt[1], 20 + eo(bq) * 700, 0, 7); g.stroke(); g.strokeStyle = `rgba(31,107,255,${.5 * (1 - bq)})`; g.beginPath(); g.arc(tgt[0], tgt[1], 10 + eo(bq) * 520, 0, 7); g.stroke(); }
  const fl = P(t, LOGO_T - .1, LOGO_T + .5); if (fl > 0 && fl < 1) { g.fillStyle = `rgba(255,255,255,${Math.sin(fl * Math.PI) * .85})`; g.fillRect(0, 0, W, H); }
  // logo
  const lq = P(t, LOGO_T, LOGO_T + 1.2);
  if (lq > 0) {
    const zz = 1 + .025 * P(t, LOGO_T, s.end);
    g.save(); g.translate(540, 900); g.scale(zz, zz); g.translate(-540, -900);
    if (window.LOGO_IMG) {
      // balon yükselir, ardından yazı maskeyle açılır (logo.png: üst 430 px balon, alt kısım yazı)
      const im = window.LOGO_IMG, sc = 600 / im.width, top = 330, cut = 440;
      const bq = eoE(P(t, LOGO_T, LOGO_T + 1.4)), fl = Math.sin((t - LOGO_T) * 1.4) * 6 * bq;
      g.save(); g.globalAlpha = clamp(bq * 1.5); const bs = .9 + .1 * bq;
      g.translate(540, top + cut * sc / 2 + (1 - bq) * 140 + fl); g.scale(bs, bs);
      g.drawImage(im, 0, 0, im.width, cut, -im.width * sc / 2, -cut * sc / 2, im.width * sc, cut * sc); g.restore();
      const wq = eoE(P(t, LOGO_T + .45, LOGO_T + 1.5));
      if (wq > 0) {
        const wy = top + cut * sc, wh = (im.height - cut) * sc;
        g.save(); g.beginPath(); g.rect(0, wy, W, wh + 4); g.clip(); g.globalAlpha = clamp(wq * 1.3);
        g.drawImage(im, 0, cut, im.width, im.height - cut, 540 - im.width * sc / 2, wy + (1 - wq) * wh * .8, im.width * sc, wh); g.restore();
      }
    } else {
      revealLines(g, [[['RE', C.blue], ['/', C.red], ['MAX', C.blue]]], { y: 760, size: 190, weight: 900, t, t0: LOGO_T + .05, dur: 1.1, track: 2 });
      const bq2 = eio(P(t, LOGO_T + .35, LOGO_T + 1.2));
      g.fillStyle = C.red; g.fillRect(540 - 300 * bq2, 800, 300 * bq2, 10); g.fillStyle = C.blue; g.fillRect(540, 800, 300 * bq2, 10);
      revealLines(g, ['TARGET'], { y: 910, size: 78, weight: 300, t, t0: LOGO_T + .5, color: C.ink, track: 34, dur: 1.2 });
    }
    revealLines(g, ['Kendi işiniz. Güçlü bir ekip. Sürekli gelişim.'], { y: 1085, size: 40, weight: 500, t, t0: LOGO_T + 1.4, color: '#3A4A6E', track: 1 });
    const cq = eback(P(t, LOGO_T + 2.3, LOGO_T + 3.0));
    if (cq > 0) {
      g.save(); g.translate(540, 1225); g.scale(cq, cq);
      g.shadowColor = 'rgba(220,28,46,.35)'; g.shadowBlur = 40; g.shadowOffsetY = 12; g.fillStyle = C.red; rrect(g, -440, -54, 880, 108, 54); g.fill(); g.shadowColor = 'transparent';
      txt(g, 'Kariyer yolculuğunuzu birlikte planlayalım.', 0, 13, 36, 700, '#fff', 'center', .5);
      g.restore();
      const sh = P(t, LOGO_T + 3.2, LOGO_T + 4.2); if (sh > 0 && sh < 1) { g.save(); rrect(g, 100, 1171, 880, 108, 54); g.clip(); const gx = lerp(0, W + 200, sh); const sg = g.createLinearGradient(gx - 160, 0, gx, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.45)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(gx - 160, 1165, 160, 120); g.restore(); }
    }
    revealLines(g, ['İZMİR'], { y: 1400, size: 30, weight: 600, t, t0: LOGO_T + 3.0, color: '#8592B0', track: 14 });
    g.restore();
  }
}


/* ---------- altyazı ---------- */
const SUBS = (() => {
  const out = [];
  const fix = w => w.replace(/^Rimeks$/, 'RE/MAX').replace(/^Targıt/, 'Target');
  TL.scenes.forEach(sc => sc.lines.forEach(l => {
    const ws = l.words.map(([a, b, w]) => [a, b, fix(w)]);
    const chunks = []; let cur = [];
    ws.forEach(w => { const len = cur.map(x => x[2]).join(' ').length + w[2].length + 1; if (cur.length && len > 30) { chunks.push(cur); cur = [w]; } else cur.push(w); });
    if (cur.length) chunks.push(cur);
    if (chunks.length > 1 && chunks[chunks.length - 1].map(x => x[2]).join(' ').length < 9) { const last = chunks.pop(); chunks[chunks.length - 1].push(...last); }
    chunks.forEach((c, i) => out.push({ s: c[0][0], e: i + 1 < chunks.length ? chunks[i + 1][0][0] : c[c.length - 1][1] + .15, text: c.map(x => x[2]).join(' ') }));
  }));
  return out;
})();
window.SUBS = SUBS;
function drawSubs(g, t) {
  const cur = SUBS.find(s => t >= s.s - .05 && t < s.e + .12); if (!cur) return;
  const a = clamp((t - cur.s + .05) / .12) * clamp((cur.e + .12 - t) / .12);
  g.save(); g.font = font(40, 600); g.letterSpacing = '0.5px'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(cur.text).width + 56, y = 1640;
  g.globalAlpha = a * .62; g.fillStyle = '#050C1E'; rrect(g, 540 - w / 2, y - 34, w, 68, 34); g.fill();
  g.globalAlpha = a; g.fillStyle = '#FFFFFF'; g.fillText(cur.text, 540, y + 2);
  g.restore();
}

/* ================= kompozisyon ================= */
const SCENES = [s1, s2, s3, s4, s5, s6, s7, s8];
const TRANS = ['white', 'wipe', 'zoom', 'iris', 'push', 'white', 'white'];
const TD = .8;
const subs = {};
function sub(k) { if (!subs[k]) subs[k] = mk(W, H).getContext('2d'); return subs[k]; }
function drawScene(i, g, t) { g.save(); SCENES[i](g, t); g.restore(); }
function render(t) {
  const S = TL.scenes; let i = S.findIndex(s => t < s.end); if (i < 0) i = S.length - 1;
  const g = X; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // geçiş kontrolü
  let tr = null;
  for (let k = 0; k < S.length - 1; k++) { const B = S[k + 1].start; if (Math.abs(t - B) < TD / 2) tr = { k, p: (t - (B - TD / 2)) / TD }; }
  if (!tr) drawScene(i, g, t);
  else {
    const A = sub('A'), Bc = sub('B'); A.clearRect(0, 0, W, H); Bc.clearRect(0, 0, W, H);
    drawScene(tr.k, A, t); drawScene(tr.k + 1, Bc, t);
    const e = eio(tr.p), type = TRANS[tr.k];
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (type === 'white') {
      g.drawImage(e < .5 ? A.canvas : Bc.canvas, 0, 0);
      g.fillStyle = `rgba(255,255,255,${Math.sin(Math.PI * tr.p) * .95})`; g.fillRect(0, 0, W, H);
    } else if (type === 'zoom') {
      g.save(); g.globalAlpha = 1; const sa = 1 + .25 * e; g.translate(540, 960); g.scale(sa, sa); g.translate(-540, -960); g.drawImage(A.canvas, 0, 0); g.restore();
      g.save(); g.globalAlpha = e; const sb = 1.15 - .15 * e; g.translate(540, 960); g.scale(sb, sb); g.translate(-540, -960); g.drawImage(Bc.canvas, 0, 0); g.restore();
    } else if (type === 'wipe') {
      g.drawImage(A.canvas, 0, 0);
      const off = lerp(-700, W + 900, e);
      const poly = (o) => { g.beginPath(); g.moveTo(-200, H + 200); g.lineTo(-200, H - o - 200); g.lineTo(W + 200, H - o - 200 - 900); g.lineTo(W + 200, H + 200); g.closePath(); };
      g.save(); poly(off + 0 - 400); g.clip(); g.drawImage(Bc.canvas, 0, 0); g.restore();
      g.save(); g.strokeStyle = C.red; g.lineWidth = 14; g.beginPath(); g.moveTo(-200, H - off + 400 - 200); g.lineTo(W + 200, H - off + 400 - 1100); g.stroke(); g.restore();
    } else if (type === 'iris') {
      g.drawImage(A.canvas, 0, 0);
      const r = e * 1300; g.save(); g.beginPath(); g.arc(540, 1000, r, 0, 7); g.clip(); g.drawImage(Bc.canvas, 0, 0); g.restore();
      g.strokeStyle = `rgba(255,255,255,${1 - e})`; g.lineWidth = 8; g.beginPath(); g.arc(540, 1000, r, 0, 7); g.stroke();
    } else if (type === 'push') {
      g.drawImage(A.canvas, 0, -H * e); g.drawImage(Bc.canvas, 0, H * (1 - e));
      g.fillStyle = C.red; g.fillRect(0, H * (1 - e) - 6, W, 12);
    }
  }
  // grain + vinyet
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .07; g.drawImage(grains[Math.floor(t * 30) % 4], 0, 0, W, H); g.restore();
  const vg = g.createRadialGradient(540, 960, 600, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,10,.22)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  drawSubs(g, t);
  g.restore();
}
window.render = render;
window.DURATION = TL.duration;
window.ready = (async () => {
  const ws = [200, 300, 400, 500, 600, 700, 800, 900];
  await Promise.all(ws.map(w => document.fonts.load(`${w} 40px IDisp`, 'ĞÜŞİÖÇğüşıöç')));
  await new Promise(r => { const im = new Image(); im.onload = () => { window.LOGO_IMG = im; r(); }; im.onerror = () => r(); if (!window.LOGO_DATA) return r(); im.src = window.LOGO_DATA; });
  render(0); return true;
})();
