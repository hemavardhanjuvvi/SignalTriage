'use strict';
let gateway=new Gateway();
const get=id=>document.getElementById(id);
const put=(id,text)=>get(id).textContent=text;
function render(note){
 const g=gateway;
 put('clock','T + '+g.now+' min / Link '+(g.online?'online':'offline'));
 put('heading',g.crisis?'Flood drill active':'Everyday mode');
 get('banner').classList.toggle('active',g.crisis);
 put('summary',g.crisis?'Test warning received. Farm uploads paused for '+(g.warning.until-g.now)+' more min.':'No active warning at this gateway. This is not an all-clear.');
 put('link',g.online?'Disconnect link':'Reconnect link');
 put('local',g.reading===null?'Record a sample to see the local alert.':'Last sample '+g.reading+'% · '+(g.reading<25?'Below demo threshold':'Within demo range'));
 put('count',g.messages.filter(m=>m.state==='Queued').length+' queued');
 put('notice',note);
 get('rows').replaceChildren();
 for(const m of [...g.messages].reverse()){
   const row=get('rows').insertRow();
   for(const text of [m.id,m.kind,m.body,m.state,m.state==='Queued'?(m.until-g.now)+' min':'—'])row.insertCell().textContent=text;
   if(m.kind==='SOS'&&m.state==='At mock server'){
     const button=document.createElement('button');button.textContent='Return mock receipt';
     button.disabled=!g.online;
     button.onclick=()=>{if(g.acknowledge(m.id))render('Mock receipt returned for #'+m.id)};
     row.cells[3].append(' ',button);
   }
 }
}
get('soil').oninput=()=>put('value',get('soil').value+'%');
get('sample').onclick=()=>{gateway.sample(+get('soil').value);render('Latest sample queued. Older pending readings are replaced.')};
get('sos').onclick=()=>{gateway.sos(get('zone').value);get('zone').selectedIndex=0;render('Practice SOS queued locally. No emergency service contacted.')};
get('drill').onclick=()=>render(gateway.drill()?'Bulletin waiting at mock server.':'A bulletin is already waiting.');
get('link').onclick=()=>{gateway.online=!gateway.online;render(gateway.online?'Link restored. Transfer pending messages manually.':'Transfers blocked. Local readings still work.')};
get('tick').onclick=()=>{gateway.advance(5);render('Time advanced. Check history for expired messages.')};
get('send').onclick=()=>{const m=gateway.transmit();render(!gateway.online?'Offline. Nothing transferred.':m?'Transferred #'+m.id+' · '+m.state:'No eligible messages.')};
get('reset').onclick=()=>{gateway=new Gateway();get('soil').value=22;get('soil').oninput();get('zone').selectedIndex=0;render('Exercise reset.')};
render('Start by recording a field reading or queuing a test warning.');
