"""Build the 18th-century brass coastal tide instrument (`tide-instrument.glb`).

Maintains exact metric contract with `src/assets/tide-instrument.json`,
`src/textbook-tide-instrument.ts`, `src/textbook-museum-mount.ts`, and
`scripts/review-tide-instrument.mjs` while authoring museum-grade geometry and
baking 2K Cycles OptiX PBR atlases (BaseColor, Normal, ORM).
"""
import json
import math
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/tide-instrument.json').read_text('utf-8'))
TANK = SPEC['tank']
BEACH = SPEC['beach']
BOAT = SPEC['boat']
INP = SPEC['input']
SPUR = SPEC['spur']
DIAL_R = SPEC['dialRadius']
BASE_WATER = SPEC['baseWaterY']


def bed_gltf(x: float, z_gltf: float) -> float:
    """Exact beach bed height matching `textbook-tide-instrument.ts` shader."""
    bend = BEACH['bend'] * (sin(z_gltf * 74.0) + 0.34 * sin(z_gltf * 177.0 + 0.6))
    return (TANK['floor'] + 0.0006) + BEACH['slope'] * max(0.0, x - BEACH['toe'] + bend)


def make_coastal_sand_material(w: AntiqueWorkshop):
    """Layered Poly Haven `damp_beach_sand` + `coast_sand_01` Cycles shader."""
    mat = w.surface('Coastal sand', 'c9b68b', 0.0, 0.78)
    mat['museumFinish'] = 'sand'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    damp_diff = w._box_tex(tree, 'damp_beach_sand/damp_beach_sand_diff_2k.jpg', 16.0)
    damp_rough = w._box_tex(tree, 'damp_beach_sand/damp_beach_sand_rough_2k.jpg', 16.0, non_color=True)
    damp_norm = w._box_tex(tree, 'damp_beach_sand/damp_beach_sand_nor_gl_2k.jpg', 16.0, non_color=True)

    dry_diff = w._box_tex(tree, 'coast_sand_01/coast_sand_01_diff_2k.jpg', 18.0)
    dry_rough = w._box_tex(tree, 'coast_sand_01/coast_sand_01_rough_2k.jpg', 18.0, non_color=True)
    dry_norm = w._box_tex(tree, 'coast_sand_01/coast_sand_01_nor_gl_2k.jpg', 18.0, non_color=True)

    # Height-driven dry/wet dune transition in world coords (note Exhibit z0 = 0.018)
    geom = nodes.new('ShaderNodeNewGeometry')
    sep_xyz = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geom.outputs['Position'], sep_xyz.inputs['Vector'])

    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 72.0
    noise.inputs['Detail'].default_value = 6.0
    links.new(geom.outputs['Position'], noise.inputs['Vector'])

    n_off = nodes.new('ShaderNodeMapRange')
    n_off.inputs['From Min'].default_value = 0.0
    n_off.inputs['From Max'].default_value = 1.0
    n_off.inputs['To Min'].default_value = -0.004
    n_off.inputs['To Max'].default_value = 0.004
    links.new(noise.outputs['Fac'], n_off.inputs['Value'])

    h_plus = nodes.new('ShaderNodeMath')
    h_plus.operation = 'ADD'
    links.new(sep_xyz.outputs['Z'], h_plus.inputs[0])
    links.new(n_off.outputs['Result'], h_plus.inputs[1])

    zone = nodes.new('ShaderNodeMapRange')
    # Dry upper beach begins smoothly around 0.018 + 0.025 = 0.043 m
    zone.inputs['From Min'].default_value = 0.018 + 0.021
    zone.inputs['From Max'].default_value = 0.018 + 0.032
    links.new(h_plus.outputs['Value'], zone.inputs['Value'])

    # Subtle coastal ripple banding across sand gradient
    wave = nodes.new('ShaderNodeTexWave')
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.inputs['Scale'].default_value = 42.0
    wave.inputs['Distortion'].default_value = 2.8
    wave.inputs['Detail'].default_value = 3.0
    links.new(geom.outputs['Position'], wave.inputs['Vector'])

    mix_diff = nodes.new('ShaderNodeMix')
    mix_diff.data_type = 'RGBA'
    links.new(zone.outputs['Result'], mix_diff.inputs[0])
    links.new(damp_diff.outputs['Color'], mix_diff.inputs[6])
    links.new(dry_diff.outputs['Color'], mix_diff.inputs[7])

    # Warm sunlit coastal sand tone tint (bright golden upper berm + richer wet foreshore)
    warm = nodes.new('ShaderNodeMix')
    warm.data_type = 'RGBA'
    warm.blend_type = 'SCREEN'
    warm.inputs[0].default_value = 0.22
    warm.inputs[7].default_value = (*linear_rgb('e8d4a6'), 1.0)
    links.new(mix_diff.outputs[2], warm.inputs[6])

    tone_mult = nodes.new('ShaderNodeMix')
    tone_mult.data_type = 'RGBA'
    tone_mult.blend_type = 'MULTIPLY'
    tone_mult.inputs[0].default_value = 0.34
    tone_mult.inputs[7].default_value = (*linear_rgb('ecd9ae'), 1.0)
    links.new(warm.outputs[2], tone_mult.inputs[6])
    links.new(tone_mult.outputs[2], bsdf.inputs['Base Color'])

    mix_r = nodes.new('ShaderNodeMix')
    mix_r.data_type = 'FLOAT'
    links.new(zone.outputs['Result'], mix_r.inputs[0])
    links.new(damp_rough.outputs['Color'], mix_r.inputs[2])
    links.new(dry_rough.outputs['Color'], mix_r.inputs[3])
    r_map = nodes.new('ShaderNodeMapRange')
    r_map.inputs['To Min'].default_value = 0.62
    r_map.inputs['To Max'].default_value = 0.94
    links.new(mix_r.outputs[0], r_map.inputs['Value'])
    links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

    # Combine micro sand scan normal + subtle wind/tidal ripple bump
    mix_n = nodes.new('ShaderNodeMix')
    mix_n.data_type = 'RGBA'
    links.new(zone.outputs['Result'], mix_n.inputs[0])
    links.new(damp_norm.outputs['Color'], mix_n.inputs[6])
    links.new(dry_norm.outputs['Color'], mix_n.inputs[7])
    sep_n = nodes.new('ShaderNodeSeparateColor')
    links.new(mix_n.outputs[2], sep_n.inputs['Color'])

    ripple_add = nodes.new('ShaderNodeMath')
    ripple_add.operation = 'MULTIPLY_ADD'
    links.new(wave.outputs['Fac'], ripple_add.inputs[0])
    ripple_add.inputs[1].default_value = 0.35
    links.new(sep_n.outputs['Red'], ripple_add.inputs[2])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.24
    bump.inputs['Distance'].default_value = 0.00055
    links.new(ripple_add.outputs['Value'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def retexture_children(obj, mat):
    """Ensure all child meshes of a procedural gear/bracket use AntiqueWorkshop PBR shaders."""
    targets = [obj, *obj.children_recursive]
    for o in targets:
        if o.type == 'MESH':
            if o.data.materials:
                o.data.materials[0] = mat
            else:
                o.data.materials.append(mat)


def build_sand_beach(w: AntiqueWorkshop, sand_mat):
    """Build dense displaced sandbank + organic upper dune tufts directly under root."""
    nx, ny = 96, 64
    x0, x1 = TANK['left'] + 0.0006, TANK['right'] - 0.0006
    # y_bl in [-front, -back] -> back_gltf = -0.043 (y_bl = +0.043), front_gltf = 0.032 (y_bl = -0.032)
    y0_bl, y1_bl = -TANK['front'] + 0.0006, -TANK['back'] - 0.0006
    z_floor = TANK['floor']

    verts = []
    faces = []
    # Top displaced surface
    for iy in range(ny + 1):
        v = iy / ny
        y_bl = y0_bl + (y1_bl - y0_bl) * v
        z_gltf = -y_bl
        for ix in range(nx + 1):
            u = ix / nx
            x = x0 + (x1 - x0) * u
            h = bed_gltf(x, z_gltf)
            # Subtle natural micro-undulation only along higher dry sand berm
            if x > BEACH['toe'] + 0.015:
                dune_blend = min(1.0, (x - (BEACH['toe'] + 0.015)) / 0.04)
                h += 0.00045 * dune_blend * sin(x * 165.0 + y_bl * 95.0) * cos(y_bl * 130.0)
            h = min(h, TANK['rim'] - 0.0022)
            verts.append((x, y_bl, h))

    # Perimeter base ring at tank floor for solid enclosed beach volume
    top_count = (nx + 1) * (ny + 1)
    for iy in range(ny + 1):
        v = iy / ny
        y_bl = y0_bl + (y1_bl - y0_bl) * v
        for ix in range(nx + 1):
            u = ix / nx
            x = x0 + (x1 - x0) * u
            verts.append((x, y_bl, z_floor - 0.0003))

    def idx(r, c):
        return r * (nx + 1) + c

    for iy in range(ny):
        for ix in range(nx):
            a, b, c, d = idx(iy, ix), idx(iy, ix + 1), idx(iy + 1, ix + 1), idx(iy + 1, ix)
            faces.append((a, b, c, d))
            ba, bb, bc, bd = a + top_count, b + top_count, c + top_count, d + top_count
            faces.append((bd, bc, bb, ba))

    # Stitch outer side walls
    for ix in range(nx):
        faces.append((idx(0, ix), idx(0, ix) + top_count, idx(0, ix + 1) + top_count, idx(0, ix + 1)))
        faces.append((idx(ny, ix + 1), idx(ny, ix + 1) + top_count, idx(ny, ix) + top_count, idx(ny, ix)))
    for iy in range(ny):
        faces.append((idx(iy + 1, 0), idx(iy + 1, 0) + top_count, idx(iy, 0) + top_count, idx(iy, 0)))
        faces.append((idx(iy, nx), idx(iy, nx) + top_count, idx(iy + 1, nx) + top_count, idx(iy + 1, nx)))

    me = bpy.data.meshes.new('Beach_bed')
    me.from_pydata(verts, [], faces)
    me.update()
    # Smooth upper terrain, crisp side walls
    side_start = nx * ny * 2
    for fi, p in enumerate(me.polygons):
        p.use_smooth = fi < side_start
    # Direct MESH named 'TIDE_SandBeach' so `scene.getObjectByName('TIDE_SandBeach').material` is live
    sand_obj = bpy.data.objects.new('TIDE_SandBeach', me)
    w.scene.collection.objects.link(sand_obj)
    w.part(sand_obj, 'TIDE_SandBeach', sand_mat, w.root)
    w.tag_atlas(sand_obj, 'nature')

    # Delicate dry coastal dune micro-scrub tufts scattered organically across upper-right dry berm
    scrub_mat = w.surface('Dry dune scrub', '354328', 0.0, 0.85)
    scrub_mat['museumFinish'] = 'sand'
    for k in range(26):
        h1 = (math.sin(k * 12.9898 + 4.1) * 43758.5453) % 1.0
        h2 = (math.sin(k * 78.233 + 1.7) * 29431.123) % 1.0
        h3 = (math.sin(k * 39.425 + 7.3) * 15731.743) % 1.0
        fx = 0.015 + 0.026 * (h1 ** 0.72)
        y_bl = -0.026 + 0.062 * h2
        fz = bed_gltf(fx, -y_bl) + 0.00025
        ang = h3 * 2 * pi
        r = 0.00026 + 0.00022 * h3
        tuft = w.cylinder(f'DuneScrub_{k}', (fx, y_bl, fz), r, 0.0005 + 0.0004 * (1 - h3),
                          scrub_mat, w.root, sides=6)
        tuft.rotation_euler = (0.22 * sin(ang), 0.22 * cos(ang), ang)
        w.tag_atlas(tuft, 'nature')

    return sand_obj


def build_water_volume(w: AntiqueWorkshop):
    """Smooth subdivided seawater volume mesh (ripples & foam come from WebGL shader)."""
    water_pivot = w.pivot('TIDE_WaterSurface', (0, 0, BASE_WATER), w.root)
    depth = BASE_WATER - TANK['floor']
    water_pivot['waterDepthMetres'] = depth

    nx, ny = 56, 36
    x0, x1 = TANK['left'] + 0.0008, TANK['right'] - 0.0008
    y0_bl, y1_bl = -TANK['front'] + 0.0008, -TANK['back'] - 0.0008
    verts = []
    faces = []
    for iz, z in enumerate((0.0, -depth)):
        for iy in range(ny + 1):
            y_bl = y0_bl + (y1_bl - y0_bl) * (iy / ny)
            for ix in range(nx + 1):
                x = x0 + (x1 - x0) * (ix / nx)
                verts.append((x, y_bl, z))
    layer = (nx + 1) * (ny + 1)
    def idx(l, r, c):
        return l * layer + r * (nx + 1) + c

    for iy in range(ny):
        for ix in range(nx):
            faces.append((idx(0, iy, ix), idx(0, iy, ix + 1), idx(0, iy + 1, ix + 1), idx(0, iy + 1, ix)))
            faces.append((idx(1, iy + 1, ix), idx(1, iy + 1, ix + 1), idx(1, iy, ix + 1), idx(1, iy, ix)))
    for ix in range(nx):
        faces.append((idx(0, 0, ix), idx(1, 0, ix), idx(1, 0, ix + 1), idx(0, 0, ix + 1)))
        faces.append((idx(0, ny, ix + 1), idx(1, ny, ix + 1), idx(1, ny, ix), idx(0, ny, ix)))
    for iy in range(ny):
        faces.append((idx(0, iy + 1, 0), idx(1, iy + 1, 0), idx(1, iy, 0), idx(0, iy, 0)))
        faces.append((idx(0, iy, nx), idx(1, iy, nx), idx(1, iy + 1, nx), idx(0, iy + 1, nx)))

    water_mat = bpy.data.materials.new('Clear seawater')
    water_mat.use_nodes = True
    me = bpy.data.meshes.new('WaterVolume')
    me.from_pydata(verts, [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new('Seawater volume', me)
    w.scene.collection.objects.link(obj)
    w.part(obj, 'Seawater volume', water_mat, water_pivot)
    # Explicitly NOT tagged for baking; driven optically in WebGL
    return water_pivot


def build_tank_frame_and_glass(w: AntiqueWorkshop):
    """Build brass corner L-posts, ball finials, top/bottom rails, and optical glass panes."""
    x0, x1 = TANK['left'], TANK['right']
    y_front, y_back = -TANK['front'], -TANK['back']
    cx, cy = 0.5 * (x0 + x1), 0.5 * (y_front + y_back)
    sx, sy = x1 - x0, y_back - y_front
    zf, zr = TANK['floor'], TANK['rim']
    h = zr - zf

    # Lower brass glazing sill rails + upper chamfered brass top rim
    rail_t = 0.0024
    for z_rail, above in [(zf + 0.0005, False), (zr, True)]:
        for name_suffix, center, size in [
            ('Front', (cx, y_front, z_rail), (sx + rail_t, rail_t, rail_t)),
            ('Back', (cx, y_back, z_rail), (sx + rail_t, rail_t, rail_t)),
            ('Left', (x0, cy, z_rail), (rail_t, sy + rail_t, rail_t)),
            ('Right', (x1, cy, z_rail), (rail_t, sy + rail_t, rail_t)),
        ]:
            b = w.block(f'TankRail_{name_suffix}_{"Top" if above else "Bot"}', center, size, w.brass, w.root)
            bev = b.modifiers.new('RailBev', 'BEVEL')
            bev.width, bev.segments = 0.00035, 2
            w.tag_atlas(b, 'static_metal')
            if above:
                b['aboveWaterFitting'] = True

    # Corner brass posts, molded square shoes, and top finials
    for sx_tag, x in [('L', x0), ('R', x1)]:
        for sy_tag, y in [('F', y_front), ('B', y_back)]:
            post = w.block(f'CornerPost_{sx_tag}{sy_tag}', (x, y, zf + h * 0.5),
                           (0.0025, 0.0025, h), w.brass, w.root)
            shoe = w.block(f'CornerShoe_{sx_tag}{sy_tag}', (x, y, zf + 0.0014),
                           (0.0040, 0.0040, 0.0028), w.brass_bright, w.root)
            finial = w.cylinder(f'CornerFinial_{sx_tag}{sy_tag}', (x, y, zr + 0.0017),
                                0.0015, 0.0014, w.brass_bright, w.root, sides=20)
            w.tag_atlas(post, 'static_metal')
            w.tag_atlas(shoe, 'static_metal')
            w.tag_atlas(finial, 'static_metal')
            finial['aboveWaterFitting'] = True

    # Subtle crystal-clear optical glass panes
    glass_mat = bpy.data.materials.new('Optical tank glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#b8e0da'
    glass_mat['glassOpacity'] = 0.07

    edge_mat = bpy.data.materials.new('Cut plate glass edge')
    edge_mat.use_nodes = True
    edge_mat['museumFinish'] = 'glass'
    edge_mat['glassTint'] = '#78bfb7'
    edge_mat['glassOpacity'] = 0.28

    pane_h = h - 0.0026
    pane_z = zf + 0.0013 + pane_h * 0.5
    thick = 0.0009
    for pname, center, size in [
        ('Front or rear pane', (cx, y_front, pane_z), (sx - 0.002, thick, pane_h)),
        ('Front or rear pane.001', (cx, y_back, pane_z), (sx - 0.002, thick, pane_h)),
        ('End pane', (x0, cy, pane_z), (thick, sy - 0.002, pane_h)),
        ('End pane.001', (x1, cy, pane_z), (thick, sy - 0.002, pane_h)),
    ]:
        w.block(pname, center, size, glass_mat, w.root)
        # Keep unbaked for Fresnel museumGlass material replacement

    # Delicate teal glass top edge strips inside top rim
    for ename, center, size in [
        ('Glass edge front', (cx, y_front + 0.0005, zr - 0.0014), (sx - 0.003, 0.0012, 0.0010)),
        ('Glass edge left', (x0 + 0.0005, cy, zr - 0.0014), (0.0012, sy - 0.003, 0.0010)),
    ]:
        e = w.block(ename, center, size, edge_mat, w.root)
        e['aboveWaterFitting'] = True


def build_clinker_boat(w: AntiqueWorkshop):
    """Build detailed wooden rowboat matching hull envelope clipped by water shader."""
    bx = BOAT['x']
    by_bl = -BOAT['z']
    length = BOAT['length']
    beam_full = BOAT['beam']
    boat_pivot = w.pivot('TIDE_Boat', (bx, by_bl, 0.02385), w.root)

    # Sample seabed under whole hull footprint so boat keel rests cleanly above sand
    sand_pts = []
    for ds in (-0.42, -0.2, 0.0, 0.2, 0.42):
        for db in (-0.35, 0.0, 0.35):
            sand_pts.append(bed_gltf(bx + db * beam_full, BOAT['z'] + ds * length))
    boat_pivot['sandMinY'] = max(sand_pts) + 0.00045

    ns, nr = 24, 9
    h_hull = 0.0032
    verts, faces = [], []
    # Profile parameterized along station s in [0, 1] and cross-section t in [-1, 1] (port->keel->starboard)
    for is_ in range(ns + 1):
        s = is_ / ns
        y_local = (s - 0.5) * length
        rise = 0.00135 * (abs(2.0 * s - 1.0) ** 3)
        half_b = 0.5 * beam_full * (max(0.025, sin(s * pi)) ** 0.71)
        for outer in (True, False):
            scale = 1.0 if outer else 0.84
            z_off = 0.0 if outer else 0.00048
            for ir in range(nr + 1):
                t = -1.0 + 2.0 * (ir / nr)  # -1 left gunwale, 0 keel, +1 right gunwale
                u_abs = abs(t)
                x = t * half_b * scale
                # Flare curve from keel up to gunwale
                z = rise + z_off + (h_hull - rise * 0.45 - z_off) * (u_abs ** 1.35)
                verts.append((x, y_local, z))

    stride = (nr + 1) * 2
    for is_ in range(ns):
        for ir in range(nr):
            o0 = is_ * stride + ir
            o1 = o0 + 1
            o2 = (is_ + 1) * stride + ir + 1
            o3 = (is_ + 1) * stride + ir
            faces.append((o0, o3, o2, o1))
            i0 = o0 + (nr + 1)
            i1 = i0 + 1
            i2 = (is_ + 1) * stride + (nr + 1) + ir + 1
            i3 = (is_ + 1) * stride + (nr + 1) + ir
            faces.append((i0, i1, i2, i3))
        # Gunwale lip capping left & right edges
        for edge_ir in (0, nr):
            lo0 = is_ * stride + edge_ir
            lo1 = (is_ + 1) * stride + edge_ir
            li0 = lo0 + (nr + 1)
            li1 = lo1 + (nr + 1)
            if edge_ir == 0:
                faces.append((lo0, li0, li1, lo1))
            else:
                faces.append((lo0, lo1, li1, li0))

    me = bpy.data.meshes.new('RowboatHull')
    me.from_pydata(verts, [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    hull = bpy.data.objects.new('Rowboat hull', me)
    w.scene.collection.objects.link(hull)
    w.part(hull, 'Rowboat hull', w.wood, boat_pivot)
    hull['aboveWaterFitting'] = True
    w.tag_atlas(hull, 'dynamic_brass')

    # Interior thwarts (benches) + brass stem caps
    for k, sy in enumerate((-0.0028, 0.0022)):
        thwart = w.block(f'BoatThwart_{k}', (0, sy, 0.0022), (beam_full * 0.72, 0.0016, 0.00045), w.wood_y, boat_pivot)
        thwart['aboveWaterFitting'] = True
        w.tag_atlas(thwart, 'dynamic_brass')
    for k, sy in enumerate((-length * 0.45, length * 0.45)):
        stem = w.block(f'BoatStem_{k}', (0, sy, 0.0033), (0.00055, 0.0011, 0.0012), w.brass_bright, boat_pivot)
        stem['aboveWaterFitting'] = True
        w.tag_atlas(stem, 'dynamic_brass')
    return boat_pivot


def build_tide_staff(w: AntiqueWorkshop):
    """Graduated ivory/oxide-red enamel tide staff in aged-brass frame."""
    sx, sy_bl = -0.020, -0.015
    z_bot = bed_gltf(sx, -sy_bl) - 0.0006
    z_top = TANK['rim'] - 0.0035
    h = z_top - z_bot
    cz = 0.5 * (z_bot + z_top)

    foot = w.cylinder('Tide staff foot', (sx, sy_bl, z_bot + 0.0005), 0.0019, 0.0008, w.brass, w.root, sides=16)
    backing = w.block('Tide staff', (sx, sy_bl, cz), (0.0025, 0.0021, h), w.brass, w.root)
    cap = w.block('Staff brass cap', (sx, sy_bl, z_top + 0.0005), (0.0030, 0.0025, 0.0010), w.brass_bright, w.root)
    for o in (foot, backing, cap):
        w.tag_atlas(o, 'static_metal')

    # Ten alternating ivory & oxide-red enamel divisions facing front (-Y_bl)
    seg_n = 10
    seg_h = (h - 0.0014) / seg_n
    for i in range(seg_n):
        sz = z_bot + 0.0007 + (i + 0.5) * seg_h
        mat = w.ruby_enamel if (i % 2 == 0) else w.ivory_enamel
        band = w.block(f'Staff tide division.{i:03d}', (sx, sy_bl - 0.0009, sz),
                       (0.0019, 0.00045, seg_h * 0.94), mat, w.root)
        w.tag_atlas(band, 'static_metal')


def build_dial_and_mechanism(w: AntiqueWorkshop):
    """Build verdigris bracket, open-center Roman dial, teal-tailed hand, bevel/spur gears & twin gourd crank."""
    dx = INP['x']
    dy_bl = -INP['z']  # -0.015
    dz = INP['height']  # 0.028
    deck_z = TANK['floor']

    mod_spur = SPUR['module']  # 0.00085
    t_in, t_out = SPUR['teeth']  # 14, 28
    spacing = mod_spur * (t_in + t_out) * 0.5  # 0.01785 -> z_dial = 0.04585
    dial_z = dz + spacing
    y_spur_bl = -0.0315
    y_dial_bl = -0.0405

    # 1. Ornate verdigris cast-iron arched support pedestals under dial & input shaft
    bracket_dial = w.ornate_cast_bracket('CastBracketDial', dx, y_dial_bl + 0.0045, deck_z, dial_z - DIAL_R * 0.45,
                                         0.029, 0.0052, mat=w.cast_iron, parent=w.root, atlas='static_metal')
    bracket_in = w.ornate_cast_bracket('CastBracketInput', dx, dy_bl - 0.004, deck_z, dz - 0.001,
                                       0.024, 0.0045, mat=w.cast_iron, parent=w.root, atlas='static_metal')
    outer_post = w.create_pillow_block_bearing(0.00175)
    outer_post.name = 'Input outer pillow block'
    outer_post.parent = w.root
    outer_post.location = (dx + 0.022, dy_bl, dz)
    outer_post.rotation_euler = (0, pi / 2, 0)
    retexture_children(outer_post, w.cast_iron)
    w.tag_tree(outer_post, 'static_metal')
    stand = w.block('Input outer pillow block cast standard', (dx + 0.022, dy_bl, 0.5 * (deck_z + dz - 0.004)),
                    (0.006, 0.006, max(0.002, dz - 0.004 - deck_z)), w.cast_iron, w.root)
    w.tag_atlas(stand, 'static_metal')

    # Steel arbors + rear bearing cap (extends continuously through outer bearing to crank)
    arbor_x = w.cylinder('Dial train steel arbor', (dx + 0.017, dy_bl, dz), 0.0015, 0.042, w.steel, w.root, axis='X', sides=24)
    arbor_y = w.cylinder('Dial train steel arbor.001', (dx, -0.022, dz), 0.0014, 0.026, w.steel, w.root, axis='Y', sides=24)
    arbor_top = w.cylinder('Dial train steel arbor.002', (dx, -0.035, dial_z), 0.0016, 0.016, w.steel, w.root, axis='Y', sides=24)
    for o in (arbor_x, arbor_y, arbor_top):
        w.tag_atlas(o, 'static_metal')

    # 2. Bevel pair at (dx, dy_bl, dz): rotate rigid-body around X by +pi/2 so Bevel_H -> X, Bevel_V -> -Y_bl (+Z_gltf)
    bh, bv = w.bevel_pair('TIDE_Bevel', 0.00091, 18, 18, 0.0016, 0.0032)
    rx90 = Matrix.Rotation(pi * 0.5, 3, 'X')
    for obj in (bh, bv):
        obj.parent = w.root
        obj.location = (dx, dy_bl, dz)
        obj.rotation_euler = (rx90 @ obj.rotation_euler.to_matrix()).to_euler()
        retexture_children(obj, w.brass)
        w.tag_tree(obj, 'dynamic_brass')

    # 3. Spur gear pair (14T @ dz -> 28T @ dial_z) along countershaft y_spur_bl = -0.0315
    s_in = w.gear('TIDE_SpurInput', mod_spur, t_in, 0.0016, 0.0032)
    s_in.parent = w.root
    s_in.location = (dx, y_spur_bl, dz)
    s_in.rotation_euler = (pi * 0.5, 0.0, 0.0)
    retexture_children(s_in, w.brass)
    w.tag_tree(s_in, 'dynamic_brass')

    s_out = w.gear('TIDE_SpurOutput', mod_spur, t_out, 0.0017, 0.0030)
    s_out.parent = w.root
    s_out.location = (dx, y_spur_bl, dial_z)
    # Half-tooth phase offset around axis (-Y_bl) so teeth interlock seamlessly
    s_out.rotation_euler = (Matrix.Rotation(pi / t_out, 3, 'Y') @ Matrix.Rotation(pi * 0.5, 3, 'X')).to_euler()
    retexture_children(s_out, w.brass)
    w.tag_tree(s_out, 'dynamic_brass')

    # 4. Eccentric cam + reciprocating follower rod + deck gland cylinder
    cam = w.pivot('TIDE_Cam', (0.068, dy_bl, dz), w.root)
    cam_disc = w.cylinder('Cam eccentric', (0, 0, -0.0018), 0.0044, 0.0022, w.brass_bright, cam, axis='X', sides=28)
    cam_hub = w.cylinder('Cam boss', (0, 0, 0), 0.0022, 0.0038, w.brass, cam, axis='X', sides=20)
    w.tag_tree(cam, 'dynamic_brass')

    rod = w.pivot('TIDE_Rod', (0.070, dy_bl, dz), w.root)
    rod_stem = w.cylinder('Follower rod', (0, 0, -0.0055), 0.0010, 0.011, w.steel, rod, sides=16)
    rod_collar = w.cylinder('Follower collar', (0, 0, -0.001), 0.0018, 0.0020, w.brass, rod, sides=20)
    w.tag_tree(rod, 'dynamic_brass')

    gland = w.cylinder('Piston gland', (0.070, dy_bl, deck_z + 0.0042), 0.0026, 0.0084, w.brass, w.root, sides=24)
    piston_body = w.cylinder('Piston body', (0.070, dy_bl, deck_z + 0.0092), 0.0018, 0.0018, w.brass_bright, w.root, sides=24)
    w.tag_atlas(gland, 'static_metal')
    w.tag_atlas(piston_body, 'static_metal')

    # 5. Open-center 24-hour Brass & Fired-Ivory Enamel Clock Dial (Concept Image 1 centerpiece!)
    dial = w.pivot('TIDE_DialFace', (dx, y_dial_bl, dial_z), w.root)
    dial.rotation_euler = (pi * 0.5, 0.0, 0.0)
    # After rx = +pi/2: local X = +X, local Y = +Z_bl (up), local Z = -Y_bl (toward front viewer)

    # Outer heavy stepped brass bezel (chamfered cross-section)
    bezel = w.revolved_annulus('DialBezelOuter', [
        (DIAL_R * 0.94, 0.0044),
        (DIAL_R * 1.07, 0.0044),
        (DIAL_R * 1.10, 0.0036),
        (DIAL_R * 1.10, -0.0026),
        (DIAL_R * 1.06, -0.0033),
        (DIAL_R * 0.94, -0.0033),
    ], w.brass, dial, segs=64, atlas='static_metal')
    bezel_rim = w.revolved_annulus('DialBezelLip', [
        (DIAL_R * 0.90, 0.0022),
        (DIAL_R * 0.955, 0.0022),
        (DIAL_R * 0.955, 0.0046),
        (DIAL_R * 0.90, 0.0046),
    ], w.brass_bright, dial, segs=64, atlas='static_metal')
    # Inner cutout brass collar (leaves central aperture r < 0.52*R completely open!)
    inner_r = DIAL_R * 0.54
    inner_bezel = w.revolved_annulus('DialInnerRing', [
        (inner_r - 0.0012, -0.0014),
        (inner_r + 0.0005, -0.0014),
        (inner_r + 0.0005, 0.0025),
        (inner_r - 0.0012, 0.0025),
    ], w.brass_bright, dial, segs=56, atlas='static_metal')
    # Open-center ivory enamel ring
    enamel_ring = w.revolved_annulus('DialEnamelRing', [
        (inner_r + 0.0004, -0.0012),
        (DIAL_R * 0.945, -0.0012),
        (DIAL_R * 0.945, 0.0018),
        (inner_r + 0.0004, 0.0018),
    ], w.ivory_enamel, dial, segs=64, atlas='static_metal')
    # Brass central slender bridge spider & center arbor bushing visible inside cutout
    spider = w.block('DialCenterBridge', (0, 0, -0.0022), (inner_r * 1.95, 0.0014, 0.0012), w.brass, dial)
    center_bush = w.cylinder('DialCenterBush', (0, 0, -0.0004), 0.0024, 0.0038, w.brass_bright, dial, sides=24)

    # 24 engraved hour/tide tick marks around dial rim
    for i in range(24):
        ang = i * 2 * pi / 24
        is_card = (i % 6 == 0)
        is_maj = (i % 2 == 0)
        r_tick = DIAL_R * (0.875 if is_card else (0.885 if is_maj else 0.895))
        t_len = DIAL_R * (0.095 if is_card else (0.068 if is_maj else 0.042))
        t_w = 0.00052 if is_card else 0.00032
        tk = w.block(f'DialTick_{i}', (r_tick * sin(ang), r_tick * cos(ang), 0.00192),
                     (t_w, t_len, 0.00030), w.engraving, dial)
        tk.rotation_euler = (0, 0, -ang)

    # Crisp georgia.ttf Roman cardinal numerals: XII, III, VI, IX
    roman_font = bpy.data.fonts.load(str(w.FONT_ROMAN)) if w.FONT_ROMAN.is_file() else None
    r_num = DIAL_R * 0.725
    for label, ang_deg in [('XII', 0), ('III', 90), ('VI', 180), ('IX', 270)]:
        a = math.radians(ang_deg)
        c = bpy.data.curves.new(f'DialNum_{label}_c', 'FONT')
        if roman_font:
            c.font = roman_font
        c.body, c.align_x, c.align_y = label, 'CENTER', 'CENTER'
        c.size = 0.0025
        c.extrude = 0.00010
        num = bpy.data.objects.new(f'DialNum_{label}', c)
        w.scene.collection.objects.link(num)
        num.parent = dial
        num.location = (r_num * sin(a), r_num * cos(a), 0.00192)
        bpy.ops.object.select_all(action='DESELECT')
        num.select_set(True)
        bpy.context.view_layer.objects.active = num
        bpy.ops.object.convert(target='MESH')
        num.data.materials.append(w.engraving)

    w.tag_tree(dial, 'static_metal')

    # 6. Counterweighted Teal-Enamel & Brass Pointer (`TIDE_Pointer` rotates around -Z_gltf = Y_bl)
    ptr = w.pivot('TIDE_Pointer', (dx, y_dial_bl - 0.0032, dial_z), w.root)
    ptr_hub = w.cylinder('PointerHub', (0, 0, 0), 0.0025, 0.0018, w.brass_bright, ptr, axis='Y', sides=24)
    ptr_needle = w.block('PointerBlade', (0, -0.0004, 0.0078), (0.0012, 0.0006, 0.0156), w.brass_bright, ptr)
    ptr_tail = w.block('PointerTail', (0, -0.0004, -0.0046), (0.0013, 0.0006, 0.0072), w.brass_bright, ptr)
    # Iconic round teal-enamel counterweight medallion (matches Concept 1!)
    medallion_ring = w.cylinder('PointerMedallionRing', (0, -0.0004, -0.0086), 0.0030, 0.0010, w.brass, ptr, axis='Y', sides=28)
    medallion_fill = w.cylinder('PointerMedallionTeal', (0, -0.00055, -0.0086), 0.0024, 0.0009, w.teal_enamel, ptr, axis='Y', sides=28)
    ptr_cap = w.cylinder('PointerCapPin', (0, -0.0011, 0), 0.0011, 0.0012, w.brass_bright, ptr, axis='Y', sides=20)
    w.tag_tree(ptr, 'dynamic_brass')

    # 7. Balanced Forged Brass Crank + Twin Turned Walnut Gourd Handles (solid shaft into bearing)
    crank = w.pivot('TIDE_Crank', (dx, dy_bl, dz), w.root)
    cx_arm = 0.0355
    crank_shaft = w.cylinder('CrankShaftStub', (0.0275, 0, 0), 0.0018, 0.018, w.brass, crank, axis='X', sides=20)
    crank_collar = w.cylinder('CrankShaftCollar', (0.0265, 0, 0), 0.0027, 0.0026, w.brass_bright, crank, axis='X', sides=24)
    w.tag_atlas(crank_shaft, 'dynamic_brass')
    w.tag_atlas(crank_collar, 'dynamic_brass')
    crank_arm = w.forged_crank_arm('CrankBalancedArm', (cx_arm, 0, -0.013), (cx_arm, 0, 0.013),
                                   0.0028, 0.0028, 0.0028, mat=w.brass, parent=crank, atlas='dynamic_brass')
    crank_boss = w.cylinder('CrankCenterBoss', (cx_arm, 0, 0), 0.0034, 0.0042, w.brass_bright, crank, axis='X', sides=24)
    w.tag_atlas(crank_boss, 'dynamic_brass')

    # Primary drag handle EMPTY (`TIDE_Grip` at local (0.0378, 0, -0.013) -> glTF (0.0378, -0.013, 0))
    grip = w.pivot('TIDE_Grip', (0.0378, 0, -0.013), crank)
    w.turned_gourd_handle('CrankPrimaryHandle', (0, 0, 0), (0.0165, 0, 0), 0.0035,
                          wood_mat=w.wood, brass_mat=w.brass_bright, parent=grip, atlas='dynamic_brass')
    # Counterbalanced upper turned gourd knob (matches Concept 1!)
    w.turned_gourd_handle('CrankUpperHandle', (0.0378, 0, 0.013), (0.0543, 0, 0.013), 0.0035,
                          wood_mat=w.wood, brass_mat=w.brass_bright, parent=crank, atlas='dynamic_brass')


def main():
    w = AntiqueWorkshop('IntertidalInstrument')
    w.root.name = 'IntertidalInstrument'

    # 1. Stepped classical walnut plinth (166 x 102 x 12.5 mm -> Floor sole at world y = 0.018 m)
    walnut = w.stepped_walnut_plinth(0.166, 0.102, TANK['floor'], rail=0.0085)

    # 2. Riveted aged-brass front engraved plaque (`STSONG.TTF`) raised cleanly above front deck apron
    plaque = w.antique_brass_plaque('海岸潮汐仪', (-0.018, -0.0384, 0.0178), 0.048, 0.0118,
                                    parent=w.root, atlas='static_metal', node_name='EngravedPlate')
    plaque.rotation_euler = (pi * 0.41, 0.0, 0.0)
    easel = w.block('Nameplate easel', (-0.018, -0.0366, 0.0148), (0.045, 0.0042, 0.0048), w.cast_iron, w.root)
    w.tag_atlas(easel, 'static_metal')

    # 3. Displaced Poly Haven coastal sand beach + water + glass tank + wooden clinker boat + tide staff
    sand_mat = make_coastal_sand_material(w)
    build_sand_beach(w, sand_mat)
    build_water_volume(w)
    build_tank_frame_and_glass(w)
    build_clinker_boat(w)
    build_tide_staff(w)

    # 4. Ornate verdigris cast-iron dial bracket, open Roman dial, teal-tailed pointer, gears & twin crank
    build_dial_and_mechanism(w)

    # Exclude above-water brass/iron fittings from Three.js seawater transmission pass so dial & gears
    # never refract ghost-like behind the seawater surface.
    walnut_set = set(walnut.children_recursive)
    submerged_keep = {'TIDE_SandBeach', 'Tide staff', 'Tide staff foot', 'Staff brass cap'}
    for obj in w.root.children_recursive:
        if obj.type != 'MESH':
            continue
        if obj in walnut_set or obj.name in submerged_keep:
            continue
        if obj.name.startswith(('Front or rear pane', 'End pane', 'Staff ', 'DuneScrub_', 'Seawater')):
            continue
        obj['aboveWaterFitting'] = True

    # Sanity checks matching existing verification invariants
    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/tide-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1536, 'ao': 'static'},
            'static_wood': {'res': 1024, 'ao': 'static'},
            'dynamic_brass': {'res': 1024, 'ao': 'local'},
            'nature': {'res': 1536, 'ao': 'static'},
        },
        samples=16,
    )
    print('TIDE MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
