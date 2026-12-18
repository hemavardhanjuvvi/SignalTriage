'use strict';
const Engine=typeof module==='undefined'?Gateway:require('./gateway');
const codec=typeof module==='undefined'?{encodeFrame,decodeFrame}:require('./codec');

class Lab {
  constructor(){
    this.nodes=Array.from({length:3},()=>new Engine());
    this.events=[];
    this.cursor=0;
    this.deadline=false;
  }
  get now(){return this.nodes[0].now}
  run(site,action,arg=null){
    if(this.events.length>=2500)throw Error('Exercise full. Export and reset.');
    const g=this.nodes[site-1];
    if(!Number.isInteger(site)||!g||typeof action!=='string')throw Error('Unknown station or action');
    if(!['tick','sample','frame','receipt','sos'].includes(action)&&arg!==null)throw Error('Unexpected argument');
    let result;
    switch(action){
      case 'tick':
        for(const n of this.nodes)n.advance(arg);
        break;
      case 'policy': this.deadline=!this.deadline;break;
      case 'link': g.online=!g.online;break;
      case 'sample': result=g.sample(arg);break;
      case 'frame': {
        const packet=codec.decodeFrame(arg);
        if(packet.site!==site)throw Error('Frame belongs to another station');
        const delta=(packet.seq-g.sequence+256)%256;
        if(g.sequence!==null&&(delta===0||delta>=128))throw Error('Duplicate or out-of-order frame');
        result=g.sample(packet.value);
        g.sequence=packet.seq;
        break;
      }
      case 'drill': result=g.drill();break;
      case 'sos': result=g.sos(arg);break;
      case 'send': result=g.transmit(this.deadline);break;
      case 'receipt':
        if(!g.acknowledge(arg))throw Error('Receipt unavailable');
        break;
      case 'slot':
        // A shared slot moves at most one message. Skip disconnected or blocked sites.
        for(let i=0;i<3;i++){
          const index=(this.cursor+i)%3;
          result=this.nodes[index].transmit(this.deadline);
          if(result){
            this.cursor=(index+1)%3;
            break;
          }
        }
        break;
      default: throw Error('Unknown action');
    }
    this.events.push([site,action,arg]);
    return result;
  }
  save(){return JSON.stringify({version:1,events:this.events})}
  static load(json){
    if(typeof json!=='string'||json.length>150000)throw Error('Invalid exercise size');
    const data=JSON.parse(json);
    if(data?.version!==1||!Array.isArray(data.events))throw Error('Unsupported exercise');
    const lab=new Lab();
    for(const entry of data.events){
      if(!Array.isArray(entry)||entry.length!==3||entry[2]===undefined)throw Error('Invalid event');
      lab.run(...entry);
    }
    return lab;
  }
  report(){
    return this.nodes.map((g,i)=>{
      const all=g.messages, delivered=all.filter(m=>m.arrived!==undefined);
      const delays=delivered.map(m=>m.arrived-m.created).sort((a,b)=>a-b);
      return {station:i+1,queued:all.filter(m=>m.state==='Queued').length,delivered:delivered.length,
        expired:all.filter(m=>m.state==='Expired').length,replaced:all.filter(m=>m.state==='Replaced').length,
        expiredSOS:all.filter(m=>m.kind==='SOS'&&m.state==='Expired').length,
        awaitingReceipt:all.filter(m=>m.kind==='SOS'&&m.state==='At mock server').length,
        p95Minutes:delays[Math.ceil(delays.length*.95)-1]??null};
    });
  }
  static scenario(minutes=10){
    const lab=new Lab();
    for(let s=1;s<=3;s++){
      lab.run(s,'link');
      lab.run(s,'sample',s*12);
      lab.run(s,'drill');
      for(let i=0;i<s;i++)lab.run(s,'sos','Withheld');
    }
    lab.run(1,'tick',minutes);
    for(let s=1;s<=3;s++)lab.run(s,'link');
    return lab;
  }
}
if(typeof module!=='undefined')module.exports=Lab;
