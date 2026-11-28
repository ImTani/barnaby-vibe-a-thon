"""Concept D's summoning circle: the 2D artwork for summon.py's magic circle, layer by layer, as white-on-black masks
(the shader colours them, burns them on and makes them glow). Our own design: brass rings and ticks, a band of runes
that spells the system Barnaby is summoned into, a hexagram, a ring of small caps with Barnaby's line, and his mark
(ui/assets/barnaby-mark.svg: the counter bell with the bow tie cut out of the brass) as the sigil at its heart.

Run with any Python that has Pillow (Blender's own Python has none):
    python video/ad/d/world/make_circle.py
Writes video/ad/d/world/out/circle/<layer>.png (2048x2048, L): outer, runes, hexagram, inner, sigil (gitignored).

The runes are Elder Futhark (Segoe UI Historic's Runic block), a letter-for-letter transliteration of
"SPOKES AND SPROCKETS BACK OFFICE V2.3 (2009)": the System's own name for where he lands. The separators are the
runic cross (U+16ED), never a dot.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out", "circle")
FONTS = r"C:\Windows\Fonts"
S = 4096                  # drawn at 2x, saved at 2048 (anti-aliased)
C = S / 2
R = S * 0.49              # radius 1.0 of the design

FUTHARK = {"A": "\u16A8", "B": "\u16D2", "C": "\u16B2", "D": "\u16DE", "E": "\u16D6", "F": "\u16A0", "G": "\u16B7",
           "H": "\u16BA", "I": "\u16C1", "J": "\u16C3", "K": "\u16B2", "L": "\u16DA", "M": "\u16D7", "N": "\u16BE",
           "O": "\u16DF", "P": "\u16C8", "Q": "\u16B2", "R": "\u16B1", "S": "\u16CA", "T": "\u16CF", "U": "\u16A2",
           "V": "\u16B9", "W": "\u16B9", "X": "\u16B2\u16CA", "Y": "\u16C3", "Z": "\u16C9"}
CROSS = "\u16ED"
DIGITS = {"0": "NUL", "2": "TWO", "3": "THREE", "9": "NINE"}


def futhark(s):
    out = []
    for w in s.split():
        if w == "+":
            out.append(CROSS)
            continue
        r = ""
        i = 0
        while i < len(w):
            if w[i:i + 2] == "TH":
                r += "\u16A6"
                i += 2
                continue
            if w[i:i + 2] == "NG":
                r += "\u16DC"
                i += 2
                continue
            r += FUTHARK.get(w[i], "")
            i += 1
        out.append(r)
    return " ".join(out)


def canvas():
    im = Image.new("L", (S, S), 0)
    return im, ImageDraw.Draw(im)


def ring(d, r, w, fill=255):
    """A circle of radius r (design units) and stroke width w (design units)."""
    a, b = (r - w / 2) * R, (r + w / 2) * R
    d.ellipse([C - b, C - b, C + b, C + b], fill=fill)
    d.ellipse([C - a, C - a, C + a, C + a], fill=0)


def ring_on(im, r, w):
    """A ring drawn on top of what is there (not punching the inside out)."""
    m, d = canvas()
    ring(d, r, w)
    im.paste(255, (0, 0), m)


def polar(r, a):
    """Design (r, angle in degrees clockwise from the top) -> canvas px."""
    t = math.radians(a)
    return C + r * R * math.sin(t), C - r * R * math.cos(t)


def tick(d, a, r0, r1, w):
    x0, y0 = polar(r0, a)
    x1, y1 = polar(r1, a)
    d.line([(x0, y0), (x1, y1)], fill=255, width=max(1, int(w * R)))


def text_ring(im, text, font, r_mid, height, upright=True, fill_frac=1.0):
    """Glyphs around a circle (reading clockwise from the top, their tops outward), spaced to close the ring."""
    glyphs = []
    for ch in text:
        if ch == " ":
            glyphs.append((None, font.getlength("M") * 0.55))
            continue
        bb = font.getbbox(ch)
        glyphs.append((ch, max(font.getlength(ch), bb[2] - bb[0])))
    total = sum(w for _, w in glyphs)
    circ = 2 * math.pi * r_mid * R * fill_frac
    gap = (circ - total) / len(glyphs)
    asc, desc = font.getmetrics()
    a_px = 0.0
    for ch, w in glyphs:
        mid = a_px + w / 2
        ang = mid / (r_mid * R) * 180 / math.pi
        a_px += w + gap
        if ch is None:
            continue
        gw, gh = int(w + 40), int(asc + desc + 40)
        g = Image.new("L", (gw, gh), 0)
        gd = ImageDraw.Draw(g)
        gd.text((20 + w / 2, 20 + (asc + desc) / 2), ch, font=font, fill=255, anchor="mm")
        g = g.rotate(-ang, resample=Image.BICUBIC, expand=True)
        x, y = polar(r_mid, ang)
        im.paste(255, (int(x - g.width / 2), int(y - g.height / 2)), g)


def star4(d, x, y, r, k=0.28):
    """A small four-point star (the separator in the caps ring)."""
    pts = []
    for i in range(8):
        a = math.radians(i * 45)
        rr = r if i % 2 == 0 else r * k
        pts.append((x + rr * math.sin(a), y - rr * math.cos(a)))
    d.polygon(pts, fill=255)


def save(im, name):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name + ".png")
    im.resize((S // 2, S // 2), Image.LANCZOS).save(p)
    print(p)


def outer():
    """The outermost ring: a heavy rim, a hairline inside it, 120 ticks (every tenth long), twelve small nodes."""
    im, d = canvas()
    ring(d, 0.993, 0.014)
    ring_on(im, 0.925, 0.006)
    d = ImageDraw.Draw(im)
    for i in range(120):
        a = i * 3
        if i % 10 == 0:
            tick(d, a, 0.93, 0.982, 0.006)
        elif i % 2 == 0:
            tick(d, a, 0.935, 0.962, 0.0035)
        else:
            tick(d, a, 0.935, 0.95, 0.0025)
    for i in range(12):                                   # nodes between the long ticks
        x, y = polar(0.958, i * 30 + 15)
        rr = 0.024 * R
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=255)
        rr2 = 0.014 * R
        d.ellipse([x - rr2, y - rr2, x + rr2, y + rr2], fill=0)
        rr3 = 0.006 * R
        d.ellipse([x - rr3, y - rr3, x + rr3, y + rr3], fill=255)
    save(im, "outer")


def runes():
    """The band of runes between two rings: the System's name for the place, around and back to the start."""
    im, d = canvas()
    ring(d, 0.885, 0.007)
    ring_on(im, 0.765, 0.005)
    ring_on(im, 0.755, 0.0025)
    words = "SPOKES AND SPROCKETS + BACK OFFICE + VERSION TWO THREE + TWO THOUSAND NINE +"
    font = ImageFont.truetype(os.path.join(FONTS, "seguihis.ttf"), int(0.075 * R))
    text_ring(im, futhark(words), font, 0.826, 0.075)
    save(im, "runes")


