"""Mesh authoring, material envelopes and the small real-time mesh transfer."""
from array import array
from base64 import b64encode
import json
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
PALETTE = {
    'walnut': ('wood', '553b2a', .07, .40),
    'bronze': ('brass', '927041', .83, .43),
    'brass': ('brass', 'b18a50', .84, .32),
    'gold': ('brass', 'd1b27a', .88, .25),
    'steel': ('steel', 'a5a79a', .81, .32),
    'teal': ('enamel', '374e45', .13, .33),
    'ivory': ('ivory', 'e9ddbe', .03, .43),
    'ink': ('enamel', '474c3f', .04, .62),
    'red': ('enamel', 'ad5843', .12, .37),
    'blue': ('enamel', '4b7185', .12, .37),
    'deep-teal': ('enamel', '376a6e', .12, .35),
    'gray': ('enamel', '7e715a', .12, .37),
    'ochre': ('rock', 'b08a68', 0, .84),
    'shale': ('rock', '807b70', 0, .84),
    'clay': ('rock', '976351', 0, .82),
    'strata-ink': ('rock', '544f49', 0, .84),
    'meadow': ('land', '9fa681', 0, .86),
    'sediment': ('rock', 'b69b76', 0, .79),
    'willow': ('plant', '63784c', 0, .82),
    'young-leaf': ('plant', '88945f', 0, .83),
    'bark': ('wood', '624c34', 0, .81),
    'river': ('water', '5c9397', .08, .32),
    'lake': ('water', '6c8f8b', .02, .31),
    'chip-on': ('enamel', 'e5af55', .06, .32),
    'chip-off': ('enamel', '38565b', .10, .39),
}


def linear_rgb(hex_color):
    def channel(index):
        value = int(hex_color[index:index + 2], 16) / 255
        return value / 12.92 if value < .04045 else ((value + .055) / 1.055) ** 2.4
    return tuple(channel(index) for index in (0, 2, 4))


class Workshop:
    def __init__(self, name, colors=None):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.scene.name = name
        self.parts = []
        self.materials = {}
        self.palette = PALETTE | (colors or {})

    def material(self, finish):
        if finish in self.materials:
            return self.materials[finish]
        role, color, metalness, roughness = self.palette[finish]
        material = bpy.data.materials.new(finish)
        material.diffuse_color = (*linear_rgb(color), 1)
        material.use_nodes = True
        nodes, links = material.node_tree.nodes, material.node_tree.links
        shader = nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = material.diffuse_color
        shader.inputs['Metallic'].default_value = metalness
        shader.inputs['Roughness'].default_value = roughness
        if role in {'brass', 'wood', 'rock', 'land'}:
            coord = nodes.new('ShaderNodeTexCoord')
            direction = nodes.new('ShaderNodeVectorMath')
            direction.operation = 'MULTIPLY'
            direction.inputs[1].default_value = (1.8, 6.5, 18) if role == 'wood' else (4, 4, 4)
            surface = nodes.new('ShaderNodeTexNoise')
            surface.inputs['Scale'].default_value = 3.7
            surface.inputs['Detail'].default_value = 4
            links.new(coord.outputs['Generated'], direction.inputs[0])
            links.new(direction.outputs[0], surface.inputs[0])
            ramp = nodes.new('ShaderNodeValToRGB')
            values = (.43, 1.24) if role == 'brass' else (.65, 1.17)
            for stop, value in zip(ramp.color_ramp.elements, values):
                stop.color = tuple(min(1, component * value) for component in material.diffuse_color[:3]) + (1,)
            links.new(surface.outputs['Fac'], ramp.inputs[0])
            links.new(ramp.outputs[0], shader.inputs['Base Color'])
            micro = nodes.new('ShaderNodeTexNoise')
            micro.inputs['Scale'].default_value = 82 if role in {'wood', 'brass'} else 46
            micro.inputs['Detail'].default_value = 2
            links.new(direction.outputs[0], micro.inputs[0])
            bump = nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value = .12 if role == 'brass' else .25
            bump.inputs['Distance'].default_value = .04 if role == 'brass' else .15
            links.new(micro.outputs['Fac'], bump.inputs['Height'])
            links.new(bump.outputs[0], shader.inputs['Normal'])
        self.materials[finish] = material
        return material

    def register(self, obj, name, finish, group):
        obj.name = name
        obj.data.materials.append(self.material(finish))
        if group:
            self.parts.append((obj, finish, group))
        return obj

    def mesh(self, name, vertices, faces, finish, group='frame', smooth=False):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        self.scene.collection.objects.link(obj)
        if smooth:
            for polygon in mesh.polygons:
                polygon.use_smooth = True
        return self.register(obj, name, finish, group)

    def paint(self, obj, colors):
        pigment = obj.data.color_attributes.new(name='pigment', type='FLOAT_COLOR', domain='POINT')
        for swatch, color in zip(pigment.data, colors):
            swatch.color = (*color, 1)
        material = obj.data.materials[0].copy()
        obj.data.materials[0] = material
        nodes = material.node_tree.nodes
        pigment_node = nodes.new('ShaderNodeVertexColor')
        pigment_node.layer_name = 'pigment'
        material.node_tree.links.new(pigment_node.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])

    def block(self, name, center, size, finish, bevel=.22, group='frame'):
        bpy.ops.mesh.primitive_cube_add(size=1, location=center)
        obj = bpy.context.object
        obj.dimensions = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        if bevel:
            modifier = obj.modifiers.new('倒角', 'BEVEL')
            modifier.width, modifier.segments = bevel, 3
            obj.modifiers.new('平面法线', 'WEIGHTED_NORMAL')
        return self.register(obj, name, finish, group)

    def shaft(self, name, start, end, radius, finish, group='frame', segments=24, tip=None):
        axis = Vector(end) - Vector(start)
        bpy.ops.mesh.primitive_cone_add(
            vertices=segments, radius1=radius, radius2=radius if tip is None else tip,
            depth=axis.length, location=(Vector(start) + Vector(end)) / 2,
        )
        obj = bpy.context.object
        obj.rotation_euler = axis.to_track_quat('Z', 'Y').to_euler()
        for poly in obj.data.polygons:
            poly.use_smooth = len(poly.vertices) <= 4
        return self.register(obj, name, finish, group)

    def turning(self, name, center, profile, finish, group='frame', segments=64, loop=False):
        x, y = center
        vertices = [(x + r*cos(a*2*pi/segments), y + r*sin(a*2*pi/segments), z)
                    for z, r in profile for a in range(segments)]
        rows = len(profile)
        faces = [(
            row*segments+i, row*segments+(i+1)%segments,
            ((row+1)%rows)*segments+(i+1)%segments, ((row+1)%rows)*segments+i,
        ) for row in range(rows if loop else rows-1) for i in range(segments)]
        if not loop:
            faces.append(tuple(reversed(range(segments))))
            faces.append(tuple(range(len(vertices)-segments, len(vertices))))
        obj = self.mesh(name, vertices, faces, finish, group)
        for face in obj.data.polygons:
            face.use_smooth = len(face.vertices) == 4
        return obj

    def curve(self, name, points, radius, finish, group='frame', cyclic=False):
        data = bpy.data.curves.new(name, 'CURVE')
        data.dimensions, data.bevel_depth, data.bevel_resolution = '3D', radius, 1
        spline = data.splines.new('POLY')
        spline.points.add(len(points)-1)
        for point, value in zip(spline.points, points):
            point.co = (*value, 1)
        spline.use_cyclic_u = cyclic
        obj = bpy.data.objects.new(name, data)
        self.scene.collection.objects.link(obj)
        return self.register(obj, name, finish, group)

    def screw(self, x, y, z, size=1, group='frame'):
        self.shaft('沉头螺钉', (x,y,z), (x,y,z+.24*size), .53*size, 'gold', group, 18)
        self.block('一字槽', (x,y,z+.245*size), (.68*size,.10*size,.035*size), 'ink', .01, group)

    def join_movement(self, group, center, name):
        pivot = bpy.data.objects.new(name, None)
        self.scene.collection.objects.link(pivot)
        pivot.location = center
        bpy.context.view_layer.update()
        for obj, _, part_group in self.parts:
            if part_group == group:
                world = obj.matrix_world.copy()
                obj.parent = pivot
                obj.matrix_world = world
        return pivot

    def export(self, asset_id, extra=None, positive_depth=False):
        """Batch mesh triangles by movement and surface, preserving their normals."""
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        batches = {}
        painted = set()
        facies_groups = set()
        for source, finish, group in self.parts:
            obj = source.evaluated_get(graph)
            mesh = obj.to_mesh()
            mesh.calc_loop_triangles()
            pigment = mesh.color_attributes.get('pigment')
            facies = mesh.color_attributes.get('facies')
            if facies:
                facies_groups.add((group,finish))
            if pigment:
                painted.add((group,finish))
            matrix = obj.matrix_world
            # Positive-depth transfer reflects the specimen. Counter-reflect
            # front-facing engravings about their own centered baseline.
            mirrored_lettering = positive_depth and source.type == 'FONT'
            if mirrored_lettering:
                matrix = matrix @ Matrix.Diagonal((-1, 1, 1, 1))
            normal_matrix = matrix.to_3x3().inverted().transposed()
            vertices, indices, lookup = batches.setdefault((group, finish), ([], [], {}))
            for face in mesh.loop_triangles:
                for corner in (reversed(face.loops) if positive_depth != mirrored_lettering else face.loops):
                    vertex = mesh.loops[corner].vertex_index
                    p = matrix @ mesh.vertices[vertex].co
                    n = (normal_matrix @ mesh.corner_normals[corner].vector).normalized()
                    front = 1 if positive_depth else -1
                    color = tuple(round(max(0,min(1,value))*255) for value in pigment.data[vertex].color[:3]) if pigment else (255,255,255)
                    key = (tuple(round(v*100) for v in (p.x,p.z,front*p.y))
                           + tuple(round(v*127) for v in (n.x,n.z,front*n.y)) + color)
                    if facies:
                        key += tuple(round(max(0,min(1,value))*255) for value in facies.data[vertex].color[:3])
                    if key not in lookup:
                        lookup[key] = len(vertices)
                        vertices.append(key)
                    indices.append(lookup[key])
            obj.to_mesh_clear()

        def pack(typecode, values):
            return b64encode(array(typecode, values).tobytes()).decode('ascii')

        parts = []
        for (group, finish), (vertices, indices, _) in batches.items():
            assert len(vertices) < 65536, (group, finish, len(vertices))
            role, color, metalness, roughness = self.palette[finish]
            part = dict(group=group, finish=role, color='#'+color, metalness=metalness, roughness=roughness,
                        p=pack('h', (v for row in vertices for v in row[:3])),
                        n=pack('b', (v for row in vertices for v in row[3:6])),
                        i=pack('H', indices))
            if (group,finish) in painted:
                part['c'] = pack('B', (v for row in vertices for v in row[6:9]))
            if (group,finish) in facies_groups:
                part['facies'] = pack('B', (v for row in vertices for v in row[9:12]))
            parts.append(part)
        folder = ROOT / 'src/assets/field-instruments'
        folder.mkdir(exist_ok=True)
        data = dict(parts=parts, **(extra or {}))
        (folder / (asset_id + '.json')).write_text(json.dumps(data, separators=(',',':')), encoding='utf8')
        print('EXPORTED', asset_id, len(self.parts), 'editable parts,', len(parts), 'batches', flush=True)

    def photograph(self, asset_id, title, center, camera, width, floor_z=-3.8, detail=None):
        scene = self.scene
        scene.world = bpy.data.worlds.new('摄影棚环境')
        scene.world.color = (.22,.24,.23)
        bpy.ops.mesh.primitive_plane_add(size=950, location=(center[0],center[1],floor_z))
        floor = bpy.context.object
        floor.name = '摄影绒面'
        cloth = bpy.data.materials.new('深灰绿绒面')
        cloth.use_nodes = True
        shader = cloth.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = (.024,.031,.029,1)
        shader.inputs['Roughness'].default_value = .91
        floor.data.materials.append(cloth)

        focal_point = Vector(center)
        for name, delta, size, energy, color in [
            ('主柔光箱',(-45,-35,85),65,122000,(1,.89,.74)),
            ('后沿轮廓光',(47,43,66),40,93000,(.78,.88,1)),
            ('前填光',(28,-76,43),52,36000,(1,.95,.84)),
        ]:
            bpy.ops.object.light_add(type='AREA', location=focal_point+Vector(delta))
            obj = bpy.context.object
            obj.name = name
            obj.data.energy, obj.data.size, obj.data.color = energy, size, color
            obj.rotation_euler = (focal_point-obj.location).to_track_quat('-Z','Y').to_euler()

        bpy.ops.object.camera_add(location=focal_point+Vector(camera))
        cam = bpy.context.object
        cam.name = '全貌相机'
        cam.rotation_euler = (focal_point-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.type, cam.data.ortho_scale, cam.data.clip_end = 'ORTHO', width, 1500
        scene.camera = cam
        scene.render.engine = 'CYCLES'
        scene.cycles.samples, scene.cycles.use_denoising = 48, True
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'OPTIX'
        prefs.refresh_devices()
        for device in prefs.devices:
            device.use = device.type == 'OPTIX'
        scene.cycles.device = 'GPU' if any(device.use for device in prefs.devices) else 'CPU'
        scene.render.resolution_x, scene.render.resolution_y = 1500, 1000
        scene.render.resolution_percentage = 100
        scene.render.filepath = str(ROOT / 'work' / (asset_id + '-studio.png'))
        for area in bpy.context.screen.areas:
            if area.type == 'VIEW_3D':
                area.spaces.active.region_3d.view_perspective = 'CAMERA'
                area.spaces.active.shading.color_type = 'MATERIAL'
                area.spaces.active.shading.show_cavity = True
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'release/Blender/制作素材' / (title + '.blend')), compress=True)
        bpy.ops.render.render(write_still=True)
        if detail:
            target, offset, span = detail
            wide_camera = cam.matrix_world.copy()
            wide_scale, wide_path = cam.data.ortho_scale, scene.render.filepath
            cam.location = Vector(target) + Vector(offset)
            cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z','Y').to_euler()
            cam.data.ortho_scale = span
            scene.render.filepath = str(ROOT / 'work' / (asset_id + '-detail.png'))
            bpy.ops.render.render(write_still=True)
            cam.matrix_world = wide_camera
            cam.data.ortho_scale, scene.render.filepath = wide_scale, wide_path

