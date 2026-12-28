import sys;exec(open('/home/claude/film/scene.py').read())   # light falling on the metal parts, which the first bake leaves black
which=sys.argv[1];hallway();tunnel();plaza();world()
with bpy.data.libraries.load(f'/home/claude/film/s_{which}.blend') as (a,b):b.objects=a.objects
o=b.objects[0];ME=[i for i,m in enumerate(o.data.materials) if m.name.split('.')[0] in('duct','steel')]
bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index not in ME],context='FACES');me=bpy.data.meshes.new('m');bm.to_mesh(me);n=bpy.data.objects.new('m',me);S.collection.objects.link(n)
for m in o.data.materials:me.materials.append(m)
for x in list(COL['hall'].objects)+list(COL['plaza'].objects):
    if x.type=='MESH' and x.data.materials and x.data.materials[0] and x.data.materials[0].name in('duct','steel'):x.hide_render=True
im=bpy.data.images.new('L',4096,4096,float_buffer=True)
g=mat('gmetal',(.6,.6,.6),.6);nn=g.node_tree.nodes.new('ShaderNodeTexImage');nn.image=im;g.node_tree.nodes.active=nn
for i in range(len(me.materials)):me.materials[i]=g
C=S.cycles;C.samples=24;C.max_bounces=4;C.diffuse_bounces=3;C.use_light_tree=True;C.sample_clamp_indirect=5;b=S.render.bake;b.use_pass_direct=b.use_pass_indirect=True;b.use_pass_color=False;bpy.context.view_layer.objects.active=n;n.select_set(True);bpy.ops.object.bake(type='DIFFUSE',margin=5,use_clear=True)
im.filepath_raw=f'/home/claude/film/lmm_{which}.exr';im.file_format='OPEN_EXR';im.save();print('ok')
