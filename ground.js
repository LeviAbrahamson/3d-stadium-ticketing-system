// Builds the Wanderers from stadium.json: terraces, suites, roofs, the grass bank and the neighbourhood.
// Shapes follow the real ground as seen in satellite and 3D views; every surface is swept around the edge of the field.
// Axes: x east, z south, y up. Bearings are clockwise from north.
window.buildGround=(D,scene,X)=>{                       // X: textures and helpers from stadium.js
const DEG=Math.PI/180,{tex,speck,concreteTex,rnd,pick,aniso,roughN,grassN,grainy}=X;
/* ---------- the edge of the field ---------- */
const E=D.edge,WE=D.west;
function R(b){b=((b%360)+360)%360;for(let i=0;i<E.length;i++){const a=E[i],c=E[(i+1)%E.length],c0=c[0]+(i===E.length-1?360:0);if(b>=a[0]&&b<=c0){let t=(b-a[0])/(c0-a[0]);t=t*t*(3-2*t);return a[1]+(c[1]-a[1])*t}}return E[0][1]}
function W(b){if(b<=WE[0][0])return WE[0][1];for(let i=0;i<WE.length-1;i++)if(b<=WE[i+1][0])return WE[i][1]+(WE[i+1][1]-WE[i][1])*(b-WE[i][0])/(WE[i+1][0]-WE[i][0]);return WE[WE.length-1][1]}
const at=(b,r)=>[r*Math.sin(b*DEG),-r*Math.cos(b*DEG)],west=b=>W(b)-R(b);
const bearing=(x,z)=>(Math.atan2(x,-z)/DEG+360)%360;
/* ---------- materials ---------- */
const std=(o)=>new THREE.MeshStandardMaterial(Object.assign({roughness:.85,side:THREE.DoubleSide},o));
const slateTex=tex(256,256,(g,w,h)=>{g.fillStyle='#8b939c';g.fillRect(0,0,w,h);speck(g,w,h,4000,.12);g.fillStyle='rgba(0,0,0,.16)';for(let x=0;x<w;x+=16)g.fillRect(x,0,1.5,h)},true);
const brickTex=tex(256,256,(g,w,h)=>{g.fillStyle='#8e4d38';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=8)for(let x=(y/8%2)*8;x<w;x+=16){g.fillStyle=`rgb(${128+rnd()*40|0},${66+rnd()*26|0},${46+rnd()*18|0})`;g.fillRect(x,y,15,7)}},true);
const lawnTex=tex(512,512,(g,w,h)=>{g.fillStyle='#4f7f38';g.fillRect(0,0,w,h);for(let i=0;i<26000;i++){g.fillStyle=`rgba(${50+rnd()*60|0},${85+rnd()*65|0},${28+rnd()*30|0},.35)`;g.fillRect(rnd()*w,rnd()*h,1.5,2.5)}},true);
const roadTex=tex(256,256,(g,w,h)=>{g.fillStyle='#6c6a67';g.fillRect(0,0,w,h);speck(g,w,h,9000,.16)},true);
const winDay=X.facade(false),winLit=X.facade(true);
const M={concrete:std({color:0xbdb8ad,map:concreteTex}),deck:std({color:0xa6a298,map:concreteTex}),under:std({color:0x6f6b64,map:concreteTex}),
 floor:std({color:0x4b4f52}),dark:std({color:0x22292c}),steel:std({color:0xc7cdd2,roughness:.4,metalness:.5}),white:std({color:0xe4e6e4,roughness:.7}),
 slate:std({color:0x98a2ad,map:slateTex,roughness:.6}),vault:std({color:0x737e8e,roughness:.55}),vaultIn:std({color:0xb9c0c6,roughness:.8}),solar:std({color:0x18233a,roughness:.25,metalness:.4}),
 brick:std({color:0xffffff,map:brickTex}),timber:std({color:0xc99a4d,roughness:.8}),lawn:std({color:0xffffff,map:lawnTex,roughness:1}),road:std({color:0xb0aeaa,map:roadTex,roughness:.95}),
 glass:std({color:0x9db7c4,roughness:.06,metalness:.5,transparent:true,opacity:.28,depthWrite:false}),
 facade:std({color:0xffffff,map:winDay,emissive:0xffffff,emissiveMap:winLit,emissiveIntensity:0,roughness:.35,metalness:.3}),
 room:std({color:0x3a4146,emissive:0xffc98a,emissiveIntensity:0}),
 flats:std({color:0xcfc9bd,map:winDay,emissive:0xffffff,emissiveMap:winLit,emissiveIntensity:0,roughness:.7}),tile:std({color:0xb5613c}),water:std({color:0x274a45,roughness:.08,metalness:.4}),sand:std({color:0xe0cf9e})};
