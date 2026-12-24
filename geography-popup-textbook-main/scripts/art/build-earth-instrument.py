"""Build the 18th-century brass sectional Earth & armillary meridian apparatus (`earth-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.27 Fig. 1.34
(`地球内部地震波传播速度与圈层结构`, left page).
Features:
- Stepped antique walnut plinth (`164 x 94 x 13 mm`) with 18 mm curved-page sole
- Graduated open brass meridian semicircle, polar bearings & inner core spindle
- Twin-rail steel extraction bed, threaded lead-screw, sliding carriage (`EARTH_Carriage`)
  & right-side spoked extraction handwheel (`EARTH_Handwheel`)
- Four concentric 3/4 cutaway Earth shells (`EARTH_Crust`, `EARTH_Mantle`,
  `EARTH_OuterCore`, `EARTH_InnerCore`) with equirectangular `earth.jpg` outer relief
- Front-tilted 4-stop ivory selector dial (`EARTH_SelectorDial` / `EARTH_SelectorPointer`)
- Four clickable porcelain keys (`EARTH_Key_0..3`) & riveted `STSONG.TTF` brass plaques
"""
import json
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/earth-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']

# Blender coords matching glTF globeCenter [-0.028, 0.048, -0.002] -> (-0.028, +0.002, 0.048)
GCX = SPEC['globeCenter'][0]
GCY_BL = -SPEC['globeCenter'][2]
GCZ = SPEC['globeCenter'][1]
RAIL_Z = SPEC['railY']

PLANET_EARTH_IMG = ROOT / 'work/open-assets/planets-1k/earth.jpg'

RADII = [0.0256, 0.0234, 0.0136, 0.0072]
INNERS = [0.0236, 0.0138, 0.0074, 0.0]


def make_earth_outer_material():
    if not PLANET_EARTH_IMG.is_file():
        raise FileNotFoundError(f'Missing earth texture: {PLANET_EARTH_IMG}')
    mat = bpy.data.materials.new('Planet_earth')
    mat.use_nodes = True
    mat['museumFinish'] = 'planet'
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.56
    bsdf.inputs['Metallic'].default_value = 0.02
    img = bpy.data.images.load(str(PLANET_EARTH_IMG), check_existing=True)
    img.colorspace_settings.name = 'sRGB'
    img.pack()
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def make_geology_material(w: AntiqueWorkshop, name: str, rel_folder: str, prefix: str,
                          scale: float, hex_top: str, hex_bot: str,
                          rough_min=0.58, rough_max=0.86, bump_strength=0.28, metallic=0.0):
    mat = w.surface(name, hex_top, metallic, 0.5 * (rough_min + rough_max))
    mat['museumFinish'] = 'soil' if metallic < 0.2 else 'brass'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    diff_tex = w._box_tex(tree, f'{rel_folder}/{prefix}_diff_2k.jpg', scale)
    rough_tex = w._box_tex(tree, f'{rel_folder}/{prefix}_rough_2k.jpg', scale, non_color=True)
    norm_tex = w._box_tex(tree, f'{rel_folder}/{prefix}_nor_gl_2k.jpg', scale, non_color=True)

    # Radial tint blend from inner radius to outer radius around globe center
    geom = nodes.new('ShaderNodeNewGeometry')
    sub = nodes.new('ShaderNodeVectorMath')
    sub.operation = 'SUBTRACT'
    sub.inputs[1].default_value = (GCX, GCY_BL, 0.018 + GCZ)
    dist = nodes.new('ShaderNodeVectorMath')
    dist.operation = 'LENGTH'
    links.new(geom.outputs['Position'], sub.inputs[0])
    links.new(sub.outputs[0], dist.inputs[0])

    r_ramp = nodes.new('ShaderNodeMapRange')
    r_ramp.inputs['From Min'].default_value = 0.008
    r_ramp.inputs['From Max'].default_value = 0.025
    links.new(dist.outputs['Value'], r_ramp.inputs['Value'])

    col_mix = nodes.new('ShaderNodeMix')
    col_mix.data_type = 'RGBA'
    col_mix.inputs[6].default_value = (*linear_rgb(hex_bot), 1.0)
    col_mix.inputs[7].default_value = (*linear_rgb(hex_top), 1.0)
    links.new(r_ramp.outputs['Result'], col_mix.inputs[0])

    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.72
    links.new(diff_tex.outputs['Color'], tint.inputs[6])
    links.new(col_mix.outputs[2], tint.inputs[7])
    links.new(tint.outputs[2], bsdf.inputs['Base Color'])

    r_map = nodes.new('ShaderNodeMapRange')
    r_map.inputs['To Min'].default_value = rough_min
    r_map.inputs['To Max'].default_value = rough_max
    links.new(rough_tex.outputs['Color'], r_map.inputs['Value'])
    links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = bump_strength
    bump.inputs['Distance'].default_value = 0.0005
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm_tex.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def create_sphere_sector_uv(w: AntiqueWorkshop, name: str, radius: float, mat, parent,
                            az_start=0.0, az_span=1.5 * pi, n_az=48, n_rings=24):
    """Create thin smooth-shaded 3/4 sphere surface with monotonic equirectangular UVs."""
    verts, uvs, faces = [], [], []
    for ir in range(n_rings + 1):
        v = ir / n_rings
        polar = pi * (1.0 - v)  # 0 at -Z south pole, 1 at +Z north pole
        z = radius * cos(polar)
        r_ring = radius * sin(polar)
        for ia in range(n_az + 1):
            t_az = ia / n_az
            az = az_start + t_az * az_span
            verts.append((r_ring * cos(az), r_ring * sin(az), z))
            # Monotonic slice across Eurasia / Africa / India without UV seam wraparound
            uvs.append((0.18 + t_az * (az_span / (2.0 * pi)), v))

    stride = n_az + 1
    for ir in range(n_rings):
        for ia in range(n_az):
            a = ir * stride + ia
            b = a + 1
            c = (ir + 1) * stride + ia + 1
            d = c - 1
            faces.append((a, b, c, d))

    me = bpy.data.meshes.new(name + '_me')
    me.from_pydata(verts, [], faces)
    uv_layer = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            uv_layer.data[li].uv = uvs[vi]
    me.update()
    obj = bpy.data.objects.new(name, me)
    w.scene.collection.objects.link(obj)
    return w.part(obj, name, mat, parent)


