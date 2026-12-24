// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
const DrillLab=typeof module==='undefined'?Lab:require('./lab');
const SAMPLES=720;
// OrbitHop link traces: 720 ten-second samples. 1 connected, G gateway, P policy, S sky, R rain (v2 only).
function readOrbitHop(json){
  if(json.length>4096)throw Error('Expected a small OrbitHop JSON file.');
  let data;
  try{data=JSON.parse(json)}catch{throw Error('Cannot read JSON. Download a new trace from OrbitHop.')}
  const codes={'orbithop-link-v1':/[^1GPS]/,'orbithop-link-v2':/[^1GPSR]/}[data?.format];
  if(!codes||data.seconds!==10||Object.keys(data).length!==3||
    typeof data.states!=='string'||data.states.length!==SAMPLES||codes.test(data.states))
    throw Error('Expected 720 ten-second OrbitHop link samples.');
  return data.states;
}
// Starlink dish history: one row per second with a pop_ping_drop_rate column, as recorded by
// starlink-grpc-tools bulk history. Each ten-second block becomes 1 when its mean drop rate is
// below one half and X (measured loss) otherwise. Blocks after the recording end become N.
function readDish(csv){
  if(csv.length>2000000)throw Error('Dish history is limited to 2 MB.');
  const lines=csv.split(/\r?\n/).filter(line=>line.trim()!=='');
  const header=(lines.shift()??'').split(',').map(x=>x.trim().replace(/^"|"$/g,''));
  const column=header.indexOf('pop_ping_drop_rate');
  if(column<0)throw Error('Expected an OrbitHop JSON trace or a dish history CSV with a pop_ping_drop_rate column.');
  const rows=lines.slice(0,SAMPLES*10).map((line,i)=>{
    // Number('') is 0, which would read a missing value as a perfect link.
    const text=line.split(',')[column]?.trim(),value=text?Number(text):NaN;
    if(!Number.isFinite(value)||value<0||value>1)throw Error('Row '+(i+2)+' has no drop rate between 0 and 1.');
    return value;
  });
  if(rows.length<60)throw Error('Dish history needs at least 60 one-second rows.');
  let states='';
  for(let k=0;k<SAMPLES;k++){
    const block=rows.slice(k*10,k*10+10);
    states+=!block.length?'N':block.reduce((a,b)=>a+b,0)/block.length<.5?'1':'X';
  }
  return states;
}
function readLink(text){
  if(typeof text!=='string')throw Error('Expected an OrbitHop trace or dish history.');
  return text.trimStart().startsWith('{')?readOrbitHop(text):readDish(text);
}
// Minute of the first lost sample that can still begin a one-hour window.
function firstOutage(text){
  const index=readLink(text).search(/[GPSRX]/);
  return index<0||index>=366?null:Math.floor(index/6);
}
const traffic=()=>[1,2,3].flatMap(s=>[{station:s,kind:'Farm',deadline:60},{station:s,kind:'Warning',deadline:15},
  ...Array.from({length:s},()=>({station:s,kind:'SOS',deadline:30}))]);
