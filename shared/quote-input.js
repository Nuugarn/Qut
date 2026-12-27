(function (root) {
const Money = typeof module !== 'undefined' ? require('./money.js') : root.Money;

function checkKeys(obj, keys, name) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error(name + ' must be an object');
  for (const key of Object.keys(obj)) {
    if (!keys.includes(key)) throw Error('Unknown field: ' + name + '.' + key);
  }
}

function str(value, key) {
  if (value == null) return '';
  if (typeof value !== 'string') throw Error('Expected text: ' + key);
  return value.trim();
}

function decimal(value, key, parse = Money.cents) {
  const s = typeof value === 'number' ? String(value) : str(value, key);
  if (parse(s) === null) throw Error('Invalid number: ' + key);
  return s;
}

function normalize(input) {
  const fields = ['companyNote','custName','docNo','docDate','dueDate','issuerName','docRef',
    'remarks','sigSeller','sigSellerDate','sigBuyer','sigBuyerDate','quoteProject','quoteTerms','quoteBank'];
  checkKeys(input, [...fields,'items','language','vatMode','whtRate','extraCost','discountMode','discountValue'], 'quote');
  const values = Object.fromEntries(fields.map(k => [k, str(input[k], k)]));
  for (const [k,v] of Object.entries(values)) {
    if (v && k.endsWith('Date')) {
      const date = new Date(v);
      if (!/^\d{4}-\d\d-\d\d$/.test(v) || !Number.isFinite(+date) || date.toISOString().slice(0,10) !== v)
        throw Error('Invalid date: ' + k);
    }
  }
  const { language = 'th', vatMode = 'none', discountMode = 'amount' } = input;
  if (!['th','en'].includes(language) || !['none','exclusive','inclusive'].includes(vatMode)
      || !['amount','percent'].includes(discountMode)) throw Error('Invalid language, VAT or discount mode');
  values.vatMode = vatMode;
  values.discountMode = discountMode;
  values.discountValue = decimal(input.discountValue,'discountValue',discountMode === 'percent' ? Money.rate : Money.cents);
  values.extraCost = decimal(input.extraCost,'extraCost');
  values.whtRate = decimal(input.whtRate,'whtRate',Money.rate);
  if (!Array.isArray(input.items) || !input.items.length) throw Error('Expected at least one item');
  const missing = [];
  const items = input.items.map((row,i) => {
    const key = 'items[' + i + ']';
    checkKeys(row, ['name','detail','qty','unit','price','amount'], key);
    const qty = decimal(row.qty,key+'.qty',v => Money.decimal(v,4));
    const price = decimal(row.price,key+'.price');
    const amount = decimal(row.amount,key+'.amount');
    if (qty && price) {
      const sum = Money.line(qty,price);
      if (sum === null || (amount && Money.cents(amount) !== sum)) throw Error('Check amount: ' + key);
    } else if (!amount) missing.push(i+1);
    return { name:str(row.name,key), detail:str(row.detail,key), unit:str(row.unit,key), qty,price,amount };
  });
  return { values, language, items, missing };
}
if (typeof module !== 'undefined') module.exports = { normalize };
else root.QuoteInput = { normalize };
})(globalThis);
