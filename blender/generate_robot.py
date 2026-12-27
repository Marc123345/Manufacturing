"""FORGE deposition hardware: the cold spray deposition nozzle, the 4-axis robotic positioning arm and the
rotary work platform.

    blender -b -P blender/generate_robot.py -- blender/out [render]

Educational models: proportions are believable, no part is a real product and no dimension is a specification.

Rig contract (empties, three.js space after export):
    j1  base yaw        rotates about local Y
    j2  shoulder pitch  rotates about local Z (negative = tilt forward, +X)
    j3  elbow pitch     "
    j4  wrist pitch     "
    tool                the flange the nozzle mounts to (nozzle points along the link)
Lengths are written into j1's extras as `forge` json so the web IK never hard-codes them.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector
sys.path.append(os.path.dirname(__file__))
from forgelib import *  # noqa

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(__file__), 'out')
RENDER = 'render' in sys.argv

# ------------------------------------------------------------------ materials (names = web contract)
def M():
    return dict(
        alu=mat('brushed_aluminium', '#c4c7ca', 1.0, 0.32),
        steel=mat('machined_steel', '#b9bcbf', 1.0, 0.26),
        dark=mat('powder_graphite', '#2a2d30', 0.0, 0.55, coat=0.15),
        robot=mat('robot_paint', '#d9dadb', 0.0, 0.38, coat=0.3),
        rubber=mat('rubber', '#151617', 0.0, 0.8),
        braid=mat('braided_hose', '#8e9195', 1.0, 0.45),
        ceramic=mat('ceramic', '#e8e4da', 0.0, 0.35),
        plastic=mat('industrial_plastic', '#1d1f21', 0.0, 0.5),
        black=mat('black_oxide', '#121314', 0.6, 0.45),
        orange=mat('signal_orange', '#ff5500', 0.0, 0.45),
        copper=mat('copper', '#b87345', 1.0, 0.3),
        path=mat('internal_path', '#b87345', 0.4, 0.4),
        engraving=mat('engraving', '#4a4d50', 0.8, 0.6),
    )


def hose(name, pts, r, m, segs=14):
    """Bezier-free hose: Catmull-Rom through pts, swept circle. Ends sit inside their fittings."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
    sp.use_endpoint_u = True; sp.order_u = min(4, len(pts))
    cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = 10; cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu); col().objects.link(o)
    activate(o); bpy.ops.object.convert(target='MESH')
    o = bpy.context.object; o.name = name
    setmat(o, m); smooth(o, 60)
    return o


def text_mesh(name, s, size, loc, rot, m, depth=0.0003):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    o = bpy.data.objects.new(name, cu); col().objects.link(o)
    o.location = loc; o.rotation_euler = rot
    activate(o); bpy.ops.object.convert(target='MESH')
    o = bpy.context.object; o.name = name; setmat(o, m)
    return o


