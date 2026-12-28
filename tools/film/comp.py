"""Film finish: haze over picture, glow, film tone, a little lens character and grain."""
import sys,os,numpy as np,cv2,bpy
from exr import rd,wr
exec(open('/home/claude/film/cam.py').read())
s=bpy.context.scene;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.image_settings.file_format='PNG';s.render.image_settings.compression=5
TMP=f'/tmp/c{os.getpid()}.exr';W,H=1920,1080;os.makedirs('out',exist_ok=True);yy,xx=np.mgrid[0:H,0:W].astype('f4');rr=((xx/W-.5)**2*1.25+(yy/H-.5)**2)*1.6;vig=(1-.42*np.clip((rr-.12)/.6,0,1))[...,None]
def hz(f):
    p=f'hz/{f:04d}.exr';return rd(p)[...,:3].copy() if os.path.exists(p) else None
rng=np.random.default_rng(1)
for f in ([int(x) for x in sys.argv[1].split(',')] if ',' in sys.argv[1] else range(*[int(x) for x in sys.argv[1].split('-')])):
    a=rd(f'fr/{f:04d}.exr')[...,:3].copy();a=np.nan_to_num(a).clip(0,80);t=f/24
    q=[(hz(min(359,max(0,f+d))),w) for d,w in((-1,.25),(0,.5),(1,.25))];q=[(x,w) for x,w in q if x is not None]
    if q:
        h=sum(x*w for x,w in q)/sum(w for _,w in q);h=cv2.GaussianBlur(np.nan_to_num(h).clip(0,30),(0,0),1.1);h=cv2.resize(h,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_CUBIC).clip(0);k=float(np.interp(t,[0,5,7,11.8,13.6,14.4],[.5,.5,.85,.75,.24,.05]));a=a*.95+h*k
    b=np.minimum(a,30);l=b.max(2,keepdims=True);b=b*np.clip((l-1.2)/2,0,1);g=0
    for sg,w in((3,.10),(10,.07),(32,.05)):g=g+cv2.GaussianBlur(b,(0,0),sg)*w
    a=np.log1p((a+g)*6);a=cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC).clip(0);bl=cv2.GaussianBlur(a,(0,0),1.5);a=(a+.6*np.clip(a-bl,-.10,.10)).clip(0);a=np.expm1(a)/6*vig;l=(a*np.array([.2126,.7152,.0722])).sum(2,keepdims=True);a=(l+(a-l)*(1.12+.14*np.clip(t-12.6,0,1))).clip(0).astype('f4')
    wr(TMP,a);s.view_settings.exposure=expo(f);im=bpy.data.images.load(TMP);im.save_render(f'out/{f:04d}.png',scene=s);bpy.data.images.remove(im)
    p=cv2.imread(f'out/{f:04d}.png').astype('f4');n=cv2.GaussianBlur(rng.normal(0,1,(H//2,W//2)).astype('f4'),(0,0),.6);n=cv2.resize(n,(W,H))[...,None];p=p+n*5.2*(1-np.abs(p/255-.42));cv2.imwrite(f'out/{f:04d}.png',p.clip(0,255).astype('u1'),[cv2.IMWRITE_PNG_COMPRESSION,2])
