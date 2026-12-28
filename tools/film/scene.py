"""One set, used three ways: motion reference, film, and the walk on the website. Units: metres. Hallway runs along +X, the pitch is at +Y."""
import bpy,math,random,json,base64,pickle,numpy as np,bmesh
from mathutils import Vector as V,Matrix,Euler
random.seed(4);R=random.random;U=random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.preferences.addon_enable(module='cycles')
S=bpy.context.scene;S.render.engine='CYCLES'
COL={}
def col(n):
    if n not in COL:c=bpy.data.collections.new(n);S.collection.children.link(c);COL[n]=c
    return COL[n]
CUR='hall'
# ---------------------------------------------------------------- materials
def mat(name,base=(.5,.5,.5),rough=.5,metal=0,noise=None,bump=None,var=.0,coat=0,emit=None,es=1,img=None,alpha=1,trans=0,spec=.5,rvar=0,extra=None,scale=1,grime=0):
    if name in bpy.data.materials:return bpy.data.materials[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;N=t.nodes;L=t.links;b=N.get('Principled BSDF')
    if b is None:
        N.clear();b=N.new('ShaderNodeBsdfPrincipled');o=N.new('ShaderNodeOutputMaterial');L.new(b.outputs[0],o.inputs[0])
    I=b.inputs;I['Base Color'].default_value=(*base,1);I['Roughness'].default_value=rough;I['Metallic'].default_value=metal;I['Coat Weight'].default_value=coat;I['Coat Roughness'].default_value=.08;I['Transmission Weight'].default_value=trans;I['Specular IOR Level'].default_value=spec
    if emit:I['Emission Color'].default_value=(*emit,1);I['Emission Strength'].default_value=es
    geo=N.new('ShaderNodeNewGeometry');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(scale,)*3;L.new(geo.outputs['Position'],mp.inputs[0]);P=mp.outputs[0]
    def nz(sc,det=5,ro=.55,dist=0):
        n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=det;n.inputs['Roughness'].default_value=ro;n.inputs['Distortion'].default_value=dist;L.new(P,n.inputs['Vector']);return n.outputs[0]
    def ramp(f,a,b_,ca=(0,0,0),cb=(1,1,1)):
        r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=a;r.color_ramp.elements[1].position=b_;r.color_ramp.elements[0].color=(*ca,1);r.color_ramp.elements[1].color=(*cb,1);L.new(f,r.inputs[0]);return r.outputs[0]
    def mix(f,a,b_,mode='MIX'):
        x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type=mode
        for s,v in((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b_)):
            if hasattr(v,'is_output') :L.new(v,s)
            else:s.default_value=v if not isinstance(v,tuple) else (*v,1)[:4]
        return x.outputs[2]
    c=None
    if img:
        i=N.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'/home/claude/film/img/{img}.png',check_existing=True);c=i.outputs[0];uv=N.new('ShaderNodeUVMap');L.new(uv.outputs[0],i.inputs[0])
        if emit:L.new(c,I['Emission Color'])
    if var:
        f=ramp(nz(1.3,8,.62),.32,.72);dark=tuple(x*(1-var) for x in base);c=mix(f,dark,base);c=mix(ramp(nz(23,4),.3,.75),c,mix(1.0,c,(1+var*.4,)*3,'MULTIPLY')) if var>.15 else c
    if grime:   # dirt that gathers low on walls and in streaks
        sx=N.new('ShaderNodeSeparateXYZ');L.new(geo.outputs['Position'],sx.inputs[0]);r=ramp(sx.outputs[2],0,.55,(1,1,1),(0,0,0));q=mix(1.0,r,ramp(nz(2.2,7,.7),.35,.7),'MULTIPLY');c=mix(q,c or base,tuple(x*.35 for x in base))
    if extra:c=extra(dict(N=N,L=L,P=P,geo=geo,nz=nz,ramp=ramp,mix=mix,b=b,base=c or base,I=I)) or c
    if c is not None and hasattr(c,'is_output'):L.new(c,I['Base Color'])
    if rvar:
        r=N.new('ShaderNodeMapRange');r.inputs[3].default_value=max(.02,rough-rvar);r.inputs[4].default_value=min(1,rough+rvar);L.new(nz(2.6,6,.6),r.inputs[0]);r.inputs[1].default_value=.3;r.inputs[2].default_value=.7;L.new(r.outputs[0],I['Roughness'])
    if bump and not I['Normal'].is_linked:
        bn=N.new('ShaderNodeBump');bn.inputs['Strength'].default_value=bump[1];bn.inputs['Distance'].default_value=bump[2] if len(bump)>2 else .01;L.new(nz(bump[0],6,.6),bn.inputs['Height']);L.new(bn.outputs[0],I['Normal'])
    return m
def blocks(d):  # painted blockwork: two-tone paint, joints, scuffs
    N,L=d['N'],d['L'];sx=N.new('ShaderNodeSeparateXYZ');L.new(d['geo'].outputs['Position'],sx.inputs[0]);nn=N.new('ShaderNodeSeparateXYZ');L.new(d['geo'].outputs['True Normal'],nn.inputs[0])
    ab=N.new('ShaderNodeMath');ab.operation='ABSOLUTE';L.new(nn.outputs[0],ab.inputs[0]);gt=N.new('ShaderNodeMath');gt.operation='GREATER_THAN';gt.inputs[1].default_value=.5;L.new(ab.outputs[0],gt.inputs[0])
    m=N.new('ShaderNodeMix');m.data_type='FLOAT';L.new(gt.outputs[0],m.inputs[0]);L.new(sx.outputs[0],m.inputs[2]);L.new(sx.outputs[1],m.inputs[3]);cx=N.new('ShaderNodeCombineXYZ');L.new(m.outputs[0],cx.inputs[0]);L.new(sx.outputs[2],cx.inputs[1])
    br=N.new('ShaderNodeTexBrick');br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=.4;br.inputs['Row Height'].default_value=.2;br.inputs['Mortar Size'].default_value=.006;br.inputs['Mortar Smooth'].default_value=.4;L.new(cx.outputs[0],br.inputs['Vector'])
    c=d['ramp'](sx.outputs[2],0,1);r=c.node.color_ramp;r.interpolation='CONSTANT';mr=N.new('ShaderNodeMapRange');mr.inputs[2].default_value=3.6;L.new(sx.outputs[2],mr.inputs[0]);L.new(mr.outputs[0],c.node.inputs[0]);r.elements[0].color=(.016,.085,.052,1);r.elements[1].position=.325;r.elements[1].color=(.62,.6,.54,1);e=r.elements.new(.305);e.color=(.72,.5,.05,1)
    dirt=d['ramp'](d['nz'](3.1,9,.7),.38,.7,(.55,.52,.47),(1,1,1));c=d['mix'](1.0,c,dirt,'MULTIPLY');low=d['ramp'](mr.outputs[0],0,.12,(.4,.36,.32),(1,1,1));c=d['mix'](.8,c,low,'MULTIPLY')
    b1=N.new('ShaderNodeBump');b1.invert=True;b1.inputs['Strength'].default_value=.8;b1.inputs['Distance'].default_value=.006;L.new(br.outputs['Fac'],b1.inputs['Height']);b2=N.new('ShaderNodeBump');b2.inputs['Strength'].default_value=.35;b2.inputs['Distance'].default_value=.002;L.new(d['nz'](90,4),b2.inputs['Height']);L.new(b1.outputs[0],b2.inputs['Normal']);L.new(b2.outputs[0],d['I']['Normal']);return c
