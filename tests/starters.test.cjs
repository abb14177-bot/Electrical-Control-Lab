const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const Starters=runInNewContext(['faults','network','starters'].map(file=>
  readFileSync(require.resolve('../'+file+'.js'),'utf8')).join('\n')+'\nStarters');
const state=(change={})=>({power:true,control:true,isolated:false,fault:'none',on:{},elapsed:0,...change});
const reverse=Starters.design('reverse'), star=Starters.design('star');

test('reversing starter uses 230 V command relays and latches through contactor feedback',()=>{
  for(const [held,opposite,relay,lockout,contactor] of [
    ['forward','reverse','KAF','KR','KF'],
    ['reverse','forward','KAR','KF','KR']
  ]){
    const direction=held+'Relay', oppositeDirection=opposite+'Relay';
    const pickedUp=reverse.settle(state({held}));
    assert.equal(pickedUp.on[direction],true);
    assert.equal(pickedUp.on[oppositeDirection],false);
    const sealed=reverse.settle({...pickedUp,held:null});
    const live=reverse.inspect(sealed);
    assert.equal(sealed.on[direction],true);
    assert.equal(live.read('V',relay+'.A1',relay+'.A2'),'230.0 V');
    assert.equal(live.read('V',relay+'.13',relay+'.14'),'0.0 V');
    assert.equal(live.read('V',contactor+'.A1',contactor+'.A2'),'230.0 V');
    assert.equal(live.read('V',lockout+'.21',lockout+'.22'),'0.0 V');
    const blocked=reverse.settle({...sealed,held:opposite});
    assert.equal(blocked.on[oppositeDirection],false);
    assert.equal(blocked.on[opposite],false);
  }
});

test('an open relay coil and an open relay contact are distinguishable by measurements',()=>{
  const coil=reverse.settle(state({held:'forward',fault:'forwardRelayCoil'}));
  const coilReading=reverse.inspect(coil);
  assert.equal(coil.on.forwardRelay,false);
  assert.equal(coilReading.motion,'STOP');
  assert.equal(coilReading.read('V','KAF.A1','KAF.A2'),'230.0 V');
  assert.equal(reverse.inspect(reverse.settle({...coil,isolated:true})).read('R','KAF.A1','KAF.A2'),'OL');
  assert.equal(reverse.inspect(state({isolated:true})).read('R','KAF.A1','KAF.A2'),'3200.0 Ω');
  const contact=reverse.settle(state({held:'reverse',fault:'reverseRelayContact'}));
  const contactReading=reverse.inspect(contact);
  assert.equal(contact.on.reverseRelay,true);
  assert.equal(contactReading.motion,'STOP');
  assert.equal(contactReading.read('V','KAR.A1','KAR.A2'),'230.0 V');
  assert.equal(contactReading.read('V','KAR.13','KAR.14'),'230.0 V');
  assert.equal(contactReading.read('V','KR.A1','KR.A2'),'0.0 V');
});

test('forward and reverse swap L1/L3, seal in, and interlock',()=>{
  const f=reverse.settle(state({held:'forward'}));
  assert.equal(reverse.inspect(f).motion,'FWD');
  assert.equal(reverse.inspect(f).read('V','X1.L1','M1.U1'),'0.0 V');
  const blocked=reverse.settle({...f,held:'reverse'});
  assert.equal(blocked.on.reverse,false);
  assert.equal(reverse.inspect(blocked).motion,'FWD');
  const stopped=reverse.settle({...blocked,held:null,stopHeld:true});
  assert.equal(reverse.inspect(stopped).motion,'STOP');
  const r=reverse.settle({...stopped,stopHeld:false,held:'reverse'});
  assert.equal(reverse.inspect(r).motion,'REV');
  assert.equal(reverse.inspect(r).read('V','X1.L3','M1.U1'),'0.0 V');
  assert.equal(reverse.inspect(r).read('V','X1.L1','M1.W1'),'0.0 V');
  assert.equal(reverse.inspect(reverse.settle({...r,held:null})).motion,'REV');
  const cut=reverse.settle({...r,held:null,power:false});
  assert.equal(reverse.inspect(reverse.settle({...cut,power:true})).motion,'STOP');
});

