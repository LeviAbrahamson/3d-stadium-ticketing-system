// People and trees. People come from people.glb (MakeHuman, CC0): full detail near the viewer, lighter further away.
window.makeLife=(scene,PG,PT,X)=>{                       // PG: people.glb scene, PT: texture sheet per model, X: helpers
const{mobile,rnd,pick,V,lite}=X,time={value:0},ZERO=new THREE.Matrix4().makeScale(0,0,0),geo={};
PG.updateMatrixWorld(true);PG.children.forEach(n=>{const g=n.geometry.clone();g.applyMatrix4(n.matrixWorld);geo[n.name]=g});
const inst=(g,m,n)=>{const q=new THREE.InstancedMesh(g,m,Math.max(1,n));q.setColorAt(0,new THREE.Color());q.count=0;q.receiveShadow=true;q.frustumCulled=false;scene.add(q);return q};
/* far crowd: a few-triangle figure per person, swapped for the real model as you get closer; shirt and skin colours differ per person, and everyone moves a little */
const farMat=new THREE.MeshStandardMaterial({roughness:.85});
farMat.onBeforeCompile=s=>{s.uniforms.uT=time;s.vertexShader='attribute float part;attribute vec3 skin;uniform float uT;\n'+s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
 vColor=part<.5?skin:part<1.5?vColor:part<2.5?vec3(.03,.05,.1)*(.6+skin.r*1.6):part<3.5?vec3(.012,.01,.009):vec3(.12,.06,.035);`).replace('#include <begin_vertex>',`#include <begin_vertex>
 {float q=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*4375.5),k=smoothstep(.5,1.4,position.y);transformed.x+=sin(uT*(.7+q)+q*40.)*.02*k;transformed.z+=sin(uT*(.5+q*.8)+q*70.)*.028*k;}`)};
const FAR=['b_lap_2','b_lean_2','f_cheer_2'].map(n=>{const g=geo[n],u=g.attributes.uv,t=g.attributes._tint||g.attributes.tint,a=new Float32Array(u.count);for(let i=0;i<u.count;i++)a[i]=u.getY(i)<.5?(u.getX(i)<.5?0:t.getX(i)>.5?1:2):(u.getX(i)<.5?3:4);g.setAttribute('part',new THREE.BufferAttribute(a,1));return roundHead(g)});
// at this few triangles the modelled head turns spiky, so it is swapped for a smooth one with the hair on the back and top
function roundHead(g0){const g=g0.index?g0.toNonIndexed():g0,P=g.attributes.position,N=g.attributes.normal,A=g.attributes.part,b=new THREE.Box3(),v=V(0,0,0);for(let i=0;i<P.count;i++)if(A.getX(i)===3)b.expandByPoint(v.fromBufferAttribute(P,i));
 const c=b.getCenter(V(0,0,0));c.x=0;c.y=b.max.y-.125;const p=[],n=[],a=[];for(let i=0;i<P.count;i+=3){let near=0,sk=0;for(let k=i;k<i+3;k++){v.fromBufferAttribute(P,k);if(Math.hypot(v.x,v.y-c.y,v.z-c.z)<.185)near++;if(A.getX(k)===0||A.getX(k)===3)sk++}if(near&&sk>1&&A.getX(i)!==1)continue;for(let k=i;k<i+3;k++){p.push(P.getX(k),P.getY(k),P.getZ(k));n.push(N.getX(k),N.getY(k),N.getZ(k));a.push(A.getX(k))}}
 const add=(s,part)=>{s=s.toNonIndexed();const q=s.attributes.position,m=s.attributes.normal;for(let i=0;i<q.count;i+=3){const k=part((q.getY(i)+q.getY(i+1)+q.getY(i+2))/3-c.y,(q.getZ(i)+q.getZ(i+1)+q.getZ(i+2))/3-c.z);for(let j=i;j<i+3;j++){p.push(q.getX(j),q.getY(j),q.getZ(j));n.push(m.getX(j),m.getY(j),m.getZ(j));a.push(k)}}};
 const h=new THREE.SphereGeometry(.1,12,9);h.scale(.88,1.22,1.04);h.translate(c.x,c.y,c.z);add(h,(y,z)=>y>.088||(z<.045&&y>.05)||(z<.012&&y>-.055)?3:0);const nk=new THREE.CylinderGeometry(.052,.062,.16,8,1,true);nk.translate(c.x,c.y-.16,c.z-.015);add(nk,()=>0);
 const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(p,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));o.setAttribute('part',new THREE.Float32BufferAttribute(a,1));return o}
// the few-triangle figure: tapered body, thighs, shins and a head with hair
const LOW=(()=>{let top=0;const q=FAR[0].attributes.position;for(let i=0;i<q.count;i++)top=Math.max(top,q.getY(i));const p=[],n=[],a=[],quad=(A,B,C,D,k)=>{const N=V(...B).sub(V(...A)).cross(V(...D).sub(V(...A))).normalize().toArray();for(const c of[A,B,C,A,C,D]){p.push(...c);n.push(...N);a.push(k)}};
 const l=-.02,w=.2,s=.23,y1=top-.27,f=.1,b=-.11;                 // lean, waist, shoulder, neck height
 const W=[[-w,-.03,f],[w,-.03,f],[w,-.03,b],[-w,-.03,b]],T=[[-s,y1,l+f-.02],[s,y1,l+f-.02],[s,y1,l+b],[-s,y1,l+b]];for(let i=0;i<4;i++){const j=(i+1)%4;quad(W[i],W[j],T[j],T[i],1)}quad(T[0],T[1],T[2],T[3],1);
 quad([-.19,.09,.05],[-.19,.07,.44],[.19,.07,.44],[.19,.09,.05],2);quad([-.17,-.42,.42],[.17,-.42,.42],[.19,.07,.46],[-.19,.07,.46],2);
 const hy=top-.125,hz=l+.01,H=6,at=(i,y,r)=>[Math.sin(i/H*6.283)*r*.86,hy+y,hz+Math.cos(i/H*6.283)*r],tri=(A,B,C,k)=>{for(const c of[A,B,C]){p.push(...c);n.push(...V(c[0],c[1]-hy+.001,c[2]-hz).normalize().toArray());a.push(k)}};
 for(let i=0;i<H;i++){tri([0,hy+.125,hz],at(i,.02,.115),at(i+1,.02,.115),3);tri([0,hy-.16,hz+.01],at(i+1,.02,.115),at(i,.02,.115),i===0||i===5?0:i===1||i===4?0:3)}
 for(const x of[-1,1])quad([x*.2,y1-.06,l],[x*.29,y1-.06,l],[x*.34,y1+.5,l+.08],[x*.25,y1+.5,l+.08],5);
 const K=new Map(),P=[],Nn=[],A=[],ix=[];for(let i=0;i<a.length;i++){const k=[p[i*3],p[i*3+1],p[i*3+2]].map(x=>x.toFixed(3))+'|'+a[i];let q=K.get(k);if(q==null){q=A.length;K.set(k,q);P.push(p[i*3],p[i*3+1],p[i*3+2]);Nn.push(0,0,0);A.push(a[i])}for(let c=0;c<3;c++)Nn[q*3+c]+=n[i*3+c];ix.push(q)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('part',new THREE.Float32BufferAttribute(A,1));g.setIndex(ix);g.normalizeNormals();return g})();

const lowMat=new THREE.MeshStandardMaterial({roughness:.85,side:THREE.DoubleSide});
lowMat.onBeforeCompile=s=>{s.uniforms.uT=time;s.vertexShader='attribute float part;attribute vec4 skin;uniform float uT;\n'+s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
 vColor=part<.5||part>4.5?skin.rgb:part<1.5?vColor:part<2.5?vec3(.03,.05,.1)*(.6+skin.r*1.6):vec3(.012,.01,.009);`).replace('#include <begin_vertex>',`#include <begin_vertex>
 if(part>4.5&&skin.w<1.5)transformed=vec3(0.);else{float k=smoothstep(.1,.7,position.y);if(skin.w>.5&&skin.w<1.5)transformed.z+=.13*k;float q=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*4375.5);transformed.x+=sin(uT*(.7+q)+q*40.)*.025*k;transformed.z+=sin(uT*(.5+q*.8)+q*70.)*.03*k;}`)};lowMat.customProgramCacheKey=()=>'low';
