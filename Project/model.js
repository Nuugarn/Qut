(function(root) {
'use strict';
const node = typeof module !== 'undefined';
const money = node ? require('../shared/money.js') : root.Money;
const {normalize} = node ? require('../shared/quote-input.js') : root.QuoteInput;
const has = x => x != null && String(x).trim() !== '';
function requireThat(ok,message) { if (!ok) throw Error(message); }
function translator(language) {
  return (th,en) => language === 'en' ? en : th;
}
function totalOf(quote,language = quote.language) {
  const t = translator(language);
  const {values,items,missing} = normalize(quote);
  requireThat(!missing.length,t('ราคายังไม่ครบในแถว ','Missing price in row(s) ') + missing.join(', '));
  const subtotal = items.reduce((sum,x) => sum + (x.amount ? money.cents(x.amount) : money.line(x.qty,x.price)),0);
  const result = money.quote({...values,subtotal,extra:money.cents(values.extraCost),discountEnabled:!!values.discountValue});
  requireThat(result && result.total > 0,t('ตรวจยอดใบเสนอราคาและส่วนลด','Check the quotation total and discount.'));
  return result.total;
}
function date(s,language) {
  const t = translator(language);
  if (!has(s)) return '';
  requireThat(/^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0,10) === s,t('วันที่ไม่ถูกต้อง ใช้ YYYY-MM-DD','Invalid date. Use YYYY-MM-DD.'));
  return s;
}
function compute(p,type,n) {
  const language = p.language || p.quote?.language;
  const t = translator(language);
  const dateOf = s => date(s,language);
  requireThat(['ps','inv','rc','ho'].includes(type),t('ชนิดเอกสารไม่ถูกต้อง','Invalid document type.'));
  const linked = p.quote ? totalOf(p.quote,language) : null;
  requireThat(Array.isArray(p.plan) && p.plan.length,t('กรุณาแบ่งงวดชำระเงินก่อน','Create a payment schedule first.'));
  const ids = new Set();
  const rows = p.plan.map((r,i) => {
    const amount = money.cents(r.amount);
    requireThat(amount > 0,p.manual ? t('กรอกยอดเบิกมากกว่าศูนย์','Enter a positive request amount.') : t('ตรวจจำนวนเงินงวดที่ ','Check the amount for installment ')+(i+1));
    if (has(r.percentage)) requireThat(money.rate(r.percentage) !== null,t('ตรวจเปอร์เซ็นต์งวดที่ ','Check the percentage for installment ')+(i+1));
    const paid = money.cents(r.paidAmount);
    requireThat(!r.paidDate || paid > 0,t('ระบุยอดรับจริงงวดที่ ','Enter the amount received for installment ')+(i+1));
    requireThat(paid !== null && paid <= amount,t('ตรวจยอดรับจริงงวดที่ ','Check the amount received for installment ')+(i+1));
    requireThat(!paid || dateOf(r.paidDate),t('ระบุวันที่รับเงินจริง งวดที่ ','Enter the payment date for installment ')+(i+1));
    for (const key of ['invoiceNo','receiptNo']) {
      if (!has(r[key])) continue;
      const id = key + String(r[key]).trim();
      requireThat(!ids.has(id),t('เลขเอกสารซ้ำ ','Duplicate document number ')+r[key]);
      ids.add(id);
    }
    return {...r,amount,paid};
  });
  const total = rows.reduce((s,r)=>s+r.amount,0);
  requireThat(total <= money.MAX_CENTS && (!linked || linked === total),t('ยอดแบ่งงวดไม่ตรงกับใบเสนอราคา หรือเกินวงเงิน','The schedule total differs from the quotation or exceeds the limit.'));
  const row = rows[n-1];
  if (type === 'inv' || type === 'rc') requireThat(Number.isInteger(n) && row,t('กรุณาเลือกงวดที่มีอยู่','Select an existing installment.'));
  if (type === 'rc') requireThat(row.paid > 0 && row.paidDate,t('กรอกยอดและวันที่รับเงินจริงก่อนออกใบเสร็จ','Enter the payment amount and date before issuing a receipt.'));
  if (type === 'inv') requireThat(!row.paid,t('งวดนี้มีรายการรับเงินแล้ว ตรวจสอบก่อนเบิกซ้ำ','Payment already recorded. Review this installment before requesting payment again.'));
  if (type === 'inv') {
    row.billed = has(row.invoiceAmount) ? money.cents(row.invoiceAmount) : row.amount;
    requireThat(row.billed > 0 && row.billed <= row.amount,
      t('ยอดเบิกต้องมากกว่าศูนย์และไม่เกินยอดงวด','Enter a positive request no greater than the installment amount.'));
  }
  const issued = dateOf(({ps:p.date,inv:row?.invoiceDate,rc:row?.paidDate,ho:p.handoverDate})[type]);
  const counted = rows.filter(r => r.paid && (!issued || r.paidDate <= issued));
  const received = counted.reduce((sum,r)=>sum+r.paid,0);
  return {rows,row,total,received,issued,remaining:rows.length-counted.filter(r=>r.paid===r.amount).length};
}
const api = {translator,compute,totalOf,date};
if (node) module.exports = api;
else root.Project = api;
})(globalThis);
