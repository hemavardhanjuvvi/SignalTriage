// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Required Notice: Copyright 2026 Hemavardhan Juvvi (https://github.com/hemavardhanjuvvi)
'use strict';
// Six-byte simulated soil frame: magic, version, village, sequence, moisture, CRC-8.
function crc8(bytes){
  let crc=0;
  for(const byte of bytes){
    crc ^= byte;
    for(let i=0;i<8;i++) crc=((crc<<1)^((crc&128)?7:0))&255;
  }
  return crc;
}
function encodeFrame(site,seq,value){
  if(![site,seq,value].every(Number.isInteger)||site<1||site>3||seq<0||seq>255||value<0||value>100)
    throw RangeError('Invalid sensor field');
  const bytes=[0x4b,1,site,seq,value];
  return [...bytes,crc8(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
}
function decodeFrame(hex){
  if(typeof hex!=='string'||!/^[0-9a-f]{12}$/i.test(hex)) throw Error('Expected 12 hexadecimal digits');
  const [, ,site,seq,value]=hex.match(/../g).map(x=>parseInt(x,16));
  if(encodeFrame(site,seq,value)!==hex.toUpperCase())throw Error('Bad header or checksum');
  return {site,seq,value};
}
if(typeof module!=='undefined')module.exports={encodeFrame,decodeFrame};
