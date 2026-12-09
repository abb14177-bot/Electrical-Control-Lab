const byId=id=>document.getElementById(id);
const choice=new URLSearchParams(location.search).get('c');
const controlLab=Controls.design(choice);
const kind=controlLab?choice:choice==='star'?'star':'reverse';
const reversing=kind==='reverse';
const lab=controlLab||Starters.design(kind);
const diagnostic=Diagnosis.attach(kind,{
  container:byId('diagnosisSteps'),log:byId('log'),custom:controlLab?.guides
});
const terminals=new Map();
const cards=new Map();
let session, reading, startTime=null, timerHandle=0, solved=false;
let mode=controlLab?'D':'V', probes=[], activeProbe=0, selectedWire=null;
const meterOutput=byId('reading');
const scrollReadout=byId('floating');

byId('heading').textContent=controlLab?lab.title:reversing?'عكس اتجاه المحرك':'بدء نجمة–مثلث';
byId('circuitChoice').value='training.html?c='+kind;
byId('circuitChoice').onchange=e=>{location.href=e.target.value};
byId('startForward').textContent=reversing?'START FWD':'START';
byId('startReverse').hidden=!reversing;
if(kind==='star')byId('wiringNote').textContent='المحرك في هذا التمرين 400 Δ / 690 Y. يبدأ على نجمة ثم ينتقل إلى مثلث بعد فترة فصل.';

Schematic.draw(byId('schematic'),lab.wires,kind);
if(controlLab){
  byId('supplyDescription').textContent='دائرة تحكم وإشارات · 24 V DC';
  byId('wiringNote').textContent=lab.note;
  for(const id of ['power','control','startForward','startReverse','stop','trip','reset','tester']){
    byId(id).hidden=true;
  }
  byId('meterMode').querySelector('[value=T]').disabled=true;
  byId('meterMode').value='D';
  const controls=byId('extraControls');
  controls.hidden=false;
  if(kind==='loop'){
    const label=document.createElement('label');
    const slider=document.createElement('input');
    const value=document.createElement('span');
    slider.type='range';
    slider.min=0;
    slider.max=100;
    slider.value=50;
    slider.oninput=()=>{
      session.percent=Number(slider.value);
      value.textContent=slider.value+'%';
      update();
    };
    label.append('قيمة العملية ',slider,value);
    value.textContent='50%';
    controls.append(label);
  } else {
    for(const [key,label,active] of lab.actions){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.onclick=()=>{
        if(kind==='sensor'){
          session.target=!session.target;
          button.textContent=session.target?active:label;
        } else {
          session.level=key;
        }
        update();
      };
      button.dataset.action=key;
      controls.append(button);
    }
  }
}

for(const d of lab.devices){
  const card=document.createElement('article');
  card.className='card';
  const title=document.createElement('h2');
  title.textContent=d.id+' · '+d.label;
  card.append(title);
  if(controlLab){
    const marker=document.createElement('div');
    marker.className='training-symbol';
    marker.textContent=d.id==='PS'?'⎓':d.id==='H1'?'⊗':d.id;
    marker.setAttribute('aria-hidden','true');
    card.append(marker);
  }
  const buttons=document.createElement('div');
  buttons.className='pins';
  for(const pin of d.pins){
    const name=d.id+'.'+pin;
    const button=document.createElement('button');
    button.className='pin';
    button.textContent=pin;
    button.setAttribute('aria-label',name);
    button.dataset.node=name;
    continuityAudio.bindTerminal(button,()=>probe(name));
    terminals.set(name,button);
    buttons.append(button);
  }
  card.append(buttons);
  byId('devices').append(card);
  cards.set(d.id,card);
}
const catalogURL=new URL('devices/catalog.json',document.baseURI);
fetch(catalogURL).then(r=>r.json()).then(({devices})=>{
  for(const d of lab.devices){
    const image=devices.find(item=>item.id===d.photo);
    if(!image?.photo)continue;
    const photo=new Image();
    photo.alt='';
    photo.loading='lazy';
    photo.onerror=()=>photo.remove();
    photo.src=new URL(image.photo,catalogURL).href;
    cards.get(d.id).insertBefore(photo,cards.get(d.id).lastElementChild);
  }
}).catch(()=>{});

for(const [key,name] of Object.entries(lab.faults))byId('guess').add(new Option(name,key));

