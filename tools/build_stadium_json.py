# Builds stadium.json from the public seat map.
# Usage: python3 build_stadium_json.py <dir with map.json, the status response (resp_om_api*) and next.json> <output stadium.json>
import json,math,re,os,sys
from collections import Counter,defaultdict
D=sys.argv[1];OUT=sys.argv[2]
d=json.load(open(D+'/map.json'))['seatMap']
st=json.load(open([D+'/'+f for f in os.listdir(D) if f.startswith('resp_om_api')][0]))['status']
nx=json.load(open(D+'/next.json'))['props']['pageProps']['shop']
K=0.024;PITCH=32.6*K
def rot(x,y,a):
    a=math.radians(a);return x*math.cos(a)-y*math.sin(a), x*math.sin(a)+y*math.cos(a)
# prices: seatingReference -> admit-1 price
ref2seat={c['ref']:c.get('seatingReference') for c in nx['categories']}
catname={c.get('seatingReference'):c['name'] for c in nx['categories']}
price={}
for t in nx['tickets']:
    sr=ref2seat.get(t['categoryRef'])
    if sr and t['name'].strip('>').strip().startswith('Admit 1') and t['price']>0 and t.get('active',True):
        price.setdefault(sr,t['price'])
cats={c['_id']:c for c in d['categories']}
LEVEL=[(r'^Unity Ground',1.3,0.34),(r'^Unity Pavilion Ground',13.6,0.3),(r'^Unity Pavilion Level 1',17.2,0.3),(r'^Unity Pavilion L2',20.4,0.46),(r'^Unity Pavilion Level 3',29.6,0.3),(r'^Unity Pavilion Level 4',33.4,0.3),
 (r'^Memorial Ground',1.3,0.34),(r'^Memorial Stand Level 1',10.2,0.3),(r'^Memorial Stand Level 2',13.8,0.3),(r'^Memorial Pavilion L3',17.4,0.46),
 (r'^Centenary Ground',1.3,0.34),(r'^Centenary Pavilion Level 1',7.6,0.3),(r'^Centenary Pavilion Level 2',11.2,0.3),(r'^Centenary Pavilion Level 3',14.8,0.3),
 (r'^Taverners Ground',1.3,0.34),(r'^Taverners Pavilion Level 2',5.6,0.3),(r'^Taverners Pavilion Level 3',9.2,0.3),(r'^Taverners Pavilion L4',12.8,0.3),
 (r'^Western Pavilion Level 1',5.0,0.3),(r'^Western Pavilion Level 2',8.6,0.3),(r'^Sun Corner',1.6,0.3),(r'^Corner Hospitality',5.2,0.3),(r'Yoga Experience Suite Level 1',4.0,0.3),(r'^Yoga Experience Suite Roof',8.0,0.3)]
def level(name,blk):
    if name.startswith('Western Pavilion Level 1') and 'Gallery' in blk: return 3.2,0.3
    for p,h,r in LEVEL:
        if re.search(p,name.strip()):return h,r
    print('NOLEVEL',name);return 2,0.3
STAND=[('Unity','Unity Stand'),('Memorial','Memorial Stand'),('Centenary','Centenary Pavilion'),('Taverners','Taverners Pavilion'),('Western','Western Pavilion'),('Sun Corner','Sun Corner'),('Corner Hosp','Taverners Pavilion'),('Yoga','Taverners Pavilion')]
def stand(n):
    for a,b in STAND:
        if a in n:return b
    return n
