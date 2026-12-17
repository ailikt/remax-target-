const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const times = process.argv.slice(2).map(Number);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, 'film.html')); await p.evaluate(() => window.ready);
  fs.mkdirSync(__dirname + '/build/prev', { recursive: true });
  for (const t of times) {
    const d = await p.evaluate(t => { render(t); return document.getElementById('c').toDataURL('image/jpeg', .85); }, t);
    fs.writeFileSync(`${__dirname}/build/prev/t${t.toFixed(2)}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
  if (errs.length) console.log('ERR', errs.slice(0, 5));
  await b.close();
})();
