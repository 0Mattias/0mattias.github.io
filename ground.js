/* 0mattias.github.io · the ground
   What lies under the meadow, knitted all the way down, in one cloth with
   it: the grass at the picture's foot, rooted in the soil under
   the turf, where a cell the roots hold is in anaphase, its chromosomes
   drawn apart as the reader comes; beds of clay that part
   round what they remember; a cave over lava, and a way through it; cold
   rock; and then the other side of the world: a little soil again, and out of
   the underside of a meadow that hangs head down into the night, with the
   moon under it. The words
   stand in the hollows.

   Nothing of it is a picture that is fetched. Every stitch is given its
   colour here, from noise, for the page as it is laid out on this screen,
   so the beds bend round these words at this size. The yarn they are knitted
   in was laid fibre by fibre ahead of time (tools/yarn.c, stills/wool.webp),
   and is lit where it lies: on a GPU by the hero's own shader (knit.js, WOOL),
   and px by px in the same way where there is none (brush), so the page is
   the same with and without.

   This one file is run twice: by the page, which measures, and lays the
   ground in strips as they come near; and by a worker of its own, which
   does the knitting, so that the page never waits for it. Where there can
   be no worker the page knits for itself.

   A thread, the one the name is sewn with, goes on out of its last letter
   and runs down through all of it as the page is read, a needle at its end: round the words, along the beds,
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
/* what a function of one place comes to, worked out once for each */
function once(f) {
  var m = [];
  return function (x) {
    var k = Math.round(x * 20) + 2000;
    if (k < 0 || Math.abs((k - 2000) / 20 - x) > 1e-6) return f(x);
    return m[k] === undefined ? m[k] = f(x) : m[k];
  };
}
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
   the page knits it into that hollow, stitch for stitch (below). */
var DYES = ['#b0527c', '#e6a53e', '#e0e0c4', '#4f9c9c', '#dd5a3e'];
function plan(L) {
  var e = L.eye.cell, wide = L.wide, hw = e[2], hh = e[3] * RHO, p = { cx: e[0], cy: e[1] * RHO, wide: wide, a: wide ? hw : hh, b: wide ? hh : hw, on: [] };
  var A = clamp(p.a * 0.45, wide ? 9 : 7.5, 14), n = 5, V = wide ? p.b * 1.16 : Math.min(p.b * 0.84, L.W / 2 - 10.6), far = 0, i;
  var arms = [[0.9, 0.56], [1.14, 0.76], [0.84, 0.74], [1.12, 0.6], [0.92, 0.7]], sit = [-1, -0.5, 0.02, 0.52, 1];
  if (!wide) sit = [-1, -0.52, 0, 0.5, 1];
  p.A = A;
  /* how far up and down, or to either side, its words go */
  p.word = wide ? (e[3] - 3) / 1.42 * RHO : (e[2] - 2) / 1.16;
  for (i = 0; i < n; i++) {
    var v = sit[i] * V, mid = 1 - ss(0.35, 0.95, Math.abs(sit[i])), w = arms[i];
    var c = { v: v, la: w[0] * A, lb: w[1] * A, r: (wide ? 2.35 : 2.05) * (0.9 + 0.2 * hash(i, 1, 91)) * (A / 14 * 0.3 + 0.7), dye: DYES[i], up: i % 2 ? 1 : -1, lean: sit[i], seed: i };
    /* the tips stand clear of the words, and the middle ones furthest out */
    c.u = p.a * (0.75 + 0.14 * mid) + Math.max(c.la, c.lb) * 0.86 + c.r + (hash(i, 2, 91) - 0.5) * 2.4;
    far = Math.max(far, c.u);
    p.on.push(c);
  }
  p.pole = far + A * (wide ? 0.72 : 0.62);
  p.len = p.pole + A * (wide ? 0.62 : 0.5) + 2;
  /* and the thread has room to go by */
  p.wid = Math.min(p.b * 1.5 + (wide ? 9.5 : 5), L.W / 2 - (wide ? 1.6 : 3.6));
  p.nip = wide ? 0.13 : 0.045;
  return p;
}
/* Where the moon stands at the foot of the page: [x, Y, radius] in square
   units, wholly in sight, and clear of the words over it or beside it */
function moonOf(L) {
  var e = L.eye.sky, wide = L.wide, hw = (e[2] - 2) / (wide ? 1.24 : 1.16), hh = (e[3] - 3) / (wide ? 1.42 : 1.5), foot = (L.H - 7.5) * RHO, r, x;
  if (!wide) {
    r = clamp(Math.min((L.H - 7.5 - e[1] - hh - 5) * RHO / 2, L.W * 0.33), 9, 21);
    return [L.W * 0.52, foot - r, r];
  }
  /* beside the address and the line under it, a corner of each */
  function clear(r) {
    return [[e[0] + hw, e[1] + 4], [e[0] + hw * 0.5, e[1] + hh + 1]].reduce(function (m, q) {
      var d = foot - r - q[1] * RHO;
      return Math.max(m, q[0] + Math.sqrt(Math.max((r + 7) * (r + 7) - Math.max(d, 0) * Math.max(d, 0), 0)));
    }, L.W * 0.72);
  }
  for (r = clamp(Math.min(L.W * 0.14, (L.H - L.sky[0]) * RHO * 0.27), 12, 28); r > 10 && clear(r) > L.W - r - 5; r -= 0.5);
  x = Math.min(clear(r), L.W - r - 5);
  return [x, foot - r, r];
}
/* how far outside the cell's wall a place is, near enough, less than none
   within; and which way is out */
function wall(p, x, Y) {
  function F(x, Y) {
    var u = p.wide ? x - p.cx : Y - p.cy, v = p.wide ? Y - p.cy : x - p.cx, q = u / (p.len * 0.27);
    /* it has begun to draw in round its middle; no wall is quite even */
    var w = p.wid * (1 - p.nip * Math.exp(-q * q)) * (1 + 0.05 * (noise(u * 0.07 + 9.4, v > 0 ? 3 : 8, 92) - 0.5));
    u = Math.abs(u) / p.len; v = Math.abs(v) / w;
    return Math.pow(u * u * Math.sqrt(u) + v * v * Math.sqrt(v), 0.4);
  }
  var f = F(x, Y), gx = F(x + 0.3, Y) - f, gy = F(x, Y + 0.3) - f, g = Math.sqrt(gx * gx + gy * gy) + 1e-6;
  return [(f - 1) * 0.3 / g, gx / g, gy / g];
}

/* One daughter chromosome: from its centromere, which leads to the pole at
   -u, two arms trail, no two alike; before it is pulled they stand open.
   As places along it: [u, v, radius, how far along], in stitches */
function arms(c, side, a, wide) {
  var out = [], half = [[], []], k, s;
  for (k = 0; k < 2; k++) {
    var len = k ? c.lb : c.la, dir = (k ? -1 : 1) * c.up, x = 0, y = 0, sd = c.seed * 4 + k * 2 + (side > 0 ? 1 : 0), n = Math.ceil(len * 1.8);
    var bend = c.r * (0.8 + 0.4 * hash(sd, 3, 93)), end = 0.04 + 0.24 * hash(c.seed * 2 + k, 4, 93) + 0.5 * (1 - a), flick = (hash(sd, 5, 93) - 0.45) * 0.7;
    for (s = 0; s <= n; s++) {
      var t = s / n, l = t * len;
      /* leaving the centromere across the way it is pulled, then dragged */
      var an = end + (1.5 - end) * Math.exp(-l / bend) + flick * t * t;
      if (s) { x += Math.cos(an) * len / n; y += dir * Math.sin(an) * len / n; }
      var tip = Math.min((1 - t) * len / c.r, 1), r = c.r * (1 - 0.34 * Math.exp(-l * l / (c.r * c.r * 0.35))) * (1 - 0.14 * t) * Math.sqrt(1 - (1 - tip) * (1 - tip) * 0.75);
      half[k].push([x, y, r, k ? -l : l]);
    }
  }
  var lean = c.lean * (wide ? 0.24 : 0.16) * a, cs = Math.cos(lean), sn = Math.sin(lean);
  half[1].reverse().concat(half[0].slice(1)).forEach(function (q) {
    var u = q[0] * cs + q[1] * sn, v = q[1] * cs - q[0] * sn;
    out.push([side > 0 ? -u : u, v, q[2], q[3]]);
  });
  return out;
}

/* A piece of colourwork, w stitches by h rows from the stitch x0, y0, clear
   until something is worked into it */
function Patch(x0, y0, w, h) { this.x0 = x0; this.y0 = y0; this.w = w; this.h = h; this.c = new Float32Array(w * h * 4); this.d = new Float32Array(w * h); this.i = new Int16Array(w * h); }
/* a round cord along places [x, Y, radius, along] worked into it: every
   stitch wholly in yarn, lit as all the ground is lit, from over the left
   shoulder, and the shade it throws a stitch down and to the right. tone
   gives a stitch's colour from how far along the cord it is */
Patch.prototype.cord = function (pts, tone, alpha, shade) {
  var W = this.w, H = this.h, x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9, k, x, y, c = this.c, d = this.d, who = this.i, self = this;
  pts.forEach(function (p) { var R = p[2] + 2; x1 = Math.min(x1, p[0] - R); x2 = Math.max(x2, p[0] + R); y1 = Math.min(y1, (p[1] - R) / RHO); y2 = Math.max(y2, (p[1] + R) / RHO); });
  x1 = Math.max(Math.floor(x1) - this.x0, 0); y1 = Math.max(Math.floor(y1) - this.y0, 0); x2 = Math.min(Math.ceil(x2) - this.x0, W - 1); y2 = Math.min(Math.ceil(y2) - this.y0, H - 1);
  for (y = y1; y <= y2; y++) for (x = x1; x <= x2; x++) d[y * W + x] = 9;
  /* how far each stitch is outside the nearest place */
  pts.forEach(function (p, i) {
    var R = p[2] + 1.8, a = Math.max(Math.ceil(p[0] - R - self.x0 - 0.5), x1), b = Math.min(Math.floor(p[0] + R - self.x0 - 0.5), x2), e = Math.max(Math.ceil((p[1] - R) / RHO - self.y0 - 0.5), y1), f = Math.min(Math.floor((p[1] + R) / RHO - self.y0 - 0.5), y2);
    for (var y = e; y <= f; y++) for (var x = a; x <= b; x++) {
      var X = x + 0.5 + self.x0 - p[0], Y = (y + 0.5 + self.y0) * RHO - p[1], v = Math.sqrt(X * X + Y * Y) - p[2], k = y * W + x;
      if (v < d[k]) { d[k] = v; who[k] = i; }
    }
  });
  for (y = y1; y <= y2; y++) for (x = x1; x <= x2; x++) {
    k = y * W + x;
    var o = k * 4, s = x > x1 && y > y1 ? shade * clamp(0.75 - d[k - W - 1] / 1.6, 0, 1) : 0, a = clamp(0.5 - d[k] / 0.8, 0, 1) * alpha;
    if (s > 0) { c[o] *= 1 - s; c[o + 1] *= 1 - s; c[o + 2] *= 1 - s; c[o + 3] += s * (1 - c[o + 3]); }
    if (a <= 0) continue;
    var p = pts[who[k]], r = Math.max(p[2], 0.8), nx = (x + 0.5 + this.x0 - p[0]) / r, ny = ((y + 0.5 + this.y0) * RHO - p[1]) / r, nz = Math.sqrt(Math.max(1 - nx * nx - ny * ny, 0)), l = clamp(-0.52 * nx - 0.62 * ny + 0.62 * nz, 0, 1);
    var m = p[2] < 0.8 ? 1 : (0.26 + 0.86 * l + 0.4 * Math.pow(l, 8)) * (0.92 + 0.16 * hash(x + this.x0, y + this.y0, 98)), q = tone(p[3], x, y);
    for (var i = 0; i < 3; i++) c[o + i] = c[o + i] * (1 - a) + q[i] * m * a;
    c[o + 3] = c[o + 3] * (1 - a) + a;
  }
};

/* where a pair is held at t, from the middle, and how far it has come */
function pulled(P, t) {
  return P.on.map(function (o, i) {
    var a = clamp((t - 0.14 * hash(i, 31, 97)) / 0.86, 0, 1);
    a = a * a * (3 - 2 * a);
    return [o.r * 0.55 + (o.u - o.r * 0.55) * a, o.v * (0.94 + 0.06 * a), a];
  });
}

/* the cell at t, from nought to one, as stitches: [the patch, how far from
   the middle the innermost tip beside the words is] */
var DYED = null, FIBRE = null;
function anaphase(P, t, m) {
  if (!DYED) {
    DYED = DYES.map(function (h) { var c = hex(h); return [c, mul(c, 0.55)]; });
    FIBRE = [hex('#d9bd94'), hex('#dca24e'), hex('#f3cf8a')];
  }
  m.c.fill(0);
  var w = P.wide, at = pulled(P, t), slow = t * t * (3 - 2 * t), pole = P.pole * (0.9 + 0.1 * slow), A = P.A, inner = 1e9, i, s, j;
  function h(i, s) { return hash(i, s, 97); }
  function put(u, v, r, l) { return w ? [P.cx + u, P.cy + v, r, l] : [P.cx + v, P.cy + u, r, l]; }
  /* a fibre: one yarn wide, thinner to its end if it stops short */
  function strand(q, r, tone, alpha, taper) {
    var n = Math.ceil((Math.hypot(q[2] - q[0], q[3] - q[1]) + Math.hypot(q[4] - q[2], q[5] - q[3]) + Math.hypot(q[6] - q[4], q[7] - q[5])) * 1.7) + 1, o = [];
    for (var i = 0; i <= n; i++) {
      var f = i / n, g = 1 - f, a = g * g * g, b = 3 * g * g * f, c = 3 * g * f * f, d = f * f * f;
      o.push(put(a * q[0] + b * q[2] + c * q[4] + d * q[6], a * q[1] + b * q[3] + c * q[5] + d * q[7], r * (1 - taper * f * f), f));
    }
    m.cord(o, function () { return tone; }, alpha, 0.42 * alpha);
  }
  for (s = -1; s <= 1; s += 2) {
    /* out from the pole towards the wall */
    var N = w ? 9 : 7;
    for (i = 0; i < N; i++) {
      var an = (i / (N - 1) - 0.5) * 3.9 + (h(i, 11 + s) - 0.5) * 0.3, room = (P.len - P.pole - 1.6) / Math.max(Math.cos(an), 0.34), ln = Math.min(room, A * (0.62 + 0.4 * h(i, 13 + s))), bend = an + (h(i, 14 + s) - 0.5) * 0.7, X = s * pole;
      strand([X, 0, X + s * Math.cos(an) * ln * 0.35, Math.sin(an) * ln * 0.35, X + s * Math.cos(bend) * ln * 0.7, Math.sin(bend) * ln * 0.7, X + s * Math.cos(bend) * ln, Math.sin(bend) * ln], 0.34, FIBRE[0], 0.62, 1.2);
    }
  }
  /* pole to middle and past it, where those of the one side lie between
     those of the other; none is tied to a chromosome */
  var M = w ? 3 : 2, half = P.wid * (1 - P.nip);
  for (j = -1; j <= 1; j += 2) for (i = 0; i < M * 2; i++) {
    s = i % 2 ? 1 : -1;
    var f = (i + 0.5) / (M * 2), lo = w ? P.b * 1.16 : half - 5.4, v = j * (lo + (half - (w ? 2.6 : 1.8) - lo) * f), over = (0.45 + 0.75 * h(i, 23 + j)) * A * (1.05 - 0.5 * slow);
    strand([s * pole, 0, s * pole * 0.8, v * 0.66, s * pole * 0.5, v * 1.04, -s * over, v], 0.4, FIBRE[0], 0.72, 0.9);
  }
  /* a pair on three yarns of its own, gathered where it is held */
  P.on.forEach(function (o, i) {
    for (s = -1; s <= 1; s += 2) for (j = -1; j <= 1; j += 2) {
      var u = s * at[i][0], v = at[i][1], bow = o.lean * A * 0.14, side = j * (w ? 1.1 : 0.8);
      strand([s * pole, side * 0.4, s * pole + (u - s * pole) * 0.3, v * 0.34 + bow + side, s * pole + (u - s * pole) * 0.72, v * 0.84 + bow * 0.7 + side * 1.4, u, v + side * 0.6], 0.44, FIBRE[1], 0.92, 0);
    }
  });
  for (s = -1; s <= 1; s += 2) m.cord([put(s * pole, 0, w ? 1.5 : 1.3, 0)], function () { return FIBRE[2]; }, 1, 0.5);
  /* the two of a pair are dyed alike, and banded alike */
  P.on.forEach(function (o, i) {
    for (s = -1; s <= 1; s += 2) {
      var q = arms(o, s, at[i][2], w).map(function (p) {
        var u = s * at[i][0] + p[0];
        if (Math.abs(at[i][1] + p[1]) - p[2] < P.word + 1) inner = Math.min(inner, s * u - p[2]);
        return put(u, at[i][1] + p[1], p[2], p[3]);
      });
      m.cord(q, function (l) { return DYED[i][noise(l * 0.42 + 40, i * 3 + 0.5, 99) > 0.6 ? 1 : 0]; }, 1, 0.55);
    }
  });
  return inner;
}

/* a patch as bytes in a look's light, from day (0) to dusk (1) */
function bytes(m, dye, out) {
  var k = [1 - 0.46 * dye, 1 - 0.5356 * dye, 1 - 0.3736 * dye], c = m.c;
  for (var o = 0; o < c.length; o += 4) {
    var a = c[o + 3];
    out[o + 3] = 255 * a;
    if (a > 0) for (var i = 0; i < 3; i++) out[o + i] = 255 * Math.pow(clamp(c[o + i] / a * k[i], 0, 1), 1 / 2.2);
  }
  return out;
}

/* ----------------------------------------------------------- the ground */
/* What lies where, for a page laid out as L says: the places of its strata
   in rows, and of the words in them in stitches and rows from its top left
   corner. Gives back a function of a stitch, its colour in linear light. */
/* light to bytes, as a screen has them */
var SEEN = null;
function seen8(c, out) {
  if (!SEEN) { SEEN = new Uint8Array(4097); for (var j = 0; j < 4097; j++) SEEN[j] = Math.round(255 * Math.pow(j / 4096, 2 / 2.2)); }
  out = out || new Uint8ClampedArray(c.length);
  for (var i = 0; i < c.length; i++) out[i] = i % 4 === 3 ? 255 * c[i] : c[i] <= 0 ? 0 : c[i] >= 1 ? 255 : SEEN[Math.sqrt(c[i]) * 4096 | 0];
  return out;
}

