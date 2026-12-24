"""Build the 18th-century brass 6-drawer forest soil cabinet & leaching apparatus (`soil-profile-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.94 Fig. 5.17
(`森林土壤剖面及各土层特点`, right page).
Features:
- Stepped antique walnut plinth (`166 x 98 x 13 mm`) with 18 mm curved-page sole
- Left brass retort stand holding an optical glass leaching pipette (`SOIL6_Pipette`)
  & tilted front leaching-progress gauge (`SOIL6_Dial` / `SOIL6_DialPointer`)
- Center open-right brass cabinet frame enclosing 6 interlocking geological drawers
  (`SOIL6_Drawer_0..5`, local AO) following `soilProfileBoundary(i, u, v)` with turned
  brass drawer pull knobs on `+X`
- Deciduous woodland trees & shrub canopy mounted cleanly atop the organic litter drawer (`SOIL6_Drawer_0`)
- Six clickable porcelain keys (`SOIL6_Key_0..5`) & seven riveted `STSONG.TTF` brass plaques
"""
import json
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/soil-profile-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
COL = SPEC['column']

COL_CX = COL['centerX']
COL_W = COL['width']
COL_D = COL['depth']
COL_CY_BL = -COL['centerZ']
Z_BOT = COL['yBottom']
Z_TOP = COL['yTop']
SPAN_Z = Z_TOP - Z_BOT

DEPTH_BOUNDARIES = [0.0, 0.10, 0.24, 0.45, 0.70, 0.84, 1.0]


def soil_boundary(index: int, u: float, v: float = 1.0) -> float:
    if index >= 6:
        return 1.0
    depth = DEPTH_BOUNDARIES[index]
    wave = (
        sin(u * pi * 2.0 + index * 0.71) * 0.50
        + sin(u * pi * 5.0 + v * 1.3 + index) * 0.28
        + (v - 0.5) * 0.20
    )
    return depth + wave * (0.005 if index == 0 else 0.009)


