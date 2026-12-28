import sys,time,os;exec(open('/home/claude/film/scene.py').read());exec(open('/home/claude/film/cam.py').read())
MODE=sys.argv[1];FR=[int(x) for x in sys.argv[2].split('-')];LIM=float(sys.argv[3]) if len(sys.argv)>3 else 1e9;T0=time.time()   # MODE: film | haze | ref
def lightmapped(which):
    with bpy.data.libraries.load(f'/home/claude/film/s_{which}.blend') as (a,b):b.objects=a.objects
    o=b.objects[0];col('hall' if which=='hall' else 'plaza').objects.link(o)
    if MODE!='film':return o
    im=bpy.data.images.load(f'/home/claude/film/lm_{which}_d.exr')
    for m in o.data.materials:
        t=m.node_tree;NN,L=t.nodes,t.links;b=[x for x in NN if x.type=='BSDF_PRINCIPLED'][0];bc=b.inputs['Base Color']
        if b.inputs['Metallic'].default_value>.5:continue
        i=NN.new('ShaderNodeTexImage');i.image=im;u=NN.new('ShaderNodeUVMap');u.uv_map='LM';L.new(u.outputs[0],i.inputs[0]);x=NN.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.clamp_factor=False
        if bc.is_linked:L.new(bc.links[0].from_socket,x.inputs[6]);L.remove(bc.links[0])
        else:x.inputs[6].default_value=bc.default_value
        L.new(i.outputs[0],x.inputs[7]);L.new(x.outputs[2],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=1;bc.default_value=(0,0,0,1);m.cycles.emission_sampling='NONE'
    return o
SKIP=('bulb','warm','cool','neon','neong','foam','beer','bot','glassd','p_','img_','lamp','chrome','glow','pane')
hallway();tunnel();plaza()
for n in('hall','plaza'):
    for o in list(COL[n].objects):
        if o.type=='MESH' and o.name[:6]!='person' and o.data.materials and not o.data.materials[0].name.startswith(SKIP):bpy.data.objects.remove(o)
    lightmapped(n)
bowl(people=MODE=='film');world()
c=bpy.data.cameras.new('c');c.sensor_width=36;c.clip_start=.05;c.clip_end=900;co=bpy.data.objects.new('cam',c);S.collection.objects.link(co);S.camera=co;co.rotation_mode='QUATERNION'
prev=None
S.render.fps=24;S.frame_start=0;S.frame_end=N
for f in range(-1,N+2):
    p,l,r=cam(max(0,min(N,f)));q=(V(l)-V(p)).to_track_quat('-Z','Y')@Euler((0,0,r)).to_quaternion()
    if prev and prev.dot(q)<0:q=-q
    prev=q;co.location=p;co.rotation_quaternion=q;co.keyframe_insert('location',frame=f);co.keyframe_insert('rotation_quaternion',frame=f);c.lens=lens(f);c.keyframe_insert('lens',frame=f)
SPEED=1.25
# soft contact shadow under each walker (the floor's light is baked, so it cannot receive a live one)
bs=bpy.data.materials.new('blob');bs.use_nodes=True;bt=bs.node_tree;bt.nodes.clear();bo=bt.nodes.new('ShaderNodeOutputMaterial');bg_=bt.nodes.new('ShaderNodeBsdfTransparent');tc_=bt.nodes.new('ShaderNodeTexCoord');vl=bt.nodes.new('ShaderNodeVectorMath');vl.operation='LENGTH';rm=bt.nodes.new('ShaderNodeMapRange');rm.interpolation_type='SMOOTHSTEP';rm.inputs[1].default_value=0;rm.inputs[2].default_value=1;rm.inputs[3].default_value=.3;rm.inputs[4].default_value=1;bt.links.new(tc_.outputs['Object'],vl.inputs[0]);bt.links.new(vl.outputs['Value'],rm.inputs[0]);bt.links.new(rm.outputs[0],bg_.inputs[0]);bt.links.new(bg_.outputs[0],bo.inputs[0])
BLOB=[]
if MODE=='film':
    CUR='hall'
    for w in WALK:me=bpy.data.meshes.new('blob');me.from_pydata([(math.cos(i*.2618),math.sin(i*.2618),0) for i in range(24)],[],[tuple(range(24))]);o=obj(me,'blob',bs);o.scale=(.42,.42,1);BLOB.append(o)
def pose(f):
    t=f/FPS
    for o,k,x,y,z,yaw,ph in WALK:
        q=pmesh(f'{k}_w{int((ph+t*SPEED/1.36)%1*16):02d}')
        if o.data!=q:o.data=q
        d=SPEED*(t-6);o.location=(x+math.sin(yaw)*d,y-math.cos(yaw)*d,z+.018*math.cos((ph+t*SPEED/1.36)*4*math.pi))
    for b,w in zip(BLOB,WALK):b.location=(w[0].location.x,w[0].location.y,.006)
    for o,yaw,ph in IDLE:o.rotation_euler=(.012*math.sin(t*1.1+ph),.014*math.sin(t*.8+ph*2),yaw+.07*math.sin(t*.55+ph))
def vis(f):
    t=f/FPS;COL['plaza'].hide_render=t>6.6;b=t<10.9;COL['bowl'].hide_render=b;h=t>14.7;return
C=S.cycles;S.render.use_persistent_data=True;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';C.use_light_tree=True;C.caustics_reflective=C.caustics_refractive=False;C.sample_clamp_indirect=3;C.sample_clamp_direct=12;C.seed=1;C.use_animated_seed=True
S.render.use_motion_blur=True;S.render.motion_blur_shutter=.5
if MODE=='film':
    S.render.resolution_x,S.render.resolution_y=int(os.environ.get('W',960)),int(os.environ.get('HH',540));C.samples=int(os.environ.get('SPP',8));C.use_adaptive_sampling=False;C.max_bounces=3;C.diffuse_bounces=1;C.glossy_bounces=2;C.transmission_bounces=3;C.transparent_max_bounces=6;C.use_denoising=True;C.denoiser='OPENIMAGEDENOISE';C.denoising_input_passes='RGB_ALBEDO_NORMAL';C.denoising_prefilter='FAST';S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='16';S.render.image_settings.exr_codec='DWAA';D='fr';E='exr'
    S.view_layers[0].use_pass_z=False
elif MODE=='haze':   # only the light hanging in the air: surfaces are black, the volume is lit directly
    S.render.resolution_x,S.render.resolution_y=320,180;C.samples=int(os.environ.get('SPP',12));C.use_adaptive_sampling=False;C.max_bounces=0;C.volume_bounces=0;C.use_denoising=True;S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='16';D='hz';E='exr';S.render.use_motion_blur=False
    bm_=mat('blackout',(0,0,0),1,spec=0);S.view_layers[0].material_override=bm_;S.world.node_tree.nodes.clear() if False else None
    for n in S.world.node_tree.nodes:
        if n.type=='BACKGROUND':n.inputs[1].default_value=0
    CUR='haze';h=box(-62,14,-24,24,-.2,17,None);m=bpy.data.materials.new('fog');m.use_nodes=True;t=m.node_tree;t.nodes.clear();o_=t.nodes.new('ShaderNodeOutputMaterial');v=t.nodes.new('ShaderNodeVolumeScatter');v.inputs['Density'].default_value=.02;v.inputs['Anisotropy'].default_value=.45;g=t.nodes.new('ShaderNodeNewGeometry');nn=t.nodes.new('ShaderNodeTexNoise');nn.inputs['Scale'].default_value=.55;nn.inputs['Detail'].default_value=3;r=t.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.3;r.inputs[2].default_value=.72;r.inputs[3].default_value=.006;r.inputs[4].default_value=.034;t.links.new(g.outputs['Position'],nn.inputs['Vector']);t.links.new(nn.outputs[0],r.inputs[0]);t.links.new(r.outputs[0],v.inputs['Density']);t.links.new(v.outputs[0],o_.inputs['Volume']);h.data.materials.append(m)
    pmat=lambda k:bm_
    for me in PM.values():me.materials[0]=bm_
    ov=bpy.context.view_layer.material_override;S.view_layers[0].material_override=None
    for o in bpy.data.objects:
        if o.type=='MESH' and o!=h:
            for i in range(len(o.data.materials)):o.data.materials[i]=bm_
else:   # motion reference: clay, sun-less workbench look
    S.render.resolution_x,S.render.resolution_y=640,360;C.samples=3;C.use_adaptive_sampling=False;C.max_bounces=1;C.use_denoising=True;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=90;D='ref';E='jpg';clay=mat('clay',(.45,.47,.48),.8);S.render.use_motion_blur=False
    for o in bpy.data.objects:
        if o.type=='MESH':
            for i in range(len(o.data.materials)):
                if o.name[:6]!='person' and not o.data.materials[i].name.startswith('img_'):o.data.materials[i]=clay
    for l in list(LIGHTS):bpy.data.objects.remove(l)
    for n in S.world.node_tree.nodes:
        if n.type=='BACKGROUND':
            for k in list(n.inputs[0].links):S.world.node_tree.links.remove(k)
            n.inputs[0].default_value=(.8,.85,.9,1);n.inputs[1].default_value=.25
    head=bpy.data.lights.new('head','POINT');head.energy=420;head.shadow_soft_size=.6;hd=bpy.data.objects.new('head',head);S.collection.objects.link(hd);hd.parent=co;hd.location=(1.2,1,.4)
os.makedirs(D,exist_ok=True);st=int(os.environ.get('STEP',1));frames=[int(x) for x in os.environ['ONLY'].split(',')] if 'ONLY' in os.environ else range(FR[0],FR[1]+1,st)
if 'VIEW' in os.environ:   # the ground as seen from the tunnel mouth, for the website
    f=350;S.frame_set(f);pose(f);vis(f);co.animation_data_clear();c.animation_data_clear();co.location=(0,-.3,1.7);co.rotation_quaternion=V((0,1,0)).to_track_quat('-Z','Y');c.lens=18;COL['hall'].hide_render=True;S.render.resolution_x,S.render.resolution_y=1920,1080;C.samples=24;S.render.use_motion_blur=False;S.render.filepath='/home/claude/film/view.exr';bpy.ops.render.render(write_still=True);frames=[]
print('ready',round(time.time()-T0),flush=True)
for f in frames:
    out=f'/home/claude/film/{D}/{f:04d}.{E}'
    if os.path.exists(out) and 'ONLY' not in os.environ:continue
    if time.time()-T0>LIM:print('PAUSE',f);break
    S.frame_set(f);pose(f);vis(f);S.view_settings.exposure=expo(f);S.render.filepath=out;t=time.time();bpy.ops.render.render(write_still=True);print('F',f,round(time.time()-t,1),flush=True)