function dig(L) {
  var W = L.W, H = L.H;
  var wide = L.wide, T = new Tubes(W, L.memory[0] + 24), i, k, side;
  var P = plan(L), seen = P.wide ? [P.len + 24, P.wid + 24] : [P.wid + 24, P.len + 24];
  function by(x, Y) { return Math.abs(x - P.cx) < seen[0] && Math.abs(Y - P.cy) < seen[1] ? wall(P, x, Y) : null; }
  /* roots from the turf, which feel their way round the cell; those that
     come to its wall run along it, and are its wall */
  /* where the ground comes up to, which is not quite level */
  var brow = once(function (x) { return L.first + 7 * (fbm(x * 0.045, 3, 3, 77) - 0.5); });
  for (i = 0; i < W / 3.6; i++) {
    var x = hash(i, 1, 5) * W, y = brow(x) * RHO + 1.5, len = 9 + 62 * Math.pow(hash(i, 2, 5), 1.9), pts = [], a = (hash(i, 3, 5) - 0.5) * 0.7, held = 0;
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
    T.draw(pts, 0.5 + 0.5 * hash(i, 6, 5), 0.18, mul(mix(hex('#93705c'), hex('#6c4b3f'), hash(i, 7, 5)), 0.62), 0.78, -2);
  }

  var soilA = hex('#24160f'), soilB = hex('#5b3a23');
  var beds = ['#7d3b26', '#c98a4b', '#a2552f', '#e2bd83', '#5d2f27', '#b8703c', '#d9a765', '#4b4a4d', '#8c9390', '#6b3324', '#cf9250', '#efd9ae', '#93482b', '#3b2a2b'].map(hex);
  var lava = hex('#ff7a1c');
  var rockA = hex('#262a38'), rockB = hex('#11131f');
  var INK = hex('#321a13'), AGATE = ['#dcb37a', '#a94f2c', '#e6c998', '#6a2d25', '#c67c3e'].map(hex);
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
      if (r > 1.7 && d < 1.12) {
        var nz = Math.sqrt(Math.max(1 - d * d, 0)), li = clamp((-0.5 * ex - 0.62 * ey) / r + 0.62 * nz, 0, 1), cs = mix(hex('#8d7f70'), hex('#b98f68'), hash(q, w, 36));
        c = mix(c, mul(cs, 0.16 + 0.9 * li), 1 - ss(0.95, 1.12, d));
      } else if (r > 1.7 && d < 1.6 && ex + ey > 0) c = mul(c, 0.7);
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
    /* the shade of the lip over it, up and to the left; the light it catches across from that */
    var turn = -(o[1] * 0.6 + o[2] * 0.75);
    c = mul(c, 1 - 0.72 * clamp(turn + 0.35, 0, 1) * Math.exp(-d / 5));
    c = add(c, WALL, 0.16 * Math.max(-turn, 0) * Math.exp(-d / 2.6));
    /* the wall itself, two stitches, now thicker, now thinner */
    return mix(c, mul(WALL, 0.2 + 0.36 * noise(x * 0.16, Y * 0.16, 29) + 0.24 * Math.max(-turn, 0)), 0.8 * ss(1.9, 0.7, d));
  }
  /* The geode the words are in: a nodule, lumpy as they come out of the rock,
     broken open. The beds were there before it and bent as it grew, some
     more, some less, and break off against its rind. Under the rind are bands
     of agate, which keep to its outline, lumps and all; on the last of them
     stand crystals, and what they leave open is dark, and wide enough for the
     words. Its middle, how far the dark goes from there, and how far the
     rind */
  var said = box(m), GX = m[0], GY = m[1] * RHO + (wide ? 0 : 0.5), HX = wide ? said[2] + 2.8 : (m[2] - 2) / 1.16 + 1.5, HY = said[3] * RHO + (wide ? 3 : 1.5);
  var GA = Math.min(HX + (wide ? 21.4 : 9), W / 2 - (wide ? 2.9 : 1)), GB = HY + (wide ? 20 : 17.5), RIND = wide ? 2.6 : 1.2, TURNS = 720;
  var LUMPS = [[1, 0.012, 3.6], [2, 0.03, 0], [3, 0.012, 5], [5, 0.016, 3.3], [7, 0.014, 1.2], [11, 0.012, 4], [17, 0.006, 3]], RIM = [], ARC = [0];
  (function () {
    for (var i = 0; i <= TURNS; i++) {
      var a = i / TURNS * 6.2832, c = Math.cos(a), s = Math.sin(a), n = 2.12, b = GB * (s > 0 ? 0.95 : 1.03), l = 1, r;
      LUMPS.forEach(function (o) { l += o[1] * Math.sin(o[0] * a + o[2]); });
      r = Math.pow(Math.pow(Math.abs(c) / GA, n) + Math.pow(Math.abs(s) / b, n), -1 / n) * l;
      RIM.push(Math.min(r, (W / 2 - (wide ? 1.4 : 0.7)) / Math.max(Math.abs(c), 0.01)));
      if (i) ARC.push(ARC[i - 1] + Math.hypot(RIM[i] * c - RIM[i - 1] * Math.cos(a - 6.2832 / TURNS), RIM[i] * s - RIM[i - 1] * Math.sin(a - 6.2832 / TURNS)));
    }
  })();
  var ROUNDS = ARC[TURNS];
  function turned(x, Y) { var a = Math.atan2(Y - GY, x - GX) / 6.2832 * TURNS; return a < 0 ? a + TURNS : a; }
  function read(list, a) { var i = Math.min(Math.floor(a), TURNS - 1); return list[i] + (list[i + 1] - list[i]) * (a - i); }
  /* a place in the beds has a level, s, which is the same all along a bed */
  function stream(x, Y) {
    var ex = x - GX, ey = Y - GY, R = read(RIM, turned(x, Y)), q = Math.max((ex * ex + ey * ey) / (R * R), 1), wild = ss(1, 5, q);
    var bend = 0.46 + 0.6 * (noise(x * 0.035, ey > 0 ? 3.5 : 8.5, 40) - 0.5), way = ey * (1 - bend / q);
    return { q: q, grad: Math.max(1 - bend / q * (1 - 2 * ey * ey / (R * R * q)), 0.3), s: way + (17 * (fbm(x * 0.016, Y * 0.02, 3, 41) - 0.5)) * (0.35 + 0.65 * wild) + ex * (wide ? 0.05 : 0.09) + 1.6 * (fbm(x * 0.09, Y * 0.12, 3, 44) - 0.5) * (0.4 + 0.6 * wild) };
  }
  var within = false;
  function strata(x, Y) {
    if (!deeps) grow();
    var row = Math.floor(Y / RHO) - gy0, k = row * W + Math.floor(x), dp = row >= 0 && row < gn ? deeps[k] : -99, c;
    within = dp > 0;
    if (within) return druse(x, Y, k, dp);
    var s = stream(x, Y).s, lam = 0.86 + 0.3 * (fbm(x * 0.35, Y * 0.35, 2, 46) - 0.5);
    /* the nodule stands out from them: its shade is on them, below and to
       the right the more */
    if (dp > -9) lam *= 1 - (0.34 + 0.3 * lean2(norm[k])) * Math.exp(dp / (wide ? 1.8 : 1.3));
    /* one is laid in fine bands */
    var fine = s - 1.5, vein = 3.1 + 1.6 * (noise(x * 0.05, 5, 40) - 0.5);
    if (Math.abs(fine) < vein) {
      var ri = fine * 0.95 + 0.5 * noise(x * 0.1, 4, 39) + 20, rj = Math.floor(ri);
      return mul(AGATE[rj % 5], (0.66 + 0.3 * hash(rj, 1, 38)) * lam * (Math.abs(fine) > vein - 0.5 ? 0.7 : 1));
    }
    var S = 5.2, b = Math.floor(s / S), t = s / S - b, cut = 0.25 + 0.5 * hash(b, 0, 42), sub = t > cut ? 1 : 0;
    var id = hash(b, sub, 43), edge = Math.min(Math.abs(t - cut), t, 1 - t) * S, depth = sub ? (t - cut) / (1 - cut) : t / cut;
    lam += 0.26 * noise(s * 2.6, x * 0.02, 45);
    c = beds[Math.floor(id * beds.length)];
    return mul(c, lam * (1.16 - 0.5 * depth) * (edge < 0.45 ? 0.72 : 1));
  }

  /* For each stitch about the geode: how deep in under its outline it is
     (less than none outside), the place on the outline that is nearest, the
     crystal it is of, that one's own colour there, and how that face takes a
     light. SUN is where the light comes from */
  var gy0 = Math.floor((GY - GB * 1.25) / RHO) - 3, gn = Math.ceil(GB * 2.5 / RHO) + 6, deeps = null, norm = null, gem = null, dye = null, face = null, tips = null, GEMS = [], SUN = [-0.45, -0.68, 0.58];
  var STONE = [['#170b26', '#46246e', '#8450b4', '#c39be2', '#f8ecff'], ['#170e2a', '#3c2f7c', '#7464bc', '#b3a8e8', '#f1efff'], ['#200b28', '#5e2468', '#a2549f', '#dfa4cf', '#fff0f4']].map(function (r) { return r.map(hex); }), CLEAR = hex('#fff4ea');
  function ramp(r, t) { t = clamp(t, 0, 0.9999) * 4; var i = Math.floor(t); return mix(r[i], r[i + 1], t - i); }
  /* the way out of the outline there, and how far it is turned from the light */
  function out(i) { var a = (i - 2 + TURNS) % TURNS, b = (i + 2) % TURNS, p = 6.2832 / TURNS, dx = RIM[b] * Math.cos(b * p) - RIM[a] * Math.cos(a * p), dy = RIM[b] * Math.sin(b * p) - RIM[a] * Math.sin(a * p), l = Math.hypot(dx, dy); return [dy / l, -dx / l]; }
  function lean2(i) { var o = out(i); return -(o[0] * SUN[0] + o[1] * SUN[1]) / 0.82; }
  /* how deep the bands go there: less beside the words, where there is
     little room */
  function laid(i) { var c = Math.cos(i / TURNS * 6.2832); return RIND + (wide ? 5.6 - 1.2 * c * c : 3.6 - 2.1 * c * c) + (wide ? 1.3 : 0.7) * Math.sin(i / TURNS * 6.2832 * 3 + 1) * (1 - 0.7 * c * c); }
  function inDark(x, Y) { var v = (Y - GY) / HY, u = (x - GX) / HX / (wide ? 1 : 1 - 0.1 * ss(-0.35, -0.6, v) - 0.17 * ss(0.05, 0.3, v) - 0.1 * ss(0.3, 0.8, v)); u *= u; v *= v; return u * u * (wide ? Math.sqrt(1 / Math.max(u, 0.01)) : 1) + v * v; }
  function grow() {
    var n = W * gn, i, x, y, X, Y, k, p = 6.2832 / TURNS, px = [], py = [], no = 0;
    deeps = new Float32Array(n).fill(-99); norm = new Int16Array(n); gem = new Int16Array(n); dye = new Float32Array(n * 3); face = new Float32Array(n); tips = new Float32Array(n);
    for (i = 0; i < TURNS; i++) { px.push(GX + RIM[i] * Math.cos(i * p)); py.push(GY + RIM[i] * Math.sin(i * p)); }
    for (y = 0; y < gn; y++) for (x = 0; x < W; x++) {
      X = x + 0.5; Y = (y + gy0 + 0.5) * RHO; k = y * W + x;
      var a = turned(X, Y), R = read(RIM, a), r = Math.hypot(X - GX, Y - GY), near = 1e9, at = 0;
      if (r > R + 14) continue;
      /* none nearer than along the ray can be further round than that is long */
      var far = r < R * 0.35 ? TURNS / 2 : Math.min(Math.ceil(Math.asin(Math.min(Math.abs(R - r) / r, 1)) / p) + 3, TURNS / 2);
      for (i = -far; i < far; i++) { var j = (Math.floor(a) + i + TURNS) % TURNS, d = (X - px[j]) * (X - px[j]) + (Y - py[j]) * (Y - py[j]); if (d < near) { near = d; at = j; } }
      deeps[k] = Math.sqrt(near) * (r < R ? 1 : -1);
      norm[k] = at;
    }
    /* the few in front stand clear of each other all round, a smaller one
       behind each gap between them, and low dark ones at their feet */
    if (!wide) return spears();
    var stands = Math.round(ROUNDS / 12.5);
    RANKS.forEach(function (o, z) {
      var n = stands * o[0];
      for (var q = 0; q < n; q++, no++) {
        var s = (q + [0.5, wide ? 0.42 : 0.5, 0][z] + 0.36 * (hash(no, 8, SEED) - 0.5)) / n * ROUNDS;
        for (i = 0; i < TURNS - 1 && ARC[i] < s; i++);
        var w = out(i), l0 = laid(i) - 0.3, bx = px[i] - w[0] * l0, by = py[i] - w[1] * l0;
        /* they point in, and a little to the middle, and each its own way */
        var mx = GX + (bx - GX) * (z === 2 ? 0.6 : 0.4) - bx, my = GY - by, ml = Math.hypot(mx, my), tilt = (hash(no, 1, SEED) - 0.5) * o[4];
        var dx = -w[0] * 0.6 + mx / ml * 0.4, dy = -w[1] * 0.6 + my / ml * 0.4, t = dx * Math.cos(tilt) - dy * Math.sin(tilt);
        dy = dx * Math.sin(tilt) + dy * Math.cos(tilt); dx = t;
        /* one leans no further than its edges can step evenly */
        var steep = Math.abs(dy) * (wide ? 1 : 1.5) > Math.abs(dx), lean, most = 0.5;
        if (steep) { lean = even(dx / Math.abs(dy) * RHO, most); dx = lean / RHO; dy = dy < 0 ? -1 : 1; }
        else { lean = even(dy / Math.abs(dx) / RHO, most); dy = lean * RHO; dx = dx < 0 ? -1 : 1; }
        t = Math.hypot(dx, dy); dx /= t; dy /= t;
        var room = 0;
        while (room < 30 && inDark(bx + dx * room, by + dy * room) > 1) room += 0.25;
        /* beside the words on a phone there is room for one row of them, each all the way */
        var slim = !wide && !steep, len = Math.min(room, wide ? 19 : 15) * (slim && z ? 0.98 : o[2] + o[3] * hash(no, 2, SEED)), wd = o[1] + (hash(no, 3, SEED) < 0.4 ? 2 : hash(no, 3, SEED) > 0.8 && z ? -2 : 0);
        if (slim) { wd = z === 2 ? 7 : 5; lean = 0; } else while (wd > 3 && len < wd * 0.62) wd -= 2;
        /* a broad one that leans much looks cut off along one side */
        if (wd > (wide ? 7 : 5)) lean = clamp(lean, -0.25, 0.25);
        if (len > (z ? 2 : 1.4) && (wide || z || steep)) stand(bx, by, steep, steep ? dy / Math.abs(dy) : dx / Math.abs(dx), lean, len * Math.abs(steep ? dy / RHO : dx), (wd - 1) / 2, z, i);
      }
    });
  }
  /* A phone has not the stitches for that. There each is a plain blade with a
     light half and a dark one and one line between, and they come in from all
     round toward the middle. One goes over by no stitch in a row, by a half
     or by one, or lies across, and its point goes in by one on both sides
     every row or every other, so that no edge is ever ragged. How wide each
     is, how much of the room it takes, and of which stone: over the words and
     under them, from the middle out, and down the sides */
  var OVER = [[7, 0.62, 1], [9, 0.95, 0], [5, 0.72, 0], [7, 0.8, 2], [9, 0.62, 0], [9, 1, 0], [7, 0.8, 1], [7, 0.8, 0], [7, 0.8, 0]], UNDER = [[9, 1, 0], [7, 0.7, 2], [7, 0.75, 1], [5, 0.55, 0], [7, 0.8, 0], [9, 0.7, 2], [7, 0.8, 0], [7, 0.8, 0], [7, 0.8, 1]], WEST = [[7, 0.7, 1], [5, 1, 0], [7, 1, 0], [5, 0.75, 2], [7, 0.7, 0]], EAST = [[5, 0.8, 0], [7, 1, 2], [7, 1, 0], [7, 0.75, 1], [5, 0.7, 0]];
  function spears() {
    var mid = Math.round(GY / RHO), IN = function (x, y) { var k = (y - gy0) * W + x; return x >= 0 && x < W && y >= gy0 && y < gy0 + gn && deeps[k] >= laid(norm[k]) - 0.35; };
    function free(x, y) { return inDark(x + 0.5, (y + 0.5) * RHO) > 1; }
    [OVER, UNDER].forEach(function (row, q) {
      var way = q ? -1 : 1, all = [], left = Math.round(GX) + (q ? -1 : -6), right = left;
      function one(o, back) {
        var x0 = o[0], y0 = mid, room = 0, lean;
        while (IN(x0, y0 - way)) y0 -= way;
        if (Math.abs(mid - y0) < (back ? 16 : 12)) return;
        lean = (GX + 0.15 * (x0 - GX) - x0) / Math.abs(mid - y0);
        lean = (Math.abs(lean) < 0.2 ? 0 : Math.abs(lean) < 0.75 ? 0.5 : 1) * (lean < 0 ? -1 : 1);
        while (room < 17 && free(Math.round(x0 + lean * (room + 1)), y0 + way * (room + 1))) room++;
        if (room > 4) spear(x0, y0, 0, way, lean, Math.round(room * o[2]), o[1], o[3], back);
      }
      /* side by side from the middle out, now to the right and now to the left */
      row.forEach(function (o, n) {
        var w = o[0];
        if (n % 2) { left -= w; all.push([left + (w - 1) / 2, w, o[1], o[2]]); } else { all.push([right + (w - 1) / 2, w, o[1], o[2]]); right += w; }
      });
      all.forEach(function (o, n) { one([o[0] + (n % 2 ? 1 : -1) * (o[1] + 1) / 2, 7, 0.62, (o[3] + 1) % 3], 1); });
      all.reverse().forEach(function (o) { one(o, 0); });
    });
    [-1, 1].forEach(function (d) {
      var y = mid - (d < 0 ? 13 : 14);
      (d < 0 ? WEST : EAST).forEach(function (o) {
        var y0 = y + (o[0] - 1) / 2, x0 = Math.round(GX), room = 0;
        y += o[0];
        if (y > mid + 16) return;
        while (IN(x0 + d, y0)) x0 += d;
        while (room < 9 && free(x0 - d * (room + 1), y0)) room++;
        if (room > 2) spear(x0, y0, 1, -d, 0, Math.max(Math.round(room * o[1]), 3), o[0], o[2], 0);
      });
    });
  }
  function spear(x0, y0, flat, way, lean, len, wide1, stone, back) {
    var i = GEMS.length, h = (wide1 - 1) / 2, slow = !flat && !lean && h < 4 ? 2 : 1, tip = Math.min(h * slow, len);
    GEMS.push({ arc: ARC[norm[(y0 - gy0) * W + x0]], own: hash(i, 6, 110), beat: hash(i, 7, 110) });
    for (var a = -16; a <= len; a++) {
      var e = Math.ceil(Math.max(a - (len - tip), 0) / slow), over = Math.floor(lean * a + 0.5), l = Math.min(e - h, 0) + over, r = Math.max(h - e, 0) + over, up = clamp(a / len, 0, 1);
      var ridge = Math.floor(l + (r - l) * (flat || lean || h < 4 ? 0.5 : 0.38));
      for (var c = l; c <= r; c++) {
        var x = flat ? x0 + way * a : x0 + c, y = flat ? y0 + c : y0 + way * a, k = (y - gy0) * W + x;
        if (x < 0 || x >= W || y < gy0 || y >= gy0 + gn || deeps[k] < laid(norm[k]) - 0.35) continue;
        var light = c <= ridge, glint = !back && light && c === ridge - (r - l > 3 ? 1 : 0) && a > len - tip && a < len - tip + 3, d = ramp(STONE[stone], ((light ? 0.4 + 0.2 * up : 0.18 + 0.1 * up) + (glint ? 0.18 : e && !back ? (light ? 0.09 : 0.05) : 0)) * (back ? 0.7 : 1));
        gem[k] = i + 1;
        dye[k * 3] = d[0]; dye[k * 3 + 1] = d[1]; dye[k * 3 + 2] = d[2];
        face[k] = light ? 0.6 : 0.25;
        tips[k] = glint ? 0.8 : 0;
      }
    }
  }
  /* The rows they stand in: how many to one in front, how wide in stitches, how much of
     the room they take and how much more some do, how far they lean off */
  var SEED = 110, RANKS = [[2, 7, 0.5, 0.25, 0.3], [2, 5, 0.6, 0.25, 0.4], [1, 9, 0.84, 0.2, 0.3]];
  /* a lean whose steps are all alike */
  function even(l, most) {
    var a = Math.min(Math.abs(l), most);
    return (a < 0.12 ? 0 : a < 0.38 ? 0.25 : a < 0.7 ? 0.5 : 1) * (l < 0 ? -1 : 1);
  }
  /* One of them, worked as a knitter would: every row of it is moved over by
     as much as its axis has gone, so both edges and the ridges between its
     faces step together. Three faces go up it, the left one in the light, and
     run together in its point. It goes up or down (or, steep not, across) */
  function stand(bx, by, steep, way, lean, len, half, z, at) {
    var i = GEMS.length, g = { arc: ARC[at], own: hash(i, 6, SEED), beat: hash(i, 7, SEED) }, h = hash(i, 5, SEED), col = STONE[h < 0.6 ? 0 : h < 0.82 ? 1 : 2];
    GEMS.push(g);
    len = Math.round(len);
    var tip = Math.max(Math.min(Math.round(half * (steep ? 1.7 : 1) + 0.5), len - 1), 1), apex = half > 1 && Math.abs(lean) < 0.4 ? (hash(i, 9, SEED) < 0.5 ? -0.3 : 0.3) * half : 0, one = 0, X0 = Math.floor(bx), Y0 = Math.floor(by / RHO), DEEP = [0.5, 0.78, 1][z];
    for (var a = -4; a <= len; a++) {
      var e = clamp((len - a) / tip, 0, 1), over = Math.round(lean * a), l = Math.round(apex + (-half - apex) * e), r = Math.round(apex + (half - apex) * e), up = clamp((a + 2) / (len * 0.55), 0, 1);
      /* a point that leans ends in one stitch, not in a string of them */
      if (l === r && one++ && Math.abs(lean) > 0.4) break;
      for (var c = l; c <= r + 2; c++) {
        var x = steep ? X0 + over + c : X0 + way * a, y = steep ? Y0 + way * a : Y0 + over + c, k = (y - gy0) * W + x, inn = c >= l && c <= r;
        if (x < 0 || x >= W || y < gy0 || y >= gy0 + gn || deeps[k] < laid(norm[k]) - 0.35) continue;
        if (!inn) {
          /* its shade on those behind it */
          if (gem[k] && a > 0) { var f0 = c === r + 1 ? 0.45 : 0.75; dye[k * 3] *= f0; dye[k * 3 + 1] *= f0; dye[k * 3 + 2] *= f0; face[k] *= f0; }
          continue;
        }
        var u = (c - l + 0.5) / (r - l + 1), side = u < 0.36 ? 0 : u < 0.68 ? 1 : 2, top = a > len - tip, f = [0.82, 0.52, 0.2][side] + (top ? [0.18, 0.2, 0.12][side] : 0);
        var tone = f * f * 0.62 * DEEP * (0.88 + 0.24 * g.own) * (0.5 + 0.5 * up), d = ramp(col, 0.1 + tone);
        gem[k] = i + 1;
        dye[k * 3] = d[0]; dye[k * 3 + 1] = d[1]; dye[k * 3 + 2] = d[2];
        face[k] = (0.25 + f) * (0.45 + 0.55 * up) * (0.6 + 0.4 * DEEP);
        tips[k] = Math.exp(-Math.pow(a - (len - tip), 2) / 2.4 / (wide ? 2 : 1)) * (0.4 + 0.6 * f) * 1.05;
      }
    }
  }
  /* a stitch of a crystal that holds so much light, and has so much of a glint */
  function jewel(k, lit, spark, out) {
    var f = face[k], a = 1 + (wide ? 1.15 : 0.5) * lit + (wide ? 0.75 : 0.25) * spark, b = 0.24 * lit * lit * f * f + spark * tips[k], w = Math.min(b, 1);
    /* a weak glint is violet, and only a strong one white */
    out[0] = dye[k * 3] * a + 0.12 * lit * f + CLEAR[0] * b * (0.55 + 0.45 * w); out[1] = dye[k * 3 + 1] * a + 0.05 * lit * f + CLEAR[1] * b * (0.28 + 0.72 * w); out[2] = dye[k * 3 + 2] * a + 0.2 * lit * f + CLEAR[2] * b;
    return out;
  }
  /* agate, from under the rind to where the crystals stand: a colour, and
     how wide */
  var BANDS = (wide ? [['#8a3f27', 0.12], ['#dcb37a', 0.13], ['#a9502d', 0.15], ['#e6c998', 0.08], ['#5d2f27', 0.12], ['#7f8890', 0.13], ['#d9d4cf', 0.12], ['#59607a', 0.15]] : [['#a34a28', 0.2], ['#dcb37a', 0.2], ['#6a2d2a', 0.2], ['#b8a698', 0.18], ['#59607a', 0.22]]).map(function (b) { return [hex(b[0]), b[1]]; });
  var CRUST0 = hex('#2a1a16'), CRUST1 = hex('#8f6f5a');
  function druse(x, Y, k, dp) {
    var i = norm[k], turn = -lean2(i), to = laid(i), n;
    if (dp < RIND) {
      n = fbm(x * 0.45, Y * 0.45, 2, 36);
      return mul(mix(CRUST0, CRUST1, clamp(0.1 + 0.9 * n * (0.55 + 0.6 * turn), 0, 1)), (0.8 + 0.35 * turn) * (dp > RIND - 0.6 ? 0.6 : 1));
    }
    if (gem[k]) return jewel(k, kept(GEMS[gem[k] - 1], gem[k], STILL), 0, [0, 0, 0]);
    if (dp < to) {
      n = (dp - RIND + 0.5 * (noise(x * 0.1, Y * 0.1, 37) - 0.5)) / (to - RIND);
      for (var j = 0; j < BANDS.length - 1 && n > BANDS[j][1]; j++) n -= BANDS[j][1];
      /* it goes down like the side of a bowl: lit across from the light */
      var pale = BANDS[j][0];
      /* a thin pale one would lie in it as a chalk mark */
      if (!wide) pale = mix(pale, BANDS[0][0], 0.62 * ss(3.2, 1.6, to - RIND));
      return mul(pale, (0.8 - 0.2 * turn) * (0.9 + 0.2 * noise(x * 0.4, Y * 0.4, 38)));
    }
    /* where none stands over it, the stone they grow out of */
    var foot = ss(to + (wide ? 5 : 4 + 2.5 * ss(16, 8, Math.abs(Y - GY))), to + (wide ? 0.5 : 0.5 + 2 * ss(16, 8, Math.abs(Y - GY))), dp + 1.5 * (noise(x * 0.4, Y * 0.4, 39) - 0.5));
    if (foot > 0) return mix(mul(INK, 0.9), mul(ramp(STONE[0], 0.16 + 0.12 * noise(x * 0.5, Y * 0.5, 37)), 0.9), foot);
    return mul(INK, (0.7 + 0.45 * fbm(x * 0.08, Y * 0.08, 3, 47)) * (0.4 + 0.6 * ss(2.2, 0.6, inDark(x, Y))));
  }

  /* What moves in the hollow: memories come. A light comes to the crystals from
     one side or the other, and goes on round among them for a while; those it
     goes by wake in turn, and keep it, some a while, some long. The stone
     round them, and the agate, only stand there: nothing shines but they */
  var STILL = 400, EACH = wide ? 1.7 : 2.3, RUN = wide ? 15 : 9, CAME = [];
  function comer(n) {
    var i = ((n % 32) + 32) % 32;
    if (CAME[i] && CAME[i].n === n) return CAME[i];
    return (CAME[i] = { n: n, at: (n + 0.5 * hash(n, 3, 103)) * EACH, arc: ((n & 1 ? 0 : 0.5) + 0.3 * (hash(n, 4, 103) - 0.5) + 1) % 1 * ROUNDS, way: hash(n, 1, 103) > 0.5 ? 1 : -1, span: ROUNDS * (0.16 + 0.22 * hash(n, 2, 103)), much: 0.65 + 0.35 * hash(n, 5, 103) });
  }
  /* how far round it is from where the light o came in, the way that goes */
  function round(o, arc) { var d = (arc - o.arc) * o.way / ROUNDS; return (d - Math.floor(d + 0.12)) * ROUNDS; }
  /* how much light the crystal g, the ith, holds at t */
  var KEEP = 26;
  function kept(g, i, t) {
    var sum = 0, long = 1.8 + 9 * g.beat * g.beat;
    for (var n = Math.floor(t / EACH), e = Math.floor((t - KEEP - 8) / EACH); n >= e; n--) {
      if (hash(i, n, 104) < 0.45) continue;
      var o = comer(n), d = round(o, g.arc), past = Math.max(d - o.span, -d, 0);
      if (past > 9) continue;
      var age = t - o.at - Math.max(d, 0) / RUN - 0.4 * hash(i, n, 105);
      if (age <= 0 || age > KEEP) continue;
      sum += o.much * Math.exp(-past * past / 14) * (0.4 + 0.6 * hash(i, n, 109)) * (1 - Math.exp(-age * age * 7)) * Math.exp(-age / long) * ss(KEEP, KEEP - 9, age);
    }
    return 1 - Math.exp(-1.3 * sum);
  }
  /* and by itself it glints now and then, as if one's head had moved */
  function winks(g, i, t) {
    var P = 4 + 4.5 * g.own, u = t / P + g.beat, n = Math.floor(u), s = (u - n) * P - 0.2;
    return s < 0 || s > 2 ? 0 : ss(0, 0.55, s) * ss(2, 0.6, s) * (0.3 + 0.7 * hash(i, n, 100));
  }
  function remember(sheet) {
    if (!deeps) grow();
    var y0 = Math.max(sheet.y0, gy0), y1 = Math.min(sheet.y1, gy0 + gn), x, y, k, gems = [], dark = [], used = [], lit = [], wink = [], rowLamp = [];
    if (y0 >= y1) return null;
    evening = sheet.dusk;
    for (y = sheet.y0; y < sheet.y1; y++) rowLamp.push(lamp(y));
    /* which stitches are crystal, and which the dark before them */
    for (y = y0; y < y1; y++) for (x = 0; x < W; x++) {
      var g = (y - gy0) * W + x, dp = deeps[g];
      if (dp <= 0) continue;
      k = ((y - sheet.y0) * W + x) * 4;
      if (gem[g]) { gems.push([k, g]); used[gem[g]] = 1; }
      else if (dp > laid(norm[g])) dark.push([k, x + 0.5, (y + 0.5) * RHO]);
    }
    if (!gems.length) return null;
    var tone = [0, 0, 0];
    return function (t, c) {
      var i, n, k, q, o, a, u, lamps = [], lm;
      /* a breath of the light in the dark before them */
      for (n = Math.floor(t / EACH) - 9; n < t / EACH + 1; n++) {
        o = comer(n);
        var head = (t - o.at) * RUN;
        if (head <= 0 || t - o.at >= 9) continue;
        u = Math.min(head, o.span);
        a = ((o.arc + o.way * u) / ROUNDS + 1) % 1 * ROUNDS;
        for (i = 0; i < TURNS && ARC[i] < a; i++);
        var ra = i / TURNS * 6.2832, rr = RIM[i % TURNS] * 0.66;
        lamps.push([GX + Math.cos(ra) * rr, GY + Math.sin(ra) * rr, o.much * ss(0, 6, head) * ss(o.span + 3 * RUN, o.span, head)]);
      }
      for (i = 0; i < GEMS.length; i++) if (used[i + 1]) { lit[i + 1] = kept(GEMS[i], i + 1, t); wink[i + 1] = winks(GEMS[i], i + 1, t); }
      for (i = 0; i < gems.length; i++) {
        q = gems[i]; k = q[0]; n = gem[q[1]];
        jewel(q[1], lit[n], wink[n], tone);
        lm = rowLamp[Math.floor(k / 4 / W)];
        c[k] = tone[0] * lm[0]; c[k + 1] = tone[1] * lm[1]; c[k + 2] = tone[2] * lm[2];
      }
      for (i = 0; i < dark.length; i++) {
        q = dark[i]; k = q[0]; a = 0;
        for (n = 0; n < lamps.length; n++) { var ex = q[1] - lamps[n][0], ey = q[2] - lamps[n][1], e = ex * ex + ey * ey; if (e < 120) a += lamps[n][2] * Math.exp(-e / 26) * ss(120, 80, e); }
        if (a < 0.01) continue;
        lm = rowLamp[Math.floor(k / 4 / W)];
        c[k] += 0.04 * a * lm[0]; c[k + 1] += 0.018 * a * lm[1]; c[k + 2] += 0.055 * a * lm[2];
      }
    };
  }
  /* The cave: a hollow broken through the lowest of the beds, with spikes of
     stone from its roof, walls to either side, a tunnel out of it on the
     right, and a pool of molten rock for a floor, seen from its near shore.
     It is all in straight lines, as stone breaks. T0 and B0 are where the
     words in it begin and end */
  var lavaY = (L.cave[1] - 33) * RHO, shoreY = (L.cave[1] - 4) * RHO, roofY = (L.cave[0] + (wide ? 13 : 15)) * RHO, T0 = (cv[1] - cv[3]) * RHO, B0 = (cv[1] + cv[3]) * RHO;
  function jag(x, s) { var i = Math.floor(x), a = hash(i, s, 60); return a + (hash(i + 1, s, 60) - a) * (x - i) - 0.5; }
  function bent(l, Y) {
    for (var i = 1; i < l.length - 1 && Y > l[i][0]; i++);
    return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * clamp((Y - l[i - 1][0]) / (l[i][0] - l[i - 1][0]), 0, 1);
  }
  /* how far each wall stands into the page at a height; where they come down
     to the pool they go on toward us, and out of the picture */
  var SIDE = wide ? clamp(W / 180, 0.45, 1) : 1;
  function sides(l) { return l.map(function (p) { return [p[0], p[1] * SIDE]; }); }
  var LEFT = sides(wide ? [[T0 - 26, 6], [T0 - 8, 20], [T0 + 6, 25], [B0 - 6, 17], [B0 + 5, 33], [B0 + 13, 36], [lavaY - 9, 26], [lavaY - 1, 31], [lavaY + 3, 27], [lavaY + 9, 22], [lavaY + 15, 20], [lavaY + 28, 12]]
    : [[T0 - 14, 2], [T0 - 2, 3], [B0 - 10, 1.5], [B0 + 1, 4], [B0 + 8, 13], [B0 + 13, 15], [B0 + 22, 8], [lavaY - 2, 11], [lavaY + 2, 8], [lavaY + 10, 5], [lavaY + 28, 1]]);
  var RIGHT = sides(wide ? [[T0 - 22, 8], [T0 - 2, 24], [T0 + 12, 19], [B0 - 6, 28], [B0 + 1, 25], [B0 + 5, -6], [B0 + 15, -6], [B0 + 19, 24], [lavaY - 6, 37], [lavaY + 1, 33], [lavaY + 5, 26], [lavaY + 12, 25], [lavaY + 28, 15]]
    : [[T0 - 16, 2], [T0 - 4, 8], [T0 + 5, 11], [T0 + 14, 9], [B0 - 4, 6], [B0 + 2, -5], [B0 + 14, -5], [B0 + 18, 9], [lavaY - 6, 14], [lavaY + 1, 12], [lavaY + 7, 6], [lavaY + 28, 2]]);
  var roof = once(function (x) {
    var u = (x / W - (wide ? 0.47 : 0.57)) * 2;
    return roofY + (wide ? 30 : 25) * Math.pow(Math.abs(u), 1.7) + (wide ? 9 : 6) * jag(x / 9, 1) + 3 * jag(x / 3.5, 2);
  });
  /* the spikes: [x, where it is rooted, which way it points, how long, half
     its width there, its number]; none comes down among the words */
  function spikes(far) {
    var o = [], S = far ? (wide ? 11 : 9) : (wide ? 9.5 : 7.4), s = far ? 1501 : 1500;
    for (var i = 0; i < W / S; i++) {
      var x = (i + 0.25 + 0.5 * hash(i, 1, s)) * S, r = roof(x) - 2 + (far ? 3 : 0), h = hash(i, 2, s), n = (far ? 9 : 6) + (wide ? 24 : 20) * h * h, by = Math.abs(x - cv[0]) / cv[2];
      n = Math.min(n, (by < 1.08 ? T0 - 3 - 5 * hash(i, 3, s) : B0 - 4) - r);
      if (n > 4) o.push([x, r, 1, n, 1.1 + (far ? 0.15 : 0.17) * n, i]);
    }
    /* and those that stand: far off on the other shore, or by the walls */
    for (i = 0; i < (far ? 6 : 0); i++) {
      h = hash(i, 4, s);
      o.push([W * (0.5 + (i % 2 ? 1 : -1) * (wide ? [0.31, 0.27, 0.2] : [0.36, 0.27, 0.14])[i >> 1]) + 3 * h, lavaY + 1, -1, (wide ? [34, 19, 7] : [24, 11, 4])[i >> 1] * (0.8 + 0.4 * h), (wide ? [11, 8, 9] : [6, 5, 6])[i >> 1], 40 + i]);
    }
    if (!far) (wide ? [[42 * SIDE, 13, 4.2], [W - 42 * SIDE, 17, 4.6], [W - 33 * SIDE, 9, 4]] : [[W - 14.5, 9, 3.4]]).forEach(function (a, i) { o.push([a[0], lavaY + 1.5, -1, a[1], a[2], 60 + i]); });
    return o;
  }
  var SPIKES = [spikes(false), spikes(true)], at = null;
  /* how far a place is from the nearest of them, less than none within one,
     which is then at */
  function toSpike(list, x, Y, most) {
    at = null;
    for (var i = 0; i < list.length; i++) {
      var p = list[i], dx = Math.abs(x - p[0]), s = (Y - p[1]) * p[2] / p[3], d;
      if (dx > p[4] + most || s < -0.2) continue;
      d = s < 1 ? dx - p[4] * Math.pow(1 - Math.max(s, 0), 0.8) * (1 + 0.35 * jag(Y / 3, p[5] + 9)) : Math.hypot(dx, (s - 1) * p[3]);
      if (d < most) { most = d; at = p; }
    }
    return most;
  }
  /* how far the nearest stone is, in stitches; less than none in it */
  function room(x, Y) {
    var d = Math.min((Y - roof(x)) * 0.9, x - bent(LEFT, Y) - 4 * jag(Y / 6, 3) - 1.6 * jag(Y / 2.4, 4), W - x - bent(RIGHT, Y) - 4 * jag(Y / 6, 5) - 1.6 * jag(Y / 2.4, 6));
    return Math.min(d, toSpike(SPIKES[0], x, Y, Math.max(d, 0.01)));
  }
  /* and the same for the back of the cave, which is seen past them */
  function recess(x, Y) {
    var g = wide ? 13 * SIDE : 6.5, d = Math.min((Y - roof(x) - g * 0.8 - 3 * jag(x / 5, 9)) * 0.9, x - bent(LEFT, Y - 5) * 0.8 - g - g * 0.7 * jag(Y / 9, 10) - 3.4 * jag(Y / 3.4, 11), W - x - Math.max(bent(RIGHT, Y - 5), 1) * 0.8 - g - g * 0.7 * jag(Y / 8, 12) - 3.4 * jag(Y / 3.4, 13));
    return Math.min(d, toSpike(SPIKES[1], x, Y, Math.max(d, 0.01)));
  }
  function field(x, Y) { return clamp(room(x, Y) * 0.02, -0.5, 0.3); }
  /* clay as the heat below has left it: umber, then char. What is in the
     hollow it has not touched */
  function baked(x, Y) {
    var c = strata(x, Y);
    if (within) return c;
    var h = ss(-40, 22, Y - L.cave[0] * RHO + 18 * (fbm(x * 0.035, Y * 0.05, 3, 49) - 0.5)), l = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2];
    l *= 0.5 + 1.5 * l;
    return mix([c[0] * (1 - 0.3 * h), c[1] * (1 - 0.55 * h), c[2] * (1 - 0.6 * h)], [0.008 + l * 0.27, 0.0045 + l * 0.125, 0.0045 + l * 0.07], h);
  }
  /* Stone, in facets: each its own way round, flat, and dark where it meets
     the next. [its middle x, Y, how it is turned x, Y, its number], and how
     far off the next one is in brink */
  var FACETS = {}, brink = 0;
  function facet(x, Y, S) {
    var i0 = Math.floor(x / S), j0 = Math.floor(Y / S), d1 = 1e9, d2 = 1e9, a, b;
    for (var j = -1; j < 2; j++) for (var i = -1; i < 2; i++) {
      var k = (i0 + i) * 4096 + j0 + j, f = FACETS[S * 1e8 + k];
      if (!f) f = FACETS[S * 1e8 + k] = [(i0 + i + 0.1 + 0.8 * hash(i0 + i, j0 + j, 1510)) * S, (j0 + j + 0.1 + 0.8 * hash(i0 + i, j0 + j, 1511)) * S, 2 * hash(i0 + i, j0 + j, 1512) - 1, 2 * hash(i0 + i, j0 + j, 1513) - 1, hash(i0 + i, j0 + j, 1514), null];
      var ex = x - f[0], ey = (Y - f[1]) * 1.15 - 0.35 * ex, d = ex * ex + ey * ey;
      if (d < d1) { d2 = d1; b = a; d1 = d; a = f; } else if (d < d2) { d2 = d; b = f; }
    }
    brink = Math.sqrt(d2) - Math.sqrt(d1);
    return a;
  }
  var SLATE = [hex('#131118'), hex('#3a3743'), hex('#5f5a68')];

  /* The fire. What is molten is never still: all of it is worked out for a
     second t, the same whichever stitch asks, and the ground as it lies
     still is what it was at WAS. drift is noise that turns into other noise
     as t goes on */
  var WAS = 62.1, GLARE = hex('#ff6a1a'), FLAME = hex('#ff7420'), fire = 0, open = 0, rim = 0, coal = 0, lot = 0, bare = null, then = null;
  function drift(x, y, t, s) {
    var n = Math.floor(t), u = t - n, a = noise(x, y, s + n % 997 * 7);
    return a + (noise(x, y, s + (n + 1) % 997 * 7) - a) * u * u * (3 - 2 * u);
  }
  /* Where the lake ends it sinks into the rock: at the near shore cracks go
     down out of it, each with an arm or two, that glow and are cooler the
     further down. [x, how long, half as wide at the top, how far it leans,
     its number], and those of the arms, which also begin further down */
  var VEINS = (function () {
    var o = [], n = wide ? 9 : 4, i, a;
    for (i = 0; i < n; i++) {
      var x = (i + 0.5 + 0.85 * (hash(i, 1, 1400) - 0.5)) / n * W, mid = Math.abs(x / W - 0.5) * 2, len = (wide ? mixed(17, 46, ss(0.35, 0.8, mid)) : 26) * (0.72 + 0.56 * hash(i, 2, 1400));
      a = [x, len, 0.6 + 1.5 * Math.pow(hash(i, 3, 1400), 1.6), (hash(i, 4, 1400) - 0.5) * 0.7, 1402 + i * 3, 0];
      o.push(a);
      for (var j = 0; j < 2; j++) if (hash(i, 5 + j, 1400) > 0.25) {
        var at0 = len * (0.12 + 0.34 * j + 0.2 * hash(i, 7 + j, 1400)), way = (j + i) % 2 ? 1 : -1;
        o.push([track(a, at0), len * (0.3 + 0.25 * hash(i, 9 + j, 1400)), a[2] * 0.55, way * (0.5 + 0.6 * hash(i, 11 + j, 1400)), 1440 + i * 5 + j * 2, at0]);
      }
    }
    return o;
  })();
  function track(a, d) { var e = d - a[5]; return a[0] + a[3] * e + ss(0, 5, e) * (3.4 * jag(d / 4.4, a[4]) + 1.5 * jag(d / 1.9, a[4] + 1)); }
  /* the near shore: over each of them the lake runs down a little way */
  var shore = once(function (x) {
    var y = shoreY + 7 * jag(x / 15, 7) + 3.4 * jag(x / 5.5, 8) + 1.4 * jag(x / 2, 9), i, a, e;
    for (i = 0; i < VEINS.length; i++) { a = VEINS[i]; if (a[5]) continue; e = Math.abs(x - track(a, 2)) / (a[2] + 1.2); if (e < 5) y = Math.max(y, shoreY - 3) + 5.5 * Math.exp(-e * 1.5); }
    return y;
  });
  /* what they come to at a stitch: into V, how hot it is in one, how much of
     its light the rock beside it has, and the beat it glows to */
  var V = [0, 0, 0];
  function vein(x, Y) {
    var d = Y - shoreY, i, a, e, u, h, m, g;
    V[0] = V[1] = V[2] = 0;
    if (d < -6 || d > 62) return;
    /* they are dim where they pass behind the words */
    e = L.eye.rock; g = Math.max(Math.abs(x - e[0]) / (e[2] + 3), Math.abs(Y / RHO - e[1]) / (e[3] + 3));
    g = 0.42 + 0.58 * ss(0.96, 1.12, g);
    for (i = 0; i < VEINS.length; i++) {
      a = VEINS[i]; e = d - a[5];
      if (e < (a[5] ? 0 : -6) || e > a[1] || Math.abs(x - a[0]) > 16 + a[1]) continue;
      u = Math.max(e, 0) / a[1];
      m = Math.abs(x - track(a, Math.max(d, 0))) / Math.sqrt(1 + a[3] * a[3]) - a[2] * Math.pow(1 - u, 0.8) - 0.12;
      if (m > 9) continue;
      h = (1.3 - 0.95 * Math.pow(clamp(d / 46, 0, 1), 0.65)) * ss(1, 0.72, u) * g;
      if (h * ss(0.55, -0.35, m) > V[0]) { V[0] = h * ss(0.55, -0.35, m); V[2] = 2 + (d * 0.03 + hash(i, 1, 1401)) % 1; }
      V[1] = Math.max(V[1], h * h * Math.exp(-Math.max(m, 0) / 1.5));
    }
  }
  function brim(x, t) { return lavaY + 0.5 * (noise(x * 0.09, 1, 57) - 0.5) + 0.9 * (drift(x * 0.055, 4, t * 0.3, 1200) - 0.5); }
  /* light by heat, as iron has it: black, red, orange, yellow, near white */
  var HEAT = new Float32Array(4 * 70);
  (function () {
    var at = [0, 0.2, 0.42, 0.66, 0.9, 1.12, 1.3], of = ['#1c0a0a', '#48100a', '#a82409', '#f0560f', '#ff961f', '#ffcf55', '#fff0b4'].map(hex);
    for (var i = 0; i < 70; i++) {
      for (var h = i / 50, j = 0; j < 5 && h > at[j + 1]; j++);
      var c = mix(of[j], of[j + 1], clamp((h - at[j]) / (at[j + 1] - at[j]), 0, 1));
      HEAT[i * 4] = c[0]; HEAT[i * 4 + 1] = c[1]; HEAT[i * 4 + 2] = c[2];
    }
  })();

  /* a blister in the lava: it swells, thins and brightens, gives way, and
     what it lay on is bright for a while. [x, Y of its foot, half its width,
     its height, its light, the light it leaves, the width of that, seconds
     since it gave way, its number] */
  var BLISTERS = wide ? 7 : 3;
  function blister(i, t) {
    var P = 8 + 4 * hash(i, 1, 1300), u = t / P + hash(i, 2, 1300), n = Math.floor(u), s = (u - n) * P, id = i * 8191 + n, G = 3.4 + hash(id, 3, 1300);
    var x = (i + 0.2 + 0.6 * hash(id, 4, 1300)) / BLISTERS * W, p = 5 + 11 * hash(id, 5, 1300), r = (2.7 + 0.15 * p) * (0.85 + 0.4 * hash(id, 6, 1300)), q = s - G, a = clamp(s / G, 0, 1), e = a * a * (3 - 2 * a);
    var sag = q > 0 ? Math.exp(-q * q / 0.12) : 1, left = q > 0 ? ss(0, 0.5, q) * Math.exp(-q / 1.2) * ss(4.4, 3, q) : 0;
    return [x, brim(x, t) + p, r * (0.45 + 0.55 * e), r * 0.85 * e * sag, (0.2 + 0.8 * e * e) * sag * ss(0, 0.8, s), left, r * (1 + 0.9 * (1 - Math.exp(-Math.max(q, 0) / 0.9))), q, id];
  }

  /* what flies: the few drops a blister throws, which fall back, and the
     embers, which rise by ways that waver, from white hot to dark red, and go
     out. [x, Y, red, green, blue]; none is bright among the words */
  var EMBERS = wide ? 60 : 26, RED = hex('#a8200c'), YOUNG = hex('#ffc04a');
  function mote(o, x, Y, heat, much) {
    var ux = (x - cv[0]) / cv[2], uy = (Y / RHO - cv[1]) / cv[3], c;
    much *= 0.08 + 0.92 * ss(0.8, 1.7, ux * ux + uy * uy);
    if (much < 0.004 || x < -1 || x > W + 1) return;
    c = heat > 0.55 ? mix(lava, YOUNG, (heat - 0.55) / 0.45) : mix(RED, lava, heat / 0.55);
    o.push([x, Y, c[0] * much, c[1] * much, c[2] * much]);
  }
  function motes(t, B) {
    var o = [], i, j;
    for (i = 0; i < B.length; i++) for (j = 0; j < 6; j++) {
      var b = B[i], q = b[7], up = 6 + 7 * hash(b[8], j, 1301), y = b[1] - 1 - up * q + 3.4 * q * q;
      if (q <= 0 || q > 4 || y > b[1] || hash(b[8], j, 1303) > 0.8) continue;
      mote(o, b[0] + (hash(b[8], j, 1302) - 0.5) * 7 * q, y, Math.exp(-q / 2.6), ss(0, 0.15, q) * ss(b[1], b[1] - 2, y));
    }
    for (i = 0; i < EMBERS; i++) {
      var P = 9 + 9 * hash(i, 1, 1310), u = t / P + hash(i, 2, 1310), n = Math.floor(u), s = u - n, id = i * 8191 + n, x = hash(id, 3, 1310) * W, h = 14 + 78 * Math.pow(hash(id, 4, 1310), 1.6);
      var rise = h * (1.35 * s - 0.35 * s * s), a = hash(id, 5, 1310) * 6.28, wave = 0.7 + 0.03 * rise;
      /* the draught carries them out past the words on either side */
      x += wave * (1.6 * Math.sin(rise * 0.16 + a) + 0.9 * Math.sin(rise * 0.37 + a * 3) - 1.6 * Math.sin(a) - 0.9 * Math.sin(a * 3)) + (x < cv[0] ? -1 : 1) * 0.16 * rise * ss(0, 40, rise) * ss(cv[2] * 1.3, cv[2] * 0.6, Math.abs(x - cv[0]));
      mote(o, x, brim(x, t) + 1 - rise, 1 - s * (1.1 - 0.1 * s), (0.45 + 0.55 * hash(id, 7, 1310)) * ss(0, 0.05, s) * ss(1, 0.6, s) * (0.85 + 0.15 * Math.sin(t * 1.7 + a * 5)));
    }
    return o;
  }

  /* The crust, in plates that jostle, seen from over the shore: smaller and
     flatter the further out. u and v are places on the lava, one plate to
     each square of them. Kept for a second: where the plates are */
  var FARU = 2.64 / 14, ROWS = 18;
  function plates(t) {
    var B = [], i, j;
    for (i = 0; i < BLISTERS; i++) B.push(blister(i, t));
    var go = t * 0.05, u0 = Math.floor(-W / 2 * FARU + go) - 2, n = Math.ceil(W * FARU) + 5, at = new Float32Array(n * ROWS * 4);
    for (j = 0; j < ROWS; j++) for (i = 0; i < n; i++) {
      var a = u0 + i, k = (j * n + i) * 4, f = hash(a, j, 1320) * 6.28;
      at[k] = a + 0.5 + 0.56 * (hash(a, j, 1321) - 0.5) + 0.17 * Math.sin(t * (0.3 + 0.25 * hash(a, j, 1322)) + f);
      at[k + 1] = j - 1.5 + 0.56 * (hash(a, j, 1323) - 0.5) + 0.17 * Math.cos(t * (0.26 + 0.25 * hash(a, j, 1324)) + f);
      at[k + 2] = hash(a, j, 1325);
      /* how thick it is: some have only a skin, some are gone */
      at[k + 3] = 0.5 + 0.5 * Math.sin(t * (0.22 + 0.2 * hash(a, j, 1326)) + f * 3);
    }
    return { t: t, B: B, go: go, u0: u0, n: n, at: at, brim: [] };
  }
  /* the lava at a stitch, F being the plates: into M, red, green, blue and
     how much of the stitch it is */
  var nudge = 0.5, M = [0, 0, 0, 0], FALLS = wide ? [[35.5 * SIDE, B0 + 9, 1.9], [W - 33 * SIDE, lavaY - 15, 1.5]] : [[11.5, B0 + 11, 1.7]];
  function molten(x, Y, F) {
    var t = F.t, top = F.brim[x | 0], i, j, k, h = 0, tone = 0;
    if (top === undefined) top = F.brim[x | 0] = brim(x, t);
    var p = Math.max(Y - top, 0), all = clamp((Y - top) / RHO + 0.5, 0, 1);
    if (all > 0) {
      /* a level lake, seen from low over its shore */
      var z = p + 14, cool = ss(13, 27, p), u = (x - W / 2) * 2.64 / z + F.go, v = 264 * (1 / 14 - 1 / z), d1 = 99, k1 = 0, e = 99;
      u += (noise(u * 1.7, v * 1.7, 1330) - 0.5) * 0.5; v += (noise(u * 1.9 + 9, v * 1.9, 1331) - 0.5) * 0.5;
      var a = Math.floor(u) - F.u0, b = Math.floor(v) + 2, A = F.at;
      for (j = Math.max(b - 1, 0); j < b + 2 && j < ROWS; j++) for (i = Math.max(a - 1, 0); i < a + 2 && i < F.n; i++) {
        k = (j * F.n + i) * 4;
        var ex = u - A[k], ey = v - A[k + 1], d = ex * ex + ey * ey;
        if (d < d1) { d1 = d; k1 = k; }
      }
      /* how far the edge of its plate is, one being a plate */
      var cu = A[k1], cv1 = A[k1 + 1], ou = u - cu, ov = v - cv1, far = 170 / (z * z);
      for (j = Math.max(b - 1, 0); j < b + 2 && j < ROWS; j++) for (i = Math.max(a - 1, 0); i < a + 2 && i < F.n; i++) {
        k = (j * F.n + i) * 4;
        if (k === k1) continue;
        ex = A[k] - cu; ey = A[k + 1] - cv1; d = Math.sqrt(ex * ex + ey * ey);
        d = d / 2 - (ou * ex + ov * ey) / d;
        if (d < e) e = d;
      }
      /* how wide the crack beside it stands just now, and the heat that
         goes about under it all */
      var gap = drift(u * 0.5, v * 0.45, t * 0.2, 1340), flow = drift(u * 0.8 + t * 0.1, v * 0.8, t * 0.42, 1345), wd = 0.035 + 0.16 * ss(0.44, 0.88, gap) + 0.07 * (1 - A[k1 + 3]);
      /* it cools as it comes near */
      wd *= 1 - 0.3 * cool;
      var in1 = ss(wd - far * 0.35, wd + far * 0.65, e), skin = 0.3 + 0.7 * ss(0.1, 0.6, A[k1 + 3]);
      h = 0.42 - 0.1 * cool + 0.5 * flow + 0.54 * ss(0.15, 0.85, drift(u * 2.3 - t * 0.12 + 1.5 * flow, v * 2.2 + t * 0.07, t * 0.55, 1347));
      if (h > 0.92) h = 0.92 + (h - 0.92) * 0.55;
      /* a plate is red at its edge, and dark within */
      var on = 0.06 + 0.16 * (1 - skin) + 0.4 * Math.exp(-Math.max(e - wd, 0) / 0.09) + 0.14 * (flow - 0.5);
      h += (on - h) * in1 * (0.86 + 0.14 * skin);
      tone = in1 * (0.35 + 0.9 * A[k1 + 2]);
      /* far off it is all one glare */
      h += (0.88 + 0.3 * (gap - 0.5) - h) * 0.75 * Math.exp(-p / 2.2);
    }
    for (i = 0; i < FALLS.length; i++) {
      var f = FALLS[i], dx = x - f[0] - 1.6 * jag(Y / 7, 20 + i) + (f[0] < W / 2 ? 4.5 : -4.5) * Math.exp(-Math.max(Y - f[1], 0) / 1.1), w1 = f[2] * (1 + 0.5 * ss(top - 8, top, Y));
      if (Math.abs(dx) > 9) continue;
      if (Y > f[1] - 1 && Y < top + 0.6 && Math.abs(dx) < w1 + 1) {
        /* a thread of it that runs down from the wall */
        var cov = clamp(w1 - Math.abs(dx) + 0.5, 0, 1) * ss(f[1] - 1, f[1] + 1, Y);
        h = h * all + (0.72 + 0.62 * noise(x * 0.7 + 3 * i, Y * 0.2 - t * 0.95, 1360 + i) - 0.32 * Math.pow(dx / w1, 2)) * (1 - all);
        tone *= all; all = Math.max(all, cov);
      } else if (all > 0) {
        /* and where it comes in */
        var fy = p / 2.4; dx /= 4.6;
        h += 0.55 * Math.exp(-dx * dx - fy * fy) * (0.75 + 0.25 * Math.sin(t * 1.3 + i));
      }
    }
    for (i = 0; i < F.B.length; i++) {
      var q = F.B[i], dy = Y - q[1], m; dx = (x - q[0]) / q[2];
      if (q[5] > 0.01) {
        /* the pool it leaves, and the ring that goes out from it */
        m = (x - q[0]) / q[6]; fy = dy / (q[6] * 0.32); var r2 = m * m + fy * fy;
        if (r2 < 4) { m = q[5] * (0.95 * Math.exp(-r2 * 2.2) + 0.4 * Math.exp(-Math.pow((Math.sqrt(r2) - 1) * 3.4, 2))); h += m * (1.25 - Math.min(h, 1.25)); }
      }
      if (q[3] < 0.1 || dx > 1.5 || dx < -1.5) continue;
      dy = dy < 0 ? dy / q[3] : dy / (q[2] * 0.27);
      m = Math.sqrt(dx * dx + dy * dy);
      var body = ss(1.12, 0.82, m) * ss(0.1, 1.2, q[3]);
      if (dy > -0.2) h *= 1 - 0.6 * ss(1.55, 1, m) * (1 - body) * q[4];
      if (body > 0) {
        /* its skin is dark at the foot and thinnest at the crown */
        var l = 0.27 + q[4] * (0.02 + 1.1 * Math.exp(-2.2 * ((dx + 0.15) * (dx + 0.15) + (dy + 0.6) * (dy + 0.6) * 1.2)) + 0.25 * ss(0.6, 0.95, m) * ss(0.1, -0.6, dy));
        h += (l - h) * body;
        all = Math.max(all, body);
      }
    }
    /* in small steps, each stitch at its own time: fewer are knitted again */
    h = Math.floor(clamp(h, 0, 1.28) * 30 + nudge) / 0.6; i = h | 0; k = i * 4; h -= i; tone = 1 + 0.6 * (tone - 0.5) * (i < 20 ? 1 : 0);
    M[0] = (HEAT[k] + (HEAT[k + 4] - HEAT[k]) * h) * tone; M[1] = (HEAT[k + 1] + (HEAT[k + 5] - HEAT[k + 1]) * h) * tone; M[2] = (HEAT[k + 2] + (HEAT[k + 6] - HEAT[k + 2]) * h) * tone;
    M[3] = all;
  }
  /* whether any of it can come to a stitch */
  function wets(x, Y) {
    if (Y > lavaY - 5) return true;
    for (var i = 0; i < FALLS.length; i++) if (Y > FALLS[i][1] - 2 && Math.abs(x - FALLS[i][0]) < 5) return true;
    return false;
  }
  /* how much more or less than its even share of light a place over the
     lava has: it goes up with the hot air, and most is over a blister */
  function breath(x, up, F) {
    var g = 1.1 * Math.exp(-up / 60) * (drift(x * 0.045, up * 0.055 - F.t * 0.2, F.t * 0.2, 1360) - 0.5), i, b, w = 6 + 0.45 * up;
    for (i = 0; i < F.B.length; i++) { b = F.B[i]; var d = (x - b[0]) / w; if (d < 3 && d > -3) g += 3.4 / w * 0.6 * (b[4] + b[5]) * Math.exp(-d * d); }
    return g * ss(80, 56, up);
  }
  /* how one coal does, id being its lot; and what light it has at a heat */
  function glows(id, t) { if (id >= 2) return 0.84 + 0.16 * Math.sin(6.2832 * id - t * 0.9); var a = id * 91177; return 0.62 + 0.38 * Math.sin(t * (0.5 + 0.5 * (a * 7 % 1)) + a % 6.28); }
  function shines(h) { h *= h; return [1.1 * h, 0.1 * h + 0.24 * h * h, 0.03 * h * h]; }

  function cave(x, Y) {
    if (!then) { then = plates(WAS); then.fly = motes(WAS, then.B); }
    var c, i, k;
    if (Y > shore(x)) {
      c = deep(x, Y, shore(x));
      if (bare) { k = bare.at; bare.bed[k] = 1; bare.fire[k] = rim; bare.coal[k] = coal; bare.lot[k] = lot; }
      return c;
    }
    c = hall(x, Y);
    if (bare) { k = bare.at; bare.fire[k] = fire; bare.open[k] = open; bare.c[k * 3] = c[0]; bare.c[k * 3 + 1] = c[1]; bare.c[k * 3 + 2] = c[2]; return c; }
    c = add(c, GLARE, fire * breath(x, Math.max(lavaY - Y, 0), then));
    if (wets(x, Y) && (open || Y < lavaY - 5)) { molten(x, Y, then); c = mix(c, M, M[3]); }
    if (open) for (i = 0; i < then.fly.length; i++) {
      var f = then.fly[i], dx = 1 - Math.abs(f[0] - x), dy = 1 - Math.abs(f[1] - Y) / RHO;
      if (dx > 0 && dy > 0) c = add(c, [f[2], f[3], f[4]], ss(0.2, 0.8, dx) * ss(0.2, 0.8, dy));
    }
    return c;
  }
  /* the cave without its lava: fire is how much of that light a stitch
     has, open whether it is air */
  var DEEP = hex('#2b1820'), PIER = hex('#2a1a22'), MURK = hex('#110910');
  /* rock with ledges in it, as it is lit from under them: 0 to about 1.2 */
  function ledges(x, Y, k, s) {
    var u = x * 0.06 / k, w = Y * 0.13 / k + 1.6 * noise(x * 0.035 / k, Y * 0.03 / k, s), d = 0.11 / k;
    return clamp(0.42 + 2.6 * (fbm(u, w - d, 4, s + 1) - fbm(u, w + d, 4, s + 1)) + 0.5 * (noise(x * 0.4, Y * 0.5, s + 5) - 0.5), 0, 1.2);
  }
  /* the mouths of the tunnels: [middle, half as wide, how high]; how far
     outside the nearest a place is, less than none in it. And the rock that
     closes over each again, further in */
  var MOUTHS = (wide ? [[0.33, 13, 24], [0.53, 20, 31], [0.735, 10, 19]] : [[0.36, 7.5, 21], [0.7, 8.5, 27]]).map(function (a) { return [a[0] * W, a[1] * SIDE, a[2]]; });
  function arch(x, Y, a, k, dx, s) {
    var ex = (x - a[0] - dx) / (a[1] * k), h = Math.max((lavaY + 1 - Y) / (a[2] * k), 0), w = Math.atan2(h, ex) + s;
    return (Math.pow(Math.pow(Math.abs(ex), 2.7) + Math.pow(h, 2.3), 0.4) - 1) * a[1] * k * 0.95 + (wide ? 1 : 0.7) * (4.4 * (noise(w * 1.9, 3, s) - 0.5) + 2.2 * (noise(w * 6, 7, s + 1) - 0.5) + 1.3 * (noise(x * 0.5, Y * 0.5, s + 2) - 0.5));
  }
  function mouth(x, Y) { var d = 99; MOUTHS.forEach(function (a, i) { d = Math.min(d, arch(x, Y, a, 1, 0, 80 + i * 3)); }); return d; }
  function inner(x, Y) { var d = 99; MOUTHS.forEach(function (a, i) { d = Math.min(d, arch(x, Y, a, 0.6, a[1] * (a[0] < W / 2 ? 0.16 : -0.16), 90 + i * 3)); }); return d; }
  /* pillars, from the roof to the pool, thinnest at the waist; face1 is
     which side of its middle a place is, -1 to 1 */
  var PILLARS = (wide ? [[0.262, 5], [0.655, 5.6]] : [[0.53, 0]]).map(function (a) { return [a[0] * W, a[1] * SIDE]; }), face1 = 0;
  function pillar(x, Y) {
    var d = 99, s = clamp((Y - roofY) / (lavaY - roofY), 0, 1), w = 0.5 + 1.5 * Math.pow(Math.abs(s - 0.52) * 2, 2.6);
    PILLARS.forEach(function (a, i) {
      if (!a[1]) return;
      var ex = x - a[0] - 3 * jag(Y / 14, 70 + i), h = a[1] * w + 1.5 * jag(Y / 3.2, 72 + i) + 2 * jag(Y / 9, 74 + i), e = Math.abs(ex) - h;
      if (e < d) { d = e; face1 = clamp(ex / h, -1, 1); }
    });
    return d;
  }
  function mixed(a, b, t) { return a + (b - a) * t; }
  function hall(x, Y) {
    var v = room(x, Y), p = at, up = Math.max(lavaY - Y, 0), glow = Math.exp(-up / 24), c, i, l;
    open = v > 0 ? 1 : 0;
    if (open) {
      /* the cave goes back: the wall across it, high and dark, with the
         mouths of tunnels low in it that the pool runs out through; before
         it a pillar or two; and nearest the ragged edge of the hollow. All
         of it is lit from below, so its ledges are bright on their
         undersides, less the higher they are */
      var hush = ss(1.6, 0.8, Math.hypot((x - cv[0]) / cv[2], (Y / RHO - cv[1]) / cv[3])), n = fbm(x * 0.075, Y * 0.03, 3, 54), o = recess(x, Y), under = Math.exp(-up / (wide ? 30 : 26)), q;
      var tun = mouth(x, Y), pil = pillar(x, Y);
      l = ledges(x, Y, 1, 1530) * (1 - 0.55 * hush);
      c = mul(DEEP, (0.55 + 0.7 * n) * (0.5 + 0.9 * l) * (0.55 + 0.6 * Math.exp(-up / 50)));
      fire = (0.012 + 0.21 * under) * (0.25 + 1.15 * l * l) * (0.55 + 0.9 * n);
      if (tun < 0) {
        /* down the tunnel it is brighter the further in, until the rock
           closes over it */
        q = clamp(-tun / (wide ? 5 : 3.6), 0, 1);
        c = mul(MURK, 1.1);
        fire = (0.09 + 0.75 * Math.exp(-up / 6) + 0.42 * Math.exp(-up / 17)) * (0.8 + 0.4 * n);
        i = inner(x, Y);
        if (i > 0) fire = (0.015 + 0.42 * Math.exp(-up / 8)) * (0.15 + l * l) * (0.45 + 0.55 * q) + 0.1 * Math.exp(-i / 0.9);
      } else if (tun < 1.7) fire += 0.24 * under * ss(1.7, 0, tun) * (0.35 + 0.65 * l);
      if (pil < 0.5) {
        q = ss(0.5, -0.5, pil); l = ledges(x, Y, 0.8, 1540);
        i = clamp(0.35 + 0.65 * face1 * (x < W / 2 ? 1 : -1), 0, 1);
        c = mix(c, mul(PIER, 0.25 + 0.6 * l), q);
        fire = fire * (1 - q) + q * ((0.004 + 0.42 * Math.exp(-up / 11)) * (0.1 + 0.9 * i) * (0.3 + 0.9 * l) + (0.03 + 0.24 * under) * ss(0.45, 1, i) * (0.4 + 0.6 * l));
      }
      l = ss(0.5, -0.5, o);
      if (l > 0) {
        q = ledges(x, Y, 0.62, 1550);
        c = mix(c, mul(MURK, 0.5 + 0.9 * q), l * 0.96);
        fire *= 1 - l * (0.86 - 0.5 * Math.exp(o / 1.3) * q);
      }
      c = mul(c, 1 - 0.35 * hush);
      fire *= 1 - 0.5 * hush;
      return add(c, GLARE, fire);
    }
    var gx = room(x + 0.7, Y) - v, gy = room(x, Y + 0.7) - v, gl = Math.sqrt(gx * gx + gy * gy) + 1e-5, d = -v;
    gx /= gl; gy /= gl;
    /* great faces, and lesser ones cut in them; all that lies near the hollow
       turns to it */
    var g = facet(x + 40, Y, wide ? 15 : 12), e = brink * 0.8, f = facet(x, Y, wide ? 6 : 5), turn = Math.exp(-d / 5);
    e = Math.min(e, brink + 0.25);
    var nx = 0.55 * f[2] + 0.6 * g[2] + gx * turn, ny = 0.55 * f[3] + 0.6 * g[3] + gy * turn, raw, s = 0;
    if (p) {
      /* a spike has two faces, and an edge between them */
      s = clamp((Y - p[1]) * p[2] / p[3], 0, 1);
      l = x - p[0] - 0.5 * (hash(p[5], 7, 1500) - 0.5) + 0.8 * jag(Y / 4, p[5]);
      nx = l < 0 ? -0.8 : 0.8; ny = 0.25 * p[2] + 0.35 * (hash(Math.floor(Y / 4), p[5], 1516) - 0.5); e = 2;
      f = [x, Y, 0, 0, 0.5];
    }
    l = clamp(-0.5 * nx - 0.55 * ny + 0.34, 0, 1.15);
    c = mul(mix(SLATE[0], SLATE[1], l), (0.7 + 0.5 * f[4]) * (0.75 + 0.45 * noise(x * 0.8, Y * 0.8, 1517)) * (0.55 + 0.45 * Math.exp(-d / 9)));
    c = mul(c, 0.55 + 0.45 * ss(0.2, 1, e));
    /* near its roof the rock is the beds yet, charred, and in its own shade */
    raw = p && p[2] < 0 ? 0 : ss(T0 + 2, T0 - 26, Y + 14 * (fbm(x * 0.05, Y * 0.07, 3, 50) - 0.5));
    if (p && p[2] > 0) raw = Math.max(raw * (1 - 0.6 * s), ss(0.45, 0.1, s));
    if (raw > 0) c = mix(c, mul(baked(x, Y), p ? mixed(0.95, 0.5 + 1.1 * l, ss(0, 0.25, s)) : 1 - 0.5 * Math.exp(-d / 4)), raw);
    /* light from the pool: on what faces it */
    var tx = (W / 2 - x) / (W / 2) * 0.55, to = clamp((tx * nx + 0.8 * ny) + 0.08, 0, 1.25);
    fire = (0.03 + 0.8 * glow) * to * to * (0.1 + 0.9 * Math.exp(-d / 7)) * (0.6 + 0.4 * ss(0.2, 1, e)) * (0.1 + 0.9 * ss(-0.9, -0.1, gy)) + (0.05 + 0.4 * glow) * Math.exp(-d / 0.8) * clamp(gy + 0.35, 0, 1);
    if (p) fire += 0.035 * s * s;
    for (i = 0; i < FALLS.length; i++) if (Y > FALLS[i][1] - 6) fire += 0.3 * Math.exp(-Math.abs(x - FALLS[i][0]) / 2.4) * ss(FALLS[i][1] - 6, FALLS[i][1] + 3, Y);
    c = add(mul(c, 1 / (1 + 7 * fire)), FLAME, fire);
    /* and the last of the day on its ledges */
    return add(c, SLATE[2], 0.55 * Math.exp(-d / 0.9) * clamp(-gy, 0, 1));
  }
  /* what moves in the cave, in the lava and in the slag under it */
  function simmer(sheet) {
    var y0 = Math.max(sheet.y0, Math.floor(roofY / RHO) - 4), y1 = Math.min(sheet.y1, Math.ceil((shoreY + 62) / RHO)), n = y1 - y0;
    if (n <= 0) return null;
    /* what each stitch is: 1 the cave, 2 lava, or what it may come over, 3
       slag; and what it is without its lava, its embers and its breath */
    var kind = new Uint8Array(W * n), back = new Float32Array(W * n * 3), lit = new Float32Array(W * n), air1 = new Uint8Array(W * n), step = new Float32Array(W * n), B = sheet.bare, x, y, k, o, i;
    /* breath is worked out every fourth stitch, and evened out */
    var gw = (W >> 2) + 2, y4 = y0 - (y0 & 3), gh4 = (y1 - y4 >> 2) + 2, grid = new Float32Array(gw * gh4), lamps = [], coals = [];
    for (y = y0; y < y1; y++) {
      var Y = (y + 0.5) * RHO;
      lamps.push(lamp(y));
      for (x = 0; x < W; x++) {
        var X = x + 0.5;
        k = (y - y0) * W + x; o = k * 3; step[k] = hash(x, y, 1380);
        i = (y - sheet.y0) * W + x;
        if (B.bed[i]) {
          coal = B.coal[i]; lot = B.lot[i]; rim = B.fire[i];
          if (coal > 0.05) coals.push([k, lot, shines(coal * glows(lot, WAS)), coal]);
          kind[k] = rim > 0.004 ? 3 : 0;
          lit[k] = rim; back[o] = breath(X, 0, then);
        } else {
          fire = B.fire[i]; open = B.open[i];
          kind[k] = wets(X, Y) && (open || Y < lavaY - 5) ? 2 : fire > 0.002 ? 1 : 0;
          back[o] = B.c[i * 3]; back[o + 1] = B.c[i * 3 + 1]; back[o + 2] = B.c[i * 3 + 2];
          lit[k] = fire; air1[k] = open;
        }
      }
    }
    return function (t, c) {
      var F = plates(t + WAS), i, j, k, p, q, x, y, r0 = GLARE[0], r1 = GLARE[1], r2 = GLARE[2];
      for (j = 0; j < gh4; j++) for (i = 0; i < gw; i++) grid[j * gw + i] = breath(i * 4 + 0.5, Math.max(lavaY - (y4 + j * 4 + 0.5) * RHO, 0), F);
      for (y = y0; y < y1; y++) {
        var l = lamps[y - y0], gy = (y - y4) >> 2, fy = (y & 3) / 4, YY = (y + 0.5) * RHO;
        k = (y - y0) * W; p = (y - sheet.y0) * W * 4;
        for (x = 0; x < W; x++, k++, p += 4) {
          var kd = kind[k], g, m;
          if (!kd) continue;
          q = gy * gw + (x >> 2); g = (x & 3) / 4;
          m = (grid[q] + (grid[q + 1] - grid[q]) * g) * (1 - fy) + (grid[q + gw] + (grid[q + gw + 1] - grid[q + gw]) * g) * fy;
          i = k * 3;
          /* in small steps, each stitch at its own time: few are knitted again */
          m = Math.floor(m * 10 + step[k]) / 10;
          if (kd === 3) {
            /* never more than is seen of it: earth may lie over it */
            g = Math.max(lit[k] * (m - back[i]), -0.6 * c[p] / (FLAME[0] * l[0] + 1e-6));
            c[p] += FLAME[0] * g * l[0]; c[p + 1] += FLAME[1] * g * l[1]; c[p + 2] += FLAME[2] * g * l[2];
            continue;
          }
          g = lit[k] * m;
          var a = back[i] + r0 * g, b = back[i + 1] + r1 * g, d = back[i + 2] + r2 * g;
          if (kd === 2) {
            nudge = step[k];
            molten(x + 0.5, YY, F);
            nudge = 0.5;
            a += (M[0] - a) * M[3]; b += (M[1] - b) * M[3]; d += (M[2] - d) * M[3];
          }
          c[p] = a * l[0]; c[p + 1] = b * l[1]; c[p + 2] = d * l[2];
        }
      }
      for (j = 0; j < coals.length; j++) {
        q = coals[j]; y = Math.floor(q[0] / W); p = q[0] * 4 + (y0 - sheet.y0) * W * 4;
        if (q[3]) { m = shines(q[3] * Math.round(glows(q[1], F.t) * 40) / 40); g = q[2][0] > m[0] ? Math.min(0.6 * c[p] / ((q[2][0] - m[0]) * lamps[y][0] + 1e-6), 1) : 1; for (i = 0; i < 3; i++) c[p + i] += (m[i] - q[2][i]) * lamps[y][i] * g; continue; }
        g = Math.max(glows(q[1], F.t) - glows(q[1], WAS), -0.6 * c[p] / (q[2][0] * lamps[y][0] + 1e-6));
        for (i = 0; i < 3; i++) c[p + i] += q[2][i] * g * lamps[y][i];
      }
      var fly = motes(F.t, F.B);
      for (i = 0; i < fly.length; i++) {
        var f = fly[i], x1 = Math.floor(f[0] - 0.5), yy = Math.floor(f[1] / RHO - 0.5);
        for (y = Math.max(yy, y0); y < yy + 2 && y < y1; y++) for (x = Math.max(x1, 0); x < x1 + 2 && x < W; x++) {
          k = (y - y0) * W + x;
          if (!air1[k]) continue;
          g = ss(0.2, 0.8, 1 - Math.abs(f[0] - x - 0.5)) * ss(0.2, 0.8, 1 - Math.abs(f[1] / RHO - y - 0.5));
          if (g <= 0) continue;
          l = lamps[y - y0]; p = ((y - sheet.y0) * W + x) * 4;
          c[p] += f[2] * g * l[0]; c[p + 1] += f[3] * g * l[1]; c[p + 2] += f[4] * g * l[2];
        }
      }
    };
  }

  var skyY = L.sky[0] * RHO, endY = L.H * RHO, MOON = moonOf(L);
  /* the box the words of a stratum stand in, half as wide and half as high */
  function box(e) { return [e[0], e[1], (e[2] - 2) / (wide ? 1.24 : 1.16), (e[3] - 3) / (wide ? 1.42 : 1.5)]; }
  var CERTS = box(L.eye.rock), MAIL = box(L.eye.sky);

  /* a light at a place between stitches, shared among the four it lies on,
     though mostly it is on one */
  function dab(c, sheet, x, y, col, a) {
    var i = Math.floor(x - 0.5), j = Math.floor(y - 0.5), u = ss(0, 1, x - 0.5 - i), v = ss(0, 1, y - 0.5 - j);
    for (var q = 0; q < 4; q++) {
      var X = i + (q & 1), Yy = j + (q >> 1), w = a * (q & 1 ? u : 1 - u) * (q >> 1 ? v : 1 - v);
      if (X < 0 || X >= W || Yy < sheet.y0 || Yy >= sheet.y1 || w <= 0) continue;
      var o = ((Yy - sheet.y0) * W + X) * 4;
      c[o] += (col[0] - c[o]) * w; c[o + 1] += (col[1] - c[o + 1]) * w; c[o + 2] += (col[2] - c[o + 2]) * w;
    }
  }

  /* What moves in the cold rock: next to nothing. A lamp is carried down past
     it, far off, and the stone it comes by is a little less dark */
  function glint(sheet) {
    var y0 = Math.max(sheet.y0, Math.floor(L.rock[0]) + 8), y1 = Math.min(sheet.y1, L.sky[0] - 8);
    if (y0 >= y1) return null;
    var top = L.rock[0] * RHO - 26, long = (L.sky[0] - L.rock[0]) * RHO + 52, pace = 3.4;
    return function (t, c) {
      var ly = top + t * pace % long, lx = W * (0.5 + 0.34 * Math.sin(t * 0.17)), far = wide ? 34 : 22;
      for (var y = y0; y < y1; y++) {
        var dy = ((y + 0.5) * RHO - ly) / 13, v = Math.exp(-dy * dy) * ss(L.rock[0] + 8, L.rock[0] + 20, y) * ss(L.sky[0] - 8, L.sky[0] - 24, y);
        if (v < 0.03) continue;
        for (var x = 0, k = (y - sheet.y0) * W * 4; x < W; x++, k += 4) {
          var dx = (x - lx) / far, a = 0.42 * v * Math.exp(-dx * dx);
          c[k] *= 1 + a * 0.8; c[k + 1] *= 1 + a * 0.9; c[k + 2] *= 1 + a;
        }
      }
    };
  }

  /* The other side of the world. Whoever has read this far has dug right
     through: the rock ends in a little black soil, and the soil in the
     underside of a meadow, which from here hangs head down into an open
     night, with the moon lying at the bottom of it. */
  function verge(x) { return L.sky[0] + 1.5 + 6 * (fbm(x * 0.06, 4, 3, 120) - 0.5) + 1.6 * (noise(x * 0.55, 4, 121) - 0.5); }
  /* where the rock lets go of the soil, in the middle of the tongues */
  function loam(x) { return verge(x) - 12; }
  var under = L.sky[0] - 30, NIGHT = {
    day: { high: hex('#060a1b'), low: hex('#122149'), milk: hex('#7f93cf'), rose: hex('#a68fc0'), halo: hex('#a4b9e6'), moon: hex('#f7f2e4'), sea: hex('#a3a8b3'), ray: hex('#fffdf6'), stars: 1, soil: [hex('#0f0b0b'), hex('#33241d')], root: hex('#5a4a40'), veil: hex('#8796bd') },
    dusk: { high: hex('#130d2a'), low: hex('#452a49'), milk: hex('#856a98'), rose: hex('#b8708a'), halo: hex('#f0a080'), moon: hex('#f3c48d'), sea: hex('#b9776c'), ray: hex('#ffe0b0'), stars: 0.55, soil: [hex('#130c0b'), hex('#3d2519')], root: hex('#6b4e42'), veil: hex('#a87488') }
  };
  function air2() { return evening ? NIGHT.dusk : NIGHT.day; }

  /* roots, up out of the turf into the rock */
  var bottom = new Tubes(W, 40), rise0 = L.sky[0] - 32;
  (function () {
    for (var i = 0; i < W / 3.8; i++) {
      var x = hash(i, 1, 122) * W, y = verge(x) - 0.5, len = 4 + 30 * Math.pow(hash(i, 2, 122), 1.7), a = (hash(i, 3, 122) - 0.5) * 1.5, pts = [], k;
      for (k = 0; k < len; k++) {
        /* they stop short of the words */
        if (y < CERTS[1] + CERTS[3] + 4 && Math.abs(x - CERTS[0]) < CERTS[2] + 3) break;
        pts.push([x, (y - rise0) * RHO]);
        a += (hash(i * 131 + k, 4, 122) - 0.5) * 0.7 - a * 0.05;
        x += Math.sin(a);
        y -= Math.cos(a) / RHO;
      }
      if (pts.length > 3) bottom.draw(pts, 0.36 + 0.5 * hash(i, 6, 122), 0.1, [1, 1, 1], 0.5 + 0.4 * hash(i, 7, 122), -2);
    }
  })();

  /* The meadow, turned over: as at the top of the page, tussocks in rows, a
     fan of blades out of a dark foot each, the nearest short and over the
     edge of the turf, those behind them hanging further down; and here and
     there one flower on a long stem. Row by row, so that each can sway by
     itself: how light a stitch is, how much of it there is, which flower */
  var HANG = L.sky[0] - 6, deepest = 34, PAD = 4, wid = W + 2 * PAD, turf = [], blossoms = [];
  (function () {
    var room = MAIL[1] - MAIL[3] - 7 - L.sky[0] - 1.5, big = clamp(room / 19, 0.55, 1.1), rows = [[6, 11.5, 7.8], [1.5, 0, 0], [3, 9.6, 7.2], [-1, 6.8, 6]];
    rows.forEach(function (r, j) {
      var l = { t: new Float32Array(wid * deepest), a: new Float32Array(wid * deepest), b: new Uint8Array(wid * deepest), way: [0.85, 1.5, 0.8, 0.55][j] }, i, x, y, q, s;
      turf.push(l);
      function put(x, y, t, a, b) {
        x = Math.floor(x) + PAD; y = Math.floor(y) - HANG;
        if (x < 0 || x >= wid || y < 0 || y >= deepest) return;
        var k = y * wid + x;
        l.t[k] = clamp(t, 0, 1); l.a[k] = Math.max(l.a[k], a); l.b[k] = b || 0;
      }
      function flower(x, y, kind, whole) {
        put(x, y, 1, 1, kind); put(x + 1, y, 0.75, 1, kind); put(x - 1, y, 0.9, 1, kind);
        put(x, y - 1, 0.45, 1, kind); put(x, y + 1, 0.95, 1, kind);
        if (whole) { put(x - 1, y + 1, 0.85, 1, kind); put(x + 1, y + 1, 0.65, 1, kind); put(x, y + 2, 0.8, 1, kind); }
        blossoms.push([Math.floor(x) + 0.5, Math.floor(y) + 1, kind]);
      }
      function kindAt(x, i) { return 1 + Math.floor(clamp(hash(Math.floor(x / 23), 5, 128) * 2.4 + hash(i, j, 129) * 1.6, 0, 3.99)); }
      if (j === 1) {
        /* the long stems */
        var gap = wide ? 17 : 14;
        for (i = 0; i < W / gap; i++) {
          var X1 = (i + 0.2 + 0.6 * hash(i, 1, 130)) * gap, h1 = (12 + 6 * hash(i, 2, 130)) * big, lean = (hash(i, 3, 130) - 0.5) * 0.34, y1 = verge(X1);
          for (s = 0; s < h1; s++) { X1 += lean * (0.4 + s / h1); put(X1, y1 + s, 0.2 + 0.42 * s / h1, 1); }
          flower(X1, y1 + h1, kindAt(X1, i), true);
        }
        return;
      }
      var n = Math.ceil((W + 20) / r[2]);
      for (x = -PAD; x < W + PAD; x++) {
        var root = verge(x + 0.5) + r[0] * big, drop = r[1] * big * (0.24 + 0.36 * noise(x * 0.16 + 50, j * 7, 123));
        for (y = Math.floor(verge(x + 0.5) - (j < 3 ? 1 : 3.4 * Math.pow(noise(x * 0.55 + 50, 9, 124), 1.4))); y < root + drop; y++) put(x, y, 0.03 + (0.04 + 0.26 * noise(x * 0.9 + 50, y * 0.3, 125 + j)) * ss(root - 2, root + drop, y), 1);
      }
      for (i = 0; i < n; i++) {
        var cx = (i + 0.2 + 0.6 * hash(i, j, 126)) * r[2] - 10, size = r[1] * big * (0.46 + 0.78 * hash(i, j, 127)), y0 = verge(cx) + r[0] * big - 1, m = 7 + Math.floor(5 * hash(i, j, 131));
        for (q = 0; q < m; q++) {
          var side = q % 2 ? 1 : -1, out = side * (1 - q / m) * (0.7 + 0.5 * hash(i * 31 + q, j, 132)), h = size * (1 - 0.42 * Math.abs(out)) * (0.72 + 0.42 * hash(i * 31 + q, j, 133)), X = cx + out * 1.6, lum = 0.5 + 0.55 * hash(i * 31 + q, j, 134);
          for (s = 0; s < h; s++) {
            var u = s / h;
            put(X, y0 + s, (0.1 + 0.46 * u + 0.38 * u * u * u) * lum, 1);
            if (u < 0.4) put(X + side, y0 + s, (0.04 + 0.4 * u) * lum, 1);
            X += out * (0.2 + 0.7 * u * u);
          }
          if (j === 2 && q === m - 1 && hash(i, j, 135) > 0.84) flower(X, y0 + h, kindAt(cx, i), hash(i, j, 136) > 0.4);
        }
      }
    });
    /* those that let go do it beside the words */
    blossoms.sort(function (a, b) { return aside(a[0]) - aside(b[0]); });
  })();
  function aside(x) { return Math.max(MAIL[2] + 3 - Math.abs(x - MAIL[0]), 0); }
  /* the yarns it is worked in, by moonlight, the far rows bluer: from the
     foot of a blade to its tip. What a stitch of row j is, times its alpha */
  var LEAF = { day: [['#050c10', '#15352f', '#35664f', '#8fbba0'], ['#050b09', '#1b3f28', '#47794a', '#b9d6a6']], dusk: [['#0b0c14', '#232c2e', '#4a5a40', '#c69a62'], ['#0a0c0b', '#28331f', '#5f6a36', '#e3b768']] };
  var PETAL = { day: ['#c795c4', '#eef2f8', '#d9c98a', '#8f9ae4'].map(hex), dusk: ['#cf7f92', '#f3dcc0', '#e2ac5c', '#9379b4'].map(hex) };
  var dyed = {};
  function leaves() {
    var look = evening ? 'dusk' : 'day';
    if (dyed[look]) return dyed[look];
    var A = LEAF[look].map(function (l) { return l.map(hex); });
    return (dyed[look] = turf.map(function (l, j) {
      var o = new Float32Array(wid * deepest * 4), B = A[0].map(function (c, i) { return mix(c, A[1][i], [0, 0.6, 0.5, 1][j]); });
      for (var k = 0; k < l.a.length; k++) {
        if (!l.a[k]) continue;
        var t = l.t[k] * 2.999, i = Math.floor(t), c = l.b[k] ? mul(PETAL[look][l.b[k] - 1], 0.3 + 0.62 * l.t[k]) : mix(B[i], B[i + 1], t - i);
        o[k * 4] = c[0] * l.a[k]; o[k * 4 + 1] = c[1] * l.a[k]; o[k * 4 + 2] = c[2] * l.a[k]; o[k * 4 + 3] = l.a[k];
      }
      return o;
    }));
  }

  /* the moon, as it is seen from down here, which is the other way up: its
     seas where they are, [x, y, wide, high], north down */
  var SEAS = [[-0.25, 0.5, 0.36, 0.33], [0.27, 0.44, 0.22, 0.2], [0.46, 0.13, 0.27, 0.22], [0.8, 0.28, 0.1, 0.14], [0.74, -0.08, 0.15, 0.22], [0.52, -0.25, 0.12, 0.12], [-0.2, -0.33, 0.24, 0.18], [-0.58, -0.38, 0.14, 0.14], [-0.68, 0.22, 0.24, 0.42], [-0.4, -0.08, 0.24, 0.18], [0, 0.82, 0.46, 0.06], [0.05, 0.2, 0.13, 0.09]];
  var PITS = [[-0.14, -0.68, 0.1, 1], [-0.33, 0.16, 0.085, 0.75], [-0.62, 0.1, 0.05, 0.6], [-0.66, 0.42, 0.05, 0.8], [0.14, -0.42, 0.075, 0.25], [0.32, -0.62, 0.085, 0.2], [0.06, -0.16, 0.06, 0.15], [0.62, 0.62, 0.07, 0.35]];
  function moon(x, Y) {
    var u = (x - MOON[0]) / MOON[2], v = (Y - MOON[1]) / MOON[2], d = Math.sqrt(u * u + v * v), a = clamp((1 - d) * MOON[2] / 0.9 + 0.5, 0, 1), N = air2(), i, q;
    if (a <= 0) return null;
    /* turned over, and leaning a little */
    var p = -u * 0.94 - v * 0.34, w = v * 0.94 - u * 0.34, n = fbm(p * 3.2 + 7, w * 3.2 + 9, 4, 140), wp = p + 0.2 * (fbm(p * 2.6 + 3, w * 2.6, 3, 141) - 0.5), ww = w + 0.2 * (fbm(p * 2.6, w * 2.6 + 5, 3, 142) - 0.5), dry = 1, ray = 0, rel = 0;
    for (i = 0; i < SEAS.length; i++) { q = SEAS[i]; dry *= 1 - ss(1.25, 0.7, Math.sqrt(Math.pow((wp - q[0]) / q[2], 2) + Math.pow((ww - q[1]) / q[3], 2))); }
    for (i = 0; i < PITS.length; i++) {
      q = PITS[i];
      var ex = p - q[0], ey = w - q[1], e = Math.sqrt(ex * ex + ey * ey), g = e / q[2];
      if (g > 9) continue;
      /* what was thrown out of it, in rays; then its ring, lit across, and its floor */
      ray += q[3] * (0.75 * Math.exp(-g * g / 3.2) + (i ? 0.3 : 0.62) * Math.exp(-g / (i ? 1.6 : 3.4)) * Math.pow(noise(Math.atan2(ey, ex) * 2.4 + 20, i * 3, 143), 2) * 2);
      if (g < 1.5) rel += (-(ex * -0.6 + ey * 0.75) / q[2]) * Math.exp(-Math.pow((g - 0.8) / 0.35, 2)) * 0.5 - 0.16 * Math.exp(-g * g * 3);
    }
    var c = mix(N.moon, N.sea, clamp((1 - dry) * (0.86 + 0.5 * (n - 0.5)), 0, 1));
    c = mix(c, N.ray, clamp(ray * 0.7, 0, 0.8));
    c = mul(c, clamp((0.92 + 0.34 * (n - 0.5) + rel) * (0.72 + 0.28 * Math.sqrt(Math.max(1 - d * d, 0))) * (1 - 0.07 * (u + v)) * (0.97 + 0.06 * hash(Math.floor(x), Math.floor(Y / RHO), 144)), 0, 1.04));
    return [c, a];
  }
  /* its light in the air round it, by how far from its edge */
  function halo(x, Y) {
    var dx = x - MOON[0], dy = Y - MOON[1], d = Math.max(Math.sqrt(dx * dx + dy * dy) - MOON[2], 0);
    return 0.13 * Math.exp(-d / 3) + 0.12 * Math.exp(-d / 9) + 0.045 * Math.exp(-d / 30);
  }
  /* how far a place is from the words, one at the edge of their hollow */
  function off(x, y) { var a = L.eye.sky, u = (x - a[0]) / a[2], v = (y - a[1]) / a[3]; return u * u + v * v; }
  /* the milky way, aslant behind them */
  function milky(x, Y) {
    var u = (x - W * (wide ? 0.3 : 0.5)) * (wide ? 0.62 : 0.5), mid = skyY + (endY - skyY) * (wide ? 0.55 : 0.4), b = (Y - mid + u) / (wide ? 19 : 17);
    return Math.exp(-b * b);
  }
  /* a star: one to a cell of the sky at most, so that no two touch */
  function star(x, y) {
    var ci = Math.floor(x / 4), cj = Math.floor(y / 5), h = hash(ci, cj, 145), p = (wide ? 0.18 : 0.14) + 0.34 * milky(x, y * RHO);
    if (h > p) return null;
    var sx = ci * 4 + Math.floor(hash(ci, cj, 146) * 4), sy = cj * 5 + Math.floor(hash(ci, cj, 147) * 5), m = Math.pow(hash(ci, cj, 148), 3.2), large = m > 0.62, b = 0;
    if (large) { sx = ci * 4 + 1 + (sx & 1); sy = cj * 5 + 1 + sy % 3; }
    if (x === sx && y === sy) b = 0.1 + 0.95 * m; else if (large && Math.abs(x - sx) + Math.abs(y - sy) === 1) b = 0.07 * m;
    if (!b || off(sx, sy) < 1.1 || sy < verge(sx) + 17 + 8 * h / p) return null;
    b *= air2().stars * (1 - 0.92 * clamp(halo(sx, sy * RHO) * 9, 0, 1));
    return { b: b, c: mix(hex('#d3dfff'), hex('#ffe2bd'), Math.pow(hash(ci, cj, 149), 1.6)), id: hash(ci, cj, 150), sx: sx, sy: sy };
  }
  function heaven(x, y) {
    var X = x + 0.5, Y = (y + 0.5) * RHO, N = air2(), m = moon(X, Y);
    if (m && m[1] >= 1) return m[0];
    var c = mix(N.high, N.low, ss(-0.1, 0.95, (Y - skyY) / (endY - skyY))), thin = 0.22 + 0.78 * ss(0.5, 1.7, off(x, y)), mw = milky(X, Y), dust = fbm(X * 0.055, Y * 0.075, 4, 151), g = halo(X, Y);
    c = add(c, N.milk, 0.34 * mw * thin * Math.pow(ss(0.26, 0.78, dust), 1.4) * (1 - ss(0.02, 0.2, g)));
    c = add(c, N.rose, 0.1 * mw * thin * ss(0.4, 0.75, fbm(X * 0.035, Y * 0.05, 3, 152)));
    c = add(c, N.halo, g * (0.4 + 0.6 * thin));
    if (m) return mix(c, m[0], m[1]);
    var s = star(x, y);
    return s ? add(c, s.c, s.b) : c;
  }
  /* what is there but for the grass */
  function naked(x, y) {
    var e = verge(x + 0.5), X = x + 0.5, Y = (y + 0.5) * RHO, c, N;
    if (y >= e) return heaven(x, y);
    c = cave(X, Y);
    N = air2();
    var into = ss(-2.2, 2.2, (y - e + 12) * RHO + tongue(X, Y, 153, 11) + (hash(x, y, 154) - 0.5) * 1.6);
    if (into > 0) {
      var h = fbm(X * 0.14, Y * 0.16, 4, 155), g = fbm((X + 0.9) * 0.14, (Y + 0.9) * 0.16, 4, 155);
      c = mix(c, mul(mix(N.soil[0], N.soil[1], ss(0.25, 0.78, h) * (1 - 0.6 * ss(-6, 0, y - e))), clamp(1 + 6 * (h - g), 0.4, 1.8)), into);
    }
    var k = (y - rise0) * W + x;
    if (y >= rise0 && y < rise0 + bottom.H) {
      c = mul(c, 1 - 0.6 * (k > W ? bottom.sh[k - W - 1] : 0) * (1 - bottom.a[k]));
      if (bottom.a[k]) c = mix(c, mul(N.root, bottom.c[k * 3] * (0.35 + 0.4 * ss(-26, -3, y - e))), bottom.a[k]);
    }
    return c;
  }
  function beyond(x, y) {
    var c = naked(x, y), j = y - HANG;
    if (j < 0 || j >= deepest) return c;
    var all = leaves(), k = (j * wid + x + PAD) * 4;
    for (var i = 0; i < 4; i++) { var l = all[i], a = l[k + 3]; if (a) c = [c[0] * (1 - a) + l[k], c[1] * (1 - a) + l[k + 1], c[2] * (1 - a) + l[k + 2]]; }
    return c;
  }

  /* What moves at the other side: the grass sways as slow gusts go through
     it, the stars twinkle each to its own time, a veil goes by before the
     moon, whose halo breathes, something falls now and then, and what the
     flowers let go of drifts down to where down is */
  var VEIL = 256;
  function night(sheet) {
    var y0 = sheet.y0, y1 = sheet.y1, c0 = sheet.c, x, y, k, i, N;
    if (y1 <= HANG) return null;
    evening = sheet.dusk;
    N = air2();
    /* the sky as it is behind the grass */
    var ga = Math.max(HANG, y0), gb = Math.min(HANG + deepest, y1), back = ga < gb ? new Float32Array(W * (gb - ga) * 3) : null, stars = [], lit;
    for (y = ga, k = 0; y < gb; y++) for (lit = lamp(y), x = 0; x < W; x++) { var b = naked(x, y); for (i = 0; i < 3; i++) back[k++] = b[i] * lit[i]; }
    for (y = Math.max(y0, L.sky[0] - 3); y < Math.min(y1, H); y++) for (lit = lamp(y), x = 0; x < W; x++) {
      if (y < verge(x + 0.5) || moon(x + 0.5, (y + 0.5) * RHO)) continue;
      var s = star(x, y);
      if (s && s.b > 0.02) stars.push({ i: ((y - y0) * W + x) * 4, c: [s.c[0] * s.b * lit[0], s.c[1] * s.b * lit[1], s.c[2] * s.b * lit[2]], w: 0.5 + 1.1 * s.id, p: 40 * s.id });
    }
    /* the veil: a length of thin cloud, joined end to end, and what each
       stitch looks like behind it */
    var r = MOON[2], va = Math.max(y0, Math.floor((MOON[1] - r - 9) / RHO)), vb = Math.min(y1, H), vn = Math.max(vb - va, 0), cloud = new Float32Array(VEIL * vn), behind = [], glow = new Float32Array(W * vn * 3);
    function ring(x, y, n, s) { var a = noise(x * n / VEIL, y, s), b = noise((x - VEIL) * n / VEIL, y, s), u = ss(VEIL * 0.8, VEIL, x); return a + (b - a) * u; }
    for (y = 0; y < vn; y++) {
      var Yv = (va + y + 0.5) * RHO, v1 = (Yv - MOON[1]) / r, belt = Math.exp(-Math.pow((v1 - 0.12) / 0.62, 2));
      for (x = 0; x < VEIL; x++) {
        var bend = 3 * ring(x, Yv * 0.03, 9, 160), f = 0.5 * ring(x, Yv * 0.12 + bend, 8, 161) + 0.3 * ring(x, Yv * 0.26 + bend, 19, 162) + 0.2 * ring(x, Yv * 0.5 + bend, 40, 163);
        cloud[y * VEIL + x] = belt * ss(0.47, 0.8, f);
      }
      lit = lamp(va + y);
      for (x = 0; x < W; x++) {
        var h = halo(x + 0.5, Yv), md = moon(x + 0.5, Yv), am = md ? md[1] : 0, o = y * W + x, calm = ss(0.9, 1.4, off(x, va + y));
        /* thin over the moon, where it dims it; lit from behind beside it; lost further out */
        var a = am * 0.62 + (1 - am) * 0.5 * ss(0.015, 0.14, h) * calm, tone = mul(N.veil, am * 0.62 + (1 - am) * (0.1 + 1.3 * h));
        if (a > 0.01) behind.push([o * 4 + (va - y0) * W * 4, x, y * VEIL, a, tone[0] * lit[0], tone[1] * lit[1], tone[2] * lit[2]]);
        for (i = 0; i < 3; i++) glow[o * 3 + i] = N.halo[i] * lit[i] * h * (1 - am) * 0.22 * calm;
      }
    }
    var breath = [];
    for (y = 0; y < vn; y++) for (x = 0; x < W; x++) if (glow[(y * W + x) * 3 + 2] > 0.0012) breath.push([((y + va - y0) * W + x) * 4, x, (y * W + x) * 3]);

    var all = back ? leaves() : null, petals = PETAL[sheet.dusk ? 'dusk' : 'day'], worm = hex(sheet.dusk ? '#ffcf7a' : '#d9f08a'), streak = hex(sheet.dusk ? '#ffe2c4' : '#eaf1ff');
    var gusts = [0, 1, 2, 3].map(function () { return new Float32Array(W * 2); }), slow = new Float32Array(W), pulse = new Float32Array(W);
    return function (t, c) {
      var k, x, y, i, j, o, q;
      /* behind the grass is the night */
      if (back) for (k = 0, o = (ga - y0) * W * 4; k < back.length; k += 3, o += 4) { c[o] = back[k]; c[o + 1] = back[k + 1]; c[o + 2] = back[k + 2]; }
      for (k = 0; k < stars.length; k++) {
        q = stars[k];
        /* two slow beats that seldom meet */
        var m = 0.42 * Math.sin(t * q.w + q.p) + 0.3 * Math.sin(t * q.w * 1.73 + q.p * 3) - 0.12;
        c[q.i] += q.c[0] * m; c[q.i + 1] += q.c[1] * m; c[q.i + 2] += q.c[2] * m;
      }
      /* every fifth of a second, a third of the stitches at a time: it is slow */
      for (x = 0; x < W; x++) { slow[x] = (Math.floor(t * 5 + x * 7 % 3 / 3) - x * 7 % 3 / 3) / 5; pulse[x] = Math.sin(slow[x] * 0.7); }
      for (k = 0; k < breath.length; k++) { q = breath[k]; o = q[0]; i = q[2]; var b = pulse[q[1]]; c[o] += glow[i] * b; c[o + 1] += glow[i + 1] * b; c[o + 2] += glow[i + 2] * b; }
      for (k = 0; k < behind.length; k++) {
        q = behind[k];
        var at = q[1] - slow[q[1]] * 1.5, w = Math.floor(at), u = at - w, a = (cloud[q[2] + (w & VEIL - 1)] * (1 - u) + cloud[q[2] + (w + 1 & VEIL - 1)] * u) * q[3];
        if (a < 0.004) continue;
        o = q[0];
        c[o] += (q[4] - c[o]) * a; c[o + 1] += (q[5] - c[o + 1]) * a; c[o + 2] += (q[6] - c[o + 2]) * a;
      }
      fall(t, c);
      drift(t, c);
      if (!back) return;
      /* the gusts, along the page, and each row of tussocks a little after
         the one before it; the tips come after the feet */
      for (j = 0; j < 4; j++) for (x = 0; x < W; x++) for (i = 0; i < 2; i++) gusts[j][x * 2 + i] = gust(x, t - i * 0.45 - j * 0.3, j);
      for (y = ga; y < gb; y++) {
        var down = clamp((y - L.sky[0]) / 17, 0, 1.2), bend = Math.pow(down, 1.3) * 1.75, row = (y - HANG) * wid;
        for (x = 0; x < W; x++) {
          o = ((y - y0) * W + x) * 4;
          for (j = 0; j < 4; j++) {
            var g = gusts[j][x * 2] * (1 - down * 0.8) + gusts[j][x * 2 + 1] * down * 0.8, s = g * bend * turf[j].way, n = Math.floor(s), l = all[j];
            /* mostly on one stitch or the next, seldom between */
            u = s - n; u = u < 0.05 ? 0 : u > 0.95 ? 1 : (u - 0.05) / 0.9; u = u * u * (3 - 2 * u);
            i = clamp(row + x + PAD - n, row, row + wid - 1) * 4; k = clamp(row + x + PAD - n - 1, row, row + wid - 1) * 4;
            a = l[i + 3] * (1 - u) + l[k + 3] * u;
            if (a <= 0) continue;
            b = 1 + 0.5 * down * (g - 0.25);
            for (w = 0; w < 3; w++) c[o + w] = c[o + w] * (1 - a) + (l[i + w] * (1 - u) + l[k + w] * u) * b;
          }
        }
      }
      worms(t, c);
    };
    function gust(x, t, j) { var a = noise(x * 0.034 - t * 0.18, t * 0.05 + 7, 170); return 1.7 * ss(0.38, 0.85, a) - 0.25 + 0.3 * Math.sin(t * 0.8 + x * 0.16 + j * 1.9); }

    /* a shooting star, once in nine seconds or so, where there is room for it */
    function fall(t, c) {
      var n = Math.floor(t / 9.4), s = t - n * 9.4 - 1 - 5 * hash(n, 1, 171), life = 1.25;
      if (s <= 0 || s >= life) return;
      var way = hash(n, 2, 171) < 0.5 ? -1 : 1, low = hash(n, 3, 171) > 0.45, h = hash(n, 4, 171), xa, ya, dx, dy, long;
      if (wide) { xa = low ? 8 + 26 * h : W * (0.62 + 0.3 * h); ya = low ? L.sky[0] + 34 + 34 * hash(n, 5, 171) : L.sky[0] + 20 + 6 * h; if (!low) way = -way; else way = 1; dy = 0.36; long = 44; }
      else { xa = W / 2 - way * W * (0.52 - 0.12 * h); ya = low ? L.eye.sky[1] + L.eye.sky[3] : L.sky[0] + 21.5; dy = low ? 0.1 : 0.14; long = 46; }
      dx = way; q = Math.sqrt(dx * dx + dy * dy); dx /= q; dy /= q; ya *= RHO;
      var f = s / life, head = long * (1 - Math.pow(1 - f, 1.5)), tail = 15, bright = Math.pow(Math.sin(Math.PI * Math.pow(f, 0.8)), 1.2), hx = xa + dx * head, hy = ya + dy * head, q;
      var r0 = Math.max(Math.floor((hy - dy * tail - 2) / RHO), y0), r1 = Math.min(Math.ceil((hy + 2) / RHO), y1), x0 = Math.max(Math.floor(Math.min(hx, hx - dx * tail) - 2), 0), x1 = Math.min(Math.ceil(Math.max(hx, hx - dx * tail) + 2), W);
      for (var y = r0; y < r1; y++) for (var x = x0; x < x1; x++) {
        var ex = x + 0.5 - hx, ey = (y + 0.5) * RHO - hy, back1 = -(ex * dx + ey * dy), side = ex * dy - ey * dx;
        if (back1 < -1.2 || back1 > tail) continue;
        var a = bright * 1.15 * Math.exp(-side * side * 3.6) * (back1 < 0 ? 1 + back1 / 1.2 : Math.pow(1 - back1 / tail, 2.2)) * ss(0.95, 1.25, off(x, y));
        if (a < 0.01 || moon(x + 0.5, (y + 0.5) * RHO)) continue;
        var o = ((y - y0) * W + x) * 4;
        c[o] += (streak[0] - c[o]) * a; c[o + 1] += (streak[1] - c[o + 1]) * a; c[o + 2] += (streak[2] - c[o + 2]) * a;
      }
    }
    /* petals, down past the words on either side of them */
    function drift(t, c) {
      var n = wide ? 9 : 4, P1 = 31, some = Math.max(Math.floor(blossoms.length * 0.6), 1), foot = L.H - 6;
      for (var i = 0; i < n; i++) {
        var u = t / P1 + i / n + 0.09 * hash(i, 1, 172), r = Math.floor(u), f = u - r, b = blossoms[Math.floor(hash(i, r, 173) * some)], side = b[0] < MAIL[0] ? -1 : 1, lane = MAIL[0] + side * (MAIL[2] + (wide ? 7 : 4.6)), far = side < 0 ? Math.min(b[0], lane) : Math.max(b[0], lane);
        var y = b[1] + (foot - b[1]) * (f < 0.1 ? f * f * 5 : f - 0.05) / 0.95, over = MAIL[1] - MAIL[3] - 4, past = MAIL[1] + MAIL[3] + 4, x = b[0] + (far - b[0]) * ss(b[1], over, y);
        if (y > past) x += (MOON[0] + side * (MOON[2] + 5) - x) * ss(past, foot, y) * (wide ? 0.3 : 0.7);
        x += 1.3 * Math.sin(f * 21 + i * 2) * ss(0, 0.12, f);
        dab(c, sheet, x, y, petals[b[2] - 1], (0.62 + 0.2 * Math.sin(t * 1.5 + i)) * ss(0.005, 0.05, f) * (1 - ss(0.74, 0.96, f)) * ss(1, 9, Math.sqrt(Math.pow(x - MOON[0], 2) + Math.pow(y * RHO - MOON[1], 2)) - MOON[2]));
      }
    }
    /* and glow-worms, about the tips */
    function worms(t, c) {
      for (var i = 0; i < (wide ? 7 : 3); i++) {
        var on = Math.pow(ss(0.1, 1, Math.sin(t * (0.55 + 0.2 * hash(i, 1, 174)) + i * 2.1)), 1.4);
        if (on < 0.01) continue;
        var x = (i + 0.5) / (wide ? 7 : 3) * W + 5 * Math.sin(t * 0.13 + i * 4) + 1.6 * Math.sin(t * 0.41 + i), y = L.sky[0] + 14 + 4 * Math.sin(t * 0.17 + i * 2.3) + 1.2 * Math.sin(t * 0.53 + i);
        dab(c, sheet, x, y, worm, 0.95 * on);
        for (var j = 0; j < 4; j++) dab(c, sheet, x + [1, -1, 0, 0][j], y + [0, 0, 1, -1][j], worm, 0.07 * on);
      }
    }
  }
  var LAPS = [];
  function deep(x, Y, bed) {
    var n = fbm(x * 0.05, Y * 0.1, 4, 61);
    var g = fbm((x + 1) * 0.05, (Y + 1) * 0.1, 4, 61);
    var a1 = L.eye.rock, y0 = Y / RHO, q1 = Math.max(Math.abs(x - a1[0]) / (a1[2] + 1), Math.abs(y0 - a1[1]) / a1[3]);
    var c = mul(mix(rockB, rockA, ss(0.25, 0.75, n)), clamp(1 + 16 * (n - g), 0.5, 1.8) * (0.72 + 0.28 * ss(0.9, 1.15, q1)));
    var d = Y - bed, warm = Math.exp(-d / 10);
    rim = coal = 0;
    if (warm > 0.02) {
      /* the rock at the near shore is broken, and dark against the lava;
         there is fire yet in the first of its joints */
      var f = facet(x, Y, wide ? 6 : 5), e = brink, l1 = clamp(-0.5 * f[2] - 0.7 * f[3] + 0.35, 0, 1.1);
      c = mix(c, mul(mix(SLATE[0], SLATE[1], l1 * 0.8), (0.62 - 0.2 * ss(0.8, 0.2, e)) * (0.8 + 0.4 * noise(x * 0.8, Y * 0.8, 1517)) * (0.45 + 0.55 * ss(0, 9, d))), clamp(1.7 * Math.exp(-d / 13), 0, 1));
      /* and only where there is lava over it, not a bank */
      var wet = LAPS[x | 0];
      if (wet === undefined) wet = LAPS[x | 0] = ss(-0.5, 2.5, room(x, bed - 1));
      rim = wet * (0.6 * Math.exp(-d / 0.7) + 0.2 * Math.exp(-d / 3.2) * clamp(-0.1 - f[3], 0, 1) * ss(0.2, 1, e));
      lot = f[4];
      coal = wet * 0.62 * Math.exp(-e * e * 4) * Math.exp(-d / 4.5) * ss(0, 1.6, d);
    }
    vein(x, Y);
    if (V[0] > coal) { coal = V[0]; lot = V[2]; }
    rim += 0.2 * V[1];
    if (warm > 0.02 || rim > 0.004 || coal > 0.05) {
      if (rim < 0.004) rim = 0;
      if (coal < 0.05) coal = 0;
      c = add(mul(c, 1 / (1 + 7 * rim + 5 * coal)), FLAME, rim * (1 + breath(x, 0, then)));
      c = add(c, shines(coal * glows(lot, WAS)), 1);
    }
    return c;
  }
  /* one bed goes over into the next in tongues that lie along it */
  function tongue(x, Y, s, by) { return by * 2 * (0.62 * (fbm(x * 0.017, Y * 0.12, 3, s) - 0.5) + 0.38 * (fbm(x * 0.06, Y * 0.3, 2, s + 5) - 0.5)); }
  /* how far into the clay a stitch is, less than none in the soil. The two
     go over into each other in tongues, and a scrap of the one that lies by
     itself in the other is left out: a stitch or two of it is only a mistake */
  var mould = null, MY = Math.floor(L.memory[0] - 40 / RHO) - 1, MN = Math.ceil(80 / RHO) + 3;
  function clay(x, yy) {
    if (yy < MY || yy >= MY + MN) return (yy + 0.5 - L.memory[0]) * RHO;
    if (!mould) {
      var n = W * MN, k, q, seen = new Uint8Array(n);
      mould = new Float32Array(n);
      for (k = 0; k < n; k++) {
        var X = k % W + 0.5, Y = (Math.floor(k / W) + MY + 0.5) * RHO, d = Y - L.memory[0] * RHO;
        mould[k] = d + (Math.abs(d) < 40 ? tongue(X, Y, 78, 22) : 0);
      }
      for (k = 0; k < n; k++) if (!seen[k]) {
        var piece = [k], in1 = mould[k] > 0;
        seen[k] = 1;
        for (q = 0; q < piece.length; q++) [piece[q] % W ? piece[q] - 1 : -1, piece[q] % W < W - 1 ? piece[q] + 1 : -1, piece[q] - W, piece[q] + W].forEach(function (o) { if (o >= 0 && o < n && !seen[o] && mould[o] > 0 === in1) { seen[o] = 1; piece.push(o); } });
        if (piece.length < 110) piece.forEach(function (o) { mould[o] = in1 ? -0.5 : 0.5; });
      }
    }
    return mould[(yy - MY) * W + x];
  }
  function lin(x, yy) {
    var X = x + 0.5, Y = (yy + 0.5) * RHO, y2 = L.cave[0] * RHO, c;
    if (yy >= under) return beyond(x, yy);
    if (Y > y2 - 30) return cave(X, Y);
    var into = clay(x, yy);
    if (into > 0) {
      c = Y > y2 - 76 ? baked(X, Y) : strata(X, Y);
      /* the first of the clay is earthy yet */
      return into < 18 ? mix(mul(c, 0.72), c, ss(0, 18, into)) : c;
    }
    c = soil(X, Y);
    if (into > -34) c = mix(c, mul(hex('#8a4428'), 0.35 + 1.5 * Math.min((0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]) / 0.05, 1.1)), 0.5 * ss(-34, 0, into));
    /* the turf's black earth, matted, and paler as it goes down */
    var turf = 1 - ss(3, 15, yy - brow(X) + 7 * (fbm(X * 0.12, Y * 0.1, 2, 75) - 0.5));
    if (turf > 0) c = mix(c, mul(HUMUS, 0.6 + 0.9 * noise(X * 0.8, Y * 0.5, 76)), 0.88 * turf);
    if (yy >= T.H) return c;
    var k = yy * W + x, up = k - W - 1 >= 0 ? T.sh[k - W - 1] : 0, a = T.a[k] * (1 - 0.62 * turf);
    c = mul(c, 1 - 0.75 * up * (1 - a));
    return a > 0 ? mix(c, [T.c[k * 3], T.c[k * 3 + 1], T.c[k * 3 + 2]], a) : c;
  }
  /* turf's own earth, black with what has rotted in it */
  var HUMUS = hex('#17100b'), evening = false;

  /* The meadow, all of it, from the grass at one's chin to where it ends
     against the valley: knolls, one behind another, each grown over with
     tussocks, which are fans of blades out of a dark foot with the light in
     their tips. The nearest hangs over the edge of the turf; each after it is
     further off, and so its tussocks are smaller, closer and hazier, until
     one is a stitch or two. The ridge of the last is its skyline, and the
     picture (sky.js) begins behind that. Kept as what each stitch is: how
     light, how near, how much of the last sun it has, whether there is any of
     it there, and which flower, if it is one */
  var HAZE = { day: ['#4f6646', '#677f52', '#869a61', '#aeb97f'].map(hex), dusk: ['#2b2b3b', '#443e50', '#625468', '#8c7182'].map(hex) };
  var FAR = { day: ['#33431f', '#4c5f2c', '#6d7d40', '#959c5b'].map(hex), dusk: ['#171e27', '#28333a', '#43514d', '#6c7662'].map(hex) };
  var NEAR = { day: ['#121c0b', '#2e431a', '#5c7530', '#aeb868'].map(hex), dusk: ['#0b1118', '#17232a', '#2e4138', '#5d6f50'].map(hex) };
  var BLOOM = { day: ['#e49bc8', '#fbf7ec', '#f2cb4c', '#8c8fe0', '#e9b23c', '#a8622a'].map(hex), dusk: ['#b56c98', '#cdc5dc', '#cf9a5a', '#7470c4', '#c08a48', '#7d4a34'].map(hex) };
  /* the last of the sun, in the afternoon: it lies along what is turned to it,
     and all the rest has only the sky's own light, which is blue */
  var LAST = hex('#e39b76'), late = 0;
  /* everything in it is as high as the hero is. Where that is low, as on most wide
     screens, all of the meadow is grown in fewer rows, GROWN over the brow, and what is in
     it is smaller, so that hardly a row has to be left out of it */
  var short = L.low, GROWN = short ? 38 : 48, PART = GROWN / 48;
  var tall = L.tall || 1, gh = Math.ceil(L.first + 9), tone = new Float32Array(W * gh), nigh = new Float32Array(W * gh), lain = new Float32Array(W * gh), much = new Uint8Array(W * gh), bloom = new Uint8Array(W * gh), ROWS0 = [], heads = [];
  /* its skyline, in rows over the brow: it rolls, and is higher to the sides,
     so that the valley lies open between them. Like all else in the meadow it
     is reckoned from the left edge, whatever the width, so that the picture
     the page opens on (index.html) has every blade where it is */
  function crest(x) {
    if (short) x *= 1.43;
    var side = short ? 4 * ss(46, 4, x) + 5 * ss(104, 196, x) : 2 * ss(13, 1, x) + 3 * ss(34, 58, x);
    return (38.4 + 7 * Math.max(fbm(x * 0.021 + 5, 2, 3, 71) - 0.42, -0.06) + side);
  }
  (function () {
    /* It is grown at one height, GROWN rows of it over the brow and 9 under, and
       laid by rows, some twice or not at all, where the hero is higher or
       lower than that: just as the page's first cloth lays its picture of it */
    var g0 = GROWN + 9, tone0 = new Float32Array(W * g0), nigh0 = new Float32Array(W * g0), lain0 = new Float32Array(W * g0), much0 = new Uint8Array(W * g0), bloom0 = new Uint8Array(W * g0), heads0 = [];
    function edge(x) { return brow(x) - L.first + GROWN; }
    function put(x, y, t, z, b) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || x >= W || y < 0 || y >= g0) return;
      var k = y * W + x;
      bloom0[k] = b || 0;
      tone0[k] = t;
      nigh0[k] = z;
      lain0[k] = late;
      much0[k] = 1;
    }
    /* It is knolls, one behind another: how high the ridge of each is over
       the brow, how near it is, how large its tussocks are and how far apart.
       Each is light along its ridge and where it turns to the sun, which is
       on the left, and dark at its foot, where the next stands before it */
    var S = short ? 1.43 : 1.7, big = short ? 0.9 : 0.98;
    function roll(x, f, s) { return 2 * (noise(x * f * S, s, 60 + s) - 0.5); }
    function wave(x, n, a) { return Math.sin((x * S / n + a) * 6.2832); }
    /* (and the first no higher than its tussocks have room for) */
    var knolls = [
      [function (x) { var c = crest(x); return c < 42 ? c : 44 - 2 * Math.exp((42 - c) / 2); }, -1, 2.3, 2.2],
      [function (x) { return 33 + 4.2 * wave(x, 118, 0.42) + 1.8 * roll(x, 0.04, 1) + 0.5 * roll(x, 0.14, 2); }, -0.72, 2.9, 2.5],
      [function (x) { return 25 + 5.4 * wave(x, 151, 0.05) + 2 * roll(x, 0.034, 13) + 0.6 * roll(x, 0.12, 4); }, -0.36, 4.2, 3.2],
      [function (x) { return 15.5 + 5.6 * wave(x, 173, 0.62) + 2 * roll(x, 0.03, 5) + 0.6 * roll(x, 0.09, 6); }, 0.12, 6.6, 4.6],
      [function (x) { return 5 + 3.6 * wave(x, 139, 0.2) + 2 * roll(x, 0.03, 7); }, 0.7, 9.5, 6]
    ];
    if (short) knolls.forEach(function (k) { var R = k[0]; k[0] = function (x) { return PART * R(x); }; k[3] *= 0.86; });
    /* they grow in drifts of a kind, thick here and few there */
    function drift(x, d, j) { return ss(0.53, 0.74, noise(x * 0.042 * S + j * 7, d * 0.16 + j * 3, 87)); }
    function kind(x, j, i) { return hash(i, 5, 88) > 0.82 ? 1 + Math.floor(hash(i, 6, 88) * 3.99) : 1 + Math.floor(clamp((noise(x * 0.024 * S + j * 5, j * 2.3, 88) - 0.16) / 0.68, 0, 0.999) * 4); }
    /* a blade from [x, y], h high, bending out, its light at a height given */
    function blade(x, y, h, out, z, light, thick) {
      for (var s = 0; s < h; s++) {
        var u = s / h;
        put(x, y - s, light(u), z);
        if (u < thick) put(x + (out < 0 ? -1 : 1), y - s, light(u) * 0.8, z);
        x += out * (0.2 + 0.85 * u * u);
      }
      return x;
    }
    /* A flower is knitted last, over the blades about it, and whole: near by
       four petals round an eye, further off two stitches side by side, and one
       at the far end */
    var blown0 = [], open = [];
    function flower(x, y, z, b, size, id) { blown0.push([Math.floor(x), Math.floor(y), z, b, size, id, late]); }
    function flowers() {
      var set = [];
      blown0.forEach(function (f) {
        var x = f[0], y = f[1], z = f[2], b = f[3];
        late = f[6];
        /* with some green round each: heads that touch are blots, not flowers */
        if (set.some(function (g) { return Math.abs(g[0] - x) + Math.abs(g[1] - y) * 1.2 < (short ? 2.8 : 2.3) + 0.9 * f[4]; })) return;
        set.push([x, y]);
        open.push([x, y, f[4], b]);
        if (f[4] > 1) { put(x, y - 1, 1, z, b); put(x - 1, y, 0.92, z, b); put(x + 1, y, 0.8, z, b); put(x, y + 1, 0.66, z, b); put(x, y, 1, z, b === 3 ? 6 : 5); }
        else { put(x, y, 1, z, b); if (f[4] > 0) put(x + 1, y, 0.84, z, b); }
        if (f[4] > 0 && x > 5 && x < W - 5) heads0.push([x, y]);
      });
      blown0 = [];
    }
    /* nor is there half of one: what came before it, or grew over it, has it all */
    function whole() {
      var took = {};
      for (var i = open.length - 1; i >= 0; i--) {
        var f = open[i], x = f[0], y = f[1], its = f[2] > 1 ? [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1], [x, y]] : f[2] ? [[x, y], [x + 1, y]] : [[x, y]], hurt = false;
        its.forEach(function (p, n) {
          var k = p[1] * W + p[0], b = n < 4 ? f[3] : f[3] === 3 ? 6 : 5;
          if (p[0] >= 0 && p[0] < W && p[1] >= 0 && p[1] < g0 && (bloom0[k] !== b || took[k])) hurt = true;
          if (f[2] && !hurt) for (var e = -1; e < 2; e++) if (took[k + e] || took[k + e * W]) hurt = true;
        });
        its.forEach(function (p) {
          var k = p[1] * W + p[0];
          if (p[0] < 0 || p[0] >= W || p[1] < 0 || p[1] >= g0) return;
          if (!hurt) took[k] = 1;
          else if (!took[k] && bloom0[k]) { bloom0[k] = 0; tone0[k] *= 0.55; }
        });
        if (hurt) heads0 = heads0.filter(function (h) { return h[0] !== x || h[1] !== y; });
      }
    }
    knolls.forEach(function (k, j) {
      var R = k[0], z = k[1], next = knolls[j + 1], far = Math.max(-z, 0), size0 = k[2] * mixed(big, 1, far), step = Math.max(k[2] * 0.42 * PART, 1), gap = (next ? 8 + 1.3 * j : 10) * PART, x, y, d, l, i, q;
      /* how light it is d under its ridge */
      function sun(x, d) {
        var slope = (R(x + 3) - R(x - 3)) / 6;
        late = ss(-0.02, 0.24, slope + 0.05 - 0.02 * Math.max(d, 0)) * ss(gap * 0.7, 0, d);
        return clamp(1.08 - 1.02 * ss(-1, gap * 0.92, d) + 1.8 * clamp(slope, -0.3, 0.3) * (1 - 0.5 * ss(0, gap, d)) + 0.5 * (fbm(x * 0.05 * S, d * 0.12 + j * 9, 2, 64) - 0.5), 0.04, 1.1);
      }
      function foot(x, up) { return mixed(GROWN, edge(x), ss(30 * PART, 4 * PART, up)) - up; }
      /* what they stand in, closed under them */
      for (x = 0; x < W; x++) {
        var top = foot(x + 0.5, R(x + 0.5)), rise = size0 * (0.1 + 0.3 * noise(x * (0.2 + 0.3 * far), j * 7, 79)), end = next ? foot(x + 0.5, Math.max(next[0](x + 0.5) - 6 * PART, -1)) : edge(x + 0.5) + 0.5 + 8.5 * Math.pow(noise(x * 0.55, 9, 80), 1.6);
        for (y = Math.floor(top - rise); y < Math.min(end, g0); y++) {
          l = sun(x, (y - top));
          put(x, y, (0.03 + 0.5 * l) * (0.7 + 0.6 * noise(x * 0.9, y * 0.4, 81 + j)), z);
        }
      }
      /* the tussocks, a row at a time down to the foot of it */
      for (l = 0, d = 0; l < 14 && d < gap + 7; l++, d += step * (1 + d * 0.012)) for (i = 0; i < (W + 20) / k[3]; i++) {
        var id = i * 37 + l * 1013 + j * 7, cx = (i + 0.15 + 0.7 * hash(id, 1, 78)) * k[3] - 10, up = R(cx) - d - (l ? 0.9 * step * hash(id, 4, 78) : 0), size = size0 * (0.6 + 0.65 * hash(id, 2, 82));
        if (next && up < next[0](cx) - 3 || up < -1.5) continue;
        var y0 = foot(cx, up) + 1, m = Math.round((6 + 4 * hash(id, 3, 83)) * (1 - 0.6 * far)), lit = sun(cx, d), low = late * (next ? 1 : 0.45), f = drift(cx, d, j);
        for (q = 0; q < m; q++) {
          /* the outer blades first, and lower; the middle ones over them */
          var side = q % 2 ? 1 : -1, out = side * (1 - q / m) * (0.7 + 0.5 * hash(id + q, j, 84)), h = size * (1 - 0.4 * Math.abs(out)) * (0.72 + 0.42 * hash(id + q, j, 85)), lum = 0.62 + 0.6 * hash(id + q, j, 86) - 0.16 * out;
          var X = blade(cx + out * 1.6, y0, h, out, z, function (u) { late = low * (0.15 + 0.85 * u); return clamp((0.12 + 0.4 * u + 0.4 * u * u * u) * lum * (0.24 + 1.02 * lit), 0, 1); }, far < 0.5 ? 0.35 : 0);
          if (q > m - (j < 2 ? 3 : 2) && hash(id + q, j, 87) < (j < 2 ? 0.02 + 0.6 * f : short ? 0.08 + 0.45 * f : 0.03 + 0.42 * f)) flower(X, y0 - h, z, kind(cx, j, id + q), j > 2 ? 2 : j > 1 ? 1 : 0, id);
        }
      }
      flowers();
    });
    /* and right before one, against all that light, long blades that stand in
       the shade, with their feet over the edge of the ground */
    for (var i = 0, n = W / 1.3; i < n; i++) {
      var x = (i + hash(i, 1, 96)) * 1.3, w = ss(0.3, 0.72, noise(x * 0.05 * S, 4, 97)), h = (4 + 6 * hash(i, 5, 97) + 15 * w * Math.pow(hash(i, 2, 96), 1.3)) * (short ? 0.88 : 1), out = (hash(i, 3, 96) < 0.4 ? -1 : 1) * (0.12 + 0.6 * hash(i, 7, 96)), lum = 0.55 + 0.75 * hash(i, 4, 96);
      var y = edge(x) + 2 + 7 * hash(i, 5, 96) * hash(i, 8, 96), X = blade(x, y, h, out, 1, function (u) { late = 0.22 * u * u * u * w; return (0.05 + 0.2 * u + 0.56 * u * u * u) * lum; }, 0.3);
      if (h > (short ? 7 : 11) && hash(i, 6, 96) > (short ? 0.45 : 0.7)) flower(X, y - h, 1, 1 + Math.floor(clamp((noise(x * 0.03 * S, 9, 98) - 0.2) / 0.6, 0, 0.999) * 4), 2, i);
    }
    flowers();
    whole();
    var high = 48 * tall, x, y, q, k;
    for (y = 0; y < gh; y++) {
      q = y < L.first ? Math.floor((y + 0.5 - L.first + high) / high * GROWN) : y - L.first + GROWN;
      ROWS0[y] = q;
      if (q < 0 || q >= g0) continue;
      k = q * W;
      tone.set(tone0.subarray(k, k + W), y * W); nigh.set(nigh0.subarray(k, k + W), y * W); lain.set(lain0.subarray(k, k + W), y * W);
      much.set(much0.subarray(k, k + W), y * W); bloom.set(bloom0.subarray(k, k + W), y * W);
    }
    heads0.forEach(function (h) { heads.push([h[0], h[1] < GROWN ? Math.round(L.first - high + (h[1] + 0.5) / GROWN * high - 0.5) : h[1] - GROWN + L.first]); });
  })();
  /* What moves in the meadow. Wind comes over it in gusts, from the left,
     and between them it is all but still. Every blade is where it is in the
     still picture, or as far to the right of it as the wind has bent it,
     which is nothing at its foot and a stitch and a half at its tip, and less
     the further off it stands: so each stitch is what stood a little to the
     left of it, with as much of the picture behind it seen as there. What is
     bent shows its paler side, and that is how a gust is seen to go by, all
     the way to the skyline. */
  var FETCH = wide ? 190 : 96, BLOWS = wide ? 17 : 10.5;
  function gust(x, up, t) {
    /* the tips are ahead of the feet, and no front is straight; no two are
       alike long or strong */
    var u = (t * BLOWS - x - 0.35 * up + 16 * (noise(x * 0.05, up * 0.07 + t * 0.12, SEED) - 0.5)) / FETCH, n = Math.floor(u), v = (u - n) / (0.42 + 0.3 * hash(n, 1, 113));
    return v >= 1 ? 0 : ss(0, 0.4, v) * ss(1, 0.4, v) * (0.5 + 0.5 * hash(n, 2, 113));
  }
  var blown = 0;
  function lean(x, up, t) {
    blown = gust(x, up, t);
    return ss(1, 24 * tall, up) * (1 - 0.6 * ss(20 * tall, 38 * tall, up)) * (0.14 + 0.14 * Math.sin(t * 0.8 - x * 0.11) + blown * (1.5 + 0.22 * Math.sin(t * 3.4 - x * 0.24 - up * 0.05)));
  }
  /* light over what is there: as much of a stitch as n covers, and what
     shines on besides */
  function over(c, k, col, n, shine) {
    var a = c[k + 3], b = n + a * (1 - n);
    if (b <= 0) return;
    for (var i = 0; i < 3; i++) { var e = (Math.sqrt(col[i]) * n + Math.sqrt(c[k + i]) * a * (1 - n)) / b; c[k + i] = e * e + col[i] * shine * a; }
    c[k + 3] = b;
  }
  var WORM = hex('#d8f26a'), PALE = hex('#fff6b8');
  /* those that glow, in the afternoon: each on a round of its own, now
     bright, now out */
  function worms(sheet, t, c) {
    for (var i = 0, n = wide ? 17 : 7; i < n; i++) {
      var p = 6.2832 * hash(i, 1, 111), q = 6.2832 * hash(i, 2, 111), v = 0.13 + 0.1 * hash(i, 3, 111);
      var x = (i + 0.2 + 0.6 * hash(i, 4, 111)) * W / n + 5 * Math.sin(t * v + p) + 2.2 * Math.sin(t * v * 2.3 + q);
      var y = brow(clamp(x, 0, W)) - (14 + 24 * hash(i, 5, 111)) * tall + 3.6 * Math.sin(t * v * 1.3 + q) + 1.4 * Math.sin(t * v * 3.1 + p);
      var a = ss(-0.25, 0.9, Math.sin(t * (0.42 + 0.3 * hash(i, 6, 111)) + p * 3));
      if (a < 0.01) continue;
      for (var b = Math.max(Math.floor(y - 6), sheet.y0); b < Math.min(y + 6, sheet.y1); b++) for (var e = Math.max(Math.floor(x - 5), 0); e < Math.min(x + 5, W); e++) {
        var dx = e + 0.5 - x, dy = (b + 0.5 - y) * RHO, d = dx * dx + dy * dy, near = Math.exp(-d / 0.55), halo = ss(26, 0, d) * Math.exp(-d / 5);
        if (halo < 0.01) continue;
        over(c, ((b - sheet.y0) * W + e) * 4, near > 0.35 ? PALE : WORM, a * Math.min(near + 0.2 * halo, 1), a * 0.16 * halo);
      }
    }
  }
  /* A butterfly, by day: it comes in from one side, stays a while on a flower
     and goes out by the other */
  var ROUND = wide ? 56 : 41, WING = [hex('#fdfaf0'), hex('#f58f3c'), hex('#a9bdfb')], BODY = hex('#4a2d20');
  function flutter(sheet, t, c) {
    var n = Math.floor(t / ROUND), u = t - n * ROUND, h = heads[Math.floor(hash(n, 1, 112) * heads.length)], fly = wide ? 22 : 13, sit = 9, way = hash(n, 2, 112) > 0.5 ? 1 : -1;
    if (!h || u > 2 * fly + sit) return;
    var hx = h[0] + 0.5 + lean(h[0], brow(h[0]) - h[1], t), hy = h[1] - 0.5, a, x, y, open, from = way > 0 ? -6 : W + 6, to = way > 0 ? W + 6 : -6, rest = u >= fly && u <= fly + sit;
    if (rest) { x = hx; y = hy; open = 0.5 + 0.5 * Math.cos((u - fly) * 1.5); }
    else {
      /* a is how far it is from the flower, 1 at the page's edge */
      a = u < fly ? 1 - u / fly : (u - fly - sit) / fly;
      var g = a * a * (1.5 - 0.5 * a), z = ss(0, 0.25, a);
      x = hx + ((u < fly ? from : to) - hx) * g + z * 2.6 * Math.sin(a * 17 + n);
      y = hy - z * (5 + 5 * Math.sin(a * 5 + n)) * tall + z * 1.6 * Math.sin(a * 25);
      open = 0.5 + 0.5 * Math.cos(6.2832 * 1.3 * a * fly);
    }
    /* its body, and a wing to each side, or both up together */
    var dye = WING[Math.floor(hash(n, 3, 112) * 3)], i0 = Math.floor(x - 0.5), j0 = Math.floor(y - 0.5), fx = ss(0.1, 0.9, x - 0.5 - i0), fy = ss(0.1, 0.9, y - 0.5 - j0);
    function spot(dx, dy, col, much) {
      for (var b = 0; b < 2; b++) for (var e = 0; e < 2; e++) {
        var X = i0 + dx + e, Y = j0 + dy + b, w = (e ? fx : 1 - fx) * (b ? fy : 1 - fy) * much;
        if (w > 0.01 && X >= 0 && X < W && Y >= sheet.y0 && Y < sheet.y1) over(c, ((Y - sheet.y0) * W + X) * 4, col, w, 0);
      }
    }
    spot(-1, -1, dye, open); spot(1, -1, dye, open);
    spot(0, -1, mul(dye, 0.75), 1 - 0.75 * open);
    spot(0, 0, BODY, 0.9);
  }
  /* The shadows of the clouds go over it too, slower than the wind: how much
     of the sun is left, at every fourth stitch and row, broad near by and
     flat far off */
  function shade(sheet, w, t, out) {
    for (var b = 0, k = 0; k < out.length; b++) for (var e = 0; e < w; e++, k++) {
      var up = L.first - sheet.y0 - b * 4, far = 1 + Math.max(up, 0) / (22 * tall);
      out[k] = 1 - (sheet.dusk ? 0.2 : 0.4) * ss(0.47, 0.62, fbm((e * 4 - W * 0.4) * 0.0125 * far - t * 0.05, far * 1.5 + 7, 2, 115));
    }
  }
  function breeze(sheet) {
    var y0 = Math.max(sheet.y0, 0), y1 = Math.min(sheet.y1, gh), blades = [], c0 = sheet.c, x, y;
    for (y = y0; y < y1; y++) for (x = 0; x < W; x++) {
      var up = brow(x + 0.5) - y, k = y * W + x;
      if (up > 1 && (much[k] || x && much[k - 1] || x > 1 && much[k - 2])) blades.push(x, y, up);
    }
    if (!blades.length) return null;
    blades = new Float32Array(blades);
    var gw = (W >> 2) + 2, sun = new Float32Array(gw * ((y1 - sheet.y0 >> 2) + 2));
    return function (t, c) {
      shade(sheet, gw, t, sun);
      for (var i = 0; i < blades.length; i += 3) {
        var x = blades[i], y = blades[i + 1], up = blades[i + 2], d = lean(x, up, t), n = Math.floor(d), f = ss(0.16, 0.84, d - n), row = (y - sheet.y0) * W;
        var k = (row + x) * 4, p = (row + Math.max(x - n, 0)) * 4, q = (row + Math.max(x - n - 1, 0)) * 4, a = c0[p + 3] * (1 - f), b = c0[q + 3] * f, s = a + b;
        if (s <= 0) { c[k + 3] = 0; continue; }
        var g = (y - sheet.y0 >> 2) * gw + (x >> 2), u = (x & 3) / 4, v = (y - sheet.y0 & 3) / 4;
        var pale = (1 + 0.42 * ss(0.22, 0.95, blown) * ss(1, 12 * tall, up)) * ((sun[g] * (1 - u) + sun[g + 1] * u) * (1 - v) + (sun[g + gw] * (1 - u) + sun[g + gw + 1] * u) * v);
        if (b <= 0) { c[k] = c0[p] * pale; c[k + 1] = c0[p + 1] * pale; c[k + 2] = c0[p + 2] * pale; }
        else if (a <= 0) { c[k] = c0[q] * pale; c[k + 1] = c0[q + 1] * pale; c[k + 2] = c0[q + 2] * pale; }
        /* one goes over into the other as the eye has it */
        else for (var j = 0; j < 3; j++) { var e = (Math.sqrt(c0[p + j]) * a + Math.sqrt(c0[q + j]) * b) / s; c[k + j] = e * e * pale; }
        c[k + 3] = s;
      }
      (sheet.dusk ? worms : flutter)(sheet, t, c);
    };
  }

  /* what stands over the ground at a stitch: its colour, or nothing */
  function sward(x, y, dusk) {
    var k = y * W + x;
    if (y >= gh || !much[k]) return null;
    var look = dusk ? 'dusk' : 'day', t = tone[k], z = nigh[k], H = HAZE[look], A = FAR[look], B = NEAR[look], c, i, f;
    if (bloom[k]) {
      c = mul(BLOOM[look][bloom[k] - 1], (0.35 + 0.65 * t) * (dusk ? 0.5 + 0.45 * lain[k] : 1));
      return z < 0 ? mix(c, H[2], -0.38 * z) : c;
    }
    /* long lights lie over it, broad near by and narrow far off */
    f = fbm(x * 0.045, (GROWN + 9 - ROWS0[y]) / PART * (0.09 + 0.1 * Math.max(-z, 0)), 3, 93) - 0.5;
    t = clamp(t + 0.24 * f, 0, 1) * 2.999;
    i = Math.floor(t); f = t - i;
    c = z < 0 ? mix(mix(A[i], A[i + 1], f), mix(H[i], H[i + 1], f), -z) : mix(mix(A[i], A[i + 1], f), mix(B[i], B[i + 1], f), z);
    return dusk ? mix(c, mul(LAST, 0.1 + 0.8 * tone[k] * tone[k]), 0.62 * lain[k]) : c;
  }

  /* rows y0 to y1 (y1 left out) in a look's light, four numbers a stitch,
     linear: the afternoon's is lower and redder, and leaves the cave its own
     fire. Over the brow of the ground there is only the grass, and between
     its blades the picture is seen */
  function lamp(y) {
    if (!evening) return [1, 1, 1];
    var Y = (y + 0.5) * RHO, fire = ss(L.cave[0] * RHO - 4, L.cave[0] * RHO + 10, Y) * (1 - ss(L.rock[0] * RHO - 6, L.rock[0] * RHO + 6, Y));
    var f = ss(L.sky[0] * RHO - 30, L.sky[0] * RHO + 10, Y), dim = 1 - (1 - fire) * (1 - 0.7 * f) * 0.46;
    return [dim, dim * (0.86 + 0.14 * f), dim * (1 + 0.16 * (1 - fire))];
  }
  function light(y0, y1, dusk, b) {
    bare = b || null;
    var out = new Float32Array(W * (y1 - y0) * 4), c, k = 0;
    evening = dusk;
    for (var y = y0; y < y1; y++) {
      var lit = lamp(y);
      for (var x = 0; x < W; x++, k += 4) {
        if (y < 0 || y >= H) continue;
        var up = y < gh ? brow(x + 0.5) - y : 0, g = y < gh ? sward(x, y, dusk) : null;
        if (up > 0 && !g) continue;
        if (up > 0) c = g;
        else {
          if (b) b.at = (y - y0) * W + x;
          c = lin(x, y);
          c = [c[0] * lit[0], c[1] * lit[1], c[2] * lit[2]];
          /* the roots of the blades lie over the first of the soil */
          if (g) c = g;
        }
        out[k] = c[0]; out[k + 1] = c[1]; out[k + 2] = c[2];
        out[k + 3] = 1;
      }
    }
    bare = null;
    return out;
  }
  function rows(y0, y1, dusk) { return seen8(light(y0, y1, dusk)); }

  /* What moves in the ground. Each of these is given a sheet of rows, { y0,
     y1, dusk, c: their light as it lies still }, and gives back what makes
     them live, function (t, c): c is that light again, four numbers a stitch
     from [0, y0], to be changed for the second t; or nothing, where it has
     no part in those rows. */
  var lives = [breeze, remember, simmer, glint, night];
  function alive(y0, y1, dusk) {
    /* where there is lava it is light without it, and what simmer has to know
       of each stitch is kept as it goes: that one lays the lava over it */
    var n = W * (y1 - y0), b = y1 > roofY / RHO - 6 && y0 < (shoreY + 62) / RHO ? { at: 0, c: new Float32Array(n * 3), fire: new Float32Array(n), coal: new Float32Array(n), lot: new Float32Array(n), open: new Uint8Array(n), bed: new Uint8Array(n) } : null;
    var still = light(y0, y1, dusk, b), now = new Float32Array(still.length), sheet = { y0: y0, y1: y1, dusk: dusk, c: still, bare: b };
    var acts = lives.map(function (f) { return f(sheet); }), has = 0;
    acts.forEach(function (a, i) { if (a) has |= 1 << i; });
    if (!has) return null;
    /* much is how far it has woken, 0 to 1; t is the second for each of them,
       or for all */
    var go = function (t, much, out) {
      var i, n = now.length;
      now.set(still);
      evening = dusk;
      for (i = 0; i < acts.length; i++) if (acts[i]) acts[i](t.length ? t[i] : t, now);
      if (much < 1) for (i = 0; i < n; i++) now[i] = still[i] + (now[i] - still[i]) * much;
      return seen8(now, out);
    };
    go.has = has;
    return go;
  }
  /* Where the light on the cloth comes from, at a stitch: the sun, over the left
     shoulder; in the cave the lake, from under what is over it; and at the other
     side the moon. And what stands out of the cloth there by itself */
  var MO = moonOf(L);
  function toward(x, y, sun, out) {
    var X = x + 0.5, Y = (y + 0.5) * RHO, ax = sun[0], ay = sun[1], k, dx, dy, l;
    k = ss(roofY - 4, roofY + 8, Y) * (1 - ss(L.rock[0] * RHO + 4, L.rock[0] * RHO + 22, Y));
    if (k > 0) {
      /* up from the lava over it and down from it under it, and between the two
         from the side */
      dx = (clamp(X, W * 0.16, W * 0.84) - X) * 0.6; dy = (lavaY + shoreY) / 2 - Y; l = Math.hypot(dx, dy) + 3; k *= ss(1, 11, Math.abs(dy));
      ax += (dx / l - ax) * k; ay += (dy / l - ay) * k;
    }
    k = ss(L.sky[0] * RHO + 2, L.sky[0] * RHO + 14, Y);
    if (k > 0) {
      dx = MO[0] - X; dy = MO[1] - Y; l = Math.hypot(dx, dy);
      k *= ss(MO[2], MO[2] * 1.06, l); l += 1e-3;
      ax += (dx / l - ax) * k; ay += (dy / l - ay) * k;
    }
    l = Math.hypot(ax, ay) || 1;
    /* what shines is not in its own light's way */
    out[0] = ax / l; out[1] = ay / l; out[2] = 1 - k;
  }
  function stands(x, y) {
    var Y = (y + 0.5) * RHO, d = Math.hypot(x + 0.5 - MO[0], Y - MO[1]) / MO[2];
    if (d < 1) return 0.8 + 3.4 * Math.pow(1 - d * d, 0.8);
    /* the knolls of the meadow, one before another */
    return y >= 0 && y < gh && much[y * W + x] ? 2.4 + 2.4 * nigh[y * W + x] : 0;
  }
  /* and what gives light of its own: the lake, the moon's air and the stars. No
     shadow lies on it, and the cloth's rise and fall says less there */
  function burns(x, y, r, g, b) {
    var X = x + 0.5, Y = (y + 0.5) * RHO, k = ss(roofY - 4, roofY + 8, Y) * (1 - ss(L.rock[0] * RHO + 4, L.rock[0] * RHO + 22, Y)), d;
    if (k > 0) return k * ss(120, 215, r) * ss(60, 130, r - b);
    if (Y < L.sky[0] * RHO + 14) return 0;
    d = Math.hypot(X - MO[0], Y - MO[1]) - MO[2];
    if (d < 0) return 0.06;
    return Math.max(0.95 * Math.exp(-d / 7), y > verge(X) + 15 ? ss(70, 170, (r + g + b) / 3) : 0);
  }
  return { toward: toward, stands: stands, burns: burns, rows: rows, alive: alive, field: field, lava: lavaY / RHO, plan: P, moon: MOON };
}