for(const[k,s]of[['concrete',.5],['deck',.6],['under',.5],['floor',.3],['white',.22],['brick',.5],['road',.6],['slate',.35],['vault',.25]]){M[k].normalMap=roughN;M[k].normalScale=new THREE.Vector2(s,s)}
M.lawn.normalMap=grassN;for(const k of['concrete','deck','under','road','lawn'])grainy(M[k],k==='lawn'?4:1.7);M.vaultIn.emissive=new THREE.Color(0xdfe9ff);M.vaultIn.emissiveIntensity=0;
/* ---------- geometry collector: one mesh per material and group ---------- */
const groups=new Map();
function G(id){if(!groups.has(id)){const o=new THREE.Group();o.name=id;scene.add(o);groups.set(id,{o,b:new Map()})}const g=groups.get(id);
 const buf=m=>{if(!g.b.has(m))g.b.set(m,{p:[],u:[]});return g.b.get(m)};
 return{quad(m,a,b,c,d,ua=[0,0],ub=[1,0],uc=[1,1],ud=[0,1]){const q=buf(m);q.p.push(...a,...b,...c,...a,...c,...d);q.u.push(...ua,...ub,...uc,...ua,...uc,...ud)},
  tri(m,a,b,c){const q=buf(m);q.p.push(...a,...b,...c);q.u.push(a[0]/4,a[2]/4,b[0]/4,b[2]/4,c[0]/4,c[2]/4)},
  // sweep a (distance behind the edge, height) outline between two bearings
  sweep(m,prof,b0,b1,o={}){const n=Math.max(1,Math.ceil((b1-b0)/(o.step||1.5))),f=o.off||(()=>0),s=o.uv||4;let along=0;
   for(let i=0;i<n;i++){const p=b0+(b1-b0)*i/n,q=b0+(b1-b0)*(i+1)/n,rp=R(p)+f(p),rq=R(q)+f(q),L=(rp+rq)/2*(q-p)*DEG;let v=0;
    for(let k=0;k<prof.length-1;k++){const[d0,y0]=prof[k],[d1,y1]=prof[k+1],h=Math.hypot(d1-d0,y1-y0);const pt=(b,r,d,y)=>{const a=at(b,r+d);return[a[0],y,a[1]]};
     this.quad(m,pt(p,rp,d0,y0),pt(q,rq,d0,y0),pt(q,rq,d1,y1),pt(p,rp,d1,y1),[along/s,v/s],[(along+L)/s,v/s],[(along+L)/s,(v+h)/s],[along/s,(v+h)/s]);v+=h}
    along+=L}},
  radial(m,b,d0,d1,y0a,y1a,y0b=y0a,y1b=y1a,off=0){const r=R(b)+off,p=at(b,r+d0),q=at(b,r+d1),L=(d1-d0)/4;this.quad(m,[p[0],y0a,p[1]],[q[0],y0b,q[1]],[q[0],y1b,q[1]],[p[0],y1a,p[1]],[0,y0a/4],[L,y0b/4],[L,y1b/4],[0,y1a/4])},
  tube(m,a,b,r,seg=5){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A).normalize(),u=new THREE.Vector3(Math.abs(d.y)>.9?1:0,Math.abs(d.y)>.9?0:1,0).cross(d).normalize(),v=d.clone().cross(u);const P=(c,i)=>{const t=i/seg*Math.PI*2;return c.clone().addScaledVector(u,Math.cos(t)*r).addScaledVector(v,Math.sin(t)*r).toArray()};for(let i=0;i<seg;i++)this.quad(m,P(A,i),P(A,i+1),P(B,i+1),P(B,i))},
  box(m,cx,cz,w,d,y0,y1,yaw=0,top=m){const c=Math.cos(yaw),s=Math.sin(yaw),q=(x,z,y)=>[cx+x*c+z*s,y,cz-x*s+z*c],a=w/2,b=d/2,h=(y1-y0)/14,C=[[-a,b],[a,b],[a,-b],[-a,-b]];for(let i=0;i<4;i++){const p=C[i],n=C[(i+1)%4],L=Math.hypot(n[0]-p[0],n[1]-p[1])/28;this.quad(m,q(...p,y0),q(...n,y0),q(...n,y1),q(...p,y1),[0,0],[L,0],[L,h],[0,h])}this.quad(top,q(-a,b,y1),q(a,b,y1),q(a,-b,y1),q(-a,-b,y1),[0,0],[w/8,0],[w/8,d/8],[0,d/8])}}}
