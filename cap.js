// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
// CAP 1.2 (OASIS, ITU-T X.1303) document for a drill bulletin, the format behind India's SACHET.
// Status is always Exercise. Simulated minutes count from an arbitrary drill epoch, 06:00 IST.
const CAP_EPOCH=Date.UTC(2026,0,1,0,30);
function capTime(minute){
  const d=new Date(CAP_EPOCH+minute*60000+330*60000),p=n=>String(n).padStart(2,'0');
  return d.getUTCFullYear()+'-'+p(d.getUTCMonth()+1)+'-'+p(d.getUTCDate())+'T'+p(d.getUTCHours())+':'+p(d.getUTCMinutes())+':00+05:30';
}
function capAlert(message,station){
  if(message?.kind!=='Warning'||![1,2,3].includes(station))throw Error('Choose a village with a drill warning.');
  const esc=s=>String(s).replace(/[<>&'"]/g,c=>'&#'+c.charCodeAt(0)+';');
  const field=(name,value)=>'    <'+name+'>'+esc(value)+'</'+name+'>';
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    '<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">',
    '  <identifier>signaltriage-drill-v'+station+'-'+message.id+'</identifier>',
    '  <sender>drill@signaltriage.invalid</sender>',
    '  <sent>'+capTime(message.created)+'</sent>',
    '  <status>Exercise</status>',
    '  <msgType>Alert</msgType>',
    '  <scope>Public</scope>',
    '  <note>SignalTriage training simulator. Synthetic drill, not a real warning.</note>',
    '  <info>',
    field('language','en-IN'),field('category','Met'),field('event','Flood drill'),field('responseType','Prepare'),
    field('urgency','Immediate'),field('severity','Severe'),field('certainty','Likely'),
    field('expires',capTime(message.until)),field('headline','EXERCISE · '+message.body),
    field('description','Practice bulletin for Village 0'+station+'. Gateway state: '+message.state+'.'),
    '    <area>',
    '      <areaDesc>Village 0'+station+' (synthetic)</areaDesc>',
    '    </area>',
    '  </info>',
    '</alert>'].join('\n');
}
if(typeof module!=='undefined')module.exports={capAlert,capTime};
