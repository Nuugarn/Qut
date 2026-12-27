(() => {
  const el = id => document.getElementById(id);
  const menu = document.createElement('details');
  menu.className = 'project-menu no-print';
  menu.innerHTML = `<summary class="summary-settings-btn">เอกสารโครงการ ▾</summary>
    <nav><button id="link-quote">ดึงข้อมูลจากใบเสนอราคา</button>
    <a href="../Project/index.html?type=ps">ใบแบ่งงวดชำระเงิน</a>
    <a href="../Project/index.html?type=inv">ใบเบิกเงินรายงวด</a>
    <a href="../Project/index.html?type=rc">ใบเสร็จรับเงิน</a>
    <a href="../Project/index.html?type=ho">ใบส่งมอบและรับประกันงาน</a></nav>`;
  el('split-installments').after(menu);
  document.addEventListener('click',e => { if (!menu.contains(e.target)) menu.open = false; });
  menu.onkeydown = e => { if (e.key === 'Escape') menu.open = false; };
  function readQuote() {
    const draft = Workspace.readDraft('qut');
    if (!draft) throw Error('กรุณากรอกใบเสนอราคาในแท็บนี้ก่อน');
    const q = {...draft.fields,language:draft.language};
    if (!draft.flags.discountEnabled) delete q.discountValue;
    if (!draft.flags.showWht || !draft.flags.whtToggle) delete q.whtRate;
    q.items = draft.rows.map(r=>({name:r['item-name'],detail:r['item-detail'],qty:r['qty-input'],
      unit:r['unit-input'],price:r['price-input']})).filter(r=>r.name || r.detail || r.price);
    if (!q.items.length) throw Error('ใบเสนอราคายังไม่มีรายการ');
    return q;
  }
  el('link-quote').onclick = () => {
    try {
      const q = readQuote();
      const total = Project.totalOf(q);
      const [company,...address] = q.companyNote.split('\n');
      const values = {companyName:company,companyContact:address.join('\n'),'client-name':q.custName,
        'project-name':q.quoteProject,'reference-number':q.docNo,'payment-method':q.quoteBank,
        'payment-terms':q.quoteTerms,'bill-issuer':q.issuerName};
      const changed = Object.entries(values).some(([id,v]) => el(id).value && el(id).value !== v);
      if (changed && !confirm('แทนที่ข้อมูลผู้จัดทำ ลูกค้า โครงการ อ้างอิง และการชำระเงินด้วยข้อมูลใบเสนอราคา?')) return;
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
    if (!f) { e.preventDefault(); alert('ไม่สามารถอ่านร่างในแท็บนี้'); return; }
    const q = Workspace.readDraft('linked-quote');
    if (q && (q.docNo !== f['reference-number'] || q.custName !== f['client-name'])) {
      if (!confirm('ลูกค้าหรือเลขอ้างอิงเปลี่ยนไป เปิดเป็นงานแยกโดยไม่เชื่อมใบเสนอราคาเดิม?')) {
        e.preventDefault(); return;
      }
      Workspace.clearDraft('linked-quote');
    }
    const p = {quote:Workspace.readDraft('linked-quote'),number:f['document-number'],date:f['issue-date'],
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
      if (old && !confirm('งานหรืองวดเปลี่ยนไป แทนที่ร่างเอกสารและข้อมูลรับเงินในแท็บนี้? โปรดบันทึกไฟล์งานเดิมก่อน')) {
        e.preventDefault(); return;
      }
      Workspace.saveDraft('project',p);
    }
  });
})();
