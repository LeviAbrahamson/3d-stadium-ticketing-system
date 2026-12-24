// Final picture: draws the scene in high range, adds glow around bright lights, then film-like tone, vignette and grain.
// It can also cross-fade to a finished picture of the view (see views/).
window.makePost=(renderer,scene,camera,mobile)=>{
const HF=THREE.HalfFloatType,mk=(s)=>new THREE.WebGLRenderTarget(4,4,{type:HF,samples:s||0,depthBuffer:!!s,stencilBuffer:!!s,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const main=mk(mobile?2:4),N=mobile?4:5,down=[],up=[];for(let i=0;i<N;i++){down.push(mk());if(i<N-1)up.push(mk())}
const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),qs=new THREE.Scene();quad.frustumCulled=false;qs.add(quad);
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',mat=(u,f,tone=false)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:f,depthTest:false,depthWrite:false,toneMapped:tone});
const dn=mat({t:{value:null},px:{value:new THREE.Vector2()},first:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float first;varying vec2 vUv;
 vec3 g(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,2.2,l);}return c;}
 void main(){vec3 c=g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.));gl_FragColor=vec4(c/8.,1.);}`);
const upm=mat({t:{value:null},b:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t,b;uniform vec2 px;varying vec2 vUv;
 void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(float(x),float(y))*px).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.,1.);}`);
const fin=mat({t:{value:null},b:{value:null},bloom:{value:.3},vig:{value:.35},time:{value:0},grain:{value:.022},cool:{value:0}},`uniform sampler2D t,b;uniform float bloom,vig,time,grain,cool;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453);}
 void main(){vec3 c=texture2D(t,vUv).rgb+texture2D(b,vUv).rgb*bloom;float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(c,c*mix(vec3(.82,.95,1.22),vec3(1.05,1.,.95),smoothstep(0.,.55,l)),cool);                       // cool shadows, warm lights
  vec2 d=vUv-.5;c*=1.-vig*smoothstep(.12,.62,dot(d,d)*1.55);gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  gl_FragColor.rgb+=(h(vUv*vec2(913.,717.))-.5)*grain;}`,true);
/* finished pictures: a flat picture in front of the eye. Turning the head re-projects it exactly */
const pScene=new THREE.Scene(),pCam=new THREE.PerspectiveCamera(60,1,.1,100),pMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,toneMapped:false,depthTest:false}),pMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),pMat),pRig=new THREE.Group();pRig.add(pMesh);pScene.add(pRig);
const pic={on:false,mix:0,want:0,hfov:110,vfov:77.5,yaw:0,pitch:0};
const size=new THREE.Vector2();let W=0,H=0,bloomOn=true;
function resize(){renderer.getDrawingBufferSize(size);if(size.x===W&&size.y===H)return;W=size.x;H=size.y;main.setSize(W,H);let w=W,h=H;for(let i=0;i<N;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);down[i].setSize(w,h);if(i<N-1)up[i].setSize(w,h)}}
const pass=(m,to)=>{quad.material=m;renderer.setRenderTarget(to);renderer.render(qs,cam)};
function draw(){resize();if(pic.mix<.999){renderer.setRenderTarget(main);renderer.render(scene,camera);const auto=renderer.shadowMap.needsUpdate;
  if(bloomOn){let src=main;for(let i=0;i<N;i++){dn.uniforms.t.value=src.texture;dn.uniforms.px.value.set(1/src.width,1/src.height);dn.uniforms.first.value=i?0:1;pass(dn,down[i]);src=down[i]}
   let s=down[N-1];for(let i=N-2;i>=0;i--){upm.uniforms.t.value=s.texture;upm.uniforms.b.value=down[i].texture;upm.uniforms.px.value.set(1/s.width,1/s.height);pass(upm,up[i]);s=up[i]}fin.uniforms.b.value=s.texture}
  fin.uniforms.t.value=main.texture;fin.uniforms.time.value=(performance.now()*.001)%10;pass(fin,null)}
 if(pic.mix>.001){renderer.setRenderTarget(null);pCam.fov=camera.fov;pCam.aspect=camera.aspect;pCam.updateProjectionMatrix();pCam.quaternion.copy(camera.quaternion);pMat.opacity=pic.mix;const a=renderer.autoClear;renderer.autoClear=pic.mix>=.999;renderer.render(pScene,pCam);renderer.autoClear=a}}
function setPic(tex,yaw,pitch,hfov,aspect){pMat.map=tex;pMat.needsUpdate=true;const w=2*Math.tan(hfov*Math.PI/360);pMesh.scale.set(w,w/aspect,1);pMesh.position.set(0,0,-1);pRig.rotation.set(pitch,yaw,0,'YXZ');Object.assign(pic,{yaw,pitch,hfov,vfov:2*Math.atan(w/aspect/2)*180/Math.PI})}
return{draw,fin,pic,setPic,get bloom(){return bloomOn},set bloom(v){bloomOn=v;if(!v)fin.uniforms.bloom.value=0}}};
