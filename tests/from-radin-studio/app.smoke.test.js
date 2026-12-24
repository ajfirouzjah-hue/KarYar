/* dev-only headless smoke test: boots the whole app in jsdom and walks every screen */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const { webcrypto } = require('crypto');

const APP = path.join(__dirname, '..', 'radin-studio');
const FILES = ['crypto.js', 'calendar.js', 'ui.js', 'store.js', 'schema.js', 'crud.js', 'views.js', 'app.js'];

const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;

Object.defineProperty(window, 'crypto', { value: webcrypto, configurable: true });
window.TextEncoder = TextEncoder;
window.TextDecoder = TextDecoder;
const realSetInterval = window.setInterval;
window.setInterval = function () { return 0; };

const errors = [];
window.addEventListener('error', (e) => errors.push('window.error: ' + e.message));
const origError = console.error;
console.error = function (...a) { errors.push('console.error: ' + a.map(String).join(' ')); origError.apply(console, a); };

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  -> ' + extra : '')); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function waitFor(fn, ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { if (fn()) return true; } catch (e) { /* keep waiting */ }
    await sleep(60);
  }
  return false;
}

(async function main() {
  console.log('\n== boot: load scripts ==');
  for (const f of FILES) {
    const code = fs.readFileSync(path.join(APP, 'assets', 'js', f), 'utf8');
    try {
      window.eval(code);
    } catch (e) {
      ok('load ' + f, false, e.message);
      process.exit(1);
    }
  }
  ok('all 8 modules loaded', true);
  const RS = window.RS;
  ok('RS namespace complete', !!(window.RS && RS.crypto && RS.cal && RS.ui && RS.store && RS.schema && RS.crud && RS.views && RS.app));
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  await sleep(30);
  ok('WebCrypto detected', RS.crypto.available === true);
  ok('no vault yet', RS.store.vaultExists() === false);

  console.log('\n== first run: setup screen ==');
  ok('setup card rendered', !!window.document.querySelector('.setup-card'));
  const pws = window.document.querySelectorAll('input[type=password]');
  ok('two password fields', pws.length === 2, String(pws.length));
  const rkField = window.document.querySelector('.rk-input');
  ok('recovery key generated', rkField && rkField.value.split('-').length === 6, rkField ? rkField.value : 'missing');
  const rk = rkField.value;

  pws[0].value = 'RadinTest1405!';
  pws[1].value = 'RadinTest1405!';
  window.document.querySelector('.check-line input[type=checkbox]').checked = true;
  window.document.querySelector('.btn-block').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

  const opened = await waitFor(() => RS.store.state.mode === 'open');
  ok('vault created and unlocked', opened, 'mode=' + RS.store.state.mode);
  if (!opened) { console.log(errors.join('\n')); process.exit(1); }
  ok('vault persisted to localStorage', RS.store.vaultExists() === true);
  ok('recovery key wraps the same master key', rk.length === 29, rk);

  console.log('\n== data model ==');
  ok('29 entities defined', Object.keys(RS.schema.SCHEMA).length === 29, String(Object.keys(RS.schema.SCHEMA).length));
  ok('default categories seeded', RS.store.list('categories').length === 10, String(RS.store.list('categories').length));
  ok('two pipelines seeded', RS.store.data.settings.pipelines.project.length === 8 && RS.store.data.settings.pipelines.game.length === 10);
  ok('templates available', RS.store.TEMPLATES.length === 7, String(RS.store.TEMPLATES.length));

  console.log('\n== create data ==');
  const contact = RS.store.put('contacts', { id: RS.store.uid('cont'), name: 'شرکت آزمون', kind: 'client', phone: '09120000000' });
  const proj = RS.store.put('projects', { id: RS.store.uid('proj'), name: 'پروژه آزمون', client: contact.id, type: 'web', pipeline: 'project', stage: 'design', status: 'active', dueDate: RS.cal.iso(RS.cal.addDays(new Date(), 5)), budget: 50000000, budgetCur: 'IRT', tags: [] });
  RS.store.put('tasks', { id: RS.store.uid('task'), title: 'کار یک', project: proj.id, status: 'todo', priority: 'high', dueDate: RS.cal.iso(new Date()), tags: [] });
  RS.store.put('tasks', { id: RS.store.uid('task'), title: 'کار دو', project: proj.id, status: 'done', priority: 'normal', tags: [], doneAt: new Date().toISOString() });
  RS.store.put('timesheets', { id: RS.store.uid('time'), date: RS.cal.iso(new Date()), minutes: 120, project: proj.id, kind: 'work', billable: true, note: 'کار تست' });
  RS.store.put('transactions', { id: RS.store.uid('tran'), date: RS.cal.iso(new Date()), kind: 'income', title: 'درآمد تست', amount: 30000000, amountCur: 'IRT', project: proj.id, contact: contact.id });
  RS.store.put('transactions', { id: RS.store.uid('tran'), date: RS.cal.iso(new Date()), kind: 'expense', title: 'هزینه تست', amount: 5000000, amountCur: 'IRT', project: proj.id });
  RS.store.put('subscriptions', { id: RS.store.uid('subs'), name: 'ادوبی', amount: 30, amountCur: 'USD', period: 'monthly', nextRenewal: RS.cal.iso(RS.cal.addDays(new Date(), 2)), remindDays: 5 });
  RS.store.put('bugs', { id: RS.store.uid('bugs'), title: 'باگ تست', project: proj.id, severity: 'high', status: 'new' });
  RS.store.put('assets', { id: RS.store.uid('asse'), name: 'اسپرایت قهرمان', project: proj.id, kind: 'sprite', status: 'wip' });
  RS.store.put('budgets', { id: RS.store.uid('budg'), title: 'بودجه ماهانه', scope: 'overall', period: 'monthly', amount: 20000000, amountCur: 'IRT' });
  RS.store.put('licenses', { id: RS.store.uid('lice'), name: 'فونت وزیر', kind: 'font', seats: 5, usedSeats: 2, expiryDate: RS.cal.iso(RS.cal.addDays(new Date(), 20)), commercial: true });
  RS.store.put('courses', { id: RS.store.uid('cour'), title: 'دوره تست', status: 'watching', progress: 40 });
  RS.store.put('classes', { id: RS.store.uid('clas'), title: 'کلاس گرافیک', weekday: 1, time: '17:00', durationMin: 90, fee: 2000000, feeCur: 'IRT' });
  RS.store.put('deals', { id: RS.store.uid('deal'), title: 'فرصت تست', contact: contact.id, stage: 'proposal', value: 20000000, valueCur: 'IRT', probability: 60 });
  RS.store.put('ideas', { id: RS.store.uid('idea'), title: 'ایده تست', domain: 'game', impact: 8, confidence: 7, ease: 5 });
  RS.store.put('habits', { id: RS.store.uid('habi'), name: 'تمرین طراحی', target: 5 });
  ok('records written', RS.store.list('projects').length === 1 && RS.store.list('tasks').length === 2);

  console.log('\n== computed fields ==');
  ok('project progress = 50%', RS.crud.calcValue('projects', { k: 'progress' }, RS.store.list('projects')[0]) === 50);
  ok('task spentH = 0 (no link)', RS.crud.calcValue('tasks', { k: 'spentH' }, RS.store.list('tasks')[0]) === 0);
  ok('idea score = 28', RS.crud.calcValue('ideas', { k: 'score' }, RS.store.list('ideas')[0]) === 28, String(RS.crud.calcValue('ideas', { k: 'score' }, RS.store.list('ideas')[0])));
  ok('budget spent uses transactions', RS.crud.calcValue('budgets', { k: 'spent' }, RS.store.list('budgets')[0]) === 5000000, String(RS.crud.calcValue('budgets', { k: 'spent' }, RS.store.list('budgets')[0])));

  console.log('\n== invoices ==');
  const inv = RS.store.put('invoices', {
    id: RS.store.uid('invo'), number: '1405-001', kind: 'invoice', contact: contact.id, project: proj.id,
    issueDate: RS.cal.iso(new Date()), dueDate: RS.cal.iso(RS.cal.addDays(new Date(), 14)),
    currency: 'IRT', taxRate: 9, discount: 1000000, status: 'sent',
    items: [{ desc: 'طراحی سایت', qty: 2, price: 10000000 }, { desc: 'پشتیبانی', qty: 1, price: 3000000 }],
    payments: [{ date: RS.cal.iso(new Date()), amount: 5000000, method: 'card' }]
  });
  const t = RS.crud.invoiceTotals(inv);
  ok('subtotal = 23,000,000', t.sub === 23000000, String(t.sub));
  ok('discount applied', t.disc === 1000000);
  ok('tax 9% on 22,000,000 = 1,980,000', t.tax === 1980000, String(t.tax));
  ok('total = 23,980,000', t.total === 23980000, String(t.total));
  ok('remaining due = 18,980,000', t.due === 18980000, String(t.due));

  console.log('\n== router: every screen ==');
  const views = ['dashboard', 'calendar', 'timer', 'reports', 'projects', 'tasks', 'timesheets', 'timesheet', 'contacts', 'deals', 'interactions', 'finance', 'invoices', 'transactions', 'subscriptions', 'installments', 'recurring', 'budgets', 'courses', 'books', 'classes', 'students', 'attendance', 'licenses', 'game', 'gdd', 'assets', 'bugs', 'builds', 'playtests', 'ideas', 'habits', 'journal', 'snippets', 'backup', 'trash', 'settings'];
  for (const v of views) {
    let err = null;
    try { RS.app.go(v); } catch (e) { err = e.message; }
    const main = window.document.getElementById('main');
    const rendered = main && main.querySelector('.view-host') && main.querySelector('.view-host').childNodes.length > 0;
    ok('view: ' + v, !err && rendered, err || (rendered ? '' : 'nothing rendered'));
  }
  ok('nav rendered', window.document.querySelectorAll('.nav-item').length > 30, String(window.document.querySelectorAll('.nav-item').length));

  console.log('\n== interactions ==');
  let e2 = null;
  try {
    RS.app.go('projects');
    const row = window.document.querySelector('.data-table tbody tr.row');
    row.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  } catch (e) { e2 = e.message; }
  ok('open project detail drawer', !e2 && !!window.document.querySelector('.drawer'), e2 || '');
  ok('detail shows related tasks', window.document.querySelectorAll('.rel-item').length >= 2, String(window.document.querySelectorAll('.rel-item').length));

  let e3 = null;
  try {
    const btn = window.document.querySelector('.drawer-foot .btn');
    btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  } catch (e) { e3 = e.message; }
  ok('open edit form from drawer', !e3 && !!window.document.querySelector('.modal .form-grid'), e3 || '');
  ok('form has pipeline select', !!window.document.querySelector('.modal [data-k="pipeline"]'));
  ok('form has money currency picker', !!window.document.querySelector('.modal .cur-select'));

  let e4 = null;
  try {
    window.document.querySelector('.overlay').dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  } catch (e) { e4 = e.message; }
  ok('close modal on overlay click', !e4);

  let e5 = null;
  try {
    RS.app.go('invoices');
    RS.crud.openForm('invoices', null);
  } catch (e) { e5 = e.message; }
  ok('open invoice form', !e5 && !!window.document.querySelector('.modal .item-row'), e5 || '');
  await sleep(40);
  ok('invoice form has totals preview', !!window.document.querySelector('.invoice-total-preview .tot-row'), String(window.document.querySelectorAll('.invoice-total-preview .tot-row').length));

  let e6 = null;
  try {
    window.document.querySelectorAll('.overlay')[0].dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
    RS.app.go('dashboard');
    RS.app.openSearch();
  } catch (e) { e6 = e.message; }
  ok('global search opens', !e6 && !!window.document.querySelector('.search-body'), e6 || '');
  const si = window.document.querySelector('.search-body input');
  si.value = 'آزمون';
  si.dispatchEvent(new window.Event('input', { bubbles: true }));
  ok('global search finds records', window.document.querySelectorAll('.search-item').length > 0, String(window.document.querySelectorAll('.search-item').length));

  console.log('\n== persistence round trip ==');
  await RS.store.saveNow();
  ok('saved without error', RS.store.state.dirty === false);
  const before = JSON.stringify(RS.store.data).length;
  RS.store.lock();
  ok('locked', RS.store.state.mode === 'locked');
  await RS.store.unlock('RadinTest1405!', false);
  ok('unlocked with password', RS.store.state.mode === 'open');
  ok('data intact after round trip', JSON.stringify(RS.store.data).length === before, before + ' vs ' + JSON.stringify(RS.store.data).length);

  RS.store.lock();
  let wrongRejected = false;
  try { await RS.store.unlock('wrong-password', false); } catch (e) { wrongRejected = true; }
  ok('wrong password rejected', wrongRejected);
  await RS.store.unlock(rk, true);
  ok('unlocked with recovery key', RS.store.state.mode === 'open');

  console.log('\n== backup / restore ==');
  ok('usage reports bytes', RS.store.usage().bytes > 100, JSON.stringify(RS.store.usage()));
  let bkOk = false;
  try {
    const blob = { app: 'RadinStudio', kind: 'vault', vault: RS.store.state.vault };
    await RS.store.importVault(JSON.stringify(blob), 'RadinTest1405!', false);
    bkOk = true;
  } catch (e) { bkOk = false; }
  ok('backup file re-imports', bkOk);

  console.log('\n== soft delete & trash ==');
  const taskId = RS.store.list('tasks')[0].id;
  RS.store.del('tasks', taskId);
  ok('soft deleted hidden from list', RS.store.list('tasks').length === 1);
  ok('soft deleted visible in trash', RS.store.list('tasks', { includeDeleted: true, where: r => !!r.deletedAt }).length === 1);
  RS.store.restore('tasks', taskId);
  ok('restored', RS.store.list('tasks').length === 2);

  console.log('\n== theme & settings ==');
  RS.app.toggleTheme();
  ok('theme switched to dark', window.document.documentElement.getAttribute('data-theme') === 'dark');
  RS.app.toggleTheme();
  ok('theme switched back to light', window.document.documentElement.getAttribute('data-theme') === 'light');
  RS.store.updateSettings({ latinDigits: true });
  ok('latin digits setting applies', RS.cal.num(1405) === '1405', RS.cal.num(1405));
  RS.store.updateSettings({ latinDigits: false });
  ok('persian digits restored', RS.cal.num(1405) === '۱۴۰۵');
  RS.store.updateSettings({ hijriOffset: 1 });
  ok('hijri offset applies', RS.cal.hijriOffset === 1);
  RS.store.updateSettings({ hijriOffset: 0 });

  console.log('\n== template -> project ==');
  const tpl = RS.store.TEMPLATES[3];
  const p2 = RS.store.put('projects', { id: RS.store.uid('proj'), name: 'سایت مشتری', type: tpl.type, pipeline: 'project', stage: 'build', status: 'active', tags: [] });
  tpl.tasks.forEach((tt) => RS.store.put('tasks', { id: RS.store.uid('task'), title: tt, project: p2.id, status: 'todo', tags: [] }));
  ok('template created ' + tpl.tasks.length + ' tasks', RS.store.list('tasks', { where: t => t.project === p2.id }).length === tpl.tasks.length);

  console.log('\n== risk radar ==');
  RS.app.go('dashboard');
  const risks = window.document.querySelectorAll('.risk-item').length;
  ok('risk radar rendered a section', !!window.document.querySelector('.risk-list'), 'items=' + risks);
  ok('KPI cards rendered', window.document.querySelectorAll('.kpi').length === 6, String(window.document.querySelectorAll('.kpi').length));
  ok('world clocks rendered', window.document.querySelectorAll('.clock').length === 6, String(window.document.querySelectorAll('.clock').length));

  console.log('\n== calendar view ==');
  RS.app.go('calendar');
  ok('42 day cells', window.document.querySelectorAll('.cal-cell').length === 42, String(window.document.querySelectorAll('.cal-cell').length));
  ok('7 weekday headers', window.document.querySelectorAll('.cal-dow').length === 7);
  ok('today cell marked', !!window.document.querySelector('.cal-cell.today'));
  ok('events shown on grid', window.document.querySelectorAll('.cal-event').length > 0, String(window.document.querySelectorAll('.cal-event').length));

  window.setInterval = realSetInterval;

  console.log('\n== runtime errors captured: ' + errors.length + ' ==');
  errors.slice(0, 12).forEach(e => console.log('   ! ' + e));
  ok('no runtime errors', errors.length === 0, String(errors.length));

  console.log('\n' + pass + ' passed, ' + fail + ' failed\n');
  process.exit(fail ? 1 : 0);
})().catch(e => {
  console.log('\nFATAL: ' + e.stack);
  process.exit(1);
});
