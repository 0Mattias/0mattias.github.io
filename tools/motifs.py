"""Knit the small pictures that stand beside the page's entries.

Each is a chart, a letter to the stitch: a the sweater's first yarn, b its
second, a dot the cloth it is knitted into. They are knitted by the loom's
own fabric shader (knit.js, FABRIC), written out here in numpy step for
step, so no browser and no GPU are asked for: --check knits the sweater's
band the same way and compares it with the one the loom knitted
(stills/yoke-*.webp).

A motif is only its own stitches, clear everywhere else: the page's cloth
shows round it. Each look's five are knitted into one strip, one above the
other, COLS stitches by ROWS rows apiece, at kw 10 and two px to the CSS
px, where a stitch is a whole 20 by 16 px: stills/motifs-day.webp and
stills/motifs-dusk.webp. style.css lays them (.motif) at the page's own
gauge, and cloth.js sets each down on the page's lattice, so its stitches
are the cloth's.

Run:  python3 tools/motifs.py [--check] [--png DIR]      (numpy, pillow)
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

STILLS = Path(__file__).resolve().parent.parent / "stills"
COLS, ROWS = 13, 15
KW, DPR = 10, 2
RHO = 0.8
QUALITY, EDGE = 65, 80

PAPERS = {"day": (0xF6, 0xF3, 0xEC), "dusk": (0x23, 0x1E, 0x22)}
YARNS = {"day": ((0xA3, 0x26, 0x2C), (0x2C, 0x5A, 0x39)), "dusk": ((0xEA, 0xDF, 0xD1), (0xB8, 0x44, 0x4A))}

# in the order style.css counts them
CHARTS = {
    # a cell in anaphase: its chromosomes drawn apart to the two poles
    "anaphase": """
        ......b......
        .............
        ..a...a...a..
        .a.a.a.a.a.a.
        .a.a.a.a.a.a.
        .............
        b.b.b.b.b.b.b
        .............
        .a.a.a.a.a.a.
        .a.a.a.a.a.a.
        ..a...a...a..
        .............
        ......b......""",
    # an elephant, who never forgets
    "memory": """
        .............
        ..bbbbb......
        .bbbbbbb.bbb.
        bbbbbbbb.bbbb
        b.baaabb.bb.b
        b.baaabbb.bbb
        ..bbbbbbbbbbb
        ..bbbbbbbb..b
        ..bbbbbbbb..b
        ..bbb..bbb.bb
        ..bb...bb....
        ..bb...bb....
        .............""",
    "pickaxe": """
        .............
        ....aaaaa....
        ...aaaaaaab..
        ........baa..
        .......bbaaa.
        ......bbb.aa.
        .....bbb..aa.
        ....bbb...aa.
        ...bbb....aa.
        ..bbb.....a..
        .bbb.........
        .bb..........
        .............""",
    "rosette": """
        .....aaa.....
        ...aaaaaaa...
        ..aaa...aaa..
        ..aa..b..aa..
        .aa..bbb..aa.
        ..aa..b..aa..
        ..aaa...aaa..
        ...aaaaaaa...
        ....baaab....
        ...bbb.bbb...
        ...bbb.bbb...
        ...bb...bb...
        ...b.....b...""",
    "letter": """
        .............
        bbbbbbbbbbbbb
        bbb.......bbb
        b.bbb...bbb.b
        b...bbbbb...b
        b...aa.aa...b
        b...aaaaa...b
        b....aaa....b
        b.....a.....b
        b...........b
        bbbbbbbbbbbbb
        .............
        .............""",
}

EB, ET, LEN = 0.18, 0.42, 1.60
AB, AT = 0.09, 0.40
RAD = 0.225
ZA, ZB, ZH, ZFLOOR = 0.21, 0.17, -0.10, -0.22
ZTOP, ZREF, TWL, TWK = 0.45, 0.30, 0.40, 2.7
KEYS = {"day": (1.02, 1.0, 0.97), "dusk": (1.035, 0.99, 0.95)}
FILLS = {"day": (0.98, 1.0, 1.03), "dusk": (0.96, 0.99, 1.05)}
WHITES = {"day": (0.989, 1.0, 1.016), "dusk": (0.974, 1.0, 1.0175)}


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a * (1 - t) + b * t


def relief(px, py, fat):
    a, f = np.abs(px % 1 - 0.5), py % 1
    jn = np.where(f < 0.38, -1.0, 1.0)
    h = np.full_like(px, ZFLOOR)
    for k in (0, 1):
        t = (k * jn + 1 + EB - f) / LEN
        tc = np.clip(t, 0, 1)
        u = tc * (1 - tc)
        m = (AT - AB) * 6 * u / (LEN * RHO)
        dx = a - mix(AB, AT, tc * tc * (3 - 2 * tc))
        dy = (t - tc) * LEN * RHO
        rad = RAD * fat * (0.70 + 1.20 * u)
        h = np.maximum(h, ZH + ZB * (1 - tc) + 4 * ZA * u + (4 * ZA * (1 - 2 * tc) - ZB) * (t - tc)
                       + rad - (dx * dx / (1 + m * m) + dy * dy) / rad)
    return h


def strand(a, t, fat):
    tc = np.clip(t, 0, 1)
    u = tc * (1 - tc)
    m = (AT - AB) * 6 * u / (LEN * RHO)
    dx = a - mix(AB, AT, tc * tc * (3 - 2 * tc))
    dy = (t - tc) * LEN * RHO
    rad = RAD * fat * (0.70 + 1.20 * u)
    c = rad * rad - dx * dx / (1 + m * m) - dy * dy
    zd = 4 * ZA * (1 - 2 * tc) - ZB
    zc = ZH + ZB * (1 - tc) + 4 * ZA * u + zd * (t - tc)
    return zc + np.sqrt(np.maximum(c, 1e-8)) + np.minimum(c, 0) * 6, (dx, dy, m, rad), (zc, zd)


def number(x, y, nx, ny):
    """a stitch's own number, 0..1, from its index alone"""
    M = 0xFFFFFFFF
    x, y = (x % nx).astype(np.uint64), (y % ny).astype(np.uint64)
    n = (x * 0x045D9F3B & M) ^ ((y * 0x119DE1F3 + 0x9E3779B9) & M)
    n ^= n >> np.uint64(15)
    n = n * 0x2C1B3C6D & M
    n ^= n >> np.uint64(12)
    n = n * 0x297A2D39 & M
    n ^= n >> np.uint64(15)
    return (n >> np.uint64(24)).astype(float) / 255


