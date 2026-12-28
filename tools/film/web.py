"""Website version: one mesh per room with paint and light baked into a single picture, plus the glowing and shiny bits, plus decimated people."""
import sys,time;exec(open('/home/claude/film/scene.py').read());sys.path.insert(0,'/home/claude/film')
from exr import rd,wr
which=sys.argv[1];t0=time.time()
if which in('hall','plaza'):
    with bpy.data.libraries.load(f'/home/claude/film/s_{which}.blend') as (a,b):b.objects=a.objects
    o=b.objects[0];S.collection.objects.link(o);world();im=bpy.data.images.new('AL',4096,4096,float_buffer=True)
    for m in o.data.materials:
        t=m.node_tree;b_=[x for x in t.nodes if x.type=='BSDF_PRINCIPLED'][0];b_.inputs['Metallic'].default_value=0
        for l in list(b_.inputs['Metallic'].links):t.links.remove(l)
        n=t.nodes.new('ShaderNodeTexImage');n.image=im;t.nodes.active=n
    c=S.cycles;c.samples=2;b=S.render.bake;b.use_pass_direct=b.use_pass_indirect=False;b.use_pass_color=True;o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.bake(type='DIFFUSE',margin=6,use_clear=True);im.filepath_raw=f'/home/claude/film/al_{which}.exr';im.file_format='OPEN_EXR';im.save();print('albedo',round(time.time()-t0))

    im2=bpy.data.images.new('RO',2048,2048,float_buffer=False);im2.colorspace_settings.name='Non-Color'
    for m in o.data.materials:
        n=[x for x in m.node_tree.nodes if x.type=='TEX_IMAGE' and x.image==im][0];n.image=im2
    c.samples=1;bpy.ops.object.bake(type='ROUGHNESS',margin=4,use_clear=True);im2.filepath_raw=f'/home/claude/film/ro_{which}.png';im2.file_format='PNG';im2.save();print('rough',round(time.time()-t0))
    me=o.data;me.calc_loop_triangles();n=len(me.loop_triangles);vi=np.zeros(n*3,'i4');li=np.zeros(n*3,'i4');me.loop_triangles.foreach_get('vertices',vi);me.loop_triangles.foreach_get('loops',li);co=np.zeros(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',co);uv=np.zeros(len(me.loops)*2,'f4');me.uv_layers['LM'].data.foreach_get('uv',uv);np.savez(f'/home/claude/film/geo_{which}.npz',p=co.reshape(-1,3)[vi],u=uv.reshape(-1,2)[li])
