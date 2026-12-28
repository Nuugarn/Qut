(function () {
  const bill = document.body.dataset.section === 'bill';
  const source = document.getElementById(bill ? 'document-number' : 'docNo');
  if (!source) return;
  const year = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Bangkok', year:'numeric'}).format(new Date());
  const kind = bill ? 'PS' : 'QT';
  const prefix = `${kind}-${year}-`;
  const previous = source.value;
  const match = previous.match(new RegExp('^' + kind + '-\\d{4}-(\\d{1,4})$', 'i'));
  // Retain a nonstandard old draft until the user edits the new number.
  const legacy = bill && previous.match(/^(BL-\d{4}-)(\d{1,4})$/i);
  const serial = legacy ? legacy[2] : match ? match[1].padStart(4,'0') : '0001';
  const wrap = document.createElement('span');
  wrap.className = 'document-number-editor';
  const screenPrefix = document.createElement('span'); screenPrefix.className = 'no-print'; screenPrefix.textContent = prefix;
  const input = document.createElement('input'); input.className = 'number-serial no-print'; input.type = 'text'; input.inputMode = 'numeric'; input.maxLength = 4; input.value = serial;
  const printed = document.createElement('span'); printed.className = 'number-printed';
  source.classList.add('no-print'); source.hidden = true;
  source.insertAdjacentElement('afterend', wrap); wrap.append(screenPrefix,input,printed);
  function update(commit) {
    input.value = input.value.replace(/\D/g,'').slice(0,4);
    if (commit) input.value = (input.value || '0').padStart(4,'0');
    source.value = prefix + input.value;
    printed.textContent = source.value;
    source.dispatchEvent(new Event('input',{bubbles:true}));
  }
  if (!previous || match) update(true);
  else if (legacy) {
    screenPrefix.textContent = legacy[1];
    printed.textContent = previous;
    input.addEventListener('input', () => screenPrefix.textContent = prefix, {once:true});
  } else {
    printed.textContent = previous;
    const notice = document.createElement('span'); notice.className = 'no-print legacy-number';
    wrap.insertBefore(notice, screenPrefix);
    input.addEventListener('input', () => notice.remove(), {once:true});
  }
  function translate() {
    const en = document.documentElement.lang === 'en';
    input.setAttribute('aria-label',en ? 'Last four digits of document number' : 'เลขที่เอกสาร 4 หลักท้าย');
    const notice = wrap.querySelector('.legacy-number');
    if (notice) notice.textContent = en ? 'Existing number: ' + previous + ' (edit to replace) ' : 'เลขเดิม: ' + previous + ' (แก้ 4 หลักเพื่อเปลี่ยน) ';
  }
  translate();
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  input.addEventListener('input',()=>update(false));
  input.addEventListener('blur',()=>{ if (screenPrefix.textContent === prefix && !wrap.querySelector('.legacy-number')) update(true); });
})();
