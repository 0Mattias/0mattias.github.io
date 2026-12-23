/* 0mattias.github.io · the ground
   What lies under the meadow, knitted all the way down: the soil under
   the turf, where a cell the roots hold is in anaphase, its chromosomes
   drawn apart as the reader comes; beds of clay that part
   round what they remember; a cave over lava, and a way through it; cold
   rock; and, out at the other side of the world, the night. The words
   stand in the hollows.

   Nothing of it is a picture that is fetched. Every stitch is given its
   colour here, from noise, for the page as it is laid out on this screen,
   so the beds bend round these words at this size; and the colours are
   knitted as the loom knits (knit.js, FABRIC): which stitch's yarn lies on
   top at each px is worked out as the loom works it out, and the light
   on it is the relief the hero's still wears (stills/knit.webp), laid on
   as the stylesheet lays that. It asks for no WebGL, so the page is the
   same with and without.

   This one file is run twice: by the page, which measures, and lays the
   ground in strips as they come near; and by a worker of its own, which
   does the knitting, so that the page never waits for it. Where there can
   be no worker the page knits for itself.

   A thread, the one the name is sewn with, runs down through all of it as
   the page is read, a needle at its end: round the words, along the beds,
   through the cave by the cheapest way there is (A star over the very
   cave the stitches draw, as Baritone would find it), and under the
   address at the foot. With reduced motion it is there from the first. */

(function () {
'use strict';

/* ------------------------------------------------------------- the noise */

var RHO = 0.8;
function hash(x, y, s) {
  var h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise(x, y, s) {
  var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  u = u * u * u * (u * (6 * u - 15) + 10); v = v * v * v * (v * (6 * v - 15) + 10);
  var a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o, s) {
  var t = 0, a = 0.5, n = 0;
  for (var k = 0; k < o; k++) { t += a * noise(x, y, s + k); n += a; a *= 0.5; var q = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = q; }
  return t / n;
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function ss(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function hex(h) { return [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return Math.pow(v, 2.2); }); }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }

/* tubes: curves with a round body, splatted into maps of height, light and colour */
function Tubes(W, H) { this.W = W; this.H = H; this.z = new Float32Array(W * H).fill(-1); this.c = new Float32Array(W * H * 3); this.a = new Float32Array(W * H); this.sh = new Float32Array(W * H); }
Tubes.prototype.draw = function (pts, r0, r1, col, alpha, lift) {
  var W = this.W, H = this.H, n = pts.length;
  for (var i = 0; i < n - 1; i++) {
    var p = pts[i], q = pts[i + 1], f = i / Math.max(n - 2, 1), r = r0 + (r1 - r0) * f, R = r + 1.6;
    var x0 = Math.max(0, Math.floor(Math.min(p[0], q[0]) - R)), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0], q[0]) + R));
    var y0 = Math.max(0, Math.floor((Math.min(p[1], q[1]) - R) / RHO)), y1 = Math.min(H - 1, Math.ceil((Math.max(p[1], q[1]) + R) / RHO));
    var dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy || 1e-6;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var X = x + 0.5 - p[0], Y = (y + 0.5) * RHO - p[1], t = clamp((X * dx + Y * dy) / L, 0, 1), ex = X - t * dx, ey = Y - t * dy, d = Math.sqrt(ex * ex + ey * ey), k = y * W + x;
      var cov = clamp((r - d) / 0.9 + 0.5, 0, 1) * alpha;
      /* the shade it casts, down and to the right */
      if (d < R + 1) this.sh[k] = Math.max(this.sh[k], 0.6 * alpha * clamp(1 - (d - r) / 2.2, 0, 1));
      if (cov <= 0) continue;
      var z = (lift || 0) + Math.sqrt(Math.max(r * r - d * d, 0));
      if (z < this.z[k] && this.a[k] > 0.5) continue;
      if (cov < this.a[k] && z < this.z[k] + 0.2) continue;
      var nx = ex / Math.max(r, 0.8), ny = ey / Math.max(r, 0.8), nz = Math.sqrt(Math.max(1 - nx * nx - ny * ny, 0)), l = clamp(-0.52 * nx - 0.62 * ny + 0.62 * nz, 0, 1);
      var lit = 0.34 + 0.86 * l + 0.5 * Math.pow(l, 8);
      this.z[k] = z; this.a[k] = Math.max(cov, this.a[k]);
      this.c[k * 3] = col[0] * lit; this.c[k * 3 + 1] = col[1] * lit; this.c[k * 3 + 2] = col[2] * lit;
    }
  }
};
function bez(a, b, c, d, n) {
  var o = [];
  for (var i = 0; i <= n; i++) { var t = i / n, u = 1 - t; o.push([0, 1].map(function (k) { return u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]; })); }
  return o;
}

/* ------------------------------------------------------------- the cell */
/* Where the cell in anaphase lies and how it is made, in stitches from its
   middle: u runs from pole to pole, along the page or, where that is
   narrow, down it; v runs across. The ground hollows itself out for it, and
   the page sews it in (its chromosomes by satin, below). */
var DYES = ['#a14d70', '#e0a043', '#d5533c', '#ecdcbc', '#6f9a9c', '#e28d72'];
function plan(L) {
  var e = L.eye.cell, wide = L.wide, hw = e[2], hh = e[3] * RHO, p = { cx: e[0], cy: e[1] * RHO, wide: wide, a: wide ? hw : hh, b: wide ? hh : hw, on: [] };
  var A = clamp(p.a * 0.45, wide ? 9 : 7.5, 14), n = wide ? 6 : 5, V = wide ? p.b * 1.16 : Math.min(p.b * 0.84, L.W / 2 - 8), far = 0, i;
  var arms = [[0.86, 0.5], [1.12, 0.74], [0.8, 0.72], [1.08, 0.44], [0.94, 0.8], [0.7, 0.48]], sit = [-1, -0.62, -0.2, 0.21, 0.64, 1];
  if (!wide) sit = [-1, -0.52, 0, 0.5, 1];
  p.A = A;
  for (i = 0; i < n; i++) {
    var v = sit[i] * V, mid = 1 - ss(0.35, 0.95, Math.abs(sit[i])), w = arms[i];
    var c = { v: v, la: w[0] * A, lb: w[1] * A, r: (wide ? 1.85 : 1.7) * (0.88 + 0.24 * hash(i, 1, 91)) * (A / 14 * 0.3 + 0.7), dye: DYES[i], up: i % 2 ? 1 : -1, lean: sit[i], seed: i };
    /* the tips stand clear of the words, and the middle ones furthest out */
    c.u = p.a * (0.82 + 0.13 * mid) + Math.max(c.la, c.lb) * 0.8 + (hash(i, 2, 91) - 0.5) * 2.4;
    far = Math.max(far, c.u);
    p.on.push(c);
  }
  p.pole = far + A * (wide ? 0.72 : 0.62);
  p.len = p.pole + A * (wide ? 0.62 : 0.5) + 2;
  p.wid = Math.min(p.b * 1.5 + (wide ? 9.5 : 5), L.W / 2 - 1.6);
  p.nip = wide ? 0.13 : 0.045;
  return p;
}
/* how far outside the cell's wall a place is, near enough, less than none
   within; and which way is out */
function wall(p, x, Y) {
  function F(x, Y) {
    var u = p.wide ? x - p.cx : Y - p.cy, v = p.wide ? Y - p.cy : x - p.cx, q = u / (p.len * 0.27);
    /* it has begun to draw in round its middle; no wall is quite even */
    var w = p.wid * (1 - p.nip * Math.exp(-q * q)) * (1 + 0.05 * (noise(u * 0.07 + 9, v > 0 ? 3 : 8, 92) - 0.5));
    return Math.pow(Math.pow(Math.abs(u) / p.len, 2.5) + Math.pow(Math.abs(v) / w, 2.5), 0.4);
  }
  var f = F(x, Y), gx = F(x + 0.3, Y) - f, gy = F(x, Y + 0.3) - f, g = Math.sqrt(gx * gx + gy * gy) + 1e-6;
  return [(f - 1) * 0.3 / g, gx / g, gy / g];
}

/* One daughter chromosome: from its centromere, which leads to the pole at
   -u, two arms trail, no two alike. As places along it: [x, y, radius, how
   far along], in px of z to a stitch */
function arms(c, side, z, wide) {
  var out = [], half = [[], []], k, s, S;
  for (k = 0; k < 2; k++) {
    var len = k ? c.lb : c.la, dir = (k ? -1 : 1) * c.up, x = 0, y = 0, sd = c.seed * 4 + k * 2 + (side > 0 ? 1 : 0), n = Math.ceil(len * z / 1.4);
    var bend = c.r * (1.15 + 0.7 * hash(sd, 3, 93)), end = 0.02 + 0.24 * hash(c.seed * 2 + k, 4, 93), flick = (hash(sd, 5, 93) - 0.42) * 0.9;
    for (s = 0; s <= n; s++) {
      var t = s / n, l = t * len;
      /* leaving the centromere across the way it is pulled, then dragged */
      var an = end + (1.5 - end) * Math.exp(-l / bend) + flick * t * t + 0.35 * (noise(l * 0.22, sd, 94) - 0.5);
      if (s) { x += Math.cos(an) * len / n; y += dir * Math.sin(an) * len / n; }
      var tip = 1 - t, r = c.r * (1 - 0.36 * Math.exp(-l * l / (c.r * c.r * 0.4))) * (1 - 0.2 * t) * Math.sqrt(1 - Math.pow(1 - Math.min(tip * len / c.r, 1), 2) * 0.72) * (1 + 0.09 * (noise(l * 0.5, sd + 40, 95) - 0.5));
      half[k].push([x, y, r, k ? -l : l]);
    }
  }
  var lean = c.lean * (wide ? 0.24 : 0.16), cs = Math.cos(lean), sn = Math.sin(lean);
  half[1].reverse().concat(half[0].slice(1)).forEach(function (q) {
    var u = q[0] * cs + q[1] * sn, v = q[1] * cs - q[0] * sn;
    if (side > 0) u = -u;
    out.push(wide ? [u * z, v * z, q[2] * z, q[3] * z] : [v * z, u * z, q[2] * z, q[3] * z]);
  });
  return out;
}

/* A shape along a line of places filled in with satin stitch: threads laid
   side by side across it over a padding, each with its own light, and the
   shade it casts on the cloth. pitch is a thread's width in px */