function update(){
  session.elapsed=startTime===null?0:performance.now()-startTime;
  session=lab.settle(session);
  if(!session.on.timer)startTime=null;
  else if(startTime===null)startTime=performance.now();
  clearTimeout(timerHandle);
  if(startTime!==null&&session.elapsed<3100){
    const next=session.elapsed<3000?3000:3100;
    timerHandle=setTimeout(update,Math.max(5,next-(performance.now()-startTime)+1));
  }
  reading=lab.inspect(session);
  if(controlLab){
    byId('status').textContent=session.isolated?'التغذية معزولة':reading.status;
    byId('isolate').textContent=session.isolated?'إعادة التغذية':'عزل التغذية';
    const indicator=kind==='sensor'?'PLC':kind==='level'?'H1':null;
    if(indicator) cards.get(indicator).dataset.on=String(reading.on);
    document.querySelectorAll('[data-action]').forEach(button=>button.setAttribute(
      'aria-pressed',String(kind==='sensor'?session.target:session.level===button.dataset.action)));
    showReading(false);
    return;
  }
  const contactors={KF:'forward',KR:'reverse',KM:'main',KY:'star',KD:'delta',KT:'timer'};
  for(const [id,key] of Object.entries(contactors)){
    if(cards.has(id))cards.get(id).dataset.on=String(Boolean(session.on[key]));
  }
  cards.get('M1').dataset.on=String(reading.motion!=='STOP');
  cards.get('M1').dataset.motion=reading.motion;
  const description={FWD:'المحرك أمام',REV:'المحرك عكس',Y:'المحرك على نجمة',Δ:'المحرك على مثلث',STOP:'المحرك متوقف'};
  byId('status').textContent=session.isolated?'التغذية معزولة':
    [description[reading.motion],session.trip?'FR1 مفصول':(!reversing&&session.on.main&&session.on.timer&&session.elapsed>=3000&&session.elapsed<3100?'فترة الفصل':'')].filter(Boolean).join(' · ');
  for(const [id,enabled] of [['power',session.power],['control',session.control]]){
    byId(id).textContent=(id==='power'?'QF1':'QF2')+' '+(enabled?'ON':'OFF');
    byId(id).setAttribute('aria-pressed',String(enabled));
  }
  byId('isolate').textContent=session.isolated?'إعادة التغذية':'عزل التغذية';
  showReading(false);
}

function fresh(fault='none', keepDiagnosis=false){
  if(!keepDiagnosis)diagnostic.clear();
  clearTimeout(timerHandle);
  session={power:true, control:true, isolated:false, fault, trip:false, held:null, on:{}, target:false, level:'middle', filling:false, percent:50};
  if(kind==='loop'){
    const slider=byId('extraControls').querySelector('input');
    slider.value=50;slider.nextElementSibling.textContent='50%';
  }
  if(kind==='sensor')byId('extraControls').querySelector('button').textContent=lab.actions[0][1];
  startTime=null; solved=false; probes=[]; activeProbe=0;
  byId('guess').value='';
  byId('log').replaceChildren();
  byId('result').textContent=fault==='none'?'دائرة سليمة':'تم اختيار عطل مخفي';
  update();
}

function bindStart(id,key){
  const button=byId(id);
  function press(){ session.held=key; update(); }
  function release(){ if(session.held===key){session.held=null;update();} }
  button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);press();};
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=release;
  button.onclick=e=>{if(e.detail===0){press();release();}};
}
bindStart('startForward',reversing?'forward':'main');
bindStart('startReverse','reverse');
byId('stop').onclick=()=>{
  session.held=null; session.stopHeld=true; update();
  session.stopHeld=false; update();
};
for(const key of ['power','control','isolated']){
  byId(key==='isolated'?'isolate':key).onclick=()=>{
    session[key]=!session[key]; session.held=null; update();
  };
}
byId('trip').onclick=()=>{session.trip=true;session.held=null;update();};
byId('reset').onclick=()=>{if(session.trip){session.trip=false;session.held=null;update();}};
byId('good').onclick=()=>fresh();
byId('hiddenFault').onclick=()=>{
  const choices=Object.keys(lab.faults);
  fresh(choices[Math.floor(Math.random()*choices.length)]);
};
byId('diagnose').onclick=()=>{
  if(!byId('guess').value)return;
  solved=byId('guess').value===session.fault;
  byId('result').textContent=solved?'تشخيص صحيح: '+lab.faults[session.fault]:'التشخيص غير صحيح، تابع القياس';
  if(solved)diagnostic.show(session.fault);
};
byId('revealDiagnosis').onclick=()=>{
  if(session.fault==='none'){
    byId('result').textContent='اختر عطلًا مخفيًا أولًا لعرض خطوات تشخيصه.';
    return;
  }
  solved=true;
  byId('result').textContent='عرض الحل التدريبي';
  diagnostic.show(session.fault);
};
byId('repair').onclick=()=>{
  if(!solved){byId('result').textContent='شخّص العطل أولًا أو اعرض الحل';return;}
  const repairedFault=session.fault;
  fresh('none',true);
  byId('result').textContent='تم الإصلاح، اختبر التشغيل';
  diagnostic.show(repairedFault,true);
};

