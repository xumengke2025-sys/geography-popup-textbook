"""Build the 18th-century brass atmospheric sounding tower & temperature-curve apparatus (`atmosphere-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.36 Fig. 2.5
(`大气的垂直分层`, right page).
Features:
- Stepped antique walnut plinth (`160 x 94 x 13 mm`) with 18 mm curved-page sole
- Left twin-column brass lead-screw gantry, gear bridge & handwheel (`ATMOS_Handwheel`)
- Center optical-glass 3-layer atmospheric column (`对流层`, `平流层`, `高层大气`)
  with sculpted foothill terrain, tier boundary hairlines & interior brass motifs
- Ascending brass radiosonde balloon & horizontal hairline carriage (`ATMOS_ProbeCarriage`)
- Right patinated slate framed in brass bearing raised copper qualitative temperature profile
  (`TEMPERATURE_KNOTS`) & movable ruby indicator bead (`ATMOS_TempBead`)
- Miniature temperature readout gauge (`ATMOS_TempDial` / `ATMOS_TempPointer`)
- Three clickable porcelain keys (`ATMOS_Key_0..2`) & four riveted `STSONG.TTF` brass plaques
"""
import json
import math
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/atmosphere-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
COL = SPEC['column']

# Blender coords matching glTF coords
Z_MIN = COL['yMin']        # 0.022
Z_MAX = COL['yMax']        # 0.092
TX_MIN = COL['tempXMin']   # 0.014
TX_MAX = COL['tempXMax']   # 0.056
TY_BL = -COL['tempZ']      # +0.0055 in Blender

TEMPERATURE_KNOTS = [(0.0, 0.82), (0.24, 0.20), (0.30, 0.20), (0.56, 0.69), (0.76, 0.08), (1.0, 0.91)]


