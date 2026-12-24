"""Build the 18th-century brass barometric typhoon structure apparatus (`typhoon-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.108 right
(`台风立体结构`).
Features:
- Stepped antique walnut plinth (`168 x 98 x 13 mm`) with 18 mm curved-page sole
- Left cast-iron cradle, turned walnut crank (`TYPHOON_Crank`, `TYPHOON_Grip`),
  spur drive gear (`TYPHOON_Gear`) & aneroid barometer dial (`TYPHOON_Dial` / `TYPHOON_DialPointer`)
- Front graduated ivory/brass chronometric bar & sliding vernier carriage (`TYPHOON_Cursor`)
- Chamfered dark enamel & brass octagonal ocean tray with bathymetric seabed &
  refractive tropical sea surface (`TYPHOON_WaterSurface`, `museumWater = True`)
- Authentic front-cutaway sculpted cloud eyewall, cirrus crown canopy, & spiral rainbands
  imported directly from `src/assets/typhoon/cloud.json` with open central eye (`TYPHOON_EyeWall`, `TYPHOON_Crown`, `TYPHOON_Band_0..2`)
- Brass eye-center pressure plumb marker (`TYPHOON_EyeMarker`) & 4 brass rim posts
- Four clickable porcelain keys (`TYPHOON_Key_0..3`) & five riveted `STSONG.TTF` brass plaques
"""
import json
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/typhoon-instrument.json').read_text('utf-8'))
CLOUD = json.loads((ROOT / 'src/assets/typhoon/cloud.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
MOD = SPEC['model']
TRACK = SPEC['track']

OX = MOD['originX']
OZ_GLTF = MOD['originZ']
SX, SY, SZ = MOD['scaleX'], MOD['scaleY'], MOD['scaleZ']
Y_BASE = MOD['yBase']

# Exact mirror of buildTyphoonWorld Y squashing mapped into Blender (X, Y_bl = -Z_gltf, Z_bl = Y_gltf)
def to_bl(xm: float, ym: float, zm: float):
    y_eff = ym - 0.30 * max(0.0, ym - 2.0)
    x_bl = OX + (xm - 50.0) * SX
    z_gltf = OZ_GLTF + (zm - 42.0) * SZ
    z_bl = Y_BASE + y_eff * SY
    return (x_bl, -z_gltf, z_bl)


# Match TYPHOON_BASE_OUTLINE & TYPHOON_EYE_OUTLINE from src/textbook-typhoon-model.ts
BASE_OUTLINE = [
    (22, 5), (78, 5), (97, 24), (97, 60),
    (78, 79), (22, 79), (3, 60), (3, 24),
]
EYE_OUTLINE = [
    (50.0 + 7.7 * cos(i * pi * 2 / 32), 40.0 + 7.7 * sin(i * pi * 2 / 32))
    for i in range(32)
]


def make_cloud_material(w: AntiqueWorkshop):
    mat = w.surface('Typhoon cloud enamel', 'e6e2d6', 0.0, 0.84)
    mat['museumFinish'] = 'ceramic'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    # Mix baked vertex color density attribute if present
    vc = nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    mix = nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 0.65
    mix.inputs[6].default_value = (*linear_rgb('f2eee3'), 1.0)
    links.new(vc.outputs['Color'], mix.inputs[7])
    links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.82
    return mat


def prism_mesh(bm, outline_xz, y0: float, y1: float, smooth_sides: bool = False):
    bot = [bm.verts.new(to_bl(x, y0, z)) for (x, z) in outline_xz]
    top = [bm.verts.new(to_bl(x, y1, z)) for (x, z) in outline_xz]
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    n = len(outline_xz)
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((bot[i], bot[j], top[j], top[i]))
        f.smooth = smooth_sides


def build_sea_tray_and_water(w: AntiqueWorkshop):
    """Chamfered brass & dark-green enamel typhoon sea basin + refractive seawater surface."""
    def scaled_outline(factor: float):
        return [(50.0 + (x - 50.0) * factor, 42.0 + (z - 42.0) * factor) for (x, z) in BASE_OUTLINE]

    bm_t = bmesh.new()
    prism_mesh(bm_t, scaled_outline(1.045), -4.8, -1.6)
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    me_b = bpy.data.meshes.new('TyphoonBrassTrimMesh')
    bm_t.to_mesh(me_b)
    bm_t.free()
    b_obj = bpy.data.objects.new('TyphoonBrassBase', me_b)
    w.scene.collection.objects.link(b_obj)
    w.part(b_obj, 'TyphoonBrassBase', w.brass, w.root)
    w.tag_atlas(b_obj, 'static_metal')

    bm_e = bmesh.new()
    prism_mesh(bm_e, scaled_outline(1.028), -1.6, 0.2)
    bmesh.ops.recalc_face_normals(bm_e, faces=bm_e.faces)
    me_e = bpy.data.meshes.new('TyphoonEnamelDeckMesh')
    bm_e.to_mesh(me_e)
    bm_e.free()
    e_obj = bpy.data.objects.new('TyphoonEnamelDeck', me_e)
    w.scene.collection.objects.link(e_obj)
    enamel_mat = w.surface('Typhoon green enamel', '2e4740', 0.08, 0.34)
    w.part(e_obj, 'TyphoonEnamelDeck', enamel_mat, w.root)
    w.tag_atlas(e_obj, 'static_metal')

    # Bathymetric pale limestone seabed & brass corner frame stanchions
    bm_s = bmesh.new()
    prism_mesh(bm_s, scaled_outline(0.995), -0.4, 0.5)
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    me_s = bpy.data.meshes.new('TyphoonSeabedMesh')
    bm_s.to_mesh(me_s)
    bm_s.free()
    sand = w.surface('Typhoon bathymetric bed', '9ab3b4', 0.0, 0.85)
    s_obj = bpy.data.objects.new('TyphoonSeabed', me_s)
    w.scene.collection.objects.link(s_obj)
    w.part(s_obj, 'TyphoonSeabed', sand, w.root)
    w.tag_atlas(s_obj, 'nature')

    # Optical octagonal rim cornice & translucent refractive sea volume (`TYPHOON_WaterSurface`)
    bm_w = bmesh.new()
    prism_mesh(bm_w, scaled_outline(0.992), 0.3, 2.2)
    bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
    me_w = bpy.data.meshes.new('TYPHOON_WaterMesh')
    bm_w.to_mesh(me_w)
    bm_w.free()
    wat_mat = bpy.data.materials.new('Typhoon tropical sea')
    wat_obj = bpy.data.objects.new('TYPHOON_WaterSurface', me_w)
    w.scene.collection.objects.link(wat_obj)
    w.part(wat_obj, 'TYPHOON_WaterSurface', wat_mat, w.root)
    wat_obj['museumWater'] = True
    wat_obj['waterDepthMetres'] = 0.028
    wat_obj['bakeAtlas'] = None

    # Central typhoon eye target ring inlaid on ocean surface (`TYPHOON_EyeMarker`, `aboveWaterFitting = True`)
    ex, ey_bl, ez_bl = to_bl(50.0, 2.35, 40.0)
    eye_ring = w.pivot('TYPHOON_EyeMarker', (ex, ey_bl, ez_bl), w.root)
    eye_ring['aboveWaterFitting'] = True
    r_eye = 7.6 * SX
    w.revolved_annulus('TyphoonEyeCaliper', [
        (r_eye * 0.86, -0.0005), (r_eye * 1.04, -0.0005),
        (r_eye * 1.04, 0.0008), (r_eye * 0.86, 0.0008),
    ], w.brass_bright, eye_ring, segs=32, atlas='dynamic_brass')
    c_dot = w.cylinder('TyphoonEyeCenter', (0, 0, 0.0003), 0.0018, 0.0008, w.ruby_enamel, eye_ring, sides=16)
    w.tag_atlas(c_dot, 'dynamic_brass')

    # Rear & side brass stanchions anchoring upper cloud cutaway arc cleanly to plinth
    for xm, zm in [(22, 5), (78, 5), (16, 40), (84, 40)]:
        p0 = to_bl(xm, 0.2, zm)
        p1 = to_bl(xm, 36.0 if zm < 20 else 12.0, zm)
        col = w.cylinder(f'TyphoonPost_{xm}_{zm}', (p0[0], p0[1], 0.5 * (p0[2] + p1[2])), 0.0013, p1[2] - p0[2], w.brass, w.root, sides=12)
        cap = w.cylinder(f'TyphoonFin_{xm}_{zm}', (p1[0], p1[1], p1[2] + 0.0012), 0.0019, 0.0022, w.brass_bright, w.root, sides=12)
        w.tag_atlas(col, 'static_metal')
        w.tag_atlas(cap, 'static_metal')


def build_cloud_system(w: AntiqueWorkshop, cloud_mat):
    """Import genuine sculpted eyewall, upper cirrus canopy & rainbands from cloud.json."""
    mapping = [
        ('wall', 'TYPHOON_EyeWall'),
        ('crown', 'TYPHOON_Crown'),
        ('band0', 'TYPHOON_Band_0'),
        ('band1', 'TYPHOON_Band_1'),
        ('band2', 'TYPHOON_Band_2'),
    ]
    for key, node_name in mapping:
        part = CLOUD['parts'][key]
        pos = part['positions']
        idx = part['indices']
        tones = part.get('tones', [])

        bm = bmesh.new()
        verts = [bm.verts.new(to_bl(pos[i], pos[i + 1], pos[i + 2])) for i in range(0, len(pos), 3)]
        seen_faces = set()
        for i in range(0, len(idx), 3):
            tri = (verts[idx[i]], verts[idx[i + 1]], verts[idx[i + 2]])
            if len({tri[0], tri[1], tri[2]}) == 3:
                f_key = tuple(sorted((idx[i], idx[i + 1], idx[i + 2])))
                if f_key not in seen_faces:
                    seen_faces.add(f_key)
                    try:
                        f = bm.faces.new(tri)
                        f.smooth = True
                    except ValueError:
                        pass

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(node_name + 'Mesh')
        bm.to_mesh(me)
        bm.free()

        # Assign per-vertex shading tones
        if len(tones) >= len(me.vertices) * 3:
            col_attr = me.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
            for loop in me.loops:
                vi = loop.vertex_index
                col_attr.data[loop.index].color = (
                    tones[vi * 3] / 255.0,
                    tones[vi * 3 + 1] / 255.0,
                    tones[vi * 3 + 2] / 255.0,
                    1.0,
                )
        me.update()

        piv = w.pivot(node_name, (0, 0, 0), w.root)
        obj = bpy.data.objects.new(node_name + '_Body', me)
        w.scene.collection.objects.link(obj)
        w.part(obj, node_name + '_Body', cloud_mat, piv)
        w.tag_atlas(obj, 'nature')


def build_mechanism_and_track(w: AntiqueWorkshop):
    """Left crank drive + barometer gauge dial + front brass barograph slider rail."""
    w.ornate_cast_bracket(
        'TyphoonDriveBracket', -0.058, 0.004, PLINTH_H, 0.025,
        span_x=0.020, depth_y=0.020, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )

    gx, gy, gz = -0.057, 0.006, 0.032
    gear = w.gear('TYPHOON_Gear_mesh', module=0.00074, teeth=22, bore=0.0018, thickness=0.0030)
    gear_piv = w.pivot('TYPHOON_Gear', (gx, gy, gz), w.root)
    gear.parent = gear_piv
    gear.location = (0, 0, 0)
    gear.rotation_euler = (pi * 0.5, 0.0, 0.0)
    w.tag_tree(gear, 'dynamic_brass')

    cx, cy, cz = -0.072, 0.004, 0.028
    stanch = w.block('TyphoonCrankStanch', (-0.068, cy, 0.020), (0.0042, 0.0085, 0.016), w.cast_iron, w.root)
    shaft = w.cylinder('TyphoonCrankShaft', (-0.063, cy, cz), 0.0015, 0.016, w.steel, w.root, axis='X', sides=16)
    pinion = w.gear('TyphoonPinion', module=0.00066, teeth=14, bore=0.0015, thickness=0.0028)
    pinion.location = (-0.058, cy - 0.004, cz)
    pinion.rotation_euler = (0.0, pi * 0.5, 0.0)
    w.tag_atlas(stanch, 'static_metal')
    w.tag_atlas(shaft, 'static_metal')
    w.tag_tree(pinion, 'static_metal')

    crank = w.pivot('TYPHOON_Crank', (cx, cy, cz), w.root)
    w.forged_crank_arm('TyphoonCrankArm', (0, 0, 0), (0, 0, -0.0125), 0.0032, 0.0024, 0.0024, w.brass, crank, 'dynamic_brass')
    w.turned_gourd_handle('TYPHOON_Grip', (-0.001, 0, -0.0125), (-0.016, 0, -0.0125), 0.0035,
                          w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Front-left aneroid barometer dial (`TYPHOON_Dial` + `TYPHOON_DialPointer`)
    dx, dy_bl, dz = -0.060, -0.024, 0.024
    dial = w.pivot('TYPHOON_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0070
    w.revolved_annulus('TyphoonDialBezel', [
        (0.0003, -0.0018), (r_d * 1.12, -0.0018), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0017), (r_d * 0.93, 0.0017), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('TyphoonDialFace', (0, 0, 0.00048), r_d * 0.93, 0.00068, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('TyphoonDialPed', (0, -0.0080, -0.001), 0.0012, 0.0110, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'TyphoonTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.0009),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('TYPHOON_DialPointer', (0, 0, 0.00125), dial)
    w.block('TyphoonNeedle', (0, r_d * 0.28, 0.00012), (0.00046, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('TyphoonPin', (0, 0, 0.00018), r_d * 0.15, 0.00072, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')

    # Front chronometric track rail & sliding brass carriage (`TYPHOON_Cursor`)
    rx0, rx1 = TRACK['xMin'], TRACK['xMax']
    rcx = 0.5 * (rx0 + rx1)
    ry_bl = -TRACK['z']
    rz_bl = TRACK['y']
    rlen = (rx1 - rx0) + 0.008
    scale_bar = w.block('TyphoonTrackBar', (rcx, ry_bl, rz_bl - 0.0014), (rlen, 0.0046, 0.0016), w.ivory_enamel, w.root)
    rail_rod = w.cylinder('TyphoonTrackRod', (rcx, ry_bl - 0.0015, rz_bl), 0.00090, rlen, w.brass_bright, w.root, axis='X', sides=14)
    w.tag_atlas(scale_bar, 'static_metal')
    w.tag_atlas(rail_rod, 'static_metal')
    for ex in (rx0 - 0.003, rx1 + 0.003):
        foot = w.block(f'TyphoonRailFoot_{ex:.3f}', (ex, ry_bl - 0.0006, 0.5 * (PLINTH_H + rz_bl)),
                       (0.0026, 0.0052, rz_bl - PLINTH_H + 0.002), w.brass, w.root)
        w.tag_atlas(foot, 'static_metal')
    for ti in range(13):
        tx = rx0 + (rx1 - rx0) * (ti / 12.0)
        tk = w.block(f'TyphoonTrackTick_{ti}', (tx, ry_bl + 0.0005, rz_bl - 0.0004),
                     (0.00030, 0.0024 if ti % 3 == 0 else 0.0014, 0.0002), w.engraving, w.root)
        w.tag_atlas(tk, 'static_metal')

    cursor = w.pivot('TYPHOON_Cursor', (rx0, ry_bl - 0.0015, rz_bl), w.root)
    c_body = w.block('TyphoonCursorBody', (0, 0.0008, 0.0004), (0.0044, 0.0042, 0.0036), w.brass_bright, cursor)
    c_ptr = w.block('TyphoonCursorPtr', (0, 0.0030, 0.0022), (0.0010, 0.0028, 0.0011), w.ruby_enamel, cursor)
    w.knurled_thumbscrew('TyphoonCursorScrew', (0, -0.0024, 0.0004), axis='Y', radius=0.0021, thickness=0.0028, mat=w.brass, parent=cursor, atlas='dynamic_brass')
    w.tag_atlas(c_body, 'dynamic_brass')
    w.tag_atlas(c_ptr, 'dynamic_brass')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Four clickable porcelain keys & 5 riveted serif brass plaques (`STSONG.TTF`)."""
    labels = ['低层辐合', '眼墙上升', '高空辐散', '眼内下沉']
    xs = [-0.022, 0.008, 0.038, 0.068]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.041, PLINTH_H + 0.0010), (0.0115, 0.0082, 0.0018), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'TYPHOON_Key_{i}', (kx, -0.041, PLINTH_H + 0.0032), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0011), 0.0019, 0.0026, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0092, 0.0066, 0.0022), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.00045, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0488, 0.0076), 0.027, 0.0076,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'TYPHOON_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '台风环流仪', (-0.060, -0.0488, 0.0078), 0.040, 0.0080,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='TYPHOON_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('TyphoonInstrument')
    w.root.name = 'TyphoonInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    cloud_mat = make_cloud_material(w)

    build_sea_tray_and_water(w)
    build_cloud_system(w, cloud_mat)
    build_mechanism_and_track(w)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/typhoon-instrument.glb'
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
    print('TYPHOON MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