/* ---------------------------------------------------------- the knitting */
/* Over one tile of 24 stitches by 30 rows, S px to a stitch: how much of
   each px is its own stitch's yarn, and whether the rest is the yarn of the
   stitch above (whose foot hangs into the top of its cell) or below (whose
   heads come up into the foot of it), and how high it stands: what the needle
   dips and climbs over. */
function weave(S) {
  var w = 24 * S, own = new Uint8Array(w * w), dir = new Int8Array(w * w), hill = new Float32Array(w * w);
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
    hill[k] = zv;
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
  return { S: S, w: w, own: own, dir: dir, hill: hill };
}

/* And where there is no GPU, a strip that is said (below) is laid here, px by
   px, as knit.js does it (WOOL, which has it told): r is what was said, x0 and
   y0 the stitch of the page its corner is, tile the wool, S px to a stitch
   (Cloth.tile), sun the light (Knit.sunny) */
function brush(r, x0, y0, tile, sun) {
  var S = tile.S, tw = tile.w, lit = tile.lit, who = tile.who, col = r.col, W = r.W, m = r.rows + 2 * KEPT, H = r.hgt, w = W * S, h = Math.round(r.rows * S * RHO), rh = S * RHO, out = new Uint8ClampedArray(w * h * 4);
  var N = W * m * 4, i, j, k, x, y, ca = Math.sqrt(1 - sun.up * sun.up), up = sun.up, lin = new Float32Array(N), K0 = sun.key[0], K1 = sun.key[1], K2 = sun.key[2], O0 = sun.open[0], O1 = sun.open[1], O2 = sun.open[2], V = r.way, D = new Float32Array(W * m * 6);
  var M0 = 1 / 216.75 / tile.mean[0], M1 = 1 / tile.mean[1], wrap = 0.33 / up;
  for (k = 0; k < N; k++) lin[k] = k % 4 === 3 ? col[k] / 255 : col[k] * col[k] / 65025;
  /* what is asked at every px, side by side */
  for (i = 0, j = 0, k = 0; j < W * m; j++, k += 4, i += 6) { D[i] = V[j * 2]; D[i + 1] = V[j * 2 + 1]; D[i + 2] = H[k]; D[i + 3] = H[k + 1]; D[i + 4] = H[k + 2]; D[i + 5] = H[k + 3]; }
  for (y = 0, k = 0; y < h; y++) {
    var v = (y + 0.5) / rh + KEPT - 0.5, j0 = Math.floor(v), fy = v - j0, py = y0 + (y + 0.5) / rh, row = j0 * W * 6, W6 = W * 6;
    for (x = 0; x < w; x++, k += 4) {
      var u = (x + 0.5) / S - 0.5, i0 = u < 0 ? -1 : u | 0, fx = u - i0, a = row + (i0 < 0 ? 0 : i0 * 6), d = i0 < 0 || i0 > W - 2 ? a : a + 6, w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy, w0 = 1 - w1 - w2 - w3, e = a + W6, f = d + W6;
      var bx = D[a] * w0 + D[d] * w1 + D[e] * w2 + D[f] * w3, by = D[a + 1] * w0 + D[d + 1] * w1 + D[e + 1] * w2 + D[f + 1] * w3;
      var X = D[a + 2] * w0 + D[d + 2] * w1 + D[e + 2] * w2 + D[f + 2] * w3, Y = D[a + 3] * w0 + D[d + 3] * w1 + D[e + 3] * w2 + D[f + 3] * w3, gets = D[a + 4] * w0 + D[d + 4] * w1 + D[e + 4] * w2 + D[f + 4] * w3, far = D[a + 5] * w0 + D[d + 5] * w1 + D[e + 5] * w2 + D[f + 5] * w3;
      /* the px of the tile that lies there, whose yarn it is, and its colour */
      var tx = (x0 + (x + 0.5) / S + X * 0.45) / 12, ty = (py + Y * 0.5625) / 15, ox = Math.floor(tx), oy = Math.floor(ty), ax = (tx - ox) * tw | 0, ay = (ty - oy) * tw | 0, t = (ay * tw + ax) * 4, t0 = who[t], t1 = who[t + 1], R, G, B, all;
      i = ox * 12 + ((ax + 0.5) / S | 0) - x0;
      j = Math.floor(oy * 15 + (ay + 0.5) / rh - y0) + KEPT;
      i = i < 0 ? 0 : i > W - 1 ? W - 1 : i;
      j = j < 0 ? 0 : j > m - 1 ? m - 1 : j;
      var o0 = (j * W + i) * 4;
      if (t0 === 255) { all = lin[o0 + 3]; if (all < 0.004) continue; R = lin[o0]; G = lin[o0 + 1]; B = lin[o0 + 2]; }
      else {
        var o1 = j ? o0 - W * 4 : o0, o2 = j < m - 1 ? o0 + W * 4 : o0, m0 = t0 / 255 * lin[o0 + 3], m1 = t1 / 255 * lin[o1 + 3], m2 = t0 + t1 < 255 ? (255 - t0 - t1) / 255 * lin[o2 + 3] : 0;
        all = m0 + m1 + m2;
        if (all < 0.004) continue;
        R = (lin[o0] * m0 + lin[o1] * m1 + lin[o2] * m2) / all; G = (lin[o0 + 1] * m0 + lin[o1 + 1] * m1 + lin[o2 + 1] * m2) / all; B = (lin[o0 + 2] * m0 + lin[o1 + 2] * m1 + lin[o2 + 2] * m2) / all;
      }
      var steep = X * X + Y * Y, stray = 0;
      if (steep > 0.06 && who[t + 2]) {
        /* loose fibres of what stands higher lie out over what is under it */
        q = 1 / Math.sqrt(steep); i = Math.floor((x + 0.5) / S + X * q * 1.5); j = Math.floor((y + 0.5) / rh + KEPT + Y * q * 1.9);
        o0 = ((j < 0 ? 0 : j > m - 1 ? m - 1 : j) * W + (i < 0 ? 0 : i > W - 1 ? W - 1 : i)) * 4;
        q = 0.3 * (lin[o0] - R) + 0.6 * (lin[o0 + 1] - G) + 0.1 * (lin[o0 + 2] - B);
        stray = who[t + 2] / 255 * ss(0.06, 0.5, steep) * lin[o0 + 3] * 0.55 / (1 + 2.5 * (q > 0 ? q : 0));
        R += (lin[o0] - R) * stray; G += (lin[o0 + 1] - G) * stray; B += (lin[o0 + 2] - B) * stray;
      }
      var len = 1 / Math.sqrt(steep + 1), nx = -X * len, ny = -Y * len, q = ca / Math.sqrt(bx * bx + by * by + 1e-6), lx = bx * q, ly = by * q, nh = nx * lx + ny * ly, nl = nh + len * up;
      var zx = (lx - nx * nl * 0.8) * 0.45 + 1e-4, zy = ly - ny * nl * 0.8 + 1e-4, zl = 1.25 / Math.sqrt(zx * zx + zy * zy);
      var sky = lit[t] * M0, dir = lit[t + 1] / 242.25 + ((lit[t + 2] / 255 - 0.5) * zx + (lit[t + 3] / 255 - 0.5) * zy) * zl;
      dir = dir > 0 ? dir * M1 : 0;
      if (nl > 0.55) { q = nl < 1 ? (nl - 0.55) / 0.45 : 1; dir += (0.5 * (dir + sky) - dir) * 0.6 * q * q * (3 - 2 * q); }
      var lum = 0.3 * R + 0.6 * G + 0.1 * B, deep = 0.35 + 0.65 * sky, thick = 1 / (lum + 0.02);
      if (deep > 1) deep = 1;
      var key = (dir + (1 - dir) * 0.12 * lum) * wrap * (nl + Math.sqrt(nl * nl + 0.05)) * (0.12 + 0.88 * gets), fill = 0.34 * (sky + (1 - sky) * 0.25 * lum) * far;
      if (nh > 0) key += (1 - len) * nh / Math.sqrt(nx * nx + ny * ny) * 0.9 * gets;
      if (key < 1) fill += 0.5 * lum * lum * (1 - key) * (0.35 + 0.65 * sky);
      q = R * R * thick; R = (q + (R - q) * deep) * (K0 * key + O0 * fill);
      q = G * G * thick; G = (q + (G - q) * deep) * (K1 * key + O1 * fill);
      q = B * B * thick; B = (q + (B - q) * deep) * (K2 * key + O2 * fill);
      if (stray) { q = 1 + 0.3 * stray; R *= q; G *= q; B *= q; }
      var peak = R > G ? R > B ? R : B : G > B ? G : B;
      if (peak > 0.7) { q = (1 - 0.3 * Math.exp((0.7 - peak) / 0.3)) / peak; R *= q; G *= q; B *= q; }
      out[k] = 255 * Math.sqrt(R); out[k + 1] = 255 * Math.sqrt(G); out[k + 2] = 255 * Math.sqrt(B); out[k + 3] = 255 * all;
    }
  }
  return { px: out, w: w, h: h };
}


