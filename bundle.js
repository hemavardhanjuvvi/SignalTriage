// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
// Bundle Protocol version 7 (RFC 9171) encoding of drill messages, so the same traffic can be fed to
// delay-tolerant networking stacks such as µD3TN, dtn7 or ION. Each bundle is an indefinite CBOR array
// holding a primary block and a payload block, both protected by CRC-16/X.25. Payloads carry the
// message type and the word Exercise only; zone choices are never exported.
const DTN_EPOCH=Date.UTC(2000,0,1),DRILL_EPOCH=Date.UTC(2026,0,1,0,30);
function crc16x25(bytes){
  let crc=0xffff;
  for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0x8408:crc>>>1}
  return (crc^0xffff)&0xffff;
}
function head(major,n){
  if(n<24)return [major<<5|n];
  if(n<256)return [major<<5|24,n];
  if(n<65536)return [major<<5|25,n>>8,n&255];
  if(n<2**32)return [major<<5|26,n>>>24,n>>16&255,n>>8&255,n&255];
  const hi=Math.floor(n/2**32),lo=n>>>0;
  return [major<<5|27,hi>>>24,hi>>16&255,hi>>8&255,hi&255,lo>>>24,lo>>16&255,lo>>8&255,lo&255];
}
// Deterministic CBOR for the few types a bundle needs: unsigned integers, text, bytes and arrays.
function cbor(v){
  if(Number.isSafeInteger(v)&&v>=0)return head(0,v);
  if(typeof v==='string'){const b=[...new TextEncoder().encode(v)];return [...head(3,b.length),...b]}
  if(v instanceof Uint8Array)return [...head(2,v.length),...v];
  if(Array.isArray(v))return [...head(4,v.length),...v.flatMap(cbor)];
  throw TypeError('Unsupported CBOR value');
}
function block(fields){
  const zeroed=cbor([...fields,new Uint8Array(2)]),crc=crc16x25(zeroed);
  return cbor([...fields,new Uint8Array([crc>>8,crc&255])]);
}
const eid=path=>[1,'//'+path];
function bundle(message,station){
  if(!message||![1,2,3].includes(station)||!['SOS','Warning','Farm'].includes(message.kind))throw Error('Invalid message');
  const service={SOS:'sos',Warning:'warning',Farm:'soil'}[message.kind];
  const village='signaltriage-v'+station;
  const [source,destination]=message.kind==='Warning'?['bulletin-server/drill',village+'/warning']:[village+'/'+service,'mock-server/'+service];
  const created=DRILL_EPOCH+message.created*60000-DTN_EPOCH;
  // Bundle must not be fragmented (0x04). No status reports are requested.
  const primary=block([7,4,1,eid(destination),eid(source),[1,0],[created,message.id],(message.until-message.created)*60000]);
  const text=JSON.stringify({kind:message.kind,village:station,exercise:true,note:'Exercise only'});
  const payload=block([1,1,0,1,new TextEncoder().encode(text)]);
  return Uint8Array.from([0x9f,...primary,...payload,0xff]);
}
// RFC 8742 CBOR sequence: bundles concatenated with no framing.
function bundles(messages,station){
  return Uint8Array.from(messages.flatMap(m=>[...bundle(m,station)]));
}
if(typeof module!=='undefined')module.exports={bundle,bundles,crc16x25,cbor,DTN_EPOCH,DRILL_EPOCH};
