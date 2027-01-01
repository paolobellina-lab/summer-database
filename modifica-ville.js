/* Modifica ville: pagina a parte (modifica-ville.html), non nel menu dell'app, solo per gli amministratori.
   Due schede:
   - Servizi delle ville: tabella ville × servizi, stesso dato di "Servizi compresi nel prezzo" della scheda villa
     (villas.serviziInclusi + villas.inclusiParte); (v306) clic sulla casella vuota = compreso con le quantità di Impostazioni, poi modificabili; × = togli.
   - Campi della scheda: tabella ville × campi da scrivere come in un foglio di calcolo.
   Salva una villa alla volta con store.upsertVilla (stessa protezione dei campi dell'app). Le spese servizi automatiche
   del listino si riallineano alla prossima apertura dell'app (riallineaSpese). */
(function () {
  'use strict';
  const S = window.SDB, store = window.SDBStore;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UIK = 'sdb-modifica-ville';
  const ui = (() => { try { return Object.assign({ tab: 'servizi', q: '', loc: '', pref: '', campi: null }, JSON.parse(localStorage.getItem(UIK) || '{}')); } catch (_) { return { tab: 'servizi', q: '', loc: '', pref: '', campi: null }; } })();
  const salvaUi = () => { try { localStorage.setItem(UIK, JSON.stringify(ui)); } catch (_) {} };
  const data = () => store.get();
  const st = () => data().settings || {};
  const EXTRAS = [['pulizia', 'Pulizia finale'], ['cuoco', 'Cuoco'], ['transfer', 'Transfer']];
  const servizi = () => { const s = st(), bc = s.serviziBase || {};
    return EXTRAS.map(([k, l]) => ({ key: k, label: String((bc[k] || {}).label || '').trim() || l, off: !!(bc[k] || {}).off }))
      .concat((s.servizi || []).filter(x => x && x.key).map(x => ({ key: x.key, label: x.label, off: !!x.off }))).filter(x => !x.off); };
  const CAMPI = [['codice', 'Codice'], ['location', 'Location'], ['seafront', 'Seafront – Seaview'], ['nomeReale', 'Nome reale'], ['proprietario', 'Proprietario'], ['realEstate', 'Real estate (prezzo di vendita)'], ['indirizzo', 'Indirizzo'],
    ['indoorSqm', 'Indoor mq'], ['outdoorSqm', 'Outdoor mq'], ['pax', 'Pax'], ['guests', 'N° ospiti'], ['staff', 'N° staff'], ['totalBedrooms', 'Camere totali'], ['guestBedrooms', 'Camere ospiti'], ['staffBedrooms', 'Camere staff'],
    ['doubleBedrooms', 'Matrimoniali'], ['twinBedrooms', 'Twin'], ['singleBedrooms', 'Singole'], ['bathrooms', 'Bagni'], ['layout', 'Layout (contratto)'], ['pool', 'Piscina'], ['gym', 'Palestra'], ['spa', 'Spa'], ['parking', 'Parcheggio'], ['kitchens', 'Cucine'],
    ['linkSito', 'Link sito'], ['webBrochure', 'Web brochure'], ['webBrochureAnonima', 'Web brochure anonima'], ['mediaProprietario', 'Media proprietario'], ['googleMaps', 'Google Maps'], ['youtube', 'Video YouTube'], ['vimeo', 'Video Vimeo'], ['psw', 'Password'],
    ['descrizione', 'Descrizione'], ['servizi', 'Servizi (testo)'], ['note', 'Note']];
  const CAMPI_DEF = ['codice', 'location', 'seafront', 'guests', 'totalBedrooms', 'bathrooms', 'indoorSqm', 'pool'];
  const LUNGHI = ['descrizione', 'servizi', 'note', 'indirizzo', 'layout'];

  /* ---------- salvataggio: una villa alla volta, con un attimo di attesa per i clic di fila ---------- */
  const cambiate = new Map(); let tSave = null;
  const villa = id => cambiate.get(id) || JSON.parse(JSON.stringify(data().villas.find(v => v.id === id) || null));
  const stato = t => { const e = $('#mv-saved'); if (e) e.textContent = t; };
  const segna = v => { cambiate.set(v.id, v); stato('Modifiche in corso…'); clearTimeout(tSave); tSave = setTimeout(salvaOra, 500); };
  const salvaOra = () => { clearTimeout(tSave); if (!cambiate.size) return; const n = cambiate.size; cambiate.forEach(v => store.upsertVilla(v)); cambiate.clear(); stato(`Salvato (${n} ${n === 1 ? 'villa' : 'ville'})`); };
  window.addEventListener('beforeunload', salvaOra); document.addEventListener('visibilitychange', () => { if (document.hidden) salvaOra(); });

  /* ---------- filtri ---------- */
  const locDi = v => String(v.location || '').trim().toUpperCase();
  const localita = () => [...new Set((st().localita || []).map(x => String(x).trim().toUpperCase()).concat(data().villas.map(locDi)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
  const visibili = () => { const q = ui.q.trim().toLowerCase(), pl = ui.pref ? ((data().preferiti || []).find(l => l.id === ui.pref) || {}).ville || [] : null;
    return data().villas.slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'it'))
      .filter(v => (!ui.loc || locDi(v) === ui.loc) && (!pl || pl.includes(v.id)) && (!q || [v.name, v.codice, v.location, v.proprietario].some(x => String(x || '').toLowerCase().includes(q)))); };

  /* ---------- scheda Servizi ---------- */
  const numIt = z => typeof z === 'number' ? String(z).replace('.', ',') : '';
  const leggiNum = s => { const t = String(s).trim().replace(',', '.'); if (!t) return null; const n = parseFloat(t); return isFinite(n) && n >= 0 ? n : null; };
  const unitaDi = k => { const s = st(), u = S.srvUnita(s, k), pers = S.isOre(s, k);
    return pers ? (S.oreOrarie(s, k) ? 'h/g' : u.giornaliero ? 'gg' : u.settimanale ? 'sett.' : '') : u.orario ? 'h' : u.giornaliero ? 'gg' : u.settimanale ? 'sett.' : ''; };
  // (v306) compreso sempre con la quantità (vuoto = tutto), come nella scheda villa
  const incluso = (v, k) => (v.serviziInclusi || []).includes(k);
  const nuovoP = k => { const s = st(), d = (s.prezziServizi || {})[k] || {}, u = S.srvUnita(s, k), p = {};
    if (S.isOre(s, k)) { if (S.oreOrarie(s, k)) { p.fig = {}; S.figureDi(s, k).filter(f => (Number(f.da) || 1) <= 1 && typeof f.ore === 'number').forEach(f => { p.fig[f.id] = f.ore; }); if (!Object.keys(p.fig).length) delete p.fig; } }
    else if (u.orario) { if (typeof d.ore === 'number') p.q = d.ore; if (S.ggOk(d.ggSett) != null) p.gg = d.ggSett; }
    else if (u.giornaliero) { if (S.ggOk(d.ggSett) != null) p.gg = d.ggSett; }
    return p; };
  const cellaSrv = (v, k) => { const s = st(), pers = S.isOre(s, k), u = S.srvUnita(s, k), p = (v.inclusiParte || {})[k] || {}, id = esc(v.id) + '|' + esc(k);
    if (!incluso(v, k)) return `<button type="button" class="mv-tri" data-add="${id}" title="Non compreso · clic per aggiungerlo come compreso"></button>`;
    const inp = (campo, val, uni, fid, ph) => `<label class="mv-q">${fid ? `<span>${esc((S.figureDi(s, k).find(f => f.id === fid) || {}).it || '')}</span>` : ''}<input data-mq="${id}|${campo}|${fid ? esc(fid) : ''}" inputmode="decimal" value="${esc(numIt(val))}" placeholder="${ph}"><i>${uni}</i></label>`;
    let campi;
    if (pers) { const oo = S.oreOrarie(s, k);
      campi = S.figureDi(s, k).map(f => oo ? inp('fig', (p.fig || {})[f.id], 'h/g', f.id, '0') : u.giornaliero ? inp('figGg', (p.figGg || {})[f.id], 'gg/sett.', f.id, '7') : u.settimanale ? inp('fig', (p.fig || {})[f.id], 'sett.', f.id, '0')
        : `<label class="mv-q"><input type="checkbox" data-qc="${id}|${esc(f.id)}" ${(p.fig || {})[f.id] ? 'checked' : ''}><span>${esc(f.it)}</span></label>`).join(''); }
    else if (u.orario) campi = inp('q', p.q, 'h/g', '', 'tutte') + inp('gg', S.ggOk(p.gg) != null ? p.gg : null, 'gg/sett.', '', '7');
    else if (u.giornaliero) campi = inp('gg', S.ggOk(p.gg) != null ? p.gg : null, 'gg/sett.', '', '7');
    else if (u.settimanale) campi = inp('q', p.q, 'sett.', '', 'tutte');
    else campi = '<small class="note">compreso</small>';
    return `<button type="button" class="mv-tri st-tutto" data-del="${id}" title="Compreso · clic per toglierlo">✓</button><div class="mv-qs">${campi}</div>`; };
  const imposta = (v, k, on) => { const inc = (v.serviziInclusi || []).filter(x => x !== k), ip = Object.assign({}, v.inclusiParte || {});
    if (on) { inc.push(k); const p = nuovoP(k); if (Object.keys(p).length) ip[k] = p; else delete ip[k]; } else delete ip[k];
    v.serviziInclusi = inc; v.inclusiParte = ip; };
  const tabServizi = () => { const vv = visibili(), ss = servizi();
    return `<p class="note">Clic sulla casella vuota: il servizio diventa <b>compreso</b> dal proprietario con le quantità di Impostazioni, che poi si cambiano qui (ore al giorno, giorni a settimana, settimane; per il personale le ore di ogni figura). Campi vuoti = compreso tutto. Nelle offerte, se si offre di più, il cliente paga solo la differenza. Clic su ✓ = togli. Le modifiche si salvano da sole, una villa alla volta.</p>
      <div class="mv-scroll"><table class="mv-t mv-srv"><thead><tr><th class="mv-fix">Villa</th>${ss.map(x => `<th>${esc(x.label)}</th>`).join('')}</tr></thead>
      <tbody>${vv.map(v => `<tr><th class="mv-fix"><b>${esc(v.name)}</b><small>${esc([locDi(v), v.codice].filter(Boolean).join(' · '))}</small></th>${ss.map(x => `<td data-c="${esc(v.id)}|${esc(x.key)}">${cellaSrv(v, x.key)}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><th class="mv-fix">Tutte le ${vv.length} mostrate</th>${ss.map(x => `<td><button type="button" class="btn small" data-col="${esc(x.key)}|1">+ a tutte</button><button type="button" class="btn small ghost" data-col="${esc(x.key)}|">Togli</button></td>`).join('')}</tr></tfoot></table></div>`; };

  /* ---------- scheda Campi ---------- */
  const campiScelti = () => Array.isArray(ui.campi) && ui.campi.length ? CAMPI.filter(c => ui.campi.includes(c[0])) : CAMPI.filter(c => CAMPI_DEF.includes(c[0]));
  const inputCampo = (v, k) => { const val = v[k] == null ? '' : v[k], id = `${esc(v.id)}|${esc(k)}`;
    if (k === 'location') { const cur = locDi(v); return `<select data-f="${id}"><option value="">—</option>${localita().map(l => `<option ${l === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`; }
    if (k === 'seafront') { const cur = String(val).trim(), n = S.mareLivello(cur);
      return `<select data-f="${id}"><option value="">—</option>${S.MARE.map(([, t, l]) => `<option value="${esc(t)}" ${cur && n === l ? 'selected' : ''}>${esc(t)}</option>`).join('')}${cur && n == null ? `<option value="${esc(cur)}" selected>${esc(cur)} (da scegliere)</option>` : ''}</select>`; }
    if (LUNGHI.includes(k)) return `<textarea data-f="${id}" rows="2">${esc(val)}</textarea>`;
    return `<input data-f="${id}" value="${esc(val)}">`; };
  const tabCampi = () => { const vv = visibili(), cc = campiScelti(), scelti = cc.map(c => c[0]);
    return `<details class="mv-cols"><summary>Colonne da mostrare (${cc.length} di ${CAMPI.length})</summary><div class="mv-colsl">${CAMPI.map(([k, l]) => `<label class="flag"><input type="checkbox" data-colk="${esc(k)}" ${scelti.includes(k) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>
        <p><button type="button" class="btn small" data-colall="1">Tutte</button> <button type="button" class="btn small ghost" data-colall="0">Quelle di norma</button></p></details>
      <p class="note">Scrivi nelle caselle: si salva quando esci dalla casella. Il nome della villa si cambia dalla scheda nell'app.</p>
      <div class="mv-scroll"><table class="mv-t mv-campi"><thead><tr><th class="mv-fix">Villa</th>${cc.map(([k, l]) => `<th class="${LUNGHI.includes(k) ? 'mv-lungo' : ''}">${esc(l)}</th>`).join('')}</tr></thead>
      <tbody>${vv.map(v => `<tr><th class="mv-fix"><b>${esc(v.name)}</b></th>${cc.map(([k]) => `<td class="${LUNGHI.includes(k) ? 'mv-lungo' : ''}">${inputCampo(v, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; };

  // conferma con lo stile dell'app (niente confirm() del browser)
  const conferma = (txt, ok) => new Promise(res => { const d = document.createElement('dialog'); d.className = 'mv-conf';
    d.innerHTML = `<p>${esc(txt)}</p><div class="mv-confb"><button type="button" class="btn ghost" data-r="0">Annulla</button><button type="button" class="btn primary" data-r="1">${esc(ok)}</button></div>`;
    document.body.appendChild(d); d.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; d.close(); d.remove(); res(b.dataset.r === '1'); });
    d.addEventListener('cancel', () => { d.remove(); res(false); }); d.showModal(); });

  /* ---------- pagina ---------- */
  function disegna() {
    const pl = data().preferiti || [];
    $('#app').innerHTML = `<div class="mv"><header class="mv-head"><div><h1>Modifica ville</h1><span class="note">${data().villas.length} ville · solo amministratori</span></div>
        <div class="mv-act"><span id="mv-saved" class="note"></span><a class="btn ghost" href="index.html">← Torna all'app</a></div></header>
      <div class="seg mv-tabs"><button type="button" data-tab="servizi" class="${ui.tab === 'servizi' ? 'on' : ''}">Servizi delle ville</button><button type="button" data-tab="campi" class="${ui.tab === 'campi' ? 'on' : ''}">Campi della scheda</button></div>
      <div class="mv-filtri"><input id="mv-q" type="search" placeholder="Cerca villa, codice, proprietario…" value="${esc(ui.q)}">
        <select id="mv-loc"><option value="">Tutte le località</option>${localita().map(l => `<option ${l === ui.loc ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        ${pl.length ? `<select id="mv-pref"><option value="">Tutte le ville</option>${pl.map(l => `<option value="${esc(l.id)}" ${l.id === ui.pref ? 'selected' : ''}>★ ${esc(l.nome)}</option>`).join('')}</select>` : ''}
        <span class="note">${visibili().length} ville mostrate</span></div>
      <div id="mv-body">${ui.tab === 'campi' ? tabCampi() : tabServizi()}</div></div>`;
  }
  const ridisegna = () => { const sc = $('.mv-scroll'), x = sc ? sc.scrollLeft : 0, y = window.scrollY; disegna(); const s2 = $('.mv-scroll'); if (s2) s2.scrollLeft = x; window.scrollTo(0, y); };
  const rifaiCella = (v, k) => { const td = document.querySelector(`[data-c="${CSS.escape(v.id + '|' + k)}"]`); if (td) td.innerHTML = cellaSrv(v, k); };

  function eventi() {
    const app = $('#app');
    app.addEventListener('click', e => {
      const t = e.target.closest('[data-tab]'); if (t) { salvaOra(); ui.tab = t.dataset.tab; salvaUi(); ridisegna(); return; }
      const ad = e.target.closest('[data-add],[data-del]'); if (ad) { const [id, k] = (ad.dataset.add || ad.dataset.del).split('|'), v = villa(id); if (!v) return;
        if (ad.dataset.add) { imposta(v, k, true); segna(v); rifaiCella(v, k); return; }
        const lab = (servizi().find(x => x.key === k) || {}).label || k;
        conferma(`Togliere "${lab}" dai compresi di ${v.name}?`, 'Togli').then(ok => { if (ok) { imposta(v, k, false); segna(v); rifaiCella(v, k); } }); return; }
      const c = e.target.closest('[data-col]'); if (c) { const [k, on] = c.dataset.col.split('|'), vv = visibili();
        const da = vv.filter(v0 => { const v = villa(v0.id); return on ? !incluso(v, k) : incluso(v, k); });
        if (!da.length) return;
        const go = () => { da.forEach(v0 => { const v = villa(v0.id); imposta(v, k, !!on); segna(v); rifaiCella(v, k); }); };
        const lab = (servizi().find(x => x.key === k) || {}).label || k, txt = on ? `Aggiungere "${lab}" come compreso (quantità di Impostazioni) in ${da.length} ville?` : `Togliere "${lab}" da ${da.length} ville?`;
        conferma(txt, on ? 'Sì, a tutte' : 'Togli').then(ok => { if (ok) go(); }); return; }
      const ca = e.target.closest('[data-colall]'); if (ca) { ui.campi = ca.dataset.colall === '1' ? CAMPI.map(c => c[0]) : null; salvaUi(); ridisegna(); const d = $('.mv-cols'); if (d) d.open = true; }
    });
    app.addEventListener('input', e => { if (e.target.id === 'mv-q') { ui.q = e.target.value; salvaUi(); const pos = e.target.selectionStart; ridisegna(); const q = $('#mv-q'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (_) {} } });
    app.addEventListener('change', e => { const el = e.target;
      if (el.id === 'mv-loc' || el.id === 'mv-pref') { ui[el.id === 'mv-loc' ? 'loc' : 'pref'] = el.value; salvaUi(); ridisegna(); return; }
      if (el.dataset.colk) { const sc = campiScelti().map(c => c[0]); ui.campi = el.checked ? sc.concat(el.dataset.colk) : sc.filter(x => x !== el.dataset.colk); salvaUi(); ridisegna(); const d = $('.mv-cols'); if (d) d.open = true; return; }
      if (el.dataset.qc) { const [id, k, fid] = el.dataset.qc.split('|'), v = villa(id), ip = v.inclusiParte = Object.assign({}, v.inclusiParte || {}), p = ip[k] = Object.assign({}, ip[k] || {}); p.fig = Object.assign({}, p.fig || {});
        if (el.checked) p.fig[fid] = 1; else delete p.fig[fid]; segna(v); return; }
      if (el.dataset.mq) { const [id, k, campo, fid] = el.dataset.mq.split('|'), v = villa(id); if (!v) return; const ip = v.inclusiParte = Object.assign({}, v.inclusiParte || {}), p = ip[k] = JSON.parse(JSON.stringify(ip[k] || {}));
        let val = leggiNum(el.value); if ((campo === 'gg' || campo === 'figGg') && !(val >= 1 && val < 7)) val = null;
        if (fid) { p[campo] = p[campo] || {}; if (val == null) delete p[campo][fid]; else p[campo][fid] = val; } else if (val == null) delete p[campo]; else p[campo] = val;
        segna(v); return; }
      if (el.dataset.f) { const [id, k] = el.dataset.f.split('|'), v = villa(id); if (!v) return; const val = k === 'location' ? el.value.trim().toUpperCase() : el.value;
        if (String(v[k] == null ? '' : v[k]) === val) return; v[k] = val; segna(v); }
    });
  }

  store.ready.then(() => {
    const p = store.profile || {};
    if (store.mode === 'online' && !p.admin) { $('#app').innerHTML = `<div class="login"><div class="login-card"><p class="login-msg">Questa pagina è solo per gli amministratori.</p><a class="btn primary" href="index.html">Torna all'app</a></div></div>`; return; }
    disegna(); eventi();
    // dati cambiati altrove (un'altra persona o l'app aperta in un'altra scheda): si ridisegna se non sto scrivendo
    store.subscribe(src => { if (src === 'local') return; const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.id !== 'mv-q') return; ridisegna(); });
  });
})();