function finish(){for(const[id,g]of groups)for(const[m,q]of g.b){const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.Float32BufferAttribute(q.p,3));ge.setAttribute('uv',new THREE.Float32BufferAttribute(q.u,2));ge.computeVertexNormals();const me=new THREE.Mesh(ge,m);me.castShadow=m!==M.glass&&!/^land/.test(id);me.receiveShadow=m!==M.glass;if(m===M.glass)me.renderOrder=2;g.o.add(me)}}

/* ---------- stands ---------- */
const BACK={u:42.2,m:27.5,c:22.8,t:28,w:11.5};                                // depth of each building
const fam=t=>t.west?'w':t.id[0];
D.tiers.forEach((t,ti)=>{const g=G('t'+ti),[b0,b1]=t.b,n=t.rows,p=t.pitch,back=BACK[fam(t)],o=t.west?{off:west}:{};
 const first=t.west?0:t.d0,yk=k=>t.h0+k*t.rise,dk=k=>first+k*p-.42;
 if(t.kind==='open'){const prof=[[dk(0)-.75,yk(0)]];for(let k=0;k<n;k++){prof.push([dk(k),yk(k)],[dk(k+1),yk(k)])}const end=dk(n)+(t.level||t.id==='tg'?1.6:.8);prof.push([end,yk(n-1)]);
  g.sweep(M.deck,prof.filter((q,i)=>i===0||q[0]!==prof[i-1][0]||q[1]!==prof[i-1][1]),b0,b1,o);
  const f=dk(0)-.75;
  if(t.level){                                                              // upper deck: slab, front wall with rail, side walls
   g.sweep(M.under,[[f,yk(0)-.55],[end,yk(n-1)-.55]],b0,b1,o);g.sweep(M.white,[[f,yk(0)-.55],[f,yk(0)+.45],[f+.18,yk(0)+.45],[f+.18,yk(0)]],b0,b1,o);g.sweep(M.concrete,[[end,yk(n-1)-.55],[end,yk(n-1)+1.1]],b0,b1,o);
   for(let b=b0+2;b<b1;b+=4.3)g.radial(M.concrete,b,f+1.5,end,yk(0)-1.1,yk(0)-.5,yk(n-1)-1.4,yk(n-1)-.5)}
  else{g.sweep(M.concrete,[[f,0],[f,yk(0)+.55],[f+.16,yk(0)+.55],[f+.16,yk(0)]],b0,b1,o);g.sweep(M.concrete,[[end,yk(n-1)],[end,0]],b0,b1,o)}
  for(const b of[b0,b1]){const y0=t.level?-.55:0,q=[];for(let k=0;k<n;k++)g.radial(M.concrete,b,dk(k),dk(k+1),t.level?yk(k)-.55-t.rise:0,yk(k)+.02)}}
 else if(t.kind==='suite'){const up=D.tiers.find(q=>q.stand===t.stand&&q.level===t.level+1),ceil=2.65,f=dk(0)-.9,end=back,top=t.h0+ceil;
  const prof=[[f,t.h0-.02]];for(let k=0;k<n;k++)prof.push([dk(k),yk(k)-.02],[dk(k+1),yk(k)-.02]);prof.push([end,yk(n-1)]);
  g.sweep(M.floor,prof,b0,b1,o);g.sweep(M.white,[[f,t.h0-.4],[f,t.h0+.18]],b0,b1,o);g.sweep(M.glass,[[f,t.h0+.18],[f,t.h0+.95]],b0,b1,o);g.sweep(M.steel,[[f-.03,t.h0+.95],[f+.05,t.h0+1.02]],b0,b1,o);
  g.sweep(M.under,[[f,t.h0-.4],[end,t.h0-.4]],b0,b1,o);g.sweep(M.room,[[end-.3,t.h0],[end-.3,top]],b0,b1,o);
  if(!up||up.kind!=='suite')g.sweep(M.under,[[dk(0)+.6,top+.1],[end,top+.1]],b0,b1,o);
  const cnt=Math.max(2,Math.round((b1-b0)*DEG*R(b0)/6));for(let i=0;i<=cnt;i++)g.radial(M.white,b0+(b1-b0)*i/cnt,dk(0)+1.7,end,t.h0,top,t.h0,top,t.west?west(b0+(b1-b0)*i/cnt):0)}
 else{const f=dk(0)-.8,end=dk(n)+.6,base=t.id==='ch'||t.id==='y2'?t.h0-.4:0;const prof=[[f,yk(0)-.02]];for(let k=0;k<n;k++)prof.push([dk(k),yk(k)-.02],[dk(k+1),yk(k)-.02]);prof.push([end,yk(n-1)]);
  g.sweep(M.floor,prof,b0,b1);g.sweep(t.id[0]==='y'?M.vault:M.white,[[f,base],[f,yk(0)+.2]],b0,b1);g.sweep(M.glass,[[f,yk(0)+.2],[f,yk(0)+.95]],b0,b1);g.sweep(M.white,[[end,base],[end,yk(n-1)+2.4]],b0,b1);
  for(const b of[b0,b1])g.radial(M.white,b,f,end,base,yk(0),base,yk(n-1))}});
