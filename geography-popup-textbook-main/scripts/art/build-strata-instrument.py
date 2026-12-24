"""Build the 18th-century brass biostratigraphic strata & fossil comparator (`strata-instrument.glb`).

Authored in real metres inside `AntiqueWorkshop` for PDF p.20 right
(`地层与化石对比`, Fig. 1.23).
Features:
- Stepped antique walnut plinth (`168 x 94 x 13 mm`) with 18 mm curved-page sole
- Six independent local-AO stone bed prisms (`STRATA_Layer_0..5`) with genuine
  sculpted irregular bedding planes, positive embossed fossil reliefs (`trilobite`,
  `shell`, `ammonite`, `cone`), raised ivory calcite ribs, cast-enamel side clamp
  jaws, and locality stems (`A`, `B`)
- Twin steel vertical guide columns, right-side brass elevation leadscrew with
  sliding brass handle carriage (`STRATA_Handle`), right cast-iron pedestal +
  turned walnut crank (`STRATA_Crank`, `STRATA_Grip`) + spur gear (`STRATA_Gear`),
  & front-left separation gauge dial (`STRATA_Dial`, `STRATA_DialPointer`)
- Two clickable porcelain keys (`STRATA_Key_0..1`) & 3 riveted `STSONG.TTF` plaques
"""
import json
import math
import subprocess
import sys
from math import cos, exp, floor, hypot, pi, sin
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fieldbook_workshop import AntiqueWorkshop, ROOT, linear_rgb  # noqa: E402

SPEC = json.loads((ROOT / 'src/assets/strata-instrument.json').read_text('utf-8'))
FP = SPEC['footprint']
PLINTH_H = SPEC['plinthHeight']
MOD = SPEC['model']

OX, OZ_GLTF = MOD['originX'], MOD['originZ']
SX, SY, SZ = MOD['scaleX'], MOD['scaleY'], MOD['scaleZ']
Y_BASE = MOD['yBase']


def to_bl(xm: float, ym: float, zm: float = 0.0):
    x_bl = OX + (xm - 51.0) * SX
    z_gltf = OZ_GLTF + zm * SZ
    z_bl = Y_BASE + ym * SY
    return (x_bl, -z_gltf, z_bl)


