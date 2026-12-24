"""Build the 18th-century brass Grand Orrery (`orrery-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` with Cycles OptiX 2K baked PBR
atlases (BaseColor, Normal, ORM) plus 1K equirectangular Solar System Scope
planet textures and alpha-blended Saturn ring. Zero floating paper labels.
"""
import json
import math
import sys
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/orrery-museum.json').read_text('utf-8'))
FOOTPRINT = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
SUN_Y_BL = SPEC['sunOffsetZ']  # +0.006 in Blender -> glTF Z = -0.006 (slightly toward rear, leaving front room for dial & driver)
ORBIT_RADII = SPEC['orbitRadii']
PLANET_RADII = SPEC['planetRadii']
PLANET_KEYS = SPEC['planetKeys']
GEAR_TEETH = SPEC['gearTeeth']
EC_IN = SPEC['eclipticInnerRadius']
EC_OUT = SPEC['eclipticOuterRadius']
EC_Z = SPEC['eclipticY']

PLANET_DIR = ROOT / 'work/open-assets/planets-1k'


def retexture_children(obj, mat):
    for o in (obj, *obj.children_recursive):
        if o.type == 'MESH':
            if o.data.materials:
                o.data.materials[0] = mat
            else:
                o.data.materials.append(mat)


def create_uv_sphere(name: str, radius: float, mat, parent, segs=28, rings=16):
    """Create UV-sphere mesh with clean equirectangular UVs and smooth shading."""
    verts = []
    uvs = []
    faces = []
    for iy in range(rings + 1):
        v = iy / rings
        phi = pi * (1.0 - v)  # south (-Z) to north (+Z)
        z = radius * cos(phi)
        r_ring = radius * sin(phi)
        for ix in range(segs + 1):
            u = ix / segs
            theta = u * 2.0 * pi
            verts.append((r_ring * cos(theta), r_ring * sin(theta), z))
            uvs.append((u, v))

    stride = segs + 1
    for iy in range(rings):
        for ix in range(segs):
            a = iy * stride + ix
            b = a + 1
            c = (iy + 1) * stride + ix + 1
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
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(mat)
    return obj


def make_planet_material(key: str):
    img_path = PLANET_DIR / f'{key}.jpg'
    if not img_path.is_file():
        raise FileNotFoundError(f'Missing planet texture: {img_path}')
    mat = bpy.data.materials.new(f'Planet_{key}')
    mat.use_nodes = True
    mat['museumFinish'] = 'planet'
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.66
    bsdf.inputs['Metallic'].default_value = 0.0
    img = bpy.data.images.load(str(img_path), check_existing=True)
    img.colorspace_settings.name = 'sRGB'
    img.pack()
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def create_saturn_ring(w: AntiqueWorkshop, radius: float, parent):
    r_in, r_out = radius * 1.32, radius * 2.48
    segs = 48
    verts, uvs, faces = [], [], []
    for ir, r in enumerate((r_in, r_out)):
        u = float(ir)
        for ix in range(segs + 1):
            v = ix / segs
            ang = v * 2.0 * pi
            verts.append((r * cos(ang), r * sin(ang), 0.0))
            uvs.append((u, v))
    stride = segs + 1
    for ix in range(segs):
        a = ix
        b = ix + 1
        c = stride + ix + 1
        d = stride + ix
        faces.append((a, b, c, d))

    me = bpy.data.meshes.new('SaturnRing_me')
    me.from_pydata(verts, [], faces)
    uv_layer = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            uv_layer.data[li].uv = uvs[vi]
    me.update()

    img_path = PLANET_DIR / 'saturn_ring_alpha.png'
    mat = bpy.data.materials.new('Saturn_ring')
    mat.use_nodes = True
    mat['museumFinish'] = 'planet'
    if hasattr(mat, 'blend_method'):
        mat.blend_method = 'BLEND'
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.58
    img = bpy.data.images.load(str(img_path), check_existing=True)
    img.colorspace_settings.name = 'sRGB'
    img.pack()
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])

    ring = bpy.data.objects.new('ORRERY_SaturnRing', me)
    w.scene.collection.objects.link(ring)
    w.part(ring, 'ORRERY_SaturnRing', mat, parent)
    ring.rotation_euler = (math.radians(26.7), math.radians(-10.0), 0.0)
    return ring


