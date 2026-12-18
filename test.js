const test=require('node:test'),assert=require('node:assert/strict'),Gateway=require('./gateway');
test('offline drill cannot activate gateway, delayed warning keeps original expiry',()=>{
 const g=new Gateway();g.online=false;g.drill();assert.equal(g.transmit(),null);assert(!g.crisis);
 g.advance(10);g.online=true;g.transmit();assert(g.crisis);g.advance(5);assert(!g.crisis);
});
test('SOS precedes warning, farm waits until expiry',()=>{
 const g=new Gateway(),f=g.sample(20),w=g.drill(),s=g.sos('Withheld');
 assert.equal(g.transmit(),s);assert.equal(g.transmit(),w);assert.equal(g.transmit(),null);
 g.advance(15);assert.equal(g.transmit(),f);
});
test('receipt requires transfer and connectivity and cannot repeat',()=>{
 const g=new Gateway(),s=g.sos('North');assert(!g.acknowledge(s.id));g.transmit();
 g.online=false;assert(!g.acknowledge(s.id));g.online=true;assert(g.acknowledge(s.id));assert(!g.acknowledge(s.id));
});
test('stale alerts and SOS never transfer',()=>{
 const g=new Gateway();g.drill();g.sos('South');g.advance(30);assert.equal(g.transmit(),null);assert(g.messages.every(m=>m.state==='Expired'));
});
test('bad input rejected and latest sample replaces pending sample',()=>{
 const g=new Gateway();assert.throws(()=>g.sos('address'));assert.throws(()=>g.sample(NaN));assert.throws(()=>g.advance(-5));
 const old=g.sample(10),newest=g.sample(50);assert.equal(old.state,'Replaced');assert.equal(g.transmit(),newest);
});
