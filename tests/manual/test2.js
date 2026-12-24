const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const os = require('os');

const FILE = 'file:///' + path.resolve('C:/Users/Nitrov15/WorkBuddy AI/2026-10-11-06-39-33/karyar/dist/KarYar.html').replace(/\\/g, '/');
const SHOTS = path.join(os.tmpdir(), 'karyar-shots2');
fs.mkdirSync(SHOTS, { recursive: true });

const errors = [];
const log = (...a) => console.log(...a);

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1560, height: 980 } })).newPage();
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); log('  !! ' + m.text().slice(0, 240)); } });
  page.on('pageerror', e => { errors.push(e.message); log('  !! pageerror: ' + e.message.slice(0, 240)); });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.click('#sw-next'); await page.waitForTimeout(200);
  await page.fill('#f-name', 'سینا رضایی'); await page.fill('#f-brand', 'استودیو نور');
  await page.click('#sw-next'); await page.waitForTimeout(200);
  await page.fill('#f-pw', 'Test@12345'); await page.fill('#f-pw2', 'Test@12345');
  await page.click('#sw-next'); await page.waitForTimeout(2400);
  await page.click('#sw-next'); await page.waitForTimeout(1600);
  log('setup done');

  /* ---------- finance accounting tabs ---------- */
  const finTabs = ['overview', 'tx', 'invoices', 'ledger', 'pnl', 'cash', 'debt'];
  for (const t of finTabs) {
    await page.evaluate((tt) => { window.K.go('finance'); setTimeout(() => { const b = document.querySelector('#ftabs [data-t="' + tt + '"]'); if (b) b.click(); }, 80); }, t);
    await page.waitForTimeout(600);
    const n = await page.evaluate(() => document.getElementById('fbody').innerHTML.length);
    log('finance tab ' + t.padEnd(9) + ' html=' + n);
    if (n < 400) errors.push('finance tab ' + t + ' nearly empty');
    if (t === 'pnl' || t === 'ledger' || t === 'debt') await page.screenshot({ path: SHOTS + '/fin-' + t + '.png' });
  }

  /* ---------- subscription renew ---------- */
  const before = await page.evaluate(() => {
    const s = window.K.store.col('subs').filter(x => (x.status || 'active') === 'active')[0];
    return { id: s.id, next: s.next, tx: window.K.store.col('transactions').length };
  });
  await page.evaluate((id) => window.K.subs.renew(id), before.id);
  await page.waitForTimeout(500);
  await page.click('#rn-ok');
  await page.waitForTimeout(700);
  const after = await page.evaluate((id) => {
    const s = window.K.store.get('subs', id);
    return { next: s.next, tx: window.K.store.col('transactions').length };
  }, before.id);
  log('subs renew: ' + before.next + ' -> ' + after.next + ' | tx ' + before.tx + ' -> ' + after.tx);
  if (after.next === before.next) errors.push('subscription renewal did not advance the date');
  if (after.tx !== before.tx + 1) errors.push('subscription renewal did not log a transaction');

  /* ---------- installment payment ---------- */
  const iBefore = await page.evaluate(() => {
    const p = window.K.store.col('installments')[0];
    const rows = window.K.fin.instSchedule(p);
    const unpaid = rows.filter(r => !r.paidAt);
    return { id: p.id, n: unpaid[0].n, paid: (p.paid || []).length, total: rows.length };
  });
  await page.evaluate((x) => window.K.installments.pay(x.id, x.n), iBefore);
  await page.waitForTimeout(500);
  await page.click('#ip-ok');
  await page.waitForTimeout(700);
  const iAfter = await page.evaluate((id) => ({ paid: (window.K.store.get('installments', id).paid || []).length }), iBefore.id);
  log('installment: paid rows ' + iBefore.paid + ' -> ' + iAfter.paid + ' of ' + iBefore.total);
  if (iAfter.paid !== iBefore.paid + 1) errors.push('installment payment did not register');

  /* ---------- recurring payment ---------- */
  const rBefore = await page.evaluate(() => { const r = window.K.store.col('recurring')[0]; return { id: r.id, next: r.next }; });
  await page.evaluate((id) => window.K.installments.payRec(id), rBefore.id);
  await page.waitForTimeout(500);
  await page.click('#rc-ok');
  await page.waitForTimeout(700);
  const rAfter = await page.evaluate((id) => window.K.store.get('recurring', id).next, rBefore.id);
  log('recurring: ' + rBefore.next + ' -> ' + rAfter);
  if (rAfter === rBefore.next) errors.push('recurring expense did not advance');

  /* ---------- budget view ---------- */
  await page.evaluate(() => { window.K.go('installments'); setTimeout(() => { document.querySelector('#itabs [data-t="budget"]').click(); }, 80); });
  await page.waitForTimeout(700);
  const budget = await page.evaluate(() => document.querySelectorAll('#ibody [data-bg]').length);
  log('budget rows:', budget);
  if (!budget) errors.push('budget view has no rows');
  await page.screenshot({ path: SHOTS + '/budget.png' });

  /* ---------- learning progress ---------- */
  const bBefore = await page.evaluate(() => { const b = window.K.store.col('books')[0]; return { id: b.id, cur: b.current, logs: window.K.store.col('studyLogs').length }; });
  await page.evaluate((id) => window.K.learning.progress('book', id), bBefore.id);
  await page.waitForTimeout(500);
  await page.fill('#pg-v', String(bBefore.cur + 25));
  await page.fill('#pg-m', '45');
  await page.click('#pg-ok');
  await page.waitForTimeout(700);
  const bAfter = await page.evaluate((id) => ({ cur: window.K.store.get('books', id).current, logs: window.K.store.col('studyLogs').length }), bBefore.id);
  log('book progress: ' + bBefore.cur + ' -> ' + bAfter.cur + ' | logs ' + bBefore.logs + ' -> ' + bAfter.logs);
  if (bAfter.cur !== bBefore.cur + 25) errors.push('book progress did not update');
  if (bAfter.logs !== bBefore.logs + 1) errors.push('study log not created');

  /* ---------- learning page tabs ---------- */
  for (const t of ['courses', 'books', 'log']) {
    await page.evaluate((tt) => { window.K.go('learning'); setTimeout(() => { document.querySelector('#ltabs2 [data-t="' + tt + '"]').click(); }, 80); }, t);
    await page.waitForTimeout(600);
    const n = await page.evaluate(() => document.getElementById('lbody').innerHTML.length);
    log('learning tab ' + t.padEnd(8) + ' html=' + n);
    if (n < 300) errors.push('learning tab ' + t + ' empty');
    await page.screenshot({ path: SHOTS + '/learn-' + t + '.png' });
  }

  /* ---------- teaching tabs ---------- */
  for (const t of ['week', 'list', 'students', 'att', 'fee']) {
    await page.evaluate((tt) => { window.K.go('classes'); setTimeout(() => { document.querySelector('#ltabs [data-t="' + tt + '"]').click(); }, 80); }, t);
    await page.waitForTimeout(550);
    const n = await page.evaluate(() => document.getElementById('lbody').innerHTML.length);
    if (n < 300) errors.push('teaching tab ' + t + ' empty (' + n + ')');
    log('teaching tab ' + t.padEnd(9) + ' html=' + n);
  }

  /* ---------- CRM tabs ---------- */
  for (const t of ['contacts', 'companies', 'deals', 'follow']) {
    await page.evaluate((tt) => { window.K.go('crm'); setTimeout(() => { document.querySelector('#ctabs [data-t="' + tt + '"]').click(); }, 80); }, t);
    await page.waitForTimeout(550);
    const n = await page.evaluate(() => document.getElementById('cbody').innerHTML.length);
    if (n < 300) errors.push('crm tab ' + t + ' empty');
    log('crm tab ' + t.padEnd(10) + ' html=' + n);
  }

  /* ---------- game studio detail ---------- */
  await page.evaluate(() => { window.K.go('games'); setTimeout(() => window.K.games.open(window.K.store.col('games')[0].id), 120); });
  await page.waitForTimeout(900);
  const gmod = await page.evaluate(() => { const m = document.querySelector('.modal'); return m ? m.innerHTML.length : 0; });
  log('game detail modal html:', gmod);
  if (gmod < 2000) errors.push('game detail modal thin');
  await page.screenshot({ path: SHOTS + '/game-detail.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  /* ---------- pipeline stage advance ---------- */
  const stBefore = await page.evaluate(() => window.K.store.col('games')[0].stage);
  await page.evaluate(() => {
    const g = window.K.store.col('games')[0];
    window.K.store.update('games', g.id, { stage: 'g5', progress: 45, checklist: (window.K.GAME_STAGE_TASKS.g5 || []).map((t, i) => ({ id: 'k' + i, t: t, done: false })) });
  });
  await page.waitForTimeout(400);
  const stAfter = await page.evaluate(() => ({ stage: window.K.store.col('games')[0].stage, tasks: window.K.store.col('games')[0].checklist.length }));
  log('game stage: ' + stBefore + ' -> ' + stAfter.stage + ' (' + stAfter.tasks + ' tasks)');
  if (stAfter.stage !== 'g5') errors.push('game stage advance failed');

  /* ---------- dashboard screenshots (light + dark) ---------- */
  await page.evaluate(() => { window.K.go('dashboard'); if (document.documentElement.getAttribute('data-theme') === 'dark') window.K.toggleTheme(); });
  await page.waitForTimeout(900);
  await page.screenshot({ path: SHOTS + '/dash-light.png', fullPage: true });
  await page.evaluate(() => window.K.toggleTheme());
  await page.waitForTimeout(900);
  await page.screenshot({ path: SHOTS + '/dash-dark.png', fullPage: true });
  await page.evaluate(() => window.K.toggleTheme());

  /* ---------- full data integrity: reload + unlock ---------- */
  await page.evaluate(() => window.K.store.flush());
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1100);
  await page.fill('#pw', 'Test@12345');
  await page.click('#unlock');
  await page.waitForTimeout(2600);
  const integrity = await page.evaluate(() => {
    const d = window.K.store.data;
    return { unlocked: window.K.store.unlocked, subs: d.subs.length, inst: d.installments.length, rec: d.recurring.length, budgets: d.budgets.length, courses: d.courses.length, books: d.books.length, logs: d.studyLogs.length, tx: d.transactions.length };
  });
  log('after reload:', JSON.stringify(integrity));
  if (!integrity.unlocked) errors.push('data lost after reload');
  if (integrity.subs !== 4 || integrity.budgets !== 7) errors.push('seeded data incomplete after reload');

  /* ---------- reminders engine ---------- */
  const rem = await page.evaluate(() => window.K.reminders().length);
  log('reminders raised:', rem);
  if (!rem) errors.push('reminder engine returned nothing');

  await browser.close();
  log('\n================ RESULT ================');
  log('errors: ' + errors.length);
  errors.forEach(e => log('  X ' + e));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