def floorx(d):  # sealed concrete: stains, joints, wear, a few wet patches
    N,L=d['N'],d['L'];sx=N.new('ShaderNodeSeparateXYZ');L.new(d['geo'].outputs['Position'],sx.inputs[0]);c=d['mix'](d['ramp'](d['nz'](.8,9,.65,.6),.3,.72),(.085,.08,.073),(.24,.225,.205));c=d['mix'](d['ramp'](d['nz'](7,6,.6),.52,.7,(0,0,0),(.55,.55,.55)),c,(.05,.045,.04))
    wet=d['ramp'](d['nz'](.45,4,.5,.4),.5,.6);r=N.new('ShaderNodeMapRange');r.inputs[3].default_value=.34;r.inputs[4].default_value=.07;L.new(wet,r.inputs[0]);rr=N.new('ShaderNodeMath');rr.operation='ADD';rn=N.new('ShaderNodeMath');rn.operation='MULTIPLY';rn.inputs[1].default_value=.16;L.new(d['nz'](11,6),rn.inputs[0]);L.new(rn.outputs[0],rr.inputs[1]);L.new(r.outputs[0],rr.inputs[0]);L.new(rr.outputs[0],d['I']['Roughness']);c=d['mix'](wet,c,d['mix'](1.0,c,(.5,.5,.5),'MULTIPLY'))
    b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.18;b.inputs['Distance'].default_value=.004;L.new(d['nz'](34,5),b.inputs['Height']);L.new(b.outputs[0],d['I']['Normal']);return c
def pavers(d):
    N,L=d['N'],d['L'];br=N.new('ShaderNodeTexBrick');br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=.22;br.inputs['Row Height'].default_value=.11;br.inputs['Mortar Size'].default_value=.004;br.inputs['Mortar Smooth'].default_value=.3;br.inputs['Color1'].default_value=(.115,.07,.052,1);br.inputs['Color2'].default_value=(.165,.105,.078,1);br.inputs['Mortar'].default_value=(.03,.026,.022,1);L.new(d['P'],br.inputs['Vector'])
    c=d['mix'](1.0,br.outputs['Color'],d['ramp'](d['nz'](.9,8,.65),.3,.7,(.45,.45,.45),(1.15,1.1,1.05)),'MULTIPLY');wet=d['ramp'](d['nz'](.32,5,.55,.7),.49,.58);r=N.new('ShaderNodeMapRange');r.inputs[3].default_value=.62;r.inputs[4].default_value=.05;L.new(wet,r.inputs[0]);L.new(r.outputs[0],d['I']['Roughness']);c=d['mix'](wet,c,d['mix'](1.0,c,(.4,.4,.42),'MULTIPLY'))
    iv=N.new('ShaderNodeMath');iv.operation='SUBTRACT';iv.inputs[0].default_value=1;L.new(wet,iv.inputs[1]);st=N.new('ShaderNodeMath');st.operation='MULTIPLY';st.inputs[1].default_value=.9;L.new(iv.outputs[0],st.inputs[0]);b=N.new('ShaderNodeBump');b.invert=True;b.inputs['Distance'].default_value=.006;L.new(st.outputs[0],b.inputs['Strength']);L.new(br.outputs['Fac'],b.inputs['Height']);L.new(b.outputs[0],d['I']['Normal']);return c
def brushed(d):
    N,L=d['N'],d['L'];m=N.new('ShaderNodeMapping');m.inputs['Scale'].default_value=(2,2,220);L.new(d['geo'].outputs['Position'],m.inputs[0]);n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=3;L.new(m.outputs[0],n.inputs['Vector']);b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.12;b.inputs['Distance'].default_value=.001;L.new(n.outputs[0],b.inputs['Height']);L.new(b.outputs[0],d['I']['Normal'])
def woodx(d):
    N,L=d['N'],d['L'];m=N.new('ShaderNodeMapping');m.inputs['Scale'].default_value=(1.2,14,14);L.new(d['geo'].outputs['Position'],m.inputs[0]);n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=2.2;n.inputs['Detail'].default_value=8;n.inputs['Distortion'].default_value=.8;L.new(m.outputs[0],n.inputs['Vector']);b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.3;b.inputs['Distance'].default_value=.003;L.new(n.outputs[0],b.inputs['Height']);L.new(b.outputs[0],d['I']['Normal']);bb=d['base'] if isinstance(d['base'],tuple) else (.2,.11,.05);return d['ramp'](n.outputs[0],.3,.72,tuple(x*.35 for x in bb),tuple(min(1,x*1.35) for x in bb))
def galv(d):
    N,L=d['N'],d['L'];v=N.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=16;L.new(d['P'],v.inputs['Vector']);r=N.new('ShaderNodeMapRange');r.inputs[3].default_value=.24;r.inputs[4].default_value=.42;L.new(v.outputs['Color'],r.inputs[0]);L.new(r.outputs[0],d['I']['Roughness'])
M=dict(
 wall=lambda:mat('wall',(.6,.58,.52),.42,extra=blocks),floor=lambda:mat('floor',(.2,.19,.17),.3,extra=floorx),pave=lambda:mat('pave',(.2,.1,.08),.6,extra=pavers),
 conc=lambda:mat('conc',(.3,.285,.26),.82,var=.45,bump=(28,.5,.008),grime=.5),ceil=lambda:mat('ceil',(.11,.108,.1),.9,var=.4,bump=(16,.5,.01)),
 duct=lambda:mat('duct',(.56,.57,.58),.3,1,extra=galv),steel=lambda:mat('steel',(.6,.6,.6),.24,1,extra=brushed),black=lambda:mat('black',(.018,.019,.02),.42,.0,bump=(120,.15,.002)),pipe=lambda:mat('pipe',(.42,.022,.014),.32,rvar=.12),pipew=lambda:mat('pipew',(.5,.5,.47),.5,var=.2),
 rubber=lambda:mat('rubber',(.014,.014,.014),.78),chrome=lambda:mat('chrome',(.8,.8,.8),.06,1),wood=lambda:mat('wood',(.26,.13,.055),.36,coat=.35,extra=woodx),woodr=lambda:mat('woodr',(.3,.19,.1),.62,extra=woodx),
 red=lambda:mat('red',(.36,.018,.014),.3,coat=.9,rvar=.08),yellow=lambda:mat('yellow',(.72,.36,.025),.32,coat=.8,rvar=.08),teal=lambda:mat('teal',(.022,.15,.16),.3,coat=.9,rvar=.08),cream=lambda:mat('cream',(.66,.6,.48),.36,coat=.5,var=.12),green=lambda:mat('green',(.012,.1,.055),.4,coat=.3,rvar=.1),white=lambda:mat('white',(.7,.7,.68),.4,var=.12),
 glassd=lambda:mat('glassd',(.02,.03,.035),.04,0,spec=.9),tile=lambda:mat('tile',(.03,.05,.045),.1,coat=.6,extra=lambda d:tiles(d)),facade=lambda:mat('facade',(.33,.13,.085),.8,extra=lambda d:bricks(d)),
 warm=lambda:mat('warm',(1,.8,.5),.5,emit=(1,.62,.27),es=16),bulb=lambda:mat('bulb',(1,.8,.5),.5,emit=(1,.55,.2),es=60),cool=lambda:mat('cool',(1,1,1),.5,emit=(.8,.93,1),es=20),neon=lambda:mat('neon',(1,.2,.1),.5,emit=(1,.11,.035),es=22),neong=lambda:mat('neong',(1,.7,.2),.5,emit=(1,.5,.08),es=14),
 skin=lambda:None)
