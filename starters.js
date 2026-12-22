const Starters = (() => {
  const phaseNames=['L1','L2','L3'];
  const powerIn=['1L1','3L2','5L3'], powerOut=['2T1','4T2','6T3'];
  const motorIn=['U1','V1','W1'], motorOut=['U2','V2','W2'];
  const feeds={ 'X1.L':[230,0], 'X1.N':[0,0], 'X1.PE':[0,0] };
  phaseNames.forEach((phase,i)=>{
    const angle=-i*2*Math.PI/3;
    feeds['X1.'+phase]=[400/Math.sqrt(3)*Math.cos(angle),400/Math.sqrt(3)*Math.sin(angle)];
  });
  const ids={ forward:'KF',reverse:'KR',main:'KM',star:'KY',delta:'KD',timer:'KT' };

  function design(kind) {
    const reversing=kind==='reverse';
    const devices=[];
    const wires=[];
    const components=[];
    function device(id,label,pins,photo) {
      devices.push({id,label,pins,photo});
    }
    function wire(a,b,group='control',fault) { wires.push({a,b,group,fault}); }
    function contact(a,b,enabled) { components.push({a,b,enabled,r:0}); }
    function coil(id,key,fault,input='A1') {
      components.push({a:id+'.'+input,b:id+'.A2',enabled:s=>!Faults.active(s,fault),r:3200,key});
      wire(id+'.A2','X1.N');
    }
    function poles(id,key) {
      for(const [i,pin] of powerIn.entries()){
        contact(id+'.'+pin,id+'.'+powerOut[i],s=>s.on[key]&&!(Faults.active(s,'pole')&&i===1&&key===(reversing?'reverse':'delta')));
      }
    }
    function contactor(key,label) {
      const id=ids[key];
      device(id,label,[...powerIn,...powerOut,'A1','A2','13','14','21','22'],'KM1');
      poles(id,key);
      coil(id,key,key+'Coil');
      contact(id+'.13',id+'.14',s=>s.on[key]&&!(Faults.active(s,'hold')&&key===(reversing?'forward':'main')));
      contact(id+'.21',id+'.22',s=>!s.on[key]&&!(Faults.active(s,'interlock')&&key===(reversing?'forward':'star')));
    }
    function start(id,label,key,contactorId,input) {
      device(id,label,['3','4'],'SB2');
      contact(id+'.3',id+'.4',s=>s.held===key&&!Faults.active(s,key+'Start'));
      wire(input,id+'.3');
      wire(id+'.3',contactorId+'.13');
      wire(id+'.4',contactorId+'.14');
    }
    function relay(id,label,key,input,contactorId) {
      device(id,label,['A1','A2','13','14'],'KA');
      coil(id,key,key+'Coil');
      contact(id+'.13',id+'.14',s=>s.on[key]&&!Faults.active(s,key+'Contact'));
      wire(input,id+'.13');
      wire(id+'.14',contactorId+'.A1');
    }
    device('X1','التغذية',[...phaseNames,'L','N','PE'],'X1');
    device('QF1','قاطع القدرة',[...powerIn,...powerOut,'11','14'],'QF1');
    device('QF2','قاطع الكنترول',['1','2'],'QF2');
    device('FU1','الفيوز',['1','2'],'FU1');
    device('SB0','STOP',['1','2'],'SB1');
    device('FR1','الأوفرلود',[...powerIn,...powerOut,'95','96','97','98'],'FR1');
    device('M1','المحرك',[...motorIn,...(reversing?[]:motorOut),'PE'],'M1');
    for(const [i,phase] of phaseNames.entries()){
      wire('X1.'+phase,'QF1.'+powerIn[i],'power');
      contact('QF1.'+powerIn[i],'QF1.'+powerOut[i],s=>s.power);
      contact('FR1.'+powerIn[i],'FR1.'+powerOut[i],()=>true);
      wire('FR1.'+powerOut[i],'M1.'+motorIn[i],'power');
      components.push({a:'M1.'+motorIn[i],b:reversing?'M1.star':'M1.'+motorOut[i],r:12,enabled:()=>true});
    }
    wire('X1.PE','M1.PE','power');
    wire('X1.L','QF2.1');
    contact('QF2.1','QF2.2',s=>s.control);
    wire('QF2.2','FU1.1');
    contact('FU1.1','FU1.2',s=>!Faults.active(s,'fuse'));
    wire('FU1.2','QF1.11');
    contact('QF1.11','QF1.14',s=>s.power);
    wire('QF1.14','SB0.1');
    contact('SB0.1','SB0.2',s=>!s.stopHeld&&!Faults.active(s,'stop'));
    wire('SB0.2','FR1.95');
    contact('FR1.95','FR1.96',s=>!s.trip&&!Faults.active(s,'overloadContact'));
    contact('FR1.97','FR1.98',s=>Boolean(s.trip));

    if (reversing) {
      contactor('forward','أمام');
      contactor('reverse','عكس');
      start('SBF','START FWD','forward','KF','KR.22');
      start('SBR','START REV','reverse','KR','KF.22');
      wire('FR1.96','KF.21'); wire('FR1.96','KR.21');
      wire('SBF.4','KAF.A1'); wire('SBR.4','KAR.A1');
      const swap=[2,1,0];
      for(const [i,pin] of powerIn.entries()){
        wire('QF1.'+powerOut[i],'KF.'+pin,'power',i===1?'phase':undefined);
        wire('QF1.'+powerOut[i],'KR.'+pin,'power',i===1?'phase':undefined);
        wire('KF.'+powerOut[i],'FR1.'+pin,'power');
        wire('KR.'+powerOut[i],'FR1.'+powerIn[swap[i]],'power');
      }
      relay('KAF','ريليه أمام','forwardRelay','KR.22','KF');
      relay('KAR','ريليه عكس','reverseRelay','KF.22','KR');
    } else {
      contactor('main','رئيسي');
      contactor('star','نجمة');
      contactor('delta','مثلث');
      start('SB1','START','main','KM','FR1.96');
      // RE22R1QMQ uses A3–A2 at 230 V. A1 is the alternate 400 V input.
      device('KT','مؤقت نجمة–مثلث',['A1','A2','A3','15','18','28'],'KT');
      coil('KT','timer','timerCoil','A3');
      wire('SB1.4','KM.A1');
      wire('KM.A1','KT.A3'); wire('KM.A1','KT.15');
      contact('KT.15','KT.18',s=>s.on.timer&&(s.elapsed<3000||Faults.active(s,'timerStuck')));
      contact('KT.15','KT.28',s=>s.on.timer&&s.elapsed>=3100&&!Faults.active(s,'timerStuck')&&!Faults.active(s,'timerOutput'));
      wire('KT.18','KD.21'); wire('KD.22','KY.A1');
      wire('KT.28','KY.21'); wire('KY.22','KD.A1');
      for(const [i,pin] of powerIn.entries()){
        wire('QF1.'+powerOut[i],'KM.'+pin,'power',i===1?'phase':undefined);
        wire('KM.'+powerOut[i],'FR1.'+pin,'power');
        wire('M1.'+motorOut[i],'KY.'+pin,'power');
        wire('M1.'+motorOut[i],'KD.'+pin,'power');
        wire('KD.'+powerOut[i],'M1.'+motorIn[(i+1)%3],'power');
      }
      wire('KY.2T1','KY.4T2','power');
      wire('KY.4T2','KY.6T3','power');
    }
    const nodes=[...new Set([...devices.flatMap(d=>d.pins.map(p=>d.id+'.'+p)),...components.flatMap(c=>[c.a,c.b])])];
    const coils=components.filter(c=>c.key);
    function network(s) {
      const edges=[
        ...wires.filter(w=>!w.fault||!Faults.active(s,w.fault)).map(w=>[w.a,w.b,0]),
        ...components.filter(c=>c.enabled(s)).map(c=>[c.a,c.b,c.r])
      ];
      return Network.create(edges,nodes,s.isolated?{}:feeds);
    }
    function settle(s) {
      let on={...s.on};
      for(let i=0;i<8;i++){
        const n=network({...s,on});
        if(n.shorted)return {...s,power:false,on:{},held:null};
        const next=Object.fromEntries(coils.map(c=>[
          c.key,c.enabled(s)&&(n.voltage(c.a,c.b)??0)>190
        ]));
        for (const [a,b] of [['forward','reverse'],['star','delta']]) {
          if(next[a]&&next[b]){
            next[a]=Boolean(on[a]&&!on[b]); next[b]=Boolean(on[b]&&!on[a]);
          }
        }
        if(coils.every(c=>Boolean(on[c.key])===next[c.key]))return {...s,on:next};
        on=next;
      }
      throw new Error('Starter did not settle');
    }
    function inspect(s) {
      const n=network(s);
      const read=(mode,a,b)=>{
        if(n.shorted)return 'SHORT';
        if(mode==='T'){
          const v=n.voltage(a,'X1.PE');
          return s.isolated?'○':v===null?'FLOAT':v>50?'● LIVE':'○';
        }
        if(mode==='R'||mode==='C'){
          if(!s.isolated)return 'ISOLATE!';
          const r=n.resistance(a,b);
          return mode==='C'?(r<50?'● BEEP':'OL'):Number.isFinite(r)?r.toFixed(1)+' Ω':'OL';
        }
        if(mode==='D')return '0.0 V DC';
        const v=n.voltage(a,b);
        return s.isolated?'0.0 V':v===null?'FLOAT':v.toFixed(1)+' V';
      };
      const balanced=!n.shorted&&motorIn.every((pin,i)=>{
        const voltage=n.voltage('M1.'+pin,'M1.'+motorIn[(i+1)%3]);
        return voltage!==null&&Math.abs(voltage-400)<1;
      });
      const windings=reversing?balanced:!n.shorted&&motorIn.every((pin,i)=>{
        const voltage=n.voltage('M1.'+pin,'M1.'+motorOut[i]);
        return voltage!==null&&Math.abs(voltage-(s.on.star?400/Math.sqrt(3):400))<1;
      });
      const motion=!s.isolated&&balanced&&windings
        ? reversing?(s.on.reverse?'REV':'FWD'):s.on.star?'Y':s.on.delta?'Δ':'STOP'
        : 'STOP';
      return {read,motion};
    }
    const faults={
      fuse:'انقطاع الفيوز FU1',stop:'فتح تلامس STOP',phase:'فقدان L2 بعد QF1',
      overloadContact:'فتح تلامس FR1 ‏95–96',hold:'فتح تلامس التثبيت 13–14',
      pole:reversing?'قطب مفتوح في KR':'قطب مفتوح في KD',
      ...reversing?{
        reverseCoil:'ملف KR مفتوح',reverseStart:'تلامس START REV مفتوح',interlock:'تلامس KF ‏21–22 مفتوح',
        forwardRelayCoil:'ملف KAF مفتوح',reverseRelayContact:'تلامس KAR ‏13–14 مفتوح'
      }:
        {timerCoil:'انقطاع داخلي في تغذية المؤقت',timerStuck:'بقاء المؤقت على نجمة',timerOutput:'خرج المثلث في المؤقت مفتوح',starCoil:'ملف KY مفتوح',deltaCoil:'ملف KD مفتوح',interlock:'تلامس KY ‏21–22 مفتوح'}
    };
    return {devices,wires,faults,settle,inspect};
  }
  return {design};
})();
