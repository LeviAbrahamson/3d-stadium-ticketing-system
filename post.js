// Final picture: draws the scene in high range, adds glow around bright lights, then film-like tone, vignette and grain.
// It can also cross-fade to a finished picture of the view (see views/).
window.makePost=(renderer,scene,camera,mobile,lite)=>{
const HF=THREE.HalfFloatType,mk=(s)=>new THREE.WebGLRenderTarget(4,4,{type:HF,samples:s||0,depthBuffer:!!s,stencilBuffer:!!s,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const main=mk(mobile?2:4);if(lite)main.samples=0;main.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedInt248Type);main.depthTexture.format=THREE.DepthStencilFormat;
const aoA=mk(),aoB=mk(),bl=[mk(),mk(),mk()],blU=[mk(),mk()];const N=mobile||lite?4:5,down=[],up=[];for(let i=0;i<N;i++){down.push(mk());if(i<N-1)up.push(mk())}
const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),qs=new THREE.Scene();quad.frustumCulled=false;qs.add(quad);
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',mat=(u,f,tone=false)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:f,depthTest:false,depthWrite:false,toneMapped:tone,defines:lite?{LITE:1}:{}});
const dn=mat({t:{value:null},px:{value:new THREE.Vector2()},first:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float first;varying vec2 vUv;
 vec3 g(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,2.2,l);}return c;}
 void main(){vec3 c=g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.));gl_FragColor=vec4(c/8.,1.);}`);
const upm=mat({t:{value:null},b:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t,b;uniform vec2 px;varying vec2 vUv;
 void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(float(x),float(y))*px).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.,1.);}`);
// contact shadows: how much of the space around each point is filled
const cu={near:{value:1},far:{value:9000},th:{value:new THREE.Vector2(1,1)},px:{value:new THREE.Vector2()}},VZ='uniform float near,far;uniform vec2 th,px;float vz(float d){return near*far/((far-near)*d-far);}';
const ao=mat({d:{value:main.depthTexture},...cu},VZ+`uniform sampler2D d;varying vec2 vUv;vec3 P(vec2 u){float z=vz(texture2D(d,u).r);return vec3((u*2.-1.)*th*-z,z);}
 void main(){vec3 p=P(vUv);if(-p.z>260.){gl_FragColor=vec4(1.);return;}
  vec3 l=p-P(vUv-vec2(px.x,0.)),r=P(vUv+vec2(px.x,0.))-p,b=p-P(vUv-vec2(0.,px.y)),t=P(vUv+vec2(0.,px.y))-p;vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
  float R=mix(.9,2.6,smoothstep(8.,90.,-p.z)),rad=min(R/(-p.z*th.y)*.5,.11),a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,s=0.;
  for(int i=0;i<12;i++){float f=(float(i)+.5)/12.;float q=a+float(i)*2.4;vec2 o=vec2(cos(q)*th.y/th.x,sin(q))*rad*f;vec3 v=P(vUv+o)-p;float vv=dot(v,v),vn=dot(v,n)-.012*-p.z*.06-.015;s+=max(0.,1.-vv/(R*R))*max(0.,vn)/(sqrt(vv)+.02);}
  gl_FragColor=vec4(mix(clamp(1.-s/12.*2.1,0.,1.),1.,smoothstep(170.,260.,-p.z)),0.,0.,1.);}`);
