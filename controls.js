/* Low-voltage training circuits. Voltages are DC. */
const Controls = (() => {
  const specs = {
    sensor: {
      title:'حساس اقتراب PNP ومدخل PLC',
      note:'قرّب القطعة ثم أبعدها. الحساس يرسل +24 V إلى I0 عند الكشف. طرف COM0 هو مرجع المداخل.',
      actions:[['target','تقريب القطعة','إبعاد القطعة']],
      devices:[
        ['PS','مصدر 24 V',['+','0V']],['B1','حساس PNP ثلاثي الأسلاك',['BN','BU','BK']],
        ['PLC','مدخل رقمي',['+','−','COM0','I0']]
      ],
      wires:[['PS.+','B1.BN'],['PS.0V','B1.BU'],['PS.+','PLC.+'],['PS.0V','PLC.−'],
        ['PS.0V','PLC.COM0'],['B1.BK','PLC.I0','signal']],
      faults:{
        signal:['قطع سلك الإشارة BK','قرّب القطعة. قِس B1.BK إلى PS.0V ثم PLC.I0 إلى PLC.COM0. ظهور 24 V على BK و0 V على المدخل يحصر القطع بينهما.'],
        sensor:['خرج الحساس عالق على OFF','قِس B1.BN إلى B1.BU للتحقق من 24 V. قرّب القطعة وقِس B1.BK إلى PS.0V. بقاء 0 V مع سلامة التغذية يشير إلى خرج الحساس.']
      }
    },
    level: {
      title:'تحكم مستوى خزان بعوامتين',
      note:'يبدأ طلب التعبئة عند المستوى المنخفض ويستمر حتى الممتلئ. يغذي تلامس الريليه COM1–Q0 مصباح الطلب بجهد 24 V.',
      actions:[['low','مستوى منخفض'],['middle','مستوى وسط'],['high','خزان ممتلئ']],
      devices:[
        ['PS','مصدر 24 V',['+','0V']],['LSL','عوامة الحد الأدنى',['COM','NO']],
        ['LSH','عوامة الحد الأعلى',['COM','NO']],['PLC','متحكم المستوى',['+','−','COM0','I0','I1','COM1','Q0']],
        ['H1','مصباح طلب التعبئة',['+','−']]
      ],
      wires:[['PS.+','LSL.COM'],['PS.+','LSH.COM'],['LSL.NO','PLC.I0','lowWire'],['LSH.NO','PLC.I1','highWire'],
        ['PS.+','PLC.+'],['PS.0V','PLC.−'],['PS.0V','PLC.COM0'],['PS.+','PLC.COM1'],
        ['PLC.Q0','H1.+'],['PS.0V','H1.−']],
      faults:{
        lowWire:['قطع إشارة الحد الأدنى','اختر مستوى منخفض. قِس LSL.NO إلى PS.0V ثم PLC.I0 إلى PLC.COM0. توقع 24 V عند العوامة و0 V عند المدخل مع السلك المفتوح.'],
        highWire:['قطع إشارة الحد الأعلى','ابدأ عند المنخفض ثم اختر ممتلئ. قِس LSH.NO إلى PS.0V ثم PLC.I1 إلى PLC.COM0. وجود 24 V عند العوامة و0 V عند المدخل يحدد القطع.'],
        lamp:['مصباح التعبئة مفتوح','اختر مستوى منخفض. قِس H1.+ إلى H1.−. وجود 24 V مع انطفاء المصباح يوجه الفحص إليه. بعد العزل تكون مقاومته OL.']
      }
    },
    loop: {
      title:'حلقة إرسال 4–20 mA',
      note:'غيّر قيمة العملية من 0 إلى 100%. الشنت 250 Ω يحول 4–20 mA إلى 1–5 V على المدخل.',
      devices:[
        ['PS','مصدر 24 V',['+','0V']],['TX','مرسل بسلكين',['+','−']],
        ['AI','مدخل تناظري وشنت 250 Ω',['+','−']]
      ],
      wires:[['PS.+','TX.+'],['TX.−','AI.+','loopOpen'],['AI.−','PS.0V']],
      faults:{
        loopOpen:['انقطاع سلك الحلقة','اختر 50%. قِس TX.+ إلى PS.0V لتأكيد وجود 24 V ثم قِس AI.+ إلى AI.−. ظهور 0 V على الشنت يعني عدم مرور تيار؛ اعزل التغذية وافحص استمرارية TX.− إلى AI.+.'],
        lowSignal:['المرسل عالق عند 4 mA','اختر 50%. المتوقع 3 V على AI.+ إلى AI.−. إذا بقي 1 V عند تغيير قيمة العملية، فالمرسل عالق عند الحد الأدنى مع استمرار مرور 4 mA.'],
        shunt:['قيمة الشنت 100 Ω بدل 250 Ω','اختر 50%. قراءة 1.2 V على AI.+ إلى AI.− تعني أن التحويل غير صحيح. اعزل التغذية وقِس المقاومة بين الطرفين؛ في التمرين تظهر 100 Ω بدل 250 Ω.']
      }
    }
  };

  function design(kind) {
    if (!Object.hasOwn(specs,kind)) return null;
    const spec = specs[kind];
    const devices = spec.devices.map(([id,label,pins])=>({id,label,pins,photo:{PS:'PS24',PLC:'PLC221',H1:'H1LED'}[id]}));
    const wires = spec.wires.map(([a,b,fault])=>({a,b,fault,group:'control'}));
    const nodes = devices.flatMap(d=>d.pins.map(pin=>d.id+'.'+pin));
    const guides=Object.fromEntries(Object.entries(spec.faults).map(([key,[name,instruction]])=>[key,[name,[instruction]]]));
    const faults = Object.fromEntries(Object.entries(spec.faults).map(([key,[name]])=>[key,name]));
    function edges(s) {
      const connections = wires.filter(w=>!Faults.active(s,w.fault)).map(w=>[w.a,w.b,0]);
      if (kind==='sensor') {
        connections.push(['PLC.I0','PLC.COM0',10000]);
        if (!s.isolated && s.target && !Faults.active(s,'sensor')) connections.push(['B1.BN','B1.BK',0]);
      } else if (kind==='level') {
        connections.push(['PLC.I0','PLC.COM0',10000],['PLC.I1','PLC.COM0',10000]);
        if (s.level==='low') connections.push(['LSL.COM','LSL.NO',0]);
        if (s.level==='high') connections.push(['LSH.COM','LSH.NO',0]);
        if (!s.isolated && s.filling) connections.push(['PLC.COM1','PLC.Q0',0]);
        if (!Faults.active(s,'lamp')) connections.push(['H1.+','H1.−',2400]);
      } else {
        const shunt=Faults.active(s,'shunt')?100:250;
        const amps=Faults.active(s,'lowSignal')?.004:.004+.016*s.percent/100;
        connections.push(['AI.+','AI.−',shunt]);
        if (!s.isolated) connections.push(['TX.+','TX.−',24/amps-shunt]);
      }
      return connections;
    }
    function network(s) {
      return Network.create(edges(s),nodes,s.isolated?{}:{'PS.+':[24,0],'PS.0V':[0,0]});
    }
    function settle(s) {
      if (kind!=='level') return s;
      const n=network(s);
      const input=pin=>(n.voltage('PLC.'+pin,'PLC.COM0')??0)>18;
      const powered=(n.voltage('PLC.+','PLC.−')??0)>18;
      return {...s,filling:powered&&!input('I1')&&(input('I0')||s.filling)};
    }
    function inspect(s) {
      const n=network(s);
      const input=(pin,ref)=>(n.voltage(pin,ref)??0)>18;
      const on=kind==='sensor'?input('PLC.+','PLC.−')&&input('PLC.I0','PLC.COM0'):
        kind==='level'&&!Faults.active(s,'lamp')&&input('H1.+','H1.−');
      const signal=kind==='loop'?n.voltage('AI.+','AI.−'):null;
      const status=kind==='sensor'?'مدخل PLC ‏I0 = '+Number(on):
        kind==='level'?'طلب التعبئة '+(s.filling?'فعّال':'متوقف')+' · المصباح '+(on?'مضاء':'مطفأ'):
        'المدخل التناظري '+(signal===null?'عائم':signal.toFixed(2)+' V');
      return {
        status,on,
        read(mode,a,b){
          if (mode==='R'||mode==='C') {
            if(!s.isolated)return 'ISOLATE!';
            const value=n.resistance(a,b);
            return mode==='C'?(value<50?'● BEEP':'OL'):Number.isFinite(value)?value.toFixed(1)+' Ω':'OL';
          }
          if (mode==='V') return '0.0 V';
          const delta=n.difference(a,b);
          return s.isolated?'0.00 V':delta===null?'FLOAT':(Math.abs(delta[0])<1e-9?0:delta[0]).toFixed(2)+' V DC';
        }
      };
    }
    return {...spec,devices,wires,faults,guides,settle,inspect};
  }
  return {design};
})();
