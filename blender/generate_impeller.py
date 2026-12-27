"""FORGE hero component: semi-open centrifugal pump impeller, finished + raw (as-deposited) versions,
plus the material specimen and the metal grain variations.

    blender -b -P blender/generate_impeller.py -- blender/out [render]

Units: metres, real scale (Ø 320 mm impeller). Blender Z up; glTF export turns Z into three.js Y.
Node names are the contract with the web code:
    base    back shroud disc (deposition stage 01-03)
    hub     hub + bore     (stage 04)
    blades  seven blades   (stage 05)
    back    pump-out vanes + mounting register on the rear face (finished only)
The raw version is the same layout grown outward by a machining allowance, with a granular displaced surface,
so the finished part always sits inside it (the comparison slider relies on that).
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise
sys.path.append(os.path.dirname(__file__))
from forgelib import *  # noqa

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(__file__), 'out')
RENDER = 'render' in sys.argv
os.makedirs(OUT, exist_ok=True)

R_OUT = 0.160      # blade tip radius
R_HUB = 0.036      # hub outer radius
R_BORE = 0.0165    # shaft bore
N_BLADES = 7
DISC_T = 0.011     # shroud thickness at rim


def blade_mesh(name, k, grow=0.0, S=56, m=None):
    """One backward-curved blade, lofted along a log spiral. Cross-section has a root fillet flare and a
    rounded crown, so there are no razor edges and the blade reads as cast-then-machined metal."""
    r1, r2 = 0.047 - grow * 0.6, R_OUT - 0.0045 + grow * 0.5
    beta = math.radians(33)                       # blade angle (log spiral)
    phase = TAU * k / N_BLADES
    bm = bmesh.new(); rings = []
    for i in range(S + 1):
        s = i / S
        r = r1 + (r2 - r1) * s
        th = phase - math.log(r / r1) / math.tan(beta)
        c = Vector((r * math.cos(th), r * math.sin(th), 0))
        # tangent of the spiral in plane, then in-plane normal
        dr = 0.001; r_ = r + dr; th_ = phase - math.log(r_ / r1) / math.tan(beta)
        t = (Vector((r_ * math.cos(th_), r_ * math.sin(th_), 0)) - c).normalized()
        n = Vector((-t.y, t.x, 0))
        # thickness: rounded leading edge, slight taper to the tip
        lead = min(1.0, s / 0.06); trail = min(1.0, (1 - s) / 0.025)
        half = (0.0032 + 0.0008 * (1 - s)) * math.sqrt(max(0.05, lead)) * math.sqrt(max(0.25, trail)) + grow
        # height: tall at the eye, lower at the rim
        h = 0.044 - 0.019 * (s ** 0.8) + grow
        z0 = DISC_T * 0.55 + 0.010 * (1 - s) - 0.002   # sinks into the conical shroud face
        fil = 0.0035 + grow * 0.5                      # root fillet flare
        prof = []
        for j in range(7):                             # left flank, fillet → crown
            a = j / 6
            prof.append((-half - fil * (1 - a) ** 2, z0 + (h * 0.18) * a))
        for j in range(1, 9):                          # crown, rounded
            a = math.pi * j / 9
            prof.append((-half * math.cos(a), z0 + h - half * 0.9 + half * 0.9 * math.sin(a)))
        for j in range(7):
            a = 1 - j / 6
            prof.append((half + fil * (1 - a) ** 2, z0 + (h * 0.18) * a))
        rings.append([bm.verts.new(c + n * x + Vector((0, 0, z))) for (x, z) in prof])
    K = len(rings[0])
    for i in range(S):
        A, B = rings[i], rings[i + 1]
        for j in range(K):
            j1 = (j + 1) % K
            bm.faces.new((A[j], A[j1], B[j1], B[j]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = link_mesh(name, bm, m)
    smooth(o, 50)
    return o


def build(variant):
    """variant 'finished' | 'raw'. Returns dict of the named parts."""
    raw = variant == 'raw'
    g = 0.0028 if raw else 0.0         # machining allowance
    M = mat('raw_metal', '#8d8a86', 1.0, 0.62) if raw else mat('machined_steel', '#b9bcbf', 1.0, 0.26)
    Mb = mat('raw_metal', '#8d8a86', 1.0, 0.62) if raw else mat('brushed_steel', '#a9acaf', 1.0, 0.34)

    # back shroud: conical front face, chamfered rim, flat machined rear face
    rr = R_OUT + 0.002 + g * 1.4
    prof = [(R_HUB - 0.0015 - (0.008 if raw else 0), -g), (rr - 0.0015, -g), (rr, 0.0015 - g),
            (rr, DISC_T - 0.0015 + g), (rr - 0.002, DISC_T + g),
            (0.09, DISC_T + 0.004 + g), (R_HUB + 0.006, DISC_T + 0.011 + g), (R_HUB - 0.0015 - (0.008 if raw else 0), DISC_T + 0.012 + g)]
    base = revolve('base', prof + [prof[0]], segs=160, m=M, smooth_deg=30)
    weld(base)
    if not raw:
        # balance holes between the blades, near the hub
        hs = []
        for k in range(N_BLADES):
            t = TAU * (k + 0.5) / N_BLADES - 0.55
            p = (0.058 * math.cos(t), 0.058 * math.sin(t), -0.01)
            hs.append(cyl(f'bh{k}', 0.0045, 0, 0.05, p, 'z', 24))
        cut(base, hs)

    # hub: stepped boss with nose, through bore + keyway
    hb = R_BORE - (0.006 if raw else 0)
    hprof = [(hb, -0.026 - g), (R_HUB - 0.006 + g, -0.026 - g), (R_HUB - 0.004 + g, -0.024 - g),
             (R_HUB - 0.004 + g, -0.012 - g), (R_HUB + g, -0.010 - g), (R_HUB + g, 0.040),
             (R_HUB - 0.004 + g, 0.052 + g), (0.027 + g, 0.064 + g), (0.024 + g, 0.068 + g),
             (hb + 0.0015, 0.068 + g), (hb, 0.0665 + g), (hb, -0.0245 - g), (hb, -0.026 - g)]
    hub = revolve('hub', hprof, segs=96, m=M, smooth_deg=30)
    weld(hub)
    if not raw:
        kw = box('kw', (0.006, 0.014, 0.2), (R_BORE + 0.003, 0, 0.02))
        cut(hub, kw)
        # nose face: four threaded puller holes
        ph = [cyl(f'ph{k}', 0.0022, 0.055, 0.08, (0.021 * math.cos(TAU * k / 4 + 0.4), 0.021 * math.sin(TAU * k / 4 + 0.4), 0), 'z', 16) for k in range(4)]
        cut(hub, ph)

    blades = join([blade_mesh(f'bl{k}', k, g, m=Mb) for k in range(N_BLADES)], 'blades')
    parts = {'base': base, 'hub': hub, 'blades': blades}

    if not raw:
        # rear: pump-out vanes and the machined mounting register
        Mr = mat('machined_steel', '#b9bcbf', 1.0, 0.26)
        vanes = []
        for k in range(10):
            t = TAU * k / 10
            v = box(f'pv{k}', (0.06, 0.004, 0.004), (0, 0, 0), Mr, bevel=0.0012, segs=2)
            v.rotation_euler = (0, 0, t); v.location = (0.105 * math.cos(t), 0.105 * math.sin(t), -0.002)
            activate(v); bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
            vanes.append(v)
        reg = tube('reg', R_HUB + 0.002, 0.060, -0.0045, 0.0, segs=128, m=Mr, chamfer=0.0008)
        parts['back'] = join(vanes + [reg], 'back')
        for o in parts.values():
            weighted(o)
    else:
        # as-deposited surface: subdivide and displace with layered noise (granular, slightly lumpy, directional)
        random.seed(7)
        for o in parts.values():
            activate(o)
            bm = bmesh.new(); bm.from_mesh(o.data)
            bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
            bm.normal_update()
            for v in bm.verts:
                p = v.co
                n1 = noise.noise(p * 55.0)
                n2 = noise.noise(p * 260.0)
                streak = math.sin(math.atan2(p.y, p.x) * 90 + p.length * 400) * 0.25
                v.co = p + v.normal * (0.0007 * n1 + 0.00025 * n2 + 0.0002 * streak)
            bm.to_mesh(o.data); bm.free()
            smooth(o, 60)
    return parts


def specimen():
    """Material specimen: Ø 60 mm coupon, lower half as-deposited, upper half machined, with a stepped face cut
    so one object shows both surface states and a section."""
    Mm = mat('specimen', '#b0b3b6', 1.0, 0.3)
    prof = [(0, 0), (0.032, 0), (0.0335, 0.0015), (0.0335, 0.045), (0.030, 0.0465), (0.030, 0.088),
            (0.0285, 0.0895), (0.012, 0.0895), (0.0105, 0.091), (0.0105, 0.096), (0.0095, 0.097), (0, 0.097)]
    body = revolve('specimen', prof, segs=128, m=Mm, smooth_deg=30)
    step = box('st', (0.04, 0.04, 0.03), (0.02, 0.02, 0.082))
    cut(body, step)
    weighted(body)
    # deposited lower band displaced
    bm = bmesh.new(); bm.from_mesh(body.data)
    for v in bm.verts:
        if v.co.z < 0.044 and Vector((v.co.x, v.co.y)).length > 0.03:
            v.co += Vector((v.co.x, v.co.y, 0)).normalized() * (0.0006 * noise.noise(v.co * 160))
    bm.to_mesh(body.data); bm.free()
    return body


def grains():
    """Three powder grain shapes (gas-atomised powder is near-spherical with satellites and dents)."""
    out = []
    Mg = mat('grain', '#b5b7b9', 1.0, 0.3)
    for k in range(3):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0, location=(k * 3, 0, 0))
        o = bpy.context.object; o.name = f'grain{k}'
        bm = bmesh.new(); bm.from_mesh(o.data)
        off = Vector((k * 7.1, k * 3.3, k * 1.7))
        for v in bm.verts:
            d = v.co - Vector((k * 3, 0, 0))
            s = 1 + 0.10 * noise.noise(d * 1.6 + off) + 0.04 * noise.noise(d * 4 + off)
            if k == 1:
                d.x *= 1.18
            v.co = Vector((k * 3, 0, 0)) + d * s
        bm.to_mesh(o.data); bm.free()
        set_origin(o, (k * 3, 0, 0)); o.location = (0, 0, 0)
        setmat(o, Mg); smooth(o, 80)
        out.append(o)
    return out


reset()
fin = build('finished')
export_glb(os.path.join(OUT, 'impeller-finished.glb'), list(fin.values()))
if RENDER:
    studio_render(os.path.join(OUT, 'preview_impeller.png'), (0.42, -0.5, 0.42), (0, 0, 0.02), 70, dark=True)

reset()
raw = build('raw')
export_glb(os.path.join(OUT, 'impeller-raw.glb'), list(raw.values()))
if RENDER:
    studio_render(os.path.join(OUT, 'preview_impeller_raw.png'), (0.42, -0.5, 0.42), (0, 0, 0.02), 70, dark=True)

reset()
sp = specimen()
export_glb(os.path.join(OUT, 'material-specimen.glb'), [sp])

reset()
gr = grains()
export_glb(os.path.join(OUT, 'metal-grains.glb'), gr)
print('impeller assets done')