def tiles(d):
    N,L=d['N'],d['L'];sx=N.new('ShaderNodeSeparateXYZ');L.new(d['geo'].outputs['Position'],sx.inputs[0]);c=N.new('ShaderNodeCombineXYZ');L.new(sx.outputs[0],c.inputs[0]);L.new(sx.outputs[2],c.inputs[1]);b=N.new('ShaderNodeTexBrick');b.inputs['Scale'].default_value=1;b.inputs['Brick Width'].default_value=.2;b.inputs['Row Height'].default_value=.075;b.inputs['Mortar Size'].default_value=.003;b.inputs['Color1'].default_value=(.012,.06,.05,1);b.inputs['Color2'].default_value=(.02,.095,.075,1);b.inputs['Mortar'].default_value=(.2,.19,.17,1);L.new(c.outputs[0],b.inputs['Vector']);u=N.new('ShaderNodeBump');u.invert=True;u.inputs['Strength'].default_value=.7;u.inputs['Distance'].default_value=.004;L.new(b.outputs['Fac'],u.inputs['Height']);L.new(u.outputs[0],d['I']['Normal']);return b.outputs['Color']
def bricks(d):
    N,L=d['N'],d['L'];sx=N.new('ShaderNodeSeparateXYZ');L.new(d['geo'].outputs['Position'],sx.inputs[0]);a=N.new('ShaderNodeMath');L.new(sx.outputs[0],a.inputs[0]);L.new(sx.outputs[1],a.inputs[1]);c=N.new('ShaderNodeCombineXYZ');L.new(a.outputs[0],c.inputs[0]);L.new(sx.outputs[2],c.inputs[1]);b=N.new('ShaderNodeTexBrick');b.inputs['Scale'].default_value=1;b.inputs['Brick Width'].default_value=.23;b.inputs['Row Height'].default_value=.085;b.inputs['Mortar Size'].default_value=.006;b.inputs['Color1'].default_value=(.21,.065,.04,1);b.inputs['Color2'].default_value=(.33,.115,.07,1);b.inputs['Mortar'].default_value=(.3,.28,.25,1);L.new(c.outputs[0],b.inputs['Vector']);u=N.new('ShaderNodeBump');u.invert=True;u.inputs['Strength'].default_value=.9;u.inputs['Distance'].default_value=.007;L.new(b.outputs['Fac'],u.inputs['Height']);L.new(u.outputs[0],d['I']['Normal']);return d['mix'](1.0,b.outputs['Color'],d['ramp'](d['nz'](1.1,8,.65),.3,.75,(.5,.48,.46),(1.1,1.08,1.05)),'MULTIPLY')
def m_(x):return M[x]() if isinstance(x,str) else x
def imgm(n,es=0,rough=.4):return mat('img_'+n+str(es),rough=rough,img=n,emit=(1,1,1) if es else None,es=es)
# ---------------------------------------------------------------- shapes
def obj(me,name,m,loc=(0,0,0),rot=(0,0,0),bev=0,seg=2):
    o=bpy.data.objects.new(name,me);col(CUR).objects.link(o);o.location=loc;o.rotation_euler=rot
    if m is not None:me.materials.clear();me.materials.append(m_(m))
    if bev:b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;b.limit_method='ANGLE';b.harden_normals=False
    return o
def smooth(me):me.shade_smooth()
def box(x0,x1,y0,y1,z0,z1,m,bev=0,rot=None,name='box'):
    me=bpy.data.meshes.new(name);a,b,c=(x1-x0)/2,(y1-y0)/2,(z1-z0)/2;v=[(i*a,j*b,k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];me.from_pydata(v,[],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]);return obj(me,name,m,((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),rot or (0,0,0),bev)
def cyl(p,q,r,m,n=20,r2=None,name='cyl',caps=True):
    p,q=V(p),V(q);d=q-p;bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=caps,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length);me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
    for f in me.polygons:f.use_smooth=len(f.vertices)==4
    return obj(me,name,m,(p+q)/2,d.to_track_quat('Z','Y').to_euler())
def ball(p,r,m,sub=2,sz=1):
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=8*sub,v_segments=6*sub,radius=r);me=bpy.data.meshes.new('ball');bm.to_mesh(me);bm.free();smooth(me);o=obj(me,'ball',m,p);o.scale=(1,1,sz);return o
def card(c,w,h,m,face='-y',off=0):  # picture facing a direction
    me=bpy.data.meshes.new('card');me.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)]);u=me.uv_layers.new();[setattr(u.data[i],'uv',x) for i,x in enumerate([(0,0),(1,0),(1,1),(0,1)])]
    return obj(me,'card',m,c,(0,0,{'-y':0,'+x':math.pi/2,'+y':math.pi,'-x':-math.pi/2}[face]+off))
def tube(pts,r,m,name='tube',res=3):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=res;s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for i,p in enumerate(pts):s.points[i].co=(*p,1)
    dg=bpy.data.objects.new(name,c);S.collection.objects.link(dg);me=bpy.data.meshes.new_from_object(dg);bpy.data.objects.remove(dg);smooth(me);return obj(me,name,m)
LIGHTS=[]
def area(p,to,w,h,e,c=(1,1,1),spread=180,name='area'):
    l=bpy.data.lights.new(name,'AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=e;l.color=c;l.spread=math.radians(spread);o=bpy.data.objects.new(name,l);col(CUR).objects.link(o);o.location=p;o.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler();LIGHTS.append(o);return o
def spot(p,to,e,c,ang,blend=.4,r=.05,name='spot'):
    l=bpy.data.lights.new(name,'SPOT');l.energy=e;l.color=c;l.spot_size=math.radians(ang);l.spot_blend=blend;l.shadow_soft_size=r;o=bpy.data.objects.new(name,l);col(CUR).objects.link(o);o.location=p;o.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler();LIGHTS.append(o);return o
def point(p,e,c,r=.1,name='pt'):
    l=bpy.data.lights.new(name,'POINT');l.energy=e;l.color=c;l.shadow_soft_size=r;o=bpy.data.objects.new(name,l);col(CUR).objects.link(o);o.location=p;LIGHTS.append(o);return o
WARM=(1,.66,.34);COOL=(.82,.92,1)
# ---------------------------------------------------------------- people
PP=pickle.load(open('/home/claude/as/out2/people.pkl','rb'));PM={}
def pmat(k):
    if 'p_'+k in bpy.data.materials:return bpy.data.materials['p_'+k]
    m=bpy.data.materials.new('p_'+k);m.use_nodes=True;t=m.node_tree;N,L=t.nodes,t.links;b=N.get('Principled BSDF')
    i=N.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'/home/claude/as/out2/{k}.png');oi=N.new('ShaderNodeObjectInfo');at=N.new('ShaderNodeAttribute');at.attribute_name='tint'
    x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';L.new(at.outputs['Fac'],x.inputs[0]);L.new(i.outputs[0],x.inputs[6]);L.new(oi.outputs['Color'],x.inputs[7]);L.new(x.outputs[2],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.62;b.inputs['Specular IOR Level'].default_value=.35;b.inputs['Subsurface Weight'].default_value=0
    g=N.new('ShaderNodeMath');g.operation='GREATER_THAN';g.inputs[1].default_value=.4;L.new(i.outputs[1],g.inputs[0]);L.new(g.outputs[0],b.inputs['Alpha']);return m
