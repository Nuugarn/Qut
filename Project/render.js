const titles = {ps:'ใบแบ่งงวดชำระเงิน',inv:'ใบเบิกเงินรายงวด',rc:'ใบเสร็จรับเงิน',ho:'ใบส่งมอบและรับประกันงาน'};
const englishTitles = {ps:'Payment Schedule',inv:'Installment Payment Request',rc:'Receipt',ho:'Handover and Warranty Certificate'};
function draw(p,type,n) {
  const language = (p.language || p.quote?.language) === 'en' ? 'en' : 'th';
  const t = Project.translator(language);
  const title = t(titles[type],englishTitles[type]);
  const manual = type === 'inv' && p.manual;
  const {rows,row,total,received,issued,remaining} = Project.compute(p,type,n);
  const q = p.quote || {};
  const number = {ps:p.number,inv:row?.invoiceNo,rc:row?.receiptNo,ho:p.handoverNo}[type];
  const sheet = document.getElementById('sheet');
  sheet.replaceChildren();
  function add(parent,tag,text,cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.textContent = text ?? '';
    parent.append(node);
    return node;
  }
  const baht = x => (x/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const date = x => x ? new Date(Project.date(x,language)+'T00:00:00Z').toLocaleDateString(t('th-TH','en-GB'),{timeZone:'UTC',dateStyle:'medium'}) : '';
  const line = (parent,label,value) => {
    if (!value) return;
    const pair = add(parent,'div','','pair');
    add(pair,'span',label); add(pair,'b',value);
  };
  const head = add(sheet,'header');
  const left = add(head,'div');
  const [company,...contact] = String(p.company ?? q.companyNote ?? '').split('\n');
  add(left,'h2',company);
  add(left,'div',contact.join('\n'));
  const right = add(head,'div');
  add(right,'h1',title);
  line(right,t('เลขที่','No.'),number); line(right,t('วันที่','Date'),date(issued));
  line(right,t('อ้างอิงใบเสนอราคา','Quotation ref.'),p.reference ?? q.docNo);
  if (type !== 'ps') line(right,t('อ้างอิงใบแบ่งงวด','Schedule ref.'),p.number);
  const customer = add(sheet,'section','','customer');
  line(customer,t('ลูกค้า','Client'),p.customer ?? q.custName);
  line(customer,t('ที่อยู่ / ติดต่อ','Address / contact'),p.contact);
  line(customer,t('เลขผู้เสียภาษี','Tax ID'),p.tax);
  line(customer,t('โครงการ','Project'),p.project ?? q.quoteProject);
  const table = add(sheet,'table');
  function tr(parent,cells,tag='td') {
    const r = add(parent,'tr');
    for (const cell of cells) add(r,tag,cell);
  }
  const one = ['inv','rc'].includes(type);
  tr(add(table,'thead'),[t('งวด','No.'),t('รายละเอียดงาน / เงื่อนไข','Work description / conditions'),type==='rc' ? t('ยอดงวด (บาท)','Scheduled (THB)') : t('สัดส่วน','Share'),type==='rc'?t('รับจริง (บาท)','Received (THB)'):t('จำนวนเงิน (บาท)','Amount (THB)')],'th');
  const body = add(table,'tbody');
  rows.forEach((r,i)=>{
    if (one && i+1 !== n) return;
    const description = type === 'inv' ? r.invoiceDescription?.trim() || r.description : r.description;
    const percent = r.percentage != null && r.percentage !== '' && !(type === 'inv' && r.billed !== r.amount);
    tr(body,[manual ? p.installment : (i+1)+'/'+rows.length,description,
      type==='rc' ? baht(r.amount) : (percent ? r.percentage+'%' : ''),
      baht(type==='rc' ? r.paid : type==='inv' ? r.billed : r.amount)]);
  });
  const summary = add(sheet,'section','','summary');
  if (type !== 'ps' && !manual) {
    line(summary,t('มูลค่างานทั้งหมด','Contract total'),baht(total));
    line(summary,type==='inv'?t('รับแล้วก่อนเบิก','Previously received'):t('รับแล้วสะสม','Total received'),baht(received));
  }
  const amount = {ps:total,inv:row?.billed,rc:row?.paid,ho:total-received}[type];
  const focus = add(summary,'div','','focus');
  line(focus,{ps:t('มูลค่างานทั้งหมด','Contract total'),inv:t('ยอดเรียกเก็บครั้งนี้','Amount requested'),rc:t('ยอดรับครั้งนี้','Amount received'),ho:t('ยอดคงเหลือ','Balance due')}[type],baht(amount)+t(' บาท',' THB'));
  add(summary,'small',AmountWords.text(amount,language));
  if (one && !manual) line(summary,type==='rc'?t('ยอดคงเหลือ','Balance due'):t('คงเหลือหลังชำระงวดนี้','Balance after payment'),baht(total-received-(type==='inv'?amount:0)));
  if (type==='inv') line(sheet,t('กำหนดชำระ','Due date'),date(row.dueDate));
  if (type==='rc') {
    line(sheet,t('อ้างอิงใบเบิก','Request ref.'),row.invoiceNo);
    if (row.paid < row.amount) line(sheet,t('ค้างในงวดนี้','Outstanding for this installment'),baht(row.amount-row.paid)+t(' บาท',' THB'));
    line(sheet,t('รับเงินทาง','Payment method'),row.method);
    line(sheet,t('งวดที่ยังไม่ครบ','Unpaid or partially paid installments'),remaining+t(' งวด',''));
  }
  if (type==='ps' || type==='inv') {
    line(sheet,t('เงื่อนไข','Payment terms'),p.terms ?? q.quoteTerms);
    line(sheet,t('บัญชีรับชำระ','Bank details'),p.bank ?? q.quoteBank);
  }
  line(sheet,t('กำหนดงานเสร็จ','Completion date'),date(p.completionDate));
  if (type==='ho') {
    add(sheet,'h3',t('รายละเอียดการส่งมอบและตรวจรับ','Handover and acceptance'));
    line(sheet,t('ขอบเขตงาน','Scope of work'),p.scope || q.items?.map(x=>[x.name,x.detail].filter(Boolean).join(' — ')).join('\n'));
    line(sheet,t('งานที่ต้องแก้ไข','Outstanding work'),p.pending);
    line(sheet,t('กำหนดแก้ไข','Correction deadline'),date(p.fixDate));
    line(sheet,t('การรับประกัน','Warranty'),p.warranty);
    line(sheet,t('รับประกันถึง','Warranty ends'),date(p.warrantyEnd));
    add(sheet,'p',t('ผลตรวจรับ    □ รับมอบงานแล้ว       □ รอตรวจซ้ำหลังแก้ไข','Acceptance    □ Accepted       □ Reinspection after corrections'));
  }
  line(sheet,t('หมายเหตุ','Notes'),p.notes);
  line(sheet,t('ผู้จัดทำ','Prepared by'),p.issuerName ?? q.issuerName);
  const footer = add(sheet,'footer');
  const labels = {ps:[t('ผู้เสนอแผน','Proposed by'),t('ผู้ตกลงจ้าง','Client')],inv:[t('ผู้เบิกเงิน','Requested by')],rc:[t('ผู้รับเงิน','Received by')],ho:[t('ผู้ส่งมอบ','Handed over by'),t('ผู้ตรวจรับ','Inspected by')]};
  for (const label of labels[type]) add(footer,'div',label+t('     วันที่ ____ / ____ / ____','     Date ____ / ____ / ____'));
  document.title = [title,number].filter(Boolean).join(' ');
  return {type,number,amount:baht(amount),received:baht(received),balance:baht(total-received)};
}