def make_horizon_material(w: AntiqueWorkshop, name: str, rel_folder: str, prefix: str,
                          scale: float, tint_hex: str, rough_min=0.68, rough_max=0.94, bump_str=0.36):
    mat = w.surface(name, tint_hex, 0.0, 0.85)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    diff = w._box_tex(tree, f'{rel_folder}/{prefix}_diff_2k.jpg', scale)
    rough = w._box_tex(tree, f'{rel_folder}/{prefix}_rough_2k.jpg', scale, non_color=True)
    norm = w._box_tex(tree, f'{rel_folder}/{prefix}_nor_gl_2k.jpg', scale, non_color=True)

    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.72
    tint.inputs[7].default_value = (*linear_rgb(tint_hex), 1.0)
    links.new(diff.outputs['Color'], tint.inputs[6])
    links.new(tint.outputs[2], bsdf.inputs['Base Color'])

    rmap = nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = rough_min
    rmap.inputs['To Max'].default_value = rough_max
    links.new(rough.outputs['Color'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = bump_str
    bump.inputs['Distance'].default_value = 0.0006
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_retort_stand_and_dial(w: AntiqueWorkshop):
    """Left brass laboratory retort stand carrying angled glass leaching pipette & dial."""
    rx, ry = -0.056, COL_CY_BL
    base_d = w.cylinder('RetortBaseIron', (rx, ry, PLINTH_H + 0.0022), 0.0115, 0.0044, w.cast_iron, w.root, sides=24)
    col_rod = w.cylinder('RetortPost', (rx, ry, 0.0565), 0.0017, 0.085, w.brass_bright, w.root, sides=18)
    fin = w.cylinder('RetortFinial', (rx, ry, 0.1005), 0.0024, 0.0034, w.brass, w.root, sides=16)
    boss = w.block('RetortClampBoss', (rx, ry, 0.090), (0.0068, 0.0064, 0.0056), w.brass, w.root)
    w.knurled_thumbscrew('RetortClampScrew', (rx - 0.0048, ry, 0.090), axis='X', radius=0.0026, thickness=0.0016, parent=w.root, atlas='static_metal')
    arm = w.cylinder('RetortArm', (-0.037, ry, 0.0910), 0.0011, 0.038, w.brass, w.root, axis='X', sides=14)
    jaw = w.cylinder('RetortJawCollar', (-0.016, ry, 0.0920), 0.0036, 0.0062, w.brass_bright, w.root, axis='X', sides=18)
    jaw.rotation_euler = (0.0, -0.32, 0.0)
    for o in (base_d, col_rod, fin, boss, arm, jaw):
        w.tag_atlas(o, 'static_metal')

    # Optical glass leaching pipette above organic litter layer (`bakeAtlas = None`)
    glass_mat = bpy.data.materials.new('Soil leaching pipette glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#dff2ef'
    glass_mat['glassOpacity'] = 0.08
    pip = w.revolved_annulus('SOIL6_Pipette', [
        (0.00025, -0.015), (0.00075, -0.010), (0.0025, -0.003), (0.0025, 0.014),
        (0.0018, 0.018), (0.0014, 0.018), (0.0014, -0.003), (0.0004, -0.015),
    ], glass_mat, w.root, segs=24, atlas=None)
    pip['bakeAtlas'] = None
    pip.location = (-0.011, COL_CY_BL, 0.0905)
    pip.rotation_euler = (0.0, 1.25, 0.0)

    # Front-left dial gauge (`SOIL6_Dial` + `SOIL6_DialPointer`)
    dx, dy_bl, dz = -0.056, -0.025, 0.0265
    dial = w.pivot('SOIL6_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0076
    w.revolved_annulus('Soil6DialBezel', [
        (0.0003, -0.0020), (r_d * 1.12, -0.0020), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0018), (r_d * 0.93, 0.0018), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('Soil6DialFace', (0, 0, 0.0005), r_d * 0.93, 0.0007, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('Soil6DialPed', (0, -0.009, -0.001), 0.0013, 0.012, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'Soil6Tick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.00092),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('SOIL6_DialPointer', (0, 0, 0.0013), dial)
    w.block('Soil6Needle', (0, r_d * 0.28, 0.00012), (0.00048, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('Soil6Pin', (0, 0, 0.00018), r_d * 0.15, 0.00075, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_cabinet_frame_and_drawers(w: AntiqueWorkshop, layer_mats, canopy_mats):
    """Open-right brass sample frame & 6 Cycles-baked horizon drawers (`SOIL6_Drawer_0..5`)."""
    x_l = COL_CX - COL_W * 0.5 - 0.0015
    y_f = COL_CY_BL - COL_D * 0.5 - 0.0012
    y_b = COL_CY_BL + COL_D * 0.5 + 0.0012

    # Base walnut cradle & left/rear brass frame (open on `+X` and front `-Y_bl` for inspection)
    cradle = w.block('CabinetCradleWalnut', (COL_CX + 0.003, COL_CY_BL, 0.0155), (COL_W + 0.012, COL_D + 0.006, 0.0055), w.wood, w.root)
    w.tag_atlas(cradle, 'static_wood')
    for py_tag, py in [('F', y_f), ('B', y_b)]:
        post = w.cylinder(f'CabLeftPost_{py_tag}', (x_l, py, 0.5 * (Z_BOT + Z_TOP)), 0.0015, SPAN_Z + 0.004, w.brass_bright, w.root, sides=16)
        fin = w.cylinder(f'CabLeftFin_{py_tag}', (x_l, py, Z_TOP + 0.0035), 0.0021, 0.0028, w.brass, w.root, sides=14)
        w.tag_atlas(post, 'static_metal')
        w.tag_atlas(fin, 'static_metal')
    # Rear brass stanchion + base track plate
    back_brace = w.block('CabBackBrace', (COL_CX, y_b, 0.5 * (Z_BOT + Z_TOP)), (COL_W + 0.004, 0.0016, SPAN_Z + 0.002), w.brass, w.root)
    back_brace.rotation_euler = (0, 0, 0)
    # Keep rear brace narrow strip (`6 mm` center bar) so drawer backs still frame cleanly
    back_brace.dimensions = (0.0045, 0.0018, SPAN_Z + 0.002)
    bot_plate = w.block('CabFloorPlate', (COL_CX, COL_CY_BL, Z_BOT - 0.0005), (COL_W + 0.004, COL_D + 0.004, 0.0010), w.brass, w.root)
    w.tag_atlas(back_brace, 'static_metal')
    w.tag_atlas(bot_plate, 'static_metal')

    nx, ny = 24, 14
    trunk_mat, foliage_a, foliage_b = canopy_mats
    for k in range(6):
        dpiv = w.pivot(f'SOIL6_Drawer_{k}', (COL_CX, COL_CY_BL, 0.0), w.root)
        bm = bmesh.new()
        top_g = [[None] * (ny + 1) for _ in range(nx + 1)]
        bot_g = [[None] * (ny + 1) for _ in range(nx + 1)]
        for ix in range(nx + 1):
            u = ix / nx
            x = (u - 0.5) * COL_W
            for iy in range(ny + 1):
                v = iy / ny
                y_bl = (0.5 - v) * COL_D
                z_t = Z_TOP - soil_boundary(k, u, v) * SPAN_Z
                z_b = Z_TOP - soil_boundary(k + 1, u, v) * SPAN_Z
                top_g[ix][iy] = bm.verts.new((x, y_bl, z_t))
                bot_g[ix][iy] = bm.verts.new((x, y_bl, z_b))
        for ix in range(nx):
            for iy in range(ny):
                ft = bm.faces.new((top_g[ix][iy], top_g[ix + 1][iy], top_g[ix + 1][iy + 1], top_g[ix][iy + 1]))
                ft.smooth = True
                bm.faces.new((bot_g[ix][iy], bot_g[ix][iy + 1], bot_g[ix + 1][iy + 1], bot_g[ix + 1][iy]))
        for ix in range(nx):
            bm.faces.new((top_g[ix][0], bot_g[ix][0], bot_g[ix + 1][0], top_g[ix + 1][0]))
            bm.faces.new((top_g[ix][ny], top_g[ix + 1][ny], bot_g[ix + 1][ny], bot_g[ix][ny]))
        for iy in range(ny):
            bm.faces.new((top_g[0][iy], top_g[0][iy + 1], bot_g[0][iy + 1], bot_g[0][iy]))
            bm.faces.new((top_g[nx][iy], bot_g[nx][iy], bot_g[nx][iy + 1], top_g[nx][iy + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f'SOIL6_HorizonMesh_{k}')
        bm.to_mesh(me)
        bm.free()

        hor = bpy.data.objects.new(f'SOIL6_Horizon_{k}', me)
        w.scene.collection.objects.link(hor)
        w.part(hor, f'SOIL6_Horizon_{k}', layer_mats[k], dpiv)
        w.tag_atlas(hor, 'nature')

        # Right-side brass drawer tab + turned miniature brass pull knob (`local x = +COL_W*0.5`)
        z_mid = Z_TOP - 0.5 * (soil_boundary(k, 1.0, 0.5) + soil_boundary(k + 1, 1.0, 0.5)) * SPAN_Z
        plate = w.block(f'DrawerEsc_{k}', (COL_W * 0.5 + 0.0005, 0.0, z_mid), (0.0010, 0.0065, 0.0038), w.brass, dpiv)
        knob_neck = w.cylinder(f'DrawerNeck_{k}', (COL_W * 0.5 + 0.0020, 0.0, z_mid), 0.0008, 0.0022, w.brass, dpiv, axis='X', sides=14)
        knob_head = w.cylinder(f'DrawerKnob_{k}', (COL_W * 0.5 + 0.0036, 0.0, z_mid), 0.0016, 0.0018, w.brass_bright, dpiv, axis='X', sides=18)
        for o in (plate, knob_neck, knob_head):
            w.tag_atlas(o, 'dynamic_brass')

        # Forest trees & undergrowth canopy mounted atop `SOIL6_Drawer_0` (`有机层`)
        if k == 0:
            tree_specs = [
                (-0.011, 0.004, 0.0135, foliage_a),
                (0.011, -0.003, 0.0115, foliage_b),
                (0.001, 0.006, 0.0095, foliage_a),
            ]
            for ti, (tx, ty, th, f_mat) in enumerate(tree_specs):
                z_g = Z_TOP - soil_boundary(0, tx / COL_W + 0.5, 0.5 - ty / COL_D) * SPAN_Z
                tr = w.cylinder(f'ForestTrunk_{ti}', (tx, ty, z_g + th * 0.34), 0.0009, th * 0.72, trunk_mat, dpiv, sides=12)
                w.tag_atlas(tr, 'nature')
                # Sculpted jagged 4-lobe foliage cluster per tree (avoiding smooth sphere marbles)
                clumps = [(0.0, 0.0, 0.78, 0.0046), (-0.0025, 0.0012, 0.68, 0.0034), (0.0024, -0.0010, 0.66, 0.0033)]
                for ci, (dx_c, dy_c, h_f, rad) in enumerate(clumps):
                    bm_c = bmesh.new()
                    bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=rad)
                    for vi, v in enumerate(bm_c.verts):
                        ang = v.co.x * 420.0 + v.co.y * 360.0 + ti + ci
                        v.co *= (0.82 + 0.34 * abs(sin(ang)))
                        v.co.z *= 0.85
                    me_c = bpy.data.meshes.new(f'ForestLeaf_{ti}_{ci}')
                    bm_c.to_mesh(me_c)
                    bm_c.free()
                    lf = bpy.data.objects.new(f'ForestLeaf_{ti}_{ci}', me_c)
                    lf.location = (tx + dx_c, ty + dy_c, z_g + th * h_f)
                    w.scene.collection.objects.link(lf)
                    w.part(lf, f'ForestLeaf_{ti}_{ci}', f_mat, dpiv)
                    w.tag_atlas(lf, 'nature')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Build 6 porcelain horizon keys & 7 riveted serif brass plaques."""
    labels = ['有机层', '腐殖质层', '淋溶层', '淀积层', '母质层', '母岩层']
    xs = [-0.022, -0.004, 0.014, 0.032, 0.050, 0.068]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0375, PLINTH_H + 0.0010), (0.0115, 0.0090, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'SOIL6_Key_{i}', (kx, -0.0375, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0020, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0090, 0.0070, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0482, 0.0076), 0.0172, 0.0076,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'SOIL6_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '森林土壤剖面仪', (-0.055, -0.0482, 0.0078), 0.044, 0.0082,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='SOIL6_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('SoilProfileInstrument')
    w.root.name = 'SoilProfileInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)

    layer_mats = [
        make_horizon_material(w, 'Horizon0_Organic', 'brown_mud_03', 'brown_mud_03', 28.0, '5a533c', 0.76, 0.96, 0.42),
        make_horizon_material(w, 'Horizon1_Humus', 'brown_mud_dry', 'brown_mud_dry', 26.0, '443528', 0.72, 0.94, 0.36),
        make_horizon_material(w, 'Horizon2_Leached', 'coast_sand_01', 'coast_sand_01', 26.0, 'dfd4ba', 0.68, 0.90, 0.28),
        make_horizon_material(w, 'Horizon3_Illuvial', 'excavated_soil_wall', 'excavated_soil_wall', 22.0, 'b87b52', 0.68, 0.92, 0.38),
        make_horizon_material(w, 'Horizon4_ParentMat', 'bicolour_gravel', 'bicolour_gravel', 24.0, 'c4b08b', 0.70, 0.94, 0.42),
        make_horizon_material(w, 'Horizon5_Bedrock', 'bicolour_gravel', 'bicolour_gravel', 18.0, '7f7c72', 0.74, 0.96, 0.45),
    ]
    trunk_mat = w._make_enamel('ForestTrunkBark', '543d28', '352417', 0.0, 0.85)
    trunk_mat['museumFinish'] = 'soil'
    foliage_a = w._make_enamel('ForestCanopyOlive', '4d683d', '2e4024', 0.0, 0.82)
    foliage_a['museumFinish'] = 'soil'
    foliage_b = w._make_enamel('ForestCanopyMoss', '668049', '3f532b', 0.0, 0.82)
    foliage_b['museumFinish'] = 'soil'

    build_retort_stand_and_dial(w)
    build_cabinet_frame_and_drawers(w, layer_mats, (trunk_mat, foliage_a, foliage_b))
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/soil-profile-instrument.glb'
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
    print('SOIL PROFILE MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