def _smooth(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def temp_curve_u(phase: float) -> float:
    t = max(0.0, min(1.0, phase))
    for i in range(1, len(TEMPERATURE_KNOTS)):
        a = TEMPERATURE_KNOTS[i - 1]
        z = TEMPERATURE_KNOTS[i]
        if t == z[0]:
            return z[1]
        if t <= z[0]:
            return a[1] + (z[1] - a[1]) * _smooth((t - a[0]) / (z[0] - a[0]))
    return TEMPERATURE_KNOTS[-1][1]


def make_mountain_material(w: AntiqueWorkshop):
    mat = w.surface('Atmosphere foothills', '7c8266', 0.0, 0.84)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    diff = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_diff_2k.jpg', 26.0)
    norm = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_nor_gl_2k.jpg', 26.0, non_color=True)
    rough = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_rough_2k.jpg', 26.0, non_color=True)

    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.66
    tint.inputs[7].default_value = (*linear_rgb('8fa078'), 1.0)
    links.new(diff.outputs['Color'], tint.inputs[6])
    links.new(tint.outputs[2], bsdf.inputs['Base Color'])

    rmap = nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.65
    rmap.inputs['To Max'].default_value = 0.92
    links.new(rough.outputs['Color'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.30
    bump.inputs['Distance'].default_value = 0.0005
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_gantry_column_and_glass(w: AntiqueWorkshop, rock_mat):
    """Left leadscrew gantry, handwheel, optical glass 3-tier tower & radiosonde carriage."""
    # Twin left vertical rods (`x = -0.051`, `y_bl = -0.003` & `+0.014`, `z = 0.013..0.098`)
    g_x = -0.052
    g_y = 0.0055
    g_foot = w.cylinder('GantryBase', (g_x, g_y, PLINTH_H + 0.0022), 0.0115, 0.0044, w.cast_iron, w.root, sides=24)
    lead = w.cylinder('GantryLeadscrew', (g_x, g_y + 0.0055, 0.056), 0.0014, 0.082, w.brass, w.root, sides=18)
    guide = w.cylinder('GantryGuideRod', (g_x, g_y - 0.0055, 0.056), 0.0011, 0.082, w.steel, w.root, sides=16)
    cap = w.block('GantryTopBridge', (g_x, g_y, 0.0975), (0.010, 0.018, 0.0032), w.brass_bright, w.root)
    for o in (g_foot, lead, guide, cap):
        w.tag_atlas(o, 'static_metal')

    # Handwheel drive at base of gantry (`ATMOS_Handwheel` at `(-0.062, 0.0055, 0.025)`)
    hw_piv = w.pivot('ATMOS_Handwheel', (-0.063, g_y, 0.025), w.root)
    hw_axle = w.cylinder('HandwheelAxle', (0.0055, 0, 0), 0.0014, 0.012, w.steel, hw_piv, axis='X', sides=16)
    hw_hub = w.cylinder('HandwheelHub', (0, 0, 0), 0.0028, 0.0036, w.brass_bright, hw_piv, axis='X', sides=20)
    w.tag_atlas(hw_axle, 'dynamic_brass')
    w.tag_atlas(hw_hub, 'dynamic_brass')
    rim = w.revolved_annulus('HandwheelRim', [
        (0.0085, -0.0013), (0.0108, -0.0013), (0.0108, 0.0013), (0.0085, 0.0013),
    ], w.brass, hw_piv, segs=36, atlas='dynamic_brass')
    rim.rotation_euler = (0.0, pi * 0.5, 0.0)
    for si in range(3):
        a = si * 2.0 * pi / 3.0
        sp = w.cylinder(f'HandwheelSpoke_{si}', (0, 0.0044 * cos(a), 0.0044 * sin(a)), 0.00075, 0.0090, w.brass, hw_piv, sides=10)
        sp.rotation_euler = (0.5 * pi - a, 0, 0)
        w.tag_atlas(sp, 'dynamic_brass')
    w.turned_gourd_handle('HandwheelGrip', (-0.001, 0, -0.0096), (-0.0105, 0, -0.0096),
                          0.0022, w.wood, w.brass_bright, hw_piv, 'dynamic_brass')

    # Optical glass 3-tier tower (`x = -0.041 .. -0.003`, width 0.038 m; `y_bl = -0.012 .. +0.018`; `z = 0.018 .. 0.096`)
    tx0, tx1 = -0.041, -0.003
    ty0, ty1 = -0.0115, 0.0175
    tz0, tz1 = 0.0185, 0.0955
    tcx, tcy = 0.5 * (tx0 + tx1), 0.5 * (ty0 + ty1)
    tw, td, th = tx1 - tx0, ty1 - ty0, tz1 - tz0
    tcz = 0.5 * (tz0 + tz1)

    # Tower walnut/brass footing + sculpted miniature green foothills inside bottom
    col_bed = w.block('TowerPlinthDeck', (tcx, tcy, 0.0160), (tw + 0.004, td + 0.004, 0.0055), w.wood, w.root)
    w.tag_atlas(col_bed, 'static_wood')
    bm_f = bmesh.new()
    nx_f, ny_f = 22, 16
    fg = [[None] * (ny_f + 1) for _ in range(nx_f + 1)]
    for ix in range(nx_f + 1):
        u = ix / nx_f
        for iy in range(ny_f + 1):
            v = iy / ny_f
            x = tx0 + 0.002 + u * (tw - 0.004)
            y_b = ty0 + 0.002 + v * (td - 0.004)
            peak = 0.0055 * math.exp(-((u - 0.55) / 0.25) ** 2 - ((v - 0.5) / 0.35) ** 2)
            ridge = 0.0025 * math.exp(-((u - 0.24) / 0.16) ** 2 - ((v - 0.45) / 0.30) ** 2)
            fg[ix][iy] = bm_f.verts.new((x, y_b, tz0 + 0.0012 + peak + ridge))
    for ix in range(nx_f):
        for iy in range(ny_f):
            f = bm_f.faces.new((fg[ix][iy], fg[ix + 1][iy], fg[ix + 1][iy + 1], fg[ix][iy + 1]))
            f.smooth = True
    bmesh.ops.recalc_face_normals(bm_f, faces=bm_f.faces)
    me_f = bpy.data.meshes.new('FoothillsMesh')
    bm_f.to_mesh(me_f)
    bm_f.free()
    f_obj = bpy.data.objects.new('AtmosphericFoothills', me_f)
    w.scene.collection.objects.link(f_obj)
    w.part(f_obj, 'AtmosphericFoothills', rock_mat, w.root)
    w.tag_atlas(f_obj, 'nature')

    # Brass stanchions & top crown frame
    for px in (tx0, tx1):
        for py in (ty0, ty1):
            st = w.cylinder(f'TowerPost_{px:.3f}_{py:.3f}', (px, py, tcz), 0.0014, th, w.brass_bright, w.root, sides=16)
            fin = w.cylinder(f'TowerFin_{px:.3f}_{py:.3f}', (px, py, tz1 + 0.0022), 0.0019, 0.0026, w.brass, w.root, sides=14)
            w.tag_atlas(st, 'static_metal')
            w.tag_atlas(fin, 'static_metal')

    for tag, rz in [('Bot', tz0), ('Top', tz1)]:
        for ys_tag, ry in [('F', ty0), ('B', ty1)]:
            b = w.block(f'TowerRailX_{tag}_{ys_tag}', (tcx, ry, rz), (tw + 0.002, 0.0022, 0.0022), w.brass, w.root)
            w.tag_atlas(b, 'static_metal')
        for xs_tag, rx in [('L', tx0), ('R', tx1)]:
            b = w.block(f'TowerRailY_{tag}_{xs_tag}', (rx, tcy, rz), (0.0022, td + 0.002, 0.0022), w.brass, w.root)
            w.tag_atlas(b, 'static_metal')

    # Subtle tier divider brass wires across tower (`24%` and `56%` of `[Z_MIN, Z_MAX]`)
    for li, frac in enumerate((0.24, 0.56)):
        lz = Z_MIN + frac * (Z_MAX - Z_MIN)
        for ys_tag, ry in [('F', ty0), ('B', ty1)]:
            wire = w.block(f'TierWire_{li}_{ys_tag}', (tcx, ry, lz), (tw, 0.0009, 0.0009), w.brass_bright, w.root)
            w.tag_atlas(wire, 'static_metal')

    # Subtle iconic interior motifs (`cloud tufts` in troposphere, `jet arrow + glider` in stratosphere, `aurora wave` in upper)
    # Cloud tufts (`z = 0.029..0.033`)
    for ci, (cx_c, cy_c, cz_c, cr) in enumerate([(-0.025, tcy + 0.003, 0.030, 0.0032), (-0.017, tcy + 0.003, 0.032, 0.0026)]):
        bm_c = bmesh.new()
        bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=cr)
        me_c = bpy.data.meshes.new(f'CloudPuff_{ci}')
        bm_c.to_mesh(me_c)
        bm_c.free()
        for p in me_c.polygons:
            p.use_smooth = True
        co = bpy.data.objects.new(f'CloudPuff_{ci}', me_c)
        co.location = (cx_c, cy_c, cz_c)
        w.scene.collection.objects.link(co)
        w.part(co, f'CloudPuff_{ci}', w.ivory_enamel, w.root)
        w.tag_atlas(co, 'static_metal')
    # Stratospheric horizontal jetstream ring + tiny brass aircraft glider (`z = 0.050`)
    jet = w.block('JetStreamBar', (tcx + 0.004, tcy + 0.003, 0.050), (0.022, 0.0012, 0.0009), w.brass_bright, w.root)
    wing = w.block('StratoGliderWing', (tcx - 0.004, tcy - 0.001, 0.052), (0.0045, 0.011, 0.0006), w.ivory_enamel, w.root)
    fuse = w.cylinder('StratoGliderFuse', (tcx - 0.004, tcy - 0.001, 0.052), 0.0009, 0.0075, w.brass, w.root, axis='X', sides=12)
    w.tag_atlas(jet, 'static_metal')
    w.tag_atlas(wing, 'static_metal')
    w.tag_atlas(fuse, 'static_metal')
    # Upper-atmosphere wavy teal/gold aurora ribbon (`z = 0.076..0.083`)
    n_au = 16
    au_bm = bmesh.new()
    for i in range(n_au):
        u0, u1 = i / n_au, (i + 1) / n_au
        x0, x1 = tx0 + 0.005 + u0 * (tw - 0.010), tx0 + 0.005 + u1 * (tw - 0.010)
        z0 = 0.079 + 0.0032 * sin(u0 * pi * 2.5)
        z1 = 0.079 + 0.0032 * sin(u1 * pi * 2.5)
        v0 = au_bm.verts.new((x0, tcy + 0.004, z0 - 0.0022))
        v1 = au_bm.verts.new((x1, tcy + 0.004, z1 - 0.0022))
        v2 = au_bm.verts.new((x1, tcy + 0.004, z1 + 0.0022))
        v3 = au_bm.verts.new((x0, tcy + 0.004, z0 + 0.0022))
        au_bm.faces.new((v0, v1, v2, v3))
    me_au = bpy.data.meshes.new('AuroraRibbon_me')
    au_bm.to_mesh(me_au)
    au_bm.free()
    au = bpy.data.objects.new('AuroraRibbon', me_au)
    w.scene.collection.objects.link(au)
    w.part(au, 'AuroraRibbon', w.teal_enamel, w.root)
    w.tag_atlas(au, 'static_metal')

    # Optical glass column enclosure (`bakeAtlas = None`)
    glass_mat = bpy.data.materials.new('Atmos tower glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#e6f0f2'
    glass_mat['glassOpacity'] = 0.042
    w.block('ATMOS_GlassFront', (tcx, ty0, tcz), (tw - 0.002, 0.0007, th - 0.002), glass_mat, w.root)
    w.block('ATMOS_GlassBack', (tcx, ty1, tcz), (tw - 0.002, 0.0007, th - 0.002), glass_mat, w.root)
    w.block('ATMOS_GlassLeft', (tx0, tcy, tcz), (0.0007, td - 0.002, th - 0.002), glass_mat, w.root)
    w.block('ATMOS_GlassRight', (tx1, tcy, tcz), (0.0007, td - 0.002, th - 0.002), glass_mat, w.root)

    # Ascending brass sounding balloon & hairline carriage (`ATMOS_ProbeCarriage` EMPTY pivot at `(tcx, tcy, Z_MIN)`)
    car = w.pivot('ATMOS_ProbeCarriage', (tcx, tcy, Z_MIN), w.root)
    # Guide arm wrapping back to left gantry leadscrew (`local x = g_x - tcx`)
    arm = w.block('ProbeGantryArm', (0.5 * (g_x - tcx), 0, 0), (tcx - g_x, 0.0024, 0.0022), w.brass, car)
    slv = w.cylinder('ProbeLeadSleeve', (g_x - tcx, 0.0055, 0), 0.0026, 0.0068, w.brass_bright, car, sides=18)
    # Miniature ivory-brass sounding balloon + brass gondola instrument inside glass column
    bm_b = bmesh.new()
    bmesh.ops.create_uvsphere(bm_b, u_segments=20, v_segments=14, radius=0.0046)
    me_b = bpy.data.meshes.new('SoundingBalloonMesh')
    bm_b.to_mesh(me_b)
    bm_b.free()
    for p in me_b.polygons:
        p.use_smooth = True
    bal = bpy.data.objects.new('ATMOS_Balloon', me_b)
    w.scene.collection.objects.link(bal)
    w.part(bal, 'ATMOS_Balloon', w.ivory_enamel, car)
    band = w.revolved_annulus('BalloonBrassBelt', [
        (0.0044, -0.0007), (0.0049, -0.0007), (0.0049, 0.0007), (0.0044, 0.0007)
    ], w.brass_bright, car, segs=24, atlas='dynamic_brass')
    gondola = w.cylinder('BalloonGondola', (0, 0, -0.0062), 0.0014, 0.0026, w.brass, car, sides=14)
    # Horizontal brass reading bar synchronized with carriage across right temperature slate (zero glass penetration)
    hairline = w.block('ProbeReadingBar', (0.057, 0.0015, 0), (0.058, 0.0011, 0.0011), w.brass_bright, car)
    slate_runner = w.cylinder('ProbeSlateRunner', (0.028, 0.0020, 0), 0.0022, 0.0054, w.brass, car, sides=16)
    for o in (arm, slv, bal, band, gondola, hairline, slate_runner):
        w.tag_atlas(o, 'dynamic_brass')


def build_temperature_slate_and_dial(w: AntiqueWorkshop):
    """Right brass-framed patinated slate with raised copper temp profile curve, bead & gauge."""
    sx0, sx1 = 0.006, 0.064
    scx = 0.5 * (sx0 + sx1)
    sw = sx1 - sx0
    sy = TY_BL + 0.0028
    sz0, sz1 = 0.0175, 0.0955
    scz = 0.5 * (sz0 + sz1)
    sh = sz1 - sz0

    # Patinated dark engraved bronze backing plate + mitered brass frame
    slate = w.block('TempSlateBoard', (scx, sy, scz), (sw, 0.0032, sh), w.engraving, w.root)
    w.tag_atlas(slate, 'static_metal')
    for rx in (sx0, sx1):
        rail = w.cylinder(f'SlatePost_{rx:.3f}', (rx, sy - 0.0008, scz), 0.0016, sh, w.brass, w.root, sides=16)
        w.tag_atlas(rail, 'static_metal')
    for tag, rz in [('Bot', sz0), ('Top', sz1)]:
        bar = w.block(f'SlateBar_{tag}', (scx, sy - 0.0008, rz), (sw + 0.004, 0.0034, 0.0024), w.brass_bright, w.root)
        w.tag_atlas(bar, 'static_metal')

    # Two horizontal brass dotted/solid layer divider rules across the slate
    for li, frac in enumerate((0.24, 0.56)):
        lz = Z_MIN + frac * (Z_MAX - Z_MIN)
        rule = w.block(f'SlateRule_{li}', (scx, sy - 0.0018, lz), (sw - 0.004, 0.0006, 0.0006), w.brass, w.root)
        w.tag_atlas(rule, 'static_metal')

    # 3D raised copper qualitative temperature profile curve (`phase 0 -> 1`)
    n_pts = 56
    curve_y = sy - 0.0022
    from mathutils import Vector
    pts = [
        Vector((TX_MIN + temp_curve_u(i / n_pts) * (TX_MAX - TX_MIN), curve_y, Z_MIN + (i / n_pts) * (Z_MAX - Z_MIN)))
        for i in range(n_pts + 1)
    ]
    for i in range(n_pts):
        v = pts[i + 1] - pts[i]
        mid = (pts[i] + pts[i + 1]) * 0.5
        seg = w.cylinder(f'TempCurveSeg_{i}', mid, 0.00105, v.length + 0.0006, w.copper, w.root, sides=12)
        seg.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
        w.tag_atlas(seg, 'static_metal')

    # Movable ruby-enamel & brass temperature reading bead (`ATMOS_TempBead` EMPTY pivot at `(TX_MIN, TY_BL, Z_MIN)`)
    bead_piv = w.pivot('ATMOS_TempBead', (TX_MIN, TY_BL, Z_MIN), w.root)
    bm_p = bmesh.new()
    bmesh.ops.create_uvsphere(bm_p, u_segments=16, v_segments=12, radius=0.0025)
    me_p = bpy.data.meshes.new('TempBeadMesh')
    bm_p.to_mesh(me_p)
    bm_p.free()
    for p in me_p.polygons:
        p.use_smooth = True
    bead = bpy.data.objects.new('ATMOS_TempBeadMesh', me_p)
    w.scene.collection.objects.link(bead)
    w.part(bead, 'ATMOS_TempBeadMesh', w.ruby_enamel, bead_piv)
    col = w.revolved_annulus('TempBeadRing', [
        (0.0021, -0.0007), (0.0028, -0.0007), (0.0028, 0.0007), (0.0021, 0.0007)
    ], w.brass_bright, bead_piv, segs=20, atlas='dynamic_brass')
    w.tag_atlas(bead, 'dynamic_brass')
    _ = col

    # Front-right tilted miniature thermometer readout gauge (`ATMOS_TempDial` + `ATMOS_TempPointer`)
    dx, dy_bl, dz = 0.056, -0.0225, 0.0275
    dial = w.pivot('ATMOS_TempDial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0076
    w.revolved_annulus('AtmosDialBezel', [
        (0.0003, -0.0020), (r_d * 1.12, -0.0020), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0018), (r_d * 0.93, 0.0018), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('AtmosDialFace', (0, 0, 0.0005), r_d * 0.93, 0.0007, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('AtmosDialPed', (0, -0.009, -0.001), 0.0013, 0.013, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'AtmosTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.00092),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('ATMOS_TempPointer', (0, 0, 0.0013), dial)
    needle = w.block('AtmosNeedle', (0, r_d * 0.28, 0.00012), (0.00050, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    pin = w.cylinder('AtmosPin', (0, 0, 0.00018), r_d * 0.15, 0.00075, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Build 3 clickable porcelain keys & 4 riveted serif brass plaques."""
    labels = ['对流层', '平流层', '高层大气']
    xs = [-0.002, 0.026, 0.054]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0365, PLINTH_H + 0.0010), (0.0125, 0.0092, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'ATMOS_Key_{i}', (kx, -0.0365, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0021, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0098, 0.0072, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0466, 0.0076), 0.024, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'ATMOS_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '大气垂直分层观测塔', (-0.045, -0.0466, 0.0078), 0.050, 0.0084,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='ATMOS_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('AtmosphereInstrument')
    w.root.name = 'AtmosphereInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    rock_mat = make_mountain_material(w)
    build_gantry_column_and_glass(w, rock_mat)
    build_temperature_slate_and_dial(w)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/atmosphere-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 640, 'ao': 'static'},
            'dynamic_brass': {'res': 768, 'ao': 'local'},
            'nature': {'res': 768, 'ao': 'static'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('ATMOSPHERE MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
