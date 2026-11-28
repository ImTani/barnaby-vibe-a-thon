"""Concept D, the title card's 3D shot: THE BELL (video/ad/d/SCRIPT.md, "The VFX pass", 3D). Barnaby's mark
(ui/assets/barnaby-mark.svg, the 64-unit master: a ball knob, a half-dome, a rounded base, the bow tie cut out of the
brass) as a real brass service bell, modelled on the mark's own silhouette: the dome is the master's semicircle turned
round, the base its rounded bar turned into a puck, the knob its circle as a ball on a steel plunger, and the bow tie a
black satin tie on the dome in the cut-out's exact shape.

A reveal that ends in the lockup, keyed to the chant on consecutive beats from title_slam:
  BAR (+0)        it tumbles in big (400 px tall), centred where the lockup will be, the words not up yet;
  NA (+1 beat)    it hops and turns to face us;
  BY! (+2 beats)  it lands square, the plunger dips, a light sweeps the dome and a star glint crosses the rim (the
                  hero frame, held FLY0 - BY);
  FLY0 to FLY1    it flies, turning once, and shrinks into the lockup's mark (out/mark_rect.json from measure_mark.js:
                  80x80 frame px, 1.25 px per mark unit) as d1.js brings "Barnaby." and the line up (from TEXT);
  then            at rest in the mark's exact box, a slow breath, square again, holding to the cut.
The camera never moves: the reveal is its focal length and lens shift (the lights and the perspective stay as they
are), so at rest the frame is exactly the old one. Rendered on a transparent background (RGBA): d1.js lays the frames
over the lockup in place of its flat mark.

Run from the repo root (Git Bash), one Blender at a time:
    node video/ad/d/world/measure_mark.js                (the mark's box in the lockup -> out/mark_rect.json)
    "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \\
        --python video/ad/d/world/bell.py -- [--test 1,9,18,19,26,34,44,95] [--samples 64]

Output: video/ad/d/world/out/bell/0001.png ... (1920x1080 RGBA PNG, 24 fps; gitignored); frame 0001 = title_slam. Timed
relative to title_slam only (the beat from cues.json -> grid), so the frames follow the clock wherever the title lands.
120 frames (5 s): past the title's 3.93 s; it ends at rest, so holding the last frame is safe. shots.json -> bell ->
keys carries the beats, the flight and TEXT for d1.js. Frames render into out/_tmp_bell/ and swap into place when done
(the old ones move to out/_old_bell_<stamp>/). --test renders single frames to out/_test/ (with --inspect K: the lens
K times longer, the bell centred and still, for a close look). Registered in video/ad/d/world/shots.json.
"""
import json
import math
import os
import shutil
import sys
import time
from math import cos, exp, pi, radians, sin

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", "..", ".."))
CUES = os.path.join(ROOT, "video", "ad", "d", "cues.json")
OUT = os.path.join(HERE, "out")
MANIFEST = os.path.join(HERE, "shots.json")
SHOT = "bell"
FPS = 24
FRAMES = 120
U = 0.002                                  # metres per mark unit (the dome 86 mm across: a counter bell)

_cues = json.load(open(CUES, encoding="utf-8"))
BEAT = _cues["grid"]["beat"]
BAR, NA, BY = 0.0, BEAT, 2 * BEAT          # relative to title_slam (frame 0001)
FLY0 = BY + 0.35                           # the hero frame held, then the flight into the lockup's mark
FLY1 = FLY0 + 0.75                         # at rest in the mark's box from here
TEXT = FLY1 - 0.3                          # d1.js brings the lockup's words up from here (they rise as it lands)
LENS = 100.0                               # mm at rest (zoom 1)

_rect = os.path.join(OUT, "mark_rect.json")
MARK = json.load(open(_rect)) if os.path.exists(_rect) else {"x": 730.125, "y": 441, "w": 80, "h": 80}
PX_PER_UNIT = MARK["w"] / 64.0
REST_AT = (MARK["x"] + 32 * PX_PER_UNIT, MARK["y"] + 32 * PX_PER_UNIT)   # the pivot (the mark's centre) at rest
BIG_PX = 400.0                             # the bell's height (knob to base, 46.3 units) in the reveal
Z_BIG = BIG_PX / (46.3 * PX_PER_UNIT)      # the camera's magnification then
BIG_AT = (960.0, 505.0)                    # centred where the lockup will be


def parse():
    import argparse
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--test", default="")
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--inspect", type=float, default=0.0, help="test frames only: the lens times this, the bell centred")
    return p.parse_args(argv)


