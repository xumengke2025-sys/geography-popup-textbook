"""Build the 18th-century brass rainwater dissolution & karst landform apparatus (`karst-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.72 Fig. 4.2
(`地表喀斯特地貌演变`, right page).
Features:
- Stepped antique walnut plinth (`166 x 98 x 13 mm`) with 18 mm curved-page sole
- Left optical glass rainwater reservoir (`KARST_CisternWater`), brass cage, spoked
  feed valve (`KARST_Valve`), copper siphon manifold & dissolution gauge (`KARST_Dial` / `KARST_DialPointer`)
- Overhead twin-column brass rain-dripper bar with 3 conical nozzles above brass specimen tray
- Six local-AO Cycles-baked limestone specimens (`KARST_Specimen_0..5` -> `KARST_Rock_0..5`)
  matching `karstSource` geometry (`溶沟`, `洼地`, `峰丛`, `峰林`, `孤峰`, `残丘`)
- Six clickable porcelain keys (`KARST_Key_0..5`) & seven riveted `STSONG.TTF` brass plaques
"""
import json
import math
import sys
from math import cos, exp, hypot, pi, sin, sqrt
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/karst-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
TRAY = SPEC['tray']

TRAY_CX = TRAY['centerX']
TRAY_CY_BL = -TRAY['centerZ']   # +0.003 in Blender
TRAY_Z_BL = TRAY['yBase']       # 0.019 m base floor
ROCK_W = TRAY['width']          # 0.072 m
ROCK_D = TRAY['depth']          # 0.042 m
H_SCALE = TRAY['heightScale']   # 0.00108 m/unit

# Exact port of PEAKS & karstSource from src/textbook-karst-model.ts
PEAKS = [
    [],
    [],
    [(0.20, 0.25, 23, 0.245, 1.3), (0.48, 0.22, 27, 0.25, 1.3), (0.76, 0.28, 22, 0.235, 1.3), (0.32, 0.65, 21, 0.26, 1.3), (0.68, 0.67, 24, 0.25, 1.3)],
    [(0.20, 0.25, 29, 0.13, 2.3), (0.59, 0.23, 32, 0.135, 2.3), (0.37, 0.69, 26, 0.12, 2.3), (0.79, 0.68, 28, 0.125, 2.3)],
    [(0.48, 0.42, 32, 0.185, 2.2), (0.81, 0.76, 6, 0.11, 1.5)],
    [(0.37, 0.43, 10, 0.205, 1.55), (0.75, 0.70, 5.5, 0.155, 1.55)],
]


def _clamp(n: float) -> float:
    return max(0.0, min(1.0, n))


def _smooth(a: float, z: float, n: float) -> float:
    t = _clamp((n - a) / (z - a))
    return t * t * (3.0 - 2.0 * t)


def karst_joint_u(lane: int, v: float) -> float:
    main = 0.52 + sin(v * 6.0 + 0.5) * 0.037 - v * 0.015
    if lane == 1:
        return main
    merge = _smooth(0.45, 0.90, v) if lane == 0 else _smooth(0.62, 0.98, v)
    branch = (0.14 + 0.16 * v + 0.04 * sin(v * 4.8)) if lane == 0 else (0.87 - 0.16 * v + 0.033 * sin(v * 5.3 + 1.2))
    return branch + (main - branch) * merge


def karst_joint_v(lane: int, u: float) -> float:
    return (0.24 + 0.11 * u + 0.035 * sin(u * 6.0 + 0.4)) if lane == 0 else (0.65 + 0.08 * sin(u * 4.8 + 1.6))


def joint_mask(u: float, v: float, width: float) -> float:
    mask = 0.0
    for lane in range(3):
        spread = width * (0.82 + 0.17 * sin(v * 7.0 + lane * 1.2))
        depth = (0.76, 1.0, 0.62)[lane] * (0.90 + 0.10 * cos(v * 5.0 + lane * 0.8))
        mask = max(mask, depth * exp(-(((u - karst_joint_u(lane, v)) / spread) ** 2)))
    for lane in range(2):
        start, end = (0.06, 0.67) if lane == 0 else (0.48, 0.97)
        edge = _smooth(start, start + 0.06, u) * (1.0 - _smooth(end - 0.06, end, u))
        mask = max(mask, edge * (0.37 if lane == 0 else 0.26) * exp(-(((v - karst_joint_v(lane, u)) / (width * 0.65)) ** 2)))
    return mask


