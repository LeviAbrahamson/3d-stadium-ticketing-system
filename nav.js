// Find your way: walking routes from a seat, a gate or a ticket to toilets, bars, food, the shop, a gate or another seat.
window.makeNav=X=>{
const{D,TR,S,B,rowSeats,GR,scene,camera,V,calm,places,isGrass}=X,{R,at,west,bearing,BACK}=GR,DEG=Math.PI/180,$=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const wrap=b=>((b%360)+360)%360,P=(b,d,y)=>{const r=R(b)+d,p=at(b,r);return V(p[0],y,p[1])};
/* ---------- where people can walk ---------- */
const raw=b=>{b=wrap(b);return b>=143&&b<=217?50:b>217&&b<264?west(b)+18.5:b>=264&&b<=313?35:b>313||b<31?29.5:b<88?26:b<119?22:36};
const OUT=b=>{let s=0;for(let i=-4;i<=4;i++){let m=0;for(let j=-2;j<=2;j++)m=Math.max(m,raw(b+i+j*1.5));s+=m}return s/9};
const N=new Map(),node=(k,p)=>{if(!N.has(k))N.set(k,{k,p,e:[]});return N.get(k)};
const PACE={row:.6,aisle:.65,steps:.65,walk:1.2,out:1.2,ring:1.25,gate:1.25,grass:1};
const edge=(kind,pts,name)=>{let len=0,up=0;for(let i=1;i<pts.length;i++){len+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z);up+=Math.abs(pts[i].y-pts[i-1].y)}return{kind,pts,name,len,cost:kind==='stairs'?up/.24+len/1.2:len/PACE[kind]}};
const rev=e=>({...e,pts:e.pts.slice().reverse()});
const link=(a,b,e)=>{a.e.push({to:b,e});b.e.push({to:a,e:rev(e)})};
const arc=(b0,b1,f,y)=>{const n=Math.max(1,Math.ceil(Math.abs(b1-b0)/1.2)),o=[];for(let i=0;i<=n;i++){const b=b0+(b1-b0)*i/n;o.push(P(b,f(b),y))}return o};
const Y0=.12,ring=b=>node('ring'+(wrap(Math.round(b/2)*2)),P(Math.round(b/2)*2,OUT(Math.round(b/2)*2),Y0));
for(let b=0;b<360;b+=2)link(ring(b),ring(b+2),edge('ring',arc(b,b+2,OUT,Y0)));
// one walkway along the back of every floor, joined to the ring by stairs
const STAIRS=[[/^u/,[156,180,205],b=>BACK.u+2.5],[/^m/,[268.5,310],b=>BACK.m+2],[/^c[gs]/,[-43,-8,27],b=>BACK.c+2],[/^t/,[126.5,139.5],b=>BACK.t+2],[/^w/,[233,252],b=>west(b)+BACK.w+2],[/^(sc|ch)/,[113],b=>20.5],[/^y/,[101],b=>12.5]];
const T=TR.map((t,ti)=>{const st=STAIRS.find(s=>s[0].test(t.id)),n=t.rows,first=t.west?0:t.d0,y=t.h0+(n-1)*t.rise+.05,off=t.west?west:()=>0;
 const gd=t.kind==='open'?first+n*t.pitch-.42+(t.level||t.id==='tg'?.9:.4):t.kind==='suite'?(t.west?BACK.w:BACK[t.id[0]])-1:first+n*t.pitch-.1,d=b=>off(b)+gd,[b0,b1]=t.b,key=b=>'t'+ti+':'+Math.max(Math.ceil(b0/2),Math.min(Math.floor(b1/2),Math.round(b/2)))*2;
 const g=b=>{const k=+key(b).split(':')[1];return node(key(b),P(k,d(k),y))};for(let b=Math.ceil(b0/2)*2;b+2<=b1;b+=2)link(g(b),g(b+2),edge('walk',arc(b,b+2,d,y)));
 for(const b0_ of st[1]){const b=Math.max(b0+.6,Math.min(b1-.6,b0_)),a=g(b),r=ring(b);
  if(t.level===0&&t.kind==='open'){const foot=node('foot'+ti+':'+b,P(b,d(b)+Math.min(7,y*.75),Y0));link(a,foot,edge('stairs',[a.p,P(b,d(b)+.6,y),foot.p],[y,0]));link(foot,r,edge('out',[foot.p,P(b,OUT(b)-3,Y0),r.p]))}
  else{const sd=st[2](b0_),top=P(b0_,sd,y),foot=node('foot'+st[0]+b0_,P(b0_,sd+1.5,Y0));if(!foot.e.length)link(foot,r,edge('out',[foot.p,r.p]));link(a,foot,edge('stairs',[a.p,top,P(b0_,sd+.8,y*.5),foot.p],[y,0]))}}
 // aisles run between neighbouring blocks
 const mid={},rel=b=>b0<0&&b>180?b-360:b;S.forEach(s=>{if(s.g===ti){const b=rel(bearing(s.x,s.z)),q=mid[s.bi]=mid[s.bi]||[999,-999];q[0]=Math.min(q[0],b);q[1]=Math.max(q[1],b)}});
 const m=Object.values(mid).sort((a,b)=>a[0]-b[0]),ais=t.kind==='open'&&m.length?[m[0][0]-.3,...m.slice(1).map((q,i)=>(q[0]+m[i][1])/2),m[m.length-1][1]+.3]:[];
 return{t,ti,y,d,g,ais,rel,mid}});
// unreserved areas
const GA=D.ga.map((q,gi)=>{const[b0,b1]=q.b,nodes=[],top=q.h[1]+.05,d=q.kind==='bench'?()=>q.d[0]+(q.rows-.2)*q.pitch:b=>q.d1(b)-.8,g=b=>{const k=Math.max(Math.ceil(b0/2),Math.min(Math.floor(b1/2),Math.round(b/2)))*2;return node('g'+gi+':'+k,P(k,d(k),top))};
 for(let b=Math.ceil(b0/2)*2;b+2<=b1;b+=2)link(g(b),g(b+2),edge(isGrass(q)&&gi===0?'grass':'walk',arc(b,b+2,d,top)));
 const ex=gi===0?[[263,264.7]]:q.name==='Open East'?[[36,36],[50,50],[64,64],[78,78],[90,90]]:[[122.5,119.6],[142,142.5]];
 for(const[b,c]of ex){const a=g(b),r=ring(c),f=node('gf'+gi+':'+c,P(c,d(b)+(b===c?5.5:2),Y0));link(a,f,edge('stairs',[a.p,P(c,d(b)+.5,top),f.p],[top,0]));link(f,r,edge('out',[f.p,P(c,OUT(c)-1,Y0),r.p]))}
 return{q,g,d,top}});
