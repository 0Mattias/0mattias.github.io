/* 0mattias.github.io · the loom
   Everything on the page is knitted here. A renderer no longer puts its
   finished picture on its canvas: it draws it, much smaller than before,
   into a target the loom hands it, and the loom reads that picture one
   colour to a stitch and draws the fabric itself at the screen's full
   resolution. The fabric is stockinette in real yarn: a tile of it was laid
   fibre by fibre ahead of time and is lit here, where it lies (WOOL), padded
   over what the picture shows (RISE). Every yarn comes back, on average, the
   colour it was given, so the picture keeps its brightness.

   One lattice runs through the whole page. A stitch is a cell of --kw by
   --kh CSS px counted from the page's top-left corner, stitch (i, j)
   covering [i kw, (i + 1) kw) by [j kh, (j + 1) kh), and what is a
   stitch's own (its shade, the turn of its plies) is hashed from (i, j)
   in integers. So two canvases that are told where they lie on the page
   knit the same stitch the same way, and their fabrics meet without a
   seam.

   window.Knit:

   Knit.gauge()               { w, h }: the stitch in CSS px, from --kw
                              and --kh on the root, whatever lengths they
                              are. Where the stylesheet gives none: 7 px
                              wide under 725 px of window, 8 from there,
                              9 from 975, 10 from 1225, 11 from 1475, 13
                              from 1725, 14 from 1975, and four fifths as
                              high. A stylesheet should
                              give those steps too: only a stitch that is
                              a whole number of CSS px lets a tile fall on
                              whole device px (see the tile, below).
                              Read again whenever it may have changed (a
                              stylesheet that comes in late included);
                              when it has, the document is sent a
                              'gaugechange' event, its detail { w, h }.
   Knit.length(name)          a length the stylesheet gives the root in a
                              custom property ('--fade'), in CSS px; 0
                              where it gives none. Measured once, and
                              again whenever the gauge is.
   Knit.fit(cssW, cssH, q)    [w, h]: the backing store a canvas of that
                              CSS size should have under the fabric: the
                              screen's pixels up to two per CSS px, times
                              q (0..1, the caller's governor), each side
                              to the nearest whole px, odd or even, so
                              that the browser has nothing to resample;
                              4.4 million px at most, and then both sides
                              rounded down.
   Knit.scene(cssW, cssH, q)  [w, h]: the size at which the picture is
                              worth rendering: five px to a stitch's width,
                              times q, both even. More does no harm.
   Knit.point                 { x, y }: where the light has gone, -1..1, x
                              to the right; (0, 0) at rest
   Knit.lead(f)               f is called at every step of the light
   Knit.under(y)              from y on the page down the ground lies over
                              the picture, whole: none is laid there
   Knit.moving()              false: nothing sewn is left to settle.

   var k = Knit.pass(gl)      a loom on a WebGL2 context the caller owns;
                              null where there can be none.
   k.ready()                  true once its programs have linked. It never
                              waits where the browser can link in the
                              background: it is polled.
   k.failed                   true if they never will.
   k.target(w, h)             a framebuffer of that size (RGBA8, linear,
                              clamped; no depth, no samples, no mipmaps)
                              for the caller's last pass to draw the
                              finished picture into: display sRGB, the way
                              up, exactly what used to go to the canvas.
                              Kept between calls; made again when the size
                              changes. It leaves GL as it found it, and
                              gives null on a lost context.
   k.draw(o)                  reads the target one colour to a stitch and
                              draws the fabric, opaque, over the whole
                              drawing buffer of the default framebuffer.
                              True if it drew; false, and nothing touched,
                              before ready(), without a picture, or for a
                              box of more stitches than a texture holds.
       o.cssW, o.cssH         the canvas's CSS box
       o.x, o.y               its top-left corner on the page, CSS px
                              (0, 0 if left out). Any fraction will do for
                              the loom; but a browser sets a canvas down
                              on whole device px, so only a canvas that
                              lies on them meets a laid tile stitch for
                              stitch
       o.look                 [day, dusk, night], weights
       o.cloth                the wool (ground.js, Cloth.tile)
       o.sun                  the light to use in place of the look's (sunny)
       o.keep                 the cloth may lie as high as it did a frame ago
       o.flat                 [r, g, b], display sRGB 0..1: knit one plain
                              colour and read no picture (no target is
                              needed)
       o.tile                 [n, m], up to 4096 each: everything that
                              tells one stitch from another repeats every
                              n stitches and m rows, so a canvas of n kw
                              by m kh CSS px, drawn with flat and still,
                              is a tile that repeats without a seam
                              wherever it is laid on the lattice. A live
                              canvas given the same tile has, stitch for
                              stitch, that tile's relief; one that is not
                              has every stitch in the same place, but off
                              in its wander and its plies by enough to
                              show. So every canvas that meets a laid
                              tile, or lies over a picture the tile is
                              laid on, is given that tile.
       o.ground               [r, g, b], display sRGB 0..1: the cloth that
                              goes on past the canvas (the paper under a
                              hero). The stitches the canvas's edge cuts,
                              and a row whose feet it cuts, are knitted in
                              it and not in the picture, so the picture
                              ends in whole stitches, toothed as knitting
                              is, and the canvas's edge falls in the
                              ground's own yarn.
       o.sides                which edges the ground lies beyond: any of
                              the letters l, t, r, b; 'b' if left out
       o.fade                 CSS px: with the ground below, how far above
                              the canvas's bottom edge the picture begins
                              to give way to it, worked as colourwork is,
                              stitch by stitch, each a whole stitch of the
                              one yarn or the other or a shade between, more
                              of them the ground's the nearer the edge. 0 if left out
       o.sweater              { yarns: [[r, g, b], [r, g, b]], mid: x,
                              base: y, winter: bool }: with the ground
                              below, the picture gives way to it not
                              stitch by stitch but as a sweater's yoke
                              does, in a band of stranded colourwork 20
                              rows deep: the picture ends in teeth, then a
                              stripe, the O and X of a Fair Isle, which
                              are here a cell and a chromosome, in the
                              first yarn with their hearts in the second,
                              a stripe, and the ground. In winter they are
                              snowflakes in the first yarn between trees
                              in the second. Each stitch is all one yarn.
                              mid, in CSS px across the page, is where an
                              O, or a snowflake, stands; base, in CSS px down the page, is
                              where the band's ground begins, the ground
                              going on below it to the canvas's edge (the
                              canvas's last own row if left out or
                              lower)
   k.free()                   deletes all it made; safe twice, before the
                              programs have linked (they go when the link
                              is over), and after a lost context, where
                              there is nothing left to delete and nothing
                              is. After a lost context this loom is over:
                              ask for Knit.pass again on the restored one.

   What they leave behind. target() changes nothing. draw() leaves: the
   default framebuffer bound (read and draw), the viewport on the whole
   drawing buffer, the loom's own program in use, no vertex array bound,
   texture unit 0 active with no 2D texture and no sampler on it, and
   BLEND, DEPTH_TEST, STENCIL_TEST, SCISSOR_TEST, CULL_FACE,
   RASTERIZER_DISCARD, SAMPLE_COVERAGE and SAMPLE_ALPHA_TO_COVERAGE off,
   the colour mask all on. It touches no other unit, no pixel-store
   setting, no clear value, no buffer binding.

   Words are not knitted. They are embroidered through the knitting:
   padded satin stitch, floss laid aslant over a low dome, and, where a
   caller asks for one, a tight thread of a second colour couched round
   the edge. The floss is sewn into the very stitches the loom knits under
   it: it rides up over every leg and dips between them, takes the cloth's
   light and shade as it goes, and draws the cloth down round it into a
   crease, under the short shadow all of it casts. Fine lettering is a
   single thread to a stroke, round as a thread is, wrapped stitch by
   stitch, its ends going down into the cloth. Two things make them. The mask is a 2D canvas
   as large, in device px, as the picture that is wanted; Knit.ink paints
   the lettering on it. The thread is a program on a WebGL2 context the
   caller owns (a small one of its own will do); it reads the mask and
   draws the lettering, lit by the fabric's own light.

   Knit.reach(size)           how far past the ink of its glyphs lettering
                              of that size can fall, shadow and all, in
                              CSS px: what to leave free round it (4.9 at
                              19 px, 6.4 at 38, 9.2 at 72).
   Knit.ink(ctx, runs, o)     paints the mask on ctx's canvas, all of it,
                              and leaves the context as it found it.
       runs                   [{ text, x, y, font, size, spacing }], CSS
                              px from the mask's top-left corner: x where
                              the run's first letter starts, y its
                              alphabetic baseline; font the CSS shorthand
                              with its size, size that size again as a
                              number, spacing the letter-spacing in px.
                              A run may instead be a shape, cut by its
                              size as lettering is: { line: [x0, y, x1],
                              width, dash: [on, off] } a thread laid
                              across, whole or in running stitches;
                              { dot: [x, y, r] } a padded dot; { ring:
                              [x, y, r], width } a ring. And a run of
                              lettering with clear: n set is not sewn but
                              cuts its way through what the runs before
                              it painted, as far as its edge thread would
                              reach and n CSS px more: an underline that
                              stops short of every letter it crosses
       o.px                   device px to a CSS px
       o.rim                  false for lettering sewn without an edge
                              thread: its silhouette, and so its shadow
                              and the way an underline cuts round it, is
                              then the floss's own
                              Gives back { left, top, right, bottom }, the
                              box in the mask's CSS px that the lettering
                              and its shadow keep within (null where the
                              browser cannot measure ink). The mask is
                              opaque: red the glyphs plumped, green the
                              glyphs as they are, blue the glyphs plumped
                              once more by the width of the edge thread.

   var t = Knit.thread(gl)    the embroidery on a WebGL2 context; null
                              where there can be none. It links as a loom
                              does:
   t.ready(), t.failed        as k.ready() and k.failed
   t.draw(o)                  sews the mask's lettering into the bound
                              framebuffer, over the viewport 0, 0, o.w,
                              o.h, the picture's top row uppermost as on
                              a canvas: premultiplied colour and alpha,
                              nil wherever the lettering and its shadow
                              do not reach, written without blending.
                              True if it drew; false, and nothing
                              touched, before ready(), on a lost context,
                              or for a mask no texture can hold.
       o.mask                 the canvas ink() painted. It is read into a
                              texture and softened the first time it is
                              drawn, and again only after ink() has
                              painted it anew or its size has changed, so
                              a mask kept for each piece of lettering
                              costs nothing more from frame to frame.
                              Every mask stays read for as long as it is
                              drawn, however many there are; its texture
                              is 4 bytes to the px. Past 64 MB of them,
                              room is made of those not drawn for a second
                              nor since room was last made, the stalest
                              first; they are read again if they come
                              back. forget() spares the wait.
       o.w, o.h               device px of the mask and of the picture
       o.px                   device px to a CSS px, as ink() was given
       o.size                 the lettering's font size, CSS px: the
                              floss, the padding, the edge thread and the
                              shadow are cut from it and from px, never
                              from the stitch. Under 46 px the dome begins
                              to flatten, under 30 the threads lose their
                              roundness, and at 19 it is plain flat
                              thread.
       o.thread, o.edge       [r, g, b], display sRGB 0..1: the floss and
                              the edge thread. Lit floss comes back the
                              colour given. Without o.edge (or over a
                              mask inked with rim: false) no edge thread
                              is couched round: the floss ends in the
                              cloth, thread by thread.
       o.shade                [r, g, b], display sRGB 0..1: the cloth in
                              the lettering's shade, for the crease and
                              the shadow (a deep blue-black if left out)
       o.tile                 [n, m]: the tile the cloth under the
                              lettering is laid with, as for a loom's
                              draw(), so that the floss follows those
                              very stitches
       o.cloth                false to sew over no cloth at all: the
                              floss then follows no relief
       o.look, o.time, o.still, o.point
                              as for a loom's draw(): the same light
       o.x, o.y               the picture's top-left corner on the page,
                              CSS px: where on the page's lattice the
                              lettering lies, and so which stitches it is
                              sewn into. Left out, it follows no relief.
   t.forget(mask)             gives back the texture of a mask that will
                              not be drawn again
   t.free()                   deletes all it made; safe twice, before it
                              has linked, and after a lost context. After
                              a lost context ask for Knit.thread again on
                              the restored one; a mask's own canvas may
                              have lost its paint with it, and wants ink()
                              again.

   What a thread's draw() leaves behind: the framebuffers that were bound
   still bound, the viewport on 0, 0, o.w, o.h, its own program in use,
   no vertex array bound, texture unit 0 active with no 2D texture and no
   sampler on it, the eight switches a loom's draw() turns off off, the
   colour mask all on. The pixel store and the unpack buffer are as it
   found them; it touches no other unit and no clear value. */

