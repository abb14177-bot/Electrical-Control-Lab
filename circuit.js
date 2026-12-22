/* Ideal 50 Hz steady-state DOL training circuit. All voltages are RMS. */
const DOL = (() => {
  const coilOhms = 3200;
  const phases = [0, 1, 2];
  const phaseNeutral = 400 / Math.sqrt(3);
  const feeds = Object.fromEntries(phases.map(i => {
    const angle = -i * 2 * Math.PI / 3;
    return ['P' + i, [phaseNeutral * Math.cos(angle), phaseNeutral * Math.sin(angle)]];
  }));
  Object.assign(feeds, {L: [230, 0], N: [0, 0], PE: [0, 0]});

  function build(s) {
    const closed = (a, b, enabled = true) => enabled ? [[a, b, 0]] : [];
    const operation = s.operation ?? 'manual';
    return [
      ...phases.flatMap(i => [
        ...closed('P'+i, 'B'+i, s.power),
        ...closed('B'+i, 'K'+i, !Faults.active(s,'phase') || i !== 1),
        ...closed('K'+i, 'T'+i, s.km && (!Faults.active(s,'pole') || i !== 1)),
        ...closed('T'+i, 'I'+i),
        ...closed('I'+i, 'O'+i),
        ...closed('O'+i, 'M'+i),
        ['M'+i, 'star', 12]
      ]),
      ...closed('L', 'q', s.control),
      ...(!Faults.active(s,'fuse') ? [['q','f',Faults.active(s,'weakContact') ? 1600 : 0]] : []),
      ...closed('f', 'permit', s.power),
      ...closed('permit', 's', !s.stopHeld && !Faults.active(s,'stop')),
      ...closed('s', 'o', !s.trip && !Faults.active(s,'ol')),
      ...closed('o', 'manualFeed', operation==='manual'),
      ...closed('o', 'autoFeed', operation==='auto'),
      ...closed('manualFeed', 'cmd', (s.held && !Faults.active(s,'start')) || (s.km && !Faults.active(s,'aux'))),
      ...(!Faults.active(s,'relay1Coil') ? [['cmd','N',coilOhms]] : []),
      ...closed('manualFeed', 'a', s.ka1),
      ...closed('autoFeed', 'relay2', s.demand),
      ['relay2', 'N', coilOhms],
      ...closed('autoFeed', 'a', s.ka2 && !Faults.active(s,'relay2Contact')),
      ...closed('a', 'r', !Faults.active(s,'coil')).map(([a,b]) => [a,b,coilOhms]),
      ...closed('r', 'N', !Faults.active(s,'neutral')),
      ...closed('97', '98', Boolean(s.trip)),
      ...closed('21', '22', !s.km)
    ];
  }

  const nodes = [...new Set([
    ...Object.keys(feeds), '21','22','97','98',
    ...build({power:true,control:true,held:true,km:true,ka1:true,ka2:true,trip:true,demand:true}).flatMap(([a,b])=>[a,b]),
    'o','s'
  ])];

  function inspect(s) {
    return Network.create(build(s),nodes,s.isolated?{}:feeds);
  }

  function solve(s) {
    // The auxiliary contact holds KA1 in manual. Auto picks up from demand.
    const latched = Boolean((s.operation ?? 'manual')==='manual' && s.km && !s.isolated);
    let contacts = {km:latched,ka1:latched,ka2:false};
    for (let step = 0; step < 6; step++) {
      const circuit=inspect({...s,...contacts});
      const coilOn=(a,b,fault)=>!s.isolated&&!Faults.active(s,fault)&&circuit.voltage(a,b)>=190;
      const next={
        ka1:coilOn('cmd','N','relay1Coil'),
        ka2:coilOn('relay2','N'),
        km:coilOn('a','r','coil')
      };
      if(next.km===contacts.km&&next.ka1===contacts.ka1&&next.ka2===contacts.ka2)return {contacts,circuit};
      contacts=next;
    }
    throw new Error('DOL relay states did not settle');
  }

  function snapshot(s) {
    const {contacts,circuit}=solve(s);
    function measure(mode,a,b) {
      if(mode==='T'){
        if(s.isolated)return '○';
        const value=circuit.voltage(a,'PE');
        return value===null?'FLOAT':value>50?'● LIVE':'○';
      }
      if(mode==='R'||mode==='C'){
        if(!s.isolated)return 'ISOLATE!';
        const r=circuit.resistance(a,b);
        if(mode==='C')return r<50?'● BEEP':'OL';
        return Number.isFinite(r)?(a===b?0:r||0.2).toFixed(1)+' Ω':'OL';
      }
      if(mode==='D')return '0.0 V DC';
      if(s.isolated)return '0.0 V';
      const v=circuit.voltage(a,b);
      return v===null?'FLOAT':v.toFixed(1)+' V';
    }
    const running=!s.isolated&&phases.every(i=>{
      const v=circuit.voltage('M'+i,'M'+((i+1)%3));
      return v!==null&&Math.abs(v-400)<1;
    });
    return {...contacts,measure,running};
  }

  const settle=s=>solve(s).contacts;
  const energized=s=>settle(s).km;

  return {settle,snapshot,energized};
})();