farMat.side=THREE.DoubleSide;
const SK=['#3b2417','#4a2c1a','#5a3825','#6b452c','#8d5a3a','#c08a62','#d9a884','#e3b796'].map(c=>new THREE.Color(c));
const SHIRT=['#e8b90f','#e8b90f','#e8b90f','#f0c62a','#e9e9e6','#dcdcd8','#0d5c37','#1b3f7d','#a81a2a','#1c1e22','#5f7691','#d8d0bd','#3b3f45','#7a2f3a','#2e5a63'].map(c=>new THREE.Color(c));
const o=new THREE.Object3D();
function crowd(list,shade){list.forEach(p=>{const r=rnd();p.v=r<.62?0:r<.96?1:2;const k=.9+rnd()*.12;o.position.set(p.x+(rnd()-.5)*.05,p.y+.455*k,p.z);o.rotation.set(0,p.yaw+(rnd()-.5)*.3,0);o.scale.set(k*Math.max(.86,p.w||1),k,k);o.translateZ(-.06);o.updateMatrix();p.m=o.matrix.clone();p.r=Math.floor(rnd()*1e6);const s=shade(p);p.cs=pick(SHIRT).clone().multiplyScalar(s);p.ck=SK[Math.floor(rnd()*rnd()*SK.length)].clone();p.sh=s});
 const g=LOW.clone(),a=new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1,list.length)*4),4);g.setAttribute('skin',a);const q=inst(g,lowMat,list.length);q.userData.skin=a;bound(q,list);return{list,m:[q],n:[0]}}