(function () {
'use strict';

var root = document.documentElement;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* the shaders' smoothstep */
function ramp(a, b, x) {
  var t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/* --------------------------------------------------------- the gauge */
/* The stylesheet's --kw and --kh may be any length, clamp() and vw
   included, and a custom property is handed back as it was written; so a
   hidden box is given sixty-four stitches for a width and measured.

   That box stays in the page, and is watched. The gauge used to be read
   once and kept until the window changed size; but a browser may run
   this before the stylesheet is in (Safari does, with a stylesheet it
   has to fetch), and the gauge read then is the rule below and not the
   stylesheet's: every canvas on the page was then knitted at one stitch
   and the stylesheet laid its tiles and its band at another, for the
   whole visit, or until the window was dragged. Now whatever changes the
   stitch, the stylesheet coming in, the window, the zoom, a bar the
   browser shows or hides, changes the box, and the gauge is read again;
   and where it has in truth changed, the document is sent 'gaugechange',
   so that whoever has knitted at the old one knits again.

   The stitch wants to be a whole number of CSS px wide. A tile laid by a
   stylesheet repeats on the lattice only where its own size comes to a
   whole number of device px: at 10.36 px to a stitch one browser scales
   the tile soft and another snaps its period, and the paper walks off the
   lattice. So the rule the loom falls back on goes in steps, 7 px under
   725 px of window and one or two more for every 250 after, 14 at most,
   and no more than an eightieth of the window's height, as the
   stylesheet's own does; a stylesheet that gives --kw should give those
   same steps. */

var cell = null, lengths = {}, stake = null, staked = null;

/* the box, set in the page once and left there: fixed, unseen, and out
   of everything's way */
function probe() {
  if (stake && stake.parentNode === root) return stake;
  try {
    stake = document.createElement('div');
    var s = stake.style;
    s.position = 'fixed';
    s.left = s.top = s.margin = s.padding = s.borderWidth = s.minWidth = s.minHeight = '0';
    s.maxWidth = s.maxHeight = s.transform = 'none';
    s.boxSizing = 'content-box';
    s.visibility = 'hidden';
    s.pointerEvents = 'none';
    s.zIndex = '-1';
    s.width = 'calc(var(--kw) * 64)';
    s.height = 'calc(var(--kh, calc(var(--kw) * 0.8)) * 64)';
    stake.setAttribute('aria-hidden', 'true');
    root.appendChild(stake);
    if (typeof ResizeObserver === 'function') {
      if (staked) staked.disconnect();
      staked = new ResizeObserver(regauge);
      staked.observe(stake);
    }
  } catch (err) {
    stake = null;
  }
  return stake;
}

function measure() {
  var w = 0, h = 0;
  try {
    var box = probe();
    if (box && getComputedStyle(root).getPropertyValue('--kw').trim()) {
      var r = box.getBoundingClientRect();
      /* a layout that counts in sixty-fourths of a px hands 5.6 back as
         5.59985: to the nearest thousandth */
      w = Math.round(r.width / 64 * 1000) / 1000;
      h = Math.round(r.height / 64 * 1000) / 1000;
    }
  } catch (err) {}
  if (!(w > 0.5)) {
    var W = window.innerWidth || 1000;
    w = W >= 1975 ? 14 : W >= 1725 ? 13 : W >= 1475 ? 11 : W >= 1225 ? 10 : W >= 975 ? 9 : W >= 725 ? 8 : 7;
    if (window.innerHeight > 0) w = Math.max(7, Math.min(w, Math.round(window.innerHeight / 80)));
  }
  if (!(h > 0.5)) h = 0.8 * w;
  return { w: w, h: h };
}

function gauge() {
  if (!cell) cell = measure();
  return cell;
}

/* the box has changed, or the window: everything measured is measured
   again, and the page is told if the stitch is another */
function regauge() {
  var was = cell;
  cell = null;
  lengths = {};
  if (!was) return;
  var now = gauge();
  if (Math.abs(now.w - was.w) < 1e-3 && Math.abs(now.h - was.h) < 1e-3) return;
  try {
    document.dispatchEvent(new CustomEvent('gaugechange', { detail: { w: now.w, h: now.h } }));
  } catch (err) {}
}

addEventListener('resize', function () { cell = null; lengths = {}; });

/* any length the stylesheet gives the root as a custom property (--fade,
   say), in CSS px, measured as the gauge is, and again whenever the
   gauge is */
function length(name) {
  name = String(name);
  if (!/^--[\w-]+$/.test(name)) return 0;
  /* the gauge's box is staked, so that a stylesheet yet to come is seen */
  gauge();
  if (!(name in lengths)) {
    var v = 0;
    try {
      if (getComputedStyle(root).getPropertyValue(name).trim()) {
        var box = document.createElement('div'), s = box.style;
        s.position = 'fixed';
        s.left = s.top = s.margin = s.padding = s.borderWidth = s.minHeight = '0';
        s.maxHeight = 'none';
        s.boxSizing = 'content-box';
        s.visibility = 'hidden';
        s.pointerEvents = 'none';
        s.height = 'var(' + name + ')';
        root.appendChild(box);
        v = box.getBoundingClientRect().height;
        root.removeChild(box);
      }
    } catch (err) {}
    lengths[name] = v > 0 ? v : 0;
  }
  return lengths[name];
}

/* a length a caller gives: a number, not negative, not endless */
function span(v) {
  return clamp(+v || 0, 0, 1e5);
}

function even(v) {
  return Math.max(2, 2 * Math.round(v / 2));
}

function share(q) {
  return q > 0 ? Math.min(q, 1) : q === 0 ? 0.05 : 1;
}

/* A canvas's store is as many device px as its box, to the nearest whole
   one each way and whether that is even or odd: one px more or fewer and
   the browser resamples the whole fabric soft. Past the cap it is scaled
   anyway, and both sides are rounded down. */
function fit(cssW, cssH, q) {
  var s = Math.min(window.devicePixelRatio || 1, 2) * share(q);
  var w = span(cssW) * s, h = span(cssH) * s, over = Math.sqrt(w * h / 4.4e6);
  if (over > 1) return [Math.max(1, Math.floor(w / over)), Math.max(1, Math.floor(h / over))];
  return [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
}

function scene(cssW, cssH, q) {
  var s = 5 / gauge().w * share(q);
  return [even(span(cssW) * s), even(span(cssH) * s)];
}

/* -------------------------------------------------------- the light */
/* The light goes with the reader: round to the side the pointer is on, and
   where there is no pointer from side to side as the page is scrolled. It
   comes after them softly, stands when they do, and always stands where less
   motion is wanted. Whoever lays wool that is not laid afresh all the time asks
   to be told (lead). */

var cover = 1e9, point = { x: 0, y: 0 }, soft = 0, goal = 0, going = 0, seen = 0, led = [];

function swing(at) {
  var a = (0.8 + 0.25 * point.x) * point.x, c = Math.cos(a), s = Math.sin(a);
  return at ? [c * at[0] - s * at[1], s * at[0] + c * at[1]] : [c, s];
}
function lead(f) { led.push(f); }
function go(now) {
  going = 0;
  var k = 1 - Math.exp(-Math.min(Math.max(now - seen, 0), 50) / 220);
  seen = now;
  soft += (goal - soft) * k;
  point.x += (soft - point.x) * k;
  if (Math.abs(goal - point.x) < 0.002 && Math.abs(goal - soft) < 0.002) point.x = soft = goal;
  led.forEach(function (f) { f(point.x === goal); });
  if (point.x !== goal) going = requestAnimationFrame(go);
}
function aim(x) {
  goal = calm.matches ? 0 : clamp(x, -1, 1);
  if (!going && goal !== point.x) { seen = performance.now(); going = requestAnimationFrame(go); }
}
var calm = matchMedia('(prefers-reduced-motion: reduce)'), bare = matchMedia('(hover: none)');
addEventListener('pointermove', function (ev) { if (ev.pointerType !== 'touch') aim(2 * ev.clientX / Math.max(window.innerWidth, 1) - 1); }, { passive: true });
addEventListener('scroll', function () { if (bare.matches) aim(Math.sin(1.1 * window.pageYOffset / Math.max(window.innerHeight, 1))); }, { passive: true });
if (calm.addEventListener) calm.addEventListener('change', function () { if (calm.matches) aim(0); });

/* nothing sewn has to be sewn again for it */
function moving() {
  return false;
}

/* ------------------------------------------------------------ shaders */

var VERT = `#version 300 es
void main() {
  gl_Position = vec4(float((gl_VertexID << 1) & 2) * 2.0 - 1.0, float(gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0);
}`;

/* The stitch map: one texel to a stitch that touches the canvas, and two
   more all round. Each takes the average of the picture over its own cell
   of the lattice, thirty taps of it, in linear light; and where one small
   thing far outshines the rest (the moon, a star, a firefly, a flower)
   the stitch leans toward it, so it comes through as one lit stitch
   instead of going under in the average.

   A light that lies across two stitches, or four, must not light each of
   them in full, or it would flare every time it drifted over an edge. So
   the taps go on one further all round the cell, and tell how much of the
   bright thing is this stitch's own: it leans by that share, and judges
   the thing's size by the whole of it and not by the part it holds. The
   shares are of the light over the darkest tap, cubed, so that what is
   bright counts and the grain of the ground does not; the cubes are
   summed about the cell's middle tap and moved to the darkest afterward,
   which is one pass and loses nothing to rounding.

   Where the cloth goes on past the canvas (GROUND), the stitches that are
   not the picture's own take the ground's colour and read no picture. In
   alpha goes the number that is the stitch's own, hashed here from its
   index, once a stitch, so the fabric need hash nothing. No mipmaps
   anywhere.
   BOX: the picture's uv at the top-left corner of the map's first cell
   and a cell's size in uv, v counted down from the top. */
var REDUCE = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D PIC;
uniform vec4 BOX;
uniform float CRISP;    /* over 0: laid as the ground's cloth is (WOOL), and as clear as it; and how
                           strongly the light picks out the open sky, one shade over so many
                           stitches that at few px to each it would swim before the eye */
uniform vec4 FLAT;
uniform vec4 GROUND;    /* rgb: the cloth the canvas is set in; a: 1 where there is any */
uniform ivec4 OWN;      /* the first and the last stitch that are the picture's own, across and down */
uniform ivec2 FIRST;    /* the stitch the map's first texel stands for */
uniform ivec4 WRAP;     /* a stitch's own number repeats every xy stitches; zw lifts the index clear of zero */
uniform vec2 FADE;      /* the row the picture begins to give way to the ground below it, and over how many rows */
uniform vec4 YARNA;     /* rgb: the sweater's first yarn (stripes, and most of its figures); a: 1 where the picture ends in the sweater's band */
uniform vec3 YARNB;     /* the second (their hearts; or the trees) */
uniform ivec3 MID;      /* the wale an O or a snowflake stands on, the band's lowest row, and 1 in winter */
out vec4 o;
/* a snowflake and a tree, 7 stitches across and 9 rows down (a row is
   shorter than a stitch is wide, so they come out square), a bit a
   stitch, the top row first. The snowflake's arms that run corner to
   corner are a V a row, each on its own, as on any knitted snowflake */
const uint SNOW[9] = uint[9](8u, 73u, 42u, 28u, 119u, 28u, 42u, 73u, 8u);
const uint TREE[9] = uint[9](8u, 28u, 62u, 28u, 62u, 127u, 8u, 8u, 0u);
/* a cell with its nucleus, and a chromosome: the O and the X that go
   turn about round any Fair Isle */
const uint CELL[9] = uint[9](8u, 20u, 34u, 73u, 93u, 73u, 34u, 20u, 8u);
const uint CROSS[9] = uint[9](65u, 99u, 54u, 28u, 8u, 28u, 54u, 99u, 65u);
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  ivec2 at = FIRST + ivec2(cell);
  vec3 c = FLAT.rgb * FLAT.rgb;
  float lit = 1.0;
  if (GROUND.a > 0.5 && (any(lessThan(at, OWN.xy)) || any(greaterThan(at, OWN.zw)))) {
    c = GROUND.rgb * GROUND.rgb;
  } else if (FLAT.a < 0.5) {
    vec3 sum = vec3(0.0), top = vec3(0.0);
    vec4 own = textureLod(PIC, vec2(BOX.x + (cell.x + 0.5) * BOX.z, 1.0 - BOX.y - (cell.y + 0.5) * BOX.w), 0.0), kin = vec4(0.0);
    vec3 t0 = own.rgb;
    float mid = dot(t0 * t0, vec3(0.25, 0.6, 0.15));
    float hi = -1.0, lo = 9.0, low = 9.0;
    vec3 mine = vec3(0.0), all = vec3(0.0);
    for (int j = -1; j < 6; j++) {
      for (int i = -1; i < 7; i++) {
        vec2 q = BOX.xy + (cell + (vec2(float(i), float(j)) + 0.5) / vec2(6.0, 5.0)) * BOX.zw;
        vec4 p = textureLod(PIC, vec2(q.x, 1.0 - q.y), 0.0);
        vec3 t = p.rgb * p.rgb;
        float l = dot(t, vec3(0.25, 0.6, 0.15));
        float d = l - mid;
        vec3 pw = vec3(d, d * d, d * d * d);
        all += pw;
        low = min(low, l);
        if (i >= 0 && i < 6 && j >= 0 && j < 5) {
          sum += t;
          if ((p.a > 0.5) == (own.a > 0.5)) kin += vec4(t, 1.0);
          mine += pw;
          lo = min(lo, l);
        }
        if (l > hi) { hi = l; top = t; }
      }
    }
    vec3 avg = sum / 30.0;
    float la = dot(avg, vec3(0.25, 0.6, 0.15));
    /* the sums of (l - low) cubed, from the sums about the middle tap */
    float e = low - mid;
    vec3 k = vec3(3.0 * e * e, -3.0 * e, 1.0);
    float share = clamp((dot(mine, k) - 30.0 * e * e * e) / max(dot(all, k) - 56.0 * e * e * e, 1e-7), 0.0, 1.0);
    /* how much of a cell the bright thing fills, all of it, and how far it stands out */
    float part = (la - lo) / (max(hi - lo, 1e-4) * max(share, 0.05));
    c = mix(avg, top, 0.62 * share * (1.0 - smoothstep(0.03, 0.22, part)) * smoothstep(0.02, 0.14, hi - la));
    /* wool doesn't blur: a stitch stands off from those of its kind round it, land
       or sky, as far as it can. The sky about a cloud gives way least, or it
       would lie in a dark ring */
    if (CRISP > 0.0) {
      float land = own.a;
      /* and on a skyline it is the one or the other */
      if (kin.a > 0.5 && kin.a < 29.5) c = kin.rgb / kin.a;
      vec4 round = vec4(0.0);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 q = BOX.xy + (cell + 0.5 + vec2(float(i), float(j)) * 1.3) * BOX.zw;
        vec4 t = textureLod(PIC, vec2(q.x, 1.0 - q.y), 0.0);
        if (abs(t.a - land) < 0.5) round += vec4(t.rgb * t.rgb, 1.0);
      }
      vec3 d = sqrt(max(c, 0.0)) - sqrt(round.rgb / round.a);
      c = sqrt(max(c, 0.0)) + (land > 0.5 ? clamp(1.1 * d, -0.13, 0.13) : clamp(0.6 * d, -0.012, 0.06));
      c = max(c, 0.0) * max(c, 0.0);
      /* how strongly the light picks it out (below) */
      lit = mix(CRISP, 1.0, land);
    }
  }
  /* and in alpha a number that is the stitch's own, from its index alone */
  uvec2 id = uvec2((at + WRAP.zw) % WRAP.xy);
  uint n = id.x * 0x045d9f3bu ^ (id.y * 0x119de1f3u + 0x9e3779b9u);
  n ^= n >> 15u;
  n *= 0x2c1b3c6du;
  n ^= n >> 12u;
  n *= 0x297a2d39u;
  n ^= n >> 15u;
  /* Above the ground the picture gives way to it as colourwork does: row
     by row more of the stitches are worked in the ground's yarn, each
     stitch taking it at its own row, so the last rows of the picture are
     flecked with the ground and the first of the ground with the picture,
     and no stitch is ever cut by the change */
  /* Or it ends as a sweater's yoke is worked, counted up from
     its lowest row: two rows of the ground, a stripe, a row of the
     ground, nine rows of the two figures by turns with a stitch either
     side of each, a row of the ground, a stripe, a row of the ground,
     and the picture's teeth, one stitch at the tip and two more each row
     up until they meet; and below it the ground. Every stitch is all one
     yarn. (The wales are counted from well to the left, since what is
     left over from dividing a number below nought is anyone's guess) */
  if (YARNA.a > 0.5 && GROUND.a > 0.5) {
    int b = MID.y - at.y;
    if (b < 20) {
      vec3 d = GROUND.rgb;
      if (b == 2 || b == 14) {
        d = YARNA.rgb;
      } else if (b >= 4 && b <= 12) {
        int m = 12 - b, p = (at.x - MID.x + 18004) % 18;
        int k = p < 9 ? p - 1 : p - 10;
        bool winter = MID.z == 1;
        uint row = p < 9 ? (winter ? SNOW[m] : CELL[m]) : (winter ? TREE[m] : CROSS[m]);
        if (k >= 0 && k < 7 && ((row >> uint(k)) & 1u) == 1u) d = (winter ? p < 9 : abs(k - 3) > 1 || abs(m - 4) > 1) ? YARNA.rgb : YARNB.rgb;
      } else if (b >= 16) {
        int q = (at.x - MID.x + 8004) % 8;
        if (abs(q - 4) <= b - 16) d = sqrt(max(c, 0.0));
      }
      c = d * d;
    }
  } else if (FADE.y > 0.0 && GROUND.a > 0.5) {
    float s = clamp((float(at.y) + 1.0 - FADE.x) / FADE.y, 0.0, 1.0);
    float u = mix(0.3, 0.7, float((n >> 8u) & 255u) / 255.0);
    vec3 d = mix(sqrt(max(c, 0.0)), GROUND.rgb, smoothstep(u - 0.3, u + 0.3, s));
    c = d * d;
  }
  o = vec4(sqrt(max(c, 0.0)), CRISP > 0.0 ? lit : float(n >> 24u) / 255.0);
}`;

/* The cloth the page is knitted in, where there is a GPU for it: real yarn.
   One tile of it was laid fibre by fibre ahead of time (tools/yarn.c), twelve
   stitches by fifteen, and says of every px how much of the open sky it sees,
   how light it is with the light from either side and from above and below
   (LIT), and whose yarn it is (WHO): its own stitch's, the one's over it, or
   the one's under it, and where a loose fibre lies across. So the light can come from anywhere, and does: from the
   sun, from the lava, from the moon.
   The cloth doesn't lie flat. It is drawn over the land, over clouds and
   stones and hills: where that slopes the stitches are drawn together or apart,
   and the light finds them turned to it or away. HGT has, a texel to a stitch,
   how it slopes to the right and down (rg), how much of the light gets there
   past what stands higher (b), and how open the place is (a). Which way the
   light comes from is one for all of it (AT), or each stitch's own (WAY), which
   AT then turns, as the reader does (lead). */
var WOOL = `precision highp float;
precision highp int;
uniform highp sampler2D COL;
uniform highp sampler2D HGT;
uniform highp sampler2D LIT;
uniform highp sampler2D WHO;
#ifdef WAYS
uniform highp sampler2D WAY;
#endif
uniform vec4 FRAME;     /* the canvas's corner, and a px's size, in stitches of the page */
uniform vec4 SIZE;      /* the canvas's height, px; the stitch the textures' first texel stands for; which size of the tile */
uniform vec4 MEAN;      /* the tile's own share of open sky and of light; how high the light stands, and how far that leaves it from upright */
uniform vec2 AT;
uniform vec3 KEY;
uniform vec3 OPEN;
out vec4 o;
void main() {
  vec2 p = FRAME.xy + vec2(gl_FragCoord.x, SIZE.x - gl_FragCoord.y) * FRAME.zw;
  ivec2 sz = textureSize(HGT, 0);
  vec2 uv = (p - SIZE.yz) / vec2(sz);
  vec4 H = textureLod(HGT, uv, 0.0);
  vec2 t = (p + H.xy * vec2(0.45, 0.5625)) * vec2(1.0 / 12.0, 1.0 / 15.0);
  vec4 L = textureLod(LIT, t, SIZE.w);
  vec2 tw = vec2(textureSize(WHO, 0)), at = floor(fract(t) * tw);
  vec3 w3 = texelFetch(WHO, ivec2(at), 0).rgb;
  vec2 w = w3.rg;
  ivec2 id = clamp(ivec2(floor(floor(t) * vec2(12.0, 15.0) + (at + 0.5) / tw * vec2(12.0, 15.0)) - SIZE.yz), ivec2(0), sz - 1);
  vec4 c = texelFetch(COL, id, 0);
  vec3 a = c.rgb * c.rgb;
  float all = c.a;
  if (w.x < 0.998) {
    /* some of it, or all, is the yarn of the stitch above, or below */
    vec4 c1 = vec4(0.0), c2 = c1;
    float un = 1.0 - w.x - w.y;
    if (w.y > 0.002) c1 = texelFetch(COL, ivec2(id.x, max(id.y - 1, 0)), 0);
    if (un > 0.002) c2 = texelFetch(COL, ivec2(id.x, min(id.y + 1, sz.y - 1)), 0);
    vec3 m = vec3(w, max(un, 0.0)) * vec3(c.a, c1.a, c2.a);
    all = m.x + m.y + m.z;
    a = (a * m.x + c1.rgb * c1.rgb * m.y + c2.rgb * c2.rgb * m.z) / max(all, 1e-4);
  }
  if (all < 0.004) { o = vec4(0.0); return; }
  /* loose fibres of what stands higher lie out over what is under it */
  float steep = dot(H.xy, H.xy), stray = 0.0;
  if (steep > 0.06) {
    vec2 up = H.xy * inversesqrt(steep);
    vec4 b = texelFetch(COL, clamp(ivec2(floor(p + up * vec2(1.5, 1.9) - SIZE.yz)), ivec2(0), sz - 1), 0);
    b.rgb *= b.rgb;
    stray = w3.b * smoothstep(0.06, 0.5, steep) * b.a * 0.55 / (1.0 + 2.5 * max(dot(b.rgb - a, vec3(0.3, 0.6, 0.1)), 0.0));
    a = mix(a, b.rgb, stray);
  }
#ifdef WAYS
  vec2 l = normalize(textureLod(WAY, uv, 0.0).rg) * MEAN.w;
  l = vec2(AT.x * l.x - AT.y * l.y, AT.y * l.x + AT.x * l.y);
#else
  vec2 l = AT * MEAN.w;
#endif
  float nz = inversesqrt(dot(H.xy, H.xy) + 1.0);
  vec2 n = -H.xy * nz;
  float nl = dot(n, l) + nz * MEAN.z;
  /* the yarn's own relief has it from further up, or one leg of every stitch
     would lie in the shade of the other, and no stitch be seen whole */
  vec2 az = normalize((l - n * nl * 0.8) * vec2(0.45, 1.0) + 1e-4);
  float sky = L.r * MEAN.x, dir = max(L.g + dot(L.ba - 0.5, az) * 1.1875, 0.0) * MEAN.y;
  dir = mix(dir, 0.5 * (dir + sky), 0.6 * smoothstep(0.55, 1.0, nl));
  /* pale wool lets light through itself, dark wool keeps its hollows, and what
     comes out of a hollow is deeper in colour; and the light goes some way
     round what is turned from it */
  float lum = dot(a, vec3(0.3, 0.6, 0.1));
  a = mix(a * a / (lum + 0.02), a, clamp(0.35 + 0.65 * sky, 0.0, 1.0));
  float key = 0.33 * mix(dir, 1.0, 0.12 * lum) * (nl + sqrt(nl * nl + 0.05)) / MEAN.z * mix(0.12, 1.0, H.b);
  /* the fluff that stands off it, against the light */
  key += (1.0 - nz) * max(dot(n, l), 0.0) * inversesqrt(dot(n, n) + 1e-6) * 0.9 * H.b;
  /* and white wool is never dark: what light goes in comes out of it all over */
  a *= KEY * key + OPEN * (0.34 * mix(sky, 1.0, 0.25 * lum) * H.a + 0.5 * lum * lum * max(1.0 - key, 0.0) * (0.35 + 0.65 * sky));
  a *= 1.0 + 0.3 * stray;
  float top = max(max(a.r, a.g), a.b);
  if (top > 0.7) a *= (1.0 - 0.3 * exp((0.7 - top) / 0.3)) / top;
  o = vec4(sqrt(max(a, 0.0)) * all, all);
}`;

/* How high the cloth lies over the picture, for the same: in four passes of
   a texel to a stitch. The picture says in alpha what a place is: over a half
   it is land, the nearer the more, and under it sky, the more the thicker the
   cloud. First what that comes to; then drawn in at the edges, so that what
   stands before something else has its slope on its own side; then smooth, with
   the shadow it throws, and nothing lifts what lies well under it; and last what
   WOOL is told of it. */
var RISE = `#version 300 es
precision highp float;
uniform highp sampler2D PIC;
uniform highp sampler2D MAP;
uniform vec4 BOX;
uniform vec4 SUN;       /* which way the light comes from; how steeply; which pass this is */
out vec4 o;
const ivec2 FAR[12] = ivec2[12](ivec2(3, 0), ivec2(-3, 0), ivec2(0, 3), ivec2(0, -3), ivec2(2, 2), ivec2(-2, 2), ivec2(2, -2), ivec2(-2, -2), ivec2(4, 1), ivec2(-4, -1), ivec2(-1, 4), ivec2(1, -4));
ivec2 top;
float alph(ivec2 c) {
  vec2 q = BOX.xy + (vec2(clamp(c, ivec2(0), top)) + 0.5) * BOX.zw;
  return textureLod(PIC, vec2(q.x, 1.0 - q.y), 0.0).a;
}
float lum(ivec2 c) { return dot(texelFetch(MAP, clamp(c, ivec2(0), top), 0).rgb, vec3(0.3, 0.59, 0.11)); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  top = textureSize(MAP, 0) - 1;
  if (SUN.w < 0.5) {
    float a = alph(c), l = 0.0, w = 0.0, s2 = 0.0, rim = 0.0, l1 = 0.0, w1 = 0.0;
    bool land = a > 0.5;
    for (int j = -6; j <= 6; j += 3) for (int i = -6; i <= 6; i += 3) {
      if (i * i + j * j > 45) continue;
      ivec2 d = c + ivec2(i, j);
      float e = exp(-float(i * i + j * j) / 20.0), b = alph(d);
      w += e;
      if (land) { l += lum(d) * e; rim += e * (b > 0.5 ? smoothstep(0.012, 0.05, a - b) : 1.0); }
      else s2 += b > 0.5 ? 0.0 : b * 2.0 * e;
    }
    if (land) {
      /* every ridge is a cushion: it rounds off to its own edge */
      rim = smoothstep(0.0, 0.52, rim / w);
      o = vec4(3.4 + 5.0 * (a - 0.5) * 2.0 - 5.0 * rim * rim, 6.0 * (lum(c) - l / w) * (1.0 - 0.5 * rim), 1.0, 1.0);
      return;
    }
    s2 /= w;
    float s1 = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      float f = exp(-float(i * i + j * j) / 1.28), b = alph(c + ivec2(i, j));
      s1 += (b > 0.5 ? 0.0 : b * 2.0) * f; w1 += f;
    }
    /* a gap in a cloud is no crater in it */
    o = vec4(smoothstep(0.0, 0.9, max(s1 / w1, 1.7 * s2 - 0.45)) * (0.9 + 6.0 * s2) , 0.0, 0.0, 1.0);
  } else if (SUN.w < 1.5) {
    /* MAP is what the first came to */
    vec4 t = texelFetch(MAP, c, 0);
    float e = t.r;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) e = min(e, texelFetch(MAP, clamp(c + ivec2(i, j), ivec2(0), top), 0).r);
    o = vec4(mix(t.r, e, 0.6) + t.g, t.r, t.b, 1.0);
  } else if (SUN.w > 2.5) {
    vec2 g = vec2(texelFetch(MAP, min(c + ivec2(1, 0), top), 0).r - texelFetch(MAP, max(c - ivec2(1, 0), ivec2(0)), 0).r,
                  texelFetch(MAP, min(c + ivec2(0, 1), top), 0).r - texelFetch(MAP, max(c - ivec2(0, 1), ivec2(0)), 0).r) * vec2(0.5, 0.625);
    /* over a sheer edge the cloth is only drawn so far */
    float k = length(g);
    o = vec4(g * (1.9 * k / (k + 1.9)) / max(k, 1e-3) , texelFetch(MAP, c, 0).gb);
  } else {
    float s1 = 0.0, w1 = 0.0, s2 = 0.0, w2 = 0.0, over = 0.0;
    vec4 mine = texelFetch(MAP, c, 0);
    /* close by every stitch, and further out every other */
    for (int n = 0; n < 21; n++) {
      ivec2 q = n < 9 ? ivec2(n % 3, n / 3) - 1 : FAR[n - 9];
      float d = float(q.x * q.x + q.y * q.y), r = texelFetch(MAP, clamp(c + q, ivec2(0), top), 0).r, v = min(r, mine.r + 1.6), e = exp(-d / 6.5) * (n < 9 ? 1.0 : 3.4);
      if (n < 9) { float f = exp(-d); s1 += v * f; w1 += f; }
      s2 += v * e; w2 += e;
      over += clamp(r - mine.r - 0.4 * sqrt(d), 0.0, 4.0) * e;
    }
    float h = 0.45 * s1 / w1 + 0.55 * s2 / w2, me = mine.g, sh = 0.0;
    vec2 sz = vec2(textureSize(MAP, 0)), st = SUN.xy * SUN.z * vec2(1.0, 1.25);
    for (int i = 1; i <= 7; i++) {
      float f = float(i) * 1.15, z = texture(MAP, (vec2(c) + 0.5 + st * f * 0.55) / sz).g - me - f * 0.62;
      sh = max(sh, smoothstep(0.0, 2.2, z) * (1.0 - float(i) / 11.0));
    }
    /* a cloud is no roof: some light goes through it; and in the corner by what
       stands higher it is darker from every side */
    float nook = 1.0 / (1.0 + 2.0 * over / w2);
    o = vec4(h, (1.0 - mix(0.8, 0.85, mine.b) * sh) * mix(1.0, nook, 0.5), nook * 1.04, 1.0);
  }
}`;

/* What the fabric and the floss share: the legs' measures, and the
   height of the fabric over a point, so that a thread sewn over the cloth
   can be laid on the very stitches the loom knits there. */
var LEGS = `const float EB = 0.18, ET = 0.42, LEN = 1.60;
const float AB = 0.09, AT = 0.40;
const float RAD = 0.225;
const float ZA = 0.21, ZB = 0.17, ZH = -0.10;
const float ZFLOOR = -0.22;
`;

var RELIEF = `/* the height of the fabric over p, for the two walks: the same legs, their
   backs parabolas instead of circles. A round back is upright at its edge,
   and a ray that grazes one would jump as the light swings; these slope
   no more than two in one anywhere, so every step is steady. */
