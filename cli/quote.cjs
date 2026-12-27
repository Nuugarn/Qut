const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { normalize } = require('./input.cjs');

// Runs inside an isolated copy of the existing print template.
function fill({ values, items, missing, language }) {
  const byId = id => document.getElementById(id);
  for (const [id,value] of Object.entries(values)) {
    byId(id).value = value;
    if (byId(id).value !== value.replace(/\r\n?/g,'\n')) throw Error('Check field: ' + id);
  }
  // The web defaults hide payment details. Print them when explicitly supplied.
  for (const [group, value] of [['terms', values.quoteTerms], ['bank', values.quoteBank]]) {
    const option = document.querySelector('[data-group="' + group + '"]');
    if (value && !option.checked) {
      option.checked = true;
      option.dispatchEvent(new Event('change'));
    }
  }
  document.querySelector('.number-printed').textContent = values.docNo;
  byId('showWht').checked = byId('whtToggle').checked = !!values.whtRate;
  byId('discountEnabled').checked = !!values.discountValue;
  if (!values.extraCost) byId('rowExtraCost').classList.add('omit-print');
  byId('itemsBody').replaceChildren();
  items.forEach(({name,detail,qty,unit,price,amount}, i) => {
    addRow();
    const row = byId('itemsBody').lastElementChild;
    const set = (cls,v) => {
      const input = row.querySelector('.'+cls);
      input.value = v;
      if (input.value !== v.replace(/\r\n?/g,'\n')) throw Error('Check item ' + (i+1) + ': ' + cls);
    };
    set('item-num-input',String(i+1));
    set('item-name',name);
    set('item-detail',detail);
    set('unit-input',unit);
    // A supplied line amount can contribute to totals even without a unit price.
    set('qty-input',amount ? '1' : qty);
    set('price-input',amount || price);
  });
  applyLanguage(language,false);
  applySummaryVisibility();
  document.querySelectorAll('textarea').forEach(autoResize);
  if (!calcTotal() && !missing.length) throw Error('Invalid totals or discount');
  // The editor recalculates during beforeprint. Update its print mirrors afterwards.
  window.addEventListener('beforeprint', () => {
    document.querySelectorAll('.item-row').forEach((row,i) => {
      const item = items[i];
      row.querySelector('.qty-input + .print-value').textContent = item.qty;
      row.querySelector('.price-input + .print-value').textContent = item.price ? fmt(Money.cents(item.price)/100) : '';
      if (missing.includes(i+1)) row.querySelector('.item-total + .print-value').textContent = '';
    });
    if (missing.length) {
      for (const id of ['subTotalDisplay','discountDisplay','baseDisplay','vatDisplay','whtDisplay',
        'quoteTotalDisplay','paymentEstimateDisplay','thaiTextDisplay']) byId(id).textContent = '';
    }
  });
  return { total: missing.length ? null : byId('quoteTotalDisplay').textContent, incompleteRows: missing };
}

async function render(input, output) {
  const data = normalize(input);
  if (!/\.pdf$/i.test(output)) throw Error('Output must end with .pdf');
  if (fs.existsSync(output)) throw Error('Output already exists');
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ headless:true, ...(process.env.BROWSER_EXECUTABLE
    ? { executablePath:process.env.BROWSER_EXECUTABLE } : { channel:'msedge' }) });
  try {
    const page = await browser.newPage({ locale:'th-TH', timezoneId:'Asia/Bangkok' });
    const errors = [];
    page.on('pageerror', err => errors.push(err));
    await page.route(/^https?:/, route => route.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../Qut/index.html')).href);
    const result = await page.evaluate(fill,data);
    await page.evaluate(() => document.fonts.ready);
    const pdf = await page.pdf({ format:'A4', preferCSSPageSize:true, printBackground:true });
    if (errors.length) throw errors[0];
    fs.writeFileSync(output,pdf,{flag:'wx'});
    return { output, ...result };
  } finally { await browser.close(); }
}

if (require.main === module) {
  const [source,output,...rest] = process.argv.slice(2);
  if (!source || !output || rest.length || source === '--help') {
    console.log('node cli/quote.cjs <input.json | -> <output.pdf>');
    process.exitCode = source === '--help' ? 0 : 1;
  } else {
    Promise.resolve().then(() => {
      const raw = fs.readFileSync(source === '-' ? 0 : source,'utf8').replace(/^\uFEFF/,'');
      return render(JSON.parse(raw),output);
    }).then(result => console.log(JSON.stringify(result))).catch(err => {
      console.error(err.message);
      process.exitCode = 1;
    });
  }
}
module.exports = { render };