gates=[];gi=lambda g:(gates.append(g) if g not in gates else None,gates.index(g))[1]
catl=[];ci=lambda c:(catl.append(c) if c not in catl else None,catl.index(c))[1]
blocks=[];seats=[];rows=[];secs=[];stat=Counter()
for s in d['layers'][0]['sections']:
    sx,sy,sr=s['x'],s['y'],s.get('rotation',0)
    W=lambda x,y:(lambda p:((p[0]+sx)*K,(p[1]+sy)*K))(rot(x,y,sr))
    poly=[W(c['x'],c['y']) for c in s['coordinates']]
    secrec=None
    for g in s['groups']:
        name=g['sectionName'].strip();H0,ris=level(name,g['name'])
        suite=cats.get(s['categoryId'],{}).get('name','').startswith('Suites') or 'Suite' in g['name'] or name.startswith(('Western','Sun','Corner','Yoga')) or 'Level' in name and 'L2' not in name and 'L3' not in name
        if name.startswith(('Unity Pavilion L2','Memorial Pavilion L3')): suite=False
        R=[]
        for r in g['rows']:
            pts=[]
            for se in r['seats']:
                lx=r['x']+se.get('x',0);ly=r['y']+se.get('y',0)
                x,y=rot(lx,ly,g['rotation']);x+=g['x'];y+=g['y'];pts.append(W(x,y))
            R.append(pts)
        allp=[p for pts in R for p in pts]
        gc=(sum(p[0] for p in allp)/len(allp),sum(p[1] for p in allp)/len(allp))
        L=math.hypot(*gc);out=(gc[0]/L,gc[1]/L)
        dep=[min((p[0]*out[0]+p[1]*out[1]) for p in pts) for pts in R]
        d0=min(dep)
        bi=len(blocks)
        bname=g['name'].strip()
        blocks.append(dict(stand=stand(name),section=name,block=bname,suite=suite,col=cats.get(g.get('categoryId') or g['rows'][0]['seats'][0]['categoryId'],{}).get('color','#888'),cat=ci(catname.get(g.get('categoryId'),cats.get(g.get('categoryId') or s['categoryId'],{}).get('name',''))) ))
        for ri,(r,pts) in enumerate(zip(g['rows'],R)):
            depth=max(0,(sum(p[0]*out[0]+p[1]*out[1] for p in pts)/len(pts))-d0)
            ridx=depth/PITCH
            h=H0+ridx*ris+0.004*ridx*ridx*(ris>0.33)
            # facing: normal of row line toward field
            a,b=pts[0],pts[-1]
            if len(pts)>1 and math.dist(a,b)>0.3:
                tx,tz=(b[0]-a[0])/math.dist(a,b),(b[1]-a[1])/math.dist(a,b);nx_,nz_=-tz,tx
            else: nx_,nz_=-out[0],-out[1]
            mx,mz=sum(p[0] for p in pts)/len(pts),sum(p[1] for p in pts)/len(pts)
            if nx_*mx+nz_*mz>0:nx_,nz_=-nx_,-nz_
            yaw=math.atan2(nx_,nz_)
            rows.append([round(a[0],2),round(a[1],2),round(b[0],2),round(b[1],2),round(h,2),round(yaw,3),bi])
            for se,p in zip(r['seats'],pts):
                sv=st.get(se.get('statusId'),'free');stat[sv]+=1
                code={'free':0,'booked':1,'reserved':1,'blocked':2,'closed':2}.get(sv,2)
                pc=se['categoryId'];pr=price.get(pc,0)
                seats.append([round(p[0],2),round(h,2),round(p[1],2),round(yaw,3),bi,r['name'],se['seatName'],code,gi(se.get('gate','')),pr,len(rows)-1])
        if secrec is None:
            fr=[ (p[0],p[1]) for p in R[dep.index(d0)]]
            fx,fz=sum(p[0] for p in fr)/len(fr),sum(p[1] for p in fr)/len(fr)
            secrec=dict(poly=[[round(x,2),round(z,2)] for x,z in poly],H0=H0,ris=ris,front=[round(fx,2),round(fz,2)],out=[round(out[0],4),round(out[1],4)],suite=suite,shade='Shade' in cats.get(s['categoryId'],{}).get('name',''),stand=stand(name),maxh=0)
        secrec['maxh']=max(secrec['maxh'],max(r[4] for r in rows if r[6]==bi))
    if secrec:secs.append(secrec)
ga=[]
for s in d['layers'][0]['ga']:
    sx,sy=s['x'],s['y']
    ga.append(dict(name=s['name'].replace('McDonalds ',''),poly=[[round((c['x']+sx)*K,2),round((c['y']+sy)*K,2)] for c in s['coordinates']],price=price.get(s['categoryId'],0),gate=s.get('gate',''),amount=s.get('amount',0)))
print(stat, len(seats),len(rows),len(blocks),len(secs))
print('prices',{catname.get(k,k):v for k,v in price.items()})
print('ga',[(g['name'],g['price'],g['amount']) for g in ga])
json.dump(dict(K=K,seats=seats,rows=rows,blocks=blocks,secs=secs,ga=ga,gates=gates,cats=catl),open(OUT,'w'),separators=(',',':'))
print(os.path.getsize(OUT))
