const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { normalize } = require('../cli/input.cjs');
const example = require('../cli/example.json');

test('missing fields stay blank and zero remains explicit', () => {
  const data = normalize({items:[{price:0},{qty:1,price:0},{amount:1500}]});
  assert.equal(data.values.docNo,'');
  assert.equal(data.values.docDate,'');
  assert.equal(data.values.companyNote,'');
  assert.equal(data.items[0].price,'0');
  assert.equal(data.items[2].qty,'');
  assert.deepEqual(data.missing,[1]);
});

test('reject malformed or contradictory data', () => {
  for (const row of [{prcie:2},{price:'1O'},{qty:-1},{qty:2,price:4,amount:7}])
    assert.throws(() => normalize({items:[row]}));
  assert.throws(() => normalize({...example,docDate:'2026-02-30'}));
  assert.throws(() => normalize({...example,vatMode:'7'}));
});

test('stdin to PDF, adjustments, incomplete pricing, and overwrite protection', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'qut-test-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const run = (data,name) => spawnSync(process.execPath,[path.resolve(__dirname,'../cli/quote.cjs'),'-',path.join(dir,name)],
    {input:JSON.stringify(data),encoding:'utf8'});
  const result = run({...example,vatMode:'exclusive',discountValue:500,extraCost:100},'test.pdf');
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).total,'11,877.00 บาท');
  assert.equal(fs.readFileSync(path.join(dir,'test.pdf')).subarray(0,5).toString(),'%PDF-');
  assert.match(run(example,'test.pdf').stderr,/already exists/);
  const partial = run({items:[...example.items,{name:'รอราคา'}]},'partial.pdf');
  assert.equal(partial.status,0,partial.stderr);
  assert.equal(JSON.parse(partial.stdout).total,null);
  assert.deepEqual(JSON.parse(partial.stdout).incompleteRows,[3]);
});
