/* 0mattias.github.io · the cloth
   The paper the page is written on is knitted too: the loom (knit.js)
   knits one tile of it in the paper's own colour, under each look's own
   light, with the light and the eye at rest, and the stylesheet lays it
   over the whole page from its corner, so its stitches fall where the
   hero's do. The hero knits the cloth below its picture in that same
   yarn at rest, so the picture runs on into the paper without a seam.

   The stylesheet lays tiles knitted ahead of time at the widest gauge
   (stills/paper-*.webp) until these come, and for good where no script
   runs. Here they are knitted again at the gauge and the pixels of this
   screen, and again whenever either changes, and handed to the
   stylesheet as --cloth-day and --cloth-dusk; the page is then marked
   clothed, and lifts the veil it lays over its paper until the picture
   comes into focus. The context they are knitted on is given back as
   soon as they are made.

   When the look turns, the paper turns with it. The hero knits its cloth
   in the paper's colour as it is at that moment, and wool in a middle
   shade shows its stitches far more than cream or plum do, so a page
   that only faded the one look's cloth into the other's would lie flat
   and grey beside the hero halfway. The way from one look to the other
   is knitted too, in rungs, each in the colour the stylesheet's paper
   passes through and under the light between the looks, and on a turn
   the page lays the two rungs either side of its paper's colour now,
   the upper one let through by how far the colour has gone between
   them. The paper's colour is read from the stylesheet, as the hero
   reads it, so the cloth beyond the hero and the cloth the hero knits
   itself turn together.

   The page ends as the hero's picture does, in a sweater's band: the
   hem, the last rows of the page, is knitted on a canvas of its own in
   the paper's yarn, at rest as the tiles are and given their tile, so
   its edges cannot be found, with the band worked into it in the yarns
   the stylesheet gives the hero's (--yarn-a, --yarn-b), its snowflakes
   in the hero's columns. It is knitted again whenever it moves on the
   page or the gauge or the screen changes, and on every frame of a turn
   while it is in sight. It lies under the veil, as the paper does.

   The pictures beside the entries (.motif) are knitted ahead of time and
   laid by the stylesheet; here each is only set down on the page's
   lattice, by half a stitch at most each way, wherever layout has put
   it, and the hem's stand-in band with them. That needs no loom. */

