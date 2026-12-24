"""Build the 18th-century brass soil composition & infiltration apparatus (`soil-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` with Cycles OptiX 2K baked PBR
atlases (including Poly Haven `brown_mud_03`, `excavated_soil_wall`, `brown_mud_dry`,
and `bicolour_gravel`), embedded stone pebbles, 4 front engraved brass plaques,
brass retort stand with optical glass pipette & moisture dial, plus UV-exact
`public/instruments/soil-infiltration-mask.png`.
"""
import json
import math
import sys
from math import cos, pi, sin, sqrt
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/soil-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
BOUNDS = SPEC['monolithBounds']

BOX_X0, BOX_X1 = -0.062, 0.034
BOX_Y_HALF = 0.0165
BOX_Z0, BOX_Z1 = BOUNDS['minY'], BOUNDS['maxY']  # 0.014 .. 0.078
DRIP_X, DRIP_Y_BL = BOUNDS['dripX'], -BOUNDS['dripZ']  # (-0.008, +0.001)


def jagged(v: float) -> float:
    """Sharp branching jagged triangle-noise waveform (avoids smooth sinusoidal cracks)."""
    t1 = 2.0 * abs(2.0 * ((v * 1.0) % 1.0) - 1.0) - 1.0
    t2 = 2.0 * abs(2.0 * ((v * 2.7 + 0.37) % 1.0) - 1.0) - 1.0
    t3 = 2.0 * abs(2.0 * ((v * 6.3 + 0.71) % 1.0) - 1.0) - 1.0
    return 0.55 * t1 + 0.30 * t2 + 0.15 * t3


def fissure_field(x: float, y_bl: float, z: float) -> float:
    """Organic jagged branching crack intensity [0..1] for displacement, shader, and infiltration mask."""
    h_norm = max(0.0, min(1.0, (BOX_Z1 - z) / (BOX_Z1 - BOX_Z0)))
    cracks = [
        (-0.008, 0.006, 1.00, 0.0012),  # main sharp central drip fissure
        (-0.024, 0.005, 0.85, 0.0011),  # left-mid sharp branching crack
        (0.009,  0.005, 0.78, 0.0010),  # right-mid crack
        (-0.045, 0.004, 0.72, 0.0010),  # far-left desiccated fracture
    ]
    best = 0.0
    for idx, (x_base, amp, weight, width) in enumerate(cracks):
        meander = amp * jagged(h_norm * 1.45 + idx * 0.41)
        dist = abs(x - (x_base + meander))
        v_env = smooth(0.03, 0.15, h_norm) * (1.0 - smooth(0.75, 0.96, h_norm))
        # Diagonal secondary jagged root branch
        dir_sign = 1.0 if idx % 2 == 0 else -1.0
        fork_x = x_base + meander + dir_sign * (0.011 * max(0.0, h_norm - 0.30) + 0.002 * jagged(h_norm * 3.1 + idx))
        fork_dist = abs(x - fork_x)
        c1 = math.exp(-((dist / width) ** 2))
        c2 = 0.75 * math.exp(-((fork_dist / (width * 0.85)) ** 2)) * smooth(0.28, 0.42, h_norm)
        best = max(best, weight * v_env * max(c1, c2))
    dx, dy = x - DRIP_X, y_bl - DRIP_Y_BL
    crater_dist = math.hypot(dx, dy)
    crater_pores = 0.55 * math.exp(-((crater_dist / 0.013) ** 2)) * (1.0 - smooth(0.0, 0.24, h_norm))
    return max(0.0, min(1.0, max(best, crater_pores)))