def clamp01(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def P(t, a, d):
    return clamp01((t - a) / d)


def smooth(x):
    x = clamp01(x)
    return x * x * (3 - 2 * x)


def ease_out(x, k=3):
    return 1 - (1 - clamp01(x)) ** k


def back_out(x, s=2.2):
    x = clamp01(x) - 1
    return x * x * ((s + 1) * x + s) + 1


def lerp(a, b, u):
    return a + (b - a) * u


def damped(t, at, freq, decay):
    """A struck ring: 0 before `at`, then sin decaying."""
    if t < at:
        return 0.0
    d = t - at
    return sin(2 * pi * freq * d) * exp(-decay * d)


# ------------------------------------------------------------------------------------------------ the mark, in 3D
# mark coords: x right, y down, 64 units. 3D: X = (x - 32) units, Z = (45.2 - y) units (the dome's rim at Z 0), Y depth
# (the camera looks along +Y from -Y).
def mz(y):
    return 45.2 - y


def link(ob, parent=None):
    bpy.context.scene.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


def lathe(name, prof, n=128, mat=None, parent=None, smooth_all=True):
    """Revolve a profile [(r, z), ...] (units) about Z."""
    bm = bmesh.new()
    rings = []
    for (r, z) in prof:
        ring = []
        for i in range(n):
            a = 2 * pi * i / n
            ring.append(bm.verts.new((r * U * cos(a), r * U * sin(a), z * U)) if r > 1e-6 else None)
        if r <= 1e-6:
            c = bm.verts.new((0, 0, z * U))
            ring = [c] * n
        rings.append(ring)
    for j in range(len(rings) - 1):
        A, B = rings[j], rings[j + 1]
        for i in range(n):
            k = (i + 1) % n
            vs = [A[i], A[k], B[k], B[i]]
            uniq = []
            for v in vs:
                if v not in uniq:
                    uniq.append(v)
            if len(uniq) >= 3:
                try:
                    bm.faces.new(uniq)
                except ValueError:
                    pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth_all
    if mat:
        me.materials.append(mat)
    return link(bpy.data.objects.new(name, me), parent)


def arc(cx, cz, r, a0, a1, n):
    return [(cx + r * cos(radians(a0 + (a1 - a0) * i / n)), cz + r * sin(radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def tie_sdf(x, y):
    """Signed distance (units) to the master's bow tie: two triangles with a 2.6-unit round stroke, a rounded knot."""
    def tri(px, py, pts):
        # distance to a triangle (negative inside)
        d = 1e9
        inside = True
        for i in range(3):
            ax, ay = pts[i]
            bx, by = pts[(i + 1) % 3]
            ex, ey = bx - ax, by - ay
            wx, wy = px - ax, py - ay
            t = max(0.0, min(1.0, (wx * ex + wy * ey) / (ex * ex + ey * ey)))
            qx, qy = wx - ex * t, wy - ey * t
            d = min(d, math.hypot(qx, qy))
            cr = ex * wy - ey * wx
            if cr < 0:
                inside = False
        # the master's triangles wind one way on the left and the other on the right: test both
        return d, inside

    def tri_sd(px, py, pts):
        d, ins = tri(px, py, pts)
        if not ins:
            d2, ins2 = tri(px, py, pts[::-1])
            ins = ins2
        return -d if ins else d
    L = ((22.4, 31.6), (29.6, 36.4), (22.4, 41.2))
    R = ((41.6, 31.6), (34.4, 36.4), (41.6, 41.2))
    dl = tri_sd(x, y, L) - 1.3
    dr = tri_sd(x, y, R) - 1.3
    # the knot: rect 29.2..34.8 x 33.4..39.4, radius 2
    cx, cy, hw, hh, rr = 32.0, 36.4, 2.8 - 2.0, 3.0 - 2.0, 2.0
    qx, qy = abs(x - cx) - hw, abs(y - cy) - hh
    dk = math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - rr
    return min(dl, dr, dk), dk


def build_tie(mat, parent, R=21.5):
    """The bow tie: the cut-out's shape projected onto the dome's front, raised as silk: the wings puff, pleats run in
    from the knot, the knot stands proud."""
    step = 0.16
    x0, x1, y0, y1 = 20.6, 43.4, 29.8, 43.0
    nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1
    bm = bmesh.new()
    grid = {}

    def surf(x, y, h):
        X, Z = (x - 32.0), mz(y)
        rr = R + h
        yy = -math.sqrt(max(rr * rr - X * X - Z * Z, 0.0))
        return Vector((X * U, yy * U, Z * U))

    def height(x, y, sd, dk):
        inner = clamp01(-sd / 2.2)
        knot = clamp01(-dk / 1.4)
        pleat = 0.0
        if dk > 0:
            ang = math.atan2(y - 36.4, abs(x - 32.0))
            pleat = 0.22 * (0.5 + 0.5 * cos(ang * 9.0)) * clamp01((abs(x - 32.0) - 3.0) / 3.0)
        return 0.35 + 1.05 * smooth(inner) + pleat * smooth(inner) + 0.9 * smooth(knot)

    inside = {}
    for j in range(ny):
        for i in range(nx):
            x, y = x0 + i * step, y0 + j * step
            sd, dk = tie_sdf(x, y)
            inside[(i, j)] = (sd <= 0.0, sd, dk)
    used = set()
    faces = []
    for j in range(ny - 1):
        for i in range(nx - 1):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(inside[c][0] for c in q):
                faces.append(q)
                used.update(q)
    for c in used:
        i, j = c
        x, y = x0 + i * step, y0 + j * step
        _, sd, dk = inside[c]
        grid[c] = bm.verts.new(surf(x, y, height(x, y, sd, dk)))
    for q in faces:
        bm.faces.new([grid[c] for c in q[::-1]])
    # the wall: boundary edges dropped to the dome
    bm.edges.ensure_lookup_table()
    edges = [e for e in bm.edges if e.is_boundary]
    low = {}
    for e in edges:
        for v in e.verts:
            if v not in low:
                p = v.co
                n = p.normalized()
                low[v] = bm.verts.new(n * (R - 0.15) * U)
    for e in edges:
        a, b = e.verts
        try:
            bm.faces.new((a, b, low[b], low[a]))
        except ValueError:
            pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("tie")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    return link(bpy.data.objects.new("tie", me), parent)


# ------------------------------------------------------------------------------------------------ materials
def principled(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes["Principled BSDF"], m.node_tree


def brass(name, rough, aniso=0.0, brushed=False):
    m, b, nt = principled(name)
    b.inputs["Base Color"].default_value = (0.88, 0.58, 0.20, 1.0)     # brass F0 (linear), warm toward the mark's #D3A14A
    b.inputs["Metallic"].default_value = 1.0
    # roughness breakup: polish isn't perfect (faint swirls and handling)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 180.0
    nz.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = rough * 0.75
    mr.inputs["To Max"].default_value = rough * 1.35
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    if aniso:
        b.inputs["Anisotropic"].default_value = aniso
    # a little colour variation: the hand-polished brass is not one flat F0
    cn = nt.nodes.new("ShaderNodeTexNoise")
    cn.inputs["Scale"].default_value = 9.0
    nt.links.new(tc.outputs["Object"], cn.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].color = (0.80, 0.45, 0.10, 1.0)
    cr.color_ramp.elements[1].color = (0.90, 0.56, 0.16, 1.0)
    nt.links.new(cn.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], b.inputs["Base Color"])
    return m


def steel(name):
    m, b, nt = principled(name)
    b.inputs["Base Color"].default_value = (0.32, 0.31, 0.3, 1.0)
    b.inputs["Metallic"].default_value = 1.0
    b.inputs["Roughness"].default_value = 0.35
    return m


def silk(name):
    m, b, nt = principled(name)
    b.inputs["Base Color"].default_value = (0.006, 0.0055, 0.006, 1.0)
    b.inputs["Roughness"].default_value = 0.3                  # black satin: dark, its sheen in crisp lines, not a grey haze
    b.inputs["Specular IOR Level"].default_value = 0.06
    b.inputs["Anisotropic"].default_value = 0.5
    return m


def star_material(name):
    """An anime glint: a four-point star (long cross arms, short diagonals, a hot core), emissive, with alpha."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.surface_render_method = "BLENDED"
    nt = m.node_tree
    nt.nodes.clear()

    def mth(op, a, b=None, clamp=False):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    uv = nt.nodes.new("ShaderNodeTexCoord").outputs["UV"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv, sep.inputs[0])
    x = mth("MULTIPLY", mth("SUBTRACT", sep.outputs["X"], 0.5), 2.0)
    y = mth("MULTIPLY", mth("SUBTRACT", sep.outputs["Y"], 0.5), 2.0)
    ax, ay = mth("ABSOLUTE", x), mth("ABSOLUTE", y)

    def arm(u, v, length, width):
        # bright along u = 0 for |v| < length: exp(-|u| / width) * (1 - |v| / length) ^ 2
        fall = mth("POWER", mth("SUBTRACT", 1.0, mth("DIVIDE", v, length), clamp=True), 2.2)
        return mth("MULTIPLY", mth("EXPONENT", mth("DIVIDE", u, -width)), fall)
    cross = mth("ADD", arm(ax, ay, 1.0, 0.03), arm(ay, ax, 1.0, 0.03))
    d1 = mth("ABSOLUTE", mth("MULTIPLY", mth("ADD", x, y), 0.7071))
    d2 = mth("ABSOLUTE", mth("MULTIPLY", mth("SUBTRACT", x, y), 0.7071))
    diag = mth("MULTIPLY", mth("ADD", arm(d1, d2, 0.42, 0.014), arm(d2, d1, 0.42, 0.014)), 0.6)
    r2 = mth("ADD", mth("MULTIPLY", x, x), mth("MULTIPLY", y, y))
    core = mth("ADD", mth("EXPONENT", mth("MULTIPLY", r2, -180.0)), mth("MULTIPLY", mth("EXPONENT", mth("MULTIPLY", r2, -22.0)), 0.35))
    k = mth("ADD", mth("ADD", cross, diag), core)
    amt = nt.nodes.new("ShaderNodeValue")
    amt.name = "amount"
    amt.outputs[0].default_value = 0.0
    a = mth("MULTIPLY", k, amt.outputs[0], clamp=True)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1.0, 0.95, 0.82, 1.0)
    em.inputs["Strength"].default_value = 6.0
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(a, mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m, amt.outputs[0]


# ------------------------------------------------------------------------------------------------ the studio
def build_world():
    """A dark studio the colour of the title's charcoal (#1F1E1C), with a horizon band and softboxes for the brass to
    mirror: a big one overhead, strips either side, a warm card low behind the camera."""
    w = bpy.data.worlds.new("studio")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    X, Y, Z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]

    def mth(op, a, b=None, clamp=False):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    def band(v, lo, hi, soft):
        a = mth("MULTIPLY", mth("SUBTRACT", v, lo), 1.0 / soft, clamp=True)
        b = mth("MULTIPLY", mth("SUBTRACT", hi, v), 1.0 / soft, clamp=True)
        return mth("MULTIPLY", a, b)
    top = mth("MULTIPLY", band(Z, 0.72, 1.2, 0.08), band(X, -0.45, 0.45, 0.1))
    left = mth("MULTIPLY", band(X, -1.2, -0.82, 0.06), band(Z, -0.25, 0.6, 0.1))
    right = mth("MULTIPLY", band(X, 0.86, 1.2, 0.05), band(Z, -0.1, 0.5, 0.1))
    horizon = band(Z, -0.06, 0.1, 0.08)
    front = mth("MULTIPLY", mth("MULTIPLY", band(Y, -1.2, -0.55, 0.15), band(X, -0.7, -0.05, 0.15)), band(Z, 0.15, 0.6, 0.12))
    k = mth("ADD", mth("ADD", mth("MULTIPLY", top, 2.6), mth("MULTIPLY", left, 3.2)),
            mth("ADD", mth("MULTIPLY", right, 2.0), mth("ADD", mth("MULTIPLY", horizon, 0.18), mth("MULTIPLY", front, 1.1))))
    k = mth("ADD", k, 0.012)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (1.0, 0.93, 0.84, 1.0)
    nt.links.new(k, bg.inputs["Strength"])
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs[0], out.inputs["Surface"])
    try:
        w.probe_resolution = "2048"
    except (AttributeError, TypeError):
        pass
    bpy.context.scene.world = w


def area(name, loc, target, size, energy, color=(1, 1, 1), shape="RECTANGLE", size_y=None):
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = shape
    ld.size = size
    if size_y is not None:
        ld.size_y = size_y
    ld.energy = energy
    ld.color = color
    ob = link(bpy.data.objects.new(name, ld))
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


# ------------------------------------------------------------------------------------------------ the shot
def build(inspect=0.0):
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    sc = bpy.context.scene
    build_world()
    m_dome, m_base, m_knob = brass("brass_dome", 0.13), brass("brass_base", 0.24, aniso=0.0), brass("brass_knob", 0.1)
    m_steel, m_silk = steel("steel"), silk("silk")
    pivot_z = mz(32.0)                                          # the mark's centre (32, 32)
    root = link(bpy.data.objects.new("BELL", None))
    root.location = (0, 0, pivot_z * U)
    body = link(bpy.data.objects.new("BELL_body", None), root)
    body.location = (0, 0, -pivot_z * U)
    # the dome: the master's semicircle (r 21.5 on the rim at y 45.2), a rolled lip, closed underneath
    prof = [(0.0, 21.5)] + [(21.5 * cos(radians(a)), 21.5 * sin(radians(a))) for a in range(88, 3, -2)]
    prof += [(21.5 * cos(radians(3)), 21.5 * sin(radians(3)))]
    prof += arc(21.45, 0.45, 0.45, 60, -90, 8)[1:]
    prof += [(20.2, 0.05), (19.6, 0.5), (0.0, 0.5)]
    lathe("dome", prof, 160, m_dome, body)
    # the base: the master's rounded bar (y 48.6 to 55.2, 54 across, radius 3.3) turned into a puck
    bp = [(0.0, mz(48.6)), (23.4, mz(48.6))] + arc(23.7, mz(51.9), 3.3, 85, -85, 16) + [(23.4, mz(55.2)), (0.0, mz(55.2))]
    lathe("base", bp, 160, m_base, body)
    # a fine groove where the turned top meets the rim (it catches a line of light)
    lathe("base_groove", [(20.6, mz(48.6) + 0.02), (20.9, mz(48.6) + 0.12), (21.2, mz(48.6) + 0.02)], 160, m_steel, body)
    # the post under the dome (dark, in the shadow: the mark's gap stays a gap) and the plunger
    lathe("post", [(0.0, mz(48.6)), (2.6, mz(48.6)), (2.6, 0.6), (0.0, 0.6)], 48, m_steel, body)
    knob_g = link(bpy.data.objects.new("KNOB", None), body)
    lathe("plunger", [(0.0, 20.8), (0.95, 20.8), (0.95, mz(14.5)), (0.0, mz(14.5))], 32, m_steel, knob_g)
    kp = [(5.6 * cos(radians(a)), mz(14.5) + 5.6 * sin(radians(a))) for a in range(90, -91, -6)]
    kp[0], kp[-1] = (0.0, kp[0][1]), (0.0, kp[-1][1])
    lathe("knob", kp, 96, m_knob, knob_g)
    # the plunger's collar on the dome's crown
    lathe("collar", [(0.0, 21.7), (2.2, 21.7), (2.6, 21.2), (2.4, 20.6), (0.0, 20.6)], 64, m_knob, body)
    build_tie(m_silk, body)

    # the camera: on the axis through the mark's centre, 3 degrees above level, a long lens; shifted so the bell sits
    # where the lockup's mark is (1.25 px per unit at rest)
    lens = LENS
    dist = 1920 * lens / (36.0 * PX_PER_UNIT / U)               # metres from the pivot for that scale
    el = radians(3.0)
    cd = bpy.data.cameras.new("cam")
    cd.lens = lens
    cd.sensor_width = 36
    cd.clip_start = 0.1
    cd.clip_end = 100
    cx, cy = MARK["x"] + 32 * PX_PER_UNIT, MARK["y"] + 32 * PX_PER_UNIT
    cd.shift_x = (960.0 - cx) / 1920.0                          # + looks right: the bell, on the axis, sits left
    cd.shift_y = (cy - 540.0) / 1920.0                          # - looks down: the bell sits high
    cam = link(bpy.data.objects.new("cam", cd))
    piv = Vector((0, 0, pivot_z * U))
    cam.location = piv + Vector((0, -dist * cos(el), dist * sin(el)))
    cam.rotation_euler = (piv - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    if inspect:                                                 # a close look for review: centred, the lens longer
        cd.lens, cd.shift_x, cd.shift_y = lens * inspect, 0.0, 0.0
    print(f"camera {dist:.2f} m, shift {cd.shift_x:.4f} {cd.shift_y:.4f}, mark centre ({cx:.1f}, {cy:.1f})")

    # the lights: a soft key high left in front, strips behind both sides for the rims, a top box, the glint's sweep
    c = piv
    area("key", c + Vector((-0.32, -0.42, 0.36)), c, 0.45, 26.0, (1.0, 0.96, 0.9), size_y=0.32)
    area("rim_l", c + Vector((-0.36, 0.26, 0.08)), c, 0.05, 22.0, (0.86, 0.92, 1.0), size_y=0.5)
    area("rim_r", c + Vector((0.34, 0.24, 0.14)), c, 0.05, 16.0, (1.0, 0.9, 0.78), size_y=0.45)
    area("top", c + Vector((0.0, 0.04, 0.5)), c, 0.35, 10.0, (1.0, 0.97, 0.92))
    sweep = area("sweep", c + Vector((-0.4, -0.35, 0.05)), c, 0.018, 0.0, (1.0, 0.97, 0.9), size_y=0.5)
    recv = bpy.data.collections.new("sweep_receivers")      # the sweep lights the brass, not the satin tie
    for ob in body.children_recursive:
        if ob.type == "MESH" and ob.name != "tie":
            recv.objects.link(ob)
    try:
        sweep.light_linking.receiver_collection = recv
    except AttributeError as e:
        print("light linking:", e)

    # the glints: a big star across the rim on BY!, a small one on the knob just after
    star_m, star_amt = star_material("star")
    star2_m, star2_amt = star_material("star_small")

    def plane(name, half, mat):
        me = bpy.data.meshes.new(name)
        me.from_pydata([(-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0)], [], [(0, 1, 2, 3)])
        uvl = me.uv_layers.new()
        for i, uv in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uvl.data[i].uv = uv
        me.materials.append(mat)
        ob = link(bpy.data.objects.new(name, me))
        ob.visible_shadow = False
        ob.rotation_euler = cam.rotation_euler.copy()         # facing the lens
        return ob
    star = plane("star", 34 * U, star_m)                       # sized for the big bell (it crosses on BY!)
    star2 = plane("star2", 12 * U, star2_m)
    return dict(root=root, knob=knob_g, cam=cam, sweep=sweep, star=star, star_amt=star_amt, star2=star2,
                star2_amt=star2_amt, piv=piv, el=el, inspect=inspect)


def view(t):
    """The camera's magnification and where the pivot (the mark's centre) sits in the frame, at t: big and centred
    where the lockup will be until the hero frame, then the flight into the mark's own box (zoom 1: 1.25 px a unit)."""
    drop = 1 - ease_out(P(t, BAR, 0.2), 3)                              # BAR: it tumbles in from above, a little big
    z_in = Z_BIG * (1 + 0.3 * drop)
    bx, by = BIG_AT[0] - 70 * drop, BIG_AT[1] - 120 * drop
    u = P(t, FLY0, FLY1 - FLY0)
    u = u * u * u * (u * (6 * u - 15) + 10)                             # smootherstep: a lift, a swoop, a soft landing
    z = math.exp(lerp(math.log(z_in), 0.0, u))
    x = lerp(bx, REST_AT[0], u)
    y = lerp(by, REST_AT[1], u) - 46 * sin(pi * u)                      # a slight arc up and over into its place
    return z, x, y


def animate(S):
    """Every frame keyed from the chant (relative to title_slam): BAR it tumbles in big, centred where the lockup will
    be; NA it hops and turns to face us; BY! it lands square, the plunger dips, the light sweeps the dome and the star
    crosses the rim (the hero frame); then it flies, turning once, and shrinks into the lockup's mark, and rests there."""
    root, knob, cam = S["root"], S["knob"], S["cam"]
    cd = cam.data
    bpy.context.view_layer.update()                                     # (matrix_world is stale until the depsgraph runs)
    view_r = cam.matrix_world.to_3x3()
    vx, vz = view_r @ Vector((1, 0, 0)), view_r @ Vector((0, 1, 0))     # the frame's right and up, in the world
    piv = S["piv"]
    root.rotation_mode = "XYZ"
    for f in range(1, FRAMES + 1):
        t = (f - 1) / FPS
        # ---- the camera: zoom (focal length) and shift (where the pivot lands): the lights and perspective stay put
        if not S["inspect"]:
            z, x, y = view(t)
            cd.lens = LENS * z
            cd.shift_x = (960.0 - x) / 1920.0
            cd.shift_y = (y - 540.0) / 1920.0
            for p in ("lens", "shift_x", "shift_y"):
                cd.keyframe_insert(p, frame=f)
        # ---- the bell
        # spin: one and three quarter turns off the burst, the last of it in the hop (it turns to face us by BY!)
        spin = -630.0 * (1 - ease_out(P(t, BAR, BY - BAR - 0.06), 2.2))
        spin += 360.0 * smooth(P(t, FLY0, FLY1 - FLY0))                 # one turn in the flight, square again on landing
        spin += 4.0 * damped(t, BY, 2.6, 6.0)                           # the landing's overshoot
        idle = P(t, FLY1 + 0.45, 4.6 - FLY1 - 0.45)                     # then a slow breath, back to square
        spin += 5.0 * sin(pi * smooth(idle)) ** 2
        tilt = 38.0 * (1 - ease_out(P(t, BAR, NA - BAR + 0.18), 2.0))   # in tilted toward us, level in the hop
        roll = -24.0 * (1 - ease_out(P(t, BAR, NA - BAR + 0.12), 2.0))
        roll += 3.5 * damped(t, BY, 3.2, 5.0)                           # struck: it rocks
        hop = sin(pi * P(t, NA, BY - NA)) * 11.0 if NA <= t <= BY else 0.0
        # squash on the landing (BY!) and a small one on the mark
        k = cos(2 * pi * 4.0 * (t - BY)) * exp(-11.0 * (t - BY)) if t >= BY else 0.0
        k2 = cos(2 * pi * 4.5 * (t - FLY1)) * exp(-12.0 * (t - FLY1)) * 0.5 if t >= FLY1 else 0.0
        pop = back_out(P(t, BAR, 0.16), 2.4)
        sxy = (0.55 + 0.45 * pop) * (1 + 0.06 * k + 0.05 * k2)
        sz = (0.55 + 0.45 * pop) * (1 - 0.09 * k - 0.07 * k2)
        root.location = piv + Vector((0, 0, hop * U))
        root.rotation_euler = (radians(-tilt), radians(roll), radians(spin))
        root.scale = (sxy, sxy, sz)
        for p in ("location", "rotation_euler", "scale"):
            root.keyframe_insert(p, frame=f)
        # the plunger: pressed on BY! (the ding), back up
        press = 0.0
        if t >= BY - 0.04:
            d = t - (BY - 0.04)
            press = smooth(d / 0.05) if d < 0.05 else 1 - smooth((d - 0.05) / 0.22)
        knob.location = (0, 0, -2.6 * press * U)
        knob.keyframe_insert("location", frame=f)
        # the sweep: a thin light passes in front, left to right, as the glint crosses
        g = P(t, BY - 0.04, 0.42)
        sw = S["sweep"]
        sw.location = piv + Vector((lerp(-0.42, 0.42, smooth(g)), -0.34, 0.06))
        sw.rotation_euler = (piv - sw.location).to_track_quat("-Z", "Y").to_euler()
        sw.data.energy = 55.0 * sin(pi * g) ** 1.5 if 0 < g < 1 else 0.0
        sw.keyframe_insert("location", frame=f)
        sw.keyframe_insert("rotation_euler", frame=f)
        sw.data.keyframe_insert("energy", frame=f)
        # the star: along the dome's silhouette from ten o'clock to two, flaring and turning (sized for the big bell)
        gs = P(t, BY - 0.02, 0.36)
        th = radians(lerp(150.0, 30.0, lerp(gs, smooth(gs), 0.5)))
        base = piv + Vector((0, 0, hop * U)) + Vector((0, 0, -pivot_offset() * U))
        pos = base + (vx * cos(th) + vz * sin(th)) * (21.9 * U) + (cam.location - base).normalized() * 0.03
        star = S["star"]
        star.location = pos
        amt = sin(pi * gs) ** 0.8 if 0 < gs < 1 else 0.0
        star.scale = [lerp(0.45, 1.15, amt)] * 3
        star.rotation_euler = cam.rotation_euler.copy()
        star.rotation_euler.rotate_axis("Z", radians(lerp(-20, 35, gs)))
        S["star_amt"].default_value = amt * 3.0
        star.keyframe_insert("location", frame=f)
        star.keyframe_insert("scale", frame=f)
        star.keyframe_insert("rotation_euler", frame=f)
        S["star_amt"].keyframe_insert("default_value", frame=f)
        # the small one, on the knob's upper left, a beat of light after
        g2 = P(t, BY + 0.12, 0.24)
        kpos = base + vz * ((mz(14.5) + 3.6) * U) + vx * (-3.2 * U) + (cam.location - base).normalized() * 0.03
        star2 = S["star2"]
        star2.location = kpos
        a2 = sin(pi * g2) if 0 < g2 < 1 else 0.0
        star2.scale = [lerp(0.3, 1.0, a2)] * 3
        star2.rotation_euler = cam.rotation_euler.copy()
        star2.rotation_euler.rotate_axis("Z", radians(lerp(10, -30, g2)))
        S["star2_amt"].default_value = a2 * 1.8
        star2.keyframe_insert("location", frame=f)
        star2.keyframe_insert("scale", frame=f)
        star2.keyframe_insert("rotation_euler", frame=f)
        S["star2_amt"].keyframe_insert("default_value", frame=f)
    # linear between the per-frame keys (motion blur reads between them)
    for idb in list(bpy.data.objects) + list(bpy.data.lights) + list(bpy.data.materials) + list(bpy.data.cameras):
        ad = getattr(idb, "animation_data", None)
        nts = [getattr(idb, "node_tree", None)]
        for a in [ad] + [n.animation_data for n in nts if n is not None]:
            if not a or not a.action:
                continue
            for layer in getattr(a.action, "layers", []) or []:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            for kp_ in fc.keyframe_points:
                                kp_.interpolation = "LINEAR"
            for fc in getattr(a.action, "fcurves", []) or []:
                for kp_ in fc.keyframe_points:
                    kp_.interpolation = "LINEAR"


def pivot_offset():
    """The pivot (the mark's centre) sits this many units above the dome's rim."""
    return mz(32.0)


def setup_render(args):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.render.threads_mode = "FIXED"
    sc.render.threads = args.threads
    # only the corner of the frame the bell (and its spin-in, its glints) can reach: the rest stays transparent
    cx, cy = MARK["x"] + 32 * PX_PER_UNIT, MARK["y"] + 32 * PX_PER_UNIT
    x0, x1, y0, y1 = 380, 1540, 30, 930                       # the reveal is big and centred, the rest in the mark
    sc.render.use_border = True
    sc.render.use_crop_to_border = False
    sc.render.border_min_x, sc.render.border_max_x = max(0, x0) / 1920, min(1920, x1) / 1920
    sc.render.border_min_y, sc.render.border_max_y = max(0, 1080 - y1) / 1080, min(1080, 1080 - y0) / 1080
    ee = sc.eevee
    ee.taa_render_samples = args.samples
    ee.use_raytracing = True
    ee.ray_tracing_method = "SCREEN"
    ee.use_shadows = True
    sc.render.use_motion_blur = True
    sc.render.motion_blur_shutter = 0.5
    ee.motion_blur_steps = 2
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.0
    sc.render.use_compositing = False


def manifest_update(frames, secs):
    m = json.load(open(MANIFEST, encoding="utf-8")) if os.path.exists(MANIFEST) else {"shots": []}
    m["shots"] = [s for s in m.get("shots", []) if s.get("id") != SHOT]
    m["shots"].append({
        "id": SHOT, "dir": "out/" + SHOT, "frames": frames, "fps": FPS, "ext": "png", "alpha": True,
        "size": [1920, 1080], "at": "title_slam", "until": "title_out", "status": "done",
        "script": "bell.py", "rendered": time.strftime("%Y-%m-%d %H:%M"), "secs": round(secs, 1),
        "mark": {"x": MARK["x"], "y": MARK["y"], "w": MARK["w"], "h": MARK["h"]},
        "keys": {"bar": BAR, "na": round(NA, 4), "by": round(BY, 4), "fly": round(FLY0, 4), "rest": round(FLY1, 4),
                 "text": round(TEXT, 4), "about": "seconds after title_slam: the chant, the flight into the mark, the lockup's words (d1.js)"},
        "notes": "the title's 3D bell: a 400 px reveal centred where the lockup will be (BAR tumbles in, NA hops and "
                 "turns, BY! lands with the glint), then the flight into the lockup's mark, at rest in its box from "
                 "keys.rest; frame 0001 = title_slam; 5 s (hold the last frame past it)"})
    m["shots"].sort(key=lambda s: s["id"])
    with open(MANIFEST, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(m, fh, indent=1)
        fh.write("\n")


def main():
    args = parse()
    t0 = time.time()
    S = build(args.inspect if args.test else 0.0)
    setup_render(args)
    if args.inspect and args.test:
        bpy.context.scene.render.use_border = False
    animate(S)
    sc = bpy.context.scene
    print(f"BELL built in {time.time() - t0:.1f}s")
    if args.test:
        d = os.path.join(OUT, "_test")
        os.makedirs(d, exist_ok=True)
        for tok in args.test.split(","):
            f = int(tok)
            sc.frame_set(f)
            sc.render.filepath = os.path.join(d, "%s%s_%04d.png" % (SHOT, "_inspect" if args.inspect else "", f))
            t1 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"TEST {SHOT} frame {f} (+{(f - 1) / FPS:.3f} s) in {time.time() - t1:.1f}s")
        return
    tmp = os.path.join(OUT, "_tmp_" + SHOT)
    if os.path.isdir(tmp):
        shutil.move(tmp, tmp + "_stale_%d" % int(time.time()))
    os.makedirs(tmp)
    t1 = time.time()
    for f in range(1, FRAMES + 1):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(tmp, "%04d.png" % f)
        tf = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"FRAME {f}/{FRAMES} in {time.time() - tf:.1f}s")
    secs = time.time() - t1
    dst = os.path.join(OUT, SHOT)
    if os.path.isdir(dst):
        shutil.move(dst, os.path.join(OUT, "_old_%s_%s" % (SHOT, time.strftime("%Y%m%d_%H%M%S"))))
    shutil.move(tmp, dst)
    manifest_update(FRAMES, secs)
    print(f"BELL {FRAMES} frames in {secs:.0f}s ({secs / FRAMES:.2f}s/f) -> {dst}")


if __name__ == "__main__":
    main()