// lets the renderer skip a whole floor of people or chairs when it is behind the viewer
function bound(q,list){const b=new THREE.Box3();list.forEach(p=>b.expandByPoint(V(p.x,p.y+.7,p.z)));if(!list.length)return;q.geometry.boundingSphere=b.getBoundingSphere(new THREE.Sphere());q.geometry.boundingSphere.radius+=1.5;q.frustumCulled=true}
function layout(c,keep,hideAll){const q=c.m[0],a=q.userData.skin;let n=0;for(const p of c.list){p.slot=-1;if(!keep(p))continue;const i=p.slot=n++;p.c=c;q.setMatrixAt(i,p.me||p.up?ZERO:p.m);q.setColorAt(i,p.cs);a.setXYZW(i,p.ck.r*p.sh,p.ck.g*p.sh,p.ck.b*p.sh,p.v)}c.n=[n];q.count=hideAll?0:n;q.instanceMatrix.needsUpdate=q.instanceColor.needsUpdate=a.needsUpdate=true}
const dirty=new Set();
function put(p){if(!p.c||p.slot<0)return;const q=p.c.m[0];q.setMatrixAt(p.slot,p.me||p.up?ZERO:p.m);dirty.add(q)}
const flush=()=>{dirty.forEach(q=>q.instanceMatrix.needsUpdate=true);dirty.clear()};
function hide(p,h){if(!p)return;p.me=h;put(p);flush()}
/* near people */
const mat=(k)=>{const m=new THREE.MeshStandardMaterial({map:PT[k],alphaTest:.42,side:THREE.DoubleSide,roughness:.78});m.onBeforeCompile=s=>{s.uniforms.uT=time;s.vertexShader='attribute float _tint;uniform float uT;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n vColor=mix(vec3('+(k==='p'?'1.':'instanceColor.r>9.?1.:1.')+'),instanceColor*1.55,_tint);')
  .replace('#include <begin_vertex>',k==='p'?'#include <begin_vertex>':`#include <begin_vertex>
 {float q=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*4375.5),k=smoothstep(.0,1.,position.y);transformed.x+=sin(uT*(.7+q)+q*40.)*.012*k;transformed.z+=sin(uT*(.5+q*.8)+q*70.)*.016*k;}`);
  if(k==='p')s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n if(vUv.x>.5&&vUv.y>.5)diffuseColor.rgb=vec3(.8);')};m.customProgramCacheKey=()=>'person'+(k==='p');return m};
const MATS={};for(const k in PT)MATS[k]=mat(k);
for(const n in geo)if(geo[n].attributes.tint&&!geo[n].attributes._tint)geo[n].setAttribute('_tint',geo[n].attributes.tint);
const names=Object.keys(geo).filter(n=>/^[a-f]_.*_0$/.test(n)).map(n=>n.slice(0,-2)),CAP0=mobile?10:26,CAP1=mobile?60:190;
const POOL=names.map(n=>({n,cheer:/cheer/.test(n),m:[inst(geo[n+'_0'],MATS[n[0]],CAP0),inst(geo[n+'_1'],MATS[n[0]],CAP1)]}));POOL.forEach(q=>q.m.forEach(m=>m.castShadow=false));
const sit=POOL.filter(q=>!q.cheer),up=POOL.filter(q=>q.cheer),dark=sit.filter(q=>'acef'.includes(q.n[0])),light=sit.filter(q=>'bd'.includes(q.n[0]));
const CAPM=mobile?500:1500,MID=FAR.map(g0=>{const g=g0.clone(),a=new THREE.InstancedBufferAttribute(new Float32Array(CAPM*3),3);g.setAttribute('skin',a);const q=inst(g,farMat,CAPM);q.userData.skin=a;return q});
let shown=[],share=1;                                        // share: how much detail this device can take, 0.4 to 1
let on=true;const vis=()=>{POOL.forEach(q=>q.m.forEach(m=>m.visible=on&&m.count>0));MID.forEach(m=>m.visible=on&&m.count>0)};
function clear(){for(const p of shown){p.up=0;put(p)}flush();shown=[];POOL.forEach(q=>q.m.forEach(m=>m.count=0));MID.forEach(m=>m.count=0);vis()}
const colr=new THREE.Color();
// give everyone near the eye a better model. seated: the viewer is in the crowd, so the closest get full detail
function near(eye,crowds,skip,seated){for(const p of shown){p.up=0;put(p)}shown=[];POOL.forEach(q=>q.m.forEach(m=>m.count=0));MID.forEach(m=>m.count=0);
 const R2=(seated?1700:3600)*share,P=[];for(const c of crowds)if(c.m[0].visible&&c.m[0].count)for(const p of c.list)if(p.slot>=0&&p!==skip&&!p.me){const x=p.x-eye.x,z=p.z-eye.z;if(x*x+z*z>R2)continue;const y=(p.y+1-eye.y)*1.15,d=x*x+y*y+z*z;if(d<R2)P.push([d,p])}P.sort((a,b)=>a[0]-b[0]);let n=0;
 const full=mobile?12:40*share,part=mobile?60:210*share;
 for(const[d,p]of P){if(seated&&n<part||d<90&&n<part){const lod=n<full&&d<(mobile?9:18)?0:1,set=p.v===2?up:p.ck.r>.35?light:dark,q=set[p.r%set.length],m=q.m[lod];if(m.count<m.instanceMatrix.count){m.setMatrixAt(m.count,p.m);m.setColorAt(m.count++,p.cs);p.up=2;n++;put(p);shown.push(p);continue}}
  const m=MID[p.v===2?1:p.v];if(m.count>=CAPM*share)continue;const i=m.count++;m.setMatrixAt(i,p.m);m.setColorAt(i,p.cs);m.userData.skin.setXYZ(i,p.ck.r*p.sh,p.ck.g*p.sh,p.ck.b*p.sh);p.up=1;put(p);shown.push(p)}
 flush();vis();POOL.forEach(q=>q.m.forEach(m=>{m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}));MID.forEach(m=>m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=m.userData.skin.needsUpdate=true)}
/* players and umpires */
function team(list){// {pose,x,z,yaw,bat,ump}
 const by={},head={},out=[];list.forEach(p=>(by[p.pose]=by[p.pose]||[]).push(p));const cap=new THREE.SphereGeometry(.118,24,12,0,6.3,0,1.5);cap.scale(.9,.95,1.08);const brim=new THREE.CylinderGeometry(.115,.115,.012,24,1,false,-1.57,3.14);brim.scale(.95,1,1.1);brim.translate(0,.005,.03);
 const cm=new THREE.MeshStandardMaterial({roughness:.7}),caps=inst(cap,cm,list.length),br=inst(brim,cm,list.length),bats=[];caps.count=br.count=list.length;let ci=0;
 for(const k in by){const g=geo['p_'+k+'_0'],a=g.attributes.position;let ti=0;for(let i=0;i<a.count;i++)if(a.getY(i)>a.getY(ti))ti=i;let lo=9;for(let i=0;i<a.count;i++)lo=Math.min(lo,a.getY(i));const m=inst(g,MATS.p,by[k].length);m.count=by[k].length;m.castShadow=true;
  by[k].forEach((p,i)=>{o.position.set(p.x,-lo+.03,p.z);o.rotation.set(0,p.yaw,0);o.scale.setScalar(1);o.updateMatrix();m.setMatrixAt(i,o.matrix);const h=new THREE.Matrix4().makeTranslation(0,a.getY(ti)-.115,a.getZ(ti)+.012).premultiply(o.matrix);caps.setMatrixAt(ci,h);br.setMatrixAt(ci,h);const c=ci++;out.push({p,set(col,capc){m.setColorAt(i,colr.set(col));caps.setColorAt(c,colr.set(capc));br.setColorAt(c,colr);m.instanceColor.needsUpdate=caps.instanceColor.needsUpdate=br.instanceColor.needsUpdate=true}});
   if(p.bat){const b=new THREE.Mesh(new THREE.BoxGeometry(.108,.6,.05),new THREE.MeshStandardMaterial({color:0xd8bd88,roughness:.55})),hd=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.3,8),new THREE.MeshStandardMaterial({color:0x222222}));hd.position.y=.44;b.add(hd);b.position.set(.05,.42,.62);b.rotation.set(-.42,0,.08);const gr=new THREE.Group();gr.position.copy(o.position).setY(.03);gr.rotation.copy(o.rotation);gr.add(b);b.castShadow=true;scene.add(gr)}})}
 caps.castShadow=true;return out}