# The GLB workshop uses metres. The legacy Workshop above keeps its historical
# drawing coordinates for the JSON assets that still use them.
class MetricWorkshop:
    bevel_width = .0005
    timber_gap = .0005

    def __init__(self):
        self.scene = bpy.context.scene
        self.scene.unit_settings.system = 'METRIC'
        self.scene.unit_settings.scale_length = 1
        self.root = self.pivot('Exhibit', (0,0,.018))
        self.root['metresPerUnit'] = 1.0
        self.root['paperTopMetres'] = .018
        self.brass = self.surface('Aged brass', 'ffffff', .92, .38)
        self.brass['museumFinish'] = 'brass'
        shader = self.brass.node_tree.nodes.get('Principled BSDF')
        pigment = self.brass.node_tree.nodes.new('ShaderNodeVertexColor')
        pigment.layer_name = 'Wear'
        self.brass.node_tree.links.new(pigment.outputs['Color'], shader.inputs['Base Color'])
        tree=self.brass.node_tree
        channel=tree.nodes.new('ShaderNodeSeparateColor')
        rough=tree.nodes.new('ShaderNodeMapRange')
        for key,value in [('From Min',linear_rgb('4a3a1e')[0]),('From Max',linear_rgb('d8b768')[0]),
                          ('To Min',.65),('To Max',.18)]:
            rough.inputs[key].default_value=value
        tree.links.new(pigment.outputs['Color'],channel.inputs['Color'])
        tree.links.new(channel.outputs['Red'],rough.inputs['Value'])
        tree.links.new(rough.outputs['Result'],shader.inputs['Roughness'])
        self.steel = self.surface('Steel', '565953', .83, .32)
        self.ink = self.surface('Engraving patina', '44331e', .50, .65)
        self.wood = self.surface('Walnut', '68452e', 0, .56)
        tree = self.wood.node_tree
        texture = tree.nodes.new('ShaderNodeTexImage')
        # Tint the albedo in linear light. Pack the corrected pixels so Blender
        # and the web reader sample exactly the same oiled walnut.
        import numpy as np
        source = bpy.data.images.load(str(ROOT / 'public/desk/dark_wood_diff_1k.jpg'), check_existing=True)
        pixels = np.empty(len(source.pixels), dtype=np.float32)
        source.pixels.foreach_get(pixels)
        rgba = pixels.reshape((-1,4))
        rgb = rgba[:,:3]
        luma = rgb @ np.array([.2126,.7152,.0722], dtype=np.float32)
        rgb[:] = (.28*rgb + .72*luma[:,None])*np.array([.78,.69,.56],dtype=np.float32)
        walnut = bpy.data.images.new('Oiled walnut grain',width=source.size[0],height=source.size[1])
        walnut.pixels.foreach_set(pixels)
        walnut.pack()
        texture.image = walnut
        tree.links.new(texture.outputs['Color'], tree.nodes['Principled BSDF'].inputs['Base Color'])

    @staticmethod
    def surface(name, hex_color, metallic, roughness):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (*linear_rgb(hex_color), 1)
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
        return mat

    def pivot(self, name, xyz=(0, 0, 0), parent=None):
        obj = bpy.data.objects.new(name, None)
        self.scene.collection.objects.link(obj)
        obj.parent, obj.location = parent, xyz
        return obj

    def part(self, obj, name, material, parent):
        obj.name = name
        obj.parent = parent if parent is not None else self.root
        obj.data.materials.append(material)
        return obj

    def block(self, name, center, size, mat, parent=None):
        bpy.ops.mesh.primitive_cube_add(size=1, location=center)
        obj = bpy.context.object
        obj.dimensions = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        return self.part(obj, name, mat, parent)

    def cylinder(self, name, center, radius, depth, mat, parent=None, sides=48, axis='Z'):
        bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=radius, depth=depth, location=center)
        obj = bpy.context.object
        if axis == 'X':
            obj.rotation_euler.y = pi / 2
        elif axis == 'Y':
            obj.rotation_euler.x = pi / 2
        for face in obj.data.polygons:
            face.use_smooth = len(face.vertices) == 4
        return self.part(obj, name, mat, parent)

    def annular_solid(self, name, rings, material, parent):
        # Four loops on a closed annular section: lower outer, upper outer,
        # upper inner and lower inner. A real bore remains through the centre.
        n = len(rings[0])
        faces = [(k*n+i, k*n+(i+1)%n, ((k+1)%4)*n+(i+1)%n, ((k+1)%4)*n+i)
                 for k in range(4) for i in range(n)]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([v for ring in rings for v in ring], [], faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        self.scene.collection.objects.link(obj)
        return self.part(obj, name, material, parent)

    def create_pillow_block_bearing(self, shaft_radius):
        """Return an X-axis bearing whose pivot is the bore centre."""
        r = shaft_radius
        bearing = self.pivot('PillowBlock', parent=self.root)
        bearing['boreRadius'] = r + .0001
        bearing['seatBelowAxis'] = 3.3*r
        rings = []
        for x, radius in [(-1.2*r, 2.25*r), (1.2*r, 2.25*r),
                          (1.2*r, r+.0001), (-1.2*r, r+.0001)]:
            rings.append([(x, radius*cos(i*pi/32), radius*sin(i*pi/32)) for i in range(64)])
        self.annular_solid('Bearing shell', rings, self.brass, bearing)
        self.block('Bearing foot', (0, 0, -2.85*r), (3.2*r, 8*r, .9*r), self.brass, bearing)
        self.block('Bearing web', (0, 0, -2.12*r), (2.2*r, 2.7*r, 1.1*r), self.brass, bearing)
        for side in (-1, 1):
            self.cylinder('Bearing hex bolt', (0, side*3*r, -2.25*r), .65*r, .5*r,
                          self.steel, bearing, sides=6)
        return bearing

    def gear(self, name, module, teeth, bore, thickness, cone_angle=0):
        from math import acos, radians, tan
        pitch = module*teeth/2
        base = pitch*cos(radians(20))
        root, tip = pitch-1.25*module, pitch+module
        assert 0 < bore < root and teeth >= 10
        def involute(r):
            angle = acos(min(1, base/r))
            return tan(angle)-angle
        def half(r):
            return pi/(2*teeth)+involute(pitch)-involute(r)
        flank = [max(base, root)+(tip-max(base, root))*i/4 for i in range(5)]
        profile = [(-pi/teeth, root), (-half(flank[0]), root)]
        profile += [(-half(r), r) for r in flank if r > root]
        profile += [(half(r), r) for r in reversed(flank) if r > root]
        profile += [(half(flank[0]), root)]
        outline = [(i*2*pi/teeth+a, r) for i in range(teeth) for a, r in profile]
        # For a bevel wheel the pivot is the common pitch cone apex. Cross
        # sections are similar and the pitch radius is defined at the large end.
        far = pitch/tan(cone_angle) if cone_angle else thickness/2
        near = far-thickness
        assert not cone_angle or near > 0
        # A machined rim, separate boss and radial web keep the mechanism open.
        rim_inner = max(bore*1.45,root*.78)
        rings = []
        for z, inside in [(near, False), (far, False), (far, True), (near, True)]:
            ratio = z/far if cone_angle else 1
            rings.append([((rim_inner if inside else r)*ratio*cos(a),
                           (rim_inner if inside else r)*ratio*sin(a), z) for a, r in outline])
        wheel = self.pivot(name,parent=self.root)
        self.annular_solid(name+' rim', rings, self.brass, wheel)
        hub_radius = min(rim_inner*.85,max(bore+.0014,root*.31))
        circle = [2*pi*i/64 for i in range(64)]
        hub_rings = [[(r*cos(a),r*sin(a),z) for a in circle] for z,r in
                     [(near-.0004,hub_radius),(far+.0004,hub_radius),(far+.0004,bore),(near-.0004,bore)]]
        self.annular_solid(name+' boss',hub_rings,self.brass,wheel)
        mid=(near+far)/2
        inner=hub_radius*.88
        outer=rim_inner*(mid/far if cone_angle else 1)+module*.45
        for i in range(5):
            angle=i*2*pi/5
            distance=(inner+outer)/2
            spoke=self.block(name+' spoke',(distance*cos(angle),distance*sin(angle),mid),
                             (outer-inner,module*1.65,thickness*.58),self.brass,wheel)
            spoke.rotation_euler.z=angle
        wheel['teeth'], wheel['module'], wheel['pitchRadius'] = teeth, module, pitch
        wheel['coneAngle'] = cone_angle
        return wheel

    def bevel_pair(self, name, module, teeth_h, teeth_v, bore, thickness):
        from math import atan
        angle = atan(teeth_h/teeth_v)
        h = self.gear(name+'_H', module, teeth_h, bore, thickness, angle)
        v = self.gear(name+'_V', module, teeth_v, bore, thickness, pi/2-angle)
        h.rotation_euler.y = pi/2
        v.rotation_euler.z = pi/teeth_v
        return h, v

    def walnut_base(self, width, depth, height, rail=.010):
        assert width <= .17 and depth <= .22 and min(width, depth) > rail*2
        base = self.pivot('WalnutBase', parent=self.root)
        base['footprint'] = [width, depth]
        gap = self.timber_gap
        boards = [('Floor', (0,0,height*.19), (width,depth,height*.38))]
        for sign, end in [(-1,'A'), (1,'B')]:
            boards.extend([
                ('CrossRail'+end, (0,sign*(depth-rail)/2,height*.69), (width,rail,height*.62)),
                ('SideRail'+end, (sign*(width-rail)/2,0,height*.69), (rail,depth-2*(rail+gap),height*.62))])
        for name, center, size in boards:
            board = self.block(name, center, size, self.wood, base)
            if name == 'Floor':
                # Only the sole conforms to the curved page when mounted.
                import bmesh
                bm = bmesh.new()
                bm.from_mesh(board.data)
                long_edges = [edge for edge in bm.edges if edge.calc_length() > height]
                bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=31, use_grid_fill=True)
                bm.to_mesh(board.data)
                bm.free()
                board['paperContact'] = True
            self.grain_uv(board, along_x=size[0]>=size[1])
            edge = board.modifiers.new('Joinery edge', 'BEVEL')
            edge.width, edge.segments = .00045, 2
            board.modifiers.new('Board normals','WEIGHTED_NORMAL')
        return base

    @staticmethod
    def grain_uv(board, along_x):
        mesh = board.data
        uv = mesh.uv_layers.active or mesh.uv_layers.new(name='Grain')
        for face in mesh.polygons:
            for idx in face.loop_indices:
                co = mesh.vertices[mesh.loops[idx].vertex_index].co
                along, across = (co.x,co.y) if along_x else (co.y,co.x)
                # End grain is cut across the board; every longitudinal face
                # shares U in the long direction, including the narrow edges.
                normal = face.normal
                end = abs(normal.x if along_x else normal.y) > .9
                u,v = (across,co.z) if end else (along,across if abs(normal.z)>.9 else co.z)
                uv.data[idx].uv = (u/.115+.5,v/.067+.5)

    def plaque(self, text, center, width, height, parent=None, font=None, engraving=None):
        plaque = self.pivot('EngravedPlate', center, parent or self.root)
        thick = .0015
        body = self.block('Plate', (0,0,0), (width,height,thick), self.brass, plaque)
        for x in (-width*.43,width*.43):
            self.cylinder('Plate rivet', (x,0,thick*.54), .0011,.0008,self.brass,plaque,32)
        typeface=font
        font = bpy.data.curves.new('Plate lettering','FONT')
        if typeface:font.font=typeface
        font.body, font.align_x, font.align_y = text, 'CENTER','CENTER'
        font.size = min(height*.60, width*.70/max(1,len(text)) * 1.45)
        if typeface:font.size=min(height*.79,width*.78/len(text))
        font.extrude = .00022
        glyph = bpy.data.objects.new('Incised inscription',font)
        self.scene.collection.objects.link(glyph)
        glyph.parent, glyph.location = plaque,(0,0,thick/2)
        bpy.ops.object.select_all(action='DESELECT')
        glyph.select_set(True)
        bpy.context.view_layer.objects.active = glyph
        bpy.ops.object.convert(target='MESH')
        if engraving:
            # Etch away a rectangular field, leaving a brass rim around the
            # dark patinated recess. The polished letter faces sit below it.
            pocket = self.block('Plate pocket tool',(0,0,thick/2),(width*.80,height*.82,.00072),engraving,plaque)
            bpy.context.view_layer.update()
            cut = body.modifiers.new('Etched field','BOOLEAN')
            cut.operation, cut.object = 'DIFFERENCE', pocket
            bpy.context.view_layer.objects.active = body
            bpy.ops.object.modifier_apply(modifier=cut.name)
            bpy.data.objects.remove(pocket,do_unlink=True)
            self.block('Dark etched field',(0,0,thick/2-.00031),(width*.797,height*.813,.00010),engraving,plaque)
            glyph.location.z=thick/2-.00015
            glyph.data.materials.append(self.surface('Polished letter face','f4d284',.57,.29))
            return plaque
        cut = body.modifiers.new('Cut letters','BOOLEAN')
        cut.operation, cut.object = 'DIFFERENCE', glyph
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier=cut.name)
        # Dark fill ends below the original face of the plate.
        glyph.location.z -= .00032
        glyph.data.materials.append(engraving or self.ink)
        return plaque

    def export_glb(self, path):
        """Bake evaluated edges and ambient occlusion before glTF serialization."""
        from math import sqrt
        import bmesh
        from mathutils.bvhtree import BVHTree
        from mathutils.noise import noise_vector
        parts = [o for o in self.root.children_recursive if o.type == 'MESH']
        metals = [o for o in parts if o.data.materials[0] == self.brass]
        for o in parts:
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            # Bake rest rotation into the mesh, retaining the exact origin.
            # A separate empty carries the authored mechanical axis when needed.
            bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
            if o.data.materials[0] != self.wood:
                for layer in list(o.data.uv_layers):
                    o.data.uv_layers.remove(layer)
            if o in metals:
                bevel = o.modifiers.new('Machined 0.5 mm', 'BEVEL')
                bevel.width, bevel.segments = self.bevel_width, 2
                bevel.harden_normals = True
                o.modifiers.new('Weighted face normals','WEIGHTED_NORMAL')
                o['bevelMetres'], o['bevelSegments'] = self.bevel_width, 2
            for modifier in list(o.modifiers):
                bpy.ops.object.modifier_apply(modifier=modifier.name)
        bpy.context.view_layer.update()
        # One world-space BVH includes neighbouring parts for contact occlusion.
        verts, faces = [], []
        for o in parts:
            offset = len(verts)
            verts.extend(o.matrix_world @ v.co for v in o.data.vertices)
            faces.extend(tuple(offset+i for i in face.vertices) for face in o.data.polygons)
        tree = BVHTree.FromPolygons(verts,faces)
        dark, bright = linear_rgb('4a3a1e'), linear_rgb('d8b768')
        for o in metals:
            mesh = o.data
            bm = bmesh.new()
            bm.from_mesh(mesh)
            bm.normal_update()
            wear = mesh.color_attributes.new(name='Wear',type='FLOAT_COLOR',domain='POINT')
            for v in bm.verts:
                normal = (o.matrix_world.to_3x3() @ v.normal).normalized()
                axis = normal.orthogonal().normalized()
                side = normal.cross(axis)
                start = o.matrix_world @ v.co + normal*.000025
                hits = 0
                for i in range(12):
                    z=(i+.5)/12
                    a=i*2.39996323
                    ray=(cos(a)*axis+sin(a)*side)*sqrt(1-z*z)+z*normal
                    hits += tree.ray_cast(start,ray,.008)[0] is not None
                angles=[e.calc_face_angle_signed(0) for e in v.link_edges if e.is_manifold]
                curvature=max(angles,default=0)+min(min(angles,default=0),0)
                casting = noise_vector(start*270).x
                amount=max(0,min(1,.26+.71*curvature-1.05*hits/12+.095*casting))
                wear.data[v.index].color=tuple(lo+(hi-lo)*amount for lo,hi in zip(dark,bright))+(1,)
            bm.free()
            mesh.color_attributes.active_color = wear
        bpy.ops.object.select_all(action='DESELECT')
        for o in [self.root,*self.root.children_recursive]:
            o.select_set(True)
        path = Path(path).resolve()
        path.parent.mkdir(parents=True,exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
            export_yup=True,export_extras=True,export_animations=False,export_vertex_color='ACTIVE',
            export_all_vertex_colors=False,export_materials='EXPORT')


