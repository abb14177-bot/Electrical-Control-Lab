/* Electrical schematic symbols are shown in the de-energized reference state. */
const Schematic = (() => {
  const ns='http://www.w3.org/2000/svg';
  function sheet(svg,width,height,title,locate) {
    svg.replaceChildren();
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    svg.style.minWidth=Math.min(width,600)+'px';
    svg.setAttribute('aria-label',title);
    function mark(type,attrs,value) {
      const node=document.createElementNS(ns,type);
      for(const [key,data] of Object.entries(attrs))node.setAttribute(key,data);
      if(value)node.textContent=value;
      svg.append(node);
      return node;
    }
    const path=(d,style)=>mark('path',{d,class:style||'conductor'});
    const label=(x,y,value,style='')=>mark('text',{x,y,class:style},value);
    const dot=(cx,cy)=>mark('circle',{cx,cy,r:3,class:'junction'});
    const circle=(cx,cy,r)=>mark('circle',{cx,cy,r,class:'symbol'});
    const box=(x,y,width,height)=>mark('rect',{x,y,width,height,class:'symbol'});
    function pin(x,y,value,id){
      if(!locate||!id)return label(x,y,value,'pin-label');
      const group=mark('g',{class:'schematic-pin',role:'button',tabindex:'0','aria-label':id,'data-pin':id});
      const hit=mark('rect',{x:x-19,y:y-15,width:38,height:22,rx:3});
      const text=label(x,y,value,'pin-label');
      group.append(hit,text);
      const activate=()=>locate(id);
      group.addEventListener('click',activate);
      group.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();activate();}
      });
    }
    return {path,label,dot,circle,box,pin};
  }

  function power(svg,kind,locate) {
    const reverse=kind==='reverse',star=kind==='star';
    const {path,label,circle,box,dot,pin}=sheet(svg,620,star?630:520,'مخطط القدرة ثلاثي الخطوط',locate);
    const columns=[140,260,380];
    const numbers=['1L1','3L2','5L3'], outputs=['2T1','4T2','6T3'];
    const phase=['L1','L2','L3'];
    function poles(xs,y,name,breaker=false) {
      xs.forEach((x,i)=>{
        circle(x,y-14,2);circle(x,y+14,2);
        path(`M${x} ${y-14} l10 25`,'symbol');
        if(breaker)path(`M${x+4} ${y-2} l9 -3`,'symbol');
        pin(x-17,y-18,numbers[i],name+'.'+numbers[i]);
        pin(x-17,y+29,outputs[i],name+'.'+outputs[i]);
      });
      path(`M${xs[0]+8} ${y} H${xs.at(-1)+14}`,'mechanical');
      label(xs.at(-1)+49,y+4,name);
    }
    columns.forEach((x,i)=>{
      pin(x,28,phase[i],'X1.'+phase[i]);
      path(`M${x} 35 V66`);
    });
    poles(columns,80,'QF1',true);

    if(reverse) {
      const left=[85,145,205],right=[300,360,420];
      columns.forEach((x,i)=>{
        const lane=125+i*12;
        path(`M${x} 94 V${lane} H${left[i]} V176 M${x} ${lane} H${right[i]} V176`);
        path(`M${left[i]} 204 V${242+i*12} H${x} V302`);
        const destination=columns[2-i];
        path(`M${right[i]} 204 V${280+i*10} H${destination} V302`);
        dot(x,lane);dot(destination,280+i*10);
      });
      poles(left,190,'KF');poles(right,190,'KR');
      label(520,262,'Interlock KF ↔ KR','pin-label');
      label(310,501,'L3 → QF1 → KR 5L3 / 6T3 → FR1 1L1 → M1 U1');
    } else {
      columns.forEach(x=>path(`M${x} 94 V176 M${x} 204 V302`));
      poles(columns,190,star?'KM':'KM1');
    }
    columns.forEach((x,i)=>{
      box(x-7,302,14,31);
      path(`M${x} 333 V382 L${251+i*9} 411`);
      pin(x-20,298,numbers[i],'FR1.'+numbers[i]);
      pin(x-20,348,outputs[i],'FR1.'+outputs[i]);
      if(kind==='dol'){
        circle(x,367,3);
        pin(x+24,367,'X1:'+['U','V','W'][i],'X1.'+['U','V','W'][i]);
      } else pin(x,372,['U1','V1','W1'][i],'M1.'+['U1','V1','W1'][i]);
    });
    label(430,322,'FR1');
    circle(260,445,35);
    label(260,443,'M1');
    label(260,465,'3~');
    path('M420 445 H295');
    pin(420,432,'PE','X1.PE');
    pin(305,469,'PE','M1.PE');
    if(!star)return;
    // The six-pole motor terminals are repeated by designation in these branches.
    path('M62 536 H94 M125 536 H232 V596 M125 566 H232 M125 596 H232 M62 566 H94 M62 596 H94');
    dot(232,566);
    const ends=['U2','V2','W2'],delta=['V1','W1','U1'];
    for(const [i,end] of ends.entries()){
      const y=536+30*i;
      pin(40,y+4,end,'M1.'+end);
      pin(84,y+15,numbers[i],'KY.'+numbers[i]);
      pin(149,y+15,outputs[i],'KY.'+outputs[i]);
      path(`M94 ${y} l29 -10 M329 ${y} H368 M399 ${y} H458 M368 ${y} l29 -10`,'symbol');
      pin(310,y+4,end,'M1.'+end);
      pin(353,y+15,numbers[i],'KD.'+numbers[i]);
      pin(429,y+15,outputs[i],'KD.'+outputs[i]);
      pin(480,y+4,delta[i],'M1.'+delta[i]);
    }
    path('M109 520 V606 M383 520 V606','mechanical');
    label(195,527,'KY');label(462,527,'KD');
  }

  function ladder(svg,kind,locate) {
    const dol=kind==='dol',reverse=kind==='reverse',star=kind==='star';
    const height=dol?565:star?480:445;
    const {path,label,box,dot,pin}=sheet(svg,810,height,'مخطط التحكم بالسلم',locate);
    const left=32,right=774,top=64;
    const bottom=dol?458:star?430:402;
    label(left,32,'L');label(right,32,'N');
    path(`M${left} 42 V${top} M${right} 42 V${bottom}`);
    function contact(x,y,id,pins,nc=false) {
      path(`M${x-17} ${y-10} v20 M${x+17} ${y-10} v20`,'symbol');
      if(nc)path(`M${x-21} ${y+14} l42 -28`,'symbol');
      label(x,y-17,id);
      const device=id==='QF1 OF'&&!dol?'QF1':
        id==='STOP'&&!dol?'SB0':id==='START'&&star?'SB1':id.split(' · ')[0];
      const labels=dol&&id==='STOP'?['1','2']:dol&&id==='START'?['3','4']:pins;
      pin(x-20,y+23,labels[0],device+'.'+pins[0]);
      pin(x+20,y+23,labels[1],device+'.'+pins[1]);
    }
    function coil(x,y,id,pins=[id==='KT'?'A3':'A1','A2']) {
      box(x-28,y-12,56,24);
      label(x,y+4,id,'pin-label');
      pin(x-32,y+25,pins[0],id+'.'+pins[0]);
      pin(x+32,y+25,pins[1],id+'.'+pins[1]);
    }
    function series(y,leftX,rightX,items){
      let cursor=leftX;
      for(const {x,id,pins,nc,shape} of items){
        const half=shape==='coil'?28:17;
        path(`M${cursor} ${y} H${x-half}`);
        if(shape==='coil')coil(x,y,id,pins);
        else if(shape==='fuse'){box(x-17,y-7,34,14);path(`M${x-17} ${y} h34`);label(x,y-17,id);pin(x-20,y+23,'1',id+'.1');pin(x+20,y+23,'2',id+'.2');}
        else contact(x,y,id,pins,nc);
        cursor=x+half;
      }
      path(`M${cursor} ${y} H${rightX}`);
    }
    series(top,left,760,[
      {x:120,id:'QF2',pins:['1','2']},{x:238,id:'FU1',shape:'fuse'},
      {x:360,id:'QF1 OF',pins:['11','14']},{x:490,id:'STOP',pins:dol?['11','12']:['1','2'],nc:true},
      {x:627,id:'FR1',pins:['95','96'],nc:true}
    ]);
    // The safety chain folds back to the left via a labeled conductor continuation.
    label(758,51,'C1','pin-label');dot(760,top);
    label(left,108,'C1','pin-label');path(`M${left} 116 V${dol?196:reverse?308:148}`);
    function start(y,button,id,interlock,coilId=id,coilPins) {
      const branch=interlock?305:202,end=555;
      if(interlock)series(y,left,branch,[{x:159,id:interlock,pins:['21','22'],nc:true}]);
      else path(`M${left} ${y} H${branch}`);
      series(y,branch,end,[{x:399,id:button,pins:dol?['13','14']:['3','4']}]);
      path(`M${branch} ${y} v41 M${end} ${y} v41`);
      series(y+41,branch,end,[{x:399,id,pins:['13','14']}]);
      dot(branch,y);dot(end,y);
      series(y,end,right,[{x:675,id:coilId,pins:coilPins,shape:'coil'}]);
      if(interlock){
        // Feed the relay contact from after the same electrical interlock.
        const contactRow=y+94;
        path(`M${branch} ${y+41} V${contactRow}`);
        dot(branch,y+41);
        series(contactRow,branch,right,[
          {x:399,id:coilId,pins:['13','14']},{x:675,id,shape:'coil'}
        ]);
      }
    }
    if(dol){
      for(const [y,mode,pins,net] of [[135,'HAND',['13','14'],'C2'],[196,'AUTO',['23','24'],'C3']]){
        series(y,left,245,[{x:136,id:'SA1 · '+mode,pins}]);
        label(245,y-12,net,'pin-label');
        dot(245,y);
      }
      dot(left,135);
      const hand=269,auto=375,autoContact=519,join=554;
      const relayCoil=['13','14'],relayContact=['9','5'];
      label(left,hand-12,'C2','pin-label');
      start(hand,'START','KM1',null,'KA1',relayCoil);
      label(left,auto-12,'C3','pin-label');
      series(auto,left,right,[
        {x:399,id:'B1',pins:['13','14']},{x:675,id:'KA2',pins:relayCoil,shape:'coil'}
      ]);
      label(left,bottom-12,'C2','pin-label');
      label(left,autoContact-12,'C3','pin-label');
      series(bottom,left,right,[
        {x:399,id:'KA1',pins:relayContact},{x:675,id:'KM1',shape:'coil'}
      ]);
      series(autoContact,left,join,[{x:399,id:'KA2',pins:relayContact}]);
      path(`M${join} ${autoContact} V${bottom}`);
      dot(join,bottom);
      dot(right,hand);
      dot(right,auto);
      return;
    }
    if(reverse){
      start(148,'SBF','KF','KR','KAF');
      dot(left,148);
      dot(right,148);
      dot(right,242);
      dot(right,308);
      start(308,'SBR','KR','KF','KAR');
    }
    if(star){
      start(148,'START','KM');
      dot(580,148);
      path('M580 148 V232');
      label(580,245,'C2','pin-label');
      label(left,217,'C2','pin-label');
      path(`M${left} 225 V398`);
      series(245,left,right,[{x:675,id:'KT',shape:'coil'}]);
      series(323,left,right,[{x:248,id:'KT · Y',pins:['15','18']},{x:447,id:'KD',pins:['21','22'],nc:true},{x:675,id:'KY',shape:'coil'}]);
      series(398,left,right,[{x:248,id:'KT · Δ',pins:['15','28']},{x:447,id:'KY',pins:['21','22'],nc:true},{x:675,id:'KD',shape:'coil'}]);
      dot(left,245);dot(left,323);
    }
  }

  function signals(svg,kind,locate) {
    const {path,label,box,circle,dot,pin}=sheet(svg,600,kind==='level'?392:310,'مخطط توصيل إشارات 24 فولت',locate);
    function tag(x,y,title,pins){
      box(x,y,120,65);
      label(x+60,y+31,title);
      for(const [offset,name] of pins)pin(x+offset,y+57,name,title.split(' · ')[0]+'.'+(title.startsWith('PS')&&name==='−'?'0V':name));
    }
    if(kind==='loop'){
      tag(55,55,'PS · 24 V',[[25,'+'],[95,'−']]);
      tag(240,55,'TX · 4–20 mA',[[25,'+'],[95,'−']]);
      path('M80 120 V170 H265 V120 M335 120 V190 H410 M150 120 V233 H520 V190 H452');
      box(410,182,42,16);label(431,171,'250 Ω');pin(409,209,'AI+','AI.+');pin(455,209,'AI−','AI.−');
      return;
    }
    pin(45,26,'+24 V','PS.+');pin(555,26,'0 V','PS.0V');
    path(`M45 35 V${kind==='level'?327:218} M555 35 V${kind==='level'?345:247}`);
    function plcSupply(top){
      path(`M45 51 H335 V${top} M401 ${top} V51 H555 M476 ${top} V73 H555`);
      pin(335,top+21,'+','PLC.+');pin(401,top+21,'−','PLC.−');
      pin(476,top+21,'COM0','PLC.COM0');
      dot(45,51);dot(555,51);dot(555,73);
    }
    if(kind==='sensor'){
      tag(119,105,'B1 · PNP',[[23,'BN'],[60,'BK'],[97,'BU']]);
      box(302,105,208,78);label(405,158,'PLC');
      plcSupply(105);
      path('M45 218 H142 V170 M216 170 V247 H555 M179 170 V273 H370 V183');
      pin(370,179,'I0','PLC.I0');
      return;
    }
    box(309,105,201,191);label(419,161,'PLC');
    plcSupply(105);
    for(const [i,y] of [173,232].entries()){
      const id=i?'LSH':'LSL';
      path(`M45 ${y} H151 M195 ${y} H309`);
      path(`M151 ${y} l39 -12`,'symbol');
      circle(151,y,2);circle(195,y,2);dot(45,y);
      label(173,y-22,id);
      pin(140,y+22,'COM',id+'.COM');
      pin(201,y+22,'NO',id+'.NO');
      pin(329,y+4,'I'+i,'PLC.I'+i);
    }
    path('M45 327 H354 V296 M354 296 V267 H386 M429 267 H459 V296 M459 296 V345 H481 M509 345 H555');
    path('M386 267 l35 -12','symbol');
    circle(386,267,2);circle(429,267,2);
    pin(354,291,'COM1','PLC.COM1');pin(459,291,'Q0','PLC.Q0');
    circle(495,345,14);path('M487 337 l16 16 M487 353 l16 -16','symbol');label(495,320,'H1');
    pin(470,372,'+','H1.+');pin(520,372,'−','H1.−');
  }

  function draw(container,kind,locate) {
    const select=document.createElement('select');
    select.setAttribute('aria-label','مجموعة المخطط');
    const withPower=['dol','star','reverse'].includes(kind);
    if(withPower)select.add(new Option('مخطط القدرة','power'));
    select.add(new Option(withPower?'مخطط التحكم':'مخطط الإشارات','control'));
    const viewport=document.createElement('div');
    viewport.className='schematic-viewport';
    viewport.dir='ltr';
    const drawing=document.createElementNS(ns,'svg');
    drawing.setAttribute('role','group');
    const note=document.createElement('p');
    note.textContent=withPower?'الرموز في وضع السكون. الأرقام بجانب التلامسات هي أرقام الأطراف.':'تتبّع تغذية 24 V والإشارة والرجوع إلى 0 V من نقاط الأطراف.';
    note.textContent+=' اختر رقم الطرف للانتقال إلى موقعه على اللوحة.';
    viewport.append(drawing);
    container.append(select,viewport,note);
    const render=()=>{
      if(select.value==='power')power(drawing,kind,locate);
      else if(withPower)ladder(drawing,kind,locate);
      else signals(drawing,kind,locate);
    };
    select.onchange=render;
    render();
  }
  return {draw};
})();