def pmesh(k):
    if k not in PM:
        q=PP[k];me=bpy.data.meshes.new(k);p=q['p'];v=np.stack([p[:,0],-p[:,2],p[:,1]],1);f=q['i'].reshape(-1,3);me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel());me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.ravel());me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,3));me.polygons.foreach_set('loop_total',np.full(len(f),3))
        u=me.uv_layers.new();uv=q['u'][f.ravel()].copy();uv[:,1]=1-uv[:,1];u.data.foreach_set('uv',uv.ravel());a=me.attributes.new('tint','FLOAT','POINT');a.data.foreach_set('value',q['t']);me.update();me.normals_split_custom_set_from_vertices(np.stack([q['n'][:,0],-q['n'][:,2],q['n'][:,1]],1).tolist());me.materials.append(pmat(k[0]));PM[k]=me
    return PM[k]
SHIRT=[(.85,.5,.02),(.85,.5,.02),(.8,.8,.78),(.02,.14,.07),(.03,.09,.3),(.45,.02,.03),(.03,.03,.035),(.12,.25,.38),(.55,.45,.3),(.2,.05,.09),(.05,.18,.2)]
WALK=[];IDLE=[]
def person(k,x,y,z,yaw,tint=None,h=.82):  # yaw 0 faces -Y
    o=bpy.data.objects.new('person',pmesh(k));col(CUR).objects.link(o);o.location=(x,y,z+h);o.rotation_euler=(0,0,yaw);o.scale=(1,1,1);t=tint or random.choice(SHIRT);o.color=(*t,1)
    if k.endswith('_walk'):WALK.append((o,k[0],x,y,z+h,yaw,R()))
    elif h>.8:IDLE.append((o,yaw,R()*6))
    return o