def create_watertight_shell(w: AntiqueWorkshop, name: str, r_out: float, r_in: float, mat, parent,
                            az_start=0.0, az_span=1.5 * pi, n_az=44, n_rings=22,
                            atlas='globe', skip_outer=False):
    """Build watertight 3/4 hollow shell (or solid core if r_in <= 0)."""
    bm = bmesh.new()
    if r_in <= 0.0:
        bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=22, radius=r_out)
        me = bpy.data.meshes.new(name + '_me')
        bm.to_mesh(me)
        bm.free()
        for poly in me.polygons:
            poly.use_smooth = True
        obj = bpy.data.objects.new(name, me)
        w.scene.collection.objects.link(obj)
        w.part(obj, name, mat, parent)
        w.tag_atlas(obj, atlas)
        return obj

    outer_grid = [[None] * (n_az + 1) for _ in range(n_rings + 1)]
    inner_grid = [[None] * (n_az + 1) for _ in range(n_rings + 1)]

    # Slight 0.022 rad polar collar stays tucked cleanly inside polar bearings, avoiding pole pinching
    p_min, p_max = 0.022, pi - 0.022
    for ir in range(n_rings + 1):
        polar = p_min + (p_max - p_min) * (ir / n_rings)
        cz = cos(polar)
        sz = sin(polar)
        for ia in range(n_az + 1):
            az = az_start + (ia / n_az) * az_span
            ca, sa = cos(az), sin(az)
            outer_grid[ir][ia] = bm.verts.new((r_out * sz * ca, r_out * sz * sa, r_out * cz))
            inner_grid[ir][ia] = bm.verts.new((r_in * sz * ca, r_in * sz * sa, r_in * cz))

    bm.verts.ensure_lookup_table()
    outer_faces = []
    # Outer wall (built temporarily even when skip_outer=True so recalc_face_normals is 100% manifold)
    for ir in range(n_rings):
        for ia in range(n_az):
            outer_faces.append(bm.faces.new((outer_grid[ir][ia], outer_grid[ir][ia + 1],
                                            outer_grid[ir + 1][ia + 1], outer_grid[ir + 1][ia])))
    # Inner cavity wall (reversed orientation)
    for ir in range(n_rings):
        for ia in range(n_az):
            bm.faces.new((inner_grid[ir][ia + 1], inner_grid[ir][ia],
                          inner_grid[ir + 1][ia], inner_grid[ir + 1][ia + 1]))

    # Top & bottom polar collar quads
    for ia in range(n_az):
        bm.faces.new((outer_grid[0][ia], inner_grid[0][ia], inner_grid[0][ia + 1], outer_grid[0][ia + 1]))
        bm.faces.new((outer_grid[n_rings][ia], outer_grid[n_rings][ia + 1], inner_grid[n_rings][ia + 1], inner_grid[n_rings][ia]))

    # Two planar radial cutaway section walls at ia=0 and ia=n_az
    for ir in range(n_rings):
        bm.faces.new((outer_grid[ir][0], inner_grid[ir][0], inner_grid[ir + 1][0], outer_grid[ir + 1][0]))
        bm.faces.new((outer_grid[ir][n_az], outer_grid[ir + 1][n_az], inner_grid[ir + 1][n_az], inner_grid[ir][n_az]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if skip_outer:
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in outer_faces if f.is_valid], context='FACES')
    me = bpy.data.meshes.new(name + '_me')
    bm.to_mesh(me)
    bm.free()

    # Smooth only curved faces; keep flat section faces crisply faceted
    for poly in me.polygons:
        c = poly.center
        is_cut_wall = abs(c.y) < r_out * 0.03 and c.x > 0 or abs(c.x) < r_out * 0.03 and c.y < 0
        poly.use_smooth = not is_cut_wall
    me.update()

    obj = bpy.data.objects.new(name, me)
    w.scene.collection.objects.link(obj)
    w.part(obj, name, mat, parent)
    w.tag_atlas(obj, atlas)
    return obj