def build_selector_dial(w: AntiqueWorkshop):
    """Front-left circular fired-ivory selector sub-dial (`0-8`) matching Concept 2."""
    dial_x, dial_y_bl, dial_z = -0.036, -0.068, 0.0175
    dial = w.pivot('ORRERY_SelectorDial', (dial_x, dial_y_bl, dial_z), w.root)
    dial.rotation_euler = (pi * 0.36, 0.0, 0.0)

    r_face = 0.0162
    casing = w.revolved_annulus('SelectorCasing', [
        (0.0, -0.0055),
        (r_face * 1.12, -0.0055),
        (r_face * 1.14, 0.0020),
        (r_face * 1.07, 0.0032),
        (r_face * 0.96, 0.0032),
        (r_face * 0.96, 0.0008),
        (0.0, 0.0008),
    ], w.brass, dial, segs=48, atlas='static_metal')

    face = w.cylinder('SelectorEnamelFace', (0, 0, 0.0009), r_face * 0.96, 0.0012,
                      w.ivory_enamel, dial, sides=48)
    w.tag_atlas(face, 'static_metal')

    # Graduation ticks + crisp georgia.ttf numerals 0..8
    roman_font = bpy.data.fonts.load(str(w.FONT_ROMAN)) if w.FONT_ROMAN.is_file() else None
    for k in range(18):
        ang = -0.78 * pi + k * (1.56 * pi / 17.0)
        is_maj = (k % 2 == 0)
        r_tk = r_face * (0.86 if is_maj else 0.89)
        t_len = r_face * (0.11 if is_maj else 0.06)
        tk = w.block(f'SelectorTick_{k}', (r_tk * sin(ang), r_tk * cos(ang), 0.00158),
                     (0.00038 if is_maj else 0.00024, t_len, 0.00022), w.engraving, dial)
        tk.rotation_euler = (0, 0, -ang)
        w.tag_atlas(tk, 'static_metal')

    for k in range(9):
        ang = -0.78 * pi + (k * 2) * (1.56 * pi / 17.0)
        c = bpy.data.curves.new(f'SelNum_{k}_c', 'FONT')
        if roman_font:
            c.font = roman_font
        c.body = str(k)
        c.align_x, c.align_y = 'CENTER', 'CENTER'
        c.size = 0.0029
        c.extrude = 0.00014
        num = bpy.data.objects.new(f'SelNum_{k}', c)
        w.scene.collection.objects.link(num)
        num.parent = dial
        num.location = (r_face * 0.65 * sin(ang), r_face * 0.65 * cos(ang), 0.00158)
        bpy.ops.object.select_all(action='DESELECT')
        num.select_set(True)
        bpy.context.view_layer.objects.active = num
        bpy.ops.object.convert(target='MESH')
        num.data.materials.append(w.engraving)
        w.tag_atlas(num, 'static_metal')

    # Pivoted pointer needle (child rotates around dial's local Z)
    ptr = w.pivot('ORRERY_SelectorPointer', (0, 0, 0.0022), dial)
    needle = w.block('SelectorNeedle', (0, 0.0046, 0.0002), (0.0009, 0.0112, 0.0004), w.blued_steel, ptr)
    tail = w.block('SelectorTail', (0, -0.0024, 0.0002), (0.0013, 0.0042, 0.0004), w.brass_bright, ptr)
    cap = w.cylinder('SelectorCap', (0, 0, 0.0003), 0.0020, 0.0014, w.brass_bright, ptr, sides=20)
    w.tag_tree(ptr, 'dynamic_brass')
    return dial


