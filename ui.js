// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
const get=id=>document.getElementById(id);
const put=(id,text)=>get(id).textContent=text;
const key='signaltriage-exercise-v1';
let lab=new Lab(),site=1,canSave=true,lastSave=null;
let greeting='Select an outage drill or record your first sample.';
try{
  lastSave=localStorage.getItem(key);
  if(lastSave!==null){
    lab=Lab.load(lastSave);
    greeting=lab.legacyCount?'Restored older exercise without original checksum.':'Restored exercise. Simulated time was paused.';
  }
}catch{
  canSave=false;
  greeting='Storage unavailable or invalid. Working in memory until reset.';
}
function save(){
  if(canSave)try{
    if(localStorage.getItem(key)!==lastSave)throw Error('Another tab changed this exercise');
    const next=lab.events.length?lab.save():null;
    if(next)localStorage.setItem(key,next);
    else localStorage.removeItem(key);
    lastSave=next;
  }catch{canSave=false}
  put('storage',canSave?'Synthetic events saved in this browser until reset.':'Memory only. Storage blocked, invalid or changed elsewhere.');
}
function tableRow(id,values){
  const row=get(id).insertRow();
  for(const v of values)row.insertCell().textContent=v;
  return row;
}
function trend(g){
  const svg=get('trend');
  svg.replaceChildren();
  const readings=g.messages.filter(m=>m.kind==='Farm').slice(-20);
  const mark=(tag,attrs,text)=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    if(text!==undefined)node.textContent=text;
    svg.append(node);
  };
  if(!readings.length)return mark('text',{x:120,y:36,'text-anchor':'middle',fill:'#8a9a92','font-size':11},'Recorded readings appear here');
  mark('line',{x1:0,x2:240,y1:47,y2:47,stroke:'#b85a2c','stroke-dasharray':'3 3','stroke-width':1});
  readings.forEach((m,i)=>{
    const bar=document.createElementNS('http://www.w3.org/2000/svg','rect');
    const v=parseFloat(m.body),h=Math.max(1,v*.6);
    for(const [k,x] of Object.entries({x:i*12,y:62-h,width:9,height:h,rx:2,fill:v<25?'#b85a2c':'#28765a'}))bar.setAttribute(k,x);
    svg.append(bar);
  });
}
function render(note){
  const g=lab.nodes[site-1],stats=lab.report(),s=stats[site-1];
  get('metrics').replaceChildren();
  for(const r of stats){
    const n=lab.nodes[r.station-1],id='site'+r.station;
    get(id).setAttribute('aria-pressed',String(site===r.station));
    put(id,'Village 0'+r.station+'\n'+(n.online?'Online':'Offline')+' · '+r.queued+' queued'+(n.crisis?' · Drill':''));
    tableRow('metrics',[r.station,r.queued,r.delivered,r.expired,r.replaced,r.expiredSOS,r.expiredWarnings,r.awaitingReceipt,r.overdueReceipts,r.p95Minutes===null?'—':r.p95Minutes+' min']);
  }
  put('policy','Deadline priority '+(lab.deadline?'on':'off'));
  get('policy').setAttribute('aria-pressed',String(lab.deadline));
  put('pending',s.queued);put('delivered',s.delivered);put('expired',s.expired);
  put('delay',s.p95Minutes===null?'—':s.p95Minutes+' min');
  put('clock','Village 0'+site+' / T + '+lab.now+' min / '+(g.online?'Online':'Offline'));
  put('heading',g.crisis?'Flood drill active':'Everyday mode');
  get('banner').classList.toggle('active',g.crisis);
  put('summary',g.crisis?'Test warning received. Farm uploads paused for '+(g.warning.until-g.now)+' more min.':'No active warning at this gateway. This is not an all-clear.');
  put('link',g.online?'Disconnect link':'Reconnect link');
  put('local',g.reading===null?'No samples yet.':g.now-g.sampledAt>=60?'Sample stale · record a new reading.':'Latest · '+g.reading+'% · '+(g.reading<25?'Below demo threshold':'Within demo range'));
  trend(g);
  put('history','Village 0'+site+' · History');
  put('count',g.messages.length+' messages');
  put('notice',note);
  const missed=stats.reduce((a,r)=>a+r.expiredSOS,0);
  const warnings=stats.reduce((a,r)=>a+r.expiredWarnings,0);
  const late=stats.reduce((a,r)=>a+r.overdueReceipts,0);
  put('risk',[
    missed&&missed+' practice SOS expired before delivery.',
    warnings&&warnings+' flood drill bulletin(s) missed.',
    late&&late+' mock receipt(s) outstanding for 5+ minutes.'
  ].filter(Boolean).join(' '));
  get('rows').replaceChildren();
  for(const m of [...g.messages].reverse()){
    const state=m.state+(m.arrived===undefined?'':' · +'+(m.arrived-m.created)+' min');
    const row=tableRow('rows',[m.id,m.kind,m.body,state,m.state==='Queued'?(m.until-g.now)+' min':'—']);
    if(m.kind==='SOS'&&m.state==='At mock server'){
      const button=document.createElement('button');
      button.textContent='Return mock receipt';
      button.disabled=!g.online;
      button.onclick=()=>act('receipt',m.id);
      row.cells[3].append(' ',button);
    }
  }
}
function act(action,arg=null){
  try{
    const m=lab.run(site,action,arg);
    const notes={policy:'Network scheduling policy changed.',tick:'Clock advanced across all stations.',link:'Selected link toggled.',receipt:'Mock receipt returned.',drill:'Warning already queued.',send:'No eligible transfer. Check connectivity and crisis mode.',slot:'No eligible transfer across the network.'};
    const owner=action==='slot'?(lab.cursor||3):site;
    save();
    render(m?'Village 0'+owner+' · '+m.kind+' #'+m.id+' · '+m.state:notes[action]);
  }catch(e){put('notice',e.message)}
}
function selectStation(n){
  site=n;
  get('zone').selectedIndex=0;
  get('generate').onclick();
  render('Village 0'+site+' selected.');
}
for(let i=1;i<=3;i++)get('site'+i).onclick=()=>selectStation(i);
get('soil').oninput=()=>put('value',get('soil').value+'%');
get('generate').onclick=()=>get('frame').value=encodeFrame(site,((lab.nodes[site-1].sequence??0)+1)%256,+get('soil').value);
get('ingest').onclick=()=>act('frame',get('frame').value);
get('sample').onclick=()=>act('sample',+get('soil').value);
get('sos').onclick=()=>{act('sos',get('zone').value);get('zone').selectedIndex=0};
for(const a of ['drill','send','slot','link','policy'])get(a).onclick=()=>act(a);
get('tick').onclick=()=>act('tick',5);
get('bundles').onclick=()=>{
  const g=lab.nodes[site-1];
  if(!g.messages.length)return put('notice','No messages at this village to export.');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([bundles(g.messages,site)],{type:'application/cbor-seq'}));
  a.download='signaltriage-v'+site+'-bundles.cbor';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
