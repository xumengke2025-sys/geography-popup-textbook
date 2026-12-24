"""Build the 18th-century brass alluvial meander & oxbow cutoff flume (`river-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.75 left
(`河曲与牛轭湖`).
Features:
- Stepped antique walnut plinth (`168 x 94 x 13 mm`) with 18 mm curved-page sole
- Left cast-iron cradle, turned walnut crank (`RIVER_Crank`, `RIVER_Grip`),
  spur drive gear (`RIVER_Gear`) & tilted hydrological phase gauge (`RIVER_Dial` / `RIVER_DialPointer`)
- Front brass survey ruler rail with sliding vernier carriage (`RIVER_Cursor`)
- Brass-framed optical cutaway floodplain (`RIVER_Terrain`, `nature` Cycles-baked alluvium/soil)
  seeded at `phase = 0` from `textbook-river-model.ts` + `riverSculpture()`
- Continuous refractive river/oxbow water volume (`RIVER_WaterSurface`, `museumWater = True`)
- Hinged brass neck survey pin (`RIVER_NeckPin`) & isolated oxbow ring caliper (`RIVER_LakeRing`)
- Three clickable porcelain keys (`RIVER_Key_0..2`) & four riveted `STSONG.TTF` brass plaques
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

SPEC = json.loads((ROOT / 'src/assets/river-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
TRAY = SPEC['tray']
TRACK = SPEC['track']

TX0, TX1 = TRAY['xMin'], TRAY['xMax']
TZ_FL = TRAY['yFloor']
H_SCALE = TRAY['yScale']
# Blender Y is -glTF Z
TY_FRONT_BL = -TRAY['zMax']
TY_BACK_BL = -TRAY['zMin']
TY_C = 0.5 * (TY_FRONT_BL + TY_BACK_BL)

def sample_river_phase0_via_node():
    """Evaluate exact initial height grid from TS source (`textbook-river-model.ts` + `river.json`) via typescript+vm."""
    js = r"""
    const ts = require('./node_modules/typescript');
    const fs = require('fs');
    const vm = require('vm');
    const code = ts.transpileModule(
      fs.readFileSync('src/textbook-river-model.ts', 'utf8'),
      { compilerOptions: { module: 1, target: 9 } },
    ).outputText;
    const mod = { exports: {} };
    vm.runInNewContext(code, { exports: mod.exports, module: mod, Math, Float32Array, Uint8Array, Object, Array });
    const { evaluateRiverCutoff, sampleRiverBanks, RIVER_HEIGHT } = mod.exports;
    const raw = JSON.parse(fs.readFileSync('src/assets/field-instruments/river.json', 'utf8'));
    const nx = raw.columns, nz = raw.rows;
    const elevBytes = Buffer.from(raw.elevation, 'base64');
    const elev = new Int16Array(elevBytes.buffer, elevBytes.byteOffset, elevBytes.byteLength / 2);
    const st = evaluateRiverCutoff(0);
    const dist = new Float32Array((nx + 1) * (nz + 1));
    sampleRiverBanks(st, nx, nz, dist);
    const smooth = v => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
    const h = new Array((nx + 1) * (nz + 1));
    for (let i = 0; i < h.length; i++) {
      const ch = dist[i];
      h[i] = ch <= 1
        ? RIVER_HEIGHT.bed + (RIVER_HEIGHT.water - RIVER_HEIGHT.bed) * smooth((ch - 0.55) / 0.45)
        : RIVER_HEIGHT.water + (RIVER_HEIGHT.plateau + elev[i] / 100 - RIVER_HEIGHT.water) * smooth((ch - 1) / 0.63);
    }
    console.log(JSON.stringify({ nx, nz, h, water: RIVER_HEIGHT.water, plateau: RIVER_HEIGHT.plateau }));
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


