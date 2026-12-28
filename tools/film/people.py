"""Builds seated spectators and players from MakeHuman's CC0 assets: body shape, clothes, hair, pose, one texture sheet each."""
import json,re,sys,numpy as np
from PIL import Image,ImageFilter
import cv2
MH='mh/makehuman/data/';PX='public/data/proxies/'
V0=[];UV=[];F=[];grp=None
for l in open(MH+'3dobjs/base.obj'):
    if l[0]=='v' and l[1]==' ':V0.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt'):UV.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '):grp=l.split()[1]
    elif l.startswith('f ') and grp=='body':
        F.append([[int(y)-1 for y in x.split('/')[:2]] for x in l.split()[1:]])
V0=np.array(V0);UV=np.array(UV)
def target(p,k=1):
    d=np.zeros_like(V0)
    for l in open(MH+'targets/macrodetails/'+p+'.target'):
        if l[0]=='#' or not l.strip():continue
        a=l.split();d[int(a[0])]=[float(x) for x in a[1:4]]
    return d*k
sk=json.load(open(MH+'rigs/default.mhskel'));wt=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
bones=list(sk['bones']);bi={b:i for i,b in enumerate(bones)}
order=[];
def add(b):
    if b in order:return
    p=sk['bones'][b]['parent']
    if p:add(p)
    order.append(b)
for b in bones:add(b)
W=np.zeros((len(V0),len(bones)))
for b,l in wt.items():
    if b in bi:
        for v,w in l:W[v,bi[b]]=w
s=W.sum(1,keepdims=True);W[s[:,0]==0,bi['root']]=1;W/=W.sum(1,keepdims=True)
def rot(ax,deg):
    a=np.radians(deg);c,s=np.cos(a),np.sin(a);return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def pose(V,P):
    J={b:np.mean([V[i] for i in sk['joints'][sk['bones'][b]['head']]],0) for b in bones};M={}
    for b in order:
        p=sk['bones'][b]['parent'];R=np.eye(3)
        for ax,d in P.get(b,[]):R=rot(ax,d)@R
        if p:Rp,tp=M[p]
        else:Rp,tp=np.eye(3),np.zeros(3)
        Rg=Rp@R;head=Rp@J[b]+tp;M[b]=(Rg,head-Rg@J[b])
    A=np.array([M[b][0] for b in bones]);T=np.array([M[b][1] for b in bones]);return A,T
def skin(X,w,A,T):return np.einsum('vb,bij,vj->vi',w,A,X)+w@T
def sym(d):
    o={}
    for k,v in d.items():
        if k.endswith('.L'):o[k]=v;o[k[:-2]+'.R']=[(a,x if a=='x' else -x) for a,x in v]
        else:o[k]=v
    return o
SIT={'upperleg01.L':[('x',-78),('y',9)],'lowerleg01.L':[('x',80)],'foot.L':[('x',-4)],'spine05':[('x',4)],'spine03':[('x',5)],'spine01':[('x',5)],'neck01':[('x',-4)]}
P={'lap':sym({**SIT,'clavicle.L':[('z',-4)],'upperarm01.L':[('z',-37),('x',-17)],'lowerarm01.L':[('x',-37),('y',-30)],'wrist.L':[('x',14)]}),
 'lean':sym({**SIT,'spine05':[('x',13)],'spine03':[('x',12)],'spine01':[('x',9)],'neck01':[('x',-16)],'head':[('x',-8)],'upperarm01.L':[('z',-34),('x',-20)],'lowerarm01.L':[('x',-44),('y',-40)]}),
 'cross':sym({**SIT,'spine05':[('x',-3)],'upperarm01.L':[('z',-40),('x',-34)],'lowerarm01.L':[('x',-64),('y',-62)]}),
 'cheer':sym({**SIT,'clavicle.L':[('z',12)],'upperarm01.L':[('z',74),('x',-18)],'lowerarm01.L':[('z',16),('x',-22)]}),
 'field':sym({'upperleg01.L':[('x',-30),('z',9)],'lowerleg01.L':[('x',42)],'foot.L':[('x',-12)],'spine05':[('x',16)],'spine03':[('x',12)],'neck01':[('x',-18)],'head':[('x',-8)],'upperarm01.L':[('z',-30),('x',-34)],'lowerarm01.L':[('x',-46),('y',-14)]}),
 'stand':sym({'upperarm01.L':[('z',-40),('x',-4)],'lowerarm01.L':[('x',-22)],'upperleg01.L':[('z',2)]}),
 'bat':{'upperleg01.L':[('x',-22),('z',9)],'upperleg01.R':[('x',-22),('z',-9)],'lowerleg01.L':[('x',34)],'lowerleg01.R':[('x',34)],'foot.L':[('x',-12)],'foot.R':[('x',-12)],'spine05':[('x',18)],'spine03':[('x',10)],'neck01':[('x',-14)],'upperarm01.L':[('z',-44),('x',-46),('y',-26)],'lowerarm01.L':[('x',-24),('y',-22)],'upperarm01.R':[('z',44),('x',-46),('y',26)],'lowerarm01.R':[('x',-24),('y',22)]},
 'run':{'upperleg01.L':[('x',-52)],'lowerleg01.L':[('x',66)],'upperleg01.R':[('x',24)],'lowerleg01.R':[('x',48)],'spine05':[('x',12)],'upperarm01.L':[('z',-42),('x',34)],'lowerarm01.L':[('x',-78)],'upperarm01.R':[('z',42),('x',-46)],'lowerarm01.R':[('x',-82)]}}
