const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const FILE = 'file:///' + path.resolve('C:/Users/Nitrov15/WorkBuddy AI/2026-10-11-06-39-33/karyar/dist/KarYar.html').replace(/\\/g, '/');
const SHOTS = require('path').join(require('os').tmpdir(), 'karyar-shots');
fs.mkdirSync(SHOTS, { recursive: true });

const errors = [];
const warnings = [];

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true, args: ['--allow-file-access-from-files']
  });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  page.on('console', m => {
    const t = m.text();
    if (m.type() === 'error') { errors.push('[console] ' + t); console.log('  !! console.error:', t.slice(0, 300)); }
    else if (m.type() === 'warning') warnings.push(t);
  });
  page.on('pageerror', e => { errors.push('[pageerror] ' + e.message); console.log('  !! pageerror:', e.message.slice(0, 400)); });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  // --- environment check ---
  const env = await page.evaluate(() => ({
    secure: window.isSecureContext,
    subtle: !!(window.crypto && window.crypto.subtle),
    hasK: !!window.K,
    pages: window.K ? Object.keys(window.K.pages || {}) : []
  }));
  console.log('ENV', JSON.stringify(env));

  await page.screenshot({ path: SHOTS + '/01-setup.png' });

  // --- setup wizard ---
  // step 0 -> next
  await page.click('#sw-next');
  await page.waitForTimeout(250);
  await page.fill('#f-name', 'سینا رضایی');
  await page.fill('#f-title', 'طراح گرافیک، طراح کاراکتر و معلم');
  await page.fill('#f-brand', 'استودیو نور');
  await page.fill('#f-phone', '۰۹۱۲۳۴۵۶۷۸۹');
  await page.fill('#f-email', 'sina@example.com');
  await page.screenshot({ path: SHOTS + '/02-profile.png' });
  await page.click('#sw-next');
  await page.waitForTimeout(250);
  await page.fill('#f-pw', 'KarYar@1405#Strong');
  await page.fill('#f-pw2', 'KarYar@1405#Strong');
  await page.screenshot({ path: SHOTS + '/03-password.png' });
  await page.click('#sw-next');
  await page.waitForTimeout(2500);
  const code = await page.textContent('#rcode').catch(() => null);
  console.log('RECOVERY CODE:', code);
  await page.screenshot({ path: SHOTS + '/04-recovery.png' });
  await page.click('#sw-next');
  await page.waitForTimeout(1500);

  const afterSetup = await page.evaluate(() => ({
    unlocked: window.K.store.unlocked,
    route: window.K.currentRoute(),
    projects: window.K.store.data ? window.K.store.data.projects.length : -1,
    vault: window.K.store.hasVault()
  }));
  console.log('AFTER SETUP', JSON.stringify(afterSetup));
  await page.screenshot({ path: SHOTS + '/05-dashboard.png', fullPage: false });

  // --- walk every page ---
  const routes = await page.evaluate(() => window.K.shell ? window.K.shell.NAV.reduce((a, g) => a.concat(g.items.map(i => i.r)), []) : []);
  console.log('ROUTES', JSON.stringify(routes));
  for (const r of routes) {
    await page.evaluate((rt) => window.K.go(rt), r);
    await page.waitForTimeout(650);
    const info = await page.evaluate(() => {
      const v = document.getElementById('view');
      return { len: v ? v.innerHTML.length : -1, empty: v ? v.innerHTML.indexOf('خطا در نمایش صفحه') > -1 : true };
    });
    const bad = info.empty || info.len < 300;
    console.log((bad ? 'FAIL ' : 'ok   ') + r.padEnd(12) + ' html=' + info.len);
    if (bad) errors.push('page ' + r + ' rendered ' + info.len + ' chars (empty=' + info.empty + ')');
    await page.screenshot({ path: SHOTS + '/page-' + r + '.png' });
  }

  // --- open a project detail ---
  await page.evaluate(() => { window.K.go('projects'); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const p = window.K.store.col('projects')[0]; window.K.projects.open(p.id); });
  await page.waitForTimeout(700);
  const modalOk = await page.evaluate(() => !!document.querySelector('.modal'));
  console.log('project modal open:', modalOk);
  if (!modalOk) errors.push('project detail modal did not open');
  await page.screenshot({ path: SHOTS + '/06-project-detail.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // --- create a new project through the real form ---
  await page.evaluate(() => window.K.projects.new());
  await page.waitForTimeout(500);
  await page.fill('#frm [data-name="title"]', 'تست خودکار — پروژهٔ آزمایشی');
  await page.screenshot({ path: SHOTS + '/07-new-project.png' });
  await page.click('#frm-ok');
  await page.waitForTimeout(700);
  const created = await page.evaluate(() => window.K.store.col('projects').some(p => p.title.indexOf('تست خودکار') > -1));
  console.log('project created via form:', created);
  if (!created) errors.push('creating a project via the form failed');

  // --- game studio: create game + advance pipeline ---
  await page.evaluate(() => window.K.go('games'));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.K.games.new());
  await page.waitForTimeout(400);
  await page.fill('#frm [data-name="title"]', 'بازی آزمایشی');
  await page.click('#frm-ok');
  await page.waitForTimeout(700);
  await page.screenshot({ path: SHOTS + '/08-games.png' });

  // --- tasks quick add ---
  await page.evaluate(() => window.K.go('tasks'));
  await page.waitForTimeout(400);
  await page.fill('#quick', 'کار آزمایشی از تست خودکار');
  await page.press('#quick', 'Enter');
  await page.waitForTimeout(600);
  const taskOk = await page.evaluate(() => window.K.store.col('tasks').some(t => t.title.indexOf('تست خودکار') > -1));
  console.log('quick task added:', taskOk);
  if (!taskOk) errors.push('quick task add failed');

  // --- calendar modes ---
  await page.evaluate(() => window.K.go('calendar'));
  await page.waitForTimeout(400);
  for (const m of ['h', 'g', 'j']) {
    await page.evaluate((mm) => { document.querySelector('#cmode [data-m="' + mm + '"]').click(); }, m);
    await page.waitForTimeout(450);
  }
  await page.screenshot({ path: SHOTS + '/09-calendar.png' });
  const calOk = await page.evaluate(() => document.querySelectorAll('#cgrid .cal-cell').length);
  console.log('calendar cells:', calOk);
  if (!calOk) errors.push('calendar grid empty');

  // --- invoice flow ---
  await page.evaluate(() => { window.K.go('finance'); setTimeout(() => window.K.finance.newInvoice(), 100); });
  await page.waitForTimeout(700);
  await page.screenshot({ path: SHOTS + '/10-invoice-form.png' });
  await page.evaluate(() => {
    const t = document.querySelector('#iv-items [data-it="0"]'); if (t) t.value = 'طراحی لوگو';
    const p = document.querySelector('#iv-items [data-ip="0"]'); if (p) p.value = '25000000';
  });
  await page.click('#frm-ok');
  await page.waitForTimeout(900);
  const invOk = await page.evaluate(() => window.K.store.col('invoices').length);
  console.log('invoices count:', invOk);
  await page.screenshot({ path: SHOTS + '/11-invoice-print.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // --- dark theme ---
  await page.evaluate(() => { window.K.go('dashboard'); window.K.toggleTheme(); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: SHOTS + '/12-dark-dashboard.png' });
  const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  console.log('theme now:', theme);
  await page.evaluate(() => window.K.toggleTheme());
  await page.waitForTimeout(400);

  // --- command palette ---
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(500);
  await page.fill('#pq', 'مشتری');
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + '/13-palette.png' });
  const palCount = await page.evaluate(() => document.querySelectorAll('.pal-item').length);
  console.log('palette results:', palCount);
  if (!palCount) errors.push('command palette returned no results');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // --- persistence: reload and unlock ---
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const locked = await page.evaluate(() => !!document.querySelector('#pw'));
  console.log('lock screen after reload:', locked);
  await page.screenshot({ path: SHOTS + '/14-lock.png' });
  if (!locked) errors.push('vault did not lock after reload');
  await page.fill('#pw', 'KarYar@1405#Strong');
  await page.click('#unlock');
  await page.waitForTimeout(2500);
  const reUnlocked = await page.evaluate(() => ({
    unlocked: window.K.store.unlocked,
    projects: window.K.store.data ? window.K.store.data.projects.length : -1,
    name: window.K.store.data ? window.K.store.data.profile.name : ''
  }));
  console.log('AFTER RELOAD', JSON.stringify(reUnlocked));
  if (!reUnlocked.unlocked) errors.push('unlock after reload failed');
  await page.screenshot({ path: SHOTS + '/15-after-unlock.png' });

  // --- wrong password ---
  await page.evaluate(() => window.K.lockNow());
  await page.waitForTimeout(900);
  await page.fill('#pw', 'wrong-password');
  await page.click('#unlock');
  await page.waitForTimeout(2200);
  const errShown = await page.evaluate(() => { const e = document.querySelector('#perr'); return e && e.style.display !== 'none' ? e.textContent : null; });
  console.log('wrong password message:', errShown);
  if (!errShown) errors.push('wrong password did not produce an error message');

  // --- recovery code ---
  await page.click('#rec');
  await page.waitForTimeout(400);
  await page.fill('#rcode', code || '');
  await page.click('#rok');
  await page.waitForTimeout(2200);
  const recOk = await page.evaluate(() => window.K.store.unlocked);
  console.log('recovery unlock worked:', recOk);
  if (!recOk) errors.push('recovery code unlock failed');
  await page.screenshot({ path: SHOTS + '/16-recovered.png' });

  // --- export encrypted backup ---
  const backup = await page.evaluate(async () => {
    const t = await window.K.store.exportEncrypted('Backup@12345');
    return t.length;
  });
  console.log('encrypted backup size:', backup);
  if (!backup || backup < 500) errors.push('encrypted backup export failed');

  // --- mobile viewport ---
  await page.setViewportSize({ width: 430, height: 900 });
  await page.evaluate(() => window.K.go('dashboard'));
  await page.waitForTimeout(700);
  await page.screenshot({ path: SHOTS + '/17-mobile.png' });

  await browser.close();

  console.log('\n================ RESULT ================');
  console.log('errors:', errors.length);
  errors.forEach(e => console.log('  ✗ ' + e));
  console.log('console warnings:', warnings.length);
  warnings.slice(0, 5).forEach(w => console.log('  ! ' + w));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