/* ---------- shells: back walls with windows, brick ends, stair towers. They stay when a floor is lifted away ---------- */
const sh=G('shell');
const shell=(b0,b1,back,top,ground,o={})=>{sh.sweep(M.facade,[[back,0],[back,top]],b0,b1,{...o,uv:14});sh.sweep(M.deck,[[back-.12,0],[back-.12,top]],b0,b1,o);for(const b of[b0,b1])sh.radial(M.brick,b,ground,back,0,top,0,top,o.off?o.off(b):0)};
shell(142.9,216.2,BACK.u,21.6,26.5);shell(265.2,312.9,BACK.m,14.4,21.5);shell(-46,31,BACK.c,16.4,14.6);shell(124.2,141.6,BACK.t,17.4,20.6);shell(215.8,264,BACK.w,11.9,-.6,{off:west});
const tower=(b,d,w,dep,h)=>{const q=at(b,R(b)+d+dep/2);sh.box(M.white,q[0],q[1],w,dep,0,h,-b*DEG,M.concrete)};
tower(154,BACK.u,9,5,27);tower(157.5,BACK.u,4,5,29);tower(178,BACK.u,5,5,27);tower(182.5,BACK.u,8,5,26);tower(203.5,BACK.u,8,5,27);tower(207,BACK.u,4,5,29);tower(266,BACK.m-2,9,5,21);tower(271,BACK.m,7,4,20);tower(311,BACK.m,4,4,22);
/* ---------- roofs, one group per stand so each can be lifted away ---------- */
{const g=G('r:Unity Stand'),b0=143.4,b1=215.6,N=17,s=(b1-b0)/N,F=12.6,K=BACK.u+.6;                      // seventeen fabric barrels hung from masts
 const P=(b,d,y)=>{const a=at(b,R(b)+d);return[a[0],y,a[1]]},arch=t=>2.3*Math.sin(Math.PI*t);
 for(let i=0;i<N;i++){const a=b0+i*s,S=8,Q=5;for(let k=0;k<S;k++)for(let j=0;j<Q;j++){const u=k/S,v=(k+1)/S,x=j/Q,y=(j+1)/Q,d=t=>F+(K-F)*t,h=t=>30-1.4*t;const c=[[u,x],[v,x],[v,y],[u,y]].map(([p,q])=>P(a+s*(.03+.94*p),d(q),h(q)+arch(p)));g.quad(M.vault,...c)}
  const e=[];for(let k=0;k<S;k++){const u=k/S,v=(k+1)/S;g.quad(M.vaultIn,P(a+s*(.03+.94*u),F,29.5+arch(u)),P(a+s*(.03+.94*v),F,29.5+arch(v)),P(a+s*(.03+.94*v),F-.1,30.1+arch(v)),P(a+s*(.03+.94*u),F-.1,30.1+arch(u)))}}
 for(let i=0;i<=N;i++){const b=b0+i*s,t=P(b,K-1,37);g.tube(M.steel,P(b,F,30),P(b,K,28.4),.16);g.tube(M.steel,P(b-.5,K-2.5,28),t,.16);g.tube(M.steel,P(b+.5,K-2.5,28),t,.16);g.tube(M.steel,P(b,K+1.4,25),t,.16);g.tube(M.steel,t,P(b,F+9,29.8),.06,4);g.tube(M.steel,t,P(b,F+18,29),.06,4)}}
