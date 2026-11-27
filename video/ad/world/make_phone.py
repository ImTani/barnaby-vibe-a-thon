"""Tom's phone screen for the ad's café insert (beat 7): the lock screen, then the shortcut's text landing on it.

The text is the canonical run's, never re-worded: the hand-back shortcut's result in ui/fixtures/demo-run.json (the
`notify_bike_ready` tool result for job 4481, Tom Whitfield's Brompton): "message_sent". The sender is the shop,
saved in Tom's contacts by its name. The clock and date are the moment it was sent (video/v2/world/CONTINUITY.md:
Mon 23 Nov 2026, 14:20, scene 5). No maker's marks anywhere: a generic lock screen in Segoe UI.

Run with any Python that has Pillow and numpy (system Python here); cafe.py runs it when the PNGs are missing:
    python video/ad/world/make_phone.py [--preview]

Writes video/ad/world/out/screens/ (gitignored, reproducible):
    phone_lock.png         the lock screen without the notification (the screen as it wakes)
    phone_card_00..NN.png  the notification dropping in: progress 0..1 (eased in cafe.py), the last one at rest
UV 0..1 = the display's active area (top of the image = the phone's top); the corners are black and rounded.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
OUT = os.path.join(HERE, "out", "screens")
FIXTURE = os.path.join(ROOT, "ui", "fixtures", "demo-run.json")
FONTS = r"C:\Windows\Fonts"

DISPLAY_MM = (66.6, 143.0)                 # the active area (cafe.py builds the glass round it)
W = 1200
H = int(round(W * DISPLAY_MM[1] / DISPLAY_MM[0]))
CARD_STEPS = 8                             # phone_card_00 .. phone_card_08
SENDER = "Spokes & Sprockets"
TIME, DATE = "14:20", "Monday 23 November"


def canonical_message():
    """The hand-back shortcut's own text to Tom (job 4481), read from the canonical run, never typed here."""
    with open(FIXTURE, encoding="utf-8") as fh:
        run = json.load(fh)
    events = run["events"] if isinstance(run, dict) and "events" in run else run
    for ev in events:
        if ev.get("type") != "tool.result":
            continue
        prev = ev.get("data", {}).get("preview") or ""
        if "Tom Whitfield" not in prev or "message_sent" not in prev:
            continue
        outer = json.loads(prev)
        inner = json.loads(outer[0]["text"])
        assert inner.get("job_id") == 4481, inner
        return inner["message_sent"]
    raise SystemExit(f"no hand-back to Tom in {FIXTURE}")


def font(name, px):
    return ImageFont.truetype(os.path.join(FONTS, name), int(round(px)))


def wallpaper():
    """Tom's wallpaper: a photo he took of hills at first light (soft, grainy, a little dim on the lock screen)."""
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    v = y / H
    sky = np.stack([np.interp(v, [0.0, 0.28, 0.5, 0.62], c) for c in
                    ([34, 64, 150, 214], [44, 78, 128, 168], [66, 104, 140, 140])], axis=-1)
    sun = np.exp(-(((x - 0.68 * W) / (0.34 * W)) ** 2 + ((y - 0.6 * H) / (0.1 * H)) ** 2))
    img = sky + sun[..., None] * np.array([70, 48, 18], np.float32)
    rng = np.random.default_rng(23)
    layers = [(0.6, (120, 112, 120), 0.018), (0.68, (86, 84, 98), 0.03), (0.76, (56, 58, 72), 0.04),
              (0.86, (30, 34, 44), 0.05)]
    for k, (base, col, amp) in enumerate(layers):
        ph = rng.uniform(0, 6.28, 3)
        xs = np.arange(W, dtype=np.float32) / W
        ridge = (base + amp * np.sin(2.3 * xs * 6.28 / 2 + ph[0]) + 0.5 * amp * np.sin(5.1 * xs * 3.14 + ph[1])
                 + 0.25 * amp * np.sin(13.0 * xs * 3.14 + ph[2]))
        mask = (v >= ridge[None, :]).astype(np.float32)
        haze = np.clip(1.0 - (v - ridge[None, :]) * 6.0, 0.0, 1.0) * (0.35 - 0.07 * k)
        tint = np.array(col, np.float32) * (1 - haze[..., None]) + img * haze[..., None]
        img = img * (1 - mask[..., None]) + tint * mask[..., None]
    img += rng.normal(0, 3.0, img.shape).astype(np.float32)              # the photo's grain
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2))
    return Image.eval(im, lambda c: int(c * 0.78))                          # the lock screen's dimming


