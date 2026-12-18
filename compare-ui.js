'use strict';
let linkData=null,loadId=0;
function clearComparison(message){
  get('comparison').replaceChildren();
  put('outcome',message);
  put('causes','');
  put('transfers','');
}
function compare(){
  put('minute',get('begin').value);
  if(linkData===null)return;
  try{
    const {results,seconds}=compareLink(linkData,Number(get('begin').value),Number(get('rate').value));
    get('comparison').replaceChildren();
    const fmt=s=>s===null?'—':Math.floor(s/60)+'m '+s%60+'s';
    for(const r of results)tableRow('comparison',[r.policy,r.warnings+'/3',r.sos+'/6',fmt(r.maxSOS),r.farm+'/3',r.expired]);
    const [a,b]=results;
    put('causes','Shared link · '+fmt(seconds.connected)+' up · '+fmt(seconds.gateway)+' gateway outage · '+fmt(seconds.sky)+' sky gap · '+fmt(seconds.policy)+' policy block');
    const delay=a.maxSOS===null||b.maxSOS===null?'': ' Longest delivered SOS wait changed from '+fmt(a.maxSOS)+' to '+fmt(b.maxSOS)+'.';
    put('outcome','Deadline priority delivered '+b.warnings+' of 3 warnings versus '+a.warnings+' with bounded priority.'+delay);
    put('transfers',results.map(r=>r.policy+'\n'+(r.transfers.map(m=>fmt(m.second)+' · Village '+m.station+' · '+m.kind).join('\n')||'No transfers')).join('\n\n'));
  }catch(e){clearComparison(e.message)}
}
get('begin').oninput=get('rate').onchange=compare;
get('example').onclick=()=>{
  loadId++;
  get('linkFile').value='';
  get('begin').value=0;get('rate').value=1;
  linkData=JSON.stringify({format:'vyom-link-v1',seconds:10,states:'G'.repeat(60)+'1'.repeat(660)});
  compare();
};
get('linkFile').onchange=async event=>{
  const request=++loadId,file=event.target.files[0];
  linkData=null;
  clearComparison('Reading trace…');
  try{
    if(!file||file.size>4096)throw Error('Select a Vyom trace of at most 4 KB.');
    const raw=await file.text();
    if(request!==loadId)return;
    readLink(raw);
    linkData=raw;compare();
  }catch(e){if(request===loadId)clearComparison(e.message)}
};