function satin(pts, dye, pitch, seed) {
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, big = 0, i, k;
  pts.forEach(function (q) { x0 = Math.min(x0, q[0] - q[2]); x1 = Math.max(x1, q[0] + q[2]); y0 = Math.min(y0, q[1] - q[2]); y1 = Math.max(y1, q[1] + q[2]); big = Math.max(big, q[2]); });
  var pad = Math.ceil(big * 0.9) + 2;
  x0 = Math.floor(x0) - pad; y0 = Math.floor(y0) - pad;
  var w = Math.ceil(x1) + pad - x0, h = Math.ceil(y1) + pad - y0, near = new Float32Array(w * h).fill(9), who = new Int16Array(w * h).fill(-1), al = new Float32Array(w * h), px = new Uint8ClampedArray(w * h * 4);
  for (i = 0; i < pts.length; i++) {
    var p = pts[i], r = p[2], R = r + 1.5, cx = p[0] - x0, cy = p[1] - y0;
    for (var y = Math.floor(cy - R); y <= cy + R; y++) for (var x = Math.floor(cx - R); x <= cx + R; x++) {
      var dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy) / r;
      k = y * w + x;
      if (d < near[k]) { near[k] = d; who[k] = i; }
    }
  }
  var c = hex(dye), light = [-0.5, -0.62, 0.605];
  for (k = 0; k < w * h; k++) {
    if ((i = who[k]) < 0) continue;
    p = pts[i]; r = p[2];
    var a = pts[Math.max(i - 2, 0)], b = pts[Math.min(i + 2, pts.length - 1)], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.sqrt(tx * tx + ty * ty) || 1;
    tx /= tl; ty /= tl;
    var ex = (k % w) + 0.5 + x0 - p[0], ey = Math.floor(k / w) + 0.5 + y0 - p[1], across = (ex * -ty + ey * tx) / r, s = p[3] + ex * tx + ey * ty;
    /* the threads lie a little aslant, and bow over the padding */
    var ph = (s + across * r * 0.42 - across * across * r * 0.1) / pitch, id = Math.floor(ph), f = ph - id, g = Math.sqrt(Math.max(1 - (2 * f - 1) * (2 * f - 1), 0)), own = hash(id, seed, 96);
    var edge = r * (0.985 + 0.03 * own) + 0.35 * (g - 0.6), m = (edge - near[k] * r) + 0.5;
    if (m <= 0) continue;
    al[k] = Math.min(m, 1);
    var nx = ex / r, ny = ey / r, q = Math.min(nx * nx + ny * ny, 1), nz = Math.sqrt(1 - q), tilt = (f - 0.5) * 0.95;
    nx = nx * 0.92 + tx * tilt; ny = ny * 0.92 + ty * tilt;
    var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, lam = Math.max((nx * light[0] + ny * light[1] + nz * light[2]) / nl, 0), hz = Math.max((nx * -0.28 + ny * -0.35 + nz * 0.89) / nl, 0);
    var lit = (0.2 + 0.98 * lam) * (0.52 + 0.48 * g) * (0.9 + 0.2 * own) * (0.72 + 0.28 * nz), sh = 0.2 * Math.pow(hz, 16) * g + 0.05 * lam * g;
    for (i = 0; i < 3; i++) px[k * 4 + i] = 255 * Math.pow(clamp(c[i] * lit + sh * (0.45 + 0.55 * c[i]), 0, 1), 1 / 2.2);
  }
  /* the shade: its own shape, down and to the right, and soft */
  var sx = Math.round(big * 0.24), sy = Math.round(big * 0.4), sr = Math.max(1, Math.round(big * 0.26)), sd = al;
  for (var pass = 0; pass < 2; pass++) sd = blur(blur(sd, w, h, sr, 1, w), h, w, sr, w, 1);
  for (k = 0; k < w * h; k++) {
    var u = (k % w) - sx, v = Math.floor(k / w) - sy, dark = u >= 0 && v >= 0 ? 0.62 * sd[v * w + u] : 0, A = al[k] + dark * (1 - al[k]);
    if (!A) continue;
    for (i = 0; i < 3; i++) px[k * 4 + i] = (px[k * 4 + i] * al[k] + [10, 4, 6][i] * dark * (1 - al[k])) / A;
    px[k * 4 + 3] = 255 * A;
  }
  return { px: px, w: w, h: h, x: x0, y: y0 };
}
/* a running mean along lines of n, step apart, m of them, skip apart */
function blur(a, n, m, r, step, skip) {
  var o = new Float32Array(a.length), z = 2 * r + 1;
  for (var j = 0; j < m; j++) {
    var at = j * skip, t = 0, i;
    for (i = 0; i < r && i < n; i++) t += a[at + i * step];
    for (i = 0; i < n; i++) {
      if (i + r < n) t += a[at + (i + r) * step];
      if (i - r - 1 >= 0) t -= a[at + (i - r - 1) * step];
      o[at + i * step] = t / z;
    }
  }
  return o;
}
/* all that is sewn in satin for a cell, z px to a stitch: a pair at a
   time, then the two short barrels each pole is gathered on */
function embroider(p, z, pitch) {
  var o = [];
  p.on.forEach(function (c, i) { [-1, 1].forEach(function (s) { o.push(satin(arms(c, s, z, p.wide), c.dye, pitch, i * 2 + s)); }); });
  [0.5, 2.1].forEach(function (an, j) {
    var q = [], l = p.A * 0.085;
    for (var i = -8; i <= 8; i++) q.push([Math.cos(an) * l * z * i / 8, Math.sin(an) * l * z * i / 8, z * p.A * 0.04 * (1 - 0.1 * Math.pow(i / 8, 8)), l * z * i / 8]);
    o.push(satin(q, j ? '#d99a4a' : '#e9c07a', pitch * 0.8, 77 + j));
  });
  return o;
}

/* ----------------------------------------------------------- the ground */
/* What lies where, for a page laid out as L says: the places of its strata
   in rows, and of the words in them in stitches and rows from its top left
   corner. Gives back a function of a stitch, its colour in linear light. */