float relief(vec2 p, float rho, float fat) {
  float a = abs(fract(p.x) - 0.5);
  float f = fract(p.y);
  float jn = f < 0.38 ? -1.0 : 1.0;
  float h = ZFLOOR;
  for (int k = 0; k < 2; k++) {
    float t = (float(k) * jn + 1.0 + EB - f) / LEN;
    float tc = clamp(t, 0.0, 1.0);
    float u = tc * (1.0 - tc);
    float m = (AT - AB) * 6.0 * u / (LEN * rho);
    float dx = a - mix(AB, AT, tc * tc * (3.0 - 2.0 * tc));
    float dy = (t - tc) * LEN * rho;
    float rad = RAD * fat * (0.70 + 1.20 * u);
    h = max(h, ZH + ZB * (1.0 - tc) + 4.0 * ZA * u + (4.0 * ZA * (1.0 - 2.0 * tc) - ZB) * (t - tc) + rad - (dx * dx / (1.0 + m * m) + dy * dy) / rad);
  }
  return h;
}`;

/* ----------------------------------------------------------- the light */
/* What every program of the loom shares, so that fabric and floss are
   lit as one. */

/* each look's key light and fill, a warm one against a cool one and the
   other way about at night, and the balance that makes the two together
   give a grey yarn back grey */
var LOOKS = {
  key: [[1.02, 1.0, 0.97], [1.035, 0.99, 0.95], [0.975, 0.995, 1.03]],
  fill: [[0.98, 1.0, 1.03], [0.96, 0.99, 1.05], [1.01, 1.0, 0.985]],
  white: [[0.989, 1.0, 1.016], [0.974, 1.0, 1.0175], [1.014, 1.0, 0.978]]
};

/* further off than any stitch */
var FAR = 1 << 30;

/* the hand's wander: how fast each of its waves turns, across and down */
var WAVES = { x: [0.23, 0.53, 2.39, 1.37], y: [0.71, 0.37, 1.13, 2.71] };

/* the wander's frequencies for a tile [n, m]: what repeats, repeats in
   whole turns of every wave. Without a tile, the waves as they are */
function waves(tile) {
  var wx = WAVES.x.slice(), wy = WAVES.y.slice(), nx = 1 << 20, ny = 1 << 20;
  if (tile && tile[0] >= 1 && tile[1] >= 1) {
    nx = Math.min(Math.round(tile[0]), 4096);
    ny = Math.min(Math.round(tile[1]), 4096);
    for (var i = 0; i < 4; i++) {
      wx[i] = 2 * Math.PI * Math.round(wx[i] * nx / (2 * Math.PI)) / nx;
      wy[i] = 2 * Math.PI * Math.round(wy[i] * ny / (2 * Math.PI)) / ny;
    }
  }
  return { x: wx, y: wy, nx: nx, ny: ny };
}

/* the pointer a draw call is to use: the one it was given, or the
   page's, at rest */
function aimed(o) {
  var pt = o.point || (o.still ? [0, 0] : [point.x, point.y]);
  return [clamp(+pt[0] || 0, -1, 1), clamp(+pt[1] || 0, -1, 1)];
}

/* toward the key light, x right, y down, z to the eye, a unit vector: from
   the upper left and low, swung round by the pointer at one height, so
   the fabric neither brightens nor dims as it turns; left to itself it
   sways a little */
function sun(pt, time, still) {
  var x = -0.52 + 0.30 * pt[0] + (still ? 0 : 0.045 * Math.sin(time * 0.31));
  var y = -0.68 + 0.30 * pt[1] + (still ? 0 : 0.045 * Math.cos(time * 0.23));
  var k = 0.905 / Math.max(Math.hypot(x, y), 0.1);
  return [x * k, y * k, 0.4254];
}

/* the two lights' colours for a blend of looks, times k */
function tints(look, k) {
  look = look || [1, 0, 0];
  var sum = (+look[0] || 0) + (+look[1] || 0) + (+look[2] || 0);
  if (!(sum > 1e-3)) {
    look = [1, 0, 0];
    sum = 1;
  }
  var key = [0, 0, 0], fill = [0, 0, 0];
  for (var i = 0; i < 3; i++) {
    for (var c = 0; c < 3; c++) {
      var w = (+look[i] || 0) / sum * LOOKS.white[i][c] * k;
      key[c] += w * LOOKS.key[i][c];
      fill[c] += w * LOOKS.fill[i][c];
    }
  }
  return { key: key, fill: fill };
}

/* ----------------------------------------------------------- programs */

/* a program is linked but not waited on: with the parallel compile
   extension the driver builds it off the main thread */
function program(gl, frag, names) {
  var vs = gl.createShader(gl.VERTEX_SHADER), fs = gl.createShader(gl.FRAGMENT_SHADER), p = gl.createProgram();
  if (!vs || !fs || !p) {
    scrap(gl, null, [{ p: p, vs: vs, fs: fs }]);
    return null;
  }
  gl.shaderSource(vs, VERT);
  gl.compileShader(vs);
  gl.shaderSource(fs, frag);
  gl.compileShader(fs);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  return { p: p, vs: vs, fs: fs, names: names, u: {} };
}

/* Programs given back, as many of them as were made. One that is still
   being linked off the main thread is left until that is over, and looked
   in on now and then: a browser asked to delete it in the middle goes on
   asking after it, finds it gone, and puts an error on the context. One
   the context no longer knows went with a lost context, even if the
   context has come back since: there is nothing to wait for or delete,
   and to ask after it would put an error on the restored context every
   time it was looked in on, for good. */
function scrap(gl, psc, progs) {
  var late = [];
  progs.forEach(function (g) {
    if (!g) return;
    gl.deleteShader(g.vs);
    gl.deleteShader(g.fs);
    if (!g.p || !gl.isProgram(g.p)) return;
    if (psc && !gl.getProgramParameter(g.p, psc.COMPLETION_STATUS_KHR)) late.push({ p: g.p });
    else gl.deleteProgram(g.p);
  });
  if (late.length) setTimeout(function () { scrap(gl, psc, late); }, 40);
}

/* whether they have all linked: 1, and their uniforms are found; 0, not
   yet; -1, never */
function linked(gl, psc, progs) {
  var i, j, g;
  if (psc) {
    for (i = 0; i < progs.length; i++) if (!gl.getProgramParameter(progs[i].p, psc.COMPLETION_STATUS_KHR)) return 0;
  }
  for (i = 0; i < progs.length; i++) {
    g = progs[i];
    if (!gl.getProgramParameter(g.p, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return 0;
      console.error(gl.getShaderInfoLog(g.vs) || gl.getShaderInfoLog(g.fs) || gl.getProgramInfoLog(g.p));
      return -1;
    }
    for (j = 0; j < g.names.length; j++) g.u[g.names[j]] = gl.getUniformLocation(g.p, g.names[j]);
  }
  return 1;
}

function webgl2(gl) {
  return !!gl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext && !gl.isContextLost();
}

/* ------------------------------------------------------------- the wool */
/* What the light of a look is on it: [the key, the open sky, how high the
   sun stands, which way it is], day and dusk */
var SUNS = [
  { key: [1.05, 1, 0.93], open: [0.93, 1, 1.1], up: 0.5, at: [-0.756, -0.655] },
  { key: [1.09, 0.97, 0.97], open: [0.92, 0.97, 1.12], up: 0.418, at: [-0.920, -0.391] }
];
/* between the two, k of the way to the second */
function sunny(k) {
  function m(a, b) { return a.map ? a.map(function (v, i) { return v + (b[i] - v) * k; }) : a + (b - a) * k; }
  var a = SUNS[0], b = SUNS[1], at = m(a.at, b.at), l = Math.hypot(at[0], at[1]);
  return { key: m(a.key, b.key), open: m(a.open, b.open), up: m(a.up, b.up), at: [at[0] / l, at[1] / l] };
}

/* Lays wool on a context: w.ready(), w.failed, and w.draw(o), over the
   viewport given:
       o.col, o.hgt    textures, a texel to a stitch
       o.way           one more, where the light comes from all over (ways)
       o.at            [x, y]: the stitch their first texel stands for
       o.frame         the corner of what is drawn, and a px, in stitches
       o.h             its height, px
       o.tile          the cloth (ground.js, Cloth.tile)
       o.sun           sunny(k)
   It leaves the textures 0 to 3 unbound, or to 4 */
function wool(gl, ways) {
  if (!webgl2(gl)) return null;
  var PSC = gl.getExtension('KHR_parallel_shader_compile'), prog = program(gl, '#version 300 es\n' + (ways ? '#define WAYS\n' : '') + WOOL, ['COL', 'HGT', 'LIT', 'WHO', 'WAY', 'FRAME', 'SIZE', 'MEAN', 'AT', 'KEY', 'OPEN']), of = null, lit = null, who = null, up = false, w = { failed: !prog };
  w.ready = function () {
    if (w.failed || gl.isContextLost()) return false;
    if (!up) { var s = linked(gl, PSC, [prog]); w.failed = s < 0; up = s > 0; }
    return up;
  };
  function load(px, size, smooth) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_NEAREST : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    if (smooth) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  w.draw = function (o) {
    if (!w.ready()) return false;
    var c = o.tile, u = prog.u;
    if (of !== c) {
      gl.activeTexture(gl.TEXTURE0);
      gl.deleteTexture(lit);
      gl.deleteTexture(who);
      lit = load(c.lit, c.w, true);
      who = load(c.who, c.w, false);
      of = c;
    }
    gl.useProgram(prog.p);
    [o.col, o.hgt, lit, who].concat(ways ? o.way : []).forEach(function (t, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindSampler(i, null); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform1i(u.COL, 0);
    gl.uniform1i(u.HGT, 1);
    gl.uniform1i(u.LIT, 2);
    gl.uniform1i(u.WHO, 3);
    if (ways) gl.uniform1i(u.WAY, 4);
    var at = ways ? swing() : o.sun.at;
    gl.uniform2f(u.AT, at[0], at[1]);
    gl.uniform4f(u.FRAME, o.frame[0], o.frame[1], o.frame[2], o.frame[3]);
    gl.uniform4f(u.SIZE, o.h, o.at[0], o.at[1], Math.max(Math.round(Math.log(c.S * o.frame[2]) / Math.LN2), 0));
    gl.uniform4f(u.MEAN, 1 / 0.85 / c.mean[0], 1 / 0.95 / c.mean[1], o.sun.up, Math.sqrt(1 - o.sun.up * o.sun.up));
    gl.uniform3f(u.KEY, o.sun.key[0], o.sun.key[1], o.sun.key[2]);
    gl.uniform3f(u.OPEN, o.sun.open[0], o.sun.open[1], o.sun.open[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (var i = ways ? 4 : 3; i >= 0; i--) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    return true;
  };
  w.free = function () {
    if (gl.isContextLost()) return;
    scrap(gl, PSC, [prog]);
    gl.deleteTexture(lit);
    gl.deleteTexture(who);
  };
  return w;
}

/* ------------------------------------------------------------ a pass */

function pass(gl) {
  /* how high wool lies is drawn into halves of a float */
  if (!webgl2(gl) || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;

  var PSC = gl.getExtension('KHR_parallel_shader_compile');
  var reduce = program(gl, REDUCE, ['PIC', 'BOX', 'FLAT', 'GROUND', 'OWN', 'FIRST', 'WRAP', 'FADE', 'YARNA', 'YARNB', 'MID', 'CRISP']);
  var rise = program(gl, RISE, ['PIC', 'MAP', 'BOX', 'SUN']), yarn = rise && wool(gl);
  var vao = gl.createVertexArray();
  if (!reduce || !yarn || !vao) {
    scrap(gl, PSC, [reduce, rise]);
    gl.deleteVertexArray(vao);
    return null;
  }
  var progs = [reduce, rise];
  var most = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
  var dead = false, lost = false, freed = false, ok = false, asked = false;
  var k = { failed: false };

  /* a context once lost takes everything made on it along: this loom is
     over, whether or not the context comes back, and there is nothing
     left of it to delete (a context that has come back would only
     complain of being handed another's objects) */
  function gone() { dead = lost = true; }
  if (gl.canvas && gl.canvas.addEventListener) gl.canvas.addEventListener('webglcontextlost', gone);

  /* the picture's target and the stitch map: a texture and its framebuffer each */
  var pic = { t: null, f: null, w: 0, h: 0 };
  var map = { t: null, f: null, w: 0, h: 0 };
  /* and how high the cloth lies, one from the other by turns */
  var lie = [{ t: null, f: null, w: 0, h: 0 }, { t: null, f: null, w: 0, h: 0 }], rose = false;

  /* sized, or sized again: a new texture of fixed storage hung on the
     framebuffer, and the 2D texture and the framebuffers that were bound
     put back as they were */
  function size(s, w, h, filter, fmt) {
    var t0 = gl.getParameter(gl.TEXTURE_BINDING_2D);
    var d0 = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), r0 = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    if (s.t) gl.deleteTexture(s.t);
    else s.f = gl.createFramebuffer();
    s.t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, s.t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt || gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r0);
    gl.bindTexture(gl.TEXTURE_2D, t0);
    s.w = w;
    s.h = h;
  }

  k.ready = function () {
    if (dead || k.failed || gl.isContextLost()) return false;
    if (!ok) {
      var state = linked(gl, PSC, progs);
      k.failed = state < 0 || yarn.failed;
      ok = state > 0 && yarn.ready();
    }
    return ok;
  };

  k.target = function (w, h) {
    if (dead || gl.isContextLost()) return null;
    w = clamp(Math.round(w) || 1, 1, 8192);
    h = clamp(Math.round(h) || 1, 1, 8192);
    if (pic.w !== w || pic.h !== h) size(pic, w, h, gl.LINEAR);
    asked = true;
    return pic.f;
  };

  k.draw = function (o) {
    o = o || {};
    var W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    if (!k.ready() || !(W > 0 && H > 0) || (!o.flat && !asked) || !(o.cloth && o.cloth.lit)) return false;
    var cssW = o.cssW > 0 ? o.cssW : W, cssH = o.cssH > 0 ? o.cssH : H;
    var x = clamp(+o.x || 0, -1e6, 1e6), y = clamp(+o.y || 0, -1e6, 1e6);
    var kw = gauge().w, kh = gauge().h;

    /* the stitches the canvas touches, and two more all round for the
       legs and the tilt that reach past its edge. A box with more stitches
       than a texture can hold is no canvas: nothing is drawn for it, and
       nothing is touched */
    var i0 = Math.floor(x / kw), j0 = Math.floor(y / kh);
    var mw = Math.floor((x + cssW) / kw) - i0 + 5, mh = Math.floor((y + cssH) / kh) - j0 + 5;
    if (!(mw <= most && mh <= most)) return false;
    var newMap = map.w !== mw || map.h !== mh, newPic = !pic.t;
    if (newMap) size(map, mw, mh, gl.NEAREST);
    /* a plain colour reads no picture, but the sampler still wants a texture */
    if (newPic) size(pic, 2, 2, gl.LINEAR);

    /* Where the cloth goes on past the canvas, a picture cut off at the
       canvas's edge would be cut straight through its stitches: no cloth
       ends so. The stitches the edge cuts, and those beyond it, are
       knitted in the ground's colour instead, so the picture ends as
       knitting does, in whole stitches, the ground's heads rising between
       the last row's legs; and the cut itself falls in the ground's own
       yarn, the same on both sides of it. The point of a V shows two
       fifths of a row below its cell and its legs' heads two thirds of a
       row above: a row is the picture's only if the canvas holds that
       too. */
    var edges = o.ground ? String(o.sides || 'b') : '';
    var own = [
      edges.indexOf('l') < 0 ? -FAR : Math.ceil(x / kw - 0.02),
      edges.indexOf('t') < 0 ? -FAR : Math.ceil(y / kh + 0.63),
      edges.indexOf('r') < 0 ? FAR : Math.floor((x + cssW) / kw + 0.02) - 1,
      edges.indexOf('b') < 0 ? FAR : Math.floor((y + cssH) / kh - 0.38) - 1
    ];
    /* and the rows over which the picture gives way to the ground under it */
    var fade = edges.indexOf('b') < 0 ? 0 : clamp(+o.fade || 0, 0, cssH) / kh;

    /* what repeats, repeats in whole turns of every wave */
    var wv = waves(o.tile), nx = wv.nx, ny = wv.ny;

    gl.bindVertexArray(vao);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.disable(gl.SAMPLE_COVERAGE);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.colorMask(true, true, true, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindSampler(0, null);

    /* the picture to the stitch map; what was only now made is cleared
       first, which spares a browser that tracks such things the work of
       doing it itself */
    if (newPic) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pic.f);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.f);
    if (newMap) gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(0, 0, mw, mh);
    gl.useProgram(reduce.p);
    gl.bindTexture(gl.TEXTURE_2D, pic.t);
    gl.uniform1i(reduce.u.PIC, 0);
    gl.uniform1f(reduce.u.CRISP, 1);
    gl.uniform4f(reduce.u.BOX, ((i0 - 2) * kw - x) / cssW, ((j0 - 2) * kh - y) / cssH, kw / cssW, kh / cssH);
    if (o.flat) gl.uniform4f(reduce.u.FLAT, clamp(+o.flat[0] || 0, 0, 1), clamp(+o.flat[1] || 0, 0, 1), clamp(+o.flat[2] || 0, 0, 1), 1);
    else gl.uniform4f(reduce.u.FLAT, 0, 0, 0, 0);
    if (o.ground) gl.uniform4f(reduce.u.GROUND, clamp(+o.ground[0] || 0, 0, 1), clamp(+o.ground[1] || 0, 0, 1), clamp(+o.ground[2] || 0, 0, 1), 1);
    else gl.uniform4f(reduce.u.GROUND, 0, 0, 0, 0);
    gl.uniform4i(reduce.u.OWN, own[0], own[1], own[2], own[3]);
    gl.uniform2i(reduce.u.FIRST, i0 - 2, j0 - 2);
    gl.uniform4i(reduce.u.WRAP, nx, ny, nx * Math.floor((1 << 24) / nx), ny * Math.floor((1 << 24) / ny));
    gl.uniform2f(reduce.u.FADE, own[3] + 1 - fade, fade);
    var yoke = edges.indexOf('b') >= 0 && o.sweater && o.sweater.yarns ? o.sweater : null;
    var ya = yoke ? yoke.yarns[0] || [] : [], yb = yoke ? yoke.yarns[1] || [] : [];
    gl.uniform4f(reduce.u.YARNA, clamp(+ya[0] || 0, 0, 1), clamp(+ya[1] || 0, 0, 1), clamp(+ya[2] || 0, 0, 1), yoke ? 1 : 0);
    gl.uniform3f(reduce.u.YARNB, clamp(+yb[0] || 0, 0, 1), clamp(+yb[1] || 0, 0, 1), clamp(+yb[2] || 0, 0, 1));
    var base = yoke && yoke.base > 0 ? Math.min(own[3], Math.floor(clamp(+yoke.base, -1e6, 1e6) / kh)) : own[3];
    gl.uniform3i(reduce.u.MID, yoke ? Math.floor(clamp(+yoke.mid || 0, -1e6, 1e6) / kw) : 0, base, yoke && yoke.winter ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    var day = o.sun || sunny(clamp(+(o.look || [])[1] || 0, 0, 1)), was = map.t;
    day = { key: day.key, open: day.open, up: day.up, at: swing(day.at) };
    var keep = o.keep && rose;
    lie.forEach(function (l) { if (l.w !== mw || l.h !== mh) { size(l, mw, mh, gl.LINEAR, gl.RGBA16F); keep = false; } });
    rose = true;
    gl.useProgram(rise.p);
    gl.uniform1i(rise.u.PIC, 0);
    gl.uniform1i(rise.u.MAP, 1);
    gl.uniform4f(rise.u.BOX, ((i0 - 2) * kw - x) / cssW, ((j0 - 2) * kh - y) / cssH, kw / cssW, kh / cssH);
    if (keep) was = lie[1].t;
    else for (var n = 0; n < 4; n++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, lie[n % 2].f);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, was);
      gl.uniform4f(rise.u.SUN, day.at[0], day.at[1], Math.sqrt(1 - day.up * day.up) / day.up, n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      was = lie[n % 2].t;
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    /* nobody sees what the ground covers (under) */
    var seen = cover < 1e8 ? clamp(Math.ceil((cover - y) / cssH * H) + 2, 1, H) : H;
    if (seen < H) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, H - seen, W, seen); }
    var laid = yarn.draw({ col: map.t, hgt: was, at: [i0 - 2, j0 - 2], frame: [x / kw, y / kh, cssW / (W * kw), cssH / (H * kh)], h: H, tile: o.cloth, sun: day });
    if (seen < H) gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    return laid;
  };

  k.free = function () {
    if (freed) return;
    freed = dead = true;
    if (gl.canvas && gl.canvas.removeEventListener) gl.canvas.removeEventListener('webglcontextlost', gone);
    if (!lost) {
      scrap(gl, PSC, progs);
      gl.deleteTexture(pic.t);
      gl.deleteFramebuffer(pic.f);
      gl.deleteTexture(map.t);
      gl.deleteFramebuffer(map.f);
      lie.forEach(function (l) { gl.deleteTexture(l.t); gl.deleteFramebuffer(l.f); });
      yarn.free();
      gl.deleteVertexArray(vao);
    }
    pic.t = pic.f = map.t = map.f = null;
    pic.w = pic.h = map.w = map.h = 0;
  };

  return k;
}

/* ------------------------------------------------------- the embroidery */
/* Words are sewn through the knitting, not knitted into it: padded satin
   stitch, the way a name is worked on a sweater. The letters are padded
   out into a low dome; floss is laid across them side by side, aslant,
   and rides up over the padding; and, where the caller names one, a
   tight thread of another colour is couched round the edge, over the
   ends of the floss, so that pale letters keep their outline on a pale
   ground. The floss, the padding, the edge thread and the shadow are
   cut from the lettering's own size and the screen's pixels; where the
   floss lies is read from the stitch: the cloth's own relief under every
   pixel of it (RELIEF, the fabric's), so that the thread rises and falls
   with the knitting it is sewn into. */

/* every length the mask and the floss share, in CSS px: how far a glyph
   is plumped so that a hairline can carry thread, the width of the edge
   thread, how soft the copy is that the padding is raised from, how soft
   the shadow's and how far that is cast (close and short: the lettering
   lies in the cloth, not over it), and how far past a glyph's own ink
   the last of it can fall */
function cut(size, px) {
  size = clamp(+size || 16, 4, 512);
  px = clamp(+px || 1, 0.5, 8);
  var plump = 0.012 * size + 0.1, cord = 0.012 * size + 0.55;
  var soft = 0.05 * size, dim = 0.012 * size + 0.18, cast = 0.026 * size + 0.22;
  return {
    size: size, px: px, plump: plump, cord: cord, soft: soft, dim: dim, cast: cast,
    reach: plump + cord + cast + 2.6 * dim + 2 / px
  };
}

/* the most that can be: what a caller leaves free round its lettering */
function reach(size) {
  return cut(size, 1).reach;
}

/* what ink() last painted on each mask: a thread reads a mask again only
   when this has moved on */
var inked = new WeakMap();
var stamp = 0;

/* The mask. On black, each channel added to the others and none in the
   way of another:
     red    the glyphs, plumped: where the floss lies
     green  the glyphs as they are: what the padding is raised from
     blue   the glyphs plumped once more by the width of the edge thread:
            the whole silhouette
   All three are sharp. Nothing is blurred here: a canvas has no blur but
   a shadow's, and no two browsers cast a text's shadow alike, so the
   thread softens what it needs itself.
   A run is drawn whole where the canvas can space letters itself;
   elsewhere letter by letter, each where the run up to and with it ends,
   less its own width, which keeps the kerning. */
function ink(ctx, runs, o) {
  var c = ctx.canvas, px = clamp(+(o && o.px) || 1, 0.5, 8);
  /* sewn without an edge thread, the silhouette is the floss's own */
  var rim = !(o && o.rim === false);
  var spaced = typeof ctx.letterSpacing === 'string';
  var box = [1e9, 1e9, -1e9, -1e9], blind = false, most = 0, far = 0;
  runs = runs || [];
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (typeof ctx.filter === 'string') ctx.filter = 'none';
  ctx.shadowColor = 'rgba(0, 0, 0, 0)';
  ctx.shadowBlur = ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (typeof ctx.direction === 'string') ctx.direction = 'ltr';
  for (var r = 0; r < runs.length; r++) {
    var run = runs[r], text = String(run.text === undefined ? '' : run.text);
    var g = cut(run.size, px), gap = +run.spacing || 0, y = +run.y || 0;
    var bits = [], i, cord = rim ? g.cord : 0;
    if (run.line || run.dot || run.ring) {
      most = Math.max(most, g.size);
      far = Math.max(far, g.reach);
      shape(ctx, run, g, box, cord);
      continue;
    }
    ctx.font = run.font;
    if (spaced) ctx.letterSpacing = gap + 'px';
    if (spaced || !gap) bits.push([text, +run.x || 0]);
    else {
      var each = Array.from(text), upto = '';
      for (i = 0; i < each.length; i++) {
        upto += each[i];
        bits.push([each[i], (+run.x || 0) + ctx.measureText(upto).width - ctx.measureText(each[i]).width + i * gap]);
      }
    }
    /* lettering that only cuts its way through what is painted before it
       (an underline's thread, which stops short of every letter it would
       cross): painted out, all three channels, as wide as its edge thread
       reaches and as far again as it asks */
    if (run.clear) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = ctx.strokeStyle = '#000';
      ctx.lineWidth = 2 * (g.plump + cord + Math.max(+run.clear || 0, 0));
      for (i = 0; i < bits.length; i++) {
        ctx.strokeText(bits[i][0], bits[i][1], y);
        ctx.fillText(bits[i][0], bits[i][1], y);
      }
      ctx.globalCompositeOperation = 'lighter';
      continue;
    }
    most = Math.max(most, g.size);
    far = Math.max(far, g.reach);
    /* the ink's own box, and a hair more for what a browser's measure may miss */
    for (i = 0; i < bits.length; i++) {
      var m = ctx.measureText(bits[i][0]), x = bits[i][1], hair = 1 + Math.abs(gap);
      if (!(m.actualBoundingBoxLeft > -1e6 && m.actualBoundingBoxRight > -1e6 && m.actualBoundingBoxAscent > -1e6 && m.actualBoundingBoxDescent > -1e6)) blind = true;
      else {
        box[0] = Math.min(box[0], x - m.actualBoundingBoxLeft - hair);
        box[1] = Math.min(box[1], y - m.actualBoundingBoxAscent - hair);
        box[2] = Math.max(box[2], x + m.actualBoundingBoxRight + hair);
        box[3] = Math.max(box[3], y + m.actualBoundingBoxDescent + hair);
      }
    }
    var rounds = [['#f00', 2 * g.plump], ['#0f0', 0], ['#00f', 2 * (g.plump + cord)]];
    for (var k = 0; k < 3; k++) {
      ctx.fillStyle = ctx.strokeStyle = rounds[k][0];
      ctx.lineWidth = rounds[k][1];
      for (i = 0; i < bits.length; i++) {
        if (rounds[k][1] > 0) ctx.strokeText(bits[i][0], bits[i][1], y);
        ctx.fillText(bits[i][0], bits[i][1], y);
      }
    }
  }
  ctx.restore();
  if (box[0] > box[2]) box = [0, 0, 0, 0];
  else box = [box[0] - far, box[1] - far, box[2] + far, box[3] + far];
  if (blind) box = null;
  inked.set(c, { n: ++stamp, box: box, size: most || 16, px: px, rim: rim });
  return box ? { left: box[0], top: box[1], right: box[2], bottom: box[3] } : null;
}

/* What is sewn and is not lettering, painted as lettering is, each
   channel as wide as its round asks: a line of thread (an underline),
   whole or in running stitches, with round ends; a padded dot; a ring.
   Lengths in CSS px, the run's size cutting the plump and the edge as a
   font size does */
function shape(ctx, run, g, box, cord) {
  var rounds = [['#f00', 2 * g.plump], ['#0f0', 0], ['#00f', 2 * (g.plump + cord)]], k, v, w;
  var dash = run.dash && run.dash.length === 2 && run.dash[0] > 0 && run.dash[1] > 0 ? [+run.dash[0], +run.dash[1]] : [];
  for (k = 0; k < 3; k++) {
    ctx.fillStyle = ctx.strokeStyle = rounds[k][0];
    ctx.beginPath();
    if (run.line) {
      v = run.line;
      w = Math.max(+run.width || 1, 0.25);
      ctx.setLineDash(dash);
      ctx.lineDashOffset = 0;
      ctx.lineWidth = w + rounds[k][1];
      ctx.moveTo(+v[0], +v[1]);
      ctx.lineTo(+v[2], +v[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (run.dot) {
      v = run.dot;
      ctx.arc(+v[0], +v[1], Math.max(+v[2], 0.25), 0, 2 * Math.PI);
      ctx.fill();
      if (rounds[k][1] > 0) {
        ctx.lineWidth = rounds[k][1];
        ctx.stroke();
      }
    } else {
      v = run.ring;
      ctx.lineWidth = Math.max(+run.width || 1, 0.25) + rounds[k][1];
      ctx.arc(+v[0], +v[1], Math.max(+v[2], 0.25), 0, 2 * Math.PI);
      ctx.stroke();
    }
  }
  var reach = run.line ? Math.max(+run.width || 1, 0.25) / 2 : run.dot ? +run.dot[2] : +run.ring[2] + Math.max(+run.width || 1, 0.25) / 2;
  var x0 = run.line ? Math.min(+run.line[0], +run.line[2]) : +v[0], x1 = run.line ? Math.max(+run.line[0], +run.line[2]) : +v[0];
  var yc = +v[1], hair = 1;
  box[0] = Math.min(box[0], x0 - reach - hair);
  box[1] = Math.min(box[1], yc - reach - hair);
  box[2] = Math.max(box[2], x1 + reach + hair);
  box[3] = Math.max(box[3], yc + reach + hair);
}

/* The softening, once for each mask and not once a frame: a bell laid
   over the green channel, wide, for the padding, and one over the blue,
   narrow, for the shadow, each first across and then down, by as many
   taps as keep them a pixel and a half apart. Red and blue pass through.
   What comes out is what the floss reads:
     red    where the floss lies          green  the padding, soft
     blue   the silhouette                alpha  the shadow, soft
   Past the box there is nothing to soften, and nothing is. */
var SOFTEN = `#version 300 es
precision highp float;
uniform highp sampler2D SRC;
uniform vec4 BOX;       /* left, top, right, bottom: device px of the mask, counted as its rows are */
uniform vec4 STEP;      /* xy: one tap of the padding's bell to the next, in uv; zw: of the shadow's */
uniform vec4 HOW;       /* xy: a device px in uv; z: taps each way; w: 0 on the way across, 1 on the way down */
out vec4 o;
void main() {
  vec2 f = gl_FragCoord.xy;
  o = vec4(0.0);
  if (f.x < BOX.x || f.y < BOX.y || f.x > BOX.z || f.y > BOX.w) return;
  vec2 uv = f * HOW.xy;
  vec4 c = textureLod(SRC, uv, 0.0);
  float g = 0.0, a = 0.0, sum = 0.0;
  for (int i = -40; i <= 40; i++) {
    float k = float(i);
    if (abs(k) > HOW.z) continue;
    float r = k / HOW.z;
    float w = exp(-3.38 * r * r);
    vec4 wide = textureLod(SRC, uv + k * STEP.xy, 0.0);
    vec4 near = textureLod(SRC, uv + k * STEP.zw, 0.0);
    g += w * wide.g;
    a += w * mix(near.b, near.a, HOW.w);
    sum += w;
  }
  o = vec4(c.r, g / sum, c.b, a / sum);
}`;

/* The floss. Units: device px, y down, as the mask is laid; heights in
   device px.

   Four taps stand round the pixel on its diagonals and give, for every
   channel at once, a mean and a slope. From the soft green they give the
   padding: its height, eased off toward the top so that where strokes
   meet it levels out, and its slope. From the two sharp channels they
   give the edge thread: a ridge that is high where the silhouette has
   begun and the floss has not.

   The floss runs up to the right, across the light, so that every thread
   has a lit side and the sheen has the whole dome to travel over. A
   thread is one turn of the phase w; the padding's height is added to
   the phase, so the threads bow as they ride over it, and by more or
   less as the pointer tilts the cloth. A thread's roundness is written
   as the first two terms of its series and not as a saw, so the groove
   between two threads is no step and nothing in it can crawl; where the
   threads crowd closer than the pixels can hold (small lettering, a
   steep flank) the terms fade and the floss lies flat. Its ends are the
   threads' own: the floss reaches a little further under the edge thread
   at the middle of each thread than at its sides, and there the pointer
   moves nothing, for an end is sewn down.

   The light is the fabric's, and the exposure is set from outside so
   that a flat stretch of lit floss comes back the colour it was given;
   past that a shoulder rolls off toward white, keeping the hue.

   SEW: rib and groove, the threads' roundness and the dark between them;
   ride, how far the floss follows the slope of the cloth under it, and
   sink, how much darker it lies in the cloth's hollows (both less under
   padded lettering, which stands off the cloth); hug, the crease the
   cloth is drawn into all round; bite, how much of a fine thread the
   cloth closes over where it goes down between two legs; fine, the
   roundness of the threads in fine lettering, and cord, the roundness of
   its one thread to a stroke; gloss, the white in a dark thread's sheen
   (a pale one has little need of it); pitch, the narrowest a thread is
   drawn, in device px. */
var SEW = { rib: 0.40, groove: 0.6, amb: 1.0, sheen: 0.55, knee: 0.7, flat: 0.93, bow: 1.3, ride: 0.5, sink: 0.26, hug: 0.34, bite: 0.5, fine: 0.8, cord: 0.36, gloss: 0.11, pitch: 4.4 };

var FLOSS = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D MASK;
uniform vec4 BOX;       /* past this nothing of the lettering falls: left, top, right, bottom; device px, y down */
uniform vec4 DIM;       /* xy: a device px in the mask's uv; z: the output's height; w: how far out the four taps stand */
uniform vec4 PAD;       /* x: the padding's height; y: the edge thread's; z: threads to a device px; w: how far the padding carries them */
uniform vec3 LIGHT;     /* toward the key light: x right, y down, z to the eye; unit */
uniform vec3 HALF;      /* halfway between the light and the eye; unit */
uniform vec4 CAST;      /* xy: from a point toward what shades it, in uv; z: the shadow's depth; w: how much of the threads' roundness lettering this small shows */
uniform vec4 THREAD;    /* rgb: the floss, exposed; a: the white in its sheen */
uniform vec4 EDGE;      /* the edge thread, likewise */
uniform vec3 KEY;       /* the key light's colour */
uniform vec3 FILL;      /* the fill's */
uniform vec4 GRID;      /* xy: where on the page's lattice the picture's corner lies, in stitches and rows; zw: stitches and rows to a device px */
uniform vec4 CLOTH;     /* x: a row's height in stitch widths; y: device px to a stitch; z: how far the thread follows the cloth's relief; w: how far it sinks in its hollows */
uniform vec4 WX;        /* the hand's wander, as the fabric has it: its frequencies across */
uniform vec4 WY;        /* and down */
uniform vec4 LAY;       /* x: 1 where an edge thread is couched round, 0 where the floss ends in the cloth; y: the crease all round, how deep; z: how much of the floss's weight a hollow takes; w: spare */
uniform vec3 SHADE;     /* the cloth in the lettering's shade */
out vec4 o;

const vec2 TD = vec2(0.9397, -0.3420);    /* the floss runs this way */
const vec2 TN = vec2(0.3420, 0.9397);     /* and is counted this way */
${LEGS}
${RELIEF}
const float RIB = ${SEW.rib.toFixed(4)}, GROOVE = ${SEW.groove.toFixed(4)}, AMB = ${SEW.amb.toFixed(4)}, SHEEN = ${SEW.sheen.toFixed(4)}, KNEE = ${SEW.knee.toFixed(4)}, BOW = ${SEW.bow.toFixed(4)};

void main() {
  vec2 p = vec2(gl_FragCoord.x, DIM.z - gl_FragCoord.y);
  o = vec4(0.0);
  /* past the box nothing can fall, not even the shadow: no tap is spent */
  if (p.x < BOX.x || p.y < BOX.y || p.x > BOX.z || p.y > BOX.w) return;
  vec2 uv = p * DIM.xy;
  vec4 m = textureLod(MASK, uv, 0.0);

  /* what the lettering does to the cloth it is sewn into. A thread
     drawn tight pulls the cloth down with it, so a crease runs all round
     the lettering, close in and deepest at its very edge; and over that
     the shadow it casts away from the light, short, for the floss stands
     no higher than a thread or two */
  float hug = LAY.y * smoothstep(0.04, 0.62, m.a);
  float sh = 1.0 - (1.0 - CAST.z * smoothstep(0.1, 0.9, textureLod(MASK, uv + CAST.xy, 0.0).a)) * (1.0 - hug);
  if (m.b <= 0.0) {
    o = vec4(SHADE * sh, sh);
    return;
  }

  /* the cloth under this pixel, the very stitch the loom knits there: its
     height, 0 in a hollow and 1 on a leg's back, and its slope. The floss
     is sewn through it, so it rides up over every leg and dips between
     them, and takes the cloth's light and shade as it goes */
  vec2 st = GRID.xy + p * GRID.zw;
  float w1 = sin(st.x * WX.x + st.y * WY.x);
  float w2 = sin(st.x * WX.y - st.y * WY.y + 1.3 * w1);
  vec2 jit = sin(vec2(st.x * WX.z + st.y * WY.z + 2.0 * w2, st.x * WX.w - st.y * WY.w + 1.0));
  st += vec2(0.034 * w1, 0.030 * w2) + 0.016 * jit;
  float fat = 1.0 + 0.045 * jit.x * jit.y;
  float k0 = relief(st, CLOTH.x, fat);
  vec2 dk = vec2(relief(st + vec2(GRID.z, 0.0), CLOTH.x, fat), relief(st + vec2(0.0, GRID.w), CLOTH.x, fat)) - k0;
  dk = clamp(dk * CLOTH.y, -1.5, 1.5) * CLOTH.z;
  float hollow = 1.0 - smoothstep(0.08, 0.62, (k0 - ZFLOOR) / 0.62);

  vec2 e = DIM.w * DIM.xy;
  vec3 ta = textureLod(MASK, uv - e, 0.0).rgb;
  vec3 tb = textureLod(MASK, uv + vec2(e.x, -e.y), 0.0).rgb;
  vec3 tc = textureLod(MASK, uv + vec2(-e.x, e.y), 0.0).rgb;
  vec3 td = textureLod(MASK, uv + e, 0.0).rgb;
  vec3 avg = 0.25 * (ta + tb + tc + td);
  vec3 gx = (tb + td - ta - tc) * (0.25 / DIM.w);
  vec3 gy = (tc + td - ta - tb) * (0.25 / DIM.w);

  /* the padding: its height, 0..1, and its slope */
  float t = clamp((avg.g - 0.20) / 0.60, 0.0, 1.0);
  float h = t * (2.0 - t);
  vec2 dh = vec2(gx.g, gy.g) * (2.0 * (1.0 - t) / 0.60);
  vec2 rise = dh * PAD.x;

  /* the floss: where in its thread this pixel lies, and how wide a
     thread comes out here once the padding has bent it */
  vec2 fq = TN * PAD.z + PAD.w * dh;
  float lp = inversesqrt(max(dot(fq, fq), 1e-6));
  float a1 = smoothstep(2.4, 4.4, lp) * CAST.w, a2 = smoothstep(4.0, 7.0, lp) * CAST.w;
  float w = dot(p, TN) * PAD.z + PAD.w * h;
  float wi = floor(w);
  float ang = 6.2832 * (w - wi - 0.5);
  float s1 = sin(ang), c1 = cos(ang);
  float lean = 0.6366 * s1 * (a1 - a2 * c1);
  float crown = 0.4053 * (a1 * c1 - 0.25 * a2 * (2.0 * c1 * c1 - 1.0));
  /* each thread two numbers of its own; across the groove, over a pixel
     and a half, they pass into the next thread's, so that a thread sliding
     under the pointer carries them along and nothing jumps */
  float wj = floor(w - 0.5);
  uvec2 n = uvec2(uint(int(wj) + 65536)) + uvec2(0u, 1u);
  n *= 0x9e3779b9u;
  n ^= n >> 15u;
  n *= 0x2c1b3c6du;
  n ^= n >> 12u;
  n *= 0x297a2d39u;
  n ^= n >> 15u;
  float zone = clamp(0.75 / lp, 0.04, 0.5);
  float next = smoothstep(0.5 - zone, 0.5 + zone, w - 0.5 - wj);
  float own = mix(float(n.x >> 24u), float(n.y >> 24u), next) / 255.0;
  float other = mix(float((n.x >> 12u) & 255u), float((n.y >> 12u) & 255u), next) / 255.0;

  vec3 nf = normalize(vec3(fq * (lp * lean * RIB) - rise - dk, 1.0));
  float ndl = dot(nf, LIGHT);
  float wrap = clamp((ndl + 0.2) / 1.2, 0.0, 1.0);
  float dif = wrap * wrap * (3.0 - 2.0 * wrap);
  float ao = (1.0 + GROOVE * crown) * (1.0 - 0.30 * CAST.w * (1.0 - h)) * (1.0 - CLOTH.w * hollow);
  /* the sheen runs along the thread: brightest where the thread, climbing
     the padding, lies square to the light's half-way */
  float lift = dot(rise + dk, TD) + 0.12 * CAST.w * (other - 0.5);
  float th = (dot(TD, HALF.xy) + lift * HALF.z) * inversesqrt(1.0 + lift * lift);
  float sn = max(1.0 - th * th, 0.0);
  sn *= sn;
  sn *= sn;
  sn *= sn;
  sn *= sn;
  sn *= sn;
  float sheen = sn * smoothstep(-0.15, 0.35, ndl) * (1.0 + 1.2 * crown) * SHEEN;
  /* in its own shade a thread is deeper in colour, not greyer */
  vec3 deep = THREAD.rgb * THREAD.rgb / max(dot(THREAD.rgb, vec3(0.3333)), 1e-4);
  vec3 floss = mix(THREAD.rgb, deep, 0.7 * clamp(1.0 - 2.0 * dif, 0.0, 1.0)) * (1.0 + 0.07 * CAST.w * (own - 0.5));
  vec3 face = floss * (FILL * (AMB * ao) + KEY * (dif * (0.5 + 0.5 * ao))) + KEY * (THREAD.rgb * 1.2 + THREAD.a) * sheen;

  /* the edge thread: a ridge between the silhouette's edge and the floss's */
  float ridge = avg.b * (1.0 - avg.r);
  vec2 dr = vec2(gx.b, gy.b) * (1.0 - avg.r) - avg.b * vec2(gx.r, gy.r);
  vec3 nc = normalize(vec3(-dr * PAD.y - dk, 1.0));
  float cw = clamp((dot(nc, LIGHT) + 0.2) / 1.2, 0.0, 1.0);
  float glint = max(dot(nc, HALF), 0.0);
  glint *= glint;
  glint *= glint;
  glint *= glint;
  glint *= glint;
  vec3 cord = EDGE.rgb * (1.0 - CLOTH.w * hollow) * (FILL * (AMB * (0.7 + 0.3 * ridge)) + KEY * (cw * cw * (3.0 - 2.0 * cw)))
    + KEY * (EDGE.rgb * 1.2 + EDGE.a) * (glint * 0.5);

  /* where the floss gives way to the edge thread: its ends are scalloped,
     thread by thread, and stay where they go into the cloth: they are
     counted with the cloth at rest, whatever the pointer does to the bow
     of the threads above them. Lettering too small for scallops keeps the
     edge it was drawn with, so no hairline is eaten */
  float ce = cos(6.2832 * (fract(dot(p, TN) * PAD.z + BOW * h) - 0.5));
  float end = 0.4053 * (a1 * ce - 0.25 * a2 * (2.0 * ce * ce - 1.0));
  float cf = clamp((mix(m.r, avg.r, 0.5 * CAST.w) - 0.5 + 0.6 * end) * (1.0 + 1.4 * CAST.w) + 0.5, 0.0, 1.0);
  vec3 col = mix(face, mix(cord, face, cf), LAY.x);
  /* the lettering's whole silhouette: out to the edge thread, or, sewn
     without one, the floss's own scalloped ends, each going down into the
     cloth */
  float body = mix(cf, m.b, LAY.x);
  float pk = max(max(col.r, col.g), col.b);
  col *= (pk > KNEE ? 1.0 - (1.0 - KNEE) * exp(-(pk - KNEE) / (1.0 - KNEE)) : pk) / max(pk, 1e-4);
  col = sqrt(max(col, 0.0));
  /* a thread is thinnest where it goes down between two legs: the cloth
     closes over a little of it there */
  body *= 1.0 - LAY.z * hollow * (1.0 - m.g);
  o = vec4(col * body + SHADE * (sh * (1.0 - body)), body + sh * (1.0 - body));
}`;