def load_strata_defs_via_node():
    """Extract STRATA_LAYERS and STRATA_FOSSIL_INK verbatim from src/textbook-strata-model.ts."""
    js = r"""
    const ts = require('./node_modules/typescript');
    const fs = require('fs');
    const vm = require('vm');
    const code = ts.transpileModule(
      fs.readFileSync('src/textbook-strata-model.ts', 'utf8'),
      { compilerOptions: { module: 1, target: 9 } },
    ).outputText;
    const mod = { exports: {} };
    vm.runInNewContext(code, { exports: mod.exports, module: mod, Math, Array, Object, Set, Map, String, require: () => ({}) });
    console.log(JSON.stringify({ layers: mod.exports.STRATA_LAYERS, ink: mod.exports.STRATA_FOSSIL_INK }));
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


def _blend(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _ease(v: float) -> float:
    t = max(0.0, min(1.0, v))
    return t * t * (3.0 - 2.0 * t)


def _stone_noise(x: float, y: float, seed: int = 0) -> float:
    def h(ia: int, ib: int) -> float:
        n = sin(ia * 127.1 + ib * 311.7 + seed * 53.73) * 43758.5453
        return n - floor(n)

    a, b = floor(x), floor(y)
    u, v = _ease(x - a), _ease(y - b)
    return _blend(_blend(h(a, b), h(a + 1, b), u), _blend(h(a, b + 1), h(a + 1, b + 1), u), v)


def cut_depth(x: float, y: float) -> float:
    return 0.51 * (_stone_noise(x * 0.18, y * 0.22, 3) - 0.5) + 0.19 * (_stone_noise(x * 0.81, y * 0.77, 1) - 0.5)


def contact_offset(x: float, z: float, level: int, column: int) -> float:
    if level == 0:
        return 0.0
    weather = _stone_noise(x * 0.12 + column, z * 0.17, level) - 0.5
    return (
        0.66 * sin(x * 0.16 + z * 0.063 + column * 2.7)
        + weather * (2.85 if level == 3 else 0.88)
        + 0.27 * (_stone_noise(x * 0.64, z * 0.53, 31) - 0.5)
    )


def dist_to_path(x: float, y: float, path) -> float:
    best = 1e9
    for i in range(1, len(path)):
        a, b = path[i - 1], path[i]
        dx, dy = b[0] - a[0], b[1] - a[1]
        denom = dx * dx + dy * dy
        t = max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / denom)) if denom else 0.0
        best = min(best, hypot(x - a[0] - t * dx, y - a[1] - t * dy))
    return best


def make_rock_material(w: AntiqueWorkshop, name: str, hex_col: str, rough_base: float = 0.86):
    mat = w.surface(name, hex_col, 0.0, rough_base)
    mat['museumFinish'] = 'soil'
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']

    tex_set = 'excavated_soil_wall'
    diff = w._box_tex(tree, f'{tex_set}/{tex_set}_diff_2k.jpg', 32.0)
    norm = w._box_tex(tree, f'{tex_set}/{tex_set}_nor_gl_2k.jpg', 32.0, non_color=True)
    rough = w._box_tex(tree, f'{tex_set}/{tex_set}_rough_2k.jpg', 32.0, non_color=True)

    tint = nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 0.78
    tint.inputs[7].default_value = (*linear_rgb(hex_col), 1.0)
    links.new(diff.outputs['Color'], tint.inputs[6])

    lift = nodes.new('ShaderNodeBrightContrast')
    lift.inputs['Bright'].default_value = 0.22
    lift.inputs['Contrast'].default_value = -0.15
    links.new(tint.outputs[2], lift.inputs['Color'])
    links.new(lift.outputs['Color'], bsdf.inputs['Base Color'])

    rmap = nodes.new('ShaderNodeMapRange')
    rmap.inputs['To Min'].default_value = 0.65
    rmap.inputs['To Max'].default_value = 0.94
    links.new(rough.outputs['Color'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.34
    bump.inputs['Distance'].default_value = 0.00045
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(norm.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Red'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def build_fossil_bed_mesh(name: str, layer_def):
    col = 0 if layer_def['column'] == 'A' else 1
    lvl = layer_def['level']
    prof = layer_def['profile']

    def sample_pt(u: float, t: float, w_depth: float):
        left = _blend(prof[0][0], prof[3][0], t)
        right = _blend(prof[1][0], prof[2][0], t)
        y = (lvl + t) * 12.0
        nominal = _blend(left, right, u)
        trim = (
            (1.0 - _ease(u / 0.16)) * (1.36 * _stone_noise(y * 0.35, w_depth * 5.0, 7 + col) + 0.55 * _stone_noise(y * 0.87, w_depth * 11.0, 12))
            - (1.0 - _ease((1.0 - u) / 0.16)) * (1.92 * _stone_noise(y * 0.31, w_depth * 7.0, 14 + col) + 0.65 * _stone_noise(y * 1.05, w_depth * 14.0, 21))
        )
        x = nominal + trim + w_depth * (0.48 * sin(y * 0.49 + u * 2.5) + 0.7 * (_stone_noise(nominal * 0.37, y * 0.35, 4) - 0.5))
        thickness = 16.0 + 2.8 * _stone_noise(nominal * 0.18, y * 0.27, col) + 1.2 * sin(x * 0.17 + y * 0.16)
        z = _blend(cut_depth(x, y), -thickness, w_depth)
        h = y + _blend(contact_offset(x, z, lvl, col), contact_offset(x, z, lvl + 1, col), t)
        depth = _blend(cut_depth(x, h), -thickness, w_depth)
        return to_bl(x, h, depth)

    bm = bmesh.new()
    verts_cache = {}

    def add_face_grid(nu: int, nv: int, coord_fn, reverse: bool):
        grid = [[None] * (nv + 1) for _ in range(nu + 1)]
        for j in range(nv + 1):
            for i in range(nu + 1):
                u, t, wd = coord_fn(i / nu, j / nv)
                key = (round(u, 4), round(t, 4), round(wd, 4))
                v = verts_cache.get(key)
                if v is None:
                    v = bm.verts.new(sample_pt(u, t, wd))
                    verts_cache[key] = v
                grid[i][j] = v
        for j in range(nv):
            for i in range(nu):
                a, b_v, c, d = grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]
                quad = (a, c, d) if False else None
                del quad
                pts = (a, d, c, b_v) if reverse else (a, b_v, c, d)
                try:
                    f = bm.faces.new(pts)
                    f.smooth = True
                except ValueError:
                    pass

    add_face_grid(30, 12, lambda u, t: (u, t, 0.0), False)
    add_face_grid(30, 12, lambda u, t: (u, t, 1.0), True)
    add_face_grid(30, 10, lambda u, w_d: (u, 0.0, w_d), True)
    add_face_grid(30, 10, lambda u, w_d: (u, 1.0, w_d), False)
    add_face_grid(10, 12, lambda w_d, t: (0.0, t, w_d), True)
    add_face_grid(10, 12, lambda w_d, t: (1.0, t, w_d), False)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + 'Mesh')
    bm.to_mesh(me)
    bm.free()
    me.update()
    return me


def build_fossil_relief_and_ribs(w: AntiqueWorkshop, parent_piv, layer_def, ink_map, mat_shell, mat_ribs):
    """Create sculpted 3D positive fossil relief and raised calcite ribs flush on the rock face."""
    lvl = layer_def['level']
    y_rest_base = 0.0
    for f_idx, f_def in enumerate(layer_def['fossils']):
        ink = ink_map[f_def['kind']]
        outline = list(ink['outline'])
        if hypot(outline[-1][0] - outline[0][0], outline[-1][1] - outline[0][1]) < 1e-5:
            outline.pop()
        closed = outline + [outline[0]]

        def xy_fn(u: float, v: float):
            return (f_def['x'] + u * f_def['width'] * 0.5, f_def['y'] + v * f_def['height'] * 0.5)

        def ridge_fn(u: float, v: float):
            d = dist_to_path(u, v, closed)
            edge = _ease(d / 0.38)
            shell_h = edge * (0.52 + 0.12 * sin(u * 2.1 + v * 0.68)) + 0.25 * _ease(d / 0.13)
            vein = min(dist_to_path(u, v, r) for r in ink['ribs'])
            return 0.15 + shell_h + 0.36 * exp(-(vein * vein) / 0.0065) * _ease(d / 0.11)

        poly2d = [Vector((p[0], p[1])) for p in outline]
        tris = tessellate_polygon([poly2d])

        bm = bmesh.new()
        v_front = {}
        v_back = {}

        def get_vert(q, back: bool):
            key = (round(q[0], 5), round(q[1], 5))
            cache = v_back if back else v_front
            v = cache.get(key)
            if v is not None:
                return v
            xm, ym = xy_fn(q[0], q[1])
            dz = -0.35 if back else ridge_fn(q[0], q[1])
            v = bm.verts.new(to_bl(xm, ym - y_rest_base, cut_depth(xm, ym) + dz))
            cache[key] = v
            return v

        def subdiv(a, b_p, c, depth: int, back: bool):
            if depth == 0:
                tri_v = (get_vert(a, back), get_vert(b_p, back), get_vert(c, back))
                if back:
                    tri_v = (tri_v[0], tri_v[2], tri_v[1])
                try:
                    f = bm.faces.new(tri_v)
                    f.smooth = True
                except ValueError:
                    pass
                return
            ab = ((a[0] + b_p[0]) * 0.5, (a[1] + b_p[1]) * 0.5)
            bc = ((b_p[0] + c[0]) * 0.5, (b_p[1] + c[1]) * 0.5)
            ca = ((c[0] + a[0]) * 0.5, (c[1] + a[1]) * 0.5)
            subdiv(a, ab, ca, depth - 1, back)
            subdiv(ab, b_p, bc, depth - 1, back)
            subdiv(ca, bc, c, depth - 1, back)
            subdiv(ab, bc, ca, depth - 1, back)

        for ia, ib, ic in tris:
            subdiv(outline[ia], outline[ib], outline[ic], 2, False)
            subdiv(outline[ia], outline[ib], outline[ic], 2, True)

        for i in range(len(outline)):
            a_p = outline[i]
            b_p = outline[(i + 1) % len(outline)]
            for s_i in range(4):
                t0, t1 = s_i / 4.0, (s_i + 1) / 4.0
                p0 = (_blend(a_p[0], b_p[0], t0), _blend(a_p[1], b_p[1], t0))
                p1 = (_blend(a_p[0], b_p[0], t1), _blend(a_p[1], b_p[1], t1))
                try:
                    bm.faces.new((get_vert(p0, False), get_vert(p0, True), get_vert(p1, True), get_vert(p1, False)))
                except ValueError:
                    pass

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me_sh = bpy.data.meshes.new(f'STRATA_Shell_{lvl}_{f_idx}')
        bm.to_mesh(me_sh)
        bm.free()
        sh_obj = bpy.data.objects.new(f'STRATA_Fossil_{lvl}_{f_idx}', me_sh)
        w.scene.collection.objects.link(sh_obj)
        w.part(sh_obj, f'STRATA_Fossil_{lvl}_{f_idx}', mat_shell, parent_piv)
        w.tag_atlas(sh_obj, 'nature')

        # Calcite rib ridges built as clean 3D tubes along ink ribs
        for r_idx, rib in enumerate(ink['ribs']):
            pts_bl = []
            for ri in range(1, len(rib)):
                pa, pb = rib[ri - 1], rib[ri]
                segs = max(2, int(math.ceil(hypot(pb[0] - pa[0], pb[1] - pa[1]) * 10)))
                for sj in range(segs):
                    tt = sj / segs
                    uu, vv = _blend(pa[0], pb[0], tt), _blend(pa[1], pb[1], tt)
                    xm, ym = xy_fn(uu, vv)
                    pts_bl.append(to_bl(xm, ym, cut_depth(xm, ym) + ridge_fn(uu, vv) + 0.08))
            xm, ym = xy_fn(rib[-1][0], rib[-1][1])
            pts_bl.append(to_bl(xm, ym, cut_depth(xm, ym) + ridge_fn(rib[-1][0], rib[-1][1]) + 0.08))
            if len(pts_bl) >= 2:
                crv_data = bpy.data.curves.new(f'RibCrv_{lvl}_{f_idx}_{r_idx}', 'CURVE')
                crv_data.dimensions = '3D'
                sp = crv_data.splines.new('POLY')
                sp.points.add(len(pts_bl) - 1)
                for pi_v, pt in enumerate(pts_bl):
                    sp.points[pi_v].co = (pt[0], pt[1], pt[2], 1.0)
                crv_data.bevel_depth = 0.00018
                crv_data.bevel_resolution = 1
                crv_obj = bpy.data.objects.new(f'STRATA_Rib_{lvl}_{f_idx}_{r_idx}', crv_data)
                w.scene.collection.objects.link(crv_obj)
                bpy.context.view_layer.objects.active = crv_obj
                crv_obj.select_set(True)
                bpy.ops.object.convert(target='MESH')
                rib_mesh_obj = bpy.context.active_object
                rib_mesh_obj.select_set(False)
                w.part(rib_mesh_obj, f'STRATA_Rib_{lvl}_{f_idx}_{r_idx}', mat_ribs, parent_piv)
                w.tag_atlas(rib_mesh_obj, 'nature')


def build_layers(w: AntiqueWorkshop, data):
    """Build 6 independent movable specimen layer pivots `STRATA_Layer_0..5`."""
    rock_mats = {
        '#c8af80': make_rock_material(w, 'Buff sandstone', 'c8af80'),
        '#b9bcb1': make_rock_material(w, 'Pale limestone', 'b9bcb1'),
        '#d8b292': make_rock_material(w, 'Warm siltstone', 'd8b292'),
        '#b1a5a1': make_rock_material(w, 'Violet shale', 'b1a5a1'),
    }
    mat_shell_warm = make_rock_material(w, 'Fossil cast warm', 'b28860', 0.72)
    mat_shell_cone = make_rock_material(w, 'Fossil cast cone', '947b5c', 0.72)
    mat_ribs = w.surface('Calcite ribs', 'dfc9a6', 0.02, 0.58)
    enamel_clamp = w.surface('Clamp enamel green', '304538', 0.08, 0.35)

    for idx, l_def in enumerate(data['layers']):
        # Pivot at world origin -> GLTF local shifts equal raw delta(offsetY, offsetZ) directly!
        piv = w.pivot(f'STRATA_Layer_{idx}', (0, 0, 0), w.root)
        me_rock = build_fossil_bed_mesh(f'STRATA_Bed_{idx}', l_def)
        rock_obj = bpy.data.objects.new(f'STRATA_Rock_{idx}', me_rock)
        w.scene.collection.objects.link(rock_obj)
        w.part(rock_obj, f'STRATA_Rock_{idx}', rock_mats[l_def['color']], piv)
        w.tag_atlas(rock_obj, 'nature')

        sh_mat = mat_shell_cone if l_def['correlation'] == 'cone' else mat_shell_warm
        build_fossil_relief_and_ribs(w, piv, l_def, data['ink'], sh_mat, mat_ribs)

        # Sliding steel/brass clamp jaw & lower fork rails attached cleanly to outer stone flank
        is_a = l_def['column'] == 'A'
        lvl = l_def['level']
        y_m = lvl * 12.0 + 1.0
        edge_xm = 8.0 if is_a else 94.0
        post_xm = 4.0 if is_a else 98.0
        arm_span = to_bl(edge_xm, y_m, -3.5)
        post_pt = to_bl(post_xm, y_m, -4.0)
        sleeve = w.cylinder(f'LayerSleeve_{idx}', post_pt, 0.0014, 0.0036, w.brass_bright, piv, sides=14)
        arm_cx = 0.5 * (arm_span[0] + post_pt[0])
        arm = w.block(f'LayerArm_{idx}', (arm_cx, post_pt[1], post_pt[2]), (abs(arm_span[0] - post_pt[0]) + 0.0018, 0.0016, 0.0014), w.steel, piv)
        jaw_x = arm_span[0] + (-0.0008 if is_a else +0.0008)
        jaw_mid_bl = to_bl(edge_xm, y_m, -7.2)
        jaw = w.block(f'LayerJaw_{idx}', (jaw_x, jaw_mid_bl[1], jaw_mid_bl[2]), (0.0016, 0.011, 0.0024), enamel_clamp, piv)
        fork_in_x = arm_span[0] + (0.0030 if is_a else -0.0030)
        fork_bot_z = Y_BASE + lvl * 12.0 * SY - 0.0004
        for z_fk in (-11.0, -3.5):
            fk_bl = to_bl(edge_xm, lvl * 12.0, z_fk)
            fk = w.block(f'LayerFork_{idx}_{abs(int(z_fk))}', (fork_in_x, fk_bl[1], fork_bot_z), (0.0072, 0.0015, 0.0008), w.steel, piv)
            w.tag_atlas(fk, 'dynamic_brass')
        for obj in (sleeve, arm, jaw):
            w.tag_atlas(obj, 'dynamic_brass')

        # Mount Locality brass medallions ('A' on A-upper idx 2, 'B' on B-upper idx 5)
        if idx in (2, 5):
            col_char = 'A' if idx == 2 else 'B'
            stem_xm = 21.0 if idx == 2 else 81.0
            st_bot = to_bl(stem_xm, 35.4, -3.0)
            st_top = to_bl(stem_xm, 40.8, -3.0)
            stem = w.cylinder(f'LocalityStem_{col_char}', (st_bot[0], st_bot[1], 0.5 * (st_bot[2] + st_top[2])), 0.0008, st_top[2] - st_bot[2], w.brass, piv, sides=12)
            w.tag_atlas(stem, 'dynamic_brass')
            pl_col = w.antique_brass_plaque(
                col_char, (st_top[0], st_top[1] - 0.0004, st_top[2] + 0.0030), 0.0082, 0.0082,
                font_path=w.FONT_SERIF_CN, parent=piv, atlas='dynamic_brass',
                node_name=f'STRATA_ColPlate_{col_char}',
            )
            pl_col.rotation_euler = (pi * 0.5, 0.0, 0.0)


def build_frame_crank_and_dial(w: AntiqueWorkshop):
    """Build steel guide columns, right-side crank & leadscrew handle, and front-left dial."""
    enamel_foot = w.surface('Frame foot enamel', '2e4338', 0.08, 0.35)
    for xm, pad_xm, tag in [(4.0, 6.5, 'L'), (98.0, 95.5, 'R')]:
        f_pt = to_bl(pad_xm, -0.8, -7.0)
        foot = w.block(f'GuideFoot_{tag}', (f_pt[0], f_pt[1], PLINTH_H + 0.0022), (0.014, 0.015, 0.0042), enamel_foot, w.root)
        p_bot = to_bl(xm, 0.0, -4.0)
        p_top = to_bl(xm, 56.5, -4.0)
        post = w.cylinder(f'VerticalGuide_{tag}', (p_bot[0], p_bot[1], 0.5 * (PLINTH_H + p_top[2])), 0.0010, p_top[2] - PLINTH_H, w.steel, w.root, sides=14)
        base_b = w.cylinder(f'GuideBearing_{tag}', (p_bot[0], p_bot[1], PLINTH_H + 0.0048), 0.0020, 0.0024, w.brass, w.root, sides=14)
        cap_b = w.cylinder(f'GuideFinial_{tag}', (p_top[0], p_top[1], p_top[2] + 0.0012), 0.0018, 0.0026, w.brass_bright, w.root, sides=14)
        for o in (foot, post, base_b, cap_b):
            w.tag_atlas(o, 'static_metal')

    # Right-side vertical leadscrew rail (`x = +0.062`) & sliding knob (`STRATA_Handle`)
    lx, ly_bl = 0.062, -0.008
    z_lo, z_hi = SPEC['leadscrewYMin'] - 0.003, SPEC['leadscrewYMax'] + 0.004
    lfoot = w.block('LeadscrewFoot', (lx - 0.003, ly_bl, PLINTH_H + 0.0025), (0.012, 0.011, 0.0048), enamel_foot, w.root)
    lrod = w.cylinder('LeadscrewRod', (lx, ly_bl, 0.5 * (PLINTH_H + z_hi)), 0.00095, z_hi - PLINTH_H, w.steel, w.root, sides=14)
    lcap = w.cylinder('LeadscrewCap', (lx, ly_bl, z_hi + 0.0014), 0.0019, 0.0028, w.brass_bright, w.root, sides=14)
    for o in (lfoot, lrod, lcap):
        w.tag_atlas(o, 'static_metal')

    handle = w.pivot('STRATA_Handle', (lx, ly_bl, SPEC['leadscrewYMin']), w.root)
    h_slv = w.cylinder('HandleSleeve', (0, 0, 0), 0.0020, 0.0042, w.brass, handle, sides=16)
    h_stem = w.cylinder('HandleStem', (0.0035, 0, 0), 0.0010, 0.0056, w.brass_bright, handle, axis='X', sides=14)
    w.turned_gourd_handle('HandleKnob', (0.0062, 0, 0), (0.0128, 0, 0), 0.0026, w.wood, w.brass_bright, handle, 'dynamic_brass')
    w.tag_atlas(h_slv, 'dynamic_brass')
    w.tag_atlas(h_stem, 'dynamic_brass')

    # Right-side cast-iron cradle + bevel gear + turned walnut hand crank (`STRATA_Crank`)
    w.ornate_cast_bracket(
        'StrataDriveBracket', 0.064, 0.014, PLINTH_H, 0.025,
        span_x=0.018, depth_y=0.018, mat=w.cast_iron, parent=w.root, atlas='static_metal',
    )
    gx, gy, gz = 0.062, 0.016, 0.032
    gear = w.gear('STRATA_Gear_mesh', module=0.00072, teeth=20, bore=0.0018, thickness=0.0028)
    gear_piv = w.pivot('STRATA_Gear', (gx, gy, gz), w.root)
    gear.parent = gear_piv
    gear.location = (0, 0, 0)
    gear.rotation_euler = (pi * 0.5, 0.0, 0.0)
    w.tag_tree(gear, 'dynamic_brass')

    cx, cy, cz = 0.075, 0.014, 0.028
    cr_shaft = w.cylinder('StrataCrankShaft', (0.068, cy, cz), 0.0015, 0.015, w.steel, w.root, axis='X', sides=14)
    w.tag_atlas(cr_shaft, 'static_metal')
    crank = w.pivot('STRATA_Crank', (cx, cy, cz), w.root)
    w.forged_crank_arm('StrataCrankArm', (0, 0, 0), (0, 0, -0.0125), 0.0032, 0.0024, 0.0024, w.brass, crank, 'dynamic_brass')
    w.turned_gourd_handle('STRATA_Grip', (0.001, 0, -0.0125), (0.015, 0, -0.0125), 0.0034, w.wood, w.brass_bright, crank, 'dynamic_brass')

    # Front-left stratigraphic separation dial (`STRATA_Dial`, `STRATA_DialPointer`)
    dx, dy_bl, dz = -0.060, -0.024, 0.024
    dial = w.pivot('STRATA_Dial', (dx, dy_bl, dz), w.root)
    dial.rotation_euler = (pi * 0.43, 0.0, 0.0)
    r_d = 0.0070
    w.revolved_annulus('StrataDialBezel', [
        (0.0003, -0.0018), (r_d * 1.12, -0.0018), (r_d * 1.14, 0.0012),
        (r_d * 1.04, 0.0017), (r_d * 0.93, 0.0017), (r_d * 0.93, 0.0004), (0.0003, 0.0004),
    ], w.brass, dial, segs=32, atlas='static_metal')
    face = w.cylinder('StrataDialFace', (0, 0, 0.00048), r_d * 0.93, 0.00068, w.ivory_enamel, dial, sides=32)
    ped = w.cylinder('StrataDialPed', (0, -0.0080, -0.001), 0.0012, 0.0110, w.brass, dial, axis='Y', sides=16)
    w.tag_atlas(face, 'static_metal')
    w.tag_atlas(ped, 'static_metal')
    for ti in range(9):
        a = -0.68 * pi + ti * (1.36 * pi / 8.0)
        tk = w.block(f'StrataTick_{ti}', (r_d * 0.72 * sin(a), r_d * 0.72 * cos(a), 0.0009),
                     (0.00028, r_d * 0.22, 0.00018), w.engraving, dial)
        tk.rotation_euler = (0.0, 0.0, -a)
        w.tag_atlas(tk, 'static_metal')
    ptr = w.pivot('STRATA_DialPointer', (0, 0, 0.00125), dial)
    w.block('StrataNeedle', (0, r_d * 0.28, 0.00012), (0.00046, r_d * 0.72, 0.00022), w.blued_steel, ptr)
    w.cylinder('StrataPin', (0, 0, 0.00018), r_d * 0.15, 0.00072, w.brass_bright, ptr, sides=16)
    w.tag_tree(ptr, 'dynamic_brass')


def build_keys_and_plaques(w: AntiqueWorkshop):
    """Two clickable porcelain keys & 3 riveted serif brass plaques (`STSONG.TTF`)."""
    labels = ['同时代地层', '分层查看']
    xs = [-0.002, 0.044]
    for i, (text, kx) in enumerate(zip(labels, xs)):
        col = w.block(f'KeyEscutcheon_{i}', (kx, -0.0365, PLINTH_H + 0.0010), (0.0135, 0.0092, 0.0020), w.brass, w.root)
        w.tag_atlas(col, 'static_metal')

        kpiv = w.pivot(f'STRATA_Key_{i}', (kx, -0.0365, PLINTH_H + 0.0034), w.root)
        stem = w.cylinder(f'KeyStem_{i}', (0, 0, -0.0012), 0.0021, 0.0028, w.brass_bright, kpiv, sides=16)
        cap = w.block(f'KeyCap_{i}', (0, 0, 0.0), (0.0108, 0.0074, 0.0024), w.ivory_enamel, kpiv)
        bev = cap.modifiers.new('KeyBev', 'BEVEL')
        bev.width, bev.segments = 0.0005, 2
        w.tag_atlas(stem, 'dynamic_brass')
        w.tag_atlas(cap, 'dynamic_brass')

        pl = w.antique_brass_plaque(
            text, (kx, -0.0468, 0.0076), 0.036 if i == 0 else 0.030, 0.0078,
            font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
            node_name=f'STRATA_Plaque_{i}',
        )
        pl.rotation_euler = (pi * 0.44, 0.0, 0.0)

    title_pl = w.antique_brass_plaque(
        '地层化石对比架', (-0.052, -0.0468, 0.0078), 0.052, 0.0082,
        font_path=w.FONT_SERIF_CN, parent=w.root, atlas='plaques',
        node_name='STRATA_TitlePlaque',
    )
    title_pl.rotation_euler = (pi * 0.44, 0.0, 0.0)


def main():
    w = AntiqueWorkshop('StrataInstrument')
    w.root.name = 'StrataInstrument'

    w.stepped_walnut_plinth(FP[0], FP[1], PLINTH_H, rail=0.009)
    data = load_strata_defs_via_node()

    build_layers(w, data)
    build_frame_crank_and_dial(w)
    build_keys_and_plaques(w)

    bpy.context.view_layer.update()
    floor = bpy.data.objects['Floor']
    min_floor_z = min((floor.matrix_world @ v.co).z for v in floor.data.vertices)
    assert abs(min_floor_z - 0.018) < 1e-6, f'Floor world min Z {min_floor_z} != 0.018'

    dest = ROOT / 'public/instruments/strata-instrument.glb'
    w.export_baked_glb(
        dest,
        atlas_specs={
            'static_metal': {'res': 1280, 'ao': 'static'},
            'static_wood': {'res': 640, 'ao': 'static'},
            'dynamic_brass': {'res': 768, 'ao': 'local'},
            'nature': {'res': 1408, 'ao': 'local'},
            'plaques': {'res': 1280, 'ao': 'static'},
        },
        samples=16,
    )
    print('STRATA MUSEUM GLB BUILT SUCCESSFULLY:', dest)


if __name__ == '__main__':
    main()
