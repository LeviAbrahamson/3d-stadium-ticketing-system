import OpenEXR,numpy as np
def rd(p):
    with OpenEXR.File(p) as f:
        c=f.channels()
        if 'RGBA' in c:return c['RGBA'].pixels.astype('f4')
        if 'RGB' in c:return c['RGB'].pixels.astype('f4')
        k=lambda s:[v for n,v in c.items() if n.split('.')[-1]==s][0].pixels.astype('f4');return np.dstack([k('R'),k('G'),k('B')])
def wr(p,a):OpenEXR.File({'compression':OpenEXR.ZIP_COMPRESSION,'type':OpenEXR.scanlineimage},{'RGB':np.ascontiguousarray(a[...,:3].astype('f2'))}).write(p)
