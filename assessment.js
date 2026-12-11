const Assessment = (() => {
  function create({panel, options, reset, refresh}) {
    panel.innerHTML=`
      <summary>تقييم تشخيص الأعطال</summary>
      <p>سجّل قياساتك بالملتيميتر، وحدد الأسباب، ثم أرسل التشخيص. يظهر الحل بعد الإجابة.</p>
      <label>نوع التمرين
        <select data-profile>
          <option value="single">عطل واحد</option><option value="complex">عطل يتطلب قياسات مقارنة</option>
          <option value="intermittent">عطل متقطّع</option><option value="multiple">عطلان متزامنان</option>
        </select>
      </label>
      <button type="button" data-begin>ابدأ التقييم</button>
      <div data-exercise hidden>
        <fieldset><legend>ما الأسباب التي أثبتتها بالقياس؟</legend></fieldset>
        <button type="button" data-submit>إرسال التشخيص</button>
        <button type="button" data-fix hidden>إصلاح والتحقق</button>
        <button type="button" data-finish>إنهاء التقييم</button>
        <p role="status" data-feedback></p>
        <ul data-evidence hidden></ul>
      </div>`;
    const find=selector=>panel.querySelector(selector);
    const profile=find('[data-profile]');
    const exercise=find('[data-exercise]');
    const feedback=find('[data-feedback]');
    const evidence=find('[data-evidence]');
    const fieldset=exercise.querySelector('fieldset');
    const submit=find('[data-submit]');
    const repair=find('[data-fix]');
    const activeControls=['guess','revealDiagnosis','diagnose','repair']
      .map(id=>document.getElementById(id)).filter(Boolean);
    const candidates=options.filter(([key])=>key&&key!=='none');
    const inputs=new Map(candidates.map(([key,name])=>{
      const label=document.createElement('label');
      const input=document.createElement('input');
      input.type='checkbox';
      input.value=key;
      label.append(input,document.createTextNode(' '+name));
      fieldset.append(label);
      return [key,input];
    }));

    let challenge, selectedProfile, phase='idle', start=0, offset=0, pulse, records, observed, verification, normal;
    function lock(active) {
      for(const control of activeControls)control.disabled=active;
    }
    function clear() {
      clearInterval(pulse);
      challenge=null;
      phase='idle';
      exercise.hidden=true;
      lock(false);
    }
    function announceVerification(event, complete) {
      if(event)observed.add(event);
      if(complete(observed,event)){
        phase='passed';
        feedback.textContent='تم التحقق من الإصلاح بنجاح.';
      }
    }

    find('[data-begin]').onclick=()=>{
      clear();
      selectedProfile=profile.value;
      challenge=Faults.scenario(selectedProfile,[...inputs.keys()]);
      records=new Set();
      observed=new Set();
      verification=new Map();
      normal=new Set();
      evidence.hidden=true;
      evidence.replaceChildren();
      phase='investigating';
      start=performance.now();
      offset=challenge.openMs ? Math.floor(Math.random()*(challenge.openMs+challenge.closedMs)) : 0;
      for(const input of inputs.values()){input.checked=false;input.disabled=false;}
      exercise.hidden=false;
      submit.disabled=false;
      repair.hidden=true;
      lock(true);
      reset();
      feedback.textContent='قِس الدائرة. يُسجّل القياس عند وضع المجسّين أو تغيّر القراءة أثناء اتصالهما.';
      if(challenge.openMs)pulse=setInterval(refresh,150);
    };
    find('[data-finish]').onclick=()=>{clear();reset();};

    submit.onclick=()=>{
      if(phase!=='investigating')return;
      const picked=[...inputs].filter(([,input])=>input.checked).map(([key])=>key);
      if(!records.size){
        feedback.textContent='سجّل قياسًا صالحًا بالمجسّين قبل إرسال التشخيص.';
        return;
      }
      if(picked.length!==challenge.keys.length||!challenge.keys.every(key=>picked.includes(key))){
        feedback.textContent='التشخيص يحتاج مراجعة. افحص مسارات التغذية والإشارة وقارن القياسات.';
        return;
      }
      if(!challenge.keys.every(key=>verification.has(key))){
        feedback.textContent='حدد قياسًا يميّز كل سبب اخترته عن الحالة السليمة، ثم أعد الإرسال.';
        return;
      }
      if(selectedProfile==='complex'&&!challenge.keys.every(key=>verification.get(key).length>=2)){
        feedback.textContent='أضف قياسًا ثانيًا بطريقة مختلفة أو عند طرف آخر لتأكيد التشخيص.';
        return;
      }
      if(challenge.openMs&&!verification.get(challenge.keys[0]).some(item=>normal.has(item.signature))){
        feedback.textContent='راقب الزوج نفسه حتى تسجّل القراءة أثناء ظهور المشكلة وأثناء اختفائها.';
        return;
      }
      evidence.replaceChildren(...challenge.keys.map(key=>{
        const item=document.createElement('li');
        const samples=verification.get(key);
        const witnesses=challenge.openMs?[samples.find(sample=>normal.has(sample.signature))]:
          samples.slice(0,selectedProfile==='complex'?2:1);
        item.textContent=options.find(([code])=>code===key)[1]+' · '+witnesses.map(witness=>
          `${witness.pair}: ${witness.reading} · بعد إزالة هذا السبب: ${witness.expected}`
        ).join(' | ');
        return item;
      }));
      evidence.hidden=false;
      clearInterval(pulse);
      phase='diagnosed';
      submit.disabled=true;
      for(const input of inputs.values())input.disabled=true;
      repair.hidden=false;
      feedback.textContent='تشخيص مدعوم بالقياسات. الأسباب: '+candidates
        .filter(([key])=>challenge.keys.includes(key)).map(([,name])=>name).join('، ');
    };
    repair.onclick=()=>{
      phase='verifying';
      repair.hidden=true;
      observed.clear();
      reset();
      feedback.textContent='تم الإصلاح. شغّل الدائرة واختبر استجابتها في حالات التشغيل والإيقاف أو حدّي الإشارة.';
    };
    return {
      enabled:()=>phase!=='idle',
      faults:()=>challenge&&['investigating','diagnosed'].includes(phase)
        ? (phase==='diagnosed'?challenge.keys:Faults.present(challenge,performance.now()-start,offset))
        : undefined,
      clear,
      record({mode,a,b,reading,compare}){
        if(phase!=='investigating'||!a||!b||a===b||!['V','D','R','C'].includes(mode)||
            ['—','ISOLATE!','SHORT','FLOAT'].includes(reading))return;
        const signature=[mode,a,b].join('|');
        records.add(signature+'|'+reading);
        for(const key of challenge.keys){
          const expected=compare(key);
          if(expected===reading){normal.add(signature);continue;}
          const samples=verification.get(key)||[];
          if(!samples.some(item=>item.signature===signature)){
            samples.push({signature,pair:a+' ↔ '+b,reading,expected});
            verification.set(key,samples);
          }
        }
      },
      observe(event,complete){
        if(phase==='verifying')announceVerification(event,complete);
      }
    };
  }
  return {create};
})();