/* Where the page has a GPU to lay wool with (knit.js, WOOL), a strip is not
   knitted here but only said, stitch by stitch: its colours, and how high the
   cloth lies there. What is light stands out and what is dark lies back, over a
   stitch or two and over some more; what covers the cloth lies over it. Beside
   that goes how much light gets there past what stands higher, and which way it
   comes from, as long as the place is open.
   col holds n rows of W stitches with SPARE rows more above and below, and all
   but KEPT of those are only there to be looked at */
var SPARE = 12, KEPT = 3, BELLS = {};
function bell(s) {
  if (BELLS[s]) return BELLS[s];
  var r = Math.ceil(2.1 * s), k = [], n = 0, i;
  for (i = -r; i <= r; i++) { k.push(Math.exp(-i * i / (2 * s * s))); n += k[i + r]; }
  return BELLS[s] = k.map(function (v) { return v / n; });
}
function soften(a, W, H, s, out, tmp) {
  var k = bell(s), r = k.length >> 1, x, y, i, v, m;
  for (y = 0; y < H; y++) for (x = 0, m = y * W; x < W; x++) {
    for (v = 0, i = -r; i <= r; i++) v += k[i + r] * a[m + (x + i < 0 ? 0 : x + i >= W ? W - 1 : x + i)];
    tmp[m + x] = v;
  }
  for (y = 0; y < H; y++) for (x = 0, m = y * W; x < W; x++) {
    for (v = 0, i = -r; i <= r; i++) v += k[i + r] * tmp[(y + i < 0 ? 0 : y + i >= H ? H - 1 : y + i) * W + x];
    out[m + x] = v;
  }
  return out;
}
var DAYS = [{ at: [-0.756, -0.655], run: 1.732 }, { at: [-0.92, -0.391], run: 2.173 }];
function swell(col, W, n, x0, y0, day, ground) {
  var H = n + 2 * SPARE, N = W * H, i, k, x, y, a = new Float32Array(N), t = new Float32Array(N), b1 = new Float32Array(N), b2 = new Float32Array(N), h = new Float32Array(N), sm = new Float32Array(N);
  for (i = 0, k = 0; i < N; i++, k += 4) {
    var v = Math.sqrt((0.3 * col[k] + 0.59 * col[k + 1] + 0.11 * col[k + 2]) / 255), c = col[k + 3] / 255;
    a[i] = v * c + 0.42 * (1 - c);
  }
  soften(a, W, H, 1, b1, t);
  soften(a, W, H, 3, b2, t);
  for (i = 0, y = 0; y < H; y++) for (x = 0; x < W; x++, i++) h[i] = 6 * (a[i] - b1[i]) + 11 * (b1[i] - b2[i]) + 1.5 * col[i * 4 + 3] / 255 + (ground ? ground.stands(x + x0, y + y0 - SPARE) : 0);
  soften(h, W, H, 0.95, sm, t);
  var m = n + 2 * KEPT, out = new Float32Array(W * m * 4), way = new Float32Array(W * m * 2), to = [day.at[0], day.at[1], 1], fire = new Float32Array(W * m);
  for (y = 0, k = 0; y < m; y++) for (x = 0; x < W; x++, k += 4) {
    var Y = y + SPARE - KEPT, o = Y * W + x, me = h[o], sh = 0, z, q;
    if (ground) ground.toward(x + x0, y + y0 - KEPT, day.at, to);
    /* what stands in the light's way */
    for (q = 1; q < 6; q++) {
      var X = Math.round(x + to[0] * day.run * q * 0.75), V = Math.round(Y + to[1] * day.run * q * 0.94);
      if (X < 0 || X >= W || V < 0 || V >= H) break;
      z = h[V * W + X] - me - q * 0.84;
      if (z > 0) sh = Math.max(sh, ss(0, 1.6, z) * (1 - q / 7));
    }
    var far = (sm[Y * W + Math.max(x - 3, 0)] + sm[Y * W + Math.min(x + 3, W - 1)] + sm[(Y - 4) * W + x] + sm[(Y + 4) * W + x]) / 4, open = clamp(1 + 0.24 * (sm[o] - far), 0.42, 1.15);
    var own = ground ? ground.burns(x + x0, y + y0 - KEPT, col[o * 4], col[o * 4 + 1], col[o * 4 + 2]) : 0;
    var gx = (sm[x < W - 1 ? o + 1 : o] - sm[x ? o - 1 : o]) * 0.5, gy = (sm[o + W] - sm[o - W]) * 0.625, g = Math.sqrt(gx * gx + gy * gy) / 1.9 + 1;
    fire[k >> 2] = own;
    g = (1 - 0.7 * own) / g;
    out[k] = gx * g; out[k + 1] = gy * g; out[k + 2] = (1 - 0.85 * sh * to[2]) * (1 - own) + 1.12 * own; out[k + 3] = open + (1.05 - open) * own;
    way[k >> 1] = to[0]; way[(k >> 1) + 1] = to[1];
  }
  return { hgt: out, way: way, fire: fire };
}
/* a strip as it is said */
function said(col, W, n, x0, y0, day, ground) {
  var r = swell(col, W, n, x0, y0, day, ground);
  r.col = col.slice((SPARE - KEPT) * W * 4, (SPARE + n + KEPT) * W * 4);
  /* what burns is hotter where it is hot, and colder where it has a skin */
  for (var i = 0, k = 0, c = r.col, f = r.fire; i < f.length; i++, k += 4) if (f[i] > 0.01 && c[k] - c[k + 2] > 50) {
    var h = ss(70, 185, c[k + 1]), a = f[i];
    c[k] *= 1 + a * (0.16 * h - 0.14); c[k + 1] *= 1 + a * (0.32 * h - 0.2); c[k + 2] *= 1 + a * (0.55 * h - 0.2);
  }
  r.fire = null;
  r.W = W;
  r.rows = n;
  return r;
}