// Unit jobs in deadline order fit the slots if the k-th job's slot starts before its deadline.
function fits(jobs,slots,from=0){
  const sorted=[...jobs].sort((a,b)=>a.deadline-b.deadline);
  return sorted.length<=slots.length-from&&sorted.every((j,k)=>slots[from+k].minute<j.deadline);
}
// Contact-plan scheduler. With the whole slot plan known in advance, Moore-Hodgson selection
// keeps the largest set of SOS and warnings that can arrive before expiry. When a message must
// be dropped, the one with the most remaining life goes first. The selected set is then sent
// SOS first whenever doing so keeps every other selected message on time. Farm uploads use
// leftover slots and still pause while a delivered warning is active.
// forecast lists the slots the gateway expects, by default the real ones. At every real slot the
// gateway plans again from that slot, the forecast ones after it and whatever is still waiting.
function contactPlan(slots,forecast=slots){
  const waiting=traffic().filter(j=>j.kind!=='Farm').sort((a,b)=>a.deadline-b.deadline);
  const farms=traffic().filter(j=>j.kind==='Farm'),warned={},transfers=[];
  let cursor=0;
  for(const slot of slots){
    const plan=[slot,...forecast.filter(f=>f.second>slot.second)],chosen=[];
    for(const job of waiting.filter(j=>slot.minute<j.deadline)){
      chosen.push(job);
      if(!fits(chosen,plan)){
        const latest=chosen.reduce((m,j)=>j.deadline>m.deadline?j:m);
        chosen.splice(chosen.indexOf(latest),1);
      }
    }
    const order=[0,1,2].map(i=>(cursor+i)%3+1);
    const pick=['SOS','Warning'].flatMap(kind=>order.map(s=>chosen.find(j=>j.kind===kind&&j.station===s)).filter(Boolean))
      .find(j=>fits(chosen.filter(x=>x!==j),plan,1))
      ??order.map(s=>farms.find(j=>j.station===s)).find(j=>j&&slot.minute<60&&!(warned[j.station]&&slot.minute<15));
    if(!pick)continue;
    const from=pick.kind==='Farm'?farms:waiting;
    from.splice(from.indexOf(pick),1);
    if(pick.kind==='Warning')warned[pick.station]=true;
    cursor=pick.station%3;
    transfers.push({second:slot.second,station:pick.station,kind:pick.kind});
  }
  return transfers;
}
function compareLink(text,start=0,capacity=1){
  const states=readLink(text);
  if(!Number.isInteger(start)||start<0||start>60||![1,3,6].includes(capacity))
    throw RangeError('Choose a whole starting minute from 0 to 60 and a valid slot rate.');
  const windowStates=states.slice(start*6,start*6+360);
  const seconds={connected:0,gateway:0,policy:0,sky:0,rain:0,measured:0,unmeasured:0};
  const causes={'1':'connected',G:'gateway',P:'policy',S:'sky',R:'rain',X:'measured',N:'unmeasured'};
  for(const code of windowStates)seconds[causes[code]]+=10;
  // All three stations share a backhaul. Unused or lost slots never accumulate.
  const slots=[];
  for(let i=0;i<360;i++)if(i%(6/capacity)===0&&windowStates[i]==='1')slots.push({second:i*10,minute:Math.floor(i/6)});
  function summary(policy,transfers){
    const byKind=k=>transfers.filter(m=>m.kind===k);
    const sos=byKind('SOS');
    return {policy,warnings:byKind('Warning').length,sos:sos.length,maxSOS:sos.at(-1)?.second??null,
      farm:byKind('Farm').length,expired:12-transfers.length,transfers};
  }
  function replay(deadline){
    const l=new DrillLab(),transfers=[];
    if(deadline)l.run(1,'policy');
    for(let s=1;s<=3;s++){
      l.run(s,'sample',12*s);
      l.run(s,'drill');
      for(let i=0;i<s;i++)l.run(s,'sos','Withheld');
    }
    let next=0;
    for(let i=0;i<360;i++){
      if(slots[next]?.second===i*10){
        next++;
        const m=l.run(1,'slot');
        if(m)transfers.push({second:i*10,station:l.cursor||3,kind:m.kind});
      }
      if(i%6===5)l.run(1,'tick',1);
    }
    const result=summary(deadline?'Deadline':'Bounded',transfers);
    if(result.expired!==l.report().reduce((n,r)=>n+r.expired,0))throw Error('Replay accounting mismatch');
    return result;
  }
  return {start,capacity,seconds,link:windowStates,
    results:[replay(false),replay(true),summary('Contact plan',contactPlan(slots))]};
}
if(typeof module!=='undefined'){
  module.exports={readLink,compareLink,firstOutage,contactPlan};
  if(require.main===module){
    const fs=require('node:fs'),path=process.argv[2]||__dirname+'/example-link.json';
    if(!fs.statSync(path).isFile()||fs.statSync(path).size>2000000)throw Error('Invalid trace file');
    const text=fs.readFileSync(path,'utf8');
    const start=process.argv[3]==='first'?firstOutage(text)??0:Number(process.argv[3]??0);
    console.log(JSON.stringify(compareLink(text,start,Number(process.argv[4]??1)),null,2));
  }
}
