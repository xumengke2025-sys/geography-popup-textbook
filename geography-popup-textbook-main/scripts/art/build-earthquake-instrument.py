"""Build the 18th-century geological crust cutaway & revolving-drum seismograph (`earthquake-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.112 Fig. 6.11 (`地震构造示意`).
Features:
- Stepped antique walnut plinth (`164 x 94 x 13 mm`) with 18 mm curved-page sole
- Brass-framed 3-strata geological crust cutaway specimen with fault crease & sculpted backdrop hills
- Isotropic seismic geometry matching `evaluateQuake`:
  `QUAKE_Hypocenter`, `QUAKE_PlumbRod`, `QUAKE_Epicenter`,
  `QUAKE_Station` (+ glowing `QUAKE_StationLamp`), `QUAKE_NearTown` (+ beacon), `QUAKE_FarTown` (+ beacon)
- Right-side verdigris cast-iron & brass revolving smoked-drum seismograph (`QUAKE_Seismograph`,
  `QUAKE_Drum`, `QUAKE_Stylus`) with exposed spur gearing & winding knurled knob
- Riveted aged-brass plaques (`震源`, `监测站`, `地震构造与预警仪`) in `STSONG.TTF`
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

SPEC = json.loads((ROOT / 'src/assets/earthquake-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
CR = SPEC['crust']

X0, X1 = CR['xMin'], CR['xMax']          # -0.072 .. +0.030
Y_FRONT_BL, Y_BACK_BL = -CR['zFront'], -CR['zBack']  # -0.024 .. +0.024
Z0, Z_SURF = CR['yBottom'], CR['ySurface']           # 0.015 .. 0.049

SRC_X, SRC_Z = CR['source'][0], CR['source'][1]
STN_X = -0.072 + (51 - 7) * CR['scale']    # -0.0192
NEAR_X = -0.072 + (40 - 7) * CR['scale']   # -0.0324
FAR_X = -0.072 + (80 - 7) * CR['scale']    # +0.0156


def make_crust_strata_material(w: AntiqueWorkshop):
    """Build 3-layer sedimentary + metamorphic + deep mantle geological shader with diagonal fault seam."""
    mat = w.surface('Three strata crust', '9e7355', 0.0, 0.86)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    top_diff = w._box_tex(tree, 'brown_mud_03/brown_mud_03_diff_2k.jpg', 22.0)
    mid_diff = w._box_tex(tree, 'excavated_soil_wall/excavated_soil_wall_diff_2k.jpg', 18.0)
    bot_diff = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_diff_2k.jpg', 18.0)
    norm_tex = w._box_tex(tree, 'excavated_soil_wall/excavated_soil_wall_nor_gl_2k.jpg', 20.0, non_color=True)
    rough_tex = w._box_tex(tree, 'excavated_soil_wall/excavated_soil_wall_rough_2k.jpg', 20.0, non_color=True)

    geom = nodes.new('ShaderNodeNewGeometry')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geom.outputs['Position'], sep.inputs['Vector'])

    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 34.0
    noise.inputs['Detail'].default_value = 4.0
    links.new(geom.outputs['Position'], noise.inputs['Vector'])
    n_jit = nodes.new('ShaderNodeMapRange')
    n_jit.inputs['To Min'].default_value = -0.0022
    n_jit.inputs['To Max'].default_value = 0.0022
    links.new(noise.outputs['Fac'], n_jit.inputs['Value'])

    z_p = nodes.new('ShaderNodeMath')
    z_p.operation = 'ADD'
    links.new(sep.outputs['Z'], z_p.inputs[0])
    links.new(n_jit.outputs['Result'], z_p.inputs[1])

    # Exhibit Z offset is +0.018
    w_top = nodes.new('ShaderNodeMapRange')
    w_top.inputs['From Min'].default_value = 0.018 + Z_SURF - 0.0085
    w_top.inputs['From Max'].default_value = 0.018 + Z_SURF - 0.0055
    links.new(z_p.outputs['Value'], w_top.inputs['Value'])

    w_bot = nodes.new('ShaderNodeMapRange')
    w_bot.inputs['From Min'].default_value = 0.018 + Z0 + 0.0135
    w_bot.inputs['From Max'].default_value = 0.018 + Z0 + 0.0105
    links.new(z_p.outputs['Value'], w_bot.inputs['Value'])

    # Tint: olive-sage turf & upper sandstone crust, warm terracotta middle rock, deep slate-basalt bedrock
    t_top = nodes.new('ShaderNodeMix'); t_top.data_type = 'RGBA'; t_top.blend_type = 'MULTIPLY'
    t_top.inputs[0].default_value = 0.72; t_top.inputs[7].default_value = (*linear_rgb('8a9868'), 1.0)
    links.new(top_diff.outputs['Color'], t_top.inputs[6])

    t_mid = nodes.new('ShaderNodeMix'); t_mid.data_type = 'RGBA'; t_mid.blend_type = 'MULTIPLY'
    t_mid.inputs[0].default_value = 0.68; t_mid.inputs[7].default_value = (*linear_rgb('d49a6a'), 1.0)
    links.new(mid_diff.outputs['Color'], t_mid.inputs[6])

    t_bot = nodes.new('ShaderNodeMix'); t_bot.data_type = 'RGBA'; t_bot.blend_type = 'MULTIPLY'
    t_bot.inputs[0].default_value = 0.78; t_bot.inputs[7].default_value = (*linear_rgb('5a4842'), 1.0)
    links.new(bot_diff.outputs['Color'], t_bot.inputs[6])

    m1 = nodes.new('ShaderNodeMix'); m1.data_type = 'RGBA'
    links.new(w_bot.outputs['Result'], m1.inputs[0]); links.new(t_mid.outputs[2], m1.inputs[6]); links.new(t_bot.outputs[2], m1.inputs[7])
    m2 = nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'
    links.new(w_top.outputs['Result'], m2.inputs[0]); links.new(m1.outputs[2], m2.inputs[6]); links.new(t_top.outputs[2], m2.inputs[7])

    # Fault line crease darken via vertex FaultMask attribute
    f_attr = nodes.new('ShaderNodeAttribute')
    f_attr.attribute_name = 'FaultMask'
    f_mix = nodes.new('ShaderNodeMix'); f_mix.data_type = 'RGBA'
    f_mix.inputs[7].default_value = (*linear_rgb('221510'), 1.0)
    links.new(f_attr.outputs['Fac'], f_mix.inputs[0]); links.new(m2.outputs[2], f_mix.inputs[6])
    links.new(f_mix.outputs[2], bsdf.inputs['Base Color'])

    r_map = nodes.new('ShaderNodeMapRange')
    r_map.inputs['To Min'].default_value = 0.68; r_map.inputs['To Max'].default_value = 0.94
    links.new(rough_tex.outputs['Color'], r_map.inputs['Value']); links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.34; bump.inputs['Distance'].default_value = 0.0008
    sep_n = nodes.new('ShaderNodeSeparateColor')
    links.new(norm_tex.outputs['Color'], sep_n.inputs['Color'])
    links.new(sep_n.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_crust_cutaway_and_landmarks(w: AntiqueWorkshop, crust_mat):
    """Build 3-layer sculpted geological specimen block, brass cradle angles, focus marker & surface towns."""
    nx, ny, nz = 68, 24, 34
    sx = X1 - X0
    sy = Y_BACK_BL - Y_FRONT_BL
    sz = Z_SURF - Z0

    vert_map, verts = {}, []

    def fault_mask(x, z):
        # Diagonal tectonic fault passing cleanly through hypocenter `(SRC_X, SRC_Z)` at ~62 deg
        dist = abs((x - SRC_X) * 0.88 - (z - SRC_Z) * 0.47)
        return max(0.0, min(1.0, math.exp(-((dist / 0.0013) ** 2))))

    def add_pt(ix, iy, iz):
        key = (ix, iy, iz)
        if key in vert_map:
            return vert_map[key]
        x = X0 + sx * (ix / nx)
        y = Y_FRONT_BL + sy * (iy / ny)
        z = Z0 + sz * (iz / nz)
        f = fault_mask(x, z)
        if iz == nz:
            # Keep foreground plateau (`y < +0.008`) crisp & level for settlements; raise scenic rear ridge (`y >= +0.008`)
            ridge_t = max(0.0, min(1.0, (y - 0.006) / 0.018))
            hill = ridge_t ** 1.4 * (0.0065 + 0.0045 * sin((x - X0) / sx * pi * 2.3) + 0.0022 * cos(x * 140.0))
            z += hill - f * 0.0007
        elif iy == 0 and 0 < ix < nx and 0 < iz < nz:
            # Very subtle bedding relief + engraved fault groove on front face (safe for 0.6 mm wave arcs)
            y += f * 0.0005 + 0.00025 * sin(z * 260.0)
        idx = len(verts)
        verts.append((x, y, z, f))
        vert_map[key] = idx
        return idx

    faces = []
    for ix in range(nx):
        for iy in range(ny):
            faces.append((add_pt(ix, iy, nz), add_pt(ix + 1, iy, nz), add_pt(ix + 1, iy + 1, nz), add_pt(ix, iy + 1, nz)))
            faces.append((add_pt(ix, iy, 0), add_pt(ix, iy + 1, 0), add_pt(ix + 1, iy + 1, 0), add_pt(ix + 1, iy, 0)))
    for ix in range(nx):
        for iz in range(nz):
            faces.append((add_pt(ix, 0, iz), add_pt(ix + 1, 0, iz), add_pt(ix + 1, 0, iz + 1), add_pt(ix, 0, iz + 1)))
            faces.append((add_pt(ix, ny, iz), add_pt(ix, ny, iz + 1), add_pt(ix + 1, ny, iz + 1), add_pt(ix + 1, ny, iz)))
    for iy in range(ny):
        for iz in range(nz):
            faces.append((add_pt(0, iy, iz), add_pt(0, iy, iz + 1), add_pt(0, iy + 1, iz + 1), add_pt(0, iy + 1, iz)))
            faces.append((add_pt(nx, iy, iz), add_pt(nx, iy + 1, iz), add_pt(nx, iy + 1, iz + 1), add_pt(nx, iy, iz + 1)))

    me = bpy.data.meshes.new('CrustBlockMesh')
    me.from_pydata([(x, y, z) for x, y, z, _ in verts], [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = (p.normal.z > 0.5)
    f_attr = me.color_attributes.new(name='FaultMask', type='FLOAT_COLOR', domain='CORNER')
    for poly in me.polygons:
        for li in poly.loop_indices:
            v_f = verts[me.loops[li].vertex_index][3]
            f_attr.data[li].color = (v_f, v_f, v_f, 1.0)

    crust = bpy.data.objects.new('QUAKE_CrustBlock', me)
    w.scene.collection.objects.link(crust)
    w.part(crust, 'QUAKE_CrustBlock', crust_mat, w.root)
    w.tag_atlas(crust, 'nature')

    # Brass specimen frame sills & corner brackets clasping crust cleanly on plinth deck
    mid_x = 0.5 * (X0 + X1)
    for tag, px in [('Left', X0 - 0.0012), ('Right', X1 + 0.0012)]:
        post = w.block(f'CrustCorner_{tag}', (px, 0.0, 0.5 * (Z0 + Z_SURF)), (0.0028, sy + 0.0032, sz + 0.002), w.brass, w.root)
        w.tag_atlas(post, 'static_metal')
    for tag, py in [('Front', Y_FRONT_BL - 0.0010), ('Back', Y_BACK_BL + 0.0010)]:
        sill = w.block(f'CrustSill_{tag}', (mid_x, py, Z0 + 0.0005), (sx + 0.004, 0.0024, 0.0028), w.brass, w.root)
        w.tag_atlas(sill, 'static_metal')

    # Unbaked glowing Hypocenter ruby orb + plumb depth indicator rod (`QUAKE_PlumbRod`) + Epicenter ring
    hypo_mat = w.surface('Hypocenter focus orb', 'd8462c', 0.15, 0.25)
    bsdf_h = hypo_mat.node_tree.nodes['Principled BSDF']
    if 'Emission Color' in bsdf_h.inputs:
        bsdf_h.inputs['Emission Color'].default_value = (*linear_rgb('e85432'), 1.0)
        bsdf_h.inputs['Emission Strength'].default_value = 1.4
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.0022, location=(SRC_X, Y_FRONT_BL - 0.0004, SRC_Z))
    hypo_orb = bpy.context.object
    w.part(hypo_orb, 'QUAKE_Hypocenter', hypo_mat, w.root)
    hypo_orb['bakeAtlas'] = None

    hypo_col = w.cylinder('HypoBrassBezel', (SRC_X, Y_FRONT_BL - 0.0002, SRC_Z), 0.0030, 0.0010, w.brass_bright, w.root, axis='Y', sides=20)
    w.tag_atlas(hypo_col, 'static_metal')

    plumb_h = Z_SURF - SRC_Z
    plumb = w.cylinder('QUAKE_PlumbRod', (SRC_X, Y_FRONT_BL - 0.0006, 0.5 * (SRC_Z + Z_SURF)), 0.00045, plumb_h, w.brass_bright, w.root, sides=12)
    w.tag_atlas(plumb, 'dynamic_brass')

    epi = w.revolved_annulus('QUAKE_Epicenter', [
        (0.0018, 0.0), (0.0034, 0.0), (0.0034, 0.0012), (0.0018, 0.0012),
    ], w.brass_bright, w.root, segs=24, atlas='dynamic_brass')
    epi.location = (SRC_X, Y_FRONT_BL + 0.0035, Z_SURF + 0.0001)

    # Monitoring Station (`QUAKE_Station`, at `STN_X, y_bl=-0.004`)
    stn = w.pivot('QUAKE_Station', (STN_X, -0.004, Z_SURF), w.root)
    stn_body = w.block('StationBody', (0, 0, 0.0028), (0.0056, 0.0048, 0.0056), w.ivory_enamel, stn)
    stn_roof = w.cylinder('StationRoof', (0, 0, 0.0064), 0.0038, 0.0024, w.teal_enamel, stn, sides=4)
    stn_roof.rotation_euler = (0, 0, pi * 0.25)
    stn_mast = w.cylinder('StationMast', (0, 0, 0.0090), 0.00045, 0.0042, w.brass_bright, stn, sides=12)
    w.tag_atlas(stn_body, 'static_metal')
    w.tag_atlas(stn_roof, 'static_metal')
    w.tag_atlas(stn_mast, 'static_metal')

    # Unbaked detection lamp on mast tip
    lamp_mat = w.surface('Station warning lamp', '8ea49c', 0.1, 0.2)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.0012, location=(0, 0, 0.0112))
    stn_lamp = bpy.context.object
    w.part(stn_lamp, 'QUAKE_StationLamp', lamp_mat, stn)
    stn_lamp['bakeAtlas'] = None

    # Helper to build miniature heritage cottage cluster (`NearTown` and `FarTown`)
    def build_town(name, bx, by_bl, cottages, beacon_name):
        t_piv = w.pivot(name, (bx, by_bl, Z_SURF), w.root)
        for ci, (ox, oy, sc) in enumerate(cottages):
            wall = w.block(f'{name}_Wall_{ci}', (ox, oy, 0.0020 * sc), (0.0046 * sc, 0.0038 * sc, 0.0040 * sc), w.ivory_enamel, t_piv)
            roof = w.block(f'{name}_Roof_{ci}', (ox, oy, 0.0046 * sc), (0.0052 * sc, 0.0044 * sc, 0.0016 * sc), w.ruby_enamel, t_piv)
            w.tag_atlas(wall, 'static_metal')
            w.tag_atlas(roof, 'static_metal')
        b_post = w.cylinder(f'{beacon_name}Post', (0.0035, -0.0025, 0.0042), 0.0005, 0.0084, w.brass, t_piv, sides=12)
        w.tag_atlas(b_post, 'static_metal')
        b_mat = w.surface(f'{beacon_name}_mat', 'a89878', 0.1, 0.25)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.0011, location=(0.0035, -0.0025, 0.0088))
        b_orb = bpy.context.object
        w.part(b_orb, beacon_name, b_mat, t_piv)
        b_orb['bakeAtlas'] = None

    build_town('QUAKE_NearTown', NEAR_X, 0.004, [(-0.0025, -0.0015, 0.9), (0.0030, 0.0022, 0.85)], 'QUAKE_NearBeacon')
    build_town('QUAKE_FarTown', FAR_X, -0.003, [(-0.0038, 0.001, 1.0), (0.0022, -0.0022, 0.95), (-0.001, -0.0045, 0.82)], 'QUAKE_FarBeacon')


def build_revolving_drum_seismograph(w: AntiqueWorkshop):
    """Build right-side 18th/19th-c brass smoked-paper revolving-drum seismograph (`QUAKE_Seismograph`)."""
    sx, sy_bl = 0.056, -0.001
    seis = w.pivot('QUAKE_Seismograph', (0, 0, 0), w.root)

    # Ornate cast-iron & brass base cradle supporting drum shaft
    w.ornate_cast_bracket('SeisBracket', sx, sy_bl, PLINTH_H, 0.032, span_x=0.030, depth_y=0.024, mat=w.cast_iron, parent=seis, atlas='static_metal')
    for side_x in (sx - 0.0155, sx + 0.0155):
        pillar = w.cylinder(f'DrumPillar_{side_x:.3f}', (side_x, sy_bl, 0.027), 0.0016, 0.024, w.brass, seis, sides=16)
        w.tag_atlas(pillar, 'static_metal')

    # Horizontal recording drum (`QUAKE_Drum` pivot -> rotates around `rotation.x` in glTF)
    drum_z = 0.036
    drum = w.pivot('QUAKE_Drum', (sx, sy_bl, drum_z), seis)
    paper_cyl = w.cylinder('DrumPaperRoll', (0, 0, 0), 0.0098, 0.026, w.ivory_enamel, drum, axis='X', sides=40)
    shaft = w.cylinder('DrumAxle', (0, 0, 0), 0.0014, 0.037, w.steel, drum, axis='X', sides=16)
    w.tag_atlas(paper_cyl, 'dynamic_brass')
    w.tag_atlas(shaft, 'dynamic_brass')

    for dx in (-0.0132, 0.0132):
        cap = w.cylinder(f'DrumFlange_{dx:.3f}', (dx, 0, 0), 0.0108, 0.0016, w.brass_bright, drum, axis='X', sides=36)
        w.tag_atlas(cap, 'dynamic_brass')

    # Circumferential smoked-ink trace bands + seismic tremor squiggle wrapped around drum
    for b_i, bx in enumerate((-0.008, -0.002, 0.005)):
        band = w.cylinder(f'DrumTraceBand_{b_i}', (bx, 0, 0), 0.00995, 0.00035, w.engraving, drum, axis='X', sides=36)
        w.tag_atlas(band, 'dynamic_brass')
    for w_i in range(18):
        ang = w_i * 2.0 * pi / 18.0
        amp = 0.0018 * sin(w_i * 2.1) * (0.4 + 0.6 * sin(w_i * 0.35))
        r_d = 0.01002
        tick = w.block(f'SeismogramSq_{w_i}', (-0.002 + amp, r_d * cos(ang), r_d * sin(ang)),
                       (0.0009, 0.0004, 0.0014), w.engraving, drum)
        tick.rotation_euler = (-ang, 0.0, 0.0)
        w.tag_atlas(tick, 'dynamic_brass')

    # Exposed brass clockwork drive wheel & knurled manual advance wheel on right axle
    clock_gear = w.gear('DrumDriveGear', module=0.00072, teeth=22, bore=0.0014, thickness=0.0028)
    clock_gear.parent = drum
    clock_gear.location = (0.016, 0, 0)
    clock_gear.rotation_euler = (0, pi * 0.5, 0)
    w.tag_tree(clock_gear, 'dynamic_brass')

    w.knurled_thumbscrew('DrumAdvanceKnob', (0.0205, 0, 0), axis='X', radius=0.0052, thickness=0.0024,
                         mat=w.brass_bright, parent=drum, atlas='dynamic_brass')

    # Rear pendulum stanchion + oscillating ink scribing stylus (`QUAKE_Stylus`, pivot above drum rear)
    pen_tower = w.cylinder('PendulumTower', (sx - 0.005, sy_bl + 0.017, 0.036), 0.0017, 0.046, w.brass, seis, sides=18)
    pen_arm = w.block('PendulumCrossArm', (sx - 0.002, sy_bl + 0.013, 0.056), (0.012, 0.012, 0.0030), w.brass_bright, seis)
    w.tag_atlas(pen_tower, 'static_metal')
    w.tag_atlas(pen_arm, 'static_metal')

    # Stylus boom reaching forward-downward over the top crown of the smoked-paper drum
    stylus = w.pivot('QUAKE_Stylus', (sx, sy_bl + 0.011, 0.053), seis)
    bob = w.cylinder('InertiaBrassBob', (0, 0.002, -0.004), 0.0048, 0.0075, w.brass, stylus, sides=28)
    needle_arm = w.block('StylusBoom', (0, -0.006, -0.003), (0.0009, 0.014, 0.0009), w.brass_bright, stylus)
    nib = w.cylinder('StylusInkNib', (0, -0.012, -0.0055), 0.00035, 0.005, w.blued_steel, stylus, sides=10)
    for o in (bob, needle_arm, nib):
        w.tag_atlas(o, 'dynamic_brass')


def build_plaques(w: AntiqueWorkshop):
    """Mount riveted aged-brass plaques (`震源`, `监测站`, `地震构造与预警仪`)."""
    specs = [
        ('QUAKE_Plaque_Source', '震源', -0.044, 0.020, 0.0078),
        ('QUAKE_Plaque_Station', '监测站', -0.016, 0.024, 0.0078),
        ('QUAKE_TitlePlaque', '地震构造与预警仪', 0.036, 0.056, 0.0086),
    ]
    for node_name, text, px, pw, ph in specs:
        pl = w.antique_brass_plaque(
            text, (px, -0.0464, 0.0078), pw, ph,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques', node_name=node_name,
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('EarthquakeInstrument')
    w.root.name = 'EarthquakeInstrument'

    # 1. Stepped classical walnut plinth (164 x 94 x 13 mm)
    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)

    # 2. Crust cutaway & isotropic landmark models
    crust_mat = make_crust_strata_material(w)
    build_crust_cutaway_and_landmarks(w, crust_mat)

    # 3. Brass revolving-drum seismograph & pendulum stylus
    build_revolving_drum_seismograph(w)

    # 4. Riveted brass plaques
    build_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/earthquake-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 768, 'ao': 'static'},
            'dynamic_brass': {'res': 768, 'ao': 'local'},
            'nature': {'res': 1536, 'ao': 'static'},
            'plaques': {'res': 1024, 'ao': 'static'},
        },
        samples=16,
    )
    print('EARTHQUAKE MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