# ---------------------------------------------------------------------------
# Phase 1: 18th-Century Antique Craftsmanship + Cycles OptiX 2K PBR Baking
# ---------------------------------------------------------------------------
class AntiqueWorkshop(MetricWorkshop):
    """Metre-authored 18th-century scientific instrument workshop with Cycles OptiX PBR baking."""

    OPEN_TEXTURES = ROOT / 'work/open-assets/textures'
    FONT_SERIF_CN = Path('C:/Windows/Fonts/STSONG.TTF')
    FONT_KAI_CN = Path('C:/Windows/Fonts/STKAITI.TTF')
    FONT_ROMAN = Path('C:/Windows/Fonts/georgia.ttf')

    def __init__(self, name='AntiqueExhibit'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.scene.name = name
        self.scene.unit_settings.system = 'METRIC'
        self.scene.unit_settings.scale_length = 1.0
        self.scene.view_settings.view_transform = 'Standard'
        self.scene.view_settings.look = 'None'

        self.root = self.pivot('Exhibit', (0, 0, .018))
        self.root['metresPerUnit'] = 1.0
        self.root['paperTopMetres'] = .018
        self._loaded_images = {}
        self._material_builders = {}

        # High-craftsmanship Cycles materials (box-projected open scans + Pointiness + AO)
        self.brass = self._make_aged_brass('Aged brass', 'd8b566', 'aa823f', '3c2d17', .92, .17, .34, .58)
        self.brass['museumFinish'] = 'brass'
        self.brass_bright = self._make_aged_brass('Burnished brass', 'e7c87e', 'c49a4e', '4f3c1e', .94, .14, .26, .48)
        self.brass_bright['museumFinish'] = 'brass'
        self.copper = self._make_aged_brass('Burnished copper', 'e8a474', 'b8683a', '522814', .93, .16, .34, .62)
        self.copper['museumFinish'] = 'brass'
        self.cast_iron = self._make_verdigris_iron()
        self.cast_iron['museumFinish'] = 'castIron'
        self.steel = self._make_metal('Steel', '7e8482', '484e4e', .88, .22, .42)
        self.steel['museumFinish'] = 'steel'
        self.blued_steel = self._make_metal('Blued steel', '2f5363', '1c323d', .88, .20, .38)
        self.blued_steel['museumFinish'] = 'steel'
        self.wood = self._make_walnut('Walnut', along_x=True)
        self.wood['museumFinish'] = 'walnut'
        self.wood_y = self._make_walnut('Walnut Y', along_x=False)
        self.wood_y['museumFinish'] = 'walnut'
        self.ivory_enamel = self._make_enamel('Fired ivory enamel', 'efe4ca', 'b9a782', .04, .24)
        self.ivory_enamel['museumFinish'] = 'enamel'
        self.engraving = self._make_enamel('Engraving patina', '1d1712', '100c09', .18, .66)
        self.engraving['museumFinish'] = 'enamel'
        self.ruby_enamel = self._make_enamel('Oxide red enamel', '8e4234', '5c271d', .08, .34)
        self.ruby_enamel['museumFinish'] = 'enamel'
        self.teal_enamel = self._make_enamel('Teal enamel', '2e6f6c', '1a4644', .08, .22)
        self.teal_enamel['museumFinish'] = 'enamel'

    def _open_image(self, rel_path, non_color=False):
        key = (rel_path, non_color)
        if key in self._loaded_images:
            return self._loaded_images[key]
        full = self.OPEN_TEXTURES / rel_path
        if not full.is_file():
            raise FileNotFoundError(f'Missing open asset texture: {full}')
        img = bpy.data.images.load(str(full), check_existing=True)
        img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        self._loaded_images[key] = img
        return img

    def _box_tex(self, tree, rel_path, scale, non_color=False, rot=(0.0, 0.0, 0.0)):
        coord = tree.nodes.new('ShaderNodeTexCoord')
        mapping = tree.nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value = scale if isinstance(scale, tuple) else (scale, scale, scale)
        mapping.inputs['Rotation'].default_value = rot
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = self._open_image(rel_path, non_color=non_color)
        tex.projection = 'BOX'
        tex.projection_blend = 0.25
        tree.links.new(coord.outputs['Object'], mapping.inputs['Vector'])
        tree.links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
        return tex

    def _make_aged_brass(self, name, bright_hex, mid_hex, dark_hex, metallic, r_min, r_mid, r_max):
        mat = self.surface(name, mid_hex, metallic, r_mid)
        tree = mat.node_tree
        nodes, links = tree.nodes, tree.links
        bsdf = nodes['Principled BSDF']

        # Micro-surface scan from Poly Haven metal_plate_02
        rough_tex = self._box_tex(tree, 'metal_plate_02/metal_plate_02_rough_2k.jpg', 22.0, non_color=True)
        norm_tex = self._box_tex(tree, 'metal_plate_02/metal_plate_02_nor_gl_2k.jpg', 22.0, non_color=True)

        geom = nodes.new('ShaderNodeNewGeometry')
        edge_ramp = nodes.new('ShaderNodeMapRange')
        edge_ramp.inputs['From Min'].default_value = 0.48
        edge_ramp.inputs['From Max'].default_value = 0.56
        edge_ramp.inputs['To Min'].default_value = 0.0
        edge_ramp.inputs['To Max'].default_value = 1.0
        links.new(geom.outputs['Pointiness'], edge_ramp.inputs['Value'])

        ao = nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 16
        ao.inputs['Distance'].default_value = 0.0085
        ao.only_local = True
        ao_ramp = nodes.new('ShaderNodeMapRange')
        ao_ramp.inputs['From Min'].default_value = 0.30
        ao_ramp.inputs['From Max'].default_value = 0.92
        ao_ramp.inputs['To Min'].default_value = 0.0
        ao_ramp.inputs['To Max'].default_value = 1.0
        links.new(ao.outputs['AO'], ao_ramp.inputs['Value'])

        # Combine crevice darkness + edge brightness + subtle mottled oxidation
        noise_tex = nodes.new('ShaderNodeTexNoise')
        noise_tex.inputs['Scale'].default_value = 55.0
        noise_tex.inputs['Detail'].default_value = 5.0
        coord = nodes.new('ShaderNodeTexCoord')
        links.new(coord.outputs['Object'], noise_tex.inputs['Vector'])

        # Crevice tarnish factor (0 = deep crevice patina, 1 = clean body)
        mix_body = nodes.new('ShaderNodeMix')
        mix_body.data_type = 'RGBA'
        mix_body.inputs[6].default_value = (*linear_rgb(dark_hex), 1.0)
        mix_body.inputs[7].default_value = (*linear_rgb(mid_hex), 1.0)
        links.new(ao_ramp.outputs['Result'], mix_body.inputs[0])

        # Add slight mottled variation + edge burnish
        mix_var = nodes.new('ShaderNodeMix')
        mix_var.data_type = 'RGBA'
        mix_var.inputs[7].default_value = (*linear_rgb(bright_hex), 1.0)
        edge_boost = nodes.new('ShaderNodeMath')
        edge_boost.operation = 'MAXIMUM'
        noise_bias = nodes.new('ShaderNodeMapRange')
        noise_bias.inputs['From Min'].default_value = 0.42
        noise_bias.inputs['From Max'].default_value = 0.78
        noise_bias.inputs['To Min'].default_value = 0.0
        noise_bias.inputs['To Max'].default_value = 0.35
        links.new(noise_tex.outputs['Fac'], noise_bias.inputs['Value'])
        links.new(edge_ramp.outputs['Result'], edge_boost.inputs[0])
        links.new(noise_bias.outputs['Result'], edge_boost.inputs[1])
        links.new(edge_boost.outputs['Value'], mix_var.inputs[0])
        links.new(mix_body.outputs[2], mix_var.inputs[6])
        links.new(mix_var.outputs[2], bsdf.inputs['Base Color'])

        # Roughness: rough_tex + crevice rough up - edge polish
        r_map = nodes.new('ShaderNodeMapRange')
        r_map.inputs['From Min'].default_value = 0.0
        r_map.inputs['From Max'].default_value = 1.0
        r_map.inputs['To Min'].default_value = r_min
        r_map.inputs['To Max'].default_value = r_mid
        links.new(rough_tex.outputs['Color'], r_map.inputs['Value'])

        r_crevice = nodes.new('ShaderNodeMix')
        r_crevice.data_type = 'FLOAT'
        r_crevice.inputs[2].default_value = r_max
        links.new(ao_ramp.outputs['Result'], r_crevice.inputs[0])
        links.new(r_map.outputs['Result'], r_crevice.inputs[3])

        r_edge = nodes.new('ShaderNodeMix')
        r_edge.data_type = 'FLOAT'
        r_edge.inputs[3].default_value = r_min
        links.new(edge_ramp.outputs['Result'], r_edge.inputs[0])
        links.new(r_crevice.outputs[0], r_edge.inputs[2])
        links.new(r_edge.outputs[0], bsdf.inputs['Roughness'])

        # Subtle micro-bump from metal plate scan
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.08
        bump.inputs['Distance'].default_value = 0.00025
        sep = nodes.new('ShaderNodeSeparateColor')
        links.new(norm_tex.outputs['Color'], sep.inputs['Color'])
        links.new(sep.outputs['Red'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        return mat

    def _make_verdigris_iron(self):
        mat = self.surface('Verdigris cast iron', '1e3830', .28, .44)
        tree = mat.node_tree
        nodes, links = tree.nodes, tree.links
        bsdf = nodes['Principled BSDF']

        diff_tex = self._box_tex(tree, 'green_metal_rust/green_metal_rust_diff_2k.jpg', 28.0)
        rough_tex = self._box_tex(tree, 'green_metal_rust/green_metal_rust_rough_2k.jpg', 28.0, non_color=True)
        norm_tex = self._box_tex(tree, 'green_metal_rust/green_metal_rust_nor_gl_2k.jpg', 28.0, non_color=True)

        geom = nodes.new('ShaderNodeNewGeometry')
        edge_ramp = nodes.new('ShaderNodeMapRange')
        edge_ramp.inputs['From Min'].default_value = 0.49
        edge_ramp.inputs['From Max'].default_value = 0.56
        edge_ramp.inputs['To Min'].default_value = 0.0
        edge_ramp.inputs['To Max'].default_value = 0.55
        links.new(geom.outputs['Pointiness'], edge_ramp.inputs['Value'])

        # Tint scan toward rich 18th-c bottle-green painted cast iron, warm bronze worn edges
        tint = nodes.new('ShaderNodeMix')
        tint.data_type = 'RGBA'
        tint.blend_type = 'MULTIPLY'
        tint.inputs[0].default_value = 0.58
        tint.inputs[7].default_value = (*linear_rgb('3f826f'), 1.0)
        links.new(diff_tex.outputs['Color'], tint.inputs[6])

        edge_mix = nodes.new('ShaderNodeMix')
        edge_mix.data_type = 'RGBA'
        edge_mix.inputs[7].default_value = (*linear_rgb('a8854c'), 1.0)
        links.new(edge_ramp.outputs['Result'], edge_mix.inputs[0])
        links.new(tint.outputs[2], edge_mix.inputs[6])
        links.new(edge_mix.outputs[2], bsdf.inputs['Base Color'])

        r_map = nodes.new('ShaderNodeMapRange')
        r_map.inputs['From Min'].default_value = 0.0
        r_map.inputs['From Max'].default_value = 1.0
        r_map.inputs['To Min'].default_value = 0.34
        r_map.inputs['To Max'].default_value = 0.64
        links.new(rough_tex.outputs['Color'], r_map.inputs['Value'])
        links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

        m_map = nodes.new('ShaderNodeMapRange')
        m_map.inputs['From Min'].default_value = 0.0
        m_map.inputs['From Max'].default_value = 0.55
        m_map.inputs['To Min'].default_value = 0.25
        m_map.inputs['To Max'].default_value = 0.72
        links.new(edge_ramp.outputs['Result'], m_map.inputs['Value'])
        links.new(m_map.outputs['Result'], bsdf.inputs['Metallic'])

        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.14
        bump.inputs['Distance'].default_value = 0.00035
        sep = nodes.new('ShaderNodeSeparateColor')
        links.new(norm_tex.outputs['Color'], sep.inputs['Color'])
        links.new(sep.outputs['Red'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        return mat

    def _make_metal(self, name, bright_hex, dark_hex, metallic, r_min, r_max):
        mat = self.surface(name, bright_hex, metallic, (r_min + r_max) * 0.5)
        tree = mat.node_tree
        nodes, links = tree.nodes, tree.links
        bsdf = nodes['Principled BSDF']
        rough_tex = self._box_tex(tree, 'metal_plate_02/metal_plate_02_rough_2k.jpg', 26.0, non_color=True)
        ao = nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 12
        ao.inputs['Distance'].default_value = 0.006
        ao.only_local = True
        mix_c = nodes.new('ShaderNodeMix')
        mix_c.data_type = 'RGBA'
        mix_c.inputs[6].default_value = (*linear_rgb(dark_hex), 1.0)
        mix_c.inputs[7].default_value = (*linear_rgb(bright_hex), 1.0)
        links.new(ao.outputs['AO'], mix_c.inputs[0])
        links.new(mix_c.outputs[2], bsdf.inputs['Base Color'])

        r_map = nodes.new('ShaderNodeMapRange')
        r_map.inputs['To Min'].default_value = r_min
        r_map.inputs['To Max'].default_value = r_max
        links.new(rough_tex.outputs['Color'], r_map.inputs['Value'])
        links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])
        return mat

    def _make_walnut(self, name, along_x=True):
        mat = self.surface(name, '4a2e1d', 0.0, 0.48)
        tree = mat.node_tree
        nodes, links = tree.nodes, tree.links
        bsdf = nodes['Principled BSDF']
        rot = (0.0, 0.0, 0.0) if along_x else (0.0, 0.0, pi * 0.5)
        scale = (8.5, 13.5, 13.5)
        diff_tex = self._box_tex(tree, 'black_walnut_veneer_01/black_walnut_veneer_01_diff_2k.jpg', scale, rot=rot)
        rough_tex = self._box_tex(tree, 'black_walnut_veneer_01/black_walnut_veneer_01_rough_2k.jpg', scale, non_color=True, rot=rot)
        norm_tex = self._box_tex(tree, 'black_walnut_veneer_01/black_walnut_veneer_01_nor_gl_2k.jpg', scale, non_color=True, rot=rot)

        # Warm oiled antique walnut tone + subtle worn edges
        geom = nodes.new('ShaderNodeNewGeometry')
        edge = nodes.new('ShaderNodeMapRange')
        edge.inputs['From Min'].default_value = 0.50
        edge.inputs['From Max'].default_value = 0.56
        edge.inputs['To Min'].default_value = 0.0
        edge.inputs['To Max'].default_value = 0.30
        links.new(geom.outputs['Pointiness'], edge.inputs['Value'])

        warm = nodes.new('ShaderNodeMix')
        warm.data_type = 'RGBA'
        warm.blend_type = 'MULTIPLY'
        warm.inputs[0].default_value = 1.0
        warm.inputs[7].default_value = (*linear_rgb('886a52'), 1.0)
        links.new(diff_tex.outputs['Color'], warm.inputs[6])

        edge_rub = nodes.new('ShaderNodeMix')
        edge_rub.data_type = 'RGBA'
        edge_rub.inputs[7].default_value = (*linear_rgb('68462c'), 1.0)
        links.new(edge.outputs['Result'], edge_rub.inputs[0])
        links.new(warm.outputs[2], edge_rub.inputs[6])
        links.new(edge_rub.outputs[2], bsdf.inputs['Base Color'])

        r_map = nodes.new('ShaderNodeMapRange')
        r_map.inputs['To Min'].default_value = 0.34
        r_map.inputs['To Max'].default_value = 0.60
        links.new(rough_tex.outputs['Color'], r_map.inputs['Value'])
        links.new(r_map.outputs['Result'], bsdf.inputs['Roughness'])

        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.14
        bump.inputs['Distance'].default_value = 0.0003
        sep = nodes.new('ShaderNodeSeparateColor')
        links.new(norm_tex.outputs['Color'], sep.inputs['Color'])
        links.new(sep.outputs['Red'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        return mat

    def _make_enamel(self, name, center_hex, edge_hex, metallic, rough):
        mat = self.surface(name, center_hex, metallic, rough)
        tree = mat.node_tree
        nodes, links = tree.nodes, tree.links
        bsdf = nodes['Principled BSDF']
        ao = nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 12
        ao.inputs['Distance'].default_value = 0.005
        ao.only_local = True
        mix_c = nodes.new('ShaderNodeMix')
        mix_c.data_type = 'RGBA'
        mix_c.inputs[6].default_value = (*linear_rgb(edge_hex), 1.0)
        mix_c.inputs[7].default_value = (*linear_rgb(center_hex), 1.0)
        links.new(ao.outputs['AO'], mix_c.inputs[0])
        links.new(mix_c.outputs[2], bsdf.inputs['Base Color'])
        return mat

    @staticmethod
    def tag_atlas(obj, atlas):
        obj['bakeAtlas'] = atlas
        return obj

    @staticmethod
    def tag_tree(obj, atlas):
        obj['bakeAtlas'] = atlas
        for c in obj.children_recursive:
            if c.type == 'MESH':
                c['bakeAtlas'] = atlas
        return obj

    def stepped_walnut_plinth(self, width, depth, height, rail=.0105):
        """Multi-tiered classical 18th-century walnut plinth with stepped moldings & curved sole."""
        import bmesh
        assert width <= .17 and depth <= .22 and min(width, depth) > rail * 2
        base = self.pivot('WalnutBase', parent=self.root)
        base['footprint'] = [width, depth]
        z0 = 0.0  # Exhibit root is already placed at the 0.018 m paper datum

        # Lower flared base skirt (fits book curvature via paperContact)
        h1 = height * .36
        floor = self.block('Floor', (0, 0, z0 + h1 * .5), (width, depth, h1), self.wood, base)
        bm = bmesh.new()
        bm.from_mesh(floor.data)
        long_edges = [e for e in bm.edges if e.calc_length() > h1 * 1.1]
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=31, use_grid_fill=True)
        bm.to_mesh(floor.data)
        bm.free()
        floor['paperContact'] = True
        self.tag_atlas(floor, 'static_wood')

        # Middle ogee step (inset 2.2 mm)
        h2 = height * .26
        w2, d2 = width - .0044, depth - .0044
        step = self.block('PlinthStep', (0, 0, z0 + h1 + h2 * .5), (w2, d2, h2), self.wood, base)
        step_bev = step.modifiers.new('StepOgee', 'BEVEL')
        step_bev.width, step_bev.segments = .0006, 3
        self.tag_atlas(step, 'static_wood')

        # Fine inlaid brass reveal fillet along the molding waist
        fillet_w, fillet_d = w2 + .0003, d2 + .0003
        fillet = self.block('PlinthBrassReveal', (0, 0, z0 + h1 + .00035), (fillet_w, fillet_d, .0007), self.brass, base)
        self.tag_atlas(fillet, 'static_metal')

        # Upper mitered walnut rails around a recessed oiled deck
        h3 = height * .38
        z_top = z0 + h1 + h2
        w3, d3 = width - .0072, depth - .0072
        deck = self.block('InsetDeck', (0, 0, z_top + h3 * .35), (w3 - rail * 1.8, d3 - rail * 1.8, h3 * .70), self.wood, base)
        self.tag_atlas(deck, 'static_wood')
        for sign, end in [(-1, 'A'), (1, 'B')]:
            cr = self.block('CrossRail' + end, (0, sign * (d3 - rail) * .5, z_top + h3 * .5), (w3, rail, h3), self.wood, base)
            sr = self.block('SideRail' + end, (sign * (w3 - rail) * .5, 0, z_top + h3 * .5), (rail, d3 - 2 * rail, h3), self.wood_y, base)
            for b in (cr, sr):
                bevel = b.modifiers.new('RailBevel', 'BEVEL')
                bevel.width, bevel.segments = .0005, 2
                self.tag_atlas(b, 'static_wood')
        return base

    def ornate_cast_bracket(self, name, center_x, center_y, z0, z1, span_x, depth_y, mat=None, parent=None, atlas='static_metal'):
        """Curved 18th-century arched cast-iron support bracket with brass sole pads & bolts."""
        mat = mat or self.cast_iron
        grp = self.pivot(name, (center_x, center_y, 0), parent or self.root)
        h = z1 - z0
        # Build symmetric arched side legs + central web ring as smooth extruded profile
        # Leg profile in XZ plane
        steps = 12
        for side in (-1, 1):
            pts = []
            for i in range(steps + 1):
                t = i / steps
                # Swept concave-to-convex curve from wide foot to dial/bearing waist
                x_out = side * (span_x * .5 * (1 - .38 * (t ** .75)))
                x_in = side * (span_x * .22 * (1 - .55 * t))
                z = z0 + .0016 + (h - .0016) * t
                pts.append((x_out, x_in, z))
            verts = []
            for xo, xi, z in pts:
                verts.extend([(xo, -depth_y * .5, z), (xi, -depth_y * .5, z),
                              (xi, depth_y * .5, z), (xo, depth_y * .5, z)])
            faces = []
            for i in range(steps):
                a, b = i * 4, (i + 1) * 4
                for k in range(4):
                    nk = (k + 1) % 4
                    faces.append((a + k, a + nk, b + nk, b + k))
            faces.append((0, 3, 2, 1))
            last = steps * 4
            faces.append((last, last + 1, last + 2, last + 3))
            mesh = bpy.data.meshes.new(f'{name}_leg_{side}')
            mesh.from_pydata(verts, [], faces)
            mesh.update()
            leg = bpy.data.objects.new(mesh.name, mesh)
            self.scene.collection.objects.link(leg)
            self.part(leg, mesh.name, mat, grp)
            self.tag_atlas(leg, atlas)

            # Bolted brass sole pad + hex fastener
            pad_x = side * span_x * .36
            pad = self.block(f'{name}_foot_{side}', (pad_x, 0, z0 + .0008), (span_x * .30, depth_y * 1.45, .0016), self.brass, grp)
            bolt = self.cylinder(f'{name}_bolt_{side}', (pad_x, -depth_y * .38, z0 + .0019), .0009, .0007, self.steel, grp, sides=6)
            self.tag_atlas(pad, atlas)
            self.tag_atlas(bolt, atlas)

        # Curved cross-bridge bar linking the legs near 65% height
        bridge = self.block(f'{name}_bridge', (0, 0, z0 + h * .55), (span_x * .44, depth_y * .85, .0022), mat, grp)
        self.tag_atlas(bridge, atlas)
        return grp

    def turned_gourd_handle(self, name, start, end, max_radius, wood_mat=None, brass_mat=None, parent=None, atlas='dynamic_brass'):
        """Lathe-turned 18th-century gourd wooden grip with brass collar & end finial."""
        wood_mat = wood_mat or self.wood
        brass_mat = brass_mat or self.brass_bright
        a, b = Vector(start), Vector(end)
        axis = b - a
        length = axis.length
        grp = self.pivot(name, a, parent or self.root)
        grp.rotation_euler = axis.to_track_quat('Z', 'Y').to_euler()

        # Turned profile along Z in [0, length]
        profile = [
            (0.00 * length, max_radius * .48),
            (0.08 * length, max_radius * .55),
            (0.14 * length, max_radius * .78),
            (0.28 * length, max_radius * 1.00),
            (0.45 * length, max_radius * .86),
            (0.60 * length, max_radius * .62),
            (0.75 * length, max_radius * .76),
            (0.90 * length, max_radius * .92),
            (0.98 * length, max_radius * .58),
            (1.00 * length, max_radius * .35),
        ]
        segs = 36
        verts = [(r * cos(i * 2 * pi / segs), r * sin(i * 2 * pi / segs), z) for z, r in profile for i in range(segs)]
        faces = [(row * segs + i, row * segs + (i + 1) % segs, (row + 1) * segs + (i + 1) % segs, (row + 1) * segs + i)
                 for row in range(len(profile) - 1) for i in range(segs)]
        faces.append(tuple(reversed(range(segs))))
        faces.append(tuple(range(len(verts) - segs, len(verts))))
        mesh = bpy.data.meshes.new(name + '_grip')
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        for f in mesh.polygons:
            f.use_smooth = len(f.vertices) == 4
        grip = bpy.data.objects.new(mesh.name, mesh)
        self.scene.collection.objects.link(grip)
        self.part(grip, mesh.name, wood_mat, grp)
        self.tag_atlas(grip, atlas)

        ferrule = self.cylinder(name + '_ferrule', (0, 0, .05 * length), max_radius * .60, .10 * length, brass_mat, grp, sides=32)
        finial = self.cylinder(name + '_finial', (0, 0, 1.02 * length), max_radius * .48, .08 * length, brass_mat, grp, sides=24)
        self.tag_atlas(ferrule, atlas)
        self.tag_atlas(finial, atlas)
        return grp

    def forged_crank_arm(self, name, hub_pt, pin_pt, r_hub, r_pin, thick, mat=None, parent=None, atlas='dynamic_brass'):
        """Tapered forged brass crank arm with circular end bosses."""
        mat = mat or self.brass
        a, b = Vector(hub_pt), Vector(pin_pt)
        grp = self.pivot(name, (0, 0, 0), parent or self.root)
        mid = (a + b) * .5
        vec = b - a
        arm = self.block(name + '_arm', mid, (thick, r_hub * 1.15, vec.length), mat, grp)
        arm.rotation_euler = vec.to_track_quat('Z', 'Y').to_euler()
        b_hub = self.cylinder(name + '_hub', a, r_hub, thick * 1.35, mat, grp, axis='X', sides=32)
        b_pin = self.cylinder(name + '_pin', b, r_pin, thick * 1.25, mat, grp, axis='X', sides=32)
        for o in (arm, b_hub, b_pin):
            self.tag_atlas(o, atlas)
        return grp

    def knurled_thumbscrew(self, name, center, axis='Y', radius=.0035, thickness=.0022, mat=None, parent=None, atlas='static_metal'):
        """Fluted/knurled 18th-century brass thumb wheel with stepped collar."""
        mat = mat or self.brass_bright
        grp = self.pivot(name, center, parent or self.root)
        if axis == 'X':
            grp.rotation_euler.y = pi / 2
        elif axis == 'Y':
            grp.rotation_euler.x = pi / 2
        flutes = 48
        verts, faces = [], []
        for z in (-thickness * .5, thickness * .5):
            for i in range(flutes):
                a = i * 2 * pi / flutes
                r = radius * (1.0 if i % 2 == 0 else .91)
                verts.append((r * cos(a), r * sin(a), z))
        for i in range(flutes):
            j = (i + 1) % flutes
            faces.append((i, j, flutes + j, flutes + i))
        faces.append(tuple(reversed(range(flutes))))
        faces.append(tuple(range(flutes, 2 * flutes)))
        mesh = bpy.data.meshes.new(name + '_wheel')
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        wheel = bpy.data.objects.new(mesh.name, mesh)
        self.scene.collection.objects.link(wheel)
        self.part(wheel, mesh.name, mat, grp)
        self.tag_atlas(wheel, atlas)
        collar = self.cylinder(name + '_collar', (0, 0, -thickness * .8), radius * .48, thickness * .8, self.brass, grp, sides=24)
        self.tag_atlas(collar, atlas)
        return grp

    def revolved_annulus(self, name, profile_rz, mat, parent=None, segs=64, atlas='static_metal'):
        """Watertight revolved brass/enamel bezel or ring from an (r, z) cross-section loop."""
        import bmesh
        n_p = len(profile_rz)
        verts = []
        for s in range(segs):
            a = s * 2 * pi / segs
            ca, sa = cos(a), sin(a)
            for r, z in profile_rz:
                verts.append((r * ca, r * sa, z))
        faces = []
        for s in range(segs):
            ns = (s + 1) % segs
            for i in range(n_p):
                ni = (i + 1) % n_p
                faces.append((s * n_p + i, ns * n_p + i, ns * n_p + ni, s * n_p + ni))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces:
            # Smooth radially curved surfaces; crisp flat end bevels when adjacent face normals differ > 35 deg
            f.smooth = True
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        self.scene.collection.objects.link(obj)
        self.part(obj, name, mat, parent or self.root)
        self.tag_atlas(obj, atlas)
        return obj

    def antique_brass_plaque(self, text, center, width, height, font_path=None, parent=None, atlas='static_metal', node_name='EngravedPlate'):
        """Aged brass plaque with corner dome rivets & crisp serif engraved Chinese lettering."""
        plaque = self.pivot(node_name, center, parent or self.root)
        thick = .0016
        body = self.block(node_name + '_plate', (0, 0, 0), (width, height, thick), self.brass, plaque)
        bev = body.modifiers.new('PlateBevel', 'BEVEL')
        bev.width, bev.segments = .00035, 2
        self.tag_atlas(body, atlas)

        # Corner dome rivets
        for sx in (-1, 1):
            for sy in (-1, 1):
                rv = self.cylinder(f'{node_name}_rivet_{sx}_{sy}',
                                   (sx * width * .435, sy * height * .31, thick * .52),
                                   .00085, .0006, self.brass_bright, plaque, sides=20)
                self.tag_atlas(rv, atlas)

        # Dark recessed etched field + crisp inlaid serif lettering
        recess = self.block(node_name + '_field', (0, 0, thick * .46), (width * .80, height * .76, .00022), self.engraving, plaque)
        self.tag_atlas(recess, atlas)

        fpath = Path(font_path) if font_path else self.FONT_SERIF_CN
        font = bpy.data.fonts.load(str(fpath)) if fpath.is_file() else None
        curve = bpy.data.curves.new(node_name + '_type', 'FONT')
        if font:
            curve.font = font
        curve.body, curve.align_x, curve.align_y = text, 'CENTER', 'CENTER'
        curve.size = min(height * .58, width * .74 / max(1, len(text)) * 1.05)
        curve.extrude = .00012
        glyph = bpy.data.objects.new(node_name + '_text', curve)
        self.scene.collection.objects.link(glyph)
        glyph.parent, glyph.location = plaque, (0, 0, thick * .52)
        bpy.ops.object.select_all(action='DESELECT')
        glyph.select_set(True)
        bpy.context.view_layer.objects.active = glyph
        bpy.ops.object.convert(target='MESH')
        glyph.data.materials.append(self.brass_bright)
        self.tag_atlas(glyph, atlas)
        return plaque

    def _setup_optix(self, samples=24):
        self.scene.render.engine = 'CYCLES'
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'OPTIX'
        prefs.refresh_devices()
        for d in prefs.devices:
            d.use = (d.type == 'OPTIX')
        self.scene.cycles.device = 'GPU' if any(d.use for d in prefs.devices) else 'CPU'
        self.scene.cycles.samples = samples
        self.scene.cycles.use_denoising = True
        self.scene.cycles.bake_type = 'NORMAL'
        self.scene.render.bake.use_pass_direct = False
        self.scene.render.bake.use_pass_indirect = False
        self.scene.render.bake.use_pass_color = True
        self.scene.render.bake.use_selected_to_active = False

    def _reroute_for_channel(self, mat, channel):
        """Temporarily route linear BaseColor / Roughness / Metallic / LocalAO into Emission for unclipped baking."""
        tree = mat.node_tree
        nodes, links = tree.nodes, tree.links
        bsdf = nodes.get('Principled BSDF')
        out = nodes.get('Material Output')
        if not bsdf or not out:
            return
        # Clean previous temp nodes
        for n in list(nodes):
            if n.name.startswith('__BAKE_'):
                nodes.remove(n)

        if channel == 'RESTORE':
            links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
            return

        emit = nodes.new('ShaderNodeEmission')
        emit.name = '__BAKE_EMIT'
        emit.inputs['Strength'].default_value = 1.0
        links.new(emit.outputs['Emission'], out.inputs['Surface'])

        if channel == 'LOCAL_AO':
            ao = nodes.new('ShaderNodeAmbientOcclusion')
            ao.name = '__BAKE_LOCAL_AO'
            ao.samples = 16
            ao.only_local = True
            ao.inputs['Distance'].default_value = 0.0065
            links.new(ao.outputs['AO'], emit.inputs['Color'])
            return

        socket_name = {'BASE': 'Base Color', 'ROUGH': 'Roughness', 'METAL': 'Metallic'}[channel]
        sock = bsdf.inputs[socket_name]
        if sock.is_linked:
            src = sock.links[0].from_socket
            links.new(src, emit.inputs['Color'])
        else:
            v = sock.default_value
            emit.inputs['Color'].default_value = v if hasattr(v, '__len__') else (v, v, v, 1.0)

    def _save_image_bytes(self, img, path, fmt='PNG', quality=90):
        path.parent.mkdir(parents=True, exist_ok=True)
        settings = self.scene.render.image_settings
        settings.file_format = fmt
        settings.color_mode = 'RGB'
        settings.color_depth = '8'
        if fmt == 'JPEG':
            settings.quality = quality
        img.save_render(str(path), scene=self.scene)

    def _wire_gltf_pbr_material(self, name, finish, img_base, img_orm, img_norm):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        mat['museumFinish'] = finish
        tree = mat.node_tree
        nodes, links = tree.nodes, tree.links
        bsdf = nodes['Principled BSDF']

        t_base = nodes.new('ShaderNodeTexImage')
        t_base.image = img_base
        links.new(t_base.outputs['Color'], bsdf.inputs['Base Color'])

        t_orm = nodes.new('ShaderNodeTexImage')
        t_orm.image = img_orm
        sep = nodes.new('ShaderNodeSeparateColor')
        links.new(t_orm.outputs['Color'], sep.inputs['Color'])
        links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])

        # Wire Red channel to glTF Material Output Occlusion socket
        gltf_group = bpy.data.node_groups.get('glTF Material Output')
        if gltf_group is None:
            gltf_group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
            gltf_group.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        occ_node = nodes.new('ShaderNodeGroup')
        occ_node.node_tree = gltf_group
        links.new(sep.outputs['Red'], occ_node.inputs['Occlusion'])

        t_norm = nodes.new('ShaderNodeTexImage')
        t_norm.image = img_norm
        nmap = nodes.new('ShaderNodeNormalMap')
        links.new(t_norm.outputs['Color'], nmap.inputs['Color'])
        links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
        return mat

    def export_baked_glb(self, path, atlas_specs=None, cache_dir=None, samples=16):
        """Bake real Cycles OptiX 2K PBR texture atlases (BaseColor, Normal, ORM) and export GLB."""
        import numpy as np
        atlas_specs = atlas_specs or {
            'static_metal': {'res': 1536, 'ao': 'static'},
            'static_wood': {'res': 1024, 'ao': 'static'},
            'dynamic_brass': {'res': 1024, 'ao': 'local'},
            'nature': {'res': 1536, 'ao': 'static'},
        }
        path = Path(path).resolve()
        cache_dir = Path(cache_dir) if cache_dir else (ROOT / 'work/bake-cache' / path.stem)
        cache_dir.mkdir(parents=True, exist_ok=True)
        self._setup_optix(samples=samples)

        all_meshes = [o for o in self.root.children_recursive if o.type == 'MESH']
        for o in all_meshes:
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            for mod in list(o.modifiers):
                bpy.ops.object.modifier_apply(modifier=mod.name)
            # Smooth shaded curved parts get clean normals
            if o.data.polygons and any(p.use_smooth for p in o.data.polygons):
                pass
        bpy.context.view_layer.update()

        # Partition meshes by bakeAtlas (skip None / unbaked optical & planet meshes)
        groups = {}
        for o in all_meshes:
            atlas = o.get('bakeAtlas', None)
            if atlas is None:
                continue
            if len(o.data.polygons) == 0:
                continue
            groups.setdefault(atlas, []).append(o)

        static_atlases = {k for k, v in atlas_specs.items() if v.get('ao') == 'static'}

        for atlas_name, objs in groups.items():
            from mathutils import Matrix
            spec = atlas_specs.get(atlas_name, {'res': 1024, 'ao': 'local'})
            res = spec['res']
            ao_mode = spec.get('ao', 'local')

            # 1. Pack clean non-overlapping UVs across the whole atlas group
            for o in objs:
                for uv in list(o.data.uv_layers):
                    o.data.uv_layers.remove(uv)
                o.data.uv_layers.new(name='UVMap')
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.uv.smart_project(angle_limit=radians_safe(62), island_margin=0.008, correct_aspect=True)
            bpy.ops.object.mode_set(mode='OBJECT')

            # Clone unique materials per atlas so baking mutations never leak across atlases
            orig_to_bake = {}
            for o in objs:
                for idx, m in enumerate(o.data.materials):
                    if not m:
                        continue
                    if m not in orig_to_bake:
                        clone = m.copy()
                        clone['museumFinish'] = m.get('museumFinish', 'enamel')
                        orig_to_bake[m] = clone
                    o.data.materials[idx] = orig_to_bake[m]
            mats = list(orig_to_bake.values())

            # Build ONE merged temporary bake_proxy mesh so Cycles syncs once per pass instead of once per object
            copies = []
            temp_meshes = []
            for idx, o in enumerate(objs):
                me = o.data.copy()
                mat_xform = o.matrix_world.copy()
                if ao_mode == 'local':
                    mat_xform = Matrix.Translation((idx * 2.0, 0.0, 0.0)) @ mat_xform
                me.transform(mat_xform)
                temp_meshes.append(me)
                c = bpy.data.objects.new(f'__BAKE_PROXY_{idx}', me)
                self.scene.collection.objects.link(c)
                copies.append(c)

            bpy.ops.object.select_all(action='DESELECT')
            for c in copies:
                c.select_set(True)
            bpy.context.view_layer.objects.active = copies[0]
            if len(copies) > 1:
                bpy.ops.object.join()
            bake_proxy = bpy.context.view_layer.objects.active
            for me in temp_meshes:
                if me.users == 0:
                    bpy.data.meshes.remove(me)

            # Create bake image buffers
            img_base = bpy.data.images.new(f'{atlas_name}_base', res, res, alpha=False, float_buffer=False)
            img_base.colorspace_settings.name = 'sRGB'
            img_rough = bpy.data.images.new(f'{atlas_name}_rough', res, res, alpha=False, float_buffer=False)
            img_rough.colorspace_settings.name = 'Non-Color'
            img_metal = bpy.data.images.new(f'{atlas_name}_metal', res, res, alpha=False, float_buffer=False)
            img_metal.colorspace_settings.name = 'Non-Color'
            img_ao = bpy.data.images.new(f'{atlas_name}_ao', res, res, alpha=False, float_buffer=False)
            img_ao.colorspace_settings.name = 'Non-Color'
            img_norm = bpy.data.images.new(f'{atlas_name}_norm', res, res, alpha=False, float_buffer=False)
            img_norm.colorspace_settings.name = 'Non-Color'

            bake_tex_nodes = {}
            for m in mats:
                nodes = m.node_tree.nodes
                t = nodes.new('ShaderNodeTexImage')
                t.name = 'TARGET_IMG_NODE'
                nodes.active = t
                t.select = True
                bake_tex_nodes[m] = t

            def set_target(target_img):
                for m, t in bake_tex_nodes.items():
                    for n in m.node_tree.nodes:
                        n.select = False
                    t.image = target_img
                    t.select = True
                    m.node_tree.nodes.active = t

            # Configure visibility for single-proxy baking:
            # Always hide original objs (avoid self-Z-fighting against bake_proxy).
            # In static AO mode keep other static atlases visible for contact AO, hide dynamic parts.
            # In local AO mode hide all original meshes so dynamic parts isolate cleanly.
            prev_hide = {}
            obj_set = set(objs)
            for o in all_meshes:
                prev_hide[o] = o.hide_render
                if o in obj_set:
                    o.hide_render = True
                elif ao_mode == 'static':
                    if o.get('bakeAtlas') not in static_atlases:
                        o.hide_render = True
                else:
                    o.hide_render = True

            # Select ONLY bake_proxy as active object for baking
            bpy.ops.object.select_all(action='DESELECT')
            bake_proxy.select_set(True)
            bpy.context.view_layer.objects.active = bake_proxy

            # Bake BaseColor, Roughness, Metallic via Emission (4 samples, no denoise = crisp text & fast)
            self.scene.cycles.samples = 4
            self.scene.cycles.use_denoising = False
            for ch, target in [('BASE', img_base), ('ROUGH', img_rough), ('METAL', img_metal)]:
                for m in mats:
                    self._reroute_for_channel(m, ch)
                set_target(target)
                bpy.ops.object.bake(type='EMIT', use_clear=True, margin=6)

            # Bake AO
            self.scene.cycles.samples = samples
            self.scene.cycles.use_denoising = True
            if ao_mode == 'static':
                for m in mats:
                    self._reroute_for_channel(m, 'RESTORE')
                set_target(img_ao)
                bpy.ops.object.bake(type='AO', use_clear=True, margin=6)
            else:
                for m in mats:
                    self._reroute_for_channel(m, 'LOCAL_AO')
                set_target(img_ao)
                bpy.ops.object.bake(type='EMIT', use_clear=True, margin=6)

            # Bake Tangent Normal
            self.scene.cycles.samples = 1
            self.scene.cycles.use_denoising = False
            for m in mats:
                self._reroute_for_channel(m, 'RESTORE')
            set_target(img_norm)
            bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', use_clear=True, margin=6)

            # Delete temporary bake_proxy and restore object render visibility
            proxy_mesh = bake_proxy.data
            bpy.data.objects.remove(bake_proxy, do_unlink=True)
            if proxy_mesh.users == 0:
                bpy.data.meshes.remove(proxy_mesh)
            for o, hidden in prev_hide.items():
                o.hide_render = hidden

            # Validate non-blank bakes & pack ORM (R=AO, G=Roughness, B=Metallic)
            n_px = res * res * 4
            p_base = np.empty(n_px, dtype=np.float32); img_base.pixels.foreach_get(p_base)
            base_mean = float(p_base.reshape((res, res, 4))[..., :3].mean())
            if base_mean <= 0.015:
                raise RuntimeError(f'Blank BaseColor bake on atlas {atlas_name}: mean={base_mean:.5f}')
            p_norm_chk = np.empty(n_px, dtype=np.float32); img_norm.pixels.foreach_get(p_norm_chk)
            norm_b_mean = float(p_norm_chk.reshape((res, res, 4))[..., 2].mean())
            if norm_b_mean <= 0.70:
                raise RuntimeError(f'Invalid Normal bake on atlas {atlas_name}: B mean={norm_b_mean:.5f}')
            p_ao = np.empty(n_px, dtype=np.float32); img_ao.pixels.foreach_get(p_ao)
            p_ro = np.empty(n_px, dtype=np.float32); img_rough.pixels.foreach_get(p_ro)
            ro_mean = float(p_ro.reshape((res, res, 4))[..., 0].mean())
            if ro_mean <= 0.01:
                raise RuntimeError(f'Blank Roughness bake on atlas {atlas_name}: mean={ro_mean:.5f}')
            p_me = np.empty(n_px, dtype=np.float32); img_metal.pixels.foreach_get(p_me)
            orm = np.ones((res, res, 4), dtype=np.float32)
            orm[..., 0] = p_ao.reshape((res, res, 4))[..., 0]
            orm[..., 1] = p_ro.reshape((res, res, 4))[..., 0]
            orm[..., 2] = p_me.reshape((res, res, 4))[..., 0]
            img_orm = bpy.data.images.new(f'{atlas_name}_orm', res, res, alpha=False, float_buffer=False)
            img_orm.colorspace_settings.name = 'Non-Color'
            img_orm.pixels.foreach_set(orm.ravel())

            # Save compressed JPEG to cache_dir before freeing temp bake clones & buffers
            f_base = cache_dir / f'{atlas_name}_base.jpg'
            f_orm = cache_dir / f'{atlas_name}_orm.jpg'
            f_norm = cache_dir / f'{atlas_name}_norm.jpg'
            self._save_image_bytes(img_base, f_base, fmt='JPEG', quality=89)
            self._save_image_bytes(img_orm, f_orm, fmt='JPEG', quality=92)
            self._save_image_bytes(img_norm, f_norm, fmt='JPEG', quality=94)

            packed_base = bpy.data.images.load(str(f_base)); packed_base.colorspace_settings.name = 'sRGB'; packed_base.pack()
            packed_orm = bpy.data.images.load(str(f_orm)); packed_orm.colorspace_settings.name = 'Non-Color'; packed_orm.pack()
            packed_norm = bpy.data.images.load(str(f_norm)); packed_norm.colorspace_settings.name = 'Non-Color'; packed_norm.pack()

            # Build per-finish baked export materials sharing the 3 packed atlas images
            export_mats = {}
            for m in mats:
                finish = m.get('museumFinish', 'enamel')
                if finish not in export_mats:
                    export_mats[finish] = self._wire_gltf_pbr_material(
                        f'Baked_{atlas_name}_{finish}', finish, packed_base, packed_orm, packed_norm
                    )
            for o in objs:
                for idx, m in enumerate(o.data.materials):
                    if m:
                        finish = m.get('museumFinish', 'enamel')
                        o.data.materials[idx] = export_mats[finish]

            for m in mats:
                bpy.data.materials.remove(m)
            for im in (img_base, img_rough, img_metal, img_ao, img_orm, img_norm):
                bpy.data.images.remove(im)
            print(f'[BAKE] {atlas_name} ({len(objs)} meshes, {res}px) -> ORM + Base + Normal packed', flush=True)

        bpy.ops.object.select_all(action='DESELECT')
        for o in [self.root, *self.root.children_recursive]:
            o.select_set(True)
        path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=str(path), export_format='GLB', use_selection=True,
            export_yup=True, export_extras=True, export_animations=False,
            export_image_format='AUTO', export_materials='EXPORT',
        )
        print(f'[GLB] Exported {path} ({path.stat().st_size / 1e6:.2f} MB)', flush=True)


def radians_safe(deg):
    return deg * pi / 180.0

