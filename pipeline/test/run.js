// Node harness: loads the Apps Script files into one context, runs extract+filter on saved emails.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { module: undefined, console };
vm.createContext(ctx);
for (const f of ['Config.js', 'Extract.js', 'Filters.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace(/^var /gm, 'globalThis.'), ctx);
const seen = new Set(); const tally = { inbox: 0, other: 0, dropped: 0, dup: 0 };
for (const f of process.argv.slice(2)) {
  console.log('\n=== ' + path.basename(f));
  for (const job of ctx.extractCards(fs.readFileSync(f, 'utf8'))) {
    job.url = ctx.canonicalUrl(job.url);
    const k = ctx.dedupKey(job);
    if (seen.has(k)) { tally.dup++; continue; } seen.add(k);
    const v = ctx.classify(job, ctx.CONFIG); tally[v.bucket]++;
    console.log(v.bucket.padEnd(8), '|', job.title, '|', job.company, '|', job.location, v.reason ? '  <- ' + v.reason : '');
  }
}
console.log('\n', tally);