def build_gear_tower_and_crank(w: AntiqueWorkshop):
    """Build dark recessed well plate, concentric Sun column gears, meshing driver stack & hand crank."""
    deck_z = PLINTH_H
    mod = 0.00086
    drv_x = 0.0185
    drv_y_bl = -0.012  # hypot(0.0185, -0.018) = 0.02581 == 0.5 * 0.00086 * 60!

    # Recessed verdigris cast-iron base plate atop walnut plinth under gear tower
    well = w.cylinder('GearDeckPlate', (0.0, SUN_Y_BL, deck_z + 0.0008), 0.044, 0.0016,
                      w.cast_iron, w.root, sides=56)
    well_rim = w.revolved_annulus('GearDeckBrassRim', [
        (0.042, deck_z + 0.0001),
        (0.0465, deck_z + 0.0001),
        (0.0465, deck_z + 0.0020),
        (0.042, deck_z + 0.0020),
    ], w.brass, w.root, segs=56, atlas='static_metal')
    w.tag_atlas(well, 'static_metal')

    # Central brass Sun column spindle & concentric sleeve bases
    sun_spindle = w.cylinder('SunCentralSpindle', (0, SUN_Y_BL, 0.5 * (deck_z + EC_Z)),
                             0.0024, EC_Z - deck_z, w.brass_bright, w.root, sides=24)
    w.tag_atlas(sun_spindle, 'static_metal')

    # Stepped concentric driver gear stack (`ORRERY_DriverStack`) kept cleanly below z=0.041
    drv_pivot = w.pivot('ORRERY_DriverStack', (drv_x, drv_y_bl, deck_z + 0.0016), w.root)
    drv_shaft = w.cylinder('DriverShaft', (0, 0, 0.0095), 0.0016, 0.0185, w.steel, drv_pivot, sides=20)
    w.tag_atlas(drv_shaft, 'dynamic_brass')

    for tier, (t_drv, t_sun) in enumerate(GEAR_TEETH):
        z_local = 0.0015 + tier * 0.0019
        gd = w.gear(f'DriverWheel_{tier}', mod, t_drv, 0.0016, 0.00145)
        gd.parent = drv_pivot
        gd.location = (0, 0, z_local)
        retexture_children(gd, w.brass if tier % 2 == 0 else w.brass_bright)
        w.tag_tree(gd, 'dynamic_brass')

        # Driven wheel coaxial with concentric sleeve driving planet `tier`
        gs = w.gear(f'ORRERY_DrivenGear_{tier}', mod, t_sun, 0.0025 + tier * 0.00012, 0.00145)
        gs.parent = w.root
        gs.location = (0, SUN_Y_BL, deck_z + 0.0016 + z_local)
        gs.rotation_euler = (0, 0, pi / t_sun)
        retexture_children(gs, w.brass if tier % 2 == 1 else w.brass_bright)
        w.tag_tree(gs, 'dynamic_brass')

    # Low driver bridge bearing cap tying driver spindle to deck below carrier arms (`z = 0.0405`)
    bridge_foot = w.cylinder('DriverBridgeFoot', (drv_x + 0.015, drv_y_bl - 0.012, deck_z + 0.0095),
                             0.0019, 0.0175, w.brass, w.root, sides=16)
    bridge_arm = w.block('DriverBridgeArm', (drv_x + 0.0075, drv_y_bl - 0.006, deck_z + 0.0186),
                         (0.021, 0.0040, 0.0016), w.cast_iron, w.root)
    bridge_arm.rotation_euler = (0, 0, math.atan2(0.012, -0.015))
    w.tag_atlas(bridge_foot, 'static_metal')
    w.tag_atlas(bridge_arm, 'static_metal')

    # Right-side forged cast-brass bearing housing + horizontal shaft + turned walnut hand crank
    shaft_z = deck_z + 0.0048
    bearing = w.create_pillow_block_bearing(0.0018)
    bearing.name = 'OrreryCrankBearing'
    bearing.parent = w.root
    bearing.location = (0.052, drv_y_bl, shaft_z)
    bearing.rotation_euler = (0, pi / 2, 0)
    retexture_children(bearing, w.cast_iron)
    w.tag_tree(bearing, 'static_metal')

    bearing_pad = w.block('CrankBearingPad', (0.052, drv_y_bl, deck_z + 0.0010),
                          (0.011, 0.014, 0.0020), w.brass, w.root)
    w.tag_atlas(bearing_pad, 'static_metal')

    # Horizontal bevel worm coupling from driver shaft out to right crank
    worm = w.cylinder('DriveWorm', (drv_x + 0.004, drv_y_bl, shaft_z), 0.0036, 0.010,
                      w.brass_bright, w.root, axis='X', sides=24)
    in_shaft = w.cylinder('CrankInputShaft', (0.044, drv_y_bl, shaft_z), 0.0016, 0.046,
                          w.steel, w.root, axis='X', sides=20)
    w.tag_atlas(worm, 'static_metal')
    w.tag_atlas(in_shaft, 'static_metal')

    crank = w.pivot('ORRERY_Crank', (0.066, drv_y_bl, shaft_z), w.root)
    arm = w.forged_crank_arm('OrreryCrankArm', (0.0, 0.0, 0.0), (0.002, 0.0, -0.016),
                             0.0032, 0.0025, 0.0030, mat=w.brass, parent=crank, atlas='dynamic_brass')
    grip = w.pivot('ORRERY_Grip', (0.004, 0.0, -0.016), crank)
    w.turned_gourd_handle('OrreryWalnutGrip', (0, 0, 0), (0.022, 0, 0), 0.0038,
                          wood_mat=w.wood, brass_mat=w.brass_bright, parent=grip, atlas='dynamic_brass')
    return crank