function pitched(id,b0,b1,F,K,eave,ridge,o={}){const g=G('r:'+id),m=(F+K)/2+1;g.sweep(M.slate,[[F,eave],[m,ridge],[K+.7,eave-.3]],b0,b1,{...o,uv:6});g.sweep(M.white,[[F,eave-.55],[F,eave]],b0,b1,o);g.sweep(M.under,[[F,eave-.5],[K+.7,eave-.5]],b0,b1,o);
 for(const b of[b0,b1]){const r=R(b)+(o.off?o.off(b):0),q=d=>at(b,r+d),A=q(F),B=q(m),C=q(K+.7);g.tri(M.brick,[A[0],eave-.5,A[1]],[B[0],ridge,B[1]],[C[0],eave-.5,C[1]])}
 const w=(eave,ridge)=>0;for(let b=b0+2;b<b1-3.5;b+=5.2){if(o.gable&&o.gable.some(x=>Math.abs(x-b-1.7)<4))continue;const t=(x)=>[F+(m-F)*x,eave+(ridge-eave)*x+.09];g.sweep(M.solar,[t(.22),t(.86)],b,b+3.4,o)}
 for(const c of o.gable||[]){const P=(b,d,y)=>{const a=at(b,R(b)+d);return[a[0],y,a[1]]},h=3.2;g.tri(M.white,P(c-h,F-.3,eave),P(c+h,F-.3,eave),P(c,F-.3,ridge+.6));g.quad(M.slate,P(c-h,F-.3,eave),P(c,F-.3,ridge+.6),P(c,m,ridge+.6),P(c-h,m-.5,ridge));g.quad(M.slate,P(c+h,F-.3,eave),P(c,F-.3,ridge+.6),P(c,m,ridge+.6),P(c+h,m-.5,ridge))}}
pitched('Memorial Stand',265.8,313,15.6,BACK.m,20.6,22.4);
{const g=G('r:Memorial Stand');for(let b=268;b<312;b+=8.6){const p=at(b,R(b)+25);g.tube(M.steel,[p[0],14,p[1]],[p[0],20.4,p[1]],.22)}}
pitched('Centenary Pavilion',-46.1,31.1,13,BACK.c,17,19.4,{gable:[-20,-7,10,24]});
pitched('Taverners Pavilion',123.8,142,19.6,BACK.t,18.1,21.4);pitched('Western Pavilion',215.6,264.2,-1.6,BACK.w,12.6,13.9,{off:west});
{const g=G('r:Taverners Pavilion');g.sweep(M.white,[[9.4,9.6],[19,10.1]],107.4,118.2);g.sweep(M.white,[[3.2,9],[10.2,9.4]],97,105)}