function setMode(next){
  mode=next;byId('meterMode').value=next;
  byId('tester').setAttribute('aria-pressed',String(next==='T'));
  probes=[];activeProbe=0;showReading(false);
}
byId('meterMode').onchange=e=>setMode(e.target.value);
byId('tester').onclick=()=>setMode(mode==='T'?'V':'T');
byId('red').onclick=()=>{activeProbe=0;showReading(false);};
byId('black').onclick=()=>{activeProbe=1;showReading(false);};
byId('clear').onclick=()=>{probes=[];activeProbe=0;showReading(false);};
function probe(name){
  if(mode==='T')probes=[name];
  else {
    probes[activeProbe]=name;
    if(!probes[1-activeProbe])activeProbe=1-activeProbe;
  }
  showReading(true);
}
function showReading(save){
  let result='—';
  for(const button of terminals.values())delete button.dataset.probe;
  probes.forEach((name,i)=>{terminals.get(name).dataset.probe=mode==='T'?'tester':i?'black':'red';});
  byId('red').hidden=byId('black').hidden=mode==='T';
  byId('red').setAttribute('aria-pressed',String(activeProbe===0));
  byId('black').setAttribute('aria-pressed',String(activeProbe===1));
  if(probes[0]&&(mode==='T'||probes[1]))result=reading.read(mode,probes[0],probes[1]);
  meterOutput.textContent=result;
  continuityAudio.update(mode,result);
  byId('probeInfo').textContent=mode==='T'?(probes[0]||'المس طرفًا بالتيستر'):
    ('V: '+(probes[0]||'—')+' / COM: '+(probes[1]||'—'));
  if(save&&result!=='—'){
    const log=document.createElement('li');
    log.textContent=probes.join(' ↔ ')+' · '+result;
    byId('log').prepend(log);
  }
  syncFloating();
}

function syncFloating(){
  const bounds=meterOutput.getBoundingClientRect();
  scrollReadout.textContent=meterOutput.textContent;
  scrollReadout.hidden=meterOutput.textContent==='—'||(bounds.bottom>0&&bounds.top<innerHeight);
}
addEventListener('scroll',syncFloating,{passive:true});

function drawWires(){
  const svg=byId('cables');
  svg.replaceChildren();
  const chosen=byId('wiringFilter').value;
  const wires=selectedWire?[selectedWire]:lab.wires.filter(w=>w.group===chosen);
  const box=svg.getBoundingClientRect();
  const point=name=>{
    const r=terminals.get(name).getBoundingClientRect();
    return [r.left+r.width/2-box.left,r.top+r.height/2-box.top];
  };
  for(const [i,w] of wires.entries()){
    const [x,y]=point(w.a),[u,v]=point(w.b);
    const lane=(Math.abs(y-v)<15?Math.max(y,v)+19:(y+v)/2)+(i%7-3)*3;
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',`M${x} ${y} V${lane} H${u} V${v}`);
    path.setAttribute('stroke',w.a.endsWith('.PE')?'#348d48':w.b.endsWith('.N')?'#1b72a9':w.group==='power'?'#503521':'#ba3e27');
    svg.append(path);
  }
}
function listWires(){
  selectedWire=null;
  const list=byId('wireList');
  list.replaceChildren();
  const group=byId('wiringFilter').value;
  for(const wire of lab.wires.filter(w=>group==='off'||group===w.group)){
    const item=document.createElement('li'), button=document.createElement('button');
    button.textContent=wire.a+' → '+wire.b;
    button.onclick=()=>{
      selectedWire=wire===selectedWire?null:wire;
      drawWires();
      if(selectedWire)terminals.get(wire.a).scrollIntoView({block:'nearest'});
    };
    item.append(button);list.append(item);
  }
  drawWires();
}
byId('wiringFilter').onchange=listWires;
new ResizeObserver(drawWires).observe(byId('devices'));
listWires();
fresh();