# ================================================================= HALLWAY
X0,X1=-34,5;Y0,Y1=-15.6,-8.4;H=3.65
def hallway():
    global CUR;CUR='hall'
    box(X0-.3,X1,Y0-7,Y1+.3,-.3,0,'floor');box(X0,X1,Y0-7,Y1+.3,H,H+.3,'ceil')
    # inner wall (pitch side, +Y) with the tunnel opening at x -1.7..1.7 ; outer wall with recesses for the bar and the kiosk
    for a,b in((X0,-1.75),(1.75,X1)):box(a,b,Y1,Y1+.3,0,H,'wall')
    box(-1.75,1.75,Y1,Y1+.3,2.75,H,'wall');box(X1,X1+.3,Y0,Y1,0,H,'wall')
    BAR=(-25.5,-16);KI=(-10.5,-5)
    for a,b in((X0,BAR[0]),(BAR[1],KI[0]),(KI[1],X1)):box(a,b,Y0-.3,Y0,0,H,'wall')
    # columns and ceiling beams
    for x in(-30,-23.6,-13.2,-6.8) :
        box(x-.3,x+.3,Y1-.42,Y1,0,H,'conc',.02);box(x-.02,x+.62,Y1-.44,Y1-.41,.0,1.1,'yellow') if 0 else None
    for x in np.arange(X0+2.4,X1,3.2):box(x-.2,x+.2,Y0,Y1,H-.42,H,'conc',.015)
    # services overhead
    dy=Y0+1.35;cyl((X0,dy,H-.72),(X1,dy,H-.72),.29,'duct',36)
    cyl((X0-.004,dy,H-.72),(X0-.001,dy,H-.72),.29,mat('glow_cap',(.02,.02,.02),.6),36)
    for x in np.arange(X0+.9,X1,1.6):cyl((x-.025,dy,H-.72),(x+.025,dy,H-.72),.312,'duct',36)
    for x in np.arange(X0+3,X1,6.4):cyl((x,dy,H-.98),(x,dy,H-1.09),.13,'duct',20,.19)
    for i,(o,r,m) in enumerate(((.55,.055,'pipe'),(.74,.04,'pipew'),(.88,.03,'pipew'))):
        cyl((X0,Y1-o,H-.55),(X1,Y1-o,H-.55),r,m,16)
        for x in np.arange(X0+1.5+i*.4,X1,4.8):cyl((x-.05,Y1-o,H-.55),(x+.05,Y1-o,H-.55),r*1.3,m,16)
    for s in(-.17,.17):box(X0,X1,Y1-2+s-.012,Y1-2+s+.012,H-.62,H-.55,'duct')
    for x in np.arange(X0+.3,X1,.32):box(x-.012,x+.012,Y1-2.17,Y1-1.83,H-.62,H-.607,'duct')
    for k in range(7):tube([(x,Y1-2.13+k*.043+.006*math.sin(x*1.7+k*2),H-.585+.007*math.sin(x*2.3+k)) for x in np.arange(X0,X1+.1,.7)],.013,random.choice(['black','black','pipew']),res=2)
    for x in np.arange(X0+4.4,X1,3.2):cyl((x,Y1-.55,H-.55),(x,Y1-.55,H-.78),.012,'pipe',8);cyl((x,Y1-.55,H-.78),(x,Y1-.55,H-.83),.03,'chrome',12,.012)
    # lights: linear fittings, one flickery gap kept darker for contrast
    for i,x in enumerate(np.arange(X0+4,X1,3.2)):
        y=(Y0+Y1)/2+.25;box(x-.75,x+.75,y-.07,y+.07,H-.62,H-.54,'black',.008);on=i not in(3,8);card_=box(x-.72,x+.72,y-.05,y+.05,H-.632,H-.62,'cool' if on else 'white')
        for s in(-.6,.6):cyl((x+s,y,H-.54),(x+s,y,H),.004,'steel',6)
        if on:area((x,y,H-.64),(x,y,0),1.44,.12,95,(1,.9,.76),150)
    # skirting, handrail, floor line, wall furniture
    for a,b in((X0,-1.9),(1.9,X1)):cyl((a+.2,Y1-.09,1.02),(b-.2,Y1-.09,1.02),.022,'steel',14);[ (cyl((x,Y1-.09,1.0),(x,Y1,.95),.009,'steel',8)) for x in np.arange(a+.6,b-.3,1.6)]
    line=mat('line',(.6,.36,.03),.45,var=.5);box(X0,X1,-11.02,-10.9,0,.0015,line)
    for x,n in((-31.9,'p1'),(-27.9,'p2'),(-20.6,'p3'),(-10,'p1'),(-4.4,'p2')):
        box(x-.46,x+.46,Y1-.035,Y1,1.2,2.42,'black',.006);card((x,Y1-.037,1.81),.84,1.14,imgm(n,0,.18))
    for x in(-26.2,-12):box(x-.17,x+.17,Y1-.2,Y1,.5,1.15,'pipe',.01);cyl((x,Y1-.28,.62),(x,Y1-.28,1.02),.075,'pipe',18);cyl((x,Y1-.28,1.02),(x,Y1-.28,1.09),.075,'black',18,.03)
    # signs hung across the hallway, lit from inside
    for x,n,w,h in((-28.4,'blocks',2.6,.52),(-13.8,'blocks',2.6,.52),(-4.9,'toilets',1.7,.45)):
        y=-11.6;box(x-.05,x+.05,y-w/2-.03,y+w/2+.03,2.5,2.5+h+.06,'black',.008);card((x-.052,y,2.53+h/2),w,h,imgm(n,2.2),'-x')
        for s in(-.4,.4):cyl((x,y+s*w,2.55+h),(x,y+s*w,H),.008,'steel',8)
    card((0,Y1-.004,3.02),1.9,.415,imgm('blocks_up',2.6))
    # bins, crates, a mop bucket, wet-floor sign, litter
    for x,y in((-15.2,Y0+.4),(-28.8,Y1-.4),(-3.2,Y0+.42)):cyl((x,y,0),(x,y,.82),.23,'green',28,.27);cyl((x,y,.82),(x,y,.9),.285,'black',28,.26)
    for sx in(-1,1):box(-19.4-.14,-19.4+.14,-9.6+sx*.11-.006,-9.6+sx*.11+.006,0,.62,'yellow',.004,(sx*.17,0,.4))
    for k in range(3):box(-15.9+.02*k,-15.4+.02*k,Y1-1.0,Y1-.62,.0+k*.3,.28+k*.3,random.choice(['red','green']),.012)
    paper=mat('paper',(.6,.58,.52),.8)
    for k in range(34):
        x,y=U(X0+1,X1-1),U(Y0+.3,Y1-.2);s=U(.03,.08);box(x-s,x+s,y-s*.6,y+s*.6,.001,.0035,paper,0,(U(-.05,.05),U(-.05,.05),U(0,3)))
    # ----- the bar
    a,b=BAR;yb=Y0-3.4
    box(a-.3,b+.3,yb-.3,yb,0,H,'tile')
    for x in(a,b):box(x-(.3 if x==a else 0),x+(0 if x==a else .3),yb,Y0,0,H,'tile')
    box(a,b,Y0-.62,Y0+.12,1.06,1.12,'wood',.012);box(a+.05,b-.05,Y0-.5,Y0-.02,0,1.06,'black',.01)
    for x in np.arange(a+.3,b-.2,.62):box(x,x+.54,Y0-.02,Y0+.005,.14,.98,'wood',.01)
    cyl((a+.1,Y0+.16,.2),(b-.1,Y0+.16,.2),.025,'chrome',14);area(((a+b)/2,Y0+.02,1.03),((a+b)/2,Y0+.3,0),b-a-.4,.03,20,(1,.5,.18),160)
    box(a,b,Y0-.35,Y0+.06,2.62,3.25,'black',.012);card(((a+b)/2,Y0+.064,2.94),3.0,.56,imgm('bar',3.2),'+y')
    for x in(a+1.35,b-1.35):card((x,Y0+.066,2.93),.0001,.0001,'black','+y')
    tube([(a+.12,Y0+.075,2.66),(b-.12,Y0+.075,2.66),(b-.12,Y0+.075,3.21),(a+.12,Y0+.075,3.21),(a+.12,Y0+.075,2.66)],.011,'neon');point(((a+b)/2,Y0+.5,2.75),26,(1,.2,.07),.5)
    cols=[(.35,.12,.02),(.05,.2,.06),(.5,.35,.12),(.5,.5,.5),(.25,.03,.02),(.04,.1,.2),(.55,.28,.04)];bm=[mat(f'bot{i}',c,.05,0,coat=1,trans=.8,emit=c,es=.06) for i,c in enumerate(cols)]
    for r in range(3):
        z=1.42+r*.46;box(a+.5,b-2.7,yb,yb+.24,z-.03,z,'wood',.005);area(((a+b)/2-1.1,yb+.03,z+.02),((a+b)/2-1.1,yb+.15,z+1),b-a-3.4,.03,11,(1,.62,.3),170)
        x=a+.6
        while x<b-2.85:
            h=U(.2,.27);rr=U(.032,.042);m=random.choice(bm);cyl((x,yb+.13,z),(x,yb+.13,z+h),rr,m,14);cyl((x,yb+.13,z+h),(x,yb+.13,z+h+.05),rr,m,14,.014);cyl((x,yb+.13,z+h+.05),(x,yb+.13,z+h+.11),.014,m,10);x+=U(.09,.13)
    box(a+.4,b-2.6,yb,yb+.6,0,.92,'steel',.01);box(b-2.4,b-.3,yb,yb+.7,0,2.05,'black',.01);box(b-2.35,b-.35,yb+.69,yb+.705,.12,1.98,'glassd')
    for r in range(4):
        for k in range(15):cyl((b-2.25+k*.13,yb+.5,.25+r*.45),(b-2.25+k*.13,yb+.5,.45+r*.45),.03,bm[(k+r)%7],10)
    card((b-1.35,yb+.71,2.4),1.0,.0001,'black','+y');area((b-1.35,yb+.9,1.9),(b-1.35,yb+.6,.6),1.8,.05,16,(.8,.93,1),140);card(((a+b)/2-3.6,Y0-.355,0.001),.001,.001,'black')
    for k,x in enumerate((a+2.6,a+5.4)):
        cyl((x,Y0-.35,1.12),(x,Y0-.35,1.42),.035,'chrome',18);cyl((x-.32,Y0-.35,1.42),(x+.32,Y0-.35,1.42),.04,'chrome',18)
        for q in(-.22,0,.22):cyl((x+q,Y0-.35,1.4),(x+q,Y0-.46,1.36),.012,'chrome',10);cyl((x+q,Y0-.35,1.46),(x+q,Y0-.33,1.66),.014,random.choice(['wood','black','pipe']),12,.022)
    beer=mat('beer',(.75,.33,.03),.05,coat=1,trans=.4,emit=(.8,.3,.02),es=.35);foam=mat('foam',(.8,.76,.66),.8)
    for x in(a+1.1,a+1.32,a+3.7,a+4.5,a+6.9,a+7.1,a+8.3):y=Y0-U(.12,.3);cyl((x,y,1.121),(x,y,1.255),.031,beer,18,.038);cyl((x,y,1.255),(x,y,1.275),.038,foam,18)
    for x in np.arange(a+1.2,b-.8,1.35):
        cyl((x,Y0-.75,H),(x,Y0-.75,2.42),.006,'black',6);cyl((x,Y0-.75,2.42),(x,Y0-.75,2.2),.05,'chrome',24,.17,caps=False);ball((x,Y0-.75,2.24),.05,'warm');spot((x,Y0-.75,2.2),(x,Y0-.75,0),46,(1,.6,.28),120,.7,.05)
    for x in(a+1.7,a+3.2,a+6.2,a+7.7):
        cyl((x,Y0+.62,.72),(x,Y0+.62,.78),.17,'wood',26);cyl((x,Y0+.62,0),(x,Y0+.62,.72),.022,'black',10);cyl((x,Y0+.62,0),(x,Y0+.62,.02),.19,'black',26);cyl((x,Y0+.62,.3),(x,Y0+.62,.315),.14,'chrome',26)
    card((a-.0,Y0+.012,1.75),.0001,.0001,'black');box(a-1.12,a-.28,Y0,Y0+.03,1.15,2.25,'black',.006);card((a-.7,Y0+.032,1.7),.8,.98,imgm('m_bar',1.0),'+y')
    # ----- the kiosk
    a,b=KI;yk=Y0-2.8;box(a-.3,b+.3,yk-.3,yk,0,H,'white')
    for x in(a,b):box(x-(.3 if x==a else 0),x+(0 if x==a else .3),yk,Y0,0,H,'white')
    box(a,b,Y0-.6,Y0+.1,.98,1.04,'steel',.008);box(a,b,Y0-.5,Y0,0,.98,'red',.01);box(a,b,Y0-.3,Y0+.06,2.55,3.15,'red',.012);card(((a+b)/2,Y0+.064,2.85),2.9,.5,imgm('kiosk',2.2),'+y');area(((a+b)/2,Y0-1.2,H-.2),((a+b)/2,Y0-1,0),4.6,.4,150,(1,.88,.7),160)
    for i,n in enumerate(('m_grill','m_coffee','m_bunny')):card((a+1.1+i*1.65,yk+.02,2.35),1.1,1.34,imgm(n,1.2),'+y')
    box(a+.4,b-.4,yk,yk+.7,0,.95,'steel',.01);box(a+.8,a+2.0,yk+.08,yk+.6,.95,1.5,'steel',.015);box(a+.86,a+1.94,yk+.6,yk+.61,1.0,1.44,'warm');box(b-1.9,b-.8,Y0-.5,Y0-.12,1.04,1.42,'glassd',.01)
    for k in range(9):ball((b-1.78+k*.11,Y0-.32,1.09),.045,'woodr',1,.7)
    # ----- people in the hallway
    person('b_drink',a:=-23.1,Y0+.95,0,math.pi*.05+math.pi*0+.2,(.8,.8,.78));person('c_wait',-22.4,Y0+1.0,0,-.9+0,(.85,.5,.02));person('f_wait',-19.9,Y0+.72,0,.15,(.03,.09,.3))
    person('d_stand',-21,Y0-1.35,0,math.pi,(.03,.03,.035));person('a_stand',-18.2,Y0-1.4,0,math.pi*.95,(.03,.03,.035))
    person('e_wait',-8.6,Y0+.75,0,.1,(.02,.14,.07));person('a_drink',-7.4,Y0+1.0,0,.4);person('d_stand',-7.7,Y0-1.2,0,math.pi,(.45,.02,.03))
    person('f_walk',-29.4,-9.75,0,math.pi/2*1.0+0,(.85,.5,.02));person('c_walk',-28.6,-9.3,0,math.pi/2,(.45,.02,.03));person('b_walk',-11.5,-9.6,0,math.pi/2,(.12,.25,.38));person('a_walk',-15.4,-13.6,0,-math.pi/2,(.8,.8,.78));person('d_walk',-14.3,-14.1,0,-math.pi/2,(.85,.5,.02));person('e_walk',3.2,-10.5,0,-math.pi/2)
