// Request-only changes belong to the selected installment, never to the schedule.
function requestEditor({p,row,n,t,save,refresh}) {
  const el = id => document.getElementById(id);
  const form = el('request');
  const manual = p.manual;
  const changes = manual ? p : (row.requestFields ??= {});
  const visible = row.requestSections ??= {};
  const quote = p.quote || {};
  const defaults = {company:quote.companyNote,customer:quote.custName,reference:quote.docNo,
    project:quote.quoteProject,terms:quote.quoteTerms,bank:quote.quoteBank,issuerName:quote.issuerName};
  const groups = [
    ['refs','เลขอ้างอิง','References'], ['contact','ที่อยู่ / ติดต่อ','Address / contact'],
    ['tax','เลขผู้เสียภาษี','Tax ID'], ['project','โครงการ','Project'],
    ['due','กำหนดชำระ','Due date'], ['terms','เงื่อนไขชำระเงิน','Payment terms'],
    ['bank','บัญชีธนาคาร','Bank details'], ['notes','หมายเหตุ','Notes'],
    ['completion','กำหนดงานเสร็จ','Completion date'], ['words','จำนวนเงินตัวอักษร','Amount in words'],
    ['signature','ลายเซ็น','Signature']
  ];
  const fields = {refs:['reference','number'],contact:['contact'],tax:['tax'],project:['project'],
    terms:['terms'],bank:['bank'],notes:['notes'],completion:['completionDate']};
  const add = (parent,tag,cls,text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  };
  function field(parent,target,id,label,kind,placeholder) {
    const wrap = add(parent,'label',id+'-field',label);
    const input = add(wrap,kind==='long'?'textarea':'input');
    input.id = id;
    if (kind==='date') input.type = kind;
    if (kind==='money') input.inputMode = 'decimal';
    const initial = target === changes ? p[id] ?? defaults[id] : placeholder;
    input.value = target[id] ?? initial ?? '';
    input.placeholder = placeholder ?? '';
    if (!manual && id === 'invoiceAmount') input.onfocus = () => input.select();
    input.oninput = () => {
      target[id] = input.value;
      save();
      refresh();
    };
    return wrap;
  }
  const top = add(form,'header','columns');
  const left = add(top,'div');
  const right = add(top,'div');
  add(right,'h1','',t(titles.inv,englishTitles.inv));
  field(left,changes,'company',t('ผู้จัดทำ / ข้อมูลติดต่อ','Company / contact'),'long');
  field(left,changes,'customer',t('ลูกค้า','Client'));
  field(left,changes,'contact',t('ที่อยู่ / ติดต่อ','Address / contact'),'long');
  field(left,changes,'tax',t('เลขผู้เสียภาษี','Tax ID'));
  field(right,row,'invoiceNo',t('เลขที่ใบเบิก','Request no.'));
  field(right,row,'invoiceDate',t('วันที่เบิก','Request date'),'date');
  field(right,row,'dueDate',t('กำหนดชำระ','Due date'),'date');
  field(right,changes,'reference',t('อ้างอิงใบเสนอราคา','Quotation ref.'));
  field(right,changes,'number',t('อ้างอิงใบแบ่งงวด','Schedule ref.'));
  field(form,changes,'project',t('โครงการ','Project'));
  const item = add(form,'section','request-item');
  if (manual) field(item,p,'installment',t('งวดที่','No.'));
  else {
    const label = add(item,'div','',t('งวดที่','No.'));
    add(label,'b','',n+'/'+p.plan.length);
  }
  field(item,row,manual?'description':'invoiceDescription',t('รายละเอียดงาน','Description'),'long',row.description);
  if (manual) field(item,row,'percentage',t('สัดส่วน (%)','Share (%)'));
  field(item,row,manual?'amount':'invoiceAmount',t('ยอดเบิก (บาท)','Request (THB)'),'money',row.amount);
  item.classList.toggle('manual',!!manual);
  if (!manual) add(form,'p','hint',t('เว้นรายละเอียดหรือยอดเบิกว่างไว้เพื่อใช้ค่าตามแผน','Blank description or amount uses the schedule value.'));
  const bottom = add(form,'section','columns');
  const details = add(bottom,'div');
  field(details,changes,'terms',t('เงื่อนไขชำระเงิน','Payment terms'),'long');
  field(details,changes,'bank',t('บัญชีธนาคาร','Bank details'),'long');
  field(details,changes,'notes',t('หมายเหตุ','Notes'),'long');
  field(details,changes,'completionDate',t('กำหนดงานเสร็จ','Completion date'),'date');
  field(details,changes,'issuerName',t('ผู้จัดทำ','Prepared by'));
  const totals = add(bottom,'div','request-totals');
  const settings = add(el('fields'),'details','settings');
  add(settings,'summary','',t('รูปแบบเอกสาร · กำหนดเอง','Customize document'));
  function apply() {
    for (const [group,ids] of Object.entries(fields)) {
      for (const id of ids) el(id).parentElement.hidden = visible[group] === false;
    }
    el('dueDate').parentElement.hidden = visible.due === false;
  }
  for (const [key,th,en] of groups) {
    const label = add(settings,'label');
    const box = add(label,'input');
    box.type = 'checkbox';
    box.id = 'show-'+key;
    box.checked = visible[key] !== false;
    label.append(t(th,en));
    box.onchange = () => {
      visible[key] = box.checked;
      apply();
      save();
      refresh();
    };
  }
  apply();
  return () => {
    totals.replaceChildren();
    const data = {...p,...changes,plan:p.plan.slice()};
    for (const [group,ids] of Object.entries(fields)) {
      if (visible[group] === false) for (const id of ids) data[id] = '';
    }
    if (visible.due === false) data.plan[n-1] = {...row,dueDate:''};
    draw(data,'inv',n);
    if (visible.words === false) el('sheet').querySelector('small').remove();
    if (visible.signature === false) el('sheet').querySelector('footer').remove();
    totals.append(el('sheet').querySelector('.summary').cloneNode(true));
  };
}
