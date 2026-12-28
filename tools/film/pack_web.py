import numpy as np,json,struct,os
from exr import rd
from PIL import Image
O='/home/claude/3d-stadium-ticketing-system/walk/';os.makedirs(O,exist_ok=True);K=2.6
enc=lambda c:(np.where(c<.0031308,c*12.92,1.055*np.power(np.clip(c,1e-9,None),1/2.4)-.055)*255+.5).clip(0,255).astype('u1')
def T(p):return np.stack([p[:,0],p[:,2],-p[:,1]],1)
def weld(cols):   # rows -> unique rows + index
    a=np.concatenate([np.ascontiguousarray(c).reshape(len(c),-1).astype('f4') for c in cols],1).round(5);b=np.ascontiguousarray(a).view(np.dtype((np.void,a.dtype.itemsize*a.shape[1])));_,f,i=np.unique(b,return_index=True,return_inverse=True);return f,i.ravel()
class Pack:
    def __init__(s):s.h={};s.b=[];s.o=0
    def put(s,a):
        a=np.ascontiguousarray(a);r=[s.o,int(a.size),a.dtype.str[1:]];b=a.tobytes();b+=b'\0'*((4-len(b)%4)%4);s.b.append(b);s.o+=len(b);return r
    def mesh(s,name,**k):
        ks=list(k);f,i=weld([k[q] for q in ks]);s.h[name]={'i':s.put(i.astype('u2') if len(f)<65535 else i.astype('u4')),**{q:s.put((k[q][f]*65535+.5).clip(0,65535).astype('u2') if q=='u' else (np.sqrt(k[q][f].clip(0,9)/9)*255).astype('u1') if q=='c' else k[q][f].astype('f4')) for q in ks}};print(name,len(i)//3,len(f))
    def save(s,p):
        j=json.dumps(s.h).encode();j+=b' '*((4-len(j)%4)%4);open(p,'wb').write(struct.pack('<I',len(j))+j+b''.join(s.b))
tex={}
for r in('hall','plaza'):
    al=rd(f'al_{r}.exr')[...,:3];lm=rd(f'lm_{r}_d.exr')[...,:3];
    if os.path.exists(f'lmm_{r}.exr'):
        q=rd(f'lmm_{r}.exr');k=q[...,:3].max(2)>1e-4;import cv2;s=cv2.medianBlur(q[...,:3].clip(0,8).astype('f4'),3);lm[k]=s[k]*.8;print(r,'metal',k.mean())
    c=al*lm;tex[r]=c
    Image.fromarray(enc(c/K)).save(O+r+'.webp',quality=80,method=5);Image.fromarray(enc(c/K)).resize((2048,2048),Image.LANCZOS).save(O+r+'_s.webp',quality=80,method=5)
    ro=Image.open(f'ro_{r}.png').convert('L');ro.resize((1024,1024)).save(O+r+'_r.webp',quality=70)
    g=np.load(f'geo_{r}.npz');p,u=T(g['p']),g['u'];t=p.reshape(-1,3,3);n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
    fl=(n[:,1]>.9)&(t[:,:,1].max(1)<.0005);m=np.repeat(fl,3);P=Pack();P.mesh('floor',p=p[m],u=u[m]);dead=(t[:,:,1].max(1)<-.01)|((n[:,1]<-.9)&(t[:,:,1].max(1)<.0))
    dead|=(t[:,:,1].min(1)<-.05)&(t[:,:,1].max(1)<.01)
    if r=='hall':dead|=(n[:,1]>.9)&(t[:,:,1].min(1)>3.9)
    m=np.repeat(~fl&~dead,3);P.mesh('set',p=p[m],u=u[m]);e=np.load(f'ex_{r}.npz');P.mesh('ex',p=T(e['p']),c=e['c']);P.mesh('signs',p=T(e['sp']),u=e['su'],c=e['sc']);P.save(O+r+'.bin')
Image.open('signs.png').save(O+'signs.webp',quality=86,method=5)
import shutil;shutil.copy('people.bin',O+'people.bin')
# ------- stalls for the stadium page: cut out of the same rooms
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
def comps(key):
    _,i=np.unique(key.round(4),axis=0,return_inverse=True);i=i.ravel();t=i.reshape(-1,3);n=i.max()+1;g=coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(n,n));_,l=connected_components(g,False);return l[t[:,0]]