P['wait']={**P['stand'],'upperleg01.L':[('z',5),('x',-3)],'upperleg01.R':[('z',-3),('x',3)],'spine05':[('z',3)],'neck01':[('x',6)],'upperarm01.R':[('z',36),('x',-10)],'lowerarm01.R':[('x',-88),('y',34)]}
P['drink']={**P['stand'],'upperleg01.L':[('z',4)],'upperleg01.R':[('z',-5),('x',4)],'head':[('y',14)],'upperarm01.L':[('z',-38),('x',-14)],'lowerarm01.L':[('x',-72),('y',-20)],'upperarm01.R':[('z',40),('x',2)],'lowerarm01.R':[('x',-14)]}
P['walk']={'upperleg01.L':[('x',-27)],'lowerleg01.L':[('x',12)],'foot.L':[('x',4)],'upperleg01.R':[('x',16)],'lowerleg01.R':[('x',26)],'foot.R':[('x',12)],'spine05':[('x',3)],'upperarm01.L':[('z',-42),('x',18)],'lowerarm01.L':[('x',-22)],'upperarm01.R':[('z',42),('x',-24)],'lowerarm01.R':[('x',-32)]}
import math as _m
for _k in range(16):
    f=_k/16*2*_m.pi;s,c=_m.sin(f),_m.cos(f)
    leg=lambda s,c:(('x',-22*s+(-4)),('x',max(4,26*max(0,c)**1.0*1.7+4+ (8 if s>0 else 0))))
    l,r=leg(s,c),leg(-s,-c)
    P[f'w{_k:02d}']={'upperleg01.L':[l[0]],'lowerleg01.L':[l[1]],'foot.L':[('x',-6*s+4)],'upperleg01.R':[r[0]],'lowerleg01.R':[r[1]],'foot.R':[('x',6*s+4)],'spine05':[('x',2),('y',4*s)],'spine01':[('y',-6*s)],'head':[('y',3*s)],'upperarm01.L':[('z',-42),('x',19*s+2)],'lowerarm01.L':[('x',-20+8*s)],'upperarm01.R':[('z',42),('x',-19*s+2)],'lowerarm01.R':[('x',-20-8*s)]}
def proxy(kind,name):
    d=json.load(open(f'{PX}{kind}/{name}/{name}.json'));fa=d['faces'];i=0;uv=np.array(d['uvs'][0]).reshape(-1,2);q=[]
    while i<len(fa):
        t=fa[i];i+=1;n=4 if t&1 else 3;v=fa[i:i+n];i+=n
        if t&2:i+=1
        u=None
        if t&8:u=fa[i:i+n];i+=n
        if t&16:i+=1
        if t&32:i+=n
        if t&64:i+=1
        if t&128:i+=n
        q.append([[a,b] for a,b in zip(v,u)])
    m=d['materials'][0];tex=Image.open(f"{PX}{kind}/{name}/{m['mapDiffuse']}").convert('RGBA')
    return dict(ref=np.array(d['metadata']['ref_vIdxs']),w=np.array(d['metadata']['weights']),off=np.array(d['metadata']['offsets']),uv=uv,f=q,tex=tex,dele=np.array(d['metadata']['deleteVerts']))
def neutral(im,h=None):  # logo off, colour out: the shirt takes any colour later
    a=np.array(im.convert('RGB')).astype(np.uint8);hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV);logo=((hsv[...,0]<22)&(hsv[...,1]>90)&(hsv[...,2]>60)).astype(np.uint8)
    return a,logo