/* What moves is knitted afresh each time, in the same stitches: the cell,
   over the rows and stitches box says ([x0, y0, w, h]) */
function mover() {
  var P = null, box = null, patch = null, col = null, tile = null, suns = null, j0 = 0;
  return {
    lay: function (m) {
      P = plan(m.L);
      box = m.box;
      patch = new Patch(box[0], box[1] - SPARE, box[2], box[3] + 2 * SPARE);
      col = new Uint8ClampedArray(patch.w * patch.h * 4);
      tile = m.tile;
      suns = m.suns;
      j0 = Math.round(m.L.top / m.L.g.h);
    },
    at: function (m) {
      var clear = anaphase(P, m.t, patch), k = m.dye > 0.5 ? 1 : 0, r = said(bytes(patch, m.dye, col), box[2], box[3], box[0], box[1], DAYS[k], null);
      if (tile) r = brush(r, box[0], j0 + box[1], tile, suns[k]);
      r.clear = clear;
      return r;
    }
  };
}

/* The knitter of the ground: told of a layout, then asked for its strips.
   What lives in one is knitted as it is at the second t, from the first
   time it is asked for, so that it has never been seen lying still; and
   after that only the stitches that have changed since. much is how far it
   has woken, 0 to 1 */
function knitter() {
  var ground = null, W = 0, cloth = null, kept = [], tile = null, suns = null, j0 = 0, gauge = 0;
  function beat(m) {
    var key = m.y0 + (m.dusk ? 'e' : 'd'), k = null, i, n = m.y1 - m.y0;
    for (i = 0; i < kept.length; i++) if (kept[i].key === key) k = kept.splice(i, 1)[0];
    if (!k) k = { key: key, act: ground.alive(m.y0 - SPARE, m.y1 + SPARE, m.dusk), had: null, spare: null };
    kept.push(k);
    if (kept.length > 10) kept.shift();
    if (!k.act) return null;
    var had = m.px ? k.had : null, r, col = k.act(m.t, m.much, k.spare), top = n, end = -1, a, b;
    if (had) {
      a = new Uint32Array(col.buffer);
      b = new Uint32Array(had.buffer);
      for (i = 0; i < a.length; i++) if (a[i] !== b[i]) { var y = Math.floor(i / W) - SPARE; if (y < top) top = y; if (y > end) end = y; }
    } else { top = 0; end = n; }
    r = end < 0 ? {} : said(col, W, n, 0, m.y0, DAYS[m.dusk ? 1 : 0], ground);
    r.has = k.act.has;
    k.spare = k.had;
    k.had = col;
    /* the rows whose cloth has moved */
    r.from = clamp(top - 9, 0, n);
    r.to = end < 0 ? r.from : clamp(end + 10, 0, n);
    return r;
  }
  return {
    lay: function (m) {
      ground = dig(m.L);
      W = m.L.W;
      if (gauge !== m.S) cloth = null;
      gauge = m.S;
      tile = m.tile;
      suns = m.suns;
      j0 = Math.round(m.L.top / m.L.g.h);
      kept = [];
    },
    hill: function () { return (cloth = cloth || weave(gauge)).hill.slice(); },
    strip: function (m) {
      var r = m.t === undefined ? null : beat(m), k = m.dusk ? 1 : 0;
      if (r) return r;
      r = said(ground.rows(m.y0 - SPARE, m.y1 + SPARE, m.dusk), W, m.y1 - m.y0, 0, m.y0, DAYS[k], ground);
      if (tile) r = brush(r, 0, j0 + m.y0, tile, suns[k]);
      r.still = true;
      return r;
    }
  };
}

