// v3.59 : vol fermé par erreur récupérable 24 h. Démo/bva : bandeau Annuler + menu Vols fermés. Keeper : reprise depuis la liste AK.
// Usage : node test/corb117.js (serveur statique du repo sur http://localhost:8803)
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
const b = await chromium.launch(); const res = {}; const errs = [];
async function page(edition){
  const ctx = await b.newContext({ viewport:{ width:390, height:844 } });
  await ctx.route('https://timing-demo.pages.dev/**', r => r.fulfill({ status:200, contentType:'application/json', body:'{"at":0,"cfg":null}' }));
  if(edition !== 'demo') await ctx.route('**/edition.js*', r => r.fulfill({ status:200, contentType:'application/javascript', body: fs.readFileSync('edition.js','utf8').replace("APP_EDITION = 'demo'", "APP_EDITION = '" + edition + "'") }));
  await ctx.addInitScript(() => { sessionStorage.setItem('pv_auth', '1'); localStorage.setItem('whatsNewSeen', 'maj-2026-10-30'); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(edition + ': ' + e.message));
  await p.goto('http://localhost:8803/'); await p.waitForTimeout(1500); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('whatsNewSeen', 'maj-2026-10-30'); }); await p.reload(); await p.waitForTimeout(4500);
  return p;
}
// --- démo : A + B
let p = await page('demo');
res.demo = await p.evaluate(async () => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  const ids = JSON.parse(localStorage.flightTabs), id = ids[0];
  uiOpenFlight(id); await w(300);
  const before = localStorage.getItem('tab-' + id);
  _tabCloseId = id; confirmCloseTab(); await w(200);
  const gone = !localStorage.getItem('tab-' + id) && !JSON.parse(localStorage.flightTabs).includes(id);
  const toast = document.getElementById('undoToast')?.textContent || '';
  document.querySelector('#undoToast button').click(); await w(300);
  const undo = localStorage.getItem('tab-' + id) === before && JSON.parse(localStorage.flightTabs).includes(id) && String(currentTabId) === id && !document.getElementById('undoToast');
  // fermer à nouveau, laisser passer le bandeau, restaurer depuis le menu
  _tabCloseId = id; confirmCloseTab(); await w(200);
  const menuLbl = document.querySelector('#volsFermesBtn small').textContent;
  volsFermesOpen(); await w(100);
  const rows = document.querySelectorAll('#volsFermesModal .vf-row').length;
  document.querySelector('#volsFermesModal .vf-rest[data-id="' + id + '"]').click(); await w(300);
  const menu = JSON.parse(localStorage.getItem('tab-' + id) || '{}').SOBT === JSON.parse(before).SOBT && JSON.parse(localStorage.flightTabs).includes(id) && JSON.parse(localStorage.closedFlights).length === 0;
  // fermer deux vols puis Annuler = les deux reviennent
  const t2 = JSON.parse(localStorage.flightTabs).slice(0, 2);
  t2.forEach(x => { _tabCloseId = x; confirmCloseTab(); }); await w(100);
  const two = document.querySelector('#undoToast b').textContent;
  document.querySelector('#undoToast button').click(); await w(300);
  const both = t2.every(x => JSON.parse(localStorage.flightTabs).includes(x));
  const resumeModal = document.getElementById('akResumeModal').style.display;
  return { gone, toast, undo, menuLbl, rows, menu, two, both, resumeModal };
});
await p.screenshot({ path: '/tmp/corb-demo.png' });
// --- keeper : C
p = await page('keeper');
res.keeper = await p.evaluate(async () => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  const d0 = new Date(); const iso = (h, m) => new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), h, m).toISOString();
  window._akCache = { arr: [], dep: [] };
  const f = { id: 'TST1', fullFlightNumber: 'FR1234', reg: 'EI-ABC', acTypeIcao: 'B738', adesIata: 'STN', sobt: iso(10, 0), pkg: 'P5' };
  applyAKFlight(f, 'DEP'); await w(300);
  const id = String(currentTabId);
  const a = document.getElementById('AIBT'); a.value = '09:10'; a.dispatchEvent(new Event('change', { bubbles:true })); saveCurrentTabData();
  _tabCloseId = id; confirmCloseTab(); await w(200);
  const noToast = !document.getElementById('undoToast');
  const btnHidden = getComputedStyle(document.getElementById('volsFermesBtn')).display === 'none';
  applyAKFlight(f, 'DEP'); await w(200);
  const modal = document.getElementById('akResumeModal');
  const shown = modal.style.display === 'flex', title = modal.querySelector('h3').textContent, sum = modal.querySelector('.ar-sum').textContent;
  modal.querySelector('.ar-yes').click(); await w(400);
  const back = String(currentTabId) === id && document.getElementById('AIBT').value === '09:10' && JSON.parse(localStorage.flightTabs).length === 1;
  // refermer, rouvrir, repartir de zéro
  _tabCloseId = id; confirmCloseTab(); await w(200);
  applyAKFlight(f, 'DEP'); await w(200);
  modal.querySelector('.ar-no').click(); await w(400);
  const fresh = String(currentTabId) !== id && document.getElementById('AIBT').value === '' && document.getElementById('NVol').value === '1234';
  return { noToast, btnHidden, shown, title, sum, back, fresh };
});
const D = res.demo, K = res.keeper;
const ok = D.gone && /fermé/.test(D.toast) && D.undo && /1 vol/.test(D.menuLbl) && D.rows === 1 && D.menu && /2 vols/.test(D.two) && D.both && D.resumeModal === 'none'
  && K.noToast && K.btnHidden && K.shown && /FR1234/.test(K.title) && /09:10/.test(K.sum) && K.back && K.fresh && !errs.length;
console.log(JSON.stringify(res), errs.join(' | ') || 'no errors'); console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1); })();