/* ---------- places ---------- */
const ICON={toilets:'<circle cx="7" cy="4.6" r="2"/><path d="M4.4 8h5.2l-.7 6H8.300v6H5.700v-6h-.6z"/><circle cx="17" cy="4.6" r="2"/><path d="M15.2 8h3.6l2.200 7h-2.400v5h-3.200v-5H13z"/>',bar:'<path d="M5 4h11v3h2.500A2.500 2.500 0 0 1 21 9.500v4a2.500 2.500 0 0 1-2.500 2.500H16v4H5zm11 5v5h2.300q.7 0 .7-.7V9.700q0-.7-.7-.7z"/>',food:'<path d="M4 10a8 6 0 0 1 16 0zM3 11.500h18v2.500H3zM4 15.500h16v1a3.500 3.500 0 0 1-3.500 3.500h-9A3.500 3.500 0 0 1 4 16.500z"/>',shop:'<path d="M8 8V7a4 4 0 0 1 8 0v1h3.500l1 13h-17l1-13zm2 0h4V7a2 2 0 0 0-4 0z"/>',gate:'<path d="M4 21V9a8 6.500 0 0 1 16 0v12h-3V10a5 4.500 0 0 0-10 0v11zM11 12h2v9h-2z"/>',seat:'<path d="M6 3h9l1.500 9H20v3H7.500zM8 16.500h11V21h-2.500v-2h-6v2H8z"/>'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const WORD={toilets:['Toilets','toilets'],bar:['Bar','bar'],food:['Food','food stall'],shop:['Shop','shop'],gate:['Gate','gate'],seat:['A seat','seat']};
const behind=b=>{b=wrap(b);return b>=143&&b<=216?'Unity Stand':b>216&&b<265?'Western Pavilion':b>=265&&b<313.500?'Memorial Stand':b>=313.500||b<31.500?'Centenary Pavilion':b<95?'Open East':b<107?'the Yoga suites':b<119.500?'Sun Corner':'Taverners Pavilion'};
const blockAt=b=>{b=wrap(b);let best=null,bd=9;for(const t of T)if(t.t.level===0&&t.t.kind==='open')for(const[bi,m]of Object.entries(t.mid)){const d=Math.abs(((m[0]+m[1])/2-b+540)%360-180);if(d<bd){bd=d;best=B[bi].block}}return best?', by block '+best:''};
const PL=places.map((p,i)=>{const q=Object.assign({},p,{i});let n,e;
 if(p.x!=null){const b=bearing(p.x,p.z);q.p=V(p.x,Y0,p.z);n=ring(b);e=edge(p.type==='gate'?'gate':'out',[n.p,q.p]);q.where=p.type==='gate'?'Entrance and way out':'Ground floor, '+behind(b)}
 else if(p.at==='ring'){n=ring(p.bearing);q.p=P(p.bearing,OUT(p.bearing)-3.500,Y0);e=edge('out',[n.p,q.p]);q.where='Behind '+behind(p.bearing)+blockAt(p.bearing);q.name=WORD[p.type][0]}
 else{const t=T.find(t=>t.t.id===p.at);n=t.g(p.bearing);q.p=P(p.bearing,t.d(p.bearing)+(t.t.kind==='open'?1.500:.4),t.y);e=edge('walk',[n.p,q.p]);q.ti=t.ti;const near=Object.entries(t.mid).sort((a,b)=>Math.abs((a[1][0]+a[1][1])/2-p.bearing)-Math.abs((b[1][0]+b[1][1])/2-p.bearing))[0];q.where=t.t.stand+', '+t.t.floor+(near&&!B[near[0]].suite?', by block '+B[near[0]].block:'');q.name=WORD[p.type][0]}
 q.n=n;q.edge=e;return q});
/* ---------- shortest walk ---------- */
const spotSeat=i=>{const s=S[i],t=T[s.g],b=t.rel(bearing(s.x,s.z)),dr=Math.hypot(s.x,s.z)-R(b),me=V(s.x,s.y+.05,s.z),o=[],near=t.ais.length?t.ais.slice().sort((p,q)=>Math.abs(p-b)-Math.abs(q-b)).slice(0,2):[null];
 for(const a of near){const g=t.g(a??b);if(a==null){o.push([edge('aisle',[me,P(b,t.d(b),t.y),g.p]),g]);continue}const c=P(a,dr-.4,s.y+.05),mf=P(b,dr-.4,s.y+.05);o.push([edge('row',[me,mf,...arc(b,a,()=>dr-.4,s.y+.05).slice(1)]),edge('aisle',[c,P(a,t.d(a),t.y)]),edge('walk',[P(a,t.d(a),t.y),g.p]),g])}
 return{seat:i,p:me,o,ti:s.g,stand:t.t.stand,level:t.t.level,t:(B[s.bi].suite?B[s.bi].block:'Block '+B[s.bi].block)+`, row ${s.row}, seat ${s.num}`,s:t.t.stand}};
const spotGa=(gi,q)=>{const g=GA[gi],c=q||g.q.c,b=bearing(...c),me=V(c[0],g.q.hf(...c)+.05,c[1]),n=g.g(b);return{ga:gi,p:me,o:[[edge(isGrass(g.q)?'grass':'aisle',[me,P(b,g.d(b),g.top),n.p]),n]],stand:g.q.name,level:0,t:g.q.name,s:'Sit anywhere'}};
const spotPlace=q=>({pl:q.i,p:q.p,o:[[rev(q.edge),q.n]],ti:q.ti,stand:q.ti!=null?TR[q.ti].stand:q.type==='shop'?behind(bearing(q.p.x,q.p.z)):null,level:q.ti!=null?TR[q.ti].level:0,t:q.name,s:q.where,type:q.type});
function flood(from){const D1=new Map(),Q=[];const push=(n,c,prev,es)=>{if(c<(D1.get(n)?.c??1e9)){D1.set(n,{c,prev,es});Q.push([c,n]);let i=Q.length-1;while(i){const j=(i-1)>>1;if(Q[j][0]<=Q[i][0])break;[Q[i],Q[j]]=[Q[j],Q[i]];i=j}}};
 const pop=()=>{const r=Q[0],l=Q.pop();if(Q.length){Q[0]=l;let i=0;for(;;){let j=2*i+1;if(j>=Q.length)break;if(j+1<Q.length&&Q[j+1][0]<Q[j][0])j++;if(Q[i][0]<=Q[j][0])break;[Q[i],Q[j]]=[Q[j],Q[i]];i=j}}return r};
 for(const o of from.o){const es=o.slice(0,-1);push(o[o.length-1],es.reduce((a,e)=>a+e.cost,0),null,es)}
 while(Q.length){const[c,n]=pop();if(c>D1.get(n).c)continue;for(const{to,e}of n.e)push(to,c+e.cost,n,[e])}return D1}
function reach(F,from,to){let best=null;for(const o of to.o){const n=o[o.length-1],es=o.slice(0,-1).reverse().map(rev),f=F.get(n);if(!f)continue;const c=f.c+es.reduce((a,e)=>a+e.cost,0);if(!best||c<best.c)best={c,n,es}}
 if(!best)return null;let es=best.es,n=best.n;while(n){const f=F.get(n);es=f.es.concat(es);n=f.prev}
 // two seats on the same floor: along the row, down the aisle, along the other row
 if(from.seat!=null&&to.seat!=null&&from.ti===to.ti&&T[from.ti].ais.length){const a=S[from.seat],b=S[to.seat],t=T[from.ti],da=Math.hypot(a.x,a.z)-R(bearing(a.x,a.z)),db=Math.hypot(b.x,b.z)-R(bearing(b.x,b.z));for(const q of t.ais){const p1=P(q,da,a.y+.05),p2=P(q,db,b.y+.05),e=[edge('row',[from.p,p1]),edge('aisle',[p1,p2]),edge('row',[p2,to.p])],c=e.reduce((s,x)=>s+x.cost,0);if(c<best.c&&e[0].len+e[2].len<45){best={c};es=e}}}
 return{c:best.c,es,len:es.reduce((a,e)=>a+e.len,0)}}
/* ---------- words ---------- */
const flat=(a,b)=>{const v=b.clone().sub(a).setY(0);return v.length()>.05?v.normalize():null};
const dirIn=p=>{for(let i=1;i<p.length;i++){const d=flat(p[0],p[i]);if(d&&p[0].distanceTo(p[i])>.6)return d}return null},dirOut=p=>dirIn(p.slice().reverse())?.negate()||null;
const m5=x=>x<8?'a few metres':(x<100?Math.round(x/5)*5:Math.round(x/10)*10)+' m';
const floorAt=y=>{if(y<.6)return'ground level';return null};
function steps(rt,from,to){const G=[];for(const e of rt.es){if(e.len<.3&&e.kind!=='stairs')continue;let k=e.kind;if(k==='aisle')k=e.pts[e.pts.length-1].y>e.pts[0].y?'up':'down';const l=G[G.length-1];if(l&&l.k===k){l.pts=l.pts.concat(e.pts.slice(1));l.len+=e.len}else G.push({k,pts:e.pts.slice(),len:e.len})}
 for(let i=G.length-2;i>0;i--)if(G[i].len<5&&G[i].k==='walk'){G[i+1].pts=G[i].pts.concat(G[i+1].pts);G[i+1].len+=G[i].len;G.splice(i,1)}
 let h=from.seat!=null||from.ga!=null?from.p.clone().setY(0).normalize().negate():from.pl!=null?from.p.clone().setY(0).normalize().negate():null;const out=[];let acc=0;
 G.forEach((g,i)=>{const d=dirIn(g.pts);let turn='';if(h&&d){const c=h.x*d.z-h.z*d.x,s=h.dot(d);turn=s>.75?'straight':s<-.8?'round':c>0?'right':'left'}const T_={left:'Turn left',right:'Turn right',straight:'Carry on',round:'Turn around'}[turn]||'Go';let t;const y1=g.pts[g.pts.length-1].y,dy=y1-g.pts[0].y;
  if(g.k==='row')t=i===0?`Go ${turn==='left'?'left':'right'} along your row to the aisle`:`${T_} into row ${to.seat!=null?S[to.seat].row:''}, ${m5(g.len)} to the seat`;
  else if(g.k==='up')t=i===0&&from.ga==null&&to.seat==null&&!T[from.ti].ais.length?'Go to the back of the suite and out of the door':to.seat!=null&&i===G.length-1?'Go in to your seat':'Walk up the aisle to the back of the stand';
  else if(g.k==='down')t=to.seat!=null?`Go down the aisle to row ${S[to.seat].row}`:'Walk down the aisle';
  else if(g.k==='grass')t=i===0?'Walk up to the top of the grass bank':`${T_} along the top of the bank, ${m5(g.len)}`;
  else if(g.k==='walk')t=`${T_} along the walkway, ${m5(g.len)}`;
  else if(g.k==='stairs')t=dy<0?'Take the stairs down to ground level':`Take the stairs up${to.ti!=null?' to '+TR[to.ti].floor.replace(/^Ground$/,'the back of the stand'):''}`;
  else if(g.k==='ring')t=`${T_} along the path behind the stands, ${m5(g.len)}`;
  else if(g.k==='gate')t=i===0?`Go in through ${from.t}`:`${T_} to ${to.t}, ${m5(g.len)}`;
  else t=dy<-.5?'Go down to the path behind the stands':i===G.length-1&&to.type?null:i===0?null:'Go through to the path behind the stands';
  if(g.k==='out'&&to.stand&&G[i+1]?.k==='stairs'&&to.type!=='shop')t=`${T_} into ${to.stand}`;
  if(t)out.push({t,at:acc});acc+=g.len;h=dirOut(g.pts)||h});
 out.push({t:to.seat!=null?`Arrive at seat ${S[to.seat].num}`:`Arrive at ${to.type==='gate'?to.t:to.type==='shop'?'the shop':to.type==='food'?'the food stall':to.type==='bar'?'the bar':to.type==='toilets'?'the toilets':to.t}`,at:acc-.5,end:1});return out}
/* ---------- the line in the stadium ---------- */
const u={head:{value:1},len:{value:1},t:{value:0},op:{value:1}},lineMat=(a,dt)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:dt,uniforms:{...u,a:{value:a}},vertexShader:'varying float s;uniform float len;void main(){vec3 c=(modelMatrix*vec4(position-normal*.1,1.)).xyz;float w=clamp(distance(c,cameraPosition)*.0036,.045,1.1);vec3 p=c+normal*w*vec3(1.,.45,1.);s=uv.x*len;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 fragmentShader:'varying float s;uniform float head,len,t,a,op;void main(){float h=head*len;if(s>h)discard;float d=fract(s*.16-t*.9),k=smoothstep(.0,.35,d)*smoothstep(1.,.75,d);vec3 c=mix(vec3(1.,.42,.0),vec3(1.25,.92,.18),k);gl_FragColor=vec4(c,a*op);}'});
const g3=new THREE.Group();g3.visible=false;scene.add(g3);const L1=new THREE.Mesh(new THREE.BufferGeometry(),lineMat(1,true)),L2=new THREE.Mesh(new THREE.BufferGeometry(),lineMat(.34,false));L1.renderOrder=8;L2.renderOrder=7;L1.frustumCulled=L2.frustumCulled=false;g3.add(L1,L2);
const dot=new THREE.Group(),ball=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false,transparent:true})),halo=new THREE.Mesh(new THREE.RingGeometry(1.5,1.95,40),new THREE.MeshBasicMaterial({color:0xffc21a,depthTest:false,transparent:true,side:THREE.DoubleSide}));halo.rotation.x=-Math.PI/2;ball.renderOrder=10;halo.renderOrder=9;dot.add(ball,halo);g3.add(dot);
function smoothPath(pts){const o=[pts[0].clone()];for(let i=1;i<pts.length;i++){const a=pts[i-1],d=a.distanceTo(pts[i]);if(d<.05)continue;const n=Math.max(1,Math.round(d/.9));for(let k=1;k<=n;k++)o.push(a.clone().lerp(pts[i],k/n))}for(let r=0;r<3;r++)for(let i=1;i<o.length-1;i++)o[i].multiplyScalar(2).add(o[i-1]).add(o[i+1]).multiplyScalar(.25);return o.map(p=>p.setY(p.y+.35))}
/* ---------- state and panel ---------- */
let open=false,from=null,to=null,want='toilets',list=[],route=null,F=null,walk=null,userFrom=false;
const pins=PL.map(q=>{const e=document.createElement('button');e.className='pin';e.innerHTML=icon(q.type)+(q.type==='gate'?`<b>${esc(q.name)}</b>`:'');e.title=q.name+', '+q.where;e.hidden=true;e.onclick=()=>choose(spotPlace(q));$('#labels').appendChild(e);return{q,e,p:q.p.clone().setY(q.p.y+1.200)}});
const mkEnd=(c,h)=>{const e=document.createElement('div');e.className='pin '+c;e.innerHTML=h;e.hidden=true;$('#labels').appendChild(e);return e},startPin=mkEnd('start','<b>Start</b>'),seatPin=mkEnd('goal',icon('seat'));
const gates=PL.filter(q=>q.type==='gate'),mins=c=>c<60?'under 1 min':'about '+Math.round(c/60)+' min';
function options(){const o=[],cur=from;if(X.sel()>=0)o.push(['s'+X.sel(),spotSeat(X.sel())]);X.tickets().forEach(t=>{const k=t.i!=null?'s'+t.i:'g'+t.g;if(!o.some(q=>q[0]===k))o.push([k,t.i!=null?spotSeat(t.i):spotGa(t.g),'My ticket: '])});gates.forEach(q=>o.push(['p'+q.i,spotPlace(q)]));
 const kf=cur&&keyOf(cur);if(kf&&!o.some(q=>q[0]===kf))o.unshift([kf,cur]);$('#nFrom').innerHTML=o.map(([k,s,l])=>`<option value="${k}"${k===kf?' selected':''}>${esc((l||'')+s.t)}</option>`).join('');return o}