(function () {
'use strict';

var root = document.documentElement;
var Knit = window.Knit;
function clothed() {
  root.classList.add('clothed');
}
if (!Knit || !Knit.pass || !Knit.fit || !Knit.gauge) {
  clothed();
  return;
}

/* ------------------------------------------------------- on the lattice */

var motifs = Array.prototype.map.call(document.querySelectorAll('.motif'), function (el) {
  return { el: el, x: 0, y: 0, to: null };
});

function near(v, step) {
  return Math.round(v / step) * step - v;
}

/* read first and written after, so the page is laid out once */
function settle() {
  var g = Knit.gauge(), sx = window.pageXOffset || 0, sy = window.pageYOffset || 0;
  var band = document.querySelector('.hem'), b = band && band.getBoundingClientRect();
  motifs.forEach(function (m) {
    var r = m.el.getBoundingClientRect();
    m.to = r.width > 0 ? [near(r.left + sx - m.x, g.w), near(r.top + sy - m.y, g.h)] : [m.x, m.y];
  });
  motifs.forEach(function (m) {
    if (Math.abs(m.to[0] - m.x) < 0.01 && Math.abs(m.to[1] - m.y) < 0.01) return;
    m.x = m.to[0];
    m.y = m.to[1];
    m.el.style.left = m.x.toFixed(3) + 'px';
    m.el.style.top = m.y.toFixed(3) + 'px';
  });
  /* the rows the loom gives the hem's band: sixteen, up from the last the
     hem holds whole */
  if (b && b.height > 0) {
    var top = b.top + sy, last = Math.floor((top + b.height) / g.h - 0.38) - 1;
    band.style.setProperty('--down', ((last - 15) * g.h - top).toFixed(3) + 'px');
  }
}

settle();
addEventListener('resize', settle);
addEventListener('load', settle);
document.addEventListener('gaugechange', settle);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle, function () {});
if ('ResizeObserver' in window) new ResizeObserver(settle).observe(document.body);

var TILE = [24, 30];
var PAPER = { day: [0xf6, 0xf3, 0xec], dusk: [0x23, 0x1e, 0x22] };
/* the rungs from day (0) to dusk (1), both looks among them. Cream wool
   darkening shows its stitches fastest, so they stand closest at the
   day end: measured against the knit itself at 33 points of the way,
   these seven, crossfaded, come within three levels of it everywhere,
   where the two looks alone were 29 out halfway to grey. The ends are
   knitted first, then the rest, the widest gaps first */
var AT = [0, 1 / 16, 1 / 8, 1 / 4, 3 / 8, 1 / 2, 1];
var RUNGS = AT.length;
var ORDER = [0, 6, 3, 5, 1, 2, 4];

function rung(r) {
  var f = AT[r], a = PAPER.day, b = PAPER.dusk;
  return {
    flat: [0, 1, 2].map(function (i) { return (a[i] + (b[i] - a[i]) * f) / 255; }),
    look: [1 - f, f, 0]
  };
}

/* ------------------------------------------------------------ knitting */

/* the rungs knitted at the gauge last made, as data: URLs; their images
   are kept, decoded, so that a turn finds them ready */
var ladder = null, kept = [];
var made = '', busy = false, again = false;

function encode(cv) {
  var url = '';
  try { url = cv.toDataURL('image/webp', 0.92); } catch (err) {}
  if (!/^data:image\/webp/.test(url)) {
    try { url = cv.toDataURL('image/jpeg', 0.95); } catch (err) { url = ''; }
  }
  return /^data:image\/(webp|jpeg)/.test(url) ? url : '';
}

function keep(url) {
  var im = new Image();
  im.src = url;
  if (im.decode) im.decode().catch(function () {});
  kept.push(im);
}

function knit() {
  if (busy) {
    again = true;
    return;
  }
  var g = Knit.gauge(), w = TILE[0] * g.w, h = TILE[1] * g.h, size = Knit.fit(w, h);
  var key = [g.w, g.h, size[0], size[1]].join();
  if (key === made) return;
  var cv = document.createElement('canvas'), gl = null;
  cv.width = size[0];
  cv.height = size[1];
  try {
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  } catch (err) {
    gl = null;
  }
  var k = gl ? Knit.pass(gl) : null;
  if (!k) {
    clothed();
    return;
  }
  busy = true;
  var rungs = [], next = 0;
  function end() {
    k.free();
    var x = !gl.isContextLost() && gl.getExtension('WEBGL_lose_context');
    if (x) x.loseContext();
    busy = false;
    clothed();
    if (again) {
      again = false;
      /* a ladder left part made is made again whole */
      if (next < ORDER.length) made = '';
      knit();
    }
  }
  function one(r) {
    var p = rung(r);
    if (!k.draw({ flat: p.flat, look: p.look, tile: TILE, still: true, cssW: w, cssH: h })) return false;
    rungs[r] = encode(cv);
    return !!rungs[r];
  }
  function lost() {
    return k.failed || gl.isContextLost();
  }
  /* then the rungs between, one at a time, where a turn can use them as
     soon as they are made: once the picture is up, never while the page
     turns, and not at all should another gauge be asked for meanwhile */
  function between() {
    if (lost() || again) return end();
    var c = root.classList;
    if (c.contains('turning') || !(c.contains('live') || c.contains('still') || !document.querySelector('.letterhead'))) {
      setTimeout(between, 300);
      return;
    }
    if (!one(ORDER[next])) return end();
    keep(rungs[ORDER[next]]);
    next++;
    if (next < ORDER.length) setTimeout(between, 50);
    else end();
  }
  (function poll() {
    if (lost()) return end();
    if (!k.ready()) {
      requestAnimationFrame(poll);
      return;
    }
    /* the two looks at once, and the page dressed in them */
    if (!one(ORDER[0]) || !one(ORDER[1])) return end();
    next = 2;
    made = key;
    kept = [];
    ladder = rungs;
    keep(rungs[0]);
    keep(rungs[RUNGS - 1]);
    root.style.setProperty('--cloth-day', 'url(' + rungs[0] + ')');
    root.style.setProperty('--cloth-dusk', 'url(' + rungs[RUNGS - 1] + ')');
    clothed();
    between();
  })();
}

var waiting = 0;
function soon() {
  clearTimeout(waiting);
  waiting = setTimeout(knit, 180);
}

addEventListener('resize', soon);

/* the stitch itself has changed with no word from the window (the
   stylesheet came in after this had begun, say): the tiles and the hem
   knitted at the old one are knitted again */
document.addEventListener('gaugechange', function () {
  soon();
  hem();
});

/* the zoom, or a screen of another density, without a resize */
(function dense() {
  var mq = matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)'), once = function () {
    if (mq.removeEventListener) mq.removeEventListener('change', once);
    else if (mq.removeListener) mq.removeListener(once);
    soon();
    hem();
    dense();
  };
  if (mq.addEventListener) mq.addEventListener('change', once);
  else if (mq.addListener) mq.addListener(once);
})();

