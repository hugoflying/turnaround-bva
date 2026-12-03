/* v3.59 (Hugo) : un vol fermé par erreur se récupère avec tout ce qui a été saisi.
   Les données d'un vol fermé sont gardées 24 h sur le téléphone (localStorage closedFlights,
   photos dommages comprises, voir tools.js dmgPurge), puis effacées comme avant.
   - démo et turnaround-bva : bandeau « Annuler » 10 s après la fermeture (A)
     + menu « Vols fermés » pour restaurer (B)
   - companionturnaroundapp (keeper) : en rouvrant le même vol depuis la liste AK,
     proposition « Reprendre mes saisies / Repartir de zéro » (C) */
(function(){
  const KEY = 'closedFlights', TTL = 24 * 3600 * 1000, MAX = 12;
  const ED = window.APP_EDITION || 'demo';
  const WITH_AB = ED !== 'keeper';
  const WITH_C  = ED === 'keeper';

  function list(){
    let a = [];
    try{ a = JSON.parse(localStorage.getItem(KEY) || '[]'); }catch(_){ }
    if(!Array.isArray(a)) a = [];
    const lim = Date.now() - TTL;
    return a.filter(e => e && e.id && e.d && e.at > lim);
  }
  function save(a){
    a = a.slice(-MAX);
    while(true){
      try{ localStorage.setItem(KEY, JSON.stringify(a)); return; }
      catch(_){ if(!a.length) return; a.shift(); }   // place pleine : on lâche les plus anciens
    }
  }
  window.closedFlightIds = () => list().map(e => String(e.id));

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function label(d){
    const dep = (d?.akMeta?.depFF || '').toUpperCase().trim();
    const fl = dep || ((d.Cie || '') + (d.NVol || '')).toUpperCase().trim();
    return fl || 'Vol sans numéro';
  }
  function route(d){
    const f = (d.From || '').toUpperCase(), t = (d.To || '').toUpperCase();
    return t && t !== 'BVA' ? t : (f || '');
  }
  const hhmm = ms => { const x = new Date(ms); return String(x.getHours()).padStart(2,'0') + ':' + String(x.getMinutes()).padStart(2,'0'); };
  function when(ms){
    const x = new Date(ms), n = new Date();
    return (x.toDateString() === n.toDateString() ? '' : 'hier ') + hhmm(ms);
  }
  function facts(d){
    const o = [];
    if(d.AOBT) o.push('parti ' + d.AOBT);
    else if(d.AIBT) o.push('AIBT ' + d.AIBT);
    else if(d.SOBT) o.push('SOBT ' + d.SOBT);
    if(d.FinalTOB || d.FinalBAGS) o.push('LOAD saisi');
    return o;
  }

  /* ---- mise de côté au moment de la fermeture ---- */
  function stash(id){
    id = String(id);
    const raw = localStorage.getItem('tab-' + id);
    if(!raw) return false;
    let d; try{ d = JSON.parse(raw); }catch(_){ return false; }
    const e = { id, at: Date.now(), d };
    try{ const c = localStorage.getItem('bnCanvas_' + id); if(c) e.bn = c; }catch(_){ }
    try{ const m = localStorage.getItem('bnMode_' + id); if(m) e.bm = m; }catch(_){ }
    try{ const nj = JSON.parse(localStorage.getItem('njDraft') || '{}'); if(nj && nj[id]) e.nj = nj[id]; }catch(_){ }
    save(list().filter(x => String(x.id) !== id).concat([e]));
    return true;
  }

  /* ---- remise en place ---- */
  function restore(id, opts = {}){
    id = String(id);
    const all = list(), e = all.find(x => String(x.id) === id);
    if(!e) return false;
    try{ if(currentTabId) saveCurrentTabData(); }catch(_){ }
    let tabs = []; try{ tabs = JSON.parse(localStorage.getItem('flightTabs') || '[]'); }catch(_){ }
    if(!Array.isArray(tabs)) tabs = [];
    if(!tabs.map(String).includes(id)) tabs.push(id);
    try{
      localStorage.setItem('tab-' + id, JSON.stringify(e.d));
      localStorage.setItem('flightTabs', JSON.stringify(tabs));
    }catch(_){ showPopup('Mémoire pleine, vol non restauré', '#ef4444', 2200); return false; }
    try{ if(e.bn) localStorage.setItem('bnCanvas_' + id, e.bn); if(e.bm) localStorage.setItem('bnMode_' + id, e.bm); }catch(_){ }
    if(e.nj){ try{ const nj = JSON.parse(localStorage.getItem('njDraft') || '{}') || {}; nj[id] = e.nj; localStorage.setItem('njDraft', JSON.stringify(nj)); }catch(_){ } }
    save(all.filter(x => String(x.id) !== id));
    if(undoIds.includes(id)){ undoIds = undoIds.filter(x => x !== id); if(!undoIds.length) toastHide(); else toastLabel(); }
    if(!opts.silent){
      if(typeof window.uiOpenFlight === 'function') window.uiOpenFlight(id);
      else { try{ switchTab(id); }catch(_){ } }
      try{ renderTabs(); refreshUIForTabs(); renderTimeline(); updateInfoStrip(); }catch(_){ }
    }
    syncBtn();
    return true;
  }
  window.restoreClosedFlight = restore;

  /* ---- A : bandeau Annuler ---- */
  let undoIds = [], undoTimer = null;
  function toastHide(){
    clearTimeout(undoTimer); undoTimer = null; undoIds = [];
    const t = document.getElementById('undoToast'); if(t) t.remove();
  }
  let lastLbl = '';
  function toastLabel(){
    const b = document.querySelector('#undoToast b'); if(!b) return;
    if(undoIds.length > 1){ b.textContent = undoIds.length + ' vols fermés'; return; }
    const e = list().find(x => String(x.id) === undoIds[0]);
    b.textContent = (e ? label(e.d) : lastLbl) + ' fermé';
  }
  function toastShow(id, d){
    undoIds.push(String(id));
    let t = document.getElementById('undoToast');
    if(!t){
      t = document.createElement('div'); t.id = 'undoToast'; t.setAttribute('role', 'status');
      t.innerHTML = '<div class="ut-t"><b></b><small>Récupérable aussi dans Menu › Vols fermés</small></div><button type="button">Annuler</button><i></i>';
      t.querySelector('button').addEventListener('click', () => {
        const ids = undoIds.slice(); toastHide();
        ids.reverse().forEach((x, i) => restore(x, { silent: i < ids.length - 1 }));
      });
      document.body.appendChild(t);
    }
    lastLbl = label(d); toastLabel();
    const bar = t.querySelector('i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    clearTimeout(undoTimer); undoTimer = setTimeout(toastHide, 10000);
  }

  /* ---- B : menu « Vols fermés » ---- */
  function syncBtn(){
    const b = document.getElementById('volsFermesBtn'); if(!b) return;
    const n = list().length;
    const s = b.querySelector('small'); if(s) s.textContent = n ? (n > 1 ? n + ' vols récupérables (24 h)' : '1 vol récupérable (24 h)') : 'Aucun vol fermé ces dernières 24 h';
  }
  window.volsFermesOpen = function(){
    const m = document.getElementById('volsFermesModal'); if(!m) return;
    const box = m.querySelector('.vf-list');
    const a = list().slice().reverse();
    box.innerHTML = a.length ? a.map(e => {
      const d = e.d || {}, r = route(d), f = facts(d);
      const cie = (d.Cie || label(d).slice(0, 2)).toUpperCase().slice(0, 2);
      return '<div class="vf-row"><span class="vf-cie">' + esc(cie) + '</span><div class="vf-x"><b>' + esc(label(d)) + (r ? ' · ' + esc(r) : '') + '</b><small>Fermé ' + esc(when(e.at)) + (f.length ? ' · ' + esc(f.join(' · ')) : '') + '</small></div>'
        + '<button class="vf-rest" type="button" data-id="' + esc(e.id) + '">Restaurer</button></div>';
    }).join('') : '<p class="muted vf-empty">Aucun vol fermé ces dernières 24 h.</p>';
    m.style.display = 'flex';
  };
  document.addEventListener('click', ev => {
    const b = ev.target.closest('#volsFermesModal .vf-rest'); if(!b) return;
    document.getElementById('volsFermesModal').style.display = 'none';
    restore(b.dataset.id);
  });

  /* ---- C : reprise depuis la liste AK ---- */
  function findClosedByKey(key){
    if(!key || typeof flightKeyOfData !== 'function') return null;
    const a = list();
    for(let i = a.length - 1; i >= 0; i--){ if(flightKeyOfData(a[i].d) === key) return a[i]; }
    return null;
  }
  // appelé par applyAKFlight : true = la question est posée, l'ouverture normale attend
  window.akResumeAsk = function(f, flow, fresh){
    if(!WITH_C) return false;
    let key = null; try{ key = akRotKey(f, flow); }catch(_){ }
    const e = findClosedByKey(key); if(!e) return false;
    const m = document.getElementById('akResumeModal'); if(!m) return false;
    const d = e.d || {};
    m.querySelector('h3').textContent = 'Reprendre ' + label(d) + ' ?';
    m.querySelector('.ar-msg').textContent = 'Ce vol a été fermé ' + (when(e.at).startsWith('hier') ? '' : 'à ') + when(e.at) + '. Ses données saisies sont encore là.';
    const rows = [];
    ['AIBT','AOBT','SOBT'].forEach(k => { if(d[k]) rows.push([k, d[k]]); });
    if(d.FinalTOB) rows.push(['LOAD final', 'TOB ' + d.FinalTOB]);
    m.querySelector('.ar-sum').innerHTML = rows.map(r => '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>').join('');
    m.querySelector('.ar-sum').hidden = !rows.length;
    m.querySelector('.ar-yes').onclick = () => {
      m.style.display = 'none';
      if(!restore(e.id)) { fresh(); return; }
      try{ applyAKFlight(f, flow, { refresh: true }); saveCurrentTabData(); }catch(err){ console.warn(err); }
      if(typeof uiTab === 'function') uiTab('vol');
      showPopup('Saisies reprises', '#16a34a', 1400);
    };
    m.querySelector('.ar-no').onclick = () => { m.style.display = 'none'; fresh(); };
    m.style.display = 'flex';
    return true;
  };

  /* ---- branchement sur la fermeture ---- */
  if(typeof window.deleteTab === 'function'){
    const orig = window.deleteTab;
    window.deleteTab = function(id){
      let d = null; try{ d = JSON.parse(localStorage.getItem('tab-' + String(id)) || 'null'); }catch(_){ }
      const kept = stash(id);
      const r = orig.apply(this, arguments);
      if(kept && WITH_AB) toastShow(id, d || {});
      syncBtn();
      return r;
    };
  }
  // purge des vols fermés depuis plus de 24 h
  save(list());
  document.addEventListener('DOMContentLoaded', syncBtn);
  syncBtn();
})();
