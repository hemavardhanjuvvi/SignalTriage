'use strict';
const DrillLab=typeof module==='undefined'?Lab:require('./lab');
function readLink(json){
  if(typeof json!=='string'||json.length>4096)throw Error('Expected a small Vyom JSON file.');
  let data;
  try{data=JSON.parse(json)}catch{throw Error('Cannot read JSON. Download a new trace from Vyom.')}
  if(data?.format!=='vyom-link-v1'||data.seconds!==10||Object.keys(data).length!==3||
    typeof data.states!=='string'||data.states.length!==720||/[^1GPS]/.test(data.states))
    throw Error('Expected 720 ten-second Vyom link samples.');
  return data.states;
}
// Minute of the first non-connected sample that can still begin a one-hour window.
function firstOutage(json){
  const index=readLink(json).search(/[GPS]/);
  return index<0||index>=366?null:Math.floor(index/6);
}
function compareLink(json,start=0,capacity=1){
  const states=readLink(json);
  if(!Number.isInteger(start)||start<0||start>60||![1,3,6].includes(capacity))
    throw RangeError('Choose a whole starting minute from 0 to 60 and a valid slot rate.');
  const windowStates=states.slice(start*6,start*6+360);
  const seconds={connected:0,gateway:0,policy:0,sky:0};
  const causes={'1':'connected',G:'gateway',P:'policy',S:'sky'};
  for(const code of windowStates)seconds[causes[code]]+=10;
  function replay(deadline){
    const l=new DrillLab(),transfers=[];
    if(deadline)l.run(1,'policy');
    for(let s=1;s<=3;s++){
      l.run(s,'sample',12*s);
      l.run(s,'drill');
      for(let i=0;i<s;i++)l.run(s,'sos','Withheld');
    }
    for(let i=0;i<360;i++){
      // All three stations share a backhaul. Unused or lost slots never accumulate.
      if(i%(6/capacity)===0&&windowStates[i]==='1'){
        const m=l.run(1,'slot');
        if(m)transfers.push({second:i*10,station:l.cursor||3,kind:m.kind});
      }
      if(i%6===5)l.run(1,'tick',1);
    }
    const byKind=k=>transfers.filter(m=>m.kind===k);
    const sos=byKind('SOS');
    return {policy:deadline?'Deadline':'Bounded',warnings:byKind('Warning').length,
      sos:sos.length,maxSOS:sos.at(-1)?.second??null,farm:byKind('Farm').length,
      expired:l.report().reduce((n,r)=>n+r.expired,0),transfers};
  }
  return {start,capacity,seconds,link:windowStates,results:[replay(false),replay(true)]};
}
if(typeof module!=='undefined'){
  module.exports={readLink,compareLink,firstOutage};
  if(require.main===module){
    const fs=require('node:fs'),path=process.argv[2]||__dirname+'/example-link.json';
    if(!fs.statSync(path).isFile()||fs.statSync(path).size>4096)throw Error('Invalid trace file');
    const json=fs.readFileSync(path,'utf8');
    const start=process.argv[3]==='first'?firstOutage(json)??0:Number(process.argv[3]??0);
    console.log(JSON.stringify(compareLink(json,start,Number(process.argv[4]??1)),null,2));
  }
}