/* ---------- unreserved areas ---------- */
const gaMeshes=[],hidden=new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide});
D.ga.forEach((q,i)=>{const[b0,b1]=q.b,g=G('ga'+i),d1=b=>q.d[1]==null?west(b)-2.2:q.d[1];q.hf=(x,z)=>{const b=bearing(x,z),d=Math.hypot(x,z)-R(b),e=d1(b);if(q.kind==='bench'){const k=Math.max(0,Math.min(q.rows-1,Math.floor((d-q.d[0]+.42)/q.pitch)));return q.h[0]+k*q.rise}return q.h[0]+(q.h[1]-q.h[0])*Math.max(0,Math.min(1,(d-q.d[0])/(e-q.d[0])))};
 if(q.kind==='bench'){const n=q.rows,prof=[[q.d[0]-1.1,q.h[0]]];for(let k=0;k<n;k++)prof.push([q.d[0]+k*q.pitch-.42,q.h[0]+k*q.rise],[q.d[0]+(k+1)*q.pitch-.42,q.h[0]+k*q.rise]);const e=prof[prof.length-1];g.sweep(M.deck,prof,b0,b1);g.sweep(M.concrete,[[q.d[0]-1.1,0],[q.d[0]-1.1,q.h[0]+.5]],b0,b1);g.sweep(M.concrete,[e,[e[0],0]],b0,b1);
  for(let k=0;k<n;k++){const d=q.d[0]+k*q.pitch,y=q.h[0]+k*q.rise;for(let b=b0+.3;b<b1-1;b+=(b1-b0)/6)g.sweep(M.timber,[[d-.2,y+.36],[d-.2,y+.44],[d+.16,y+.44]],b,b+(b1-b0)/6-1.1,{step:3})}
  for(const b of[b0,b1])for(let k=0;k<n;k++)g.radial(M.concrete,b,q.d[0]+k*q.pitch-.42,q.d[0]+(k+1)*q.pitch-.42,0,q.h[0]+k*q.rise)}
 else{const n=Math.ceil((b1-b0)/1.5);for(let j=0;j<n;j++)for(let k=0;k<6;k++){const B=[b0+(b1-b0)*j/n,b0+(b1-b0)*(j+1)/n];const pt=(b,t)=>{const e=d1(b),r=R(b)+q.d[0]+(e-q.d[0])*t,a=at(b,r);return[a[0],q.h[0]+(q.h[1]-q.h[0])*t,a[1]]};const c=[pt(B[0],k/6),pt(B[1],k/6),pt(B[1],(k+1)/6),pt(B[0],(k+1)/6)];g.quad(M.lawn,...c,...c.map(v=>[v[0]/9,v[2]/9]))}
  if(q.name.startsWith('Kent'))g.sweep(M.concrete,[[q.d[0],q.h[0]],[q.d[0],0]],b0,b1)}
 // outline for the map and the view point
 const P=[];for(let b=b0;b<=b1+.01;b+=(b1-b0)/12)P.push(at(b,R(b)+q.d[0]-.5));for(let b=b1;b>=b0-.01;b-=(b1-b0)/12)P.push(at(b,R(b)+d1(b)));q.P=P;
 const m=(b0+b1)/2;q.c=at(m,R(m)+(q.d[0]+d1(m))*.5);q.pt=(b,t)=>at(b,R(b)+q.d[0]+(d1(b)-q.d[0])*t);q.d1=d1});
{const g=G('east');for(let b=36;b<62;b+=4.4){const p=at(b+1.6,R(b)+21.4);g.box(pick([M.tile,M.white,M.brick]),p[0],p[1],4.6,.4,8.4,11.6,-(b+1.6)*DEG)}}

