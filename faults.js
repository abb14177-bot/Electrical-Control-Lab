const Faults = (() => {
  function active(state, key) {
    if(!key)return false;
    return state.activeFaults ? state.activeFaults.includes(key) : state.fault === key;
  }

  function scenario(profile, keys, random = Math.random) {
    const combinations = [['fuse','neutral'],['fuse','reverseCoil'],['stop','deltaCoil'],
      ['signal','sensor'],['lowWire','lamp'],['loopOpen','shunt']];
    const pair = combinations.find(items => items.every(key => keys.includes(key)));
    const intermittentKeys = ['neutral','reverseStart','deltaCoil','signal','lowWire','loopOpen'];
    const basic=keys.filter(key=>key!=='weakContact');
    const pool=basic.length?basic:keys;
    const selected=pool[Math.floor(random()*pool.length)];
    if(profile === 'multiple' && pair)return {keys:pair};
    if(profile === 'intermittent')return {
      keys:[intermittentKeys.find(key => keys.includes(key)) || selected],
      openMs:4000, closedMs:4000
    };
    if(profile === 'complex' && keys.includes('weakContact'))return {keys:['weakContact']};
    const complex = ['pole','timerOutput','highWire','shunt','sensor'];
    return {keys:[profile === 'complex' ? complex.find(key => keys.includes(key)) || selected : selected]};
  }

  function present(scenario, elapsed, offset = 0) {
    if(!scenario)return [];
    if(!scenario.openMs)return scenario.keys;
    return (elapsed+offset)%(scenario.openMs+scenario.closedMs)<scenario.openMs ? scenario.keys : [];
  }

  return {active,scenario,present};
})();