get('cap').onclick=()=>{
  const m=lab.nodes[site-1].messages.filter(x=>x.kind==='Warning').at(-1);
  if(!m)return put('notice','Queue a test warning before exporting CAP.');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([capAlert(m,site)],{type:'application/xml'}));
  a.download='signaltriage-drill-v'+site+'-'+m.id+'.xml';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
get('cycle').onclick=()=>{
  if(lab.events.length>2496||lab.now>=1000000)return put('notice','Export and reset before running another cycle.');
  let moved=0;
  for(let i=0;i<3;i++)if(lab.run(site,'slot'))moved++;
  lab.run(site,'tick',1);
  save();render(moved+' transfers in three shared slots. Clock advanced one minute.');
};
function start(minutes){
  try{
    if(localStorage.getItem(key)!==lastSave){
      canSave=false;
      put('storage','Another tab changed the save. Reload before replacing it.');
      return;
    }
  }catch{canSave=false}
  if((lab.events.length||!canSave)&&!confirm('Replace this exercise and any local save for this page?'))return;
  lab=minutes?Lab.scenario(minutes):new Lab();
  canSave=true;
  save();
  get('soil').value=22;get('soil').oninput();
  selectStation(1);
  render(minutes?'Links restored. Run shared slots to drain the backlog.':'Exercise cleared.');
}
get('short').onclick=()=>start(10);
get('long').onclick=()=>start(35);
get('reset').onclick=()=>start(0);
get('report').onclick=()=>{
  const rows=lab.report();
  const csv=[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).join(','))].join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download='signaltriage-'+lab.now+'min.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
if(canSave)put('storage','Synthetic events saved in this browser until reset.');
else put('storage','Memory only.');
get('generate').onclick();
render(greeting);