/* ------------------------------------------------------------- turning */
/* Two layers over the page's own cloth while the paper turns: the rung
   at or below the paper's colour now, and over it the rung above, let
   through by how far the colour has gone from the one to the other.
   Each new picture a layer takes has it painted again, page wide, so
   when the colour passes a rung the layer that showed it goes under and
   keeps it, and only the other takes a new one. Where no rungs were
   knitted, the old look's cloth alone is laid over the new one's, let
   go of as the colour leaves the old look. */

var layers = null, raf = 0;

/* first in the page, so that they lie under the hem */
function layer() {
  var el = document.createElement('div');
  el.className = 'cloth';
  el.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(el, document.body.firstChild);
  return { el: el, url: null };
}

/* a layer showing url (the stylesheet's own cloth for ''), under or over
   the other, let through by alpha */
function lay(l, url, over, alpha) {
  if (l.url !== url) {
    l.url = url;
    l.el.style.backgroundImage = url ? 'url(' + url + ')' : '';
  }
  l.el.style.zIndex = over ? '-1' : '-2';
  l.el.style.opacity = alpha.toFixed(4);
  l.el.style.visibility = alpha > 0.002 ? 'visible' : 'hidden';
}

/* the rungs lo and hi laid, the upper let through by t, with as few new
   pictures as the layers allow */
function rungs(lo, hi, t) {
  var a = layers[0], b = layers[1];
  if (b.url === ladder[lo] || a.url === ladder[hi]) {
    a = layers[1];
    b = layers[0];
  }
  lay(a, ladder[lo], false, 1);
  lay(b, ladder[hi], true, t);
}

/* a colour the stylesheet gives the root (the paper's, if not named),
   0..255 */
