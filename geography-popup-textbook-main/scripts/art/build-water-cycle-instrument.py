"""Build the 18th-century brass hydrological cycle watershed apparatus (`water-cycle-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.52 right
(`水循环`, Fig. 3.2).
Features:
- Stepped antique walnut plinth (`168 x 98 x 13 mm`) with 18 mm curved-page sole
- Authentic sculpted alpine watershed terrain (`WATER_Land`, `nature` Cycles-baked)
  loaded verbatim from `waterCycleLandMesh(42, 24)` in `src/textbook-water-cycle-model.ts`,
  complete with incised river canyon, groundwater strata cutaway, & conifer clusters
- Continuous refractive alpine stream & ocean basin (`WATER_River`, `WATER_Sea`,
  `museumWater = True`) inside brass-post optical glass retaining frames
- Independent local-AO land & sea cloud clusters (`WATER_LandCloud`, `WATER_SeaCloud`)
  mounted beneath slender rear brass suspension arches
- Left cast-iron cradle, turned walnut crank (`WATER_Crank`, `WATER_Grip`), spur drive
  gear (`WATER_Gear`), tilted cycle progress dial (`WATER_Dial` / `WATER_DialPointer`), &
  front graduated ivory/brass slider bar (`WATER_Cursor`)
- Three clickable porcelain keys (`WATER_Key_0..2`) & four riveted `STSONG.TTF` plaques
"""
import json
import subprocess
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/water-cycle-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
MOD = SPEC['model']
TRACK = SPEC['track']

OX, OZ_GLTF = MOD['originX'], MOD['originZ']
SX, SY, SZ = MOD['scaleX'], MOD['scaleY'], MOD['scaleZ']
Y_BASE = MOD['yBase']


def to_bl(xm: float, ym: float, zm: float):
    x_bl = OX + (xm - 50.0) * SX
    z_gltf = OZ_GLTF + (zm - 29.0) * SZ
    z_bl = Y_BASE + ym * SY
    return (x_bl, -z_gltf, z_bl)


def load_water_cycle_via_node():
    """Extract watershed, river, sea, plant, & cloud meshes from src/textbook-water-cycle-model.ts."""
    js = r"""
    const ts = require('./node_modules/typescript');
    const fs = require('fs');
    const vm = require('vm');
    const code = ts.transpileModule(
      fs.readFileSync('src/textbook-water-cycle-model.ts', 'utf8'),
      { compilerOptions: { module: 1, target: 9 } },
    ).outputText;
    const mod = { exports: {} };
    vm.runInNewContext(code, { exports: mod.exports, module: mod, Math, Array, Object, Number, Boolean, Set, Map, String, require: () => ({}) });
    const plants = mod.exports.WATER_CYCLE_PLANTS.map(([px, pz]) => [px, mod.exports.waterCycleTerrainHeight(px, pz), pz]);
    console.log(JSON.stringify({
      land: mod.exports.waterCycleLandMesh(42, 24),
      sea: mod.exports.waterCycleSeaMesh(),
      river: mod.exports.waterCycleRiverMesh(),
      clouds: mod.exports.WATER_CYCLE_CLOUD_PARTS,
      plants,
    }));
    """
    proc = subprocess.run(
        ['node', '-e', js],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding='utf-8',
        check=True,
    )
    return json.loads(proc.stdout)