def build(name,sex,eth,skinf,clothes,hair,poses,shoes='shoes01',muscle='averagemuscle',weight='averageweight',haircol=None,shirt=True,extra=None,age='young'):
    V=V0+target(f'{eth}-{sex}-{age}')+target(f'universal-{sex}-{age}-{muscle}-{weight}')
    parts=[('clothes',clothes),('hair',hair),('clothes',shoes)]
    if extra:parts.append(('clothes',extra))
    PR=[(k,n,proxy(k,n)) for k,n in parts if n];dele=np.zeros(len(V),bool)
    for k,n,p in PR:
        if k=='clothes' and len(p['dele'])>=1:
            q=p['dele'].astype(bool);m=min(len(q),len(dele));dele[:m]|=q[:m]
    S=512;sheet=Image.new('RGBA',(S*2,S*2),(0,0,0,255));cell=[(0,0),(1,0),(0,1),(1,1)]
    st=Image.open(f'public/data/skins/{skinf[0]}/textures/{skinf[1]}').convert('RGBA').resize((S,S),Image.LANCZOS);sheet.paste(st,(0,0))
    mats=[('skin',None,None)]
    out={}
    chunks=[]   # verts, weights, uv, quads, tag
    bf=[f for f in F if not all(dele[c[0]] for c in f)]
    chunks.append((V,W,UV,bf,0,None))
    for j,(k,n,p) in enumerate(PR):
        X=np.einsum('vk,vkj->vj',p['w'],V[p['ref']])+p['off'];w=np.einsum('vk,vkb->vb',np.clip(p['w'],0,None)/np.clip(p['w'],0,None).sum(1,keepdims=True),W[p['ref']])
        t=p['tex'].resize((S,S),Image.LANCZOS);c=min(j+1,3)
        if k=='hair':
            a=np.array(t).astype(float)
            if haircol is not None:
                l=a[...,:3].mean(2,keepdims=True);l=l/max(1,np.percentile(l[a[...,3]>128],80));a[...,:3]=np.clip(l*np.array(haircol),0,255)
            t=Image.fromarray(a.astype(np.uint8));bg=Image.fromarray(np.dstack([np.repeat(np.repeat(a[a[...,3]>128][:,:3].mean(0)[None,None],S,0),S,1),np.zeros((S,S))]).astype(np.uint8),'RGBA');m=np.array(t);b=np.array(bg);mask=m[...,3:4]/255.;m[...,:3]=(m[...,:3]*mask+b[...,:3]*(1-mask));t=Image.fromarray(m)
        else:
            m=np.array(t);m[...,3]=255
            if j==0 and shirt:
                hsv=cv2.cvtColor(m[...,:3],cv2.COLOR_RGB2HSV);out['hsv']=hsv
            t=Image.fromarray(m)
        if j<3:sheet.paste(t,(cell[c][0]*S,cell[c][1]*S))
        chunks.append((X,w,p['uv'],p['f'],c,'shirt' if j==0 and shirt else None))
    return V,chunks,sheet,poses,name
