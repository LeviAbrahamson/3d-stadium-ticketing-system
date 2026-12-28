// The shop: matches, seat finder, basket, checkout and tickets. stadium.js calls Tickets.ready() once the 3D stadium is up.
window.Tickets=(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=n=>'R'+n.toLocaleString('en-ZA').replace(/\u00a0/g,' '),plural=(n,w)=>n+' '+w+(n===1?'':'s');
const TZ={timeZone:'Africa/Johannesburg'},MAX=10,HOLD=10*60e3;
const when=e=>{const d=new Date(e.start);return d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',...TZ})+', '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',...TZ})};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('sightline-'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('sightline-'+k,JSON.stringify(v))}catch(e){}}};

let A=null,EV=[],ev=null,base=null,view='vMatches',qty=2,gq=1,unhook=null;
const live={};                                   // match id -> {st,ga} from a real feed, when one is connected
let orders=store.get('orders',[]),baskets=store.get('baskets',{});
const bk=()=>baskets[ev.id]||(baskets[ev.id]={s:[],g:{},n:{},exp:0});
const count=b=>b.s.length+Object.values(b.g).reduce((a,n)=>a+n,0);
const total=b=>b.s.reduce((a,i)=>a+A.S[i].price,0)+Object.entries(b.g).reduce((a,[g,n])=>a+A.D.ga[g].price*n,0);
const seatName=s=>`Block ${A.B[s.bi].block}, row ${s.row}, seat ${s.num}`;
const angle=a=>a<26?"Behind the bowler's arm":a>63?'Side-on, square of the wicket':'Diagonal across the pitch';
const roofTxt=s=>s.roof?'Under the roof':/Unity|Memorial|Centenary/.test(A.B[s.bi].stand)?'Shade section, no roof overhead':'Open to the sky';
let tt;const toast=t=>{$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('show'),4000)};

/* ---------- pages ---------- */
function go(v){view=v;document.body.classList.toggle('home',v==='vMatches');if(A&&A.sel+A.ga>-2&&v!=='vSeats')A.deselect();$$('#dock>section').forEach(s=>s.hidden=s.id!==v);$('#dock').scrollTop=0;if(v==='vCheckout')drawCheckout();if(v==='vTickets')drawOrders();bar()}
$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go==='vSeats'&&!ev?'vMatches':b.dataset.go));
$('#brand').onclick=()=>go('vMatches');$('#myBtn').onclick=()=>go('vTickets');
function drawMatches(){const up=EV.filter(e=>Date.parse(e.start)>Date.now());
 $('#matches').innerHTML=up.map(e=>{const d=new Date(e.start),f=o=>d.toLocaleDateString('en-GB',{...o,...TZ});
  return`<button class="match" data-id="${esc(e.id)}"><span class="d">${f({weekday:'short'})}<b>${f({day:'numeric'})}</b>${f({month:'short'})}</span><span class="t">${esc(e.comp)} · ${d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',...TZ})}<b>${esc(e.home)} v ${esc(e.away)}</b>Sample prices from R250</span></button>`}).join('')||'<p>No upcoming matches are listed. Add new ones to events.json.</p>'}
$('#matches').onclick=e=>{const b=e.target.closest('.match');if(b)openMatch(b.dataset.id)};
function openMatch(id,keep){const e=EV.find(x=>x.id===id);if(!e)return;ev=e;$('#hMatch').textContent=`${e.home} v ${e.away} · ${when(e)}`;
 $('#sTitle').textContent=`${e.home} v ${e.away}`;$('#sWhen').textContent=$('#coWhen').textContent=when(e)+', the Wanderers';$('#results').innerHTML='';go('vSeats');
 if(!A)return toast('The stadium is still loading. It opens here in a moment.');
 if(!keep&&A.sel+A.ga>-2)A.deselect();
 A.setMatch(e);stock();listen();if(!keep)A.openMap('ground')}

