"""Build the 18th-century brass seawater salinity & hydrometer balance (`salinity-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for printed p.52 -> PDF p.57 left
(`海水盐度实验`).
Features:
- Stepped antique walnut plinth (`168 x 94 x 13 mm`) with 18 mm curved-page sole
- Brass-stanchioned optical glass brine trough with sandy sea floor, etched initial
  waterline bar (`y_m = 17.0`), dynamic refractive seawater (`SAL_WaterSurface`,
  `museumWater = True`), & floating hydrometer plunger (`SAL_Float`)
- Three interchangeable local-AO source modules:
  * `SAL_Source_0` (`蒸发增强`): heated copper-brass solar evaporator & vapour hood
  * `SAL_Source_1` (`降水增多`): twin-column brass condenser manifold with 4 rain nozzles
  * `SAL_Source_2` (`河流注入`): left trestle brass river flume & removable inlet stopper (`SAL_Plug`)
- Right-deck vertical leadscrew with sliding carriage (`SAL_Cursor`), turned walnut crank
  (`SAL_Crank`, `SAL_Grip`), spur drive gear (`SAL_Gear`), & Baumé salinometer dial (`SAL_Dial`, `SAL_DialPointer`)
- Three clickable porcelain keys (`SAL_Key_0..2`) & four riveted `STSONG.TTF` brass plaques
"""
import json
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/salinity-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
MOD = SPEC['model']
TR = SPEC['trough']
LS = SPEC['leadscrew']

OX, OZ_GLTF = MOD['originX'], MOD['originZ']
SX, SY, SZ = MOD['scaleX'], MOD['scaleY'], MOD['scaleZ']
Y_FL = MOD['yFloor']


def to_bl(xm: float, ym: float, zm: float):
    x_bl = OX + (xm - 50.0) * SX
    z_gltf = OZ_GLTF + (zm - 39.0) * SZ
    z_bl = Y_FL + (ym - 3.0) * SY
    return (x_bl, -z_gltf, z_bl)


