// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
// How good must a link forecast be before planning with it beats the two live policies?
// The link flips between up and down spells of random length. The forecast is right, except that each
// spell is swapped, with probability "error", for the same minutes of an unrelated random link. At 1 the
// gateway knows only how often the link tends to be up. One shared slot a minute, twelve messages at minute 0.
const {compareLink,contactPlan}=require('./replay');
// mulberry32. A plain linear congruential generator biased these totals by up to 0.15 messages.
function random(seed){
  return ()=>{
    let t=seed=(seed+0x6D2B79F5)|0;
    t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
function link(rnd,up,down,length=60){
  const spells=[];
  for(let on=rnd()<up/(up+down),t=0;t<length;on=!on){
    const n=Math.max(1,Math.round(-Math.log(1-rnd())*(on?up:down)));
    spells.push({on,from:t,to:Math.min(length,t+n)});t+=n;
  }
  return spells;
}
const minutes=spells=>spells.flatMap(s=>Array(s.to-s.from).fill(s.on));
const slots=states=>states.flatMap((on,minute)=>on?[{second:minute*60,minute}]:[]);
function trial(rnd,up,down,errors){
  const spells=link(rnd,up,down),real=minutes(spells),other=minutes(link(rnd,up,down)),luck=spells.map(rnd);
  const text=JSON.stringify({format:'orbithop-link-v1',seconds:10,states:real.map(on=>(on?'1':'S').repeat(6)).join('')+'S'.repeat(360)});
  const live=compareLink(text,0,1).results.slice(0,2);
  const planned=errors.map(e=>contactPlan(slots(real),slots(spells.flatMap((s,k)=>
    (luck[k]<e?other:real).slice(s.from,s.to)))));
  const count=(ts,kind)=>ts.filter(m=>m.kind===kind).length;
  return [...live.map(r=>r.transfers),...planned].map(ts=>[count(ts,'Warning'),count(ts,'SOS')]);
}
const ERRORS=[0,.1,.25,.5,.75,1],LINKS=[[4,6],[8,12],[6,4]];
function forecastStudy(trials=20000){
  const rows=['mean_up_min,mean_down_min,scheduler,warnings_of_3,sos_of_6,total_of_9,standard_error'];
  for(const [up,down] of LINKS){
    const rnd=random(2026),all=Array.from({length:trials},()=>trial(rnd,up,down,ERRORS));
    ['bounded','deadline',...ERRORS.map(e=>'plan_'+Math.round(e*100)+'_percent_wrong')].forEach((name,k)=>{
      const w=all.map(a=>a[k][0]),s=all.map(a=>a[k][1]),mean=x=>x.reduce((p,q)=>p+q,0)/trials;
      const total=w.map((x,i)=>x+s[i]),m=mean(total),se=Math.sqrt(mean(total.map(x=>(x-m)**2))/trials);
      rows.push([up,down,name,mean(w).toFixed(2),mean(s).toFixed(2),m.toFixed(2),se.toFixed(3)].join(','));
    });
  }
  return rows.join('\n');
}
module.exports={forecastStudy,link,trial};
if(require.main===module)console.log(forecastStudy());