/* ---------- stock ---------- */
function stock(){const st=(live[ev.id]?.st||base).slice();orders.filter(o=>o.ev===ev.id).forEach(o=>o.s.forEach(i=>st[i]=3));A.setStock(st);
 const b=bk(),lost=b.s.filter(i=>st[i]!==0);if(lost.length){b.s=b.s.filter(i=>st[i]===0);toast(plural(lost.length,'seat')+' in your basket '+(lost.length>1?'were':'was')+' just sold.')}
 A.setBasket(b.s);drawStands();bar();if(A.sel>=0)seat(A.sel)}
const gaLeft=gi=>{const g=A.D.ga[gi],booked=live[ev.id]?.ga?.[gi];return g.amount-(booked||0)-orders.filter(o=>o.ev===ev.id).reduce((a,o)=>a+(o.g[gi]||0),0)};
// Optional live feed: document live/<match id> in the format printed by updater/fetch_availability.py
async function listen(){const id=ev.id;if(unhook){unhook();unhook=null}if(!window.claude?.use)return;
 try{const db=await claude.use('db');if(!db||ev.id!==id)return;unhook=db.doc('live/'+id).onSnapshot(x=>{const d=x.exists&&x.data();if(!d||d.n!==A.S.length||typeof d.s!=='string')return;
  const by=Uint8Array.from(atob(d.s),c=>c.charCodeAt(0));live[id]={st:A.S.map((s,i)=>(by[i>>2]>>((i&3)*2))&3),ga:d.ga};if(ev.id===id)stock()},()=>{})}catch(e){}}
function drawStands(){const row=(k,col,n,sub,r)=>`<button class="stand" ${k}><i style="background:${col}"></i><div><b>${esc(n)}</b><small>${sub}</small></div><span>${r}</span></button>`;
 $('#standList').innerHTML=A.STANDS.map(s=>{const o=s.ss.filter(x=>x.st===0&&x.price>0),p=o.map(x=>x.price);return row(`data-n="${esc(s.n)}"`,s.col,s.n,o.length?o.length.toLocaleString('en-ZA')+' seats open':'Hospitality suites only',o.length?'from '+R(Math.min(...p)):'')}).join('')+
 A.D.ga.map((g,i)=>row(`data-g="${i}"`,A.isGrass(g)?'#5b8f3a':'#c77a2a',g.name,(A.isGrass(g)?'Grass bank':'Terrace')+', sit anywhere',g.price?R(g.price):'No price')).join('')}
$('#standList').onclick=e=>{const b=e.target.closest('.stand');if(!b)return;if(b.dataset.g){stand(null);A.selectGA(+b.dataset.g,true)}else{stand(b.dataset.n);A.flyToStand(b.dataset.n)}};
// floors of the chosen stand: picking one lifts away the roof and every floor above it
let cur=null;function stand(n){cur=n;const s=n&&A.STANDS.find(x=>x.n===n),fs=s?s.floors.filter((f,i,a)=>a.findIndex(q=>q.level===f.level)===i):[];$('#floors').hidden=fs.length<2;$('#floors').innerHTML=fs.length<2?'':`<span>${esc(n)}</span>`+fs.map(f=>`<button data-l="${f.level}">${esc(f.name)}</button>`).join('')}
function floor(f){if(!f){stand(null);return}if(f.stand!==cur)stand(A&&A.STANDS.some(s=>s.n===f.stand)?f.stand:null);$$('#floors button').forEach(b=>b.classList.toggle('on',+b.dataset.l===f.level))}
$('#floors').onclick=e=>{const b=e.target.closest('button');if(b)A.flyToStand(cur,+b.dataset.l)};