/* what a flat stretch of floss sends back under this light, thread by
   thread and channel by channel, and what the top of the edge thread
   does: the shader's own sums, done here once a draw, so that the
   exposure can give each thread back the colour it was given */
function level(light, half, c, a1, a2) {
  var floss = [0, 0, 0], cord = [0, 0, 0], N = 16, i, ch;
  var th = 0.9397 * half[0] - 0.3420 * half[1];
  var sn = Math.pow(Math.max(1 - th * th, 0), 32);
  for (i = 0; i < N; i++) {
    var ang = 2 * Math.PI * ((i + 0.5) / N - 0.5), s1 = Math.sin(ang), c1 = Math.cos(ang);
    var lean = 0.6366 * s1 * (a1 - a2 * c1) * SEW.rib;
    var crown = 0.4053 * (a1 * c1 - 0.25 * a2 * (2 * c1 * c1 - 1));
    var nx = 0.3420 * lean, ny = 0.9397 * lean;
    var ndl = (nx * light[0] + ny * light[1] + light[2]) / Math.hypot(nx, ny, 1);
    var dif = ramp(-0.2, 1, ndl), ao = 1 + SEW.groove * crown;
    var sheen = sn * ramp(-0.15, 0.35, ndl) * (1 + 1.2 * crown) * SEW.sheen;
    for (ch = 0; ch < 3; ch++) floss[ch] += (c.fill[ch] * SEW.amb * ao + c.key[ch] * (dif * (0.5 + 0.5 * ao) + 1.2 * sheen)) / N;
  }
  for (ch = 0; ch < 3; ch++) cord[ch] = c.fill[ch] * SEW.amb + c.key[ch] * ramp(-0.2, 1, light[2]);
  return { floss: floss, cord: cord };
}

