/* dev-only test harness for the calendar engine (not part of the app) */
const fs = require('fs');
const path = require('path');

/* the app targets browsers; shim the window global for this dev harness */
global.window = global;

const src = fs.readFileSync(path.join(__dirname, '..', 'radin-studio', 'assets', 'js', 'calendar.js'), 'utf8');
eval(src);
global.RS = window.RS;
global.RS.store = { data: { settings: { latinDigits: false, dateMode: 'jalali' } } };

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  -> ' + extra : '')); }
}

console.log('\n== known dates ==');
const j = RS.cal.toJalali(new Date(2026, 9, 11));
ok('2026-10-11 => 1405/07/19', j.jy === 1405 && j.jm === 7 && j.jd === 19, JSON.stringify(j));

const nowruz1405 = RS.cal.fromJalali(1405, 1, 1);
ok('1405/01/01 => 2026-03-21', RS.cal.iso(nowruz1405) === '2026-03-21', RS.cal.iso(nowruz1405));

const nowruz1404 = RS.cal.fromJalali(1404, 1, 1);
ok('1404/01/01 => 2025-03-21', RS.cal.iso(nowruz1404) === '2025-03-21', RS.cal.iso(nowruz1404));

const leap1403 = RS.cal.fromJalali(1403, 12, 30);
ok('1403/12/30 exists (leap) => 2025-03-20', leap1403 && RS.cal.iso(leap1403) === '2025-03-20', leap1403 ? RS.cal.iso(leap1403) : 'null');

ok('1405/12 length = 29 (non-leap)', RS.cal.jalaliMonthLen(1405, 12) === 29, String(RS.cal.jalaliMonthLen(1405, 12)));
ok('1403/12 length = 30 (leap)', RS.cal.jalaliMonthLen(1403, 12) === 30, String(RS.cal.jalaliMonthLen(1403, 12)));

console.log('\n== hijri ==');
const h = RS.cal.toHijri(new Date(2026, 9, 11));
ok('2026-10-11 => 1448 AH', h.hy === 1448, JSON.stringify(h));
ok('hijri month 1..12', h.hm >= 1 && h.hm <= 12, String(h.hm));
ok('hijri day 1..30', h.hd >= 1 && h.hd <= 30, String(h.hd));

console.log('\n== round trip over 8000 days ==');
let rt = 0, rtFail = null;
let d = new Date(1995, 0, 1);
for (let i = 0; i < 8000; i++) {
  const jj = RS.cal.toJalali(d);
  const back = RS.cal.fromJalali(jj.jy, jj.jm, jj.jd);
  if (!back || RS.cal.iso(back) !== RS.cal.iso(d)) { rtFail = RS.cal.iso(d) + ' -> ' + JSON.stringify(jj); break; }
  rt++;
  d = new Date(d.getTime() + 86400000);
}
ok('8000-day round trip jalali<->gregorian', rt === 8000, rtFail || ('completed ' + rt));

console.log('\n== month grid ==');
const grid = RS.cal.monthGrid(1405, 7);
ok('month grid has 42 cells', grid.length === 42, String(grid.length));
ok('grid starts on a Saturday', RS.cal.weekdayIndex(grid[0].date) === 0, String(RS.cal.weekdayIndex(grid[0].date)));
ok('grid covers 1405/07/01', grid.some(c => c.j && c.j.jy === 1405 && c.j.jm === 7 && c.j.jd === 1));
ok('in-month cells count = 30', grid.filter(c => c.inMonth).length === 30, String(grid.filter(c => c.inMonth).length));

console.log('\n== helpers ==');
ok('weekStart of a Sunday is Saturday', RS.cal.weekdayIndex(RS.cal.weekStart(new Date(2026, 9, 11))) === 0);
ok('diffDays(+7)', RS.cal.diffDays(RS.cal.addDays(new Date(2026, 9, 11), 7), new Date(2026, 9, 11)) === 7);
ok('toEn converts persian digits', RS.cal.toEn('۱۴۰۵/۰۷/۱۹') === '1405/07/19', RS.cal.toEn('۱۴۰۵/۰۷/۱۹'));
ok('num() persian by default', RS.cal.num(1405) === '۱۴۰۵', RS.cal.num(1405));
ok('parseIso works', RS.cal.iso(RS.cal.parseIso('2026-10-11')) === '2026-10-11');
ok('dueClass late', RS.cal.dueClass('2020-01-01') === 'due-late', RS.cal.dueClass('2020-01-01'));

console.log('\n' + pass + ' passed, ' + fail + ' failed\n');
process.exit(fail ? 1 : 0);