S=2048;at=np.zeros((S,S,3),'f4');cur=[0,0,0];props=Pack()
def place(w,h):
    if cur[0]+w>S:cur[0]=0;cur[1]+=cur[2]+3;cur[2]=0
    r=(cur[0],cur[1]);cur[0]+=w+3;cur[2]=max(cur[2],h);assert cur[1]+h<=S,(cur,h);return r
JOB=[('truck1','plaza',(-47.2,-39,-9.9,-5.95),(-43.5,-7.2),-1),('truck2','plaza',(-55.3,-46.9,-10.1,-6.1),(-51.5,-7.4),-1),('truck3','plaza',(-51,-42.6,-18.6,-14.5),(-46.6,-17.2),1),('bar','hall',(-25.95,-15.65,-19.4,-14.8),(-20.75,-15.4),1)]
isl=[]
for name,r,(x0,x1,y0,y1),(cx,cy),face in JOB:
    def loc(p):
        q=p-np.array([cx,cy,0],'f4');q=q*np.array([-1,-1,1],'f4') if face>0 else q;return T(q)
    def sel(p,minz=.004):
        l=comps(p);t=p.reshape(-1,3,3);k=l.max()+1;lo=np.full((k,3),1e9);hi=np.full((k,3),-1e9)
        for j in range(3):np.minimum.at(lo[:,j],l,t[:,:,j].min(1));np.maximum.at(hi[:,j],l,t[:,:,j].max(1))
        ok=(lo[:,0]>x0)&(hi[:,0]<x1)&(lo[:,1]>y0)&(hi[:,1]<y1)&(hi[:,2]>.02)&(hi[:,2]<4.2);bin_=(hi[:,2]<.95)&(lo[:,2]<.01)&(hi[:,0]-lo[:,0]<.62)&(hi[:,0]-lo[:,0]>.4)&(hi[:,2]>.8);return (ok&~bin_)[l]
    g=np.load(f'geo_{r}.npz');p,u=g['p'],g['u'].copy();m=np.repeat(sel(p),3);p,u=p[m],u[m];l=comps(u);t=u.reshape(-1,3,2);c=tex[r];sc=1.0;nu=np.zeros_like(u)
    boxes=[]
    for k in range(l.max()+1):
        q=t[l==k].reshape(-1,2);a,b=q.min(0),q.max(0);boxes.append((k,a,b))
    for k,a,b in sorted(boxes,key=lambda z:-(z[2][1]-z[1][1])):
        X0,X1=int(np.floor(a[0]*4096)),int(np.ceil(b[0]*4096));Y0,Y1=int(np.floor((1-b[1])*4096)),int(np.ceil((1-a[1])*4096));w,h=max(2,int((X1-X0)*sc)+1),max(2,int((Y1-Y0)*sc)+1);x,y=place(w,h);import cv2
        at[y:y+h,x:x+w]=cv2.resize(c[max(0,Y0):Y1+1,max(0,X0):X1+1],(w,h),interpolation=cv2.INTER_AREA);mk=np.repeat(l==k,3);q=u[mk];nu[mk]=np.stack([(x+.5+(q[:,0]*4096-X0)/max(1,X1-X0)*(w-1))/S,1-(y+.5+((1-q[:,1])*4096-Y0)/max(1,Y1-Y0)*(h-1))/S],1)
    print(name,cur);pp=loc(p)
    if name=='bar':
        rf=np.array([[-5.3,3.66,-4.0],[5.3,3.66,-4.0],[5.3,3.66,.3],[-5.3,3.66,.3]],'f4');x,y=place(4,4);at[y:y+4,x:x+4]=.03;pp=np.r_[pp,rf[[0,2,1,0,3,2]]];nu=np.r_[nu,np.full((6,2),0)+[(x+2)/S,1-(y+2)/S]]
    props.mesh(name,p=pp.astype('f4'),u=nu.astype('f4'));e=np.load(f'ex_{r}.npz');m=np.repeat(sel(e['p']),3);props.mesh(name+'_ex',p=loc(e['p'][m]).astype('f4'),c=e['c'][m]);sm=np.repeat(sel(e['sp']),3);props.mesh(name+'_s',p=loc(e['sp'][sm]).astype('f4'),u=e['su'][sm],c=e['sc'][sm])
Image.fromarray(enc(at/K)).save(O+'props.webp',quality=82,method=5);props.save(O+'props.bin')