def build_meridian_and_rails(w: AntiqueWorkshop):
    """Graduated open brass meridian arc, polar bearings & twin extraction rail bed."""
    # Pedestal & fluted collar under meridian south bearing
    foot = w.cylinder('GlobeBaseCollar', (GCX, GCY_BL, PLINTH_H + 0.0020), 0.0095, 0.0040, w.cast_iron, w.root, sides=32)
    neck = w.cylinder('GlobePedestal', (GCX, GCY_BL, PLINTH_H + 0.0055), 0.0055, 0.0050, w.brass, w.root, sides=28)
    w.tag_atlas(foot, 'static_metal')
    w.tag_atlas(neck, 'static_metal')

    # Open meridian semicircular flat brass ring spanning left half [pi/2 .. 3*pi/2] in XZ
    r_mer_in, r_mer_out, half_thk = 0.0282, 0.0314, 0.00105
    bm_m = bmesh.new()
    m_rings = []
    n_arc = 56
    for i in range(n_arc + 1):
        a = pi * 0.5 + (i / n_arc) * pi
        ca, sa = cos(a), sin(a)
        v0 = bm_m.verts.new((GCX + r_mer_in * ca, GCY_BL - half_thk, GCZ + r_mer_in * sa))
        v1 = bm_m.verts.new((GCX + r_mer_out * ca, GCY_BL - half_thk, GCZ + r_mer_out * sa))
        v2 = bm_m.verts.new((GCX + r_mer_out * ca, GCY_BL + half_thk, GCZ + r_mer_out * sa))
        v3 = bm_m.verts.new((GCX + r_mer_in * ca, GCY_BL + half_thk, GCZ + r_mer_in * sa))
        m_rings.append((v0, v1, v2, v3))
    for i in range(n_arc):
        a0, b0 = m_rings[i], m_rings[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm_m.faces.new((a0[k], a0[nk], b0[nk], b0[k]))
    bm_m.faces.new((m_rings[0][0], m_rings[0][3], m_rings[0][2], m_rings[0][1]))
    bm_m.faces.new((m_rings[-1][0], m_rings[-1][1], m_rings[-1][2], m_rings[-1][3]))
    bmesh.ops.recalc_face_normals(bm_m, faces=bm_m.faces)
    me_mer = bpy.data.meshes.new('OpenMeridianArc_me')
    bm_m.to_mesh(me_mer)
    bm_m.free()
    mer_obj = bpy.data.objects.new('OpenMeridianArc', me_mer)
    w.scene.collection.objects.link(mer_obj)
    w.part(mer_obj, 'OpenMeridianArc', w.brass, w.root)
    w.tag_atlas(mer_obj, 'static_metal')

    r_mer = 0.0298
    # 13 radial division ticks along outer edge of meridian
    for ti in range(13):
        a = pi * 0.5 + (ti / 12) * pi
        rm = r_mer_out + (0.0014 if ti % 3 == 0 else 0.0008)
        rx = GCX + (0.5 * (r_mer_out + rm)) * cos(a)
        rz = GCZ + (0.5 * (r_mer_out + rm)) * sin(a)
        tk = w.block(f'MeridianTick_{ti}', (rx, GCY_BL - 0.0005, rz), (rm - r_mer_out + 0.0006, 0.0005, 0.00038), w.steel, w.root)
        tk.rotation_euler = (0.0, -a, 0.0)
        w.tag_atlas(tk, 'static_metal')

    # North & south polar bearings + knurled finial
    for tag, pz in [('South', GCZ - r_mer), ('North', GCZ + r_mer)]:
        brg = w.cylinder(f'PolarBearing_{tag}', (GCX, GCY_BL, pz), 0.0034, 0.0032, w.brass_bright, w.root, sides=24)
        pin = w.cylinder(f'PolarPin_{tag}', (GCX, GCY_BL, pz), 0.0012, 0.0046, w.steel, w.root, sides=16)
        w.tag_atlas(brg, 'static_metal')
        w.tag_atlas(pin, 'static_metal')
    finial = w.cylinder('NorthFinial', (GCX, GCY_BL, GCZ + r_mer + 0.0035), 0.0024, 0.0034, w.brass, w.root, sides=18)
    w.tag_atlas(finial, 'static_metal')

    # Inner specimen polar rest shaft stopping cleanly inside inner mantle / outer core
    spindle = w.cylinder('InnerPolarSpindle', (GCX, GCY_BL, 0.0295), 0.0009, 0.0175, w.steel, w.root, sides=16)
    seat = w.cylinder('InnerCoreSeat', (GCX, GCY_BL, 0.0365), 0.0020, 0.0022, w.brass, w.root, sides=18)
    w.tag_atlas(spindle, 'static_metal')
    w.tag_atlas(seat, 'static_metal')

    # Twin-rail extraction guide bed (`x = -0.028 .. +0.056`)
    rail_x0, rail_x1 = GCX, 0.056
    rail_len = rail_x1 - rail_x0
    rail_mid = 0.5 * (rail_x0 + rail_x1)
    for tag, ry in [('Front', GCY_BL - 0.0085), ('Back', GCY_BL + 0.0085)]:
        rod = w.cylinder(f'GuideRail_{tag}', (rail_mid, ry, RAIL_Z), 0.0011, rail_len, w.steel, w.root, axis='X', sides=18)
        w.tag_atlas(rod, 'static_metal')
        for end_t, ex in [('L', rail_x0), ('R', rail_x1)]:
            pil = w.block(f'RailPillow_{tag}_{end_t}', (ex, ry, 0.0168), (0.0048, 0.0046, 0.0076), w.brass, w.root)
            w.tag_atlas(pil, 'static_metal')

    # Central brass lead-screw + thread collar rings
    lead = w.cylinder('LeadScrewShaft', (rail_mid + 0.002, GCY_BL, RAIL_Z), 0.0013, rail_len + 0.006, w.brass, w.root, axis='X', sides=20)
    w.tag_atlas(lead, 'static_metal')
    for ti in range(18):
        tx = rail_x0 + 0.003 + ti * 0.0045
        ring = w.cylinder(f'LeadThread_{ti}', (tx, GCY_BL, RAIL_Z), 0.00175, 0.0009, w.brass_bright, w.root, axis='X', sides=16)
        w.tag_atlas(ring, 'static_metal')

    # Traveling extraction carriage (`EARTH_Carriage` EMPTY pivot)
    car = w.pivot('EARTH_Carriage', (GCX, GCY_BL, RAIL_Z), w.root)
    saddle = w.block('CarriageSaddle', (0.0, 0.0, 0.0012), (0.011, 0.022, 0.0036), w.cast_iron, car)
    w.tag_atlas(saddle, 'dynamic_brass')
    for sy in (-0.0085, 0.0085):
        slv = w.cylinder(f'CarriageSleeve_{sy:+.3f}', (0.0, sy, 0.0), 0.0021, 0.012, w.brass, car, axis='X', sides=18)
        w.tag_atlas(slv, 'dynamic_brass')
    stem = w.cylinder('CarriageRestStem', (0.0, 0.0, 0.0042), 0.0022, 0.0048, w.brass_bright, car, sides=18)
    w.tag_atlas(stem, 'dynamic_brass')

    # Right-side brass handwheel (`EARTH_Handwheel` EMPTY pivot, rotates around X axis)
    hx = 0.0625
    hw = w.pivot('EARTH_Handwheel', (hx, GCY_BL, RAIL_Z), w.root)
    wheel_hub = w.cylinder('HandwheelHub', (0.0, 0.0, 0.0), 0.0028, 0.0038, w.brass_bright, hw, axis='X', sides=20)
    w.tag_atlas(wheel_hub, 'dynamic_brass')
    rim = w.revolved_annulus('HandwheelRim', [
        (0.0088, -0.0014), (0.0114, -0.0014), (0.0114, 0.0014), (0.0088, 0.0014)
    ], w.brass, hw, segs=40, atlas='dynamic_brass')
    rim.rotation_euler = (0.0, pi * 0.5, 0.0)
    for si in range(3):
        a = si * 2.0 * pi / 3.0
        sp = w.cylinder(f'HandwheelSpoke_{si}', (0.0, 0.0048 * cos(a), 0.0048 * sin(a)),
                        0.0008, 0.0094, w.brass_bright, hw, sides=12)
        sp.rotation_euler = (0.5 * pi - a, 0.0, 0.0)
        w.tag_atlas(sp, 'dynamic_brass')
    w.turned_gourd_handle('HandwheelGrip', (0.0010, 0.0, -0.0102), (0.0105, 0.0, -0.0102),
                          0.0024, w.wood, w.brass_bright, hw, 'dynamic_brass')


def build_selector_dial_and_plaques(w: AntiqueWorkshop):
    """Build front-tilted 4-stop selector dial, 4 clickable porcelain keys & 5 riveted plaques."""
    # Front-tilted 4-stop brass & ivory selector dial (`EARTH_SelectorDial` + `EARTH_SelectorPointer`)
    dx, dy_bl, dz = 0.049, -0.0235, 0.0315
    dial = w.pivot('EARTH_SelectorDial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.42, 0.0, 0.0)
    r_d = 0.0082
    w.revolved_annulus('SelectorBezel', [
        (0.0, -0.0022), (r_d * 1.12, -0.0022), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0018), (r_d * 0.93, 0.0018), (r_d * 0.93, 0.0004), (0.0, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('SelectorFace', (0, 0, 0.0005), r_d * 0.93, 0.0007, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('SelectorStalk', (0.0, -0.010, 0.0), 0.0014, 0.015, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')

    # 4 engraved detent pips across upper arc (-0.54*pi .. +0.54*pi)
    for ti in range(4):
        a = -0.54 * pi + ti * (1.08 * pi / 3.0)
        pip = w.block(f'SelectorTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.00092),
                      (0.00045, r_d * 0.22, 0.00020), w.engraving, dial)
        pip.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(pip, 'static_metal')

    ptr = w.pivot('EARTH_SelectorPointer', (0, 0, 0.0013), dial)
    needle = w.block('SelectorNeedle', (0, r_d * 0.28, 0.00012), (0.00055, r_d * 0.72, 0.00024), w.blued_steel, ptr)
    pin = w.cylinder('SelectorPin', (0, 0, 0.00018), r_d * 0.16, 0.00075, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')

    # 4 clickable ivory porcelain keys & matching skirt brass plaques
    labels = ['完整', '地壳', '地幔', '地核']
    xs = [-0.006, 0.018, 0.042, 0.066]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0365, PLINTH_H + 0.0010), (0.013, 0.0095, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        key_piv = w.pivot(f'EARTH_Key_{i}', (kx, -0.0365, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0022, 0.0028, w.brass_bright, key_piv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0102, 0.0074, 0.0024), w.ivory_enamel, key_piv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0468, 0.0076), 0.0205, 0.0076,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'EARTH_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    # Left title brass nameplate
    title_pl = w.antique_brass_plaque(
        '地球圈层浑天仪', (-0.046, -0.0468, 0.0078), 0.049, 0.0084,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='EARTH_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('EarthInstrument')
    w.root.name = 'EarthInstrument'

    # 1. Stepped classical walnut plinth (`164 x 94 x 13 mm`)
    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)

    # 2. Brass open meridian, twin-rail carriage & extraction handwheel
    build_meridian_and_rails(w)

    # 3. Four concentric 3/4 cutaway Earth shells
    earth_outer_mat = make_earth_outer_material()
    crust_cut_mat = make_geology_material(w, 'EarthCrustGranite', 'bicolour_gravel', 'bicolour_gravel', 28.0, 'd4c2a2', '9d886c', 0.68, 0.90, 0.25)
    mantle_mat = make_geology_material(w, 'EarthMantleSilicate', 'excavated_soil_wall', 'excavated_soil_wall', 22.0, 'd88446', '9b3f22', 0.54, 0.80, 0.28)
    outer_core_mat = make_geology_material(w, 'EarthOuterCoreLiquid', 'metal_plate_02', 'metal_plate_02', 20.0, 'ecad4a', 'be6a24', 0.26, 0.42, 0.14, metallic=0.45)
    inner_core_mat = w.surface('EarthInnerCoreGold', 'f2c86b', 0.86, 0.22)
    inner_core_mat['museumFinish'] = 'brass'

    # Pivot `EARTH_Crust`: unbaked equirectangular Earth globe + baked granite inner lining & cut faces
    p_crust = w.pivot('EARTH_Crust', (GCX, GCY_BL, GCZ), w.root)
    create_sphere_sector_uv(w, 'EARTH_CrustOuter', RADII[0], earth_outer_mat, p_crust, az_start=0.0, az_span=1.5 * pi)
    create_watertight_shell(w, 'EARTH_CrustCut', RADII[0] - 0.00008, INNERS[0], crust_cut_mat, p_crust, atlas='globe', skip_outer=True)

    p_mantle = w.pivot('EARTH_Mantle', (GCX, GCY_BL, GCZ), w.root)
    create_watertight_shell(w, 'EARTH_MantleMesh', RADII[1], INNERS[1], mantle_mat, p_mantle, atlas='globe')

    p_ocore = w.pivot('EARTH_OuterCore', (GCX, GCY_BL, GCZ), w.root)
    create_watertight_shell(w, 'EARTH_OuterCoreMesh', RADII[2], INNERS[2], outer_core_mat, p_ocore, atlas='globe')

    p_icore = w.pivot('EARTH_InnerCore', (GCX, GCY_BL, GCZ), w.root)
    create_watertight_shell(w, 'EARTH_InnerCoreMesh', RADII[3], 0.0, inner_core_mat, p_icore, atlas='globe')

    # 4. Selector dial, 4 porcelain keys & 5 engraved brass plaques
    build_selector_dial_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/earth-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 768, 'ao': 'static'},
            'dynamic_brass': {'res': 768, 'ao': 'local'},
            'globe': {'res': 1280, 'ao': 'local'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('EARTH MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
