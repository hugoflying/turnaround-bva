// v3.60 : événement Intervention PAF (début / fin), côté Arrivée ou Départ
const { chromium } = require('playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{ localStorage.setItem('whatsNewSeen','maj-2026-10-30'); sessionStorage.setItem('pv_auth','1'); });
await p.goto('http://localhost:8803/'); await p.evaluate(()=>{ localStorage.clear(); localStorage.setItem('whatsNewSeen','maj-2026-10-30'); }); await p.reload(); await p.waitForTimeout(4500);
const o={};
o.arrList = await p.evaluate(async()=>{ uiTab('timing'); switchTimingPanel('arr'); uiEvOpen('arr'); await new Promise(r=>setTimeout(r,400)); return [...document.querySelectorAll('.ev-list [data-k]')].map(x=>x.dataset.k).includes('intpaf'); });
await p.evaluate(()=>{ document.querySelector('.ev-list [data-k="intpaf"]').click(); }); await p.waitForTimeout(400);
await p.evaluate(()=>{ const s=(id,v)=>{const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));}; s('DebutInterventionPAF','12:00'); s('FinInterventionPAF','12:20'); saveCurrentTabData(); });
o.panel = await p.evaluate(()=>{ const x=document.getElementById('panel-intpaf'); return [x.style.display, x.parentElement.id, x.querySelector('.ev-h').innerText.replace(/\s+/g,' ')]; });
await p.screenshot({path:'../s41/paf-arr.png'});
o.saved = await p.evaluate(()=>{ const d=JSON.parse(localStorage.getItem('tab-'+currentTabId)); return [d.DebutInterventionPAF,d.FinInterventionPAF,d.EvCote]; });
o.tl = await p.evaluate(()=>{ switchTimingPanel('tl'); renderTimeline(); return /Intervention PAF/.test(document.getElementById('timelineCard').innerText); });
await p.screenshot({path:'../s41/paf-tl.png'});
o.depList = await p.evaluate(async()=>{ switchTimingPanel('dep'); uiEvOpen('dep'); await new Promise(r=>setTimeout(r,400)); return [...document.querySelectorAll('.ev-list [data-k]')].map(x=>x.dataset.k).includes('intpaf'); });
console.log(JSON.stringify(o)); console.log(errs.join(';')||'no errors'); await b.close(); })();