const aob=mat({t:{value:null},d:{value:main.depthTexture},...cu},VZ+`uniform sampler2D t,d;varying vec2 vUv;void main(){float z=vz(texture2D(d,vUv).r),s=0.,w=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 u=vUv+(vec2(float(x),float(y))+.5)*px;float k=exp(-abs(vz(texture2D(d,u).r)-z)/(.12+.02*-z));s+=texture2D(t,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/max(w,.001)),1.);}`);
const blur=mat({t:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t;uniform vec2 px;varying vec2 vUv;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(float(x),float(y))*px).rgb*w;}gl_FragColor=vec4(c/16.,1.);}`);
const isle={iK:{value:0},iC:{value:new THREE.Color(.004,.008,.007)},iM:{value:new THREE.Matrix4()}};
const fin=mat({...isle,ao:{value:null},aoK:{value:0},d:{value:main.depthTexture},bk:{value:null},dof:{value:0},...cu,t:{value:null},b:{value:null},bloom:{value:.3},vig:{value:.35},time:{value:0},grain:{value:.022},cool:{value:0}},VZ+`uniform sampler2D t,b,ao,d,bk;uniform float bloom,vig,time,grain,cool,aoK,dof,iK;uniform vec3 iC;uniform mat4 iM;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453);}
#ifdef LITE
 float lu(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(l+.35);}
 vec3 smoothEdge(vec2 p){vec3 c=texture2D(t,p).rgb;float a=lu(texture2D(t,p+vec2(-1.,-1.)*px).rgb),b_=lu(texture2D(t,p+vec2(1.,-1.)*px).rgb),e=lu(texture2D(t,p+vec2(-1.,1.)*px).rgb),f=lu(texture2D(t,p+vec2(1.,1.)*px).rgb),m=lu(c),lo=min(m,min(min(a,b_),min(e,f))),hi=max(m,max(max(a,b_),max(e,f)));if(hi-lo<max(.03,hi*.1))return c;
  vec2 d=vec2(-((a+b_)-(e+f)),(a+e)-(b_+f));float r=max((a+b_+e+f)*.03,.008);d=clamp(d/(min(abs(d.x),abs(d.y))+r),-6.,6.)*px;
  vec3 A=.5*(texture2D(t,p-d/6.).rgb+texture2D(t,p+d/6.).rgb),B=A*.5+.25*(texture2D(t,p-d*.5).rgb+texture2D(t,p+d*.5).rgb);float q=lu(B);return q<lo||q>hi?A:B;}