def peak_field(sel: int, u: float, v: float) -> float:
    peak = 0.0
    for x, z, height, radius, power in PEAKS[sel]:
        a = (u - x) / radius
        b = (v - z) * 0.86 / radius
        skew_x = a + 0.14 * b + 0.14 * sin(2.9 * b + 11.0 * x)
        skew_z = b - 0.10 * a + 0.12 * sin(2.4 * a + 13.0 * z)
        distance = sqrt(skew_x * skew_x + skew_z * skew_z)
        if distance > 3.8:
            continue
        aspect = math.atan2(skew_z, skew_x)
        shoulder = min(1.0, distance * 1.8)
        facets = 0.095 * cos(aspect * 3.0 + 17.0 * x) + 0.087 * cos(aspect * 5.0 + 12.0 * z)
        hollow = max(0.0, cos(aspect * 9.0 + 0.7 * sin(aspect * 4.0) + 14.0 * x)) ** 4
        r_az = 1.0 + shoulder * (facets - 0.087 * hollow)
        profile = (power + 0.78) if sel in (3, 4) else (power + 0.22)
        peak = max(peak, height * exp(-((distance / r_az) ** profile)))
    return peak


def karst_initial_height(k: int, u: float, v: float) -> float:
    init_joint = joint_mask(u, v, 0.012)
    ripple = 0.33 * sin(u * 17.0 + v * 4.0) * sin(v * 11.0)
    if k == 0:
        run = u + 0.020 * sin(7.0 * v + 6.0 * u) + 0.008 * sin(22.0 * v - 6.0 * u)
        runnel = max(0.0, cos(79.0 * run + 1.06 * sin(17.0 * run))) ** 5
        persistence = 0.33 + 0.67 * (sin(v * 3.2 + 0.8 * u) ** 2)
        return 26.0 - v * 3.4 + ripple * 1.7 + 0.65 * sin(u * 9.0 + v * 3.0) - init_joint * 0.9 - 1.38 * runnel * persistence
    if k == 1:
        radius = hypot((u - 0.52) * 0.95, (v - 0.64) * 0.90)
        bowl = exp(-((radius / 0.255) ** 4))
        return 25.0 - v * 2.4 + ripple - 9.0 * bowl - 0.6 * init_joint
    peak = peak_field(k, u, v)
    base = (8.6 if k == 2 else 5.7 if k == 3 else 4.7 if k == 4 else 3.6) - 1.3 * v
    return base + peak + ripple * 0.45 - init_joint * (1.1 if k == 2 else 0.45)


