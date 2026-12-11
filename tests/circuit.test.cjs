const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {test} = require('node:test');

const DOL = runInNewContext(['faults','network','circuit'].map(f=>readFileSync(require.resolve('../'+f+'.js'),'utf8')).join('\n') + '\nDOL');
const healthy = {power:true, control:true, isolated:false, fault:'none', km:false};
const state = (changes = {}) => ({...healthy, ...changes});
const read = (mode, a, b, changes) => DOL.snapshot(state(changes)).measure(mode,a,b);

test('nominal AC supply, source separation and open output', () => {
  assert.equal(read('V','P0','P1'), '400.0 V');
  assert.equal(read('V','P1','N'), '230.9 V');
  assert.equal(read('V','L','N'), '230.0 V');
  assert.equal(read('V','P0','L'), '0.9 V');
  assert.equal(read('V','M0','PE'), 'FLOAT');
  assert.equal(read('V','M0','M1'), '0.0 V');
  assert.equal(read('V','f','N',{power:false}), '230.0 V');
  assert.equal(read('V','K0','K1',{control:false}), '400.0 V');
});

test('START, seal-in, STOP, trip, and independent power breaker', () => {
  assert.equal(DOL.energized(state()), false);
  assert.equal(DOL.energized(state({held:true})), true);
  assert.equal(DOL.energized(state({km:true})), true);
  assert.equal(DOL.energized(state({km:true, power:false})), false);
  assert.equal(DOL.energized(state({held:true, power:false})), false);
  assert.equal(read('V','f','N',{power:false}), '230.0 V');
  assert.equal(read('V','f','permit',{power:false,held:true}), '230.0 V');
  assert.equal(DOL.snapshot(state({power:false})).running, false);
  assert.equal(DOL.snapshot(state({km:true})).running, true);
  for (const change of [{stopHeld:true},{trip:true},{control:false},{isolated:true}]) {
    assert.equal(DOL.energized(state({km:true, ...change})), false);
  }
});

test('hidden control faults and dry contacts', () => {
  for (const fault of ['fuse','stop','start','coil','neutral','ol']) {
    assert.equal(DOL.energized(state({held:true, fault})), false, fault);
  }
  assert.equal(DOL.energized(state({held:true,fault:'aux'})), true);
  assert.equal(DOL.energized(state({km:true,fault:'aux'})), false);
  assert.equal(read('V','A1','N'), 'FLOAT');
  assert.equal(read('V','a','r',{held:true,fault:'coil'}), '230.0 V');
  assert.equal(read('V','s','o',{fault:'ol',held:true}), '230.0 V');
  assert.equal(read('C','97','98',{isolated:true,trip:true}), '● BEEP');
  assert.equal(read('C','97','98',{isolated:true}), 'OL');
  assert.equal(read('C','97','98',{isolated:true,fault:'ol'}), 'OL');
  assert.equal(read('C','s','o',{isolated:true,fault:'ol'}), 'OL');
  assert.equal(read('C','s','o',{isolated:true,trip:true}), 'OL');
  assert.equal(read('C','21','22',{isolated:true}), '● BEEP');
});

test('lost phase, open pole, and winding backfeed', () => {
  for (const fault of ['phase','pole']) {
    assert.equal(DOL.energized(state({held:true,fault})), true);
    assert.equal(DOL.snapshot(state({km:true,fault})).running, false);
    assert.equal(read('V','M1','PE',{km:true,fault}), '115.5 V');
    assert.equal(read('V','M0','M1',{km:true,fault}), '200.0 V');
    assert.equal(read('T','M1',null,{km:true,fault}), '● LIVE');
  }
  assert.equal(read('V','K1','T1',{km:true,fault:'pole'}), '346.4 V');
});

test('ohms, continuity, DC average and tester', () => {
  assert.equal(read('R','a','r'), 'ISOLATE!');
  assert.equal(read('R','a','r',{isolated:true}), '3200.0 Ω');
  assert.equal(read('R','a','r',{isolated:true,fault:'coil'}), 'OL');
  assert.equal(read('R','M0','M1',{isolated:true}), '24.0 Ω');
  assert.equal(read('D','P0','P1'), '0.0 V DC');
  assert.equal(read('T','P0'), '● LIVE');
  assert.equal(read('T','N'), '○');
  assert.equal(read('T','21'), 'FLOAT');
  assert.equal(read('T','P0',null,{isolated:true}), '○');
});

test('finite connection resistance creates a load-dependent voltage drop',()=>{
  const stateUnderLoad={held:true,activeFaults:['weakContact']};
  assert.equal(read('V','q','f',stateUnderLoad),'76.7 V');
  assert.equal(read('V','a','r',stateUnderLoad),'153.3 V');
  assert.equal(read('V','q','f',{activeFaults:['weakContact']}),'0.0 V');
  assert.equal(DOL.energized(state(stateUnderLoad)),false);
  assert.equal(read('R','q','f',{isolated:true,activeFaults:['weakContact']}),'1600.0 Ω');
});

test('simultaneous fuse and neutral opens can be isolated independently',()=>{
  const both={isolated:true,activeFaults:['fuse','neutral']};
  assert.equal(read('C','q','f',both),'OL');
  assert.equal(read('C','r','N',both),'OL');
  assert.equal(read('C','q','f',{...both,activeFaults:['neutral']}),'● BEEP');
  assert.equal(read('C','r','N',{...both,activeFaults:['fuse']}),'● BEEP');
});