def build_ecliptic_and_orbits(w: AntiqueWorkshop):
    """Build 3 turned brass pillars, heavy graduated ecliptic ring, and 8 concentric wire orbits."""
    deck_z = PLINTH_H
    r_mid = 0.5 * (EC_IN + EC_OUT)

    # Heavy chamfered graduated brass ecliptic ring centered over Sun axis
    ecliptic = w.pivot('EclipticHorizonRing', (0, SUN_Y_BL, EC_Z), w.root)
    ring_body = w.revolved_annulus('EclipticMainRing', [
        (EC_IN, -0.0018),
        (EC_OUT - 0.0012, -0.0018),
        (EC_OUT, -0.0002),
        (EC_OUT - 0.0008, 0.0018),
        (EC_IN + 0.0010, 0.0018),
        (EC_IN, 0.0004),
    ], w.brass, ecliptic, segs=64, atlas='static_metal')
    # Inner chamfered highlight bead
    inner_lip = w.revolved_annulus('EclipticInnerBead', [
        (EC_IN - 0.0005, 0.0006),
        (EC_IN + 0.0012, 0.0006),
        (EC_IN + 0.0012, 0.0021),
        (EC_IN - 0.0005, 0.0021),
    ], w.brass_bright, ecliptic, segs=64, atlas='static_metal')

    # Degree ticks around ecliptic upper beveled face
    for deg in range(0, 360, 10):
        a = math.radians(deg)
        is_card = (deg % 90 == 0)
        is_maj = (deg % 30 == 0)
        r_tk = r_mid - (0.0003 if is_maj else 0.0006)
        t_len = 0.0034 if is_card else (0.0024 if is_maj else 0.0014)
        tk = w.block(f'EcTick_{deg}', (r_tk * cos(a), r_tk * sin(a), 0.00186),
                     (t_len, 0.00042 if is_maj else 0.00026, 0.00022), w.engraving, ecliptic)
        tk.rotation_euler = (0, 0, a)
        w.tag_atlas(tk, 'static_metal')

    # 3 turned brass pillars placed OUTSIDE all planet orbits (distance ~ 0.073 m > Neptune 0.0647)
    pillar_angles = [math.radians(a) for a in (136.0, 224.0, 326.0)]
    spider_z = EC_Z - 0.011
    for i, ang in enumerate(pillar_angles):
        # Corner deck foot sits cleanly within plinth top corners ([+/-0.056, +/-0.062]), well outside orbits
        foot_r = 0.0725 if sin(ang) < 0 else 0.0745
        px = max(-0.054, min(0.054, foot_r * cos(ang)))
        py = max(-0.056, min(0.062, SUN_Y_BL + foot_r * sin(ang)))
        tx = r_mid * cos(ang)
        ty = SUN_Y_BL + r_mid * sin(ang)
        foot = w.cylinder(f'PillarFoot_{i}', (px, py, deck_z + 0.0014), 0.0036, 0.0028, w.brass_bright, w.root, sides=20)
        shaft = w.cylinder(f'PillarShaft_{i}', (px, py, 0.5 * (deck_z + EC_Z - 0.002)), 0.0017, EC_Z - deck_z - 0.003,
                           w.brass, w.root, sides=20)
        collar = w.cylinder(f'PillarCollar_{i}', (px, py, deck_z + (EC_Z - deck_z) * 0.45),
                            0.0026, 0.0024, w.brass_bright, w.root, sides=20)
        top_arm = w.forged_crank_arm(f'PillarBracket_{i}', (px, py, EC_Z - 0.0022),
                                     (tx, ty, EC_Z - 0.0018),
                                     0.0024, 0.0024, 0.0024, mat=w.brass, parent=w.root, atlas='static_metal')
        w.tag_atlas(foot, 'static_metal')
        w.tag_atlas(shaft, 'static_metal')
        w.tag_atlas(collar, 'static_metal')

    # Delicate upper brass radial spider struts right beneath ecliptic plane (z = EC_Z - 0.0035 -> orbit rings stay near z=0.057)
    for i, ang in enumerate(pillar_angles):
        strut_r0 = 0.011
        strut_len = EC_IN - strut_r0 + 0.002
        strut = w.block(f'OrbitSpiderArm_{i}',
                        ((strut_r0 + strut_len * 0.5) * cos(ang), SUN_Y_BL + (strut_r0 + strut_len * 0.5) * sin(ang), EC_Z - 0.0055),
                        (strut_len, 0.0011, 0.0009), w.brass, w.root)
        strut.rotation_euler = (0, 0, ang)
        w.tag_atlas(strut, 'static_metal')

    # 8 concentric brass orbital rings (`ORRERY_OrbitRing_i`) just under upper ecliptic spider
    for idx, r_orb in enumerate(ORBIT_RADII):
        ring_z = EC_Z - 0.0046 + (idx % 2) * 0.00035
        ring_mat = w.brass.copy()
        ring_mat.name = f'OrbitRingMat_{idx}'
        ring_mat['museumFinish'] = 'brass'
        ring_obj = w.revolved_annulus(f'ORRERY_OrbitRing_{idx}', [
            (r_orb - 0.00042, ring_z - 0.00042),
            (r_orb + 0.00042, ring_z - 0.00042),
            (r_orb + 0.00042, ring_z + 0.00042),
            (r_orb - 0.00042, ring_z + 0.00042),
        ], ring_mat, w.root, segs=48, atlas='static_metal')
        ring_obj['orbitIndex'] = idx


