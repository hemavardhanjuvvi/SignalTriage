// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
const test=require('node:test'),assert=require('node:assert/strict'),Gateway=require('./gateway');
test('offline drill cannot activate gateway, delayed warning keeps original expiry',()=>{
 const g=new Gateway();g.online=false;g.drill();assert.equal(g.transmit(),null);assert(!g.crisis);
 g.advance(10);g.online=true;g.transmit();assert(g.crisis);g.advance(5);assert(!g.crisis);
});
test('SOS precedes warning, farm waits until expiry',()=>{
 const g=new Gateway(),f=g.sample(20),w=g.drill(),s=g.sos('Withheld');
 assert.equal(g.transmit(),s);assert.equal(g.transmit(),w);assert.equal(g.transmit(),null);
 g.advance(15);assert.equal(g.transmit(),f);
});
test('receipt requires transfer and connectivity and cannot repeat',()=>{
 const g=new Gateway(),s=g.sos('North');assert(!g.acknowledge(s.id));g.transmit();
 g.online=false;assert(!g.acknowledge(s.id));g.online=true;assert(g.acknowledge(s.id));assert(!g.acknowledge(s.id));
});
test('stale alerts and SOS never transfer',()=>{
 const g=new Gateway();g.drill();g.sos('South');g.advance(30);assert.equal(g.transmit(),null);assert(g.messages.every(m=>m.state==='Expired'));
});
test('bad input rejected and latest sample replaces pending sample',()=>{
 const g=new Gateway();assert.throws(()=>g.sos('address'));assert.throws(()=>g.sample(NaN));assert.throws(()=>g.advance(-5));
 const old=g.sample(10),newest=g.sample(50);assert.equal(old.state,'Replaced');assert.equal(g.transmit(),newest);
});