function dig(L) {
  var W = L.W, H = L.H;
  var wide = L.wide, T = new Tubes(W, L.memory[0] + 24), i, k, side;
  var P = plan(L), seen = P.wide ? [P.len + 24, P.wid + 24] : [P.wid + 24, P.len + 24];
  function by(x, Y) { return Math.abs(x - P.cx) < seen[0] && Math.abs(Y - P.cy) < seen[1] ? wall(P, x, Y) : null; }
  /* roots from the turf, which feel their way round the cell; those that
     come to its wall run along it, and are its wall */
  var top = L.first * RHO;
  for (i = 0; i < W / 2.7; i++) {
    var x = hash(i, 1, 5) * W, y = top - 1, len = 9 + 62 * Math.pow(hash(i, 2, 5), 1.9), pts = [], a = (hash(i, 3, 5) - 0.5) * 0.7, held = 0;
    for (k = 0; k < len; k++) {
      pts.push([x, y]);
      a += (hash(i * 131 + k, 4, 5) - 0.5) * 0.5 - a * 0.07;
      var o = by(x, y);
      if (o && o[0] < 5) {
        /* along the wall, whichever way it was going */
        var way1 = Math.sin(a) * -o[2] + Math.cos(a) * o[1], tx = -o[2] * (way1 < 0 ? -1 : 1), ty = o[1] * (way1 < 0 ? -1 : 1), g1 = ss(5, 1, o[0]);
        if (ty < -0.1) { tx = -tx; ty = -ty; }
        a += (Math.atan2(tx, ty) - a) * 0.55 * g1;
        x += o[1] * Math.max(0.9 - o[0], 0) * 0.6;
        y += o[2] * Math.max(0.9 - o[0], 0) * 0.6;
        if (!held++) len += 26;
      }
      x += Math.sin(a) * 1.1;
      y += Math.cos(a) * 1.1;
    }
    T.draw(pts, 0.5 + 0.5 * hash(i, 6, 5), 0.18, mul(mix(hex('#a98659'), hex('#7c5a3c'), hash(i, 7, 5)), 0.72), 0.78, -2);
  }

  var soilA = hex('#24160f'), soilB = hex('#5b3a23');
  var beds = ['#7d3b26', '#c98a4b', '#a2552f', '#e2bd83', '#5d2f27', '#b8703c', '#d9a765', '#4b4a4d', '#8c9390', '#6b3324', '#cf9250', '#efd9ae', '#93482b', '#3b2a2b'].map(hex);
  var walls = [hex('#7a2a22'), hex('#3d1213')], air = hex('#190609'), lava = hex('#ff7a1c'), hot = hex('#ffe08a');
  var rockA = hex('#262a38'), rockB = hex('#11131f'), night = hex('#0b1024'), milk = hex('#8f9cc9');
  var INK = hex('#321a13'), QUARTZ = hex('#d8c3c6'), AGATE = ['#dcb37a', '#a94f2c', '#e6c998', '#6a2d25', '#c67c3e'].map(hex);
  var m = L.eye.memory, cv = L.eye.cave;
  var PLASM = hex('#2a1317'), GLOW = hex('#5f2c2b'), WALL = hex('#d9a184');
  function soil(x, Y) {
    var o = by(x, Y), out = o ? o[0] : 99;
    if (out < 0) return plasm(x, Y, o);
    /* pressed out of its way, the soil lies along the wall */
    var sq = out < 24 ? 5.5 * Math.exp(-out / 7) : 0, X = sq ? x - o[1] * sq * 1.6 : x, Z = sq ? Y - o[2] * sq * 1.6 : Y;
    var h = fbm(X * 0.11, Z * 0.11, 4, 21), g = fbm((X + 0.9) * 0.11, (Z + 0.9) * 0.11, 4, 21), l = 1 + 7 * (h - g);
    if (sq) l += 0.4 * Math.exp(-out / 6) * Math.sin(out * 1.7 + 5 * noise(x * 0.06, Y * 0.06, 25));
    var c = mul(mix(soilA, soilB, ss(0.25, 0.8, h) * 0.8), clamp(l, 0.35, 1.9));
    /* stones */
    var S = 9, ci = Math.floor(x / S), cj = Math.floor(Y / S);
    for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) {
      var q = ci + a, w = cj + b;
      if (hash(q, w, 31) > 0.34) continue;
      if (o) { var st = by((q + 0.2 + 0.6 * hash(q, w, 33)) * S, (w + 0.2 + 0.6 * hash(q, w, 34)) * S); if (st && st[0] < 4.4) continue; }
      var r = 1 + 2.9 * Math.pow(hash(q, w, 32), 1.6), ex = x - (q + 0.2 + 0.6 * hash(q, w, 33)) * S, ey = (Y - (w + 0.2 + 0.6 * hash(q, w, 34)) * S) * 1.25, d = Math.sqrt(ex * ex + ey * ey) / r * (0.86 + 0.28 * noise(ex * 0.5 + q, ey * 0.5 + w, 35));
      if (d < 1.12) {
        var nz = Math.sqrt(Math.max(1 - d * d, 0)), li = clamp((-0.5 * ex - 0.62 * ey) / r + 0.62 * nz, 0, 1), cs = mix(hex('#8d7f70'), hex('#b98f68'), hash(q, w, 36));
        c = mix(c, mul(cs, 0.16 + 0.9 * li), 1 - ss(0.95, 1.12, d));
      } else if (d < 1.6 && ex + ey > 0) c = mul(c, 0.7);
    }
    if (out < 9) {
      /* the lip of the hollow: lit where it turns to the light */
      var turn = o[1] * 0.6 + o[2] * 0.75;
      c = mul(c, 1 - 0.4 * Math.exp(-out / 2.5) + 0.35 * Math.max(turn, 0) * Math.exp(-out / 1.6));
    }
    return c;
  }
  /* within the cell: deep, and lit from its poles */
  function plasm(x, Y, o) {
    var d = -o[0], u = P.wide ? x - P.cx : Y - P.cy, v = P.wide ? Y - P.cy : x - P.cx, q = Math.abs(u) - P.pole, near = Math.exp(-(q * q + v * v) / (P.A * P.A * 1.7));
    var n = fbm(x * 0.06, Y * 0.06, 4, 26), c = mix(PLASM, GLOW, clamp(0.55 * (n - 0.3) + 0.5 * near + 0.22 * Math.exp(-d / 7), 0, 1));
    /* grains adrift in it */
    if (hash(Math.floor(x), Math.floor(Y / RHO), 27) > 0.97) c = add(c, WALL, 0.015 + 0.035 * hash(Math.floor(x), Math.floor(Y / RHO), 28));
    /* the shade of the lip over it, up and to the left; the light it catches across from that */
    var turn = -(o[1] * 0.6 + o[2] * 0.75);
    c = mul(c, 1 - 0.72 * clamp(turn + 0.35, 0, 1) * Math.exp(-d / 5));
    c = add(c, WALL, 0.16 * Math.max(-turn, 0) * Math.exp(-d / 2.6));
    /* the wall itself, two stitches, now thicker, now thinner */
    return mix(c, mul(WALL, 0.2 + 0.36 * noise(x * 0.16, Y * 0.16, 29) + 0.24 * Math.max(-turn, 0)), 0.8 * ss(1.9, 0.7, d));
  }
  function strata(x, Y) {
    /* the beds run round the words as water runs round a stone, and the
       one that meets it opens, and is the geode's own banding */
    var H1 = m[3] * RHO * 1.14, ex = (x - m[0]) / (m[2] * (wide ? 1.15 : 1.02)), ey = (Y - m[1] * RHO) / H1, q = ex * ex + ey * ey, rough = fbm(x * 0.05, Y * 0.07, 3, 48) - 0.5;
    q *= 1 + 0.5 * rough;
    if (q < 1) return druse(x, Y, ex, ey, q);
    var f = 1 - 1 / q, s = ey * f * H1 * 0.92, wild = ss(1.1, 6, q);
    s += (17 * (fbm(x * 0.016, Y * 0.02, 3, 41) - 0.5) + x * 0.05 - m[0] * 0.05) * wild + 1.6 * (fbm(x * 0.09, Y * 0.12, 3, 44) - 0.5) * (0.25 + 0.75 * wild);
    var lam = 0.86 + 0.3 * (fbm(x * 0.35, Y * 0.35, 2, 46) - 0.5), c;
    /* fine bands along the seam it grew in, wider the further off */
    var sa = Math.sqrt(Math.abs(s) * 3.2 + 0.05) + 0.3 + 0.3 * rough, vein = 4 + 1.6 * (noise(x * 0.05, 5, 40) - 0.5) - 1.2 * ss(3, 14, q);
    if (sa < vein) {
      var ri = sa * 1.5 + 0.5 * noise(x * 0.1, s > 0 ? 4 : 9, 39) + 3, rj = Math.floor(ri);
      return mul(AGATE[rj % 5], (0.74 + 0.3 * hash(rj, s > 0 ? 1 : 2, 38)) * lam * (sa > vein - 0.7 ? 0.7 : 1));
    }
    var S = 5.2, b = Math.floor(s / S), t = s / S - b, cut = 0.25 + 0.5 * hash(b, 0, 42), sub = t > cut ? 1 : 0;
    var id = hash(b, sub, 43), edge = Math.min(Math.abs(t - cut), t, 1 - t) * S, depth = sub ? (t - cut) / (1 - cut) : t / cut;
    lam += 0.26 * noise(s * 2.6, x * 0.02, 45);
    c = beds[Math.floor(id * beds.length)];
    return mul(c, lam * (1.16 - 0.5 * depth) * (edge < 0.45 ? 0.72 : 1));
  }
  /* the hollow of the geode: its bands go on inward, then small crystals
     that catch what light there is, then dark */
  function druse(x, Y, ex, ey, q) {
    var deep1 = (1 - Math.sqrt(q)) * (wide ? 25 : 17) + 1.6 * (noise(x * 0.13, Y * 0.16, 36) - 0.5), ink = mul(INK, 0.75 + 0.5 * fbm(x * 0.08, Y * 0.08, 3, 47));
    if (deep1 < 1.6) return mul(AGATE[deep1 < 0.7 ? 3 : 1], 0.62);
    var gone = ss(1.6, 3.4 + 5 * noise(x * 0.09, Y * 0.12, 37), deep1), S = 2.6, ci = Math.floor(x / S), cj = Math.floor(Y / S), best = 9, id = 0;
    if (gone >= 1) return ink;
    for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) {
      var dx = x / S - ci - a - hash(ci + a, cj + b, 80), dy = Y / S - cj - b - hash(ci + a, cj + b, 81), d = dx * dx + dy * dy;
      if (d < best) { best = d; id = hash(ci + a, cj + b, 82); }
    }
    return mix(mul(QUARTZ, 0.06 + (wide ? 0.36 : 0.2) * id * id), ink, gone);
  }
  var lavaY = (L.cave[1] - 15) * RHO;
  function field(x, Y) {
    var wx = x + 9 * (fbm(x * 0.03, Y * 0.03, 2, 51) - 0.5), wy = Y + 9 * (fbm(x * 0.03, Y * 0.03, 2, 52) - 0.5);
    var v = fbm(wx * 0.034, wy * 0.05, 4, 53) - 0.5;
    var ex = (x - cv[0]) / (cv[2] * 1.12), ey = (Y - cv[1] * RHO) / (cv[3] * RHO * 1.12), q = ex * ex + ey * ey;
    v += 0.34 * Math.exp(-q * q * 0.62);
    v += 0.22 * Math.exp(-Math.pow((Y - lavaY) / 9, 2));
    v -= 0.34 * (1 - ss(-24, 10, Y - L.cave[0] * RHO));
    return v - 0.03;
  }
  /* clay as the heat below has left it: red, then near black */
  function baked(x, Y) {
    var c = strata(x, Y), h = ss(-46, 34, Y - L.cave[0] * RHO + 26 * (fbm(x * 0.035, Y * 0.05, 3, 49) - 0.5)), l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2];
    return mix([c[0] * (1 - 0.3 * h), c[1] * (1 - 0.75 * h), c[2] * (1 - 0.93 * h)], [0.03 + l * 0.6, 0.008 + l * 0.12, 0.008 + l * 0.08], h);
  }
  function cave(x, Y) {
    var v = field(x, Y), gx = field(x + 1, Y) - v, gy = field(x, Y + 1) - v, gl = Math.sqrt(gx * gx + gy * gy) + 1e-5;
    var up = lavaY - Y, glow = Math.exp(-Math.max(up, 0) / 26), n = fbm(x * 0.2, Y * 0.2, 3, 54);
    var top = lavaY + 0.9 * Math.sin(x * 0.13) + 1.4 * (noise(x * 0.09, 1, 57) - 0.5), bed = lavaY + 9 + 7 * (fbm(x * 0.04, 2, 3, 58) - 0.5) * 2;
    if (Y > bed) return deep(x, Y, bed);
    if (Y > top) {
      /* a dark crust, cracked, and the light coming through it */
      var wq = fbm(x * 0.05, Y * 0.16, 3, 55), cr = Math.abs(noise(x * 0.12 + 3 * wq, Y * 0.34, 60) - 0.5) * 2, hotq = Math.exp(-(Y - top) / 1.5);
      var ck = Math.pow(1 - cr, 5) + 0.9 * hotq;
      return add(add(mul(hex('#5a160c'), 0.6 + wq), lava, 0.95 * clamp(ck, 0, 1.3)), hot, 0.75 * Math.pow(clamp(ck, 0, 1.2), 3));
    }
    if (v > 0) {
      var c = add(mul(air, 1 + 0.6 * n), lava, 0.3 * glow * glow * (0.5 + 0.9 * n) + 0.05 * glow);
      /* the far wall of the cave, faint */
      c = add(c, walls[0], 0.2 * ss(0.5, 0.75, fbm(x * 0.07, Y * 0.09, 3, 56)));
      /* sparks on their way up */
      var sp = hash(Math.floor(x), Math.floor(Y / RHO), 66), ux = (x - cv[0]) / cv[2], uy = (Y / RHO - cv[1]) / cv[3];
      if (sp > 0.9995 - 0.012 * glow && ux * ux + uy * uy > 0.9) c = add(c, mix(lava, hot, hash(Math.floor(x), Math.floor(Y), 67)), 0.25 + 0.6 * glow);
      return c;
    }
    var d = -v / gl; /* stitches into the wall, near enough */
    var l = clamp((gy * 0.9 + 0.25 * gx) / gl, 0, 1), w = mul(mix(walls[1], walls[0], ss(0.3, 0.7, n)), Math.max(0.85 + 3.6 * (n - fbm((x + 1) * 0.2, (Y + 1) * 0.2, 3, 54)), 0.3));
    /* near its roof the rock is the clay still, baked */
    var raw = 1 - ss(-8, 40, Y - L.cave[0] * RHO + 34 * (fbm(x * 0.03, Y * 0.07, 3, 50) - 0.5));
    if (raw > 0) w = mix(w, baked(x, Y), raw);
    w = add(w, lava, (0.1 + 0.95 * glow) * (0.18 + 0.9 * l) * Math.exp(-d / 2.6));
    return add(w, hex('#d08a72'), 0.22 * Math.exp(-d / 1.1) * clamp(-gy / gl, 0, 1));
  }
  var skyY = L.sky[0] * RHO, endY = L.sky[1] * RHO;
  function deep(x, Y, bed) {
    var f = ss(skyY - 20, skyY + 34, Y), n = fbm(x * 0.05, Y * 0.1, 4, 61);
    var g = fbm((x + 1) * 0.05, (Y + 1) * 0.1, 4, 61);
    /* the night is thinner behind the words, and no star stands among them */
    var a1 = L.eye.rock, a2 = L.eye.sky, y0 = Y / RHO, q1 = Math.max(Math.abs(x - a1[0]) / (a1[2] + 1), Math.abs(y0 - a1[1]) / a1[3]), e2 = (x - a2[0]) / (a2[2] * 1.15), e3 = (y0 - a2[1]) / (a2[3] * 1.2), q2 = e2 * e2 + e3 * e3, thin = ss(0.5, 1.5, q2);
    var c = mul(mix(rockB, rockA, ss(0.25, 0.75, n)), clamp(1 + 16 * (n - g), 0.5, 1.8) * (0.72 + 0.28 * ss(0.9, 1.15, q1)));
    c = mix(c, night, f);
    var d = Y - bed, calm = ss(0.95, 1.5, q1), warm = Math.exp(-d / 30);
    if (warm > 0.02) {
      /* slag under the lava, still hot in its cracks, and colder all the way down */
      var wq = fbm(x * 0.06, Y * 0.07, 3, 68), hh = fbm(x * 0.09, Y * 0.12, 4, 59), g2 = fbm((x + 1) * 0.09, (Y + 1) * 0.12, 4, 59);
      c = mix(c, mul(walls[1], clamp(0.7 + 9 * (hh - g2), 0.25, 1.8)), clamp(warm * 1.25 + 0.7 * (hh - 0.5) * warm, 0, 1));
      var ck = Math.pow(1 - Math.abs(2 * noise(x * 0.12 + 5 * wq, Y * 0.17 + 5 * wq, 69) - 1), 11) * ss(0.16, 0.85, warm + 0.5 * (wq - 0.5)) * (0.25 + 0.75 * calm);
      c = add(c, lava, 0.75 * ck + 0.7 * Math.exp(-d / 2.2));
      c = add(c, hot, 0.3 * ck * ck * warm);
    }
    /* embers let go of it, fewer and paler as they go, and are stars */
    var eh = hash(Math.floor(x), Math.floor(Y / RHO), 70), et = 0.9975 - 0.02 * Math.exp(-d / 24);
    if (eh > et && q1 > 1 && f < 1) c = add(c, mix(mix(hex('#ffe3bd'), hex('#ffb066'), Math.exp(-d / 40)), lava, Math.exp(-d / 13)), (0.2 + 0.7 * hash(Math.floor(x), Math.floor(Y), 73)) * (1 - 0.6 * f));
    var band = (Y - (skyY + endY) / 2) / (endY - skyY) - (x / W - 0.5) * (wide ? 0.55 : 0.3), mw = Math.exp(-band * band * 34) * f * (0.2 + 0.8 * thin), dust = fbm(x * 0.045, Y * 0.06, 5, 62);
    c = add(c, milk, mw * 0.95 * Math.pow(ss(0.3, 0.72, dust), 1.5));
    c = add(c, hex('#c98d8a'), mw * 0.4 * ss(0.42, 0.7, fbm(x * 0.03, Y * 0.05, 3, 63)));
    var s = hash(Math.floor(x), Math.floor(Y / RHO), 64), th = 0.996 - 0.022 * f - 0.05 * mw;
    if (s > th && q1 > 1 && q2 > 0.85) c = add(c, mix(hex('#ffffff'), hex('#ffd9a8'), hash(Math.floor(x), Math.floor(Y / RHO), 65)), 0.12 + 0.95 * Math.pow((s - th) / (1 - th), 2.2));
    return c;
  }
  /* one bed goes over into the next in tongues that lie along it */
  function tongue(x, Y, s, by) { return by * 2 * (0.62 * (fbm(x * 0.017, Y * 0.12, 3, s) - 0.5) + 0.38 * (fbm(x * 0.06, Y * 0.3, 2, s + 5) - 0.5)); }
  function lin(x, yy) {
    var X = x + 0.5, Y = (yy + 0.5) * RHO, fl = (hash(x, yy, 72) - 0.5) * 1.6, y1 = L.memory[0] * RHO, y2 = L.cave[0] * RHO, c;
    if (Y > y2 - 30) return cave(X, Y);
    var into = Y - y1 + fl + (Math.abs(Y - y1) < 40 ? tongue(X, Y, 74, 26) : 0);
    if (into > 0) {
      c = Y > y2 - 76 ? baked(X, Y) : strata(X, Y);
      /* the first of the clay is earthy yet */
      return into < 18 ? mix(mul(c, 0.72), c, ss(0, 18, into)) : c;
    }
    c = soil(X, Y);
    if (into > -34) c = mix(c, mul(hex('#8a4428'), 0.35 + 1.5 * Math.min((0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]) / 0.05, 1.1)), 0.5 * ss(-34, 0, into));
    /* turf */
    var turf = 1 - ss(1, 9, yy - L.first + 7 * (fbm(X * 0.14, Y * 0.1, 2, 75) - 0.5));
    if (turf > 0) c = mix(c, mul(MOSS, 0.45 + 1.1 * noise(X * 0.7, Y * 0.35, 76)), 0.9 * turf);
    if (yy >= T.H) return c;
    var k = yy * W + x, up = k - W - 1 >= 0 ? T.sh[k - W - 1] : 0, a = T.a[k] * (1 - 0.6 * turf);
    c = mul(c, 1 - 0.75 * up * (1 - a));
    return a > 0 ? mix(c, [T.c[k * 3], T.c[k * 3 + 1], T.c[k * 3 + 2]], a) : c;
  }
  var MOSS = hex('#5f6d34');

  /* rows y0 to y1 (y1 left out) in a look's light, four bytes a stitch: the
     afternoon's is lower and redder, and leaves the cave its own fire. The
     first rows and the last are teeth, as the hero's picture ends in, and
     clear between them */
  function rows(y0, y1, dusk) {
    var out = new Uint8ClampedArray(W * (y1 - y0) * 4), c, k = 0;
    for (var y = y0; y < y1; y++) for (var x = 0; x < W; x++, k += 4) {
      var tip = Math.abs(((x - L.mid + 4) % 8 + 8) % 8 - 4), edge = Math.min(y - L.first, H - 1 - y);
      if (edge < 0 || edge < 4 && tip > edge) continue;
      c = lin(x, y);
      if (dusk) {
        var Y = (y + 0.5) * RHO, fire = ss(L.cave[0] * RHO - 4, L.cave[0] * RHO + 10, Y) * (1 - ss(L.rock[0] * RHO - 6, L.rock[0] * RHO + 6, Y));
        var f = ss(L.sky[0] * RHO - 30, L.sky[0] * RHO + 10, Y), dim = 1 - (1 - fire) * (1 - 0.7 * f) * 0.46;
        c = [c[0] * dim, c[1] * dim * (0.86 + 0.14 * f), c[2] * dim * (1 + 0.16 * (1 - fire))];
      }
      for (var i = 0; i < 3; i++) out[k + i] = 255 * Math.pow(clamp(c[i], 0, 1), 1 / 2.2);
      out[k + 3] = 255;
    }
    return out;
  }
  return { rows: rows, field: field, lava: lavaY / RHO, plan: P };
}

