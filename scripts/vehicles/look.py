"""Stills of a sculpted vehicle, for judging it: Blender's own renderer and one of its street skies."""
import bpy, math, os, glob
import numpy as np
from mathutils import Vector, Matrix

MATS = {  # colour multiplies the part's own; roughness, metal, coat
    'fleetPaint': (0.28, 0.3, 1), 'trim': (0.55, 0, 0), 'chrome': (0.12, 1, 0), 'carGlass': (0.02, 0, 0), 'tyre': (0.85, 0, 0),
    'headlamp': (0.05, 0, 0), 'taillamp': (0.1, 0, 0), 'amber': (0.1, 0, 0), 'cloth': (0.95, 0, 0), 'rim': (0.35, 0.8, 0), 'lens': (0.02, 0, 0),
    'glassware': (0.02, 0, 0), 'mirror': (0.05, 0, 0), 'beaconBlue': (0.1, 0, 0), 'beaconRed': (0.1, 0, 0)}


def lin(c):
    v = [((c >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]


def build(parts, tint):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    made = {}
    root = bpy.data.objects.new('root', None)
    bpy.context.collection.objects.link(root)
    for i, p in enumerate(parts):
        many = isinstance(p.col, np.ndarray)
        key = (p.mat, 'many') if many else (p.mat, p.col)
        if key not in made:
            m = bpy.data.materials.new(str(key)); m.use_nodes = True
            b = m.node_tree.nodes['Principled BSDF']
            r, metal, coat = MATS.get(p.mat, (0.5, 0, 0))
            c = [1, 1, 1] if many else lin(p.col)
            if p.mat == 'carGlass' and many:
                c = lin(0x1a2226)
            if p.mat == 'taillamp' and not many:
                c = lin(0xc01820)
            if p.mat == 'fleetPaint':
                c = [a * t for a, t in zip(c, lin(tint))]
            b.inputs['Base Color'].default_value = (*c, 1)
            b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
            if p.mat in ('carGlass', 'lens', 'glassware'):
                b.inputs['Alpha'].default_value = 0.42 if p.mat == 'carGlass' else 0.2
            if p.mat == 'headlamp':
                b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = 0.4
            if many:
                at, mix = m.node_tree.nodes.new('ShaderNodeVertexColor'), m.node_tree.nodes.new('ShaderNodeMixRGB')
                at.layer_name, mix.blend_type = 'c', 'MULTIPLY'
                mix.inputs[0].default_value = 1; mix.inputs[1].default_value = (*c, 1)
                m.node_tree.links.new(at.outputs[0], mix.inputs[2]); m.node_tree.links.new(mix.outputs[0], b.inputs['Base Color'])
            made[key] = m
        me = bpy.data.meshes.new(p.mat)
        me.from_pydata(p.v.tolist(), [], p.t.tolist())
        me.normals_split_custom_set_from_vertices(p.n.tolist())
        if many:
            a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', np.array([(*lin(int(x)), 1) for x in p.col], 'f4').ravel())
        me.materials.append(made[key])
        o = bpy.data.objects.new(p.mat, me); o.parent = root
        bpy.context.collection.objects.link(o)
    root.rotation_euler = (math.pi / 2, 0, 0)


def shoot(out, views, size=(900, 560), samples=20):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
        for d in pr.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print('cpu', e)
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    sky = glob.glob(os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'studiolights', 'world', 'city.exr'))[0]
    t = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(sky)
    w.node_tree.links.new(t.outputs[0], w.node_tree.nodes['Background'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object
    gm = bpy.data.materials.new('road'); gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.09, 0.095, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7
    g.data.materials.append(gm)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam
    for name, eye, at, lens in views:  # game space
        T = lambda p: Vector((p[0], -p[2], p[1]))
        cam.location = T(eye); cam.data.lens = lens
        cam.rotation_euler = (T(at) - T(eye)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{out}-{name}.png'
        bpy.ops.render.render(write_still=True)


def wheels(m, c):
    """Stand-ins for the wheels, which the game draws itself."""
    from shape import lathe, Part, place
    out = []
    w = getattr(m, 'RIMS', None)
    for a in m.AXLES:
        for s in (-1, 1):
            for mat, g, col in (w or rim)(m.R):
                x = c.track if hasattr(c, 'track') else .775
                out.append(Part(mat, *place(g, (s * x, m.R, a - m.L / 2), x=(s, 0, 0)), col))
    return out


def rim(r):
    from shape import lathe
    t, q = .105, r * .64
    return [('tyre', lathe([(-t * .8, q), (-t, q + .02), (-t * 1.02, r * .85), (-t * .8, r * .98), (-t * .6, r), (t * .6, r), (t * .8, r * .98), (t * 1.02, r * .85), (t, q + .02), (t * .8, q)], 48), 0x1a1a1b),
            ('rim', lathe([(t * .8, q), (t * .86, q * .97), (t * .6, q * .9), (t * .35, q * .8), (t * .55, q * .62), (t * .5, q * .4), (t * .62, q * .3), (t * .7, .0001)], 40), 0xb4b8bc)]