const keyOf=s=>s.seat!=null?'s'+s.seat:s.ga!=null?'g'+s.ga:'p'+s.pl,fromKey=k=>k[0]==='s'?spotSeat(+k.slice(1)):k[0]==='g'?spotGa(+k.slice(1)):spotPlace(PL[+k.slice(1)]);
function plan(fly){stopWalk();options();F=flood(from);document.querySelectorAll('#nCats button').forEach(b=>b.classList.toggle('on',b.dataset.k===want));$('#navSeat').hidden=want!=='seat';
 if(want==='seat'){list=[];$('#nList').innerHTML='';if(!to||to.seat==null&&to.ga==null){clearRoute();$('#nMsg').textContent='Type a block, row and seat.';pinState();return}}
 else{list=PL.filter(q=>q.type===want&&q.i!==from.pl).map(q=>{const s=spotPlace(q);return{q,s,r:reach(F,from,s)}}).filter(x=>x.r).sort((a,b)=>a.r.c-b.r.c);if(!to||to.type!==want||!list.some(x=>x.q.i===to.pl))to=list[0]?.s}
 $('#nMsg').textContent='';show(fly!==false)}
function show(fly){route=reach(F,from,to);if(!route)return clearRoute();route.steps=steps(route,from,to);const pts=route.es.flatMap((e,i)=>i?e.pts.slice(1):e.pts);route.path=smoothPath(pts);route.cum=[0];for(let i=1;i<route.path.length;i++)route.cum.push(route.cum[i-1]+route.path[i].distanceTo(route.path[i-1]));route.L=route.cum[route.cum.length-1];
 const c=new THREE.CatmullRomCurve3(route.path.length>1?route.path:[route.path[0],route.path[0].clone().addScalar(.1)]);c.arcLengthDivisions=Math.min(1200,route.path.length*2);const g=new THREE.TubeGeometry(c,Math.min(900,route.path.length*2),.1,8);L1.geometry.dispose();L1.geometry=L2.geometry=g;u.len.value=route.L;u.head.value=calm?1:0;g3.visible=true;dot.position.copy(route.path[0]);
 const near=list.slice(0,3);$('#nList').innerHTML=near.length>1?near.map((x,i)=>`<button data-i="${i}" class="${x.q.i===to.pl?'on':''}"><span>${icon(x.q.type)}</span><div><b>${esc(x.q.name)}</b><small>${esc(x.q.where)}</small></div><em>${mins(x.r.c).replace('about ','')}</em></button>`).join(''):'';
 $('#nSum').innerHTML=`<b>${mins(route.c)}</b> <span>${m5(route.len).replace('a few metres','a few metres')} on foot to ${esc(to.type&&to.type!=='gate'&&to.type!=='shop'?'the nearest '.repeat(+(near[0]&&near[0].q.i===to.pl))+WORD[to.type][1]:to.t)}</span>`;
 $('#nSteps').innerHTML=route.steps.map(s=>`<li>${esc(s.t)}</li>`).join('');$('#nRoute').hidden=false;$('#nNote').innerHTML=note();pinState();if(fly)view()}