# ================================================================= TUNNEL to the pitch
def tunnel():
    global CUR;CUR='hall';w=1.75
    for s in(-1,1):box(min(s*w,s*(w+.3)),max(s*w,s*(w+.3)),Y1+.3,-.35,0,3.0,'conc')
    box(-w-.3,w+.3,Y1+.3,-.35,-.3,0,'floor');box(-w-.3,w+.3,Y1+.3,-.35,2.75,3.05,'conc')
    for s in(-1,1):cyl((s*(w-.09),Y1+.4,1.0),(s*(w-.09),.6,1.0),.024,'steel',14);[cyl((s*(w-.09),y,1),(s*w,y,.94),.01,'steel',8) for y in np.arange(Y1+.8,-.4,1.5)]
    for y in(-6.6,-3.6):box(-.55,.55,y-.05,y+.05,2.68,2.75,'cool');area((0,y,2.66),(0,y,0),1.1,.1,26,(1,.9,.78),150)
    # daylight-white floodlight pouring in from the ground outside: what draws the visible shaft
    a=area((0,2.2,4.6),(0,-9,-.6),3.0,2.4,900,(.86,.94,1),34,'shaft');return a
# ================================================================= PLAZA with food trucks
def truck(x,y,body,stripe,name,menu_,face):  # face -1: serving side looks at -Y, +1: +Y
    r=Matrix.Translation((x,y,0))@Matrix.Rotation(0 if face<0 else math.pi,4,'Z');before=set(o.name for o in bpy.data.objects)
    L,W=5.4,2.25;z0,z1=.55,2.95
    # shell built as walls so the inside shows through the hatch
    box(-L/2,L/2,W/2-.05,W/2,z0,z1,body,.02);box(-L/2,-L/2+.05,-W/2,W/2,z0,z1,body,.02);box(L/2-.05,L/2,-W/2,W/2,z0,z1,body,.02);box(-L/2-.02,L/2+.02,-W/2-.02,W/2+.02,z1,z1+.07,'cream',.03);box(-L/2,L/2,-W/2,W/2,z0-.06,z0,'steel')
    hx0,hx1,hz0,hz1=-1.75,1.55,1.32,2.42
    for a,b,c,d in((-L/2,hx0,z0,z1),(hx1,L/2,z0,z1),(hx0,hx1,z0,hz0),(hx0,hx1,hz1,z1)):box(a,b,-W/2,-W/2+.05,c,d,body,.006)
    box(-L/2-.004,L/2+.004,-W/2-.008,-W/2,.82,1.02,stripe,.003);box(-L/2,L/2,-W/2-.012,-W/2,z0,z0+.06,'chrome')
    box(hx0-.05,hx1+.05,-W/2-.42,-W/2+.1,hz0-.05,hz0,'steel',.008)          # counter
    for q in(hx0+.2,hx1-.2):cyl((q,-W/2-.36,hz0-.04),(q,-W/2,hz0-.36),.014,'steel',8)
    aw=box(hx0-.05,hx1+.05,-.62,.62,-.02,.02,stripe,.008);aw.location=((hx0+hx1)/2,-W/2-.58,hz1+.17);aw.rotation_euler=(-.27,0,0)      # raised hatch
    for q in(hx0+.05,hx1-.05):cyl((q,-W/2,hz1-.55),(q,-W/2-1.02,hz1+.02),.014,'chrome',8)
    card(((hx0+hx1)/2,-W/2-.012,z1-.26),3.0,.46,imgm(name,1.6));card((hx1+.62,-W/2-.02,1.86),.72,.88,imgm(menu_,1.1))
    # kitchen
    box(-2.4,2.2,W/2-.62,W/2-.05,z0,1.5,'steel',.008);box(-1.5,.6,W/2-.55,W/2-.08,2.25,2.6,'steel',.02);box(-1.4,-.2,W/2-.55,W/2-.1,1.5,1.56,'black',.005)
    for k in range(5):cyl((-1.2+k*.2,W/2-.34,1.6),(-1.08+k*.2,W/2-.34,1.6),.022,'pipe',10)
    for k in range(4):box(.7+k*.32,.96+k*.32,W/2-.4,W/2-.12,1.5,1.5+U(.12,.3),random.choice(['steel','white','red']),.008)
    box(-1.5,1.3,-.1,.1,2.86,2.9,'warm');area((0,-.05,2.84),(0,-.3,0),2.8,.3,230,(1,.74,.44),165)
    for k in range(9):ball((hx0+.15+k*.39,-W/2-1.12,hz1-.02),.032,'bulb',1);
    for k in range(5):cyl((hx1-.9+k*.1,-W/2-.2,hz0),(hx1-.9+k*.1,-W/2-.2,hz0+.17),.026,random.choice(['pipe','yellow','green']),12,.02)
    # cab, wheels, lamps
    box(L/2,L/2+1.15,-W/2+.08,W/2-.08,z0-.05,1.55,body,.1);box(L/2,L/2+.75,-W/2+.12,W/2-.12,1.55,2.35,'glassd',.12);box(L/2+1.1,L/2+1.24,-W/2+.05,W/2-.05,.42,.62,'chrome',.03)
    for sy in(-1,1):cyl((L/2+1.1,sy*.78,.98),(L/2+1.18,sy*.78,.98),.12,'chrome',22)
    for wx in(-1.7,L/2+.35):
        for sy in(-1,1):
            c=sy*(W/2-.1);cyl((wx,c-.12,.4),(wx,c+.12,.4),.4,'rubber',34);cyl((wx,c+sy*.121,.4),(wx,c+sy*.135,.4),.23,'chrome',26,.2)
    ob=[o for o in bpy.data.objects if o.name not in before]
    person_=[person('f_stand',-.7,.15,z0,0,(.03,.03,.035)),person('c_stand',.8,.2,z0,0,(.03,.03,.035))]
    for o in ob+person_:bpy.context.view_layer.update() if 0 else None;o.matrix_basis=r@o.matrix_basis
