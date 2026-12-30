"""Contact sheet for checking models.  blender -b -P blender/sheet.py -- out.png cols size names..."""
import bpy, sys, os, math
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
a = sys.argv[sys.argv.index('--') + 1:]
out, cols, size, names = a[0], int(a[1]), int(a[2]), a[3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
gap = 3.2
rows = math.ceil(len(names) / cols)
for i, n in enumerate(names):
    clip = None
    if '@' in n: n, clip = n.split('@')
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{HERE}/out/{n}.glb')
    new = [o for o in bpy.data.objects if o not in before]
    if clip:
        c, fr = clip.split(':')
        for o in new:
            if o.animation_data:
                for t in o.animation_data.nla_tracks:
                    t.mute = not t.name.startswith(c)
                    for st in t.strips:  # line every model up on frame 200
                        d = 200 - int(fr) - st.frame_start
                        st.frame_end += d; st.frame_start += d
                o.animation_data.action = None
        sc.frame_set(200)
    else:
        for o in new:
            if o.animation_data:
                o.animation_data_clear()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.evaluated_get(dg).bound_box]
    lo = Vector([min(p[k] for p in pts) for k in range(3)]); hi = Vector([max(p[k] for p in pts) for k in range(3)])
    s = 2.7 / max((hi - lo).x, (hi - lo).z, (hi - lo).y * 0.8)
    root = bpy.data.objects.new('r', None); sc.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    r, c = divmod(i, cols)
    root.scale = (s,) * 3
    root.rotation_euler = (math.radians(18), 0, math.radians(0))
    ctr = (lo + hi) / 2 * s
    R = root.rotation_euler.to_matrix()
    root.location = Vector((c * gap, 0, -r * gap)) - R @ ctr
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
cam.type = 'ORTHO'; cam.ortho_scale = max(cols, rows) * gap
co.location = ((cols - 1) * gap / 2, -40, -(rows - 1) * gap / 2); co.rotation_euler = (math.pi / 2, 0, 0)
for rot, e, col in (((0.8, 0.1, 0.7), 3.2, (1, .95, .88)), ((1.2, 0, -1.2), 1.2, (.7, .75, 1))):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = col; o = bpy.data.objects.new('s', l); o.rotation_euler = rot; sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.22, .24, .4, 1)
sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples = 16
sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x, sc.render.resolution_y = cols * size, rows * size
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