const note=()=>{const q=to.pl!=null&&PL[to.pl],st=q&&q.status;return(st==='sample'?'<b>Sample position.</b> The stadium does not publish where its toilets, bars and food stalls are, so these are placeholders. ':st==='estimate'?'<b>Estimated position.</b> ':'')+'Stairs and walkways are estimated from the seating plan. Follow the signs and stewards at the ground.'};
function clearRoute(){route=null;g3.visible=false;$('#nRoute').hidden=true}
function pinState(){pins.forEach(x=>{x.on=open&&(x.q.type===want||to&&to.pl===x.q.i||from&&from.pl===x.q.i);x.e.classList.toggle('goal',!!(to&&to.pl===x.q.i));if(!x.on)x.e.hidden=true})}
function choose(s,fly){to=s;if(s.type)want=s.type;stopWalk();if(!F)F=flood(from);show(fly!==false)}
function view(){// look at the whole route from above, from the side the stand opens towards
 const b=new THREE.Box3().setFromPoints(route.path),c=b.getCenter(V(0,0,0)),r=Math.max(16,b.getSize(V(0,0,0)).length()/2),asp=camera.aspect,free=innerWidth<=900?asp:asp*(1-($('#nav').offsetWidth+14)/X.VW()),k=r/Math.tan(24*DEG)/Math.min(1,free)*1.12,dir=c.clone().setY(0);if(dir.length()<12)dir.set(0,0,1);dir.normalize();
 const also=[from,to].filter(s=>s.stand).map(s=>({stand:s.stand,level:s.level})),m={};also.forEach(s=>m[s.stand]=Math.max(m[s.stand]??-1,s.level));if(!also.length&&route.L>0){}X.focus(Object.entries(m).map(([stand,level])=>({stand,level})));
 X.fly(c.clone().addScaledVector(dir,-k*.5).setY(c.y+k*.87),c)}