/* ------------------------------------------------------------- the yarn */
/* What is sewn into the cloth is not drawn on it: it is worked out px by
   px, as the cloth is. A yarn is two plies laid round each other, with a
   height over the cloth at every px of it; so is the needle; and where a
   leg of the knitting stands higher than they do it lies over them. So the
   yarn comes up between the very legs it would, goes down between them, and
   takes the light the embroidered name takes (knit.js, FLOSS): the same
   key and fill, the same crease and short shadow in the cloth round it.

   A bench is a small canvas's worth of px, D of them to a CSS px, its
   corner at x0, y0 on the page. hill is the cloth's height (weave), T px to
   a side, S to a stitch; g the gauge. All heights are CSS px. */
var SUN = [-0.5496, -0.7187, 0.4254];
var DAYLIGHT = [{ key: [1.0088, 1.0, 0.9855], fill: [0.9692, 1.0, 1.0465] }, { key: [1.0081, 0.99, 0.9666], fill: [0.935, 0.99, 1.0684] }];

function Bench(w, h, D) {
  this.D = D;
  this.room = 0;
  this.size(w, h);
}
/* the same bench again for another piece of work, cut anew only if it is
   too small */
Bench.prototype.size = function (w, h) {
  var n = this.n = w * h;
  this.w = w; this.h = h;
  if (n <= this.room) return;
  this.room = n;
  this.d = new Float32Array(n);
  this.s = new Float32Array(n);
  this.u = new Float32Array(n);
  this.i = new Int16Array(n);
  this.z = new Float32Array(n);
  this.c = new Float32Array(n * 4);
};
Bench.prototype.clear = function (x0, y0, hill, S, g) {
  var w = this.w, h = this.h, D = this.D, T = 24 * S, k = 0;
  this.x0 = x0; this.y0 = y0; this.g = g;
  this.c.fill(0, 0, this.n * 4);
  /* the cloth's own height under every px */
  var col = new Int32Array(w);
  for (var x = 0; x < w; x++) col[x] = ((Math.floor((x0 + (x + 0.5) / D) / g.w * S) % T) + T) % T;
  for (var y = 0; y < h; y++) {
    var r = ((Math.floor((y0 + (y + 0.5) / D) / g.h * RHO * S) % T) + T) % T * T;
    for (x = 0; x < w; x++, k++) this.z[k] = hill[r + col[x]] * g.w;
  }
};

/* where every px lies by a line of points { x, y, s, z, r }: how far off, how
   far along it, to which side. Out to wide past its thickness */
Bench.prototype.trace = function (p, wide) {
  var D = this.D, w = this.w, h = this.h, d = this.d, k, x, y;
  d.fill(1e9, 0, this.n);
  for (var i = 0; i < p.length - 1; i++) {
    var a = p[i], b = p[i + 1], ax = (a.x - this.x0) * D - 0.5, ay = (a.y - this.y0) * D - 0.5, vx = (b.x - a.x) * D, vy = (b.y - a.y) * D, vv = vx * vx + vy * vy || 1e-6, m = (Math.max(a.r, b.r) + wide) * D, vl = Math.sqrt(vv);
    var X0 = Math.max(Math.floor(Math.min(ax, ax + vx) - m), 0), X1 = Math.min(Math.ceil(Math.max(ax, ax + vx) + m), w - 1), Y0 = Math.max(Math.floor(Math.min(ay, ay + vy) - m), 0), Y1 = Math.min(Math.ceil(Math.max(ay, ay + vy) + m), h - 1);
    for (y = Y0; y <= Y1; y++) for (x = X0, k = y * w + x; x <= X1; x++, k++) {
      var px = x - ax, py = y - ay, t = (px * vx + py * vy) / vv;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var qx = px - vx * t, qy = py - vy * t, q = qx * qx + qy * qy;
      if (q >= d[k]) continue;
      d[k] = q;
      this.s[k] = a.s + (b.s - a.s) * t;
      this.u[k] = (px * -vy + py * vx) / vl / D;
      this.i[k] = i;
    }
  }
  for (k = 0; k < this.n; k++) if (d[k] < 1e8) d[k] = Math.sqrt(d[k]) / D;
};

/* a px of the bench takes a colour (linear light) for as much as a */
Bench.prototype.put = function (k, r, g, b, a) {
  var c = this.c, q = 1 - a;
  k *= 4;
  c[k] = c[k] * q + r * a; c[k + 1] = c[k + 1] * q + g * a; c[k + 2] = c[k + 2] * q + b * a; c[k + 3] = c[k + 3] * q + a;
};

/* the cloth drawn in round what was traced, and in its short shadow */
Bench.prototype.shade = function (p, deep) {
  var D = this.D, w = this.w, h = this.h, d = this.d, k = 0, ox = SUN[0] * 1.9 * D, oy = SUN[1] * 1.9 * D;
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++, k++) {
    var a = 0, e = d[k], q, sx = Math.round(x + ox), sy = Math.round(y + oy), f;
    if (e < 1e8) {
      q = p[this.i[k]];
      f = ss(-0.9 * q.r, 0.9 * q.r, q.z + 0.4 * q.r);
      a = 0.46 * Math.exp(-Math.max(e - q.r, 0) / 1.1) * (0.35 + 0.65 * f);
    }
    if (sx >= 0 && sy >= 0 && sx < w && sy < h) {
      q = sy * w + sx;
      e = d[q];
      if (e < 1e8) { f = p[this.i[q]]; a = 1 - (1 - a) * (1 - 0.5 * ss(f.r + 0.9, f.r - 0.9, e) * ss(-0.5 * f.r, f.r, f.z)); }
    }
    if (a > 0.004) this.put(k, 0.0018, 0.0014, 0.0026, a * deep);
  }
};

/* two plies laid round each other. dye is the yarn's colour as the page
   gives it, sRGB 0 to 1; twist how much of the line one turn takes */
Bench.prototype.yarn = function (p, dye, dusk, twist) {
  var D = this.D, w = this.w, n = this.n, L = DAYLIGHT[dusk ? 1 : 0], gain = [], i;
  for (i = 0; i < 3; i++) {
    /* a shoulder keeps the lit side from burning out (FLOSS) */
    var want = Math.min(dye[i] * dye[i], 0.97), v = want > 0.7 ? 0.7 - 0.3 * Math.log((1 - want) / 0.3) : want;
    gain[i] = v * 0.94 / (L.fill[i] * 0.86 + L.key[i] * 0.5);
  }
  for (var k = 0; k < n; k++) {
    if (this.d[k] > 1e8) continue;
    var a = p[this.i[k]], b = p[this.i[k] + 1], t = (this.s[k] - a.s) / Math.max(b.s - a.s, 1e-6), r = a.r + (b.r - a.r) * t, e = this.d[k];
    if (e > r + 0.8) continue;
    var z = a.z + (b.z - a.z) * t, u = this.u[k], len = Math.hypot(b.x - a.x, b.y - a.y) || 1, tx = (b.x - a.x) / len, ty = (b.y - a.y) / len, zs = (b.z - a.z) / len;
    /* which ply is on top here, and how it lies */
    var ph = 6.2832 * this.s[k] / twist, off = 0.46 * r, br = 0.62 * r, top = -1e9, hu = 0, hs = 0, across = 0, which = 0, sink = 0;
    for (i = 0; i < 2; i++) {
      var f = ph + i * 3.1416, uc = off * Math.cos(f), zc = off * Math.sin(f) * 0.8, q = (u - uc) / br, m = 1 - q * q, root = Math.sqrt(Math.max(m, 0.05)), y = zc + br * root + Math.min(m, 0) * br * 1.4;
      if (y > top) {
        top = y; across = q; which = i;
        hu = clamp(-q / root, -2.4, 2.4);
        hs = (off * Math.cos(f) * 0.8 + q / root * off * Math.sin(f)) * 6.2832 / twist;
        sink = zc;
      }
    }
    var fib = Math.sin(across * 7.5 + this.s[k] * 0.9 + which * 2) * 0.5 + Math.sin(across * 15 - this.s[k] * 1.7 + which) * 0.35;
    /* its two ends are drawn together, and round */
    var tuck = 1 - ss(0.2, 1.7, Math.min(this.s[k] - p[0].s, p[p.length - 1].s - this.s[k]) / r);
    if (tuck > 0) {
      var qe = clamp(e / r, 0, 0.96), re = Math.sqrt(1 - qe * qe);
      top = mix1(top, r * re, tuck);
      hu = mix1(hu, clamp(-clamp(u / r, -0.96, 0.96) / re, -2, 2), tuck);
      hs *= 1 - 0.7 * tuck;
    }
    var body = clamp((r * 1.02 - e) * D + 0.5, 0, 1), over = z + top;
    /* what stands higher than it there hides it: a leg of the cloth, or the
       needle's eye */
    body *= ss(-0.35, 0.35, over - this.z[k]);
    if (body <= 0.003) continue;
    /* fibres, along the ply and not quite with it */
    hu += fib * 0.16;
    hs = clamp(hs + zs, -1.6, 1.6);
    var nx = -(hu * -ty + hs * tx), ny = -(hu * tx + hs * ty), nl = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    var dl = (nx * SUN[0] + ny * SUN[1] + SUN[2]) * nl, wrap = clamp((dl + 0.2) / 1.2, 0, 1), dif = wrap * wrap * (3 - 2 * wrap);
    var ao = clamp(0.72 + 0.4 * (top - 0.35 * r) / r, 0.3, 1.04) * (1 - 0.34 * ss(r * 0.55, r * 1.05, Math.abs(u))) * (1 - 0.45 * ss(r * 0.9, -r * 0.4, z)) * (1 + 0.05 * fib);
    var hx = nx * SUN[0] + ny * SUN[1] + SUN[2] + 1, spec = Math.pow(clamp(hx * nl / 1.6885, 0, 1), 22) * 0.1;
    var o = [0, 0, 0], pk = 1e-4;
    for (i = 0; i < 3; i++) { o[i] = gain[i] * (L.fill[i] * ao + L.key[i] * dif * (0.45 + 0.55 * ao) + spec); pk = Math.max(pk, o[i]); }
    var sh = (pk > 0.7 ? 1 - 0.3 * Math.exp(-(pk - 0.7) / 0.3) : pk) / pk;
    this.put(k, o[0] * sh, o[1] * sh, o[2] * sh, body);
    if (body > 0.5) this.z[k] = Math.max(this.z[k], over);
  }
};

/* The needle, along x from its eye, k CSS px to its unit: a gilt eye, a round
   shank, a long taper; at x, y on the page, turned to (cs, sn); lie gives the
   height of its middle along it. What it mirrors is a sky over it, a ground
   under it and the dark line between */
var LONG = 80;
function girth(x) { return x < 15 ? 3.5 * Math.sqrt(clamp((x + 6.5) / 4.5, 0, 1)) * (1 - 0.24 * ss(4, 15, x)) : 2.66 * (1 - 0.3 * ss(15, 52, x)) * Math.pow(clamp((LONG - x) / 30, 0, 1), 0.62); }
Bench.prototype.steel = function (X, Y, cs, sn, k, lie, dusk, glint) {
  var D = this.D, w = this.w, h = this.h, i = 0, x, y, reach = 5.2;
  var warm = dusk ? 1 : 0;
  for (y = 0; y < h; y++) for (x = 0; x < w; x++, i++) {
    var px = this.x0 + (x + 0.5) / D - X, py = this.y0 + (y + 0.5) / D - Y, u = (px * cs + py * sn) / k, v = (-px * sn + py * cs) / k;
    if (u < -10 || u > LONG + 5 || v < -9 || v > 9) continue;
    var g = girth(clamp(u, -6.5, LONG - 0.01)), z = lie(u);
    if (z < -50) continue;
    /* its shade on the cloth, from where it stands */
    var su = u + (SUN[0] * cs + SUN[1] * sn) * 2.1, sv = v + (-SUN[0] * sn + SUN[1] * cs) * 2.1, sg = su > -6.5 && su < LONG ? girth(su) : 0;
    var up = ss(-1.5, 2.5, z), a = 1 - (1 - 0.55 * up * ss(sg + 0.9, sg - 0.9, Math.abs(sv)) * (sg > 0 ? 1 : 0)) * (1 - 0.4 * (0.4 + 0.6 * up) * Math.exp(-Math.max(Math.abs(v) - g, 0) / 1.1) * ss(-8, -5, u) * ss(LONG + 3, LONG - 3, u));
    if (a > 0.004) this.put(i, 0.0018, 0.0014, 0.0026, a);
    if (u < -6.5 || u > LONG || Math.abs(v) > g + 0.6) {
      continue;
    }
    var body = clamp((g - Math.abs(v)) * k * D + 0.5, 0, 1) * clamp((u + 6.5) * k * D + 0.3, 0, 1), nv = clamp(v / Math.max(g, 0.2), -0.98, 0.98), nu = 0, rise = g;
    /* the eye: a long slot, and the metal round it is itself round */
    if (u < 13) {
      var sl = 1.55 * Math.sqrt(clamp(1 - Math.pow((u - 3.6) / 7, 2), 0, 1));
      if (sl > 0) {
        body *= clamp((Math.abs(v) - sl) * k * D + 0.5, 0, 1);
        var mid = (g + sl) / 2, half = Math.max((g - sl) / 2, 0.25);
        nv = clamp((Math.abs(v) - mid) / half, -0.95, 0.95) * (v < 0 ? -1 : 1);
        rise = half * 1.5;
      }
      if (u < -3) nu = clamp((u + 4.6) / 2.2, -0.9, 0.9);
    }
    if (body <= 0.003) continue;
    var q = Math.max(1 - nv * nv - nu * nu, 0.03), nz = Math.sqrt(q), top = z * 1 + rise * nz * k;
    body *= ss(-0.35, 0.35, top - this.z[i]);
    if (body <= 0.003) continue;
    var nx = nu * cs - nv * sn, ny = nu * sn + nv * cs;
    /* the eye looks straight down on it: what it sees in the metal is at 2(n.z)n - z */
    var rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1, sky = -(rx * 0.55 + ry * 0.72);
    var lit = 0.25 + 0.45 * ss(-0.35, 0.75, sky) + 0.34 * ss(0.45, 0.95, rz) - 0.13 * ss(0.3, 0.02, Math.abs(sky + 0.12)) + 0.1 * ss(-0.5, -0.95, sky);
    var hl = Math.pow(clamp((nx * SUN[0] + ny * SUN[1] + nz * (SUN[2] + 1)) / 1.6885, 0, 1), 60) * (1.15 + 1.6 * Math.exp(-Math.pow((u - glint) / 6, 2)));
    var au = ss(15.5, 12.5, u), c = [mix1(0.62, 0.98, au), mix1(0.68, 0.6, au), mix1(0.8, 0.2, au)];
    if (warm) { c[0] *= 1.02; c[1] *= 0.93; c[2] *= 0.92; }
    /* and darker where it goes in under the cloth */
    var edge = (1 - 0.55 * ss(0.72, 1, Math.abs(nv))) * (0.42 + 0.58 * ss(-0.2, 0.3 * this.g.w, top - this.z[i]));
    this.put(i, (c[0] * lit * lit * 1.25 + hl) * edge, (c[1] * lit * lit * 1.25 + hl * mix1(1, 0.92, au)) * edge, (c[2] * lit * lit * 1.25 + hl * mix1(1, 0.7, au)) * edge, body);
    if (body > 0.5) this.z[i] = Math.max(this.z[i], top);
  }
};
function mix1(a, b, t) { return a + (b - a) * t; }

/* the px, four bytes each and not multiplied by their alpha */
Bench.prototype.out = function (into) {
  var c = this.c, o = into || new Uint8ClampedArray(this.n * 4);
  for (var k = 0; k < this.n * 4; k += 4) {
    var a = c[k + 3];
    if (a < 0.003) { o[k] = o[k + 1] = o[k + 2] = o[k + 3] = 0; continue; }
    o[k] = 255 * Math.sqrt(Math.min(c[k] / a, 1));
    o[k + 1] = 255 * Math.sqrt(Math.min(c[k + 1] / a, 1));
    o[k + 2] = 255 * Math.sqrt(Math.min(c[k + 2] / a, 1));
    o[k + 3] = 255 * a;
  }
  return o;
};

/* One stitch as it lies, from a to b along the way at gives: up out of the
   cloth, over it, and down into it again. free leaves that end up: the end
   the needle has, at the height it is given */
