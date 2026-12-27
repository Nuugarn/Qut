(() => {
  const el = id => document.getElementById(id);
  const key = 'qut-bill:v1:project';
  let p = JSON.parse(sessionStorage.getItem(key) || 'null');
  for (const [id,label] of Object.entries(titles)) el('type').add(new Option(label,id));
  const type = new URLSearchParams(location.search).get('type');
  if (Object.hasOwn(titles,type)) el('type').value = type;
  function preview() {
    try {
      if (!p) throw Error('เปิดไฟล์งาน หรือเลือกเอกสารจากหน้าแบ่งงวด');
      draw(p,el('type').value,Number(el('row').value));
      el('sheet').hidden = false;
      el('print').disabled = false;
      el('error').textContent = '';
    } catch (e) {
      el('sheet').hidden = true;
      el('print').disabled = true;
      el('error').textContent = e.message;
    }
  }
  function edit() {
    const type = el('type').value;
    el('choose').hidden = !['inv','rc'].includes(type);
    el('fields').replaceChildren();
    el('save').disabled = !p;
    function input(target,fields) {
      if (!target) return;
      for (const [id,name,kind] of fields) {
        const label = document.createElement('label');
        label.textContent = name;
        const control = document.createElement(kind==='long'?'textarea':'input');
        if (kind==='date') control.type='date';
        control.id = id;
        control.value = target[id] ?? '';
        control.oninput = () => {
          target[id] = control.value;
          sessionStorage.setItem(key,JSON.stringify(p));
          preview();
        };
        label.append(control);
        el('fields').append(label);
      }
    }
    const row = p?.plan[Number(el('row').value)-1];
    if (type==='inv') input(row,[['invoiceNo','เลขที่ใบเบิก'],['invoiceDate','วันที่เบิก','date'],['dueDate','กำหนดชำระ','date']]);
    if (type==='rc') input(row,[['receiptNo','เลขที่ใบเสร็จ'],['paidAmount','ยอดรับจริง (บาท)'],['paidDate','วันที่รับเงินจริง','date'],['method','วิธีชำระ / อ้างอิง']]);
    if (type==='ho') input(p,[['handoverNo','เลขที่ใบส่งมอบ'],['handoverDate','วันที่ส่งมอบ','date'],['scope','รายละเอียดงาน','long'],['pending','รายการที่ต้องแก้ไข','long'],['fixDate','กำหนดแก้ไข','date'],['warranty','เงื่อนไขรับประกัน','long'],['warrantyEnd','รับประกันถึง','date']]);
    input(p,[['completionDate','กำหนดงานเสร็จ','date']]);
    preview();
  }
  function init() {
    el('row').replaceChildren();
    p?.plan.forEach((r,i)=>el('row').add(new Option((i+1)+' · '+(r.description||'')+'  '+r.amount+' บาท',i+1)));
    edit();
  }
  el('type').onchange = el('row').onchange = () => {
    const url = new URL(location.href);
    url.searchParams.set('type',el('type').value);
    url.searchParams.set('n',el('row').value);
    history.replaceState(null,'',url);
    edit();
  };
  el('print').onclick = () => window.print();
  el('load').onclick = () => el('file').click();
  el('file').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse((await file.text()).replace(/^\uFEFF/,''));
      Project.compute(data,'ps');
      if (p && !confirm('แทนที่ร่างเอกสารในแท็บด้วยไฟล์ที่เลือก?')) return;
      sessionStorage.setItem(key,JSON.stringify(data));
      p = data; init();
    } catch(err) { alert(err.message); }
    finally { e.target.value = ''; }
  };
  el('save').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}));
    link.download = (p.number || 'project')+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  init();
  const index = new URLSearchParams(location.search).get('n');
  if (index && p?.plan[Number(index)-1]) { el('row').value=index; edit(); }
})();
