"""Build the 18th-century brass coastal land-sea breeze thermal circulation apparatus (`breeze-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.43 left
(`海陆风`).
Features:
- Stepped antique walnut plinth (`168 x 94 x 13 mm`) with 18 mm curved-page sole
- Left sculpted coastal sand headland & submerged shore slope (`BREEZE_Land`, `coast_sand_01`)
  carrying brass weathervane flagpole (`BREEZE_Flag`, `ao='local'`)
- Right brass-framed optical glass coastal basin (`BREEZE_GlassFront/Back/Right`)
  holding animated refractive seawater (`BREEZE_WaterSurface`, `museumWater = True`)
- Rear celestial brass meridian arch & diurnal Sun/Moon arm (`BREEZE_SolarArm`, `ao='local'`)
- Twin rear-flank miniature mercury barometer tubes (`BREEZE_MercuryLand`, `BREEZE_MercurySea`)
- Left cast-iron cradle, turned walnut crank (`BREEZE_Crank`, `BREEZE_Grip`),
  spur drive gear (`BREEZE_Gear`), & tilted 24h diurnal clock (`BREEZE_Dial`, `BREEZE_DialPointer`)
- Two clickable porcelain keys (`BREEZE_Key_0..1`) & 3 riveted `STSONG.TTF` plaques
"""
import json
import sys
from math import cos, exp, pi, sin
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/breeze-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
COAST = SPEC['coast']

XL0, XS, XR1 = COAST['xLandMin'], COAST['xShore'], COAST['xSeaMax']
ZF, ZSEA = COAST['yFloor'], COAST['ySea']
TY_FRONT_BL, TY_BACK_BL = -COAST['zMax'], -COAST['zMin']
TY_C = 0.5 * (TY_FRONT_BL + TY_BACK_BL)


def shore_x(y_bl: float) -> float:
    t = (TY_BACK_BL - y_bl) / (TY_BACK_BL - TY_FRONT_BL)
    return XS + 0.0028 * sin(t * pi * 1.7) + 0.0008 * sin(t * 9.0)


def land_height(x: float, y_bl: float) -> float:
    sx = shore_x(y_bl)
    t = (TY_BACK_BL - y_bl) / (TY_BACK_BL - TY_FRONT_BL)
    if x >= sx + 0.008:
        return ZF + 0.0012
    if x >= sx:
        k = (x - sx) / 0.008
        return ZSEA - (ZSEA - (ZF + 0.0012)) * (k * k * (3.0 - 2.0 * k))
    u = max(0.0, min(1.0, (x - XL0) / max(1e-4, sx - XL0)))
    ridge = 0.0115 * (sin(pi * u) ** 1.6) * exp(-(((t - 0.42) / 0.34) ** 2))
    shoulder = (ZSEA + 0.0022) + ridge * (1.0 - u * 0.25)
    # Taper right onto shoreline at u -> 1
    shore_blend = max(0.0, (u - 0.80) / 0.20)
    return shoulder * (1.0 - shore_blend) + ZSEA * shore_blend