/* ---------- best seats together ---------- */
$('#qUp').onclick=()=>{$('#qty').textContent=qty=Math.min(MAX,qty+1)};$('#qDn').onclick=()=>{$('#qty').textContent=qty=Math.max(1,qty-1)};
const SCORE={behind:s=>s.ang+s.dist*.15,side:s=>90-s.ang+s.dist*.15,close:s=>s.dist*1,high:s=>s.ang*.3-s.eye*3};
function findBest(n,pref,max,roof){const top=new Map(),bad=s=>s.st!==0||!s.price||s.price>max||(roof&&!s.roof)||s.screen||bk().s.includes(s.i);
 for(const row of A.rowSeats.values()){let run=[];for(const i of row){const s=A.S[i],p=run[run.length-1];
  if(bad(s)){run=[];continue}
  if(p&&(Math.abs(+s.num-+p.num)!==1||Math.hypot(s.x-p.x,s.z-p.z)>1.2))run=[];
  run.push(s);if(run.length>n)run.shift();
  if(run.length===n){const sc=run.reduce((a,x)=>a+SCORE[pref](x),0)/n,t=top.get(s.bi);if(!t||sc<t.sc)top.set(s.bi,{sc,ss:run.slice()})}}}
 return[...top.values()].sort((a,b)=>a.sc-b.sc).slice(0,3)}
let found=[];
$('#best').onsubmit=e=>{e.preventDefault();if(!A)return toast('The stadium is still loading.');
 found=findBest(qty,$('#fView').value,+$('#fMax').value,$('#fRoof').checked);
 $('#results').innerHTML=found.map((f,k)=>{const s=f.ss[0],l=f.ss[f.ss.length-1],b=A.B[s.bi];return`<div class="res"><span class="p">${R(f.ss.reduce((a,x)=>a+x.price,0))}</span><b>${esc(b.stand)}, block ${esc(b.block)}</b><div class="mute">Row ${esc(s.row)}, ${s===l?'seat '+esc(s.num):'seats '+esc(s.num)+' to '+esc(l.num)}<br>${angle(s.ang)}, about ${Math.round(s.dist)} m from the pitch<br>${roofTxt(s)}</div><div class="row"><button data-v="${k}">See the view</button><button class="pri" data-a="${k}">Add ${f.ss.length>1?'all '+f.ss.length:'seat'}</button></div></div>`}).join('')||`<p class="res">No ${plural(qty,'open seat')} together match that. Try fewer seats, any price, or seats without a roof.</p>`;
 if(found[0]){A.select(found[0].ss[0].i,true)}};
$('#results').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.v){const i=found[b.dataset.v].ss[found[b.dataset.v].ss.length>>1].i;if(A.mode==='orbit'){A.select(i);A.enterSeat(i)}else A.select(i)}
 else if(add(found[b.dataset.a].ss.map(s=>s.i))){b.disabled=true;b.textContent='In basket'}};
function findSeat(b,r,s){[b,r,s]=[b,r,s].map(v=>v.trim().toUpperCase());let j=A.key.get(b+'|'+r+'|'+s);
 if(j==null){const bi=A.B.findIndex(x=>x.block.toUpperCase().endsWith('SUITE '+b));if(bi>=0)j=A.S.findIndex(x=>x.bi===bi&&x.row.toUpperCase()===r&&x.num===s)}
 return j??-1}
$('#find').onsubmit=e=>{e.preventDefault();if(!A)return;const j=findSeat($('#fB').value,$('#fR').value,$('#fS').value);
 if(j<0)$('#findMsg').textContent='No seat has that number. Check the block, row and seat.';else{$('#findMsg').textContent='';A.select(j,true)}};