def build_sun_and_planets(w: AntiqueWorkshop):
    """Build burnished aged-brass Sun + 8 kinetic planet carrier pivots + Earth Moon + Saturn ring."""
    sun_piv = w.pivot('ORRERY_Sun', (0, SUN_Y_BL, EC_Z + 0.002), w.root)
    sun_sph = create_uv_sphere('SunSphereMesh', 0.0080, w.brass_bright, sun_piv, segs=28, rings=16)
    sun_collar = w.cylinder('SunBaseCollar', (0, 0, -0.009), 0.0036, 0.0030, w.brass, sun_piv, sides=24)
    w.tag_atlas(sun_sph, 'dynamic_brass')
    w.tag_atlas(sun_collar, 'dynamic_brass')

    deck_z = PLINTH_H
    # Spread carrier vertical elevations cleanly ABOVE gear tower (`0.043..0.056`), inner at TOP (`idx=0`), outer at BOTTOM (`idx=7`)
    # so radial arms and vertical stalks NEVER intersect each other in 360-degree orbits!
    planet_elev = [-0.002, 0.0005, 0.001, 0.0025, 0.005, 0.0095, 0.004, 0.002]

    for idx, (key, r_orb, r_body, dz_p) in enumerate(zip(PLANET_KEYS, ORBIT_RADII, PLANET_RADII, planet_elev)):
        carrier = w.pivot(f'ORRERY_Carrier_{idx}', (0, SUN_Y_BL, 0.0), w.root)
        arm_z = deck_z + 0.032 - idx * 0.0015  # 0.054 (Mercury) down to 0.0435 (Neptune), all above gear tower <= 0.040!
        sleeve_r = 0.0030 + idx * 0.00030
        sleeve_h = arm_z - (deck_z + 0.003)
        sleeve = w.cylinder(f'CarrierSleeve_{idx}', (0, 0, deck_z + 0.003 + sleeve_h * 0.5),
                            sleeve_r, sleeve_h, w.brass, carrier, sides=20)
        arm_start = sleeve_r
        arm_len = max(0.004, r_orb - arm_start)
        arm = w.block(f'CarrierArm_{idx}', (arm_start + arm_len * 0.5, 0, arm_z),
                      (arm_len, 0.0011, 0.0009), w.brass, carrier)
        # Vertical stepped brass planet stalk rising cleanly to planet level
        target_z = EC_Z + dz_p
        stalk_h = target_z - arm_z - r_body * 0.85
        stalk = w.cylinder(f'PlanetStalk_{idx}', (r_orb, 0, arm_z + stalk_h * 0.5),
                           0.00065, stalk_h, w.brass_bright, carrier, sides=14)
        cup = w.cylinder(f'PlanetCup_{idx}', (r_orb, 0, target_z - r_body * 0.92),
                         0.0013, 0.0012, w.brass, carrier, sides=16)
        w.tag_atlas(sleeve, 'dynamic_brass')
        w.tag_atlas(arm, 'dynamic_brass')
        w.tag_atlas(stalk, 'dynamic_brass')
        w.tag_atlas(cup, 'dynamic_brass')

        # Actual planet sphere (`bakeAtlas=None` so 1K Solar System Scope map stays crisp!)
        planet_piv = w.pivot(f'ORRERY_Planet_{idx}', (r_orb, 0, target_z), carrier)
        planet_piv['planetIndex'] = idx
        pmat = make_planet_material(key)
        psph = create_uv_sphere(f'PlanetMesh_{key}', r_body, pmat, planet_piv, segs=24, rings=14)

        if key == 'earth':
            moon_arm = w.block('MoonWire', (0.0034, 0, -0.0005), (0.0068, 0.00045, 0.00045), w.brass_bright, planet_piv)
            w.tag_atlas(moon_arm, 'dynamic_brass')
            moon = create_uv_sphere('MoonBead', 0.0010, w.ivory_enamel, planet_piv, segs=12, rings=8)
            moon.location = (0.0068, 0, 0.0006)
            w.tag_atlas(moon, 'dynamic_brass')

        if key == 'saturn':
            create_saturn_ring(w, r_body, planet_piv)


