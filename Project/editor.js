(() => {
  const el = id => document.getElementById(id);
  const key = 'qut-bill:v1:project';
  let p = JSON.parse(sessionStorage.getItem(key) || 'null');
  for (const id of ['inv','rc','ho']) el('type').add(new Option(titles[id],id));
  const type = new URLSearchParams(location.search).get('type');
  if (type === 'ps') {
    location.replace('../Bill/index.html');
    return;
  }
  if (Object.hasOwn(titles,type)) el('type').value = type;
  function preview() {
    try {
      if (!p) throw Error('ไปที่แก้ไขงวดชำระเงิน แล้วเลือกเอกสารจากเมนูเอกสารโครงการ');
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
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  init();
  const index = new URLSearchParams(location.search).get('n');
  if (index && p?.plan[Number(index)-1]) { el('row').value=index; edit(); }
})();