test('reversing starter phases stay in order on KF and swap only L1/L3 on KR',()=>{
  const channels=[
    ['1L1','2T1','U1'],
    ['3L2','4T2','V1'],
    ['5L3','6T3','W1']
  ];
  for(const [held,id,phases] of [
    ['forward','KF',['L1','L2','L3']],
    ['reverse','KR',['L3','L2','L1']]
  ]){
    const live=reverse.inspect(reverse.settle(state({held})));
    for(const [i,[input,output,motor]] of channels.entries()){
      const source='X1.'+phases[i];
      assert.equal(live.read('V',source,'FR1.'+input),'0.0 V');
      assert.equal(live.read('V',source,'FR1.'+output),'0.0 V');
      assert.equal(live.read('V',source,'M1.'+motor),'0.0 V');
      assert.equal(live.read('V','M1.'+motor,'M1.'+channels[(i+1)%3][2]),'400.0 V');
    }
    assert.equal(live.read('V',id+'.A1',id+'.A2'),'230.0 V');
  }
});

test('reversing starter disconnects control on STOP, FR1 trip, or either breaker',()=>{
  for(const held of ['forward','reverse']){
    const running=reverse.settle(state({held}));
    for(const command of [{stopHeld:true},{trip:true},{power:false},{control:false}]){
      const stopped=reverse.settle({...running,...command,held:null});
      assert.equal(reverse.inspect(stopped).motion,'STOP');
      assert.equal(stopped.on.forward,false);
      assert.equal(stopped.on.reverse,false);
      assert.equal(stopped.on.forwardRelay,false);
      assert.equal(stopped.on.reverseRelay,false);
      const restored=reverse.settle({...stopped,stopHeld:false,trip:false,power:true,control:true});
      assert.equal(reverse.inspect(restored).motion,'STOP');
    }
  }
  const powerOff=reverse.inspect(state({power:false}));
  const controlOff=reverse.inspect(state({control:false}));
  assert.equal(powerOff.read('V','FU1.2','X1.N'),'230.0 V');
  assert.equal(controlOff.read('V','QF1.2T1','QF1.4T2'),'400.0 V');
});

test('motor PE has continuity to protective earth and stays separate from neutral',()=>{
  for(const lab of [reverse,star]){
    const isolated=lab.inspect(state({isolated:true}));
    assert.equal(isolated.read('R','X1.PE','M1.PE'),'0.0 Ω');
    assert.equal(isolated.read('C','X1.N','M1.PE'),'OL');
    assert.equal(isolated.read('C','M1.U1','M1.PE'),'OL');
  }
});

test('star, open transition and delta use actual winding voltages',()=>{
  const y=star.settle(state({held:'main'}));
  assert.equal(star.inspect(y).motion,'Y');
  assert.equal(star.inspect(y).read('V','M1.U1','M1.U2'),'230.9 V');
  const gap=star.settle({...y,held:null,elapsed:3000});
  assert.equal(gap.on.main,true);
  assert.equal(gap.on.star,false);
  assert.equal(gap.on.delta,false);
  assert.equal(star.inspect(gap).read('V','M1.U1','M1.U2'),'0.0 V');
  const d=star.settle({...gap,elapsed:3100});
  assert.equal(d.on.star,false);
  assert.equal(d.on.delta,true);
  assert.equal(star.inspect(d).motion,'Δ');
  assert.equal(star.inspect(d).read('V','M1.U1','M1.U2'),'400.0 V');
  assert.equal(star.inspect(star.settle({...d,trip:true})).motion,'STOP');
});