def main():
    w = AntiqueWorkshop('OrreryInstrument')
    w.root.name = 'OrreryInstrument'

    # 1. Heavy antiqued walnut rectangular instrument plinth (130 x 144 x 22 mm)
    walnut = w.stepped_walnut_plinth(FOOTPRINT[0], FOOTPRINT[1], PLINTH_H, rail=0.010)

    # 2. Riveted aged-brass front nameplate + front-left circular selector sub-dial
    plaque = w.antique_brass_plaque('太阳系天体仪', (0.017, -0.0736, 0.0108), 0.044, 0.0108,
                                    parent=w.root, atlas='static_metal', node_name='EngravedPlate')
    plaque.rotation_euler = (pi * 0.44, 0.0, 0.0)
    build_selector_dial(w)

    # 3. Concentric brass gear tower, bearing pedestal & right hand crank
    build_gear_tower_and_crank(w)

    # 4. Ecliptic ring on 3 baluster pillars + 8 orbital wire rings
    build_ecliptic_and_orbits(w)

    # 5. Burnished brass Sun + 8 real-textured UV planets + alpha Saturn ring
    build_sun_and_planets(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/orrery-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 768, 'ao': 'static'},
            'dynamic_brass': {'res': 1024, 'ao': 'local'},
        },
        samples=16,
    )
    print('ORRERY MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