function colour(name) {
  var s = '';
  try { s = getComputedStyle(root).getPropertyValue(name || '--paper').trim(); } catch (err) {}
  var m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  if (m) return [+m[1], +m[2], +m[3]];
  m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) {
    var n = parseInt(m[1], 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  return null;
}

/* how far the paper's colour is on its way from day's (0) to dusk's (1) */
function along() {
  var a = PAPER.day, b = PAPER.dusk, c = colour();
  if (!c) return null;
  var d = 0, l = 0;
  for (var i = 0; i < 3; i++) {
    d += (c[i] - a[i]) * (b[i] - a[i]);
    l += (b[i] - a[i]) * (b[i] - a[i]);
  }
  return Math.max(0, Math.min(1, d / l));
}

function frame() {
  raf = 0;
  if (!layers) layers = [layer(), layer()];
  var f = along(), end = root.getAttribute('data-look') === 'dusk' ? 1 : 0;
  var on = f !== null && Math.abs(f - end) > 0.002;
  if (!on) {
    lay(layers[0], layers[0].url, false, 0);
    lay(layers[1], layers[1].url, true, 0);
  } else if (ladder) {
    /* the knitted rungs either side of the colour, and how far between */
    var lo = 0, hi = RUNGS - 1;
    for (var r = 1; r < RUNGS - 1; r++) {
      if (!ladder[r]) continue;
      if (AT[r] <= f) lo = r;
      else if (r < hi) hi = r;
    }
    rungs(lo, hi, Math.max(0, Math.min(1, (f - AT[lo]) / (AT[hi] - AT[lo]))));
  } else {
    /* the stylesheet's own cloth: the old look's, over the new one's */
    lay(layers[0], '', false, 0);
    lay(layers[1], '', true, Math.abs(f - end));
  }
  if (seen) hem();
  if (on || root.classList.contains('turning')) raf = requestAnimationFrame(frame);
}

/* the first rungs go down at once, before the page can paint its new
   look's cloth bare */
new MutationObserver(function () {
  if (!document.body) return;
  cancelAnimationFrame(raf);
  frame();
}).observe(root, { attributes: true, attributeFilter: ['data-look'] });

/* ----------------------------------------------------------------- hem */

var foot = document.querySelector('.hem'), cv = null, gl2 = null, loom = null;
var drawn = '', seen = true, nudge = 0;
var YARNS = [[0xa3, 0x26, 0x2c], [0x2c, 0x5a, 0x39]];

function rgb(c) {
  return [c[0] / 255, c[1] / 255, c[2] / 255];
}

/* the hem laid on a whole CSS px of the page, as the thread lays its
   words (sew.js): there a canvas lies on the screen's own px and meets the
   tile laid round it stitch for stitch. Its box, or null */
function lie() {
  var box = foot.getBoundingClientRect();
  if (!(box.width > 0 && box.height > 0)) return null;
  var top = box.top + (window.pageYOffset || 0) - nudge, want = Math.round(top) - top;
  if (Math.abs(want - nudge) > 0.004) {
    nudge = want;
    foot.style.top = Math.abs(nudge) > 0.004 ? nudge + 'px' : '';
  }
  var y = Math.round(top), w = Math.round(box.width), h = Math.floor(box.height + 1e-3);
  return h > 0 && w > 0 ? { y: y, w: w, h: h } : null;
}

function hem() {
  if (!foot || !loom || loom.failed || !loom.ready() || gl2.isContextLost()) return;
  var at = lie();
  if (!at) return;
  var f = along();
  if (f === null) f = root.getAttribute('data-look') === 'dusk' ? 1 : 0;
  var paper = colour() || PAPER.day, a = colour('--yarn-a') || YARNS[0], b = colour('--yarn-b') || YARNS[1];
  var g = Knit.gauge(), size = Knit.fit(at.w, at.h);
  var key = [at.y, at.w, at.h, size[0], size[1], g.w, g.h, paper, a, b, f.toFixed(4)].join();
  if (key === drawn) return;
  cv.style.width = at.w + 'px';
  cv.style.height = at.h + 'px';
  if (cv.width !== size[0] || cv.height !== size[1]) {
    cv.width = size[0];
    cv.height = size[1];
  }
  var flat = rgb(paper);
  var ok = loom.draw({
    flat: flat, ground: flat, sides: 'b', still: true, tile: TILE, look: [1 - f, f, 0],
    x: 0, y: at.y, cssW: at.w, cssH: at.h,
    sweater: { yarns: [rgb(a), rgb(b)], mid: at.w / 2 }
  });
  drawn = ok ? key : '';
  foot.classList.toggle('made', ok);
}

function warp() {
  drawn = '';
  try {
    gl2 = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  } catch (err) {
    gl2 = null;
  }
  loom = gl2 ? Knit.pass(gl2) : null;
  if (!loom) return;
  var mine = loom;
  (function poll() {
    if (loom !== mine || mine.failed || gl2.isContextLost()) return;
    if (!mine.ready()) {
      requestAnimationFrame(poll);
      return;
    }
    hem();
  })();
}

if (foot) {
  cv = document.createElement('canvas');
  foot.appendChild(cv);
  cv.addEventListener('webglcontextlost', function (ev) {
    ev.preventDefault();
    loom = null;
    drawn = '';
    foot.classList.remove('made');
  }, false);
  cv.addEventListener('webglcontextrestored', warp, false);
  warp();
  addEventListener('resize', hem);
  if ('ResizeObserver' in window) new ResizeObserver(function () { hem(); }).observe(document.body);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      seen = es[es.length - 1].isIntersecting;
      if (seen) hem();
    }, { rootMargin: '200px 0px' }).observe(foot);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hem, function () {});
  addEventListener('load', hem);
}

knit();

})();
