import sys;exec(open('/home/claude/film/scene.py').read())
from PIL import Image as I
def person(*a,**k):
    o=bpy.data.objects.new('person',None);S.collection.objects.link(o);return o
import json
SKIP=('bulb','warm','cool','neon','neong','foam','beer','bot','glassd','p_','img_','lamp','chrome','glow','pane')
hallway();tunnel();plaza();bpy.context.view_layer.update()
names=sorted({m.name for m in bpy.data.materials if m.name.startswith('img_')});base=sorted({n[4:].rstrip('0123456789.') if not n[4:].startswith('p') else n[4:].rstrip('.')[:2] for n in names})
def img(n):return [i for i in bpy.data.materials[n].node_tree.nodes if i.type=='TEX_IMAGE'][0].image.name
A=I.new('RGB',(2048,2048),(8,10,9));pos={};x=y=h=0
for f in sorted({img(n) for n in names},key=lambda f:-I.open('img/'+f).height):
    a=I.open('img/'+f).convert('RGB');w=760 if a.width>a.height*1.5 else 400;a=a.resize((w,round(a.height*w/a.width)),I.LANCZOS)
    if x+w+8>2048:x=0;y+=h+8;h=0
    A.paste(a,(x,y));pos[f]=(x,y,a.width,a.height);x+=w+8;h=max(h,a.height)
A.save('signs.png');print(y+h)
dg=bpy.context.evaluated_depsgraph_get();E={'hall':[[],[]],'plaza':[[],[]]};G={'hall':[[],[],[]],'plaza':[[],[],[]]}
L=V((-.35,-.5,.8)).normalized()
for room in E:
    for o in COL[room].objects:
        if o.type!='MESH' or o.name[:6]=='person' or not o.data.materials:continue
        mt=o.data.materials[0];n=mt.name
        if not n.startswith(SKIP) or n=='glow_cap':continue
        e=o.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();M_=o.matrix_world;co=[M_@v.co for v in me.vertices];nm=M_.to_3x3()
        b=[x for x in mt.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0];bc=b.inputs['Base Color'].default_value[:3];em=b.inputs['Emission Color'].default_value[:3];es=b.inputs['Emission Strength'].default_value
        if n.startswith('img_'):
            px,py,w,h=pos[img(n)];k=max(.22,es);uv=me.uv_layers[0].data
            for t in me.loop_triangles:
                for q in t.loops:G[room][0].append(co[me.loops[q].vertex_index][:]);u=uv[q].uv;G[room][1].append(((px+u[0]*w)/2048,1-(py+(1-u[1])*h)/2048));G[room][2].append((k,)*3)
        else:
            for t in me.loop_triangles:
                g=t.use_smooth if hasattr(t,'use_smooth') else False
                for vi in t.vertices:
                    N_=(nm@(me.vertices[vi].normal if g else t.normal)).normalized();s=.5+.5*N_.dot(L)
                    if es>5:c=[x*min(es,9) for x in em]
                    elif n in('chrome',):c=[.03+.55*s**3+.1*abs(N_.x)]*3
                    elif n.startswith('bot') or n=='beer':c=[x*(.25+1.1*s) for x in bc]
                    elif n.startswith('glow'):c=[x*.42 for x in em]
                    else:c=[x*(.4+.7*s) for x in bc]
                    E[room][0].append(co[vi][:]);E[room][1].append(c)
        e.to_mesh_clear()
for r in E:np.savez(f'ex_{r}.npz',p=np.array(E[r][0],'f4'),c=np.array(E[r][1],'f4'),sp=np.array(G[r][0],'f4'),su=np.array(G[r][1],'f4'),sc=np.array(G[r][2],'f4'));print(r,len(E[r][0])//3,len(G[r][0])//3)
