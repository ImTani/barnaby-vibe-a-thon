"""Barnaby product ad, beat 7 (COMPOSE): the proof in the world. Tom's phone lies face up on a café table, the screen
dark; it buzzes and lights up with the hand-back shortcut's own text, "Hi! Your bike is ready to collect from Spokes
& Sprockets. Thank you!" from Spokes & Sprockets (the canonical run, ui/fixtures/demo-run.json; make_phone.py reads
it). Tom is not seen.

The same miniature as the story film: it imports video/v2/world/desk.py's helpers, palette, wear machinery, render
and compositor setup (Eevee, AgX, the soft bloom and vignette), and anim.py's easing. The set is new: a scrubbed oak
café table in low November sun through a glazed café window, a flat white in a speckled stoneware cup (half drunk,
the foam's tide lines left on the glaze), a croissant, a torn sugar stick, the corner of a folded newspaper, and the
phone in a worn sage silicone case. No maker's marks anywhere.

The moment is canon (video/v2/world/CONTINUITY.md): Martin hands back Tom's Brompton (job 4481) on Mon 23 Nov 2026 at
14:20, so the lock screen reads 14:20, Monday 23 November, and the light is a low winter sun (15 degrees up).

Run from the repo root (Git Bash), ONE Blender at a time:
    source scripts/env.sh
    python video/ad/world/make_phone.py            # the screen textures (cafe.py runs it if they're missing)
    "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \\
        --python video/ad/world/cafe.py -- [options]

Options (after the `--`):
    --still F,F2     review stills of these frames: out/cafe_phone_still_<F>.png (PNG)
    --frames         the whole shot, JPEG q92 (as the film's sequences) to out/_tmp_cafe_phone/0001.jpg...: render
                     beside the finished frames, then swap them in (keep the old ones as out/_prev_cafe_phone)
    --range A-B      with --frames: only frames A..B
    --samples N      Eevee samples (default 24)
    --scale P        resolution percentage of 1920x1080 (default 100)
    --save-blend     also save out/cafe.blend
    --look x,y,z,tx,ty,tz,lens,fstop
                     with --still: a debug camera (to inspect a prop close), written as out/cafe_phone_look_<F>.png

The shot: 96 frames at 24 fps (4.0 s; a 3 s insert with half a second of handle each side). The camera leans in
from frame 1 (an 85 mm lens at f/11, the frame 250 mm wide at the phone) and settles by frame 84 (155 mm wide).
Frames 1-24 the phone is dark. Frame 25 the first buzz and the screen wakes (full by 28); the notification drops in
(25-33) and reads at 640 px wide from frame ~31; the second buzz 37-44; by the end the phone has walked ~2 mm and
turned ~1 degree. events.json beside the frames lists these marks.
"""
import argparse
import json
import math
import os
import random
import subprocess
import sys
import time
from math import cos, pi, radians, sin

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
WORLD = os.path.normpath(os.path.join(HERE, "..", "..", "v2", "world"))
if WORLD not in sys.path:
    sys.path.insert(0, WORLD)
import desk as D  # noqa: E402  (Blender runs this file as a script)
import anim as A  # noqa: E402
from desk import (COLL, MATS, aim, box, cyl, grp, lathe, light, link, mat, noisy, principled, rgba,  # noqa: E402
                  sphere, sweep, use, wood, _bump)

OUT = os.path.join(HERE, "out")
SCREENS = os.path.join(OUT, "screens")
SHOT = "cafe_phone"
FPS, N_FRAMES = 24, 96

# ---------------------------------------------------------------- the timeline (frames, 1-based)
F_BUZZ = (25, 37)            # two pulses of the vibration motor, 8 frames each (a third of a second)
BUZZ_LEN = 8
F_WAKE, WAKE_LEN = 25, 4     # the screen fades up with the first pulse
F_CARD, CARD_LEN = 25, 9     # the notification drops in
F_PUSH_END = 84              # the camera's lean-in settles here
CARD_STEPS = 8               # make_phone.py's phone_card_00..08

# ---------------------------------------------------------------- the set (metres; x right, y away from camera, z up)
TZ = 0.74                    # the table top
TR = 0.33                    # its radius
PHONE_AT, PHONE_YAW = (0.012, -0.004), 1.5
CUP_AT = (-0.112, 0.09)
PLATE_AT = (-0.152, -0.112)
# the phone, in a case (mm -> m): the case outline, the lip's opening, the glass, the display's active area
CASE_HW, CASE_HH, CASE_R, CASE_T = 0.0376, 0.0756, 0.0115, 0.0104
LIP_HW, LIP_HH, LIP_R = 0.0352, 0.0732, 0.0095
GLASS_HW, GLASS_HH, GLASS_R = 0.0356, 0.0736, 0.0098
GLASS_TOP = CASE_T - 0.0009
DISPLAY = (0.0666, 0.143)    # make_phone.DISPLAY_MM
# the camera: an 85 mm lens at f/11, 55 degrees above the table, leaning in from a 250 mm wide frame to 155 mm
LENS, FSTOP, ELEV, AZIM = 85.0, 11.0, 55.0, 0.0
FRAME_W = (0.25, 0.155)
LOOK_LOCAL = ((-0.026, 0.02), (0.0, 0.016))   # where the camera looks (phone local x, y): first the table, then
                                               # between the clock and the card
FOCUS_LOCAL = (0.0, 0.012)   # the notification's text
EXPOSURE = 0.0

PHONE = {}
STATE = {}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--still", default="")
    p.add_argument("--frames", action="store_true")
    p.add_argument("--range", default="")
    p.add_argument("--samples", type=int, default=24)
    p.add_argument("--scale", type=int, default=100)
    p.add_argument("--save-blend", action="store_true")
    p.add_argument("--look", default="", help="debug camera for --still: x,y,z,tx,ty,tz,lens,fstop")
    return p.parse_args(argv)


# ================================================================ shapes
def rr_outline(hw, hh, r, n=10):
    """A rounded rectangle's outline (counter-clockwise), n segments per corner."""
    pts = []
    for cx, cy, a0 in ((hw - r, -hh + r, -90), (hw - r, hh - r, 0), (-hw + r, hh - r, 90), (-hw + r, -hh + r, 180)):
        for i in range(n + 1):
            a = radians(a0 + 90 * i / n)
            pts.append((cx + r * cos(a), cy + r * sin(a)))
    return pts


def ring_faces(bm, a, b):
    n = len(a)
    for k in range(n):
        bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))


# ================================================================ materials of the new set
def speckled(name, base, speck="#4e3e31", rough=0.2, coat=0.35):
    """Café stoneware: a creamy glaze with iron speckles and a little pooling."""
    if name in MATS:
        return MATS[name]
    m = mat(name, base, rough, spec=0.55, coat=coat)
    nt, b = m.node_tree, principled(m)
    p, p0 = D._wcoords(nt)
    dv, dc = D._vor(nt, p, 380.0)
    sp = D._math(nt, "MULTIPLY", D._ramp(nt, dv, 0.13, 0.06), D._ramp(nt, dc, 0.62, 0.66))
    col = D._mixc(nt, D._math(nt, "MULTIPLY", sp, 0.85), base, speck)
    pool = D._ramp(nt, D._nz(nt, p, 22.0, 3.0, 0.55), 0.42, 0.7)
    col = D._mixc(nt, D._math(nt, "MULTIPLY", pool, 0.3), col, D._hsv(nt, col, 0.9, 1.15))
    nt.links.new(col, b.inputs["Base Color"])
    return m