/* ---------- seat card ---------- */
const dl=a=>a.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join(''),cells=(a,sp)=>a.map(([k,v])=>`<div${sp?' style="grid-column:span 2"':''}><small>${k}</small><div class="big">${esc(v)}</div></div>`).join('');
function status(t,c){$('#cStatus').textContent=t;$('#cStatus').className='status '+c}
function show(){$('#card').classList.remove('hide');$('#linkBtn').hidden=!!window.claude}
const tiles=a=>a.map(([v,k])=>`<div><b>${v}</b><small>${k}</small></div>`).join(''),chips=a=>a.filter(Boolean).map(c=>`<span>${esc(c)}</span>`).join('');
const firstMatch=()=>{if(!ev){const f=EV.find(e=>Date.parse(e.start)>Date.now());if(f)openMatch(f.id,true)}else if(view!=='vSeats')go('vSeats')};
function seat(i){firstMatch();const s=A.S[i],b=A.B[s.bi],mine=ev&&bk().s.includes(i);show();
 status(...(s.st===3?['Your ticket','s3']:mine?['In your basket','s3']:s.st?['Taken','s1']:s.price?['Open','s0']:['Not sold singly','s1']));
 $('#cStand').textContent=`${b.suite?b.block:'Block '+b.block}, Row ${s.row}, Seat ${s.num}`;$('#cSide').textContent=`${b.stand} · ${A.TR[s.g].floor} · ${s.price?R(s.price)+' sample price':b.suite?'sold as a package':'no price listed'}`;
 $('#cGrid').innerHTML=tiles([[Math.round(s.dist)+' m','to the middle of the pitch'],[Math.round(s.eye)+' m','above the field'],[Math.max(1,Math.round(s.rope))+' m','to the boundary']]);
 $('#cInfo').innerHTML=chips([angle(s.ang),roofTxt(s),s.gate==='All Gates'?'Any gate':s.gate,s.screen&&'A sightscreen may hide the pitch']);
 $('#cGa').hidden=true;$('#addBtn').disabled=!mine&&(s.st!==0||!s.price);$('#addBtn').textContent=mine?'Remove':s.price&&s.st===0?'Book · '+R(s.price):s.st===3?'Booked':s.st?'Taken':'Not for sale'}
function area(gi,x){firstMatch();const g=A.D.ga[gi];gq=1;$('#gQty').textContent=1;show();status(g.price?'Open':'No price listed',g.price?'s0':'s1');$('#cStand').textContent=g.name;$('#cSide').textContent=`Unreserved, sit anywhere · ${g.price?R(g.price)+' sample price':'no price listed'}`;
 $('#cGrid').innerHTML=tiles([[Math.round(x.dist)+' m','to the middle of the pitch'],[(g.amount+(g.extra||0)).toLocaleString('en-ZA'),'places'],[(g.gate||'–').replace('Gate ',''),'gate']]);
 $('#cInfo').innerHTML=chips([angle(x.ang),x.grass?'Grass bank':'Terrace']);
 $('#cGa').hidden=!g.price;$('#addBtn').disabled=!g.price;$('#addBtn').textContent=g.price?'Book · '+R(g.price):'Not for sale'}
// picture handover and floor map, driven by stadium.js
const KIND={placeholder:'Still picture from the 3D model',illustration:'Illustration, details are not exact',photo:'Photo'};
function picture(p){$('#pic').hidden=!p;if(!p)return;$('#picTxt').textContent=p.on?KIND[p.kind]+(p.row?` · row ${p.row}, seat ${p.num}`:''):'Live 3D view';$('#picBtn').textContent=p.on?'Live 3D':p.near||!p.row?'Show picture':`Picture from row ${p.row}`}
$('#picBtn').onclick=()=>A.togglePic();
function map(f){$$('#rings button').forEach(b=>b.classList.toggle('on',b.dataset.f===f));$('#mapBtn').classList.toggle('on',!!f);$('#tip').hidden=true;if(f)$('#hint').textContent='Click a block to go there · drag to move · scroll to zoom'}
function hover(bi){const e=$('#tip');e.hidden=bi<0;if(bi<0)return;const b=A.B[bi],q=A.S.filter(s=>s.bi===bi),o=q.filter(s=>s.st===0&&s.price);e.textContent=`${b.stand}, block ${b.block} · ${o.length?o.length+' open from '+R(Math.min(...o.map(s=>s.price))):b.suite?'hospitality suite':'nothing open'}`}
$('#gUp').onclick=()=>$('#gQty').textContent=gq=Math.min(MAX,gq+1);$('#gDn').onclick=()=>$('#gQty').textContent=gq=Math.max(1,gq-1);
$('#addBtn').onclick=()=>{if(A.ga>=0)return add([],A.ga,gq);const i=A.sel;if(i<0)return;if(bk().s.includes(i))drop('s',i);else add([i])};
$('#linkBtn').onclick=async()=>{const u=location.href.split('#')[0]+'#'+ev.id+(A.ga>=0?'-a'+A.ga:'-s'+A.sel);try{await navigator.clipboard.writeText(u);toast('Link copied. It opens this exact spot.')}catch(e){toast(u)}};