/* ---------------------------------------------------------- the knitting */
/* Over one tile of 24 stitches by 30 rows, S px to a stitch: how much of
   each px is its own stitch's yarn, and whether the rest is the yarn of the
   stitch above (whose foot hangs into the top of its cell) or below (whose
   heads come up into the foot of it). The loom's own reckoning (knit.js,
   FABRIC and its relief), with the light and the eye at rest. */
function weave(S) {
  var w = 24 * S, own = new Uint8Array(w * w), dir = new Int8Array(w * w);
  var EB = 0.18, LEN = 1.6, AB = 0.09, AT = 0.4, ZA = 0.21, ZB = 0.17, ZH = -0.1, FLOOR = -0.22, REF = 0.3;
  function turns(v, n) { return 2 * Math.PI * Math.floor(v * n / (2 * Math.PI) + 0.5) / n; }
  var wx = [0.23, 0.53, 2.39, 1.37].map(function (v) { return turns(v, 24); }), wy = [0.71, 0.37, 1.13, 2.71].map(function (v) { return turns(v, 30); });
  function leg(a, t, fat, round) {
    var c = clamp(t, 0, 1), u = c * (1 - c), m = (AT - AB) * 6 * u / (LEN * RHO), dx = a - AB - (AT - AB) * c * c * (3 - 2 * c), dy = (t - c) * LEN * RHO, r = 0.225 * fat * (0.7 + 1.2 * u);
    var z = ZH + ZB * (1 - c) + 4 * ZA * u + (4 * ZA * (1 - 2 * c) - ZB) * (t - c);
    if (!round) return z + r - (dx * dx / (1 + m * m) + dy * dy) / r;
    var q = r * r - dx * dx / (1 + m * m) - dy * dy;
    return z + Math.sqrt(Math.max(q, 1e-8)) + Math.min(q, 0) * 6;
  }
  function relief(x, y, fat) {
    var a = Math.abs(x - Math.floor(x) - 0.5), f = y - Math.floor(y), j = f < 0.38 ? -1 : 1;
    return Math.max(FLOOR, leg(a, (1 + EB - f) / LEN, fat), leg(a, (j + 1 + EB - f) / LEN, fat));
  }
  var soft = clamp(1.5 / S, 0.07, 0.22);
  for (var py = 0, k = 0; py < w; py++) for (var px = 0; px < w; px++, k++) {
    var X = (px + 0.5) / S, Y = (py + 0.5) / (S * RHO);
    var w1 = Math.sin(X * wx[0] + Y * wy[0]), w2 = Math.sin(X * wx[1] - Y * wy[1] + 1.3 * w1);
    var j1 = Math.sin(X * wx[2] + Y * wy[2] + 2 * w2), j2 = Math.sin(X * wx[3] - Y * wy[3] + 1), fat = 1 + 0.045 * j1 * j2;
    var x = X + 0.034 * w1 + 0.016 * j1, y = Y + 0.03 * w2 + 0.016 * j2, zv = REF;
    zv = relief(x + 0.06 * (zv - REF), y + 0.175 * (zv - REF), fat);
    zv = relief(x + 0.06 * (zv - REF), y + 0.175 * (zv - REF), fat);
    x += 0.06 * (zv - REF);
    y += 0.175 * (zv - REF);
    var a = Math.abs(x - Math.floor(x) - 0.5), f = y - Math.floor(y), jn = f < 0.38 ? -1 : 1;
    var on = ss(-soft, soft, leg(a, (1 + EB - f) / LEN, fat, true) - leg(a, (jn + 1 + EB - f) / LEN, fat, true));
    /* the wander may have carried the px into the next cell: counted from its own */
    var cell = Math.floor(y) - Math.floor(Y);
    if (cell) {
      jn = cell + (on > 0.5 ? 0 : jn);
      on = jn ? 0 : 1;
    }
    own[k] = 255 * on;
    dir[k] = jn;
  }
  return { S: S, w: w, own: own, dir: dir };
}

