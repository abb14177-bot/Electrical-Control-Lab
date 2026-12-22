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
byId('wireLegend').hidden=Boolean(controlLab);
if(reversing)byId('wiringNote').textContent='المس سلكًا لتتبّعه، أو المس مسماره للقياس. اضغط «عرض كل المسارات» لإلغاء التتبّع.';
if(kind==='star')byId('wiringNote').textContent='المحرك في هذا التمرين 400 Δ / 690 Y. يبدأ على نجمة ثم ينتقل إلى مثلث بعد فترة فصل.';

Schematic.draw(byId('schematic'),kind,locateSchematicPin);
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

let doorPanel, mountingPlate;
if(!controlLab){
  const cabinet=byId('devices');
  cabinet.classList.add('motor-cabinet');
  if(reversing)cabinet.classList.add('duct-cabinet');
  function zone(name,style){
    const section=document.createElement('section');
    section.className=style;
    const title=document.createElement('h2');
    title.textContent=name;
    const content=document.createElement('div');
    content.className='cabinet-zone';
    section.append(title,content);
    cabinet.append(section);
    return content;
  }
  doorPanel=zone('باب اللوحة','door-panel');
  mountingPlate=zone('داخل اللوحة','mounting-plate');
  const door=byId('cabinetDoor');
  door.hidden=false;
  door.onclick=()=>{
    const closed=cabinet.classList.toggle('door-closed');
    door.textContent=closed?'فتح باب اللوحة':'إغلاق باب اللوحة';
    door.setAttribute('aria-expanded',String(!closed));
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      doorPanel.animate([{transform:'perspective(620px) rotateY(-10deg)'},{transform:'none'}],{duration:190,easing:'ease-out'});
    }
    drawWires();
  };
}
const doorDevices=new Set(['SB0','SBF','SBR','SB1']);
const deviceControls={QF1:['power'],QF2:['control'],SB0:['stop'],SBF:['startForward'],
  SBR:['startReverse'],SB1:['startForward'],FR1:['trip','reset']};
const movingDevices={KF:'forward',KR:'reverse',KM:'main',KY:'star',KD:'delta',
  KAF:'forwardRelay',KAR:'reverseRelay'};
