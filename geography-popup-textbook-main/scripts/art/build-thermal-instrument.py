"""Build the 18th-century brass thermal convection apparatus (`thermal-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.41 Fig. 2.11 (`大气热力环流的形成`).
Features:
- Stepped antique walnut plinth (`156 x 82 x 13 mm`) with 18 mm curved-page sole
- Arched verdigris cast-iron & brass hearth cradle leaving open center bay
- Central turned brass alcohol spirit lamp + animated amber flame (`THERMAL_Flame`)
- Elevated brass-framed optical glass convection chamber (`B 冷 - A 暖 - C 冷`)
- Central hammered burnished copper heating pan + flanking copper ice-cube basins
- Six matched aneroid brass barometers (near-surface `B/A/C` & upper-air `B/A/C`)
- Riveted aged-brass plaques (`大气热力环流仪`, `B 冷`, `A 暖`, `C 冷`) in `STSONG.TTF`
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

SPEC = json.loads((ROOT / 'src/assets/thermal-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']

CH_X0, CH_X1 = -0.064, 0.064
CH_Y0, CH_Y1 = -0.022, 0.018
CH_YC = 0.5 * (CH_Y0 + CH_Y1)  # -0.002 -> +0.002 in glTF
CH_Z0, CH_Z1 = 0.0430, 0.0970
COL_B_X, COL_A_X, COL_C_X = -0.043, 0.0, 0.043


def make_ice_material(w: AntiqueWorkshop):
    mat = w.surface('Glacial frost ice', 'cfe7ef', 0.02, 0.14)
    mat['museumFinish'] = 'enamel'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 95.0
    noise.inputs['Detail'].default_value = 6.0
    coord = nodes.new('ShaderNodeTexCoord')
    links.new(coord.outputs['Object'], noise.inputs['Vector'])

    mix_c = nodes.new('ShaderNodeMix')
    mix_c.data_type = 'RGBA'
    mix_c.inputs[6].default_value = (*linear_rgb('88b8c9'), 1.0)
    mix_c.inputs[7].default_value = (*linear_rgb('e8f6fa'), 1.0)
    links.new(noise.outputs['Fac'], mix_c.inputs[0])
    links.new(mix_c.outputs[2], bsdf.inputs['Base Color'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.22
    bump.inputs['Distance'].default_value = 0.0005
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_hearth_cradle_and_chamber(w: AntiqueWorkshop, ice_mat):
    """Build cast-iron/brass cradle legs, brass-framed glass chamber, copper heat pan & ice pans."""
    # Flanking ornate cast-iron brackets leaving central hearth fully open for the spirit lamp
    for side, cx in [('Left', -0.053), ('Right', 0.053)]:
        w.ornate_cast_bracket(
            f'HearthBracket_{side}', cx, CH_YC, PLINTH_H, CH_Z0,
            span_x=0.026, depth_y=0.032, mat=w.cast_iron, parent=w.root, atlas='static_metal',
        )

    # Open-center machined brass bed frame under the glass chamber
    rail_len = CH_X1 - CH_X0 + 0.005
    for y_tag, ry in [('Front', CH_Y0 - 0.001), ('Back', CH_Y1 + 0.001)]:
        rail = w.block(f'BedRail_{y_tag}', (0.0, ry, CH_Z0 - 0.0012), (rail_len, 0.0038, 0.0026), w.brass, w.root)
        w.tag_atlas(rail, 'static_metal')
    for x_tag, rx in [('Left', -0.044), ('Right', 0.044)]:
        wing = w.block(f'BedWing_{x_tag}', (rx, CH_YC, CH_Z0 - 0.0010), (0.044, CH_Y1 - CH_Y0 + 0.002, 0.0020), w.brass, w.root)
        w.tag_atlas(wing, 'static_metal')

    # Chamber floor slate plates flanking center burner collar (`w.cast_iron`)
    for side, fx in [('Left', -0.043), ('Right', 0.043)]:
        tray_pan = w.revolved_annulus(f'IceBasinCopper_{side}', [
            (0.0, CH_Z0),
            (0.0145, CH_Z0),
            (0.0155, CH_Z0 + 0.0036),
            (0.0138, CH_Z0 + 0.0038),
            (0.0132, CH_Z0 + 0.0010),
            (0.0, CH_Z0 + 0.0010),
        ], w.copper, w.root, segs=32, atlas='static_metal')
        tray_pan.location = (fx, CH_YC, 0.0)

        # Angular frosted ice cubes clustered in copper basin
        for i in range(9):
            a = i * 2.39996
            rad = 0.0036 + (i % 3) * 0.0025 if i > 0 else 0.0
            cx = fx + rad * cos(a)
            cy = CH_YC + rad * sin(a) * 0.85
            cz = CH_Z0 + 0.0028 + (i % 2) * 0.0014
            cube_sz = 0.0040 + (i % 3) * 0.0008
            ice = w.block(f'IceCube_{side}_{i}', (cx, cy, cz),
                          (cube_sz, cube_sz * 0.88, cube_sz * 0.82), ice_mat, w.root)
            ice.rotation_euler = (0.25 * sin(i * 1.7), 0.30 * cos(i * 2.1), i * 0.85)
            bev = ice.modifiers.new('IceBev', 'BEVEL')
            bev.width, bev.segments = 0.00045, 2
            w.tag_atlas(ice, 'static_metal')

    # Central hammered burnished copper heat plate above spirit burner
    hot_pan = w.revolved_annulus('THERMAL_HotPlate', [
        (0.0, CH_Z0 - 0.0002),
        (0.0155, CH_Z0 - 0.0002),
        (0.0168, CH_Z0 + 0.0032),
        (0.0148, CH_Z0 + 0.0036),
        (0.0138, CH_Z0 + 0.0014),
        (0.0, CH_Z0 + 0.0014),
    ], w.copper, w.root, segs=40, atlas='static_metal')
    hot_pan.location = (COL_A_X, CH_YC, 0.0)

    # Unbaked glowing central copper core disc (metallic sheen + subtle ember glow at runtime)
    core_mat = w.surface('Heated copper core', 'c86f3b', 0.92, 0.24)
    core = w.cylinder('THERMAL_HotCore', (COL_A_X, CH_YC, CH_Z0 + 0.0020), 0.0112, 0.0012, core_mat, w.root, sides=32)
    core['bakeAtlas'] = None

    # Four corner brass posts + turned ball finials + top brass gallery cornice
    h_box = CH_Z1 - CH_Z0
    z_mid = 0.5 * (CH_Z0 + CH_Z1)
    for px in (CH_X0, CH_X1):
        for py in (CH_Y0, CH_Y1):
            post = w.cylinder(f'ChamberPost_{px:.3f}_{py:.3f}', (px, py, z_mid), 0.0019, h_box, w.brass_bright, w.root, sides=20)
            col_top = w.cylinder(f'PostCap_{px:.3f}_{py:.3f}', (px, py, CH_Z1 + 0.0015), 0.0026, 0.0018, w.brass, w.root, sides=20)
            fin = w.cylinder(f'PostFinial_{px:.3f}_{py:.3f}', (px, py, CH_Z1 + 0.0036), 0.0016, 0.0026, w.brass_bright, w.root, sides=16)
            for o in (post, col_top, fin):
                w.tag_atlas(o, 'static_metal')

    # Rear slender brass mullions framing B/A/C columns cleanly
    for mx in (-0.022, 0.022):
        mul = w.cylinder(f'RearMullion_{mx:.3f}', (mx, CH_Y1, z_mid), 0.0011, h_box, w.brass, w.root, sides=16)
        w.tag_atlas(mul, 'static_metal')

    # Upper cornice rails + brass roof vent rosette at center
    for y_tag, ry in [('Front', CH_Y0 - 0.0005), ('Back', CH_Y1 + 0.0005)]:
        tr = w.block(f'TopRail_{y_tag}', (0.0, ry, CH_Z1 + 0.0006), (rail_len, 0.0032, 0.0026), w.brass, w.root)
        w.tag_atlas(tr, 'static_metal')
    for x_tag, rx in [('Left', CH_X0), ('Right', CH_X1)]:
        sr = w.block(f'TopSideRail_{x_tag}', (rx, CH_YC, CH_Z1 + 0.0006), (0.0032, CH_Y1 - CH_Y0 + 0.003, 0.0026), w.brass, w.root)
        w.tag_atlas(sr, 'static_metal')
    vent = w.revolved_annulus('TopBrassVent', [
        (0.006, CH_Z1 + 0.0004),
        (0.011, CH_Z1 + 0.0004),
        (0.011, CH_Z1 + 0.0020),
        (0.008, CH_Z1 + 0.0028),
        (0.005, CH_Z1 + 0.0028),
        (0.005, CH_Z1 + 0.0004),
    ], w.brass_bright, w.root, segs=32, atlas='static_metal')
    vent.location = (0.0, CH_YC, 0.0)

    # Crystal-clear optical glass panes (`bakeAtlas = None`, `museumFinish = 'glass'`)
    glass_mat = bpy.data.materials.new('Thermal chamber glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#e6f3f1'
    glass_mat['glassOpacity'] = 0.048

    w.block('THERMAL_GlassFront', (0.0, CH_Y0, z_mid), (CH_X1 - CH_X0 - 0.002, 0.0008, h_box - 0.002), glass_mat, w.root)
    w.block('THERMAL_GlassBack', (0.0, CH_Y1, z_mid), (CH_X1 - CH_X0 - 0.002, 0.0008, h_box - 0.002), glass_mat, w.root)
    w.block('THERMAL_GlassTop', (0.0, CH_YC, CH_Z1), (CH_X1 - CH_X0 - 0.002, CH_Y1 - CH_Y0 - 0.002, 0.0008), glass_mat, w.root)
    for x_tag, px in [('Left', CH_X0), ('Right', CH_X1)]:
        w.block(f'THERMAL_Glass{x_tag}', (px, CH_YC, z_mid), (0.0008, CH_Y1 - CH_Y0 - 0.002, h_box - 0.002), glass_mat, w.root)


def build_spirit_lamp_and_flame(w: AntiqueWorkshop):
    """Central 18th-century brass alcohol spirit burner (`THERMAL_Lamp`) + animated flame (`THERMAL_Flame`)."""
    lamp = w.pivot('THERMAL_Lamp', (0.0, CH_YC, 0.0), w.root)
    z0 = PLINTH_H
    fount = w.revolved_annulus('SpiritLampFount', [
        (0.0, z0),
        (0.0152, z0),
        (0.0160, z0 + 0.0022),
        (0.0148, z0 + 0.0075),
        (0.0075, z0 + 0.0112),
        (0.0042, z0 + 0.0128),
        (0.0048, z0 + 0.0162),
        (0.0022, z0 + 0.0165),
        (0.0018, z0 + 0.0110),
        (0.0, z0 + 0.0110),
    ], w.brass_bright, lamp, segs=40, atlas='static_metal')
    # Side brass alcohol filler cap
    cap = w.cylinder('SpiritFillerCap', (-0.0105, -0.0045, z0 + 0.0106), 0.0025, 0.0026, w.brass, lamp, sides=20)
    cap.rotation_euler = (0.2, -0.35, 0.0)
    w.tag_atlas(cap, 'static_metal')

    # Knurled wick regulator wheel on the right front side
    w.knurled_thumbscrew('WickAdjuster', (0.0092, -0.0048, z0 + 0.0138), axis='Y',
                         radius=0.0028, thickness=0.0016, mat=w.brass_bright, parent=lamp, atlas='static_metal')

    # Cotton wick tip
    wick = w.cylinder('CottonWick', (0.0, 0.0, z0 + 0.0168), 0.0016, 0.0028, w.engraving, lamp, sides=16)
    w.tag_atlas(wick, 'static_metal')

    # Unbaked emissive teardrop flame (`THERMAL_Flame` EMPTY pivot at wick top)
    flame_piv = w.pivot('THERMAL_Flame', (0.0, 0.0, z0 + 0.0176), lamp)

    def make_flame_teardrop(name, rad, height, hex_col, emit_hex, opacity):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=1.0)
        for v in bm.verts:
            z_u = (v.co.z + 1.0) * 0.5  # [0..1]
            taper = max(0.08, (1.0 - z_u) ** 0.72) if z_u > 0.25 else (0.7 + 0.3 * z_u / 0.25)
            v.co.x *= rad * taper
            v.co.y *= rad * taper
            v.co.z = z_u * height
        me = bpy.data.meshes.new(name + '_me')
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = True
        mat = w.surface(name + '_mat', hex_col, 0.0, 0.25)
        mat.use_backface_culling = False
        bsdf = mat.node_tree.nodes['Principled BSDF']
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = (*linear_rgb(emit_hex), 1.0)
            bsdf.inputs['Emission Strength'].default_value = 3.2
        if opacity < 0.99:
            mat.blend_method = 'BLEND'
            bsdf.inputs['Alpha'].default_value = opacity
        obj = bpy.data.objects.new(name, me)
        w.scene.collection.objects.link(obj)
        w.part(obj, name, mat, flame_piv)
        obj['bakeAtlas'] = None
        return obj

    make_flame_teardrop('THERMAL_FlameOuter', 0.0034, 0.0102, 'ff962e', 'ff7214', 0.78)
    make_flame_teardrop('THERMAL_FlameCore', 0.0018, 0.0068, 'fff2ba', 'ffdf78', 0.98)


def build_barometer_dial(w: AntiqueWorkshop, name_prefix, pos_bl, radius, tilt_x, atlas='static_metal'):
    """Construct a matched miniature brass barometer with ivory dial, H/L dots & blued-steel needle."""
    dial = w.pivot(f'{name_prefix}Dial', pos_bl, w.root)
    dial.rotation_euler = (tilt_x, 0.0, 0.0)

    w.revolved_annulus(f'{name_prefix}Bezel', [
        (0.0, -0.0022),
        (radius * 1.12, -0.0022),
        (radius * 1.14, 0.0012),
        (radius * 1.04, 0.0019),
        (radius * 0.93, 0.0019),
        (radius * 0.93, 0.0004),
        (0.0, 0.0004),
    ], w.brass, dial, segs=32, atlas=atlas)

    face = w.cylinder(f'{name_prefix}Face', (0.0, 0.0, 0.0005), radius * 0.93, 0.0007, w.ivory_enamel, dial, sides=32)
    stem = w.cylinder(f'{name_prefix}Stem', (0.0, -radius * 0.92, -0.0010), 0.00095, 0.0045, w.brass, dial, axis='Y', sides=14)
    w.tag_atlas(face, atlas)
    w.tag_atlas(stem, atlas)

    # Radial scale ticks (-115 deg Left = Low, +115 deg Right = High)
    for t_i in range(9):
        a = -0.64 * pi + t_i * (1.28 * pi / 8.0)
        tick_mat = w.engraving if t_i not in (0, 8) else (w.teal_enamel if t_i == 0 else w.ruby_enamel)
        thick_w = 0.00024 if t_i not in (0, 4, 8) else 0.00040
        tk = w.block(f'{name_prefix}Tick_{t_i}', (radius * 0.72 * sin(a), radius * 0.72 * cos(a), 0.00092),
                     (thick_w, radius * 0.22, 0.00016), tick_mat, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, atlas)

    # Low/High colored enamel index jewels on left & right shoulders
    for tag, sx, j_mat in [('LowJewel', -0.58, w.teal_enamel), ('HighJewel', 0.58, w.ruby_enamel)]:
        jw = w.cylinder(f'{name_prefix}{tag}', (radius * sx, -radius * 0.28, 0.00095),
                        radius * 0.11, 0.00024, j_mat, dial, sides=16)
        w.tag_atlas(jw, atlas)

    # Pivoting blued-steel needle (points +Y_bl = 12 o'clock neutral; rotates around pointer.rotation.y in glTF)
    ptr = w.pivot(f'{name_prefix}Pointer', (0.0, 0.0, 0.00130), dial)
    needle = w.block(f'{name_prefix}Needle', (0.0, radius * 0.28, 0.00012),
                     (0.00048, radius * 0.74, 0.00022), w.blued_steel, ptr)
    cap = w.cylinder(f'{name_prefix}Pin', (0.0, 0.0, 0.00018), radius * 0.14, 0.0007, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_named_barometers(w: AntiqueWorkshop):
    """Build 6 symmetrical aneroid barometers (`LowDial_{B,A,C}` and `HighDial_{B,A,C}`)."""
    for col_id, cx in [('B', COL_B_X), ('A', COL_A_X), ('C', COL_C_X)]:
        build_barometer_dial(w, f'THERMAL_Low{col_id}_', (cx, CH_Y0 - 0.0040, CH_Z0 + 0.0068), 0.0068, pi * 0.43)
        build_barometer_dial(w, f'THERMAL_High{col_id}_', (cx, CH_Y0 - 0.0032, CH_Z1 + 0.0018), 0.0064, pi * 0.45)

    for obj in list(w.root.children_recursive):
        for prefix in ('Low', 'High'):
            for col_id in ('B', 'A', 'C'):
                src_d = f'THERMAL_{prefix}{col_id}_Dial'
                dst_d = f'THERMAL_{prefix}Dial_{col_id}'
                src_p = f'THERMAL_{prefix}{col_id}_Pointer'
                dst_p = f'THERMAL_{prefix}Pointer_{col_id}'
                if obj.name == src_d:
                    obj.name = dst_d
                elif obj.name == src_p:
                    obj.name = dst_p


def build_plaques(w: AntiqueWorkshop):
    """Mount 3 column plaques (`B 冷`, `A 暖`, `C 冷`) + main front nameplate (`大气热力环流仪`)."""
    # Front base easel rail plaques for columns B, A, C
    for idx, (col_id, text, cx) in enumerate([('B', 'B 冷', COL_B_X), ('A', 'A 暖', COL_A_X), ('C', 'C 冷', COL_C_X)]):
        easel = w.block(f'ColEasel_{col_id}', (cx, -0.0295, PLINTH_H + 0.0016), (0.020, 0.0042, 0.0038), w.wood, w.root)
        w.tag_atlas(easel, 'static_wood')
        pl = w.antique_brass_plaque(
            text, (cx, -0.0315, PLINTH_H + 0.0042), 0.0185, 0.0066,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'THERMAL_ColPlaque_{col_id}',
        )
        pl.rotation_euler = (pi * 0.36, 0.0, 0.0)

    # Center front walnut apron title nameplate
    title_pl = w.antique_brass_plaque(
        '大气热力环流仪', (0.0, -0.0402, 0.0080), 0.052, 0.0092,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='THERMAL_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.45, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('ThermalInstrument')
    w.root.name = 'ThermalInstrument'

    # 1. Stepped classical walnut plinth (156 x 82 x 13 mm)
    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)

    # 2. Chamber, cast brackets, copper pans, frosted ice & optical glass
    ice_mat = make_ice_material(w)
    build_hearth_cradle_and_chamber(w, ice_mat)

    # 3. Brass spirit burner & animated flame
    build_spirit_lamp_and_flame(w)

    # 4. Six barometer dials + plaques
    build_named_barometers(w)
    build_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/thermal-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1536, 'ao': 'static'},
            'static_wood': {'res': 1024, 'ao': 'static'},
            'dynamic_brass': {'res': 1024, 'ao': 'local'},
            'plaques': {'res': 1024, 'ao': 'static'},
        },
        samples=16,
    )
    print('THERMAL MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
