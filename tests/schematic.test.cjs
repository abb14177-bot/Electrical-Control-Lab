const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');

class Element {
  attributes = {};
  children = [];
  style = {};
  value = '';
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...children) { this.children.push(...children); }
  replaceChildren() { this.children = []; }
  add(option) { this.value ||= option.value; }
  addEventListener(name, callback) { this[name] = callback; }
}

const { Starters, Controls, Schematic } = runInNewContext(
  ['faults', 'network', 'starters', 'controls', 'schematic'].map(file =>
    readFileSync(require.resolve('../' + file + '.js'), 'utf8')
  ).join('\n') + '\n({Starters, Controls, Schematic})',
  {
    document: { createElement: () => new Element(), createElementNS: () => new Element() },
    Option: class { constructor(label, value) { this.value = value; } }
  }
);

test('schematic links resolve to the matching terminals on all training boards', () => {
  for (const kind of ['reverse', 'star', 'sensor', 'level', 'loop']) {
    const lab = Controls.design(kind) || Starters.design(kind);
    const available = new Set(lab.devices.flatMap(d => d.pins.map(pin => d.id + '.' + pin)));
    for (const wire of lab.wires) {
      assert(available.has(wire.a), wire.a);
      assert(available.has(wire.b), wire.b);
    }
    const container = new Element();
    const visited = new Set();
    Schematic.draw(container, kind, node => {
      assert(available.has(node), kind + ': ' + node);
      visited.add(node);
    });
    const [select, viewport] = container.children;
    const [drawing] = viewport.children;
    const followLinks = () => {
      for (const element of drawing.children.filter(e => e.attributes['data-pin'])) element.click();
    };
    followLinks();
    select.value = 'control';
    select.onchange();
    followLinks();
    const required = {
      reverse: ['QF1.11', 'QF1.14', 'KF.21', 'KR.21', 'X1.PE', 'M1.PE',
        'KAF.A1', 'KAF.A2', 'KAF.13', 'KAF.14', 'KAR.A1', 'KAR.A2', 'KAR.13', 'KAR.14'],
      star: ['KT.A3', 'KT.A2', 'KT.18', 'KT.28', 'KD.4T2', 'KY.3L2'],
      sensor: ['PLC.+', 'PLC.−', 'PLC.COM0', 'PLC.I0'],
      level: ['PLC.COM0', 'PLC.COM1', 'PLC.Q0', 'LSL.NO', 'LSH.NO'],
      loop: ['TX.+', 'TX.−', 'AI.+', 'AI.−']
    };
    for (const terminal of required[kind]) assert(visited.has(terminal), kind + ': ' + terminal);
  }
});

test('DOL control schematic links HAND and AUTO selectors, relay sockets, and KM1', () => {
  const container = new Element();
  const visited = new Set();
  Schematic.draw(container, 'dol', node => visited.add(node));
  const [select, viewport] = container.children;
  select.value = 'control';
  select.onchange();
  for (const element of viewport.children[0].children.filter(e => e.attributes['data-pin'])) {
    element.click();
  }
  const required = {
    SA1: ['13', '14', '23', '24'],
    START: ['13', '14'],
    B1: ['13', '14'],
    KA1: ['13', '14', '9', '5'],
    KA2: ['13', '14', '9', '5'],
    KM1: ['A1', 'A2', '13', '14']
  };
  for (const [device, terminals] of Object.entries(required)) {
    for (const terminal of terminals) {
      assert(visited.has(device + '.' + terminal), device + '.' + terminal);
    }
  }
});