/* A strip of rows y0 to y1 as px. col is their colours with two rows more
   above and below; grey the relief, S px to a stitch, which is laid on
   as 'overlay' lays it: what is dark is multiplied, what is light screened */
function knit(col, W, n, y0, cloth, grey) {
  var S = cloth.S, tw = cloth.w, pw = W * S, ph = Math.round(n * S * RHO), out = new Uint8ClampedArray(pw * ph * 4), o = 0;
  var from = Math.round(y0 * S * RHO), own = cloth.own, dir = cloth.dir, st = W * 4;
  for (var py = 0; py < ph; py++) {
    var row = Math.floor((from + py + 0.5) / (S * RHO)) - y0 + 2, tr = (from + py) % tw * tw;
    for (var x = 0; x < W; x++) {
      var at = tr + x % 24 * S, me = (row * W + x) * 4;
      for (var i = 0; i < S; i++, o += 4) {
        var k = at + i, f = own[k], q = me + dir[k] * st, g = grey[k];
        var a = f === 255 ? col[me + 3] : f === 0 ? col[q + 3] : (col[me + 3] * f + col[q + 3] * (255 - f)) / 255;
        if (!a) continue;
        /* beside a clear stitch the yarn is the other's */
        var h = col[me + 3] ? col[q + 3] ? f : 255 : 0;
        for (var c = 0; c < 3; c++) {
          var v = h === 255 ? col[me + c] : h === 0 ? col[q + c] : (col[me + c] * h + col[q + c] * (255 - h)) / 255;
          out[o + c] = v < 128 ? 2 * v * g / 255 : 255 - 2 * (255 - v) * (255 - g) / 255;
        }
        out[o + 3] = a;
      }
    }
  }
  return { px: out, w: pw, h: ph };
}

/* the knitter: told of a layout, then asked for strips */
function knitter() {
  var ground = null, W = 0, cloth = null, grey = null;
  return {
    lay: function (m) {
      ground = dig(m.L);
      W = m.L.W;
      if (!cloth || cloth.S !== m.S) cloth = weave(m.S);
      grey = m.grey;
    },
    sew: function (m) { return embroider(plan(m.L), m.z, m.pitch); },
    strip: function (m) { return knit(ground.rows(m.y0 - 2, m.y1 + 2, m.dusk), W, m.y1 - m.y0, m.y0, cloth, grey); }
  };
}

if (typeof document === 'undefined') {
  if (typeof module !== 'undefined') {
    module.exports = { plan: plan, embroider: embroider, dig: dig, knitter: knitter, way: way };
    return;
  }
  var mine = knitter();
  self.onmessage = function (ev) {
    var m = ev.data;
    if (m.sew) {
      var o = mine.sew(m);
      self.postMessage({ id: m.id, on: o }, o.map(function (s) { return s.px.buffer; }));
    } else if (m.L) mine.lay(m);
    else {
      var r = mine.strip(m);
      r.id = m.id;
      self.postMessage(r, [r.px.buffer]);
    }
  };
  return;
}

/* --------------------------------------------------------------- the way */
/* The cheapest way through the cave from its left side to its right, over
   cells two stitches square: open air costs least, and less the further
   from a wall; rock can be gone through at a price; the words and the lava
   cannot. Points in stitches and rows. */
function way(ground, L) {
  var C = 2, w = Math.ceil(L.W / C), y0 = L.cave[0] + 6, h = Math.floor((ground.lava - 8 - y0) / C), cost = new Float32Array(w * h), i, x, y, e = L.eye.cave;
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    var X = (x + 0.5) * C, Y = y0 + (y + 0.5) * C, v = ground.field(X, Y * RHO), ex = (X - e[0]) / (e[2] * 1.16), ey = (Y - e[1]) / (e[3] * 1.35);
    cost[y * w + x] = (v > 0 ? 1 + 3 * Math.exp(-v * 22) : 14) + (ex * ex + ey * ey < 1 ? 400 : 0);
  }
  var g = new Float32Array(w * h).fill(1e9), from = new Int32Array(w * h).fill(-1), done = new Uint8Array(w * h), open = [], best = -1;
  /* a heap would be quicker; there are a few thousand cells */
  function push(k, f) {
    var a = 0, b = open.length;
    while (a < b) { var m = a + b >> 1; if (open[m][1] > f) a = m + 1; else b = m; }
    open.splice(a, 0, [k, f]);
  }
  for (y = 0; y < h * 0.4; y++) { i = y * w; g[i] = cost[i]; push(i, g[i] + w); }
  while (open.length) {
    var k = open.pop()[0];
    if (done[k]) continue;
    done[k] = 1;
    x = k % w;
    y = (k - x) / w;
    if (x === w - 1) { best = k; break; }
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      var nx = x + dx, ny = y + dy, n = ny * w + nx;
      if (!dx && !dy || nx < 0 || ny < 0 || nx >= w || ny >= h || done[n]) continue;
      var d = g[k] + cost[n] * (dx && dy ? 1.414 : 1);
      if (d < g[n]) { g[n] = d; from[n] = k; push(n, d + (w - 1 - nx)); }
    }
  }
  var out = [];
  for (; best >= 0; best = from[best]) out.unshift([(best % w + 0.5) * C, y0 + (Math.floor(best / w) + 0.5) * C]);
  return out;
}

/* -------------------------------------------------------------- the page */

var root = document.documentElement, host = document.getElementById('main'), Knit = window.Knit;
if (!root.classList.contains('deep')) return;
if (!host || !Knit || !Knit.gauge || !host.querySelector('.stratum')) {
  root.classList.remove('deep');
  return;
}

var reduced = matchMedia('(prefers-reduced-motion: reduce)');
var layer = document.createElement('div');
layer.className = 'ground';
layer.setAttribute('aria-hidden', 'true');
host.insertBefore(layer, host.firstChild);
/* the strips of one laying out, and those of the one before, left lying
   under them until the new are knitted wherever the reader is */
var bolt = null, stale = [];

/* rows to a strip: a whole number of tiles, and of CSS px, at any gauge */
var DEEP = 60;
/* what a strip lies in until it is knitted */
var PLAIN = { now: '#2f1e14', memory: '#7d4a2c', cave: '#3a1210', rock: '#1b1f2c', sky: '#10142a' };
var L = null, S = 0, strips = [], turn = 0, relief = null, greys = {};

function stratum(name) { return host.querySelector('.stratum.' + name); }

/* the page as it is laid out, in stitches and rows from the ground's own
   corner: the last row of the lattice, by fives, at the hero's foot or over
   it, and as many rows left bare as there are from it to the foot */
function survey() {
  var g = Knit.gauge(), sy = window.pageYOffset, sx = window.pageXOffset, box = host.getBoundingClientRect(), top = box.top + sy;
  var foot = Math.ceil(top / g.h - 0.05), j0 = Math.floor(foot / 5) * 5, W = Math.ceil(root.clientWidth / g.w), l = { W: W, wide: W * g.w >= 700 && W > 84, mid: Math.floor(root.clientWidth / 2 / g.w), first: foot - j0, eye: {} };
  function row(y) { return Math.round((y + sy) / g.h) - j0; }
  l.H = Math.floor((box.bottom + sy) / g.h + 0.01) - j0;
  ['now', 'memory', 'cave', 'rock', 'sky'].forEach(function (n) {
    var r = stratum(n).getBoundingClientRect(), w = stratum(n).querySelector('.words'), a = [Math.max(row(r.top), 0), row(r.bottom)];
    l[n] = a;
    if (!w) return;
    var b = w.getBoundingClientRect(), rx = b.width / 2 / g.w, ry = b.height / 2 / g.h;
    /* a hollow the words stand clear in: an ellipse round their box */
    l.eye[n === 'now' ? 'cell' : n] = [(b.left + b.width / 2 + sx) / g.w, (b.top + b.height / 2 + sy) / g.h - j0, Math.min(rx * (l.wide ? 1.24 : 1.16) + 2, W * 0.47), ry * (l.wide ? 1.42 : 1.5) + 3];
  });
  l.top = j0 * g.h - top;
  l.g = { w: g.w, h: g.h };
  return l;
}

var worker = null, local = null, asked = {}, serial = 0;
function answer(r) {
  var a = asked[r.id];
  delete asked[r.id];
  if (a) a(r);
}
function hire() {
  try {
    worker = new Worker(HERE);
    worker.onmessage = function (ev) { answer(ev.data); };
    worker.onerror = function () {
      worker = null;
      local = knitter();
      if (L) lay(true);
    };
  } catch (err) {
    worker = null;
    local = knitter();
  }
}
var HERE = document.currentScript && document.currentScript.src || 'ground.js';

/* the relief the loom gives middle grey, S px to a stitch */
function grey(s) {
  if (greys[s]) return greys[s];
  var c = document.createElement('canvas'), w = 24 * s, x, d, o = new Uint8Array(w * w);
  c.width = c.height = w;
  x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(relief, 0, 0, w, w);
  d = x.getImageData(0, 0, w, w).data;
  for (var i = 0; i < o.length; i++) o[i] = d[i * 4 + 1];
  return (greys = {}, greys[s] = o);
}

