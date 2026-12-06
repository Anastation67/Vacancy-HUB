const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = { module: undefined }; vm.createContext(ctx);
for (const f of ['Config.js', 'Filters.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace(/^var /gm, 'globalThis.'), ctx);
const b = (title, location = 'London', snippet = '', company = 'X') => ctx.classify({ title, location, snippet, company }, ctx.CONFIG).bucket;
const cases = [
  ['Data Scientist', 'inbox'], ['Junior Product Manager', 'inbox'], ['Research Assistant (LSE)', 'inbox'],
  ['Technical Graduate - Data Analysis & Data Science 2027', 'inbox'], ['AI Trainer (freelance)', 'inbox'],
  ['Senior Data Scientist', 'dropped'], ['Lead Analyst', 'dropped'], ['Head of Data', 'dropped'],
  ['Audit Graduate, September 2027', 'dropped'], ['Tax Data Analyst', 'inbox'], ['Spanish Teacher', 'dropped'],
  ['Corporate Tax Associate ATT/CTA (Graduate Scheme)', 'dropped'], ['PhD Research Intern', 'dropped'],
  ['Volunteer Coordinator', 'dropped'], ['Marketing Analyst', 'inbox'], ['Graduate Recruitment Consultant', 'inbox'],
  ['Spring Insight Programme 2027', 'dropped'], ['Supply Chain Graduate Scheme', 'inbox'], ['Experienced Analyst 2026', 'dropped'], ['Data Analyst Apprentice', 'dropped'], ['Programme Coordinator', 'other'],
  // gold-set labels 2026-12-05
  ['Actuarial Graduate', 'inbox'], ['Graduate Sales Associate', 'inbox'], ['Quantity Surveyor Intern (12 months)', 'dropped'],
  ['Global Research - Agentic AI & Data Science Lead - Associate or Vice President', 'inbox'],
  ['Lead Analyst Engineer (12 month FTC)', 'dropped'], ['Program Management Senior Analyst - Assistant Vice President', 'dropped'],
  ['Technical BA', 'inbox'], ['Junior Pensions Investment Risk Consultant 2026', 'inbox'], ['London 2028 Training Contract', 'inbox'],
  ['Audit Junior ACA (Graduate Scheme) - April 2027 Start', 'dropped'],
  // holdout labels 2026-12-05 (Label2)
  ['Java Developer (AI Agents)', 'dropped'], ['C++ Quantitative Developer- Global Quant Firm', 'dropped'],
  ['Leeds Software Engineering Graduate Programme 2027 - 2028', 'dropped'], ['MIS Reporting & Systems Developer', 'dropped'],
  ['Assessed Internship Programme 2027', 'dropped'], ['Technology Internship', 'dropped'], ['Mobile Communications Intern (12 months)', 'dropped'],
  ['LLM Agent Research Internship 2026', 'inbox'], ['Wealth Management Trainee, Glasgow or Edinburgh, September 2027', 'dropped'],
  ['Newly Qualified MSK Physiotherapist & Front of House Coordinator – Graduate Development Opportunity', 'dropped'],
  ['Lippincott - Consultant, Business Development', 'inbox'], ['Technology Consultant - London', 'inbox'],
  ['Technology Data Graduate', 'inbox'], ['Graduate Data Consultant', 'inbox'], ['Data Scientist (AI & Machine Learning)', 'inbox'],
  ['E-commerce Data Analytics & BI Developer', 'inbox'], ['Python Research Engineer- Sophisticated Prop Trading Firm', 'inbox'], ['Associate, Client Service, Hindi Speaker, 2027', 'other'],
];
for (const [t, want] of cases) assert.strictEqual(b(t), want, t);
assert.strictEqual(b('Data Analyst', 'Exeter'), 'dropped');
assert.strictEqual(b('Data Analyst', 'United Kingdom'), 'inbox');
assert.strictEqual(b('Data Analyst', 'United Kingdom (Remote)'), 'inbox');
assert.strictEqual(b('Data Analyst', 'Dubai, UAE'), 'inbox');
assert.strictEqual(b('Data Analyst', ''), 'inbox');
assert.strictEqual(b('Data Analyst', 'Oxford Knight'), 'inbox');
assert.strictEqual(b('Data Analyst', 'Capgemini UK Plc'), 'inbox');
assert.strictEqual(b('Data Analyst', 'On-site'), 'inbox');
assert.strictEqual(b('Data Analyst', 'KT17, North Looe, Surrey (9 miles away)'), 'inbox');
assert.strictEqual(b('Data Analyst', 'SL1, Slough, Berkshire (18 miles away)'), 'dropped');
assert.strictEqual(b('Data Analyst', 'Bexhill, England'), 'dropped');
assert.strictEqual(b('Data Analyst', 'London', 'requires 3+ years of experience in SQL'), 'dropped');
assert.strictEqual(b('Data Analyst', 'London', 'a 3-year rotational graduate programme'), 'inbox');
assert.strictEqual(b('Data Analyst', 'London', '2 years of experience preferred'), 'inbox');
assert.strictEqual(ctx.dedupKey({ title: 'Data Scientist (Hybrid)', company: 'Beamery Ltd' }), ctx.dedupKey({ title: 'Data Scientist', company: 'Beamery' }));
const ap = ctx.buildApplied([['Acme Analytics', 'Junior Data Scientist'], ['Northwind', 'Data Analyst'], ['Globex Group', 'Data Scientist I, Competitive Intelligence - London (R-000001)'], ['Initech', 'Graduate Technical Business Analyst']]);
assert.ok(ctx.isApplied({ title: 'Junior Data Scientist', company: 'Acme Analytics' }, ap));
assert.ok(ctx.isApplied({ title: 'Data Analyst', company: 'Northwind' }, ap));
assert.ok(ctx.isApplied({ title: 'Data Scientist I, Competitive Intelligence', company: 'Globex Group' }, ap));
assert.ok(ctx.isApplied({ title: 'Graduate Technical Business Analyst, London', company: 'Initech' }, ap));
assert.ok(!ctx.isApplied({ title: 'Data Scientist', company: 'Northwind' }, ap));
assert.ok(!ctx.isApplied({ title: 'Junior Data Scientist', company: 'Umbrella Corp' }, ap));
console.log('all', cases.length + 15, 'filter tests passed');
