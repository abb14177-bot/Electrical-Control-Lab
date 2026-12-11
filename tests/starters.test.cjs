const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const Starters=runInNewContext(['faults','network','starters'].map(file=>
  readFileSync(require.resolve('../'+file+'.js'),'utf8')).join('\n')+'\nStarters');
const state=(change={})=>({power:true,control:true,isolated:false,fault:'none',on:{},elapsed:0,...change});
const reverse=Starters.design('reverse'), star=Starters.design('star');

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
