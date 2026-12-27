"""FORGE deployment: modular manufacturing facility (two 40 ft high-cube containers joined into one hall) and
the remote mining-site environment around it.

    blender -b -P blender/generate_facility.py -- blender/out [render]

World origin = floor centre of the hall = floor centre of the M1 (the M1 stands at the origin, facing the
large roll-up opening in the front long wall, Blender -Y / three.js +Z).
Outputs:  manufacturing-facility.glb   hall, interior, pad, stairs, roof plant
          industrial-environment.glb   terrain, rocks (shared meshes -> GPU instances), vehicles, site buildings,
                                       distant headframe and ridgelines
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise
sys.path.append(os.path.dirname(__file__))
from forgelib import *  # noqa

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(__file__), 'out')
RENDER = 'render' in sys.argv
random.seed(11)

L, Wd, H = 12.19, 4.88, 2.9      # hall: two 40 ft HC containers side by side
FLOOR = 0.0


def M():
    return dict(
        paint=mat('weathered_paint', '#c8c7c1', 0.35, 0.62),
        paint2=mat('weathered_paint_blue', '#5d6870', 0.35, 0.62),
        paint3=mat('weathered_paint_ochre', '#8a6f4d', 0.35, 0.66),
        steel=mat('machined_steel', '#b9bcbf', 1.0, 0.3),
        galv=mat('galvanised', '#9ea2a5', 1.0, 0.45),
        concrete=mat('concrete', '#8c8a84', 0.0, 0.9),
        floor=mat('epoxy_floor', '#4a4d50', 0.0, 0.35),
        insul=mat('interior_panel', '#d9d9d5', 0.0, 0.6),
        dark=mat('powder_graphite', '#26292c', 0.0, 0.55),
        rubber=mat('rubber', '#151617', 0.0, 0.85),
        glass=mat('smoked_glass', '#1a1d20', 0.0, 0.05, alpha=0.4),
        strip=mat('light_strip', '#ffffff', 0.0, 0.3, emit='#f4f2ec', estr=8.0),
        orange=mat('signal_orange', '#ff5500', 0.0, 0.45),
        rock=mat('rock', '#7a6a58', 0.0, 0.92),
        terrain=mat('terrain', '#8b7660', 0.0, 0.95),
        ridge=mat('ridge', '#6f6253', 0.0, 1.0),
        vehicle=mat('vehicle_paint', '#e6e6e2', 0.2, 0.4, coat=0.5),
        tyre=mat('rubber', '#151617', 0.0, 0.85),
        brand=mat('brand_bone', '#f5f4f0', 0.0, 0.4),
        canister=mat('canister', '#b7babd', 1.0, 0.28),
    )


def corrugated(name, length, height, axis='x', pitch=0.278, depth=0.036, m=None, x0=0.0, y0=0.0, z0=0.0, flip=1):
    """Trapezoidal container corrugation as a thin shell, running along `axis` in the vertical plane."""
    n = int(length / pitch)
    pts = []
    for i in range(n):
        b = i * pitch
        pts += [(b, 0), (b + pitch * 0.18, depth), (b + pitch * 0.5, depth), (b + pitch * 0.68, 0)]
    pts.append((n * pitch, 0))
    bm = bmesh.new()
    lo = []; hi = []
    for (u, d) in pts:
        if axis == 'x':
            p0 = (x0 + u, y0 + d * flip, z0); p1 = (x0 + u, y0 + d * flip, z0 + height)
        else:
            p0 = (x0 + d * flip, y0 + u, z0); p1 = (x0 + d * flip, y0 + u, z0 + height)
        lo.append(bm.verts.new(p0)); hi.append(bm.verts.new(p1))
    for i in range(len(pts) - 1):
        bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
    o = link_mesh(name, bm, m)
    sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.004
    apply_mods(o); smooth(o, 30)
    return o


def facility(mm):
    objs = []
    hx, hy = L / 2, Wd / 2
    # floor + pad
    objs.append(box('f_floor', (L, Wd, 0.12), (0, 0, -0.06), mm['floor']))
    objs.append(box('f_pad', (L + 7, Wd + 6, 0.3), (-1.0, -0.6, -0.27), mm['concrete'], bevel=0.02))
    # corner posts + top/bottom rails (each container has its own castings)
    for x in (-hx, hx):
        for y in (-hy, 0, hy):
            objs.append(box(f'f_post{x:+.0f}{y:+.1f}', (0.16, 0.16, H), (x, y, H / 2), mm['paint'], bevel=0.01))
            for z in (0.08, H - 0.08):
                objs.append(box(f'f_cast{x:+.0f}{y:+.1f}{z:.1f}', (0.18, 0.18, 0.12), (x, y, z), mm['galv'], bevel=0.008))
    for y in (-hy, hy):
        objs.append(box(f'f_rail_t{y:+.1f}', (L, 0.16, 0.14), (0, y, H - 0.07), mm['paint'], bevel=0.008))
        objs.append(box(f'f_rail_b{y:+.1f}', (L, 0.16, 0.2), (0, y, 0.1), mm['paint'], bevel=0.008))
    # back long wall (corrugated)
    objs.append(corrugated('f_wall_back', L - 0.16, H - 0.34, 'x', m=mm['paint'], x0=-hx + 0.08, y0=hy - 0.04, z0=0.2))
    # front long wall: wide roll-up opening centred on the M1
    ow = 4.2
    for side, (a, b) in (('l', (-hx + 0.08, -ow / 2)), ('r', (ow / 2, hx - 0.08))):
        objs.append(corrugated(f'f_wall_front_{side}', b - a, H - 0.34, 'x', m=mm['paint'], x0=a, y0=-hy + 0.0, z0=0.2, flip=-1))
    objs.append(box('f_header', (ow + 0.3, 0.2, 0.32), (0, -hy, H - 0.3), mm['paint'], bevel=0.01))
    for x in (-ow / 2 - 0.08, ow / 2 + 0.08):
        objs.append(box(f'f_jamb{x:+.1f}', (0.16, 0.2, H - 0.2), (x, -hy, (H - 0.2) / 2 + 0.1), mm['paint'], bevel=0.01))
        objs.append(box(f'f_guide{x:+.1f}', (0.06, 0.1, H - 0.5), (x + (0.1 if x < 0 else -0.1), -hy + 0.1, (H - 0.5) / 2 + 0.2), mm['galv']))
    objs.append(cyl('f_roll_drum', 0.22, -ow / 2, ow / 2, (0, -hy + 0.25, H - 0.38), 'x', 32, mm['galv']))
    objs.append(box('f_roll_hood', (ow + 0.1, 0.5, 0.06), (0, -hy + 0.25, H - 0.13), mm['paint']))
    # end walls with container doors (closed at +X, the -X end opens to the stairs side)
    for x, fl in ((hx, -1), (-hx, 1)):
        objs.append(corrugated(f'f_end{x:+.0f}', Wd - 0.16, H - 0.34, 'y', pitch=0.3, m=mm['paint'], x0=x + 0.02 * fl * -1, y0=-hy + 0.08, z0=0.2, flip=-fl))
        for k, y in enumerate((-hy + 0.6, -0.6, 0.6, hy - 0.6)):
            objs.append(cyl(f'f_lockbar{x:+.0f}{k}', 0.018, 0.25, H - 0.25, (x - fl * 0.06, y, 0), 'z', 12, mm['galv']))
    # roof
    objs.append(box('f_roof', (L, Wd, 0.06), (0, 0, H + 0.02), mm['paint']))
    for i in range(int(L / 0.6)):
        objs.append(box(f'f_roof_rib{i}', (0.08, Wd - 0.3, 0.03), (-hx + 0.3 + i * 0.6, 0, H + 0.06), mm['paint']))
    # interior: insulated wall lining, ceiling, light strips
    objs.append(box('f_lining_back', (L - 0.4, 0.06, H - 0.3), (0, hy - 0.12, H / 2), mm['insul']))
    objs.append(box('f_ceiling', (L - 0.3, Wd - 0.3, 0.05), (0, 0, H - 0.12), mm['insul']))
    for x in (-4.0, -1.3, 1.3, 4.0):
        for y in (-1.2, 1.2):
            objs.append(box(f'f_lamp{x:+.1f}{y:+.1f}', (1.2, 0.08, 0.04), (x, y, H - 0.16), mm['strip']))
    # workbench + racking with powder canisters (purposeful: material storage, finishing bench)
    objs.append(box('f_bench', (1.8, 0.7, 0.05), (-4.3, 1.6, 0.9), mm['steel'], bevel=0.005))
    for (dx, dy) in ((-0.85, -0.3), (0.85, -0.3), (-0.85, 0.3), (0.85, 0.3)):
        objs.append(box(f'f_bench_leg{dx}{dy}', (0.05, 0.05, 0.88), (-4.3 + dx, 1.6 + dy, 0.44), mm['dark']))
    objs.append(box('f_vice', (0.2, 0.14, 0.12), (-4.8, 1.5, 0.98), mm['dark'], bevel=0.01))
    for lvl in (0.05, 0.75, 1.45):
        objs.append(box(f'f_rack{lvl}', (2.0, 0.6, 0.04), (4.2, 1.8, lvl), mm['galv']))
    for (dx, dy) in ((-0.98, -0.28), (0.98, -0.28), (-0.98, 0.28), (0.98, 0.28)):
        objs.append(box(f'f_rack_up{dx}{dy}', (0.04, 0.04, 1.9), (4.2 + dx, 1.8 + dy, 0.95), mm['orange'] if False else mm['dark']))
    can = revolve('f_can_proto', [(0, 0), (0.11, 0), (0.11, 0.38), (0.06, 0.42), (0.06, 0.46), (0, 0.46)], (0, 0, 0), segs=32, m=mm['canister'])
    for i in range(7):
        c = can.copy(); c.data = can.data; col().objects.link(c)   # linked duplicates -> GPU instancing after export
        c.location = (3.5 + (i % 4) * 0.42, 1.8, 0.77 if i < 4 else 1.47); c.name = f'f_can{i}'
        objs.append(c)
    bpy.data.objects.remove(can, do_unlink=True)
    # floor marking around the machine (safety zone)
    for (sx, sy, w, d) in ((0, -1.25, 3.1, 0.06), (0, 1.15, 3.1, 0.06), (-1.55, -0.05, 0.06, 2.4), (1.55, -0.05, 0.06, 2.4)):
        objs.append(box(f'f_mark{sx}{sy}', (w, d, 0.004), (sx, sy, 0.002), mm['insul']))
    # ---------------------------------------------------------------- exterior plant
    # stairs + roof platform at the -X end
    sx0 = -hx - 0.2
    steps = 13
    for i in range(steps):
        objs.append(box(f'f_step{i}', (0.9, 0.28, 0.04), (sx0 - 0.55, -hy + 0.6 + i * 0.28, 0.22 * (i + 1)), mm['galv']))
    for side in (-0.47, 0.47):
        a = Vector((sx0 - 0.55 + side, -hy + 0.45, 0.0)); b = Vector((sx0 - 0.55 + side, -hy + 0.6 + steps * 0.28, H + 0.05))
        st = box(f'f_stringer{side}', (0.04, (b - a).length, 0.2), (0, 0, 0), mm['galv'])
        st.rotation_euler = (math.atan2(b.z - a.z, b.y - a.y), 0, 0); st.location = (a + b) / 2
        objs.append(st)
        # handrail
        hr = cyl(f'f_handrail{side}', 0.022, 0, (b - a).length, a + Vector((0, 0, 1.0)), (b - a).normalized(), 12, mm['orange'] if False else mm['galv'])
        objs.append(hr)
        for k in range(5):
            p = a.lerp(b, (k + 0.5) / 5)
            objs.append(cyl(f'f_baluster{side}{k}', 0.018, 0, 1.0, p, 'z', 10, mm['galv']))
    objs.append(box('f_platform', (2.2, 1.6, 0.06), (-hx + 1.0, hy - 1.1, H + 0.12), mm['galv']))
    for (x, y) in ((-hx, hy - 0.3), (-hx + 2.1, hy - 0.3), (-hx + 2.1, hy - 1.9), (-hx, hy - 1.9)):
        objs.append(cyl(f'f_guard_post{x:.1f}{y:.1f}', 0.022, H + 0.12, H + 1.2, (x, y, 0), 'z', 10, mm['galv']))
    for (a, b) in (((-hx, hy - 0.3), (-hx + 2.1, hy - 0.3)), ((-hx + 2.1, hy - 0.3), (-hx + 2.1, hy - 1.9)), ((-hx, hy - 0.3), (-hx, hy - 1.9))):
        for z in (H + 0.65, H + 1.18):
            A = Vector((*a, z)); B = Vector((*b, z))
            objs.append(cyl(f'f_guard{a}{b}{z:.1f}', 0.02, 0, (B - A).length, A, (B - A).normalized(), 10, mm['galv']))
    # roof HVAC units + exhaust stack (ventilation for the enclosed process)
    for i, x in enumerate((1.5, 3.8)):
        objs.append(box(f'f_hvac{i}', (1.6, 1.1, 0.75), (x, 0.6, H + 0.45), mm['paint'], bevel=0.02))
        objs.append(tube(f'f_hvac_fan{i}', 0.34, 0.38, H + 0.82, H + 0.86, (x - 0.35, 0.6, 0), 'z', 40, mm['dark']))
        objs.append(tube(f'f_hvac_fan{i}b', 0.34, 0.38, H + 0.82, H + 0.86, (x + 0.38, 0.6, 0), 'z', 40, mm['dark']))
    objs.append(cyl('f_stack', 0.16, H, H + 1.6, (0.0, 1.4, 0), 'z', 32, mm['galv']))
    objs.append(cyl('f_stack_cap', 0.22, H + 1.65, H + 1.72, (0.0, 1.4, 0), 'z', 32, mm['galv']))
    # wall duct + filter box on the front long wall (right of the opening)
    objs.append(box('f_filter', (1.0, 0.6, 1.2), (4.3, -hy - 0.4, 1.3), mm['paint2'], bevel=0.02))
    objs.append(box('f_duct', (0.4, 0.4, 1.6), (4.3, -hy - 0.25, 2.4), mm['galv']))
    # cable conduits along the ground to the generator
    for k, dy in enumerate((0.0, 0.12)):
        objs.append(cyl(f'f_conduit{k}', 0.05, 0, 9.0, (hx + 0.3, -hy + 0.6 + dy, -0.08), 'x', 16, mm['dark']))
    # facility sign beside the opening
    objs.append(box('f_sign', (1.2, 0.03, 0.34), (-3.4, -hy - 0.06, 2.3), mm['dark'], bevel=0.005))
    cu = bpy.data.curves.new('f_sign_txt', 'FONT'); cu.body = 'FORGE'; cu.size = 0.2; cu.extrude = 0.004
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = 1.25
    t = bpy.data.objects.new('f_sign_txt', cu); col().objects.link(t); t.location = (-3.4, -hy - 0.08, 2.3); t.rotation_euler = (math.pi / 2, 0, 0)
    activate(t); bpy.ops.object.convert(target='MESH'); t = bpy.context.object; setmat(t, mm['brand']); objs.append(t)
    objs.append(box('f_sign_mark', (0.05, 0.01, 0.05), (-3.88, -hy - 0.08, 2.3), mm['orange']))
    return objs


def rock_proto(name, k, mm):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0)
    o = bpy.context.object; o.name = name
    bm = bmesh.new(); bm.from_mesh(o.data)
    off = Vector((k * 3.1, k * 1.7, k * 5.3))
    for v in bm.verts:
        d = v.co.copy()
        s = 1 + 0.35 * noise.noise(d * 0.9 + off) + 0.12 * noise.noise(d * 2.6 + off)
        d.z *= 0.55
        v.co = d * s
    bm.to_mesh(o.data); bm.free()
    setmat(o, mm['rock']); smooth(o, 25)
    return o


def environment(mm):
    objs = []
    # terrain: 1.6 km square, finer near the site, flattened under the pad, eroded gullies far out
    N = 180; S = 1600.0
    bm = bmesh.new(); verts = []
    for j in range(N + 1):
        row = []
        for i in range(N + 1):
            u = (i / N - 0.5); v = (j / N - 0.5)
            # bunch vertices towards the centre (detail where the camera is)
            x = math.copysign(abs(u * 2) ** 1.8, u) * S / 2
            y = math.copysign(abs(v * 2) ** 1.8, v) * S / 2
            r = math.hypot(x + 1, y + 1)
            h = 6.0 * noise.noise(Vector((x, y, 0)) * 0.004) + 1.6 * noise.noise(Vector((x, y, 3)) * 0.02) + 0.35 * noise.noise(Vector((x, y, 9)) * 0.12)
            h += max(0.0, (r - 120) / 680) ** 1.5 * 38 * (0.6 + 0.4 * noise.noise(Vector((x, y, 5)) * 0.003))
            flat = min(1.0, max(0.0, (r - 16) / 40))
            z = -0.42 + h * flat * flat
            row.append(bm.verts.new((x, y, z)))
        verts.append(row)
    for j in range(N):
        for i in range(N):
            bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
    ter = link_mesh('e_terrain', bm, mm['terrain']); smooth(ter, 80); objs.append(ter)
    # site haul road (graded strip)
    objs.append(box('e_road', (7, 600, 0.05), (14, -300, -0.39), mm['concrete']))
    # distant ridgelines (ring of low-poly ranges)
    bm = bmesh.new(); R0 = 1700; segs = 96; rows = []
    for ring, (rr, hh) in enumerate(((R0, 0), (R0 + 400, 1), (R0 + 1200, 0.4))):
        row = []
        for k in range(segs):
            t = TAU * k / segs
            h = 0 if hh == 0 else (90 + 120 * noise.noise(Vector((math.cos(t) * 3, math.sin(t) * 3, 0))) + 60 * noise.noise(Vector((math.cos(t) * 9, math.sin(t) * 9, 2)))) * hh
            row.append(bm.verts.new((rr * math.cos(t), rr * math.sin(t), max(0.0, h) - 20)))
        rows.append(row)
    for a, b in ((0, 1), (1, 2)):
        for k in range(segs):
            k1 = (k + 1) % segs
            bm.faces.new((rows[a][k], rows[a][k1], rows[b][k1], rows[b][k]))
    rid = link_mesh('e_ridges', bm, mm['ridge']); smooth(rid, 40); objs.append(rid)
    # rocks: 4 shared meshes, many linked duplicates (become GPU instances)
    protos = [rock_proto(f'e_rock_proto{k}', k, mm) for k in range(4)]
    n = 0
    for k in range(420):
        r = 18 + (random.random() ** 1.6) * 220
        t = random.random() * TAU
        x, y = r * math.cos(t), r * math.sin(t)
        if abs(x - 14) < 6 and y < -4:
            continue
        p = random.choice(protos)
        o = p.copy(); o.data = p.data; col().objects.link(o); o.name = f'e_rock{n}'; n += 1
        s = 0.25 + random.random() ** 3 * 2.2
        o.scale = (s, s * (0.7 + random.random() * 0.6), s)
        o.rotation_euler = (0, 0, random.random() * TAU)
        o.location = (x, y, -0.42 - s * 0.2 + (0 if r < 40 else 0.6 * noise.noise(Vector((x, y, 0)) * 0.004) * 6 / 6))
        objs.append(o)
    for p in protos:
        p.location = (0, 0, -50)
        objs.append(p)

    # service vehicle: crew-cab utility truck
    def truck(name, loc, yaw):
        parts = []
        g = empty(name, loc)
        body = box(name + '_cab', (2.0, 1.85, 1.0), (0.6, 0, 1.25), mm['vehicle'], bevel=0.12)
        hood = box(name + '_hood', (1.1, 1.85, 0.6), (2.05, 0, 1.0), mm['vehicle'], bevel=0.1)
        tray = box(name + '_tray', (2.3, 1.95, 0.5), (-1.6, 0, 1.0), mm['galv'], bevel=0.02)
        chas = box(name + '_chassis', (5.2, 1.6, 0.3), (0.0, 0, 0.6), mm['dark'])
        win = box(name + '_glass', (1.9, 1.87, 0.42), (0.65, 0, 1.52), mm['glass'], bevel=0.08)
        bar = box(name + '_lightbar', (0.2, 1.4, 0.06), (1.3, 0, 1.8), mm['orange'])
        parts += [body, hood, tray, chas, win, bar]
        for (x, y) in ((1.75, 0.82), (1.75, -0.82), (-1.5, 0.82), (-1.5, -0.82)):
            parts.append(cyl(name + f'_tyre{x}{y}', 0.42, -0.16, 0.16, (x, y, 0.42), 'y', 32, mm['tyre'], chamfer=0.06))
            parts.append(cyl(name + f'_rim{x}{y}', 0.22, -0.17, 0.17, (x, y, 0.42), 'y', 24, mm['galv']))
        for o in parts:
            parent_keep(o, g)
        g.rotation_euler = (0, 0, yaw)
        return [g] + parts
    objs += truck('e_truck', (9.5, -9.0, -0.42), math.radians(-28))
    # storage containers + generator set
    def container(name, loc, yaw, m, h=2.59, l=6.06):
        parts = [box(name, (l, 2.44, h), (0, 0, h / 2), m, bevel=0.03)]
        parts.append(corrugated(name + '_c', l - 0.2, h - 0.3, 'x', m=m, x0=-l / 2 + 0.1, y0=-1.24, z0=0.15, flip=-1))
        g = empty(name + '_g', loc)
        for o in parts:
            parent_keep(o, g)
        g.rotation_euler = (0, 0, yaw)
        return [g] + parts
    objs += container('e_store1', (-13.5, 4.5, -0.42), math.radians(90), mm['paint2'])
    objs += container('e_store2', (-13.5, 4.5, 2.17), math.radians(90), mm['paint3'])
    objs += container('e_genset', (16.0, 2.0, -0.42), 0.0, mm['paint'])
    objs.append(cyl('e_gen_stack', 0.12, 2.1, 3.2, (17.5, 2.6, -0.42), 'z', 16, mm['galv']))
    # light tower trailer
    objs.append(box('e_lt_base', (2.2, 1.2, 0.9), (-9.0, -8.0, 0.25), mm['paint3'], bevel=0.05))
    objs.append(cyl('e_lt_mast', 0.07, 0.7, 7.5, (-9.0, -8.0, 0), 'z', 12, mm['galv']))
    objs.append(box('e_lt_head', (1.6, 0.3, 0.5), (-9.0, -8.0, 7.6), mm['dark'], bevel=0.03))
    # site office (portable building on skids)
    objs.append(box('e_office', (7.2, 3.0, 2.8), (-2.0, 14.0, 1.0), mm['paint'], bevel=0.04))
    for k in range(3):
        objs.append(box(f'e_office_win{k}', (1.2, 0.04, 0.8), (-4.2 + k * 2.2, 12.49, 1.6), mm['glass']))
    # distant mine: headframe (lattice), processing shed, conveyor gantry, stockpile
    hf_x, hf_y = 320, 520
    legs = [(-6, -6), (6, -6), (6, 6), (-6, 6)]
    for i, (dx, dy) in enumerate(legs):
        a = Vector((hf_x + dx, hf_y + dy, 0)); b = Vector((hf_x + dx * 0.35, hf_y + dy * 0.35, 42))
        objs.append(cyl(f'e_hf_leg{i}', 0.6, 0, (b - a).length, a, (b - a).normalized(), 8, mm['paint2']))
    for z in range(6, 42, 8):
        s = 1 - z / 42 * 0.65
        objs.append(box(f'e_hf_brace{z}', (12 * s, 12 * s, 0.5), (hf_x, hf_y, z), mm['paint2']))
    objs.append(box('e_hf_head', (8, 10, 6), (hf_x, hf_y, 44), mm['paint2']))
    for k in range(2):
        objs.append(cyl(f'e_hf_sheave{k}', 3.2, -0.4, 0.4, (hf_x, hf_y - 2 + k * 4, 48), 'y', 24, mm['dark']))
    objs.append(box('e_shed', (60, 30, 22), (380, 470, 10), mm['paint'], bevel=0.3))
    objs.append(box('e_shed_roof', (62, 32, 2), (380, 470, 22), mm['paint2']))
    a = Vector((335, 505, 4)); b = Vector((440, 410, 34))
    cv = box('e_conveyor', (4, (b - a).length, 3), (0, 0, 0), mm['galv'])
    cv.rotation_euler = (math.atan2(b.z - a.z, math.hypot(b.x - a.x, b.y - a.y)), 0, math.atan2(b.y - a.y, b.x - a.x) - math.pi / 2)
    cv.location = (a + b) / 2; objs.append(cv)
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=70, radius2=6, depth=34, location=(480, 380, 12))
    sp = bpy.context.object; sp.name = 'e_stockpile'; setmat(sp, mm['ridge']); smooth(sp, 50); objs.append(sp)
    # power line to the site
    for k in range(8):
        x = 30 + k * 45; y = -20 - k * 30
        objs.append(cyl(f'e_pole{k}', 0.18, 0, 10, (x, y, -0.4), 'z', 8, mm['paint3']))
        objs.append(box(f'e_pole_x{k}', (2.4, 0.12, 0.12), (x, y, 9.4), mm['paint3']))
    return objs


reset(); mm = M()
fac = facility(mm)
export_glb(os.path.join(OUT, 'manufacturing-facility.glb'), [o for o in bpy.data.objects])
if RENDER:
    studio_render(os.path.join(OUT, 'preview_facility.png'), (6, -16, 7), (0, 0, 1.4), 32)

reset(); mm = M()
env = environment(mm)
export_glb(os.path.join(OUT, 'industrial-environment.glb'), [o for o in bpy.data.objects])
print('facility done')
