"""Build the 18th-century precision brass seawater density comparator balance (`density-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.60 (`海水密度的条件对照`, right page).
Features:
- Stepped antique walnut plinth (`164 x 92 x 13 mm`) with 18 mm curved-page sole
- Fluted antique brass balance pillar, knife-edge saddle, finial & front ivory zero-scale arc
- Pierced diamond-truss tilting brass balance beam (`DENSITY_Beam`) & blued-steel plumb pointer
- Twin 3-point plumb suspended brass pans (`DENSITY_PanLeft`, `DENSITY_PanRight`) carrying
  identical thin-walled optical glass beakers (`DENSITY_GlassLeft/Right`) with inlaid
  equal-volume brass meniscus rings & seawater cores (`DENSITY_WaterLeft/Right`)
- Discrete floating golden mass-unit beads (`DENSITY_TokenL_0..8`, `DENSITY_TokenR_0..12`)
- Toggleable condition fittings on right pan (`DENSITY_ColdProbe`, `DENSITY_SaltIndicator`)
- Three clickable porcelain keys (`DENSITY_Key_0..2`) & four riveted `STSONG.TTF` brass plaques
"""
import json
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/density-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']

# Blender coords matching glTF pivot [0.0, 0.088, -0.004] -> (0.0, +0.004, 0.088)
PIV_X = SPEC['pivot'][0]
PIV_Y_BL = -SPEC['pivot'][2]
PIV_Z = SPEC['pivot'][1]
ARM = SPEC['arm']
SUSP = SPEC['suspension']
PAN_Z = PIV_Z - SUSP  # 0.040


