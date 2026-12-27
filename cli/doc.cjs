const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {compute} = require('../Project/model.js');
const {render} = require('./quote.cjs');

async function documentPDF(p,type,output,n) {
  if (type === 'qt') return render(p.quote,output);
  if (!/\.pdf$/i.test(output) || fs.existsSync(output)) throw Error('Choose a new .pdf file');
  compute(p,type,n);
  const browser = await require('playwright-core').chromium.launch({headless:true,...(
    process.env.BROWSER_EXECUTABLE ? {executablePath:process.env.BROWSER_EXECUTABLE} : {channel:'msedge'})});
  try {
    const page = await browser.newPage({locale:'th-TH',timezoneId:'Asia/Bangkok'});
    const errors = [];
    page.on('pageerror',err=>errors.push(err));
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../Project/index.html')).href);
    const result = await page.evaluate(({p,type,n})=>{
      const result = draw(p,type,n);
      document.getElementById('sheet').hidden = false;
      return result;
    },{p,type,n});
    await page.evaluate(()=>document.fonts.ready);
    const pdf = await page.pdf({format:'A4',preferCSSPageSize:true,printBackground:true});
    if (errors.length) throw errors[0];
    fs.writeFileSync(output,pdf,{flag:'wx'});
    return {...result,output};
  } finally {await browser.close();}
}
if (require.main === module) {
  const [source,type,output,number,...rest] = process.argv.slice(2);
  if (!output || rest.length || ['inv','rc'].includes(type) !== (number !== undefined)) {
    console.log('node cli/doc.cjs <project.json | -> <qt|ps|inv|rc|ho> <new.pdf> [installment]');
    process.exitCode = source === '--help' ? 0 : 1;
  } else {
    Promise.resolve().then(()=>documentPDF(JSON.parse(fs.readFileSync(source==='-'?0:source,'utf8').replace(/^\uFEFF/,'')),type,output,Number(number)))
      .then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1;});
  }
}
module.exports = {documentPDF};
