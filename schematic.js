/* A connection diagram, derived from the same terminal pairs shown on the board. */
const Schematic = (() => {
  const ns='http://www.w3.org/2000/svg';
  const routes={
    dol:{power:[['L1 · L2 · L3','QF1','KM1','FR1','M1']],control:[
      ['L','QF2','FU1','QF1 OF','STOP NC','FR1 95–96','START NO ∥ KM1 13–14','KM1 A1–A2','N']]},
    reverse:{power:[['L1 · L2 · L3','QF1','KF (L1 · L2 · L3) ∥ KR (L3 · L2 · L1)','FR1','M1']],control:[
      ['L','QF2','FU1','QF1 OF','STOP','FR1 95–96','KR 21–22','START FWD ∥ KF 13–14','KF A1–A2','N'],
      ['L','QF2','FU1','QF1 OF','STOP','FR1 95–96','KF 21–22','START REV ∥ KR 13–14','KR A1–A2','N']]},
    star:{power:[['L1 · L2 · L3','QF1','KM','FR1','U1 · V1 · W1'],['U2 · V2 · W2','KY','نقطة النجمة'],['U2 · V2 · W2','KD','V1 · W1 · U1']],control:[
      ['L','QF2','FU1','QF1 OF','STOP','FR1 95–96','START ∥ KM 13–14','KM A1–A2 ∥ KT A1–A2','N'],
      ['KT 18','KD 21–22','KY A1–A2','N'],['KT 28','KY 21–22','KD A1–A2','N']]},
    sensor:{control:[['+24 V','BN · B1 (PNP)','BK','PLC I0.0','PLC M','0 V'],['B1 BU','0 V']]},
    level:{control:[['+24 V','LSL','PLC L','PLC M','0 V'],['+24 V','LSH','PLC H','PLC M','0 V'],['PLC Q','H1','0 V']]},
    loop:{control:[['+24 V','TX + / −','AI +','250 Ω','AI −','0 V']]}
  };
  function draw(container,wires,kind) {
    const choices=[...new Set(wires.map(w=>w.group))];
    const select=document.createElement('select');
    select.setAttribute('aria-label','مجموعة المخطط');
    const labels={power:'القدرة',control:'الكنترول والإشارات'};
    for(const group of choices) select.add(new Option(labels[group]||group,group));
    const viewport=document.createElement('div');
    viewport.className='schematic-viewport';
    viewport.dir='ltr';
    const drawing=document.createElementNS(ns,'svg');
    drawing.setAttribute('role','img');
    drawing.setAttribute('aria-label','مخطط توصيل الأطراف');
    const traces=document.createElement('ol');
    traces.dir='ltr';
    traces.className='schematic-traces';
    viewport.append(drawing);
    const paths=document.createElement('div');
    container.append(select,paths,viewport,traces);
    function element(name,attrs,text) {
      const node=document.createElementNS(ns,name);
      for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
      if(text)node.textContent=text;
      return node;
    }
    function render() {
      const chosen=wires.filter(w=>w.group===select.value);
      paths.replaceChildren();
      for(const path of routes[kind]?.[select.value]||[]){
        const line=document.createElement('div');
        line.className='schematic-flow';
        line.dir='ltr';
        for(const part of path){
          const block=document.createElement('bdi');
          block.textContent=part;
          line.append(block);
        }
        paths.append(line);
      }
      drawing.replaceChildren();
      traces.replaceChildren();
      drawing.setAttribute('viewBox',`0 0 620 ${chosen.length*43+18}`);
      drawing.style.aspectRatio=`620 / ${chosen.length*43+18}`;
      for(const [i,w] of chosen.entries()){
        const y=i*43+28;
        const row=element('g',{class:'schematic-row'});
        row.append(
          element('path',{d:`M239 ${y} H381`}),
          element('circle',{cx:239,cy:y,r:5}),
          element('circle',{cx:381,cy:y,r:5}),
          element('text',{x:225,y:y+5,'text-anchor':'end'},w.a),
          element('text',{x:397,y:y+5},w.b),
          element('text',{x:310,y:y-7,'text-anchor':'middle',class:'wire-number'},'W'+(i+1))
        );
        drawing.append(row);
        const li=document.createElement('li');
        const button=document.createElement('button');
        button.type='button';
        button.textContent='W'+(i+1)+' · '+w.a+' ↔ '+w.b;
        button.setAttribute('aria-pressed','false');
        button.onclick=()=>{
          const active=button.getAttribute('aria-pressed')!=='true';
          drawing.querySelectorAll('.selected').forEach(n=>n.classList.remove('selected'));
          traces.querySelectorAll('[aria-pressed=true]').forEach(n=>n.setAttribute('aria-pressed','false'));
          if(active){
            button.setAttribute('aria-pressed','true');
            row.classList.add('selected');
            row.scrollIntoView({block:'nearest',inline:'nearest'});
          }
        };
        li.append(button);
        traces.append(li);
      }
    }
    select.onchange=render;
    render();
  }
  return {draw};
})();