def fabric(yarns, tile, look, own=None):
    """yarns: rows by cols of display sRGB, a stitch apiece. The picture,
    and, where own (rows by cols, 0 or 1) is given, how far each px is
    those stitches' yarn."""
    rows, cols = yarns.shape[:2]
    sw = KW * DPR
    H, W = round(rows * sw * RHO), cols * sw
    X, Y = np.meshgrid((np.arange(W) + 0.5) / sw, (np.arange(H) + 0.5) / (sw * RHO))
    pxw = 1 / sw
    turns = lambda ws, n: [2 * np.pi * np.floor(w * n / (2 * np.pi) + 0.5) / n for w in ws]
    wx, wy = turns((0.23, 0.53, 2.39, 1.37), tile[0]), turns((0.71, 0.37, 1.13, 2.71), tile[1])
    w1 = np.sin(X * wx[0] + Y * wy[0])
    w2 = np.sin(X * wx[1] - Y * wy[1] + 1.3 * w1)
    j1, j2 = np.sin(X * wx[2] + Y * wy[2] + 2 * w2), np.sin(X * wx[3] - Y * wy[3] + 1)
    sx, sy = X + 0.034 * w1 + 0.016 * j1, Y + 0.030 * w2 + 0.016 * j2
    fat = 1 + 0.045 * j1 * j2

    k = 0.905 / np.hypot(0.52, 0.68)
    light = (-0.52 * k, -0.68 * k, 0.4254)
    tx, ty = 0.06, 0.14 / RHO
    rx, ry = light[0] / light[2], light[1] / RHO / light[2]
    zv = np.full_like(X, ZREF)
    for _ in range(2):
        zv = relief(sx + tx * (zv - ZREF), sy + ty * (zv - ZREF), fat)
    px, py = sx + tx * (zv - ZREF), sy + ty * (zv - ZREF)
    cx, cy = np.floor(px), np.floor(py)
    fx, f = px - cx, py - cy
    a = np.abs(fx - 0.5)
    jn = np.where(f < 0.38, -1.0, 1.0)
    tA, tB = (1 + EB - f) / LEN, (jn + 1 + EB - f) / LEN
    zA, gA, zzA = strand(a, tA, fat)
    zB, gB, zzB = strand(a, tB, fat)
    h = np.maximum(np.maximum(zA, zB), ZFLOOR)
    sh = np.zeros_like(X)
    for i in range(2, 6):
        s = (i - 1) / 4
        zi = h + (ZTOP - h) * s * (0.4 + 0.6 * s) + 0.004
        sh = np.maximum(sh, (relief(px + rx * (zi - h), py + ry * (zi - h), fat) - zi) / (0.065 + 0.11 * s))

    side = np.where(fx < 0.5, -1.0, 1.0)
    ix, iy = cx.astype(int), cy.astype(int)
    iyn = iy + jn.astype(int)
    soft = np.clip(1.5 * pxw, 0.07, 0.22)
    w = step(-soft, soft, zA - zB)
    h2 = np.maximum(np.minimum(zA, zB), ZFLOOR)
    on = np.clip((h - ZFLOOR) * 10, 0, 1)
    at = lambda m, x, y: m[y % rows, x % cols]
    ids = lambda x, y: number(x, y, *tile)
    hand = 0.5 * step(0.5 - np.clip(1.2 * pxw, 0.02, 0.2), 0.5, a)
    inx = ix + side.astype(int)
    hh = hand[..., None]
    yA = mix(at(yarns, ix, iy), at(yarns, inx, iy), hh)
    yB = mix(at(yarns, ix, iyn), at(yarns, inx, iyn), hh)
    mA = mix(ids(ix, iy), ids(inx, iy), hand)
    mB = mix(ids(ix, iyn), ids(inx, iyn), hand)

    ws = max(0.085, 1.25 * pxw)
    centre, groove = 1 - step(0, ws, a), step(0.5 - ws, 0.5, a)
    opened = (1 - centre) * (1 - groove)
    ply = step(7, 13, sw) * opened * on
    psi = lambda t, m, g: 6.2832 * (t * (LEN * RHO / TWL) + 7 * m) + TWK * side * g[0] / np.sqrt(1 + g[2] ** 2) / g[3]
    pA, pB = psi(tA, mA, gA), psi(tB, mB, gB)
    wave = mix(np.sin(pB), np.sin(pA), w)
    ridge = 0.5 + 0.5 * mix(np.cos(pB), np.cos(pA), w)
    ml = mix(np.sin(0.5 * pB + 81.68 * mB), np.sin(0.5 * pA + 81.68 * mA), w)
    tone = (0.955 + 0.09 * mix(mB, mA, w)) * (1 + 0.07 * ply * ml)
    if sw > 11:
        hr = mix(np.sin(4 * pB + 9 * tB + 182.2 * mB), np.sin(4 * pA + 9 * tA + 182.2 * mA), w)
        tone = tone * (1 + 0.035 * ply * step(11, 20, sw) * hr)

    g = [mix(p, q, w) for p, q in zip(gB, gA)]
    zd = mix(zzB[1], zzA[1], w)
    im = 1 / (1 + g[2] ** 2)
    sm = np.sqrt(im)
    al, ac = (g[2] * sm, -sm), (sm, g[2] * sm)
    shrink = 1 - np.minimum(0.5, 0.55 * pxw / g[3])
    qx, qy = g[0] * im / g[3] * shrink, (g[0] * g[2] * im - g[1]) / g[3] * shrink
    nz = np.sqrt(np.maximum(1 - qx * qx - qy * qy, 0.03))
    zs = zd / (LEN * RHO)
    n = [qx, qy + zs * nz, nz.copy()]
    for i in (0, 1):
        n[i] = n[i] + 0.32 * ply * wave * (al[i] * 0.55 + ac[i] * side * 0.45) * nz
    n = [n[0] * on, n[1] * on, mix(1.0, n[2], on)]
    valley = centre * np.clip(-n[0] * 1.6, 0, 1) + groove * np.clip(n[0] * 1.6, 0, 1)
    unfold = side * opened
    n[0] = n[0] * unfold
    ease = 1 - 0.55 * (1 - step(6, 13, sw))
    n[0], n[1] = n[0] * ease, n[1] * ease
    ln = np.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2)
    n = [c / ln for c in n]
    tf = (unfold * al[0] * 0.65 - 0.76 * ac[0] * nz, al[1] * 0.65 - unfold * 0.76 * ac[1] * nz, unfold * 0.76 * qx - zs * 0.65)

    lit = 1 - np.clip(sh, 0, 1)
    lit = lit * lit * (3 - 2 * lit)
    fine = 1 - step(6, 12, sw)
    lit = mix(lit, 1, 0.6 * fine)
    depth = np.clip((h - ZFLOOR) / (0.40 - ZFLOOR), 0, 1)
    crease = np.clip((h - h2) / 0.10, 0, 1)
    ao = mix(0.18, 1, depth * depth * (3 - 2 * depth)) * (0.66 + 0.34 * crease) * (1 - 0.30 * valley)
    ao = ao * (1 - 0.22 * ply * (1 - ridge)) * mix(1, 0.55 + 0.45 * nz, on)
    ao = mix(ao, 0.85, 0.7 * fine)

    E = lambda v: v[..., None]
    col = lambda name: np.array(name[look]) * np.array(WHITES[look])
    key, fill = col(KEYS), col(FILLS)
    yarn = mix(yB, yA, E(w))
    alb = yarn * yarn * E(tone)
    lum = E((yarn * yarn) @ np.array([0.2126, 0.7152, 0.0722]))
    pale = np.minimum(mix(E(yarn @ np.array([0.25, 0.6, 0.15])), yarn, 0.25), 1)
    kb = 0.90 * pale * pale
    ao3 = E(ao)
    aoc = ao3 / (1 - kb * (1 - ao3))
    ndl = n[0] * light[0] + n[1] * light[1] + n[2] * light[2]
    wrap = np.clip((ndl + 0.20) / 1.20, 0, 1)
    direct = E(wrap * wrap * (3 - 2 * wrap) * lit)
    deep = alb * alb / (E(alb.sum(-1)) * 0.3333 + 1e-3)
    c = mix(alb, deep, (0.05 + 0.15 * lum) * (1 - ao3)) * (fill * 0.17 * aoc + key * 1.80 * (direct * (0.45 + 0.55 * aoc) + 0.30 * kb * kb * (1 - direct)))
    c = c + deep * key * 0.04 * E(wrap * (1 - wrap) * 4 * lit)

    hv = np.array([light[0], light[1], light[2] + 1])
    hv = hv / np.linalg.norm(hv)
    tl = np.sqrt(tf[0] ** 2 + tf[1] ** 2 + tf[2] ** 2 + 1e-6)
    th = (tf[0] * hv[0] + tf[1] * hv[1] + tf[2] * hv[2]) / tl
    sheen = np.maximum(1 - th * th, 0) ** 12 * step(-0.1, 0.5, ndl) * lit * on
    nap = key * (alb * 1.35 + 0.004)
    glint = np.maximum(n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2], 0) ** 16
    c = c + key * (alb * 1.6 + 0.006) * E((sheen * 0.16 + glint * 0.60 * lit * on) * ao)
    rim = (1 - n[2]) ** 2
    c = c + nap * E(rim * np.clip(0.15 + 1.2 * (n[0] * light[0] + n[1] * light[1]), 0, 1) * 0.8 * on * mix(lit, 1, 0.3))
    halo = 0
    for gg, zc in ((gA, zzA[0]), (gB, zzB[0])):
        ox, oy = gg[0], gg[0] * gg[2] - gg[1] * (1 + gg[2] ** 2)
        past = np.sqrt(gg[0] ** 2 / (1 + gg[2] ** 2) + gg[1] ** 2) / gg[3]
        halo = halo + (1 - step(1, 1.6, past)) * step(0.8, 1, past) * step(-0.07, 0.03, zc + 0.35 * gg[3] - h) \
            * np.clip(1.3 * (ox * unfold * light[0] + oy * light[1]) / np.sqrt(ox * ox + oy * oy + 1e-6) - 0.1, 0, 1)
    c = c + nap * E(np.minimum(halo, 1) * 0.42 * mix(lit, 1, 0.5))

    grey = E(yarn @ np.array([0.2126, 0.7152, 0.0722]))
    ramp = lambda lo, hi: float(step(lo, hi, sw))
    trim = (1 - 0.175 * (1 - ramp(5.5, 15)), 1 - 0.7 * ramp(8.5, 12) - 0.3 * ramp(13, 20))
    c = c * trim[0] * (1 - trim[1] * (0.03 + 0.10 * grey ** 3)) * (
        0.9052 + grey * (0.9734 + grey * (1.6477 * grey - 2.4214)) + 0.5806 * grey ** 10 - 0.2687 * step(0.9255, 1, grey))
    peak = np.maximum(mix(E(c.max(-1)), c, 0.45), 0.55)
    c = c * (1 - 0.45 * np.exp(-(peak - 0.55) / 0.45)) / peak
    out = np.clip(np.sqrt(np.maximum(c, 0)), 0, 1)
    if own is None:
        return out, None
    cover = mix(mix(at(own, ix, iyn), at(own, inx, iyn), hand), mix(at(own, ix, iy), at(own, inx, iy), hand), w)
    return out, cover