# ------------------------------------------------------------------ nozzle
def nozzle(mm):
    """Cold spray deposition head. Origin = top of the mounting flange; the jet leaves along -Z.
    Outer casing parts are named casing_* (the web cutaway clips them); the internal channel is `path_*`."""
    parts = []
    z = 0.0
    # mounting flange + bolts
    fl = cyl('n_flange', 0.052, -0.012, 0.0, axis='z', segs=72, m=mm['alu'], chamfer=0.0012)
    weighted(fl); parts.append(fl)
    parts += bolt_circle('n_fb', 6, 0.042, (0, 0, 0), 'z', m_head=mm['black'], m_hex=mm['rubber'], r=0.0042, h=0.004)
    # body: pre-chamber housing with turned grooves
    prof = [(0, -0.012), (0.036, -0.012), (0.036, -0.016), (0.034, -0.018), (0.034, -0.030), (0.0355, -0.031),
            (0.0355, -0.036), (0.034, -0.037), (0.034, -0.078), (0.031, -0.084), (0.020, -0.094), (0, -0.094)]
    body = revolve('n_body', prof, segs=72, m=mm['steel'], smooth_deg=30); weighted(body)
    # hollow pre-chamber + converging section (the cutaway reveals it)
    inner = revolve('nb_in', [(0, -0.015), (0.022, -0.015), (0.022, -0.070), (0.0042, -0.094), (0.0042, -0.1), (0, -0.1)], segs=48)
    cut(body, inner); parts.append(body)
    # side ports: gas (large) and powder (small, angled)
    gp = cyl('n_gas_port', 0.011, 0.0, 0.03, (0.034, 0, -0.026), 'x', 32, mm['steel'], chamfer=0.001)
    gn = cyl('n_gas_nut', 0.0135, 0.02, 0.032, (0.034, 0, -0.026), 'x', 6, mm['steel'], chamfer=0.0012)
    pp = cyl('n_powder_port', 0.0065, 0.0, 0.032, (-0.03, 0, -0.05), (-0.7, 0, 0.714), 32, mm['steel'], chamfer=0.0008)
    pn = cyl('n_powder_nut', 0.009, 0.022, 0.032, (-0.03, 0, -0.05), (-0.7, 0, 0.714), 6, mm['steel'], chamfer=0.0009)
    parts += [gp, gn, pp, pn]
    # injector: the powder tube runs down the axis into the converging section
    inj = tube('path_injector', 0.0018, 0.0032, -0.07, -0.02, segs=24, m=mm['copper'])
    parts.append(inj)
    # barrel (diverging section): solid tube with internal flared channel
    bprof = [(0.0042, -0.094), (0.0105, -0.094), (0.0105, -0.098), (0.0095, -0.1), (0.0095, -0.215),
             (0.0085, -0.218), (0.0062, -0.218), (0.0042, -0.094)]
    barrel = revolve('n_barrel', bprof, segs=48, m=mm['steel'], smooth_deg=30); parts.append(barrel)
    # internal pathway volume (shown only during the cutaway)
    path = revolve('path_channel', [(0, -0.016), (0.0205, -0.016), (0.0205, -0.069), (0.004, -0.093),
                                    (0.0059, -0.217), (0, -0.217)], segs=48, m=mm['path'])
    parts.append(path)
    # ceramic tip + protective casing around the barrel
    tip = tube('n_tip', 0.0064, 0.0118, -0.226, -0.212, segs=48, m=mm['ceramic'], chamfer=0.0012); parts.append(tip)
    cb = tube('casing_barrel', 0.0145, 0.0185, -0.21, -0.096, segs=64, m=mm['dark'], chamfer=0.0015); parts.append(cb)
    cs = tube('casing_body', 0.0362, 0.0405, -0.082, -0.016, segs=72, m=mm['dark'], chamfer=0.0015)
    win = box('cw', (0.03, 0.2, 0.026), (0.04, 0, -0.026))   # opening for the gas port
    win2 = cyl('cw2', 0.012, -0.05, 0.05, (-0.03, 0, -0.05), (-0.7, 0, 0.714), 24)
    cut(cs, [win, win2]); parts.append(cs)
    # clamp ring with fasteners
    cr = tube('n_clamp', 0.0185, 0.024, -0.104, -0.094, segs=48, m=mm['alu'], chamfer=0.0008); parts.append(cr)
    parts += [hex_bolt('n_cb0', (0.0, 0.024, -0.099), (0, 1, 0), r=0.0028, h=0.003, m=mm['black'])]
    # engraved identification (company mark only; no serials)
    parts.append(text_mesh('n_mark', 'FORGE', 0.0085, (0, -0.04055, -0.05), (math.pi / 2, 0, 0), mm['engraving']))
    # hoses: gas (braided, larger) and powder feed, both rising to the arm
    parts.append(hose('n_hose_gas', [(0.062, 0, -0.026), (0.09, 0, -0.024), (0.105, 0, 0.02), (0.09, 0.0, 0.09), (0.07, 0.0, 0.14)], 0.0085, mm['braid']))
    parts.append(hose('n_hose_powder', [(-0.052, 0, -0.027), (-0.075, 0, -0.005), (-0.085, 0.01, 0.05), (-0.07, 0.01, 0.12), (-0.05, 0.0, 0.16)], 0.0055, mm['plastic']))
    return parts