KIT=False
def finish(V,chunks,sheet,poses,name,seated=True):
    S=sheet.size[0]//2;ca=np.array(sheet);cl=ca[:S,S:,:3].astype(np.uint8);hsv=cv2.cvtColor(cl,cv2.COLOR_RGB2HSV).astype(int)
    # shirt pixels: found through the mesh (above the waist), then turned into neutral cloth without the logo
    X,w,uv,fs,c,tag=chunks[1];hip=np.mean([V[i] for i in sk['joints'][sk['bones']['spine05']['head']]],0)[1]
    mask=np.zeros((S,S),np.uint8);tint=np.zeros(len(X))
    arms=w[:,[bi[b] for b in bones if re.match('upperarm|lowerarm|clavicle|shoulder',b)]].sum(1)
    top=(X[:,1]>hip-1.05)|(arms>.3)
    # hem: jeans texels are darker-saturated below; decide per face by mean height
    for f in fs:
        if KIT or np.mean([X[a][1] for a,_ in f])>hip-.75 or np.mean([arms[a] for a,_ in f])>.3:
            cv2.fillPoly(mask,[np.array([[uv[b][0]*S,(1-uv[b][1])*S] for _,b in f],np.int32)],1)
            for a,_ in f:tint[a]=1
    if tag:
        logo=((hsv[...,0]<24)&(hsv[...,1]>80)&(hsv[...,2]>70)&(mask>0)).astype(np.uint8);logo=cv2.morphologyEx(logo,cv2.MORPH_OPEN,np.ones((2,2)));cn,_=cv2.findContours(cv2.dilate(logo,np.ones((25,25))),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE);logo[:]=0;[cv2.fillConvexPoly(logo,cv2.convexHull(q),1) for q in cn if cv2.contourArea(q)<S*S*.12];logo=cv2.dilate(logo,np.ones((13,13)));logo=logo*(mask>0);base=cv2.inpaint(cl[...,::-1].copy(),logo,5,cv2.INPAINT_TELEA)[...,::-1]
        g=cv2.cvtColor(base,cv2.COLOR_RGB2GRAY).astype(float);med=np.median(g[mask>0]);blur=cv2.GaussianBlur(g,(0,0),18);g2=np.clip(200*(g/np.maximum(blur,8))**.8*(blur/med)**.35,40,245)
        m3=cv2.dilate(mask,np.ones((3,3)))[...,None];cl=(np.repeat(g2[...,None],3,2)*m3+cl*(1-m3)).astype(np.uint8);ca[:S,S:,:3]=cl
    sheet=Image.fromarray(ca)
    res=[]
    for pn in poses:
        A,T=pose(V,P[pn]);pos=[];uvo=[];ti=[];idx=[];n=0
        hipP=None
        for ci,(X,w,uv,fs,c,tag) in enumerate(chunks):
            Y=skin(X,w,A,T);m={}
            for f in fs:
                q=[]
                for a,b in f:
                    if (a,b) not in m:
                        m[(a,b)]=n;n+=1;pos.append(Y[a]);u,v=uv[b];cx,cy=c%2,c//2;uvo.append([(cx+np.clip(u,.002,.998))/2,(cy+1-np.clip(v,.002,.998))/2]);ti.append(tint[a] if ci==1 and tag else 0)
                    q.append(m[(a,b)])
                idx+= [q[0],q[1],q[2]]+([q[0],q[2],q[3]] if len(q)==4 else [])
        pos=np.array(pos)*.1
        res.append((f'{name}_{pn}',pos,np.array(uvo),np.array(ti),np.array(idx)))
    return res,sheet
def normals(p,i):
    # weld by position for smooth shading
    k={};r=np.array([k.setdefault(tuple(np.round(x,5)),len(k)) for x in p]);t=i.reshape(-1,3);n=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);N=np.zeros((len(k),3))
    for j in range(3):np.add.at(N,r[t[:,j]],n)
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);return N[r]
BLK=(34,30,29);BR=(78,54,40);BL=(176,142,92)
MODELS=[
 dict(name='a',sex='male',eth='african',skinf=('young_african_male','young_darkskinned_male_diffuse.png'),clothes='male_casualsuit04',hair='afro01',haircol=BLK,poses=['lap','lean','cheer']),
 dict(name='b',sex='male',eth='caucasian',skinf=('young_caucasian_male','young_lightskinned_male_diffuse.png'),clothes='male_casualsuit06',hair='short02',haircol=BR,poses=['lap','cross','lean']),
 dict(name='c',sex='female',eth='african',skinf=('young_african_female','young_darkskinned_female_diffuse.png'),clothes='female_casualsuit01',hair='Braid01',haircol=BLK,poses=['lap','cheer']),
 dict(name='d',sex='female',eth='caucasian',skinf=('young_caucasian_female','young_lightskinned_female_diffuse.png'),clothes='female_casualsuit01',hair='ponytail01',haircol=BL,poses=['lap','lean']),
 dict(name='e',sex='male',eth='asian',skinf=('middleage_african_male','middleage_darkskinned_male_diffuse.png'),clothes='male_casualsuit02',hair='short04',haircol=BLK,poses=['lap','lean','cross'],weight='maxweight'),
 dict(name='f',sex='male',eth='african',skinf=('middleage_african_male','middleage_darkskinned_male_diffuse.png'),clothes='male_casualsuit06',hair='short04',haircol=(24,22,22),poses=['lap','cross','cheer']),
 dict(name='p',sex='male',eth='african',skinf=('young_african_male','young_darkskinned_male_diffuse.png'),clothes='male_casualsuit04',hair='short04',haircol=(24,22,22),muscle='maxmuscle',poses=['field','stand','bat','run'])]

import pickle,os
os.makedirs('out2',exist_ok=True);allr={}
for m in MODELS[:6]:
    m['poses']=['lap','cheer','stand','wait','drink','walk']+[f'w{k:02d}' for k in range(16)];r,sheet=finish(*build(**m));sheet.save(f"out2/{m['name']}.png")
    for n,p,u,t,i in r:allr[n]=dict(p=p.astype('f4'),n=normals(p,i).astype('f4'),u=u.astype('f4'),t=t.astype('f4'),i=i.astype('u4'));print(n,len(i)//3,p.min(0).round(2),p.max(0).round(2))
pickle.dump(allr,open('out2/people.pkl','wb'))