/* ---------- follow the route ---------- */
const pos=(s,out)=>{const c=route.cum;let a=0,b=c.length-1;while(b-a>1){const m=(a+b)>>1;c[m]<=s?a=m:b=m}return out.copy(route.path[a]).lerp(route.path[b],Math.min(1,(s-c[a])/Math.max(1e-6,c[b]-c[a])))};
const p0=V(0,0,0),p1=V(0,0,0),dirS=V(0,0,1),goalP=V(0,0,0),goalL=V(0,0,0),lookL=V(0,0,0);
function startWalk(){if(!route)return;if(walk)return stopWalk(true);$('#nav').scrollTop=0;walk={t:0,dur:Math.max(6,Math.min(34,route.L/8)),lead:1.6};pos(0,p0);pos(Math.min(route.L,10),p1);dirS.copy(p1).sub(p0).setY(0);if(dirS.length()<.1)dirS.set(0,0,1);dirS.normalize();lookL.copy(p0);X.walk(true);$('#nWalk').textContent='Stop';document.body.classList.add('walking')}
/* ---------- walking it yourself: eye height, on the same route ---------- */
let first=null;const eyeP=V(0,0,0),aheadP=V(0,0,0),SPEEDS=[1.5,3,5];
// parts of the way that go through walls or down a stairwell are crossed with a short blink instead of flying through concrete
const inside=p=>{if(p.y>2.5)return false;const b=bearing(p.x,p.z),d=Math.hypot(p.x,p.z)-R(b);if(d<.5)return false;return b>=142.500&&b<=216.500?d<BACK.u+6:b>216.500&&b<264?d>west(b)-1&&d<west(b)+BACK.w+1:b>=265&&b<=313?d<BACK.m+4.500:b>314||b<31?d<BACK.c+1.200:b>=32&&b<=93.500?d<21.600:b>=97&&b<=118.500?d<20:b>=120&&b<142.500?d<BACK.t+1.200:false};
function gaps(){const g=[],add=(a,b,t)=>{const l=g[g.length-1];if(l&&a<=l.b+.8){l.b=Math.max(l.b,b);l.t=l.t||t}else g.push({a,b,t})};let s=0;const total=route.es.reduce((q,e)=>{for(let i=1;i<e.pts.length;i++)q+=e.pts[i].distanceTo(e.pts[i-1]);return q},0),k=route.L/total;
 for(const e of route.es){let l=0;for(let i=1;i<e.pts.length;i++){const a=e.pts[i-1],b=e.pts[i],d=a.distanceTo(b),n=Math.max(1,Math.ceil(d/.7));if(e.kind!=='stairs'&&(a.y<2.5||b.y<2.5))for(let q=0;q<n;q++)if(inside(vp.copy(a).lerp(b,(q+.5)/n)))add((s+l+d*q/n)*k,(s+l+d*(q+1)/n)*k,null);l+=d}
  if(e.kind==='stairs')add(s*k,(s+l)*k,e.pts[0].y>e.pts[e.pts.length-1].y?'Down the stairs':'Up the stairs');s+=l}
 return g.filter(q=>q.b-q.a>1)}
const sign=new THREE.Group();scene.add(sign);sign.visible=false;const sc=document.createElement('canvas');sc.width=1024;sc.height=192;const st=new THREE.CanvasTexture(sc);st.encoding=THREE.sRGBEncoding;st.anisotropy=4;
{const face=new THREE.MeshBasicMaterial({map:st,color:0xd8d8d8}),side=new THREE.MeshBasicMaterial({color:0x0d1a15}),wall=new THREE.MeshLambertMaterial({color:0x56625c}),glow=new THREE.MeshBasicMaterial({color:0xc9a870});
 const bx=(w,h,d,x,y,z,m,to)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);to.add(q);return q};
 const board=new THREE.Group(),stall=new THREE.Group(),gate=new THREE.Group();const plate=(w,h,y,z,to)=>{bx(w,h,.12,0,y,z,[side,side,side,side,face,face],to)};
 plate(2.6,.49,2.55,0,board);for(const x of[-.9,.9])bx(.03,.5,.03,x,3.05,0,side,board);
 bx(5,3.1,2.4,0,1.55,-1.3,wall,stall);bx(5.4,.18,3.4,0,3.2,-.9,side,stall);plate(4.6,.86,2.62,.02,stall);for(const x of[-1.1,1.1])bx(1.1,2,.06,x,1.02,-.08,glow,stall);
 for(const x of[-3.4,3.4])bx(.7,4.4,.7,x,2.2,0,wall,gate);bx(7.5,.25,.9,0,4.5,0,side,gate);plate(6,1.12,3.75,0,gate);sign.add(board,stall,gate)}