def rounded_mask(size, r, ss=4):
    w, h = size
    m = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * ss - 1, h * ss - 1), r * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def status_icons(d, s):
    """Top right: signal bars, wifi, battery (generic glyphs, no carrier name)."""
    y = 0.035 * H
    x = W - 0.075 * W
    bw, bh = 0.07 * W, 0.034 * W                                       # battery
    d.rounded_rectangle((x - bw, y - bh / 2, x, y + bh / 2), radius=0.009 * W, outline=(255, 255, 255, 140),
                        width=max(2, int(0.004 * W)))
    d.rounded_rectangle((x - bw + 0.008 * W, y - bh / 2 + 0.008 * W, x - bw + 0.008 * W + 0.62 * (bw - 0.016 * W),
                         y + bh / 2 - 0.008 * W), radius=0.004 * W, fill=(255, 255, 255, 235))
    d.rounded_rectangle((x + 0.004 * W, y - bh / 5, x + 0.011 * W, y + bh / 5), radius=0.003 * W,
                        fill=(255, 255, 255, 140))
    cx = x - bw - 0.075 * W                                             # wifi: three arcs and a dot
    for k, r in enumerate((0.012, 0.026, 0.04)):
        rr = r * W
        d.arc((cx - rr, y + 0.012 * W - rr, cx + rr, y + 0.012 * W + rr), 225, 315, fill=(255, 255, 255, 235),
              width=max(3, int(0.0075 * W)))
    sx = cx - 0.12 * W                                                  # signal: four bars
    for k in range(4):
        hh = (0.012 + 0.008 * k) * W
        d.rounded_rectangle((sx + k * 0.016 * W, y + 0.017 * W - hh, sx + k * 0.016 * W + 0.0105 * W,
                             y + 0.017 * W), radius=0.002 * W, fill=(255, 255, 255, 235 if k < 3 else 110))


def padlock(d, cx, cy, s):
    w, h = 0.05 * W * s, 0.04 * W * s
    d.rounded_rectangle((cx - w / 2, cy - h / 2 + 0.01 * W, cx + w / 2, cy + h / 2 + 0.01 * W), radius=0.008 * W,
                        fill=(255, 255, 255, 235))
    rr = 0.017 * W * s
    d.arc((cx - rr, cy - h / 2 - rr + 0.006 * W, cx + rr, cy - h / 2 + rr + 0.006 * W), 180, 360,
          fill=(255, 255, 255, 235), width=max(4, int(0.0085 * W)))
    for sx in (-1, 1):
        d.line((cx + sx * rr - sx * 0.0042 * W, cy - h / 2 + 0.006 * W, cx + sx * rr - sx * 0.0042 * W,
                cy - h / 2 + 0.014 * W), fill=(255, 255, 255, 235), width=max(4, int(0.0085 * W)))


def lock_screen():
    base = wallpaper().convert("RGBA")
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    status_icons(d, 1.0)
    padlock(d, W / 2, 0.075 * H, 1.0)
    fd = font("seguisb.ttf", 0.062 * W)
    d.text((W / 2, 0.125 * H), DATE, font=fd, fill=(255, 255, 255, 235), anchor="mm")
    fc = font("segoeuisl.ttf", 0.3 * W)
    d.text((W / 2, 0.215 * H), TIME, font=fc, fill=(255, 255, 255, 245), anchor="mm")
    # the home indicator and the two quick buttons (torch, camera) at the foot: plain circles, generic glyphs
    d.rounded_rectangle((W * 0.34, H - 0.018 * H, W * 0.66, H - 0.018 * H + 0.012 * W), radius=0.006 * W,
                        fill=(255, 255, 255, 200))
    for cx in (0.16 * W, 0.84 * W):
        r = 0.075 * W
        cy = H - 0.075 * H
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(20, 24, 32, 120))
    cx, cy = 0.16 * W, H - 0.075 * H                                     # torch
    d.rounded_rectangle((cx - 0.016 * W, cy - 0.02 * W, cx + 0.016 * W, cy + 0.045 * W), radius=0.006 * W,
                        fill=(255, 255, 255, 220))
    d.polygon([(cx - 0.03 * W, cy - 0.045 * W), (cx + 0.03 * W, cy - 0.045 * W), (cx + 0.018 * W, cy - 0.018 * W),
               (cx - 0.018 * W, cy - 0.018 * W)], fill=(255, 255, 255, 220))
    cx = 0.84 * W                                                        # camera
    d.rounded_rectangle((cx - 0.042 * W, cy - 0.026 * W, cx + 0.042 * W, cy + 0.03 * W), radius=0.01 * W,
                        fill=(255, 255, 255, 220))
    d.ellipse((cx - 0.016 * W, cy - 0.014 * W, cx + 0.016 * W, cy + 0.018 * W), fill=(30, 34, 44, 255))
    return Image.alpha_composite(base, ov), base


CARD_X0, CARD_TOP, CARD_PAD = 0.04, 0.315, 0.05


