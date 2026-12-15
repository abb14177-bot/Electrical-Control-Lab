const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const C=runInNewContext(['faults','network','controls'].map(f=>readFileSync(require.resolve('../'+f+'.js'),'utf8')).join('\n')+'\nControls');
const state={fault:'none',target:false,level:'middle',filling:false,percent:50};
test('PNP feeds the digital input only with detection and an intact signal wire',()=>{
  const c=C.design('sensor'), active={...state,target:true}, failed={...active,fault:'signal'};
  assert.equal(c.inspect(state).on,false);
  assert.equal(c.inspect(active).on,true);
  assert.equal(c.inspect(failed).read('D','B1.BK','PS.0V'),'24.00 V DC');
  assert.equal(c.inspect(failed).read('D','PLC.I0','PLC.COM0'),'0.00 V DC');
  assert.equal(c.inspect({...active,fault:'sensor'}).on,false);
  assert.equal(c.inspect(active).read('D','PLC.+','PLC.−'),'24.00 V DC');
  assert.equal(c.inspect(active).read('D','PLC.I0','PLC.COM0'),'24.00 V DC');
  assert.equal(c.inspect({...active,isolated:true}).read('C','B1.BN','B1.BK'),'OL');
});
test('tank starts low, holds through the middle and stops at the high level',()=>{
  const c=C.design('level');
  const low=c.settle({...state,level:'low'});
  const middle=c.settle({...low,level:'middle'});
  assert.equal(c.inspect(low).on,true);
  assert.equal(c.inspect(middle).on,true);
  assert.equal(c.inspect(low).read('D','PLC.COM1','PLC.Q0'),'0.00 V DC');
  assert.equal(c.inspect(low).read('D','H1.+','H1.−'),'24.00 V DC');
  assert.equal(c.settle({...middle,level:'high'}).filling,false);
  assert.equal(c.settle({...middle,level:'high',fault:'highWire'}).filling,true);
  assert.equal(c.settle({...state,level:'low',fault:'lowWire'}).filling,false);
  assert.equal(c.inspect({...low,fault:'lamp'}).on,false);
  const off=c.inspect({...state,level:'high'});
  assert.equal(off.read('D','PLC.COM1','PLC.Q0'),'24.00 V DC');
  assert.equal(off.read('D','H1.+','H1.−'),'0.00 V DC');
  assert.equal(c.inspect({...low,isolated:true}).read('C','PLC.COM1','PLC.Q0'),'OL');
});
test('loop gives 1–5 V with 250 Ω, localizes an open and recognizes a wrong shunt',()=>{
  const c=C.design('loop');
  const v=(change={})=>c.inspect({...state,...change}).read('D','AI.+','AI.−');
  assert.equal(v({percent:0}),'1.00 V DC');
  assert.equal(v(),'3.00 V DC');
  assert.equal(v({percent:100}),'5.00 V DC');
  assert.equal(v({fault:'loopOpen'}),'0.00 V DC');
  assert.equal(v({fault:'lowSignal'}),'1.00 V DC');
  assert.equal(v({fault:'shunt'}),'1.20 V DC');
  assert.equal(c.inspect({...state,isolated:true,fault:'shunt'}).read('R','AI.+','AI.−'),'100.0 Ω');
});

test('DC reads signed voltage and no AC component',()=>{
  const c=C.design('loop'), n=c.inspect(state);
  assert.equal(n.read('D','AI.−','AI.+'),'-3.00 V DC');
  assert.equal(n.read('V','AI.−','AI.+'),'0.0 V');
});
