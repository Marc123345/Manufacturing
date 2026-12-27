"""FORGE M1: the enclosed additive manufacturing cell (original design).

    blender -b -P blender/generate_machine.py -- blender/out [render]

Origin = floor centre of the machine. Front faces Blender -Y (three.js +Z). Work table top at 0.85 m.
Movable assemblies are top-level empties named m1_* with an `explode` vector (three.js space, metres) in their
extras. Component anchors a_* mark where the camera looks when a component is selected. slot_* empties mark
where the web code mounts the robot and the rotary platform (separate GLBs).
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector
sys.path.append(os.path.dirname(__file__))
from forgelib import *  # noqa

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(__file__), 'out')
RENDER = 'render' in sys.argv

W, D = 2.2, 1.5            # outer width (X) and depth (Y)
ZT = 0.85                  # table / cabinet top
ZE = 2.15                  # top of enclosure frame
P = 0.045                  # extrusion profile size


def M():
    return dict(
        alu=mat('brushed_aluminium', '#c4c7ca', 1.0, 0.32),
        steel=mat('machined_steel', '#b9bcbf', 1.0, 0.26),
        graphite=mat('powder_graphite', '#26292c', 0.0, 0.55, coat=0.15),
        graphite2=mat('powder_graphite_dark', '#1b1d1f', 0.0, 0.6, coat=0.1),
        glass=mat('smoked_glass', '#1a1d20', 0.0, 0.05, alpha=0.28),
        rubber=mat('rubber', '#151617', 0.0, 0.8),
        plastic=mat('industrial_plastic', '#1d1f21', 0.0, 0.5),
        black=mat('black_oxide', '#121314', 0.6, 0.45),
        orange=mat('signal_orange', '#ff5500', 0.0, 0.45),
        sheet=mat('interior_panel', '#8f9397', 0.6, 0.45),
        screen=mat('screen', '#050607', 0.0, 0.12, emit='#0b0c0d', estr=0.2),
        strip=mat('light_strip', '#ffffff', 0.0, 0.3, emit='#f4f2ec', estr=6.0),
        sig_w=mat('signal_lens', '#e8e8e4', 0.0, 0.3, alpha=0.85),
        estop_y=mat('estop_yellow', '#e2b400', 0.0, 0.4),
        estop_r=mat('estop_red', '#b3160f', 0.0, 0.35, coat=0.5),
        canister=mat('canister', '#b7babd', 1.0, 0.28),
        brand=mat('brand_bone', '#f5f4f0', 0.0, 0.4),
    )


def profile_outline():
    """45 mm square aluminium extrusion with a T-slot on each face (2D, centred)."""
    h = P / 2; s = 0.005; d = 0.006   # slot half-width, slot depth
    pts = []
    for k in range(4):
        a = k * math.pi / 2
        c, si = math.cos(a), math.sin(a)
        side = [(h, -h + 0.004), (h, -s), (h - d, -s), (h - d, s), (h, s), (h, h - 0.004), (h - 0.004, h)]
        for (x, y) in side:
            pts.append((x * c - y * si, x * si + y * c))
    return pts


def extrusion(name, a, b, m):
    a, b = Vector(a), Vector(b); L = (b - a).length
    o = slab(name, profile_outline(), 0, L, plane='xy', m=m)
    d = (b - a).normalized()
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.location = a
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
    return o


def text_mesh(name, s, size, loc, rot, m, depth=0.002, font_bold=True):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = 1.25
    o = bpy.data.objects.new(name, cu); col().objects.link(o)
    o.location = loc; o.rotation_euler = rot
    activate(o); bpy.ops.object.convert(target='MESH')
    o = bpy.context.object; o.name = name; setmat(o, m)
    return o


def group(name, objs, explode=None, loc=(0, 0, 0)):
    g = empty(name, loc)
    for o in objs:
        parent_keep(o, g)
    if explode is not None:
        meta(g, explode=to_three(explode))
    return g


def frame_bars(prefix, x0, x1, z0, z1, y, m, t=0.035, depth=0.02):
    """Four bars around a rectangular opening in the plane y = const (panel window frame)."""
    out = []
    out.append(box(prefix + 'b', (x1 - x0, depth, t), ((x0 + x1) / 2, y, z0 + t / 2), m, bevel=0.003))
    out.append(box(prefix + 't', (x1 - x0, depth, t), ((x0 + x1) / 2, y, z1 - t / 2), m, bevel=0.003))
    out.append(box(prefix + 'l', (t, depth, z1 - z0 - 2 * t), (x0 + t / 2, y, (z0 + z1) / 2), m, bevel=0.003))
    out.append(box(prefix + 'r', (t, depth, z1 - z0 - 2 * t), (x1 - t / 2, y, (z0 + z1) / 2), m, bevel=0.003))
    return out


def build(mm):
    hw, hd = W / 2, D / 2
    static = []
    # ---------------------------------------------------------------- base cabinet
    cab = box('m1_cabinet', (W - 0.02, D - 0.02, ZT - 0.12), (0, 0, 0.12 + (ZT - 0.12) / 2), mm['graphite'], bevel=0.008)
    static.append(cab)
    static.append(box('m1_kick', (W - 0.1, D - 0.1, 0.1), (0, 0, 0.07), mm['graphite2'], bevel=0.004))
    # service panels: inset doors with recessed pulls and louvres (front)
    for i, x in enumerate((-0.55, 0.0, 0.55)):
        static.append(box(f'm1_svc{i}', (0.5, 0.012, 0.56), (x, -hd + 0.004, 0.47), mm['graphite'], bevel=0.004))
        static.append(box(f'm1_svc_pull{i}', (0.12, 0.016, 0.018), (x, -hd - 0.002, 0.71), mm['black'], bevel=0.004))
        for k in range(6):
            static.append(box(f'm1_louv{i}_{k}', (0.3, 0.008, 0.006), (x, -hd - 0.003, 0.26 + k * 0.022), mm['graphite2'], bevel=0.002))
    # side ventilation grille (right)
    for k in range(12):
        static.append(box(f'm1_vent_r{k}', (0.006, 0.6, 0.012), (hw + 0.002, 0, 0.3 + k * 0.03), mm['graphite2'], bevel=0.002))
    # adjustable feet
    for (sx, sy) in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        x, y = sx * (hw - 0.1), sy * (hd - 0.1)
        static.append(cyl(f'm1_foot_pad{sx}{sy}', 0.045, 0.0, 0.018, (x, y, 0), 'z', 32, mm['rubber'], chamfer=0.004))
        static.append(cyl(f'm1_foot_rod{sx}{sy}', 0.011, 0.018, 0.1, (x, y, 0), 'z', 16, mm['steel']))
        static.append(cyl(f'm1_foot_nut{sx}{sy}', 0.02, 0.05, 0.064, (x, y, 0), 'z', 6, mm['steel'], chamfer=0.002))
    # work table top (machined plate) + inner supports
    static.append(box('m1_table', (W - 0.14, D - 0.14, 0.03), (0, 0, ZT - 0.015), mm['steel'], bevel=0.003))

    # ---------------------------------------------------------------- frame: vertical posts + top ring (static)
    for (sx, sy) in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        static.append(extrusion(f'm1_post{sx}{sy}', (sx * (hw - P / 2), sy * (hd - P / 2), ZT), (sx * (hw - P / 2), sy * (hd - P / 2), ZE), mm['alu']))
    for (a, b, n) in (((-hw + P, -hd + P / 2, ZE - P / 2), (hw - P, -hd + P / 2, ZE - P / 2), 'tf'),
                      ((-hw + P, hd - P / 2, ZE - P / 2), (hw - P, hd - P / 2, ZE - P / 2), 'tb'),
                      ((-hw + P / 2, -hd + P, ZE - P / 2), (-hw + P / 2, hd - P, ZE - P / 2), 'tl'),
                      ((hw - P / 2, -hd + P, ZE - P / 2), (hw - P / 2, hd - P, ZE - P / 2), 'tr'),
                      ((-hw + P, -hd + P / 2, ZT + P / 2), (hw - P, -hd + P / 2, ZT + P / 2), 'bf')):
        static.append(extrusion(f'm1_rail_{n}', a, b, mm['alu']))
    # internal lighting strips under the top ring
    for y in (-0.35, 0.35):
        static.append(box(f'm1_light{y:+.1f}', (W - 0.3, 0.03, 0.012), (0, y, ZE - 0.06), mm['strip']))
        static.append(box(f'm1_light_hsg{y:+.1f}', (W - 0.28, 0.05, 0.02), (0, y, ZE - 0.045), mm['alu'], bevel=0.003))
    # cable chain along the back wall (from the material inlet to the robot base)
    for k in range(18):
        static.append(box(f'm1_chain{k}', (0.05, 0.06, 0.035), (-0.9 + k * 0.055, hd - 0.16, ZT + 0.03), mm['plastic'], bevel=0.006))
    static.append(box('m1_chain_tray', (1.05, 0.08, 0.012), (-0.42, hd - 0.16, ZT + 0.006), mm['alu']))

    # ---------------------------------------------------------------- front door (moves forward)
    dx0, dx1, dz0, dz1 = -hw + P, hw - P - 0.36, ZT + P, ZE - P
    door = frame_bars('m1_door_', dx0, dx1, dz0, dz1, -hd + 0.012, mm['graphite'], t=0.06, depth=0.03)
    door.append(box('m1_door_handle', (0.03, 0.04, 0.5), (dx1 - 0.08, -hd - 0.02, (dz0 + dz1) / 2), mm['alu'], bevel=0.008))
    door.append(box('m1_door_handle_recess', (0.05, 0.012, 0.56), (dx1 - 0.08, -hd + 0.0, (dz0 + dz1) / 2), mm['black'], bevel=0.004))
    for z in (dz0 + 0.15, dz1 - 0.15):
        door.append(cyl(f'm1_hinge{z:.2f}', 0.014, -0.06, 0.06, (dx0 - 0.005, -hd - 0.005, z), 'z', 24, mm['alu'], chamfer=0.002))
    door_glass = [box('m1_door_glass', (dx1 - dx0 - 0.1, 0.008, dz1 - dz0 - 0.1), ((dx0 + dx1) / 2, -hd + 0.012, (dz0 + dz1) / 2), mm['glass'])]
    # control column beside the door: e-stop + interface
    col_ = [box('m1_ctrl_panel', (0.32, 0.03, dz1 - dz0), (hw - P - 0.18, -hd + 0.015, (dz0 + dz1) / 2), mm['graphite'], bevel=0.004)]
    col_.append(cyl('m1_estop_base', 0.032, 0, 0.02, (hw - P - 0.18, -hd, dz0 + 0.32), '-y', 32, mm['estop_y'], chamfer=0.003))
    col_.append(cyl('m1_estop', 0.026, 0.02, 0.045, (hw - P - 0.18, -hd, dz0 + 0.32), '-y', 32, mm['estop_r'], chamfer=0.008))
    col_.append(box('m1_keyswitch', (0.03, 0.02, 0.03), (hw - P - 0.18, -hd - 0.008, dz0 + 0.2), mm['black'], bevel=0.004))
    # control interface on a swing arm (moves with the column)
    arm_root = Vector((hw - P - 0.18, -hd - 0.02, dz0 + 0.68))
    col_.append(cyl('m1_ui_arm', 0.018, 0, 0.16, arm_root, '-y', 24, mm['alu']))
    col_.append(box('m1_ui_body', (0.36, 0.04, 0.24), (arm_root.x, arm_root.y - 0.18, arm_root.z), mm['graphite2'], bevel=0.01))
    col_.append(box('m1_ui_screen', (0.33, 0.004, 0.2), (arm_root.x, arm_root.y - 0.201, arm_root.z), mm['screen']))
    anchors = [empty('a_control', (arm_root.x, arm_root.y - 0.2, arm_root.z))]

    # ---------------------------------------------------------------- side panels (window frames + glass)
    def side(sx):
        x = sx * (hw - 0.01)
        objs = []
        y0, y1, z0, z1 = -hd + P, hd - P, ZT + P, ZE - P
        objs.append(box(f'm1_side{sx}_b', (0.02, y1 - y0, 0.09), (x, 0, z0 + 0.045), mm['graphite'], bevel=0.003))
        objs.append(box(f'm1_side{sx}_t', (0.02, y1 - y0, 0.09), (x, 0, z1 - 0.045), mm['graphite'], bevel=0.003))
        objs.append(box(f'm1_side{sx}_f', (0.02, 0.09, z1 - z0 - 0.18), (x, y0 + 0.045, (z0 + z1) / 2), mm['graphite'], bevel=0.003))
        objs.append(box(f'm1_side{sx}_r', (0.02, 0.09, z1 - z0 - 0.18), (x, y1 - 0.045, (z0 + z1) / 2), mm['graphite'], bevel=0.003))
        glass = box(f'm1_side{sx}_glass', (0.008, y1 - y0 - 0.14, z1 - z0 - 0.14), (x, 0, (z0 + z1) / 2), mm['glass'])
        return objs, glass
    sl, gl_l = side(-1); sr, gl_r = side(1)

    # back wall: solid service panel with interior sheet
    back = [box('m1_back', (W - 2 * P, 0.02, ZE - ZT - 2 * P), (0, hd - 0.01, (ZT + ZE) / 2), mm['graphite'], bevel=0.003),
            box('m1_back_inner', (W - 2 * P - 0.04, 0.006, ZE - ZT - 2 * P - 0.04), (0, hd - 0.024, (ZT + ZE) / 2), mm['sheet'])]

    # ---------------------------------------------------------------- roof housing (rises)
    roof = [box('m1_roof', (W, D, 0.2), (0, 0, ZE + 0.1), mm['graphite'], bevel=0.01)]
    for k in range(14):
        roof.append(box(f'm1_roof_vent{k}', (0.012, 0.5, 0.004), (-0.5 + k * 0.035, 0.2, ZE + 0.2), mm['graphite2'], bevel=0.002))
    roof.append(box('m1_fascia', (W - 0.002, 0.006, 0.12), (0, -hd - 0.002, ZE + 0.1), mm['graphite2']))
    roof.append(text_mesh('m1_brand', 'FORGE', 0.07, (-hw + 0.3, -hd - 0.006, ZE + 0.1), (math.pi / 2, 0, 0), mm['brand']))
    roof.append(text_mesh('m1_model', 'M1', 0.045, (-hw + 0.56, -hd - 0.006, ZE + 0.098), (math.pi / 2, 0, 0), mm['sheet'], font_bold=False))
    roof.append(box('m1_reg_mark', (0.022, 0.006, 0.022), (-hw + 0.11, -hd - 0.005, ZE + 0.1), mm['orange']))
    # signal tower (rear right corner)
    tx, ty = hw - 0.12, hd - 0.12
    roof.append(cyl('m1_sig_base', 0.03, ZE + 0.2, ZE + 0.24, (tx, ty, 0), 'z', 32, mm['black']))
    roof.append(cyl('m1_sig_pole', 0.012, ZE + 0.24, ZE + 0.36, (tx, ty, 0), 'z', 16, mm['alu']))
    for i, mname in enumerate(('sig_w', 'sig_w', 'orange')):
        roof.append(cyl(f'm1_sig{i}', 0.028, ZE + 0.36 + i * 0.055, ZE + 0.41 + i * 0.055, (tx, ty, 0), 'z', 32, mm[mname]))
        roof.append(cyl(f'm1_sig_ring{i}', 0.029, ZE + 0.41 + i * 0.055, ZE + 0.415 + i * 0.055, (tx, ty, 0), 'z', 32, mm['black']))
    roof.append(cyl('m1_sig_cap', 0.028, ZE + 0.525, ZE + 0.54, (tx, ty, 0), 'z', 32, mm['black'], chamfer=0.004))

    # ---------------------------------------------------------------- material management module (left side)
    mx = -hw - 0.3
    mat_objs = [box('m1_mat_cab', (0.56, 0.9, 1.5), (mx, 0.15, 0.75 + 0.06), mm['graphite'], bevel=0.008),
                box('m1_mat_door', (0.012, 0.8, 0.7), (mx - 0.285, 0.15, 0.5), mm['graphite'], bevel=0.003),
                box('m1_mat_pull', (0.016, 0.02, 0.18), (mx - 0.295, -0.15, 0.5), mm['black'], bevel=0.004)]
    for i, y in enumerate((-0.05, 0.35)):
        mat_objs.append(revolve(f'm1_canister{i}', [(0, 1.0), (0.04, 1.0), (0.12, 1.12), (0.12, 1.5), (0.11, 1.52), (0.06, 1.53), (0.06, 1.56), (0, 1.56)],
                                (mx, y, 0.0), segs=48, m=mm['canister']))
        mat_objs.append(tube(f'm1_can_band{i}', 0.12, 0.126, 1.3, 1.34, (mx, y, 0), 'z', 48, mm['black']))
    mat_objs.append(box('m1_mat_feeder', (0.3, 0.6, 0.16), (mx + 0.05, 0.15, 0.93), mm['alu'], bevel=0.01))
    # feed line from module into the enclosure (to the chain)
    cu = bpy.data.curves.new('m1_feedline', 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('NURBS'); pts = [(mx + 0.2, 0.3, 0.95), (mx + 0.35, 0.4, 1.02), (-hw + 0.08, hd - 0.2, ZT + 0.12), (-0.95, hd - 0.16, ZT + 0.05)]
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
    sp.use_endpoint_u = True; sp.order_u = 4; cu.bevel_depth = 0.014; cu.bevel_resolution = 3; cu.use_fill_caps = True
    fo = bpy.data.objects.new('m1_feedline', cu); col().objects.link(fo); activate(fo); bpy.ops.object.convert(target='MESH')
    fo = bpy.context.object; setmat(fo, mm['rubber']); mat_objs.append(fo)
    anchors.append(empty('a_material', (mx, 0.15, 1.2)))

    # slots + anchors for the separately loaded assemblies
    slots = [empty('slot_robot', (-0.5, 0.1, ZT)), empty('slot_platform', (0.32, -0.05, ZT))]
    anchors += [empty('a_robot', (-0.45, 0.1, ZT + 0.6)), empty('a_platform', (0.32, -0.05, ZT + 0.18)),
                empty('a_deposition', (0.2, -0.05, ZT + 0.5)), empty('a_enclosure', (0.0, -hd, 1.5))]

    group('m1_static', static)
    group('m1_door', door + col_, explode=(0, -0.75, 0))
    group('m1_door_glass', door_glass, explode=(0, -1.0, 0))
    group('m1_side_l', sl, explode=(-0.7, 0, 0)); group('m1_glass_l', [gl_l], explode=(-0.95, 0, 0))
    group('m1_side_r', sr, explode=(0.7, 0, 0)); group('m1_glass_r', [gl_r], explode=(0.95, 0, 0))
    group('m1_back', back, explode=(0, 0.6, 0))
    group('m1_roof', roof, explode=(0, 0, 0.75))
    group('m1_material', mat_objs + [fo], explode=(-0.7, 0, 0))


reset(); mm = M()
build(mm)
export_glb(os.path.join(OUT, 'forge-m1.glb'), [o for o in bpy.data.objects])
if RENDER:
    studio_render(os.path.join(OUT, 'preview_m1.png'), (3.2, -4.6, 2.6), (-0.1, 0, 1.2), 45, dark=True)
print('machine done')
