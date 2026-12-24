// The 3D stadium: loads the model, draws seats and crowd, handles the camera. tickets.js runs the shop on top of it.
{
const $=s=>document.querySelector(s);
const msg=(t,f)=>{$('#loadMsg').textContent=t;if(f!=null)$('#lbar i').style.width=(f*100).toFixed(0)+'%'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(!window.THREE)msg('Could not load the 3D engine. Check your connection and reload.');
else load();

async function grab(url,est,cb){const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);
 const len=+r.headers.get('content-length')||est;const rd=r.body.getReader();const parts=[];let got=0;
 for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;cb(Math.min(got,len),len)}
 return await new Blob(parts).arrayBuffer()}
async function load(){
 try{
  msg('Downloading the stadium',0.02);const prog={};
  const tick=(k)=>(g,t)=>{prog[k]=[g,t];let G=0,T=0;for(const v of Object.values(prog)){G+=v[0];T+=v[1]}msg(`Downloading the stadium · ${(G/1e6).toFixed(1)} of ${(T/1e6).toFixed(1)} MB`,Math.min(.65,G/T*.65))};
  const[json,glb,roof]=await Promise.all([grab('stadium.json',1400000,tick('j')),grab('props.glb',4e4,tick('g')),grab('seat_roof.bin',23673,tick('r'))]);
  const data=JSON.parse(new TextDecoder().decode(json));
  msg('Unpacking the model',0.7);
  const draco=new THREE.DRACOLoader();draco.setDecoderPath('draco/');
  const gl=new THREE.GLTFLoader();gl.setDRACOLoader(draco);
  gl.parse(glb,'',g=>{msg('Building stands',0.76);setTimeout(()=>{try{init(data,g.scene,new Uint8Array(roof))}catch(e){console.error(e);msg(/WebGL/i.test(e.message)?'This browser has 3D graphics switched off, so the stadium cannot be shown. Turn on hardware acceleration or try another browser.':'Could not build the stadium ('+e.message+'). Reload to try again.')}},30)},e=>msg('Could not read the stadium model ('+(e.message||e)+'). Reload to try again.'));
 }catch(e){msg('Could not load the stadium ('+e.message+'). Reload to try again.')}
}

