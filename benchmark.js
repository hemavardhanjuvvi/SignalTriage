// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
const Lab=require('./lab');
function experiment(outage,slots,deadline=false){
  const lab=Lab.scenario(outage);
  if(deadline)lab.run(1,'policy');
  for(let minute=0;minute<20;minute++){
    for(let i=0;i<slots;i++)lab.run(1,'slot');
    lab.run(1,'tick',1);
  }
  const messages=lab.nodes.flatMap(n=>n.messages);
  const count=(kind,state)=>messages.filter(m=>m.kind===kind&&m.state===state).length;
  const waits=messages.filter(m=>m.kind==='SOS'&&m.arrived!==undefined).map(m=>m.arrived-m.created);
  return {outage,slots,policy:deadline?'deadline':'bounded',warnings:count('Warning','At gateway'),sos:count('SOS','At mock server'),
    maxSosMinutes:waits.length?Math.max(...waits):null,farms:count('Farm','At mock server'),expired:messages.filter(m=>m.state==='Expired').length,
    pending:messages.filter(m=>m.state==='Queued').length};
}
function table(){
  const rows=[5,10,14,15,25,30,35].flatMap(t=>[1,3,6].flatMap(s=>[experiment(t,s),experiment(t,s,true)]));
  return [Object.keys(rows[0]),...rows.map(Object.values)].map(row=>row.join(',')).join('\n');
}
if(require.main===module)console.log(table());
module.exports=Object.assign(experiment,{table});