def wrap(text, f, width):
    words, lines, cur = text.split(), [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if f.getlength(t) <= width or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w_
    lines.append(cur)
    return lines


def card_layer(wall, message):
    """The notification at rest, as an RGBA layer the size of the screen (frosted light, dark text)."""
    x0, x1 = CARD_X0 * W, (1 - CARD_X0) * W
    pad = CARD_PAD * W
    fb = font("segoeui.ttf", 0.07 * W)
    fn = font("segoeui.ttf", 0.05 * W)
    icon = 0.088 * W
    room = (x1 - x0) - 2 * pad - icon - 0.03 * W - fn.getlength("now") - 0.03 * W
    tsize = 0.066 * W                                                    # the sender, as large as fits the row
    while font("seguisb.ttf", tsize).getlength(SENDER) > room:
        tsize -= 1
    ft = font("seguisb.ttf", tsize)
    body = wrap(message, fb, (x1 - x0) - 2 * pad)
    lh = 0.088 * W
    top = CARD_TOP * H
    h = pad * 0.8 + icon + 0.022 * W + lh * len(body) + pad * 0.85
    box = (int(x0), int(top), int(x1), int(top + h))
    bw, bh = box[2] - box[0], box[3] - box[1]
    frost = wall.crop(box).filter(ImageFilter.GaussianBlur(28)).convert("RGB")
    frost = Image.blend(frost, Image.new("RGB", frost.size, (246, 244, 240)), 0.78)
    card = frost.convert("RGBA")
    card.putalpha(rounded_mask((bw, bh), 0.065 * W))
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sm = Image.new("L", (W, H), 0)
    sm.paste(rounded_mask((bw, bh), 0.065 * W), (box[0], box[1] + int(0.01 * W)))
    shadow.putalpha(sm.filter(ImageFilter.GaussianBlur(18)).point(lambda a: int(a * 0.35)))
    layer = Image.alpha_composite(layer, shadow)
    layer.alpha_composite(card, (box[0], box[1]))
    d = ImageDraw.Draw(layer)
    ix, iy = x0 + pad, top + pad * 0.8                                   # the messages icon: a plain speech bubble
    d.rounded_rectangle((ix, iy, ix + icon, iy + icon), radius=0.24 * icon, fill=(52, 168, 112, 255))
    bx0, by0, bx1, by1 = ix + 0.2 * icon, iy + 0.24 * icon, ix + 0.8 * icon, iy + 0.68 * icon
    d.ellipse((bx0, by0, bx1, by1), fill=(255, 255, 255, 255))
    d.polygon([(bx0 + 0.12 * icon, by1 - 0.1 * icon), (bx0 + 0.04 * icon, by1 + 0.08 * icon),
               (bx0 + 0.26 * icon, by1 - 0.04 * icon)], fill=(255, 255, 255, 255))
    ty = iy + icon / 2
    d.text((ix + icon + 0.03 * W, ty), SENDER, font=ft, fill=(24, 24, 28, 255), anchor="lm")
    d.text((x1 - pad, ty), "now", font=fn, fill=(98, 98, 104, 255), anchor="rm")
    y = iy + icon + 0.022 * W
    for line in body:
        d.text((x0 + pad, y), line, font=fb, fill=(28, 28, 32, 255), anchor="la")
        y += lh
    return layer, box, body


def corners(im):
    """The display's rounded corners and its punch-hole camera, black."""
    out = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    out.paste(im.convert("RGB"), (0, 0), rounded_mask((W, H), 0.12 * W))
    d = ImageDraw.Draw(out)
    r = 0.022 * W
    d.ellipse((W / 2 - r, 0.022 * H - r, W / 2 + r, 0.022 * H + r), fill=(0, 0, 0, 255))
    return out.convert("RGB")


def main():
    os.makedirs(OUT, exist_ok=True)
    msg = canonical_message()
    print("message:", msg)
    lock, wall = lock_screen()
    corners(lock).save(os.path.join(OUT, "phone_lock.png"))
    layer, box, body = card_layer(wall, msg)
    print("card lines:", body)
    cx, cy = (box[0] + box[2]) / 2, box[1]
    for k in range(CARD_STEPS + 1):
        p = k / CARD_STEPS                                                 # 0: arriving, 1: at rest
        s = 0.9 + 0.1 * p
        a = min(1.0, p * 1.6)
        dy = (1 - p) * 0.035 * H
        sw, sh = int(W * s), int(H * s)
        lay = layer.resize((sw, sh), Image.LANCZOS)
        if a < 1:
            al = lay.getchannel("A").point(lambda v: int(v * a))
            lay.putalpha(al)
        frame = lock.copy()
        ox = int(round(cx - cx * s))
        oy = int(round(cy - cy * s - dy))
        frame.alpha_composite(lay.crop((max(0, -ox), max(0, -oy), sw, sh)), (max(0, ox), max(0, oy)))
        corners(frame).save(os.path.join(OUT, f"phone_card_{k:02d}.png"))
    with open(os.path.join(OUT, "phone_text.json"), "w", encoding="utf-8") as fh:
        json.dump({"sender": SENDER, "message": msg, "lines": body, "time": TIME, "date": DATE,
                   "source": "ui/fixtures/demo-run.json: tool.result of notify_bike_ready, job 4481, message_sent"},
                  fh, indent=1)
    if "--preview" in sys.argv:
        Image.open(os.path.join(OUT, f"phone_card_{CARD_STEPS:02d}.png")).resize((W // 3, H // 3)).show()
    print("wrote", OUT)


if __name__ == "__main__":
    main()