function init(D,ENV,ROOF){
const app=$('#app'),VW=()=>app.clientWidth||1,VH=()=>app.clientHeight||1;
THREE.ColorManagement.legacyMode=false;
const DEG=Math.PI/180,PA=-90*DEG;
const PU=new THREE.Vector2(0,-1);
let seed=7;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=a=>a[Math.floor(rnd()*a.length)];
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

/* ---------- renderer ---------- */
const mobile=matchMedia('(max-width:900px)').matches;
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
let pr=Math.min(devicePixelRatio,1.5);const minPr=Math.min(devicePixelRatio,mobile?0.75:1);renderer.setPixelRatio(pr);
renderer.setSize(VW(),VH());
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
$('#app').appendChild(renderer.domElement);
const scene=new THREE.Scene();let post=null;const draw=()=>post.draw();
const camera=new THREE.PerspectiveCamera(48,VW()/VH(),0.8,9000);
camera.position.set(330,420,560);camera.lookAt(0,0,0);
const controls=new THREE.OrbitControls(camera,renderer.domElement);
Object.assign(controls,{enableDamping:true,dampingFactor:0.06,rotateSpeed:0.6,zoomSpeed:0.8,maxPolarAngle:1.45,minDistance:20,maxDistance:1700,autoRotateSpeed:0.35});
controls.enabled=false;
post=makePost(renderer,scene,camera,mobile);

/* ---------- textures ---------- */
const aniso=renderer.capabilities.getMaxAnisotropy();
function tex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=aniso;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
const speck=(g,w,h,n,a)=>{for(let i=0;i<n;i++){const v=Math.floor(rnd()*255);g.fillStyle=`rgba(${v},${v},${v},${a*rnd()})`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*2.5,1+rnd()*2.5)}};
// tileable noise, and bump maps made from it, so surfaces catch the light
const NS=256,noise=(()=>{const oct=[8,16,32,64].map(n=>{const g=Array.from({length:n*n},rnd);return(x,y)=>{const u=x*n,v=y*n,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,s=q=>q*q*(3-2*q),G=(i,j)=>g[((j%n+n)%n)*n+((i%n+n)%n)];return(G(i,j)*(1-s(a))+G(i+1,j)*s(a))*(1-s(b))+(G(i,j+1)*(1-s(a))+G(i+1,j+1)*s(a))*s(b)}});return(x,y)=>oct[0](x,y)*.45+oct[1](x,y)*.27+oct[2](x,y)*.17+oct[3](x,y)*.11})();
function bump(k,f){const h=new Float32Array(NS*NS);for(let y=0;y<NS;y++)for(let x=0;x<NS;x++)h[y*NS+x]=f(x/NS,y/NS);const c=document.createElement('canvas');c.width=c.height=NS;const g=c.getContext('2d'),d=g.createImageData(NS,NS);for(let y=0;y<NS;y++)for(let x=0;x<NS;x++){const a=(h[y*NS+(x+1)%NS]-h[y*NS+(x+NS-1)%NS])*k,b=(h[((y+1)%NS)*NS+x]-h[((y+NS-1)%NS)*NS+x])*k,l=Math.hypot(a,b,1),i=(y*NS+x)*4;d.data[i]=(-a/l*.5+.5)*255;d.data[i+1]=(b/l*.5+.5)*255;d.data[i+2]=(1/l*.5+.5)*255;d.data[i+3]=255}g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;return t}
const roughN=bump(7,(x,y)=>noise(x,y)+rnd()*.12),grassN=bump(5,(x,y)=>rnd()*.8+noise(x,y)*.5);
const detail=tex(512,512,(g,w,h)=>{const d=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=128+(noise(x/w,y/h)-.5)*110+(rnd()-.5)*74,i=(y*w+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}g.putImageData(d,0,0)},true);detail.encoding=THREE.LinearEncoding;
// close-up grain on a large texture
const grainy=(m,rep)=>{m.onBeforeCompile=s=>{s.uniforms.dt={value:detail};s.fragmentShader='uniform sampler2D dt;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n diffuseColor.rgb*=(.55+.9*texture2D(dt,vUv*${rep.toFixed(1)}).r)*(.78+.44*texture2D(dt,vUv*${(rep/9).toFixed(1)}).r);`)};m.customProgramCacheKey=()=>'grain'+rep;return m};
const concreteTex=tex(512,512,(g,w,h)=>{g.fillStyle='#c4bfb4';g.fillRect(0,0,w,h);speck(g,w,h,26000,.18);for(let i=0;i<14;i++){g.fillStyle=`rgba(70,60,50,${.03+rnd()*.05})`;g.beginPath();g.ellipse(rnd()*w,rnd()*h,20+rnd()*80,8+rnd()*30,rnd()*3,0,7);g.fill()}g.fillStyle='rgba(0,0,0,.08)';g.fillRect(0,0,w,2);g.fillRect(0,0,2,h)},true);
const grassTex=tex(2048,2048,(g,w,h)=>{
 g.fillStyle='#3d7a2a';g.fillRect(0,0,w,h);
 const n=30;for(let i=0;i<n;i++){g.fillStyle=i%2?'#4f9634':'#336b22';g.fillRect(0,i*h/n,w,h/n+1)}
 g.globalAlpha=.18;for(let i=0;i<n;i++){g.fillStyle=i%2?'#58993c':'#2f6422';g.fillRect(i*w/n,0,w/n+1,h)}g.globalAlpha=1;
 for(let i=0;i<140000;i++){g.fillStyle=`rgba(${25+rnd()*70|0},${70+rnd()*80|0},${15+rnd()*35|0},.22)`;g.fillRect(rnd()*w,rnd()*h,1,2+rnd()*2)}
 const r=g.createRadialGradient(w/2,h/2,40,w/2,h/2,w*.16);r.addColorStop(0,'rgba(150,170,90,.35)');r.addColorStop(1,'rgba(150,170,90,0)');g.fillStyle=r;g.fillRect(0,0,w,h);
});grassTex.center.set(.5,.5);grassTex.rotation=0;
const pitchTex=tex(256,1536,(g,w,h)=>{
 g.fillStyle='#cdb683';g.fillRect(0,0,w,h);speck(g,w,h,22000,.22);
 const wear=(y)=>{const r=g.createRadialGradient(w/2,y,4,w/2,y,150);r.addColorStop(0,'rgba(120,95,60,.55)');r.addColorStop(1,'rgba(120,95,60,0)');g.fillStyle=r;g.fillRect(0,y-160,w,320)};wear(210);wear(h-210);
 g.fillStyle='rgba(110,140,70,.25)';g.fillRect(0,0,30,h);g.fillRect(w-30,0,30,h);
 const m=h/22,L=v=>v*m;g.fillStyle='#fbfbf6';
 for(const s of[1,-1]){const y0=s>0?L(0.9):h-L(0.9);const pc=y0+s*L(1.22);
  g.fillRect(0,pc-2.5,w,5);g.fillRect(w*.2,y0-2.5,w*.6,5);
  for(const x of[w*.2,w*.8]){g.fillRect(x-2.5,Math.min(y0,pc)-L(.7),5,Math.abs(pc-y0)+L(1.4))}}
});
const adTex=tex(2048,128,(g,w,h)=>{
 const ads=[['THE BULLRING','#13306b','#fff'],['SUMMER OF CRICKET','#ff6b3d','#1a0d07'],['SIX ZONE','#ffd23f','#111'],['JOZI LOVES CRICKET','#0a7d5a','#fff'],['FAMILY DAY · SUNDAY','#ffffff','#13306b'],['BOUNDARY BAR','#7a1f3d','#fff']];
 const bw=w/ads.length;ads.forEach(([t,b,f],i)=>{g.fillStyle=b;g.fillRect(i*bw,0,bw,h);g.fillStyle=f;g.font='700 64px "Barlow Condensed",Arial Narrow,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,i*bw+bw/2,h/2+3,bw-28)});
},true);
const scoreTex=tex(1024,432,(g,w,h)=>{g.fillStyle='#04060a';g.fillRect(0,0,w,h)});
function drawScore(ev){const c=scoreTex.image,g=c.getContext('2d'),w=c.width,h=c.height,F='"Barlow Condensed",Arial Narrow,sans-serif';g.textAlign='center';g.fillStyle='#04060a';g.fillRect(0,0,w,h);g.strokeStyle='#1d2a3a';g.lineWidth=6;g.strokeRect(8,8,w-16,h-16);
 const d=new Date(ev.start),o={timeZone:'Africa/Johannesburg'};g.font='600 46px '+F;g.fillStyle='#ccc';g.fillText(ev.comp.toUpperCase(),w/2,82);g.font='700 150px '+F;g.fillStyle='#ffd23f';g.fillText(ev.h+'  v  '+ev.a,w/2,240,w-90);
 g.font='600 58px '+F;g.fillStyle='#fff';g.fillText((d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',...o})+' · '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',...o})).toUpperCase(),w/2,346);scoreTex.needsUpdate=true}
const glowTex=tex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,240,1)');r.addColorStop(.22,'rgba(255,250,220,.5)');r.addColorStop(1,'rgba(255,250,220,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
const lampTex=tex(256,128,(g,w,h)=>{g.fillStyle='#2a2e33';g.fillRect(0,0,w,h);for(let y=0;y<5;y++)for(let x=0;x<10;x++){g.fillStyle='#fffbe8';g.beginPath();g.arc(14+x*25.3,14+y*25,9,0,7);g.fill()}});
function facade(lit){return tex(256,256,(g,w,h)=>{g.fillStyle=lit?'#000':'#26323d';g.fillRect(0,0,w,h);
 for(let y=0;y<4;y++)for(let x=0;x<8;x++){const on=rnd()<.55;if(lit){if(on){g.fillStyle=`rgba(255,${200+rnd()*40|0},${140+rnd()*50|0},${.6+rnd()*.4})`;g.fillRect(x*32+3,y*64+8,26,44)}}
  else{const gr=g.createLinearGradient(0,y*64,0,y*64+60);gr.addColorStop(0,'#5d7487');gr.addColorStop(1,'#2b3946');g.fillStyle=gr;g.fillRect(x*32+3,y*64+8,26,44)}}
 if(!lit){g.fillStyle='#9aa3aa';for(let y=0;y<4;y++)g.fillRect(0,y*64,w,6)}},true)}
const facadeAt=lit=>{seed=99;return facade(lit)};
const winTex=tex(64,128,(g,w,h)=>{g.fillStyle='#232a31';g.fillRect(0,0,w,h);for(let y=4;y<h;y+=8)for(let x=4;x<w;x+=8){g.fillStyle=rnd()<.45?'#ffd98a':'#3a444e';g.fillRect(x,y,5,4)}},true);
/* ---------- sky + environment ---------- */
const skyU={top:{value:new THREE.Color('#2a64b8')},hor:{value:new THREE.Color('#cfe0ee')},sunDir:{value:new THREE.Vector3()},sunCol:{value:new THREE.Color('#fff2d6')},cloud:{value:1}};
const skyMat=new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,
 vertexShader:'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
 fragmentShader:`uniform vec3 top,hor,sunDir,sunCol;uniform float cloud;varying vec3 vW;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
 void main(){vec3 d=normalize(vW);float hh=max(d.y,0.);vec3 c=mix(hor,top,pow(hh,.42));
  if(d.y<0.)c=hor*.92;
  if(d.y>0.01){vec2 uv=d.xz/(d.y+.08)*1.4;float cl=smoothstep(.52,.85,fbm(uv+vec2(3.,7.)))*cloud*smoothstep(0.,.25,d.y);c=mix(c,mix(vec3(1.),hor,.25),cl*.85);}
  float s=max(dot(d,sunDir),0.);c+=sunCol*(pow(s,800.)*4.+pow(s,10.)*.16);gl_FragColor=vec4(c,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(6000,32,16),skyMat);scene.add(sky);
scene.fog=new THREE.Fog(0xcfe0ee,900,3800);
const pmrem=new THREE.PMREMGenerator(renderer);const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100,32,16),skyMat));
const hemi=new THREE.HemisphereLight(0xd6e6ff,0x56663a,0.55);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1dc,2.6);sun.castShadow=true;
const sh=sun.shadow;sh.mapSize.set(mobile?2048:4096,mobile?2048:4096);Object.assign(sh.camera,{left:-190,right:190,top:190,bottom:-190,near:20,far:1000});sh.bias=-0.0003;sh.normalBias=0.08;
scene.add(sun,sun.target);
const MASTS=[[28,122],[336,118],[240,119],[196,122],[148,128]];
const mastLights=MASTS.map(([b,r],i)=>{const a=b*DEG,l=new THREE.SpotLight(0xeef3ff,0,0,.74,.55,0);l.position.set(r*Math.sin(a),61,-r*Math.cos(a));l.target.position.set(-Math.sin(a)*8,0,Math.cos(a)*8);const c=l.shadow;c.mapSize.set(mobile?1024:2048,mobile?1024:2048);c.camera.near=25;c.camera.far=330;c.bias=-0.0016;c.normalBias=.3;l.userData.shade=mobile?i===1||i===3:i!==2;scene.add(l,l.target);return l});

function merge(parts){const pos=[],nor=[],col=[];for(const[g0,s]of parts){const g=g0.index?g0.toNonIndexed():g0;const p=g.attributes.position.array,n=g.attributes.normal.array;for(let i=0;i<p.length;i++){pos.push(p[i]);nor.push(n[i]);col.push(s[i%3])}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeBoundingSphere();return g}
const box=(w,h,d,x,y,z,rx=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);g.translate(x,y,z);return g};

/* ---------- the ground itself ---------- */
msg('Raising terraces',0.75);
const M={ads:new THREE.MeshStandardMaterial({color:0x000000,emissive:0xffffff,emissiveMap:adTex,emissiveIntensity:.9,side:THREE.FrontSide}),dark:new THREE.MeshStandardMaterial({color:0x2b3036,roughness:.7,side:THREE.DoubleSide}),steel:new THREE.MeshStandardMaterial({color:0xb9c0c6,roughness:.35,metalness:.7})};
const GR=buildGround(D,scene,{tex,speck,concreteTex,rnd,pick,aniso,facade:facadeAt,roughN,grassN,grainy}),{R,at,bearing}=GR;
const o=new THREE.Object3D();

/* ---------- data ---------- */
const B=D.blocks,TR=D.tiers,S=D.seats.map((a,i)=>({i,x:a[0],y:a[1],z:a[2],yaw:a[3],bi:a[4],row:a[5],num:a[6],st:a[7],gate:D.gates[a[8]]||'',price:a[9],ri:a[10],g:B[a[4]].tier,k:0,roof:ROOF[i]===1}));
const SCOL={'Unity Stand':'#3d6fd1','Western Pavilion':'#8a5cc4','Memorial Stand':'#e0a11d','Centenary Pavilion':'#1f9c90','Taverners Pavilion':'#e9719f','Sun Corner':'#b3243c'};
const key=new Map(),rowSeats=new Map(),blockRows=new Map();
S.forEach(s=>{key.set((B[s.bi].block+'|'+s.row+'|'+s.num).toUpperCase(),s.i);if(!rowSeats.has(s.ri))rowSeats.set(s.ri,[]);rowSeats.get(s.ri).push(s.i);if(!blockRows.has(s.bi))blockRows.set(s.bi,[]);const q=blockRows.get(s.bi);if(q[q.length-1]!==s.ri&&!q.includes(s.ri))q.push(s.ri)});
{const back=ri=>{const q=rowSeats.get(ri);return q.reduce((a,i)=>a+S[i].y*50+Math.hypot(S[i].x,S[i].z),0)/q.length};for(const q of blockRows.values())q.sort((a,b)=>back(a)-back(b))}   // front row first, however the stand letters its rows
const isGrass=g=>g.kind==='grass';

/* ---------- groups that can be lifted away: every floor, and every roof ---------- */
const faders=[];
function fader(id,meshes,test){const ms=meshes.map(m=>{const a=m.material,t=a.clone();t.transparent=true;t.userData.o=a.opacity;return{m,a,t}});const f={id,ms,test,v:1,want:1};faders.push(f);return f}
function setFade(f,v){f.v=v;const vis=v>.01;for(const q of f.ms){q.m.visible=vis;if(!vis)continue;if(v>.99)q.m.material=q.a;else{q.t.opacity=q.t.userData.o*v;q.m.material=q.t}}}

/* ---------- chairs & crowd, one set per floor ---------- */
msg('Bolting in 34,000 places',0.82);
const chairG=merge([[box(0.44,0.06,0.4,0,0.44,0.04,-0.06),[1,1,1]],[box(0.44,0.47,0.05,0,0.71,-0.2,-0.17),[1,1,1]],[box(0.40,0.05,0.06,0,0.94,-0.24),[.9,.9,.9]],[box(0.04,0.05,0.3,0.235,0.62,-0.02),[.25,.25,.27]],[box(0.05,0.42,0.06,0,0.21,-0.1),[.3,.3,.32]],[box(0.32,0.03,0.22,0,0.015,-0.1),[.28,.28,.3]]]);
const bodyG=(()=>{const t=new THREE.CapsuleGeometry(0.17,0.34,1,6);t.rotateX(-0.12);t.translate(0,0.86,-0.07);const arm=x=>{const a=new THREE.CapsuleGeometry(0.055,0.34,1,4);a.rotateX(0.5);a.translate(x,0.78,0.02);return a};
 return merge([[t,[1,1,1]],[arm(0.21),[1,1,1]],[arm(-0.21),[1,1,1]],[box(0.36,0.15,0.44,0,0.52,0.12),[.2,.22,.27]],[box(0.32,0.44,0.13,0,0.28,0.32),[.2,.22,.27]],[box(0.32,0.07,0.22,0,0.035,0.38),[.12,.12,.12]]])})();
const headG=merge([[(()=>{const h=new THREE.SphereGeometry(0.108,8,6);h.scale(1,1.12,1.05);h.translate(0,1.25,-0.06);return h})(),[1,1,1]],[(()=>{const h=new THREE.SphereGeometry(0.112,8,3,0,Math.PI*2,0,1.2);h.translate(0,1.27,-0.075);return h})(),[.55,.5,.45]]]);

const seatMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.02}),bodyMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),headMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65});
const shirts=['#f4c518','#f4c518','#f4c518','#ffd84a','#f4f4f4','#0b6e3b','#1c4fa0','#c8102e','#1a1a1a','#6d8ab8','#e7e1d1','#4a4a4a','#ffffff'],skins=['#8d5524','#c68642','#e0ac69','#5a3825','#f1c27d','#3b2219','#ffdbac','#7a4a2b'];
const shadeOf=s=>s.roof?.72:1,ZERO=new THREE.Matrix4().makeScale(0,0,0);
function crowdMeshes(list){const c=new THREE.Color();const b=new THREE.InstancedMesh(bodyG,bodyMat,Math.max(1,list.length)),h=new THREE.InstancedMesh(headG,headMat,Math.max(1,list.length));
 list.forEach(p=>{o.position.set(p.x,p.y,p.z);o.rotation.set(0,p.yaw+(rnd()-.5)*.25,0);const k=.92+rnd()*.14;o.scale.set(k*(p.w||1),k,k);o.updateMatrix();p.m=o.matrix.clone();const sh=p.s?shadeOf(p.s):1;p.cb=c.set(pick(shirts)).multiplyScalar(sh).clone();p.ch=c.set(pick(skins)).multiplyScalar(sh).clone()});
 for(const m of[b,h]){m.setColorAt(0,c);m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}return{list,b,h}}
const crowds=[];
const sets=TR.map((t,ti)=>{const list=S.filter(s=>s.g===ti);const m=new THREE.InstancedMesh(chairG,seatMat,list.length);
 list.forEach((s,k)=>{s.k=k;const row=rowSeats.get(s.ri),j=row.indexOf(s.i),n=S[row[j+1]??row[j-1]];s.w=n?Math.max(.62,Math.min(1,Math.hypot(n.x-s.x,n.z-s.z)/.47)):1;o.position.set(s.x,s.y,s.z);o.rotation.set(0,s.yaw,0);o.scale.set(s.w,1,1);o.updateMatrix();s.m=o.matrix.clone();m.setMatrixAt(k,o.matrix);m.setColorAt(k,new THREE.Color())});
 m.receiveShadow=true;m.castShadow=false;m.frustumCulled=false;scene.add(m);
 const c=crowdMeshes(list.map(s=>s.p={x:s.x,y:s.y,z:s.z,yaw:s.yaw,w:s.w,s}));crowds.push(c);
 fader('t'+ti,[m,c.b,c.h,...GR.groups.get('t'+ti).o.children],f=>f&&f.map?MAPS[f.map](t):!(f&&f.stand===t.stand&&t.level>f.level));return{m,list}});
for(const[id,g]of GR.groups)if(id.startsWith('r:')){const st=id.slice(2);fader(id,g.o.children,f=>!(f&&(f.map||f.stand===st)))}
D.ga.forEach((g,gi)=>{const list=[],n=Math.round(g.amount*(isGrass(g)?.5:.62)),[b0,b1]=g.b;for(let i=0;i<n;i++){const b=b0+.4+rnd()*(b1-b0-.8);let p;if(isGrass(g))p=g.pt(b,.06+.88*rnd());else{const k=Math.floor(rnd()*g.rows);p=at(b,R(b)+g.d[0]+k*g.pitch)}list.push({x:p[0],y:g.hf(p[0],p[1])-(isGrass(g)?.4:.04),z:p[1],yaw:Math.atan2(-p[0],-p[1])+(rnd()-.5)*(isGrass(g)?.8:.2)})}crowds.push(crowdMeshes(list))});
// only people who are there get drawn: packed at the front of each buffer
let hiddenSeat=null,mapFloor=null;
function layoutCrowd(){for(const c of crowds){let j=0;for(const p of c.list){p.slot=-1;if(p.s&&p.s.st!==1)continue;p.slot=j;p.c=c;const m=p.s&&p.s===hiddenSeat?ZERO:p.m;c.b.setMatrixAt(j,m);c.h.setMatrixAt(j,m);c.b.setColorAt(j,p.cb);c.h.setColorAt(j,p.ch);j++}
 c.n=j;c.b.count=c.h.count=mapFloor?0:j;for(const m of[c.b,c.h])m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}}

const loft=(rs,seg=14)=>{// rings of [y, width, depth, z offset] joined into a smooth body
 const pos=[],idx=[];rs.forEach(([y,w,d,z=0])=>{for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2;pos.push(Math.cos(a)*w,y,Math.sin(a)*d+z)}});for(let r=0;r<rs.length-1;r++)for(let i=0;i<seg;i++){const a=r*(seg+1)+i,b=a+seg+1;idx.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g};
const limb=(a,b,r0,r1)=>{const A=V(...a),B=V(...b),g=new THREE.CylinderGeometry(r1,r0,A.distanceTo(B),10,1);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),B.clone().sub(A).normalize()));const m=A.add(B).multiplyScalar(.5);g.translate(m.x,m.y,m.z);return g};
/* ---------- people and chairs near the viewer are swapped for detailed ones ---------- */
const near=(()=>{const MAXP=mobile?70:170,MAXC=mobile?160:420,W1=[1,1,1],DK=[.16,.18,.23],SH=[.07,.07,.07];
 const body=merge([[loft([[.5,.17,.13,-.03],[.62,.185,.135,-.04],[.8,.19,.13,-.06],[.96,.215,.125,-.085],[1.05,.225,.115,-.095],[1.1,.17,.09,-.095],[1.14,.06,.06,-.09]],18),W1],...[-1,1].flatMap(s=>[[limb([s*.215,1.04,-.09],[s*.25,.78,.0],.062,.05),W1],[limb([s*.25,.78,0],[s*.14,.64,.24],.048,.038),W1],[limb([s*.1,.54,-.02],[s*.11,.53,.4],.09,.07),DK],[limb([s*.11,.52,.4],[s*.11,.08,.42],.066,.05),DK],[box(.09,.08,.25,s*.11,.04,.47),SH]])]);
 const skull=()=>{const h=new THREE.SphereGeometry(.1,20,16);h.scale(.9,1.2,1.02);h.translate(0,1.3,-.075);return h},ears=[-1,1].map(s=>{const e=new THREE.SphereGeometry(.022,8,6);e.scale(.6,1.3,1);e.translate(s*.092,1.29,-.08);return[e,W1]}),neck=[limb([0,1.1,-.09],[0,1.24,-.08],.055,.05),W1];
 const hair=(()=>{const h=new THREE.SphereGeometry(.112,20,14,0,Math.PI*2,0,1.75);h.scale(.92,1.17,1.02);h.rotateX(-.38);h.translate(0,1.315,-.088);return h})(),capG=(()=>{const h=new THREE.SphereGeometry(.114,20,10,0,Math.PI*2,0,1.45);h.scale(.93,1.05,1.03);h.translate(0,1.33,-.078);return h})(),brim=(()=>{const b=new THREE.CylinderGeometry(.095,.095,.012,20,1,false,-1.57,3.14);b.scale(.9,1,1.25);b.rotateX(.12);b.translate(0,1.345,.0);return b})();
 const heads=[merge([[skull(),W1],...ears,neck,[hair,[.09,.07,.06]]]),merge([[skull(),W1],...ears,neck,[capG,[.75,.55,.12]],[brim,[.7,.5,.1]]])];
 const chair=(()=>{const P=[[.27,.40],[.2,.445],[.05,.43],[-.1,.425],[-.17,.45],[-.21,.53],[-.24,.7],[-.27,.88],[-.285,.95]],pos=[],idx=[],C=10;for(const[k,[z,y]]of P.entries())for(let i=0;i<=C;i++){const u=i/C*2-1,e=u*u*u*u;pos.push(u*.222,y+(k<5?.03*e:-.035*e*(k>6?1:0)),z+(k>=5?.05*e:0))}for(let r=0;r<P.length-1;r++)for(let i=0;i<C;i++){const a=r*(C+1)+i,b=a+C+1;idx.push(a,b,a+1,b,b+1,a+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return merge([[g,W1],[box(.05,.4,.06,0,.21,-.08),[.3,.3,.32]],[box(.3,.03,.2,0,.015,-.08),[.28,.28,.3]]])})();
 const mk=(g,m,n)=>{const q=new THREE.InstancedMesh(g,m,n);q.setColorAt(0,new THREE.Color());q.count=0;q.castShadow=false;q.receiveShadow=true;q.frustumCulled=false;scene.add(q);return q};
 const cloth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}),skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62}),shell=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.38,side:THREE.DoubleSide});
 const b=mk(body,cloth,MAXP),h=heads.map(g=>mk(g,skin,MAXP)),c=mk(chair,shell,MAXC);let hid=[],ch=[];const col=new THREE.Color();
 function clear(){for(const p of hid)if(p.slot>=0&&p.c){const m=p.s&&p.s===hiddenSeat?ZERO:p.m;p.c.b.setMatrixAt(p.slot,m);p.c.h.setMatrixAt(p.slot,m)}for(const s of ch){sets[s.g].m.setMatrixAt(s.k,s.m)}hid=[];ch=[];b.count=h[0].count=h[1].count=c.count=0;touch()}
 const touch=()=>{for(const q of crowds)q.b.instanceMatrix.needsUpdate=q.h.instanceMatrix.needsUpdate=true;sets.forEach(q=>q.m.instanceMatrix.needsUpdate=true)};
 function at(eye){clear();const D2=(q)=>{const x=q.x-eye.x,y=(q.y+1-eye.y)*1.5,z=q.z-eye.z;return x*x+y*y+z*z},r=mobile?100:200;const P=[];for(const q of crowds)if(q.b.visible)for(const p of q.list)if(p.slot>=0&&p.s!==hiddenSeat){const d=D2(p);if(d<r)P.push([d,p])}P.sort((a,b)=>a[0]-b[0]);
  const n=[0,0];P.slice(0,MAXP).forEach(([,p],i)=>{const v=(p.slot*7+(p.s?p.s.i:0))%5<3?0:1;b.setMatrixAt(i,p.m);b.setColorAt(i,p.cb);h[v].setMatrixAt(n[v],p.m);h[v].setColorAt(n[v]++,p.ch);p.c.b.setMatrixAt(p.slot,ZERO);p.c.h.setMatrixAt(p.slot,ZERO);hid.push(p)});b.count=Math.min(MAXP,P.length);h[0].count=n[0];h[1].count=n[1];
  const C=S.filter(s=>D2(s)<(mobile?60:130)).sort((a,b)=>D2(a)-D2(b)).slice(0,MAXC);C.forEach((s,i)=>{c.setMatrixAt(i,s.m);c.setColorAt(i,seatColor(s.i).multiplyScalar(2.1));sets[s.g].m.setMatrixAt(s.k,ZERO);ch.push(s)});c.count=C.length;
  for(const q of[b,...h,c]){q.instanceMatrix.needsUpdate=true;q.instanceColor.needsUpdate=true}touch()}
 return{at,clear}})();

/* ---------- field ---------- */
msg('Rolling the pitch',0.88);
const P2W=(u,v)=>V(v,0,-u);                      // u runs from the Corlett Drive End to the Golf Course End
{const n=180,pos=[0,.02,0],uv=[.5,.5],idx=[];for(let i=0;i<=n;i++){const b=i/n*360,p=at(b,R(b)+.7);pos.push(p[0],.02,p[1]);uv.push(.5+p[0]/160,.5-p[1]/160);if(i)idx.push(0,i+1,i)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,grainy(new THREE.MeshStandardMaterial({map:grassTex,color:0xd2dcc0,envMapIntensity:.15,roughness:1,side:THREE.DoubleSide}),46));m.receiveShadow=true;scene.add(m);
 const decal=(w,l,x,y,mat)=>{const g=new THREE.PlaneGeometry(w,l);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,mat);m.position.set(x,y,0);m.receiveShadow=true;scene.add(m);return m};
 const sq=tex(512,400,(g,w,h)=>{for(let i=0;i<13;i++){g.fillStyle=pick(['rgba(150,128,82,.55)','rgba(120,120,66,.4)','rgba(166,146,98,.62)','rgba(104,124,58,.3)']);g.fillRect(i*w/13+2,h*.05,w/13-4,h*.9)}speck(g,w,h,9000,.16)});decal(34,27,0,.03,new THREE.MeshStandardMaterial({map:sq,transparent:true,roughness:1}));
 decal(3.05,22.6,0,.045,new THREE.MeshStandardMaterial({map:pitchTex,roughness:.9}));
 const line=(f,w,dash)=>{const pos=[];const N=240;for(let i=0;i<N;i++){if(dash&&i%4>1)continue;const a=f(i/N,0),b=f((i+1)/N,0),c=f((i+1)/N,w),d=f(i/N,w);pos.push(a[0],.06,a[1],b[0],.06,b[1],c[0],.06,c[1],a[0],.06,a[1],c[0],.06,c[1],d[0],.06,d[1])}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();scene.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:.8})))};
 line((t,w)=>at(t*360,R(t*360)-4.2-w),.35);
 // 30-yard circle: two half circles round the middle stumps, joined by straight lines
 const r=27.43,L=20.12,per=2*Math.PI*r+2*L;line((t,w)=>{let d=t*per;const q=r+w;if(d<Math.PI*r){const a=d/r;return[q*Math.cos(a),-10.06-q*Math.sin(a)]}d-=Math.PI*r;if(d<L)return[-q,-10.06+d];d-=L;if(d<Math.PI*r){const a=Math.PI+d/r;return[q*Math.cos(a),10.06-q*Math.sin(a)]}d-=Math.PI*r;return[q,10.06-d]},.22,true)}
const stumpMat=new THREE.MeshStandardMaterial({color:0xf5efe0,roughness:.5});
for(const u of[-10.06,10.06])for(const w of[-0.11,0,0.11]){const s=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.71,8),stumpMat);s.position.copy(P2W(u,w)).setY(0.4);s.castShadow=true;scene.add(s)}
{const pos=[],uv=[];let s=0;const N=240;for(let i=0;i<N;i++){const b0=i/N*360,b1=(i+1)/N*360,a=at(b0,R(b0)-1),b=at(b1,R(b1)-1),L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(Math.min(b0,360-b0)<5||Math.abs(b0-180)<5){s+=L;continue}pos.push(b[0],0,b[1],a[0],0,a[1],a[0],.95,a[1],b[0],0,b[1],a[0],.95,a[1],b[0],.95,b[1]);const t0=-s/28,t1=-(s+L)/28;uv.push(t1,0,t0,0,t0,1,t1,0,t0,1,t1,1);s+=L}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const m1=new THREE.Mesh(g,M.ads),m2=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x22382b,roughness:.8,side:THREE.BackSide}));scene.add(m1,m2);window.__ads=g}
// sightscreens: 12 x 5 m is an estimate
const SCREEN={w:12,h:5,n:R(0)-1.8,s:R(180)-1.8};
for(const s of[1,-1]){const p=P2W(s*(s>0?SCREEN.n:SCREEN.s),0);const m=new THREE.Mesh(new THREE.BoxGeometry(SCREEN.w,SCREEN.h,0.35),new THREE.MeshStandardMaterial({color:0x15181b,roughness:.8}));m.position.set(0,SCREEN.h/2+.2,p.z);m.castShadow=m.receiveShadow=true;scene.add(m)}
function figure(kit,u,w,face){const g=new THREE.Group();const km=new THREE.MeshStandardMaterial({color:kit,roughness:.75}),sk=new THREE.MeshStandardMaterial({color:pick([0x8d5524,0xc68642,0xe0ac69,0x5a3825,0xf1c27d]),roughness:.6}),dk=new THREE.MeshStandardMaterial({color:0x20262c,roughness:.7}),wh=new THREE.MeshStandardMaterial({color:0xf2f2ee,roughness:.6}),bat=kits_bat(u),l=rnd()*.12;
 const add=(ge,m)=>{const q=new THREE.Mesh(ge,m);q.castShadow=true;g.add(q)};
 add(loft([[.86,.15,.11],[1.0,.165,.115],[1.2,.18,.12],[1.38,.21,.12],[1.47,.17,.1],[1.52,.07,.07]]),km);
 for(const s of[-1,1]){add(limb([s*.12,.08,s*l],[s*.09,.48,.03],.055,.075),bat?wh:km);add(limb([s*.09,.48,.03],[s*.08,.92,0],.078,.095),km);const f=new THREE.BoxGeometry(.09,.07,.25);f.translate(s*.12,.035,s*l+.05);add(f,wh);
  add(limb([s*.2,1.42,0],[s*.27,1.15,.06],.055,.045),km);add(limb([s*.27,1.15,.06],bat?[.06,.95,.28]:[s*.2,.95,.2],.042,.034),sk)}
 const hd=new THREE.SphereGeometry(.105,16,12);hd.scale(.92,1.15,1);hd.translate(0,1.66,0);add(hd,sk);add(limb([0,1.48,0],[0,1.6,0],.055,.05),sk);const cap=new THREE.SphereGeometry(.118,16,8,0,6.3,0,1.45);cap.translate(0,1.68,0);add(cap,bat?dk:km);const br=new THREE.CylinderGeometry(.1,.1,.012,14);br.translate(0,1.7,.09);add(br,bat?dk:km);
 if(bat)add((()=>{const b=new THREE.BoxGeometry(.11,.62,.04);b.rotateX(-.5);b.translate(.06,.6,.42);return b})(),new THREE.MeshStandardMaterial({color:0xd9bf8a,roughness:.6}));
 const p=P2W(u,w);g.position.set(p.x,0.03,p.z);g.rotation.y=face;scene.add(g);return km}
const kits_bat=u=>u===-8.6||u===9.4;
const kits=[];
[[-8.6,0.5],[9.4,-0.4],[15,1.4],[-16.5,0],[-18,2.6],[-17.2,4.4],[-6,-30],[-28,32],[10,44],[24,-42],[56,14],[-55,-22],[38,-8]].forEach(([u,w])=>{const p=P2W(u,w);const batter=(u===-8.6||u===9.4);kits.push([figure(batter?0xd9dde2:0xf4c518,u,w,Math.atan2(-p.x,-p.z)),batter])});
figure(0x1c1f24,12.6,0.3,PA);figure(0x1c1f24,-1,-24,0);


/* ---------- big screen above the Open East, and the five 65 m masts ---------- */
const beam=(a,b,w,h,mat)=>{const len=a.distanceTo(b);const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,len),mat);m.position.copy(a).add(b).multiplyScalar(.5);m.lookAt(b);m.castShadow=true;scene.add(m);return m};
{const q=at(72,R(72)+20.5),c=V(q[0],14.2,q[1]),w=23,h=9.6;const scr=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:scoreTex,toneMapped:false}));scr.position.copy(c);scr.lookAt(0,10,0);scene.add(scr);
 const back=new THREE.Mesh(new THREE.BoxGeometry(w+.8,h+.8,1),M.dark);back.position.copy(c);back.quaternion.copy(scr.quaternion);back.translateZ(-0.56);back.castShadow=true;scene.add(back);
 for(const s of[-1,0,1]){const p=back.position.clone().add(V(1,0,0).applyQuaternion(back.quaternion).multiplyScalar(s*w*.36));p.add(V(p.x,0,p.z).normalize());beam(V(p.x,0,p.z),V(p.x,16,p.z),.5,.5,M.steel)}}
const glows=[],lampMats=[];
for(const[b,r]of MASTS){const q=at(b,r),top=V(q[0],61,q[1]);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.45,1.05,57,12),M.steel);pole.position.set(q[0],28.5,q[1]);pole.castShadow=true;scene.add(pole);
 const head=new THREE.Group();head.position.copy(top);const lm=new THREE.MeshStandardMaterial({color:0x111111,emissive:0xffffff,emissiveMap:lampTex,emissiveIntensity:.12});lampMats.push(lm);
 const frame=new THREE.Mesh(new THREE.BoxGeometry(8,9.5,.9),M.dark);frame.castShadow=true;head.add(frame);const face=new THREE.Mesh(new THREE.PlaneGeometry(7.6,9.1),lm);face.position.z=.47;head.add(face);head.lookAt(0,0,0);scene.add(head);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xfff6dc,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));sp.scale.set(17,17,1);sp.position.copy(top).add(V(-q[0],-50,-q[1]).normalize().multiplyScalar(2));sp.visible=false;scene.add(sp);glows.push(sp);
 // faint shaft of light in the evening haze
 const len=150,geo=new THREE.CylinderGeometry(4,46,len,28,1,true);geo.translate(0,-len/2,0);const shaft=new THREE.Mesh(geo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{k:{value:.05}},vertexShader:'varying vec3 n,v;varying float y;void main(){y=-position.y/150.;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'uniform float k;varying vec3 n,v;varying float y;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(.8,.9,1.)*k*pow(f,2.2)*pow(1.-y,2.),1.);}'}));
 shaft.position.copy(top);shaft.quaternion.setFromUnitVectors(V(0,-1,0),V(-q[0],-61,-q[1]).normalize());shaft.renderOrder=5;shaft.visible=false;scene.add(shaft);glows.push(shaft)}

/* ---------- surroundings ---------- */
let groundM;const treeMs=[];
{const g=new THREE.PlaneGeometry(9000,9000);g.rotateX(-Math.PI/2);const t=GR.M.lawn.map.clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(620,620);t.anisotropy=aniso;groundM=grainy(new THREE.MeshStandardMaterial({color:0xd8dcc4,map:t,roughness:1}),.31);const m=new THREE.Mesh(g,groundM);m.position.y=-0.05;m.receiveShadow=true;scene.add(m)}
{const c=new THREE.Color(),cols=['#ddd','#222','#8a0f17','#1d3f7a','#999','#fff','#5b6168'],place=[];const put=(x,z,a)=>{o.position.set(x,0,z);o.rotation.set(0,a,0);o.scale.setScalar(1);o.updateMatrix();place.push([o.matrix.clone(),c.set(pick(cols)).clone()])};
 for(let i=0;i<70;i++){const x=-420+rnd()*900,s=rnd()<.5?-1:1;put(x+s*.9,217-(x+192)*142/455+s*2.7,.302+(s<0?Math.PI:0))}
 for(let i=0;i<64;i++)put(-88+(i%8)*2.8+Math.floor(i/8)*1.5,118+Math.floor(i/8)*5.4,rnd()<.5?0:Math.PI);
 const car=ENV.getObjectByName('Car');car.updateMatrixWorld(true);car.traverse(m=>{if(!m.isMesh)return;const im=new THREE.InstancedMesh(m.geometry,m.material,place.length),paint=m.material.name==='CarPaint';place.forEach(([mx,col],i)=>{im.setMatrixAt(i,mx);if(paint)im.setColorAt(i,col)});im.castShadow=true;scene.add(im)})}
{const parts=[0,1,2,3].map(k=>{const ms=[];ENV.getObjectByName('Tree'+k).traverse(q=>{if(q.isMesh)ms.push(q)});return ms}),mats=[[],[],[],[]],c=new THREE.Color();
 for(const[x,z,k]of GR.treeSpots(mobile?330:520)){const jac=false,v=jac?3:Math.floor(rnd()*3),s=k*(1.05+rnd()*.65);o.position.set(x,0,z);o.rotation.set(0,rnd()*6.28,0);o.scale.set(s,s*(1+rnd()*.35),s);o.updateMatrix();mats[v].push([o.matrix.clone(),jac?c.set(pick(['#b493e6','#a27fd9'])).clone():c.set(pick(['#3f7030','#4a7d36','#375f29','#558640','#42692c'])).clone()])}
 parts.forEach((ms,v)=>ms.forEach(m=>{if(!mats[v].length)return;const im=new THREE.InstancedMesh(m.geometry,m.material,mats[v].length),leaf=m.material.name==='Leaves';mats[v].forEach(([mx,col],i)=>{im.setMatrixAt(i,mx);if(leaf)im.setColorAt(i,col)});if(leaf){m.material.color.set(0xffffff);treeMs.push(m.material)}else m.material.vertexColors=false;im.castShadow=im.receiveShadow=true;im.frustumCulled=false;scene.add(im)}))}
{// farther trees: simple crowns, a fraction of the triangles
 const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.16*Math.sin(x*5+z*3)+.12*Math.sin(y*7+x*2);p.setXYZ(i,x*k,y*k*.85,z*k)}g.computeVertexNormals();const T=GR.farTrees(mobile?1400:3200),tm=new THREE.MeshStandardMaterial({roughness:1}),im=new THREE.InstancedMesh(g,tm,T.length),c=new THREE.Color();
 T.forEach(([x,z],i)=>{const s=4+rnd()*3.6;o.position.set(x,s*.95,z);o.rotation.set(0,rnd()*6,0);o.scale.set(s,s*(1+rnd()*.3),s);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.set(pick(['#35602a','#3f6f30','#2f5626','#4a7a38','#3a6630'])))});im.castShadow=false;im.receiveShadow=true;im.frustumCulled=false;scene.add(im);treeMs.push(tm)}
const towerMat=new THREE.MeshStandardMaterial({color:0x8d99a6,map:winTex,emissive:0x000000,emissiveMap:winTex,roughness:.3,metalness:.4});winTex.repeat.set(2,7);
{const N=70,im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),towerMat,N);for(let i=0;i<N;i++){const north=i<45,b=north?-8+rnd()*34:175+rnd()*40,r=(north?2300:2700)+rnd()*700,h=25+rnd()*rnd()*(north?170:120),w=20+rnd()*30,p=at(0,0);o.position.set(r*Math.sin(b*DEG),h/2,-r*Math.cos(b*DEG));o.scale.set(w,h,w*(.7+rnd()*.6));o.rotation.set(0,rnd(),0);o.updateMatrix();im.setMatrixAt(i,o.matrix)}im.frustumCulled=false;scene.add(im)}

/* ---------- seat colouring: the ground's seats are dark green ---------- */
const C=new THREE.Color();let showAvail=false,hoverI=-1,selI=-1,gaSel=-1,hotB=-1;const basket=new Set();
const greens=['#1d4a39','#1a4435','#21503e'].map(c=>new THREE.Color(c)),suiteC=new THREE.Color('#39424a');
function seatColor(i){const s=S[i];
 if(i===selI||basket.has(i))return C.set('#e0182d');
 if(s.st===3)return C.set('#ffd23f');
 if(i===hoverI)return C.set('#fff36b');
 if(mapFloor){const q=TR[s.g],a=inFloor(q,mapFloor),c=C.set(SCOL[B[s.bi].stand]);if(!a)return c.multiplyScalar(.22);const h=c.getHSL({});c.setHSL(h.h,h.s*.85,h.l);return c.multiplyScalar((s.st===0||s.st===3?1.12:.4)*(s.bi===hotB?1.7:1))}
 if(showAvail)return (s.st===0&&s.price?C.set('#2fd37a'):C.set('#59605f')).multiplyScalar(shadeOf(s));
 return C.copy(TR[s.g].kind==='suite'?suiteC:greens[i%3]).multiplyScalar(shadeOf(s))}
function paint(i){if(i<0)return;const q=sets[S[i].g].m;q.setColorAt(S[i].k,seatColor(i));q.instanceColor.needsUpdate=true}
function paintAll(){S.forEach(s=>sets[s.g].m.setColorAt(s.k,seatColor(s.i)));sets.forEach(q=>q.m.instanceColor.needsUpdate=true)}
paintAll();
/* ---------- marker ---------- */
const marker=new THREE.Group();
{const mat=new THREE.MeshBasicMaterial({color:0xe0182d});const cone=new THREE.Mesh(new THREE.ConeGeometry(0.9,2.2,20),mat);cone.rotation.x=Math.PI;cone.position.y=1.1;marker.add(cone);
 const ball=new THREE.Mesh(new THREE.SphereGeometry(0.95,20,14),mat);ball.position.y=2.4;marker.add(ball);
 const ring=new THREE.Mesh(new THREE.RingGeometry(0.5,0.75,32),new THREE.MeshBasicMaterial({color:0xe0182d,side:THREE.DoubleSide,transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.name='ring';marker.add(ring)}
marker.visible=false;scene.add(marker);


/* ---------- day / night. Daylight uses the real position of the sun over Johannesburg when the match starts ---------- */
let night=true,hemiBase=.2,sunAt=new Date('2027-01-23T17:30:00+02:00');
function sunPos(d){const n=(d-Date.UTC(2000,0,1,12))/864e5,g=(357.529+.98560028*n)*DEG,q=280.459+.98564736*n,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*DEG,e=23.439*DEG,dec=Math.asin(Math.sin(e)*Math.sin(L)),ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),lst=((18.697374558+24.06570982441908*n)%24*15+28.0573)*DEG,h=lst-ra,la=-26.1312*DEG;
 return{alt:Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(h)),az:Math.atan2(-Math.sin(h),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(h))}}
function setTime(n){night=n;
 if(!n){const p=sunPos(sunAt),alt=Math.max(p.alt,14*DEG),low=1-Math.min(1,alt/(50*DEG));sun.position.set(Math.sin(p.az)*Math.cos(alt),Math.sin(alt),-Math.cos(p.az)*Math.cos(alt)).multiplyScalar(420);sun.color.set('#fff4e2').lerp(new THREE.Color('#ffc98a'),low*.75);sun.intensity=2.7;hemi.intensity=.75;hemi.color.set(0xdbe8ff);skyU.top.value.set('#2a64b8');skyU.hor.value.set('#cfe0ee').lerp(new THREE.Color('#f3d9b8'),low*.45);skyU.sunCol.value.set('#ffe9c4');skyU.cloud.value=1;scene.fog.color.copy(skyU.hor.value)}
 else{sun.position.set(-20,260,25);sun.intensity=0;hemi.intensity=.62;hemi.color.set(0xb4c0d4);skyU.top.value.set('#070d1d');skyU.hor.value.set('#1c2a47');skyU.sunCol.value.set('#000');skyU.cloud.value=.18;scene.fog.color.set('#0d1526')}
 skyU.sunDir.value.copy(sun.position).normalize();sun.castShadow=!n;sun.visible=!n;mastLights.forEach(l=>{l.visible=n;l.castShadow=n&&l.userData.shade;l.intensity=n?.62:0});renderer.toneMappingExposure=n?1.05:.82;post.fin.uniforms.bloom.value=post.bloom?(n?.32:.06):0;post.fin.uniforms.cool.value=n?.3:.1;hemiBase=0;groundM.color.set(n?0x93a08a:0xd8dcc4);GR.M.lawn.color.set(n?0xa9b59c:0xffffff);treeMs.forEach(m=>m.color.set(n?0x9aa891:0xffffff));hemiBase=hemi.intensity;
 glows.forEach(g=>g.visible=n&&!mapFloor);lampMats.forEach(m=>m.emissiveIntensity=n?9:.12);towerMat.emissive.set(n?0xffffff:0x000000);towerMat.emissiveIntensity=n?.9:0;M.ads.emissiveIntensity=n?1.25:.9;
 const lit={facade:.75,flats:.16,room:.55,vaultIn:.1};for(const k in lit)GR.M[k].emissiveIntensity=n?lit[k]:0;faders.forEach(f=>f.ms.forEach(q=>q.t.emissiveIntensity=q.a.emissiveIntensity));
 if(scene.environment)scene.environment.dispose();scene.environment=pmrem.fromScene(envScene,0.04).texture;
 // shadows are drawn once with every roof in place, so shade stays true when a roof is lifted away
 const was=faders.map(f=>f.v);faders.forEach(f=>setFade(f,1));renderer.shadowMap.needsUpdate=true;draw();faders.forEach((f,i)=>setFade(f,was[i]));
 $('#nightBtn').classList.toggle('on',n);$('#nightBtn').setAttribute('aria-pressed',n)}

/* ---------- stands summary, labels, mini-map ---------- */
const standInfo=Object.keys(SCOL).map(n=>{const ts=TR.map((t,ti)=>({t,ti})).filter(q=>q.t.stand===n),ss=S.filter(s=>B[s.bi].stand===n);const main=ts[0].t,b=(main.b[0]+main.b[1])/2;
 return{n,col:SCOL[n],count:ss.length,ss,b,floors:ts.map(({t,ti})=>({ti,level:t.level,name:t.floor,b:(t.b[0]+t.b[1])/2,h:t.h0,d:t.west?GR.west((t.b[0]+t.b[1])/2):t.d0,rise:t.rise*t.rows})),c:V(...(p=>[p[0],0,p[1]])(at(b,R(b)+(main.west?GR.west(b):14))))}});
const LH={'Unity Stand':42,'Western Pavilion':20,'Memorial Stand':29,'Centenary Pavilion':26,'Taverners Pavilion':28,'Sun Corner':14};
const labels=[...standInfo.map(s=>({t:s.n,p:s.c.clone().setY(LH[s.n])})),...D.ga.map(g=>({t:g.name,p:V(g.c[0],g.hf(...g.c)+(g.kind==='bench'?7:5),g.c[1])})),{t:'Corlett Drive End',p:P2W(-56,0).setY(2),end:1},{t:'Golf Course End',p:P2W(56,0).setY(2),end:1}];
if(mobile)labels.splice(standInfo.length);
labels.forEach(l=>{l.el=document.createElement('div');l.el.className='lbl'+(l.end?' end':'');l.el.textContent=l.t;l.el.style.opacity=0;$('#labels').appendChild(l.el)});
const map=$('#map');{const pts=P=>P.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' '),sec=(b0,b1,f0,f1)=>{const P=[];for(let i=0;i<=16;i++){const b=b0+(b1-b0)*i/16;P.push(at(b,R(b)+f0(b)))}for(let i=16;i>=0;i--){const b=b0+(b1-b0)*i/16;P.push(at(b,R(b)+f1(b)))}return pts(P)};
 const depth={u:41,m:26,c:22,t:28,w:11.5};map.setAttribute('viewBox','-118 -104 220 226');
 const st=standInfo.map(s=>{const t=TR[s.floors[0].ti],k=t.west?'w':t.id[0],f0=t.west?GR.west:()=>k==='t'?10.2:2.5,f1=t.west?b=>GR.west(b)+11.5:()=>s.n==='Sun Corner'?10:depth[k];const T=s.n==='Taverners Pavilion'?[120.5,143]:t.west?[216,264]:t.b;return`<polygon data-k="s${esc(s.n)}" points="${sec(T[0]+.4,T[1]-.4,f0,f1)}" fill="${s.col}"><title>${esc(s.n)}</title></polygon>`}).join('');
 map.innerHTML=`<polygon points="${sec(0,359.9,()=>0,()=>-200)}" fill="none"/><polygon points="${pts(Array.from({length:90},(_,i)=>at(i*4,R(i*4))))}" fill="#4a8a37"/><line x1="0" y1="-11" x2="0" y2="11" stroke="#d8c48f" stroke-width="3.6"/>`+D.ga.map((g,i)=>`<polygon data-k="g${i}" points="${pts(g.P)}" fill="${isGrass(g)?'#7fae5c':'#c99a4d'}"><title>${esc(g.name)}</title></polygon>`).join('')+st+`<g id="camMk"><circle r="4" fill="#12261b"/><line id="camLn" stroke="#12261b" stroke-width="2"/></g><circle id="selMk" r="4.5" fill="#e0182d" stroke="#fff" stroke-width="1.5" visibility="hidden"/>`}
map.addEventListener('click',e=>{const p=e.target.closest('[data-k]');if(!p)return;const k=p.dataset.k;if(k[0]==='g')selectGA(+k.slice(1),true);else{T.stand(k.slice(1));flyToStand(k.slice(1))}});

/* ---------- camera: every move eases along one curve, and the camera itself follows with a little weight ---------- */
let mode='orbit',fl=null,focus=null;const saved={p:V(0,0,0),t:V(0,0,0)},goal={p:V(0,0,0),q:new THREE.Quaternion(),k:14};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const tmpCam=new THREE.PerspectiveCamera(),lookQ=(pos,t)=>{tmpCam.position.copy(pos);tmpCam.lookAt(t);return tmpCam.quaternion};
const ease=x=>x*x*x*(x*(x*6-15)+10);
const look={yaw:0,pitch:0,ty:0,tp:0,fov:62,tf:62};
const bez=(out,a,b,c,d,t)=>{const u=1-t;return out.set(0,0,0).addScaledVector(a,u*u*u).addScaledVector(b,3*u*u*t).addScaledVector(c,3*u*t*t).addScaledVector(d,t*t*t)};
// from where we are, looking at one point, to a new place looking at another
function flyTo(pos,target,op={}){const p0=camera.position.clone(),d=p0.distanceTo(pos);
 let c1,c2;if(op.seat){const into=pos.clone().setY(0).normalize().multiplyScalar(-1);c2=pos.clone().addScaledVector(into,Math.min(34,d*.4)).add(V(0,Math.min(15,d*.16),0));c1=p0.clone().lerp(c2,.45).add(V(0,Math.min(26,d*.1),0))}
 else if(op.leave){const into=p0.clone().setY(0).normalize().multiplyScalar(-1);c1=p0.clone().addScaledVector(into,Math.min(30,d*.3)).add(V(0,Math.min(18,d*.14),0));c2=c1.clone().lerp(pos,.6)}
 else{const up=Math.min(45,d*.16);c1=p0.clone().lerp(pos,.33).add(V(0,up,0));c2=p0.clone().lerp(pos,.7).add(V(0,up*.7,0))}
 fl={p0,c1,c2,p1:pos.clone(),L1:target.clone(),f0:camera.fov,f1:op.fov||48,t:0,dur:0,done:op.done,orbit:op.orbit,map:op.map};
 // turn at an even pace: heading and tilt ease from start to finish, and a big turn gets more time
 const yp=q=>{const e=new THREE.Euler().setFromQuaternion(q,'YXZ');return[e.y,e.x]};const[y0,t0]=yp(camera.quaternion),[y1,t1]=yp(lookQ(pos,target)),dy=Math.atan2(Math.sin(y1-y0),Math.cos(y1-y0));
 Object.assign(fl,{y0,t0,dy,dt:t1-t0,dur:calm?.01:Math.max(op.dur||THREE.MathUtils.clamp(1.2+d*.0068,1.4,3.6),.9+Math.abs(dy)/DEG/72)});
 goal.p.copy(camera.position);goal.q.copy(camera.quaternion);goal.k=13;controls.enabled=false;controls.autoRotate=false;$('#rotBtn').classList.remove('on')}
const _p=V(0,0,0);
function follow(dt){const a=calm?1:1-Math.exp(-dt*goal.k);camera.position.lerp(goal.p,a);camera.quaternion.slerp(goal.q,a)}
function stepFlight(dt){fl.t+=dt;const x=Math.min(1,fl.t/fl.dur),e=ease(x),el=x*x*(3-2*x);bez(_p,fl.p0,fl.c1,fl.c2,fl.p1,e);goal.p.copy(_p);goal.q.setFromEuler(eul.set(fl.t0+fl.dt*el,fl.y0+fl.dy*el,0));camera.fov=fl.f0+(fl.f1-fl.f0)*e;camera.updateProjectionMatrix();follow(dt);
 if(x>=1&&(calm||fl.t>fl.dur+.35)){const f=fl;fl=null;if(f.orbit){controls.enableRotate=!f.map;controls.screenSpacePanning=true;controls.mouseButtons.LEFT=f.map?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;controls.touches.ONE=f.map?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;controls.minDistance=f.map?160:20;camera.position.copy(f.p1);camera.quaternion.copy(goal.q);controls.target.copy(f.L1);controls.enabled=true;controls.update()}if(f.done)f.done()}}
function orbitTo(pos,target,op={}){const leave=mode!=='orbit';mode='orbit';camera.near=.8;flyTo(pos,target,Object.assign({orbit:true,fov:48,leave},op))}
// lift away the roof of the stand being looked at, and any floor above
function setFocus(stand,level){closeMap();focus=stand?{stand,level:level==null?99:level}:null;faders.forEach(f=>f.want=f.test(focus)?1:0);T.floor(focus)}
function flyToStand(n,level){if(mode!=='orbit')leaveSeat(true);const s=standInfo.find(x=>x.n===n);if(!s)return;const f=s.floors.find(q=>q.level===level)||s.floors[Math.floor(s.floors.length/2)];setFocus(n,level);const r=R(f.b),p=at(f.b,r+f.d+5),c=at(f.b,Math.max(2,r-52)),t=V(p[0],f.h+f.rise*.4,p[1]);orbitTo(V(c[0],f.h+f.rise+(level==null?26:22),c[1]),t)}
function overview(){if(mode!=='orbit')leaveSeat(true);setFocus(null);orbitTo(V(...HOME),V(0,6,0))}
const HOME=mobile?[185,190,300]:[150,150,245];
function eyeOf(x,y,z,yaw){return V(x-Math.sin(yaw)*0.06,y+1.18,z-Math.cos(yaw)*0.06)}
function hidePerson(s,hide){const p=s&&s.p;if(!p||!p.c||p.slot<0)return;const m=hide?ZERO:p.m;for(const q of[p.c.b,p.c.h]){q.setMatrixAt(p.slot,m);q.instanceMatrix.needsUpdate=true}}
layoutCrowd();
const PITCH=V(0,.6,0),angles=eye=>{const d=PITCH.clone().sub(eye).normalize();return[Math.atan2(-d.x,-d.z),Math.asin(d.y)]};
function seatView(eye){picOff();const step=mode==='seat'&&camera.position.distanceTo(eye)<14;if(mode==='orbit'){saved.p.copy(camera.position);saved.t.copy(controls.target);saved.f=focus}
 let[y,p]=angles(eye);y=look.yaw+Math.atan2(Math.sin(y-look.yaw),Math.cos(y-look.yaw));look.ty=y;look.tp=p;look.tf=mobile?70:60;document.body.classList.add('seat');ui(true);controls.enabled=false;camera.near=.05;camera.updateProjectionMatrix();
 if(step){goal.p.copy(eye);goal.k=5.5;near.at(eye);offer();return}
 near.clear();                              // next seat or row: glide, don't fly
 mode='flying';look.yaw=y;look.pitch=p;look.fov=look.tf;flyTo(eye,PITCH,{seat:true,fov:look.fov,done:()=>{goal.p.copy(eye);goal.k=9;mode='seat';near.at(eye);arrive()}})}
/* ---------- finished pictures: once the camera has landed, fade to the picture for this block, if there is one ---------- */
let PICS={},picT=null;fetch('views/index.json').then(r=>r.ok?r.json():{}).then(d=>PICS=d).catch(()=>{});
const picKey=()=>gaSel>=0?'ga'+gaSel:selI>=0?B[S[selI].bi].block:null;
function offer(){const p=PICS[picKey()];if(!p){T.picture(null);return null}const d=gaSel>=0?0:Math.hypot(S[selI].x-S[p.seat].x,S[selI].z-S[p.seat].z);T.picture({kind:p.kind,on:post.pic.want>0,near:d<7,row:gaSel>=0?null:S[p.seat].row,num:gaSel>=0?null:S[p.seat].num});return{p,d}}
function showPic(){const p=PICS[picKey()];if(!p)return;const k=picKey();clearTimeout(picT);new THREE.TextureLoader().load('views/'+p.file,t=>{if(mode!=='seat'||picKey()!==k)return t.dispose();t.encoding=THREE.sRGBEncoding;t.anisotropy=aniso;post.setPic(t,p.yaw,p.pitch,p.hfov,t.image.width/t.image.height);look.ty=look.yaw+Math.atan2(Math.sin(p.yaw-look.yaw),Math.cos(p.yaw-look.yaw));look.tp=p.pitch;look.tf=mobile?66:60;post.pic.want=1;offer()},undefined,()=>{})}
function picOff(){clearTimeout(picT);post.pic.want=0}
function arrive(){const o=offer();if(o&&o.d<7)picT=setTimeout(showPic,350)}
function togglePic(){if(post.pic.want>0){picOff();offer()}else showPic()}
/* ---------- the floor map: straight down, roofs off, blocks in their stand's colour ---------- */
const MAPS={ground:q=>q.level===0&&q.kind!=='suite',suites:q=>q.level===0||(q.kind!=='open'&&!/^us[34]/.test(q.id)),upper:q=>q.level===0||q.kind==='open'||/^(us[01]|ms|cs|ts|wp)/.test(q.id)};
const inFloor=(q,f)=>f==='suites'?q.kind!=='open':q.kind==='open'&&(f==='ground')===(q.level===0);
const mapHome=()=>{const k=1+(mobile?.1:70/VH()),h=Math.max(122*k,122/(VW()/VH()))/Math.tan(10*DEG);return V(-7,h,9.5-(k-1)*150)};
const tags=[];B.forEach((b,bi)=>{const ss=S.filter(s=>s.bi===bi),t=TR[b.tier];if(!ss.length)return;const e=document.createElement('button');e.className='tag';e.textContent=b.block.replace(/^.*Suite /,'').replace(/^(L2|Level \d) Mega$/,'Mega').replace('Corner Hospitality','Corner').replace(/^Yoga.*|^Level 1$/,'Yoga');e.title=`${b.stand}, block ${b.block}`;e.onclick=()=>toBlock(bi);e.hidden=true;$('#labels').appendChild(e);tags.push({e,q:t,bi,p:V(ss.reduce((a,s)=>a+s.x,0)/ss.length,ss.reduce((a,s)=>a+s.y,0)/ss.length+1,ss.reduce((a,s)=>a+s.z,0)/ss.length)})});
D.ga.forEach((g,i)=>{const e=document.createElement('button');e.className='tag';e.textContent=g.name.replace('Western Grass Embankment','Grass bank').replace('Kent Park Taverners','Kent Park');e.onclick=()=>selectGA(i,true);e.hidden=true;$('#labels').appendChild(e);tags.push({e,ga:i,p:V(g.c[0],6,g.c[1])})});
function openMap(f){if(mode!=='orbit')leaveSeat(true);if(!mapFloor&&(selI>=0||gaSel>=0))deselect();const first=!mapFloor;mapFloor=f;focus={map:f};faders.forEach(q=>q.want=q.test(focus)?1:0);document.body.classList.add('map');T.floor(null);T.map(f);hidePeople(true);paintAll();if(first||fl)orbitTo(mapHome(),mapHome().setY(0).add(V(0,0,-2.5)),{fov:20,map:true,dur:2.6})}
function closeMap(){if(!mapFloor)return;mapFloor=null;document.body.classList.remove('map');T.map(null);hidePeople(false);paintAll();controls.enableRotate=true;controls.mouseButtons.LEFT=THREE.MOUSE.ROTATE;controls.touches.ONE=THREE.TOUCH.ROTATE;tags.forEach(q=>q.e.hidden=true)}
function hidePeople(h){for(const c of crowds)c.b.count=c.h.count=h?0:c.n}
// fly down to one block, a little above and in front of it
function toBlock(bi,seat){const b=B[bi],q=TR[b.tier],ss=seat!=null?[S[seat]]:S.filter(s=>s.bi===bi),n=ss.length,x=ss.reduce((a,s)=>a+s.x,0)/n,y=ss.reduce((a,s)=>a+s.y,0)/n,z=ss.reduce((a,s)=>a+s.z,0)/n,r=Math.hypot(x,z),back=Math.max(8,r-46)/r;setFocus(b.stand,q.level);orbitTo(V(x*back,y+24,z*back),V(x,y,z))}
function cleanView(on){document.body.classList.toggle('clean',on)}
function leaveSeat(quiet){cleanView(false);picOff();near.clear();if(hiddenSeat){hidePerson(hiddenSeat,false);hiddenSeat=null}document.body.classList.remove('seat');ui(false);
 if(!quiet){if(selI>=0)toBlock(S[selI].bi,selI);else{setFocus(saved.f?.stand,saved.f?.level);orbitTo(saved.p.clone(),saved.t.clone())}}else{mode='orbit';camera.near=.8}marker.visible=selI>=0}
function ui(seat){$('#seatnav').classList.toggle('hide',!seat||gaSel>=0);$('#hint').textContent=seat?'Drag to look around · scroll to zoom · arrow keys change seat · H hides panels':'Drag to turn · scroll to zoom · click any seat';$('#viewBtn').textContent=seat?(gaSel>=0?'Back to stadium':'Change seat'):(gaSel>=0?'See the view':'Sit here')}
function enterSeat(i){const s=S[i];if(hiddenSeat)hidePerson(hiddenSeat,false);hidePerson(s,true);hiddenSeat=s;marker.visible=false;seatView(eyeOf(s.x,s.y,s.z,s.yaw));setFocus(B[s.bi].stand,TR[s.g].level)}
/* ---------- input ---------- */
const el=renderer.domElement;let drag=null,pinch0=0,lastMove=null,lastPick=0;const ptrs=new Map();
el.addEventListener('pointerdown',e=>{ptrs.set(e.pointerId,e);if(mode==='orbit'&&fl)return;drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY};if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch0=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}controls.autoRotate=false;$('#rotBtn').classList.remove('on')});
el.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')lastMove=e;if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,e);if(mode!=='seat'||!drag)return;
 if(ptrs.size===2){const[a,b]=[...ptrs.values()];const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(pinch0&&d){look.tf=THREE.MathUtils.clamp(look.tf*pinch0/d,16,80);pinch0=d}return}
 const k=0.0042*(look.fov/60);look.ty+=(e.clientX-drag.x)*k;look.tp=THREE.MathUtils.clamp(look.tp+(e.clientY-drag.y)*k,-1.25,0.95);drag.x=e.clientX;drag.y=e.clientY});
el.addEventListener('pointerup',e=>{const was=ptrs.has(e.pointerId);ptrs.delete(e.pointerId);if(ptrs.size<2)pinch0=0;if(was&&drag&&!ptrs.size&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<6&&!fl)clickAt(e);if(!ptrs.size)drag=null});
el.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);drag=null});
el.addEventListener('wheel',e=>{if(mode!=='seat')return;e.preventDefault();look.tf=THREE.MathUtils.clamp(look.tf*(1+e.deltaY*0.0012),16,80)},{passive:false});
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();
function rayAt(e){const r=el.getBoundingClientRect();mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mv,camera)}

// nearest seat along the pointer's ray, skipping floors that are lifted away. Cheap enough to run on every mouse move
function hitSeat(e){rayAt(e);const O=ray.ray.origin,Q=ray.ray.direction;let best=null,bt=1e9;
 for(let g=0;g<sets.length;g++){if(faders[g].v<.5)continue;for(const s of sets[g].list){const x=s.x-O.x,y=s.y+.6-O.y,z=s.z-O.z,t=x*Q.x+y*Q.y+z*Q.z;if(t<.8||t>=bt)continue;const a=x-Q.x*t,b=y-Q.y*t,c=z-Q.z*t,m=.09+t*t*1.2e-6;if(a*a+b*b+c*c<m){best=s;bt=t}}}
 if(!best)return null;const h=ray.intersectObjects(solids(),false)[0];return h&&h.distance<bt-1.6?null:{i:best.i,d:bt}}
let solidList=null;const solids=()=>{solidList=solidList||[...GR.groups].filter(([id])=>/^(t\d|ga|shell|r:)/.test(id)).flatMap(([,g])=>g.o.children).filter(m=>m.geometry.boundingSphere||m.geometry.computeBoundingSphere()||1);return solidList.filter(m=>m.visible&&m.material.opacity>.5&&!m.material.name)};
const gaHits=()=>D.ga.flatMap((g,i)=>GR.groups.get('ga'+i).o.children.map(m=>{m.userData.ga=i;return m}));
let lastHit=null;
function clickAt(e){const h=hitSeat(e);if(mapFloor&&h&&inFloor(TR[S[h.i].g],mapFloor))return toBlock(S[h.i].bi);if(mapFloor){const g=ray.intersectObjects(gaHits(),false)[0];if(g){lastHit=[g.point.x,g.point.z];selectGA(g.object.userData.ga,true)}return}if(h)return select(h.i,true);if(mode!=='orbit')return;const g=ray.intersectObjects(gaHits(),false)[0];if(g){lastHit=[g.point.x,g.point.z];selectGA(g.object.userData.ga)}}

/* ---------- cards ---------- */
// does a sightscreen cross the line from this seat to either crease or the middle of the pitch?
function screenHides(s){const u=-s.z,v=s.x,e=s.y+1.18,U=u>0?SCREEN.n:-SCREEN.s;if(Math.abs(u)<=Math.abs(U))return false;
 return[-10,0,10].some(t=>{const k=(u-U)/(u-t);return Math.abs(v*(1-k))<SCREEN.w/2+.3&&e+(.4-e)*k<SCREEN.h+.3})}
const angleOff=s=>{const L=Math.hypot(s.x,s.z);return Math.acos(Math.min(1,Math.abs((s.x*PU.x+s.z*PU.y)/L)))/DEG};
S.forEach(s=>{s.ang=angleOff(s);s.dist=Math.hypot(s.x,s.z);{const b=bearing(s.x,s.z);s.rope=s.dist-R(b)+4.2}s.eye=s.y+1.18;s.screen=screenHides(s)});
function select(i,fromClick){const prev=selI;selI=i;gaSel=-1;paint(prev);paint(i);const s=S[i];
 T.seat(i);
 const mk=$('#selMk');mk.setAttribute('cx',s.x);mk.setAttribute('cy',s.z);mk.setAttribute('visibility','visible');
 marker.position.set(s.x,s.y+1.4,s.z);marker.visible=mode==='orbit';
 if(mode!=='orbit')enterSeat(i);
 else if(fromClick&&(mapFloor||camera.position.distanceTo(V(s.x,s.y,s.z))>110||1)&&(setFocus(B[s.bi].stand,TR[s.g].level),camera.position.distanceTo(V(s.x,s.y,s.z))>110)){const t=V(s.x,s.y,s.z),dir=t.clone().setY(0).normalize();orbitTo(t.clone().sub(dir.multiplyScalar(48)).setY(s.y+24),t)}
 ui(mode!=='orbit')}
function selectGA(gi,fly){const g=D.ga[gi];const p=selI;selI=-1;paint(p);gaSel=gi;marker.visible=false;$('#selMk').setAttribute('visibility','hidden');
 if(fly)lastHit=null;const q=lastHit||g.c,c=V(q[0],g.hf(...q),q[1]);if(mode==='orbit')setFocus(g.name,0);T.area(gi,{ang:angleOff(c),dist:Math.hypot(c.x,c.z),grass:isGrass(g)});
 if(mode!=='orbit')gaView();else if(fly)orbitTo(c.clone().multiplyScalar(.18).setY(34),c);
 ui(mode!=='orbit')}
function gaView(){const g=D.ga[gaSel],q=lastHit||g.c;if(hiddenSeat){hidePerson(hiddenSeat,false);hiddenSeat=null}seatView(V(q[0],g.hf(...q)+(isGrass(g)?0.9:1.18),q[1]))}
$('#viewBtn').onclick=()=>{if(mode!=='orbit')return leaveSeat();if(gaSel>=0)gaView();else if(selI>=0)enterSeat(selI)};
$('#exitBtn').onclick=()=>leaveSeat();$('#hideBtn').onclick=()=>cleanView(true);$('#showUi').onclick=()=>cleanView(false);
function deselect(){$('#card').classList.add('hide');const p=selI;selI=-1;gaSel=-1;paint(p);marker.visible=false;$('#selMk').setAttribute('visibility','hidden');if(mode!=='orbit')leaveSeat()}
$('#closeCard').onclick=deselect;
function step(dr,ds){if(selI<0)return;const s=S[selI];const rows=blockRows.get(s.bi);const ri=rows.indexOf(s.ri)+dr;if(ri<0||ri>=rows.length)return;const R=rowSeats.get(rows[ri]);let j;
 if(dr===0){const k=R.indexOf(selI)+ds;if(k<0||k>=R.length)return;j=R[k]}else{const d=b=>Math.hypot(S[b].x-s.x,S[b].z-s.z);j=R.reduce((a,b)=>d(b)<d(a)?b:a)}
 select(j)}
$('#pSeat').onclick=()=>step(0,-1);$('#nSeat').onclick=()=>step(0,1);$('#rUp').onclick=()=>step(1,0);$('#rDown').onclick=()=>step(-1,0);
addEventListener('keydown',e=>{if(mode!=='seat'||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[1,0],ArrowDown:[-1,0]}[e.key];if(k&&gaSel<0){e.preventDefault();step(...k)}if(e.key==='h'||e.key==='H')cleanView(!document.body.classList.contains('clean'));else if(e.key==='Escape'){if(document.body.classList.contains('clean'))cleanView(false);else leaveSeat()}});
/* ---------- toolbar ---------- */
$('#rotBtn').onclick=()=>{if(mode!=='orbit'||fl)return;setFocus(null);controls.autoRotate=!controls.autoRotate;$('#rotBtn').classList.toggle('on',controls.autoRotate)};
$('#availBtn').onclick=()=>{showAvail=!showAvail;$('#availBtn').classList.toggle('on',showAvail);paintAll()};
$('#nightBtn').onclick=()=>(document.body.style.cursor='progress',setTimeout(()=>{setTime(!night);document.body.style.cursor=''},20));
$('#resetBtn').onclick=()=>{if(selI>=0||gaSel>=0)deselect();overview()};
new ResizeObserver(()=>{camera.aspect=VW()/VH();camera.updateProjectionMatrix();renderer.setSize(VW(),VH());if(mapFloor&&!fl&&mode==='orbit'){camera.position.copy(mapHome())}draw()}).observe(app);

/* ---------- loop ---------- */
const v=new THREE.Vector3(),camMk=$('#camMk'),camLn=$('#camLn');let lblOp=0,last=performance.now();const eul=new THREE.Euler(0,0,0,'YXZ');
let pfT=0,pfN=0,pfSlow=0;
function perf(ms){if(document.hidden||ms>250||fl)return;pfT+=ms;pfN++;if(pfT<1500)return;const avg=pfT/pfN;pfT=pfN=0;if(avg>24&&pr>minPr){if(++pfSlow>=2){pr=Math.max(minPr,pr-0.25);renderer.setPixelRatio(pr);pfSlow=0}}else if(avg>30&&post.bloom){if(++pfSlow>=2){post.bloom=false;pfSlow=0}}else pfSlow=0}
function loop(now){requestAnimationFrame(loop);perf(now-last);const dt=Math.min(1/30,Math.max(0,(now-last)/1000));last=now;   // a slow frame slows the move down instead of making it jump
 if(mode==='orbit'){const nr=THREE.MathUtils.clamp(camera.position.y*.05,.8,40);if(Math.abs(nr-camera.near)>.05*nr){camera.near=nr;camera.updateProjectionMatrix()}}
 if(fl)stepFlight(dt);
 else if(mode==='seat'){const a=1-Math.exp(-dt*9);look.yaw+=(look.ty-look.yaw)*a;look.pitch+=(look.tp-look.pitch)*a;look.fov+=(look.tf-look.fov)*a;camera.position.lerp(goal.p,calm?1:1-Math.exp(-dt*goal.k));camera.quaternion.setFromEuler(eul.set(look.pitch,look.yaw,0));camera.fov=look.fov;camera.updateProjectionMatrix()}
 else if(controls.enabled)controls.update();
 for(const f of faders)if(f.v!==f.want){const n=f.v+(f.want-f.v)*(1-Math.exp(-dt*7));setFade(f,calm||Math.abs(n-f.want)<.012?f.want:n)}
 if(lastMove&&now-lastPick>50&&mode==='orbit'&&!fl&&!drag){lastPick=now;const h=hitSeat(lastMove);lastMove=null;const i=h&&!mapFloor?h.i:-1;if(mapFloor){const b=h&&inFloor(TR[S[h.i].g],mapFloor)?S[h.i].bi:-1;if(b!==hotB){const o=hotB;hotB=b;S.forEach(s=>{if(s.bi===o||s.bi===b)paint(s.i)});el.style.cursor=b>=0?'pointer':'';T.hover(b)}}else if(i!==hoverI){const p=hoverI;hoverI=i;paint(p);paint(i);el.style.cursor=i>=0?'pointer':''}}
 adTex.offset.x=(now*0.000015)%1;
 if(marker.visible&&selI>=0){marker.position.y=S[selI].y+1.4+Math.sin(now*0.004)*0.2;marker.scale.setScalar(THREE.MathUtils.clamp(camera.position.distanceTo(marker.position)/70,0.5,3));marker.getObjectByName('ring').scale.setScalar(1+((now*0.0015)%1)*1.5)}
 lblOp+=((mode==='orbit'&&!fl&&!focus?1:0)-lblOp)*(1-Math.exp(-dt*6));
 {const a=1-Math.exp(-dt*5);post.pic.mix+=(post.pic.want-post.pic.mix)*a;if(Math.abs(post.pic.want-post.pic.mix)<.004)post.pic.mix=post.pic.want;const u=post.fin.uniforms;u.vig.value+=((mapFloor?.95:night?.42:.25)-u.vig.value)*a;hemi.intensity+=((mapFloor?hemiBase+.5:hemiBase)-hemi.intensity)*a;for(const g of glows)g.visible=night&&!mapFloor;
  if(post.pic.want>0&&mode==='seat'){const hv=Math.atan(Math.tan(look.fov*DEG/2)*camera.aspect),my=Math.max(0,post.pic.hfov*DEG/2-hv-.01),mp=Math.max(0,post.pic.vfov*DEG/2-look.fov*DEG/2-.01);look.ty=THREE.MathUtils.clamp(look.ty,post.pic.yaw-my,post.pic.yaw+my);look.tp=THREE.MathUtils.clamp(look.tp,post.pic.pitch-mp,post.pic.pitch+mp)}}
 if(mapFloor){const used=[];for(const q of tags){const on=q.ga!=null?mapFloor==='ground':inFloor(q.q,mapFloor);v.copy(q.p).project(camera);const x=(v.x*.5+.5)*VW(),y=(-v.y*.5+.5)*VH(),w=q.e.textContent.length*7+3;const ok=on&&(!fl||fl.t>fl.dur*.8)&&x>0&&y>0&&x<VW()&&y<VH()&&!used.some(u=>Math.abs(u[0]-x)<(u[2]+w)/2&&Math.abs(u[1]-y)<20);q.e.hidden=!ok;if(ok){used.push([x,y,w]);q.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`}}}
 for(const l of labels){v.copy(l.p).project(camera);const vis=lblOp>0.02&&v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;l.el.style.opacity=vis?lblOp.toFixed(2):0;if(vis)l.el.style.transform=`translate(${((v.x*.5+.5)*VW()).toFixed(1)}px,${((-v.y*.5+.5)*VH()).toFixed(1)}px) translate(-50%,-50%)`}
 camMk.setAttribute('transform',`translate(${THREE.MathUtils.clamp(camera.position.x,-112,96).toFixed(1)} ${THREE.MathUtils.clamp(camera.position.z,-98,116).toFixed(1)})`);
 camera.getWorldDirection(v);v.setY(0).normalize().multiplyScalar(16);camLn.setAttribute('x2',v.x.toFixed(1));camLn.setAttribute('y2',v.z.toFixed(1));
 draw()}