function dusk() { return root.getAttribute('data-look') === 'dusk'; }

/* a strip knitted in the look the page is in, laid over what was there and
   let in over a time */
function fill(s, over) {
  var look = dusk(), id = ++serial;
  s.id = id;
  s.look = look;
  s.busy = true;
  asked[id] = function (r) {
    s.busy = false;
    if (s.id !== id) return;
    var cv = document.createElement('canvas');
    cv.width = r.w;
    cv.height = r.h;
    cv.style.height = s.deep.toFixed(3) + 'px';
    cv.getContext('2d').putImageData(new ImageData(r.px, r.w, r.h), 0, 0);
    var old = s.cv;
    s.cv = cv;
    s.el.appendChild(cv);
    var ms = reduced.matches ? 0 : over;
    if (ms && cv.animate) cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-in-out' });
    setTimeout(function () {
      if (old) empty(old);
      s.el.style.background = 'none';
    }, ms + 60);
    root.classList.add('dug');
    near();
  };
  /* a row more than its own, which the next lies over, or the paper would
     show between them as a hair */
  var m = { id: id, y0: s.y0, y1: Math.min(s.y1 + 1, L.H), dusk: look };
  s.deep = (m.y1 - m.y0) * L.g.h;
  if (worker) worker.postMessage(m);
  else setTimeout(function () {
    var r = local.strip(m);
    r.id = id;
    answer(r);
  }, 0);
}

function empty(cv) {
  if (cv.parentNode) cv.parentNode.removeChild(cv);
  cv.width = cv.height = 0;
}

/* strips within a screen of the window are knitted, the nearest first and
   two at a time; those more than three away are given back */
function near() {
  if (!L || !relief) return;
  var y = window.pageYOffset, h = window.innerHeight, busy = 0, want = null, best = 1e9;
  var at = layer.getBoundingClientRect().top + y;
  strips.forEach(function (s) {
    var a = at + s.top - y - h, b = y - (at + s.top + s.h), far = Math.max(a, b, 0);
    if (s.busy) busy++;
    if (far > 2.5 * h && s.cv && !s.busy) {
      empty(s.cv);
      s.cv = null;
      s.el.style.background = s.plain;
    }
    if (s.busy || far > 1.2 * h || (s.cv && s.look === dusk())) return;
    if (far < best) { best = far; want = s; }
  });
  if (!want && !busy && stale.length) {
    stale.forEach(function (o) {
      o.strips.forEach(function (t) { if (t.cv) empty(t.cv); });
      layer.removeChild(o.el);
    });
    stale = [];
    strips.forEach(function (t) { if (!t.cv && t.y0 && t.y1 < L.H) t.el.style.background = t.plain; });
  }
  if (want && busy < 2) {
    fill(want, want.cv ? turn : stale.length ? 0 : 500);
    if (busy < 1) near();
  }
}

function plain(y0, y1) {
  var names = ['now', 'memory', 'cave', 'rock', 'sky'], c = PLAIN.now, m = (y0 + y1) / 2;
  names.forEach(function (n) { if (m >= L[n][0]) c = PLAIN[n]; });
  return c;
}

var was = '';
function lay(again) {
  var l = survey(), s = Math.max(4, Math.min(22, Math.round(l.g.w * Math.min(window.devicePixelRatio || 1, 2))));
  var key = JSON.stringify([l, s]);
  if (!relief || (key === was && !again)) return;
  was = key;
  L = l;
  S = s;
  var m = { L: L, S: S, grey: grey(S) };
  if (worker) worker.postMessage(m);
  else if (local) local.lay(m);
  asked = {};
  if (bolt) stale.push({ el: bolt, strips: strips });
  bolt = document.createElement('div');
  bolt.style.top = L.top.toFixed(3) + 'px';
  layer.appendChild(bolt);
  strips = [];
  for (var y = 0; y < L.H; y += DEEP) {
    var t = { y0: y, y1: Math.min(y + DEEP, L.H), el: document.createElement('div'), cv: null, busy: false };
    t.top = y * L.g.h;
    t.h = (t.y1 - y) * L.g.h;
    t.plain = plain(t.y0, t.y1);
    t.el.style.cssText = 'top:' + t.top.toFixed(3) + 'px;height:' + t.h.toFixed(3) + 'px;width:' + (L.W * L.g.w) + 'px';
    /* the teeth are open to the cloth, so the first and the last wait bare */
    if (y && t.y1 < L.H && !stale.length) t.el.style.background = t.plain;
    bolt.appendChild(t.el);
    strips.push(t);
  }
  near();
  spin();
  sow();
}

/* ------------------------------------------------------------ the thread */
/* Running stitches along one long curve, each a path of its own with its
   shade and its light, shown one after another as the needle goes by; so
   only the stitch at the needle changes, never the drawing whole. */

var NS = 'http://www.w3.org/2000/svg', svg = null, stitches = [], reach = null, needle = null, tail = null, line = null, sFar = 0, sNow = 0, raf = 0;

function node(name, at, into) {
  var n = document.createElementNS(NS, name);
  for (var k in at) n.setAttribute(k, at[k]);
  if (into) into.appendChild(n);
  return n;
}

