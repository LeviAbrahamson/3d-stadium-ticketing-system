"""Joins everything that does not move into one mesh per room and stores the light that falls on it."""
import sys,time;exec(open('/home/claude/film/scene.py').read())
which=sys.argv[1];RES=int(sys.argv[2]);SPP=int(sys.argv[3]);t0=time.time()
hallway();tunnel();plaza();world()
SKIP=('bulb','warm','cool','neon','neong','foam','beer','bot','glassd','p_','img_','lamp','chrome','glow','pane')
def ok(o):return o.type=='MESH' and o.name[:6]!='person' and o.data.materials and not o.data.materials[0].name.startswith(SKIP)
C=COL['hall' if which=='hall' else 'plaza'];L=[o for o in C.objects if ok(o)];bpy.context.view_layer.update()
print(len(L),'pieces')
for o in bpy.context.selected_objects:o.select_set(False)
for o in L:o.data=o.data.copy() if o.data.users>1 else o.data;o.select_set(True)
bpy.context.view_layer.objects.active=L[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join();o=bpy.context.object;o.name='S_'+which;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
me=o.data;[me.uv_layers.remove(u) for u in list(me.uv_layers)];uv=me.uv_layers.new(name='LM');me.uv_layers.active=uv
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
# drop faces nobody can see: undersides below the floor
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0.0,scale_to_bounds=False,area_weight=0)
bpy.ops.uv.pack_islands(margin_method='FRACTION',margin=1.5/RES,rotate=True,shape_method='AABB')
bpy.ops.object.mode_set(mode='OBJECT');print('unwrapped',len(me.polygons),round(time.time()-t0))
im=bpy.data.images.new('LM_'+which,RES,RES,float_buffer=True,alpha=True)
for m in me.materials:
    n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n;n.select=True
c=S.cycles;c.samples=SPP;c.use_denoising=False;c.max_bounces=6;c.diffuse_bounces=5;c.sample_clamp_indirect=6;c.use_light_tree=True;c.caustics_reflective=c.caustics_refractive=False
b=S.render.bake;b.use_pass_direct=b.use_pass_indirect=True;b.use_pass_color=False;b.margin=3
bpy.ops.object.bake(type='DIFFUSE',margin=3);print('baked',round(time.time()-t0))
im.filepath_raw=f'/home/claude/film/lm_{which}.exr';im.file_format='OPEN_EXR';im.save()
for m in me.materials:
    n=[x for x in m.node_tree.nodes if x.type=='TEX_IMAGE' and x.image==im][0];m.node_tree.nodes.remove(n)
bpy.data.libraries.write(f'/home/claude/film/s_{which}.blend',{o},fake_user=True);print('done',round(time.time()-t0))
