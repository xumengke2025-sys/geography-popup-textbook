"""Build the 18th-century hand-cranked brass aeolian wind-tunnel apparatus (`aeolian-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.78 (`风沙地貌`).
Features:
- Stepped antique walnut plinth (`164 x 92 x 13 mm`) with 18 mm curved-page sole
- Left hand-turned walnut gourd crank (`AEOLIAN_Crank` + `AEOLIAN_Grip`) driving brass
  spiral centrifugal blower & exposed 8-blade brass impeller (`AEOLIAN_Impeller`)
- Venturi duct with miniature pitot anemometer dial (`AEOLIAN_AnemoDial` / `AEOLIAN_AnemoPointer`)
- Right brass-framed optical glass wind-tunnel with louvers & sand bed
- Four sculpted local-AO desert specimens (`AEOLIAN_Specimen_0..3`):
  0: Wind-eroded mushroom rock (`AEOLIAN_MushroomRock` real-time neck taper)
  1: Yardang wind-streamlined clay/sandstone ridges
  2: Crescent barchan sand dune (sliding in wind)
  3: Straw-checkerboard + saxaul scrub stabilized dune
- Four clickable ivory porcelain push-keys (`AEOLIAN_Key_0..3`) & riveted `STSONG.TTF` brass plaques
"""
import json
import math
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/aeolian-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']

TUN_X0, TUN_X1 = -0.022, 0.068
TUN_Y0, TUN_Y1 = -0.024, 0.020
TUN_YC = 0.5 * (TUN_Y0 + TUN_Y1)  # -0.002 -> +0.002 in glTF
TUN_Z0, TUN_Z1 = 0.0235, 0.072
SPEC_CX, SPEC_CY = 0.022, TUN_YC

STONE_PROFILE = [
    (0.000, 0.0110), (0.003, 0.0095), (0.008, 0.0072), (0.013, 0.0068),
    (0.018, 0.0098), (0.023, 0.0145), (0.028, 0.0155), (0.032, 0.0132),
    (0.035, 0.0078), (0.036, 0.0010),
]


def make_desert_material(w: AntiqueWorkshop, name: str, rel_folder: str, prefix: str,
                         scale: float, tint_hex: str, rough_min=0.58, rough_max=0.92, bump_strength=0.38):
    mat = w.surface(name, tint_hex, 0.0, 0.84)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    diff_tex = w._box_tex(tree, f'{rel_folder}/{prefix}_diff_2k.jpg', scale)
    rough_tex = w._box_tex(tree, f'{rel_folder}/{prefix}_rough_2k.jpg', scale, non_color=True)
    norm_tex = w._box_tex(tree, f'{rel_folder}/{prefix}_nor_gl_2k.jpg', scale, non_color=True)

    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.65
    tint.inputs[7].default_value = (*linear_rgb(tint_hex), 1.0)
    links.new(diff_tex.outputs['Color'], tint.inputs[6])
    links.new(tint.outputs[2], bsdf.inputs['Base Color'])

    r_map = nodes.new('ShaderNodeMapRange')
    r_map.inputs['To Min'].default_value = rough_min
    r_map.inputs['To Max'].default_value = rough_max
    links.new(rough_tex.outputs['Color'], r_map.inputs['Value'])
    links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = bump_strength
    bump.inputs['Distance'].default_value = 0.0009
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm_tex.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def interp_stone_radius(z_norm: float) -> float:
    z = max(0.0, min(STONE_PROFILE[-1][0], z_norm * STONE_PROFILE[-1][0]))
    for i in range(len(STONE_PROFILE) - 1):
        z0, r0 = STONE_PROFILE[i]
        z1, r1 = STONE_PROFILE[i + 1]
        if z <= z1 + 1e-9:
            t = (z - z0) / max(1e-8, z1 - z0)
            return r0 + (r1 - r0) * t
    return STONE_PROFILE[-1][1]


