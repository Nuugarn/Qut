(function(root) {
'use strict';
const node = typeof module !== 'undefined';
const money = node ? require('../shared/money.js') : root.Money;
const {normalize} = node ? require('../shared/quote-input.js') : root.QuoteInput;
const has = x => x != null && String(x).trim() !== '';
function requireThat(ok,message) { if (!ok) throw Error(message); }
function totalOf(quote) {
  const {values,items,missing} = normalize(quote);
  requireThat(!missing.length,'ราคายังไม่ครบในแถว ' + missing.join(', '));
  const subtotal = items.reduce((sum,x) => sum + (x.amount ? money.cents(x.amount) : money.line(x.qty,x.price)),0);
  const result = money.quote({...values,subtotal,extra:money.cents(values.extraCost),discountEnabled:!!values.discountValue});
  requireThat(result && result.total > 0,'ตรวจยอดใบเสนอราคาและส่วนลด');
  return result.total;
}
function date(s) {
  if (!has(s)) return '';
  requireThat(/^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0,10) === s,'วันที่ไม่ถูกต้อง ใช้ YYYY-MM-DD');
  return s;
}
function compute(p,type,n) {
  requireThat(['ps','inv','rc','ho'].includes(type),'ชนิดเอกสารไม่ถูกต้อง');
  const linked = p.quote ? totalOf(p.quote) : null;
  requireThat(Array.isArray(p.plan) && p.plan.length,'กรุณาแบ่งงวดชำระเงินก่อน');
  const ids = new Set();
  const rows = p.plan.map((r,i) => {
    const amount = money.cents(r.amount);
    requireThat(amount > 0,'ตรวจจำนวนเงินงวดที่ '+(i+1));
    if (has(r.percentage)) requireThat(money.rate(r.percentage) !== null,'ตรวจเปอร์เซ็นต์งวดที่ '+(i+1));
    const paid = money.cents(r.paidAmount);
    requireThat(!r.paidDate || paid > 0,'ระบุยอดรับจริงงวดที่ '+(i+1));
    requireThat(paid !== null && paid <= amount,'ตรวจยอดรับจริงงวดที่ '+(i+1));
    requireThat(!paid || date(r.paidDate),'ระบุวันที่รับเงินจริง งวดที่ '+(i+1));
    for (const key of ['invoiceNo','receiptNo']) {
      if (!has(r[key])) continue;
      const id = key + String(r[key]).trim();
      requireThat(!ids.has(id),'เลขเอกสารซ้ำ '+r[key]);
      ids.add(id);
    }
    return {...r,amount,paid};
  });
  const total = rows.reduce((s,r)=>s+r.amount,0);
  requireThat(total <= money.MAX_CENTS && (!linked || linked === total),'ยอดแบ่งงวดไม่ตรงกับใบเสนอราคา หรือเกินวงเงิน');
  const row = rows[n-1];
  if (type === 'inv' || type === 'rc') requireThat(Number.isInteger(n) && row,'กรุณาเลือกงวดที่มีอยู่');
  if (type === 'rc') requireThat(row.paid > 0 && row.paidDate,'กรอกยอดและวันที่รับเงินจริงก่อนออกใบเสร็จ');
  if (type === 'inv') requireThat(!row.paid,'งวดนี้มีรายการรับเงินแล้ว ตรวจสอบก่อนเบิกซ้ำ');
  const issued = date(({ps:p.date,inv:row?.invoiceDate,rc:row?.paidDate,ho:p.handoverDate})[type]);
  const counted = rows.filter(r => r.paid && (!issued || r.paidDate <= issued));
  const received = counted.reduce((sum,r)=>sum+r.paid,0);
  return {rows,row,total,received,issued,remaining:rows.length-counted.filter(r=>r.paid===r.amount).length};
}
const api = {compute,totalOf,date};
if (node) module.exports = api;
else root.Project = api;
})(globalThis);
