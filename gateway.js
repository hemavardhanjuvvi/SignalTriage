'use strict';
class Gateway {
  constructor(){
    this.now=0;
    this.online=true;
    this.messages=[];
    this.warning=null;
    this.reading=null;
  }
  get crisis(){return this.warning!==null && this.warning.until>this.now}
  enqueue(kind,body,ttl){
    const m={id:this.messages.length+1,kind,body,until:this.now+ttl,state:'Queued'};
    this.messages.push(m);
    return m;
  }
  sample(value){
    if(!Number.isFinite(value)||value<0||value>100)throw RangeError('Invalid moisture');
    this.reading=value;
    for(const m of this.messages)if(m.kind==='Farm'&&m.state==='Queued')m.state='Replaced';
    return this.enqueue('Farm',value+'% soil moisture',60);
  }
  drill(){
    if(this.messages.some(m=>m.kind==='Warning'&&m.state==='Queued'))return;
    return this.enqueue('Warning','Flood drill · upstream bulletin',15);
  }
  sos(zone){
    if(!['Withheld','North','South'].includes(zone))throw RangeError('Invalid zone');
    return this.enqueue('SOS','Exercise only · zone '+zone,30);
  }
  advance(minutes){
    if(!Number.isSafeInteger(minutes)||minutes<1)throw RangeError('Invalid time');
    this.now+=minutes;
    for(const m of this.messages)if(m.until<=this.now&&m.state==='Queued')m.state='Expired';
  }
  transmit(){
    if(!this.online)return null;
    const ranks={SOS:0,Warning:1,Farm:2};
    const m=this.messages.filter(x=>x.state==='Queued'&&(!this.crisis||x.kind!=='Farm'))
      .sort((a,b)=>ranks[a.kind]-ranks[b.kind]||a.id-b.id)[0];
    if(!m)return null;
    if(m.kind==='Warning'){this.warning=m;m.state='At gateway'}
    else m.state='At mock server';
    return m;
  }
  acknowledge(id){
    const m=this.messages.find(x=>x.id===id);
    if(!this.online||!m||m.kind!=='SOS'||m.state!=='At mock server')return false;
    m.state='Mock receipt';
    return true;
  }
}
if(typeof module!=='undefined')module.exports=Gateway;