def cup_inside(name, base, level, top):
    """The cup's inner wall: the same glaze, with the milk foam's tide lines left by each sip above the coffee."""
    m = speckled(name, base)
    nt, b, col, r = D._bsdf_io(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    p = tc.outputs["Object"]
    x, y, z = D._xyz(nt, p)
    wob = D._math(nt, "MULTIPLY", D._math(nt, "SUBTRACT", D._nz(nt, p, 40.0, 3.0, 0.6), 0.5), 0.007)
    zz = D._math(nt, "ADD", z, wob)
    lines = None
    for zk, w, s in ((level + 0.004, 0.0012, 0.75), (level + 0.0105, 0.0008, 0.45), (level + 0.019, 0.0007, 0.3)):
        ln = D._math(nt, "MULTIPLY", D._ramp(nt, D._math(nt, "ABSOLUTE", D._math(nt, "SUBTRACT", zz, zk)), w, 0.0),
                     D._math(nt, "MULTIPLY", s, D._ramp(nt, D._nz(nt, p, 25.0, 2.0), 0.3, 0.55)))
        lines = ln if lines is None else D._math(nt, "MAXIMUM", lines, ln)
    film = D._math(nt, "MULTIPLY", D._ramp(nt, zz, level + 0.024, level), 0.32)
    film = D._math(nt, "MULTIPLY", film, D._ramp(nt, D._nz(nt, p, 90.0, 4.0, 0.6), 0.3, 0.6))
    stain = D._math(nt, "MAXIMUM", lines, film)
    col = D._mixc(nt, D._math(nt, "MULTIPLY", stain, 0.75), col, "#b88d62")
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(D._lerp(nt, stain, r, 0.5), b.inputs["Roughness"])
    return m


def latte_material():
    """Half a flat white: islands of milk foam on the coffee, foam clinging at the wall, a glossy surface between
    them; a ring bump whose strength is the vibration reaching the cup (animated)."""
    m = mat("coffee_latte", "#7d5232", 0.1, spec=0.5)
    nt, b = m.node_tree, principled(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    p = tc.outputs["Object"]
    x, y, z = D._xyz(nt, p)
    rr = D._math(nt, "SQRT", D._math(nt, "ADD", D._math(nt, "MULTIPLY", x, x), D._math(nt, "MULTIPLY", y, y)))
    foam = D._ramp(nt, D._nz(nt, p, 55.0, 4.0, 0.55, dist=0.3), 0.36, 0.56)
    foam = D._math(nt, "MAXIMUM", foam, D._ramp(nt, rr, 0.028, 0.037))
    lace = D._ramp(nt, D._nz(nt, p, 260.0, 3.0, 0.6), 0.45, 0.62)
    col = D._mixc(nt, foam, "#94643f", D._mixc(nt, D._math(nt, "MULTIPLY", lace, 0.4), "#d9c09c", "#bf9a70"))
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(D._lerp(nt, foam, 0.08, 0.5), b.inputs["Roughness"])
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "RINGS"
    wv.inputs["Scale"].default_value = 55.0
    wv.inputs["Distortion"].default_value = 0.0
    nt.links.new(p, wv.inputs["Vector"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.0
    bp.inputs["Distance"].default_value = 0.0004
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    STATE["ripple"] = (wv, bp)
    return m


def croissant_material():
    """Egg-washed and baked: deep mahogany on the rolls' crowns, gold down the sides, pale dough in the creases."""
    m = mat("croissant", "#c98a3e", 0.34, spec=0.5)
    nt, b = m.node_tree, principled(m)
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_type = "GEOMETRY"
    at.attribute_name = "bake"
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(at.outputs["Color"], sep.inputs[0])
    ridge, height = sep.outputs[0], sep.outputs[1]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = D._nz(nt, tc.outputs["Object"], 160.0, 5.0, 0.6)
    tone = D._math(nt, "ADD", D._math(nt, "MULTIPLY", height, 0.55), D._math(nt, "MULTIPLY", ridge, 0.42))
    tone = D._math(nt, "ADD", tone, D._math(nt, "ADD", 0.12, D._math(nt, "MULTIPLY", D._math(nt, "SUBTRACT", nz, 0.5),
                                                                       0.3)))
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.08, rgba("#e9cd98")
    els[1].position, els[1].color = 0.95, rgba("#5e2a0c")
    for pos, c in ((0.3, "#d29245"), (0.55, "#ad5e1c"), (0.75, "#83400f")):
        e = els.new(pos)
        e.color = rgba(c)
    nt.links.new(tone, ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(D._lerp(nt, ridge, 0.58, 0.4), b.inputs["Roughness"])
    _bump(nt, b, D._nz(nt, tc.outputs["Object"], 420.0, 4.0, 0.65), 0.35, 0.0005)
    return m


def newsprint():
    """A newspaper's inside page: grey newsprint, columns of body type with ragged paragraph ends, a headline bar, a
    photo block. Only ever a soft corner of the frame, so the type is texture, never words."""
    m = mat("newsprint", "#e2ddd0", 0.85, spec=0.3)
    nt, b = m.node_tree, principled(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    p = tc.outputs["Object"]
    x, y, z = D._xyz(nt, p)
    cw, pitch = 0.052, 0.0029
    cx = D._math(nt, "DIVIDE", D._math(nt, "ADD", x, 0.5), cw)
    colx = D._math(nt, "FRACT", cx)
    incol = D._math(nt, "MULTIPLY", D._math(nt, "GREATER_THAN", colx, 0.085), D._math(nt, "LESS_THAN", colx, 0.985))
    ly = D._math(nt, "DIVIDE", y, pitch)
    inline = D._math(nt, "LESS_THAN", D._math(nt, "FRACT", ly), 0.4)
    wn = nt.nodes.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "2D"
    cmb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(D._math(nt, "FLOOR", cx), cmb.inputs[0])
    nt.links.new(D._math(nt, "FLOOR", ly), cmb.inputs[1])
    nt.links.new(cmb.outputs[0], wn.inputs["Vector"])
    end = D._math(nt, "GREATER_THAN", wn.outputs["Value"], 0.86)            # a paragraph's last line stops short
    stop = D._math(nt, "ADD", 0.985, D._math(nt, "MULTIPLY", end, -0.6))
    inlen = D._math(nt, "LESS_THAN", colx, stop)
    words = D._ramp(nt, D._nz(nt, D._vmath(nt, "MULTIPLY", p, (420.0, 40.0, 1.0)), 1.0, 1.0), 0.3, 0.34)
    body = D._math(nt, "MULTIPLY", D._math(nt, "MULTIPLY", D._math(nt, "MULTIPLY", incol, inline), inlen), words)
    head = D._math(nt, "MULTIPLY", D._ramp(nt, y, 0.088, 0.09),
                   D._math(nt, "LESS_THAN", D._math(nt, "FRACT", D._math(nt, "DIVIDE", y, 0.011)), 0.6))
    photo = D._math(nt, "MULTIPLY", D._math(nt, "MULTIPLY", D._ramp(nt, x, -0.06, -0.059), D._ramp(nt, x, 0.045, 0.044)),
                    D._math(nt, "MULTIPLY", D._ramp(nt, y, 0.02, 0.021), D._ramp(nt, y, 0.08, 0.079)))
    body = D._math(nt, "MULTIPLY", body, D._math(nt, "SUBTRACT", 1.0, photo))
    ink = D._math(nt, "MAXIMUM", D._math(nt, "MULTIPLY", body, 0.5), D._math(nt, "MULTIPLY", head, 0.8))
    col = D._mixc(nt, ink, "#e2ddd0", "#3d3a37")
    col = D._mixc(nt, D._math(nt, "MULTIPLY", photo, D._math(nt, "ADD", 0.35, D._math(
        nt, "MULTIPLY", D._nz(nt, p, 60.0, 3.0), 0.4))), col, "#5d5853")
    nt.links.new(col, b.inputs["Base Color"])
    return m


def screen_material():
    """The phone's glass: black, glossy, a few thumb smears; emission = the lock screen image (UV 0..1 = the display's
    active area; CLIP leaves the border black) times the screen's level (animated)."""
    m = bpy.data.materials.new("cafe_screen")
    m.use_nodes = True
    nt = m.node_tree
    b = principled(m)
    b.inputs["Base Color"].default_value = rgba("#020203")
    b.inputs["Roughness"].default_value = 0.1
    b.inputs["Specular IOR Level"].default_value = 0.5
    b.inputs["Coat Weight"].default_value = 1.0
    b.inputs["Coat Roughness"].default_value = 0.03
    uv = nt.nodes.new("ShaderNodeUVMap")
    tx = nt.nodes.new("ShaderNodeTexImage")
    tx.interpolation = "Cubic"
    tx.extension = "CLIP"
    nt.links.new(uv.outputs["UV"], tx.inputs["Vector"])
    nt.links.new(tx.outputs["Color"], b.inputs["Emission Color"])
    level = nt.nodes.new("ShaderNodeValue")
    level.outputs[0].default_value = 0.0
    nt.links.new(level.outputs[0], b.inputs["Emission Strength"])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    p = tc.outputs["Object"]
    x, y, z = D._xyz(nt, p)
    sm = D._ramp(nt, D._nz(nt, p, 26.0, 3.0, 0.6, dist=0.9), 0.56, 0.74)
    sm = D._math(nt, "MULTIPLY", sm, D._math(nt, "ADD", 0.3, D._math(nt, "MULTIPLY", D._ramp(nt, y, 0.02, -0.06), 0.7)))
    tip_d, tip_c = D._vor(nt, D._vmath(nt, "MULTIPLY", p, (1.0, 0.8, 1.0)), 70.0)
    tip = D._math(nt, "MULTIPLY", D._ramp(nt, tip_d, 0.3, 0.12), D._ramp(nt, tip_c, 0.94, 0.96))
    sm = D._math(nt, "MAXIMUM", sm, D._math(nt, "MULTIPLY", tip, 0.6))
    nt.links.new(D._math(nt, "ADD", 0.03, D._math(nt, "MULTIPLY", sm, 0.16)), b.inputs["Coat Roughness"])
    nt.links.new(D._math(nt, "ADD", 0.1, D._math(nt, "MULTIPLY", sm, 0.2)), b.inputs["Roughness"])
    PHONE.update(tex=tx, level=level)
    return m


def oak_top(name="cafe_oak"):
    """The table top: oak boards glued edge to edge (~105 mm), each its own tone, a dark hairline between them; the
    grain wanders, the pores run as fine dark streaks, and the quartersawn rays show as pale flecks. Oiled, matte."""
    if name in MATS:
        return MATS[name]
    m = mat(name, "#a07a55", 0.5, spec=0.45, coat=0.06)
    nt, b = m.node_tree, principled(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    p = tc.outputs["Object"]
    x, y, z = D._xyz(nt, p)
    bw = 0.105
    yb = D._math(nt, "DIVIDE", D._math(nt, "ADD", y, 0.5), bw)
    idx = D._math(nt, "FLOOR", yb)
    fr = D._math(nt, "FRACT", yb)
    wn = nt.nodes.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "1D"
    nt.links.new(idx, wn.inputs["W"])
    tone = wn.outputs["Value"]
    warp = D._math(nt, "MULTIPLY", D._math(nt, "SUBTRACT", D._nz(nt, D._vmath(nt, "MULTIPLY", p, (2.5, 7.0, 1.0)), 1.0,
                                                               2.0), 0.5), 0.02)
    cmb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(x, cmb.inputs[0])
    nt.links.new(D._math(nt, "ADD", D._math(nt, "ADD", y, warp), D._math(nt, "MULTIPLY", idx, 0.37)), cmb.inputs[1])
    nt.links.new(z, cmb.inputs[2])
    q = cmb.outputs[0]
    streak = D._nz(nt, D._vmath(nt, "MULTIPLY", q, (1.2, 55.0, 55.0)), 1.0, 5.0, 0.6)
    pores = D._ramp(nt, D._nz(nt, D._vmath(nt, "MULTIPLY", q, (2.0, 420.0, 420.0)), 1.0, 2.0), 0.58, 0.7)
    fv, fc = D._vor(nt, D._vmath(nt, "MULTIPLY", q, (35.0, 330.0, 330.0)), 1.0)
    fleck = D._math(nt, "MULTIPLY", D._ramp(nt, fv, 0.16, 0.06), D._ramp(nt, fc, 0.8, 0.84))
    col = D._mixc(nt, D._ramp(nt, streak, 0.34, 0.7), "#a68058", "#85603f")
    col = D._hsv(nt, col, D._math(nt, "ADD", 0.9, D._math(nt, "MULTIPLY", tone, 0.2)),
                 D._math(nt, "ADD", 0.88, D._math(nt, "MULTIPLY", tone, 0.2)))
    col = D._mixc(nt, D._math(nt, "MULTIPLY", pores, 0.45), col, "#5a3c24")
    col = D._mixc(nt, D._math(nt, "MULTIPLY", fleck, 0.22), col, "#c09a72")
    seam = D._ramp(nt, D._math(nt, "MULTIPLY", D._math(nt, "MINIMUM", fr, D._math(nt, "SUBTRACT", 1.0, fr)), bw),
                   0.0007, 0.0)
    col = D._mixc(nt, D._math(nt, "MULTIPLY", seam, 0.7), col, "#3e2716")
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(D._lerp(nt, pores, D._math(nt, "ADD", 0.46, D._math(nt, "MULTIPLY", tone, 0.08)), 0.62),
                 b.inputs["Roughness"])
    _bump(nt, b, D._math(nt, "SUBTRACT", D._math(nt, "MULTIPLY", streak, 0.3), D._math(nt, "ADD", pores, seam)), 0.12,
          0.0006)
    return m


def cafe_materials(M):
    M["cafe_oak"] = oak_top()
    M["cafe_floor"] = wood("cafe_floor", "#5e4130", "#48311f", 0.7, axis="Y", grain=5.0)
    M["cafe_plaster"] = noisy("cafe_plaster", "#e4d6bd", "#d8c8aa", 0.9, scale=4.0, bump=0.05)
    M["cafe_wainscot"] = mat("cafe_wainscot", "#4f6a5d", 0.5, spec=0.45)
    M["cafe_trim"] = mat("cafe_trim", "#ece4d2", 0.4, spec=0.5)
    M["cast_iron"] = mat("cast_iron", "#1d1c1b", 0.6, metal=0.7)
    M["phone_case"] = mat("phone_case", "#66796b", 0.62, spec=0.4)
    M["phone_edge"] = mat("phone_edge", "#08090a", 0.2, spec=0.6)
    M["phone_port"] = mat("phone_port", "#050505", 0.8)
    M["glaze"] = speckled("stoneware", "#ece4d4")
    M["glaze_raw"] = noisy("stoneware_raw", "#b9a184", "#a68d70", 0.88, scale=300.0, bump=0.1)
    M["sachet"] = noisy("sachet_kraft", "#b08452", "#9d7144", 0.78, scale=420.0, bump=0.12)
    M["sugar"] = mat("sugar", "#c99252", 0.28, spec=0.6)
    M["sky_out"] = mat("sky_out", "#dfe6ea", 1.0, emit="#e7ecf0", estr=2.2)
    return M


# ================================================================ the room (lights it and is seen in the glass)
WALL_X = 1.25                 # the window wall's inner face (x): the café's front, on the right of the table
WIN_Y, WIN_Z = (-0.85, 0.95), (0.88, 2.3)


def build_room(M):
    use("SET")
    box("floor", (3.6, 3.6, 0.04), (0.0, 0.3, -0.02), M["cafe_floor"], bev=0)
    t = 0.25
    xc = WALL_X + t / 2
    y0, y1, zt = -1.4, 2.0, 2.85
    P = M["cafe_plaster"]
    box("wall_win_low", (t, y1 - y0, WIN_Z[0]), (xc, (y0 + y1) / 2, WIN_Z[0] / 2), P, bev=0)
    box("wall_win_high", (t, y1 - y0, zt - WIN_Z[1]), (xc, (y0 + y1) / 2, (zt + WIN_Z[1]) / 2), P, bev=0)
    box("wall_win_s", (t, WIN_Y[0] - y0, WIN_Z[1] - WIN_Z[0]), (xc, (y0 + WIN_Y[0]) / 2, sum(WIN_Z) / 2), P, bev=0)
    box("wall_win_n", (t, y1 - WIN_Y[1], WIN_Z[1] - WIN_Z[0]), (xc, (y1 + WIN_Y[1]) / 2, sum(WIN_Z) / 2), P, bev=0)
    # the window: a painted frame, a mullion and transom, glazing bars; bar_b's shadow crosses the table just behind
    # the phone (through the cup), the mullion's falls off the table's front edge
    xf = WALL_X + 0.11
    for nm, y, w in (("jamb_s", WIN_Y[0] + 0.03, 0.06), ("jamb_n", WIN_Y[1] - 0.03, 0.06), ("mullion", 0.05, 0.06),
                     ("bar_a", -0.42, 0.028), ("bar_b", 0.5, 0.028)):
        box("win_" + nm, (0.07, w, WIN_Z[1] - WIN_Z[0]), (xf, y, sum(WIN_Z) / 2), M["cafe_trim"], bev=0.004)
    for nm, z, h in (("sill", WIN_Z[0] + 0.03, 0.06), ("head", WIN_Z[1] - 0.03, 0.06), ("transom", 1.86, 0.06),
                     ("bar_c", 1.34, 0.028)):
        box("win_" + nm, (0.07, WIN_Y[1] - WIN_Y[0], h), (xf, sum(WIN_Y) / 2, z), M["cafe_trim"], bev=0.004)
    box("win_board", (0.3, WIN_Y[1] - WIN_Y[0] + 0.1, 0.03), (WALL_X - 0.02, sum(WIN_Y) / 2, WIN_Z[0] - 0.015),
        M["cafe_trim"], bev=0.006)
    sky = box("sky_out", (0.02, 6.0, 4.0), (3.2, 0.2, 1.6), M["sky_out"], bev=0)
    sky.visible_shadow = False
    # the far wall: green panelling under cream plaster; the near wall; the left wall; the ceiling
    box("wall_n", (3.6, 0.1, zt), (0.0, y1 + 0.05, zt / 2), P, bev=0)
    box("wainscot_n", (2.5, 0.03, 1.0), (0.0, y1 - 0.015, 0.5), M["cafe_wainscot"], bev=0.004)
    box("rail_n", (2.5, 0.05, 0.04), (0.0, y1 - 0.025, 1.0), M["cafe_trim"], bev=0.006)
    box("wall_s", (3.6, 0.1, zt), (0.0, y0 - 0.05, zt / 2), P, bev=0)
    box("wall_w", (0.1, y1 - y0, zt), (-1.35, (y0 + y1) / 2, zt / 2), P, bev=0)
    box("wainscot_w", (0.03, y1 - y0, 1.0), (-1.285, (y0 + y1) / 2, 0.5), M["cafe_wainscot"], bev=0.004)
    box("ceiling", (3.6, y1 - y0, 0.06), (0.0, (y0 + y1) / 2, zt + 0.03), P, bev=0)
    # a pendant over the table: enamel dome, a warm bulb (on: November)
    pg = grp("pendant", (0.06, 0.36, 1.5))
    D.tube("pendant_cord", (0, 0, 0.12), (0, 0, zt - 1.52), 0.0025, M["cord"], parent=pg)
    lathe("pendant_shade", [(0.0, 0.13), (0.03, 0.128), (0.1, 0.06), (0.135, 0.0), (0.132, -0.002), (0.097, 0.056),
                            (0.028, 0.124), (0.0, 0.126)], n=40, m=[mat("enamel_green", "#2f4a3f", 0.3, coat=0.4)],
          parent=pg)
    sphere("pendant_bulb", 0.022, (0, 0, 0.07), mat("bulb_warm", "#fff0d8", 0.3, emit="#ffd7a0", estr=2.5), seg=16,
           rings=10, parent=pg)
    return pg


# ================================================================ the table and what's on it
def build_table(M):
    use("SET")
    top = cyl("table_top", TR, 0.028, (0, 0, TZ - 0.014), M["cafe_oak"], n=72, bev=0.007, seg=3)
    top["hs"] = [0.0, 0.0, 0.0]
    cyl("table_col", 0.032, TZ - 0.07, (0, 0, 0.04), M["cast_iron"], n=20, base=True)
    lathe("table_collar", [(0.0, TZ - 0.03), (0.07, TZ - 0.03), (0.07, TZ - 0.038), (0.04, TZ - 0.05), (0.032, TZ - 0.07),
                           (0.0, TZ - 0.07)], n=24, m=M["cast_iron"])
    lathe("table_foot", [(0.0, 0.0), (0.24, 0.0), (0.24, 0.012), (0.2, 0.02), (0.06, 0.045), (0.035, 0.07),
                         (0.0, 0.07)], n=40, m=M["cast_iron"])


def table_marks(m):
    """Years of a café: old cup rings, the varnish rubbed pale and matte round the rim where arms rest, a few dents."""
    nt, b, col, r = D._bsdf_io(m)
    pos, x, y, z = D._world_xy(nt)
    col, r = D.ring_marks(nt, col, r, x, y, [(-0.097, 0.139, 0.0405, 0.75), (-0.13, 0.105, 0.036, 0.35),
                                             (0.118, 0.052, 0.0372, 0.55), (0.136, 0.041, 0.0368, 0.3),
                                             (0.17, -0.12, 0.034, 0.55), (0.06, 0.2, 0.039, 0.3)], stain="#4d311d")
    rr = D._math(nt, "SQRT", D._math(nt, "ADD", D._math(nt, "MULTIPLY", x, x), D._math(nt, "MULTIPLY", y, y)))
    rim = D._math(nt, "MULTIPLY", D._ramp(nt, rr, TR - 0.06, TR - 0.004),
                  D._ramp(nt, D._nz(nt, pos, 16.0, 4.0, 0.6), 0.3, 0.62))
    col = D._mixc(nt, D._math(nt, "MULTIPLY", rim, 0.55), col, D._hsv(nt, col, 1.15, 0.8))
    r = D._lerp(nt, D._math(nt, "MULTIPLY", rim, 0.8), r, 0.7)
    dv, dc = D._vor(nt, pos, 26.0)
    dent = D._math(nt, "MULTIPLY", D._ramp(nt, dv, 0.05, 0.02), D._ramp(nt, dc, 0.92, 0.94))
    col = D._mixc(nt, D._math(nt, "MULTIPLY", dent, 0.45), col, D._hsv(nt, col, 0.62))
    nt.links.new(col, b.inputs["Base Color"])
    nt.links.new(r, b.inputs["Roughness"])


def build_phone(M):
    """A plain modern phone in a sage silicone case (no logo, no maker's shape): the case's soft lip, the glass inside
    it with the display (a punch-hole camera at the top), the case's button bumps, the port and speaker holes."""
    use("SET")
    g = grp("phone", (PHONE_AT[0], PHONE_AT[1], TZ), (0, 0, PHONE_YAW))
    O = rr_outline(CASE_HW, CASE_HH, CASE_R)
    I = rr_outline(LIP_HW, LIP_HH, LIP_R)
    bm = bmesh.new()
    ob0 = [bm.verts.new((x, y, 0.0)) for x, y in O]
    ob1 = [bm.verts.new((x, y, CASE_T)) for x, y in O]
    ib1 = [bm.verts.new((x, y, CASE_T)) for x, y in I]
    ib0 = [bm.verts.new((x, y, CASE_T - 0.0022)) for x, y in I]
    bm.faces.new(ob0[::-1])
    ring_faces(bm, ob0, ob1)
    ring_faces(bm, ob1, ib1)
    ring_faces(bm, ib1, ib0)
    bm.faces.new(ib0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    case = D.finish("phone_case", bm, M["phone_case"], g, angle=30)
    D.bevel(case, 0.0017, 3, angle=30)
    case["hs"] = [CASE_HW, CASE_HH, CASE_T / 2]
    case["hc"] = [0.0, 0.0, CASE_T / 2]
    # the glass: its top face is the screen (UV = the display's active area), the rest black
    G = rr_outline(GLASS_HW, GLASS_HH, GLASS_R)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    lo = [bm.verts.new((x, y, GLASS_TOP - 0.0016)) for x, y in G]
    hi = [bm.verts.new((x, y, GLASS_TOP)) for x, y in G]
    f_top = bm.faces.new(hi)
    f_bot = bm.faces.new(lo[::-1])
    ring_faces(bm, lo, hi)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.material_index = 0 if f is f_top else 1
        for lp in f.loops:
            lp[uvl].uv = (lp.vert.co.x / DISPLAY[0] + 0.5, lp.vert.co.y / DISPLAY[1] + 0.5)
    glass = D.finish("phone_glass", bm, [screen_material(), M["phone_edge"]], g, smooth=False)
    PHONE["glass"] = glass
    # a planar probe on the glass: it reflects the room above (the ceiling, the pendant, the window's light)
    pd = bpy.data.lightprobes.new("phone_probe", "PLANE")
    pd.influence_distance = 0.004
    try:
        pd.clip_start = 0.001
    except AttributeError:
        pass
    po = bpy.data.objects.new("phone_probe", pd)
    link(po, g, "SET")
    po.location = (0, 0, GLASS_TOP + 0.0002)
    po.scale = (GLASS_HW + 0.002, GLASS_HH + 0.002, 1.0)
    # the case's button bumps: power on the right, volume on the left; the port and speaker holes at the foot
    for nm, x, y, L in (("btn_power", 1, 0.022, 0.017), ("btn_vol_up", -1, 0.04, 0.012), ("btn_vol_dn", -1, 0.024,
                                                                                          0.012)):
        box("phone_" + nm, (0.0016, L, 0.0042), (x * (CASE_HW - 0.0002), y, CASE_T * 0.52), M["phone_case"],
            bev=0.0007, seg=2, parent=g)
    box("phone_port", (0.0094, 0.0016, 0.0034), (0, -CASE_HH + 0.0005, CASE_T * 0.5), M["phone_port"], bev=0.0012,
        seg=3, parent=g)
    for s in (-1, 1):
        for k in range(4):
            cyl(f"phone_spk{s}_{k}", 0.0008, 0.0016, (s * (0.0095 + 0.0026 * k), -CASE_HH + 0.0005, CASE_T * 0.5),
                M["phone_port"], rot=(90, 0, 0), n=8, parent=g)
    return g


def build_cup(M, loc, yaw):
    """A flat white, half drunk, in a speckled stoneware cup on its saucer; a teaspoon on the saucer."""
    use("SET")
    g = grp("cup", (loc[0], loc[1], TZ), (0, 0, yaw))
    sau = grp("saucer", (0, 0, 0), parent=g)
    lathe("saucer_body", [(0.0, 0.0042), (0.024, 0.0046), (0.0262, 0.0038), (0.028, 0.0044), (0.05, 0.0072),
                          (0.068, 0.0118), (0.0742, 0.0136), (0.0748, 0.0122), (0.0705, 0.0098), (0.051, 0.0043),
                          (0.041, 0.0013), (0.039, 0.0), (0.034, 0.0), (0.032, 0.0013), (0.0, 0.0016)], n=64,
          m=[M["glaze"], M["glaze_raw"]], seg_mats=[0] * 10 + [1, 1, 1, 0], parent=sau)
    level, top = 0.036, 0.0625
    zc = 0.0046
    cup = grp("cup_body_g", (0, 0, zc), parent=g)
    inside = cup_inside("stoneware_in", "#ece4d4", level, top)
    prof = [(0.0, 0.0), (0.0225, 0.0), (0.0238, 0.0035), (0.026, 0.0058), (0.033, 0.014), (0.0392, 0.027),
            (0.0428, 0.042), (0.0447, 0.055), (0.0452, 0.0615), (0.0446, 0.0627), (0.0425, 0.0612),
            (0.0412, 0.05), (0.0385, 0.037), (0.0335, 0.0245), (0.026, 0.0145), (0.016, 0.0092), (0.0, 0.0085)]
    lathe("cup_body", prof, n=64, m=[M["glaze"], M["glaze_raw"], inside],
          seg_mats=[1, 1, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2], parent=cup)
    lathe("cup_coffee", [(0.0, level), (0.0388, level)], n=64, m=latte_material(), parent=cup)
    # the handle: an ear swept from inside the wall at the top, out and down, back into the wall
    def wall_r(z):
        for (r0, z0), (r1, z1) in zip(prof[3:9], prof[4:10]):
            if z0 <= z <= z1:
                return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
        return prof[8][0]
    pts = []
    zt_, zb_ = 0.05, 0.022
    for i in range(25):
        u = i / 24
        z = zt_ + (zb_ - zt_) * u
        bulge = 0.0165 * sin(pi * u) ** 0.8
        z += 0.004 * sin(pi * u)
        pts.append((wall_r(z) - 0.0025 + bulge, 0.0, z))
    sweep("cup_handle", pts, (0, 1, 0), D.rounded_rect(0.0045, 0.0029, n=14, k=0.45), M["glaze"], parent=cup)
    # the teaspoon on the saucer, bowl by the cup, handle out to the front right
    sp = grp("spoon", (0.0, -0.058, 0.0118), (0, 0, -8), parent=g)
    bowl = sphere("spoon_bowl", 0.0105, (0.0, 0.0, 0.0), M["steel"], seg=20, rings=10, parent=sp,
                  scale=(1.0, 0.68, 0.2))
    bowl.rotation_euler = (0, radians(-4), 0)
    hp = [(0.009, 0.0, 0.0006), (0.022, 0.0, 0.0012), (0.036, 0.0, 0.0028), (0.05, 0.0, 0.0047),
          (0.062, 0.0, 0.0056), (0.071, 0.0, 0.0058)]
    sweep("spoon_handle", hp, (0, 1, 0), D.rounded_rect(0.0024, 0.0007, n=10, k=0.4), M["steel"], parent=sp,
          taper=[0.75, 0.7, 0.9, 1.1, 1.25, 1.2])
    return g


def build_croissant(M, plate_at, yaw):
    """A croissant on a side plate: a crescent of rolled layers, the tips tucked in, a few flakes shed."""
    use("SET")
    g = grp("plate", (plate_at[0], plate_at[1], TZ), (0, 0, yaw))
    lathe("plate_body", [(0.0, 0.0062), (0.058, 0.0068), (0.073, 0.0092), (0.0855, 0.0134), (0.0885, 0.0138),
                         (0.0882, 0.0118), (0.0725, 0.0052), (0.059, 0.0014), (0.057, 0.0), (0.051, 0.0),
                         (0.049, 0.0013), (0.0, 0.0016)], n=64, m=[M["glaze"], M["glaze_raw"]],
          seg_mats=[0] * 7 + [1, 1, 1, 0], parent=g)
    cg = grp("croissant", (0.004, 0.0, 0.0064), (0, 0, 8), parent=g)
    nS, nC, Rc = 84, 22, 0.048
    a0, a1 = radians(-80), radians(80)
    bm = bmesh.new()
    col = bm.loops.layers.color.new("bake")
    rings, info = [], {}
    for i in range(nS + 1):
        s = i / nS
        a = a0 + (a1 - a0) * s
        env = sin(pi * s) ** 1.05
        rc = Rc - 0.014 * (1 - env)                                  # the tips curl in towards the middle
        spine = Vector((rc * cos(a), rc * sin(a), 0.0))
        nrm = Vector((cos(a), sin(a), 0.0))
        ring = []
        for j in range(nC):
            th = 2 * pi * j / nC
            cx, cz = cos(th), sin(th)
            ph = 7.0 * s + 0.2 * cx                                   # the rolls run diagonally round the body
            roll = 2.0 * abs(math.sin(pi * ph)) ** 0.6 - 1.0          # crowns round, grooves pinched
            r = 0.003 + 0.0225 * env * (1.0 + 0.2 * roll * env ** 0.5)
            h = r * 0.82 * cz
            if h < 0:
                h *= 0.22                                             # flat on the plate
            p = spine + nrm * (r * cx) + Vector((0.0, 0.0, h + r * 0.2))
            v = bm.verts.new(p)
            info[v] = (0.5 + 0.5 * roll, max(0.0, cz) * env)
            ring.append(v)
        rings.append(ring)
    for ra, rb in zip(rings, rings[1:]):
        ring_faces(bm, ra, rb)
    for ring, end in ((rings[0], 0), (rings[-1], 1)):
        c = bm.verts.new(sum((v.co for v in ring), Vector()) / len(ring))
        info[c] = (0.5, 0.2)
        for j in range(nC):
            f = bm.faces.new((ring[j], ring[(j + 1) % nC], c) if end else (ring[(j + 1) % nC], ring[j], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        for lp in f.loops:
            rd, ht = info[lp.vert]
            lp[col] = (rd, ht, 0.0, 1.0)
    D.finish("croissant_body", bm, croissant_material(), cg, angle=70)
    rng = random.Random(14)
    flake = mat("croissant_flake", "#9a5a22", 0.5)
    for k in range(9):                                                # flakes on the plate, two on the table
        on_table = k >= 7
        a, rr = rng.uniform(0, 2 * pi), rng.uniform(0.035, 0.07) if not on_table else rng.uniform(0.1, 0.13)
        z = 0.0068 if rr < 0.06 and not on_table else (0.0 if on_table else 0.0072 + (rr - 0.06) * 0.25)
        sphere(f"flake{k}", rng.uniform(0.0015, 0.0032), (rr * cos(a), rr * sin(a), z + 0.0004), flake, seg=6,
               rings=4, parent=g, scale=(1.8, 1.0, 0.18)).rotation_euler = (0, 0, rng.uniform(0, 3))
    return g


def sachet_material(M):
    """Kraft paper (a demerara stick) with a printed band near the crimped end (no words: nobody's brand)."""
    m = M["sachet"]
    nt, b, col, r = D._bsdf_io(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    x, y, z = D._xyz(nt, tc.outputs["Object"])
    band = D._math(nt, "MAXIMUM", D._math(nt, "MULTIPLY", D._ramp(nt, x, -0.0245, -0.0235),
                                          D._ramp(nt, x, -0.0115, -0.0125)),
                   D._math(nt, "MULTIPLY", D._ramp(nt, x, -0.0075, -0.0068), D._ramp(nt, x, -0.0048, -0.0055)))
    nt.links.new(D._mixc(nt, D._math(nt, "MULTIPLY", band, 0.85), col, "#4a2f1d"), b.inputs["Base Color"])
    return m


def build_sachet(M, loc, yaw):
    """A paper sugar stick: flat, crimped shut at one end, torn open at the other, demerara spilled from the tear."""
    use("SET")
    g = grp("sachet", (loc[0], loc[1], TZ), (0, 0, yaw))
    L, w, t = 0.074, 0.0112, 0.0019
    rng = random.Random(3)
    bm = bmesh.new()
    n, m_ = 34, 8
    top, bot = [], []
    for i in range(n + 1):
        x = -L / 2 + L * i / n
        crimp = D.clamp01_((x + L / 2 - 0.0055) / 0.002)                # the crimped seal: flat, then the pillow
        open_ = D.clamp01_((x - L / 2 + 0.01) / 0.01)                   # the torn end puffs open a little
        rt, rb = [], []
        for j in range(m_ + 1):
            xx = x
            if i == 0:
                xx = x + (0.0009 if j % 2 else 0.0)                     # the crimp's zigzag edge
            if i == n:
                xx = x - 0.0035 * rng.random()                          # the tear
            yy = -w / 2 + w * j / m_
            h = 0.0003 + (t * (0.3 + 0.7 * sin(pi * j / m_)) - 0.0003) * crimp * (1 + 0.35 * open_)
            rt.append(bm.verts.new((xx, yy, h)))
            rb.append(bm.verts.new((xx, yy, 0.00015 + 0.0004 * open_ * sin(pi * j / m_))))
        top.append(rt)
        bot.append(rb)
    for i in range(n):
        for j in range(m_):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
        bm.faces.new((top[i][0], bot[i][0], bot[i + 1][0], top[i + 1][0]))
        bm.faces.new((top[i][m_], top[i + 1][m_], bot[i + 1][m_], bot[i][m_]))
    bm.faces.new([top[0][j] for j in range(m_ + 1)] + [bot[0][j] for j in range(m_, -1, -1)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    s = D.finish("sachet_body", bm, sachet_material(M), g, angle=50)
    s["age"] = 0.0
    for k in range(30):                                               # the spill: crystals fanning out of the tear
        d = 0.002 + 0.028 * rng.random() ** 1.6
        a = rng.gauss(0.0, 0.45)
        sz = rng.uniform(0.0007, 0.0012)
        box(f"sugar{k}", (sz, sz * 0.85, sz * 0.7), (L / 2 + d * cos(a), d * sin(a), sz * 0.3), M["sugar"],
            rot=(rng.uniform(0, 40), rng.uniform(0, 40), rng.uniform(0, 90)), bev=0, parent=g)
    return g


def build_newspaper(M, loc, yaw):
    """The corner of a folded newspaper someone left: a few sheets, the fold rounded, the top one lifting."""
    use("SET")
    g = grp("newspaper", (loc[0], loc[1], TZ), (0, 0, yaw))
    paper = newsprint()
    w, d = 0.29, 0.21
    for k in range(3):
        lift = (lambda x, y, k=k: 0.0025 * k + (0.006 * max(0.0, (x + 0.06) / 0.1) ** 2 if k == 2 and x > -0.06
                                               and y < -0.05 else 0.0))
        D.slab(f"news_sheet{k}", w - 0.002 * k, d - 0.0015 * k, 0.0004, paper, lift=lift, nx=20, ny=14, parent=g,
               loc=(0.001 * k, 0.0008 * k, 0.0), rot=(0, 0, 0.4 * k))
    D.tube("news_fold", (-w / 2 + 0.002, -d / 2, 0.0035), (-w / 2 + 0.002, d / 2, 0.0035), 0.0035, paper, n=10,
           parent=g)
    return g


# ================================================================ lights, camera
SUN_DIR = Vector((-0.9, -0.24, -0.25)).normalized()     # low winter sun through the window (travel direction)
SUN_STRENGTH = 14.0


def build_lights(M):
    sun = light("C_sun", "SUN", (2.0, 0.6, 1.4), SUN_STRENGTH, (1.0, 0.9, 0.74), "SET")
    sun.data.angle = radians(0.9)
    sun.rotation_euler = SUN_DIR.to_track_quat("-Z", "Y").to_euler()
    light("C_window_sky", "AREA", (WALL_X - 0.05, sum(WIN_Y) / 2, sum(WIN_Z) / 2 - 0.1), 32.0, (0.8, 0.87, 1.0), "SET",
          target=(-0.4, 0.0, 0.6), size=1.6, size_y=1.3)
    light("C_room", "AREA", (0.5, 0.0, 2.7), 14.0, (1.0, 0.86, 0.7), "SET", target=(0.3, 0.0, 0.0), size=2.4,
          size_y=2.4)
    # the far wall's top and the ceiling over the table, evenly lit (the sunlit floor's bounce): the phone's dark
    # glass reflects them, so they are one soft tone, not a hard line where the wall meets the ceiling
    light("C_bounce_up", "AREA", (0.3, 0.9, 1.3), 30.0, (1.0, 0.88, 0.74), "SET", target=(0.3, 2.0, 2.85), size=3.0,
          size_y=2.0)
    pl = light("C_pendant", "POINT", (0.06, 0.36, 1.54), 5.0, (1.0, 0.78, 0.52), "SET", radius=0.03)
    pl.data.specular_factor = 0.0                      # its glint in the glass is the bulb's own reflection
    w = bpy.context.scene.world.node_tree
    bg = w.nodes["Background"]
    bg.inputs[0].default_value = rgba("#cbbba4")
    bg.inputs[1].default_value = 0.22


def phone_world(local, base=True):
    """A point on the phone (local x, y on the glass) in world space, at the phone's resting pose or as it is now."""
    g = PHONE["root"]
    if base:
        mw = Matrix.Translation((PHONE_AT[0], PHONE_AT[1], TZ)) @ Matrix.Rotation(radians(PHONE_YAW), 4, "Z")
    else:
        bpy.context.view_layer.update()
        mw = g.matrix_world
    return mw @ Vector((local[0], local[1], GLASS_TOP))


def build_camera():
    tgt = phone_world(LOOK_LOCAL[1])
    d = Vector((sin(radians(AZIM)) * cos(radians(ELEV)), -cos(radians(AZIM)) * cos(radians(ELEV)), sin(radians(ELEV))))
    cam = D.camera("C_cam", tgt + d * 0.5, tgt, LENS, FSTOP, phone_world(FOCUS_LOCAL))
    STATE.update(cam=cam, focus=cam.data.dof.focus_object, dir=d, tgts=[phone_world(p) for p in LOOK_LOCAL])
    bpy.context.scene.camera = cam
    return cam


# ================================================================ the shot, frame by frame
def buzz(f):
    """The phone's offset (x, y in metres, yaw in degrees) at frame f: two pulses of the motor, each a jitter plus a
    small walk; and the envelope of the vibration (for the coffee's ripple)."""
    walk = [(0.0009, 0.00035, 0.55), (0.0008, 0.0005, 0.45)]
    dx = dy = dyaw = 0.0
    env = 0.0
    for k, fb in enumerate(F_BUZZ):
        u = (f - fb + 1) / BUZZ_LEN
        if u <= 0:
            continue
        w = A.sine(min(u, 1.0))
        dx += walk[k][0] * w
        dy += walk[k][1] * w
        dyaw += walk[k][2] * w
        if u <= 1.0:
            rng = random.Random(9000 + f)
            amp = sin(pi * min(1.0, u * 1.15)) ** 0.5
            dx += rng.uniform(-1, 1) * 0.00028 * amp
            dy += rng.uniform(-1, 1) * 0.00028 * amp
            dyaw += rng.uniform(-1, 1) * 0.14 * amp
            env = max(env, min(1.0, u * 3.0))                       # the ripple builds while the motor runs
        else:
            env = max(env, math.exp(-(f - fb - BUZZ_LEN + 1) / 6.0))  # and dies away after it
    return dx, dy, dyaw, env


def screen_state(f):
    """(level 0..1, card image index) at frame f."""
    level = A.smoother((f - F_WAKE + 1) / WAKE_LEN) if f >= F_WAKE else 0.0
    if f < F_CARD:
        return level, None
    p = A.bezier(0.25, 0.0, 0.1, 1.0)((f - F_CARD + 1) / CARD_LEN)
    return level, int(round(p * CARD_STEPS))


SCREEN_BRIGHT = 2.2


def set_frame(f):
    sc = bpy.context.scene
    sc.frame_current = f
    # the camera leans in along its line of sight, from the wider frame to the close one
    u = A.SLOW_SETTLE((f - 1) / (F_PUSH_END - 1))
    width = FRAME_W[0] + (FRAME_W[1] - FRAME_W[0]) * u
    dist = width * LENS / 36.0
    cam = STATE["cam"]
    t0, t1 = STATE["tgts"]
    tgt = t0.lerp(t1, u)
    cam.location = tgt + STATE["dir"] * dist
    aim(cam, tgt)
    # the phone
    dx, dy, dyaw, env = buzz(f)
    g = PHONE["root"]
    g.location = (PHONE_AT[0] + dx, PHONE_AT[1] + dy, TZ)
    g.rotation_euler = (0, 0, radians(PHONE_YAW + dyaw))
    STATE["focus"].location = phone_world(FOCUS_LOCAL, base=False)
    level, card = screen_state(f)
    img = PHONE["imgs"]["lock"] if card is None else PHONE["imgs"][card]
    PHONE["tex"].image = img
    PHONE["level"].outputs[0].default_value = level * SCREEN_BRIGHT
    wv, bp = STATE["ripple"]
    wv.inputs["Phase Offset"].default_value = -f * 1.9
    bp.inputs["Strength"].default_value = 0.22 * env


def load_screens():
    need = [os.path.join(SCREENS, "phone_lock.png")] + [os.path.join(SCREENS, f"phone_card_{k:02d}.png")
                                                        for k in range(CARD_STEPS + 1)]
    if not all(os.path.exists(p) for p in need):
        print("making the phone screens (make_phone.py)")
        subprocess.run(["python", os.path.join(HERE, "make_phone.py")], check=True)
    imgs = {"lock": bpy.data.images.load(need[0], check_existing=True)}
    for k in range(CARD_STEPS + 1):
        imgs[k] = bpy.data.images.load(need[k + 1], check_existing=True)
    PHONE["imgs"] = imgs
    PHONE["tex"].image = imgs["lock"]
    with open(os.path.join(SCREENS, "phone_text.json"), encoding="utf-8") as fh:
        PHONE["text"] = json.load(fh)


CAFE_RULES = [
    (D.PRINT_SKIP + ("coffee_latte", "newsprint", "croissant", "croissant_flake", "sugar", "sky_out",
                     "bulb_warm", "phone_port", "phone_edge"), None),
    (("cafe_oak",), dict(rv=0.07, scratch=0.5, edge=0.0)),
    (("cafe_floor",), dict(rv=0.1, scratch=0.55, scuff=0.35)),
    (("cafe_plaster",), dict(rv=0.06, cv=0.03, scuff=0.2)),
    (("cafe_wainscot", "cafe_trim"), dict(rv=0.07, scuff=0.25, scratch=0.15)),
    (("phone_case",), dict(rv=0.07, smudge=0.7, scratch=0.15, scuff=0.15, edge=0.9, edge_val=1.28, edge_sat=0.75,
                           edge_rough=0.45, edge_w=0.0026)),
    (("stoneware", "stoneware_in"), dict(rv=0.04, smudge=0.25, scratch=0.12)),
    (("stoneware_raw",), dict(rv=0.05, scuff=0.3)),
    (("sachet_kraft",), dict(rv=0.05, scuff=0.2)),
    (("cast_iron",), dict(rv=0.08, scratch=0.5, scuff=0.4)),
] + D.WEAR_RULES


def dress_cafe(M):
    D.weather_all(CAFE_RULES)
    table_marks(M["cafe_oak"])


def setup(args):
    sc = bpy.context.scene
    D.setup_render(args)
    sc.view_settings.exposure = EXPOSURE
    gl = next((n for n in sc.compositing_node_group.nodes if n.bl_idname == "CompositorNodeGlare"), None)
    if gl is not None:                                                # daylight: only real highlights bloom
        gl.inputs["Threshold"].default_value = 1.8
        gl.inputs["Strength"].default_value = 0.1
    sc.render.fps = FPS


def main():
    args = parse_args()
    t0 = time.time()
    os.makedirs(OUT, exist_ok=True)
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for name in ("SET", "CAMS"):
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
        COLL[name] = c
    setup(args)
    M = cafe_materials(D.build_materials())
    build_room(M)
    build_table(M)
    PHONE["root"] = build_phone(M)
    build_cup(M, CUP_AT, -32)
    build_croissant(M, PLATE_AT, 20)
    build_sachet(M, (-0.068, -0.008), 64)
    build_newspaper(M, (0.27, 0.07), 14)
    dress_cafe(M)
    build_lights(M)
    build_camera()
    load_screens()
    print(f"built {len(bpy.data.objects)} objects in {time.time() - t0:.1f}s")
    if args.save_blend:
        set_frame(72)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "cafe.blend"), compress=True)
    sc = bpy.context.scene
    if args.still:
        sc.render.image_settings.file_format = "PNG"
        for f in [int(x) for x in args.still.split(",") if x.strip()]:
            set_frame(f)
            if args.look:
                v = [float(x) for x in args.look.split(",")]
                cam = STATE["cam"]
                cam.location = v[0:3]
                aim(cam, v[3:6])
                cam.data.lens, cam.data.dof.aperture_fstop = v[6], v[7]
                STATE["focus"].location = v[3:6]
            sc.render.filepath = os.path.join(OUT, f"{SHOT}_{'look' if args.look else 'still'}_{f}.png")
            t1 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"STILL frame {f} -> {sc.render.filepath} in {time.time() - t1:.1f}s")
    if args.frames:
        lo, hi = (int(x) for x in args.range.split("-")) if args.range else (1, N_FRAMES)
        out_dir = os.path.join(OUT, "_tmp_" + SHOT)
        os.makedirs(out_dir, exist_ok=True)
        sc.render.image_settings.file_format = "JPEG"
        sc.render.image_settings.quality = 92
        sc.render.image_settings.color_mode = "RGB"
        t1 = time.time()
        for f in range(lo, hi + 1):
            set_frame(f)
            sc.render.filepath = os.path.join(out_dir, f"{f:04d}")
            bpy.ops.render.render(write_still=True)
            print(f"FRAME {f} ({time.time() - t1:.0f}s)")
        dt = time.time() - t1
        print(f"RENDERED {SHOT} {lo}-{hi}: {dt:.0f}s ({dt / (hi - lo + 1):.2f} s/frame) -> {out_dir}")
        events = {"id": SHOT, "fps": FPS, "frames": N_FRAMES, "res": [1920, 1080],
                  "events": {"buzz_1": F_BUZZ[0], "screen_wakes": F_WAKE, "card_lands": F_CARD + CARD_LEN - 1,
                             "readable_640_from": 31, "buzz_2": F_BUZZ[1],
                             "buzz_end": F_BUZZ[1] + BUZZ_LEN - 1, "camera_settles": F_PUSH_END},
                  "text": PHONE["text"], "samples": args.samples,
                  "notes": "Tom's phone on a cafe table lights up with the hand-back shortcut's text (ad beat 7). "
                           "Frame 1 = 0.0 s; the buzz SFX starts on buzz_1 and buzz_2 (8 frames each)."}
        with open(os.path.join(out_dir, "events.json"), "w", encoding="utf-8") as fh:
            json.dump(events, fh, indent=1)
    print(f"CAFE total {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()