function putSign(at_,face_,kind,txt){const c=sc.getContext('2d');c.fillStyle='#10231b';c.fillRect(0,0,1024,192);c.fillStyle='#f4c518';c.fillRect(0,176,1024,16);c.fillStyle='#fff';c.font='700 118px "Barlow Condensed","Arial Narrow",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(txt.toUpperCase(),512,92,980);st.needsUpdate=true;sign.children.forEach((q,i)=>q.visible=i===kind);sign.position.copy(at_);sign.rotation.y=Math.atan2(face_.x,face_.z);sign.visible=true}
function startFirst(){if(!route)return;stopWalk();const g=gaps();let end=route.L-(to.pl!=null&&PL[to.pl].at==='ring'?1.900:.4),start=0,indoors=false;if(g.length&&g[g.length-1].b>end-1.500){end=g[g.length-1].a;g.pop();indoors=true}if(g.length&&g[0].a<1){start=g[0].b;g.shift()}
 const v0=pos(start,V(0,0,0)),v1=pos(Math.min(end,start+4),V(0,0,0)).sub(v0);first={s:start,start,end,g,v:0,play:true,sp:1,yaw:Math.atan2(-v1.x,-v1.z),oy:0,op:0,hold:0,black:1,ph:0,intro:1.200,indoors};first.y=first.yaw;
 // people sitting in the way stand up to let you through
 first.hid=[];const P2=route.path;for(const c of X.crowds)for(const p of c.list){if(p.slot<0||p.me)continue;for(let i=0;i<P2.length;i++){const q=P2[i];if(Math.abs(q.x-p.x)<.62&&Math.abs(q.z-p.z)<.62&&Math.abs(q.y-.35-p.y)<1.300){first.hid.push(p);break}}}X.people(first.hid.map(p=>[p,true]));
 const e=route.path[route.path.length-1].clone();e.y-=.35;const before=pos(Math.max(0,route.L-2.500),V(0,0,0));const q=to.pl!=null&&PL[to.pl];if(q){const face=q.type==='gate'?before.clone().sub(e):q.at==='ring'?e.clone().setY(0):q.ti!=null?e.clone().setY(0).negate():null;if(face&&!q.stall)putSign(q.at==='ring'?e.clone().addScaledVector(face.clone().normalize(),-2):e,face,q.type==='gate'?2:q.at==='ring'?1:0,q.name)}
 X.walk(true,true);lookedAt.set(0,1e4,0);document.body.classList.add('fp');L2.visible=false;$('#fpTop').hidden=$('#fpBar').hidden=false;speedTxt();$('#blink span').textContent='';$('#blink').style.opacity=1;if(!calm)first.fade=0}
function stopFirst(back){if(!first)return;X.people(first.hid.map(p=>[p,false]));first=null;keys.clear();X.near.clear();sign.visible=false;document.body.classList.remove('fp');L2.visible=true;$('#fpTop').hidden=$('#fpBar').hidden=true;$('#blink').style.opacity=0;X.walk(false);if(back&&route)view()}
const keys=new Set(),lookedAt=V(0,1e4,0);
const speedTxt=()=>{$('#fpSpeed').textContent='Speed ×'+[1,2,3][first.sp];$('#fpPlay').textContent=first.s>=first.end-.05?(to.seat!=null?'Sit here':'Finish'):first.play?'Pause':'Walk on'};
function floorOf(s){// the slab of the suites cuts into the back rows of an open deck, so the floors above are lifted while on it
 const p=pos(s,V(0,0,0));if(p.y<1)return null;const t=[from,to].find(q=>{const r=q.ti!=null&&TR[q.ti];return r&&r.kind==='open'&&p.y>r.h0-1&&p.y<r.h0+r.rows*r.rise+2});return t?TR[t.ti]:null}
function tickFirst(now,dt){const f=first,gap=f.g.find(q=>f.s>q.a-.02&&f.s<q.b+.02&&!q.done);
 if(f.jump){f.black+=dt/.28;if(f.black>=1){f.black=1;f.hold2=(f.hold2||0)+dt;if(f.hold2>(f.jump.t?.65:.12)){f.s=f.jump.to;f.yaw=null;f.jump=null;f.hold2=0}}}
 else{f.black=Math.max(0,f.black-dt/.45);let want=0;const fwd=keys.has('f'),bk=keys.has('b');if(f.intro>0)f.intro-=dt;else if(fwd)want=SPEEDS[f.sp]*1.250;else if(bk)want=-SPEEDS[f.sp]*.8;else if(f.play)want=SPEEDS[f.sp];
  if(want>0){const n=f.g.find(q=>q.a>f.s-.01),room=Math.min(f.end,n?n.a+3:1e9)-f.s;want=Math.min(want,.35+room*1.300)}f.v+=(want-f.v)*(1-Math.exp(-dt*5));f.s=Math.max(f.start,Math.min(f.end,f.s+f.v*dt));
  const hit=f.g.find(q=>f.s>q.a&&f.s<q.b);if(hit){f.jump={to:f.v>=0?hit.b+.05:hit.a-.05,t:hit.t};const t=hit.t&&f.v<0?(hit.t[0]==='D'?'Up the stairs':'Down the stairs'):hit.t;$('#blink span').textContent=t||'';f.s=f.v>=0?hit.a+.001:hit.b-.001}}
 $('#blink').style.opacity=calm?(f.black>.5?1:0):f.black.toFixed(3);
 pos(f.s,eyeP);const y0=eyeP.y-.35;pos(Math.min(route.L,f.s+3.200),aheadP);const nx=f.g.find(q=>q.a>=f.s-.05);if(nx&&f.s+3.200>nx.a)pos(Math.max(f.s,nx.a),aheadP);aheadP.sub(eyeP);
 let yaw=f.yaw;if(Math.hypot(aheadP.x,aheadP.z)>.5)yaw=Math.atan2(-aheadP.x,-aheadP.z);if(f.s>=f.end-.3&&to.seat!=null)yaw=Math.atan2(eyeP.x,eyeP.z);if(yaw==null){pos(Math.max(0,f.s-2),vp);vp.sub(eyeP);yaw=Math.atan2(vp.x,vp.z)}
 if(sign.visible&&f.s>f.end-1.2&&!f.indoors)yaw=Math.atan2(eyeP.x-sign.position.x,eyeP.z-sign.position.z);if(f.yaw==null)f.y=yaw;f.yaw=yaw;const dy=Math.atan2(Math.sin(yaw-f.y),Math.cos(yaw-f.y));f.y+=dy*(1-Math.exp(-dt*3.200));
 if(!drag&&Math.abs(f.v)>.3&&now-lastDrag>1200){const k=1-Math.exp(-dt*1.600);f.oy-=f.oy*k;f.op-=f.op*k}
 f.ph+=Math.abs(f.v)*dt*2.600;const bob=calm?0:Math.min(1,Math.abs(f.v)/2)*.022;const tilt=f.v>-.2&&aheadP.length()>.5?Math.max(-.35,Math.min(.3,aheadP.y/Math.hypot(aheadP.x,aheadP.z)*.45)):0;f.tilt=(f.tilt||0)+(tilt-(f.tilt||0))*(1-Math.exp(-dt*3));
 const ey=y0+1.660;f.ey=f.ey==null||f.jump||Math.abs(f.ey-ey)>1.500?ey:f.ey+(ey-f.ey)*(1-Math.exp(-dt*9));camera.position.set(eyeP.x,f.ey+Math.sin(f.ph*2)*bob,eyeP.z);camera.quaternion.setFromEuler(X.eul.set(f.tilt-.06+f.op,f.y+f.oy,0,'YXZ'));
 if(camera.position.distanceToSquared(lookedAt)>(f.black>=1?.5:30)){lookedAt.copy(camera.position);const st_=floorOf(f.s);if(st_!==f.st){f.st=st_;X.focus(st_?[{stand:st_.stand,level:st_.level}]:[])}if(camera.position.y>4)X.near.at(camera.position);else X.near.clear()}
 let k=0;route.steps.forEach((q,i)=>{if(q.at<=f.s/route.L*route.len+.5)k=i});const arrived=f.s>=f.end-.05;if(arrived)k=route.steps.length-1;const nxt=route.steps[k+1],left=Math.max(0,(nxt?nxt.at:route.len)-f.s/route.L*route.len);const a=arrived&&f.indoors?'Go in here: '+(to.t||''):route.steps[k].t.replace(/, (\d+|a few met).*$/,m=>/seat/.test(m)?m.replace(/, .*? to/,' to'):''),b=arrived?'':(nxt?`${Math.max(1,Math.round(left))} m, then: ${nxt.t.charAt(0).toLowerCase()+nxt.t.slice(1)}`:'');if($('#fpNow').textContent!==a)$('#fpNow').textContent=a;if($('#fpLeft').textContent!==b)$('#fpLeft').textContent=b;$('#fpLeft').hidden=!b;if(f.arr!==arrived){f.arr=arrived;speedTxt()}}
let drag=null,lastDrag=0;
X.el.addEventListener('pointerdown',e=>{if(first)drag={x:e.clientX,y:e.clientY}});addEventListener('pointerup',()=>{drag=null;keys.clear()});addEventListener('pointercancel',()=>{drag=null;keys.clear()});addEventListener('blur',()=>keys.clear());
X.el.addEventListener('pointermove',e=>{if(!first||!drag)return;first.oy+=(e.clientX-drag.x)*.0045;first.op=Math.max(-1.100,Math.min(.95,first.op+(e.clientY-drag.y)*.0045));drag.x=e.clientX;drag.y=e.clientY;lastDrag=performance.now()});
const KEY={ArrowUp:'f',w:'f',W:'f',ArrowDown:'b',s:'b',S:'b'};
addEventListener('keydown',e=>{if(!first)return;if(KEY[e.key]){e.preventDefault();keys.add(KEY[e.key])}else if(e.key==='ArrowLeft'||e.key==='a')first.oy+=.09,lastDrag=performance.now();else if(e.key==='ArrowRight'||e.key==='d')first.oy-=.09,lastDrag=performance.now();else if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();playPause()}});addEventListener('keyup',e=>{if(KEY[e.key])keys.delete(KEY[e.key])});
function playPause(){if(first.s>=first.end-.05){const i=to.seat;stopFirst(i==null);if(i!=null)X.sit(i);return}first.play=!first.play;speedTxt()}
$('#nFirst').onclick=startFirst;$('#fpPlay').onclick=playPause;$('#fpEnd').onclick=()=>stopFirst(true);$('#fpSpeed').onclick=()=>{first.sp=(first.sp+1)%3;speedTxt()};for(const[q,k]of[['#fpGo','f'],['#fpBack','b']]){$(q).onpointerdown=e=>{e.preventDefault();keys.add(k)};$(q).oncontextmenu=e=>e.preventDefault()}
function stopWalk(back){if(first)return stopFirst(back);if(!walk)return;walk=null;X.walk(false);$('#nWalk').textContent='From above';document.body.classList.remove('walking');document.querySelectorAll('#nSteps li').forEach(l=>l.classList.remove('now'));if(back&&route)view()}
const vp=V(0,0,0);
function place(e,p){vp.copy(p).project(camera);const ok=vp.z<1&&Math.abs(vp.x)<1.02&&Math.abs(vp.y)<1.02;e.hidden=!ok;if(ok)e.style.transform=`translate(${((vp.x*.5+.5)*X.VW()).toFixed(1)}px,${((-vp.y*.5+.5)*X.VH()).toFixed(1)}px) translate(-50%,-100%)`;return ok}
let sx=0,sy=0;
// keep the route in the part of the picture that the panel does not cover
function shift(dt){const n=$('#nav'),m=innerWidth<=900,wx=open&&!m&&!first?n.offsetWidth/2+7:0,wy=open&&m&&!first?Math.max(0,n.offsetHeight-(innerHeight-X.VH()-$('#app').getBoundingClientRect().top))/2:0;if(!open&&Math.abs(sx)+Math.abs(sy)<.4){if(sx||sy){sx=sy=0;camera.clearViewOffset()}return}
 const a=calm?1:1-Math.exp(-dt*5);sx+=(wx-sx)*a;sy+=(wy-sy)*a;camera.setViewOffset(X.VW(),X.VH(),sx,sy,X.VW(),X.VH())}
