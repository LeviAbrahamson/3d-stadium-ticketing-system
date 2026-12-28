import os,sys;os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
from exr import rd,wr
import cv2,numpy as np,pyoidn
def tiles(c,T=1024,o=48):
    H=len(c);out=np.zeros_like(c)
    for y in range(0,H,T):
        for x in range(0,H,T):
            a,b=max(0,y-o),max(0,x-o);q=pyoidn.denoise(np.ascontiguousarray(c[a:min(H,y+T+o),b:min(H,x+T+o)]),filter_type='RTLightmap');out[y:y+T,x:x+T]=q[y-a:y-a+T,x-b:x-b+T]
    return out
for n in sys.argv[1:]:
    a=rd(f'lm_{n}.exr');print(a.shape,a[...,:3].mean(),a.max());m=(a[...,3]>.5) if a.shape[2]==4 else a.max(2)>0;c=np.nan_to_num(a[...,:3]).clip(0,60)
    k=np.ones((3,3),np.uint8)
    for _ in range(5):   # spread colour into the gaps so edges do not darken
        w=m.astype('f4');s=cv2.blur(c*w[...,None],(3,3));q=cv2.blur(w,(3,3));new=(~m)&(q>0);c[new]=s[new]/q[new][:,None];m=m|new
    c=tiles(c);print(n,c.mean())
    wr(f'lm_{n}_d.exr',c)
    cv2.imwrite(f'lm_{n}.jpg',(np.clip(c/2,0,1)**(1/2.2)*255).astype('u1')[::4,::4,::-1])
