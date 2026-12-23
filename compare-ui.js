// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
let linkData=null,loadId=0;
const svgNS='http://www.w3.org/2000/svg';
function shape(tag,attrs,text){
  const node=document.createElementNS(svgNS,tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  if(text!==undefined)node.textContent=text;
  return node;
}
// 60 minutes as 360 ten-second columns, two pixels each, after a 90 pixel label column.
function timeline(link,results){
  const svg=get('timeline'),colours={'1':'#6da88a',G:'#3f4f6b',P:'#8b6bb0',S:'#b9c2bd',R:'#5b7fd6',X:'#c4574f',N:'#ffffff'};
  const kinds={SOS:'#943b24',Warning:'#d9a23a',Farm:'#175747'};
  svg.replaceChildren();
  get('legend').hidden=false;
  svg.append(shape('text',{x:0,y:15},'Link'));
  for(let i=0;i<link.length;){
    let j=i;while(j<link.length&&link[j]===link[i])j++;
    svg.append(shape('rect',{x:90+2*i,y:4,width:2*(j-i),height:14,fill:colours[link[i]]}));
    i=j;
  }
  results.forEach((r,row)=>{
    const y=34+row*30;
    svg.append(shape('text',{x:0,y:y+13},r.policy));
    svg.append(shape('rect',{x:90,y:y+8,width:720,height:2,fill:'#e4e9e2'}));
    for(const m of r.transfers)svg.append(shape('rect',{x:89+m.second/5,y,width:4,height:18,rx:1,fill:kinds[m.kind]}));
  });
  for(const minute of [0,15,30,45,60])
    svg.append(shape('text',{x:Math.min(90+minute*12,800),y:140,'text-anchor':minute===60?'end':'middle'},minute+' min'));
}
function clearComparison(message){
  get('comparison').replaceChildren();
  get('timeline').replaceChildren();
  get('legend').hidden=true;
  get('jump').disabled=linkData===null;
  put('outcome',message);
  put('causes','');
  put('transfers','');
}
function compare(){
  put('minute',get('begin').value);
  if(linkData===null)return;
  try{
    const {results,seconds,link}=compareLink(linkData,Number(get('begin').value),Number(get('rate').value));
    get('comparison').replaceChildren();
    const fmt=s=>s===null?'—':Math.floor(s/60)+'m '+s%60+'s';
    for(const r of results)tableRow('comparison',[r.policy,r.warnings+'/3',r.sos+'/6',fmt(r.maxSOS),r.farm+'/3',r.expired]);
    const [a,b,c]=results;
    const labels={gateway:'gateway outage',sky:'sky gap',rain:'rain fade',policy:'policy block',measured:'measured loss',unmeasured:'not recorded'};
    put('causes','Shared link · '+fmt(seconds.connected)+' up'+Object.entries(labels).filter(([k])=>seconds[k]).map(([k,v])=>' · '+fmt(seconds[k])+' '+v).join(''));
    const warn=a.warnings===b.warnings?'Both live policies delivered '+a.warnings+' of 3 warnings.':
      'Deadline priority delivered '+b.warnings+' of 3 warnings versus '+a.warnings+' with bounded priority.';
    const delay=a.maxSOS===null||b.maxSOS===null||a.maxSOS===b.maxSOS?'':' Longest delivered SOS wait changed from '+fmt(a.maxSOS)+' to '+fmt(b.maxSOS)+'.';
    put('outcome',warn+delay+' Knowing the contact plan in advance delivered '+(c.warnings+c.sos)+' of 9 SOS and warnings'+(c.sos?', with the last SOS at '+fmt(c.maxSOS):'')+'.');
    timeline(link,results);
    put('transfers',results.map(r=>r.policy+'\n'+(r.transfers.map(m=>fmt(m.second)+' · Village '+m.station+' · '+m.kind).join('\n')||'No transfers')).join('\n\n'));
  }catch(e){clearComparison(e.message)}
}
get('begin').oninput=get('rate').onchange=compare;
get('jump').onclick=()=>{
  const minute=linkData===null?null:firstOutage(linkData);
  if(minute===null)return put('outcome','This trace has no outage that can start a one-hour window.');
  get('begin').value=minute;compare();
};
get('example').onclick=()=>{
  loadId++;
  get('linkFile').value='';
  get('begin').value=0;get('rate').value=1;
  linkData=JSON.stringify({format:'orbithop-link-v1',seconds:10,states:'G'.repeat(60)+'1'.repeat(660)});
  get('jump').disabled=false;
  compare();
};
get('linkFile').onchange=async event=>{
  const request=++loadId,file=event.target.files[0];
  linkData=null;
  clearComparison('Reading trace…');
  try{
    if(!file||file.size>2000000)throw Error('Select an OrbitHop trace or dish history of at most 2 MB.');
    const raw=await file.text();
    if(request!==loadId)return;
    readLink(raw);
    linkData=raw;get('jump').disabled=false;compare();
  }catch(e){if(request===loadId)clearComparison(e.message)}
};
