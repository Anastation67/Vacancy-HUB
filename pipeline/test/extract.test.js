// Regression tests for card enrichment (company / location / salary from the lines under a title).
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = { module: undefined }; vm.createContext(ctx);
for (const f of ['Config.js', 'Extract.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace(/^var /gm, 'globalThis.'), ctx);
const e = (lines) => { const c = ctx.enrichCard_({ title: 'T', url: '', lines }); return [c.company, c.location]; };
const cases = [
  // normal order
  [['Spotify · London Area, United Kingdom'], ['Spotify', 'London Area, United Kingdom']],
  [['Betway Global', 'London'], ['Betway Global', 'London']],
  // reversed "Location · Company" (seen in live alerts 2026-12-05)
  [['London · High Finance (UK) Limited'], ['High Finance (UK) Limited', 'London']],
  [['London, United Kingdom · Oxford Knight'], ['Oxford Knight', 'London, United Kingdom']],
  [['Bicester, Oxfordshire (51 miles away) · K2 Recruitment'], ['K2 Recruitment', 'Bicester, Oxfordshire (51 miles away)']],
  // lone bullet + company name containing "UK"
  [['•', 'Capgemini UK Plc'], ['Capgemini UK Plc', '']],
  [['Capgemini UK Plc', 'London'], ['Capgemini UK Plc', 'London']],
  // location line first, company second (no dot)
  [['London, United Kingdom', 'Oxford Knight'], ['Oxford Knight', 'London, United Kingdom']],
  // email chrome is ignored (holdout 2026-12-05)
  [['New Job Opportunity based on your recent search', 'London'], ['', 'London']],
  [['K2 Recruitment', 'Registered in England and Wales no. 4790429'], ['K2 Recruitment', '']],
];
for (const [lines, want] of cases) assert.deepStrictEqual(e(lines), want, JSON.stringify(lines));
console.log('all', cases.length, 'extract tests passed');