const Lab=require('./lab'),{encodeFrame,decodeFrame}=require('./codec'),experiment=require('./benchmark');
test('known packet and all single-bit errors',()=>{
  const hex=encodeFrame(1,1,22);
  assert.equal(hex,'4B010101167D');
  assert.deepEqual(decodeFrame(hex),{site:1,seq:1,value:22});
  for(let i=0n;i<48n;i++){
    const bad=(BigInt('0x'+hex)^(1n<<i)).toString(16).padStart(12,'0');
    assert.throws(()=>decodeFrame(bad));
  }
});
test('sequence wrap, duplicate, wrong station and late frame',()=>{
  const l=new Lab();
  for(const seq of [254,255,0])l.run(1,'frame',encodeFrame(1,seq,11));
  for(const seq of [0,255,128])assert.throws(()=>l.run(1,'frame',encodeFrame(1,seq,99)));
  assert.throws(()=>l.run(2,'frame',encodeFrame(1,1,66)));
  assert.equal(l.events.length,3);
  assert.equal(l.nodes[0].reading,11);
});
test('warning has bounded wait under SOS pressure',()=>{
  const g=new Gateway();
  for(let i=0;i<40;i++)g.sos('Withheld');
  g.drill();
  assert.deepEqual([g.transmit(),g.transmit(),g.transmit()].map(m=>m.kind),['SOS','SOS','Warning']);
});
test('shared scheduler skips unavailable stations and rotates',()=>{
  const l=Lab.scenario();
  l.run(2,'link');
  for(const expected of [1,3,1,3]){
    assert(l.run(1,'slot'));
    assert.equal(l.cursor,expected%3);
  }
  assert.equal(l.report()[1].delivered,0);
});
test('replay restores clock, deadlines, link, cursor, receipt and sequence',()=>{
  const l=Lab.scenario();
  const m=l.run(1,'slot');
  l.run(1,'receipt',m.id);
  l.run(2,'frame',encodeFrame(2,77,17));
  l.run(3,'link');l.run(2,'tick',3);
  const copy=Lab.load(l.save());
  assert.deepEqual(copy,l);
  assert.deepEqual(copy.run(1,'slot'),l.run(1,'slot'));
});
test('invalid saved operations cannot overwrite gateway properties',()=>{
  for(const entry of [[1,'constructor',null],[4,'slot',null],[1,'tick',-1],[1,'sos','real address'],[1,'sample',null]])
    assert.throws(()=>Lab.load(JSON.stringify({version:1,events:[entry]})));
  assert.throws(()=>Lab.load('{'));
  assert.throws(()=>Lab.load('x'.repeat(150001)));
});
test('long outage exposes undelivered SOS without inventing receipts',()=>{
  for(const r of Lab.scenario(35).report()){
    assert.equal(r.expiredSOS,r.station);assert.equal(r.awaitingReceipt,0);assert.equal(r.p95Minutes,null);
  }
});
test('expiry boundaries and delivery accounting across 210 trials',()=>{
  for(let t=1;t<=35;t++)for(let slots=1;slots<=6;slots++){
    const r=experiment(t,slots);
    assert.equal(r.sos+r.farms+r.warnings+r.expired+r.pending,12);
    if(t>=15)assert.equal(r.warnings,0);
    if(t>=30)assert.equal(r.sos,0);
  }
});
test('reported latency excludes expired and replaced samples',()=>{
  const l=new Lab();
  l.run(1,'sample',50);l.run(1,'tick',20);l.run(1,'sample',32);
  l.run(1,'tick',2);l.run(1,'send');
  assert.equal(l.report()[0].p95Minutes,2);
  assert.equal(l.report()[0].replaced,1);
});
test('deadline priority changes warning outcome at constrained capacity',()=>{
  const base=experiment(10,1), urgent=experiment(10,1,true);
  assert.equal(base.warnings,1);assert.equal(urgent.warnings,3);
  assert.equal(base.sos,urgent.sos);
  const l=Lab.scenario();l.run(1,'policy');
  assert.equal(Lab.load(l.save()).run(1,'slot').kind,'Warning');
});
test('dashboard smoke test with in-memory DOM and storage',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8');
  function element(){
    return {setAttribute(){},replaceChildren(){},append(){},classList:{toggle(){}},
      insertRow(){return {cells:[],insertCell(){const cell=element();this.cells.push(cell);return cell}}}};
  }
  const ids=Object.fromEntries([...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],element()]));
  ids.soil.value='22';
  let saved=null;
  function open(){
    const ctx=vm.createContext({document:{getElementById:id=>ids[id],createElement:element,createElementNS:element},
      localStorage:{getItem:()=>saved,setItem:(k,v)=>saved=v,removeItem:()=>saved=null},confirm:()=>true});
    for(const [,file] of read('index.html').matchAll(/<script src="([^"]+)"/g))vm.runInContext(read(file),ctx,{filename:file});
  }
  open();ids.example.onclick();assert.match(ids.outcome.textContent,/3 of 3/);assert.equal(saved,null);
  const upload=text=>ids.linkFile.onchange({target:{files:[{size:800,text:async()=>text}]}});
  await upload('invalid');assert.match(ids.outcome.textContent,/Expected an OrbitHop JSON/);
  await upload('{bad');assert.match(ids.outcome.textContent,/Cannot read/);
  await upload(example);assert.match(ids.outcome.textContent,/3 of 3/);
  assert.equal(saved,null);
  ids.short.onclick();ids.policy.onclick();ids.cycle.onclick();
  assert.equal(ids.heading.textContent,'Flood drill active');
  open();assert.equal(ids.heading.textContent,'Flood drill active');
  ids.site3.onclick();ids.long.onclick();assert.match(ids.risk.textContent,/6 practice SOS/);
  ids.reset.onclick();assert.equal(saved,null);
  ids.generate.onclick();ids.ingest.onclick();assert.equal(ids.pending.textContent,1);
  ids.ingest.onclick();assert.match(ids.notice.textContent,/Duplicate/);
  const other=Lab.scenario(35).save();
  saved=other;ids.reset.onclick();assert.equal(saved,other);
  assert.match(ids.storage.textContent,/Another tab/);
  open();assert.match(ids.risk.textContent,/3 flood drill/);
  ids.reset.onclick();ids.sample.onclick();
  for(let i=0;i<12;i++)ids.tick.onclick();
  assert.match(ids.local.textContent,/stale/);
  saved='invalid';open();assert.match(ids.storage.textContent,/Memory/);
});
test('queued SOS receives the next station slot after an urgent warning',()=>{
  const l=Lab.scenario(10);l.run(1,'policy');
  assert.equal(l.run(1,'send').kind,'Warning');
  l.run(1,'drill');l.run(1,'tick',10);
  assert.equal(l.run(1,'send').kind,'SOS');
  assert.equal(l.run(1,'send').kind,'Warning');
});
test('v1 history retains legacy outcomes after migration and subsequent saves',()=>{
  const events=[[1,'policy',null],[1,'sos','North'],[1,'drill',null],[1,'tick',10],
    [1,'send',null],[1,'drill',null],[1,'tick',10],[1,'send',null]];
  const l=Lab.load(JSON.stringify({version:1,events}));
  assert.equal(l.nodes[0].messages[0].state,'Queued');
  assert.equal(l.run(1,'send').kind,'SOS');
  assert.deepEqual(Lab.load(l.save()),l);
});
test('valid-looking damaged log and extra fields rejected',()=>{
  const l=Lab.scenario();
  assert.throws(()=>Lab.load(l.save().replace('Withheld','South')),/Damaged/);
  assert.throws(()=>Lab.load(JSON.stringify({version:1,events:[],extra:true})));
  assert.throws(()=>Lab.load(JSON.stringify({...JSON.parse(l.save()),legacyCount:1})));
});
test('missed warnings and overdue receipts are distinct',()=>{
  const l=new Lab();l.run(1,'drill');
  const m=l.run(1,'sos','Withheld');l.run(1,'send');l.run(1,'tick',5);
  assert.equal(l.report()[0].overdueReceipts,1);
  l.run(1,'receipt',m.id);l.run(1,'tick',10);
  assert.equal(l.report()[0].overdueReceipts,0);
  assert.equal(l.report()[0].expiredWarnings,1);
  assert.equal(l.report()[0].expiredSOS,0);
});
test('deterministic full-length replay conserves every message',()=>{
  const l=new Lab();
  let seed=123456;
  function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)}
  const actions=[['sample',16],['sos','South'],['drill'],['slot'],['link'],['tick',3],['send'],['policy']];
  for(let i=0;i<2500;i++)l.run(random(3)+1,...actions[random(actions.length)]);
  assert.throws(()=>l.run(1,'link'),/full/);
  assert.deepEqual(Lab.load(l.save()),l);
  for(const r of l.report()){
    const n=l.nodes[r.station-1];
    assert.equal(r.queued+r.expired+r.delivered+r.replaced,n.messages.length);
    for(const m of n.messages)if(m.arrived!==undefined)assert(m.arrived>=m.created&&m.arrived<m.until);
  }
});
const {readLink,compareLink,firstOutage,contactPlan}=require('./replay');
const example=require('node:fs').readFileSync(__dirname+'/example-link.json','utf8');
const trace=states=>JSON.stringify({format:'orbithop-link-v1',seconds:10,states});
test('OrbitHop fixture reproduces full scheduling tradeoff',()=>{
  const r=compareLink(example);
  assert.equal(r.seconds.gateway,600);
  assert.deepEqual(r.results.map(x=>[x.warnings,x.sos,x.maxSOS,x.expired]),[[1,6,1080,2],[3,6,1200,0],[3,6,1080,0]]);
  for(const x of r.results)assert.equal(x.transfers[0].second,600);
});
test('reject unknown codes, malformed timebases, extra fields and invalid controls',()=>{
  for(const bad of ['{}','x'.repeat(4097),trace('1'.repeat(719)),trace('Z'.repeat(720)),
    example.replace('"seconds":10','"seconds":30'),JSON.stringify({...JSON.parse(example),city:'unknown'})])
    assert.throws(()=>readLink(bad));
  for(const [t,c] of [[-1,1],[61,1],[1.5,1],[0,4]])assert.throws(()=>compareLink(example,t,c));
});
test('one-hour policy block never delivers even with spare capacity',()=>{
  const r=compareLink(trace('1'.repeat(360)+'P'.repeat(360)),60,6);
  assert.equal(r.seconds.policy,3600);
  for(const x of r.results){assert.equal(x.expired,12);assert.equal(x.maxSOS,null)}
});
test('a ten-second opening never creates a whole minute of capacity',()=>{
  const json=trace('S1'+'G'.repeat(718));
  assert.equal(compareLink(json,0,1).results[0].transfers.length,0);
  for(const r of compareLink(json,0,6).results){
    assert.equal(r.transfers.length,1);assert.equal(r.transfers[0].second,10);
  }
});
test('all mixed-link transfers use valid slots before expiry',()=>{
  const states='1GPS11'.repeat(120);
  for(const start of [0,30,60])for(const rate of [1,3,6]){
    for(const r of compareLink(trace(states),start,rate).results){
      assert.equal(r.transfers.length+r.expired,12);
      for(const m of r.transfers){
        assert.equal(states[start*6+m.second/10],'1');
        assert.equal(m.second%(60/rate),0);
        assert(m.second<{Farm:3600,SOS:1800,Warning:900}[m.kind]);
      }
    }
  }
});
test('first outage picks the earliest window start a trace can use',()=>{
  assert.equal(firstOutage(example),0);
  assert.equal(firstOutage(trace('1'.repeat(720))),null);
  assert.equal(firstOutage(trace('1'.repeat(185)+'S'+'1'.repeat(534))),30);
  assert.equal(firstOutage(trace('1'.repeat(365)+'P'+'1'.repeat(354))),60);
  assert.equal(firstOutage(trace('1'.repeat(366)+'G'.repeat(354))),null);
  const states='1'.repeat(180)+'G'.repeat(120)+'1'.repeat(420),r=compareLink(trace(states),firstOutage(trace(states)));
  assert.equal(r.link,states.slice(180,540));
  for(const x of r.results)assert.equal(x.transfers[0].second,1200);
});
test('comparison timeline and first-outage control render from a loaded trace',()=>{
  const vm=require('node:vm'),fs=require('node:fs'),read=name=>fs.readFileSync(__dirname+'/'+name,'utf8');
  const element=()=>{const e={children:[],setAttribute(k,v){this[k]=v},append(...c){this.children.push(...c)},
    replaceChildren(){this.children=[]},classList:{toggle(){}},insertRow(){return {cells:[],insertCell(){const c=element();this.cells.push(c);return c}}}};return e};
  const ids=Object.fromEntries([...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],element()]));
  ids.soil.value='22';
  const ctx=vm.createContext({document:{getElementById:id=>ids[id],createElement:element,createElementNS:element},
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}},confirm:()=>true});
  for(const [,file] of read('index.html').matchAll(/<script src="([^"]+)"/g))vm.runInContext(read(file),ctx,{filename:file});
  assert(ids.trend.children.some(c=>/appear here/.test(c.textContent)));
  ids.example.onclick();
  assert.equal(ids.jump.disabled,false);
  const transfers=ids.timeline.children.filter(c=>c.width===4).length;
  assert.equal(transfers,compareLink(example).results.reduce((n,r)=>n+r.transfers.length,0));
  ids.begin.value=30;ids.begin.oninput();ids.jump.onclick();
  assert.equal(ids.begin.value,0);
});
test('contact plan delivers the maximum possible SOS and warnings and never loses to live policies',()=>{
  let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  // Independent check: maximum bipartite matching of critical messages to slots before expiry.
  const best=slots=>{
    const jobs=[15,15,15,30,30,30,30,30,30],owner=new Array(slots.length).fill(-1);
    const tryJob=(j,seen)=>slots.some((s,k)=>s.minute<jobs[j]&&!seen[k]&&(seen[k]=true)&&(owner[k]<0||tryJob(owner[k],seen))&&((owner[k]=j),true));
    return jobs.filter((_,j)=>tryJob(j,[])).length;
  };
  for(let n=0;n<300;n++){
    const p=.15+.8*rnd(),states=Array.from({length:720},()=>rnd()<p?'1':'GPS'[Math.floor(rnd()*3)]).join('');
    for(const rate of [1,3,6]){
      const r=compareLink(trace(states),Math.floor(rnd()*61),rate),[a,b,c]=r.results;
      const slots=[];for(let i=0;i<360;i+=6/rate)if(r.link[i]==='1')slots.push({second:i*10,minute:Math.floor(i/6)});
      assert.equal(c.warnings+c.sos,best(slots));
      assert(c.warnings+c.sos>=Math.max(a.warnings+a.sos,b.warnings+b.sos));
      const used=new Set(),warned={};
      for(const m of c.transfers){
        assert(!used.has(m.second));used.add(m.second);
        assert.equal(r.link[m.second/10],'1');assert.equal(m.second%(60/rate),0);
        const minute=Math.floor(m.second/60);
        assert(minute<{Farm:60,SOS:30,Warning:15}[m.kind]);
        if(m.kind==='Warning')warned[m.station]=true;
        if(m.kind==='Farm')assert(!(warned[m.station]&&minute<15));
      }
      assert.equal(c.transfers.filter(m=>m.kind==='SOS'&&m.station===3).length<=3,true);
    }
  }
});
test('a wrong forecast never breaks a plan and the published study reproduces',()=>{
  const {forecastStudy,link}=require('./forecast');
  // CI recomputes forecast.csv in full. Here a tenth of the links must agree with it within their error.
  const table=text=>text.trim().split('\n').slice(1).map(r=>r.split(','));
  const full=table(require('node:fs').readFileSync(__dirname+'/forecast.csv','utf8'));
  table(forecastStudy(2000)).forEach((r,k)=>{assert.equal(r[2],full[k][2]);assert(Math.abs(r[5]-full[k][5])<4*r[6]+.01,r.join())});
  const at=m=>({second:m*60,minute:m}),real=[1,3,4,9,12,20,21,28,40,50].map(at);
  for(const forecast of [[],real,[at(2),at(5)],Array.from({length:60},(_,m)=>at(m))]){
    const sent=contactPlan(real,forecast),used=sent.map(m=>m.second);
    assert.equal(new Set(used).size,used.length);
    for(const m of sent){assert(real.some(s=>s.second===m.second));assert(m.second<{Farm:3600,SOS:1800,Warning:900}[m.kind])}
  }
  assert.deepEqual(contactPlan(real,real),contactPlan(real));
  // Told that nothing follows, the gateway saves what it can now. Told the truth, it sends the same or more.
  assert(contactPlan(real,[]).filter(m=>m.kind!=='Farm').length<=contactPlan(real).filter(m=>m.kind!=='Farm').length);
  let n=0;const spells=link(()=>(n=(n+.37)%1),4,6);
  assert.equal(spells[0].from,0);assert.equal(spells.at(-1).to,60);
  for(let k=1;k<spells.length;k++){assert.equal(spells[k].from,spells[k-1].to);assert.notEqual(spells[k].on,spells[k-1].on)}
});
test('Starlink dish history becomes ten-second link states',()=>{
  const csv=(rates,header='datetimestamp_utc,"pop_ping_drop_rate",pop_ping_latency_ms')=>
    [header,...rates.map((r,i)=>'2026-12-20T00:00:'+i+','+r+',40')].join('\r\n');
  const rates=[...Array(10).fill(0),...Array(10).fill(1),...Array(5).fill(.4),...Array(5).fill(.7),...Array(30).fill(0)];
  const states=readLink(csv(rates));
  assert.equal(states.length,720);
  assert.equal(states.slice(0,7),'1X'+'X'+'111N');
  assert.equal(states.slice(6),'N'.repeat(714));
  assert.equal(firstOutage(csv(rates)),0);
  const r=compareLink(csv(rates),0,6);
  assert.equal(r.seconds.measured,20);assert.equal(r.seconds.unmeasured,3540);
  for(const x of r.results)for(const m of x.transfers)assert.equal(r.link[m.second/10],'1');
  assert.throws(()=>readLink(csv(rates,'time,latency')),/pop_ping_drop_rate/);
  assert.throws(()=>readLink(csv(rates.slice(0,30))),/60/);
  assert.throws(()=>readLink(csv([...rates,1.5])),/Row 62/);
});
test('a dish history with missing drop rates is rejected, not read as a perfect link',()=>{
  const csv=rates=>['pop_ping_drop_rate,pop_ping_latency_ms',...rates.map(r=>r+',40')].join('\n');
  assert.equal(readLink(csv(Array(60).fill(' 0 '))).slice(0,7),'111111N');
  for(const missing of ['','  '])assert.throws(()=>readLink(csv([...Array(60).fill(0),missing])),/Row 62/);
  assert.throws(()=>readLink('time,pop_ping_drop_rate\n'+Array(60).fill('5').join('\n')),/Row 2/);
});
test('benchmark reproduces the published results',()=>{
  assert.equal(experiment.table(),require('node:fs').readFileSync(__dirname+'/results.csv','utf8').trim().replaceAll('\r',''));
});
test('CAP export is a well-formed CAP 1.2 exercise with drill times',()=>{
  const {capAlert,capTime}=require('./cap'),g=new Gateway();g.advance(5);
  const m=g.drill();m.body='Flood <drill> & "test"';
  const xml=capAlert(m,2);
  for(const tag of ['identifier','sender','sent','status','msgType','scope','category','event','urgency','severity','certainty'])
    assert.match(xml,new RegExp('<'+tag+'>[^<]+</'+tag+'>'));
  assert.match(xml,/xmlns="urn:oasis:names:tc:emergency:cap:1.2"/);
  assert.match(xml,/<status>Exercise<\/status>/);
  assert.match(xml,/<sent>2026-01-01T06:05:00\+05:30<\/sent>/);
  assert.match(xml,/<expires>2026-01-01T06:20:00\+05:30<\/expires>/);
  assert.doesNotMatch(xml,/<drill>|& "/);
  assert.equal(capTime(24*60),'2026-01-02T06:00:00+05:30');
  assert.throws(()=>capAlert(g.sos('North'),2));
});
test('OrbitHop v2 traces add rain fade and stay strict about codes',()=>{
  const v2=s=>JSON.stringify({format:'orbithop-link-v2',seconds:10,states:s});
  const states='1'.repeat(60)+'R'.repeat(60)+'1'.repeat(600);
  assert.equal(readLink(v2(states)),states);
  assert.throws(()=>readLink(trace(states)),/720/);
  assert.throws(()=>readLink(v2('X'.repeat(720))),/720/);
  assert.equal(firstOutage(v2(states)),10);
  const r=compareLink(v2(states),10,1);
  assert.equal(r.seconds.rain,600);
  for(const x of r.results)for(const m of x.transfers)assert(m.second>=600);
});
test('BPv7 bundles are deterministic CBOR with valid CRC-16 and no zone data',()=>{
  const {bundle,bundles,crc16x25,cbor}=require('./bundle'),g=new Gateway();
  assert.equal(crc16x25(Buffer.from('123456789')),0x906e);
  assert.deepEqual(cbor(1800000),[0x1a,0x00,0x1b,0x77,0x40]);
  const s=g.sos('North'),b=bundle(s,2),text=Buffer.from(b).toString('latin1');
  assert.equal(b[0],0x9f);assert.equal(b.at(-1),0xff);assert.equal(b[1],0x89);
  assert.doesNotMatch(text,/North/);assert.match(text,/\/\/signaltriage-v2\/sos/);assert.match(text,/\/\/mock-server\/sos/);
  assert.deepEqual(bundle(s,2),b);
  // Recompute the primary block CRC: zero the two CRC bytes and compare.
  const end=b.indexOf(0x86,2),primary=Buffer.from(b.slice(1,end)),crc=primary.readUInt16BE(primary.length-2);
  primary.writeUInt16BE(0,primary.length-2);assert.equal(crc16x25(primary),crc);
  const w=g.drill();assert.match(Buffer.from(bundle(w,2)).toString('latin1'),/\/\/bulletin-server\/drill/);
  assert.equal(bundles([s,w],2).length,bundle(s,2).length+bundle(w,2).length);
  assert.throws(()=>bundle(s,4));
});
test('every source file carries the licence header and the licence is PolyForm Noncommercial',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||['vendor','node_modules','licenses'].includes(e.name)?[]:
    e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
  const files=walk(__dirname).filter(f=>/\.(js|py|html)$/.test(f));
  assert(files.length>5);
  for(const f of files)assert.match(fs.readFileSync(f,'utf8').slice(0,400),/SPDX-License-Identifier: PolyForm-Noncommercial-1\.0\.0[\s\S]*Required Notice: Copyright 2026 Hemavardhan Juvvi/,f);
  assert.match(fs.readFileSync(__dirname+'/LICENSE','utf8'),/^# PolyForm Noncommercial License 1\.0\.0/);
  assert.match(fs.readFileSync(__dirname+'/NOTICE','utf8'),/^Required Notice: Copyright 2026 Hemavardhan Juvvi/);
});