def smooth(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def make_soil_monolith_material(w: AntiqueWorkshop):
    """Layered Poly Haven 2K humus + fractured subsoil + lower gravel shader."""
    mat = w.surface('Stratified soil monolith', '5a3d27', 0.0, 0.88)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    # Three distinct real geological soil scans from Poly Haven
    hum_diff = w._box_tex(tree, 'brown_mud_03/brown_mud_03_diff_2k.jpg', 18.0)
    hum_rough = w._box_tex(tree, 'brown_mud_03/brown_mud_03_rough_2k.jpg', 18.0, non_color=True)
    hum_norm = w._box_tex(tree, 'brown_mud_03/brown_mud_03_nor_gl_2k.jpg', 18.0, non_color=True)

    sub_diff = w._box_tex(tree, 'excavated_soil_wall/excavated_soil_wall_diff_2k.jpg', 14.0)
    sub_rough = w._box_tex(tree, 'excavated_soil_wall/excavated_soil_wall_rough_2k.jpg', 14.0, non_color=True)
    sub_norm = w._box_tex(tree, 'excavated_soil_wall/excavated_soil_wall_nor_gl_2k.jpg', 14.0, non_color=True)

    grv_diff = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_diff_2k.jpg', 20.0)
    grv_rough = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_rough_2k.jpg', 20.0, non_color=True)
    grv_norm = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_nor_gl_2k.jpg', 20.0, non_color=True)

    # World Z coordinate in Exhibit frame starts at 0.018 + BOX_Z0..BOX_Z1
    z_bot_w = 0.018 + BOX_Z0
    z_top_w = 0.018 + BOX_Z1
    geom = nodes.new('ShaderNodeNewGeometry')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geom.outputs['Position'], sep.inputs['Vector'])

    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 38.0
    noise.inputs['Detail'].default_value = 6.0
    links.new(geom.outputs['Position'], noise.inputs['Vector'])

    n_jit = nodes.new('ShaderNodeMapRange')
    n_jit.inputs['To Min'].default_value = -0.006
    n_jit.inputs['To Max'].default_value = 0.006
    links.new(noise.outputs['Fac'], n_jit.inputs['Value'])

    z_pert = nodes.new('ShaderNodeMath')
    z_pert.operation = 'ADD'
    links.new(sep.outputs['Z'], z_pert.inputs[0])
    links.new(n_jit.outputs['Result'], z_pert.inputs[1])

    # Top humus weight (top ~25% of monolith)
    w_top = nodes.new('ShaderNodeMapRange')
    w_top.inputs['From Min'].default_value = z_top_w - 0.022
    w_top.inputs['From Max'].default_value = z_top_w - 0.009
    links.new(z_pert.outputs['Value'], w_top.inputs['Value'])

    # Bottom gravel horizon weight (bottom ~32% of monolith)
    w_bot = nodes.new('ShaderNodeMapRange')
    w_bot.inputs['From Min'].default_value = z_bot_w + 0.024
    w_bot.inputs['From Max'].default_value = z_bot_w + 0.010
    links.new(z_pert.outputs['Value'], w_bot.inputs['Value'])

    # Warm sunlit geological color calibration per horizon (rich humus, warm ochre subsoil, pale gravel)
    hum_tint = nodes.new('ShaderNodeMix')
    hum_tint.data_type = 'RGBA'
    hum_tint.blend_type = 'MULTIPLY'
    hum_tint.inputs[0].default_value = 0.72
    hum_tint.inputs[7].default_value = (*linear_rgb('6e4728'), 1.0)
    links.new(hum_diff.outputs['Color'], hum_tint.inputs[6])

    sub_tint = nodes.new('ShaderNodeMix')
    sub_tint.data_type = 'RGBA'
    sub_tint.blend_type = 'MULTIPLY'
    sub_tint.inputs[0].default_value = 0.68
    sub_tint.inputs[7].default_value = (*linear_rgb('ebb478'), 1.0)
    links.new(sub_diff.outputs['Color'], sub_tint.inputs[6])

    grv_tint = nodes.new('ShaderNodeMix')
    grv_tint.data_type = 'RGBA'
    grv_tint.blend_type = 'MULTIPLY'
    grv_tint.inputs[0].default_value = 0.62
    grv_tint.inputs[7].default_value = (*linear_rgb('dfc6a2'), 1.0)
    links.new(grv_diff.outputs['Color'], grv_tint.inputs[6])

    # Mix gravel -> subsoil -> humus
    mix1 = nodes.new('ShaderNodeMix')
    mix1.data_type = 'RGBA'
    links.new(w_bot.outputs['Result'], mix1.inputs[0])
    links.new(sub_tint.outputs[2], mix1.inputs[6])
    links.new(grv_tint.outputs[2], mix1.inputs[7])

    mix2 = nodes.new('ShaderNodeMix')
    mix2.data_type = 'RGBA'
    links.new(w_top.outputs['Result'], mix2.inputs[0])
    links.new(mix1.outputs[2], mix2.inputs[6])
    links.new(hum_tint.outputs[2], mix2.inputs[7])

    # Darken carved crack fissures via FissureMask color attribute
    fiss_attr = nodes.new('ShaderNodeAttribute')
    fiss_attr.attribute_name = 'FissureMask'
    fiss_dark = nodes.new('ShaderNodeMix')
    fiss_dark.data_type = 'RGBA'
    fiss_dark.inputs[7].default_value = (*linear_rgb('120a05'), 1.0)
    links.new(fiss_attr.outputs['Fac'], fiss_dark.inputs[0])
    links.new(mix2.outputs[2], fiss_dark.inputs[6])
    links.new(fiss_dark.outputs[2], bsdf.inputs['Base Color'])

    # Roughness mix
    r1 = nodes.new('ShaderNodeMix')
    r1.data_type = 'FLOAT'
    links.new(w_bot.outputs['Result'], r1.inputs[0])
    links.new(sub_rough.outputs['Color'], r1.inputs[2])
    links.new(grv_rough.outputs['Color'], r1.inputs[3])
    r2 = nodes.new('ShaderNodeMix')
    r2.data_type = 'FLOAT'
    links.new(w_top.outputs['Result'], r2.inputs[0])
    links.new(r1.outputs[0], r2.inputs[2])
    links.new(hum_rough.outputs['Color'], r2.inputs[3])
    r_map = nodes.new('ShaderNodeMapRange')
    r_map.inputs['To Min'].default_value = 0.65
    r_map.inputs['To Max'].default_value = 0.96
    links.new(r2.outputs[0], r_map.inputs['Value'])
    links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

    # Bump normals from layered soil scans + deepened fissure trench normal
    n1 = nodes.new('ShaderNodeMix')
    n1.data_type = 'RGBA'
    links.new(w_bot.outputs['Result'], n1.inputs[0])
    links.new(sub_norm.outputs['Color'], n1.inputs[6])
    links.new(grv_norm.outputs['Color'], n1.inputs[7])
    n2 = nodes.new('ShaderNodeMix')
    n2.data_type = 'RGBA'
    links.new(w_top.outputs['Result'], n2.inputs[0])
    links.new(n1.outputs[2], n2.inputs[6])
    links.new(hum_norm.outputs['Color'], n2.inputs[7])
    sep_n = nodes.new('ShaderNodeSeparateColor')
    links.new(n2.outputs[2], sep_n.inputs['Color'])

    fiss_sub = nodes.new('ShaderNodeMath')
    fiss_sub.operation = 'SUBTRACT'
    links.new(sep_n.outputs['Red'], fiss_sub.inputs[0])
    links.new(fiss_attr.outputs['Fac'], fiss_sub.inputs[1])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.48
    bump.inputs['Distance'].default_value = 0.0012
    links.new(fiss_sub.outputs['Value'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def make_pebble_material(w: AntiqueWorkshop, hex_color: str, idx: int):
    mat = w.surface(f'MineralPebble_{idx}', hex_color, 0.0, 0.72)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']
    diff = w._box_tex(tree, 'bicolour_gravel/bicolour_gravel_diff_2k.jpg', 32.0)
    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.65
    tint.inputs[7].default_value = (*linear_rgb(hex_color), 1.0)
    links.new(diff.outputs['Color'], tint.inputs[6])
    links.new(tint.outputs[2], bsdf.inputs['Base Color'])
    return mat


def build_soil_monolith(w: AntiqueWorkshop, soil_mat):
    """Build displaced fractured soil core mesh named `SOIL_Block` directly under `w.root`."""
    nx, ny, nz = 92, 22, 58
    bm = bmesh.new()
    # Create dense volumetric shell on unit grid then sculpt organic soil relief + fissures
    bmesh.ops.create_cube(bm, size=1.0)
    # Subdivide axis-aligned grid cleanly via procedural surface construction
    bm.free()

    # Build manifold subdivided surface shell cleanly on (BOX_X0..BOX_X1) x (-BOX_Y_HALF..+BOX_Y_HALF) x (BOX_Z0..BOX_Z1)
    # Generate all 6 faces sharing exact edge indices on a grid!
    sx, sy, sz = BOX_X1 - BOX_X0, 2.0 * BOX_Y_HALF, BOX_Z1 - BOX_Z0
    vert_map = {}
    verts = []

    def add_pt(ix, iy, iz):
        key = (ix, iy, iz)
        if key in vert_map:
            return vert_map[key]
        x = BOX_X0 + sx * (ix / nx)
        y = -BOX_Y_HALF + sy * (iy / ny)
        z = BOX_Z0 + sz * (iz / nz)

        # Organic micro-displacement inside cut faces & top humus surface
        h_norm = (BOX_Z1 - z) / sz
        grain = (
            0.00075 * sin(x * 185.0 + z * 140.0 + y * 90.0)
            + 0.00045 * cos(x * 340.0 - z * 270.0)
            + 0.00030 * sin(z * 510.0 + x * 420.0)
        )
        fiss = fissure_field(x, y, z)

        # Top surface: humus crumb relief + central concave pipette drip crater
        if iz == nz:
            crater_r = math.hypot(x - DRIP_X, y - DRIP_Y_BL)
            crater = 0.0028 * math.exp(-((crater_r / 0.0145) ** 2))
            z += 0.0014 * abs(grain) / 0.0015 - crater + 0.0005 * sin(x * 95.0) * cos(y * 110.0) - fiss * 0.0012
        # Front cut cross-section face (`iy == 0`): deep vertical fissures + rugged stratum clods
        elif iy == 0 and 0 < ix < nx and 0 < iz < nz:
            clod = abs(grain) * (1.2 if h_norm > 0.68 else 0.75)
            y += fiss * 0.0024 + clod * 0.65 - 0.0004
        # Back face (`iy == ny`)
        elif iy == ny and 0 < ix < nx and 0 < iz < nz:
            y -= abs(grain) * 0.45

        idx = len(verts)
        verts.append((x, y, z, fiss))
        vert_map[key] = idx
        return idx

    faces = []
    # Top (iz = nz) and Bottom (iz = 0)
    for ix in range(nx):
        for iy in range(ny):
            faces.append((add_pt(ix, iy, nz), add_pt(ix + 1, iy, nz), add_pt(ix + 1, iy + 1, nz), add_pt(ix, iy + 1, nz)))
            faces.append((add_pt(ix, iy, 0), add_pt(ix, iy + 1, 0), add_pt(ix + 1, iy + 1, 0), add_pt(ix + 1, iy, 0)))
    # Front (iy = 0) and Back (iy = ny)
    for ix in range(nx):
        for iz in range(nz):
            faces.append((add_pt(ix, 0, iz), add_pt(ix + 1, 0, iz), add_pt(ix + 1, 0, iz + 1), add_pt(ix, 0, iz + 1)))
            faces.append((add_pt(ix, ny, iz), add_pt(ix, ny, iz + 1), add_pt(ix + 1, ny, iz + 1), add_pt(ix + 1, ny, iz)))
    # Left (ix = 0) and Right (ix = nx)
    for iy in range(ny):
        for iz in range(nz):
            faces.append((add_pt(0, iy, iz), add_pt(0, iy, iz + 1), add_pt(0, iy + 1, iz + 1), add_pt(0, iy + 1, iz)))
            faces.append((add_pt(nx, iy, iz), add_pt(nx, iy + 1, iz), add_pt(nx, iy + 1, iz + 1), add_pt(nx, iy, iz + 1)))

    me = bpy.data.meshes.new('SoilMonolithMesh')
    me.from_pydata([(x, y, z) for x, y, z, _ in verts], [], faces)
    me.update()

    # Smooth organic top & front cross-section faces while keeping perimeter box edges clean
    for p in me.polygons:
        n = p.normal
        p.use_smooth = (n.z > 0.4) or (n.y < -0.4)

    # Store FissureMask color attribute cleanly per vertex (`CORNER` FLOAT COLOR in Blender 4.5)
    col_attr = me.color_attributes.new(name='FissureMask', type='FLOAT_COLOR', domain='CORNER')
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            f = verts[vi][3]
            col_attr.data[li].color = (f, f, f, 1.0)

    soil_obj = bpy.data.objects.new('SOIL_Block', me)
    w.scene.collection.objects.link(soil_obj)
    w.part(soil_obj, 'SOIL_Block', soil_mat, w.root)
    w.tag_atlas(soil_obj, 'soil_monolith')
    return soil_obj


def build_embedded_pebbles(w: AntiqueWorkshop):
    """Add 42 realistic embedded mineral stones along lower front horizon (matches Concept 3)."""
    p_mats = [
        make_pebble_material(w, 'b4a38a', 0),
        make_pebble_material(w, '8d7963', 1),
        make_pebble_material(w, 'c7baa2', 2),
    ]
    for k in range(42):
        h1 = (math.sin(k * 17.31 + 1.9) * 43758.5453) % 1.0
        h2 = (math.sin(k * 73.17 + 4.3) * 29431.123) % 1.0
        h3 = (math.sin(k * 41.89 + 2.7) * 15731.743) % 1.0
        px = BOX_X0 + 0.005 + (BOX_X1 - BOX_X0 - 0.010) * h1
        pz = BOX_Z0 + 0.0035 + 0.022 * (h2 ** 1.15)
        py_bl = -BOX_Y_HALF + 0.0003
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        rx = 0.0016 + 0.0022 * h3
        ry = 0.0010 + 0.0010 * (1.0 - h3)
        rz = 0.0012 + 0.0014 * ((h1 + h2) % 1.0)
        for v in bm.verts:
            warp = 1.0 + 0.22 * sin(v.co.x * 5.1 + k) * cos(v.co.z * 4.3)
            v.co.x *= rx * warp
            v.co.y *= ry * warp
            v.co.z *= rz * warp
        me = bpy.data.meshes.new(f'Pebble_{k}_me')
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = True
        stone = bpy.data.objects.new(f'SoilPebble_{k}', me)
        stone.location = (px, py_bl, pz)
        stone.rotation_euler = (h1 * 0.8, h2 * 1.2, h3 * pi)
        w.scene.collection.objects.link(stone)
        w.part(stone, f'SoilPebble_{k}', p_mats[k % 3], w.root)
        w.tag_atlas(stone, 'pebbles')  # separate tiny gravel atlas keeps both SOIL_Block & plaques razor-sharp!


def build_observation_frame_and_glass(w: AntiqueWorkshop):
    """Build walnut side pillars with riveted brass corner brackets & crystal-clear glass panes."""
    z_bot, z_top = PLINTH_H, BOX_Z1 + 0.0022
    h = z_top - z_bot
    cz = 0.5 * (z_bot + z_top)

    # Left & right vertical dark walnut box posts
    for tag, px in [('Left', BOX_X0 - 0.0022), ('Right', BOX_X1 + 0.0022)]:
        post = w.block(f'SoilFramePost_{tag}', (px, 0.0, cz), (0.0044, 2 * BOX_Y_HALF + 0.0036, h), w.wood_y, w.root)
        bev = post.modifiers.new('PostBev', 'BEVEL')
        bev.width, bev.segments = 0.00035, 2
        w.tag_atlas(post, 'static_wood')

        # Top & bottom brass corner caps + dome rivets matching Concept 3
        top_cap = w.block(f'SoilCapTop_{tag}', (px, 0.0, z_top + 0.0007), (0.0056, 2 * BOX_Y_HALF + 0.0052, 0.0018),
                          w.brass, w.root)
        bot_cap = w.block(f'SoilCapBot_{tag}', (px, 0.0, z_bot + 0.0008), (0.0056, 2 * BOX_Y_HALF + 0.0052, 0.0018),
                          w.brass, w.root)
        w.tag_atlas(top_cap, 'static_metal')
        w.tag_atlas(bot_cap, 'static_metal')

    # Front & rear brass lower retaining sill molding + delicate top brass rail clips
    mid_x = 0.5 * (BOX_X0 + BOX_X1)
    box_w = BOX_X1 - BOX_X0
    for sy_tag, y_edge in [('Front', -BOX_Y_HALF - 0.0012), ('Back', BOX_Y_HALF + 0.0012)]:
        sill = w.block(f'SoilSill_{sy_tag}', (mid_x, y_edge, z_bot + 0.0009), (box_w + 0.008, 0.0020, 0.0018),
                       w.brass, w.root)
        w.tag_atlas(sill, 'static_metal')
        for rx in (BOX_X0 - 0.0022, BOX_X1 + 0.0022):
            for rz in (z_bot + 0.0012, z_top + 0.0008):
                rv = w.cylinder(f'FrameRivet_{sy_tag}_{rx:.3f}_{rz:.3f}', (rx, y_edge - (0.0018 if y_edge < 0 else -0.0018), rz),
                                0.00075, 0.0006, w.brass_bright, w.root, axis='Y', sides=16)
                w.tag_atlas(rv, 'static_metal')

    # Front & back ultra-clear thin optical glass panes (`opacity: 0.025`, zero foggy haze)
    glass_mat = bpy.data.materials.new('Soil observation glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#e8f5f3'
    glass_mat['glassOpacity'] = 0.025

    pane_h = h - 0.0015
    pane_z = z_bot + 0.0010 + pane_h * 0.5
    w.block('SOIL_GlassFront', (mid_x, -BOX_Y_HALF - 0.0011, pane_z), (box_w + 0.001, 0.0009, pane_h), glass_mat, w.root)
    w.block('SOIL_GlassBack', (mid_x, BOX_Y_HALF + 0.0011, pane_z), (box_w + 0.001, 0.0009, pane_h), glass_mat, w.root)


def build_four_plaques(w: AntiqueWorkshop):
    """Build 4 front engraved aged-brass plaques cleanly elevated above the walnut front rail."""
    labels = ['矿物质', '有机质', '孔隙水', '孔隙空气']
    xs = [-0.049, -0.023, 0.003, 0.029]
    y_bl = -0.0258
    z_plaque = 0.0176
    easel = w.block('PlaquesEaselRail', (-0.010, y_bl + 0.0022, 0.0148), (0.106, 0.0046, 0.0044), w.wood, w.root)
    w.tag_atlas(easel, 'static_wood')

    for i, (text, px) in enumerate(zip(labels, xs)):
        plaque = w.antique_brass_plaque(
            text, (px, y_bl, z_plaque), 0.0242, 0.0092,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'SOIL_Plaque_{i}',
        )
        plaque.rotation_euler = (pi * 0.34, 0.0, 0.0)


def build_retort_pipette_and_gauge(w: AntiqueWorkshop):
    """Build right-side brass retort stand, bosshead clamp, optical glass pipette, droplet & moisture dial."""
    rx, ry_bl = 0.055, 0.003
    deck_z = PLINTH_H

    # Stepped turned brass stand base + vertical upright rod + top finial
    stand_base = w.revolved_annulus('RetortStandBase', [
        (0.0, deck_z),
        (0.0115, deck_z),
        (0.0115, deck_z + 0.0022),
        (0.0075, deck_z + 0.0046),
        (0.0032, deck_z + 0.0056),
        (0.0, deck_z + 0.0056),
    ], w.brass, w.root, segs=36, atlas='static_metal')
    stand_base.location = (rx, ry_bl, 0.0)

    rod_h = 0.098
    rod = w.cylinder('RetortRod', (rx, ry_bl, deck_z + 0.004 + rod_h * 0.5), 0.0018, rod_h, w.brass_bright, w.root, sides=24)
    finial = w.cylinder('RetortFinial', (rx, ry_bl, deck_z + 0.004 + rod_h + 0.002), 0.0024, 0.0036, w.brass, w.root, sides=24)
    w.tag_atlas(rod, 'static_metal')
    w.tag_atlas(finial, 'static_metal')

    # Upper bosshead clamp + knurled brass thumbscrew holding angled pipette
    clamp_z = 0.098
    clamp_block = w.block('ClampBosshead', (rx - 0.002, ry_bl, clamp_z), (0.0095, 0.0072, 0.0075), w.brass, w.root)
    w.tag_atlas(clamp_block, 'static_metal')
    w.knurled_thumbscrew('ClampThumbscrew', (rx + 0.0048, ry_bl, clamp_z), axis='X',
                         radius=0.0032, thickness=0.0020, mat=w.brass_bright, parent=w.root, atlas='static_metal')

    # Angled pipette ring collar gripping pipette body cleanly at clamp axis
    p_start = Vector((rx + 0.011, ry_bl, 0.1055))
    p_tip = Vector((DRIP_X, DRIP_Y_BL, 0.0852))
    p_vec = p_tip - p_start
    p_len = p_vec.length
    pip_root = w.pivot('PipetteAssembly', p_start, w.root)
    pip_root.rotation_euler = p_vec.to_track_quat('Z', 'Y').to_euler()

    # Brass sleeve clamp gripping upper pipette neck
    sleeve = w.cylinder('PipetteBrassSleeve', (0, 0, p_len * 0.22), 0.0032, 0.011, w.brass_bright, pip_root, sides=28)
    w.tag_atlas(sleeve, 'static_metal')

    # Optical glass pipette shell (crystal-clear optical glass)
    pip_glass_mat = bpy.data.materials.new('Pipette optical glass')
    pip_glass_mat.use_nodes = True
    pip_glass_mat['museumFinish'] = 'glass'
    pip_glass_mat['glassTint'] = '#f0faf9'
    pip_glass_mat['glassOpacity'] = 0.050

    segs = 28
    # (z_along_pipette, outer_radius)
    pip_profile = [
        (0.000, 0.0014),
        (0.002, 0.0033),
        (p_len * 0.18, 0.0033),
        (p_len * 0.26, 0.0022),
        (p_len * 0.80, 0.0019),
        (p_len * 0.94, 0.00105),
        (p_len * 1.00, 0.00055),
    ]
    verts, faces = [], []
    for z_p, r_p in pip_profile:
        for i in range(segs):
            a = i * 2 * pi / segs
            verts.append((r_p * cos(a), r_p * sin(a), z_p))
    for row in range(len(pip_profile) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            a = row * segs + i
            b = row * segs + ni
            c = (row + 1) * segs + ni
            d = (row + 1) * segs + i
            faces.append((a, b, c, d))
    faces.append(tuple(reversed(range(segs))))
    me_pip = bpy.data.meshes.new('PipetteGlassMesh')
    me_pip.from_pydata(verts, [], faces)
    me_pip.update()
    for p in me_pip.polygons:
        p.use_smooth = True
    pip_glass = bpy.data.objects.new('SOIL_PipetteGlass', me_pip)
    w.scene.collection.objects.link(pip_glass)
    w.part(pip_glass, 'SOIL_PipetteGlass', pip_glass_mat, pip_root)

    # Inner clear water column (`SOIL_PipetteWater`, kept neatly in lower tapered bore)
    water_col_mat = bpy.data.materials.new('Pipette water')
    water_col_mat.use_nodes = True
    water_col_mat['museumFinish'] = 'glass'
    water_col_mat['glassTint'] = '#b6e6ec'
    water_col_mat['glassOpacity'] = 0.20
    w_col = w.cylinder('SOIL_PipetteWater', (0, 0, p_len * 0.62), 0.00105, p_len * 0.42, water_col_mat, pip_root, sides=20)

    # Pendant / falling crystal droplet beneath nozzle tip (`SOIL_Droplet` EMPTY -> child pear droplet)
    droplet_piv = w.pivot('SOIL_Droplet', (DRIP_X, DRIP_Y_BL, SPEC['dropTopY']), w.root)
    bm_d = bmesh.new()
    bmesh.ops.create_uvsphere(bm_d, u_segments=16, v_segments=12, radius=0.00125)
    for v in bm_d.verts:
        if v.co.z > 0:
            v.co.z *= 1.55
            t_up = v.co.z / 0.0019
            v.co.x *= max(0.3, 1.0 - 0.55 * t_up)
            v.co.y *= max(0.3, 1.0 - 0.55 * t_up)
    me_d = bpy.data.meshes.new('DropletMesh')
    bm_d.to_mesh(me_d)
    bm_d.free()
    for p in me_d.polygons:
        p.use_smooth = True
    drop_mat = bpy.data.materials.new('Droplet water')
    drop_mat.use_nodes = True
    drop_mat['museumFinish'] = 'glass'
    drop_mat['glassTint'] = '#a8e4ea'
    drop_mat['glassOpacity'] = 0.58
    drop_obj = bpy.data.objects.new('SOIL_DropletMesh', me_d)
    w.scene.collection.objects.link(drop_obj)
    w.part(drop_obj, 'SOIL_DropletMesh', drop_mat, droplet_piv)

    # Miniature bottom-right brass moisture gauge (`SOIL_Gauge`) mounted to retort base
    gx, gy_bl, gz = rx, -0.0155, deck_z + 0.0135
    gauge = w.pivot('SOIL_Gauge', (gx, gy_bl, gz), w.root)
    gauge.rotation_euler = (pi * 0.42, 0.0, 0.0)
    g_r = 0.0090
    g_case = w.revolved_annulus('GaugeBezel', [
        (0.0, -0.0030),
        (g_r * 1.12, -0.0030),
        (g_r * 1.14, 0.0016),
        (g_r * 1.05, 0.0024),
        (g_r * 0.94, 0.0024),
        (g_r * 0.94, 0.0005),
        (0.0, 0.0005),
    ], w.brass, gauge, segs=36, atlas='static_metal')
    g_face = w.cylinder('GaugeFace', (0, 0, 0.0007), g_r * 0.94, 0.0009, w.ivory_enamel, gauge, sides=36)
    g_stem = w.cylinder('GaugeStem', (0, -g_r * 1.05, -0.0012), 0.0014, 0.008, w.brass, gauge, axis='Y', sides=16)
    w.tag_atlas(g_face, 'static_metal')
    w.tag_atlas(g_stem, 'static_metal')

    for t_i in range(9):
        a = -0.68 * pi + t_i * (1.36 * pi / 8.0)
        tk = w.block(f'GaugeTick_{t_i}', (g_r * 0.76 * sin(a), g_r * 0.76 * cos(a), 0.00122),
                     (0.00028, 0.0015, 0.00018), w.engraving, gauge)
        tk.rotation_euler = (0, 0, -a)
        w.tag_atlas(tk, 'static_metal')

    g_ptr = w.pivot('SOIL_GaugePointer', (0, 0, 0.00165), gauge)
    g_needle = w.block('GaugeNeedle', (0, 0.0028, 0.00015), (0.00055, 0.0066, 0.00028), w.blued_steel, g_ptr)
    g_cap = w.cylinder('GaugePin', (0, 0, 0.0002), 0.0012, 0.0009, w.brass_bright, g_ptr, sides=16)
    w.tag_tree(g_ptr, 'dynamic_brass')


def bake_fissure_mask(soil_obj, out_png: Path, res=1024):
    """Bake SOIL_Block's `FissureMask` ColorAttribute using its exact packed `UVMap`."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 2
    sc.cycles.use_denoising = False

    mask_mat = bpy.data.materials.new('__MaskBakeMat')
    mask_mat.use_nodes = True
    nodes, links = mask_mat.node_tree.nodes, mask_mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    emit = nodes.new('ShaderNodeEmission')
    attr = nodes.new('ShaderNodeAttribute')
    attr.attribute_name = 'FissureMask'
    links.new(attr.outputs['Color'], emit.inputs['Color'])
    links.new(emit.outputs['Emission'], out.inputs['Surface'])

    img = bpy.data.images.new('soil_fissure_mask', res, res, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color'
    t = nodes.new('ShaderNodeTexImage')
    t.image = img
    t.select = True
    nodes.active = t

    saved_mats = list(soil_obj.data.materials)
    soil_obj.data.materials.clear()
    soil_obj.data.materials.append(mask_mat)

    bpy.ops.object.select_all(action='DESELECT')
    soil_obj.select_set(True)
    bpy.context.view_layer.objects.active = soil_obj
    bpy.ops.object.bake(type='EMIT', use_clear=True, margin=8)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.image_settings.color_depth = '8'
    img.save_render(str(out_png), scene=sc)

    soil_obj.data.materials.clear()
    for m in saved_mats:
        soil_obj.data.materials.append(m)
    bpy.data.materials.remove(mask_mat)
    bpy.data.images.remove(img)
    print(f'[MASK] Saved UV-exact fissure mask -> {out_png} ({out_png.stat().st_size / 1024:.1f} KB)')


def main():
    w = AntiqueWorkshop('SoilInstrument')
    w.root.name = 'SoilInstrument'

    # 1. Stepped classical walnut plinth (146 x 68 x 13 mm)
    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.008)

    # 2. Fractured Poly Haven soil monolith + 42 embedded mineral pebbles
    soil_mat = make_soil_monolith_material(w)
    soil_obj = build_soil_monolith(w, soil_mat)
    build_embedded_pebbles(w)

    # 3. Walnut side posts with riveted brass brackets + clear optical glass panes + 4 front engraved plaques
    build_observation_frame_and_glass(w)
    build_four_plaques(w)

    # 4. Right brass retort stand, clamp thumbscrew, glass pipette, droplet & miniature gauge
    build_retort_pipette_and_gauge(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/soil-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1024, 'ao': 'static'},
            'plaques': {'res': 1024, 'ao': 'static'},
            'pebbles': {'res': 512, 'ao': 'static'},
            'static_wood': {'res': 768, 'ao': 'static'},
            'dynamic_brass': {'res': 512, 'ao': 'local'},
            'soil_monolith': {'res': 1536, 'ao': 'static'},
        },
        samples=16,
    )

    # Bake UV-exact infiltration fissure mask onto `SOIL_Block` using the packed `UVMap`
    bake_fissure_mask(soil_obj, ROOT / 'public/instruments/soil-infiltration-mask.png', res=1024)
    print('SOIL MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