/* ---------- field edge ---------- */
const land=G('land');
land.sweep(M.concrete,[[.6,0],[.6,1.05],[.85,1.05],[.85,0]],0,360);land.sweep(M.road,[[.85,.03],[3,.03]],0,360);
land.sweep(M.road,[[8,.02],[62,.02]],96,300);land.sweep(M.road,[[15,.02],[36,.02]],-60,96);
/* ---------- neighbourhood, from the satellite view ---------- */
const flat=(m,P,y,s=9)=>{const T=THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(...p)),[]);for(const t of T){const[a,b,c]=t.map(i=>[P[i][0],y,P[i][1]]);land.quad(m,a,b,c,c,[a[0]/s,a[2]/s],[b[0]/s,b[2]/s],[c[0]/s,c[2]/s],[c[0]/s,c[2]/s])}};
const ov=(x,z,a,b,r=0,n=26)=>Array.from({length:n},(_,i)=>{const t=i/n*6.2832,k=1+.08*Math.sin(3*t+x);return[x+a*k*Math.cos(t)*Math.cos(r)-b*k*Math.sin(t)*Math.sin(r),z+a*k*Math.cos(t)*Math.sin(r)+b*k*Math.sin(t)*Math.cos(r)]});
const ROADS=[[[-900,438],[-192,217],[263,75],[900,-124],8],[[236,84],[234,-20],[250,-420],[250,-421],4.5]];
for(const[a,b,c,d,w]of ROADS)for(const[p,q]of[[a,b],[b,c],[c,d]]){const L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<2)continue;const nx=-(q[1]-p[1])/L*w,nz=(q[0]-p[0])/L*w;land.quad(M.road,[p[0]-nx,.05,p[1]-nz],[q[0]-nx,.05,q[1]-nz],[q[0]+nx,.05,q[1]+nz],[p[0]+nx,.05,p[1]+nz],[0,0],[L/9,0],[L/9,w/4],[0,w/4]);for(let t=0;t<L;t+=9){const u=(q[0]-p[0])/L,v=(q[1]-p[1])/L,x=p[0]+u*t,z=p[1]+v*t;land.quad(M.white,[x-v*.09,.07,z+u*.09],[x+u*4-v*.09,.07,z+v*4+u*.09],[x+u*4+v*.09,.07,z+v*4-u*.09],[x+v*.09,.07,z-u*.09])}}
flat(M.lawn,[[-236,60],[-130,46],[-118,150],[-222,180]],.04);
const PONDS=[[-110,-127,32,13,-.1],[-33,-140,15,9,-.2],[-250,-40,24,11,.6],[-330,-210,30,14,.3]];PONDS.forEach(p=>flat(M.water,ov(...p),.05));
[[-190,-90,9,5],[-150,-190,7,5],[-60,-205,9,4],[40,-250,8,5],[120,-230,10,5],[-260,-150,8,4],[-20,-330,10,5]].forEach(p=>flat(M.sand,ov(...p,.4),.05));
const HOUSES=[[95,-69,16,74,20,-3],[155,-35,113,14,20,8],[209,-69,12,42,20,-3],[97,25,15,52,18,8],[123,66,15,44,18,-42],[181,62,84,14,18,12],[32,196,96,54,13,16],[-82,225,58,52,12,16],[168,176,96,15,14,8],[112,158,14,66,16,12],[214,152,14,70,16,-16],[-96,115,14,38,6,8],[-26,136,40,22,4,16],[330,30,70,18,8,14],[330,-60,24,60,9,0],[-10,290,80,26,14,10],[120,265,90,20,14,12],[-170,300,70,30,12,16]];
const hs=G('land:b');HOUSES.forEach(([x,z,w,d,h,a])=>hs.box(M.flats,x,z,w,d,0,h,a*DEG,M.concrete));
// balcony slabs and a roof edge give the flats real depth
HOUSES.forEach(([x,z,w,d,h,a])=>{if(h<9)return;for(let y=3.5;y<h-1;y+=3.5)hs.box(M.white,x,z,w+1.5,d+1.5,y-.14,y+.14,a*DEG);hs.box(M.white,x,z,w+.7,d+.7,h-.2,h+.7,a*DEG,M.concrete)});
{const oval=ov(32,196,40,22,-.28);for(let i=0;i<oval.length;i++){const a=oval[i],b=oval[(i+1)%oval.length];hs.tri(M.sand,[a[0],13.5,a[1]],[b[0],13.5,b[1]],[32,14.6,196])}}
const roadNear=(x,z)=>ROADS.some(([a,b,c,d,w])=>[[a,b],[b,c],[c,d]].some(([p,q])=>{const L2=(q[0]-p[0])**2+(q[1]-p[1])**2,t=Math.max(0,Math.min(1,((x-p[0])*(q[0]-p[0])+(z-p[1])*(q[1]-p[1]))/L2));return Math.hypot(x-p[0]-t*(q[0]-p[0]),z-p[1]-t*(q[1]-p[1]))<w+4}));
const homes=[];for(let i=0;i<900&&homes.length<330;i++){const x=(rnd()-.35)*1500,z=(rnd()-.42)*1500;if(Math.hypot(x,z)<270||(z<-60&&z>-560&&x<260)||(x<-120&&z<200)||roadNear(x,z)||HOUSES.some(h=>Math.hypot(x-h[0],z-h[1])<60))continue;homes.push([x,z]);hs.box(M.white,x,z,12+rnd()*10,9+rnd()*6,0,4+rnd()*3,rnd()*3,rnd()<.6?M.tile:M.slate)}
function treeSpots(n){const out=[];const ok=(x,z)=>{const r=Math.hypot(x,z),b=bearing(x,z);if(r<R(b)+(b>96&&b<316?56:b>30&&b<=96?31:36))return false;if(x>-232&&x<-120&&z>52&&z<172)return false;return!roadNear(x,z)&&!PONDS.some(p=>Math.hypot((x-p[0])/(p[2]+5),(z-p[1])/(p[3]+5))<1)&&!HOUSES.some(([a,c,w,d,,t])=>{const k=Math.cos(t*DEG),s=Math.sin(t*DEG),u=(x-a)*k-(z-c)*s,v=(x-a)*s+(z-c)*k;return Math.abs(u)<w/2+4&&Math.abs(v)<d/2+4})};
 for(let i=0;i<n*.2;i++){const b=300+rnd()*155,r=R(b)+30+rnd()*24;const p=at(b,r);if(ok(...p))out.push([...p,1.25])}                                      // the belt of tall trees behind Centenary and the Open East
 for(let x=-330;x<230;x+=11)for(const s of[-1,1]){const z=217-(x+192)*142/455+s*(15+rnd()*4);if(ok(x,z))out.push([x+rnd()*3,z,1.15])}                       // the avenue on Corlett Drive
 while(out.length<n){const a=rnd()*6.283,r=110+Math.pow(rnd(),.9)*190,x=Math.cos(a)*r,z=Math.sin(a)*r;const golf=z<0&&z>-560&&x<230;if(golf&&Math.sin(x*.021+z*.034)+Math.sin(z*.05)*.5<.35)continue;if(ok(x,z))out.push([x,z,.9])}return out}
function farTrees(n){const out=[];while(out.length<n){const a=rnd()*6.283,r=250+Math.pow(rnd(),.8)*1500,x=Math.cos(a)*r,z=Math.sin(a)*r,golf=z<0&&z>-620&&x<230;if(golf?Math.sin(x*.021+z*.034)+Math.sin(z*.05)*.5<.45:rnd()<.12)continue;if(!roadNear(x,z)&&!HOUSES.some(h=>Math.hypot(x-h[0],z-h[1])<Math.max(h[2],h[3])*.6+5)&&!PONDS.some(p=>Math.hypot((x-p[0])/(p[2]+6),(z-p[1])/(p[3]+6))<1)&&!(x>-240&&x<-112&&z>45&&z<182))out.push([x,z])}return out}
finish();
return{R,W,at,west,bearing,M,groups,BACK,gaMeshes,treeSpots,farTrees,roadNear,ROADS,HOUSES}};