def rgb(c):
    return np.array(c, float) / 255


def eight(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def motifs(look):
    # a row clear above and below each: a stitch hangs into the row under it
    # and its head stands up into the one above
    clear = "." * COLS
    chart = [r.strip() for c in CHARTS.values() for r in [clear, *c.strip().split("\n"), clear]]
    if len(chart) != ROWS * len(CHARTS) or any(len(r) != COLS for r in chart):
        raise SystemExit("a chart is not %d stitches by %d rows" % (COLS, ROWS))
    own = np.array([[ch != "." for ch in r] for r in chart], float)
    dye = {"a": rgb(YARNS[look][0]), "b": rgb(YARNS[look][1])}
    # a clear stitch takes a neighbour's yarn, so no paper is caught in a motif's edge
    yarns = np.zeros(own.shape + (3,))
    for y, r in enumerate(chart):
        for x, ch in enumerate(r):
            near = [chart[j][i] for j, i in ((y, x), (y, x - 1), (y, min(x + 1, COLS - 1)), (y - 1, x), (min(y + 1, len(chart) - 1), x))]
            yarns[y, x] = dye[next((c for c in near if c != "."), "a")]
    # and a wale clear either side while they are knitted, cut off after
    side = ((0, 0), (1, 1))
    pic, cover = fabric(np.pad(yarns, (*side, (0, 0)), "edge"), (COLS * 2, 30), look, np.pad(own, side))
    sw = KW * DPR
    return np.dstack([pic, cover])[:, sw:-sw]


def check():
    snow = (8, 73, 42, 28, 119, 28, 42, 73, 8)
    tree = (8, 28, 62, 28, 62, 127, 8, 8, 0)
    for look in PAPERS:
        a, b = map(rgb, YARNS[look])
        yarns = np.tile(rgb(PAPERS[look]), (17, 18, 1))
        for y in range(17):
            up = 15 - y
            for x in range(18):
                if up in (2, 14):
                    yarns[y, x] = a
                elif 4 <= up <= 12:
                    q = x if x < 9 else x - 9
                    if 1 <= q <= 7 and (snow if x < 9 else tree)[12 - up] >> (q - 1) & 1:
                        yarns[y, x] = a if x < 9 else b
        pic, _ = fabric(yarns, (18, 30), look)
        loom = np.asarray(Image.open(STILLS / ("yoke-%s.webp" % look)).convert("RGB"), float)
        d = np.abs(eight(pic[:loom.shape[0]]).astype(float) - loom)
        print("%s: against the loom's own band, mean %.2f levels, 99th percentile %.0f" % (look, d.mean(), np.percentile(d, 99)))


def main():
    o = argparse.ArgumentParser()
    o.add_argument("--check", action="store_true")
    o.add_argument("--png", help="also write the strips, lossless, in this folder")
    o = o.parse_args()
    if o.check:
        return check()
    for look in PAPERS:
        px = eight(motifs(look))
        px[px[..., 3] == 0] = 0
        im = Image.fromarray(px, "RGBA")
        path = STILLS / ("motifs-%s.webp" % look)
        im.save(path, "WEBP", quality=QUALITY, alpha_quality=EDGE, method=6)
        if o.png:
            im.save(Path(o.png) / ("motifs-%s.png" % look))
        print("wrote %s: %d bytes, %dx%d" % (path, path.stat().st_size, *im.size))


if __name__ == "__main__":
    main()