/* trees: crowns made of leafy cards whose shading follows the round crown */
const leaf=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');for(let q=0;q<4;q++){if(q===3)continue;const X0=(q%2)*256,Y0=(q>>1)*256;g.save();g.beginPath();g.rect(X0+2,Y0+2,252,252);g.clip();for(let i=0;i<620;i++){const a=rnd()*6.283,r=Math.pow(rnd(),.62)*112,x=X0+128+Math.cos(a)*r,y=Y0+128+Math.sin(a)*r*.92,l=9+rnd()*10,v=80+rnd()*130;g.save();g.translate(x,y);g.rotate(rnd()*6.28);g.fillStyle=`rgb(${v*.86|0},${v|0},${v*.6|0})`;g.beginPath();g.ellipse(0,0,l,l*(q===2?.2:.36),0,0,6.3);g.fill();g.restore()}g.restore()}
 g.fillStyle='#8a7a68';g.fillRect(256,256,256,256);for(let i=0;i<900;i++){g.fillStyle=`rgba(${40+rnd()*60|0},${34+rnd()*50|0},${28+rnd()*40|0},.4)`;g.fillRect(256+rnd()*256,256+rnd()*256,2,10+rnd()*22)}
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t})();
const leafMat=new THREE.MeshStandardMaterial({map:leaf,alphaTest:.38,side:THREE.DoubleSide,vertexColors:true,roughness:.95});
leafMat.onBeforeCompile=s=>{s.uniforms.uT=time;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n {float q=instanceMatrix[3].x*.13+instanceMatrix[3].z*.09,k=max(0.,position.y-.3);transformed.x+=sin(uT*.8+q+position.y*2.)*.022*k;transformed.z+=cos(uT*.63+q*1.7+position.x*2.)*.018*k;}');
 s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);geometryNormal=normal;')};   // both sides of a leaf card light like the crown
