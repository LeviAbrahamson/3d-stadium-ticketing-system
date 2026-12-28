(async()=>{const L=require('/home/claude/t/lib');const fs=require('fs');let x=await L.start({vp:{width:800,height:600}});let p=x.p;await x.go();await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const s=__stadium,out=[],M=s.GR.M,b64=a=>{let q='',u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<u.length;i+=32768)q+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(q)};
for(const[id,g]of s.GR.groups)g.o.children.forEach(m=>{const k=Object.keys(M).find(k=>M[k].color===m.material.color)||'x';out.push({id,k,p:b64(m.geometry.attributes.position.array),u:b64(m.geometry.attributes.uv.array)})});
return{g:out,seats:s.S.map(q=>[q.x,q.y,q.z,q.yaw,q.st,q.g]),R:Array.from({length:361},(_,i)=>s.GR.R(i)),tr:s.TR}});
fs.writeFileSync('/home/claude/film/bowl.json',JSON.stringify(r));console.log(r.g.length,r.seats.length);await x.end()})().catch(e=>{console.log(e);process.exit(1)})