function rise1(t) { return t >= 1 ? 1 : t <= 0 ? 0 : Math.sin(t * 1.5708); }
function lie1(at, a, b, r, g, free) {
  /* the ends are round, so that the line stops short by as much */
  a = Math.min(a + 1.15 * r, (a + b) / 2);
  if (free === undefined) b = Math.max(b - 1.15 * r, (a + b) / 2);
  var p = [], n = Math.max(Math.ceil((b - a) / 2.2), 2), high = 0.36 * g.w + 0.5 * r, low = 0.36 * g.w, end = Math.min(5.5, (b - a) * 0.4), i;
  for (i = 0; i <= n; i++) {
    var s = a + (b - a) * i / n, q = at(s), u = i / n;
    var z = low + (high - low) * rise1((s - a) / end) * (free === undefined ? rise1((b - s) / end) : 1);
    if (free !== undefined) z = mix1(z, free, ss(0.4, 1, u));
    /* a float stands highest in its middle, and is thinnest where it is pulled in */
    z += r * 0.3 * 4 * u * (1 - u);
    p.push({ x: q[0], y: q[1], s: s, z: z, r: r * (0.92 + 0.08 * rise1((s - a) / 5) * (free === undefined ? rise1((b - s) / 5) : 1)) });
  }
  return p;
}

if (typeof document === 'undefined') {
  if (typeof module !== 'undefined') {
    module.exports = { Bench: Bench, lie1: lie1, LONG: LONG, plan: plan, moonOf: moonOf, Patch: Patch, anaphase: anaphase, bytes: bytes, weave: weave, brush: brush, said: said, dig: dig, knitter: knitter, mover: mover, way: way };
    return;
  }
  var mine = null;
  self.onmessage = function (ev) {
    var m = ev.data;
    if (m.L) {
      mine = m.box ? mover() : mine || knitter();
      mine.lay(m);
      return;
    }
    if (m.hill) {
      var c = mine.hill();
      self.postMessage({ id: m.id, hill: c }, [c.buffer]);
      return;
    }
    var r = mine.strip ? mine.strip(m) : mine.at(m);
    r.id = m.id;
    self.postMessage(r, r.px ? [r.px.buffer] : r.col ? [r.col.buffer, r.hgt.buffer, r.way.buffer] : []);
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
  shallow();
  return;
}

var reduced = matchMedia('(prefers-reduced-motion: reduce)');
var layer = document.createElement('div');
layer.className = 'ground';
layer.setAttribute('aria-hidden', 'true');
document.body.appendChild(layer);
/* the strips of one laying out, and those of the one before, left lying
   under them until the new are knitted wherever the reader is */
var bolt = null, stale = [];

/* rows to a strip: a whole number of tiles, and of CSS px, at any gauge */
var DEEP = 60;
/* what a strip lies in until it is knitted */
var PLAIN = { now: '#2f1e14', memory: '#7d4a2c', cave: '#3a1210', rock: '#1b1f2c', sky: '#10142a' };
var L = null, S = 0, strips = [], turn = 0, relief = null;

function stratum(name) { return host.querySelector('.stratum.' + name); }

/* the page as it is laid out, in stitches and rows from the ground's own
   corner, which is by fives on the lattice and far enough up in the hero's
   foot to hold the meadow; first is the row the ground comes up to there,
   and tall how high the meadow stands, 1 where the hero has 127 rows */
function survey() {
  var g = Knit.gauge(), sy = window.pageYOffset, sx = window.pageXOffset, box = host.getBoundingClientRect(), top = box.top + sy;
  var brow = Math.round(top / g.h) - 6, tall = Math.max(brow / 121, 0.5), low = window.innerWidth >= 700 && window.innerWidth > window.innerHeight * 1.2;
  /* as many rows as a low one is grown in (dig), if that is near enough */
  if (low && Math.abs(48 * tall - 38) < 6) tall = 38 / 48;
  var j0 = Math.floor((brow - 48 * tall) / 5) * 5, W = Math.ceil(root.clientWidth / g.w), l = { W: W, wide: W * g.w >= 700 && W > 84, mid: Math.floor(root.clientWidth / 2 / g.w), first: brow - j0, tall: tall, eye: {} };
  l.low = low;
  function row(y) { return Math.round((y + sy) / g.h) - j0; }
  l.H = Math.ceil((box.bottom + sy) / g.h - 0.01) - j0;
  ['now', 'memory', 'cave', 'rock', 'sky'].forEach(function (n) {
    var r = stratum(n).getBoundingClientRect(), w = stratum(n).querySelector('.words'), a = [Math.max(row(r.top), 0), row(r.bottom)];
    l[n] = a;
    if (!w) return;
    var b = w.getBoundingClientRect(), rx = b.width / 2 / g.w, ry = b.height / 2 / g.h;
    /* a hollow the words stand clear in: an ellipse round their box */
    l.eye[n === 'now' ? 'cell' : n] = [(b.left + b.width / 2 + sx) / g.w, (b.top + b.height / 2 + sy) / g.h - j0, Math.min(rx * (l.wide ? 1.24 : 1.16) + 2, W * 0.47), ry * (l.wide ? 1.42 : 1.5) + 3];
  });
  l.top = j0 * g.h;
  l.g = { w: g.w, h: g.h };
  return l;
}

/* A few hands knit it, the strips shared out between them by turns, so that
   each keeps what it needs of those that live. Where there can be no
   worker the page knits for itself, and all of it lies still */
var hands = [], local = null, asked = {}, serial = 0;
function answer(r) {
  var a = asked[r.id];
  delete asked[r.id];
  if (a) a(r);
}
function hire() {
  function gone() {
    if (local) return;
    hands.forEach(function (h) { h.terminate(); });
    hands = [];
    local = knitter();
    if (L) lay(true);
  }
  try {
    for (var n = 0, most = Math.min(Math.max((navigator.hardwareConcurrency || 2) - 1, 2), 4); n < most; n++) {
      var h = new Worker(HERE);
      h.onmessage = function (ev) { answer(ev.data); };
      h.onerror = gone;
      hands.push(h);
    }
  } catch (err) { gone(); }
}
var HERE = document.currentScript && document.currentScript.src || 'ground.js';

/* there is no ground after all, and nobody is held back from it */
function shallow() {
  root.classList.remove('deep');
  if (window.first && window.first.free) window.first.free();
}

/* What lays the wool (knit.js, WOOL): one context for all of the ground, on a
   canvas that is never in the page; what it draws is copied from there onto the
   strip it is for, as the words' stitches are (sew.js) */
var glc = null, gl = null, wool = null, texs = null;
function loomed() {
  glc = document.createElement('canvas');
  glc.width = glc.height = 1;
  try { gl = glc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true }); } catch (err) {}
  var name = gl ? String(gl.getParameter(gl.RENDERER)) : 'software', info;
  if (/^webkit webgl$/i.test(name) && (info = gl.getExtension('WEBGL_debug_renderer_info'))) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) { gl = glc = null; return; }
  set();
  function set() {
    wool = Knit.wool(gl, true);
    texs = [0, 1, 1].map(function (i) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, i ? gl.LINEAR : gl.NEAREST); });
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); });
      return t;
    });
    gl.bindVertexArray(gl.createVertexArray());
  }
  var gone = 0;
  glc.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); gone = setTimeout(coarse, 3000); });
  glc.addEventListener('webglcontextrestored', function () {
    clearTimeout(gone);
    if (wool) { set(); lay(true); }
  });
}
/* none after all: the hands lay it themselves, and it lies still */
function coarse() {
  if (!wool) return;
  wool = null;
  lay(true);
}

/* a strip onto its canvas: what a hand knitted of it, or what it said of it,
   from the stitch x0, y0; k is how far the evening has come */
function print(cv, r, x0, y0, k, all) {
  var c = cv.getContext('2d');
  /* kept, to be laid again as the light goes (relight), and laid whole where it
     has gone since */
  if (r.col) {
    if (cv.lit !== Knit.point.x || !cv.said) all = true;
    cv.said = r; cv.lit = Knit.point.x; cv.eve = k;
  }
  if (r.px) return c.putImageData(new ImageData(r.px, r.w, r.h), 0, 0);
  if (!wool || !r.col || gl.isContextLost()) return;
  var w = cv.width, h = cv.height, a = 0, b = h, rh = S * RHO, m = r.rows + 2 * KEPT, j0 = Math.round(L.top / L.g.h);
  if (r.to !== undefined && !all) { a = Math.floor(r.from * rh); b = Math.min(Math.ceil(r.to * rh), h); }
  if (b <= a) return;
  if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.bindTexture(gl.TEXTURE_2D, texs[0]);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, r.W, m, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(r.col.buffer, r.col.byteOffset, r.col.length));
  gl.bindTexture(gl.TEXTURE_2D, texs[1]);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, r.W, m, 0, gl.RGBA, gl.FLOAT, r.hgt);
  gl.bindTexture(gl.TEXTURE_2D, texs[2]);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, r.W, m, 0, gl.RG, gl.FLOAT, r.way);
  gl.disable(gl.BLEND);
  gl.viewport(0, 0, w, b - a);
  if (!wool.draw({ col: texs[0], hgt: texs[1], way: texs[2], at: [x0, j0 + y0 - KEPT], frame: [x0, j0 + y0 + a / rh, 1 / S, 1 / rh], h: b - a, tile: Cloth.tile(S), sun: Knit.sunny(k) })) return;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, a, w, b - a);
  c.drawImage(glc, 0, glc.height - (b - a), w, b - a, 0, a, w, b - a);
}

/* The light has gone somewhere else (knit.js, lead): what the reader sees is
   laid again in it at every other step, or fewer where that holds the page up;
   and what they come to, where it was laid in quite another light, before they
   do, one strip to a frame. While they go fast none of it would be seen */
var steps = 0, stepped = 0, lag = 16;
function relight(done) {
  var now = performance.now();
  if (now - stepped < 200) lag += (now - stepped - lag) * 0.15;
  stepped = now;
  if (!wool || !L || !done && ++steps % (lag < 22 ? 2 : lag < 40 ? 3 : 5)) return;
  shine(0, 0, 9);
}
function shine(far, off, most) {
  var y = window.pageYOffset - L.top, h = window.innerHeight, x = Knit.point.x;
  if (tact.fast > 2 && performance.now() - tact.at < 100) return;
  function anew(cv, top, deep, x0, y0) {
    if (!most || !cv || !cv.said || cv.lit === x || Math.abs(cv.lit - x) < off || top > y + h + far || top + deep < y - far) return;
    most--;
    print(cv, cv.said, x0, y0, cv.eve, true);
  }
  strips.forEach(function (s) { if (!s.next) anew(s.cv, s.top, s.h, 0, s.y0); });
  if (cell && shown === cell.cv) anew(shown, cell.y - cell.h, 2 * cell.h, cell.box[0], cell.box[1]);
}
Knit.lead(relight);

/* The wool, S px to a stitch: what the picture of it has, 20 px to a stitch, made
   as large as it is wanted. One under the other lie how much of the sky a px
   sees, how light it is whichever way the light comes, and how much lighter with
   it from the right than from the left, and from below than from above. Whose yarn a px is, is told from the row its
   middle lies in (white is the next row's, black the last's), which at most sizes
   begins in the middle of a px */
var spun = null, whose = new Image();
var WHOSE = 'data:image/webp;base64,UklGRgQJAABXRUJQVlA4TPgIAAAv78A7ABcwf/M3f/MfeAfKkSRZCqzZDwK8D/oMB+5gRs8BEdBnRODAiLlbFZGNBBH9lyTAbdhG7JUHdHc9AGHvB8aPZR24d/K9G6taqoJbU3Dy3RsrOC+PIrIrraoeoO/W9aGgB00XVBUMEDSaqvFXwSgKflQZJLKr+jFY0FhB0KWoKjNor88F9m5VVZ/r37mDggvIuJAqGlJgM4oC+hVMy63q859NZTQtOO0n1re7gkT9/nfedbq+XYf2nn3eA/Y2UP8sA1pQhqmyvb2qMkGvstoFfcqAgrfumaDPq69+yh5pqXt9DpJ2dAVHmSqDtOgvA3NsfxQcoAB+hePY5Jdpu1XkXpTiXh0StNW9/SgDu0VLVTCWZQEyLO0RP1UFC9NiaQQJ9s6g9Nwo0HHDPAAZK2s5FwVV/YNoAQpG2SPIdFBUQfXZlymqbM7KjZVGEQSCVtsjLXejyokUwOpqIk821xH9KDymRG7x7H+m7aHSCBQjp0XdA5GDHvEMGSQDdodKMzw8aWgv54uiINPyEr58SMtByDCWhKSJWfI5BCgHMQcfe9NyDOLGX/XCA3zsXZAgQ2jBWggUnRt9z3xfkNGAkvg+O3uHRwNPzwLEDVNwwhmNEYOk8V7HTQMKEUksn0BBCpQb6yCqdBRgNIgUrEQBU6UyLrSnuClD+gwPV9KiScF9fycF/HDeA26QEHyITYYbvakigmRGb/AY6tgVPDkekAyR23sWoOd3kiDTACC+GEZQmsyBUBAUvNXogwjRTV3xULR4ZoiktVTAeOgK2ON7FmgKkCpBUCdQgNEvTAEOCWcP4Cu5OKGFpPEvM0Kjf5BPi3omg464PRu4hvzE3hUtlAoIHpU0lPRh7wQAIDzcTcFpyFxpVzGiRs/IcG7ET/zIVY3NuKEsUfVm+cMoMDQBDLV8w0N97PM9A8VHc8QLVh0ZCpmIIGrgavkviwGZUt9T87fsTXzBAF4f7Dr70fZ6HmfISNI/nt3PRcYbQLGH0Z5pEVzRAg9W1X063dNUoOavQCHzJxnt0f3ByODd0TJD4vZ8mqsqesTpUictBJ44GlwUHgoFvcVJFU2a2+Wxp6FLnSJ7OmFap93E8t8ED6WKKRiU2yfCO2IkcvYJWlDi9kBAtm2uS7Ebh87wyOh10N4tJLjH04NdRNIkfv4+bEIoZMgQy/80WqDbv/XulqTfRFZuNCtnFEhuZ6PXGo3v6TOXYgqeRGTTRy6uvRlD4R+1/MDKFR6CFhRpT/yieySIHt069tgbD05ZjRYlgLsaPYTte86N6/y17R5vpu4Tt2X7RMgfRgbnhhm9wyNz+4nIHsV9AoCCAveiQF/jQn5yv2DU/GH3fUSkOYg0RAZLAHW26LLG8kwEaaDv8w6ubWJEcp+b79/svF6oKJuAB7VgUrK1jE6MIKUKBU0K1HhN9GY5Ix5JHncZN8OD+b7mdqvWxg/N3vm1faNoEHXhI2rGbmrbGVDi8uwrAVxBoXiw7J31axkyvKKO+/E30sI83hOAlt9aahMjvrc3kdYzZOT9+EvP5rm0/kYXT8/wHZHxStKD0kLOa83yHUbEDa/HFnVsT+vLFxK8HtrRaX5uv5se1TIg40z5oAji45vP5hPV21mpreZfr20a8+kLndxReF9JgQm6a1BnQYGpXzOWZDV4HNS/9jOR0ZEgMTIGWnnUbGtblrVqWb6ftfyNauscCqqFskWY9CNQHNCWHfYrHDKHR3aSBkMKoO0ODu0NSGPvt/jutt4MD21JAKZPuJE0Y/xCK3xlteQ99Soer2k9C/lBDEjP5nMGGQr+pE9DuecDIoPukYvnq1dFi6Z1W/1he0MT/AQegpJtmyWDsiTK49OgiFqwkQf1Z9KKv0N9Bg/3eHvsfU/jefaOSvx8z33/wGabxo5lFVRpkRl9FAieoiooxWQvuJ0npNUEz9MTQNKgBZYfFGX1OQ/6tYnLusGD4jmNQoZoIQAI2jLTclMyyKHtBHkEqsZq3h0WZeXa1iNdXVw/KLGH/a4l28Tb5kDGNoGW7Nn/RqDPqLJFQEEtNgSUZ44RwsN0WrfI7o2XcQPhodygtsxCgj77WTx/aihHVRa7FRlRoA9uZ5ERNtto/gFL0i9DLNXj7nO8qzTAg+RxxMgSabkpN0SBqT/ptd1kJGatyEgVBBQ4Kzx4T9Gizm4EUXh4Mpe50Ghap7HHfs18P0rrl/lmG5/9ryQAjd1R9q5KMwUWscOZ6NKs2Xa+xEF9xxiQF92k1ECxq0hvtvXGzkvyqiBDhrbiyZEeXNaVJRIIXqpggwSAMYByu7wCQ2lP1DIOpUCXsYgC+VDTLnW9k5u0c/DLSGZwKx9xRg+yQD+veTeL5yrITL3sKiNAy0onNzm72fsl79KGtWp3g8zI/fxsb6rv2V7wtnmCFpsBapuIC9/I8hNQ8Ps8Osgze/fezICCewkF3k6V/COx7EUzyrA9pYpHduu4jwgemuWzZP6yQB8Fh8je3w0ZT1KV5Xv0/YUsmi/rpQpa6BZPIBOE8jZnzgK9MjNk/OC2jMw/juyEDKZAGfqMU3ED1RrMqplagYKq+iBLCAqtok4/47xaDLiGRr9LK65xIfiM5FsntyjNoJB9AZa9y8ooMFeDj2fm+zQRMhwtMp8tasumowG9mcrTun5Vkl3qRwQFx4MpraSJoHDkub2KFHtPbmwyev00rEnDu3tqj5ARqVrowRZ7j8KEtm89KahZKzy47eZy7zyb24PyLBIUQeGHG72VbBTUyfcnvuDUQk1xoy+a9Wtrbcq7SPsUhAq1LXsDHYX8CW74i6/c/JEbZtahDCPDK/f4pxbiuVmTvWcEmbixSZW6vf9Gdlk7CjZpxZ0RmtuJApHHR61a9j11i+dVX/zxdZ7blSB6Y+vH18leYO+BtB/hjX1rjBhB7aVBXZDRVjWe9x6Odmdy+8NMPQr0q3nyD90joJA0pUVkx6f67O9Rlxb8TP5viRm3n3T2iWpNBREtyJ0nKu+J774m4PHSLJD9F4foiXdGyP7H3d5eWU3wxZER+fnTDmhGi6XrBCN0QNepL6RDP2cZoooI0uYA';
function skein(s) {
  var w = 12 * s, B = 240, N = 3, lit = new Uint8Array(w * w * 4), who = new Uint8Array(w * w * 4), mean = [0, 0], x, y, i, j, k = 0, c, X, Y, o, v;
  if (!spun) {
    c = document.createElement('canvas');
    c.width = B; c.height = 5 * B;
    c = c.getContext('2d', { willReadFrequently: true });
    c.drawImage(relief, 0, 0);
    c.drawImage(whose, 0, 4 * B);
    v = c.getImageData(0, 0, B, 5 * B).data;
    spun = new Uint8Array(B * B * 5);
    for (i = 0; i < spun.length; i++) spun[i] = v[i * 4 + 1];
  }
  for (y = 0; y < w; y++) for (x = 0; x < w; x++, k += 4) {
    var a = [0, 0, 0, 0], own = 0, up = 0, row = Math.floor((y + 0.5) / (s * RHO));
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      X = Math.floor((x + (i + 0.5) / N) * 20 / s); Y = Math.floor((y + (j + 0.5) / N) * 20 / s); o = Y * B + X;
      for (c = 0; c < 4; c++) a[c] += spun[o + c * B * B];
      v = spun[o + 4 * B * B];
      v = Math.floor((Y + 0.5) / 16) + (v < 78 ? -1 : v > 178 ? 1 : 0) - row;
      if (!v) own++; else if (v < 0) up++;
    }
    for (c = 0; c < 4; c++) lit[k + c] = Math.round(a[c] / (N * N));
    who[k] = Math.round(255 * own / (N * N)); who[k + 1] = Math.round(255 * up / (N * N)); who[k + 3] = 255;
    mean[0] += lit[k]; mean[1] += lit[k + 1];
  }
  /* and in blue the loose fibres, which only show where they lie over something else */
  for (i = 0; i < 620; i++) {
    x = hash(i, 1, 90) * w; y = hash(i, 2, 90) * w; c = 6.2832 * hash(i, 3, 90); v = (0.5 + 1.5 * hash(i, 4, 90)) * s; o = (hash(i, 5, 90) - 0.5) * 3.5; X = Math.ceil(v * 1.5);
    for (j = 0; j < X; j++) {
      c += o / X; x += Math.cos(c) * v / X; y += Math.sin(c) * v / X;
      k = ((Math.floor(y) % w + w) % w * w + (Math.floor(x) % w + w) % w) * 4 + 2;
      who[k] = Math.max(who[k], (90 + 150 * hash(i, 6, 90)) * Math.min(1, 0.45 + s / 40));
    }
  }
  return { S: s, w: w, lit: lit, who: who, mean: [mean[0] / (w * w * 255 * 0.85), mean[1] / (w * w * 255 * 0.95)] };
}

/* One tile of the cloth, S px to a stitch, for whoever knits beside it (the
   hero, sky.js), the very same the ground is laid with, so that the two are one
   cloth in one light. Nothing until the wool has come */
var tiles = {};
window.Cloth = {
  due: true,
  tile: function (s) {
    if (!relief) return null;
    if (tiles[s]) return tiles[s];
    /* the hero's may be another size than the ground's: two are kept */
    if (Object.keys(tiles).length > 1) tiles = {};
    return tiles[s] = skein(s);
  }
};

function dusk() { return root.getAttribute('data-look') === 'dusk'; }

/* a strip knitted in the look the page is in, to be laid over what was
   there */
function fill(s) {
  var look = dusk(), id = ++serial, moves = wool && hands.length && !reduced.matches, opens = !s.y0 && !s.cv && !stale.length;
  s.id = id;
  s.look = look;
  s.busy = true;
  asked[id] = function got(r) {
    if (s.id === id && r.col && wool && !wool.ready()) {
      /* the shaders are still being made */
      if (wool.failed) return coarse();
      asked[id] = got;
      setTimeout(function () { answer(r); }, 8);
      return;
    }
    s.busy = false;
    if (s.id !== id) return;
    var cv = document.createElement('canvas');
    if (r.col) { r.w = L.W * S; r.h = Math.round(r.rows * S * RHO); }
    cv.width = r.w;
    cv.height = r.h;
    cv.style.height = s.deep.toFixed(3) + 'px';
    print(cv, r, 0, s.y0, look ? 1 : 0);
    /* what lives goes on from the second it was knitted at */
    s.next = { cv: cv, look: look, still: !!r.still || !moves, has: r.has || 0, px: moves && !r.still, opens: opens };
    reveal();
    near();
    wake();
  };
  /* a row more than its own, which the next lies over, or the paper would
     show between them as a hair */
  var m = { id: id, y0: s.y0, y1: Math.min(s.y1 + 1, L.H), dusk: look };
  if (moves) { m.t = hours.slice(); m.much = opens ? 0 : 1; }
  s.deep = (m.y1 - m.y0) * L.g.h;
  if (hands.length) hands[s.hand].postMessage(m);
  else setTimeout(function () {
    var r = local.strip(m);
    r.id = id;
    answer(r);
  }, 0);
}

/* Nobody sees it come. The hero's own grass is laid at once, over the same
   grass in the page's first cloth, and the rest from there down, each strip
   once there is no gap above it; whoever goes down meanwhile is let as far as
   it reaches and no further (index.html). Where it takes the place of other
   ground, after the window has changed, that stays until all of it is there;
   and with a turn of the looks all that is in the window turns together */
var whole = false;
function reveal() {
  var y = window.pageYOffset - L.top, h = window.innerHeight, look = dusk(), first = window.first, late = false, gap = false;
  function sight(s) { return s.top < y + h && s.top + s.h > y; }
  function has(s) { return s.next || s.cv && s.look === look && !s.busy; }
  strips.forEach(function (s) {
    if (s.next && s.next.look !== look) s.next = null;
    if (!has(s) && (stale.length || sight(s))) late = true;
  });
  var from = !whole && hands.length && !stale.length;
  strips.forEach(function (s) {
    if (from) {
      if (!has(s) || cell && shown !== cell.cv && s.top + s.h > cell.y - cell.h && s.top < cell.y + cell.h) gap = true;
      if (gap) return;
      if (first) first.reach = Math.floor(L.top + s.top + s.h) - 1;
    } else if (late && (stale.length || sight(s))) return;
    if (s.next) set(s, reduced.matches || !sight(s) || stale.length ? 0 : s.cv ? turn : first && first.asked ? 0 : !s.y0 ? 500 : y + L.top < h * 0.5 ? 0 : 400);
  });
  if (whole || gap || !strips.every(has)) {
    if (from && first && first.down) first.down();
    return;
  }
  whole = true;
  root.classList.add('whole');
  if (first && first.free) first.free();
}

/* laid over what was there, and let in over a time */
function set(s, ms) {
  var n = s.next, cv = n.cv, old = s.cv;
  s.next = null;
  s.cv = cv;
  s.still = n.still;
  s.has = n.has;
  s.px = n.px;
  /* the grass the page opens on lies still, and wakes */
  s.woke = n.opens ? 0 : -1e9;
  s.el.appendChild(cv);
  if (ms && cv.animate) cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-in-out' });
  if (ms) setTimeout(done, ms + 60);
  else done();
  function done() {
    if (old) empty(old);
    s.el.style.background = 'none';
    /* the meadow hides the foot of the picture, from a little under its skyline */
    if (s === strips[0] && !stale.length) Knit.under(L.top + (L.first - 34 * L.tall) * L.g.h);
  }
  if (!s.y0) root.classList.add('dug');
}

function empty(cv) {
  if (cv.parentNode) cv.parentNode.removeChild(cv);
  cv.width = cv.height = 0;
}

/* The strips are knitted before anybody comes to them, all the way down,
   from the window outwards: one to each hand at a time, and kept. Where the
   page is so large that its px would weigh too much they are fewer (lay).
   Only where the page has to knit for itself are those far away let be, and
   given back once they are left behind */
var HEAVY = 3e8;
function near() {
  if (!L || !relief) return;
  var y = window.pageYOffset, h = window.innerHeight, busy = [], want = [], best = [], left = false;
  var at = L.top, reach = hands.length ? 1e9 : 1.2;
  strips.forEach(function (s) {
    var a = at + s.top - y - h, b = y - (at + s.top + s.h), far = Math.max(a, b, 0);
    if (s.busy) busy[s.hand] = true;
    if (far > (reach + 1.3) * h && s.cv && !s.busy) {
      if (!s.y0) Knit.under(1e9);
      empty(s.cv);
      s.cv = null;
      s.px = false;
      if (s.y0) s.el.style.background = s.plain;
    }
    if (s.busy || far > reach * h || (s.next ? s.next.look : s.cv && s.look) === dusk()) return;
    left = true;
    if (best[s.hand] === undefined || far < best[s.hand]) { best[s.hand] = far; want[s.hand] = s; }
  });
  if (!left && !busy.length && whole && stale.length) {
    stale.forEach(function (o) {
      o.strips.forEach(function (t) { if (t.cv) empty(t.cv); });
      layer.removeChild(o.el);
    });
    stale = [];
    strips.forEach(function (t) { if (!t.cv && t.y0) t.el.style.background = t.plain; });
  }
  want.forEach(function (s, n) { if (s && !busy[n]) fill(s); });
}

function plain(y0, y1) {
  var names = ['now', 'memory', 'cave', 'rock', 'sky'], c = PLAIN.now, m = (y0 + y1) / 2;
  names.forEach(function (n) { if (m >= L[n][0]) c = PLAIN[n]; });
  return c;
}

var was = '';
function lay(again) {
  var l = survey(), s = Math.max(4, Math.min(34, Math.round(l.g.w * Math.min(window.devicePixelRatio || 1, 2))));
  var key = JSON.stringify([l, s]);
  if (!relief || (key === was && !again)) return;
  was = key;
  while (s > 4 && l.W * l.H * s * s * RHO * 4 > HEAVY) s--;
  L = l;
  S = s;
  whole = false;
  Knit.under(1e9);
  var m = { L: L, S: S, tile: wool ? null : Cloth.tile(S), suns: [Knit.sunny(0), Knit.sunny(1)] };
  hands.forEach(function (h) { h.postMessage(m); });
  if (local) local.lay(m);
  asked = {};
  if (bolt) stale.push({ el: bolt, strips: strips });
  bolt = document.createElement('div');
  bolt.style.top = L.top.toFixed(3) + 'px';
  layer.appendChild(bolt);
  strips = [];
  for (var y = 0; y < L.H; y += DEEP) {
    var t = { y0: y, y1: Math.min(y + DEEP, L.H), el: document.createElement('div'), cv: null, busy: false, hand: hands.length ? strips.length % hands.length : 0 };
    t.top = y * L.g.h;
    t.h = (t.y1 - y) * L.g.h;
    t.plain = plain(t.y0, t.y1);
    t.el.style.cssText = 'top:' + t.top.toFixed(3) + 'px;height:' + t.h.toFixed(3) + 'px;width:' + (L.W * L.g.w) + 'px';
    /* the first is open to the picture, so it waits bare */
    if (y && !stale.length && !hands.length) t.el.style.background = t.plain;
    bolt.appendChild(t.el);
    strips.push(t);
  }
  owed = 0;
  fresh = [];
  round++;
  near();
  spin();
  sow();
  wake();
}

/* ---------------------------------------------------------- what moves */
/* The strips in the window, and those about to come into it, are knitted
   afresh some fifteen times a second where something in them moves; those
   out of it rest, and so does all of it where no motion is wanted. The next
   round is asked for when the last has come and is laid down, a strip to a
   frame. Where the frames come late the rounds come further apart, until
   they don't; and while the page itself goes fast nobody sees them, so there
   are none. Each of the scenes (lives, in dig) has its own time, and all the
   strips a scene lies in move together: it stands until some of it is in the
   window, and again once it has left, so that whatever moves is never found
   somewhere else than it was left, or than it was knitted at first. */

var beating = 0, beat = 0, hours = [0, 0, 0, 0, 0], owed = 0, round = 0, fresh = [], tact = { at: 0, y: 0, lag: 16, best: 16, gap: 60, fast: 0 };
function wake() { if (!beating && hands.length && L && !reduced.matches) beating = requestAnimationFrame(pulse); }
function pulse(now) {
  beating = 0;
  if (!hands.length || reduced.matches) return;
  var y = window.pageYOffset - L.top, h = window.innerHeight, look = dusk(), any = false, mine = round, dt = now - tact.at, on = 0;
  if (dt > 0 && dt < 400) {
    tact.lag += (dt - tact.lag) * 0.12;
    /* late is what is later than this page's frames can be: some come thirty
       a second at best */
    tact.best = Math.min(tact.best * 1.002, tact.lag);
    tact.gap = tact.lag > Math.max(tact.best * 1.35, 22) ? Math.min(tact.gap * 1.06, 500) : Math.max(tact.gap * 0.99, 60);
    tact.fast += (Math.abs(y - tact.y) / dt - tact.fast) * 0.25;
  } else tact.fast = 0;
  tact.at = now;
  tact.y = y;
  if (fresh.length) fresh.shift()();
  var due = !owed && !fresh.length && now - beat > tact.gap && tact.fast < 0.9;
  strips.forEach(function (s) { if (s.cv && !s.still && s.top - y < h * 1.05 && s.top + s.h > y - h * 0.05) on |= s.has; });
  if (due) {
    for (var i = 0; i < hours.length; i++) if (on >> i & 1) hours[i] += Math.min(now - beat, 250) / 1000;
    beat = now;
  }
  strips.forEach(function (s) {
    if (!s.cv || s.next || s.still || !(s.has & on)) return;
    any = true;
    if (!due || s.busy || s.look !== look) return;
    if (!s.woke) s.woke = now;
    var id = ++serial, cv = s.cv, much = Math.min((now - s.woke) / 1600, 1), px = s.px;
    s.px = false;
    owed++;
    asked[id] = function (r) {
      if (mine !== round) return;
      owed--;
      if (s.cv !== cv) return;
      if (r.still) { s.still = true; return; }
      s.px = true;
      if (r.to > r.from) fresh.push(function () { if (s.cv === cv && s.look === look) print(cv, r, 0, s.y0, look ? 1 : 0); });
    };
    hands[s.hand].postMessage({ id: id, y0: s.y0, y1: Math.min(s.y1 + 1, L.H), dusk: look, t: hours.slice(), much: much * much * (3 - 2 * much), px: px });
  });
  if (any) beating = requestAnimationFrame(pulse);
}

/* ------------------------------------------------------------ the thread */
/* Running stitches along one long curve, each worked out in the cloth it
   goes through (Bench). The needle goes along the curve ahead of them, over
   the cloth where a stitch will lie and under it between, so it is always
   woven through the next few; the thread comes after it by its eye, and the
   stitch it is making grows as it goes. Those that are done are kept on small
   canvases, a few to each, and only near the window; the one being made and
   the needle have one of their own that goes along with them. It has no loose
   end anywhere: it comes up at the foot of the name's last letter, in stitches
   like all the rest, and runs from there through the eye of the needle. */

var yarn = null, stitches = [], groups = [], line = null, sFar = 0, where = 0, raf = 0;
/* as sharp as the letters it comes out of */
var hill = null, bench = null, live = null, D = (window.devicePixelRatio || 1) > 2.4 ? 3 : 2;
/* the name's own white (style.css, --sew-thread) */
var FLAX = [246 / 255, 243 / 255, 236 / 255];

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

/* where the name's last letter sets its foot down, on the page; its rise as
   it comes in is left out of it */