def plaza():
    global CUR;CUR='plaza'
    box(-75,X0-.3,-40,14,-.3,0,'pave');fx=X0-.3
    # brick front of the stand with the gate opening
    box(fx,fx+.35,-34,Y0,0,11,'facade');box(fx,fx+.35,Y1,12,0,11,'facade');box(fx,fx+.35,Y0,Y1,H,11,'facade')
    box(fx-.35,fx+.4,Y0-.45,Y0,0,H+.75,'conc',.03);box(fx-.35,fx+.4,Y1,Y1+.45,0,H+.75,'conc',.03);box(fx-.9,fx+.4,Y0-.45,Y1+.45,H,H+.8,'conc',.03);card((fx-.905,-12,H+.4),5.6,.7,imgm('gate',2.6),'-x')
    for y in(Y0+.9,-12,Y1-.9):spot((fx-.55,y,H-.05),(fx-.55,y,0),120,(1,.86,.66),110,.6,.08)
    glow=mat('glow',(.1,.1,.1),.3,emit=(1,.62,.3),es=.42);dark=mat('pane',(.02,.03,.04),.05,spec=.8)
    for z in(5.1,8.1):
        for y in np.arange(-32,11,2.5):box(fx-.03,fx+.05,y-.85,y+.85,z,z+1.7,glow if R()<.45 else dark);box(fx-.08,fx,y-.95,y+.95,z-.1,z,'conc')
    # turnstile rails
    for y in(-14.4,-13.2,-10.8,-9.6):box(fx-1.9,fx-.5,y-.07,y+.07,0,1.02,'steel',.03);cyl((fx-1.2,y+.07,.82),(fx-1.2,y+.5,.82),.018,'chrome',10)
    truck(-43.5,-7.2,'red','cream','grill','m_grill',-1);truck(-51.5,-7.4,'yellow','black','bunny','m_bunny',-1);truck(-46.6,-17.2,'teal','cream','coffee','m_coffee',1)
    # string lights
    P=[(-57,-6,4.4),(-54,-18.6,4.3),(-49.5,-5.6,4.5),(-46,-19,4.4),(-41.5,-5.7,4.5),(-38,-18.4,4.3),(-35.2,-6.5,4.6)]
    for p in P:cyl((p[0],p[1],0),(p[0],p[1],p[2]+.1),.035,'black',10)
    for p,q in zip(P,P[1:]):
        pts=[]
        for i in range(25):t=i/24;s=math.sin(math.pi*t)*.75;pts.append((p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t-s))
        tube(pts,.007,'black',res=1)
        for i in range(1,24,2):ball((pts[i][0],pts[i][1],pts[i][2]-.07),.036,'bulb',1)
        for f in(6,12,18):point((pts[f][0],pts[f][1],pts[f][2]-.12),85,(1,.6,.28),.12)
    # tables, bins, bollards
    for x,y,a in((-53.8,-14.6,.2),(-41.2,-14.4,-.15),(-39,-10,.5)):
        g=len(bpy.data.objects);b4=set(o.name for o in bpy.data.objects)
        for k in range(5):box(-.9,.9,-.36+k*.145,-.23+k*.145,.72,.76,'woodr',.006)
        for s in(-1,1):
            for k in(0,1):box(-.9,.9,s*.72-.13+k*.14,s*.72+k*.14,.42,.455,'woodr',.006)
            box(s*.6-.03,s*.6+.03,-.8,.8,.36,.42,'woodr',.004)
            for t in(-1,1):box(s*.6-.03,s*.6+.03,-.04,.04,-.4,.4,'woodr',.004,(t*.5,0,0)).location=(s*.6,t*.42,.37)
        for k in range(3):cyl((-.5+k*.45,.1,.76),(-.5+k*.45,.1,.88),.034,random.choice(['white','red','teal']),14,.042)
        r=Matrix.Translation((x,y,0))@Matrix.Rotation(a,4,'Z')
        for o in bpy.data.objects:
            if o.name not in b4:o.matrix_basis=r@o.matrix_basis
    for x,y in((-48.2,-9.3),(-40.2,-9.0)):cyl((x,y,0),(x,y,.82),.23,'green',28,.27);cyl((x,y,.82),(x,y,.9),.285,'black',28,.26)
    pi=math.pi
    for k,x,y,a,t in(('b_wait',-43.2,-9.35,pi,(.85,.5,.02)),('c_drink',-44.4,-9.5,pi*.92,(.45,.02,.03)),('f_wait',-43.4,-10.2,pi*1.05,None),('d_wait',-43.1,-11,pi,(.05,.18,.2)),('a_wait',-51,-9.6,pi,(.8,.8,.78)),('e_drink',-52.1,-9.7,pi*1.1,(.03,.09,.3)),('c_wait',-50.7,-10.5,pi,(.85,.5,.02)),('d_drink',-47,-15.05,0,(.85,.5,.02)),('f_wait',-46.1,-14.7,.1,(.02,.14,.07)),
        ('a_drink',-53.2,-13.6,.3,None),('b_drink',-54.7,-15.7,-2.6,None),('e_wait',-40.6,-13.1,.4,None),('c_wait',-41.7,-13.2,-.5,(.2,.05,.09)),('a_walk',-38.2,-12.9,pi/2,(.03,.09,.3)),('d_walk',-37.6,-13.5,pi/2,(.8,.8,.78)),('b_walk',-39.6,-11.2,-pi/2,(.55,.45,.3)),('f_walk',-36.6,-10.7,pi/2,(.85,.5,.02)),('d_stand',-39.3,-8.9,1.1,None),('a_wait',-38.6,-9,-1.1,None)):person(k,x,y,0,a,t)
    # smoke-lit evening sky and the glow of the floodlights above the stand
    area((-50,-12,16),(-50,-12,0),30,30,1500,(.35,.5,1),180)