def make_watershed_material(w: AntiqueWorkshop):
    mat = w.surface('Watershed rock and highland', '9c9a76', 0.0, 0.86)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    diff = w._box_tex(tree, 'brown_mud_dry/brown_mud_dry_diff_2k.jpg', 28.0)
    norm = w._box_tex(tree, 'brown_mud_dry/brown_mud_dry_nor_gl_2k.jpg', 28.0, non_color=True)
    rough = w._box_tex(tree, 'brown_mud_dry/brown_mud_dry_rough_2k.jpg', 28.0, non_color=True)

    # Blend warm limestone-ochre cutaway with subtle upland mossy green by object height
    geom = nodes.new('ShaderNodeNewGeometry')
    sep_xyz = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geom.outputs['Position'], sep_xyz.inputs['Vector'])
    h_ramp = nodes.new('ShaderNodeMapRange')
    h_ramp.inputs['From Min'].default_value = Y_BASE + 9.0 * SY
    h_ramp.inputs['From Max'].default_value = Y_BASE + 24.0 * SY
    links.new(sep_xyz.outputs['Z'], h_ramp.inputs['Value'])

    col_mix = nodes.new('ShaderNodeMix')
    col_mix.data_type = 'RGBA'
    col_mix.inputs[6].default_value = (*linear_rgb('bfa87f'), 1.0)
    col_mix.inputs[7].default_value = (*linear_rgb('7f9968'), 1.0)
    links.new(h_ramp.outputs['Result'], col_mix.inputs[0])

    mult = nodes.new('ShaderNodeMix')
    mult.data_type = 'RGBA'
    mult.blend_type = 'MULTIPLY'
    mult.inputs[0].default_value = 0.68
    links.new(diff.outputs['Color'], mult.inputs[6])
    links.new(col_mix.outputs[2], mult.inputs[7])
    links.new(mult.outputs[2], bsdf.inputs['Base Color'])

    rmap = nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.64
    rmap.inputs['To Max'].default_value = 0.92
    links.new(rough.outputs['Color'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.36
    bump.inputs['Distance'].default_value = 0.0005
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_indexed_mesh(w: AntiqueWorkshop, name: str, raw_mesh, mat, atlas=None, is_water: bool = False, inset_z: bool = False):
    pos = raw_mesh['positions']
    idx = raw_mesh['indices']
    bm = bmesh.new()
    verts = []
    for i in range(0, len(pos), 3):
        xm, ym, zm = pos[i], pos[i + 1], pos[i + 2]
        if inset_z:
            zm = max(8.35, min(49.65, zm))
        verts.append(bm.verts.new(to_bl(xm, ym, zm)))
    seen = set()
    for i in range(0, len(idx), 3):
        a, b, c = idx[i], idx[i + 1], idx[i + 2]
        if len({a, b, c}) < 3:
            continue
        fk = tuple(sorted((a, b, c)))
        if fk not in seen:
            seen.add(fk)
            try:
                f = bm.faces.new((verts[a], verts[b], verts[c]))
                f.smooth = True
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + 'Mesh')
    bm.to_mesh(me)
    bm.free()
    me.update()
    obj = bpy.data.objects.new(name, me)
    w.scene.collection.objects.link(obj)
    w.part(obj, name, mat, w.root)
    if is_water:
        obj['museumWater'] = True
        obj['waterDepthMetres'] = 0.018
        obj['bakeAtlas'] = None
    elif atlas:
        w.tag_atlas(obj, atlas)
    return obj


def build_watershed_and_clouds(w: AntiqueWorkshop, data, land_mat):
    """Build watershed land, sea, river, glass basin frame, pines, & pivoted clouds."""
    x0, _, z0 = to_bl(4.0, 0.4, 50.0)
    x1, _, z1 = to_bl(97.0, 0.4, 8.0)
    y_front_bl = to_bl(50.0, 0.4, 50.0)[1]
    y_back_bl = to_bl(50.0, 0.4, 8.0)[1]
    tcx, tcy = 0.5 * (x0 + x1), 0.5 * (y_front_bl + y_back_bl)
    tw, td = x1 - x0, y_back_bl - y_front_bl

    bed_w = w.block('WatershedBedWalnut', (tcx, tcy, 0.0156), (tw + 0.005, td + 0.005, 0.0055), w.wood, w.root)
    w.tag_atlas(bed_w, 'static_wood')

    build_indexed_mesh(w, 'WATER_Land', data['land'], land_mat, atlas='nature')

    wat_sea_mat = bpy.data.materials.new('Water cycle ocean')
    build_indexed_mesh(w, 'WATER_Sea', data['sea'], wat_sea_mat, is_water=True, inset_z=True)
    wat_riv_mat = bpy.data.materials.new('Water cycle river')
    build_indexed_mesh(w, 'WATER_River', data['river'], wat_riv_mat, is_water=True, inset_z=False)

    # Pine conifer clusters at WATER_CYCLE_PLANTS
    pine_mat = w.surface('Watershed pine foliage', '4c6c46', 0.0, 0.78)
    for idx, (px, py, pz) in enumerate(data['plants']):
        base = to_bl(px, py, pz)
        tr = w.cylinder(f'PineTrunk_{idx}', (base[0], base[1], base[2] + 0.0014), 0.00045, 0.0028, w.wood, w.root, sides=8)
        bm_p = bmesh.new()
        bmesh.ops.create_cone(bm_p, cap_ends=True, cap_tris=False, segments=10, radius1=0.0022, radius2=0.00015, depth=0.0052)
        me_p = bpy.data.meshes.new(f'PineConeMesh_{idx}')
        bm_p.to_mesh(me_p)
        bm_p.free()
        cn = bpy.data.objects.new(f'PineCrown_{idx}', me_p)
        w.scene.collection.objects.link(cn)
        cn.location = (base[0], base[1], base[2] + 0.0044)
        w.part(cn, f'PineCrown_{idx}', pine_mat, w.root)
        w.tag_atlas(tr, 'static_wood')
        w.tag_atlas(cn, 'nature')

    # Brass corner stanchions & perimeter frame around ocean/watershed tray
    for px in (x0 - 0.0012, x1 + 0.0012):
        for py in (y_front_bl - 0.0012, y_back_bl + 0.0012):
            post = w.cylinder(f'WatershedPost_{px:.3f}_{py:.3f}', (px, py, 0.0245), 0.0014, 0.0155, w.brass_bright, w.root, sides=14)
            fin = w.cylinder(f'WatershedFin_{px:.3f}_{py:.3f}', (px, py, 0.0332), 0.0019, 0.0022, w.brass, w.root, sides=14)
            w.tag_atlas(post, 'static_metal')
            w.tag_atlas(fin, 'static_metal')
    for xs_t, rx in [('L', x0 - 0.0012), ('R', x1 + 0.0012)]:
        rb = w.block(f'WaterRimY_B_{xs_t}', (rx, tcy, 0.0185), (0.0020, td + 0.0024, 0.0016), w.brass, w.root)
        w.tag_atlas(rb, 'static_metal')
    for ys_t, ry in [('F', y_front_bl - 0.0012), ('B', y_back_bl + 0.0012)]:
        rb = w.block(f'WaterRimX_B_{ys_t}', (tcx, ry, 0.0185), (tw + 0.0024, 0.0020, 0.0016), w.brass, w.root)
        w.tag_atlas(rb, 'static_metal')

    glass_mat = bpy.data.materials.new('Watershed optical glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#dff1ef'
    glass_mat['glassOpacity'] = 0.048
    w.block('WATER_GlassFront', (tcx, y_front_bl - 0.0010, 0.0240), (tw - 0.001, 0.0007, 0.0120), glass_mat, w.root)
    w.block('WATER_GlassRight', (x1 + 0.0010, tcy, 0.0240), (0.0007, td - 0.001, 0.0120), glass_mat, w.root)

    # Rear brass cloud gantry uprights holding sculpted land & sea clouds (`WATER_LandCloud`, `WATER_SeaCloud`)
    cloud_mat = w.surface('Water cycle cloud ceramic', 'f3efe3', 0.0, 0.80)
    cloud_mat['museumFinish'] = 'ceramic'
    for cname, center, lobes in [
        ('WATER_LandCloud', (32.0, 50.0, 37.0), data['clouds']['land']),
        ('WATER_SeaCloud', (82.0, 50.0, 36.0), data['clouds']['sea']),
    ]:
        c_bl = to_bl(*center)
        # Rear brass suspension post connecting plinth rear up to cloud cluster height
        st = w.cylinder(f'{cname}Post', (c_bl[0], y_back_bl + 0.0038, 0.5 * (PLINTH_H + c_bl[2])), 0.0010, c_bl[2] - PLINTH_H, w.brass, w.root, sides=12)
        arm = w.block(f'{cname}Arm', (c_bl[0], 0.5 * (y_back_bl + 0.0038 + c_bl[1]), c_bl[2] - 0.001), (0.0022, abs(y_back_bl + 0.0038 - c_bl[1]), 0.0020), w.brass_bright, w.root)
        w.tag_atlas(st, 'static_metal')
        w.tag_atlas(arm, 'static_metal')

        piv = w.pivot(cname, c_bl, w.root)
        for li, (cx, cy, cz, cr) in enumerate(lobes):
            l_bl = to_bl(cx, cy, cz)
            bm_c = bmesh.new()
            bmesh.ops.create_uvsphere(bm_c, u_segments=16, v_segments=12, radius=cr * SX * 0.72)
            for v in bm_c.verts:
                v.co.x *= 1.15
                v.co.z *= 0.62
            me_c = bpy.data.meshes.new(f'{cname}LobeMesh_{li}')
            bm_c.to_mesh(me_c)
            bm_c.free()
            for f in me_c.polygons:
                f.use_smooth = True
            l_obj = bpy.data.objects.new(f'{cname}_Lobe_{li}', me_c)
            w.scene.collection.objects.link(l_obj)
            l_obj.location = (l_bl[0] - c_bl[0], l_bl[1] - c_bl[1], l_bl[2] - c_bl[2])
            w.part(l_obj, f'{cname}_Lobe_{li}', cloud_mat, piv)
            w.tag_atlas(l_obj, 'nature')


def build_mechanism_and_keys(w: AntiqueWorkshop):
    """Left crank drive, stage dial, front brass ruler rail, keys & plaques."""
    w.ornate_cast_bracket(
        'WaterDriveBracket', -0.058, 0.004, PLINTH_H, 0.025,
        span_x=0.020, depth_y=0.020, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )
    gx, gy, gz = -0.057, 0.006, 0.032
    gear = w.gear('WATER_Gear_mesh', module=0.00072, teeth=20, bore=0.0018, thickness=0.0028)
    gear_piv = w.pivot('WATER_Gear', (gx, gy, gz), w.root)
    gear.parent = gear_piv
    gear.location = (0, 0, 0)
    gear.rotation_euler = (pi * 0.5, 0.0, 0.0)
    w.tag_tree(gear, 'dynamic_brass')

    cx, cy, cz = -0.072, 0.004, 0.028
    stanch = w.block('WaterCrankStanch', (-0.068, cy, 0.020), (0.0042, 0.0085, 0.016), w.cast_iron, w.root)
    shaft = w.cylinder('WaterCrankShaft', (-0.063, cy, cz), 0.0015, 0.016, w.steel, w.root, axis='X', sides=14)
    w.tag_atlas(stanch, 'static_metal')
    w.tag_atlas(shaft, 'static_metal')

    crank = w.pivot('WATER_Crank', (cx, cy, cz), w.root)
    w.forged_crank_arm('WaterCrankArm', (0, 0, 0), (0, 0, -0.0125), 0.0032, 0.0024, 0.0024, w.brass, crank, 'dynamic_brass')
    w.turned_gourd_handle('WATER_Grip', (-0.001, 0, -0.0125), (-0.016, 0, -0.0125), 0.0034, w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Front-left hydrological phase gauge dial (`WATER_Dial`, `WATER_DialPointer`)
    dx, dy_bl, dz = -0.060, -0.023, 0.024
    dial = w.pivot('WATER_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0070
    w.revolved_annulus('WaterDialBezel', [
        (0.0003, -0.0018), (r_d * 1.12, -0.0018), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0017), (r_d * 0.93, 0.0017), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('WaterDialFace', (0, 0, 0.00048), r_d * 0.93, 0.00068, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('WaterDialPed', (0, -0.0080, -0.001), 0.0012, 0.0110, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'WaterTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.0009),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('WATER_DialPointer', (0, 0, 0.00125), dial)
    w.block('WaterNeedle', (0, r_d * 0.28, 0.00012), (0.00046, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('WaterPin', (0, 0, 0.00018), r_d * 0.15, 0.00072, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')

    # Front graduated ruler rail & vernier cursor (`WATER_Cursor`)
    rx0, rx1 = TRACK['xMin'], TRACK['xMax']
    rcx = 0.5 * (rx0 + rx1)
    ry_bl = -TRACK['z']
    rz_bl = TRACK['y']
    rlen = (rx1 - rx0) + 0.008
    scale_bar = w.block('WaterTrackBar', (rcx, ry_bl, rz_bl - 0.0014), (rlen, 0.0046, 0.0016), w.ivory_enamel, w.root)
    rail_rod = w.cylinder('WaterTrackRod', (rcx, ry_bl - 0.0015, rz_bl), 0.00090, rlen, w.brass_bright, w.root, axis='X', sides=14)
    w.tag_atlas(scale_bar, 'static_metal')
    w.tag_atlas(rail_rod, 'static_metal')
    for ex in (rx0 - 0.003, rx1 + 0.003):
        foot = w.block(f'WaterRailFoot_{ex:.3f}', (ex, ry_bl - 0.0006, 0.5 * (PLINTH_H + rz_bl)),
                       (0.0026, 0.0052, rz_bl - PLINTH_H + 0.002), w.brass, w.root)
        w.tag_atlas(foot, 'static_metal')
    for ti in range(13):
        tx = rx0 + (rx1 - rx0) * (ti / 12.0)
        tk = w.block(f'WaterTrackTick_{ti}', (tx, ry_bl + 0.0005, rz_bl - 0.0004),
                     (0.00030, 0.0024 if ti % 3 == 0 else 0.0014, 0.0002), w.engraving, w.root)
        w.tag_atlas(tk, 'static_metal')

    cursor = w.pivot('WATER_Cursor', (rx0, ry_bl - 0.0015, rz_bl), w.root)
    c_body = w.block('WaterCursorBody', (0, 0.0008, 0.0004), (0.0044, 0.0042, 0.0036), w.brass_bright, cursor)
    c_ptr = w.block('WaterCursorPtr', (0, 0.0030, 0.0022), (0.0010, 0.0028, 0.0011), w.ruby_enamel, cursor)
    w.knurled_thumbscrew('WaterCursorScrew', (0, -0.0024, 0.0004), axis='Y', radius=0.0021, thickness=0.0028, mat=w.brass, parent=cursor, atlas='dynamic_brass')
    w.tag_atlas(c_body, 'dynamic_brass')
    w.tag_atlas(c_ptr, 'dynamic_brass')

    # Three clickable porcelain keys ('海陆间循环', '陆地内循环', '海上内循环') + 4 serif plaques
    labels = ['海陆间循环', '陆地内循环', '海上内循环']
    xs = [-0.012, 0.025, 0.062]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.040, PLINTH_H + 0.0010), (0.0125, 0.0085, 0.0018), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')
        kpiv = w.pivot(f'WATER_Key_{i}', (kx, -0.040, PLINTH_H + 0.0032), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0011), 0.0020, 0.0026, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0098, 0.0068, 0.0022), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.00045, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')
        pl = w.antique_brass_plaque(
            text, (kx, -0.0488, 0.0076), 0.032, 0.0076,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'WATER_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '水循环示教仪', (-0.056, -0.0488, 0.0078), 0.045, 0.0080,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='WATER_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('WaterCycleInstrument')
    w.root.name = 'WaterCycleInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    data = load_water_cycle_via_node()
    land_mat = make_watershed_material(w)

    build_watershed_and_clouds(w, data, land_mat)
    build_mechanism_and_keys(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/water-cycle-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 640, 'ao': 'static'},
            'dynamic_brass': {'res': 640, 'ao': 'local'},
            'nature': {'res': 1280, 'ao': 'local'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('WATER CYCLE MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