def build_blower_crank_and_dial(w: AntiqueWorkshop):
    """Left-side cast-iron cradle, spiral brass blower scroll, impeller, crank & pitot gauge."""
    bx, by_bl, bz = -0.048, TUN_YC, 0.046

    # Cast-iron cradle lifting blower cleanly off plinth
    w.ornate_cast_bracket(
        'BlowerBracket', bx, by_bl, PLINTH_H, 0.029,
        span_x=0.028, depth_y=0.026, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )

    # Spiral brass scroll housing extruded front-to-back around impeller chamber
    scroll_segs = 44
    inner_front = -0.011
    inner_back = 0.011
    outer_pts = []
    for i in range(scroll_segs + 1):
        t = i / scroll_segs
        ang = -0.15 * pi + t * 1.85 * pi
        r = 0.0135 + 0.0092 * t
        outer_pts.append((bx + r * cos(ang), bz + r * sin(ang)))

    # Thick cylindrical fan barrel + tangential brass discharge nozzle toward glass tunnel (`x = TUN_X0`)
    drum_back = w.cylinder('BlowerBackPlate', (bx, by_bl + 0.009, bz), 0.020, 0.003, w.brass, w.root, axis='Y', sides=40)
    drum_rim = w.revolved_annulus('BlowerFrontShroud', [
        (0.0135, -0.009),
        (0.0205, -0.009),
        (0.0215, 0.009),
        (0.0185, 0.009),
        (0.0185, -0.0055),
        (0.0135, -0.0055),
    ], w.brass, w.root, segs=40, atlas='static_metal')
    drum_rim.location = (bx, by_bl, bz)
    drum_rim.rotation_euler = (pi / 2, 0.0, 0.0)
    w.tag_atlas(drum_back, 'static_metal')

    # Front open brass intake spider frame (4 delicate ribs + central brass hub)
    for k in range(4):
        ang = k * pi * 0.5 + pi * 0.25
        rib = w.block(f'IntakeSpider_{k}', (bx, by_bl - 0.0088, bz), (0.027, 0.0014, 0.0014), w.brass_bright, w.root)
        rib.rotation_euler = (0.0, ang, 0.0)
        w.tag_atlas(rib, 'static_metal')
    intake_hub = w.cylinder('IntakeHub', (bx, by_bl - 0.009, bz), 0.0042, 0.0038, w.brass_bright, w.root, axis='Y', sides=24)
    w.tag_atlas(intake_hub, 'static_metal')

    # Venturi discharge nozzle transitioning smoothly from blower barrel to chamber left flange
    venturi = w.block('VenturiThroat', (-0.029, by_bl, 0.043), (0.020, 0.022, 0.022), w.brass, w.root)
    flange = w.block('VenturiFlange', (TUN_X0 - 0.0005, by_bl, 0.043), (0.0032, 0.036, 0.036), w.brass_bright, w.root)
    w.tag_atlas(venturi, 'static_metal')
    w.tag_atlas(flange, 'static_metal')

    # 8-blade brass centrifugal impeller (`AEOLIAN_Impeller` EMPTY pivot, rotates around `rotation.z` in glTF)
    imp = w.pivot('AEOLIAN_Impeller', (bx, by_bl, bz), w.root)
    imp_hub = w.cylinder('ImpellerHub', (0, 0, 0), 0.0036, 0.013, w.steel, imp, axis='Y', sides=20)
    w.tag_atlas(imp_hub, 'dynamic_brass')
    for b_i in range(8):
        ang = b_i * pi * 0.25
        bcx = 0.0092 * cos(ang)
        bcz = 0.0092 * sin(ang)
        blade = w.block(f'ImpellerBlade_{b_i}', (bcx, 0.0, bcz), (0.011, 0.011, 0.0010), w.brass_bright, imp)
        blade.rotation_euler = (0.0, ang + 0.35, 0.0)
        w.tag_atlas(blade, 'dynamic_brass')

    # Rear shaft connecting blower to exposed bevel gear & left-side hand crank (`x = -0.078`)
    post_bearing = w.block('CrankStanchion', (-0.072, by_bl, 0.021), (0.0045, 0.010, 0.016), w.cast_iron, w.root)
    shaft_horiz = w.cylinder('CrankShaft', (-0.062, by_bl, 0.0265), 0.0018, 0.028, w.steel, w.root, axis='X', sides=20)
    w.tag_atlas(post_bearing, 'static_metal')
    w.tag_atlas(shaft_horiz, 'static_metal')

    # Exposed spur wheel connecting horizontal crank shaft to blower pulley
    low_spur = w.gear('BlowerLowGear', module=0.00075, teeth=18, bore=0.0018, thickness=0.0032)
    low_spur.location = (-0.052, by_bl + 0.006, 0.0265)
    low_spur.rotation_euler = (pi / 2, 0.0, 0.0)
    w.tag_tree(low_spur, 'static_metal')

    # Left hand-turned walnut gourd crank (`AEOLIAN_Crank` + `AEOLIAN_Grip`, axis along X -> `rotation.x` in glTF)
    crank = w.pivot('AEOLIAN_Crank', (-0.0755, by_bl, 0.0265), w.root)
    w.forged_crank_arm('AeolianCrankArm', (0, 0, 0), (0, 0, -0.0145), 0.0038, 0.0028, 0.0028, w.brass, crank, 'dynamic_brass')
    grip = w.turned_gourd_handle('AEOLIAN_Grip', (-0.001, 0, -0.0145), (-0.021, 0, -0.0145), 0.0044,
                                 w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Miniature pitot anemometer wind-gauge dial atop venturi collar (`AEOLIAN_AnemoDial` + `AEOLIAN_AnemoPointer`)
    dx, dy_bl, dz = -0.023, TUN_Y0 - 0.0025, 0.068
    dial = w.pivot('AEOLIAN_AnemoDial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0072
    w.revolved_annulus('AnemoBezel', [
        (0.0, -0.0022), (r_d * 1.12, -0.0022), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0019), (r_d * 0.93, 0.0019), (r_d * 0.93, 0.0004), (0.0, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('AnemoFace', (0, 0, 0.0005), r_d * 0.93, 0.0007, w.ivory_enamel, dial, sides=32)
    stem = w.cylinder('AnemoStem', (0, -r_d * 0.92, -0.001), 0.0010, 0.0055, w.brass, dial, axis='Y', sides=14)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(stem, 'static_metal')

    for t_i in range(9):
        a = -0.68 * pi + t_i * (1.36 * pi / 8.0)
        tk = w.block(f'AnemoTick_{t_i}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.00092),
                     (0.00028, r_d * 0.22, 0.00016), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')

    ptr = w.pivot('AEOLIAN_AnemoPointer', (0, 0, 0.00130), dial)
    needle = w.block('AnemoNeedle', (0, r_d * 0.28, 0.00012), (0.00048, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    pin = w.cylinder('AnemoPin', (0, 0, 0.00018), r_d * 0.14, 0.0007, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_wind_tunnel_frame_and_glass(w: AntiqueWorkshop, sand_mat):
    """Build specimen tray bed, brass tunnel stanchions, exit louver grid & clear glass panes."""
    mid_x = 0.5 * (TUN_X0 + TUN_X1)
    tun_w = TUN_X1 - TUN_X0
    tun_d = TUN_Y1 - TUN_Y0
    tun_h = TUN_Z1 - TUN_Z0
    z_mid = 0.5 * (TUN_Z0 + TUN_Z1)

    # Walnut specimen bed dais + brass edging skirt
    bed = w.block('TunnelBedWalnut', (mid_x, TUN_YC, 0.0175), (tun_w + 0.004, tun_d + 0.005, 0.010), w.wood, w.root)
    sand_floor = w.block('TunnelSandBed', (mid_x, TUN_YC, 0.0230), (tun_w - 0.002, tun_d - 0.002, 0.0014), sand_mat, w.root)
    w.tag_atlas(bed, 'static_wood')
    w.tag_atlas(sand_floor, 'static_metal')

    # Brass tunnel corner stanchions + upper/lower cornice rails
    for px in (TUN_X0, TUN_X1):
        for py in (TUN_Y0, TUN_Y1):
            st = w.cylinder(f'TunPost_{px:.3f}_{py:.3f}', (px, py, z_mid), 0.0016, tun_h, w.brass_bright, w.root, sides=18)
            fin = w.cylinder(f'TunFin_{px:.3f}_{py:.3f}', (px, py, TUN_Z1 + 0.0024), 0.0022, 0.0026, w.brass, w.root, sides=16)
            w.tag_atlas(st, 'static_metal')
            w.tag_atlas(fin, 'static_metal')

    for y_tag, ry in [('Front', TUN_Y0), ('Back', TUN_Y1)]:
        br = w.block(f'TunBotRail_{y_tag}', (mid_x, ry, TUN_Z0 + 0.0005), (tun_w + 0.002, 0.0026, 0.0022), w.brass, w.root)
        tr = w.block(f'TunTopRail_{y_tag}', (mid_x, ry, TUN_Z1), (tun_w + 0.002, 0.0026, 0.0022), w.brass, w.root)
        w.tag_atlas(br, 'static_metal')
        w.tag_atlas(tr, 'static_metal')

    for x_tag, rx in [('Left', TUN_X0), ('Right', TUN_X1)]:
        sr = w.block(f'TunTopEnd_{x_tag}', (rx, TUN_YC, TUN_Z1), (0.0026, tun_d + 0.002, 0.0022), w.brass, w.root)
        w.tag_atlas(sr, 'static_metal')

    # Right discharge louver slats (6 slanted brass louvers)
    for l_i in range(6):
        lz = TUN_Z0 + 0.006 + l_i * 0.0072
        slat = w.block(f'ExitLouver_{l_i}', (TUN_X1, TUN_YC, lz), (0.0012, tun_d - 0.003, 0.0036), w.brass, w.root)
        slat.rotation_euler = (0.0, 0.55, 0.0)
        w.tag_atlas(slat, 'static_metal')

    # Optical glass front, back, top panes (`bakeAtlas = None`)
    glass_mat = bpy.data.materials.new('Aeolian tunnel glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#f2efe4'
    glass_mat['glassOpacity'] = 0.042

    w.block('AEOLIAN_GlassFront', (mid_x, TUN_Y0, z_mid), (tun_w - 0.003, 0.0008, tun_h - 0.002), glass_mat, w.root)
    w.block('AEOLIAN_GlassBack', (mid_x, TUN_Y1, z_mid), (tun_w - 0.003, 0.0008, tun_h - 0.002), glass_mat, w.root)
    w.block('AEOLIAN_GlassTop', (mid_x, TUN_YC, TUN_Z1), (tun_w - 0.003, tun_d - 0.003, 0.0008), glass_mat, w.root)


def build_four_specimens(w: AntiqueWorkshop, rock_mat, sand_mat, straw_mat, shrub_mat):
    """Build 4 high-detail Cycles-baked desert specimens (`local` AO so toggling causes zero dark bias)."""
    # --- 0: Wind-eroded mushroom rock (`AEOLIAN_Specimen_0 -> AEOLIAN_MushroomRock`) ---
    sp0 = w.pivot('AEOLIAN_Specimen_0', (SPEC_CX, SPEC_CY, TUN_Z0), w.root)
    n_rings, n_segs = 40, 44
    h_tot = 0.036
    verts, faces = [], []
    verts.append((0.0, 0.0, 0.0))  # bottom cap center (idx 0)
    for ir in range(n_rings):
        t = ir / (n_rings - 1)
        z = t * h_tot
        r_base = interp_stone_radius(t)
        # Stratified sandstone ripples
        strata = 1.0 + 0.045 * sin(t * pi * 14.0)
        for ia in range(n_segs):
            ang = ia * 2.0 * pi / n_segs
            lobe = 1.0 + 0.11 * sin(ang * 3.0 + 0.6) + 0.06 * cos(ang * 5.0 - t * 3.0)
            r = r_base * strata * lobe
            verts.append((r * cos(ang), r * sin(ang), z))
    top_center_idx = len(verts)
    verts.append((0.0, 0.0, h_tot))

    ring_start = 1
    for ia in range(n_segs):
        ni = (ia + 1) % n_segs
        faces.append((0, ring_start + ni, ring_start + ia))
    for ir in range(n_rings - 1):
        r0 = ring_start + ir * n_segs
        r1 = ring_start + (ir + 1) * n_segs
        for ia in range(n_segs):
            ni = (ia + 1) % n_segs
            faces.append((r0 + ia, r0 + ni, r1 + ni, r1 + ia))
    last_ring = ring_start + (n_rings - 1) * n_segs
    for ia in range(n_segs):
        ni = (ia + 1) % n_segs
        faces.append((top_center_idx, last_ring + ia, last_ring + ni))

    me_m = bpy.data.meshes.new('MushroomRockMesh')
    me_m.from_pydata(verts, [], faces)
    me_m.update()
    for p in me_m.polygons:
        p.use_smooth = True
    mush = bpy.data.objects.new('AEOLIAN_MushroomRock', me_m)
    w.scene.collection.objects.link(mush)
    w.part(mush, 'AEOLIAN_MushroomRock', rock_mat, sp0)
    w.tag_atlas(mush, 'nature')

    # --- 1: Yardang eroded clay-sandstone ridges (`AEOLIAN_Specimen_1`) ---
    sp1 = w.pivot('AEOLIAN_Specimen_1', (SPEC_CX, SPEC_CY, TUN_Z0), w.root)
    slab = w.block('YardangBase', (0.0, 0.0, 0.0012), (0.072, 0.036, 0.0024), sand_mat, sp1)
    w.tag_atlas(slab, 'nature')
    ridge_ys = [-0.0125, -0.0040, 0.0045, 0.0128]
    for ri, ry in enumerate(ridge_ys):
        r_len = 0.050 - (ri % 2) * 0.008
        r_h = 0.0145 + (ri == 1) * 0.0035 - (ri == 3) * 0.0020
        nx_r, ny_r = 24, 14
        bm_r = bmesh.new()
        grid_v = [[None] * (ny_r + 1) for _ in range(nx_r + 1)]
        for ix in range(nx_r + 1):
            u = ix / nx_r  # 0 (windward bluff) -> 1 (leeward tail)
            x = -r_len * 0.5 + u * r_len
            # Asymmetric yardang profile: steep windward prow, gentle streamline taper
            l_prof = math.sin(min(1.0, u / 0.22) * pi * 0.5) if u < 0.22 else max(0.0, 1.0 - ((u - 0.22) / 0.78) ** 1.35)
            for iy in range(ny_r + 1):
                v = iy / ny_r
                w_y = 0.0038 * (1.0 - 0.35 * u)
                y = ry + (v - 0.5) * 2.0 * w_y
                lat_prof = max(0.0, 1.0 - abs(v * 2.0 - 1.0) ** 2.2)
                z = 0.002 + r_h * l_prof * lat_prof * (1.0 + 0.06 * sin(u * 18.0 + ri))
                grid_v[ix][iy] = bm_r.verts.new((x, y, z))
        for ix in range(nx_r):
            for iy in range(ny_r):
                bm_r.faces.new((grid_v[ix][iy], grid_v[ix + 1][iy], grid_v[ix + 1][iy + 1], grid_v[ix][iy + 1]))
        me_r = bpy.data.meshes.new(f'YardangRidge_{ri}')
        bm_r.to_mesh(me_r)
        bm_r.free()
        for p in me_r.polygons:
            p.use_smooth = True
        r_obj = bpy.data.objects.new(f'YardangRidge_{ri}', me_r)
        w.scene.collection.objects.link(r_obj)
        w.part(r_obj, f'YardangRidge_{ri}', rock_mat, sp1)
        w.tag_atlas(r_obj, 'nature')

    # --- 2 & 3: Crescent barchan dune builder helper ---
    def make_barchan_mesh(obj_name, parent_piv, with_stabilizer=False):
        nx_d, ny_d = 48, 40
        span_x, span_y = 0.058, 0.036
        bm_d = bmesh.new()
        gv = [[None] * (ny_d + 1) for _ in range(nx_d + 1)]
        for ix in range(nx_d + 1):
            u = ix / nx_d
            x = -span_x * 0.5 + u * span_x
            for iy in range(ny_d + 1):
                v = iy / ny_d
                q = v * 2.0 - 1.0  # [-1 .. 1]
                span = max(0.0, 1.0 - q * q)
                crest_x = -0.002 + 0.017 * (q * q) + 0.0008 * sin(q * 5.0)
                upwind = x < crest_x
                run = (0.024 if upwind else 0.0085) * max(0.08, span ** 0.75)
                slope = max(0.0, 1.0 - abs(x - crest_x) / run)
                h = 0.0012 + 0.0175 * (span ** 0.78) * (slope ** (1.48 if upwind else 0.95))
                gv[ix][iy] = bm_d.verts.new((x, q * span_y * 0.5, h))
        for ix in range(nx_d):
            for iy in range(ny_d):
                bm_d.faces.new((gv[ix][iy], gv[ix + 1][iy], gv[ix + 1][iy + 1], gv[ix][iy + 1]))
        me_d = bpy.data.meshes.new(obj_name + '_me')
        bm_d.to_mesh(me_d)
        bm_d.free()
        for p in me_d.polygons:
            p.use_smooth = True
        d_obj = bpy.data.objects.new(obj_name, me_d)
        w.scene.collection.objects.link(d_obj)
        w.part(d_obj, obj_name, sand_mat, parent_piv)
        w.tag_atlas(d_obj, 'nature')

        if with_stabilizer:
            # Straw checkerboard grid bars (`草方格`) along windward face + 14 desert shrub tufts (`梭梭`)
            def dune_h(px, py):
                q = max(-0.98, min(0.98, py / (span_y * 0.5)))
                span = max(0.0, 1.0 - q * q)
                crest_x = -0.002 + 0.017 * (q * q) + 0.0008 * sin(q * 5.0)
                upwind = px < crest_x
                run = (0.024 if upwind else 0.0085) * max(0.08, span ** 0.75)
                slope = max(0.0, 1.0 - abs(px - crest_x) / run)
                return 0.0012 + 0.0175 * (span ** 0.78) * (slope ** (1.48 if upwind else 0.95))

            # Grid strips across windward slope (`px in -0.026 .. -0.002`, `py in -0.015 .. +0.015`)
            for gx in [-0.023, -0.018, -0.013, -0.008, -0.003]:
                for seg_y in range(8):
                    y0 = -0.014 + seg_y * 0.0035
                    y1 = y0 + 0.0035
                    ym = 0.5 * (y0 + y1)
                    zm = dune_h(gx, ym) + 0.0005
                    bar = w.block(f'StrawBarX_{gx:.3f}_{seg_y}', (gx, ym, zm), (0.0007, 0.0037, 0.0012), straw_mat, parent_piv)
                    w.tag_atlas(bar, 'nature')
            for gy in [-0.012, -0.006, 0.0, 0.006, 0.012]:
                for seg_x in range(6):
                    x0 = -0.025 + seg_x * 0.0040
                    xm = x0 + 0.0020
                    zm = dune_h(xm, gy) + 0.0005
                    bar = w.block(f'StrawBarY_{gy:.3f}_{seg_x}', (xm, gy, zm), (0.0042, 0.0007, 0.0012), straw_mat, parent_piv)
                    w.tag_atlas(bar, 'nature')

            # Organic branching desert saxaul shrub tufts (`梭梭`, irregular multi-clump foliage)
            shrub_pts = [
                (-0.018, -0.009), (-0.012, -0.004), (-0.006, -0.010),
                (-0.019, 0.003), (-0.011, 0.006), (-0.005, 0.001),
                (-0.016, 0.011), (-0.008, 0.009), (-0.003, -0.005),
                (-0.004, 0.006), (-0.014, -0.012), (-0.021, -0.003),
            ]
            for si, (sx, sy) in enumerate(shrub_pts):
                sz = dune_h(sx, sy)
                bm_s = bmesh.new()
                for bi in range(5):
                    ang = si * 1.1 + bi * (2.0 * pi / 5.0)
                    tilt = 0.0009 if bi > 0 else 0.0
                    ox = tilt * cos(ang)
                    oy = tilt * sin(ang)
                    oz = 0.0016 if bi == 0 else 0.0010
                    rad = 0.0011 if bi == 0 else 0.00085
                    ret = bmesh.ops.create_icosphere(bm_s, subdivisions=1, radius=rad)
                    for v in ret['verts']:
                        j = 1.0 + 0.35 * sin(v.co.x * 1800.0 + bi) * cos(v.co.y * 1700.0 + si)
                        v.co.x = ox + v.co.x * 0.9 * j
                        v.co.y = oy + v.co.y * 0.9 * j
                        v.co.z = oz + v.co.z * 1.35 * j
                me_s = bpy.data.meshes.new(f'ShrubTuft_{si}')
                bm_s.to_mesh(me_s)
                bm_s.free()
                tuft = bpy.data.objects.new(f'ShrubTuft_{si}', me_s)
                tuft.location = (sx, sy, sz + 0.0002)
                w.scene.collection.objects.link(tuft)
                w.part(tuft, f'ShrubTuft_{si}', shrub_mat, parent_piv)
                w.tag_atlas(tuft, 'nature')

    sp2 = w.pivot('AEOLIAN_Specimen_2', (SPEC_CX, SPEC_CY, TUN_Z0), w.root)
    make_barchan_mesh('AEOLIAN_BarchanDune', sp2, with_stabilizer=False)

    sp3 = w.pivot('AEOLIAN_Specimen_3', (SPEC_CX, SPEC_CY, TUN_Z0), w.root)
    make_barchan_mesh('AEOLIAN_StabilizedDune', sp3, with_stabilizer=True)


def build_porcelain_keys_and_plaques(w: AntiqueWorkshop):
    """Build 4 clickable ivory porcelain selector keys (`AEOLIAN_Key_0..3`) & aged-brass plaques."""
    labels = ['风蚀蘑菇', '雅丹', '新月形沙丘', '植被固沙']
    xs = [-0.014, 0.010, 0.034, 0.058]

    for i, (text, kx) in enumerate(zip(labels, xs)):
        # Brass escutcheon collar fixed to plinth deck
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0345, PLINTH_H + 0.0010), (0.013, 0.010, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        # Clickable porcelain key cap (`AEOLIAN_Key_i` EMPTY pivot)
        key_piv = w.pivot(f'AEOLIAN_Key_{i}', (kx, -0.0345, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0024, 0.0028, w.brass_bright, key_piv, sides=16)
        cap = w.block(f'KeyPorcelain_{i}', (0, 0, 0.0), (0.0105, 0.0078, 0.0024), w.ivory_enamel, key_piv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        # Matching front skirt brass plaque right under each porcelain key
        pl_w = 0.0225 if len(text) <= 4 else 0.0245
        pl = w.antique_brass_plaque(
            text, (kx, -0.0454, 0.0076), pl_w, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'AEOLIAN_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    # Left-side blower bay brass title nameplate (`风沙地貌实验仪`)
    title_pl = w.antique_brass_plaque(
        '风沙地貌实验仪', (-0.053, -0.0454, 0.0078), 0.046, 0.0086,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='AEOLIAN_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('AeolianInstrument')
    w.root.name = 'AeolianInstrument'

    # 1. Stepped classical walnut plinth (164 x 92 x 13 mm)
    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)

    # 2. Local Poly Haven geological shaders
    rock_mat = make_desert_material(
        w, 'Stratified sandstone', 'excavated_soil_wall', 'excavated_soil_wall',
        18.0, 'd49b66', rough_min=0.72, rough_max=0.95, bump_strength=0.42,
    )
    sand_mat = make_desert_material(
        w, 'Rippled desert sand', 'coast_sand_01', 'coast_sand_01',
        26.0, 'dfbe88', rough_min=0.58, rough_max=0.88, bump_strength=0.28,
    )
    straw_mat = w._make_enamel('Woven reed straw', 'c69f56', '80612d', 0.0, 0.85)
    straw_mat['museumFinish'] = 'soil'
    shrub_mat = w._make_enamel('Saxaul desert scrub', '4f6841', '2c3b23', 0.0, 0.78)
    shrub_mat['museumFinish'] = 'soil'

    # 3. Left blower, bevel spur drive, crank & pitot gauge
    build_blower_crank_and_dial(w)

    # 4. Glass wind tunnel & specimen tray
    build_wind_tunnel_frame_and_glass(w, sand_mat)

    # 5. Four Cycles-baked desert specimens (`ao='local'`)
    build_four_specimens(w, rock_mat, sand_mat, straw_mat, shrub_mat)

    # 6. Four porcelain keys & 5 riveted brass plaques
    build_porcelain_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/aeolian-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 768, 'ao': 'static'},
            'dynamic_brass': {'res': 768, 'ao': 'local'},
            'nature': {'res': 1536, 'ao': 'local'},
            'plaques': {'res': 1024, 'ao': 'static'},
        },
        samples=16,
    )
    print('AEOLIAN MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