function tick(now,dt){shift(dt);if(!open)return;u.t.value=calm?0:now*.001;
 const vis=X.mode()!=='seat';const used=[];pins.slice().sort((a,b)=>(b.q.i===to?.pl)-(a.q.i===to?.pl)||(b.q.i===from?.pl)-(a.q.i===from?.pl)).forEach(x=>{if(!x.on||!vis||first&&x.q.i!==to?.pl)return x.e.hidden=true;if(!place(x.e,x.p))return;const X0=(vp.x*.5+.5)*X.VW(),Y1=(-vp.y*.5+.5)*X.VH();if(used.some(q=>Math.abs(q[0]-X0)<34&&Math.abs(q[1]-Y1)<34))x.e.hidden=true;else used.push([X0,Y1])});
 if(route&&vis){from.pl==null&&!walk&&!first?place(startPin,vp0.copy(route.path[0])):startPin.hidden=true;to.pl==null?place(seatPin,vp0.copy(route.path[route.path.length-1])):seatPin.hidden=true}else startPin.hidden=seatPin.hidden=true;
 g3.visible=!!route&&vis;if(!route)return;if(u.head.value<1)u.head.value=Math.min(1,u.head.value+dt/Math.max(.9,Math.min(2,route.L/160)));
 if(first){dot.visible=false;return tickFirst(now,dt)}let s=0;if(walk){if(walk.lead>0)walk.lead-=dt;else walk.t+=dt;const x=Math.min(1,walk.t/walk.dur),e=x<.08?x*x/.16/.92:x>.92?1-(1-x)*(1-x)/.16/.92:(x-.04)/.92;s=e*route.L;pos(s,p0);pos(Math.min(route.L,s+9),p1);const d=p1.clone().sub(p0).setY(0);if(d.length()>1.500)dirS.lerp(d.normalize(),1-Math.exp(-dt*1.100)).normalize();
  goalP.copy(p0).addScaledVector(dirS,-29).add(vp.set(0,37,0));for(const m of X.masts){const q=goalP.x-m.x,r=goalP.z-m.z,d=Math.hypot(q,r);if(d<13&&d>.01){goalP.x=m.x+q/d*13;goalP.z=m.z+r/d*13}}goalL.copy(p0).addScaledVector(dirS,5);const a=1-Math.exp(-dt*(walk.lead>0?2.600:3.200));camera.position.lerp(goalP,a);lookL.lerp(goalL,a);X.look(lookL,1-Math.exp(-dt*4));
  let k=0;route.steps.forEach((q,i)=>{if(q.at<=s/route.L*route.len+.5)k=i});if(k!==walk.k){walk.k=k;document.querySelectorAll('#nSteps li').forEach((l,i)=>{l.classList.toggle('now',i===k);if(i===k&&l.parentElement.scrollHeight>l.parentElement.clientHeight)l.parentElement.scrollTop=l.offsetTop-l.parentElement.offsetTop-40})}
  if(x>=1&&!walk.end){walk.end=1;setTimeout(()=>walk&&stopWalk(true),1600)}}
 dot.visible=!!walk;if(walk){dot.position.copy(p0);const z=Math.max(.35,camera.position.distanceTo(p0)*.013);dot.scale.setScalar(z);halo.scale.setScalar(1+(now*.001%1)*.8);halo.material.opacity=1-(now*.001%1)}}
