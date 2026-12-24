/* 0mattias.github.io · the ground
   What lies under the meadow, knitted all the way down, in one cloth with
   it: the grass at the picture's foot, rooted in the soil under
   the turf, where a cell the roots hold is in anaphase, its chromosomes
   drawn apart as the reader comes; beds of clay that part
   round what they remember; a cave over lava, and a way through it; cold
   rock; and, out at the other side of the world, the end of the night over
   the mountain the page began under. The words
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
/* how far outside the cell's wall a place is, near enough, less than none
   within; and which way is out */
function wall(p, x, Y) {
  function F(x, Y) {
    var u = p.wide ? x - p.cx : Y - p.cy, v = p.wide ? Y - p.cy : x - p.cx, q = u / (p.len * 0.27);
    /* it has begun to draw in round its middle; no wall is quite even */
    var w = p.wid * (1 - p.nip * Math.exp(-q * q)) * (1 + 0.05 * (noise(u * 0.07 + 9.4, v > 0 ? 3 : 8, 92) - 0.5));
    return Math.pow(Math.pow(Math.abs(u) / p.len, 2.5) + Math.pow(Math.abs(v) / w, 2.5), 0.4);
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
function dig(L) {
  var W = L.W, H = L.H;
  var wide = L.wide, T = new Tubes(W, L.memory[0] + 24), i, k, side;
  var P = plan(L), seen = P.wide ? [P.len + 24, P.wid + 24] : [P.wid + 24, P.len + 24];
  function by(x, Y) { return Math.abs(x - P.cx) < seen[0] && Math.abs(Y - P.cy) < seen[1] ? wall(P, x, Y) : null; }
  /* roots from the turf, which feel their way round the cell; those that
     come to its wall run along it, and are its wall */
  /* where the ground comes up to, which is not quite level */
  function brow(x) { return L.first + 7 * (fbm(x * 0.045, 3, 3, 77) - 0.5); }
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
  var skyY = L.sky[0] * RHO, endY = L.H * RHO;
  /* Out at the other side it is the end of the night, over the mountain the
     page began under: how high the land stands at x, over the page's foot */
  var hornX = W * (wide ? 0.815 : 0.74), hornH = wide ? 23 : 17;
  var DAWN = ['#0b1024', '#1b2350', '#4a3f74', '#a8656f', '#e59d74', '#f6cf9a'].map(hex), FAR = hex('#1c2140'), NIGH = hex('#0a0d1a'), RIM = hex('#f0a884');
  function land(x) {
    var u = (x - hornX) / hornH, side = Math.abs(u) / (u < 0 ? 0.92 : 0.74), horn = side < 1 ? hornH * Math.pow(1 - side, u < 0 ? 1.2 : 1.45) : 0;
    return 8 + 9 * (fbm(x * 0.028, 8, 3, 90) - 0.2) * (1 - 0.35 * ss(1.2, 0.4, side)) + horn + 2.6 * (fbm(x * 0.21, 9, 3, 91) - 0.5);
  }
  function morning(x, Y, c) {
    var up = endY - Y, t, i, h;
    if (up > 44) return c;
    /* the light behind the land, brightest beside the horn */
    t = ss(44, 7, up + 3.4 * (fbm(x * 0.022, Y * 0.13, 3, 92) - 0.5) + 6 * Math.min(Math.abs(x - hornX) / W, 0.7)) * 5;
    i = Math.min(Math.floor(t), 4);
    c = mix(c, mix(DAWN[i], DAWN[i + 1], t - i), ss(0, 1.6, t));
    h = land(x) - up;
    if (h > 0) {
      var g = fbm(x * 0.16 + up * 0.09, up * 0.13, 3, 93), s = land(x + 1) - land(x - 1), l = clamp(0.5 + 0.34 * s + 2.4 * (g - 0.5), 0, 1.5);
      c = mix(mul(FAR, 0.45 + 0.9 * l), NIGH, ss(3, 15, h));
      c = add(c, RIM, 0.5 * Math.exp(-h / 0.8) * (0.4 + 0.6 * clamp(l, 0, 1)));
    }
    /* and the meadow, dark yet */
    h = 3.4 + 2.2 * fbm(x * 0.05, 10, 3, 94) + 2.4 * Math.pow(hash(Math.floor(x), 1, 95), 3) - up;
    return h > 0 ? mix(NIGH, mul(NIGH, 0.35), ss(0, 4, h)) : c;
  }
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
    var band = (Y - (skyY + endY - 26) / 2) / (endY - 26 - skyY) - (x / W - 0.5) * (wide ? 0.55 : 0.3), mw = Math.exp(-band * band * 34) * f * (0.2 + 0.8 * thin), dust = fbm(x * 0.045, Y * 0.06, 5, 62);
    c = add(c, milk, mw * 0.95 * Math.pow(ss(0.3, 0.72, dust), 1.5));
    c = add(c, hex('#c98d8a'), mw * 0.4 * ss(0.42, 0.7, fbm(x * 0.03, Y * 0.05, 3, 63)));
    var s = hash(Math.floor(x), Math.floor(Y / RHO), 64), th = 0.996 - 0.022 * f - 0.05 * mw;
    var day = ss(46, 24, endY - Y);
    if (s > th && q1 > 1 && q2 > 0.85 && s > day * 1.01) c = add(c, mix(hex('#ffffff'), hex('#ffd9a8'), hash(Math.floor(x), Math.floor(Y / RHO), 65)), 0.12 + 0.95 * Math.pow((s - th) / (1 - th), 2.2) * (1 - day));
    return morning(x, Y, c);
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

  /* The meadow's own grass, where it is rooted: tussocks, one row of them
     before another, each a fan of blades out of a dark foot with the light in
     their tips, so that every row stands out against the feet of the one
     behind; the first is short and hangs over the edge of the turf. Behind
     them all the ground goes on in a nap that thins away into the picture.
     Kept as what each stitch is: how light, how near, how much of the stitch,
     and which flower, if it is one */
  var FAR = { day: ['#33431f', '#4c5f2c', '#6d7d40', '#959c5b'].map(hex), dusk: ['#25281f', '#3f3e27', '#6a5a35', '#a0794c'].map(hex) };
  var NEAR = { day: ['#121c0b', '#2e431a', '#5c7530', '#aeb868'].map(hex), dusk: ['#0e1210', '#2a2f1f', '#635a2d', '#d79c57'].map(hex) };
  var BLOOM = { day: ['#e49bc8', '#fbf7ec', '#f2cb4c', '#8c8fe0'].map(hex), dusk: ['#c4738f', '#ecd2b8', '#e2a548', '#7f74b4'].map(hex) };
  /* lower where the picture is not tall */
  var tall = L.tall || 1, NAP = 46 * tall, gh = Math.ceil(L.first + 9), tone = new Float32Array(W * gh), nigh = new Float32Array(W * gh), much = new Float32Array(W * gh), bloom = new Uint8Array(W * gh);
  (function () {
    function put(x, y, t, z, a, b) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || x >= W || y < 0 || y >= gh) return;
      var k = y * W + x;
      bloom[k] = b || 0;
      tone[k] = t;
      nigh[k] = z;
      much[k] = Math.max(much[k], a);
    }
    var rows = [[18.5, 11.5, 7.5, 0], [11, 13.5, 8, 0.35], [4.5, 13, 8.5, 0.7], [-1, 8.5, 5.5, 1]], big = (wide ? 1.12 : 0.92) * tall;
    rows.forEach(function (r, j) {
      var n = Math.ceil((W + 20) / r[2]), i, x, y;
      /* what they stand in, closed under them */
      for (x = 0; x < W; x++) {
        var foot = brow(x + 0.5) - r[0] * big, rise = r[1] * big * (0.16 + 0.34 * noise(x * 0.16, j * 7, 79));
        for (y = Math.floor(foot - rise); y < Math.min(foot + (j < 3 ? 9 : 0.5 + 6.5 * Math.pow(noise(x * 0.55, 9, 80), 1.6)), gh); y++) put(x, y, 0.05 + (0.06 + 0.3 * noise(x * 0.9, y * 0.3, 81 + j)) * ss(foot + 2, foot - rise, y) + (j > 2 && y > foot ? 0.2 * noise(x * 0.9, y * 0.4, 95) : 0), r[3], 1);
      }
      for (i = 0; i < n; i++) {
        var cx = (i + 0.2 + 0.6 * hash(i, j, 78)) * r[2] - 10, size = r[1] * big * (0.62 + 0.62 * hash(i, j, 82)), y0 = brow(cx) - r[0] * big + 1, m = 7 + Math.floor(5 * hash(i, j, 83)), q;
        for (q = 0; q < m; q++) {
          /* the outer blades first, and lower; the middle ones over them */
          var side = q % 2 ? 1 : -1, out = side * (1 - q / m) * (0.75 + 0.5 * hash(i * 31 + q, j, 84)), h = size * (1 - 0.42 * Math.abs(out)) * (0.72 + 0.42 * hash(i * 31 + q, j, 85)), X = cx + out * 1.6, lum = 0.5 + 0.55 * hash(i * 31 + q, j, 86) - 0.14 * out;
          for (var s = 0; s < h; s++) {
            var u = s / h;
            put(X, y0 - s, clamp((0.14 + 0.5 * u + 0.4 * u * u * u) * lum, 0, 1), r[3], 1);
            if (u < 0.4) put(X + side, y0 - s, (0.06 + 0.4 * u) * lum, r[3], 1);
            X += out * (0.22 + 0.85 * u * u);
          }
          /* a flower over some of them */
          if (j && j < 3 && q === m - 1 && hash(i, j, 87) > 0.5 || !j && q > m - 3 && hash(i * 5 + q, j, 87) > 0.72) {
            var kind = 1 + Math.floor(hash(Math.floor(cx / 23), 5, 88) * 2.4 + hash(i, j, 89) * 1.6), f = y0 - h;
            put(X, f, 1, r[3], 1, kind);
            if (j) { put(X + 1, f, 0.72, r[3], 1, kind); put(X, f - 1, 0.95, r[3], 1, kind); if (hash(i, j, 90) > 0.4) put(X - 1, f, 0.95, r[3], 1, kind); put(X, f + 1, 0.55, r[3], 1, kind); }
          }
        }
      }
    });
    /* flowers further off, a stitch each */
    for (var i = 0; i < W * 0.3; i++) {
      var x = Math.floor(hash(i, 1, 91) * W), y = Math.floor(brow(x) - (27 + 17 * hash(i, 2, 91)) * tall), k = y * W + x;
      if (y > 0 && !much[k]) put(x, y, 0.9, -1, 0.85 - 0.02 * ((brow(x) - y) / tall - 24), 1 + Math.floor(hash(i, 3, 91) * 3.99));
    }
  })();
  /* what stands over the ground at a stitch, and how much of it: four
     numbers, or nothing */
  function sward(x, y, dusk) {
    if (y >= gh) return null;
    var up = brow(x + 0.5) - y, k = y * W + x, A = dusk ? FAR.dusk : FAR.day, B = dusk ? NEAR.dusk : NEAR.day, a = much[k], t = tone[k], z = nigh[k], c;
    if (a && bloom[k]) { c = mul((dusk ? BLOOM.dusk : BLOOM.day)[bloom[k] - 1], (0.35 + 0.65 * t) * (dusk ? 0.8 : 1)); return [c[0], c[1], c[2], a]; }
    if (!a) {
      /* the nap: streaks that lean with the lie of it, and long lights */
      if (up <= 0 || up > NAP) return null;
      a = ss(NAP, 24 * tall, up + 9 * (noise(x * 0.11, y * 0.16, 92) - 0.5)) * (dusk ? 0.94 : 0.62);
      if (a < 0.03) return null;
      t = clamp(0.3 + 0.5 * (fbm(x * 0.07, y * 0.13, 3, 93) - 0.5) * 2 + 0.55 * (noise(x * 0.85, y * 0.22, 94) - 0.5), 0.02, 0.98);
      z = 0;
    }
    t = clamp(t, 0, 1) * 2.999;
    var i = Math.floor(t);
    c = mix(mix(A[i], A[i + 1], t - i), mix(B[i], B[i + 1], t - i), Math.max(z, 0));
    return [c[0], c[1], c[2], a];
  }

  /* rows y0 to y1 (y1 left out) in a look's light, four bytes a stitch: the
     afternoon's is lower and redder, and leaves the cave its own fire. Over
     the brow of the ground there is only the grass, and between its blades
     the picture is seen */
  function rows(y0, y1, dusk) {
    var out = new Uint8ClampedArray(W * (y1 - y0) * 4), c, k = 0;
    evening = dusk;
    for (var y = y0; y < y1; y++) for (var x = 0; x < W; x++, k += 4) {
      if (y < 0 || y >= H) continue;
      var up = y < gh ? brow(x + 0.5) - y : 0, g = y < gh ? sward(x, y, dusk) : null;
      if (up > 0 && !g) continue;
      if (up > 0) c = g;
      else {
        c = lin(x, y);
        if (dusk) {
          var Y = (y + 0.5) * RHO, fire = ss(L.cave[0] * RHO - 4, L.cave[0] * RHO + 10, Y) * (1 - ss(L.rock[0] * RHO - 6, L.rock[0] * RHO + 6, Y));
          var f = ss(L.sky[0] * RHO - 30, L.sky[0] * RHO + 10, Y), dim = 1 - (1 - fire) * (1 - 0.7 * f) * 0.46;
          c = [c[0] * dim, c[1] * dim * (0.86 + 0.14 * f), c[2] * dim * (1 + 0.16 * (1 - fire))];
        }
        /* the roots of the blades lie over the first of the soil */
        if (g) c = mix(c, g, g[3]);
      }
      for (var i = 0; i < 3; i++) out[k + i] = 255 * Math.pow(clamp(c[i], 0, 1), 1 / 2.2);
      out[k + 3] = up > 0 ? 255 * g[3] : 255;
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

/* A strip of rows y0 to y1 as px. col is their colours with two rows more
   above and below; grey the relief, S px to a stitch, which is laid on
   as 'overlay' lays it: what is dark is multiplied, what is light screened.
   It begins at the stitch x0. Given out, which holds what was knitted of
   the colours in had, it works only the stitches that differ */
var LAID = null;
function knit(col, W, n, y0, cloth, grey, x0, out, had) {
  var S = cloth.S, tw = cloth.w, pw = W * S, ph = Math.round(n * S * RHO), i, x, v, g;
  if (!LAID) for (LAID = new Uint8ClampedArray(65536), v = 0; v < 256; v++) for (g = 0; g < 256; g++) LAID[v << 8 | g] = v < 128 ? 2 * v * g / 255 : 255 - 2 * (255 - v) * (255 - g) / 255;
  if (!out || out.length !== pw * ph * 4) { out = new Uint8ClampedArray(pw * ph * 4); had = null; }
  x0 = x0 || 0;
  var from = Math.round(y0 * S * RHO), own = cloth.own, dir = cloth.dir, st = W * 4, px = new Uint32Array(out.buffer), c4 = new Uint32Array(col.buffer), h4 = had && new Uint32Array(had.buffer);
  for (var r = 2; r < n + 2; r++) {
    /* the px whose middles lie in the row */
    var a0 = Math.ceil((r - 2 + y0) * S * RHO - 0.5) - from, a1 = Math.min(Math.ceil((r - 1 + y0) * S * RHO - 0.5) - from, ph);
    for (x = 0; x < W; x++) {
      var s = r * W + x, me = s * 4, any = 0, same = !!had;
      for (i = -2; i < 3; i++) { v = c4[s + i * W]; any |= v; if (same && v !== h4[s + i * W]) same = false; }
      if (same || !any && !had) continue;
      var R = col[me], G = col[me + 1], B = col[me + 2], A = col[me + 3];
      for (var py = Math.max(a0, 0); py < a1; py++) {
        var k = (from + py) % tw * tw + (x0 + x) % 24 * S, o = py * pw + x * S;
        for (i = 0; i < S; i++, o++, k++) {
          var f = own[k], R1 = R, G1 = G, B1 = B, A1 = A;
          if (f < 255) {
            var q = me + dir[k] * st, e = 255 - f, a = col[q + 3];
            /* beside a clear stitch the yarn is the other's */
            if (a) {
              if (!A) { R1 = col[q]; G1 = col[q + 1]; B1 = col[q + 2]; }
              else { R1 = (R * f + col[q] * e) / 255 + 0.5 | 0; G1 = (G * f + col[q + 1] * e) / 255 + 0.5 | 0; B1 = (B * f + col[q + 2] * e) / 255 + 0.5 | 0; }
            }
            A1 = (A * f + a * e) / 255 + 0.5 | 0;
          }
          g = grey[k];
          px[o] = A1 ? A1 << 24 | LAID[B1 << 8 | g] << 16 | LAID[G1 << 8 | g] << 8 | LAID[R1 << 8 | g] : 0;
        }
      }
    }
  }
  return { px: out, w: pw, h: ph };
}

/* What moves is knitted afresh each time, in the same stitches: the cell,
   over the rows and stitches box says ([x0, y0, w, h]) */
function mover() {
  var P = null, box = null, patch = null, col = null, had = null, cloth = null, grey = null;
  return {
    lay: function (m) {
      P = plan(m.L);
      box = m.box;
      patch = new Patch(box[0], box[1] - 2, box[2], box[3] + 4);
      col = new Uint8ClampedArray(patch.w * patch.h * 4);
      had = new Uint8ClampedArray(col.length);
      cloth = weave(m.S);
      grey = m.grey;
    },
    at: function (m) {
      var clear = anaphase(P, m.t, patch), r, was = had;
      r = knit(bytes(patch, m.dye, col), box[2], box[3], box[1], cloth, grey, box[0], m.px, had);
      had = col;
      col = was;
      r.clear = clear;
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
    var body = clamp((r * 1.02 - e) * D + 0.5, 0, 1), over = z + top;
    /* what stands higher than it there hides it: a leg of the cloth, or the
       needle's eye */
    body *= ss(-0.35, 0.35, over - this.z[k]);
    if (body <= 0.003) continue;
    /* fibres, along the ply and not quite with it */
    var fib = Math.sin(across * 7.5 + this.s[k] * 0.9 + which * 2) * 0.5 + Math.sin(across * 15 - this.s[k] * 1.7 + which) * 0.35;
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
   the needle has, at the height it is given; up leaves the other so */
function rise1(t) { return t >= 1 ? 1 : t <= 0 ? 0 : Math.sin(t * 1.5708); }
function lie1(at, a, b, r, g, free, up) {
  var p = [], n = Math.max(Math.ceil((b - a) / 2.2), 2), high = 0.36 * g.w + 0.5 * r, low = -0.3 * g.w, end = Math.min(5.5, (b - a) * 0.4), i;
  for (i = 0; i <= n; i++) {
    var s = a + (b - a) * i / n, q = at(s), u = i / n;
    var z = low + (high - low) * (up ? 1 : rise1((s - a) / end)) * (free === undefined ? rise1((b - s) / end) : 1);
    if (free !== undefined) z = mix1(z, free, ss(0.4, 1, u));
    /* a float stands highest in its middle, and is thinnest where it is pulled in */
    z += r * 0.3 * 4 * u * (1 - u);
    p.push({ x: q[0], y: q[1], s: s, z: z, r: r * (0.62 + 0.38 * (up ? 1 : rise1((s - a) / 5)) * (free === undefined ? rise1((b - s) / 5) : 1)) });
  }
  return p;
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
    hill: function () { return cloth.hill.slice(); },
    strip: function (m) { return knit(ground.rows(m.y0 - 2, m.y1 + 2, m.dusk), W, m.y1 - m.y0, m.y0, cloth, grey); }
  };
}

if (typeof document === 'undefined') {
  if (typeof module !== 'undefined') {
    module.exports = { Bench: Bench, lie1: lie1, LONG: LONG, plan: plan, Patch: Patch, anaphase: anaphase, bytes: bytes, weave: weave, knit: knit, dig: dig, knitter: knitter, mover: mover, way: way };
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
    var r = m.t === undefined ? mine.strip(m) : mine.at(m);
    r.id = m.id;
    self.postMessage(r, [r.px.buffer]);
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
document.body.appendChild(layer);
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
   corner, which is by fives on the lattice and far enough up in the hero's
   foot to hold the grass; first is the row the ground comes up to there */
var GRASS = 46;
function survey() {
  var g = Knit.gauge(), sy = window.pageYOffset, sx = window.pageXOffset, box = host.getBoundingClientRect(), top = box.top + sy;
  var brow = Math.round(top / g.h) - 6, j0 = Math.floor((brow - GRASS) / 5) * 5, W = Math.ceil(root.clientWidth / g.w), l = { W: W, wide: W * g.w >= 700 && W > 84, mid: Math.floor(root.clientWidth / 2 / g.w), first: brow - j0, tall: Math.min(Math.max(brow * 0.36 / GRASS, 0.5), 1), eye: {} };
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
  var at = L.top;
  strips.forEach(function (s) {
    var a = at + s.top - y - h, b = y - (at + s.top + s.h), far = Math.max(a, b, 0);
    if (s.busy) busy++;
    if (far > 2.5 * h && s.cv && !s.busy) {
      empty(s.cv);
      s.cv = null;
      if (s.y0) s.el.style.background = s.plain;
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
    strips.forEach(function (t) { if (!t.cv && t.y0) t.el.style.background = t.plain; });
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
    /* the first is open to the picture, so it waits bare */
    if (y && !stale.length) t.el.style.background = t.plain;
    bolt.appendChild(t.el);
    strips.push(t);
  }
  near();
  spin();
  sow();
}

/* ------------------------------------------------------------ the thread */
/* Running stitches along one long curve, each worked out in the cloth it
   goes through (Bench). The needle goes along the curve ahead of them, over
   the cloth where a stitch will lie and under it between, so it is always
   woven through the next few; the thread comes after it by its eye, and the
   stitch it is making grows as it goes. Those that are done are kept on small
   canvases, a few to each, and only near the window; the one being made and
   the needle have one of their own that goes along with them. It has no loose
   end anywhere: it is the floss the name is sewn with, which ends in a tail
   (Knit.tail) and goes on as a yarn from where that goes into the cloth, and
   it runs from there through the eye of the needle. */

var yarn = null, stitches = [], groups = [], line = null, sFar = 0, where = 0, raf = 0;
var hill = null, bench = null, live = null, D = 2;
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

/* the name's tail, on the page: as it is sewn (sew.js), or as it would be */
function tail() {
  if (Knit.tailed) return { p: Knit.tailed, sewn: true };
  var n = foot();
  return n && Knit.tail ? { p: Knit.tail(n[0], n[1], n[2], root.clientWidth - n[0]), x: n[0], sewn: false } : null;
}

function course() {
  var gw = L.g.w, gh = L.g.h, W = root.clientWidth, off = L.top, m = L.wide ? Math.max(Math.min(W * 0.06, (L.W / 2 - plan(L).len) * gw * 0.5), 22) : 13, p = [];
  function Y(r) { return off + r * gh; }
  var c = L.eye.cell, e = L.eye.memory, mail = stratum('sky').querySelector('h3 a').getBoundingClientRect(), t = tail(), g0 = Y(L.first), n = null, d;
  var R = W - m, lx = m, soil = L.now, bed = L.memory, cv = L.cave;
  /* out of the name's tail and on the way that goes, over the valley, and
     down through the meadow */
  if (t) {
    n = t.p[t.p.length - 1];
    d = t.p[t.p.length - 4];
    d = [n[0] - d[0], n[1] - d[1]];
    c = Math.hypot(d[0], d[1]) || 1;
    d = [d[0] / c, d[1] / c];
    c = L.eye.cell;
    p.push(n);
  }
  if (t && L.wide) p.push([n[0] + d[0] * 44, n[1] + d[1] * 44], [n[0] + (Math.min(W * 0.885, R - 24) - n[0]) * 0.46, n[1] + (g0 - n[1]) * 0.36], [n[0] + (Math.min(W * 0.885, R - 24) - n[0]) * 0.8, n[1] + (g0 - n[1]) * 0.68], [Math.min(W * 0.885, R - 24), g0]);
  else if (t) p.push([Math.min(n[0] + d[0] * 26, R - 5), n[1] + d[1] * 26], [R - 5, n[1] + (g0 - n[1]) * 0.27], [R - W * 0.05, n[1] + (g0 - n[1]) * 0.62], [R - 3, g0]);
  else p.push([W * 0.8, Y(L.first + 4)]);
  p.push([R - m * 0.4, Y(soil[0] + (soil[1] - soil[0]) * 0.22)], [R, Y(c[1])], [R - m * 0.3, Y(c[1] + c[3] * 1.4)]);
  /* back across under the cell, and along the beds round the other way */
  var gap = (c[1] + c[3] * (L.wide ? 1.75 : 3) + bed[0]) / 2;
  gap = Math.min(Math.max(gap, c[1] + c[3] * 1.3), bed[0] - 3);
  p.push([W * 0.74, Y(gap)], [W * 0.5, Y(gap + 3)], [W * 0.26, Y(gap)], [lx + m * 0.4, Y(bed[0] + 10)], [lx, Y(e[1])], [lx + m * 0.2, Y(e[1] + e[3] * 1.5)]);
  /* through the cave */
  var path = way(dug(), L), i;
  p.push([lx * 0.9, Y((bed[1] + path[0][1]) / 2 - 6)]);
  for (i = L.wide ? 9 : 3; i < path.length - (L.wide ? 8 : 2); i += 4) p.push([Math.min(Math.max(path[i][0] * gw, lx * 0.8), W - lx * 0.8), Y(path[i][1] + (L.wide ? 2.4 : 1.2) * Math.sin(i * 0.33))]);
  /* past the lava and the certificates, then under the address */
  var by = mail.bottom + window.pageYOffset + (L.wide ? 20 : 12), y4 = Y(L.sky[0]);
  p.push([R, Y(L.rock[0] - 6)], [R, Y((L.rock[0] + L.rock[1]) / 2)], [R - m * 0.2, y4]);
  var left = mail.left + window.pageXOffset, wide = mail.width;
  var cy = Math.max(y4 + 10, by - (L.wide ? 210 : 190));
  p.push([W * 0.7, cy], [W * 0.42, cy - 8], [Math.max(left - wide * 0.12, m), cy + (by - cy) * 0.5], [Math.max(left - 14, 12), by - 10], [left + wide * 0.16, by + 3], [left + wide * 0.5, by + 3], [Math.min(left + wide * 0.86, W - 104), by + 3], [Math.min(left + wide + 18, W - 84), by + 3]);
  p = ease(through(p), L.wide ? 46 : 26, by - 60);
  if (!t) { p.from = 0; p.sewn = true; return p; }
  /* behind it the tail itself, along which it starts where none is sewn */
  d = t.p.map(function (q) { return [q[0], q[1]]; });
  c = d.concat(p.slice(1));
  c.tip = d.length - 1;
  c.sewn = t.sewn;
  for (c.from = 0; !t.sewn && c.from < c.tip - 2 && d[c.from][0] < t.x - 2;) c.from++;
  if (t.sewn) c.from = c.tip - 5;
  return c;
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
  line = { p: pts, s: len, top: top, all: len[len.length - 1], from: len[pts.from] };
  var k = Math.min(Math.max(L.g.w / 8, 0.8), 1.3), on = 32 * k, gap = 5 * k;
  line.k = k;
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
    /* with no tail sewn, the first is that tail */
    var long = !w && !pts.sewn ? len[pts.tip] - s : on * (0.97 + 0.06 * odd(w, 12.9898, 43758.5453)), skip = gap * (0.94 + 0.12 * odd(w, 78.233, 12543.123)), t = { from: s, end: s + long, next: s + long + skip, on: false, first: !w };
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
  /* the stitch being made and the needle */
  live = sheet(1, 1);
  live.className = 'live';
  live.was = '';
  yarn.appendChild(live);
  if (begun) yarn.classList.add('begun');
  document.body.insertBefore(yarn, layer.nextSibling);
  if (reduced.matches) where = line.all;
  where = Math.min(Math.max(where, line.from), line.all);
  goal = -1;
  held = 0;
  /* how high the cloth stands, from whoever knits it */
  var id = ++serial;
  hill = null;
  asked[id] = function (r) { if (r.id === id) { hill = { px: r.hill, S: S }; follow(); } };
  if (worker) worker.postMessage({ id: id, hill: true });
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

/* past its end the curve goes straight on */
function ahead(s) {
  var a = at(s);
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
  var p = lie1(at, t.from, t.end, line.fat, L.g, undefined, t.first), b = table(t.box), im = new ImageData(b.w, b.h);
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
  if (!hill) return true;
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
  var long = LONG * k, h = ahead(sNow), e = ahead(sNow + long), a = Math.atan2(e[1] - h[1], e[0] - h[0]), cs = Math.cos(a), sn = Math.sin(a);
  var key = [sNow, dusk()].join();
  if (live.was === key) return whole;
  live.was = key;
  /* what of it is under the cloth: the ways between the stitches to come */
  var holes = [], up = 0.36 * g.w + 1.2 * k, dip = up + 0.5 * g.w;
  for (i = Math.max(now - 1, 0); i < stitches.length; i++) {
    var x0 = (stitches[i].end - sNow) / k, x1 = (stitches[i].next - sNow) / k;
    if (x0 > LONG + 12) break;
    holes.push([(x0 + x1) / 2, (x1 - x0) / 2]);
  }
  if (!now) holes.push([(stitches[0].from - sNow) / k - 6, 6]);
  function lie(u) {
    var z = up;
    for (var q = 0; q < holes.length; q++) z -= dip * ss(holes[q][1] + 2.6, holes[q][1] * 0.5, Math.abs(u - holes[q][0]));
    return z;
  }
  /* the thread, up out of the cloth and over the rim of the eye, and down
     through it */
  var end = sNow + 3.4 * k, p = [];
  if (sNow < t.end && end - t.from > 2) {
    p = lie1(function (s) { return s < sNow ? at(s) : [h[0] + (s - sNow) * cs, h[1] + (s - sNow) * sn]; }, Math.min(t.from, end - 1), end, line.fat, g, up + 2 * k, t.first);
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

var then = 0, rate = 0;
function pull(now) {
  raf = 0;
  if (reduced.matches) {
    if (!draw()) raf = requestAnimationFrame(pull);
    return;
  }
  var dt = then ? Math.min((now - then) / 1000, 0.05) : 0.016;
  then = now;
  /* drawn after the reader as by a hand that starts softly and stops
     softly, and quicker the further behind it is */
  var w = 10, d = where - sFar, c = rate + w * d, x = Math.exp(-w * dt), most = Math.max(2400, Math.abs(d) * 4) * dt, step = (d + c * dt) * x - d;
  rate = (rate - w * c * dt) * x;
  if (Math.abs(step) > most) { step = Math.sign(step) * most; rate = step / dt; }
  where = Math.min(Math.max(where + step, line.from), line.all);
  if (Math.abs(sFar - where) < 0.15 && Math.abs(rate) < 4) { where = sFar; rate = 0; }
  if (!draw() || where !== sFar) raf = requestAnimationFrame(pull);
}

/* It waits for the name to be sewn and to come to rest, and is let go of
   then; at once where the reader is past it, and in any case after a time */
var begun = false;
function begin() {
  if (begun) return;
  begun = true;
  if (yarn) yarn.classList.add('begun');
  follow();
}
(function () {
  if (reduced.matches || !document.querySelector('.letterhead') || window.pageYOffset > window.innerHeight * 0.5) { begun = true; return; }
  function worded() { if (root.classList.contains('worded')) { mo.disconnect(); setTimeout(begin, 1100); } }
  var mo = new MutationObserver(worded);
  mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  worded();
  setTimeout(begin, 4500);
  addEventListener('scroll', function past() { if (window.pageYOffset > window.innerHeight * 0.2) { removeEventListener('scroll', past); begin(); } }, { passive: true });
})();

/* the name's tail has been sewn, or lies elsewhere */
document.addEventListener('tail', function () { if (line && relief) spin(); });


/* -------------------------------------------------------------- the cell */
/* It divides as the reader comes to it, knitted afresh at every step in
   the very stitches of the ground it lies in, by a hand of its own so that
   it waits on no strip. Its pairs lie crossed over the middle and are drawn
   apart, and the words between them are let in as they go. */

var hand = null, cell = null, shown = null, part = 0, aim = 0, dye = 0, moved = 0, last = 0, waits = 0;

function sow() {
  var P = plan(L), us = P.len + 2, vs = P.wid + 2, hx = P.wide ? us : vs, hy = (P.wide ? vs : us) / RHO, cy = P.cy / RHO;
  var x0 = Math.max(Math.floor(P.cx - hx), 0), y0 = Math.max(Math.floor((cy - hy) / 5) * 5, 0), box = [x0, y0, Math.min(Math.ceil(P.cx + hx), L.W) - x0, Math.ceil((cy + hy - y0) / 5) * 5];
  var cv = document.createElement('canvas'), m = { L: L, S: S, grey: grey(S), box: box }, w = stratum('now').querySelector('.words');
  cv.width = box[2] * S;
  cv.height = Math.round(box[3] * S * RHO);
  cv.style.cssText = 'left:' + (x0 * L.g.w).toFixed(3) + 'px;top:' + (L.top + y0 * L.g.h).toFixed(3) + 'px;width:' + (box[2] * L.g.w).toFixed(3) + 'px;height:' + (box[3] * L.g.h).toFixed(3) + 'px';
  cell = { cv: cv, P: P, y: P.cy / RHO * L.g.h, h: hy * L.g.h, words: w, half: P.wide ? w.offsetWidth / 2 : w.offsetHeight / 2, was: '' };
  waits = 0;
  if (hand && hand.end) hand.end();
  hand = null;
  if (worker) {
    try {
      var own = new Worker(HERE);
      own.postMessage(m);
      own.onmessage = function (ev) { answer(ev.data); };
      own.onerror = function () { if (cell && cell.cv === cv) { hand = here(m); waits = 0; pace(); } };
      hand = { ask: function (q) { own.postMessage(q, q.px ? [q.px.buffer] : []); }, end: function () { own.terminate(); } };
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
  var q = { id: id, t: part, dye: dye, px: c.px };
  asked[id] = function (r) {
    if (waits !== id) return;
    waits = 0;
    c.was = key;
    c.px = r.px;
    c.cv.getContext('2d').putImageData(new ImageData(r.px, r.w, r.h), 0, 0);
    if (shown !== c.cv) {
      if (shown) empty(shown);
      shown = c.cv;
      layer.appendChild(shown);
    }
    clear(c, r.clear, q.t);
    divide();
  };
  hand.ask(q);
  c.px = null;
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

addEventListener('scroll', function () { near(); follow(); pace(); }, { passive: true });
addEventListener('resize', soon);
document.addEventListener('gaugechange', soon);
if ('ResizeObserver' in window) new ResizeObserver(soon).observe(host);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon, function () {});
if (reduced.addEventListener) reduced.addEventListener('change', function () { follow(); pace(); });
new MutationObserver(function () {
  turn = ms(getComputedStyle(root).getPropertyValue('--turn'));
  near();
  follow();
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