def hexagram():
    """Two triangles inscribed in the runes' inner ring, clipped clear of the caps ring, a small ring at each point."""
    im, d = canvas()
    rr = 0.735
    for off in (0, 60):
        pts = [polar(rr, off + i * 120) for i in range(3)]
        for i in range(3):
            d.line([pts[i], pts[(i + 1) % 3]], fill=255, width=int(0.0065 * R))
    for i in range(6):
        x, y = polar(rr, i * 60)
        r1 = 0.04 * R
        d.ellipse([x - r1, y - r1, x + r1, y + r1], fill=0)
        r2 = 0.034 * R
        d.ellipse([x - r1, y - r1, x + r1, y + r1], outline=255, width=int(0.006 * R))
        d.ellipse([x - r2 * 0.45, y - r2 * 0.45, x + r2 * 0.45, y + r2 * 0.45], fill=255)
    # the clip: nothing inside the caps ring
    cl = 0.495 * R
    d.ellipse([C - cl, C - cl, C + cl, C + cl], fill=0)
    # arcs between the points, just inside the rune ring (a second, broken circle)
    for i in range(6):
        a0 = i * 60 + 8
        box = [C - 0.69 * R, C - 0.69 * R, C + 0.69 * R, C + 0.69 * R]
        d.arc(box, a0 - 90, a0 - 90 + 44, fill=255, width=int(0.004 * R))
    save(im, "hexagram")


def inner():
    """The caps ring: Barnaby's line in engraved capitals between two rings, a four-point star between the phrases."""
    im, d = canvas()
    ring(d, 0.488, 0.006)
    ring_on(im, 0.392, 0.006)
    ring_on(im, 0.378, 0.0025)
    font = ImageFont.truetype(os.path.join(FONTS, "PERTIBD.TTF"), int(0.052 * R))
    text = "BARNABY    A BUTLER FOR THE SOFTWARE YOU ALREADY RUN    "
    text_ring(im, text, font, 0.44, 0.052)
    d = ImageDraw.Draw(im)
    # stars in the two gaps (the spaces after BARNABY and after RUN): found by angle below
    for a in (52.0, 352.0):
        x, y = polar(0.44, a)
        star4(d, x, y, 0.024 * R)
    save(im, "inner")


def sigil():
    """Barnaby's mark (64-unit master), filled, the bow tie cut out, centred, its base corners just inside the inner ring."""
    im, d = canvas()
    u = 0.0098 * R                                        # px per mark unit (its base corners at r 0.35)
    ox, oy = C - 32 * u, C - 32.05 * u                    # the mark's (32, 32.05) at the centre

    def P(x, y):
        return ox + x * u, oy + y * u
    k0, k1 = P(32 - 5.6, 14.5 - 5.6), P(32 + 5.6, 14.5 + 5.6)
    d.ellipse([k0[0], k0[1], k1[0], k1[1]], fill=255)                           # the knob
    dome = [P(10.5, 45.2 - 21.5), P(53.5, 45.2 + 21.5)]
    d.pieslice([dome[0][0], dome[0][1], dome[1][0], dome[1][1]], 180, 360, fill=255)   # the dome
    b0, b1 = P(5, 48.6), P(59, 55.2)
    d.rounded_rectangle([b0[0], b0[1], b1[0], b1[1]], radius=3.3 * u, fill=255)     # the base
    # the bow tie, cut out of the dome (the master's triangles with their 2.6-unit round stroke, the knot)
    for tri in (((22.4, 31.6), (29.6, 36.4), (22.4, 41.2)), ((41.6, 31.6), (34.4, 36.4), (41.6, 41.2))):
        pts = [P(*p) for p in tri]
        d.polygon(pts, fill=0)
        for i in range(3):
            d.line([pts[i], pts[(i + 1) % 3]], fill=0, width=int(2.6 * u))
        for p in pts:
            rr = 1.3 * u
            d.ellipse([p[0] - rr, p[1] - rr, p[0] + rr, p[1] + rr], fill=0)
    k0, k1 = P(29.2, 33.4), P(34.8, 39.4)
    d.rounded_rectangle([k0[0], k0[1], k1[0], k1[1]], radius=2 * u, fill=0)
    save(im, "sigil")


if __name__ == "__main__":
    outer()
    runes()
    hexagram()
    inner()
    sigil()