def make_alluvium_material(w: AntiqueWorkshop):
    mat = w.surface('Floodplain alluvium soil', 'b8b290', 0.0, 0.86)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    diff = w._box_tex(tree, 'brown_mud_dry/brown_mud_dry_diff_2k.jpg', 26.0)
    norm = w._box_tex(tree, 'brown_mud_dry/brown_mud_dry_nor_gl_2k.jpg', 26.0, non_color=True)
    rough = w._box_tex(tree, 'brown_mud_dry/brown_mud_dry_rough_2k.jpg', 26.0, non_color=True)

    # Neutral light multiply so runtime vertexColors drive silt / grass / wet clay cleanly
    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.25
    tint.inputs[7].default_value = (*linear_rgb('ece8da'), 1.0)
    links.new(diff.outputs['Color'], tint.inputs[6])

    lift = nodes.new('ShaderNodeBrightContrast')
    lift.inputs['Bright'].default_value = 0.28
    lift.inputs['Contrast'].default_value = -0.18
    links.new(tint.outputs[2], lift.inputs['Color'])
    links.new(lift.outputs['Color'], bsdf.inputs['Base Color'])

    rmap = nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.64
    rmap.inputs['To Max'].default_value = 0.92
    links.new(rough.outputs['Color'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.36
    bump.inputs['Distance'].default_value = 0.00055
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_mechanism_and_dial(w: AntiqueWorkshop):
    """Left-side cast-iron cradle, geared hand-crank, front survey slider & gauge dial."""
    w.ornate_cast_bracket(
        'RiverDriveBracket', -0.056, TY_C, PLINTH_H, 0.026,
        span_x=0.024, depth_y=0.022, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )

    gx, gy, gz = -0.054, TY_C + 0.002, 0.034
    gear = w.gear('RIVER_Gear_mesh', module=0.00078, teeth=22, bore=0.0019, thickness=0.0032)
    gear_piv = w.pivot('RIVER_Gear', (gx, gy, gz), w.root)
    gear.parent = gear_piv
    gear.location = (0, 0, 0)
    gear.rotation_euler = (pi * 0.5, 0.0, 0.0)
    w.tag_tree(gear, 'dynamic_brass')
    axle = w.cylinder('RiverDriveAxle', (gx, gy, gz), 0.0017, 0.011, w.steel, w.root, axis='Y', sides=16)
    w.tag_atlas(axle, 'static_metal')

    cx, cy, cz = -0.072, TY_C, 0.029
    stanch = w.block('RiverCrankStanch', (-0.068, cy, 0.021), (0.0045, 0.009, 0.017), w.cast_iron, w.root)
    shaft = w.cylinder('RiverCrankShaft', (-0.062, cy, cz), 0.0015, 0.017, w.steel, w.root, axis='X', sides=16)
    pinion = w.gear('RiverPinion', module=0.00068, teeth=14, bore=0.0015, thickness=0.0028)
    pinion.location = (-0.056, cy - 0.005, cz)
    pinion.rotation_euler = (0.0, pi * 0.5, 0.0)
    w.tag_atlas(stanch, 'static_metal')
    w.tag_atlas(shaft, 'static_metal')
    w.tag_tree(pinion, 'static_metal')

    crank = w.pivot('RIVER_Crank', (cx, cy, cz), w.root)
    w.forged_crank_arm('RiverCrankArm', (0, 0, 0), (0, 0, -0.013), 0.0034, 0.0025, 0.0025, w.brass, crank, 'dynamic_brass')
    w.turned_gourd_handle('RIVER_Grip', (-0.001, 0, -0.013), (-0.017, 0, -0.013), 0.0037,
                          w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Front-left hydrological phase gauge dial (`RIVER_Dial` + `RIVER_DialPointer`)
    dx, dy_bl, dz = -0.056, -0.024, 0.024
    dial = w.pivot('RIVER_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0072
    w.revolved_annulus('RiverDialBezel', [
        (0.0003, -0.0019), (r_d * 1.12, -0.0019), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0017), (r_d * 0.93, 0.0017), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('RiverDialFace', (0, 0, 0.00048), r_d * 0.93, 0.00068, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('RiverDialPed', (0, -0.0082, -0.001), 0.0012, 0.0115, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'RiverTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.0009),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('RIVER_DialPointer', (0, 0, 0.00125), dial)
    w.block('RiverNeedle', (0, r_d * 0.28, 0.00012), (0.00048, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('RiverPin', (0, 0, 0.00018), r_d * 0.15, 0.00072, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')

    # Front brass evolution ruler & sliding vernier pointer (`RIVER_Cursor`)
    rx0, rx1 = TRACK['xMin'], TRACK['xMax']
    rcx = 0.5 * (rx0 + rx1)
    ry_bl = -TRACK['z']
    rz_bl = TRACK['y']
    rail_len = (rx1 - rx0) + 0.008
    ruler_bar = w.block('RiverTrackPlate', (rcx, ry_bl, rz_bl - 0.0015), (rail_len, 0.0052, 0.0016), w.ivory_enamel, w.root)
    rail_rod = w.cylinder('RiverTrackRod', (rcx, ry_bl - 0.0018, rz_bl), 0.00095, rail_len, w.brass_bright, w.root, axis='X', sides=14)
    w.tag_atlas(ruler_bar, 'static_metal')
    w.tag_atlas(rail_rod, 'static_metal')
    for ex in (rx0 - 0.003, rx1 + 0.003):
        foot = w.block(f'RiverRailFoot_{ex:.3f}', (ex, ry_bl - 0.0008, 0.5 * (PLINTH_H + rz_bl)),
                       (0.0028, 0.0058, rz_bl - PLINTH_H + 0.002), w.brass, w.root)
        w.tag_atlas(foot, 'static_metal')
    for ti in range(13):
        tx = rx0 + (rx1 - rx0) * (ti / 12.0)
        tick = w.block(f'RiverRuleTick_{ti}', (tx, ry_bl + 0.0006, rz_bl - 0.0005),
                       (0.00032, 0.0026 if ti % 4 == 0 else 0.0016, 0.00022), w.engraving, w.root)
        w.tag_atlas(tick, 'static_metal')

    cursor = w.pivot('RIVER_Cursor', (rx0, ry_bl - 0.0018, rz_bl), w.root)
    c_body = w.block('RiverCursorCarriage', (0, 0.0010, 0.0004), (0.0048, 0.0044, 0.0038), w.brass_bright, cursor)
    c_ptr = w.block('RiverCursorPtr', (0, 0.0032, 0.0024), (0.0011, 0.0032, 0.0012), w.ruby_enamel, cursor)
    w.knurled_thumbscrew('RiverCursorScrew', (0, -0.0026, 0.0004), axis='Y', radius=0.0022, thickness=0.0030, mat=w.brass, parent=cursor, atlas='dynamic_brass')
    w.tag_atlas(c_body, 'dynamic_brass')
    w.tag_atlas(c_ptr, 'dynamic_brass')


def build_flume_terrain_and_water(w: AntiqueWorkshop, grid, sand_mat):
    """Build brass cutaway basin, initial alluvial floodplain terrain, and continuous seawater sheet."""
    tw = TX1 - TX0
    water_z = TZ_FL + grid['water'] * H_SCALE
    td = TY_BACK_BL - TY_FRONT_BL
    tcx = 0.5 * (TX0 + TX1)
    tcy = 0.5 * (TY_FRONT_BL + TY_BACK_BL)

    # Walnut base rim & dark enamel basin surround
    bed_trim = w.block('RiverTrayBed', (tcx, tcy, TZ_FL - 0.0015), (tw + 0.006, td + 0.006, 0.0045), w.wood, w.root)
    w.tag_atlas(bed_trim, 'static_wood')
    for px in (TX0 - 0.0014, TX1 + 0.0014):
        for py in (TY_FRONT_BL - 0.0014, TY_BACK_BL + 0.0014):
            post = w.cylinder(f'RiverPost_{px:.3f}_{py:.3f}', (px, py, 0.0255), 0.0015, 0.0175, w.brass_bright, w.root, sides=14)
            fin = w.cylinder(f'RiverFin_{px:.3f}_{py:.3f}', (px, py, 0.0352), 0.0020, 0.0024, w.brass, w.root, sides=14)
            w.tag_atlas(post, 'static_metal')
            w.tag_atlas(fin, 'static_metal')
    for xs_tag, rx in [('L', TX0 - 0.0014), ('R', TX1 + 0.0014)]:
        r_top = w.block(f'RiverRimY_T_{xs_tag}', (rx, tcy, 0.0332), (0.0022, td + 0.0028, 0.0018), w.brass, w.root)
        r_bot = w.block(f'RiverRimY_B_{xs_tag}', (rx, tcy, TZ_FL + 0.0005), (0.0022, td + 0.0028, 0.0018), w.brass, w.root)
        w.tag_atlas(r_top, 'static_metal')
        w.tag_atlas(r_bot, 'static_metal')
    for ys_tag, ry in [('F', TY_FRONT_BL - 0.0014), ('B', TY_BACK_BL + 0.0014)]:
        r_bot = w.block(f'RiverRimX_B_{ys_tag}', (tcx, ry, TZ_FL + 0.0005), (tw + 0.0028, 0.0022, 0.0018), w.brass, w.root)
        w.tag_atlas(r_bot, 'static_metal')
    r_top_b = w.block('RiverRimX_T_B', (tcx, TY_BACK_BL + 0.0014, 0.0332), (tw + 0.0028, 0.0022, 0.0018), w.brass, w.root)
    w.tag_atlas(r_top_b, 'static_metal')

    # Optical front & side glass retaining strips for cut-bank stratigraphy & flume water ends
    glass_mat = bpy.data.materials.new('River flume glass')
    glass_mat.use_nodes = True
    glass_mat['museumFinish'] = 'glass'
    glass_mat['glassTint'] = '#dff1ef'
    glass_mat['glassOpacity'] = 0.045
    w.block('RIVER_GlassFront', (tcx, TY_FRONT_BL - 0.0012, 0.0252), (tw - 0.001, 0.0007, 0.0145), glass_mat, w.root)
    w.block('RIVER_GlassLeft', (TX0 - 0.0012, tcy, 0.0252), (0.0007, td - 0.001, 0.0145), glass_mat, w.root)
    w.block('RIVER_GlassRight', (TX1 + 0.0012, tcy, 0.0252), (0.0007, td - 0.001, 0.0145), glass_mat, w.root)

    # Alluvial Floodplain Mesh (`RIVER_Terrain`, `nx x nz` matching riverSculpture columns x rows)
    nx, nz = grid['nx'], grid['nz']
    heights = grid['h']
    bm = bmesh.new()
    top_v = [[None] * (nz + 1) for _ in range(nx + 1)]
    for j in range(nz + 1):
        # Model `v` runs from 0.045 (far/north) .. 0.955 (front/south) -> glTF z from zMin .. zMax
        # In Blender Y_bl = -z_gltf, so j=0 -> TY_BACK_BL, j=nz -> TY_FRONT_BL
        fy = j / nz
        y_bl = TY_BACK_BL - fy * td
        for i in range(nx + 1):
            fx = i / nx
            x_bl = TX0 + fx * tw
            idx = j * (nx + 1) + i
            z_bl = TZ_FL + heights[idx] * H_SCALE
            v = bm.verts.new((x_bl, y_bl, z_bl))
            top_v[i][j] = (v, heights[idx])

    for j in range(nz):
        for i in range(nx):
            f = bm.faces.new((
                top_v[i][j][0],
                top_v[i][j + 1][0],
                top_v[i + 1][j + 1][0],
                top_v[i + 1][j][0],
            ))
            f.smooth = True

    # Cutaway stratigraphic side bands around perimeter (`layers: 0.0, 0.34, 0.62, 1.0`)
    perim = (
        [(i, 0) for i in range(nx)]
        + [(nx, j) for j in range(nz)]
        + [(i, nz) for i in range(nx, 0, -1)]
        + [(0, j) for j in range(nz, 0, -1)]
    )
    band_ratios = (0.0, 0.34, 0.62)
    skirt_rings = []
    for ratio in band_ratios:
        ring = []
        for (i, j) in perim:
            tv, hv = top_v[i][j]
            ring.append(bm.verts.new((tv.co.x, tv.co.y, TZ_FL + hv * H_SCALE * ratio)))
        skirt_rings.append(ring)
    skirt_rings.append([top_v[i][j][0] for (i, j) in perim])

    m = len(perim)
    for b_idx in range(3):
        r0 = skirt_rings[b_idx]
        r1 = skirt_rings[b_idx + 1]
        for k in range(m):
            kn = (k + 1) % m
            bm.faces.new((r0[k], r1[k], r1[kn], r0[kn]))

    # Bottom flat cap
    bm.faces.new(list(reversed(skirt_rings[0])))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_land = bpy.data.meshes.new('RIVER_TerrainMesh')
    bm.to_mesh(me_land)
    bm.free()
    me_land.update()

    land = bpy.data.objects.new('RIVER_Terrain', me_land)
    w.scene.collection.objects.link(land)
    w.part(land, 'RIVER_Terrain', sand_mat, w.root)
    w.tag_atlas(land, 'nature')

    # Continuous refractive water volume recessed smoothly inside channel cutaway (`RIVER_WaterSurface`, `museumWater = True`)
    bm_w = bmesh.new()
    wnx, wny = 36, 20
    wt = [[None] * (wny + 1) for _ in range(wnx + 1)]
    wb = [[None] * (wny + 1) for _ in range(wnx + 1)]
    water_bot_z = TZ_FL + 0.0004
    inset = 0.0009
    for ix in range(wnx + 1):
        xw = (TX0 + inset) + (ix / wnx) * (tw - inset * 2.0)
        for iy in range(wny + 1):
            yw = (TY_FRONT_BL + inset) + (iy / wny) * (td - inset * 2.0)
            wt[ix][iy] = bm_w.verts.new((xw, yw, water_z))
            wb[ix][iy] = bm_w.verts.new((xw, yw, water_bot_z))
    for ix in range(wnx):
        for iy in range(wny):
            f_w = bm_w.faces.new((wt[ix][iy], wt[ix + 1][iy], wt[ix + 1][iy + 1], wt[ix][iy + 1]))
            f_w.smooth = True
            bm_w.faces.new((wb[ix][iy], wb[ix][iy + 1], wb[ix + 1][iy + 1], wb[ix + 1][iy]))
    for ix in range(wnx):
        bm_w.faces.new((wt[ix][0], wb[ix][0], wb[ix + 1][0], wt[ix + 1][0]))
        bm_w.faces.new((wt[ix][wny], wt[ix + 1][wny], wb[ix + 1][wny], wb[ix][wny]))
    for iy in range(wny):
        bm_w.faces.new((wt[0][iy], wt[0][iy + 1], wb[0][iy + 1], wb[0][iy]))
        bm_w.faces.new((wt[wnx][iy], wb[wnx][iy], wb[wnx][iy + 1], wt[wnx][iy + 1]))
    bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
    me_w = bpy.data.meshes.new('RIVER_WaterMesh')
    bm_w.to_mesh(me_w)
    bm_w.free()
    wat_mat = bpy.data.materials.new('River channel water')
    wat_obj = bpy.data.objects.new('RIVER_WaterSurface', me_w)
    w.scene.collection.objects.link(wat_obj)
    w.part(wat_obj, 'RIVER_WaterSurface', wat_mat, w.root)
    wat_obj['museumWater'] = True
    wat_obj['waterDepthMetres'] = 0.018
    wat_obj['bakeAtlas'] = None

    # Hinged overhead brass neck survey pin (`RIVER_NeckPin`) above u=0.5, v=0.817
    neck_fx = (0.5 - 0.012) / 0.976
    neck_fy = (0.817 - 0.045) / 0.91
    neck_x = TX0 + neck_fx * tw
    neck_y_bl = TY_BACK_BL - neck_fy * td

    arm_post = w.cylinder('RiverSurveyPost', (TX0 + 0.5 * tw, TY_BACK_BL + 0.0018, 0.0365), 0.0012, 0.015, w.brass, w.root, sides=14)
    w.tag_atlas(arm_post, 'static_metal')
    pin = w.pivot('RIVER_NeckPin', (neck_x, neck_y_bl, 0.0345), w.root)
    pin['aboveWaterFitting'] = True
    p_head = w.cylinder('RiverPinHead', (0, 0, 0.0032), 0.0020, 0.0018, w.brass_bright, pin, sides=16)
    p_bob = w.cylinder('RiverPinBob', (0, 0, 0.0), 0.0011, 0.0046, w.ruby_enamel, pin, sides=14)
    w.tag_atlas(p_head, 'dynamic_brass')
    w.tag_atlas(p_bob, 'dynamic_brass')

    # Oxbow isolated caliper ring (`RIVER_LakeRing`) centered at u=0.5, v=0.36
    lake_fy = (0.36 - 0.045) / 0.91
    lake_y_bl = TY_BACK_BL - lake_fy * td
    lring = w.pivot('RIVER_LakeRing', (TX0 + 0.5 * tw, lake_y_bl, TZ_FL + grid['plateau'] * H_SCALE + 0.0048), w.root)
    lring['aboveWaterFitting'] = True
    w.revolved_annulus('RiverLakeCaliper', [
        (0.0115, -0.0005), (0.0132, -0.0005), (0.0132, 0.0005), (0.0115, 0.0005),
    ], w.brass_bright, lring, segs=36, atlas='dynamic_brass')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Three clickable porcelain keys & 4 riveted serif brass plaques (`STSONG.TTF`)."""
    labels = ['河曲', '洪水冲颈', '牛轭湖']
    xs = [-0.012, 0.023, 0.060]
    pwidths = [0.022, 0.030, 0.024]

    for i, (text, kx, pw) in enumerate(zip(labels, xs, pwidths)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0385, PLINTH_H + 0.0010), (0.012, 0.0090, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'RIVER_Key_{i}', (kx, -0.0385, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0020, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0096, 0.0072, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0468, 0.0076), pw, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'RIVER_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '河曲演化仪', (-0.056, -0.0468, 0.0078), 0.042, 0.0082,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='RIVER_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('RiverInstrument')
    w.root.name = 'RiverInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    grid = sample_river_phase0_via_node()
    sand_mat = make_alluvium_material(w)

    build_mechanism_and_dial(w)
    build_flume_terrain_and_water(w, grid, sand_mat)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/river-instrument.glb'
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
    print('RIVER MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
