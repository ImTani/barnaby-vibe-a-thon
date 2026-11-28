"""Concept D, the cold open's 3D shot: THE SUMMONING (video/ad/d/SCRIPT.md, "The VFX pass", 3D). Under the drum fill,
from cold_fill (0.30 s) to the slam (cold_slam, 1.73 s): the shop's desk at night (the film's diorama, desk.py, built
exactly as approved, preset night), Theo's 2009 PC showing his Jobs page (the cold open's own page and moment). A magic
circle burns itself onto the monitor's screen ring by ring, on the title's word marks: the brass rim and its ticks, the
runes (the System's name for the place, make_circle.py), the hexagram, the caps ring with Barnaby's line and his bell
as the sigil. The layers lift off the glass, a second circle opens over the keyboard, a pillar of light erupts from it
and sparks stream up, the lamp browns out, the camera pushes in, and on the slam the screen flares to white: the cut
into the title slam on the 2D Jobs page reads as the summoning's flash.

Run from the repo root (Git Bash), one Blender at a time (other agents render too: the threads are capped):
    python video/ad/d/world/make_circle.py               (the circle's artwork: out/circle/*.png)
    node video/ad/d/world/render_screen.js               (the monitor's picture: out/screen/shop-jobs-thu-16x10.png)
    "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \\
        --python video/ad/d/world/summon.py -- [--test 1,12,24,34] [--scale 50] [--samples 32]

Output: video/ad/d/world/out/summon/0001.png ... (1920x1080 PNG, 24 fps; gitignored); frame 0001 = film time cold_fill.
The frames render into out/_tmp_summon/ and are swapped into place when the whole shot is done (the old frames move
to out/_old_summon_<stamp>/, never deleted). --test renders single frames to out/_test/ and touches nothing else.
The shot is registered in video/ad/d/world/shots.json (d1.js plays it from there).
"""
import json
import math
import os
import random
import shutil
import sys
import time
from math import exp, pi, radians

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", "..", ".."))
WORLD = os.path.join(ROOT, "video", "v2", "world")
CUES = os.path.join(ROOT, "video", "ad", "d", "cues.json")
OUT = os.path.join(HERE, "out")
CIRCLE = os.path.join(OUT, "circle")
SCREEN_PNG = os.path.join(OUT, "screen", "shop-jobs-thu-16x10.png")
MANIFEST = os.path.join(HERE, "shots.json")
SHOT = "summon"
FPS = 24
FRAMES = 36                     # cold_fill + 35/24 = 1.758 s: past the slam (1.729), where d1.js cuts
if WORLD not in sys.path:
    sys.path.insert(0, WORLD)

MARKS = json.load(open(CUES, encoding="utf-8"))["marks"]
T0 = MARKS["cold_fill"]                                     # frame 0001
W = [MARKS["cold_word%d" % i] for i in range(1, 13)]        # the title's words (the fill's sixteenths)
SLAM = MARKS["cold_slam"]


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--test", default="")
    p.add_argument("--scale", type=int, default=100)
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--no-volume", action="store_true")
    p.add_argument("--no-blur", action="store_true")
    return p.parse_args(argv)