def build_brine_trough(w: AntiqueWorkshop):
    """Brass-framed optical glass observation trough + refractive water volume & float."""
    tx0, tx1 = TR['xMin'], TR['xMax']
    tz_top = TR['yTop']
    ty_front_bl, ty_back_bl = -TR['zMax'], -TR['zMin']
    tcx = 0.5 * (tx0 + tx1)
    tcy = 0.5 * (ty_front_bl + ty_back_bl)
    tw = tx1 - tx0
    td = ty_back_bl - ty_front_bl
    th = tz_top - Y_FL

    # Walnut surround bed & pale limestone floor inside trough
    bed_w = w.block('BrineBedWalnut', (tcx, tcy, 0.0155), (tw + 0.005, td + 0.005, 0.0055), w.wood, w.root)
    floor_s = w.surface('Brine trough stone floor', '92a6a3', 0.0, 0.85)
    t_floor = w.block('BrineFloorSlab', (tcx, tcy, Y_FL - 0.0005), (tw, td, 0.0012), floor_s, w.root)
    w.tag_atlas(bed_w, 'static_wood')
    w.tag_atlas(t_floor, 'nature')

    # Corner brass posts & bottom/top perimeter brass frames
    for px in (tx0, tx1):
        for py in (ty_front_bl, ty_back_bl):
            st = w.cylinder(f'BrinePost_{px:.3f}_{py:.3f}', (px, py, Y_FL + th * 0.5), 0.0014, th + 0.001, w.brass_bright, w.root, sides=14)
            fin = w.cylinder(f'BrineFin_{px:.3f}_{py:.3f}', (px, py, tz_top + 0.0020), 0.0019, 0.0022, w.brass, w.root, sides=14)
            w.tag_atlas(st, 'static_metal')
            w.tag_atlas(fin, 'static_metal')
    for rz_tag, rz in [('Bot', Y_FL + 0.0003), ('Top', tz_top)]:
        for ys_tag, ry in [('F', ty_front_bl), ('B', ty_back_bl)]:
            r = w.block(f'BrineRimX_{rz_tag}_{ys_tag}', (tcx, ry, rz), (tw + 0.002, 0.0020, 0.0018), w.brass, w.root)
            w.tag_atlas(r, 'static_metal')
        for xs_tag, rx in [('L', tx0), ('R', tx1)]:
            r = w.block(f'BrineRimY_{rz_tag}_{xs_tag}', (rx, tcy, rz), (0.0020, td + 0.002, 0.0018), w.brass, w.root)
            w.tag_atlas(r, 'static_metal')

    # Fixed brass initial-waterline reference bar along rear glass wall (y_m = 17.0 -> initialWaterLevel = 14)
    init_z_bl = Y_FL + 14.0 * SY
    ref_line = w.block('InitialWaterlineBar', (tcx, ty_back_bl - 0.0007, init_z_bl), (tw - 0.002, 0.0006, 0.0006), w.brass_bright, w.root)
    w.tag_atlas(ref_line, 'static_metal')

    # Optical glass trough panes (`glassOpacity = 0.048`)
    glass_mat = bpy.data.materials.new('Brine optical glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#dff1ef'
    glass_mat['glassOpacity'] = 0.048
    tcz = Y_FL + th * 0.5
    w.block('SAL_GlassFront', (tcx, ty_front_bl, tcz), (tw - 0.002, 0.0007, th - 0.002), glass_mat, w.root)
    w.block('SAL_GlassBack', (tcx, ty_back_bl, tcz), (tw - 0.002, 0.0007, th - 0.002), glass_mat, w.root)
    w.block('SAL_GlassLeft', (tx0, tcy, tcz), (0.0007, td - 0.002, th - 0.002), glass_mat, w.root)
    w.block('SAL_GlassRight', (tx1, tcy, tcz), (0.0007, td - 0.002, th - 0.002), glass_mat, w.root)

    # Dynamic refractive seawater volume (`SAL_WaterSurface`, `museumWater = True`, `bakeAtlas = None`)
    nx, ny_b = 24, 8
    bm_w = bmesh.new()
    top_g = [[None] * (ny_b + 1) for _ in range(nx + 1)]
    bot_g = [[None] * (ny_b + 1) for _ in range(nx + 1)]
    wt_z = Y_FL + 14.0 * SY
    for ix in range(nx + 1):
        wx = tx0 + 0.0008 + (ix / nx) * (tw - 0.0016)
        for iy in range(ny_b + 1):
            wy = ty_front_bl + 0.0008 + (iy / ny_b) * (td - 0.0016)
            top_g[ix][iy] = bm_w.verts.new((wx, wy, wt_z))
            bot_g[ix][iy] = bm_w.verts.new((wx, wy, Y_FL + 0.0002))
    for ix in range(nx):
        for iy in range(ny_b):
            f_top = bm_w.faces.new((top_g[ix][iy], top_g[ix + 1][iy], top_g[ix + 1][iy + 1], top_g[ix][iy + 1]))
            f_top.smooth = True
            bm_w.faces.new((bot_g[ix][iy], bot_g[ix][iy + 1], bot_g[ix + 1][iy + 1], bot_g[ix + 1][iy]))
    for ix in range(nx):
        bm_w.faces.new((top_g[ix][0], bot_g[ix][0], bot_g[ix + 1][0], top_g[ix + 1][0]))
        bm_w.faces.new((top_g[ix][ny_b], top_g[ix + 1][ny_b], bot_g[ix + 1][ny_b], bot_g[ix][ny_b]))
    for iy in range(ny_b):
        bm_w.faces.new((top_g[0][iy], top_g[0][iy + 1], bot_g[0][iy + 1], bot_g[0][iy]))
        bm_w.faces.new((top_g[nx][iy], bot_g[nx][iy], bot_g[nx][iy + 1], top_g[nx][iy + 1]))
    bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
    me_w = bpy.data.meshes.new('SAL_WaterMesh')
    bm_w.to_mesh(me_w)
    bm_w.free()
    wat_mat = bpy.data.materials.new('Brine seawater')
    wat_obj = bpy.data.objects.new('SAL_WaterSurface', me_w)
    w.scene.collection.objects.link(wat_obj)
    w.part(wat_obj, 'SAL_WaterSurface', wat_mat, w.root)
    wat_obj['museumWater'] = True
    wat_obj['waterDepthMetres'] = 0.030
    wat_obj['bakeAtlas'] = None

    # Hydrometer surface float (`SAL_Float`, `aboveWaterFitting = True`)
    fx, fy_bl, fz = to_bl(74.0, 17.0, 48.0)
    fl_piv = w.pivot('SAL_Float', (fx, fy_bl, fz), w.root)
    fl_piv['aboveWaterFitting'] = True
    f_disc = w.cylinder('FloatDisc', (0, 0, 0), 0.0040, 0.0014, w.brass_bright, fl_piv, sides=20)
    f_stem = w.cylinder('FloatStem', (0, 0, 0.0052), 0.0008, 0.010, w.ivory_enamel, fl_piv, sides=14)
    f_cap = w.cylinder('FloatKnob', (0, 0, 0.0104), 0.0015, 0.0016, w.ruby_enamel, fl_piv, sides=14)
    for o in (f_disc, f_stem, f_cap):
        w.tag_atlas(o, 'dynamic_brass')


def build_source_modules(w: AntiqueWorkshop):
    """Build 3 swappable local-AO sources (`SAL_Source_0..2`) & removable plug (`SAL_Plug`)."""
    tcx = 0.5 * (TR['xMin'] + TR['xMax'])
    ty_back_bl = -TR['zMin']
    # Rear brass cantilever tower holding overhead condenser / evaporator heads cleanly above trough
    for px in (-0.024, +0.016):
        col = w.cylinder(f'OverheadTower_{px:.3f}', (px, ty_back_bl + 0.0038, 0.048), 0.0013, 0.064, w.brass, w.root, sides=14)
        w.tag_atlas(col, 'static_metal')
    bar = w.block('OverheadCrossbar', (tcx, ty_back_bl + 0.0038, 0.079), (0.048, 0.0026, 0.0024), w.brass_bright, w.root)
    w.tag_atlas(bar, 'static_metal')

    # Mode 0: Evaporation copper heating hood (`SAL_Source_0`, local AO)
    s0 = w.pivot('SAL_Source_0', (tcx, 0.004, 0.070), w.root)
    hood = w.revolved_annulus('EvapCopperHood', [
        (0.0012, 0.009), (0.0035, 0.009), (0.014, -0.003), (0.016, -0.003),
        (0.016, -0.0045), (0.0025, 0.0072), (0.0012, 0.0072),
    ], w.copper, s0, segs=28, atlas='dynamic_brass')
    evap_core_mat = w.surface('Solar burner core', 'cf8234', 0.18, 0.28)
    fin_ring = w.cylinder('EvapLampCore', (0, 0, 0.001), 0.0055, 0.004, evap_core_mat, s0, sides=20)
    mount0 = w.block('EvapMountArm', (0, ty_back_bl - 0.0005, 0.0085), (0.006, 0.011, 0.0025), w.brass, s0)
    w.tag_atlas(fin_ring, 'dynamic_brass')
    w.tag_atlas(mount0, 'dynamic_brass')
    del hood

    # Mode 1: Precipitation brass manifold with 4 rainwater nozzles (`SAL_Source_1`, local AO)
    s1 = w.pivot('SAL_Source_1', (tcx, 0.004, 0.072), w.root)
    man = w.block('RainManifold', (0, 0, 0.004), (0.052, 0.0075, 0.0045), w.brass_bright, s1)
    tank_top = w.cylinder('RainSurgeBulb', (0, 0, 0.0085), 0.0055, 0.0055, w.teal_enamel, s1, sides=20)
    mount1 = w.block('RainMountArm', (0, ty_back_bl - 0.0005, 0.0065), (0.006, 0.012, 0.0024), w.brass, s1)
    for nz_i, nx_off in enumerate((-0.018, -0.006, 0.006, 0.018)):
        noz = w.cylinder(f'RainNozzle_{nz_i}', (nx_off, 0, -0.0005), 0.0014, 0.005, w.brass, s1, sides=12)
        w.tag_atlas(noz, 'dynamic_brass')
    for o in (man, tank_top, mount1):
        w.tag_atlas(o, 'dynamic_brass')

    # Mode 2: Left river aqueduct chute (`SAL_Source_2`, local AO) & removable inlet plug (`SAL_Plug`)
    sill_z_bl = Y_FL + (22.6 - 3.0) * SY
    s2 = w.pivot('SAL_Source_2', (TR['xMin'], 0.003, sill_z_bl), w.root)
    chute_floor = w.block('RiverChuteFloor', (-0.016, 0, 0.0038), (0.032, 0.011, 0.0018), w.brass, s2)
    chute_floor.rotation_euler = (0.0, 0.24, 0.0)
    for dy_w, w_tag in [(-0.0052, 'F'), (0.0052, 'B')]:
        wall = w.block(f'RiverChuteWall_{w_tag}', (-0.016, dy_w, 0.0062), (0.032, 0.0014, 0.0048), w.brass_bright, s2)
        wall.rotation_euler = (0.0, 0.24, 0.0)
        w.tag_atlas(wall, 'dynamic_brass')
    trestle = w.cylinder('RiverChutePost', (-0.025, 0, -0.008), 0.0018, 0.024, w.cast_iron, s2, sides=14)
    w.tag_atlas(chute_floor, 'dynamic_brass')
    w.tag_atlas(trestle, 'dynamic_brass')

    # Removable knurled brass stopper sealing left trough inlet when river is off (`SAL_Plug`, local AO)
    plug = w.pivot('SAL_Plug', (TR['xMin'] - 0.0008, 0.003, sill_z_bl), w.root)
    p_cork = w.cylinder('PlugStopper', (0.0008, 0, 0), 0.0032, 0.0038, w.copper, plug, axis='X', sides=18)
    w.knurled_thumbscrew('PlugKnob', (-0.0022, 0, 0), axis='X', radius=0.0038, thickness=0.0024, mat=w.brass_bright, parent=plug, atlas='dynamic_brass')
    w.tag_atlas(p_cork, 'dynamic_brass')


def build_mechanism_and_dial(w: AntiqueWorkshop):
    """Right-side leadscrew column, hand-crank, gear & Baumé salinometer dial."""
    # Vertical steel leadscrew & sliding cursor (`SAL_Cursor`)
    lx, ly_bl = LS['x'], -LS['z']
    foot_l = w.block('SalLeadFoot', (lx, ly_bl, PLINTH_H + 0.0016), (0.009, 0.009, 0.0032), w.cast_iron, w.root)
    rod_l = w.cylinder('SalLeadRod', (lx, ly_bl, 0.039), 0.0010, 0.048, w.steel, w.root, sides=14)
    cap_l = w.cylinder('SalLeadCap', (lx, ly_bl, 0.0635), 0.0018, 0.0024, w.brass_bright, w.root, sides=14)
    for o in (foot_l, rod_l, cap_l):
        w.tag_atlas(o, 'static_metal')

    cursor = w.pivot('SAL_Cursor', (lx, ly_bl, LS['yMin']), w.root)
    c_slv = w.cylinder('SalCursorSleeve', (0, 0, 0), 0.0020, 0.0040, w.brass_bright, cursor, sides=16)
    c_ptr = w.block('SalCursorPtr', (-0.0045, 0, 0), (0.0075, 0.0014, 0.0012), w.ruby_enamel, cursor)
    w.knurled_thumbscrew('SalCursorScrew', (0.0026, 0, 0), axis='X', radius=0.0022, thickness=0.0024, mat=w.brass, parent=cursor, atlas='dynamic_brass')
    w.tag_atlas(c_slv, 'dynamic_brass')
    w.tag_atlas(c_ptr, 'dynamic_brass')

    # Right cast-iron cradle + gear + walnut crank (`SAL_Crank`, `SAL_Grip`, `SAL_Gear`)
    w.ornate_cast_bracket(
        'SalDriveBracket', 0.058, 0.006, PLINTH_H, 0.025,
        span_x=0.018, depth_y=0.018, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )
    gx, gy, gz = 0.056, 0.008, 0.032
    gear = w.gear('SAL_Gear_mesh', module=0.00072, teeth=20, bore=0.0018, thickness=0.0028)
    gear_piv = w.pivot('SAL_Gear', (gx, gy, gz), w.root)
    gear.parent = gear_piv
    gear.location = (0, 0, 0)
    gear.rotation_euler = (pi * 0.5, 0.0, 0.0)
    w.tag_tree(gear, 'dynamic_brass')

    cx, cy, cz = 0.072, 0.006, 0.028
    shaft = w.cylinder('SalCrankShaft', (0.063, cy, cz), 0.0015, 0.018, w.steel, w.root, axis='X', sides=14)
    w.tag_atlas(shaft, 'static_metal')
    crank = w.pivot('SAL_Crank', (cx, cy, cz), w.root)
    w.forged_crank_arm('SalCrankArm', (0, 0, 0), (0, 0, -0.0125), 0.0032, 0.0024, 0.0024, w.brass, crank, 'dynamic_brass')
    w.turned_gourd_handle('SAL_Grip', (0.001, 0, -0.0125), (0.015, 0, -0.0125), 0.0034, w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Front-right Baumé salinometer gauge (`SAL_Dial` + `SAL_DialPointer`)
    dx, dy_bl, dz = 0.058, -0.022, 0.024
    dial = w.pivot('SAL_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0070
    w.revolved_annulus('SalDialBezel', [
        (0.0003, -0.0018), (r_d * 1.12, -0.0018), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0017), (r_d * 0.93, 0.0017), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('SalDialFace', (0, 0, 0.00048), r_d * 0.93, 0.00068, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('SalDialPed', (0, -0.0080, -0.001), 0.0012, 0.0110, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.65 * pi + ti * (1.30 * pi / 8.0)
        tk = w.block(f'SalTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.0009),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('SAL_DialPointer', (0, 0, 0.00125), dial)
    w.block('SalNeedle', (0, r_d * 0.28, 0.00012), (0.00046, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('SalPin', (0, 0, 0.00018), r_d * 0.15, 0.00072, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Three clickable porcelain keys & 4 riveted serif brass plaques (`STSONG.TTF`)."""
    labels = ['蒸发增强', '降水增多', '河流注入']
    xs = [-0.014, 0.022, 0.058]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0365, PLINTH_H + 0.0010), (0.0125, 0.0090, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'SAL_Key_{i}', (kx, -0.0365, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0020, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0098, 0.0072, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0468, 0.0076), 0.030, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'SAL_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '海水盐度仪', (-0.055, -0.0468, 0.0078), 0.042, 0.0082,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='SAL_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('SalinityInstrument')
    w.root.name = 'SalinityInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    build_brine_trough(w)
    build_source_modules(w)
    build_mechanism_and_dial(w)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/salinity-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 640, 'ao': 'static'},
            'dynamic_brass': {'res': 768, 'ao': 'local'},
            'nature': {'res': 640, 'ao': 'local'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('SALINITY MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
