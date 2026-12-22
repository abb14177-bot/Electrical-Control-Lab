const Diagnosis = (() => {
  const isolated = 'اعزل التغذية بالكامل واختر الاستمرارية.';
  const live = 'شغّل قاطعي القدرة والكنترول واختر V AC.';
  const closedContact = (title, terminals, conclusion) => [title, [
    isolated,
    `ضع المجسّين على ${terminals}. المتوقع في الحالة السليمة BEEP، أما OL فيعني أن المسار مفتوح.`,
    conclusion
  ]];
  const coil = (id, command) => [`ملف ${id} مفتوح`, [
    live,
    `قِس بين A1 وA2 على ${id} أثناء ${command}. ظهور 230 V مع غياب الالتقاط يوجّه الفحص إلى الملف.`,
    'اعزل التغذية ثم قِس المقاومة عبر الملف. ظهور OL يؤكد أن الملف مفتوح. بعد الإصلاح أعد أمر التشغيل وتأكد من الالتقاط.'
  ]];
  const holding = id => [`تلامس التثبيت في ${id}`, [
    live,
    'اضغط START ثم حرّره. إذا التقط الكونتاكتور فقط أثناء الضغط فمسار التشغيل اللحظي يعمل.',
    `قِس V AC بين طرفي الملف A1–A2 على ${id}. تظهر نحو 230 V أثناء الضغط و0 V بعد التحرير في هذا العطل. افحص تلامس التثبيت 13–14، ثم تحقّق بعد الإصلاح من استمرار التشغيل عند تحرير START.`
  ]];
  const overload = closedContact('تلامس FR1 ‏95–96 مفتوح','FR1 ‏95–96',
    'تحقّق من أن FR1 غير مفصول، ثم قِس 97–98. إذا ظل 97–98 مفتوحًا أيضًا، فالمشكلة في تلامس 95–96. في الفصل الحراري الحقيقي يعطي 97–98 استمرارية.');
  const fuse = closedContact('الفيوز FU1 مفتوح','FU1 ‏1–2','إذا قرأت OL فالفيوز قطع مسار الكنترول. بعد الإصلاح أعد القياس على الطرفين، ثم جرّب التشغيل.');
  const stop = closedContact('تلامس STOP مفتوح','طرفي STOP وزر الإيقاف محرّر',
    'تلامس STOP طبيعيًا مغلق. إذا بقي OL بعد تحرير الزر فلن تصل تغذية الكنترول إلى ما بعده.');
  const healthy = ['دائرة سليمة',[
    live,
    'تحقق من 230 V بين L وN ومن 400 V بين كل زوج فازات عند التغذية.',
    'أعطِ أمر التشغيل المناسب ثم اختبر STOP. راقب أن المحرك يعمل في وضعه المتوقع ثم يفصل عند الإيقاف.'
  ]];

  const dol = {
    fuse,stop,ol:overload,aux:holding('KM1'),
    start:['تلامس START مفتوح',[
      isolated,'قِس بين START ‏3–4 مع تحرير الزر ثم أثناء تثبيته. الطبيعي أن تتغير OL إلى BEEP.',
      'إذا بقيت OL أثناء تثبيت START فالتلامس مفتوح ولا يمر أمر التشغيل.'
    ]],
    coil:coil('KM1','تثبيت START'),
    neutral:['قطع في مسار النيوترال',[
      live,'أثناء تثبيت START قِس A1–A2 ثم A2–N عند X1. في هذا العطل القراءة الأولى 0 V، والثانية نحو 230 V.',
      'وصول الجهد إلى A2 عبر الملف يدل على أن الرجوع إلى N مفتوح. بعد العزل قِس استمرارية A2 إلى N على X1 لتأكيد القطع.'
    ]],
    phase:['فقدان L2 بين QF1 وKM1',[
      live,'التقط KM1. قِس بين 2T1 و4T2 عند QF1. المتوقع 400 V، ما يثبت أن الفاز وصل إلى خرج القاطع.',
      'قِس 1L1–3L2 عند مدخل KM1. قراءة نحو 200 V هنا في هذا التمرين تشير إلى L2 مفقود وجهد راجع عبر المحرك. القطع يقع بين خرج QF1 ومدخل KM1.'
    ]],
    pole:['القطب الأوسط في KM1 مفتوح',[
      live,'مع التقاط KM1 قِس 1L1–3L2 عند مدخله. بقاء 400 V يثبت أن L2 وصلت إلى الكونتاكتور.',
      'قِس 2T1–4T2 عند خرجه. نحو 200 V هنا مع 400 V عند المدخل يحدد المشكلة في القطب الأوسط للكونتاكتور.'
    ]],
    none:healthy
  };

  const phase = id => ['فقدان L2 بعد QF1',[
    live,'قِس 2T1–4T2 عند QF1 للتحقق من وجود 400 V عند خرج القاطع.',
    `شغّل الدائرة وقارن هذه القراءة بجهد 1L1–3L2 عند مدخل ${id}. غياب 400 V عند مدخل الكونتاكتور رغم وجودها عند خرج القاطع يحدد مكان القطع قبل الكونتاكتور.`
  ]];
  const pole = (id, command, next) => [`قطب أوسط مفتوح في ${id}`,[
    live,
    `أعطِ أمر ${command} وانتظر التقاط ${id}. افحص الجهد مباشرة بين 3L2 و4T2 على القطب نفسه. المتوقع نحو 0 V على تلامس مغلق.`,
    `وجود فرق جهد عبر القطب مع التقاط ${id} يحدد أنه مفتوح. ${next}`
  ]];
  const reverse = {
    fuse,stop,phase:phase('KF'),overloadContact:overload,hold:holding('KF'),
    pole:pole('KR','الرجوع','قارن أيضًا قراءة الفاز قبل KR وبعده عند FR1.'),
    reverseCoil:coil('KR','الضغط على START REV بعد STOP'),
    reverseStart:['زر الرجوع لا يوصل أمر التشغيل',[
      isolated,'قِس SBR ‏3–4 أثناء الضغط على START REV. التلامس السليم يعطي BEEP أثناء الضغط فقط.',
      'إذا بقي OL فالزر مفتوح. في وضع V AC، قِس بين A1 وA2 على KAR أثناء START REV للتأكد من وصول أمر الرجوع إلى الريليه.'
    ]],
    forwardRelayCoil:coil('KAF','تثبيت START FWD'),
    reverseRelayContact:['تلامس KAR ‏13–14 مفتوح',[
      live,'ثبّت START REV. قِس بين A1 وA2 على KAR وتحقق من وجود 230 V ومن التقاط الريليه.',
      'قِس بين 13 و14 على KAR. فرق جهد يقارب 230 V مع التقاط الريليه يعني بقاء التلامس مفتوحًا. تحقّق من قراءة 0 V بين A1 وA2 على KR.'
    ]],
    interlock:closedContact('تلامس تشابك KF ‏21–22 مفتوح','KF ‏21–22 وكونتاكتور الأمام مفصول',
      'المفروض أن يسمح هذا التلامس بتغذية الرجوع عند توقف الأمام. إذا بقي OL فسيتوقف أمر الرجوع قبل الريليه KAR والكونتاكتور KR.')
  };
  const star = {
    fuse,stop,phase:phase('KM'),overloadContact:overload,hold:holding('KM'),
    pole:['القطب الأوسط في KD مفتوح',[
      live,'شغّل الدائرة وانتظر مرحلة المثلث. تأكد من التقاط KD ومن وجود 400 V بين U1 وV1 عند المحرك.',
      'قِس بين 3L2 و4T2 على KD. فرق الجهد عبر القطب الملتقط يحدد أن وصلة المثلث لا تُغلق في هذا المسار.'
    ]],
    timerCoil:['انقطاع داخلي في تغذية المؤقت',[
      live,'بعد التقاط KM، قِس بين KT ‏A3–A2 ثم بين KT ‏15 وN. تحقق من وجود 230 V في القياسين.',
      'افحص 18 إلى N في بداية التشغيل و28 إلى N بعد انتهاء التوقيت. غياب الخرجين مع سلامة التغذية يشير إلى المؤقت. بعد الإصلاح تحقق من تشغيل النجمة ثم الفصل ثم المثلث.'
    ]],
    timerStuck:['المؤقت عالق على النجمة',[
      live,'ابدأ التشغيل وانتظر أكثر من 3.1 ثانية. إذا بقي KY ملتقطًا دون انتقال إلى KD افحص خرج المؤقت.',
      'قِس KT ‏18 إلى N. بقاء نحو 230 V على خرج النجمة بعد انتهاء الزمن يفرّق العطل عن خروج المثلث المفتوح، حيث تفصل النجمة في تلك الحالة.'
    ]],
    timerOutput:['خرج المثلث في المؤقت مفتوح',[
      live,'ابدأ التشغيل وانتظر أكثر من 3.1 ثانية. إذا فصل KY ولم يلتقط KD، ابدأ من خرج المؤقت.',
      'قِس KT ‏15 إلى N ثم KT ‏28 إلى N. وجود 230 V على 15 مع غيابها عن 28 بعد الانتقال يحدد خرج المؤقت. وصول 230 V عبر KD ‏A1–A2 مع غياب الالتقاط يوجّهك إلى ملف KD بدل المؤقت.'
    ]],
    starCoil:coil('KY','الثواني الأولى بعد START وقبل انتقال المؤقت'),
    deltaCoil:coil('KD','مرحلة المثلث بعد 3.1 ثانية من START'),
    interlock:closedContact('تلامس تشابك KY ‏21–22 مفتوح','KY ‏21–22 وكونتاكتور النجمة مفصول',
      'هذا التلامس يسمح بتغذية ملف KD بعد فصل النجمة. إذا بقي OL فلن يصل أمر المثلث إلى الملف.')
  };

  const repairs = {
    fuse:'استبدل FU1 ثم تحقّق من الاستمرارية بين طرفيه.',
    stop:'أصلح تلامس STOP وتحقّق أنه يمرّر التيار عند تحرير الزر ويفصل عند الضغط.',
    ol:'أصلح تلامس FR1 ‏95–96 وتحقّق من عودة الاستمرارية والمرحل غير مفصول.',
    aux:'أصلح مسار KM1 ‏13–14، ثم تحقّق أن التشغيل يستمر بعد تحرير START.',
    start:'أصلح تلامس START ثم جرّب الالتقاط والتثبيت.',
    coil:'أصلح ملف KM1 ثم تحقّق أنه يلتقط عند وصول 230 V إلى طرفيه.',
    neutral:'أعد توصيل رجوع A2 إلى N ثم تحقّق من قراءة نحو 230 V عبر الملف أثناء التشغيل.',
    reverseStart:'أصلح تلامس START REV ثم افصل حركة الأمام وجرّب الرجوع.',
    reverseCoil:'أصلح ملف KR ثم تحقّق من أنه يلتقط بعد STOP وSTART REV.',
    forwardRelayCoil:'استبدل ريليه KAF وتحقّق من التقاطه ثم التقاط KF عند الضغط على START FWD.',
    reverseRelayContact:'استبدل ريليه KAR. بعد START REV تحقّق من هبوط قريب من 0 V على تلامسه 13–14 ووصول 230 V إلى ملف KR.',
    timerCoil:'أصلح تغذية المؤقت الداخلية ثم تحقّق من تسلسل النجمة والفصل والمثلث.',
    timerStuck:'أصلح انتقال المؤقت، وتحقّق من أن KY يفصل قبل أن يلتقط KD.',
    timerOutput:'أصلح خرج KT ‏28، وتحقّق من وصول أمر المثلث والتقاط KD.',
    starCoil:'أصلح ملف KY وتحقّق من التقاط النجمة مباشرة بعد START.',
    deltaCoil:'أصلح ملف KD وتحقّق من التقاط المثلث بعد فصل KY.',
    none:'جرّب تشغيلًا وإيقافًا كاملين للتحقق من سلوك الدائرة.'
  };
  const perCircuit = {
    dol: {phase:'أعد توصيل L2 بين QF1 وKM1 ثم تحقّق من توازن جهود الخرج.',pole:'أصلح القطب الأوسط في KM1 ثم تحقّق من 400 V بين كل زوج عند خرجه.'},
    reverse: {hold:'أصلح تلامس KF ‏13–14 وتحقّق من استمرار الحركة بعد تحرير START FWD.',phase:'أعد توصيل L2 من خرج QF1 ثم جرّب الاتجاهين.',pole:'أصلح القطب الأوسط في KR وتحقّق من توازن جهود المحرك في الرجوع.',interlock:'أصلح KF ‏21–22 وتحقّق أن الرجوع يعمل بعد STOP وأنه محجوب أثناء الأمام.'},
    star: {hold:'أصلح تلامس KM ‏13–14 وتحقّق من بقاء KM ملتقطًا خلال الانتقال.',phase:'أعد توصيل L2 بين QF1 وKM ثم تحقّق من الجهد في مرحلتي النجمة والمثلث.',pole:'أصلح القطب الأوسط في KD ثم تحقّق من وجود 400 V على كل ملف في وضع المثلث.',interlock:'أصلح KY ‏21–22 وتحقّق أن المثلث يلتقط بعد فصل النجمة.'}
  };

  function attach(kind, {container, log, custom}) {
    const guides = custom||{dol,reverse,star}[kind];
    const title = document.createElement('h3');
    const steps = document.createElement('ol');
    const readings = document.createElement('ul');
    readings.dir = 'ltr';
    const heading = document.createElement('p');
    heading.textContent = 'آخر قراءاتك قبل عرض الشرح';
    const remedy = document.createElement('p');
    container.append(title, steps, remedy, heading, readings);

    let current = null;
    return {
      clear() {
        current = null;
        container.hidden = true;
      },
      show(fault, repaired = false) {
        const [name, instructions] = guides[fault];
        const entries = repaired ? current.entries : [...log.children].slice(0,5).map(e => e.textContent);
        current = {entries};
        title.textContent = name;
        steps.replaceChildren(...instructions.map(text => {
          const li = document.createElement('li');
          li.textContent = text;
          return li;
        }));
        const key = fault === 'overloadContact' ? 'ol' : fault;
        remedy.textContent = 'الإصلاح والتحقق: '+((custom?'بعد الإصلاح كرر القياس نفسه وتحقق من استجابة المدخل أو الخرج.':perCircuit[kind][key] || repairs[key]));
        readings.replaceChildren(...entries.map(text => {
          const li = document.createElement('li');
          li.textContent = text;
          return li;
        }));
        heading.hidden = readings.hidden = entries.length === 0;
        container.hidden = false;
      }
    };
  }

  return {attach};
})();