def make_coastal_sand_mat(w: AntiqueWorkshop):
    mat = w.surface('Coastal dune sand', 'd8c6a1', 0.0, 0.86)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    diff = w._box_tex(tree, 'coast_sand_01/coast_sand_01_diff_2k.jpg', 28.0)
    norm = w._box_tex(tree, 'coast_sand_01/coast_sand_01_nor_gl_2k.jpg', 28.0, non_color=True)
    rough = w._box_tex(tree, 'coast_sand_01/coast_sand_01_rough_2k.jpg', 28.0, non_color=True)

    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.55
    tint.inputs[7].default_value = (*linear_rgb('dfd0b0'), 1.0)
    links.new(diff.outputs['Color'], tint.inputs[6])
    links.new(tint.outputs[2], bsdf.inputs['Base Color'])

    rmap = nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.62
    rmap.inputs['To Max'].default_value = 0.90
    links.new(rough.outputs['Color'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.32
    bump.inputs['Distance'].default_value = 0.0005
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_coast_tank_and_water(w: AntiqueWorkshop, sand_mat):
    """Coastal headland terrain, optical glass sea basin & clear seawater surface."""
    tw = XR1 - XL0
    td = TY_BACK_BL - TY_FRONT_BL
    tcx = 0.5 * (XL0 + XR1)

    bed = w.block('CoastWalnutBed', (tcx, TY_C, 0.0152), (tw + 0.005, td + 0.005, 0.0055), w.wood, w.root)
    w.tag_atlas(bed, 'static_wood')

    # Terrain & submerged sandy sea floor (`BREEZE_Land`, `nature` atlas)
    nx, ny_b = 44, 24
    bm = bmesh.new()
    top = [[None] * (ny_b + 1) for _ in range(nx + 1)]
    for iy in range(ny_b + 1):
        yb = TY_FRONT_BL + (iy / ny_b) * td
        for ix in range(nx + 1):
            x = XL0 + (ix / nx) * tw
            top[ix][iy] = bm.verts.new((x, yb, land_height(x, yb)))
    for ix in range(nx):
        for iy in range(ny_b):
            f = bm.faces.new((top[ix][iy], top[ix + 1][iy], top[ix + 1][iy + 1], top[ix][iy + 1]))
            f.smooth = True

    perim = (
        [top[ix][0] for ix in range(nx)]
        + [top[nx][iy] for iy in range(ny_b)]
        + [top[ix][ny_b] for ix in range(nx, 0, -1)]
        + [top[0][iy] for iy in range(ny_b, 0, -1)]
    )
    bot_ring = [bm.verts.new((v.co.x, v.co.y, ZF)) for v in perim]
    m = len(perim)
    for k in range(m):
        kn = (k + 1) % m
        bm.faces.new((bot_ring[k], top_v := perim[k], perim[kn], bot_ring[kn]))
        del top_v
    bm.faces.new(list(reversed(bot_ring)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_l = bpy.data.meshes.new('BREEZE_LandMesh')
    bm.to_mesh(me_l)
    bm.free()
    land_obj = bpy.data.objects.new('BREEZE_Land', me_l)
    w.scene.collection.objects.link(land_obj)
    w.part(land_obj, 'BREEZE_Land', sand_mat, w.root)
    w.tag_atlas(land_obj, 'nature')

    # Coastal brass frame stanchions around cutaway tray (`x in [XL0..XR1]`)
    for px in (XL0 - 0.0012, XR1 + 0.0012):
        for py in (TY_FRONT_BL - 0.0012, TY_BACK_BL + 0.0012):
            post = w.cylinder(f'CoastPost_{px:.3f}_{py:.3f}', (px, py, 0.0255), 0.0014, 0.0170, w.brass_bright, w.root, sides=14)
            fin = w.cylinder(f'CoastFin_{px:.3f}_{py:.3f}', (px, py, 0.0350), 0.0019, 0.0022, w.brass, w.root, sides=14)
            w.tag_atlas(post, 'static_metal')
            w.tag_atlas(fin, 'static_metal')
    for xs_t, rx in [('L', XL0 - 0.0012), ('R', XR1 + 0.0012)]:
        rt = w.block(f'CoastRimY_T_{xs_t}', (rx, TY_C, 0.0325), (0.0020, td + 0.0024, 0.0016), w.brass, w.root)
        rb = w.block(f'CoastRimY_B_{xs_t}', (rx, TY_C, ZF + 0.0005), (0.0020, td + 0.0024, 0.0016), w.brass, w.root)
        w.tag_atlas(rt, 'static_metal')
        w.tag_atlas(rb, 'static_metal')
    for ys_t, ry in [('F', TY_FRONT_BL - 0.0012), ('B', TY_BACK_BL + 0.0012)]:
        rb = w.block(f'CoastRimX_B_{ys_t}', (tcx, ry, ZF + 0.0005), (tw + 0.0024, 0.0020, 0.0016), w.brass, w.root)
        w.tag_atlas(rb, 'static_metal')
    rtb = w.block('CoastRimX_T_B', (tcx, TY_BACK_BL + 0.0012, 0.0325), (tw + 0.0024, 0.0020, 0.0016), w.brass, w.root)
    w.tag_atlas(rtb, 'static_metal')

    # Optical glass front/right/back panes enclosing the coastal basin
    glass_mat = bpy.data.materials.new('Coast optical glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#dff2ef'
    glass_mat['glassOpacity'] = 0.048
    w.block('BREEZE_GlassFront', (tcx, TY_FRONT_BL - 0.0010, 0.0250), (tw - 0.001, 0.0007, 0.0145), glass_mat, w.root)
    w.block('BREEZE_GlassRight', (XR1 + 0.0010, TY_C, 0.0250), (0.0007, td - 0.001, 0.0145), glass_mat, w.root)
    w.block('BREEZE_GlassLeft', (XL0 - 0.0010, TY_C, 0.0250), (0.0007, td - 0.001, 0.0145), glass_mat, w.root)

    # Clear seawater (`BREEZE_WaterSurface`, inset 0.0008 from F/B/R soil/glass seam to stop Z-fighting)
    bm_w = bmesh.new()
    wnx, wny = 24, 14
    wt = [[None] * (wny + 1) for _ in range(wnx + 1)]
    wb = [[None] * (wny + 1) for _ in range(wnx + 1)]
    wx0_w, wx1_w = XS - 0.002, XR1 - 0.0008
    wy0_w, wy1_w = TY_FRONT_BL + 0.0008, TY_BACK_BL - 0.0008
    for ix in range(wnx + 1):
        wx = wx0_w + (ix / wnx) * (wx1_w - wx0_w)
        for iy in range(wny + 1):
            wy = wy0_w + (iy / wny) * (wy1_w - wy0_w)
            wt[ix][iy] = bm_w.verts.new((wx, wy, ZSEA))
            wb[ix][iy] = bm_w.verts.new((wx, wy, ZF + 0.0006))
    for ix in range(wnx):
        for iy in range(wny):
            fw = bm_w.faces.new((wt[ix][iy], wt[ix + 1][iy], wt[ix + 1][iy + 1], wt[ix][iy + 1]))
            fw.smooth = True
            bm_w.faces.new((wb[ix][iy], wb[ix][iy + 1], wb[ix + 1][iy + 1], wb[ix + 1][iy]))
    for ix in range(wnx):
        bm_w.faces.new((wt[ix][0], wb[ix][0], wb[ix + 1][0], wt[ix + 1][0]))
        bm_w.faces.new((wt[ix][wny], wt[ix + 1][wny], wb[ix + 1][wny], wb[ix][wny]))
    for iy in range(wny):
        bm_w.faces.new((wt[0][iy], wt[0][iy + 1], wb[0][iy + 1], wb[0][iy]))
        bm_w.faces.new((wt[wnx][iy], wb[wnx][iy], wb[wnx][iy + 1], wt[wnx][iy + 1]))
    bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
    me_w = bpy.data.meshes.new('BREEZE_WaterMesh')
    bm_w.to_mesh(me_w)
    bm_w.free()
    wat_mat = bpy.data.materials.new('Coastal sea surface')
    wat_obj = bpy.data.objects.new('BREEZE_WaterSurface', me_w)
    w.scene.collection.objects.link(wat_obj)
    w.part(wat_obj, 'BREEZE_WaterSurface', wat_mat, w.root)
    wat_obj['museumWater'] = True
    wat_obj['waterDepthMetres'] = 0.022
    wat_obj['bakeAtlas'] = None

    # Brass coastal flagpole + rotating weathervane pennant (`BREEZE_Flag`, `ao='local'`)
    px, py_bl = -0.020, -0.002
    base_z = land_height(px, py_bl)
    pole = w.cylinder('CoastFlagpole', (px, py_bl, base_z + 0.0080), 0.00075, 0.0170, w.brass_bright, w.root, sides=12)
    fin_p = w.cylinder('CoastFlagFinial', (px, py_bl, base_z + 0.0168), 0.0012, 0.0014, w.brass, w.root, sides=12)
    w.tag_atlas(pole, 'static_metal')
    w.tag_atlas(fin_p, 'static_metal')

    flag_piv = w.pivot('BREEZE_Flag', (px, py_bl, base_z + 0.0140), w.root)
    f_col = w.cylinder('FlagCollar', (0, 0, 0), 0.0011, 0.0020, w.brass_bright, flag_piv, sides=14)
    # Pennant extends along +X_bl when rotation.y == 0 (land breeze -> sea +X)
    f_blade = w.block('FlagPennant', (0.0052, 0, 0), (0.0096, 0.0006, 0.0036), w.ruby_enamel, flag_piv)
    f_tip = w.block('FlagTip', (0.0102, 0, 0), (0.0024, 0.0006, 0.0020), w.brass_bright, flag_piv)
    for o in (f_col, f_blade, f_tip):
        w.tag_atlas(o, 'dynamic_brass')


def build_celestial_arch_and_barometers(w: AntiqueWorkshop):
    """Rear brass meridian arch carrying Sun/Moon diurnal arm + twin mercury pressure tubes."""
    tcx = 0.5 * (XL0 + XR1)
    y_arch = TY_BACK_BL + 0.0065
    for ax in (-0.026, +0.040):
        st = w.cylinder(f'CelestialPillar_{ax:.3f}', (ax, y_arch, 0.036), 0.0012, 0.046, w.brass, w.root, sides=12)
        ft = w.cylinder(f'CelestialPad_{ax:.3f}', (ax, y_arch, PLINTH_H + 0.0015), 0.0022, 0.0028, w.cast_iron, w.root, sides=14)
        w.tag_atlas(st, 'static_metal')
        w.tag_atlas(ft, 'static_metal')
    bridge = w.block('CelestialBridge', (tcx, y_arch, 0.059), (0.070, 0.0024, 0.0022), w.brass_bright, w.root)
    hub = w.cylinder('CelestialAxle', (tcx, y_arch - 0.0018, 0.055), 0.0018, 0.0055, w.brass, w.root, axis='Y', sides=16)
    w.tag_atlas(bridge, 'static_metal')
    w.tag_atlas(hub, 'static_metal')

    arm = w.pivot('BREEZE_SolarArm', (tcx, y_arch - 0.0035, 0.055), w.root)
    rod = w.cylinder('DiurnalRod', (0, 0, 0), 0.0008, 0.042, w.brass_bright, arm, sides=12)
    w.tag_atlas(rod, 'dynamic_brass')

    bm_s = bmesh.new()
    bmesh.ops.create_uvsphere(bm_s, u_segments=18, v_segments=12, radius=0.0046)
    me_s = bpy.data.meshes.new('SunOrbMesh')
    bm_s.to_mesh(me_s)
    bm_s.free()
    for f in me_s.polygons:
        f.use_smooth = True
    sun_mat = w.surface('Gilded solar orb', 'ebaa42', 0.85, 0.22)
    sun = bpy.data.objects.new('BREEZE_Sun', me_s)
    w.scene.collection.objects.link(sun)
    sun.location = (0, 0, +0.021)
    w.part(sun, 'BREEZE_Sun', sun_mat, arm)
    w.tag_atlas(sun, 'dynamic_brass')

    bm_m = bmesh.new()
    bmesh.ops.create_uvsphere(bm_m, u_segments=16, v_segments=10, radius=0.0034)
    me_m = bpy.data.meshes.new('MoonOrbMesh')
    bm_m.to_mesh(me_m)
    bm_m.free()
    for f in me_m.polygons:
        f.use_smooth = True
    moon_mat = w.surface('Silver lunar orb', 'c9d6e4', 0.45, 0.34)
    moon = bpy.data.objects.new('BREEZE_Moon', me_m)
    w.scene.collection.objects.link(moon)
    moon.location = (0, 0, -0.021)
    w.part(moon, 'BREEZE_Moon', moon_mat, arm)
    w.tag_atlas(moon, 'dynamic_brass')

    # Twin barometer mercury tubes along rear flanks (`BREEZE_MercuryLand`, `BREEZE_MercurySea`)
    glass_tube_mat = bpy.data.materials.new('Mercury tube glass')
    glass_tube_mat.use_nodes = True
    glass_tube_mat['museumFinish'] = 'glass'
    glass_tube_mat['glassTint'] = '#e6f4f2'
    glass_tube_mat['glassOpacity'] = 0.08

    for tag, mx in [('Land', -0.036), ('Sea', +0.048)]:
        cistern = w.cylinder(f'MercCistern_{tag}', (mx, y_arch - 0.001, PLINTH_H + 0.0032), 0.0032, 0.0055, w.brass, w.root, sides=16)
        frame = w.block(f'MercScale_{tag}', (mx, y_arch + 0.0005, 0.036), (0.0050, 0.0012, 0.034), w.ivory_enamel, w.root)
        cap_m = w.cylinder(f'MercCap_{tag}', (mx, y_arch - 0.001, 0.0535), 0.0020, 0.0022, w.brass_bright, w.root, sides=14)
        tube = w.cylinder(f'MercTubeGlass_{tag}', (mx, y_arch - 0.001, 0.036), 0.0014, 0.032, glass_tube_mat, w.root, sides=14)
        for o in (cistern, frame, cap_m):
            w.tag_atlas(o, 'static_metal')
        del tube
        piv = w.pivot(f'BREEZE_Mercury{tag}', (mx, y_arch - 0.001, PLINTH_H + 0.0058), w.root)
        col_m = w.cylinder(f'MercLiquid_{tag}', (0, 0, 0.014), 0.00095, 0.028, w.ruby_enamel, piv, sides=12)
        w.tag_atlas(col_m, 'dynamic_brass')


def build_drive_and_keys(w: AntiqueWorkshop):
    """Left crank drive, diurnal 24h clock dial, 2 porcelain keys & 3 plaques."""
    w.ornate_cast_bracket(
        'BreezeDriveBracket', -0.058, TY_C + 0.004, PLINTH_H, 0.025,
        span_x=0.020, depth_y=0.020, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )
    gx, gy, gz = -0.057, TY_C + 0.006, 0.032
    gear = w.gear('BREEZE_Gear_mesh', module=0.00072, teeth=20, bore=0.0018, thickness=0.0028)
    gear_piv = w.pivot('BREEZE_Gear', (gx, gy, gz), w.root)
    gear.parent = gear_piv
    gear.location = (0, 0, 0)
    gear.rotation_euler = (pi * 0.5, 0.0, 0.0)
    w.tag_tree(gear, 'dynamic_brass')

    cx, cy, cz = -0.072, TY_C + 0.004, 0.028
    stanch = w.block('BreezeCrankStanch', (-0.068, cy, 0.020), (0.0042, 0.0085, 0.016), w.cast_iron, w.root)
    shaft = w.cylinder('BreezeCrankShaft', (-0.063, cy, cz), 0.0015, 0.016, w.steel, w.root, axis='X', sides=14)
    w.tag_atlas(stanch, 'static_metal')
    w.tag_atlas(shaft, 'static_metal')

    crank = w.pivot('BREEZE_Crank', (cx, cy, cz), w.root)
    w.forged_crank_arm('BreezeCrankArm', (0, 0, 0), (0, 0, -0.0125), 0.0032, 0.0024, 0.0024, w.brass, crank, 'dynamic_brass')
    w.turned_gourd_handle('BREEZE_Grip', (-0.001, 0, -0.0125), (-0.016, 0, -0.0125), 0.0034, w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Front-left 24-hour diurnal dial (`BREEZE_Dial`, `BREEZE_DialPointer`)
    dx, dy_bl, dz = -0.059, -0.024, 0.024
    dial = w.pivot('BREEZE_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0070
    w.revolved_annulus('BreezeDialBezel', [
        (0.0003, -0.0018), (r_d * 1.12, -0.0018), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0017), (r_d * 0.93, 0.0017), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('BreezeDialFace', (0, 0, 0.00048), r_d * 0.93, 0.00068, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('BreezeDialPed', (0, -0.0080, -0.001), 0.0012, 0.0110, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(12):
        a = ti * (2.0 * pi / 12.0)
        tk = w.block(f'BreezeTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.0009),
                     (0.00028, r_d * 0.22 if ti % 3 == 0 else r_d * 0.14, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('BREEZE_DialPointer', (0, 0, 0.00125), dial)
    w.block('BreezeNeedle', (0, r_d * 0.28, 0.00012), (0.00046, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('BreezePin', (0, 0, 0.00018), r_d * 0.15, 0.00072, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')

    # Two porcelain keys ('白天', '夜晚') + 3 riveted serif plaques
    for i, (text, kx) in enumerate([('白天', 0.002), ('夜晚', 0.044)]):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0365, PLINTH_H + 0.0010), (0.0135, 0.0092, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')
        kpiv = w.pivot(f'BREEZE_Key_{i}', (kx, -0.0365, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0020, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0108, 0.0074, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')
        pl = w.antique_brass_plaque(
            text, (kx, -0.0468, 0.0076), 0.026, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'BREEZE_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '海陆风环流仪', (-0.052, -0.0468, 0.0078), 0.050, 0.0082,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='BREEZE_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('BreezeInstrument')
    w.root.name = 'BreezeInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    sand_mat = make_coastal_sand_mat(w)

    build_coast_tank_and_water(w, sand_mat)
    build_celestial_arch_and_barometers(w)
    build_drive_and_keys(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/breeze-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 640, 'ao': 'static'},
            'dynamic_brass': {'res': 640, 'ao': 'local'},
            'nature': {'res': 1152, 'ao': 'local'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('BREEZE MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