/* ---------- basket ---------- */
function add(ids,gi,n){const b=bk(),more=ids.filter(i=>!b.s.includes(i));
 if(count(b)+more.length+(n||0)>MAX){toast(`This demo allows ${MAX} tickets per order.`);return false}
 if(n&&(b.g[gi]||0)+n>gaLeft(gi)){toast('Not enough places left in that area.');return false}
 if(!count(b))b.exp=Date.now()+HOLD;b.s.push(...more);if(n)b.g[gi]=(b.g[gi]||0)+n;changed();toast(plural(more.length+(n||0),'ticket')+' added.');return true}
function drop(t,k){const b=bk();if(t==='s'){b.s=b.s.filter(i=>i!==k);delete b.n['s'+k]}else delete b.g[k];changed()}
function changed(){store.set('baskets',baskets);A.setBasket(bk().s);if(A.sel>=0)seat(A.sel);bar();if(view==='vCheckout')count(bk())?drawCheckout():go('vSeats')}
function bar(){const b=ev&&baskets[ev.id],n=A&&b?count(b):0,on=n>0&&(view==='vSeats');$('#bar').classList.toggle('hide',!on);document.body.classList.toggle('has',on);if(n)$('#barTxt').textContent=`${plural(n,'ticket')}, ${R(total(b))}`;tick();
 const t=orders.reduce((a,o)=>a+count(o),0);$('#myBtn').textContent='My tickets'+(t?` (${t})`:'')}
function tick(){for(const id in baskets){const b=baskets[id];if(count(b)&&b.exp<Date.now()){baskets[id]={s:[],g:{},n:{},exp:0};store.set('baskets',baskets);if(ev?.id===id&&A){changed();toast('Your 10 minutes ran out, so the basket was emptied.')}}}
 const b=ev&&baskets[ev.id];if(b&&count(b)){const s=Math.max(0,Math.ceil((b.exp-Date.now())/1000));$('#barHold').textContent=`In your basket for ${s/60|0}:${String(s%60).padStart(2,'0')}`}}
setInterval(tick,1000);$('#barGo').onclick=()=>go('vCheckout');

/* ---------- checkout ---------- */
function lines(o){return[...o.s.map(i=>({k:'s'+i,i,t:A.B[A.S[i].bi].stand,d:seatName(A.S[i]),gate:A.S[i].gate,p:A.S[i].price})),...Object.entries(o.g).flatMap(([g,n])=>Array.from({length:n},(_,j)=>({k:'g'+g+'-'+j,g:+g,t:A.D.ga[g].name,d:'Unreserved',gate:A.D.ga[g].gate,p:A.D.ga[g].price})))]}
function drawCheckout(){const b=bk();$('#coItems').innerHTML=lines(b).map(l=>`<div class="item"><div class="h"><span>${esc(l.t)}</span><span>${R(l.p)}</span></div><div class="mute">${esc(l.d)}</div><label class="stack">Name on ticket (optional)<input data-k="${l.k}" id="n-${l.k}" maxlength="60" value="${esc(b.n[l.k]||'')}"></label><button type="button" class="plain" data-x="${l.k}">Remove</button></div>`).join('');
 $('#coTotal').innerHTML=`<span>${plural(count(b),'ticket')}</span><span>${R(total(b))}</span>`}
$('#coItems').oninput=e=>{bk().n[e.target.dataset.k]=e.target.value;store.set('baskets',baskets)};
$('#coItems').onclick=e=>{const k=e.target.dataset.x;if(!k)return;if(k[0]==='s')drop('s',+k.slice(1));else{const g=k.slice(1).split('-')[0],b=bk();if(--b.g[g]<=0)delete b.g[g];changed()}};
$('#pay').onsubmit=e=>{e.preventDefault();const b=bk(),name=$('#coName').value.trim();if(!name)return $('#coName').focus();if(!count(b))return go('vSeats');
 const ref=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
 orders.unshift({ref,ev:ev.id,s:b.s,g:b.g,n:b.n,name,total:total(b),at:Date.now()});store.set('orders',orders);baskets[ev.id]={s:[],g:{},n:{},exp:0};store.set('baskets',baskets);stock();go('vTickets');toast('Demo order '+ref+' placed.')};