def build_pillar_and_zero_scale(w: AntiqueWorkshop):
    """Central fluted brass column, knife-edge saddle fork & front curved ivory zero scale."""
    cx, cy = PIV_X, PIV_Y_BL
    # Cast-iron octagonal pedestal foot + 4 brass leveling studs
    foot = w.cylinder('ColumnFootIron', (cx, cy, PLINTH_H + 0.0022), 0.0125, 0.0044, w.cast_iron, w.root, sides=24)
    w.tag_atlas(foot, 'static_metal')
    for bi in range(4):
        a = bi * pi * 0.5 + pi * 0.25
        bolt = w.cylinder(f'ColumnBolt_{bi}', (cx + 0.0092 * cos(a), cy + 0.0092 * sin(a), PLINTH_H + 0.0046),
                          0.0010, 0.0012, w.brass_bright, w.root, sides=6)
        w.tag_atlas(bolt, 'static_metal')

    # Turned classical brass column (`z = 0.017 .. 0.084`)
    col_body = w.revolved_annulus('ColumnLatheBody', [
        (0.0003, PLINTH_H + 0.0042),
        (0.0085, PLINTH_H + 0.0042),
        (0.0076, PLINTH_H + 0.0090),
        (0.0052, PLINTH_H + 0.0135),
        (0.0042, 0.0440),
        (0.0054, 0.0465),
        (0.0038, 0.0490),
        (0.0034, 0.0790),
        (0.0056, 0.0825),
        (0.0056, 0.0850),
        (0.0003, 0.0850),
    ], w.brass, w.root, segs=36, atlas='static_metal')
    col_body.location = (cx, cy, 0.0)

    # Knife-edge fulcrum fork + top brass finial (`z = 0.085 .. 0.100`)
    for side in (-1, 1):
        ear = w.block(f'FulcrumFork_{side}', (cx, cy + side * 0.0045, 0.0880), (0.0052, 0.0020, 0.0072), w.brass_bright, w.root)
        w.tag_atlas(ear, 'static_metal')
    arch = w.block('FulcrumArchTop', (cx, cy, 0.0920), (0.0054, 0.0110, 0.0024), w.brass, w.root)
    finial = w.cylinder('FulcrumFinial', (cx, cy, 0.0958), 0.0022, 0.0054, w.brass_bright, w.root, sides=18)
    w.tag_atlas(arch, 'static_metal')
    w.tag_atlas(finial, 'static_metal')

    # Front curved ivory zero-scale arc centered on pivot `(cx, cy, PIV_Z)` at radius `R_arc = 0.056 m`
    # Placed at `cy - 0.0056` strictly in front of brass pedestal column so arc is 100% continuous
    r_in, r_out = 0.0525, 0.0588
    arc_y = cy - 0.0056
    a_span = 0.27
    n_arc = 22
    bm_s = bmesh.new()
    rings = []
    for i in range(n_arc + 1):
        a = -a_span + (2.0 * a_span) * (i / n_arc)
        sa, ca = sin(a), cos(a)
        v0 = bm_s.verts.new((cx + r_in * sa, arc_y - 0.0007, PIV_Z - r_in * ca))
        v1 = bm_s.verts.new((cx + r_out * sa, arc_y - 0.0007, PIV_Z - r_out * ca))
        v2 = bm_s.verts.new((cx + r_out * sa, arc_y + 0.0007, PIV_Z - r_out * ca))
        v3 = bm_s.verts.new((cx + r_in * sa, arc_y + 0.0007, PIV_Z - r_in * ca))
        rings.append((v0, v1, v2, v3))
    for i in range(n_arc):
        a0, b0 = rings[i], rings[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm_s.faces.new((a0[k], a0[nk], b0[nk], b0[k]))
    bm_s.faces.new((rings[0][0], rings[0][3], rings[0][2], rings[0][1]))
    bm_s.faces.new((rings[-1][0], rings[-1][1], rings[-1][2], rings[-1][3]))
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    me_sc = bpy.data.meshes.new('ZeroScaleArc_me')
    bm_s.to_mesh(me_sc)
    bm_s.free()
    sc_obj = bpy.data.objects.new('ZeroScaleArc', me_sc)
    w.scene.collection.objects.link(sc_obj)
    w.part(sc_obj, 'ZeroScaleArc', w.ivory_enamel, w.root)
    w.tag_atlas(sc_obj, 'static_metal')

    # Brass standoff bracket linking continuous zero-scale arc cleanly back into column
    sc_brk = w.block('ZeroScaleBracket', (cx, cy - 0.0028, PIV_Z - 0.0556), (0.0065, 0.0056, 0.0024), w.brass, w.root)
    w.tag_atlas(sc_brk, 'static_metal')
    for ti in range(-4, 5):
        a = ti * 0.055
        is_zero = (ti == 0)
        rm = 0.5 * (r_in + r_out)
        tk = w.block(f'ZeroTick_{ti + 4}', (cx + rm * sin(a), arc_y - 0.0008, PIV_Z - rm * cos(a)),
                     (0.00055 if is_zero else 0.00032, 0.00035, 0.0044 if is_zero else 0.0028),
                     w.engraving, w.root)
        tk.rotation_euler = (0.0, -a, 0.0)
        w.tag_atlas(tk, 'static_metal')


def build_balance_beam(w: AntiqueWorkshop):
    """Pierced brass diamond-truss tilting beam (`DENSITY_Beam`) & downward pointer."""
    beam = w.pivot('DENSITY_Beam', (PIV_X, PIV_Y_BL, PIV_Z), w.root)

    # Central knife-edge fulcrum boss
    boss = w.cylinder('BeamCenterBoss', (0, 0, 0), 0.0040, 0.0085, w.brass_bright, beam, axis='Y', sides=24)
    knife = w.block('BeamKnifePrism', (0, 0, -0.0008), (0.0014, 0.0102, 0.0024), w.steel, beam)
    w.tag_atlas(boss, 'dynamic_brass')
    w.tag_atlas(knife, 'dynamic_brass')

    # Twin tapered pierced truss arms left (-1) and right (+1)
    for side in (-1, 1):
        pts = [(0.0035, 0.0044), (0.025, 0.0036), (ARM, 0.0020)]
        for ci, (z_sign) in enumerate((-1.0, 1.0)):
            for seg in range(2):
                x0, h0 = pts[seg]
                x1, h1 = pts[seg + 1]
                xm = side * 0.5 * (x0 + x1)
                zm = z_sign * 0.5 * (h0 + h1)
                dx = side * (x1 - x0)
                dz = z_sign * (h1 - h0)
                seg_len = (dx * dx + dz * dz) ** 0.5
                ang = 0.0 if abs(dx) < 1e-8 else - (dz / dx)
                bar = w.block(f'BeamChord_{side}_{ci}_{seg}', (xm, 0, zm), (seg_len, 0.0028, 0.0014), w.brass, beam)
                bar.rotation_euler = (0.0, ang, 0.0)
                w.tag_atlas(bar, 'dynamic_brass')
        # Vertical truss braces
        for bi, bx in enumerate((0.015, 0.028, 0.038)):
            bh = 0.0070 - bi * 0.0014
            st = w.block(f'BeamStrut_{side}_{bi}', (side * bx, 0, 0), (0.0014, 0.0022, bh), w.brass_bright, beam)
            w.tag_atlas(st, 'dynamic_brass')
        # End stirrup pivot block + calibration trim nut
        end_kn = w.cylinder(f'BeamEndPivot_{side}', (side * ARM, 0, 0), 0.0022, 0.0046, w.steel, beam, axis='Y', sides=16)
        trim_rod = w.cylinder(f'BeamTrimRod_{side}', (side * (ARM + 0.0032), 0, 0), 0.0008, 0.0064, w.brass, beam, axis='X', sides=12)
        trim_nut = w.cylinder(f'BeamTrimNut_{side}', (side * (ARM + 0.0052), 0, 0), 0.0020, 0.0020, w.brass_bright, beam, axis='X', sides=18)
        for o in (end_kn, trim_rod, trim_nut):
            w.tag_atlas(o, 'dynamic_brass')

    # Downward plumb pointer needle hovering cleanly in front of zero-scale (`y_bl = -0.0072`)
    ptr_stem = w.cylinder('BeamPointerNeedle', (0, -0.0072, -0.028), 0.00055, 0.056, w.blued_steel, beam, sides=12)
    ptr_collar = w.block('BeamPointerCollar', (0, -0.0036, 0), (0.0022, 0.0076, 0.0022), w.brass_bright, beam)
    w.tag_atlas(ptr_stem, 'dynamic_brass')
    w.tag_atlas(ptr_collar, 'dynamic_brass')


def make_beaker_glass_profile():
    """Open thin-walled tumbler cross-section `(r, z)` in local pan space."""
    r_in, r_out = 0.0117, 0.0124
    z0, z1 = 0.0010, 0.0256
    return [
        (0.0003, z0),
        (r_out, z0),
        (r_out, z1),
        (r_in, z1),
        (r_in, z0 + 0.0008),
        (0.0003, z0 + 0.0008),
    ]


def build_pan_assembly(w: AntiqueWorkshop, side_idx: int, glass_mat, water_mat):
    """Build one plumb 3-point suspended pan, optical glass beaker, water core & golden mass tokens."""
    tag = 'Left' if side_idx == 0 else 'Right'
    px = (-1.0 if side_idx == 0 else 1.0) * ARM
    pan = w.pivot(f'DENSITY_Pan{tag}', (px, PIV_Y_BL, PAN_Z), w.root)

    # Top suspension yoke + 3 slender brass wires flaring to rear & flanks (keeping front open!)
    hook = w.cylinder(f'PanHook_{tag}', (0, 0, SUSP), 0.0020, 0.0042, w.brass_bright, pan, axis='Y', sides=16)
    hub = w.cylinder(f'PanYoke_{tag}', (0, 0, SUSP - 0.0040), 0.0030, 0.0026, w.brass, pan, sides=18)
    w.tag_atlas(hook, 'dynamic_brass')
    w.tag_atlas(hub, 'dynamic_brass')

    r_pan = 0.0168
    wire_angles = [pi * 0.50, pi * 1.12, -pi * 0.12]
    for wi, ang in enumerate(wire_angles):
        ax, ay, az = 0.0, 0.0, SUSP - 0.0042
        bx, by_p, bz = 0.0156 * cos(ang), 0.0156 * sin(ang), 0.0012
        mid = ((ax + bx) * 0.5, (ay + by_p) * 0.5, (az + bz) * 0.5)
        vec = ((bx - ax), (by_p - ay), (bz - az))
        length = sum(c * c for c in vec) ** 0.5
        from mathutils import Vector
        wire = w.cylinder(f'PanWire_{tag}_{wi}', mid, 0.00048, length, w.brass_bright, pan, sides=10)
        wire.rotation_euler = Vector(vec).to_track_quat('Z', 'Y').to_euler()
        lug = w.block(f'PanLug_{tag}_{wi}', (bx, by_p, 0.0012), (0.0024, 0.0024, 0.0020), w.brass, pan)
        w.tag_atlas(wire, 'dynamic_brass')
        w.tag_atlas(lug, 'dynamic_brass')

    # Revolved turned brass pan dish
    w.revolved_annulus(f'PanDish_{tag}', [
        (0.0003, -0.0012), (r_pan * 0.85, -0.0012), (r_pan, 0.0006), (r_pan, 0.0018),
        (r_pan - 0.0014, 0.0018), (r_pan - 0.0020, 0.0009), (0.0003, 0.0009),
    ], w.brass, pan, segs=40, atlas='dynamic_brass')

    # Open thin-walled optical glass beaker (`bakeAtlas = None`) + brass top collar + meniscus volume ring
    glass = w.revolved_annulus(f'DENSITY_Glass{tag}', make_beaker_glass_profile(), glass_mat, pan, segs=44, atlas=None)
    glass['bakeAtlas'] = None
    top_rim = w.revolved_annulus(f'BeakerRim_{tag}', [
        (0.0117, 0.0252), (0.0127, 0.0252), (0.0127, 0.0262), (0.0117, 0.0262),
    ], w.brass_bright, pan, segs=40, atlas='dynamic_brass')
    vol_ring = w.revolved_annulus(f'BeakerVolumeMark_{tag}', [
        (0.0123, 0.0200), (0.0129, 0.0200), (0.0129, 0.0209), (0.0123, 0.0209),
    ], w.brass, pan, segs=40, atlas='dynamic_brass')
    _ = top_rim, vol_ring

    # Equal-volume seawater core cylinder (`z = 0.0018 .. 0.0205`) -> `bakeAtlas = None`
    water = w.cylinder(f'DENSITY_Water{tag}', (0, 0, 0.0111), 0.0114, 0.0186, water_mat, pan, sides=40)
    water['bakeAtlas'] = None

    # 13 tidy 3D coordinates inside the equal-volume water region (`r <= 0.0072, z in 0.0046..0.0176`)
    coords = []
    tiers = [(0.0052, 4, 0.0), (0.0111, 5, 0.35), (0.0168, 4, 0.70)]
    for tz, n_tier, a0 in tiers:
        for ti in range(n_tier):
            a = a0 + ti * (2.0 * pi / n_tier)
            rr = 0.0058 if (n_tier == 4 or ti < 4) else 0.0
            coords.append((rr * cos(a), rr * sin(a), tz))

    token_count = 9 if side_idx == 0 else 13
    pref = 'L' if side_idx == 0 else 'R'
    for ki in range(token_count):
        tx, ty, tz = coords[ki]
        bm_t = bmesh.new()
        bmesh.ops.create_uvsphere(bm_t, u_segments=14, v_segments=10, radius=0.00145)
        me_t = bpy.data.meshes.new(f'TokenMesh_{pref}_{ki}')
        bm_t.to_mesh(me_t)
        bm_t.free()
        for poly in me_t.polygons:
            poly.use_smooth = True
        tok = bpy.data.objects.new(f'DENSITY_Token{pref}_{ki}', me_t)
        tok.location = (tx, ty, tz)
        w.scene.collection.objects.link(tok)
        w.part(tok, f'DENSITY_Token{pref}_{ki}', w.brass_bright, pan)
        w.tag_atlas(tok, 'dynamic_brass')

    # Right pan toggleable scientific condition hardware
    if side_idx == 1:
        cold = w.pivot('DENSITY_ColdProbe', (0, 0, 0), pan)
        clip = w.block('ColdProbeClip', (0.0124, -0.0020, 0.0258), (0.0038, 0.0032, 0.0022), w.brass, cold)
        stem = w.cylinder('ColdProbeStem', (0.0136, -0.0020, 0.0178), 0.00075, 0.022, w.brass_bright, cold, sides=14)
        bulb = w.cylinder('ColdProbeBulb', (0.0136, -0.0020, 0.0068), 0.0018, 0.0046, w.blued_steel, cold, sides=16)
        cool_ring = w.revolved_annulus('ColdBaseRing', [
            (0.0124, 0.0014), (0.0144, 0.0014), (0.0144, 0.0042), (0.0124, 0.0042),
        ], w.blued_steel, cold, segs=32, atlas='dynamic_brass')
        _ = cool_ring
        for o in (clip, stem, bulb):
            w.tag_atlas(o, 'dynamic_brass')

        salt = w.pivot('DENSITY_SaltIndicator', (0, 0, 0), pan)
        collar = w.cylinder('SaltDoseCollar', (0, 0, 0.0365), 0.0032, 0.0032, w.brass_bright, salt, sides=20)
        for sw in (-1, 1):
            wgt = w.cylinder(f'SaltWeight_{sw}', (sw * 0.0138, 0.0015, 0.0034), 0.0020, 0.0042, w.brass, salt, sides=16)
            w.tag_atlas(wgt, 'dynamic_brass')
        w.tag_atlas(collar, 'dynamic_brass')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Build 3 clickable porcelain keys & 4 riveted antique-brass plaques."""
    labels = ['相同条件', '只降低温度', '只增加盐度']
    xs = [-0.002, 0.030, 0.062]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0355, PLINTH_H + 0.0010), (0.013, 0.0095, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'DENSITY_Key_{i}', (kx, -0.0355, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0022, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0102, 0.0074, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pw = 0.026 if i == 0 else 0.029
        pl = w.antique_brass_plaque(
            text, (kx, -0.0456, 0.0076), pw, 0.0080,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'DENSITY_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '海水密度天平仪', (-0.045, -0.0456, 0.0078), 0.047, 0.0084,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='DENSITY_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('DensityInstrument')
    w.root.name = 'DensityInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    build_pillar_and_zero_scale(w)
    build_balance_beam(w)

    glass_mat = bpy.data.materials.new('Density beaker glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#e4f2f0'
    glass_mat['glassOpacity'] = 0.062

    water_mat = bpy.data.materials.new('Density seawater core')
    water_mat.use_nodes = True
    water_mat['museumFinish'] = 'enamel'

    build_pan_assembly(w, 0, glass_mat, water_mat)
    build_pan_assembly(w, 1, glass_mat, water_mat)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/density-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 768, 'ao': 'static'},
            'dynamic_brass': {'res': 1024, 'ao': 'local'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('DENSITY MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