/* ---------- hand over to the shop ---------- */
// st per seat: 0 open, 1 sold, 2 held back, 3 bought by this visitor
function setStock(st){for(let i=0;i<S.length;i++)S[i].st=st[i];paintAll();layoutCrowd()}
function setMatch(ev){drawScore(ev);kits.forEach(([m,bat])=>m.color.set(bat?ev.kit:'#f4c518'));sunAt=new Date(ev.start);if(!night)setTime(false)}
function setBasket(ids){const old=[...basket];basket.clear();ids.forEach(i=>basket.add(i));old.concat(ids).forEach(paint)}
const T=window.Tickets;$('#mapBtn').onclick=()=>openMap('ground');$('#rings').onclick=e=>{const b=e.target.closest('button');if(b)openMap(b.dataset.f)};
const api={renderer,openMap,togglePic,toBlock,picOff,PICS:()=>PICS,get map(){return mapFloor},near,post,scene,camera,controls,S,B,D,TR,GR,STANDS:standInfo,key,rowSeats,isGrass,select,selectGA,deselect,enterSeat,leaveSeat,setTime,setStock,setMatch,setBasket,flyToStand,overview,faders,setFade,get sel(){return selI},get ga(){return gaSel},get mode(){return mode},get fl(){return fl},get focus(){return focus}};
setTime(true);
msg('Warming up',0.94);
// compile the see-through versions now, so the first floor change does not stutter
faders.forEach(f=>setFade(f,.5));renderer.compile(scene,camera);faders.forEach(f=>setFade(f,1));renderer.compile(scene,camera);
T.ready(api);window.__stadium=api;
msg('Ready',1);requestAnimationFrame(loop);
setTimeout(()=>{$('#load').style.opacity=0;setTimeout(()=>$('#load').style.display='none',900);if(selI<0&&gaSel<0)orbitTo(V(...HOME),V(0,6,0),{dur:3.2,done:()=>{controls.autoRotate=true;$('#rotBtn').classList.add('on')}})},120);
}
}
