"""Moves the published seating plan onto the real ground.

The seating plan (plan.json) is a schematic: tiers that sit above one another are drawn side by side and the field is
the wrong shape. This script keeps every block, row, seat number, gate and price, and gives each seat the position it
has in the real stadium. Outline, stand extents and tier order were measured by eye from Google Maps satellite and
Google Earth 3D views; heights are estimates scaled against the 65 m floodlight masts. No imagery is copied.

Axes: x = east, y = up, z = south, metres, origin at the middle of the pitch. Bearings are clockwise from north.
Usage: python3 tools/georeference.py      (reads tools/plan.json, writes stadium.json and seat_roof.bin)
"""
import json, math, os, collections
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..')
P = json.load(open(HERE + '/plan.json'))
# edge of the playing area: bearing, metres from the pitch
EDGE = [(0,74.5),(30,71),(58,66),(94,66),(121,72),(143,76),(177,75.6),(200,71.5),(224,66),(252,62),(278,65.2),(296,68.5),(316,71.5),(337,74)]
# front of the Western Pavilion, which stands behind the grass bank
WEST = [(214,103),(230,98.5),(245,95),(264,90)]
def lerp(T, b, wrap=False):
    if wrap:
        b %= 360; T = [(T[-1][0]-360, T[-1][1])] + T + [(T[0][0]+360, T[0][1])]
    if b <= T[0][0]: return T[0][1]
    for (a, u), (c, v) in zip(T, T[1:]):
        if b <= c:
            t = (b-a)/(c-a); t = t*t*(3-2*t) if wrap else t
            return u+(v-u)*t
    return T[-1][1]
# id, stand, level, floor name, sections, plan bearings, real bearings, first row d0 (m behind the edge), floor h0, rise, row pitch, kind
T = [
 ('ug','Unity Stand',0,'Ground',('Unity Ground',),(168,236.5),(144,215),3,1.2,.25,.72,'open'),
 ('us0','Unity Stand',1,'Lower suites',('Unity Pavilion Ground',),(167.5,237),(144.5,214.5),25.8,9.5,.1,.62,'suite'),
 ('us1','Unity Stand',2,'Level 1 suites',('Unity Pavilion Level 1',),(166.5,238),(144.5,214.5),25.8,12.2,.1,.6,'suite'),
 ('u2','Unity Stand',3,'Level 2',('Unity Pavilion L2','Unity Pavilion L2 GS1'),(166.5,239.5),(143.5,215.5),21.5,14.4,.42,.82,'open'),
 ('us3','Unity Stand',4,'Level 3 suites',('Unity Pavilion Level 3',),(166.5,239.5),(144.5,214.5),36.8,22.3,.1,.6,'suite'),
 ('us4','Unity Stand',5,'Level 4 suites',('Unity Pavilion Level 4',),(167.5,240),(144.5,214.5),37.2,25.2,.1,.7,'suite'),
 ('mg','Memorial Stand',0,'Ground',('Memorial Ground',),(295.5,340.5),(266,312),3,1.2,.22,.74,'open'),
 ('ms1','Memorial Stand',1,'Level 1 suites',('Memorial Stand Level 1',),(293.5,339),(266.5,312),21,8.3,.1,.62,'suite'),
 ('ms2','Memorial Stand',2,'Level 2 suites',('Memorial Stand Level 2',),(292.5,339),(266.5,312),21,11.1,.1,.62,'suite'),
 ('m3','Memorial Stand',3,'Level 3',('Memorial Pavilion L3',),(292.5,338),(266.5,312),19.2,14.1,.42,.8,'open'),
 ('cg','Centenary Pavilion',0,'Ground',('Centenary Ground',),(-20,60),(-45.5,30),3,1.2,.28,.76,'open'),
 ('cs1','Centenary Pavilion',1,'Level 1 suites',('Centenary Pavilion Level 1',),(-21,62),(-45.5,30),14.9,7.4,.1,.64,'suite'),
 ('cs2','Centenary Pavilion',2,'Level 2 suites',('Centenary Pavilion Level 2',),(-21,62),(-45.5,30),14.9,10.6,.1,.64,'suite'),
 ('cs3','Centenary Pavilion',3,'Level 3 suites',('Centenary Pavilion Level 3',),(-22,63),(-45.5,30),14.9,13.8,.1,.64,'suite'),
 ('tg','Taverners Pavilion',0,'Ground',('Taverners Ground',),(140.5,165.5),(120.5,143),10.6,4.2,.34,.8,'open'),
 ('ts2','Taverners Pavilion',1,'Level 2 suites',('Taverners Pavilion Level 2',),(144.5,155.5),(125,141),21.5,8.4,.1,.75,'suite'),
 ('ts3','Taverners Pavilion',2,'Level 3 suites',('Taverners Pavilion Level 3',),(144.5,154.5),(125,141),21.5,11.6,.1,.75,'suite'),
 ('ts4','Taverners Pavilion',3,'Level 4 suites',('Taverners Pavilion L4',),(143.5,153.5),(125,141),21.5,14.8,.1,.75,'suite'),
 ('wp1','Western Pavilion',0,'Level 1 suites',('Western Pavilion Level 1',),(248.5,271.5),(230,255),0,5.9,.12,.66,'suite'),
 ('wp2','Western Pavilion',1,'Level 2 suites',('Western Pavilion Level 2',),(241.5,288.5),(216,263.5),0,9.2,.12,.66,'suite'),
 ('sc','Sun Corner',0,'Suite',('Sun Corner',),(129.5,137.5),(107.5,118),4,2.2,.3,.75,'box'),
 ('ch','Taverners Pavilion',0,'Corner suite',('Corner Hospitality Suite',),(128,135),(108.5,118),11,6.2,.3,.75,'box'),
 ('y1','Taverners Pavilion',0,'Yoga suite',('Yoga Experience Suite Level 1',),(120.5,127.5),(97.5,104.5),4,2.2,.3,.75,'box'),
 ('y2','Taverners Pavilion',1,'Yoga suite roof',('Yoga Experience Suite Roof',),(118.5,125.5),(97.5,104.5),4,5.6,.3,.75,'box'),
]
K = ['id','stand','level','floor','_s','_p','b','d0','h0','rise','pitch','kind']
tiers = [dict(zip(K, t)) for t in T]
for t in tiers: t['west'] = t['id'].startswith('wp'); t['rows'] = 0
bysec = {s: i for i, t in enumerate(tiers) for s in t['_s']}
base = lambda t, b: lerp(WEST, b) if t['west'] else lerp(EDGE, b, True) + t['d0']
def pos(t, b, dep):
    r = base(t, b) + dep; a = math.radians(b); return r*math.sin(a), -r*math.cos(a)