for(const d of lab.devices){
  const card=document.createElement('article');
  card.className='card';
  card.dataset.device=d.id;
  const title=document.createElement('h2');
  title.textContent=d.id+' · '+d.label;
  card.append(title);
  if(Object.hasOwn(movingDevices,d.id)){
    const mechanism=document.createElement('div');
    mechanism.className='armature-indicator';
    mechanism.setAttribute('role','img');
    mechanism.setAttribute('aria-label','القلب المتحرك');
    card.append(mechanism);
  }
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
  if(!controlLab&&d.id==='X1')card.classList.add('terminal-strip');
  if(controlLab){
    byId('devices').append(card);
  } else {
    const actions=deviceControls[d.id];
    if(actions){
      const frame=document.createElement('div');
      frame.className='device-actions';
      frame.append(...actions.map(byId));
      card.append(frame);
    }
    if(d.id==='M1')card.classList.add('motor-outside');
    (d.id==='M1'?byId('devices'):doorDevices.has(d.id)?doorPanel:mountingPlate).append(card);
  }
  cards.set(d.id,card);
}
const catalogURL=new URL('devices/catalog.json',document.baseURI);
function mountTerminalPhoto(image,device,card,pins){
  const frame=document.createElement('div');
  frame.className='component-photo';
  frame.hidden=true;
  const [x,y,w,h]=image.crop;
  frame.style.aspectRatio=w+' / '+h;
  frame.style.setProperty('--photo-clip',`${y*100}% ${(1-x-w)*100}% ${(1-y-h)*100}% ${x*100}%`);
  frame.style.setProperty('--component-height',100/h+'%');
  const photo=new Image();
  photo.alt=image.model||'';
  Object.assign(photo.style,{left:-x*100/w+'%',top:-y*100/h+'%',width:100/w+'%',height:100/h+'%'});
  frame.append(photo);
  if(image.frontPhoto){
    const face=new Image();
    face.className='closed-component-face';
    face.alt='';
    face.src=new URL(image.frontPhoto,catalogURL).href;
    frame.append(face);
  }
  card.insertBefore(frame,pins);
  photo.onload=()=>{
    for(const [label,point] of Object.entries(image.hotspots)){
      const terminal=terminals.get(device.id+'.'+(image.aliases?.[label]||label));
      if(!terminal)continue;
      terminal.classList.add('physical-pin');
      terminal.style.left=(point[0]-x)*100/w+'%';
      terminal.style.top=(point[1]-y)*100/h+'%';
      terminal.title=terminal.getAttribute('aria-label');
      frame.append(terminal);
    }
    frame.hidden=false;
    pins.hidden=!pins.children.length;
    scheduleWires();
  };
  photo.src=new URL(image.photo,catalogURL).href;
}
fetch(catalogURL,{cache:'no-cache'}).then(r=>r.json()).then(({devices})=>{
  for(const d of lab.devices){
    const image=devices.find(item=>item.id===d.photo);
    if(!image?.photo)continue;
    const card=cards.get(d.id);
    const pins=card.querySelector('.pins');
    if(!controlLab&&image.crop&&Object.keys(image.hotspots||{}).length){
      if(image.separateMount){
        const adapter=image.separateMount;
        mountTerminalPhoto(adapter,d,card,pins);
        const hotspots=Object.fromEntries(Object.entries(image.hotspots).filter(([pin])=>!adapter.hotspots[pin]));
        mountTerminalPhoto({...image,crop:adapter.bodyCrop,hotspots},d,card,pins);
      } else {
        mountTerminalPhoto(image,d,card,pins);
      }
    } else if(!controlLab&&d.id==='X1'){
      for(const terminal of pins.children){
        const housing=new Image();
        housing.alt='';
        housing.src=new URL(image.photo,catalogURL).href;
        terminal.prepend(housing);
      }
    } else {
      const photo=new Image();
      const glyph=card.querySelector('.training-symbol');
      photo.alt=image.referenceOnly?'صورة مرجعية · '+image.model:'';
      photo.onerror=()=>photo.remove();
      if(glyph)photo.addEventListener('load',()=>glyph.remove(),{once:true});
      card.insertBefore(photo,pins);
      photo.src=new URL(image.photo,catalogURL).href;
    }
  }
}).catch(()=>{});

for(const [key,name] of Object.entries(lab.faults))byId('guess').add(new Option(name,key));

const complete=(steps,event)=>{
  if(kind==='sensor')return steps.has('sensorOn')&&steps.has('sensorOff');
  if(kind==='level')return steps.has('fill')&&event==='highStop';
  if(kind==='loop')return steps.has('lowSignal')&&steps.has('highSignal');
  if(reversing)return steps.has('FWD')&&steps.has('REV')&&event==='stop';
  return steps.has('Y')&&steps.has('Δ')&&event==='stop';
};
const assessment=Assessment.create({
  panel:byId('assessment'), options:Object.entries(lab.faults),
  reset:()=>fresh('none',false,true), refresh:update
});

function update(){
  session.activeFaults=assessment.faults();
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
    if(!session.isolated){
      const event=kind==='sensor'?(session.target&&reading.on?'sensorOn':!session.target&&!reading.on?'sensorOff':null):
        kind==='level'?(reading.on?'fill':session.level==='high'&&!session.filling?'highStop':null):
        session.percent===0&&reading.read('D','AI.+','AI.−')==='1.00 V DC'?'lowSignal':
        session.percent===100&&reading.read('D','AI.+','AI.−')==='5.00 V DC'?'highSignal':null;
      assessment.observe(event,complete);
    }
    return;
  }
  for(const [id,key] of Object.entries({...movingDevices,KT:'timer'})){
    if(cards.has(id)){
      const card=cards.get(id);
      card.dataset.on=String(Boolean(session.on[key]));
      const mechanism=card.querySelector('.armature-indicator');
      if(mechanism)mechanism.setAttribute('aria-label',session.on[key]?'القلب ملتقط':'القلب مفصول');
    }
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
  if(!session.isolated&&reading.motion!=='STOP')assessment.observe(reading.motion,complete);
}