/* a thread's colour as the shader wants it: squared, and lifted by what
   the shoulder will take back, over what a flat stretch sends back; and
   after it the white in its sheen */
function expose(col, flat, k) {
  var lin = [0, 0, 0], pk = 1e-4, i;
  for (i = 0; i < 3; i++) {
    var v = clamp(+col[i] || 0, 0, 1);
    lin[i] = v * v;
    pk = Math.max(pk, lin[i]);
  }
  var want = Math.min(pk, 0.97), knee = SEW.knee;
  var gain = k * (want > knee ? knee - (1 - knee) * Math.log((1 - want) / (1 - knee)) : want) / pk;
  return [lin[0] * gain / flat[0], lin[1] * gain / flat[1], lin[2] * gain / flat[2], (0.012 + SEW.gloss * (1 - pk) * (1 - pk)) * gain * 3 / (flat[0] + flat[1] + flat[2])];
}

/* ----------------------------------------------------------- a thread */

function thread(gl) {
  if (!webgl2(gl)) return null;

  var PSC = gl.getExtension('KHR_parallel_shader_compile');
  var soften = program(gl, SOFTEN, ['SRC', 'BOX', 'STEP', 'HOW']);
  var sewn = program(gl, FLOSS, ['MASK', 'BOX', 'DIM', 'PAD', 'LIGHT', 'HALF', 'CAST', 'THREAD', 'EDGE', 'KEY', 'FILL', 'GRID', 'CLOTH', 'WX', 'WY', 'LAY', 'SHADE']);
  var vao = gl.createVertexArray(), frame = gl.createFramebuffer();
  if (!soften || !sewn || !vao || !frame) {
    scrap(gl, PSC, [soften, sewn]);
    gl.deleteVertexArray(vao);
    gl.deleteFramebuffer(frame);
    return null;
  }
  var progs = [soften, sewn];
  var most = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
  var dead = false, lost = false, freed = false, ok = false;
  var t = { failed: false };

  /* The masks it has read, softened, each in a texture of its own, the
     one drawn last at the end. They are kept for as long as they are
     drawn, however many they are: a page sews a score of labels from one
     thread every frame the pointer moves, and to drop one of them is to
     read and soften it again the next frame, and the one dropped for it
     the frame after. Only past ROOM bytes of texture is room made, and
     then only of masks nobody has drawn for a second and since room was
     last made; a mask that is still being drawn is never dropped. */
  var kept = new Map();
  var ROOM = 64 * 1048576;
  var held = 0, drawn = 0, swept = 0;

  function gone() {
    dead = lost = true;
    kept.clear();
    held = 0;
  }
  if (gl.canvas && gl.canvas.addEventListener) gl.canvas.addEventListener('webglcontextlost', gone);

  function sweep(now) {
    kept.forEach(function (m, mask) {
      if (held > ROOM && m.n < swept && m.at < now - 1000) t.forget(mask);
    });
    swept = drawn;
  }

  function sheet(w, h) {
    var x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    if (w) gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    return x;
  }

  function plain() {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* a mask is read when it is new, when ink() has painted it again, or
     when it or its lettering has changed size: read as it is, softened
     across into a second sheet and down into the one that is kept. The
     pixel store is set plain for the reading and the framebuffers that
     were bound are bound again after, so the caller finds both as it
     left them. Leaves the kept sheet bound. */
  function read(mask, note, g) {
    var W = mask.width, H = mask.height;
    var wide = g.soft * g.px, near = g.dim * g.px;
    var key = [note.n, W, H, wide, near].join();
    var now = performance.now();
    var m = kept.get(mask);
    if (m) kept.delete(mask);
    else m = { t: null, key: '', bytes: 0, n: 0, at: 0 };
    kept.set(mask, m);
    m.n = ++drawn;
    m.at = now;
    if (m.key === key) {
      gl.bindTexture(gl.TEXTURE_2D, m.t);
      return;
    }
    held += 4 * W * H - m.bytes;
    m.bytes = 4 * W * H;
    if (held > ROOM) sweep(now);

    var names = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS];
    var want = [false, false, gl.NONE, 0, 0, 0];
    var was = names.map(function (q) { return gl.getParameter(q); });
    var buf = gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING);
    var d0 = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), r0 = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    if (buf) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    names.forEach(function (q, i) { gl.pixelStorei(q, want[i]); });
    var raw = sheet(0, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    plain();
    names.forEach(function (q, i) { gl.pixelStorei(q, was[i]); });
    if (buf) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buf);
    var half = sheet(W, H);
    plain();
    if (m.t) gl.deleteTexture(m.t);
    m.t = sheet(W, H);
    plain();
    m.key = key;

    /* the box the lettering keeps within, and, for the way across, as
       much more as the way down will reach for */
    var b = note.box, s = note.px || g.px, taps = clamp(Math.ceil(2.6 * Math.max(wide, near) / 1.5), 2, 40);
    var box = b ? [Math.floor(b[0] * s), Math.floor(b[1] * s), Math.ceil(b[2] * s), Math.ceil(b[3] * s)] : [0, 0, W, H];
    var more = Math.ceil(2.6 * Math.max(wide, near)) + 2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, W, H);
    gl.useProgram(soften.p);
    gl.uniform1i(soften.u.SRC, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, half, 0);
    gl.bindTexture(gl.TEXTURE_2D, raw);
    gl.uniform4f(soften.u.BOX, box[0] - more, box[1] - more, box[2] + more, box[3] + more);
    gl.uniform4f(soften.u.STEP, 2.6 * wide / taps / W, 0, 2.6 * near / taps / W, 0);
    gl.uniform4f(soften.u.HOW, 1 / W, 1 / H, taps, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.t, 0);
    gl.bindTexture(gl.TEXTURE_2D, half);
    gl.uniform4f(soften.u.BOX, box[0], box[1], box[2], box[3]);
    gl.uniform4f(soften.u.STEP, 0, 2.6 * wide / taps / H, 0, 2.6 * near / taps / H);
    gl.uniform4f(soften.u.HOW, 1 / W, 1 / H, taps, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r0);
    gl.deleteTexture(raw);
    gl.deleteTexture(half);
    gl.bindTexture(gl.TEXTURE_2D, m.t);
  }

  t.ready = function () {
    if (dead || t.failed || gl.isContextLost()) return false;
    if (!ok) {
      var state = linked(gl, PSC, progs);
      t.failed = state < 0;
      ok = state > 0;
    }
    return ok;
  };

  t.draw = function (o) {
    o = o || {};
    var mask = o.mask;
    if (!t.ready() || !mask || !(mask.width > 0 && mask.height > 0) || mask.width > most || mask.height > most) return false;
    var note = inked.get(mask) || { n: 0, box: null, size: 0, px: 0 };
    var w = o.w >= 1 ? Math.round(o.w) : mask.width, h = o.h >= 1 ? Math.round(o.h) : mask.height;
    var px = clamp(+o.px || note.px || 1, 0.5, 8);
    var g = cut(+o.size || note.size, px), S = g.size * px;
    var pt = aimed(o);
    var light = sun(pt, +o.time || 0, !!o.still);
    var c = tints(o.look, 1);
    var hl = Math.hypot(light[0], light[1], light[2] + 1);
    var half = [light[0] / hl, light[1] / hl, (light[2] + 1) / hl];
    /* a thread is this many device px across: as fine as the pixels can
       show, coarser as the lettering grows; and lettering too small to
       show threads at all is sewn flat */
    var pitch = Math.max(0.032 * S, SEW.pitch), round = Math.max(ramp(14, 30, g.size), SEW.fine), dome = ramp(12, 46, g.size);
    /* fine lettering is one thread to a stroke: it has a thread's own roundness, if no padding under it */
    var lift = Math.max(dome, SEW.cord);
    var flat = level(light, half, c, round * ramp(2.4, 4.4, pitch), round * ramp(4, 7, pitch));
    /* a dome's lit side stands above its flat top, so the top is set a
       little under the colour given; flat lettering is given it outright */
    var floss = expose(o.thread || [0.965, 0.953, 0.925], flat.floss, 1 - (1 - SEW.flat) * dome);
    var edge = expose(o.edge || o.thread || [0.15, 0.17, 0.25], flat.cord, 1);
    /* the cloth it is sewn into: where the picture lies on the page's
       lattice, if the caller says where, and the stitch there. Fine thread
       lies close on the cloth and follows it; padded lettering stands off
       it and follows it less */
    var on = o.x !== undefined && o.y !== undefined && o.cloth !== false;
    var kw = gauge().w, kh = gauge().h, wv = waves(o.tile);
    var shade = o.shade || [0.045, 0.04, 0.06];
    var cord = g.cord * px;
    var bx = note.box, bs = note.px || px;

    gl.bindVertexArray(vao);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.disable(gl.SAMPLE_COVERAGE);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.colorMask(true, true, true, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindSampler(0, null);
    read(mask, note, g);

    gl.viewport(0, 0, w, h);
    gl.useProgram(sewn.p);
    gl.uniform1i(sewn.u.MASK, 0);
    if (bx) gl.uniform4f(sewn.u.BOX, Math.floor(bx[0] * bs), Math.floor(bx[1] * bs), Math.ceil(bx[2] * bs), Math.ceil(bx[3] * bs));
    else gl.uniform4f(sewn.u.BOX, 0, 0, w, h);
    gl.uniform4f(sewn.u.DIM, 1 / w, 1 / h, h, clamp(0.3 * cord, 0.75, 1.5));
    /* small lettering lies flat; the pointer tilts the cloth, and the
       threads bow the more over the padding the more it is seen from the side */
    gl.uniform4f(sewn.u.PAD, 0.05 * S * lift, 2.0 * cord, 1 / pitch, SEW.bow * (1 + 0.15 * pt[0] + 0.4 * pt[1]));
    gl.uniform3f(sewn.u.LIGHT, light[0], light[1], light[2]);
    gl.uniform3f(sewn.u.HALF, half[0], half[1], half[2]);
    gl.uniform4f(sewn.u.CAST, light[0] / 0.905 * g.cast * px / w, light[1] / 0.905 * g.cast * px / h, 0.36 + 0.14 * round, round);
    gl.uniform4f(sewn.u.THREAD, floss[0], floss[1], floss[2], floss[3]);
    gl.uniform4f(sewn.u.EDGE, edge[0], edge[1], edge[2], edge[3]);
    gl.uniform3f(sewn.u.KEY, c.key[0], c.key[1], c.key[2]);
    gl.uniform3f(sewn.u.FILL, c.fill[0], c.fill[1], c.fill[2]);
    gl.uniform4f(sewn.u.GRID, (+o.x || 0) / kw, (+o.y || 0) / kh, 1 / (kw * px), 1 / (kh * px));
    gl.uniform4f(sewn.u.CLOTH, clamp(kh / kw, 0.5, 1.2), kw * px, on ? SEW.ride * (1 - 0.6 * dome) : 0, on ? SEW.sink * (1 - 0.35 * dome) : 0);
    gl.uniform4f(sewn.u.WX, wv.x[0], wv.x[1], wv.x[2], wv.x[3]);
    gl.uniform4f(sewn.u.WY, wv.y[0], wv.y[1], wv.y[2], wv.y[3]);
    gl.uniform4f(sewn.u.LAY, o.edge && note.rim !== false ? 1 : 0, SEW.hug * (0.35 + 0.65 * dome), on ? SEW.bite * (1 - dome) : 0, 0);
    gl.uniform3f(sewn.u.SHADE, clamp(+shade[0] || 0, 0, 1), clamp(+shade[1] || 0, 0, 1), clamp(+shade[2] || 0, 0, 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    return true;
  };

  /* a mask that will not be drawn again gives its texture back */
  t.forget = function (mask) {
    var m = kept.get(mask);
    if (!m) return;
    if (m.t) gl.deleteTexture(m.t);
    held -= m.bytes;
    kept.delete(mask);
  };

  t.free = function () {
    if (freed) return;
    freed = dead = true;
    if (gl.canvas && gl.canvas.removeEventListener) gl.canvas.removeEventListener('webglcontextlost', gone);
    if (!lost) {
      kept.forEach(function (m) { if (m.t) gl.deleteTexture(m.t); });
      scrap(gl, PSC, progs);
      gl.deleteFramebuffer(frame);
      gl.deleteVertexArray(vao);
    }
    kept.clear();
    held = 0;
  };

  return t;
}

window.Knit = {
  gauge: function () { var g = gauge(); return { w: g.w, h: g.h }; },
  length: length,
  fit: fit,
  scene: scene,
  point: point,
  moving: moving,
  lead: lead,
  under: function (y) { cover = y; },
  pass: pass,
  wool: wool,
  sunny: sunny,
  reach: reach,
  ink: ink,
  thread: thread
};

})();