function treeGeo(kind,cards){const p=[],n=[],u=[],c=[];const add=(P,N,U,C)=>{for(const i of[0,1,2,0,2,3]){p.push(...P[i]);n.push(...N[i]);u.push(...U[i]);c.push(C,C,C)}};
 const blobs=kind===0?[[0,.72,0,.3,.26],[.2,.58,.08,.22,.18],[-.2,.62,-.1,.22,.18],[.04,.6,-.22,.2,.17],[-.05,.52,.2,.2,.16]]:kind===1?[[0,.8,0,.17,.18],[.14,.66,.05,.16,.13],[-.13,.6,.08,.15,.13],[.03,.52,-.14,.15,.12],[-.06,.9,-.05,.12,.1],[.12,.46,.1,.12,.1]]:[[0,.6,0,.36,.3],[.22,.5,.12,.22,.2],[-.24,.5,-.05,.22,.2]];
 for(let i=0;i<cards;i++){const b=blobs[i%blobs.length],a=rnd()*6.283,z=rnd()*2-1,r=Math.sqrt(1-z*z),k=.55+.45*Math.cbrt(rnd()),d=V(Math.cos(a)*r,z,Math.sin(a)*r),q=V(b[0]+d.x*b[3]*k,b[1]+d.y*b[4]*k,b[2]+d.z*b[3]*k),s=(cards<30?.25:.185)*(.8+rnd()*.5)*(b[3]/.24*.5+.5);
  const f=d.clone().addScaledVector(V(rnd()-.5,rnd()-.5,rnd()-.5),1.1).normalize(),t=V(0,1,0).cross(f).normalize().applyAxisAngle(f,rnd()*6.28),w=f.clone().cross(t),cr=V(0,.6,0),P=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>q.clone().addScaledVector(t,x*s).addScaledVector(w,y*s)),N=P.map(v=>v.clone().sub(cr).setY((v.y-cr.y)*1.2+.12).normalize().toArray()),cell=kind===1?[0,0]:rnd()<.5?[0,.5]:[.5,.5];
  add(P.map(v=>v.toArray()),N,[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>[cell[0]+x*.5,cell[1]+y*.5]),Math.min(1,.34+.66*k*(.55+.45*(q.y-.35)/.55)))}
 const S=cards<30?3:6;for(let i=0;i<S;i++){const a=i/S*6.283,b=(i+1)/S*6.283,R0=.035,R1=.018,N=[a,b,b,a].map(t=>[Math.cos(t),0,Math.sin(t)]);add([[Math.cos(a)*R0,0,Math.sin(a)*R0],[Math.cos(b)*R0,0,Math.sin(b)*R0],[Math.cos(b)*R1,.62,Math.sin(b)*R1],[Math.cos(a)*R1,.62,Math.sin(a)*R1]],N,[[.55,.05],[.7,.05],[.7,.45],[.55,.45]],.75)}
 const g=new THREE.BufferGeometry();for(const[k,a,s]of[['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,s));return g}
function trees(nearList,farList){const G=[0,1,2].map(k=>treeGeo(k,mobile||lite?38:64)),F=[0,1,2].map(k=>treeGeo(k,lite?8:12)),tint=['#7f9a4e','#6f8f4a','#8aa35a','#64824a','#93a968'].map(c=>new THREE.Color(c));
 const put=(L,Gs,sh,sc)=>{const B=[[],[],[]];L.forEach(t=>B[t[3]??Math.floor(rnd()*3)].push(t));B.forEach((b,k)=>{const m=inst(Gs[k],leafMat,b.length);m.count=b.length;m.castShadow=sh;b.forEach(([x,z,s],i)=>{const h=sc*(s||1)*(.8+rnd()*.5)*(k===1?1.25:1);o.position.set(x,-.1,z);o.rotation.set(0,rnd()*6.28,0);o.scale.set(h*.95,h,h*.95);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,pick(tint))})})};
 put(nearList,G,true,15);put(farList,F,false,14)}
return{time,crowd,layout,hide,near,clear,team,trees,leafMat,set share(v){share=v},bound,showMid(v){on=v;vis()}}};