/* a curve through all the points that never kinks where they sit close */
function through(p) {
  function apart(a, b) { return Math.sqrt(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), 1)); }
  var out = [];
  for (var i = 0; i < p.length - 1; i++) {
    var a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, p.length - 1)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5));
    var u = apart(a, b), v = apart(b, c), w = apart(c, d);
    var bend = [0, 1].map(function (q) {
      return [v * ((b[q] - a[q]) / u - (c[q] - a[q]) / (u + v) + (c[q] - b[q]) / v), v * ((c[q] - b[q]) / v - (d[q] - b[q]) / (v + w) + (d[q] - c[q]) / w)];
    });
    for (var k = 0; k < n; k++) {
      var t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(function (q) { return (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * bend[q][0] + (3 * t2 - 2 * t3) * c[q] + (t3 - t2) * bend[q][1]; }));
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

function course() {
  var gw = L.g.w, gh = L.g.h, W = root.clientWidth, off = L.top, m = L.wide ? Math.max(W * 0.06, 34) : 13, p = [];
  function Y(r) { return off + r * gh; }
  var c = L.eye.cell, e = L.eye.memory, mail = stratum('sky').querySelector('h3 a').getBoundingClientRect(), hb = host.getBoundingClientRect();
  var R = W - m, lx = m, soil = L.now, bed = L.memory, cv = L.cave;
  p.push([W * 0.72, Y(2)], [W * 0.80, Y(9)], [R - m * 0.4, Y(soil[0] + (soil[1] - soil[0]) * 0.22)], [R, Y(c[1])], [R - m * 0.3, Y(c[1] + c[3] * 1.4)]);
  /* back across under the cell, and along the beds round the other way */
  var gap = (c[1] + c[3] * (L.wide ? 1.75 : 3) + bed[0]) / 2;
  gap = Math.min(Math.max(gap, c[1] + c[3] * 1.3), bed[0] - 3);
  p.push([W * 0.74, Y(gap)], [W * 0.5, Y(gap + 3)], [W * 0.26, Y(gap)], [lx + m * 0.4, Y(bed[0] + 10)], [lx, Y(e[1])], [lx + m * 0.2, Y(e[1] + e[3] * 1.5)]);
  /* through the cave */
  var path = way(dug(), L), i;
  p.push([lx * 0.9, Y((bed[1] + path[0][1]) / 2 - 6)]);
  for (i = L.wide ? 9 : 3; i < path.length - (L.wide ? 8 : 2); i += 4) p.push([Math.min(Math.max(path[i][0] * gw, lx * 0.8), W - lx * 0.8), Y(path[i][1])]);
  /* past the lava and the certificates, then under the address */
  var by = mail.bottom - hb.top + (L.wide ? 20 : 12), y4 = Y(L.sky[0]);
  p.push([R, Y(L.rock[0] - 6)], [R + m * 0.1, Y((L.rock[0] + L.rock[1]) / 2)], [R - m * 0.2, y4]);
  var left = mail.left - hb.left, wide = mail.width;
  var cy = Math.max(y4 + 10, by - (L.wide ? 210 : 190));
  p.push([W * 0.7, cy], [W * 0.42, cy - 8], [Math.max(left - wide * 0.12, m), cy + (by - cy) * 0.5], [Math.max(left - 14, 12), by - 6], [left + wide * 0.16, by + 5], [left + wide * 0.5, by + 1], [Math.min(left + wide * 0.86, W - 104), by + 4], [Math.min(left + wide + 18, W - 84), by + 2]);
  return ease(through(p), L.wide ? 46 : 26, by - 60);
}

/* drawn taut, as thread is: each place goes to the middle of its
   neighbours for a way along either side, but for the end, which is where
   it is for the words' sake */
function ease(p, by, from) {
  var q = [p[0]], i, k, far = 0;
  /* places evenly apart first, 5 px */
  for (i = 1; i < p.length; i++) {
    var a = p[i - 1], b = p[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (far += d; far >= 5; far -= 5) q.push([b[0] + (a[0] - b[0]) * (far - 5) / d, b[1] + (a[1] - b[1]) * (far - 5) / d]);
  }
  for (var pass = 0; pass < 3; pass++) q = q.map(function (o, i) {
    var n = Math.round(by / 5 * (o[1] > from ? Math.max(1 - (o[1] - from) / 40, 0) : 1)), x = 0, y = 0;
    n = Math.min(n, i, q.length - 1 - i);
    for (k = -n; k <= n; k++) { x += q[i + k][0]; y += q[i + k][1]; }
    return [x / (2 * n + 1), y / (2 * n + 1)];
  });
  return q;
}

var hole = null, holeKey = '';
function dug() {
  if (holeKey !== was) { hole = dig(L); holeKey = was; }
  return hole;
}

function spin() {
  if (svg) svg.parentNode.removeChild(svg);
  var pts = course(), len = [0], i, top = [];
  for (i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  /* how far down the page the thread has been, by its length */
  for (i = 0; i < pts.length; i++) top.push(Math.max(pts[i][1], i ? top[i - 1] : -1e9));
  line = { p: pts, s: len, top: top, all: len[len.length - 1] };
  var k = Math.min(Math.max(L.g.w / 8, 0.8), 1.3), fat = 4.8 * k, on = 21 * k, gap = 9 * k;
  svg = node('svg', { 'class': 'yarn', width: root.clientWidth, height: Math.ceil(host.getBoundingClientRect().height), 'aria-hidden': 'true' });
  /* between stitches it runs under the cloth, which rises over it and is
     drawn in where it goes down */
  var ridge = node('g', { 'class': 'ridge', 'stroke-width': fat * 1.5 }, svg);
  var under = node('g', { 'class': 'shade', 'stroke-width': fat + 1.4 }, svg), body = node('g', { 'class': 'body' }, svg), lit = node('g', { 'class': 'lit', 'stroke-width': fat * 0.3 }, svg), ply = node('g', { 'class': 'ply', 'stroke-width': 0.6 * k }, svg);
  stitches = [];
  function f1(v) { return v.toFixed(1); }
  for (var s = 4, w = 0; s < line.all - 2; w++) {
    /* by hand, so no two are quite of a length or quite in line */
    var u1 = Math.sin(w * 12.9898) * 43758.5453, u2 = Math.sin(w * 78.233) * 12543.123, long = on * (0.9 + 0.2 * (u1 - Math.floor(u1))), skip = gap * (0.86 + 0.28 * (u2 - Math.floor(u2)));
    var e = Math.min(s + long, line.all), a = at(s), b = at(s + long * 0.5), c = at(e), n = at(Math.min(e + skip, line.all)), tx = c[0] - a[0], ty = c[1] - a[1], tl = Math.hypot(tx, ty) || 1, off = (u2 - Math.floor(u2) - 0.5) * 1.1 * k;
    tx /= tl; ty /= tl;
    a = [a[0] - ty * off, a[1] + tx * off];
    c = [c[0] + ty * off, c[1] - tx * off];
    var qx = 2 * b[0] - (a[0] + c[0]) / 2, qy = 2 * b[1] - (a[1] + c[1]) / 2;
    var d = function (x, y, cut) { return 'M' + f1(a[0] + x + tx * cut) + ' ' + f1(a[1] + y + ty * cut) + 'Q' + f1(qx + x) + ' ' + f1(qy + y) + ' ' + f1(c[0] + x - tx * cut) + ' ' + f1(c[1] + y - ty * cut); };
    /* a stitch is fat in its middle and goes in at a point */
    var hw = fat * 0.58, ox = -ty * hw, oy = tx * hw, m1 = 0.2 * tl, full = 'M' + f1(a[0]) + ' ' + f1(a[1]) + 'C' + f1(a[0] + ox * 0.62) + ' ' + f1(a[1] + oy * 0.62) + ' ' + f1(a[0] + ox + tx * m1) + ' ' + f1(a[1] + oy + ty * m1) + ' ' + f1(b[0] + ox) + ' ' + f1(b[1] + oy) + 'S' + f1(c[0] + ox * 0.62) + ' ' + f1(c[1] + oy * 0.62) + ' ' + f1(c[0]) + ' ' + f1(c[1]) + 'S' + f1(b[0] - ox + tx * m1) + ' ' + f1(b[1] - oy + ty * m1) + ' ' + f1(b[0] - ox) + ' ' + f1(b[1] - oy) + 'S' + f1(a[0] - ox * 0.62) + ' ' + f1(a[1] - oy * 0.62) + ' ' + f1(a[0]) + ' ' + f1(a[1]) + 'Z';
    /* its two plies go round each other */
    var twist = function () {
      for (var o = '', i = 1; i < 6; i++) {
        var t = i / 6, v = 1 - t, X = v * v * a[0] + 2 * v * t * qx + t * t * c[0], Y = v * v * a[1] + 2 * v * t * qy + t * t * c[1], r = hw * (i === 1 || i === 5 ? 0.62 : 0.86);
        o += 'M' + f1(X - ty * r - tx * 1.7 * k) + ' ' + f1(Y + tx * r - ty * 1.7 * k) + 'L' + f1(X + ty * r + tx * 1.7 * k) + ' ' + f1(Y - tx * r + ty * 1.7 * k);
      }
      return o;
    };
    stitches.push({ end: e, n: [node('path', { d: d(1.3 * k, 1.9 * k, 1.5 * k) }, under), node('path', { d: full }, body), node('path', { d: d(-0.7 * k, -0.95 * k, 4.4 * k) }, lit), node('path', { d: twist() }, ply),
      node('path', { d: 'M' + f1(c[0] + 1) + ' ' + f1(c[1] + 1.4) + 'L' + f1(n[0] + 1) + ' ' + f1(n[1] + 1.4) }, ridge)], on: false });
    s += long + skip;
  }
  tail = node('path', { 'class': 'tail', 'stroke-width': fat * 0.5 }, svg);
  needle = node('g', { 'class': 'needle' }, svg);
  var z = 1.5 * k;
  node('path', { d: 'M0 0C6 -3.4 14 -3.4 46 0C14 3.4 6 3.4 0 0Z', transform: 'scale(' + z + ') translate(1.5 3)', 'class': 'cast' }, needle);
  node('path', { d: 'M0 0C6 -3.4 14 -3.4 46 0C14 3.4 6 3.4 0 0Z', transform: 'scale(' + z + ')', 'class': 'steel' }, needle);
  node('path', { d: 'M4 -0.9C16 -2 26 -1.4 42 -0.2', transform: 'scale(' + z + ')', 'class': 'gleam' }, needle);
  node('ellipse', { cx: 6.6, cy: 0, rx: 3.1, ry: 1.05, transform: 'scale(' + z + ')', 'class': 'hole' }, needle);
  host.insertBefore(svg, layer.nextSibling);
  if (reduced.matches) sNow = line.all;
  sNow = Math.min(sNow, line.all);
  draw(true);
  follow();
}

function at(s) {
  var a = 0, b = line.s.length - 1;
  s = Math.min(Math.max(s, 0), line.all);
  while (b - a > 1) { var m = a + b >> 1; if (line.s[m] <= s) a = m; else b = m; }
  var t = (s - line.s[a]) / Math.max(line.s[b] - line.s[a], 1e-6), p = line.p[a], q = line.p[b];
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}

function draw() {
  var last = null;
  stitches.forEach(function (t) {
    var on = t.end <= sNow;
    if (on) last = t;
    if (on === t.on) return;
    t.on = on;
    t.n.forEach(function (n) { n.classList.toggle('on', on); });
  });
  var h = at(sNow), b = at(Math.max(sNow - 16, 0)), from = last ? at(last.end) : at(Math.max(sNow - 22, 0));
  /* before its first stitch it points the way it will go */
  var to = sNow < 16 ? at(16) : h, ang = Math.atan2(to[1] - b[1], to[0] - b[0]);
  needle.setAttribute('transform', 'translate(' + h[0].toFixed(1) + ' ' + h[1].toFixed(1) + ') rotate(' + (ang * 180 / Math.PI).toFixed(1) + ')');
  tail.setAttribute('d', 'M' + from[0].toFixed(1) + ' ' + from[1].toFixed(1) + 'L' + (h[0] + 7 * Math.cos(ang)).toFixed(1) + ' ' + (h[1] + 7 * Math.sin(ang)).toFixed(1));
}

/* how much of it should be sewn: down to three fifths of the window, and
   all of it at the foot of the page */
function follow() {
  if (!line) return;
  if (reduced.matches) {
    if (sNow !== line.all) { sNow = line.all; draw(); }
    return;
  }
  var y = window.pageYOffset, h = window.innerHeight, box = host.getBoundingClientRect(), to = h * 0.62 - box.top;
  if (y + h > document.documentElement.scrollHeight - 8) to = 1e9;
  var a = 0, b = line.top.length;
  while (a < b) { var m = a + b >> 1; if (line.top[m] <= to) a = m + 1; else b = m; }
  sFar = a ? line.s[Math.min(a, line.s.length) - 1] : 0;
  if (!raf) { then = 0; raf = requestAnimationFrame(pull); }
}

var then = 0;
function pull(now) {
  raf = 0;
  var dt = then ? Math.min((now - then) / 1000, 0.05) : 0.016;
  then = now;
  /* it is pulled after the reader, quicker the further behind it is */
  var d = sFar - sNow, v = d * (1 - Math.exp(-dt * 3.4)), most = Math.max(2400, Math.abs(d) * 4) * dt;
  sNow += Math.min(Math.max(v, -most), most);
  if (Math.abs(sFar - sNow) < 0.4) sNow = sFar;
  draw();
  if (sNow !== sFar) raf = requestAnimationFrame(pull);
}

/* -------------------------------------------------------------- the cell */
/* Sewn over the hollow the ground keeps for it: the spindle in single
   threads, laid by hand from the poles, and the chromosomes in satin,
   which the knitter's worker sews once and which are then only moved. A
   pair lies crossed over the middle until the reader comes, and is drawn
   apart on the way in, so that the words are there when it is done. */

var cell = null, shown = null, part = 0, aim = 0, dye = 0, moved = 0, last = 0;

function ink(c, a) { return 'rgba(' + c + ',' + a + ')'; }

function sow() {
  var z = L.g.w, dpr = Math.min(window.devicePixelRatio || 1, 2), id = ++serial, P = plan(L);
  var hx = Math.min((P.wide ? P.len : P.wid) + 9, L.W / 2) * z, hy = ((P.wide ? P.wid : P.len) + 9) * z, cv = document.createElement('canvas');
  cv.width = Math.round(hx * 2 * dpr);
  cv.height = Math.round(hy * 2 * dpr);
  cv.style.cssText = 'left:' + (P.cx * z - hx).toFixed(2) + 'px;top:' + (L.top + P.cy * z - hy).toFixed(2) + 'px;width:' + (hx * 2).toFixed(2) + 'px;height:' + (hy * 2).toFixed(2) + 'px';
  var mine = { cv: cv, x: cv.getContext('2d'), P: P, z: z, dpr: dpr, hx: hx, hy: hy, on: null };
  var take = function (r) {
    if (mine.dead) return;
    mine.on = r.on.map(function (s) {
      var c = document.createElement('canvas');
      c.width = s.w;
      c.height = s.h;
      c.getContext('2d').putImageData(new ImageData(s.px, s.w, s.h), 0, 0);
      return { cv: c, x: s.x, y: s.y };
    });
    if (shown) empty(shown);
    shown = cv;
    layer.appendChild(cv);
    mine.fresh = true;
    pace();
  };
  if (cell) cell.dead = true;
  cell = mine;
  var m = { sew: true, id: id, L: L, z: z * dpr, pitch: Math.max(2.3 * Math.min(z / 8, 1.15), 1.9) * dpr };
  asked[id] = take;
  if (worker) worker.postMessage(m);
  else setTimeout(function () { answer({ id: id, on: local.sew(m) }); }, 0);
}

/* where the reader has it: 0 as it comes in at the foot of the window, 1
   once its middle is well up in it */
function pace() {
  if (!cell || !cell.on) return;
  var y = layer.getBoundingClientRect().top + L.top + cell.P.cy * cell.z, h = window.innerHeight;
  aim = reduced.matches ? 1 : Math.min(Math.max((h * 1.02 - y) / (h * 0.34), 0), 1);
  if (y - cell.hy > h * 1.3 || y + cell.hy < -h * 0.3) {
    if (part === aim && !cell.fresh) return;
    part = aim;
  }
  if (cell.fresh && reduced.matches) { part = 1; dye = dusk() ? 1 : 0; }
  if (!moved) { last = 0; moved = requestAnimationFrame(stir); }
}

function stir(now) {
  moved = 0;
  var dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016, to = dusk() ? 1 : 0;
  last = now;
  if (cell.fresh) { cell.fresh = false; dye = to; }
  part += (aim - part) * (1 - Math.exp(-dt * 6));
  if (Math.abs(aim - part) < 0.0015 || reduced.matches) part = aim;
  var step = dt * 1000 / Math.max(turn, 1);
  dye = to > dye ? Math.min(dye + step, to) : Math.max(dye - step, to);
  divide(part);
  if (part !== aim || dye !== to) moved = requestAnimationFrame(stir);
}

/* the cell at t, from nought to one */
function divide(t) {
  var c = cell, P = c.P, x = c.x, z = c.z, k = Math.min(Math.max(z / 8, 0.8), 1.2), w = P.wide;
  function h(i, s) { return hash(i, s, 97); }
  function put(u, v) { return w ? [u, v] : [v, u]; }
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, c.cv.width, c.cv.height);
  x.setTransform(c.dpr, 0, 0, c.dpr, c.hx * c.dpr, c.hy * c.dpr);
  x.lineCap = 'round';
  var slow = t * t * (3 - 2 * t), pole = P.pole * z * (0.9 + 0.1 * slow), A = P.A * z, b = P.b * z, half = P.wid * z * (1 - P.nip);
  /* one thread: its shade on the cloth, itself, its ply and its light */
  function lay1(q, fat, rgb, dark, end) {
    var a = put(q[0], q[1]), b1 = put(q[2], q[3]), b2 = put(q[4], q[5]), e = put(q[6], q[7]);
    function go(dx, dy) { x.beginPath(); x.moveTo(a[0] + dx, a[1] + dy); x.bezierCurveTo(b1[0] + dx, b1[1] + dy, b2[0] + dx, b2[1] + dy, e[0] + dx, e[1] + dy); }
    x.lineWidth = fat + 0.9; x.strokeStyle = ink('12,4,7', 0.42); go(0.9 * k, 1.7 * k); x.stroke();
    x.lineWidth = fat; x.strokeStyle = 'rgb(' + dark + ')'; go(0, 0); x.stroke();
    x.lineWidth = fat * 0.7; x.strokeStyle = 'rgb(' + rgb + ')'; x.setLineDash([2.1 * k, 1.5 * k]); x.lineCap = 'butt'; go(-fat * 0.12, -fat * 0.17); x.stroke();
    x.setLineDash([]); x.lineCap = 'round';
    if (end) {
      /* a knot where it stops */
      x.fillStyle = ink('12,4,7', 0.4); x.beginPath(); x.arc(e[0] + 0.8 * k, e[1] + 1.5 * k, fat * 0.95, 0, 7); x.fill();
      x.fillStyle = 'rgb(' + dark + ')'; x.beginPath(); x.arc(e[0], e[1], fat * 0.95, 0, 7); x.fill();
      x.fillStyle = 'rgb(' + rgb + ')'; x.beginPath(); x.arc(e[0] - fat * 0.22, e[1] - fat * 0.28, fat * 0.6, 0, 7); x.fill();
    }
  }
  var CREAM = '232,214,184', DUN = '150,122,98', GOLD = '236,196,132', TAN = '156,108,62', i, s, j;
  function from(i, s) { var a = h(i, 1 + s) * 6.28, r = (0.02 + 0.045 * h(i, 5 + s)) * A; return [s * pole + Math.cos(a) * r, Math.sin(a) * r]; }
  for (s = -1; s <= 1; s += 2) {
    var g = put(s * pole, 0), glow = x.createRadialGradient(g[0], g[1], 0, g[0], g[1], A * 0.75);
    glow.addColorStop(0, ink('255,190,120', 0.34)); glow.addColorStop(0.3, ink('240,150,100', 0.13)); glow.addColorStop(1, ink('240,150,100', 0));
    x.fillStyle = glow; x.fillRect(g[0] - A, g[1] - A, 2 * A, 2 * A);
    /* out from the pole, a few as far as the wall */
    for (i = 0; i < 17; i++) {
      var p0 = from(i + 30, s), an = (i / 16 - 0.5) * 4 + (h(i, 11 + s) - 0.5) * 0.22, room = P.len * z - pole, wall1 = room / Math.max(Math.cos(an), 0.32), out = i % 5 === 2 && Math.abs(an) < 1.3, ln = out ? Math.min(wall1 - 1.6 * z, A * 1.3) : Math.min(wall1 * (0.4 + 0.55 * h(i, 13 + s)), A * (0.4 + 0.5 * h(i, 16 + s)));
      var bend = (h(i, 14 + s) - 0.5) * 1.1 + an * 0.16, X = s * pole;
      lay1([p0[0], p0[1], X + s * Math.cos(an) * ln * 0.35, Math.sin(an) * ln * 0.35, X + s * Math.cos(an + bend) * ln * 0.7, Math.sin(an + bend) * ln * 0.7, X + s * Math.cos(an + bend) * ln, Math.sin(an + bend) * ln], (0.9 + 0.7 * h(i, 15)) * k, CREAM, DUN, false);
    }
  }
  /* pole to middle and past it, where those of the one side lie between
     those of the other; none is tied to a chromosome */
  var N = w ? 5 : 3;
  for (j = -1; j <= 1; j += 2) for (i = 0; i < N * 2; i++) {
    s = i % 2 ? 1 : -1;
    var f = (i + 0.5 + 0.5 * (h(i, 21 + j) - 0.5)) / (N * 2), lo = b * (w ? 1.12 : 0.97), v = j * (lo + (half - (w ? 2 : 1) * z - lo) * f), over = (0.5 + 1.1 * h(i, 23 + j)) * A * (0.35 + 0.5 * (1 - slow) + 0.2), q0 = from(i + 50, s);
    lay1([q0[0], q0[1], s * pole * 0.8, v * (0.62 + 0.1 * h(i, 24)), s * pole * 0.5, v * (1.03 + 0.05 * h(i, 25)), -s * over, v * (1 + 0.03 * (h(i, 26 + j) - 0.5))], (1.05 + 1.1 * h(i, 27 + j)) * k, CREAM, DUN, true);
  }
  /* the chromosomes, each on a few threads of its own, gathered where it
     is held; no two set off at quite the same time */
  var at1 = P.on.map(function (o, i) {
    var a = Math.min(Math.max((t - 0.16 * h(i, 31)) / 0.84, 0), 1);
    a = a * a * (3 - 2 * a);
    return [o.r * 0.3 + (o.u - o.r * 0.3) * a, o.v * (0.94 + 0.06 * a), a];
  });
  P.on.forEach(function (o, i) {
    for (s = -1; s <= 1; s += 2) for (j = -1; j <= 1; j++) {
      var u = s * at1[i][0] * z, v = at1[i][1] * z, q = from(i * 3 + j + 70, s), side = j * (2.6 + 1.6 * h(i, 33)) * k, mid1 = (s * pole + u) / 2, bow = o.lean * A * 0.14;
      lay1([q[0], q[1], s * pole + (u - s * pole) * 0.3, v * 0.34 + bow + side * 1.4, s * pole + (u - s * pole) * 0.72, v * 0.84 + bow * 0.7 + side * 1.6, u - s * o.r * 0.5 * z, v + side * 0.6], (j ? 1.15 : 1.7) * k, GOLD, TAN, false);
    }
  });
  P.on.forEach(function (o, i) {
    for (s = 0; s < 2; s++) {
      var m = c.on[i * 2 + s], q = put((s ? 1 : -1) * at1[i][0] * z, at1[i][1] * z);
      x.drawImage(m.cv, q[0] + m.x / c.dpr, q[1] + m.y / c.dpr, m.cv.width / c.dpr, m.cv.height / c.dpr);
    }
  });
  /* the barrels the poles are gathered on */
  for (s = -1; s <= 1; s += 2) for (j = 0; j < 2; j++) {
    var bl = c.on[P.on.length * 2 + j], bp = put(s * pole, 0);
    x.drawImage(bl.cv, bp[0] + bl.x / c.dpr, bp[1] + bl.y / c.dpr, bl.cv.width / c.dpr, bl.cv.height / c.dpr);
  }
  if (dye) {
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = ink('30,12,34', 0.36 * dye);
    x.fillRect(-c.hx, -c.hy, 2 * c.hx, 2 * c.hy);
  }
}

/* ------------------------------------------------------------- the cues */

function ms(v) { var n = parseFloat(v) || 0; return /[^m]s\s*$/.test(v) ? n * 1000 : n; }

var late = 0;
function soon() {
  clearTimeout(late);
  late = setTimeout(function () { lay(false); }, 160);
}

addEventListener('scroll', function () { near(); follow(); pace(); }, { passive: true });
addEventListener('resize', soon);
document.addEventListener('gaugechange', soon);
if ('ResizeObserver' in window) new ResizeObserver(soon).observe(host);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon, function () {});
if (reduced.addEventListener) reduced.addEventListener('change', function () { follow(); pace(); });
new MutationObserver(function () {
  turn = ms(getComputedStyle(root).getPropertyValue('--turn'));
  near();
  pace();
}).observe(root, { attributes: true, attributeFilter: ['data-look'] });

hire();
relief = null;
(function () {
  var im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = function () {
    relief = im;
    try {
      lay(true);
    } catch (err) {
      root.classList.remove('deep');
      throw err;
    }
  };
  /* no relief, no cloth: the page as it is without any of this */
  im.onerror = function () { root.classList.remove('deep'); };
  im.src = 'stills/knit.webp?v=20261114a';
})();

})();