# ================================================================= THE GROUND
def bowl(b0=167.4,d0=14.2,lvl=5.0,people=True):
    global CUR;CUR='bowl';D=json.load(open('/home/claude/film/bowl.json'));dec=lambda s:np.frombuffer(base64.b64decode(s),'<f4')
    a=math.radians(b0);r=D['R'][round(b0)]+d0;px,pz=r*math.sin(a),-r*math.cos(a);ix,iz=-math.sin(a),math.cos(a)     # inward direction
    def tf(p):  # site (x east, z south, y up) -> local: +Y toward the pitch
        dx,dz=p[:,0]-px,p[:,2]-pz;yy=dx*ix+dz*iz;xx=dx*(-iz)+dz*ix;return np.stack([xx,yy,p[:,1]-lvl],1)
    mm={'concrete':'conc','deck':mat('deck',(.36,.35,.32),.8,var=.3,bump=(9,.3,.01)),'under':'ceil','floor':'black','dark':'black','steel':'steel','white':'white','slate':mat('slate',(.12,.14,.17),.5),'vault':mat('vault',(.3,.34,.4),.5),'vaultIn':mat('vaultIn',(.6,.63,.66),.7,emit=(.8,.9,1),es=.12),'solar':'glassd','brick':'facade','timber':'woodr','lawn':mat('lawn',(.035,.1,.018),.9),'road':'pave','glass':'glassd','facade':'glassd','room':mat('room',(.2,.15,.1),.7,emit=(1,.7,.4),es=1.1),'flats':'conc','tile':'red','water':'glassd','sand':'cream','x':'white'}
    by={}
    for g in D['g']:
        if g['id'].startswith('land:') :continue
        p=tf(dec(g['p']).reshape(-1,3));t=p.reshape(-1,3,3);c=t.mean(1);k=(np.abs(c[:,0])<2.6)&(c[:,1]<1.2)&(c[:,1]>-26);hide=(c[:,1]<-1.0)&(np.abs(c[:,0])<44)&(c[:,2]<4.6)&(c[:,1]>-34)&False
        keep=~(k&(c[:,2]<9))&~((c[:,1]<-.35)&(np.abs(c[:,0])<48)&(c[:,1]>-42)&(c[:,2]<4.6))
        if g['id']=='shell':keep&=~((np.abs(c[:,0])<40)&(c[:,1]<0))
        by.setdefault(g['k'],[]).append(t[keep].reshape(-1,3))
    for k,l in by.items():
        v=np.concatenate(l);n=len(v)//3
        if not n:continue
        me=bpy.data.meshes.new('bowl_'+k);me.vertices.add(len(v));me.vertices.foreach_set('co',v.astype('f4').ravel());me.loops.add(len(v));me.loops.foreach_set('vertex_index',np.arange(len(v)));me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(0,len(v),3));me.polygons.foreach_set('loop_total',np.full(n,3));me.update();obj(me,'bowl_'+k,mm[k])
    # field with mown stripes, rope, pitch
    def gr(d):
        N,L=d['N'],d['L'];sx=N.new('ShaderNodeSeparateXYZ');mp=N.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,0,-(a-math.pi));L.new(d['geo'].outputs['Position'],mp.inputs[0]);L.new(mp.outputs[0],sx.inputs[0]);w=N.new('ShaderNodeMath');w.operation='PINGPONG';w.inputs[1].default_value=5;L.new(sx.outputs[1],w.inputs[0]);g=N.new('ShaderNodeMath');g.operation='GREATER_THAN';g.inputs[1].default_value=2.5;L.new(w.outputs[0],g.inputs[0]);c=d['mix'](g.outputs[0],(.032,.115,.012),(.062,.19,.022));c=d['mix'](1.0,c,d['ramp'](d['nz'](1.6,9,.7),.25,.75,(.72,.75,.7),(1.15,1.12,1.0)),'MULTIPLY');b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.5;b.inputs['Distance'].default_value=.02;L.new(d['nz'](60,3),b.inputs['Height']);L.new(b.outputs[0],d['I']['Normal']);return c
    ring=lambda f,h,n=180:tf(np.array([[ (D['R'][round(i*360/n)%360]+f)*math.sin(math.radians(i*360/n)),h,-(D['R'][round(i*360/n)%360]+f)*math.cos(math.radians(i*360/n))] for i in range(n)]))
    v=ring(.6,.02);me=bpy.data.meshes.new('field');me.from_pydata(v.tolist(),[],[tuple(range(len(v)))]);o=obj(me,'field',mat('grass',(.05,.15,.02),.75,extra=gr))
    if me.polygons[0].normal.z<0:me.flip_normals()
    rp=ring(-4.2,.12);tube([tuple(p) for p in rp]+[tuple(rp[0])],.12,mat('rope',(.75,.75,.72),.5))
    q=tf(np.array([[-1.525,.03,-11],[1.525,.03,-11],[1.525,.03,11],[-1.525,.03,11]],float));me=bpy.data.meshes.new('pitch');me.from_pydata(q.tolist(),[],[(0,1,2,3)]);obj(me,'pitch',mat('strip',(.5,.38,.2),.85,var=.2))
    # chairs, one merged mesh; people as instances
    ce=mat('chair',(.012,.075,.045),.32,coat=.4);cv=[];cf=[];n=0;half=[(-.21,.2,.42),(.21,.2,.42),(.21,-.18,.42),(-.21,-.18,.42),(.21,-.27,.88),(-.21,-.27,.88)]   # local: x, forward, up
    rnd=random.Random(3);ps=[]
    seats=D['seats'];P3=tf(np.array([[s[0],s[1],s[2]] for s in seats]))
    F3=tf(np.array([[s[0]+math.sin(s[3]),s[1],s[2]+math.cos(s[3])] for s in seats]))-P3
    for i,s in enumerate(seats):
        x,y,z=P3[i];fx_,fy_=F3[i,0],F3[i,1]
        if abs(x)<2.15 and -26<y<.6:continue
        if y<-.35 and abs(x)<48 and z<4.9:continue
        if y<-30 and abs(x)<60:continue
        rx,ry=fy_,-fx_
        for hx,hf,hz in half:cv.append((x+rx*hx+fx_*hf,y+ry*hx+fy_*hf,z+hz))
        cf+=[(n,n+1,n+2,n+3),(n+3,n+2,n+4,n+5)];n+=6
        if rnd.random()<.72:ps.append((x,y,z,math.atan2(fx_,-fy_)))
    me=bpy.data.meshes.new('chairs');me.from_pydata(cv,[],cf);o=obj(me,'chairs',ce);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.025
    if people:
        for x,y,z,yaw in ps:
            k=rnd.choice('abcdef')+('_cheer' if rnd.random()<.16 else '_lap');person(k,x+fx_*0,y,z,yaw+rnd.uniform(-.15,.15),rnd.choice(SHIRT),.455)
    # terrace crowd and grass bank stay as in the plan; players
    for u,w,yw in((-8.6,.45,1.6),(9.6,-1.3,0),(16,1.2,3.1),(-17,1,0),(-6,-30,0),(-28,32,0),(10,44,0),(24,-42,0),(56,14,0),(-55,-22,0),(38,-8,0)):
        q=tf(np.array([[w,0.03,-u]],float))[0];person('a_stand',q[0],q[1],q[2],math.atan2(-q[0],0)+yw,(.85,.5,.02))
    # masts
    for b,rr in((28,122),(336,118),(240,119),(196,122),(148,128)):
        A=math.radians(b);q=tf(np.array([[rr*math.sin(A),0,-rr*math.cos(A)],[rr*math.sin(A),61,-rr*math.cos(A)],[0,0,0]]));cyl(q[0],q[1],1.0,'steel',14,.45);d=(V(q[2])-V(q[1])).normalized();c=V(q[1])
        l=spot(c+d*1.5,V(q[2]),6.2e5,(.86,.94,1),64,.5,2.2,'mast');h=bpy.data.meshes.new('head');rt=d.to_track_quat('Y','Z').to_matrix()
        lm=mat('lamp',(1,1,1),.4,emit=(.9,.96,1),es=90)
        for i in range(6):
            for j in range(7):p=c+rt@V((-3+i*1.2,.6,-3.6+j*1.2));o=ball(p,.42,lm,1)
        o=box(-4,4,-.2,.2,-4.6,4.6,'black');o.location=c;o.rotation_euler=rt.to_euler()
    # the last metres: parapet walls beside the opening and the landing
    CUR='hall'
    for s in(-1,1):box(min(s*1.75,s*2.0),max(s*1.75,s*2.0),-.4,1.7,-.6,1.15,'conc',.015);cyl((s*1.87,-.4,1.3),(s*1.87,1.7,1.3),.022,'steel',12)
    box(-2.0,2.0,-.4,1.5,-.35,0,'conc');box(-2.6,2.6,-.75,-.35,2.75,3.9,'conc',.02)
    CUR='bowl';return D
def world(sky=.012):
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;t=w.node_tree;N,L=t.nodes,t.links;bg=N.get('Background') or N.new('ShaderNodeBackground');tc=N.new('ShaderNodeTexCoord');sx=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Generated'],sx.inputs[0]);r=N.new('ShaderNodeValToRGB');L.new(sx.outputs[2],r.inputs[0]);e=r.color_ramp.elements;e[0].position=0;e[0].color=(.075,.07,.1,1);e[1].position=.45;e[1].color=(.008,.014,.036,1);L.new(r.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.55