NOZZLE_TIP = 0.226   # flange → tip along the jet axis


# ------------------------------------------------------------------ robot
L0, L1, L2, L3 = 0.30, 0.55, 0.48, 0.10   # base→shoulder, upper arm, forearm, wrist→tool flange
SH_X = 0.07                                 # shoulder forward offset


def link_shell(name, length, w0, w1, m, axis_off=0.0):
    """Cast arm link: tapered rounded-rectangle section lofted along Z from 0 to length."""
    bm = bmesh.new(); rings = []
    S = 10
    for i in range(S + 1):
        t = i / S; z = length * t
        w = w0 + (w1 - w0) * t
        pts = rrect(w, w * 0.82, w * 0.3, n=4)
        rings.append([bm.verts.new((x + axis_off, y, z)) for (x, y) in pts])
    K = len(rings[0])
    for i in range(S):
        for j in range(K):
            j1 = (j + 1) % K
            bm.faces.new((rings[i][j], rings[i][j1], rings[i + 1][j1], rings[i + 1][j]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = link_mesh(name, bm, m); smooth(o, 40)
    return o


def robot(mm):
    objs = []
    # pedestal
    ped = revolve('r_base', [(0, 0), (0.15, 0), (0.15, 0.018), (0.145, 0.022), (0.11, 0.03), (0.105, 0.16),
                             (0.115, 0.17), (0.115, 0.2), (0.11, 0.205), (0, 0.205)], segs=64, m=mm['robot'])
    weighted(ped); objs.append(ped)
    objs += bolt_circle('r_pb', 8, 0.132, (0, 0, 0.018), 'z', kind='hex', r=0.006, h=0.006, m=mm['black'])
    objs.append(cyl('r_base_ring', 0.118, 0.2, 0.208, segs=64, m=mm['dark']))
    # connector panel at the back of the pedestal
    objs.append(box('r_conn', (0.04, 0.07, 0.06), (-0.11, 0, 0.09), mm['dark'], bevel=0.004))
    objs.append(cyl('r_conn_plug', 0.012, 0, 0.02, (-0.13, 0.0, 0.1), '-x', 24, mm['black']))

    j1 = empty('j1', (0, 0, 0.208))
    # turret
    tur = revolve('r_turret', [(0, 0), (0.112, 0), (0.112, 0.04), (0.1, 0.07), (0, 0.075)], (0, 0, 0.208), segs=64, m=mm['robot'])
    sh = cyl('r_shoulder_hsg', 0.085, -0.07, 0.07, (SH_X, 0, L0), 'y', 64, mm['robot'], chamfer=0.01)
    riser = box('r_riser', (0.17, 0.12, 0.14), (SH_X * 0.6, 0, L0 - 0.08), mm['robot'], bevel=0.03)
    for o in (tur, sh, riser):
        parent_keep(o, j1); objs.append(o)
    cap = cyl('r_sh_cap', 0.06, 0.07, 0.078, (SH_X, 0, L0), 'y', 64, mm['dark'], chamfer=0.002); parent_keep(cap, j1); objs.append(cap)
    motor = cyl('r_j1_motor', 0.045, 0, 0.11, (-0.07, 0, 0.27), 'z', 48, mm['dark'], chamfer=0.006); parent_keep(motor, j1); objs.append(motor)

    j2 = empty('j2', (SH_X, 0, L0), j1)
    ua = link_shell('r_upper_arm', L1, 0.13, 0.095, mm['robot'])
    ua.location = (SH_X, 0, L0); parent_keep(ua, j2); objs.append(ua)
    m2 = cyl('r_j2_motor', 0.05, -0.2, -0.07, (SH_X, 0, L0), 'y', 48, mm['dark'], chamfer=0.006); parent_keep(m2, j2); objs.append(m2)
    m2c = cyl('r_j2_cap', 0.035, -0.208, -0.2, (SH_X, 0, L0), 'y', 32, mm['alu']); parent_keep(m2c, j2); objs.append(m2c)
    el = cyl('r_elbow_hsg', 0.07, -0.06, 0.06, (SH_X, 0, L0 + L1), 'y', 64, mm['robot'], chamfer=0.008); parent_keep(el, j2); objs.append(el)

    j3 = empty('j3', (SH_X, 0, L0 + L1), j2)
    fa = link_shell('r_forearm', L2, 0.09, 0.07, mm['robot'])
    fa.location = (SH_X, -0.0, L0 + L1); parent_keep(fa, j3); objs.append(fa)
    m3 = cyl('r_j3_motor', 0.042, 0.06, 0.15, (SH_X, 0, L0 + L1), 'y', 48, mm['dark'], chamfer=0.005); parent_keep(m3, j3); objs.append(m3)
    wr = cyl('r_wrist_hsg', 0.05, -0.045, 0.045, (SH_X, 0, L0 + L1 + L2), 'y', 48, mm['robot'], chamfer=0.006); parent_keep(wr, j3); objs.append(wr)

    j4 = empty('j4', (SH_X, 0, L0 + L1 + L2), j3)
    wl = cyl('r_wrist_link', 0.042, 0.0, L3 - 0.012, (SH_X, 0, L0 + L1 + L2), 'z', 48, mm['robot'], chamfer=0.004)
    tf = cyl('r_tool_flange', 0.046, L3 - 0.012, L3, (SH_X, 0, L0 + L1 + L2), 'z', 64, mm['alu'], chamfer=0.001)
    for o in (wl, tf):
        weighted(o); parent_keep(o, j4); objs.append(o)
    tool = empty('tool', (SH_X, 0, L0 + L1 + L2 + L3), j4)

    # nozzle mounted on the tool flange, jet along the link (+Z at zero pose → flip so -Z of nozzle = +Z link)
    nz = nozzle(mm)
    root = empty('nozzle', (SH_X, 0, L0 + L1 + L2 + L3), tool)
    for o in nz:
        o.rotation_euler = (math.pi, 0, 0)
        o.location = (SH_X, 0, L0 + L1 + L2 + L3)
        activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
        set_origin(o, (SH_X, 0, L0 + L1 + L2 + L3))
        parent_keep(o, root)
    objs += nz

    # cable dress: a hose bundle along the arm, clamped on each link (service loops at joints)
    def clamp(name, loc, parent):
        c = tube(name, 0.0125, 0.017, -0.008, 0.008, loc, 'z', 24, mm['black'])
        br = box(name + '_br', (0.016, 0.02, 0.012), (loc[0], loc[1] + 0.022, loc[2]), mm['black'], bevel=0.002)
        for o in (c, br):
            parent_keep(o, parent); objs.append(o)
    Y = -0.075
    hb1 = hose('r_dress_1', [(-0.05, 0.0, 0.25), (-0.11, -0.02, 0.29), (-0.06, -0.07, 0.36), (SH_X - 0.03, Y, 0.40)], 0.012, mm['rubber'])
    parent_keep(hb1, j1); objs.append(hb1)
    hb2 = hose('r_dress_2', [(SH_X - 0.03, Y, 0.40), (SH_X - 0.03, Y, 0.55), (SH_X - 0.03, Y, 0.70), (SH_X - 0.05, Y - 0.02, 0.84)], 0.011, mm['rubber'])
    parent_keep(hb2, j2); objs.append(hb2)
    clamp('r_clamp_a', (SH_X - 0.03, Y, 0.62), j2)
    hb3 = hose('r_dress_3', [(SH_X - 0.05, Y - 0.02, 0.84), (SH_X - 0.06, Y, 0.95), (SH_X - 0.05, Y + 0.01, 1.15), (SH_X - 0.05, -0.05, 1.30), (SH_X - 0.03, -0.03, 1.34)], 0.0095, mm['rubber'])
    parent_keep(hb3, j3); objs.append(hb3)
    clamp('r_clamp_b', (SH_X - 0.05, Y + 0.01, 1.1), j3)

    meta(j1, L0=L0, L1=L1, L2=L2, L3=L3, shx=SH_X, tip=NOZZLE_TIP)
    return objs, j1


def platform(mm):
    """Rotary work platform: fixed drum, turntable, three-jaw fixture and the prepared substrate plate.
    Origin at floor of the drum. Top of the substrate = build surface."""
    objs = []
    drum = revolve('p_drum', [(0, 0), (0.24, 0), (0.24, 0.012), (0.235, 0.016), (0.225, 0.016), (0.225, 0.11),
                              (0.235, 0.112), (0.235, 0.13), (0, 0.13)], segs=96, m=mm['dark'])
    weighted(drum); objs.append(drum)
    objs.append(cyl('p_motor', 0.06, -0.0, 0.11, (-0.24, 0, 0.065), '-x', 48, mm['dark'], chamfer=0.006))
    tt = empty('turntable', (0, 0, 0.13))
    tab = revolve('p_table', [(0, 0.13), (0.215, 0.13), (0.22, 0.135), (0.22, 0.158), (0.215, 0.162), (0, 0.162)], segs=128, m=mm['alu'])
    weighted(tab)
    # T-slots
    for k in range(6):
        s = box(f'ts{k}', (0.16, 0.012, 0.012), (0, 0, 0.16), None)
        s.rotation_euler = (0, 0, TAU * k / 12); s.location = (0.13 * math.cos(TAU * k / 6), 0.13 * math.sin(TAU * k / 6), 0.16)
        s.rotation_euler = (0, 0, TAU * k / 6)
        activate(s); bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
        cut(tab, s)
    parent_keep(tab, tt); objs.append(tab)
    fx = empty('fixture', (0, 0, 0.162), tt)
    chuck = cyl('p_chuck', 0.13, 0.162, 0.2, segs=96, m=mm['steel'], chamfer=0.003); weighted(chuck)
    parent_keep(chuck, fx); objs.append(chuck)
    for k in range(3):
        t = TAU * k / 3
        j = box(f'p_jaw{k}', (0.05, 0.026, 0.028), (0, 0, 0), mm['black'], bevel=0.002)
        j.rotation_euler = (0, 0, t); j.location = (0.105 * math.cos(t), 0.105 * math.sin(t), 0.214)
        activate(j); bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
        parent_keep(j, fx); objs.append(j)
    sub = cyl('substrate', 0.175, 0.2, 0.212, segs=128, m=mm['steel'], chamfer=0.0015); weighted(sub)
    parent_keep(sub, fx); objs.append(sub)
    meta(tt, build_y=0.212)
    return objs


reset(); mm = M()
nz = nozzle(mm)
export_glb(os.path.join(OUT, 'deposition-nozzle.glb'), nz)
if RENDER:
    studio_render(os.path.join(OUT, 'preview_nozzle.png'), (0.32, -0.38, -0.02), (0, 0, -0.1), 85, dark=True)

reset(); mm = M()
objs, j1 = robot(mm)
allobjs = [o for o in bpy.data.objects]
export_glb(os.path.join(OUT, 'robotic-assembly.glb'), allobjs)
if RENDER:
    # show a working pose for the preview
    bpy.data.objects['j2'].rotation_euler = (0, math.radians(35), 0)
    bpy.data.objects['j3'].rotation_euler = (0, math.radians(70), 0)
    bpy.data.objects['j4'].rotation_euler = (0, math.radians(75), 0)
    studio_render(os.path.join(OUT, 'preview_robot.png'), (1.6, -2.2, 1.3), (0.35, 0, 0.7), 50, dark=True)

reset(); mm = M()
pl = platform(mm)
export_glb(os.path.join(OUT, 'rotary-platform.glb'), [o for o in bpy.data.objects])
print('robot assets done')