#endif
 void main(){
#ifdef LITE
  vec3 c=min(smoothEdge(vUv),vec3(40.));
#else
  vec3 c=texture2D(t,vUv).rgb;
#endif
  if(aoK>.01)c*=mix(1.,texture2D(ao,vUv).r,aoK);
  if(dof>.01){float z=-vz(texture2D(d,vUv).r),m=z;for(int i=0;i<8;i++){float a=float(i)*.785;m=min(m,-vz(texture2D(d,vUv+vec2(cos(a),sin(a))*px*13.).r));}float k=max(smoothstep(2.3,.75,z),smoothstep(1.9,.6,m)*.75)*dof;c=mix(c,texture2D(bk,vUv).rgb,k);}
  if(iK>.004){vec4 w=iM*vec4(vec3(vUv,texture2D(d,vUv).r)*2.-1.,1.);w/=w.w;float r=length(w.xz-vec2(-4.,8.));c=mix(c,iC,smoothstep(138.,235.,r)*iK);}
  c+=texture2D(b,vUv).rgb*bloom;float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(c,c*mix(vec3(.82,.95,1.22),vec3(1.05,1.,.95),smoothstep(0.,.55,l)),cool);                       // cool shadows, warm lights
  vec2 d=vUv-.5;c*=1.-vig*smoothstep(.12,.62,dot(d,d)*1.55);gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  gl_FragColor.rgb+=(h(vUv*vec2(913.,717.))-.5)*grain;}`,true);
/* finished pictures: a flat picture in front of the eye. Turning the head re-projects it exactly */
const pScene=new THREE.Scene(),pCam=new THREE.PerspectiveCamera(60,1,.1,100),pMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,toneMapped:false,depthTest:false}),pMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),pMat),pRig=new THREE.Group();pRig.add(pMesh);pScene.add(pRig);
const pic={on:false,mix:0,want:0,hfov:110,vfov:77.5,yaw:0,pitch:0};
const size=new THREE.Vector2();let W=0,H=0,bloomOn=true,level=lite?0:mobile?1:2,tris=0,calls=0,dof=0;     // level 2: everything, 1: no contact shadows, 0: plain
function resize(){renderer.getDrawingBufferSize(size);if(size.x===W&&size.y===H)return;W=size.x;H=size.y;main.setSize(W,H);let w=W,h=H;for(let i=0;i<N;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);down[i].setSize(w,h);if(i<N-1)up[i].setSize(w,h)}aoA.setSize(W>>1,H>>1);aoB.setSize(W>>1,H>>1);bl.forEach((r,i)=>r.setSize(Math.max(2,W>>(i+1)),Math.max(2,H>>(i+1))));blU.forEach((r,i)=>r.setSize(Math.max(2,W>>(i+1)),Math.max(2,H>>(i+1))))}
const pass=(m,to)=>{quad.material=m;renderer.setRenderTarget(to);renderer.render(qs,cam)};
let view=null;          // another room to draw instead of the stadium: {scene,camera}
function draw(){const main_=[scene,camera];if(view){scene=view.scene;camera=view.camera}try{paint_()}finally{[scene,camera]=main_}}
function paint_(){resize();if(pic.mix<.999||view){renderer.setRenderTarget(main);renderer.render(scene,camera);tris=renderer.info.render.triangles;calls=renderer.info.render.calls;cu.near.value=camera.near;cu.far.value=camera.far;const T=Math.tan(camera.fov*Math.PI/360);cu.th.value.set(T*camera.aspect,T);
  fin.uniforms.aoK.value=level>1?1:0;if(level>1){cu.px.value.set(2/W,2/H);pass(ao,aoA);aob.uniforms.t.value=aoA.texture;pass(aob,aoB);fin.uniforms.ao.value=aoB.texture}
  fin.uniforms.dof.value=level>0?dof:0;if(level>0&&dof>.01){let s=main;dn.uniforms.first.value=0;for(const r of bl){dn.uniforms.t.value=s.texture;dn.uniforms.px.value.set(1/s.width,1/s.height);pass(dn,r);s=r}for(let i=1;i>=0;i--){blur.uniforms.t.value=s.texture;blur.uniforms.px.value.set(1.3/s.width,1.3/s.height);pass(blur,blU[i]);s=blU[i]}fin.uniforms.bk.value=s.texture}cu.px.value.set(1/W,1/H);
  if(bloomOn){let src=main;for(let i=0;i<N;i++){dn.uniforms.t.value=src.texture;dn.uniforms.px.value.set(1/src.width,1/src.height);dn.uniforms.first.value=i?0:1;pass(dn,down[i]);src=down[i]}
   let s=down[N-1];for(let i=N-2;i>=0;i--){upm.uniforms.t.value=s.texture;upm.uniforms.b.value=down[i].texture;upm.uniforms.px.value.set(1/s.width,1/s.height);pass(upm,up[i]);s=up[i]}fin.uniforms.b.value=s.texture}
  isle.iM.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);fin.uniforms.t.value=main.texture;fin.uniforms.time.value=(performance.now()*.001)%10;pass(fin,null)}
 if(pic.mix>.001&&!view){renderer.setRenderTarget(null);pCam.fov=camera.fov;pCam.aspect=camera.aspect;pCam.updateProjectionMatrix();pCam.quaternion.copy(camera.quaternion);pMat.opacity=pic.mix;const a=renderer.autoClear;renderer.autoClear=pic.mix>=.999;renderer.render(pScene,pCam);renderer.autoClear=a}}
function setPic(tex,yaw,pitch,hfov,aspect){pMat.map=tex;pMat.needsUpdate=true;const w=2*Math.tan(hfov*Math.PI/360);pMesh.scale.set(w,w/aspect,1);pMesh.position.set(0,0,-1);pRig.rotation.set(pitch,yaw,0,'YXZ');Object.assign(pic,{yaw,pitch,hfov,vfov:2*Math.atan(w/aspect/2)*180/Math.PI})}
return{get view(){return view},set view(v){view=v},isle,get tris(){return tris},get calls(){return calls},get msaa(){return main.samples},set msaa(v){main.samples=v;main.dispose()},get level(){return level},set level(v){level=v;if(v<1){bloomOn=false;fin.uniforms.bloom.value=0}},get dof(){return dof},set dof(v){dof=v},draw,fin,pic,setPic,get bloom(){return bloomOn},set bloom(v){bloomOn=v;if(!v)fin.uniforms.bloom.value=0}}};
