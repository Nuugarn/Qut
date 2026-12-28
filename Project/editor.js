(() => {
  const el = id => document.getElementById(id);
  const key = 'qut-bill:v1:project';
  const read = name => JSON.parse(sessionStorage.getItem(name) || 'null');
  const manualKey = key + ':manual';
  const params = new URLSearchParams(location.search);
  const project = params.has('unlinked') ? null : read(key);
  const standalone = read(manualKey) || {manual:true,plan:[{}]};
  let language = read('qut-bill:v1:bill')?.language || project?.language || standalone.language || 'th';
  let t, p;
  el('mode').add(new Option('','plan'));
  el('mode').add(new Option('','manual'));
  el('mode').options[0].disabled = !project?.plan.length;
  if (params.get('manual') === '1' || !project?.plan.length) el('mode').value = 'manual';
  for (const id of ['inv','rc','ho']) el('type').add(new Option(titles[id],id));
  const type = new URLSearchParams(location.search).get('type');
  if (type === 'ps') {
    location.replace('../Bill/index.html');
    return;
  }
  if (Object.hasOwn(titles,type)) el('type').value = type;
  let renderRequest;
  function showPreview(show) {
    el('request').hidden = !renderRequest || show;
    document.body.classList.toggle('editing-request',!el('request').hidden);
    el('view').textContent = show ? t('กลับไปแก้ไข','Edit request') : t('ตัวอย่างก่อนพิมพ์','Print preview');
  }
  el('view').onclick = () => showPreview(!el('request').hidden);
  el('receipt').onclick = () => {
    el('type').value = 'rc';
    el('type').onchange();
  };
  function preview() {
    try {
      if (!p) throw Error(t('ไปที่แก้ไขงวดชำระเงิน แล้วเลือกเอกสารจากเมนูเอกสารโครงการ','Open the payment schedule and choose a document from Project documents.'));
      if (renderRequest) renderRequest();
      else draw(p,el('type').value,Number(el('row').value));
      el('sheet').hidden = false;
      el('view').disabled = el('print').disabled = false;
      el('error').textContent = '';
    } catch (e) {
      el('sheet').hidden = true;
      el('view').disabled = el('print').disabled = true;
      el('error').textContent = e.message;
    }
  }
  function edit() {
    const type = el('type').value;
    const manual = type === 'inv' && el('mode').value === 'manual';
    p = manual ? standalone : project;
    if (p) p.language = language;
    document.title = t(titles[type],englishTitles[type]);
    el('source').hidden = type !== 'inv';
    el('choose').hidden = manual || !['inv','rc'].includes(type);
    el('fields').replaceChildren();
    function input(target,fields) {
      if (!target) return;
      for (const [id,name,kind,hint] of fields) {
        const label = document.createElement('label');
        label.textContent = name;
        const control = document.createElement(kind==='long'?'textarea':'input');
        if (kind==='date') control.type='date';
        if (kind==='money') control.inputMode = 'decimal';
        control.placeholder = hint || '';
        control.id = id;
        control.value = target[id] ?? '';
        control.oninput = () => {
          target[id] = control.value;
          sessionStorage.setItem(manual ? manualKey : key,JSON.stringify(p));
          preview();
        };
        label.append(control);
        el('fields').append(label);
      }
    }
    const row = p?.plan[manual ? 0 : Number(el('row').value)-1];
    el('request').replaceChildren();
    renderRequest = type === 'inv' && row ? requestEditor({
      p,row,n:manual ? 1 : Number(el('row').value),t,refresh:preview,
      save:() => sessionStorage.setItem(manual ? manualKey : key,JSON.stringify(p))
    }) : null;
    showPreview(false);
    el('view').hidden = !renderRequest;
    el('receipt').hidden = !renderRequest || manual;
    el('receipt').textContent = t('เปิดใบเสร็จงวดนี้','Open receipt for this installment');
    el('guide').hidden = type !== 'rc' && !manual;
    el('guide').textContent = manual
      ? t('ใบเบิกที่กรอกเองไม่เชื่อมกับใบเสร็จ หากต้องการบันทึกรับเงิน ให้สร้างแผนงวดก่อน','Manual requests are separate. Create a schedule to record payments.')
      : t('กรอกยอดและวันที่เมื่อได้รับเงินจริงเท่านั้น ระบบบันทึกยอดทันทีในแท็บนี้ แม้ยังไม่ได้พิมพ์ รับเงินได้หนึ่งรายการต่องวด','Enter the amount and date only after receiving payment. This tab records one payment per installment even before printing.');
    if (type==='rc') input(row,[['receiptNo',t('เลขที่ใบเสร็จ','Receipt no.')],['paidAmount',t('ยอดรับจริง (บาท)','Amount received (THB)')],['paidDate',t('วันที่รับเงินจริง','Payment date'),'date'],['method',t('วิธีชำระ / อ้างอิง','Payment method / reference')]]);
    if (type==='ho') input(p,[['handoverNo',t('เลขที่ใบส่งมอบ','Handover no.')],['handoverDate',t('วันที่ส่งมอบ','Handover date'),'date'],['scope',t('รายละเอียดงาน','Scope of work'),'long'],['pending',t('รายการที่ต้องแก้ไข','Outstanding work'),'long'],['fixDate',t('กำหนดแก้ไข','Correction deadline'),'date'],['warranty',t('เงื่อนไขรับประกัน','Warranty terms'),'long'],['warrantyEnd',t('รับประกันถึง','Warranty ends'),'date']]);
    if (type !== 'inv') input(p,[['completionDate',t('กำหนดงานเสร็จ','Completion date'),'date']]);
    preview();
  }
  function init() {
    t = Project.translator(language);
    document.documentElement.lang = language;
    el('language').textContent = t('EN','ไทย');
    el('print').textContent = t('พิมพ์ / บันทึก PDF','Print / Save PDF');
    document.querySelector('nav a').textContent = t('ใบเสนอราคา','Quotation');
    document.querySelector('nav a:nth-child(2)').textContent = t('แก้ไขงวดชำระเงิน','Edit payment schedule');
    el('type').setAttribute('aria-label',t('เอกสาร','Document'));
    for (const option of el('type').options) option.textContent = t(titles[option.value],englishTitles[option.value]);
    el('source').firstElementChild.textContent = t('วิธีกรอกใบเบิก','Request source');
    el('mode').options[0].textContent = t('เลือกจากแผนงวด','Use payment schedule');
    el('mode').options[1].textContent = t('กรอกเองแยกจากแผน','Enter manually');
    el('choose').firstElementChild.textContent = t('งวดที่','Installment');
    document.querySelector('aside > p').textContent = t('เก็บร่างอัตโนมัติในแท็บนี้ รีเฟรชได้ เมื่อปิดแท็บร่างจะหาย','Drafts survive a refresh and are cleared when you close this tab.');
    const index = el('row').value || params.get('n');
    el('row').replaceChildren();
    project?.plan.forEach((r,i)=>el('row').add(new Option((i+1)+' · '+(r.description||'')+'  '+r.amount+t(' บาท',' THB'),i+1)));
    if (index && project?.plan[Number(index)-1]) el('row').value = index;
    edit();
  }
  el('language').onclick = () => {
    language = t('en','th');
    const bill = read('qut-bill:v1:bill');
    if (bill) sessionStorage.setItem('qut-bill:v1:bill',JSON.stringify({...bill,language}));
    if (project) sessionStorage.setItem(key,JSON.stringify({...project,language}));
    sessionStorage.setItem(manualKey,JSON.stringify({...standalone,language}));
    init();
  };
  el('mode').onchange = el('type').onchange = el('row').onchange = () => {
    const url = new URL(location.href);
    url.searchParams.set('type',el('type').value);
    url.searchParams.set('n',el('row').value);
    url.searchParams.set('manual',el('mode').value === 'manual' ? '1' : '0');
    history.replaceState(null,'',url);
    edit();
  };
  el('print').onclick = () => window.print();
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  init();
})();