function fresh(fault='none', keepDiagnosis=false, fromAssessment=false){
  if(!fromAssessment)assessment.clear();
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
  const running=reading.motion!=='STOP';
  session.held=null; session.stopHeld=true; update();
  if(running&&reading.motion==='STOP')assessment.observe('stop',complete);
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
const probeControls=ProbeControls.attach({
  board:byId('devices'),meter:meterOutput,select:index=>{activeProbe=index;showReading(false);},
  move:(index,terminal)=>{
    activeProbe=index;
    probe(terminal.dataset.node,false);
  }
});
function probe(name,advance=true){
  if(mode==='T')probes=[name];
  else {
    probes[activeProbe]=name;
    if(advance&&!probes[1-activeProbe])activeProbe=1-activeProbe;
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
  probeControls.update({targets:probes.map(name=>terminals.get(name)),index:activeProbe,measurement:mode,value:result});
  if(assessment.enabled()){
    const [a,b]=probes;
    assessment.record({mode,a,b,reading:result,compare:key=>lab.inspect({
      ...session,activeFaults:session.activeFaults?.filter(f=>f!==key)
    }).read(mode,a,b)});
  }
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

function locateSchematicPin(node){
  if(byId('devices').classList.contains('door-closed'))byId('cabinetDoor').click();
  const target=terminals.get(node);
  if(!target)return false;
  target.classList.add('schematic-target');
  target.scrollIntoView({block:'center',inline:'center'});
  target.focus({preventScroll:true});
  setTimeout(()=>target.classList.remove('schematic-target'),1600);
  return true;
}
function wireCategory(wire){
  if(wire.a.endsWith('.PE')||wire.b.endsWith('.PE'))return 'earth';
  if(wire.a.endsWith('.N')||wire.b.endsWith('.N'))return 'neutral';
  return wire.group;
}
function drawWires(){
  const svg=byId('cables');
  svg.replaceChildren();
  for(const terminal of terminals.values())delete terminal.dataset.wireEnd;
  if(byId('devices').classList.contains('door-closed'))return;
  const chosen=byId('wiringFilter').value;
  const wires=lab.wires.filter(w=>w===selectedWire||chosen==='all'||w.group===chosen);
  const overlay=document.createDocumentFragment();
  if(!wires.length)return;
  const box=svg.getBoundingClientRect();
  const relative=r=>({left:r.left-box.left,right:r.right-box.left,
    top:r.top-box.top,bottom:r.bottom-box.top});
  const covers=new Map();
  for(const frame of byId('devices').querySelectorAll('.component-photo')){
    if(frame.hidden)continue;
    const r=relative(frame.getBoundingClientRect());
    covers.set(frame,{left:r.left-4,right:r.right+4,top:r.top-4,bottom:r.bottom+4});
  }
  const obstacles=[...covers.values()];
  const supplyStrip=reversing?relative(cards.get('X1').querySelector('.pins').getBoundingClientRect()):null;
  if(supplyStrip){
    supplyStrip.top-=8;
    supplyStrip.bottom+=8;
    obstacles.push(supplyStrip);
  }
  function point(name){
    const terminal=terminals.get(name);
    const r=relative(terminal.getBoundingClientRect());
    const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
    if(supplyStrip&&name.startsWith('X1.')){
      return {start:{x,y},exit:{x,y:name==='X1.PE'?supplyStrip.bottom:supplyStrip.top}};
    }
    const cover=covers.get(terminal.closest('.component-photo'));
    if(!cover)return {start:{x,y},exit:{x,y}};
    const exits=[
      {x,y:cover.top,distance:y-cover.top},
      {x,y:cover.bottom,distance:cover.bottom-y},
      {x:cover.left,y,distance:x-cover.left},
      {x:cover.right,y,distance:cover.right-x}
    ];
    exits.sort((a,b)=>a.distance-b.distance);
    const edge=exits.find(item=>!obstacles.some(r=>r!==cover&&
      item.x>r.left&&item.x<r.right&&item.y>r.top&&item.y<r.bottom))||exits[0];
    return {start:{x,y},exit:{x:edge.x,y:edge.y}};
  }
  function element(type,attributes){
    const shape=document.createElementNS(svg.namespaceURI,type);
    for(const [key,value] of Object.entries(attributes))shape.setAttribute(key,value);
    return shape;
  }
  function coordinates(points){
    return points.map(({x,y},i)=>(i?'L':'M')+x+' '+y).join(' ');
  }
  let ducts;
  if(reversing){
    const plate=relative(byId('devices').querySelector('.mounting-plate').getBoundingClientRect());
    const right=plate.right-12, left=plate.left+12;
    const rows=[['QF1','QF2','FU1'],['KF','KR','FR1'],['KAF','KAR'],['X1']]
      .map(ids=>ids.map(id=>relative(cards.get(id).getBoundingClientRect())));
    const yBefore=Math.min(...rows[0].map(r=>r.top))-12;
    const yAfter=Math.max(...rows.at(-1).map(r=>r.bottom))+13;
    const channels=[yBefore,yAfter];
    for(let i=1;i<rows.length;i++){
      channels.push((Math.max(...rows[i-1].map(r=>r.bottom))+Math.min(...rows[i].map(r=>r.top)))/2);
    }
    ducts={left,right,channels,yBefore,yAfter};
    function duct(x,y,w,h,group){
      svg.append(element('rect',{x,y,width:w,height:h,rx:3,class:'cable-duct '+group}));
      const horizontal=w>h;
      const slots=[];
      for(let offset=7;offset<(horizontal?w:h)-4;offset+=8){
        slots.push(horizontal?`M${x+offset} ${y+2} v2 M${x+offset} ${y+h-4} v2`:
          `M${x+2} ${y+offset} h2 M${x+w-4} ${y+offset} h2`);
      }
      svg.append(element('path',{d:slots.join(' '),class:'duct-slots'}));
    }
    channels.forEach(y=>duct(left-8,y-7,right-left+16,14,'cross-duct'));
    duct(left-8,yBefore-7,16,yAfter-yBefore+14,'power-duct');
    duct(right-8,yBefore-7,16,yAfter-yBefore+14,'control-duct');
  }
  const lanes=[];
  for(const [i,w] of wires.entries()){
    const a=point(w.a),b=point(w.b);
    const category='wire-'+wireCategory(w);
    const number='W'+(lab.wires.indexOf(w)+1);
    let points;
    if(ducts){
      const x=(w.group==='power'?ducts.left:ducts.right)+((lab.wires.indexOf(w)%7)-3)*1.7;
      const nearest=y=>ducts.channels.reduce((best,item)=>Math.abs(item-y)<Math.abs(best-y)?item:best);
      const first={x,y:nearest(a.exit.y)},last={x,y:nearest(b.exit.y)};
      const entry=WireRouting.route(a.exit,first,obstacles,lanes);
      const exit=WireRouting.route(last,b.exit,obstacles,lanes);
      // Nearby devices can share their cross duct without detouring through the side gutter.
      const local=first.y===last.y&&Math.abs(a.exit.x-b.exit.x)<box.width*.45;
      points=local?WireRouting.route(a.exit,b.exit,obstacles,lanes):
        entry&&exit?[...entry,...exit]:WireRouting.route(a.exit,b.exit,obstacles,lanes);
    }else if(obstacles.length){
      points=WireRouting.route(a.exit,b.exit,obstacles,lanes);
    }else{
      const lane=(a.exit.y+b.exit.y)/2+(i%7-3)*3;
      points=[a.exit,{x:a.exit.x,y:lane},{x:b.exit.x,y:lane},b.exit];
    }
    if(!points){
      const edge=box.width-4;
      points=[a.exit,{x:edge,y:a.exit.y},{x:edge,y:b.exit.y},b.exit];
    }
    for(let j=1;j<points.length;j++)lanes.push([points[j-1],points[j]]);
    const geometry=coordinates([a.start,...points,b.start]);
    const traced=selectedWire===w;
    const layer=traced?overlay:svg;
    if(traced)layer.append(element('path',{d:geometry,class:'wire-halo'}));
    const path=element('path',{d:geometry,'data-wire':number,'data-from':w.a,'data-to':w.b,
      class:category+' '+(traced?'traced-wire':selectedWire?'group-wire dimmed-wire':'group-wire')});
    layer.append(path);
    if(ducts){
      const index=lab.wires.indexOf(w);
      const hit=element('path',{d:geometry,class:'wire-hit','data-trace-id':index});
      hit.onclick=()=>{
        const value=selectedWire===w?'':String(index);
        byId('wireTrace').value=value;
        setTrace(value);
      };
      layer.append(hit);
      if(byId('wireNumbers').checked||selectedWire===w){
        for(const {start,exit} of [a,b]){
          const dx=Math.sign(exit.x-start.x),dy=Math.sign(exit.y-start.y);
          const tag=element('text',{x:start.x+dx*13+4,y:start.y+dy*13-2,class:'wire-identifier'});
          tag.textContent=number;
          layer.append(tag);
        }
      }
    }
    if(traced){
      for(const endpoint of [w.a,w.b])terminals.get(endpoint).dataset.wireEnd=wireCategory(w);
      for(const {start} of [a,b]){
        layer.append(element('circle',{cx:start.x,cy:start.y,r:4,class:'wire-endpoint '+category}));
      }
    }
    if(!ducts&&points&&byId('wireNumbers').checked){
      let longest=-1, anchor;
      for(let j=1;j<points.length;j++){
        const first=points[j-1],second=points[j];
        const length=Math.hypot(first.x-second.x,first.y-second.y);
        if(length>longest){longest=length;anchor={x:(first.x+second.x)/2,y:(first.y+second.y)/2};}
      }
      if(anchor){
        const tag=element('text',{x:anchor.x+3,y:anchor.y-3,class:'wire-identifier'});
        tag.textContent=number;
        layer.append(tag);
      }
    }
  }
  svg.append(overlay);
}
function listWires(){
  selectedWire=null;
  byId('traceStatus').hidden=true;
  byId('clearTrace').hidden=true;
  const list=byId('wireList');
  const trace=byId('wireTrace');
  list.replaceChildren();
  trace.replaceChildren(new Option('اختر سلكًا',''));
  const group=byId('wiringFilter').value;
  for(const wire of lab.wires.filter(w=>group==='all'||group==='off'||group===w.group)){
    const index=lab.wires.indexOf(wire);
    const title='W'+(index+1)+' · '+wire.a+' → '+wire.b;
    trace.add(new Option(title,String(index)));
    const item=document.createElement('li'), button=document.createElement('button');
    button.textContent=title;
    button.onclick=()=>{
      trace.value=wire===selectedWire?'':String(index);
      setTrace(trace.value);
    };
    item.append(button);list.append(item);
  }
  drawWires();
}
function setTrace(value){
  selectedWire=value===''?null:lab.wires[Number(value)];
  const status=byId('traceStatus');
  status.hidden=!selectedWire;
  byId('clearTrace').hidden=!selectedWire;
  if(selectedWire){
    status.className='trace-status wire-'+wireCategory(selectedWire);
    status.textContent='W'+(Number(value)+1)+' · '+selectedWire.a+' → '+selectedWire.b;
  }
  if(selectedWire&&byId('devices').classList.contains('door-closed'))byId('cabinetDoor').click();
  drawWires();
}
byId('wireTrace').onchange=event=>setTrace(event.target.value);
byId('clearTrace').onclick=()=>{
  byId('wiringFilter').value='all';
  listWires();
};
byId('wiringFilter').onchange=listWires;
byId('wireNumbers').onchange=drawWires;
let wireFrame=0;
function scheduleWires(){
  if(wireFrame)return;
  wireFrame=requestAnimationFrame(()=>{
    wireFrame=0;
    drawWires();
  });
}
new ResizeObserver(scheduleWires).observe(byId('devices'));
listWires();
fresh();