def bear(x, z, lo, hi):          # the plan draws north to the right and east downwards
    a = math.degrees(math.atan2(z, x))
    while a < lo-60: a += 360
    while a > hi+60: a -= 360
    return a
rows = collections.defaultdict(list)
for i, s in enumerate(P['seats']): rows[s[10]].append(i)
bl = collections.defaultdict(list)
for ri, r in enumerate(P['rows']): bl[r[6]].append(ri)
seats = [None]*len(P['seats']); roof = bytearray(len(seats)); gaps = collections.defaultdict(list)
# metres behind the edge where something is overhead: a roof, or the floor above
COVER = {'ug':12.8,'mg':15.5,'cg':12.9}
# The plan draws very wide aisles. Real ones are about 1.3 m, so each block is stretched to fill its share of the stand.
for ti, t in enumerate(tiers):       # the exact span each floor has on the plan
    a = [bear(s[0], s[2], *t['_p']) for s in P['seats'] if bysec[P['blocks'][s[4]]['section']] == ti]
    t['_p'] = (min(a)-.4, max(a)+.4)
AISLE = 1.3; wedge = {}
for ti, t in enumerate(tiers):
    if t['kind'] != 'open': continue
    rng = []
    for bi, b in enumerate(P['blocks']):
        if bysec[b['section']] == ti:
            a = [bear(P['seats'][i][0], P['seats'][i][2], *t['_p']) for ri in bl[bi] for i in rows[ri]]
            rng.append((sum(a)/len(a), max(len(rows[ri]) for ri in bl[bi]), bi))
    rng.sort(); rl, rh = t['b']; r = base(t, (rl+rh)/2)+4; g = math.degrees(AISLE/r); side = math.degrees(.6/r)
    room = (rh-rl)-2*side-g*(len(rng)-1); tot = sum(q[1] for q in rng); c = rl+side
    for _, n, bi in rng: w = n/tot*room; wedge[bi] = (c, c+w); c += w+g
