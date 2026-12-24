"""Build the 18th-century brass hand-cranked deep-water wave flume apparatus (`waves-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.62 Fig. 3.20
(`波浪要素示意`, right page).
Features:
- Stepped antique walnut plinth (`166 x 92 x 13 mm`) with 18 mm curved-page sole
- Left cast-iron cradle, turned walnut gourd crank (`WAVES_Crank` / `WAVES_Grip`),
  spur drive gear (`WAVES_Gear`), reciprocating brass wave-maker paddle (`WAVES_Paddle`),
  & miniature front phase gauge (`WAVES_Dial` / `WAVES_DialPointer`)
- Optical glass wave tank (`-0.042..+0.068`) with sandy seabed & graduated brass stanchions
- Dynamic refractive seawater volume (`WAVES_WaterSurface`, `museumWater = True`)
- Surface & deep orbital water-particle brass/ruby markers (`WAVES_ParticleOrb`, `WAVES_DeepOrb`)
- Two clickable porcelain keys (`WAVES_Key_0..1`) & three riveted `STSONG.TTF` brass plaques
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

SPEC = json.loads((ROOT / 'src/assets/waves-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
TANK = SPEC['tank']

# Blender coords matching glTF tank coordinates (`y_gltf -> z_bl`, `z_gltf -> -y_bl`)
WX0, WX1 = TANK['xMin'], TANK['xMax']      # -0.040 .. +0.066
WZ_FL, WZ_MEAN = TANK['yFloor'], TANK['yMean']  # 0.019 .. 0.041
WY_FRONT_BL = -TANK['zMax']                # -0.018
WY_BACK_BL = -TANK['zMin']                 # +0.014
WY_C = 0.5 * (WY_FRONT_BL + WY_BACK_BL)    # -0.002


def make_seabed_material(w: AntiqueWorkshop):
    mat = w.surface('Wave flume seabed', 'a89872', 0.0, 0.85)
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
    tint.inputs[0].default_value = 0.60
    tint.inputs[7].default_value = (*linear_rgb('b8a47c'), 1.0)
    links.new(diff.outputs['Color'], tint.inputs[6])
    links.new(tint.outputs[2], bsdf.inputs['Base Color'])

    rmap = nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.62
    rmap.inputs['To Max'].default_value = 0.90
    links.new(rough.outputs['Color'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.28
    bump.inputs['Distance'].default_value = 0.0005
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_wave_drive_and_dial(w: AntiqueWorkshop):
    """Left-side cast-iron cradle, geared hand-crank, reciprocating paddle & phase gauge."""
    # Cast-iron pedestal supporting gear train (`x = -0.056`)
    w.ornate_cast_bracket(
        'WaveDriveBracket', -0.056, WY_C, PLINTH_H, 0.028,
        span_x=0.024, depth_y=0.022, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )

    # Front-mounted driven brass gear (`WAVES_Gear`, `rotation.z` in glTF -> `Y` axis in Blender)
    gx, gy, gz = -0.054, WY_C + 0.002, 0.036
    gear = w.gear('WAVES_Gear_mesh', module=0.0008, teeth=22, bore=0.0020, thickness=0.0034)
    gear_piv = w.pivot('WAVES_Gear', (gx, gy, gz), w.root)
    gear.parent = gear_piv
    gear.location = (0, 0, 0)
    gear.rotation_euler = (pi * 0.5, 0.0, 0.0)
    w.tag_tree(gear, 'dynamic_brass')
    pin_g = w.cylinder('WaveDriveAxle', (gx, gy, gz), 0.0018, 0.012, w.steel, w.root, axis='Y', sides=16)
    w.tag_atlas(pin_g, 'static_metal')

    # Hand-turned walnut gourd crank (`WAVES_Crank` + `WAVES_Grip`, axis X at `(-0.072, WY_C, 0.030)`)
    cx, cy, cz = -0.071, WY_C, 0.030
    stanch = w.block('WaveCrankStanchion', (-0.068, cy, 0.022), (0.0045, 0.009, 0.018), w.cast_iron, w.root)
    cr_shaft = w.cylinder('WaveCrankShaft', (-0.062, cy, cz), 0.0016, 0.018, w.steel, w.root, axis='X', sides=16)
    bevel_s = w.gear('WavePinion', module=0.0007, teeth=14, bore=0.0016, thickness=0.0030)
    bevel_s.location = (-0.056, cy - 0.005, cz)
    bevel_s.rotation_euler = (0.0, pi * 0.5, 0.0)
    w.tag_atlas(stanch, 'static_metal')
    w.tag_atlas(cr_shaft, 'static_metal')
    w.tag_tree(bevel_s, 'static_metal')

    crank = w.pivot('WAVES_Crank', (cx, cy, cz), w.root)
    w.forged_crank_arm('WaveCrankArm', (0, 0, 0), (0, 0, -0.0135), 0.0035, 0.0026, 0.0026, w.brass, crank, 'dynamic_brass')
    w.turned_gourd_handle('WAVES_Grip', (-0.001, 0, -0.0135), (-0.0185, 0, -0.0135), 0.0038,
                          w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Connecting lever & reciprocating vertical brass wave-maker paddle at tank left end (`WX0 + 0.003`)
    lever = w.block('PaddleLinkArm', (-0.045, WY_C, 0.048), (0.016, 0.0022, 0.0022), w.brass, w.root)
    w.tag_atlas(lever, 'static_metal')
    pad_piv = w.pivot('WAVES_Paddle', (WX0 + 0.0025, WY_C, 0.035), w.root)
    plate = w.block('PaddlePlate', (0, 0, 0), (0.0016, 0.027, 0.022), w.brass, pad_piv)
    stem = w.cylinder('PaddleStem', (0, 0, 0.014), 0.0012, 0.012, w.brass_bright, pad_piv, sides=14)
    w.tag_atlas(plate, 'dynamic_brass')
    w.tag_atlas(stem, 'dynamic_brass')

    # Front-left wave phase gauge dial (`WAVES_Dial` + `WAVES_DialPointer`)
    dx, dy_bl, dz = -0.057, -0.025, 0.025
    dial = w.pivot('WAVES_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0074
    w.revolved_annulus('WaveDialBezel', [
        (0.0003, -0.0020), (r_d * 1.12, -0.0020), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0018), (r_d * 0.93, 0.0018), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('WaveDialFace', (0, 0, 0.0005), r_d * 0.93, 0.0007, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('WaveDialPed', (0, -0.0085, -0.001), 0.0013, 0.012, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'WaveTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.00092),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('WAVES_DialPointer', (0, 0, 0.0013), dial)
    w.block('WaveNeedle', (0, r_d * 0.28, 0.00012), (0.00048, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('WavePin', (0, 0, 0.00018), r_d * 0.15, 0.00075, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_flume_tank_and_water(w: AntiqueWorkshop, sand_mat):
    """Brass-framed optical glass wave flume + dynamic refractive water volume (`WAVES_WaterSurface`)."""
    tx0, tx1 = WX0 - 0.0018, WX1 + 0.0018
    ty0, ty1 = WY_FRONT_BL - 0.0015, WY_BACK_BL + 0.0015
    tz0, tz1 = WZ_FL - 0.0010, 0.060
    tcx, tcy, tcz = 0.5 * (tx0 + tx1), 0.5 * (ty0 + ty1), 0.5 * (tz0 + tz1)
    tw, td, th = tx1 - tx0, ty1 - ty0, tz1 - tz0

    # Sandy tank floor sculpted gently beneath water
    bed_walnut = w.block('FlumeBedWalnut', (tcx, tcy, 0.0155), (tw + 0.004, td + 0.004, 0.0065), w.wood, w.root)
    w.tag_atlas(bed_walnut, 'static_wood')
    seabed = w.block('FlumeSandFloor', (tcx, tcy, WZ_FL - 0.0006), (tw - 0.002, td - 0.002, 0.0018), sand_mat, w.root)
    w.tag_atlas(seabed, 'nature')

    # Brass corner posts & perimeter tank cornice rails
    for px in (tx0, tx1):
        for py in (ty0, ty1):
            st = w.cylinder(f'FlumePost_{px:.3f}_{py:.3f}', (px, py, tcz), 0.0016, th, w.brass_bright, w.root, sides=16)
            fin = w.cylinder(f'FlumeFin_{px:.3f}_{py:.3f}', (px, py, tz1 + 0.0022), 0.0021, 0.0026, w.brass, w.root, sides=14)
            w.tag_atlas(st, 'static_metal')
            w.tag_atlas(fin, 'static_metal')
    for tag, rz in [('Bot', tz0 + 0.0005), ('Top', tz1)]:
        for ys_tag, ry in [('F', ty0), ('B', ty1)]:
            r = w.block(f'FlumeRailX_{tag}_{ys_tag}', (tcx, ry, rz), (tw + 0.002, 0.0024, 0.0022), w.brass, w.root)
            w.tag_atlas(r, 'static_metal')
        for xs_tag, rx in [('L', tx0), ('R', tx1)]:
            r = w.block(f'FlumeRailY_{tag}_{xs_tag}', (rx, tcy, rz), (0.0024, td + 0.002, 0.0022), w.brass, w.root)
            w.tag_atlas(r, 'static_metal')

    # Mean water depth index marker line etched along rear stanchions
    mean_bar = w.block('FlumeMeanLine', (tcx, ty1 - 0.0008, WZ_MEAN), (tw - 0.004, 0.0006, 0.0006), w.brass_bright, w.root)
    w.tag_atlas(mean_bar, 'static_metal')

    # Optical glass front/back/right tank panes (`bakeAtlas = None`)
    glass_mat = bpy.data.materials.new('Wave flume glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#dff2ef'
    glass_mat['glassOpacity'] = 0.045
    w.block('WAVES_GlassFront', (tcx, ty0, tcz), (tw - 0.002, 0.0008, th - 0.002), glass_mat, w.root)
    w.block('WAVES_GlassBack', (tcx, ty1, tcz), (tw - 0.002, 0.0008, th - 0.002), glass_mat, w.root)
    w.block('WAVES_GlassRight', (tx1, tcy, tcz), (0.0008, td - 0.002, th - 0.002), glass_mat, w.root)
    w.block('WAVES_GlassLeft', (tx0, tcy, tcz), (0.0008, td - 0.002, th - 0.002), glass_mat, w.root)

    # Dynamic refractive seawater volume (`WAVES_WaterSurface`, `museumWater = True`, `bakeAtlas = None`)
    nx, ny_b = 56, 4
    bm_w = bmesh.new()
    top_g = [[None] * (ny_b + 1) for _ in range(nx + 1)]
    bot_g = [[None] * (ny_b + 1) for _ in range(nx + 1)]
    for ix in range(nx + 1):
        u = ix / nx
        x = WX0 + u * (WX1 - WX0)
        for iy in range(ny_b + 1):
            v = iy / ny_b
            y_b = WY_FRONT_BL + v * (WY_BACK_BL - WY_FRONT_BL)
            top_g[ix][iy] = bm_w.verts.new((x, y_b, WZ_MEAN))
            bot_g[ix][iy] = bm_w.verts.new((x, y_b, WZ_FL))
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
    me_w = bpy.data.meshes.new('WAVES_WaterVolumeMesh')
    bm_w.to_mesh(me_w)
    bm_w.free()
    wat_mat = bpy.data.materials.new('Wave seawater')
    wat_obj = bpy.data.objects.new('WAVES_WaterSurface', me_w)
    w.scene.collection.objects.link(wat_obj)
    w.part(wat_obj, 'WAVES_WaterSurface', wat_mat, w.root)
    wat_obj['museumWater'] = True
    wat_obj['waterDepthMetres'] = 0.032
    wat_obj['bakeAtlas'] = None

    # Surface & deep water-particle orbital spheres (`WAVES_ParticleOrb`, `WAVES_DeepOrb`, `aboveWaterFitting = True`)
    def make_orb(piv_name, r_orb, mat_core):
        p = w.pivot(piv_name, (WX0 + 0.57 * (WX1 - WX0), WY_FRONT_BL + 0.0012, WZ_MEAN), w.root)
        p['aboveWaterFitting'] = True
        bm_o = bmesh.new()
        bmesh.ops.create_uvsphere(bm_o, u_segments=16, v_segments=12, radius=r_orb)
        me_o = bpy.data.meshes.new(piv_name + '_mesh')
        bm_o.to_mesh(me_o)
        bm_o.free()
        for f in me_o.polygons:
            f.use_smooth = True
        sp = bpy.data.objects.new(piv_name + '_sphere', me_o)
        w.scene.collection.objects.link(sp)
        w.part(sp, piv_name + '_sphere', mat_core, p)
        ring = w.revolved_annulus(piv_name + '_belt', [
            (r_orb * 0.90, -r_orb * 0.22), (r_orb * 1.15, -r_orb * 0.22),
            (r_orb * 1.15, r_orb * 0.22), (r_orb * 0.90, r_orb * 0.22),
        ], w.brass_bright, p, segs=20, atlas='dynamic_brass')
        ring.rotation_euler = (pi * 0.5, 0.0, 0.0)
        w.tag_atlas(sp, 'dynamic_brass')
        return p

    make_orb('WAVES_ParticleOrb', 0.0024, w.ruby_enamel)
    make_orb('WAVES_DeepOrb', 0.0017, w.teal_enamel)


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Build 2 clickable porcelain keys & 3 riveted serif brass plaques."""
    labels = ['整体', '追踪水质点']
    xs = [0.006, 0.048]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.036, PLINTH_H + 0.0010), (0.013, 0.0095, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'WAVES_Key_{i}', (kx, -0.036, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0022, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0102, 0.0074, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pw = 0.024 if i == 0 else 0.034
        pl = w.antique_brass_plaque(
            text, (kx, -0.0456, 0.0076), pw, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'WAVES_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '波浪要素演示仪', (-0.045, -0.0456, 0.0078), 0.050, 0.0084,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='WAVES_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('WavesInstrument')
    w.root.name = 'WavesInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    sand_mat = make_seabed_material(w)
    build_wave_drive_and_dial(w)
    build_flume_tank_and_water(w, sand_mat)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/waves-instrument.glb'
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
    print('WAVES MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
