exec(open('/home/claude/film/scene.py').read());import json
hallway();tunnel();plaza();bpy.context.view_layer.update();o=[]
W={w[0].name for w in WALK}
for c in('hall','plaza'):
    for q in COL[c].objects:
        if q.name[:6]=='person':
            m=q.matrix_world;l=m.translation;y=m.to_euler().z;k=q.data.name.split('_');o.append([k[0],'walk' if q.name in W else k[1],*[round(v,2) for v in(l.x,l.z,-l.y)],round(y,2),*[round(v,2) for v in q.color[:3]]])
json.dump(o,open('people.json','w'),separators=(',',':'));print(len(o))