def make_limestone_material(w: AntiqueWorkshop):
    """Layered pale grey-buff karst limestone with moss/soil crevices."""
    mat = w.surface('Karst limestone', 'cfc6b2', 0.0, 0.85)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    rock_diff = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_diff_2k.jpg', 26.0)
    strata_diff = w._box_tex(tree, 'excavated_soil_wall/excavated_soil_wall_diff_2k.jpg', 20.0)
    moss_diff = w._box_tex(tree, 'brown_mud_03/brown_mud_03_diff_2k.jpg', 24.0)
    norm_tex = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_nor_gl_2k.jpg', 26.0, non_color=True)
    rough_tex = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_rough_2k.jpg', 26.0, non_color=True)

    # Height + crevice AO tinting
    ao = nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 16
    ao.only_local = True
    ao.inputs['Distance'].default_value = 0.008

    c_blend = nodes.new('ShaderNodeMix')
    c_blend.data_type = 'RGBA'
    c_blend.inputs[0].default_value = 0.42
    links.new(rock_diff.outputs['Color'], c_blend.inputs[6])
    links.new(strata_diff.outputs['Color'], c_blend.inputs[7])

    lime_tint = nodes.new('ShaderNodeMix')
    lime_tint.data_type = 'RGBA'
    lime_tint.blend_type = 'MULTIPLY'
    lime_tint.inputs[0].default_value = 0.58
    lime_tint.inputs[7].default_value = (*linear_rgb('dcd4be'), 1.0)
    links.new(c_blend.outputs[2], lime_tint.inputs[6])

    crevice_moss = nodes.new('ShaderNodeMix')
    crevice_moss.data_type = 'RGBA'
    crevice_moss.blend_type = 'MULTIPLY'
    crevice_moss.inputs[0].default_value = 0.72
    crevice_moss.inputs[7].default_value = (*linear_rgb('747e56'), 1.0)
    links.new(moss_diff.outputs['Color'], crevice_moss.inputs[6])

    ao_ramp = nodes.new('ShaderNodeMapRange')
    ao_ramp.inputs['From Min'].default_value = 0.35
    ao_ramp.inputs['From Max'].default_value = 0.85
    links.new(ao.outputs['AO'], ao_ramp.inputs['Value'])

    final_col = nodes.new('ShaderNodeMix')
    final_col.data_type = 'RGBA'
    links.new(ao_ramp.outputs['Result'], final_col.inputs[0])
    links.new(crevice_moss.outputs[2], final_col.inputs[6])
    links.new(lime_tint.outputs[2], final_col.inputs[7])
    links.new(final_col.outputs[2], bsdf.inputs['Base Color'])

    r_map = nodes.new('ShaderNodeMapRange')
    r_map.inputs['To Min'].default_value = 0.68
    r_map.inputs['To Max'].default_value = 0.94
    links.new(rough_tex.outputs['Color'], r_map.inputs['Value'])
    links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.38
    bump.inputs['Distance'].default_value = 0.0007
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm_tex.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_cistern_valve_and_dial(w: AntiqueWorkshop, glass_mat, water_mat):
    """Left glass rainwater reservoir, spoked shutoff valve, copper feed tube & dissolution dial."""
    cx, cy = -0.056, 0.006
    # Brass base ring + 3 cage stanchions + domed cap around glass reservoir (`z = 0.013..0.062`)
    base_col = w.cylinder('CisternFoot', (cx, cy, PLINTH_H + 0.0022), 0.0145, 0.0044, w.brass, w.root, sides=32)
    cap_ring = w.cylinder('CisternCap', (cx, cy, 0.0595), 0.0142, 0.0036, w.brass_bright, w.root, sides=32)
    cap_dome = w.cylinder('CisternDome', (cx, cy, 0.0628), 0.0080, 0.0034, w.brass, w.root, sides=24)
    w.tag_atlas(base_col, 'static_metal')
    w.tag_atlas(cap_ring, 'static_metal')
    w.tag_atlas(cap_dome, 'static_metal')

    for bi in range(3):
        a = bi * (2.0 * pi / 3.0) + 0.35
        rx, ry = cx + 0.0136 * cos(a), cy + 0.0136 * sin(a)
        rod = w.cylinder(f'CisternRod_{bi}', (rx, ry, 0.0375), 0.0009, 0.044, w.brass_bright, w.root, sides=14)
        w.tag_atlas(rod, 'static_metal')

    # Thin-walled glass barrel (`bakeAtlas = None`) + inner translucent water column (`KARST_CisternWater`)
    c_glass = w.revolved_annulus('KARST_CisternGlass', [
        (0.0114, 0.0170), (0.0124, 0.0170), (0.0124, 0.0582), (0.0114, 0.0582)
    ], glass_mat, w.root, segs=36, atlas=None)
    c_glass['bakeAtlas'] = None
    c_glass.location = (cx, cy, 0.0)

    c_wat_piv = w.pivot('KARST_CisternWater', (cx, cy, 0.0175), w.root)
    c_wat = w.cylinder('CisternWaterMesh', (0, 0, 0.0185), 0.0110, 0.0370, water_mat, c_wat_piv, sides=32)
    c_wat['bakeAtlas'] = None

    # Copper arched siphon feed tube from cistern top into overhead manifold
    pts = [
        (cx, cy, 0.064),
        (-0.046, cy, 0.072),
        (-0.025, cy - 0.001, 0.072),
        (-0.009, TRAY_CY_BL, 0.067),
    ]
    for i in range(len(pts) - 1):
        ax, ay, az = pts[i]
        bx, by_p, bz = pts[i + 1]
        from mathutils import Vector
        v = Vector((bx - ax, by_p - ay, bz - az))
        seg = w.cylinder(f'FeedPipe_{i}', ((ax + bx) * 0.5, (ay + by_p) * 0.5, (az + bz) * 0.5),
                         0.0014, v.length + 0.001, w.copper, w.root, sides=16)
        seg.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
        w.tag_atlas(seg, 'static_metal')

    # Spoked shutoff valve (`KARST_Valve` EMPTY pivot on feed riser at `(-0.036, -0.002, 0.054)`)
    v_x, v_y, v_z = -0.035, 0.002, 0.054
    v_post = w.cylinder('ValveHousing', (v_x, v_y + 0.004, 0.035), 0.0024, 0.042, w.brass, w.root, sides=18)
    w.tag_atlas(v_post, 'static_metal')
    valve = w.pivot('KARST_Valve', (v_x, v_y - 0.004, v_z), w.root)
    v_rim = w.revolved_annulus('ValveWheelRim', [
        (0.0072, -0.0011), (0.0094, -0.0011), (0.0094, 0.0011), (0.0072, 0.0011)
    ], w.brass_bright, valve, segs=32, atlas='dynamic_brass')
    v_rim.rotation_euler = (pi * 0.5, 0.0, 0.0)
    v_hub = w.cylinder('ValveHub', (0, 0, 0), 0.0024, 0.0032, w.brass, valve, axis='Y', sides=18)
    w.tag_atlas(v_hub, 'dynamic_brass')
    for si in range(4):
        a = si * pi * 0.5
        sp = w.cylinder(f'ValveSpoke_{si}', (0.0040 * cos(a), 0, 0.0040 * sin(a)), 0.00065, 0.0076, w.brass, valve, sides=10)
        sp.rotation_euler = (0.0, pi * 0.5 - a, 0.0)
        w.tag_atlas(sp, 'dynamic_brass')

    # Front dissolution gauge dial (`KARST_Dial` + `KARST_DialPointer`)
    dx, dy_bl, dz = -0.056, -0.0245, 0.027
    dial = w.pivot('KARST_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0080
    w.revolved_annulus('KarstDialBezel', [
        (0.0003, -0.0022), (r_d * 1.12, -0.0022), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0018), (r_d * 0.93, 0.0018), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('KarstDialFace', (0, 0, 0.0005), r_d * 0.93, 0.0007, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('KarstDialPed', (0, -0.009, -0.001), 0.0014, 0.013, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'KarstTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.00092),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('KARST_DialPointer', (0, 0, 0.0013), dial)
    needle = w.block('KarstNeedle', (0, r_d * 0.28, 0.00012), (0.00052, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    pin = w.cylinder('KarstPin', (0, 0, 0.00018), r_d * 0.15, 0.00075, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_tray_and_overhead_dripper(w: AntiqueWorkshop):
    """Brass-rimmed specimen basin & overhead rain-distributor bar with 3 conical nozzles."""
    # Recessed walnut cradle & brass surround around rock specimen (`76 x 46 mm`)
    tr_base = w.block('TrayBedWalnut', (TRAY_CX, TRAY_CY_BL, 0.0155), (ROCK_W + 0.006, ROCK_D + 0.006, 0.0065), w.wood, w.root)
    tr_floor = w.block('TrayBedBrass', (TRAY_CX, TRAY_CY_BL, TRAY_Z_BL - 0.0004), (ROCK_W + 0.002, ROCK_D + 0.002, 0.0008), w.brass, w.root)
    w.tag_atlas(tr_base, 'static_wood')
    w.tag_atlas(tr_floor, 'static_metal')

    # Low brass frame rails retaining base of limestone specimen + front drainage spout lip
    half_x, half_y = ROCK_W * 0.5 + 0.0014, ROCK_D * 0.5 + 0.0014
    for tag, ry in [('Front', TRAY_CY_BL - half_y), ('Back', TRAY_CY_BL + half_y)]:
        rail = w.block(f'TrayRail_{tag}', (TRAY_CX, ry, TRAY_Z_BL + 0.0012), (ROCK_W + 0.005, 0.0022, 0.0032), w.brass, w.root)
        w.tag_atlas(rail, 'static_metal')
    for tag, rx in [('Left', TRAY_CX - half_x), ('Right', TRAY_CX + half_x)]:
        rail = w.block(f'TraySide_{tag}', (rx, TRAY_CY_BL, TRAY_Z_BL + 0.0012), (0.0022, ROCK_D + 0.004, 0.0032), w.brass, w.root)
        w.tag_atlas(rail, 'static_metal')

    # Twin turned brass laboratory columns (`z = 0.013 .. 0.068`) & knurled clamps
    for side, sx in [('L', TRAY_CX - ROCK_W * 0.5 - 0.0055), ('R', TRAY_CX + ROCK_W * 0.5 + 0.0055)]:
        foot = w.cylinder(f'DripColFoot_{side}', (sx, TRAY_CY_BL, PLINTH_H + 0.0020), 0.0042, 0.0040, w.brass, w.root, sides=20)
        col = w.cylinder(f'DripCol_{side}', (sx, TRAY_CY_BL, 0.0415), 0.0020, 0.054, w.brass_bright, w.root, sides=20)
        collar = w.cylinder(f'DripCollar_{side}', (sx, TRAY_CY_BL, 0.0670), 0.0034, 0.0048, w.brass, w.root, sides=20)
        fin = w.cylinder(f'DripFinial_{side}', (sx, TRAY_CY_BL, 0.0706), 0.0020, 0.0034, w.brass_bright, w.root, sides=16)
        w.knurled_thumbscrew(f'DripThumb_{side}', (sx + (-0.0045 if side == 'L' else 0.0045), TRAY_CY_BL, 0.0670),
                             axis='X', radius=0.0028, thickness=0.0016, parent=w.root, atlas='static_metal')
        for o in (foot, col, collar, fin):
            w.tag_atlas(o, 'static_metal')

    # Overhead rain-distributor manifold bar (`z = 0.067`) + 3 downward conical drip nozzles
    bar = w.cylinder('DripManifoldBar', (TRAY_CX, TRAY_CY_BL, 0.0670), 0.0024, ROCK_W + 0.011, w.brass, w.root, axis='X', sides=20)
    w.tag_atlas(bar, 'static_metal')
    for ni, u_noz in enumerate((0.22, 0.52, 0.80)):
        nx = TRAY_CX + (u_noz - 0.5) * ROCK_W
        stem = w.cylinder(f'DripNozzleStem_{ni}', (nx, TRAY_CY_BL, 0.0642), 0.0018, 0.0036, w.brass_bright, w.root, sides=16)
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.0005, radius2=0.0015, depth=0.0022, location=(nx, TRAY_CY_BL, 0.0618))
        tip = bpy.context.object
        w.part(tip, f'DripNozzleTip_{ni}', w.brass, w.root)
        w.tag_atlas(stem, 'static_metal')
        w.tag_atlas(tip, 'static_metal')


def build_six_karst_specimens(w: AntiqueWorkshop, lime_mat):
    """Build 6 local-AO sculpted Cycles-baked limestone blocks matching `karstSource`."""
    nx, ny = 48, 32
    for k in range(6):
        sp = w.pivot(f'KARST_Specimen_{k}', (TRAY_CX, TRAY_CY_BL, TRAY_Z_BL), w.root)
        bm = bmesh.new()
        top_grid = [[None] * (ny + 1) for _ in range(nx + 1)]
        bot_grid = [[None] * (ny + 1) for _ in range(nx + 1)]

        for ix in range(nx + 1):
            u = ix / nx
            x = (u - 0.5) * ROCK_W
            for iy in range(ny + 1):
                v = iy / ny
                y_bl = (0.5 - v) * ROCK_D  # v=0 rear (+Y_bl), v=1 front (-Y_bl)
                h = max(1.8, karst_initial_height(k, u, v)) * H_SCALE
                top_grid[ix][iy] = bm.verts.new((x, y_bl, h))
                if ix in (0, nx) or iy in (0, ny):
                    bot_grid[ix][iy] = bm.verts.new((x, y_bl, 0.0))

        # Top sculpted surface faces (smooth organically while keeping vertical cutaway sides crisp)
        for ix in range(nx):
            for iy in range(ny):
                f = bm.faces.new((top_grid[ix][iy], top_grid[ix + 1][iy], top_grid[ix + 1][iy + 1], top_grid[ix][iy + 1]))
                f.smooth = True

        # 4 cutaway side walls down to z = 0
        for ix in range(nx):
            bm.faces.new((top_grid[ix][0], bot_grid[ix][0], bot_grid[ix + 1][0], top_grid[ix + 1][0]))
            bm.faces.new((top_grid[ix][ny], top_grid[ix + 1][ny], bot_grid[ix + 1][ny], bot_grid[ix][ny]))
        for iy in range(ny):
            bm.faces.new((top_grid[0][iy], top_grid[0][iy + 1], bot_grid[0][iy + 1], bot_grid[0][iy]))
            bm.faces.new((top_grid[nx][iy], bot_grid[nx][iy], bot_grid[nx][iy + 1], top_grid[nx][iy + 1]))

        # Bottom flat cap perimeter loop
        perim = (
            [bot_grid[ix][0] for ix in range(nx)]
            + [bot_grid[nx][iy] for iy in range(ny)]
            + [bot_grid[ix][ny] for ix in range(nx, 0, -1)]
            + [bot_grid[0][iy] for iy in range(ny, 0, -1)]
        )
        bm.faces.new(perim)

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f'KARST_RockMesh_{k}')
        bm.to_mesh(me)
        bm.free()
        me.update()

        rock = bpy.data.objects.new(f'KARST_Rock_{k}', me)
        w.scene.collection.objects.link(rock)
        w.part(rock, f'KARST_Rock_{k}', lime_mat, sp)
        w.tag_atlas(rock, 'nature')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Build 6 porcelain stage keys & 7 riveted serif brass plaques."""
    labels = ['溶沟', '洼地', '峰丛', '峰林', '孤峰', '残丘']
    xs = [-0.022, -0.004, 0.014, 0.032, 0.050, 0.068]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0375, PLINTH_H + 0.0010), (0.0115, 0.0090, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'KARST_Key_{i}', (kx, -0.0375, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0020, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0090, 0.0070, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0482, 0.0076), 0.0172, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'KARST_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '喀斯特溶蚀仪', (-0.055, -0.0482, 0.0078), 0.042, 0.0082,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='KARST_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('KarstInstrument')
    w.root.name = 'KarstInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)

    glass_mat = bpy.data.materials.new('Karst cistern glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#dff0ef'
    glass_mat['glassOpacity'] = 0.06

    water_mat = bpy.data.materials.new('Karst cistern water')
    water_mat.use_nodes = True
    water_mat['museumFinish'] = 'enamel'

    lime_mat = make_limestone_material(w)

    build_cistern_valve_and_dial(w, glass_mat, water_mat)
    build_tray_and_overhead_dripper(w)
    build_six_karst_specimens(w, lime_mat)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/karst-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 640, 'ao': 'static'},
            'dynamic_brass': {'res': 640, 'ao': 'local'},
            'nature': {'res': 1408, 'ao': 'local'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('KARST MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