function foot() {
  var el = document.querySelector('.letterhead .name'), t = el && el.firstChild, y = 0, o, r, cs, x, m, lh;
  while (t && !(t.nodeType === 3 && t.data.trim())) t = t.nextSibling;
  if (!t) return null;
  r = document.createRange();
  r.selectNodeContents(t);
  r = r.getClientRects();
  if (!r.length) return null;
  r = r[r.length - 1];
  for (o = el; o; o = o.offsetParent) y += o.offsetTop;
  cs = getComputedStyle(el);
  lh = parseFloat(cs.lineHeight) || r.height;
  x = document.createElement('canvas').getContext('2d');
  x.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  m = x.measureText(t.data.trim().slice(-1));
  o = m.fontBoundingBoxAscent;
  y += el.offsetHeight - lh + (o > 0 ? (lh - o - m.fontBoundingBoxDescent) / 2 + o : lh * 0.78);
  return [r.right + window.pageXOffset - Math.max(m.width - m.actualBoundingBoxRight, 0) - (parseFloat(cs.letterSpacing) || 0), y, parseFloat(cs.fontSize)];
}

/* how far to the right the line under the name comes */
function under() {
  var r = document.createRange();
  r.selectNodeContents(document.querySelector('.dateline'));
  return r.getBoundingClientRect().right + window.pageXOffset;
}

/* the way the thread goes from there: on along the foot, as a pen would end a
   signature, and out and down. How far it runs before it is clear of the foot
   comes with it */
function flourish() {
  var n = foot();
  if (!n) return null;
  var x = n[0], y = n[1] - n[2] * 0.036, room = root.clientWidth - x, a = Math.min(Math.max(n[2] * 0.86, L.wide ? 0 : under() + 14 - x), Math.max(room - 34, n[2] * 0.3)), b = Math.max(n[2] * 0.5, a * 0.72), out = [], i, t, v;
  for (i = 0; i <= 24; i++) {
    t = i / 24;
    v = 1 - t;
    out.push([x + 3 * v * v * t * a * 0.34 + 3 * v * t * t * a * 0.74 + t * t * t * a, y + (3 * v * t * t * 0.1 + t * t * t) * b]);
  }
  return out;
}

function course() {
  var gw = L.g.w, gh = L.g.h, W = root.clientWidth, off = L.top, m = L.wide ? Math.max(Math.min(W * 0.06, (L.W / 2 - plan(L).len) * gw * 0.5), 22) : 19, p = [];
  function Y(r) { return off + r * gh; }
  var c = L.eye.cell, e = L.eye.memory, mail = stratum('sky').querySelector('h3 a').getBoundingClientRect(), t = flourish(), g0 = Y(L.first), n = null, d;
  var R = W - m, lx = m, soil = L.now, bed = L.memory, cv = L.cave;
  /* out of the name's last letter and on the way that points, over the valley, and
     down through the meadow */
  if (t) {
    n = t[t.length - 1];
    d = t[t.length - 3];
    d = [n[0] - d[0], n[1] - d[1]];
    c = Math.hypot(d[0], d[1]) || 1;
    d = [d[0] / c, d[1] / c];
    c = L.eye.cell;
    p.push(n);
  }
  if (t && L.wide) p.push([n[0] + d[0] * 44, n[1] + d[1] * 44], [n[0] + (Math.min(W * 0.885, R - 24) - n[0]) * 0.46, n[1] + (g0 - n[1]) * 0.36], [n[0] + (Math.min(W * 0.885, R - 24) - n[0]) * 0.8, n[1] + (g0 - n[1]) * 0.68], [Math.min(W * 0.885, R - 24), g0]);
  /* past the end of the line under the name, straight on and down beside it;
     where there is no room for that, out to the edge first */
  else if (t && n[0] > under() + 8) p.push([n[0] + d[0] * 26, n[1] + d[1] * 26], [n[0] + (W - 9 - n[0]) * 0.72, n[1] + (g0 - n[1]) * 0.3], [Math.min(W - 9, n[0] + 150), n[1] + (g0 - n[1]) * 0.52], [R - 3, g0]);
  else if (t) p.push([n[0] + (W - 10 - n[0]) * 0.66, n[1] + d[1] * 16], [W - 9, n[1] + (g0 - n[1]) * 0.24], [R - W * 0.03, n[1] + (g0 - n[1]) * 0.66], [R - 3, g0]);
  else p.push([W * 0.8, Y(L.first + 4)]);
  p.push([R - m * 0.4, Y(soil[0] + (soil[1] - soil[0]) * 0.22)], [R, Y(c[1])], [R - m * 0.3, Y(c[1] + c[3] * 1.4)]);
  /* back across under the cell, and along the beds round the other way */
  var gap = (c[1] + c[3] * (L.wide ? 1.75 : 3) + bed[0]) / 2;
  gap = Math.min(Math.max(gap, c[1] + c[3] * 1.3), bed[0] - 3);
  p.push([W * 0.74, Y(gap)], [W * 0.5, Y(gap + 3)], [W * 0.26, Y(gap)], [L.wide ? lx + m * 0.4 : lx * 1.25, Y(bed[0] + 10)], [L.wide ? lx : lx * 0.72, Y(e[1])], [L.wide ? lx + m * 0.2 : lx * 0.8, Y(e[1] + e[3] * 1.5)]);
  /* through the cave */
  var path = way(dug(), L), i;
  p.push([lx * 0.9, Y((bed[1] + path[0][1]) / 2 - 6)]);
  for (i = L.wide ? 9 : 3; i < path.length - (L.wide ? 8 : 2); i += 4) p.push([Math.min(Math.max(path[i][0] * gw, lx * 0.8), W - lx * 0.8), Y(path[i][1] + (L.wide ? 2.4 : 1.2) * Math.sin(i * 0.33))]);
  /* past the lava and the certificates, then under the address */
  var by = mail.bottom + window.pageYOffset + (L.wide ? 20 : 12), y4 = Y(L.sky[0]);
  p.push([R, Y(L.rock[0] - 6)], [R, Y((L.rock[0] + L.rock[1]) / 2)], [R - m * 0.2, y4]);
  var left = mail.left + window.pageXOffset, wide = mail.width;
  var cy = Math.max(y4 + 10, by - (L.wide ? 210 : 190));
  /* and down to the moon, where the needle is put away as in a cushion:
     round all the words where it lies below them, or under the address and
     on, between that and the links, where it lies beside them */
  var M = moonOf(L), mx = M[0] * gw, my = off + M[1] * gw, mr = M[2] * gw, ends = stratum('sky').querySelector('p a:last-child').getBoundingClientRect().right + window.pageXOffset, beside = mx - mr * 0.6 > ends + 20 && my - mr < by + 90;
  if (beside) {
    p.push([W * 0.7, cy], [W * 0.42, cy - 8], [Math.max(left - wide * 0.12, m), cy + (by - cy) * 0.5], [Math.max(left - 14, 12), by - 10], [left + wide * 0.16, by + 3]);
    /* it leaves the line under the address in one bend, always onwards and
       down, for as long as the moon is off: that may stand well clear of the
       address or reach in under the end of it */
    var tx = mx - mr * 0.1, ty = my - mr * 0.2, y3 = by + 3, x3 = Math.max(Math.min(left + wide * 0.86, tx - Math.max((ty - y3) * 1.05, mr * 0.9)), left + wide * 0.4, ends + 14), dx = tx - x3, dy = ty - y3;
    if (x3 > left + wide * 0.6) p.push([left + wide * 0.4, y3]);
    p.push([x3 - 24, y3]);
    for (i = 0; i <= 8; i++) {
      var f = i / 8, v = 1 - f;
      p.push([x3 + 3 * v * v * f * dx * 0.46 + 3 * v * f * f * dx * 0.68 + f * f * f * dx, y3 + 3 * v * f * f * dy * 0.5 + f * f * f * dy]);
    }
  }
  else p.push([W * 0.72, cy - 4], [W * 0.4, cy - 4], [Math.max(left - 24, 20), cy + (by - cy) * 0.42], [Math.max(left - 40, 18), by - 6], [Math.max(left - 26, 22), by + (my - mr - by) * 0.52], [mx - mr * 0.78, my - mr * 0.86], [mx - mr * 0.42, my - mr * 0.5], [mx + mr * 0.02, my - mr * 0.14]);
  p = ease(through(p), L.wide ? 46 : 26, beside ? by - 60 : 1e9);
  return t ? t.concat(p.slice(1)) : p;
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

/* how far into a stitch the needle's eye is when it rests */
var REST = 0.58;
function rest(i) { return stitches[i].from + (stitches[i].end - stitches[i].from) * REST; }

function spin() {
  if (yarn) yarn.parentNode.removeChild(yarn);
  var pts = course(), len = [0], i, top = [];
  for (i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  /* how far down the page the thread has been, by its length */
  for (i = 0; i < pts.length; i++) top.push(Math.max(pts[i][1], i ? top[i - 1] : -1e9));
  line = { p: pts, s: len, top: top, all: len[len.length - 1], from: 0 };
  var k = Math.min(Math.max(L.g.w / 8, 0.8), 1.3), on = 32 * k, gap = 5 * k;
  line.k = k;
  /* the first comes up as clear of the letter's foot as the next does of it.
     Before it there is only the way the needle comes, point first, up out of
     the cloth between the two */
  line.from = gap * 1.9;
  line.out = line.from - 4 * k;
  line.low = line.out - (LONG + 4) * k;
  line.fat = (L.wide ? 2.3 : 2.42) * k;
  yarn = document.createElement('div');
  yarn.className = 'yarn';
  yarn.setAttribute('aria-hidden', 'true');
  yarn.style.width = root.clientWidth + 'px';
  yarn.style.height = Math.ceil(host.getBoundingClientRect().bottom + window.pageYOffset) + 'px';
  stitches = [];
  groups = [];
  /* by hand, so no two are quite of a length */
  function odd(w, m, n) { var u = Math.sin(w * m) * n; return u - Math.floor(u); }
  for (var s = line.from, w = 0; ; w++) {
    var long = on * (0.97 + 0.06 * odd(w, 12.9898, 43758.5453)), skip = gap * (0.94 + 0.12 * odd(w, 78.233, 12543.123)), t = { from: s, end: s + long, next: s + long + skip, on: false };
    stitches.push(t);
    /* the last few are never sewn: the needle rests in them, its eye up */
    if (t.next + on * REST > line.all) { if (t.from > line.all + 130 * k) break; }
    else {
      t.sewn = true;
      if (!(w % 6)) groups.push({ of: [], cv: null, look: null, dirty: true });
      var a = at(t.from), b = at(t.end), m = at((t.from + t.end) / 2);
      /* the px round it, whole CSS px */
      t.box = [Math.floor(Math.min(a[0], b[0], m[0]) - 11), Math.floor(Math.min(a[1], b[1], m[1]) - 11), Math.ceil(Math.max(a[0], b[0], m[0]) + 11), Math.ceil(Math.max(a[1], b[1], m[1]) + 11)];
      t.group = groups[groups.length - 1];
      t.group.of.push(t);
    }
    s = t.next;
  }
  groups.forEach(function (g) {
    g.box = [0, 1, 2, 3].map(function (q) { return Math[q < 2 ? 'min' : 'max'].apply(null, g.of.map(function (t) { return t.box[q]; })); });
  });
  for (i = 0; stitches[i].sewn; i++);
  line.all = rest(i);
  line.dive = line.all + 71 * k;
  /* the stitch being made and the needle */
  live = sheet(1, 1);
  live.className = 'live';
  live.was = '';
  yarn.appendChild(live);
  document.body.insertBefore(yarn, layer.nextSibling);
  if (reduced.matches) where = line.all;
  if (coming < 0) where = Math.min(Math.max(where, line.from), line.all);
  else {
    where = line.low;
    coming = 0;
  }
  goal = -1;
  held = 0;
  /* how high the cloth stands, from whoever knits it */
  var id = ++serial;
  hill = null;
  asked[id] = function (r) { if (r.id === id) { hill = { px: r.hill, S: S }; follow(); } };
  if (hands.length) hands[0].postMessage({ id: id, hill: true });
  else setTimeout(function () { answer({ id: id, hill: local.hill() }); }, 0);
  follow();
}

function at(s) {
  var a = 0, b = line.s.length - 1;
  s = Math.min(Math.max(s, 0), line.all);
  while (b - a > 1) { var m = a + b >> 1; if (line.s[m] <= s) a = m; else b = m; }
  var t = (s - line.s[a]) / Math.max(line.s[b] - line.s[a], 1e-6), p = line.p[a], q = line.p[b];
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}

/* past its ends the curve goes straight on */
function ahead(s) {
  var a = at(s);
  if (s < 0) {
    a = [line.p[0], line.p[2]];
    s /= Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]) || 1;
    return [a[0][0] + (a[1][0] - a[0][0]) * s, a[0][1] + (a[1][1] - a[0][1]) * s];
  }
  if (s <= line.all) return a;
  var b = at(line.all - 12), c = at(line.all), d = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, f = (s - line.all) / d;
  return [c[0] + (c[0] - b[0]) * f, c[1] + (c[1] - b[1]) * f];
}

/* the bench cleared for a box of the page */
function table(b) {
  var w = (b[2] - b[0]) * D, h = (b[3] - b[1]) * D;
  if (!bench) bench = new Bench(w, h, D);
  bench.size(w, h);
  bench.clear(b[0], b[1], hill.px, hill.S, L.g);
  return bench;
}

function twist() { return 9.5 * line.k; }

/* a stitch that is done, as px */
function bake(t) {
  var p = lie1(at, t.from, t.end, line.fat, L.g), b = table(t.box), im = new ImageData(b.w, b.h);
  b.trace(p, 5);
  b.shade(p, 1);
  b.yarn(p, FLAX, dusk(), twist());
  b.out(im.data);
  t.im = im;
}

/* px laid over px, neither multiplied by its alpha: im into to, at x, y */
function over(im, to, x, y) {
  var a = im.data, b = to.data, w = im.width, W = to.width;
  for (var j = 0; j < im.height; j++) for (var i = 0, p = j * w * 4, q = ((j + y) * W + x) * 4; i < w; i++, p += 4, q += 4) {
    var u = a[p + 3];
    if (!u) continue;
    var v = b[q + 3];
    if (u === 255 || !v) { b[q] = a[p]; b[q + 1] = a[p + 1]; b[q + 2] = a[p + 2]; b[q + 3] = u; continue; }
    var k = v * (255 - u) / 255, n = u + k;
    b[q] = (a[p] * u + b[q] * k) / n;
    b[q + 1] = (a[p + 1] * u + b[q + 1] * k) / n;
    b[q + 2] = (a[p + 2] * u + b[q + 2] * k) / n;
    b[q + 3] = n;
  }
}

/* a canvas px are only ever put into, whole. Nothing here is drawn from one
   canvas to another: a browser may keep such a drawing for later and find
   other px in the first by then (Safari does), and every stitch of a canvas
   would come out as the last of them */
function sheet(w, h) {
  var cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  cv.cx = cv.getContext('2d', { willReadFrequently: true });
  return cv;
}

/* the stitches near the window, drawn where they have changed; a few at a
   time, for as long as a frame can spare */
function paint() {
  if (!hill) return true;
  var y = window.pageYOffset, h = window.innerHeight, t0 = performance.now(), look = dusk(), left = false;
  groups.forEach(function (g) {
    var far = Math.max(g.box[1] - y - h, y - g.box[3], 0);
    if (far > 2.5 * h && g.cv) {
      empty(g.cv);
      g.cv = null;
      g.dirty = true;
      g.of.forEach(function (t) { t.im = null; });
    }
    if (far > 1.1 * h) return;
    if (g.look !== look) {
      g.look = look;
      g.dirty = true;
      g.of.forEach(function (t) { t.im = null; });
    }
    if (!g.dirty) return;
    var ready = g.of.every(function (t) {
      if (!t.on || t.im) return true;
      if (performance.now() - t0 > 6) return false;
      bake(t);
      return true;
    });
    if (!ready) { left = true; return; }
    g.dirty = false;
    var cv = g.cv, w = (g.box[2] - g.box[0]) * D, d = (g.box[3] - g.box[1]) * D;
    if (!cv) {
      if (!g.of.some(function (t) { return t.on; })) return;
      cv = g.cv = sheet(w, d);
      cv.style.cssText = 'left:' + g.box[0] + 'px;top:' + g.box[1] + 'px;width:' + w / D + 'px;height:' + d / D + 'px';
      yarn.insertBefore(cv, live);
    }
    var all = new ImageData(w, d);
    g.of.forEach(function (t) { if (t.on) over(t.im, all, (t.box[0] - g.box[0]) * D, (t.box[1] - g.box[1]) * D); });
    cv.cx.putImageData(all, 0, 0);
  });
  return !left;
}

/* everything as it is now; false if there is more to draw yet */
function draw() {
  if (!hill || !begun) return true;
  var i, t, k = line.k, g = L.g, now = 0, sNow = where;
  for (i = 0; i < stitches.length; i++) {
    t = stitches[i];
    if (t.from <= sNow) now = i;
    var done = t.end <= sNow;
    if (!t.sewn || done === t.on) continue;
    t.on = done;
    t.group.dirty = true;
  }
  var whole = paint();
  t = stitches[now];
  /* the needle is stiff: it lies from its eye to where its point has got to */
  var long = LONG * k, h = ahead(sNow), e = ahead(sNow + long), back = line.out - sNow;
  /* and while it comes up, through the place where it does */
  if (back > 0) {
    h = ahead(line.out);
    e = ahead(Math.max(sNow + long, line.out + 9 * k));
  }
  var a = Math.atan2(e[1] - h[1], e[0] - h[0]), cs = Math.cos(a), sn = Math.sin(a);
  if (back > 0) h = [h[0] - back * cs, h[1] - back * sn];
  var key = [sNow, dusk()].join();
  if (live.was === key) return whole;
  live.was = key;
  /* what of it is under the cloth: the ways between the stitches to come */
  var holes = [], up = 0.36 * g.w + 1.2 * k, dip = up + 0.5 * g.w;
  for (i = Math.max(now - 1, 0); i < stitches.length; i++) {
    var x0 = (stitches[i].end - sNow) / k, x1 = (stitches[i].next - sNow) / k;
    if (x0 > LONG + 12) break;
    /* on the moon it lies whole, and only its point is in */
    if (stitches[i].from < line.all && stitches[i].end >= line.all) break;
    holes.push([(x0 + x1) / 2, (x1 - x0) / 2]);
  }
  if (!now) holes.push([(line.out - sNow) / k, 4]);
  function lie(u) {
    /* what has not come up yet is not seen */
    if (sNow + u * k < line.out) return -99;
    var z = up;
    for (var q = 0; q < holes.length; q++) z -= dip * ss(holes[q][1] + 2.6, holes[q][1] * 0.5, Math.abs(u - holes[q][0]));
    /* at the end of its way its point goes into the moon, and stays there */
    return z - dip * ss(-3, 3, u - (line.dive - sNow) / k);
  }
  /* the thread, up out of the cloth and over the rim of the eye, and down
     through it */
  var end = sNow + 3.4 * k, p = [];
  if (sNow < t.end && end - t.from > 2) {
    p = lie1(function (s) { return s < sNow ? at(s) : [h[0] + (s - sNow) * cs, h[1] + (s - sNow) * sn]; }, Math.min(t.from, end - 1), end, line.fat, g, up + 2 * k);
    p.forEach(function (o) {
      var u = (o.s - sNow) / k;
      if (u < -9) return;
      o.r *= 1 - 0.34 * ss(-9, -2, u);
      o.z = mix1(o.z, lie(u) + (2.4 - 4.5 * ss(-1.5, 3.4, u)) * k, ss(-9, -4, u));
    });
  }
  var tip = [h[0] + long * cs, h[1] + long * sn], tail = [h[0] - 7 * k * cs, h[1] - 7 * k * sn], box = [tip[0], tip[1], tip[0], tip[1]];
  p.concat([{ x: tail[0], y: tail[1] }]).forEach(function (o) {
    box[0] = Math.min(box[0], o.x); box[1] = Math.min(box[1], o.y); box[2] = Math.max(box[2], o.x); box[3] = Math.max(box[3], o.y);
  });
  box = [Math.floor(box[0] - 9), Math.floor(box[1] - 9), Math.ceil(box[2] + 9), Math.ceil(box[3] + 9)];
  var b = table(box), im = new ImageData(b.w, b.h);
  if (p.length) {
    b.trace(p, 5);
    b.shade(p, 1);
  }
  /* a glint runs up it with every stitch */
  b.steel(h[0], h[1], cs, sn, k, lie, dusk(), 14 + 44 * ((sNow / (30 * k)) % 1));
  if (p.length) {
    b.trace(p, 2);
    b.yarn(p, FLAX, dusk(), twist());
  }
  b.out(im.data);
  show(im, box);
  return whole;
}

/* The needle's canvas lies still while the needle goes over it, and is moved
   only when that comes to its edge: px and place, changed together at every
   frame, need not come to the screen together. The px it was in before are
   put back with the new ones */
function show(im, box) {
  var o = live.at, need = Math.ceil((LONG + 60) * line.k) + 90, was = live.last;
  need = Math.max(need, box[2] - box[0] + 40, box[3] - box[1] + 40);
  if (!o || box[0] < o[0] || box[1] < o[1] || box[2] > o[0] + live.width / D || box[3] > o[1] + live.height / D) {
    if (live.width < need * D) {
      live.width = live.height = need * D;
      live.style.width = live.style.height = need + 'px';
    }
    /* with the more room before it */
    need = live.width / D;
    o = live.at = [0, 1].map(function (q) { return Math.round(box[q] - (need - (box[q + 2] - box[q])) * 0.35); });
    live.style.left = o[0] + 'px';
    live.style.top = o[1] + 'px';
    was = [o[0], o[1], o[0] + need, o[1] + need];
  }
  var u = [Math.min(was[0], box[0]), Math.min(was[1], box[1]), Math.max(was[2], box[2]), Math.max(was[3], box[3])];
  var all = new ImageData((u[2] - u[0]) * D, (u[3] - u[1]) * D);
  over(im, all, (box[0] - u[0]) * D, (box[1] - u[1]) * D);
  live.cx.putImageData(all, (u[0] - o[0]) * D, (u[1] - o[1]) * D);
  live.last = box;
}

/* how much of it should be sewn: down to three fifths of the window, and
   all of it at the foot of the page. The window is counted as tall as the
   picture is, which stays when a phone's bars come and go */
var goal = -1, going = 1, still = 0, held = 0;
function follow() {
  if (!line || !begun) return;
  if (reduced.matches) {
    where = line.all;
    if (!raf) raf = requestAnimationFrame(pull);
    return;
  }
  var y = window.pageYOffset, h = window.innerHeight, hero = document.querySelector('.letterhead'), to = Math.min(h, hero ? hero.offsetHeight : h) * 0.64 + y;
  if (y + h > document.documentElement.scrollHeight - 8) to = 1e9;
  var a = 0, b = line.top.length;
  while (a < b) { var m = a + b >> 1; if (line.top[m] <= to) a = m + 1; else b = m; }
  a = a ? line.s[a - 1] + (a < line.s.length && line.top[a] > line.top[a - 1] ? (line.s[a] - line.s[a - 1]) * Math.min((to - line.top[a - 1]) / (line.top[a] - line.top[a - 1]), 1) : 0) : 0;
  a = Math.min(Math.max(a, line.from), line.all);
  /* it goes with the reader, and when they stop it finishes the stitch it
     is in, the way it was going, and stops there with its eye up */
  if (Math.abs(a - goal) > 0.01) {
    if (goal >= 0) going = a > goal ? 1 : -1;
    goal = a;
    /* where it has finished a stitch it stays until they have caught up with
       it, or have gone back by a whole one: it never goes to and fro */
    if (held && (a - sFar) * going > (held === going ? 0 : stitches[0].next - stitches[0].from)) held = 0;
    if (!held) sFar = a;
    clearTimeout(still);
    still = setTimeout(settle, 170);
  }
  if (!raf) { then = 0; raf = requestAnimationFrame(pull); }
}

function settle() {
  var i = 0;
  if (held) return;
  held = going;
  while (i < stitches.length && rest(i) < goal - 0.5) i++;
  if (going < 0 && i) i--;
  sFar = Math.min(rest(Math.min(i, stitches.length - 1)), line.all);
  if (!raf) { then = 0; raf = requestAnimationFrame(pull); }
}

var then = 0, rate = 0, coming = 0;
function pull(now) {
  raf = 0;
  if (reduced.matches) {
    if (!draw()) raf = requestAnimationFrame(pull);
    return;
  }
  var dt = then ? Math.min((now - then) / 1000, 0.05) : 0.016;
  then = now;
  /* the first time it comes up out of the cloth by the name and sews its way
     down to where it is wanted, in one pull; should the reader go on
     meanwhile it goes after them instead */
  if (coming >= 0) {
    if (!hill) return;
    coming = Math.min(coming + dt / 2.4, 1);
    var from = where, all = sFar - line.low;
    if (all > 700) coming = -1;
    else {
      where = line.low + all * ss(0, 1, coming);
      rate = (where - from) / dt;
      if (coming === 1) { coming = -1; where = sFar; rate = 0; }
      if (!draw() || where !== sFar) raf = requestAnimationFrame(pull);
      return;
    }
  }
  /* drawn after the reader as by a hand that starts softly and stops
     softly, and quicker the further behind it is */
  var w = 10, d = where - sFar, c = rate + w * d, x = Math.exp(-w * dt), most = Math.max(2400, Math.abs(d) * 4) * dt, step = (d + c * dt) * x - d;
  rate = (rate - w * c * dt) * x;
  if (Math.abs(step) > most) { step = Math.sign(step) * most; rate = step / dt; }
  where = Math.min(Math.max(where + step, Math.min(where, line.from)), line.all);
  if (Math.abs(sFar - where) < 0.15 && Math.abs(rate) < 4) { where = sFar; rate = 0; }
  if (!draw() || where !== sFar) raf = requestAnimationFrame(pull);
}

/* Nothing of it is seen until the page has loaded: the name sewn from end to
   end, the picture up and the ground under it. Then it comes. At once where
   the reader is past it, and in any case after a time */
var begun = false;
function begin() {
  if (begun) return;
  begun = true;
  follow();
  settle();
}
(function () {
  if (reduced.matches || !document.querySelector('.letterhead') || window.pageYOffset > window.innerHeight * 0.5) { begun = true; coming = -1; return; }
  var sewn = 0, mo = new MutationObserver(loaded), c = root.classList;
  function loaded() {
    if (!sewn && c.contains('worded')) sewn = performance.now() + 1500;
    if (!sewn || !c.contains('dug') || !(c.contains('live') || c.contains('still'))) return;
    mo.disconnect();
    /* the name takes as long to be sewn (style.css, along) */
    setTimeout(begin, Math.max(sewn - performance.now(), 900));
  }
  mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  loaded();
  setTimeout(begin, 7000);
  addEventListener('scroll', function past() { if (window.pageYOffset > window.innerHeight * 0.2) { removeEventListener('scroll', past); begin(); } }, { passive: true });
})();

/* -------------------------------------------------------------- the cell */
/* It divides as the reader comes to it, knitted afresh at every step in
   the very stitches of the ground it lies in, by a hand of its own so that
   it waits on no strip. Its pairs lie crossed over the middle and are drawn
   apart, and the words between them are let in as they go. */

var hand = null, cell = null, shown = null, part = 0, aim = 0, dye = 0, moved = 0, last = 0, waits = 0;

function sow() {
  var P = plan(L), us = P.len + 2, vs = P.wid + 2, hx = P.wide ? us : vs, hy = (P.wide ? vs : us) / RHO, cy = P.cy / RHO;
  var x0 = Math.max(Math.floor(P.cx - hx), 0), y0 = Math.max(Math.floor((cy - hy) / 5) * 5, 0), box = [x0, y0, Math.min(Math.ceil(P.cx + hx), L.W) - x0, Math.ceil((cy + hy - y0) / 5) * 5];
  var cv = document.createElement('canvas'), m = { L: L, S: S, tile: wool ? null : Cloth.tile(S), suns: [Knit.sunny(0), Knit.sunny(1)], box: box }, w = stratum('now').querySelector('.words');
  cv.width = box[2] * S;
  cv.height = Math.round(box[3] * S * RHO);
  cv.style.cssText = 'left:' + (x0 * L.g.w).toFixed(3) + 'px;top:' + (L.top + y0 * L.g.h).toFixed(3) + 'px;width:' + (box[2] * L.g.w).toFixed(3) + 'px;height:' + (box[3] * L.g.h).toFixed(3) + 'px';
  cell = { cv: cv, P: P, box: box, y: P.cy / RHO * L.g.h, h: hy * L.g.h, words: w, half: P.wide ? w.offsetWidth / 2 : w.offsetHeight / 2, was: '' };
  waits = 0;
  if (hand && hand.end) hand.end();
  hand = null;
  if (hands.length) {
    try {
      var own = new Worker(HERE);
      own.postMessage(m);
      own.onmessage = function (ev) { answer(ev.data); };
      own.onerror = function () { if (cell && cell.cv === cv) { hand = here(m); waits = 0; pace(); } };
      hand = { ask: function (q) { own.postMessage(q); }, end: function () { own.terminate(); } };
    } catch (err) {}
  }
  hand = hand || here(m);
  pace();
}

/* the same hand on the page's own thread, where there is no other */
function here(m) {
  var k = mover();
  k.lay(m);
  return { ask: function (q) { setTimeout(function () { var r = k.at(q); r.id = q.id; answer(r); }, 0); } };
}

/* where the reader has it: 0 as it comes in at the foot of the window, 1
   once its middle is well up in it */
function pace() {
  if (!cell) return;
  var y = L.top - window.pageYOffset + cell.y, h = window.innerHeight;
  aim = reduced.matches ? 1 : Math.min(Math.max((h * 1.02 - y) / (h * 0.34), 0), 1);
  /* out of sight it is where it should be at once */
  if (reduced.matches || y - cell.h > h * 1.3 || y + cell.h < -h * 0.3) part = aim;
  if (!moved) { last = 0; moved = requestAnimationFrame(stir); }
}

function stir(now) {
  moved = 0;
  var dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016, to = dusk() ? 1 : 0;
  last = now;
  if (!cell.was) dye = to;
  if (!shown) part = aim;
  part += (aim - part) * (1 - Math.exp(-dt * 6));
  if (Math.abs(aim - part) < 0.003) part = aim;
  var step = dt * 1000 / Math.max(turn, 1);
  dye = to > dye ? Math.min(dye + step, to) : Math.max(dye - step, to);
  divide();
  if (part !== aim || dye !== to) moved = requestAnimationFrame(stir);
}

/* one asked for at a time; the px go back and forth with the asking */
function divide() {
  var c = cell, key = part.toFixed(3) + dye.toFixed(2), id;
  if (waits || c.was === key) return;
  waits = id = ++serial;
  var q = { id: id, t: part, dye: dye };
  asked[id] = function got(r) {
    if (waits !== id) return;
    if (r.col && wool && !wool.ready()) {
      if (wool.failed) return;
      asked[id] = got;
      setTimeout(function () { answer(r); }, 8);
      return;
    }
    waits = 0;
    c.was = key;
    print(c.cv, r, c.box[0], c.box[1], q.dye);
    if (shown !== c.cv) {
      if (shown) empty(shown);
      shown = c.cv;
      layer.appendChild(shown);
      reveal();
    }
    clear(c, r.clear, q.t);
    divide();
  };
  hand.ask(q);
}

/* the words show as far from the middle as it is clear of chromosomes, and
   whole once that is all of them. A mask, not a clip: what sews them must
   not think them out of sight */
function clear(c, far, t) {
  var z = L.g.w, a = (far + 1 - 4.5 * (1 - t)) * z, m = '';
  if (t < 1 && a < c.half + 2 * z) {
    a = Math.max(a, -2 * z);
    m = 'linear-gradient(' + (c.P.wide ? 90 : 180) + 'deg,transparent calc(50% - ' + (a + 2 * z).toFixed(1) + 'px),#000 calc(50% - ' + Math.max(a, 0).toFixed(1) + 'px),#000 calc(50% + ' + Math.max(a, 0).toFixed(1) + 'px),transparent calc(50% + ' + (a + 2 * z).toFixed(1) + 'px)) no-clip';
  }
  if (a <= -2 * z && m) m = 'linear-gradient(transparent,transparent) no-clip';
  if (c.words.style.mask !== m) c.words.style.mask = m;
}

/* ------------------------------------------------------------- the cues */

function ms(v) { var n = parseFloat(v) || 0; return /[^m]s\s*$/.test(v) ? n * 1000 : n; }

var late = 0;
function soon() {
  clearTimeout(late);
  late = setTimeout(function () { lay(false); }, 160);
}

addEventListener('scroll', function () { near(); follow(); pace(); wake(); if (wool && L) shine(window.innerHeight * 0.7, 0.2, 1); }, { passive: true });
addEventListener('resize', soon);
document.addEventListener('gaugechange', soon);
if ('ResizeObserver' in window) new ResizeObserver(soon).observe(host);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon, function () {});
if (reduced.addEventListener) reduced.addEventListener('change', function () { follow(); pace(); wake(); });
new MutationObserver(function () {
  turn = ms(getComputedStyle(root).getPropertyValue('--turn'));
  near();
  follow();
  pace();
  wake();
}).observe(root, { attributes: true, attributeFilter: ['data-look'] });

loomed();
hire();
relief = null;
function fetchCloth() {
  var im = new Image(), left = 2;
  function come() {
    if (--left) return;
    relief = im;
    Cloth.due = false;
    try {
      lay(true);
    } catch (err) {
      shallow();
      throw err;
    }
  }
  im.crossOrigin = 'anonymous';
  im.onload = whose.onload = come;
  /* no wool, no cloth: the page as it is without any of this */
  im.onerror = whose.onerror = function () { Cloth.due = false; shallow(); };
  im.src = 'stills/wool.webp?v=20261231a';
  whose.src = WHOSE;
}
fetchCloth();

})();
