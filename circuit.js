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
    return [
      ...phases.flatMap(i => [
        ...closed('P'+i, 'B'+i, s.power),
        ...closed('B'+i, 'K'+i, s.fault !== 'phase' || i !== 1),
        ...closed('K'+i, 'T'+i, s.km && (s.fault !== 'pole' || i !== 1)),
        ...closed('T'+i, 'I'+i),
        ...closed('I'+i, 'O'+i),
        ...closed('O'+i, 'M'+i),
        ['M'+i, 'star', 12]
      ]),
      ...closed('L', 'q', s.control),
      ...closed('q', 'f', s.fault !== 'fuse'),
      ...closed('f', 'permit', s.power),
      ...closed('permit', 's', !s.stopHeld && s.fault !== 'stop'),
      ...closed('s', 'o', !s.trip && s.fault !== 'ol'),
      ...closed('o', 'a', (s.held && s.fault !== 'start') || (s.km && s.fault !== 'aux')),
      ...closed('a', 'r', s.fault !== 'coil').map(([a,b]) => [a,b,coilOhms]),
      ...closed('r', 'N', s.fault !== 'neutral'),
      ...closed('97', '98', Boolean(s.trip)),
      ...closed('21', '22', !s.km)
    ];
  }

  function resistance(edges, a, b) {
    const distances = new Map([[a, 0]]);
    for (let i = 0; i < edges.length; i++) {
      for (const [u,v,r] of edges) {
        const x = distances.get(u) ?? Infinity;
        const y = distances.get(v) ?? Infinity;
        if (y + r < x) distances.set(u, y + r);
        if (x + r < y) distances.set(v, x + r);
      }
    }
    return distances.get(b) ?? Infinity;
  }

  function snapshot(s) {
    const edges = build(s);
    const path = (a,b) => resistance(edges,a,b);
    const source = node => Object.keys(feeds).find(n => path(node,n) === 0);
    const connected = phases.map(i => source('M'+i)).filter(Boolean);
    const winding = connected.length ? connected.reduce(([x,y], n) => [
      x + feeds[n][0] / connected.length, y + feeds[n][1] / connected.length
    ], [0,0]) : null;

    function potential(n) {
      if (s.isolated) return [0,0];
      const feed = source(n);
      if (feed) return feeds[feed];
      if (path(n,'star') < Infinity) return winding;
      if (path(n,'L') < Infinity) return feeds.L;
      if (path(n,'N') < Infinity) return feeds.N;
      return null;
    }

    function measure(mode, a, b) {
      const x = potential(a);
      if (mode === 'T') return !x ? 'FLOAT' : Math.hypot(...x) > 50 ? '● LIVE' : '○';
      if (mode === 'R' || mode === 'C') {
        if (!s.isolated) return 'ISOLATE!';
        const r = path(a,b);
        if (mode === 'C') return r < 50 ? '● BEEP' : 'OL';
        if (!Number.isFinite(r)) return 'OL';
        return (a === b ? 0 : r || 0.2).toFixed(1) + ' Ω';
      }
      if (mode === 'D') return '0.0 V DC';
      if (a === b || path(a,b) === 0) return '0.0 V';
      const y = potential(b);
      if (x && y) return Math.hypot(x[0]-y[0], x[1]-y[1]).toFixed(1) + ' V';
      return Number.isFinite(path(a,b)) ? '0.0 V' : 'FLOAT';
    }

    return {measure, running: !s.isolated && connected.length === 3};
  }

  function energized(s) {
    const edges = build(s);
    return !s.isolated && s.fault !== 'coil' &&
      resistance(edges,'L','a') === 0 && resistance(edges,'r','N') === 0;
  }

  return {snapshot, energized};
})();