for bi, b in enumerate(P['blocks']):
    ti = bysec[b['section']]; t = tiers[ti]; b['tier'] = ti
    pts = {ri: [(P['seats'][i][0], P['seats'][i][2]) for i in rows[ri]] for ri in bl[bi]}
    al = [p for q in pts.values() for p in q]; cx = sum(p[0] for p in al)/len(al); cz = sum(p[1] for p in al)/len(al)
    L = math.hypot(cx, cz); out = (cx/L, cz/L)
    dep = {ri: sum(p[0]*out[0]+p[1]*out[1] for p in q)/len(q) for ri, q in pts.items()}; d0 = min(dep.values()) if t['kind'] == 'open' else min(p[0]*out[0]+p[1]*out[1] for p in al)
    lo, hi = t['_p']; rl, rh = t['b']
    for ri, q in pts.items():
        k = round((dep[ri]-d0)/.782); t['rows'] = max(t['rows'], k+1); prev = None
        same = [e for rj in bl[bi] if round((dep[rj]-d0)/.782) == k for e in zip(rows[rj], pts[rj])]      # rows split in two halves
        by = sorted(same, key=lambda e: bear(*e[1], lo, hi)); order = {e[0]: n for n, e in enumerate(by)}
        for i, (x, z) in zip(rows[ri], q):
            if t['kind'] != 'open':            # suite rows can run front to back, so each seat keeps its own depth
                k = max(0, (x*out[0]+z*out[1]-d0)/.782); t['rows'] = max(t['rows'], math.ceil(k-.15)+1)
            if bi in wedge:                    # spread the row evenly over its block, no wider than 0.56 m a seat
                c0, c1 = wedge[bi]; n = len(by); r = base(t, (c0+c1)/2)+k*t['pitch']
                w = min((c1-c0)/n, math.degrees(.56/r)); real = (c0+c1)/2+(order[i]-(n-1)/2)*w
            else: real = min(max(rl+(bear(x, z, lo, hi)-lo)/(hi-lo)*(rh-rl), rl+.05), rh-.05)
            X, Z = pos(t, real, k*t['pitch']); A = pos(t, real-.3, k*t['pitch']); C = pos(t, real+.3, k*t['pitch'])
            tx, tz = C[0]-A[0], C[1]-A[1]; nx, nz = -tz, tx                # towards the field
            if nx*X+nz*Z > 0: nx, nz = -nx, -nz
            o = P['seats'][i]; Y = t['h0']+k*t['rise']
            seats[i] = [round(X,2), round(Y,2), round(Z,2), round(math.atan2(nx, nz),3), bi, o[5], o[6], o[7], o[8], o[9], ri]
            if prev: gaps[t['id']].append(math.dist(prev, (X, Z)))
            prev = (X, Z)
            roof[i] = 1 if t['kind']!='open' and t['id']!='sc' or t['id'] in ('u2','m3') or k*t['pitch']+t['d0'] >= COVER.get(t['id'], 1e9) else 0
# unreserved areas: published capacity, laid out on their real footprint
GA = {'Western Grass Embankment': dict(b=[217,263],d=[3.5,None],h=[.3,4.6],kind='grass',extra=3718),
      'Open East': dict(b=[32.5,93],d=[3,None],h=[1.2,None],kind='bench',rows=21,pitch=.82,rise=.36),
      'Castle Corner': dict(b=[122.5,142],d=[3,None],h=[1.2,None],kind='bench',rows=9,pitch=.78,rise=.3),
      'Kent Park Taverners': dict(b=[122.5,142],d=[17.6,21],h=[6.9,7.0],kind='grass')}
ga = []
for g in P['ga']:
    q = dict(GA[g['name']]); 
    if q['kind']=='bench': q['d'][1] = round(q['d'][0]+q['rows']*q['pitch'],2); q['h'][1] = round(q['h'][0]+(q['rows']-1)*q['rise'],2)
    ga.append({**{k: g[k] for k in ('name','price','gate','amount')}, **q})
for t in tiers: del t['_s'], t['_p']
import statistics as st
for t in tiers:
    g = [x for x in gaps[t['id']] if x < .75]; print(t['id'], 'rows', t['rows'], 'seat spacing %.2f m' % (st.median(g) if g else 0))
print('seats', len(seats), 'unreserved', sum(g['amount'] for g in ga), 'total with extra grass', len(seats)+sum(g['amount']+g.get('extra',0) for g in ga))
json.dump(dict(edge=EDGE, west=WEST, tiers=tiers, seats=seats, blocks=P['blocks'], ga=ga, gates=P['gates']), open(OUT+'/stadium.json','w'), separators=(',',':'))
open(OUT+'/seat_roof.bin','wb').write(roof)