const vp0=V(0,0,0);
/* ---------- opening, closing and clicks ---------- */
function start(k){const s=X.sel(),g=X.ga();if(s>=0)from=spotSeat(s);else if(g>=0)from=spotGa(g,X.spot());else if(!from){const t=X.tickets()[0];from=t?(t.i!=null?spotSeat(t.i):spotGa(t.g)):spotPlace(gates[0])}
 open=true;if(k){want=k;to=null}document.body.classList.add('nav');$('#nav').classList.remove('hide');X.leave();plan();$('#navBtn').classList.add('on')}
function close(quiet){if(!open)return;stopWalk();open=false;clearRoute();document.body.classList.remove('nav');$('#nav').classList.add('hide');$('#navBtn').classList.remove('on');pins.forEach(x=>x.e.hidden=true);startPin.hidden=seatPin.hidden=true;if(!quiet)X.closed()}
$('#nCats').innerHTML=Object.keys(WORD).map(k=>`<button type="button" data-k="${k}">${icon(k)}<span>${WORD[k][0]}</span></button>`).join('');
$('#nCats').onclick=e=>{const b=e.target.closest('button');if(!b)return;want=b.dataset.k;to=want==='seat'&&from.pl!=null&&X.sel()>=0?spotSeat(X.sel()):null;plan();if(want==='seat'&&!to)$('#nB').focus()};
$('#nFrom').onchange=e=>{from=fromKey(e.target.value);to=to&&(to.seat!=null||to.ga!=null)?to:null;plan()};
$('#nList').onclick=e=>{const b=e.target.closest('button');if(b)choose(list[+b.dataset.i].s)};
$('#navSeat').onsubmit=e=>{e.preventDefault();const j=X.find($('#nB').value,$('#nR').value,$('#nS').value);if(j<0)return $('#nMsg').textContent='No seat has that number. Check the block, row and seat.';$('#nMsg').textContent='';to=spotSeat(j);plan()};
$('#nWalk').onclick=startWalk;$('#nClose').onclick=()=>close();
addEventListener('keydown',e=>{if(open&&e.key==='Escape')walk||first?stopWalk(true):close()});
// from the gate printed on the ticket to the seat that is chosen now
function toMine(){const s=X.sel()>=0?spotSeat(X.sel()):X.ga()>=0?spotGa(X.ga()):null;if(!s)return;const g=X.sel()>=0?S[X.sel()].gate:D.ga[X.ga()].gate;from=spotPlace(gates.find(q=>q.name===g)||gates[0]);to=s;want='seat';open=true;document.body.classList.add('nav');$('#nav').classList.remove('hide');X.leave();plan();$('#navBtn').classList.add('on')}
return{start,close,tick,toMine,get open(){return open},get walking(){return!!walk||!!first},get first(){return!!first},walkIn:startFirst,
 pick(i){from=spotSeat(i);to=to&&to.seat===i?null:to;plan(want!=='seat')},pickGa(gi,q){from=spotGa(gi,q);plan()},stop:()=>stopWalk(),debug:{N,T,PL,OUT,flood,reach,spotSeat,spotGa,spotPlace,steps,get route(){return route}}}};