# ------------------------------------------------------------------------------------------------ time and easing
def clamp01(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def P(t, a, d):
    return clamp01((t - a) / d)


def smooth(x):
    x = clamp01(x)
    return x * x * (3 - 2 * x)


def ease_out(x, k=3):
    return 1 - (1 - clamp01(x)) ** k


def ease_in(x, k=2):
    return clamp01(x) ** k


def lerp(a, b, u):
    return a + (b - a) * u


def kick(t, at, decay=9.0):
    """An impulse on a mark: 1 at `at`, decaying (0 before)."""
    return exp(-(t - at) * decay) if t >= at else 0.0


def ftime(f):
    return T0 + (f - 1) / FPS


# ------------------------------------------------------------------------------------------------ the set
def build_shop(args):
    """desk.py exactly as approved (anim.py's build_shop): the night preset, the monitor on Theo's Jobs page."""
    import desk as DM
    cap = {}
    bm, bc = DM.build_materials, DM.build_corkboard

    def _bm():
        cap["M"] = bm()
        return cap["M"]

    def _bc(M):
        cap["hands"] = bc(M)
        return cap["hands"]

    DM.build_materials, DM.build_corkboard = _bm, _bc
    argv = sys.argv
    sys.argv = [argv[0], "--", "--no-render", "--samples", str(args.samples), "--screen-night", SCREEN_PNG]
    try:
        DM.main()
    finally:
        sys.argv = argv
    DM.build_materials, DM.build_corkboard = bm, bc
    M, hands = cap["M"], cap["hands"]
    DM.apply_preset("night", M, hands)
    # v4: the BACK OFFICE key is in no shot
    key = bpy.data.objects.get("backoffice_key")
    if key:
        for ob in [key] + list(key.children_recursive):
            ob.hide_render = True
    return DM, M, hands


# ------------------------------------------------------------------------------------------------ shaders
def node(nt, kind, loc=None, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        n.inputs[k].default_value = v
    return n


def math_(nt, op, a, b=None, clamp=False):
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


def sk(coll, ident):
    """A socket by its identifier (the Mix node has one 'A' per data type)."""
    return next(s for s in coll if s.identifier == ident)


def value(nt, v=0.0):
    n = nt.nodes.new("ShaderNodeValue")
    n.outputs[0].default_value = v
    return n


def additive(nt, col_socket, strength_socket):
    """Emission added over what is behind (a blended surface: light, not paint)."""
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(col_socket, em.inputs["Color"])
    nt.links.new(strength_socket, em.inputs["Strength"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(tr.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(add.outputs[0], out.inputs["Surface"])


def blended(m):
    m.surface_render_method = "BLENDED"
    m.use_transparency_overlap = True
    try:
        m.use_transparent_shadow = True
    except AttributeError:
        pass


def glyph_material(name, png, color, hot, mode="angle"):
    """A circle layer: its mask (white on black), burnt on by `prog` (mode angle: clockwise from the layer's own top;
    radial: from the centre out) with a white-hot head at the burning edge; `glow` scales it all. -> (mat, values)"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    blended(m)
    uv = nt.nodes.new("ShaderNodeTexCoord").outputs["UV"]
    tx = nt.nodes.new("ShaderNodeTexImage")
    tx.image = bpy.data.images.load(png, check_existing=True)
    tx.image.colorspace_settings.name = "Non-Color"
    tx.interpolation = "Cubic"
    tx.extension = "CLIP"
    nt.links.new(uv, tx.inputs["Vector"])
    mask = tx.outputs["Color"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv, sep.inputs[0])
    x = math_(nt, "SUBTRACT", sep.outputs["X"], 0.5)
    y = math_(nt, "SUBTRACT", sep.outputs["Y"], 0.5)
    prog = value(nt, 0.0)
    glow = value(nt, 0.0)
    if mode == "angle":
        a = math_(nt, "ARCTAN2", x, y)                                   # 0 at the top, + clockwise
        frac = math_(nt, "FRACT", math_(nt, "DIVIDE", a, 2 * pi))
    else:
        frac = math_(nt, "MULTIPLY", math_(nt, "SQRT", math_(nt, "ADD", math_(nt, "MULTIPLY", x, x),
                                                                math_(nt, "MULTIPLY", y, y))), 2.0)
    # behind the head: shown; the head itself: white hot, a short tail
    behind = math_(nt, "SUBTRACT", prog.outputs[0], frac)
    vis = math_(nt, "MULTIPLY", math_(nt, "ADD", behind, 0.004), 400.0, clamp=True)
    head = math_(nt, "EXPONENT", math_(nt, "MULTIPLY", math_(nt, "ABSOLUTE", behind), -38.0 if mode == "angle" else -26.0))
    head = math_(nt, "MULTIPLY", head, vis)
    # the head fades once the layer is whole
    whole = math_(nt, "SUBTRACT", 1.0, math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", prog.outputs[0], 0.98), 30.0, clamp=True))
    head = math_(nt, "MULTIPLY", head, whole)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(head, sk(mix.inputs, "Factor_Float"))
    sk(mix.inputs, "A_Color").default_value = color
    sk(mix.inputs, "B_Color").default_value = hot
    k = math_(nt, "MULTIPLY", math_(nt, "MULTIPLY", math_(nt, "ADD", vis, math_(nt, "MULTIPLY", head, 3.0)),
                                    glow.outputs[0]), mask)
    additive(nt, sk(mix.outputs, "Result_Color"), k)
    return m, {"prog": prog.outputs[0], "glow": glow.outputs[0]}


def quad(name, half, mat, parent=None, z=0.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0)], [], [(0, 1, 2, 3)])
    uvl = me.uv_layers.new()
    for i, uv in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uvl.data[i].uv = uv
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = (0, 0, z)
    ob.visible_shadow = False
    return ob


def empty(name, mtx):
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world = mtx
    return ob


def basis(origin, xa, ya):
    xa, ya = Vector(xa).normalized(), Vector(ya).normalized()
    za = xa.cross(ya).normalized()
    ya = za.cross(xa).normalized()
    m = Matrix.Identity(4)
    for i in range(3):
        m[i][0], m[i][1], m[i][2], m[i][3] = xa[i], ya[i], za[i], origin[i]
    return m


# ------------------------------------------------------------------------------------------------ keyframes
def linear_all():
    """Every key linear: the per-frame keys are the motion (motion blur reads between them)."""
    def fix(ad):
        if ad and ad.action:
            for fc in getattr(ad.action, "fcurves", []) or []:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
            # Blender 5: layered actions
            for layer in getattr(ad.action, "layers", []) or []:
                for strip in layer.strips:
                    for bag in getattr(strip, "channelbags", []) or []:
                        for fc in bag.fcurves:
                            for kp in fc.keyframe_points:
                                kp.interpolation = "LINEAR"
    for coll in (bpy.data.objects, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.node_groups,
                 bpy.data.scenes, bpy.data.worlds):
        for idb in coll:
            fix(getattr(idb, "animation_data", None))
            nt = getattr(idb, "node_tree", None)
            if nt is not None:
                fix(nt.animation_data)


# ------------------------------------------------------------------------------------------------ the shot
GOLD = (1.0, 0.42, 0.06, 1.0)          # brass light (linear): Barnaby's #D3A14A, burning (AgX whitens it toward the core)
HOT = (1.0, 0.86, 0.62, 1.0)
CYAN = (0.12, 0.5, 1.0, 1.0)           # the System's blue, for the runes


def build_shot(DM, M, args):
    sc = bpy.context.scene
    L = DM.LIGHTS
    scr = bpy.data.objects["screen"]
    bpy.context.view_layer.update()
    # the panel's own corners (its quad: bottom-left, bottom-right, top-right, top-left; UVs 0,0 to 1,1)
    vs = [scr.matrix_world @ v.co for v in scr.data.vertices]
    sc_c = sum(vs, Vector()) / len(vs)
    right = (vs[1] - vs[0]).normalized()
    up = (vs[3] - vs[0]).normalized()
    nrm = right.cross(up).normalized()                      # toward the room (-y)
    print("screen centre", tuple(round(v, 4) for v in sc_c), "normal", tuple(round(v, 3) for v in nrm))

    # ---- the circle on the glass: five layers, each its own plane (they lift apart later)
    E = {}
    scr_root = empty("SUM_screen", basis(sc_c + nrm * 0.0015, right, up))
    R_SCR = 0.119                                            # the design's radius 1.0 on the glass (the panel is 0.254 tall)
    half = R_SCR / 0.98
    layers = [("outer", GOLD, "angle"), ("runes", CYAN, "angle"), ("hexagram", GOLD, "angle"), ("inner", GOLD, "angle"),
              ("sigil", GOLD, "radial")]
    for i, (nm, col, mode) in enumerate(layers):
        m, v = glyph_material("SUM_" + nm, os.path.join(CIRCLE, nm + ".png"), col, HOT, mode)
        ob = quad("SUM_" + nm, half, m, scr_root, z=0.0004 * i)
        E[nm] = (ob, v)
    # ---- the circle over the keyboard (the pillar's foot): the rim, the runes, the hexagram, flat and floating
    foot_c = Vector((sc_c.x, 2.40, 0.80))                    # around the monitor's foot, the pillar's base
    foot_root = empty("SUM_foot", basis(foot_c, (1, 0, 0), (0, 1, 0)))
    R_FOOT = 0.21
    F = {}
    for i, (nm, col, mode) in enumerate([("outer", GOLD, "angle"), ("runes", CYAN, "angle"), ("hexagram", GOLD, "angle")]):
        m, v = glyph_material("SUMF_" + nm, os.path.join(CIRCLE, nm + ".png"), col, HOT, mode)
        ob = quad("SUMF_" + nm, R_FOOT / 0.98, m, foot_root, z=0.001 * i)
        F[nm] = (ob, v)

    # ---- the shockwave on the desk when the pillar erupts
    shock_m = bpy.data.materials.new("SUM_shock")
    shock_m.use_nodes = True
    nt = shock_m.node_tree
    nt.nodes.clear()
    blended(shock_m)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["UV"], sep.inputs[0])
    x = math_(nt, "SUBTRACT", sep.outputs["X"], 0.5)
    y = math_(nt, "SUBTRACT", sep.outputs["Y"], 0.5)
    r = math_(nt, "MULTIPLY", math_(nt, "SQRT", math_(nt, "ADD", math_(nt, "MULTIPLY", x, x), math_(nt, "MULTIPLY", y, y))), 2.0)
    band = math_(nt, "EXPONENT", math_(nt, "MULTIPLY", math_(nt, "POWER", math_(nt, "DIVIDE", math_(nt, "SUBTRACT", r, 0.86), 0.07), 2.0), -1.0))
    band = math_(nt, "ADD", band, math_(nt, "MULTIPLY", math_(nt, "EXPONENT", math_(nt, "MULTIPLY", math_(nt, "POWER", math_(nt, "DIVIDE", math_(nt, "SUBTRACT", r, 0.6), 0.25), 2.0), -1.0)), 0.18))
    sg = value(nt, 0.0)
    rgb = nt.nodes.new("ShaderNodeRGB")
    rgb.outputs[0].default_value = HOT
    additive(nt, rgb.outputs[0], math_(nt, "MULTIPLY", band, sg.outputs[0]))
    shock = quad("SUM_shock", 1.0, shock_m, None)
    shock.location = foot_c + Vector((0, 0, -0.035))
    shock_v = sg.outputs[0]

    # ---- the pillar of light: an open cylinder, bright at its silhouette, streaks running up it
    pil_r, pil_h = 0.16, 2.2                                 # it frames the circle on the glass, rises past the frame
    me = bpy.data.meshes.new("SUM_pillar")
    n_seg, n_h = 96, 24
    verts, faces = [], []
    for j in range(n_h + 1):
        for i in range(n_seg):
            a = 2 * pi * i / n_seg
            verts.append((pil_r * math.cos(a), pil_r * math.sin(a), pil_h * j / n_h))
    for j in range(n_h):
        for i in range(n_seg):
            a, b = j * n_seg + i, j * n_seg + (i + 1) % n_seg
            faces.append((a, b, b + n_seg, a + n_seg))
    me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    pm = bpy.data.materials.new("SUM_pillar")
    pm.use_nodes = True
    nt = pm.node_tree
    nt.nodes.clear()
    blended(pm)
    pm.use_backface_culling = False
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    z = sep.outputs["Z"]
    ang = math_(nt, "ARCTAN2", sep.outputs["Y"], sep.outputs["X"])
    tval = value(nt, 0.0)
    grow = value(nt, 0.0)
    pglow = value(nt, 0.0)
    # streaks: noise on (around, around, up - time): long vertical threads rising
    cx = math_(nt, "MULTIPLY", math_(nt, "COSINE", ang), 3.0)
    cy = math_(nt, "MULTIPLY", math_(nt, "SINE", ang), 3.0)
    cz = math_(nt, "SUBTRACT", math_(nt, "MULTIPLY", z, 0.55), math_(nt, "MULTIPLY", tval.outputs[0], 2.6))
    cmb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(cx, cmb.inputs[0])
    nt.links.new(cy, cmb.inputs[1])
    nt.links.new(cz, cmb.inputs[2])
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 2.2
    nz.inputs["Detail"].default_value = 3.0
    nz.inputs["Roughness"].default_value = 0.55
    nt.links.new(cmb.outputs[0], nz.inputs["Vector"])
    streak = math_(nt, "POWER", math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", nz.outputs["Fac"], 0.42), 4.0, clamp=True), 2.0)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    edge = math_(nt, "ADD", math_(nt, "POWER", lw.outputs["Facing"], 3.0), 0.025)
    vert = math_(nt, "ADD", math_(nt, "MULTIPLY", math_(nt, "EXPONENT", math_(nt, "MULTIPLY", z, -6.0)), 0.6), 0.55)
    grown = math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", grow.outputs[0], z), 6.0, clamp=True)
    k = math_(nt, "MULTIPLY", math_(nt, "MULTIPLY", math_(nt, "MULTIPLY", edge, math_(nt, "ADD", 0.35, streak)), vert), grown)
    k = math_(nt, "MULTIPLY", k, pglow.outputs[0])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(math_(nt, "POWER", lw.outputs["Facing"], 1.5), sk(mix.inputs, "Factor_Float"))
    sk(mix.inputs, "A_Color").default_value = HOT
    sk(mix.inputs, "B_Color").default_value = GOLD
    additive(nt, sk(mix.outputs, "Result_Color"), k)
    me.materials.append(pm)
    pillar = bpy.data.objects.new("SUM_pillar", me)
    sc.collection.objects.link(pillar)
    pillar.location = foot_c + Vector((0, 0, -0.02))
    pillar.visible_shadow = False
    pv = {"t": tval.outputs[0], "grow": grow.outputs[0], "glow": pglow.outputs[0]}

    # ---- sparks: elongated octahedra, keyed per frame, emissive
    sp_me = bpy.data.meshes.new("SUM_spark")
    sp_me.from_pydata([(0, 0, 0.5), (0, 0, -0.5), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)], [],
                      [(0, 2, 4), (0, 4, 3), (0, 3, 5), (0, 5, 2), (1, 4, 2), (1, 3, 4), (1, 5, 3), (1, 2, 5)])
    spm = bpy.data.materials.new("SUM_spark")
    spm.use_nodes = True
    nt = spm.node_tree
    nt.nodes.clear()
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(oi.outputs["Color"], em.inputs["Color"])
    sglow = value(nt, 1.0)
    nt.links.new(math_(nt, "MULTIPLY", oi.outputs["Alpha"], sglow.outputs[0]), em.inputs["Strength"])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    sp_me.materials.append(spm)
    rng = random.Random(1987)
    sparks = []
    for i in range(240):
        ob = bpy.data.objects.new("SUM_spark_%03d" % i, sp_me)
        sc.collection.objects.link(ob)
        ob.visible_shadow = False
        ob.rotation_mode = "QUATERNION"
        from_screen = i < 70
        born = lerp(W[4], SLAM - 0.08, rng.random() ** 0.8) if not from_screen else lerp(W[3], SLAM - 0.1, rng.random())
        life = rng.uniform(0.35, 0.8)
        hot = rng.random()
        col = (lerp(1.0, 1.0, hot), lerp(0.55, 0.92, hot), lerp(0.16, 0.7, hot), 1.0)
        if rng.random() < 0.18:
            col = CYAN
        if from_screen:
            a = rng.uniform(0, 2 * pi)
            rr = R_SCR * rng.uniform(0.75, 1.0)
            p0 = sc_c + right * (rr * math.cos(a)) + up * (rr * math.sin(a)) + nrm * 0.004
            v0 = nrm * rng.uniform(0.04, 0.16) + up * rng.uniform(0.35, 0.9) + right * (math.cos(a) * rng.uniform(0.05, 0.25))
            swirl = 0.0
        else:
            a = rng.uniform(0, 2 * pi)
            rr = R_FOOT * rng.uniform(0.4, 0.9)
            p0 = foot_c + Vector((rr * math.cos(a), rr * math.sin(a), rng.uniform(0.0, 0.03)))
            v0 = Vector((0, 0, rng.uniform(0.6, 1.6)))
            swirl = rng.uniform(0.4, 1.1) * (1 if rng.random() < 0.8 else -1)
        sparks.append(dict(ob=ob, born=born, life=life, col=col, p0=p0, v0=v0, a0=a, r0=rr, swirl=swirl,
                           screen=from_screen, w=rng.uniform(0.0004, 0.0009), bright=rng.uniform(2.5, 8),
                           seed=rng.random()))

    # ---- lights: the circle's own light, the pillar's
    def point(name, loc, color, radius=0.05):
        ld = bpy.data.lights.new(name, "POINT")
        ld.color = color
        ld.energy = 0.0
        ld.shadow_soft_size = radius
        ld.use_shadow = True
        ob = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(ob)
        ob.location = loc
        return ld
    l_circle = point("SUM_L_circle", sc_c + nrm * 0.07, (1.0, 0.72, 0.38), 0.08)
    fd = bpy.data.lights.new("SUM_L_foot", "AREA")              # the foot circle lights upward (not the desk, not the note)
    fd.shape, fd.size, fd.color, fd.energy = "DISK", 0.16, (1.0, 0.62, 0.28), 0.0
    fob = bpy.data.objects.new("SUM_L_foot", fd)
    sc.collection.objects.link(fob)
    fob.location = foot_c + Vector((0, -0.15, 0.0))           # in front of the stand, clear of Theo's sticky note
    fob.rotation_euler = (pi, 0, 0)                            # an area light shines down its -Z: flipped, it shines up
    l_foot = fd
    l_high = point("SUM_L_high", foot_c + Vector((0, -0.12, 0.55)), (1.0, 0.7, 0.4), 0.15)
    l_circle.volume_factor, l_foot.volume_factor, l_high.volume_factor = 0.1, 0.25, 0.2
    for ld in (l_circle, l_foot, l_high):                    # no sphere of light mirrored in the glossy glass
        ld.specular_factor = 0.0

    # ---- haze for the light to hang in (volumetric scattering in the corner around the desk)
    if not args.no_volume:
        vm = bpy.data.materials.new("SUM_haze")
        vm.use_nodes = True
        nt = vm.node_tree
        nt.nodes.clear()
        pv_ = nt.nodes.new("ShaderNodeVolumePrincipled")
        pv_.inputs["Density"].default_value = 0.0
        pv_.inputs["Anisotropy"].default_value = 0.35
        pv_.inputs["Color"].default_value = (0.9, 0.92, 1.0, 1.0)
        for nm_, ld_ in DM.LIGHTS.items():                    # the haze hangs in the magic's light, hardly the room's
            ld_.data.volume_factor = 0.35 if nm_ == "L_lamp" else 0.0
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(pv_.outputs[0], out.inputs["Volume"])
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(1.15, 1.6, 1.55))
        haze = bpy.context.active_object
        haze.name = "SUM_haze"
        haze.scale = (2.2, 2.4, 1.6)
        haze.data.materials.append(vm)
        haze.visible_shadow = False
        haze_density = pv_.inputs["Density"]
    else:
        haze_density = None

    # ---- the camera
    cd = bpy.data.cameras.new("SUM_cam")
    cd.sensor_width = 36
    cd.clip_start = 0.01
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 4.0
    cam = bpy.data.objects.new("SUM_cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam

    # ---- the compositor: more glow for the magic, a star on the brightest points, the flare to white
    ng = sc.compositing_node_group
    outn = next(n for n in ng.nodes if n.bl_idname == "NodeGroupOutput")
    lk = outn.inputs["Image"].links[0]
    src = lk.from_socket
    ng.links.remove(lk)

    def glare(kind, vals):
        g = ng.nodes.new("CompositorNodeGlare")
        g.inputs["Type"].default_value = kind
        g.inputs["Quality"].default_value = "High"
        for k_, v_ in vals.items():
            try:
                g.inputs[k_].default_value = v_
            except (KeyError, TypeError, ValueError) as e:
                print("glare", kind, k_, e)
        return g
    fog = glare("Fog Glow", {"Threshold": 1.6, "Smoothness": 0.5, "Strength": 0.0, "Size": 0.75})
    ng.links.new(src, fog.inputs["Image"])
    st = glare("Streaks", {"Threshold": 4.0, "Smoothness": 0.3, "Strength": 0.0, "Streaks": 4, "Streaks Angle": radians(45),
                           "Fade": 0.86, "Iterations": 4, "Color Modulation": 0.2})
    ng.links.new(fog.outputs["Image"], st.inputs["Image"])
    fl = ng.nodes.new("ShaderNodeMix")
    fl.data_type = "RGBA"
    fl.blend_type = "MIX"
    DM.sock(fl.inputs, "Factor_Float").default_value = 0.0
    DM.sock(fl.inputs, "B_Color").default_value = (1.0, 0.985, 0.95, 1.0)
    ng.links.new(st.outputs["Image"], DM.sock(fl.inputs, "A_Color"))
    ng.links.new(DM.sock(fl.outputs, "Result_Color"), outn.inputs["Image"])
    comp = {"fog": fog.inputs["Strength"], "streak": st.inputs["Strength"], "flash": DM.sock(fl.inputs, "Factor_Float")}

    return dict(E=E, F=F, shock=shock, shock_v=shock_v, pillar=pillar, pv=pv, sparks=sparks, sglow=sglow.outputs[0],
                l_circle=l_circle, l_foot=l_foot, l_high=l_high, haze=haze_density, cam=cam, comp=comp,
                scr_root=scr_root, foot_root=foot_root, sc_c=sc_c, nrm=nrm, up=up, right=right, foot_c=foot_c,
                R_SCR=R_SCR, R_FOOT=R_FOOT)


def animate(DM, M, S, args):
    """Every frame of the shot keyed from the clock: the word marks drive the circle, the camera pushes, the flare."""
    sc = bpy.context.scene
    L = DM.LIGHTS
    bulb = DM.principled(M["bulb"]).inputs["Emission Strength"]
    bright = DM.SCREEN["bright"].outputs[0]
    lamp0, bulb0, b0 = L["L_lamp"].data.energy, bulb.default_value, bright.default_value
    spill0, bounce0, scr0 = L["L_floor_spill"].data.energy, L["L_bounce"].data.energy, L["L_screen"].data.energy
    exp0 = sc.view_settings.exposure
    sc_c, nrm, up, right = S["sc_c"], S["nrm"], S["up"], S["right"]
    cam = S["cam"]

    # the camera: a confident push from a low three-quarter medium (the screen high and right of the title's
    # corner) into the glass; its distance closes geometrically, the roll goes to the 2D slam's -3 degrees
    tgt0 = sc_c + up * -0.03 + right * 0.0
    pos0 = sc_c + nrm * 1.18 + right * 0.36 + Vector((0, 0, 0.22))
    pos1 = sc_c + nrm * 0.30 + right * 0.03 + Vector((0, 0, 0.012))
    d0, d1 = (pos0 - tgt0).length, (pos1 - sc_c).length
    dmid = 0.56                                              # where the push settles before the flare's crash

    def cam_at(t):
        a = ease_out(P(t, T0 - 0.04, W[8] - T0 + 0.04), 1.7)              # the push, under the circle
        b = ease_in(P(t, W[8], SLAM - W[8] + 0.03), 2.0)                  # the crash into the flare
        a += 0.012 * sum(kick(t, w, 14) for w in W[5:11])                 # the sixteenths nudge it on
        u = 0.8 * a + 0.2 * b
        dirv = (pos0 - tgt0).lerp(pos1 - sc_c, smooth(u)).normalized()
        dist = d0 * (dmid / d0) ** a * (d1 / dmid) ** b
        tgt = tgt0.lerp(sc_c, smooth(u))
        loc = tgt + dirv * dist
        roll = lerp(1.0, -3.0, smooth(P(t, T0, SLAM - T0)))
        lens = lerp(27.0, 31.0, smooth(u))
        shift = (lerp(lerp(-0.085, -0.09, a), 0.0, smooth(b)), lerp(lerp(-0.065, -0.075, a), 0.0, smooth(b)))
        return loc, tgt, roll, lens, shift, (sc_c - loc).length

    def burn(t, a, d):
        return ease_out(P(t, a, d), 1.6)

    for f in range(1, FRAMES + 1):
        t = ftime(f)
        sc.frame_set(f)
        # ---- camera
        loc, tgt, roll, lens, shift, focus = cam_at(t)
        q = (tgt - loc).to_track_quat("-Z", "Y")
        q = q @ Quaternion((0, 0, 1), radians(roll))
        cam.location = loc
        cam.rotation_mode = "QUATERNION"
        cam.rotation_quaternion = q
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_quaternion", frame=f)
        cd = cam.data
        cd.lens = lens
        cd.shift_x, cd.shift_y = shift
        cd.dof.focus_distance = focus
        for p in ("lens", "shift_x", "shift_y"):
            cd.keyframe_insert(p, frame=f)
        cd.dof.keyframe_insert("focus_distance", frame=f)

        # ---- the circle on the glass: each layer burns on from its word, the whole thing pulses on the 16ths
        pulse = sum(kick(t, w, 10) for w in W[5:11]) * 0.5 + kick(t, W[0], 6) * 0.6
        power = smooth(P(t, W[4], SLAM - W[4]))                         # the build to the flare
        flare = ease_in(P(t, W[9], SLAM - W[9]), 2.2)
        sched = {"outer": (W[0], 0.17), "runes": (W[1], 0.17), "hexagram": (W[2], 0.17), "inner": (W[2] + 0.06, 0.15),
                 "sigil": (W[3], 0.12)}
        for nm, (a, d) in sched.items():
            ob, v = S["E"][nm]
            pr = burn(t, a, d)
            v["prog"].default_value = pr * 1.02
            g = (2.0 if nm != "sigil" else 0.85) * (1 + 0.6 * pulse + 1.0 * power + 14 * flare)
            if nm == "sigil":
                g *= 1 + 1.5 * kick(t, W[3], 8)
            v["glow"].default_value = g if pr > 0 else 0.0
            v["prog"].keyframe_insert("default_value", frame=f)
            v["glow"].keyframe_insert("default_value", frame=f)
            # the lift: the layers come off the glass at word 5, spread apart and turn
            lift = ease_out(P(t, W[4], 0.3), 3)
            zoff = {"outer": 0.0, "runes": 0.018, "hexagram": 0.034, "inner": 0.05, "sigil": 0.062}[nm] * lift
            grow = 1 + {"outer": 0.08, "runes": 0.16, "hexagram": 0.05, "inner": 0.0, "sigil": -0.05}[nm] * lift
            spin = {"outer": 18, "runes": -46, "hexagram": 30, "inner": -70, "sigil": 0}[nm]
            ang = spin * (t - a) * (1 + 1.8 * power) if t > a else 0.0
            ob.location = (0, 0, 0.0004 * list(sched).index(nm) + zoff)
            ob.rotation_euler = (0, 0, radians(-ang))
            ob.scale = (grow, grow, 1)
            for p in ("location", "rotation_euler", "scale"):
                ob.keyframe_insert(p, frame=f)

        # ---- the circle over the keyboard: opens on word 5, fast
        for i, nm in enumerate(("outer", "runes", "hexagram")):
            ob, v = S["F"][nm]
            a = W[4] + 0.05 * i
            pr = burn(t, a, 0.14)
            v["prog"].default_value = pr * 1.02
            v["glow"].default_value = (2.0 * (1 + 0.6 * pulse + 1.2 * power + 10 * flare)) if pr > 0 else 0.0
            v["prog"].keyframe_insert("default_value", frame=f)
            v["glow"].keyframe_insert("default_value", frame=f)
            s_ = lerp(0.6, 1.0, ease_out(P(t, a, 0.16), 3))
            ob.scale = (s_, s_, 1)
            ob.rotation_euler = (0, 0, radians((-25 if i % 2 else 35) * max(0.0, t - a)))
            ob.keyframe_insert("scale", frame=f)
            ob.keyframe_insert("rotation_euler", frame=f)

        # ---- the shockwave on the eruption (word 6)
        k_ = P(t, W[5], 0.32)
        S["shock"].scale = [lerp(0.18, 0.95, ease_out(k_, 2.5))] * 3
        S["shock_v"].default_value = 14.0 * (1 - k_) ** 1.5 if t >= W[5] else 0.0
        S["shock"].keyframe_insert("scale", frame=f)
        S["shock_v"].keyframe_insert("default_value", frame=f)

        # ---- the pillar: erupts on word 6, climbs past the frame in a tenth of a second, thickens to the flare
        pv = S["pv"]
        pv["t"].default_value = t
        pv["grow"].default_value = 2.4 * ease_out(P(t, W[5], 0.14), 2.0)
        pv["glow"].default_value = (2.2 * (1 + 0.5 * pulse + 0.8 * power + 8 * flare)) if t >= W[5] else 0.0
        for k in ("t", "grow", "glow"):
            pv[k].keyframe_insert("default_value", frame=f)
        sw = 1 + 0.45 * flare
        S["pillar"].scale = (sw, sw, 1)
        S["pillar"].keyframe_insert("scale", frame=f)

        # ---- sparks
        for s in S["sparks"]:
            ob = s["ob"]
            age = t - s["born"]
            if age < 0 or age > s["life"]:
                ob.scale = (0, 0, 0)
                ob.location = s["p0"]
                ob.color = (0, 0, 0, 0)
            else:
                if s["screen"]:
                    p = s["p0"] + s["v0"] * age + Vector((0, 0, 0.35 * age * age))
                    v = s["v0"] + Vector((0, 0, 0.7 * age))
                else:
                    a = s["a0"] + s["swirl"] * age / max(s["r0"], 0.05)
                    rr = s["r0"] * (1 - 0.25 * age)
                    z = s["v0"].z * age + 0.6 * age * age
                    p = S["foot_c"] + Vector((rr * math.cos(a), rr * math.sin(a), s["p0"].z - S["foot_c"].z + z))
                    v = Vector((-math.sin(a) * s["swirl"], math.cos(a) * s["swirl"], s["v0"].z + 1.2 * age))
                life_k = math.sin(pi * clamp01(age / s["life"])) ** 0.6
                ln = max(0.005, v.length / FPS * 0.35)
                wd = s["w"] * (0.6 + 0.4 * life_k)
                ob.location = p
                ob.rotation_quaternion = v.normalized().to_track_quat("Z", "Y")
                ob.scale = (wd, wd, ln)
                b = s["bright"] * life_k * (1 + power + 4 * flare)
                ob.color = (s["col"][0], s["col"][1], s["col"][2], b)
            ob.keyframe_insert("location", frame=f)
            ob.keyframe_insert("rotation_quaternion", frame=f)
            ob.keyframe_insert("scale", frame=f)
            ob.keyframe_insert("color", frame=f)

        # ---- light: the room browns out as the circle draws its power, then the flare floods it
        brown = 1 - 0.7 * smooth(P(t, W[0], 0.6)) - 0.3 * kick(t, W[1], 12) - 0.35 * kick(t, W[2], 14) \
            - 0.4 * kick(t, W[4], 10)
        brown = max(0.12, brown)
        L["L_lamp"].data.energy = lamp0 * brown
        bulb.default_value = bulb0 * brown
        L["L_floor_spill"].data.energy = spill0 * brown
        L["L_bounce"].data.energy = bounce0 * (0.6 + 0.4 * brown)
        L["L_lamp"].data.keyframe_insert("energy", frame=f)
        bulb.keyframe_insert("default_value", frame=f)
        L["L_floor_spill"].data.keyframe_insert("energy", frame=f)
        L["L_bounce"].data.keyframe_insert("energy", frame=f)
        drawn = burn(t, W[0], 0.6)
        S["l_circle"].energy = (4 + 8 * drawn) * (1 + 0.8 * pulse + 1.5 * power + 20 * flare) if t >= T0 else 0
        S["l_foot"].energy = (12 * burn(t, W[4], 0.2) + 30 * ease_out(P(t, W[5], 0.1))) * (1 + 0.6 * pulse + 0.8 * power + 15 * flare)
        S["l_high"].energy = 18 * ease_out(P(t, W[5], 0.12)) * (1 + 0.5 * pulse + 0.8 * power + 15 * flare)
        for ld in (S["l_circle"], S["l_foot"], S["l_high"]):
            ld.keyframe_insert("energy", frame=f)
        # the screen's own picture dims under the circle, then the panel blows out
        bright.default_value = b0 * (1 - 0.84 * smooth(P(t, W[0], 0.45))) * (1 + 0.5 * pulse) + 40 * flare
        bright.keyframe_insert("default_value", frame=f)
        L["L_screen"].data.energy = scr0 * (1 + 25 * flare)
        L["L_screen"].data.keyframe_insert("energy", frame=f)
        if S["haze"] is not None:
            S["haze"].default_value = 0.004 + 0.005 * power + 0.03 * flare
            S["haze"].keyframe_insert("default_value", frame=f)
        # ---- exposure and the compositor
        sc.view_settings.exposure = exp0 - 0.25 + 0.2 * pulse + 4.0 * flare ** 1.8
        sc.view_settings.keyframe_insert("exposure", frame=f)
        comp = S["comp"]
        comp["fog"].default_value = 0.2 + 0.12 * power + 0.2 * pulse + 1.0 * flare
        comp["streak"].default_value = 0.08 + 0.15 * power + 0.3 * flare
        comp["flash"].default_value = ease_in(P(t, SLAM - 0.075, 0.075), 1.4)
        for k in ("fog", "streak", "flash"):
            comp[k].keyframe_insert("default_value", frame=f)
    linear_all()


def setup_render(args):
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    sc.render.resolution_percentage = args.scale
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "8"
    sc.render.image_settings.compression = 40
    sc.render.film_transparent = False
    sc.render.threads_mode = "FIXED"
    sc.render.threads = args.threads
    ee = sc.eevee
    ee.taa_render_samples = args.samples
    ee.use_volumetric_shadows = True
    ee.volumetric_tile_size = "4"
    ee.volumetric_samples = 48
    ee.volumetric_end = 4.0
    ee.volumetric_light_clamp = 0.0
    ee.clamp_surface_indirect = 10.0
    if not args.no_blur:
        sc.render.use_motion_blur = True
        sc.render.motion_blur_shutter = 0.5
        ee.motion_blur_steps = 1


def manifest_update(frames, secs):
    m = json.load(open(MANIFEST, encoding="utf-8")) if os.path.exists(MANIFEST) else {"shots": []}
    m["shots"] = [s for s in m.get("shots", []) if s.get("id") != SHOT]
    m["shots"].append({
        "id": SHOT, "dir": "out/" + SHOT, "frames": frames, "fps": FPS, "ext": "png", "alpha": False,
        "size": [1920, 1080], "at": "cold_fill", "until": "cold_slam", "status": "done",
        "script": "summon.py", "rendered": time.strftime("%Y-%m-%d %H:%M"), "secs": round(secs, 1),
        "notes": "the cold open's summoning: the magic circle burns onto Theo's monitor on the title's words, the "
                 "pillar of light, the flare to white on the slam (frame 0001 = cold_fill)"})
    m["shots"].sort(key=lambda s: s["id"])
    with open(MANIFEST, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(m, fh, indent=1)
        fh.write("\n")


def main():
    args = parse()
    t_start = time.time()
    for p in (SCREEN_PNG, os.path.join(CIRCLE, "sigil.png")):
        if not os.path.exists(p):
            raise SystemExit("missing %s: run make_circle.py and render_screen.js first" % p)
    DM, M, hands = build_shop(args)
    S = build_shot(DM, M, args)
    setup_render(args)
    animate(DM, M, S, args)
    sc = bpy.context.scene
    print(f"SUMMON built in {time.time() - t_start:.1f}s")
    if args.test:
        d = os.path.join(OUT, "_test")
        os.makedirs(d, exist_ok=True)
        for tok in args.test.split(","):
            f = int(tok)
            sc.frame_set(f)
            sc.render.filepath = os.path.join(d, "%s_%04d.png" % (SHOT, f))
            t1 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"TEST {SHOT} frame {f} (t={ftime(f):.3f}) in {time.time() - t1:.1f}s")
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
        print(f"FRAME {f}/{FRAMES} (t={ftime(f):.3f}) in {time.time() - tf:.1f}s")
    secs = time.time() - t1
    dst = os.path.join(OUT, SHOT)
    if os.path.isdir(dst):
        shutil.move(dst, os.path.join(OUT, "_old_%s_%s" % (SHOT, time.strftime("%Y%m%d_%H%M%S"))))
    shutil.move(tmp, dst)
    manifest_update(FRAMES, secs)
    print(f"SUMMON {FRAMES} frames in {secs:.0f}s ({secs / FRAMES:.2f}s/f) -> {dst}")


if __name__ == "__main__":
    main()