test('RE22R1QMQ uses A3–A2 at 230 V with the 400 V input A1 unconnected',()=>{
  const y=star.settle(state({held:'main'}));
  assert.equal(y.on.timer,true);
  assert.equal(star.inspect(y).read('V','KT.A3','KT.A2'),'230.0 V');
  assert.equal(star.inspect(y).read('V','KT.A1','KT.A2'),'FLOAT');
  assert.equal(star.inspect(y).read('V','KT.15','KT.18'),'0.0 V');
  // The opposite interlock opens the remaining path to neutral for the idle output.
  assert.equal(star.inspect(y).read('V','KT.15','KT.28'),'FLOAT');
  const delta=star.inspect(star.settle({...y,held:null,elapsed:3100}));
  assert.equal(delta.read('V','KT.15','KT.18'),'FLOAT');
  assert.equal(delta.read('V','KT.15','KT.28'),'0.0 V');
  const open=star.settle(state({held:'main',fault:'timerCoil'}));
  assert.equal(open.on.timer,false);
  assert.equal(star.inspect(open).read('V','KT.A3','KT.A2'),'230.0 V');
  assert.equal(star.inspect(open).motion,'STOP');
});

test('faults give distinct measurable symptoms',()=>{
  const open=reverse.settle(state({held:'reverse',fault:'reverseCoil'}));
  assert.equal(open.on.reverse,false);
  assert.equal(reverse.inspect(open).read('V','KR.A1','KR.A2'),'230.0 V');
  const button=reverse.settle(state({held:'reverse',fault:'reverseStart'}));
  assert.equal(reverse.inspect(button).read('V','KR.A1','KR.A2'),'0.0 V');
  const phase=reverse.settle(state({held:'forward',fault:'phase'}));
  assert.equal(reverse.inspect(phase).motion,'STOP');
  assert.equal(reverse.inspect(phase).read('V','M1.V1','X1.PE'),'115.5 V');
  const stuck=star.settle(state({held:'main',fault:'timerStuck',elapsed:6000}));
  assert.equal(star.inspect(stuck).motion,'Y');
  const output=star.settle(state({held:'main',fault:'timerOutput',elapsed:6000}));
  assert.equal(star.inspect(output).motion,'STOP');
  assert.equal(star.inspect(output).read('V','KT.15','KT.28'),'230.0 V');
});

test('single-pole tester, continuity, and source isolation',()=>{
  assert.equal(reverse.inspect(state()).read('T','X1.L2'),'● LIVE');
  assert.equal(reverse.inspect(state()).read('T','X1.PE'),'○');
  assert.equal(reverse.inspect(state()).read('C','FR1.95','FR1.96'),'ISOLATE!');
  const isolated=state({isolated:true});
  assert.equal(reverse.inspect(isolated).read('T','X1.L2'),'○');
  assert.equal(reverse.inspect(isolated).read('C','FR1.95','FR1.96'),'● BEEP');
  assert.equal(reverse.inspect({...isolated,trip:true}).read('C','FR1.97','FR1.98'),'● BEEP');
  assert.equal(reverse.inspect({...isolated,fault:'overloadContact'}).read('C','FR1.97','FR1.98'),'OL');
  assert.equal(star.inspect(isolated).read('R','M1.U1','M1.U2'),'12.0 Ω');
});

test('every hidden fault settles without simultaneous power contactors',()=>{
  for(const [lab,commands] of [[reverse,['forward','reverse']],[star,['main']]]){
    for(const fault of Object.keys(lab.faults)){
      let current=lab.settle(state({fault}));
      for(const held of commands){
        current=lab.settle({...current,held});
        current=lab.settle({...current,held:null,elapsed:0});
        for(const elapsed of [3000,3100]){
          current=lab.settle({...current,elapsed});
          assert.equal(Boolean(current.on.forward&&current.on.reverse),false,fault);
          assert.equal(Boolean(current.on.star&&current.on.delta),false,fault);
          assert.notEqual(lab.inspect(current).read('V','X1.L1','X1.L2'),'SHORT',fault);
        }
        current=lab.settle({...current,stopHeld:true});
        assert.equal(lab.inspect(current).motion,'STOP',fault);
        current=lab.settle({...current,stopHeld:false,elapsed:0});
      }
    }
  }
});
