(() => {
  const el = id => document.getElementById(id);
  const t = (th,en) => currentLang === 'en' ? en : th;
  const menu = document.createElement('details');
  menu.className = 'project-menu no-print';
  menu.innerHTML = `<summary class="summary-settings-btn">เอกสารโครงการ ▾</summary>
    <nav><button id="link-quote">ดึงข้อมูลจากใบเสนอราคา</button>
    <a href="../Project/index.html?type=inv">ใบเบิกเงินรายงวด</a>
    <a href="../Project/index.html?type=rc">ใบเสร็จรับเงิน</a>
    <a href="../Project/index.html?type=ho">ใบส่งมอบและรับประกันงาน</a></nav>`;
  const labels = ['Project documents ▾','Use quotation details','Installment payment request','Receipt','Handover and warranty'];
  const items = [...menu.querySelectorAll('summary,button,a')];
  const thai = items.map(item=>item.textContent);
  const translate = () => items.forEach((item,i)=>item.textContent=t(thai[i],labels[i]));
  translate();
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  el('split-installments').after(menu);
  document.addEventListener('click',e => { if (!menu.contains(e.target)) menu.open = false; });
  menu.onkeydown = e => { if (e.key === 'Escape') menu.open = false; };
  function readQuote() {
    const draft = Workspace.readDraft('qut');
    if (!draft) throw Error(t('กรุณากรอกใบเสนอราคาในแท็บนี้ก่อน','Complete the quotation in this tab first.'));
    const q = {...draft.fields,language:draft.language};
    if (!draft.flags.discountEnabled) delete q.discountValue;
    if (!draft.flags.showWht || !draft.flags.whtToggle) delete q.whtRate;
    q.items = draft.rows.map(r=>({name:r['item-name'],detail:r['item-detail'],qty:r['qty-input'],
      unit:r['unit-input'],price:r['price-input']})).filter(r=>r.name || r.detail || r.price);
    if (!q.items.length) throw Error(t('ใบเสนอราคายังไม่มีรายการ','The quotation has no items.'));
    return q;
  }
  el('link-quote').onclick = () => {
    try {
      const q = readQuote();
      const total = Project.totalOf(q,currentLang);
      const [company,...address] = q.companyNote.split('\n');
      const values = {companyName:company,companyContact:address.join('\n'),'client-name':q.custName,
        'project-name':q.quoteProject,'reference-number':q.docNo,'payment-method':q.quoteBank,
        'payment-terms':q.quoteTerms,'bill-issuer':q.issuerName};
      const changed = Object.entries(values).some(([id,v]) => el(id).value && el(id).value !== v);
      if (changed && !confirm(t('แทนที่ข้อมูลผู้จัดทำ ลูกค้า โครงการ อ้างอิง และการชำระเงินด้วยข้อมูลใบเสนอราคา?','Replace issuer, client, project, reference and payment details with those from the quotation?'))) return;
      for (const [id,v] of Object.entries(values)) el(id).value = v;
      Workspace.saveDraft('linked-quote',q);
      saveBillDraft();
      DocumentModes.apply();
      menu.open = false;
      el('split-installments').click();
      el('planner-total').value = (total/100).toFixed(2);
      el('planner-total').dispatchEvent(new Event('input',{bubbles:true}));
    } catch(e) { alert(e.message); }
  };
  menu.querySelectorAll('a').forEach(a => a.onclick = e => {
    saveBillDraft();
    const {fields:f,rows} = Workspace.readDraft('bill') || {};
    if (!f) { e.preventDefault(); alert(t('ไม่สามารถอ่านร่างในแท็บนี้','Cannot read the draft in this tab.')); return; }
    if (a.search === '?type=inv' && !rows.some(r=>r.amount || r.description || r.percentage)) {
      e.preventDefault();
      location.href = a.href + '&manual=1&unlinked=1';
      return;
    }
    const q = Workspace.readDraft('linked-quote');
    if (q && (q.docNo !== f['reference-number'] || q.custName !== f['client-name'])) {
      if (!confirm(t('ลูกค้าหรือเลขอ้างอิงเปลี่ยนไป เปิดเป็นงานแยกโดยไม่เชื่อมใบเสนอราคาเดิม?','Client or reference changed. Continue without linking the previous quotation?'))) {
        e.preventDefault(); return;
      }
      Workspace.clearDraft('linked-quote');
    }
    const p = {language:currentLang,issuerName:f['bill-issuer'],quote:Workspace.readDraft('linked-quote'),number:f['document-number'],date:f['issue-date'],
      company:[f.companyName,f.companyContact].filter(Boolean).join('\n'),customer:f['client-name'],
      contact:f['client-contact'],tax:f['client-tax'],project:f['project-name'],reference:f['reference-number'],
      terms:f['payment-terms'],bank:f['payment-method'],notes:f['additional-notes'],
      plan:rows.filter(r=>r.description || r.percentage || r.amount).map(r=>({
        description:r.description,percentage:r.percentage.replace(/%$/,'').trim(),amount:r.amount
      }))};
    const old = Workspace.readDraft('project');
    const signature = data => JSON.stringify([data.number,data.company,data.customer,data.reference,data.project,
      data.plan.map(r=>[r.description,r.amount,r.percentage])]);
    if (old && signature(old) === signature(p)) {
      p.plan = p.plan.map((r,i)=>({...old.plan[i],...r}));
      Workspace.saveDraft('project',{...old,...p});
    } else {
      if (old && !confirm(t('งานหรืองวดเปลี่ยนไป หากไปต่อ ข้อมูลใบเบิก ใบเสร็จ ยอดรับเงิน และใบส่งมอบเดิมจะถูกล้าง ยืนยันหรือไม่?','Project or schedule changed. Clear previous requests, receipts, payments and handover details?'))) {
        e.preventDefault(); return;
      }
      Workspace.saveDraft('project',p);
    }
  });
})();
