// v3.61 : LOAD ARR · PRÉVI dans un seul onglet ; SI DÉPART = SI FINAL
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 });
  await p.route(/\/api\/ak/, r => r.fulfill({ json: [] })); await p.route(/pages\.dev/, r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8803/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('whatsNewSeen', 'maj-2026-10-30'); sessionStorage.setItem('pv_auth', '1'); });
  await p.reload(); await p.waitForTimeout(6000);
  const r = await p.evaluate(async () => {
    const W = ms => new Promise(r => setTimeout(r, ms));
    const ids = JSON.parse(localStorage.getItem('flightTabs'));
    const fr = ids.find(id => /^(FR|RK)$/i.test(JSON.parse(localStorage.getItem('tab-' + id) || '{}').Cie || ''));
    const ot = ids.find(id => !/^(FR|RK)$/i.test(JSON.parse(localStorage.getItem('tab-' + id) || '{}').Cie || ''));
    const vis = id => { const e = document.getElementById(id); return !!e && e.offsetParent !== null; };
    const v = id => document.getElementById(id).value;
    const out = [];
    switchTab(fr); await W(300); openLDM('previ'); await W(400);
    out.push('arrVis:' + vis('ldmArr'), 'previVis:' + vis('PreviPAX_MAIN'), 'poidsHidden(demo):' + !vis('PreviPOIDS') + ' pous:' + !vis('PreviPoussettesPorte') + ' cmp:' + (document.getElementById('ldFinalCmp').innerHTML === ''), 'tabs:' + document.querySelectorAll('.lm-seg .button').length, 'to:' + document.getElementById('ldSecTo').textContent);
    const ta = document.getElementById('PreviSI'); ta.value = 'TEST 1 WCHR'; ta.dispatchEvent(new Event('input', { bubbles: true }));
    out.push('mirror:' + (v('FinalSI') === 'TEST 1 WCHR'));
    const f = document.getElementById('FinalSI'); f.value = 'TEST 2'; f.dispatchEvent(new Event('input', { bubbles: true }));
    out.push('mirrorBack:' + (v('PreviSI') === 'TEST 2'));
    saveCurrentTabData(); switchTab(ot); await W(300);
    // ancien vol : deux SI différents → fusion
    const d = JSON.parse(localStorage.getItem('tab-' + fr)); d.PreviSI = 'AAA'; d.FinalSI = 'BBB'; localStorage.setItem('tab-' + fr, JSON.stringify(d));
    switchTab(fr); await W(300);
    out.push('merge:' + JSON.stringify([v('PreviSI'), v('FinalSI')]));
    switchTab(ot); await W(300); openLDM('arr'); await W(300);
    document.documentElement.dataset.edition = 'bva'; await W(1200); out.push('bvaShow:' + vis('PreviMALE') + vis('PreviPoussettesCBS'));
    return out.join(' ');
  });
  console.log(r, errs.length ? 'ERR ' + errs.join(' | ') : 'noerr');
  await p.evaluate(async () => { const ids = JSON.parse(localStorage.getItem('flightTabs')); switchTab(ids[0]); await new Promise(r=>setTimeout(r,300)); openLDM('arr'); });
  await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/mq/v361.png', fullPage: true });
  await b.close();
})();
