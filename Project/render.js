const titles = {ps:'ใบแบ่งงวดชำระเงิน',inv:'ใบเบิกเงินรายงวด',rc:'ใบเสร็จรับเงิน',ho:'ใบส่งมอบและรับประกันงาน'};
function draw(p,type,n) {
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
  const date = x => x ? new Date(Project.date(x)+'T00:00:00Z').toLocaleDateString('th-TH',{timeZone:'UTC',dateStyle:'medium'}) : '';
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
  add(right,'h1',titles[type]);
  line(right,'เลขที่',number); line(right,'วันที่',date(issued));
  line(right,'อ้างอิงใบเสนอราคา',p.reference ?? q.docNo);
  if (type !== 'ps') line(right,'อ้างอิงใบแบ่งงวด',p.number);
  const customer = add(sheet,'section','','customer');
  line(customer,'ลูกค้า',p.customer ?? q.custName);
  line(customer,'ที่อยู่ / ติดต่อ',p.contact);
  line(customer,'เลขผู้เสียภาษี',p.tax);
  line(customer,'โครงการ',p.project ?? q.quoteProject);
  const table = add(sheet,'table');
  function tr(parent,cells,tag='td') {
    const r = add(parent,'tr');
    for (const cell of cells) add(r,tag,cell);
  }
  const one = ['inv','rc'].includes(type);
  tr(add(table,'thead'),['งวด','รายละเอียดงาน / เงื่อนไข',type==='rc' ? 'ยอดงวด (บาท)' : 'สัดส่วน',type==='rc'?'รับจริง (บาท)':'จำนวนเงิน (บาท)'],'th');
  const body = add(table,'tbody');
  rows.forEach((r,i)=>{
    if (one && i+1 !== n) return;
    tr(body,[(i+1)+'/'+rows.length,r.description,type==='rc' ? baht(r.amount) : (r.percentage !== '' && r.percentage != null ? r.percentage+'%' : ''),baht(type==='rc'?r.paid:r.amount)]);
  });
  const summary = add(sheet,'section','','summary');
  if (type !== 'ps') {
    line(summary,'มูลค่างานทั้งหมด',baht(total));
    line(summary,type==='inv'?'รับแล้วก่อนเบิก':'รับแล้วสะสม',baht(received));
  }
  const amount = {ps:total,inv:row?.amount,rc:row?.paid,ho:total-received}[type];
  const focus = add(summary,'div','','focus');
  line(focus,{ps:'มูลค่างานทั้งหมด',inv:'ยอดเรียกเก็บครั้งนี้',rc:'ยอดรับครั้งนี้',ho:'ยอดคงเหลือ'}[type],baht(amount)+' บาท');
  add(summary,'small',AmountWords.text(amount,'th'));
  if (one) line(summary,type==='rc'?'ยอดคงเหลือ':'คงเหลือหลังชำระงวดนี้',baht(total-received-(type==='inv'?amount:0)));
  if (type==='inv') line(sheet,'กำหนดชำระ',date(row.dueDate));
  if (type==='rc') {
    line(sheet,'อ้างอิงใบเบิก',row.invoiceNo);
    if (row.paid < row.amount) line(sheet,'ค้างในงวดนี้',baht(row.amount-row.paid)+' บาท');
    line(sheet,'รับเงินทาง',row.method);
    line(sheet,'งวดที่ยังไม่ครบ',remaining+' งวด');
  }
  if (type==='ps' || type==='inv') {
    line(sheet,'เงื่อนไข',p.terms ?? q.quoteTerms);
    line(sheet,'บัญชีรับชำระ',p.bank ?? q.quoteBank);
  }
  line(sheet,'กำหนดงานเสร็จ',date(p.completionDate));
  if (type==='ho') {
    add(sheet,'h3','รายละเอียดการส่งมอบและตรวจรับ');
    line(sheet,'ขอบเขตงาน',p.scope || q.items?.map(x=>[x.name,x.detail].filter(Boolean).join(' — ')).join('\n'));
    line(sheet,'งานที่ต้องแก้ไข',p.pending);
    line(sheet,'กำหนดแก้ไข',date(p.fixDate));
    line(sheet,'การรับประกัน',p.warranty);
    line(sheet,'รับประกันถึง',date(p.warrantyEnd));
    add(sheet,'p','ผลตรวจรับ    □ รับมอบงานแล้ว       □ รอตรวจซ้ำหลังแก้ไข');
  }
  line(sheet,'หมายเหตุ',p.notes);
  line(sheet,'ผู้จัดทำ',q.issuerName);
  const footer = add(sheet,'footer');
  const labels = {ps:['ผู้เสนอแผน','ผู้ตกลงจ้าง'],inv:['ผู้เบิกเงิน'],rc:['ผู้รับเงิน'],ho:['ผู้ส่งมอบ','ผู้ตรวจรับ']};
  for (const label of labels[type]) add(footer,'div',label+'     วันที่ ____ / ____ / ____');
  document.title = [titles[type],number].filter(Boolean).join(' ');
  return {type,number,amount:baht(amount),received:baht(received),balance:baht(total-received)};
}