/* ---------- tickets ---------- */
function qr(t){try{const q=qrcode(0,'M');q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:0,scalable:true})}catch(e){return''}}
function drawOrders(){if(!A)return $('#orders').innerHTML='<p class="mute">Your tickets appear once the stadium has loaded.</p>';
 $('#orders').innerHTML=orders.map(o=>{const e=EV.find(x=>x.id===o.ev);if(!e)return'';return`<h2>Order ${esc(o.ref)}, ${R(o.total)}</h2>`+lines(o).map((l,j)=>`<article class="ticket"><div class="hd"><b>${esc(e.home)} v ${esc(e.away)}</b>${when(e)}</div><div class="bd"><div><b>${esc(l.t)}</b><br>${esc(l.d)}<br>${esc(l.gate==='All Gates'?'Any gate':l.gate||'')}<br><span class="mute">${esc(o.n[l.k]||o.name)}</span></div>${qr(`DEMO-NOT-VALID|${o.ref}-${j+1}|${o.ev}|${l.d}`)}</div><div class="void">Demo ticket, not valid for entry</div><div class="row"><button data-o="${esc(o.ev)}" ${l.i!=null?`data-i="${l.i}"`:`data-g="${l.g}"`}>See my view</button><button data-w="1" data-o="${esc(o.ev)}" ${l.i!=null?`data-i="${l.i}"`:`data-g="${l.g}"`}>Find my way</button></div></article>`).join('')+`<p><button data-c="${esc(o.ref)}">Cancel order ${esc(o.ref)}</button></p>`}).join('')||'<p>No tickets yet. Choose a match to pick your seats.</p>'}
$('#orders').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.c){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Click again to cancel';return}orders=orders.filter(o=>o.ref!==b.dataset.c);store.set('orders',orders);if(ev)stock();drawOrders();bar();return}
 openMatch(b.dataset.o);if(b.dataset.w){A.NAV.close(true);b.dataset.i?A.select(+b.dataset.i):A.selectGA(+b.dataset.g);return A.NAV.toMine()}if(b.dataset.i){A.select(+b.dataset.i);A.enterSeat(+b.dataset.i)}else{A.selectGA(+b.dataset.g);$('#viewBtn').click()}};

$('#filmBtn').onclick=()=>{$('#film').showModal();$('#filmV').play().catch(()=>{})};$('#filmX').onclick=()=>$('#film').close();$('#film').addEventListener('close',()=>$('#filmV').pause());
/* ---------- start ---------- */
function fromHash(){const m=location.hash.slice(1).match(/^([a-z0-9]+)(?:-([sa])(\d+))?$/);if(!m||!EV.some(e=>e.id===m[1]))return;openMatch(m[1]);if(!A||!m[2])return;const k=+m[3];if(m[2]==='s'&&A.S[k])A.select(k,true);if(m[2]==='a'&&A.D.ga[k])A.selectGA(k,true)}
addEventListener('hashchange',fromHash);
const loaded=fetch('events.json').then(r=>r.json()).then(d=>{EV=d;drawMatches();const ids=new Set(d.map(e=>e.id));orders=orders.filter(o=>ids.has(o.ev));bar()}).catch(()=>{$('#matches').innerHTML='<p>The match list did not load. Reload the page to try again.</p>'});
// tickets already bought, for the way finder: this match first
const mine=()=>orders.slice().sort((a,b)=>(b.ev===ev?.id)-(a.ev===ev?.id)).flatMap(o=>[...o.s.map(i=>({i})),...Object.keys(o.g).map(g=>({g:+g}))]).slice(0,10);
return{toast,findSeat,mine,seat,area,stand,floor,picture,map,hover,ready(api){A=api;base=A.S.map(s=>s.st);loaded.then(()=>{if(ev)openMatch(ev.id);else if(EV[0])A.setMatch(EV[0]);if(view==='vTickets')drawOrders();fromHash()})}};
})();
