"""The one-take camera move. Shared by the motion reference, the film and the haze pass."""
import math,numpy as np
FPS=24;N=360
# time (s): position, then what it looks at
K=[(0,(-58.5,-13.2,2.3),(-50,-9.4,1.7)),(1.6,(-53.2,-12.3,1.75),(-46.5,-8.6,1.7)),(3.2,(-46.6,-12.4,1.62),(-38,-11.2,2.2)),(4.8,(-39.8,-12.1,1.6),(-30,-12,2.1)),(6.2,(-33.6,-12.0,1.6),(-24.5,-14.2,1.65)),(7.6,(-27.6,-12.0,1.55),(-21.6,-15.9,1.55)),(9.0,(-21.4,-12.2,1.55),(-14.0,-13.9,1.65)),(10.4,(-13.4,-12.0,1.6),(-5,-11.4,1.75)),(11.6,(-6.2,-11.5,1.62),(1.1,-7.6,1.7)),(12.5,(-1.75,-10.0,1.62),(.0,-2,1.75)),(13.4,(-.12,-5.6,1.66),(0,4,2.0)),(14.2,(0,-1.6,1.9),(0,14,2.5)),(15.05,(0,1.55,2.45),(0,34,-1.6))]
from scipy.interpolate import PchipInterpolator,CubicSpline
T=np.array([k[0] for k in K]);Pp=np.array([k[1] for k in K]);Lp=np.array([k[2] for k in K])
sp=PchipInterpolator(T,Pp);sl=PchipInterpolator(T,Lp)
def sm(f,t,w=.32):
    s=np.linspace(-1,1,13);k=1-s**2;return (np.array([f(np.clip(t+q*w,0,15.05)) for q in s])*k[:,None]).sum(0)/k.sum()
def cam(fr):
    t=fr/FPS;p=sm(sp,t);l=sm(sl,t,.45);amp=min(1,t*1.5)
    p=p+amp*np.array([.012*math.sin(t*5.1),.022*math.sin(t*2.55+.6),.017*math.sin(t*5.1*2)+.012*math.sin(t*1.3)]);l=l+amp*np.array([0,.045*math.sin(t*1.9),.05*math.sin(t*2.3+1)])
    return p,l,.012*math.sin(t*1.25+.4)*amp
def lens(fr):return 23+2.0*math.sin(math.pi*min(1,fr/N))-2.5*max(0,(fr-315)/45)
def expo(fr):
    t=fr/FPS  # the eye adjusts: inside is lifted, then settles for the floodlit ground
    return float(np.interp(t,[0,4.6,6.4,12.2,13.6,14.6],[.3,.3,.22,.2,.12,.2]))
