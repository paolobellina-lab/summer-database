/* Summer Database 2027 — interfaccia. Dipende da core.js (window.SDB) e store.js (window.SDBStore). */
window.SDBStore.ready.then(function () {
  const S = window.SDB, store = window.SDBStore;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  /* Finestra di conferma con l'aspetto dell'app (al posto di confirm() del browser), centrata nella pagina.
     window.SDBConferma(testo, { titolo, ok, danger }) → Promise<boolean> */
  window.SDBConferma = (testo, opt) => new Promise(res => {
    opt = opt || {}; const e = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let d = document.getElementById('dlg-conf'); if (!d) { d = document.createElement('dialog'); d.id = 'dlg-conf'; d.className = 'dlg-conf'; document.body.appendChild(d); }
    d.innerHTML = `<form class="dlg" method="dialog"><h3>${e(opt.titolo || 'Conferma')}</h3><p class="conf-txt">${e(testo)}</p>
      <div class="foot"><button type="button" class="btn" value="no" data-c="0">${e(opt.annulla || 'Annulla')}</button><button type="button" class="btn ${opt.danger ? 'danger-fill' : 'primary'}" data-c="1">${e(opt.ok || 'Conferma')}</button></div></form>`;
    let fatto = false; const fine = v => { if (fatto) return; fatto = true; try { d.close(); } catch (_) { d.removeAttribute('open'); } res(v); };
    d.querySelectorAll('[data-c]').forEach(b => b.onclick = () => fine(b.dataset.c === '1'));
    d.oncancel = ev => { ev.preventDefault(); fine(false); };
    d.onclick = ev => { if (ev.target === d) fine(false); };
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    setTimeout(() => { const b = d.querySelector('[data-c="1"]'); if (b) b.focus(); }, 30);
  });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* Stati delle prenotazioni: quelli di base (chiavi fisse, lette anche dalle altre app) più quelli
     aggiunti in Impostazioni → Aspetto predefiniti. Nome, colore e "blocca il calendario" modificabili. */
  function stati(cfgIn) {
    const cfg = Array.isArray(cfgIn) ? cfgIn : (data().settings && Array.isArray(data().settings.stati)) ? data().settings.stati : [];
    const base = S.STATI.map(s => Object.assign({ color: S.STATUS_COLOR[s.key] }, s, cfg.find(c => c.key === s.key) || {}, { base: true }));
    return base.concat(cfg.filter(c => c && c.key && !S.STATI.some(s => s.key === c.key)).map(c => Object.assign({ blocks: true, color: '#6b7470' }, c, { base: false })));
  }
  const statoOf = k => stati().find(s => s.key === k);
  const statoLabel = k => k === '_nd' ? 'Non disponibile' : (statoOf(k) || { label: k }).label;
  const blocks = k => (statoOf(k) || { blocks: true }).blocks;
  // stati con data di scadenza (spunta "Con scadenza" in Impostazioni; mai impostata = quelli con "opzione" nel nome)
  const conScadSt = x => x ? (x.scadenza !== undefined ? !!x.scadenza : x.key === 'opzione' || /opzion/i.test(x.label || '')) : false;
  const conScad = k => conScadSt(statoOf(k));
  // opzioni in corso con la loro scadenza, dalla più vicina (anche quelle senza data, in fondo)
  const opzioniLista = () => opzioniInCorso().map(b => ({ id: b.id, villa: (villaById(b.villaId) || { name: b.villaId }).name, cliente: b.cliente || '', from: b.from, to: b.to, stato: statoLabel(b.status), scad: b.scadenzaOpzione || null }));
  const opzioniInCorso = () => data().bookings.filter(b => conScad(b.status) && b.to >= S.iso(new Date())).sort((a, z) => String(a.scadenzaOpzione || '9999').localeCompare(String(z.scadenzaOpzione || '9999')) || String(a.from).localeCompare(String(z.from)));
  const statoColor = k => (statoOf(k) || statoOf('occupato')).color;
  // colore "di stato": nessun colore salvato, oppure ancora quello originale dello stato → segue il predefinito
  const isDefaultColor = b => !b.color || String(b.color).toLowerCase() === String(S.STATUS_COLOR[b.status] || '').toLowerCase();
  const ND_COLOR = '#8a8f94';
  const bookingColor = b => b._nd ? ND_COLOR : isDefaultColor(b) ? statoColor(b.status) : b.color;
  // periodi ND del listino trasformati in "prenotazioni simulate" grigie (non salvate, calcolate dal listino)
  /* Periodo pagato al proprietario (bookings.pagatoDal / pagatoAl, solo se diverso da quello del cliente):
     notti pagate ma senza nessun affitto della villa (stati che non sono "richiesta"), raggruppate in intervalli. */
  // "Vuoto per pieno" (stato vuoto): la villa è pagata al proprietario per le date della prenotazione, senza cliente
  const pagatoDi = b => b && b.pagatoDal && b.pagatoAl ? { dal: b.pagatoDal, al: b.pagatoAl } : b && b.status === 'vuoto' && b.from && b.to ? { dal: b.from, al: b.to } : null;
  const nonAffitto = o => o.status === 'richiesta' || o.status === 'vuoto';
  function pagatiLiberi(b, bookings) {
    const pg = pagatoDi(b);
    if (!pg || pg.al <= pg.dal) return [];
    const altri = (bookings || data().bookings).filter(o => o.id !== b.id && o.villaId === b.villaId && !nonAffitto(o)).concat(nonAffitto(b) ? [] : [b]);
    const out = []; let cur = null;
    for (let d = pg.dal; d < pg.al; d = S.addDays(d, 1)) {
      const libera = !altri.some(o => o.from <= d && d < o.to);
      if (libera) { if (cur && cur.to === d) cur.to = S.addDays(d, 1); else { cur = { from: d, to: S.addDays(d, 1) }; out.push(cur); } }
    }
    return out;
  }
  const nottiDi = l => l.reduce((t, r) => t + S.diffDays(r.from, r.to), 0);
  /* Acquisto unico dal proprietario: una prenotazione inserita sui giorni pagati e liberi di un'altra ha bookings.acquistoDi = id
     di quella principale (stessa villa). Il gruppo = principale + collegate; l'acquisto conta una volta sola (quello della principale). */
  const radiceAcq = b => { const r = b && b.acquistoDi ? data().bookings.find(x => x.id === b.acquistoDi && x.villaId === b.villaId) : null; return r || b; };
  const gruppoAcq = b => { if (!b) return null; const r = radiceAcq(b);
    const m = data().bookings.filter(x => x.id === r.id || (x.acquistoDi === r.id && x.villaId === r.villaId)).sort((x, y) => String(x.from).localeCompare(String(y.from)));
    return m.length > 1 ? { root: r, membri: m } : null; };
  function ndSpans(v, tariff) {
    const per = S.periodsFor(settings(), v, tariff); const out = [];
    per.forEach((p, i) => {
      if (S.priceAt(v, tariff, i, 'netto') !== 'ND') return;
      const last = out[out.length - 1];
      if (last && last.to >= p.from) last.to = p.to > last.to ? p.to : last.to; else out.push({ from: p.from, to: p.to });
    });
    return out;
  }
  // prezzo di listino per le date scelte: periodo identico in una tariffa, oppure somma di settimane intere
  function listinoFor(v, from, to) {
    if (!v || !from || !to) return null;
    const st = settings(); const order = [ui.tariff].concat(S.TARIFFE.map(t => t.key).filter(k => k !== ui.tariff));
    for (const t of order) {
      const pt = S.periodsFor(st, v, t); const i = pt.findIndex(p => p.from === from && p.to === to);
      if (i >= 0) { const s = S.priceAt(v, t, i, 'listino'), n = S.priceAt(v, t, i, 'netto'); if (typeof s === 'number') return { sale: s, net: typeof n === 'number' ? n : null, label: S.TARIFFE.find(x => x.key === t).label + ' · ' + pt[i].label }; }
    }
    // (v298) date su settimane intere di 14 notti o più: acquisti delle settimane + formula della tariffa delle notti (non la somma delle vendite)
    { const nn = S.diffDays(from, to), tar = S.tarDaNotti(nn), pt = v.pricing && v.pricing[tar];
      if (nn >= 14 && pt) { const aq = S.acqSett(st, v, from, to, S.TARIFFE.map(x => x.key)[S.TARIFFE.findIndex(x => x.key === tar) + 1]); if (typeof aq === 'number') { const sp = S.salePrice(aq, S.parDi(pt, tar), 0, null); if (typeof sp === 'number') return { sale: sp, net: aq, label: 'Acquisto delle settimane + ricarichi ' + S.TARIFFE.find(x => x.key === tar).label.toLowerCase() }; } } }
    const wk = S.periodsFor(st, v, 'settimanale'); let d = from, sale = 0, net = 0, k = 0;
    while (d < to) {
      const i = wk.findIndex(p => p.from === d); if (i < 0) return null;
      const s = S.priceAt(v, 'settimanale', i, 'listino'), n = S.priceAt(v, 'settimanale', i, 'netto');
      if (typeof s !== 'number') return null; sale += s; net += typeof n === 'number' ? n : 0; d = wk[i].to; k++;
    }
    return d === to && k ? { sale, net: net || null, label: k + (k === 1 ? ' settimana' : ' settimane') + ' di listino' } : null;
  }
  // stima per date non allineate: somma delle settimane di listino in cui cadono almeno 4 notti del soggiorno
  function listinoApprox(v, from, to) {
    const ex = listinoFor(v, from, to); if (ex) return ex;
    const wk = S.periodsFor(settings(), v, 'settimanale'); let sale = 0, k = 0;
    wk.forEach((p, i) => {
      const a = p.from > from ? p.from : from, b = p.to < to ? p.to : to;
      if (S.diffDays(a, b) >= 4) { const s = S.priceAt(v, 'settimanale', i, ui.mode); if (typeof s === 'number') { sale += s; k++; } }
    });
    return k ? { approx: true, sale, net: sale } : null;
  }
  const EXTRAS = [['pulizia', 'Pulizia finale'], ['cuoco', 'Cuoco'], ['transfer', 'Transfer']];
  /* Servizi: i 3 di base (campi pulizia/cuoco/transfer della prenotazione) più quelli aggiunti in
     Impostazioni → Servizi e inclusioni (settings.servizi), salvati nella prenotazione in "servizi: [chiave]".
     I 3 di base si possono rinominare o togliere: settings.serviziBase = { chiave: { label, off } } (il campo nella prenotazione resta).
     tutti = anche quelli tolti (per le prenotazioni che li avevano già). */
  const servizi = (cfgIn, baseIn, tutti) => { const bc = baseIn || (data().settings || {}).serviziBase || {};
    return EXTRAS.map(([k, l]) => ({ key: k, label: String((bc[k] || {}).label || '').trim() || l, base: true, off: !!(bc[k] || {}).off })).filter(x => tutti || !x.off).concat((Array.isArray(cfgIn) ? cfgIn : ((data().settings || {}).servizi || [])).filter(x => x && x.key).map(x => ({ key: x.key, label: x.label, base: false, off: !!x.off })).filter(x => tutti || !x.off)); };
  /* Categorie delle note spese: i servizi (automatiche, legate a quanto offerto nella prenotazione: scontrino.servizio = chiave),
     le altre modificabili in Impostazioni → Servizi e inclusioni (settings.categorieSpese) e le fisse con regole proprie. */
  const CAT_LIBERE_DEF = ['Pulizie', 'Manutenzione', 'Lavanderia', 'Spesa e forniture', 'Utenze', 'Giardino e piscina', 'Benvenuto ospiti', 'Commissioni e tasse', 'Altro'];
  const CAT_FISSE = ['Affitto proprietario', 'Commissione agenzia', 'Danni villa', 'Restituzione deposito sicurezza', 'Addebito cliente', 'Addebito proprietario'];
  const catLibere = st => { const l = (st || data().settings || {}).categorieSpese; return Array.isArray(l) ? l.slice() : CAT_LIBERE_DEF.slice(); };
  const catAgg = st => { const l = (st || data().settings || {}).categorieAggiuntive; return Array.isArray(l) ? l.slice() : []; };
  const catProp = st => { const l = (st || data().settings || {}).categorieProprietario; return Array.isArray(l) ? l.slice() : []; };
  const catSpese = () => ({ servizi: servizi(null, null, true).map(x => ({ key: x.key, label: x.label, off: x.off })), libere: catLibere(), fisse: CAT_FISSE.slice(), agg: catAgg(), prop: catProp() });
  const hasSrv = (b, x) => x.base ? !!b[x.key] : (Array.isArray(b.servizi) && b.servizi.includes(x.key));
  const srvLabels = b => servizi(null, null, true).filter(x => hasSrv(b, x)).map(x => x.label);
  /* Dettaglio dei servizi nella prenotazione: serviziDett[chiave] = { incluso, acquisto, vendita, note }.
     "incluso" = compreso nel prezzo di vendita dell'affitto; altrimenti ha prezzi propri, sommati al totale. */
  // carico: 'esmeralda' (incluso, il costo è nostro), 'parte' (si somma alla vendita), 'proprietario' (incluso, nessun costo per noi); incluso = carico !== 'parte'
  const srvDet = (b, k) => { const d = Object.assign({ incluso: true, acquisto: null, vendita: null, note: '' }, (b.serviziDett || {})[k] || {}); d.carico = S.caricoDi(d); d.incluso = d.carico !== 'parte'; return d; };
  // vendita = solo i servizi a parte; acquisto previsto = servizi a parte + a carico di Esmeralda (li paghiamo noi)
  const srvTot = b => { let v = 0, a = 0; servizi(null, null, true).forEach(x => { if (!hasSrv(b, x)) return; const d = srvDet(b, x.key);
    if (d.carico === 'parte' && typeof d.vendita === 'number') v += d.vendita; if (d.carico !== 'proprietario' && typeof d.acquisto === 'number') a += d.acquisto; }); return { vendita: v, acquisto: a }; };
  /* Spese servizi del listino (pricing[tariffa].spese) automatiche: somma dei prezzi di VENDITA dei servizi a carico di Esmeralda
     per quella villa (Impostazioni → carico; "Servizi compresi nel prezzo" della villa = a carico del proprietario, esclusi),
     prezzo della scheda villa o di Impostazioni, × settimane della tariffa (1, 2, 4, 8) se il servizio è settimanale.
     Attive solo se in Impostazioni almeno un servizio è a carico di Esmeralda; altrimenti resta il valore scritto a mano. */
  // voci delle note spese con un prezzo di vendita in Impostazioni (chiave 'voce:<nome>'): come i servizi, ma non nella prenotazione né nei testi dell'offerta
  const vociPrezzo = st => catLibere(st).map(c => ({ key: S.voceKey(c), label: c, voce: true })).filter(x => typeof (((st || {}).prezziServizi || {})[x.key] || {}).vendita === 'number');
  // spese servizi del listino = servizi e voci Predefiniti a carico del cliente (il prezzo entra nel listino); Esmeralda = omaggio, non entra
  const inListino = (st, v, k, t) => S.predefSet(st, k, t) && S.quotaTarDi(st, k, t) === 'totale' && S.caricoDef(st, v, k, t) === 'parte';
  const speseAutoOn = () => { const st = settings(); return servizi(st.servizi).concat(vociPrezzo(st)).some(x => S.TARIFFE.some(t => inListino(st, null, x.key, t.key))); };
  const speseAuto = (v, t) => { const st = settings(), n = (S.TAR_SETT[t] || 1) * 7, det = []; let tot = 0;
    servizi(st.servizi).concat(vociPrezzo(st)).forEach(x => { if (!inListino(st, v, x.key, t)) return; const pv = (v.prezziServizi || {})[x.key], d = (st.prezziServizi || {})[x.key] || {};
      // prezzo della scheda villa così com'è; altrimenti quello di Impostazioni adattato alla villa (località, gruppi o fasce su capienza e camere)
      const pz = S.srvPrezzoV(st, x.key, typeof pv === 'number' ? pv : typeof d.vendita === 'number' ? d.vendita : null, n, { villa: v }); if (typeof pz !== 'number') { det.push([x.label, null]); return; } tot += pz; det.push([x.label, pz]); });
    return { tot, det }; };
  const applicaSpese = v => { if (!speseAutoOn() || !v || !v.pricing) return false; let ch = false;
    S.TARIFFE.forEach(t => { const p = v.pricing[t.key]; if (!p) return; const s0 = speseAuto(v, t.key).tot; if (p.spese !== s0) { p.spese = s0; ch = true; } }); return ch; };
  const riallineaSpese = () => { if (!isFull() || !speseAutoOn()) return 0; let n = 0;
    data().villas.forEach(v0 => { if (!v0.pricing) return; const v = JSON.parse(JSON.stringify(v0)); if (applicaSpese(v)) { store.upsertVilla(v); n++; } }); return n; };
  let tSpese = null; const programmaSpese = () => { clearTimeout(tSpese); tSpese = setTimeout(() => { try { const n = riallineaSpese(); if (n) toast(`Spese servizi aggiornate in ${n} ${n === 1 ? 'villa' : 'ville'}`); } catch (e) { console.warn(e); } }, 1500); };
  const isMobile = () => window.matchMedia('(max-width: 760px)').matches;

  /* ---------- preferenze di vista (solo su questo dispositivo) ---------- */
  const UIKEY = 'summer-db-2027-ui';
  let ui = { tariff: 'settimanale', mode: 'listino', q: '', loc: '', da: '', a: '', guests: '', beds: '', dal: '', al: '', zoom: isMobile() ? 16 : 22, open: false };
  try { Object.assign(ui, JSON.parse(localStorage.getItem(UIKEY) || '{}')); } catch (_) {}
  function saveUI() { try { localStorage.setItem(UIKEY, JSON.stringify(ui)); } catch (_) {} }
  // tema: chiaro (panna) di base; "auto" segue il telefono/computer
  if (!ui.theme) ui.theme = 'light';
  const applyTheme = () => {
    const r = document.documentElement;
    if (ui.theme === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', ui.theme);
    const dark = ui.theme === 'dark' || (ui.theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#07131c' : '#f5eee0');
    const cs = document.querySelector('meta[name="color-scheme"]'); if (cs) cs.setAttribute('content', ui.theme === 'dark' ? 'only dark' : ui.theme === 'auto' ? 'light dark' : 'only light');
  };
  applyTheme();

  const data = () => store.get();
  const settings = () => data().settings;
  const villaById = id => data().villas.find(v => v.id === id);
  // ville in ordine alfabetico (calendario, menu, elenchi)
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'it', { numeric: true, sensitivity: 'base' });
  const sortedVillas = () => data().villas.slice().sort(byName);
  const num = v => { const n = parseInt(String(v == null ? '' : v), 10); return isFinite(n) ? n : null; };

  /* ---------- toast ---------- */
  let toastT;
  function toast(msg) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200);
  }

  /* ---------- shell ---------- */
  const app = $('#app');
  app.innerHTML = `
    <header class="topbar">
      <div class="brand"><b id="brand-name"></b><span>Ville · Disponibilità & listini</span></div>
      <nav class="nav" aria-label="Sezioni">
        <a href="#disponibilita" data-r="disponibilita"><span class="l-full">Disponibilità</span><span class="l-short">Calendario</span></a>
        <a href="#ville" data-r="ville">Ville</a>
        <a href="#vendita" data-r="vendita">Vendita</a>
        <a href="#offerte" data-r="offerte">Offerte</a>
        <a href="#prenotazioni" data-r="prenotazioni"><span class="l-full">Prenotazioni</span><span class="l-short">Prenot.</span></a>
        <a href="#borsellini" data-r="borsellini"><span class="l-full">Borsellini</span><span class="l-short">Borsell.</span></a>
        <a href="#appunti" data-r="appunti">Appunti</a>
        <a href="#impostazioni" data-r="impostazioni"><span class="l-full">Impostazioni</span><span class="l-short">Impost.</span></a>
      </nav>
      <button class="btn small primary" id="install" hidden>Installa app</button>
      <div class="sync" id="sync"><i></i><span></span></div>
    </header>
    <main id="main"></main>
    <dialog id="dlg"></dialog>`;
  const main = $('#main');
  // scontrini dell'app Scontrini: sola lettura, un unico ascolto in tempo reale
  /* Profilo dell'account collegato (store.profile, deciso all'accesso):
     full = vede e modifica tutto; altrimenti acquisto (prezzi di acquisto), modifica (prenotazioni),
     dettaglio (false = prenotazioni solo come ND), pagine visibili, ville condivise. */
  const PAGES = [['disponibilita', 'Disponibilità'], ['ville', 'Ville'], ['vendita', 'Vendita'], ['offerte', 'Offerte'], ['prenotazioni', 'Prenotazioni'], ['borsellini', 'Borsellini'], ['appunti', 'Appunti'], ['impostazioni', 'Impostazioni']];
  const ME = () => store.profile || { full: true, acquisto: true, modifica: true, dettaglio: true, pagine: null, ville: [] };
  const isFull = () => !!ME().full;
  const canAcq = () => isFull() || !!ME().acquisto;
  const canEdit = () => isFull() || (!!ME().modifica && !!ME().dettaglio);
  const canDetail = () => isFull() || !!ME().dettaglio;
  const isAdmin = () => store.mode !== 'online' || !!ME().admin;
  const allowedPages = () => (isFull() ? PAGES.map(p => p[0]) : PAGES.map(p => p[0]).filter(k => (ME().pagine || []).map(x => x === 'spese' ? 'prenotazioni' : x).includes(k))).filter(k => k !== 'borsellini' || isAdmin());
  const canSee = p => p === 'borsellini' ? !!window.SDBBorsellini && isAdmin() && (store.mode !== 'online' || allowedPages().includes('prenotazioni')) : (store.mode !== 'online' || allowedPages().includes(p));

  /* ---------- Backup ----------
     File JSON con ville (listini completi), prenotazioni, impostazioni, appunti, profili e account.
     Con accesso completo comprende anche le note spese dell'app Scontrini, senza foto, solo come archivio:
     l'importazione non le rimette mai (vincolo 1 di CLAUDE.md).
     Backup automatico: attivabile per dispositivo; quando l'app si apre, se oggi non è ancora stato fatto,
     scarica il file nella cartella Download (un sito può solo aggiungere file lì, non cancellarli). */
  const oggiLocale = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  async function buildBackup() {
    const out = Object.assign({ exportedAt: new Date().toISOString(), app: 'Summer Database' }, JSON.parse(JSON.stringify(data())));
    if (store.mode === 'online' && isFull() && store.listScontriniArchivio) {
      try { out.scontrini = await store.listScontriniArchivio(); out.notaScontrini = 'Note spese dell\'app Scontrini, senza foto: solo archivio, non vengono importate.'; } catch (_) {}
    }
    return JSON.stringify(out, null, 1);
  }
  function downloadText(name, txt) {
    const blob = new Blob([txt], { type: 'application/json' }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const AUTOKEY = 'summer-db-backup-auto', LASTKEY = 'summer-db-backup-ultimo';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  async function autoBackup(force) {
    if (store.mode !== 'online' || !isFull()) return false;
    if (!force && (lsGet(AUTOKEY) !== 'si' || lsGet(LASTKEY) === oggiLocale())) return false;
    const txt = await buildBackup();
    downloadText('summer-database-backup-' + oggiLocale() + '.json', txt);
    lsSet(LASTKEY, oggiLocale());
    return true;
  }
  const spese = { list: [], ready: false, error: null };
  let spesePage = null; const speseHooks = new Set();
  const speseChanged = () => { if (spesePage) spesePage.render(); speseHooks.forEach(f => { try { f(); } catch (_) {} }); };
  let speseUnsub = null;
  const startSpese = () => {
    if (speseUnsub || !(store.mode === 'online' && store.listenScontrini && window.SDBSpese) || !canSee('prenotazioni')) return;
    speseUnsub = store.listenScontrini(l => { spese.list = isFull() ? l : l.filter(x => data().villas.some(v => v.id === x.villaId)); spese.ready = true; spese.error = null; speseChanged(); }, err => { spese.error = err; speseChanged(); });
  };
  const stopSpese = () => { if (speseUnsub) { try { speseUnsub(); } catch (_) {} speseUnsub = null; spese.list = []; spese.ready = false; } };
  startSpese();
  // copertine delle ville (villas_thumb): una sola lettura in tempo reale, solo online
  const thumbs = { map: {}, ready: false, error: null };
  let villasRedraw = null;
  if (store.mode === 'online' && store.listenThumbs) {
    store.listenThumbs(m => { thumbs.map = m; thumbs.ready = true; thumbs.error = null; if (villasRedraw) villasRedraw(); }, err => { thumbs.error = err; });
  }
  // elenchi dei preferiti (meta/preferiti, condivisi)
  const favLists = () => (data().preferiti || []);
  const isFav = id => favLists().some(l => (l.ville || []).includes(id));
  const HEART = on => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.6-9.2C.9 7.9 3 4.5 6.6 4.5c2.1 0 3.7 1.2 4.4 2.6h2c.7-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.4 4.2 6.8-2.1 4.6-9.6 9.2-9.6 9.2z" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  /* condivisione di una villa con i profili utente (solo amministratori): meta/profili.profili[id].ville */
  function openShare(villaId, after) {
    const dlg = $('#dlg'); const v = villaById(villaId);
    const draw = () => {
      const pm = data().profili || {};
      const ids = Object.keys(pm).filter(k => !pm[k].completo).sort((a, b) => String(pm[a].nome).localeCompare(String(pm[b].nome), 'it'));
      const full = Object.keys(pm).filter(k => pm[k].completo);
      dlg.innerHTML = `<form class="dlg" id="share-form" autocomplete="off">
        <h3>Condivisa con</h3><p class="note">Scegli quali profili utente vedono <b>${esc(v ? v.name : '')}</b>. Gli amministratori${full.length ? ' e i profili con accesso completo (' + full.map(k => esc(pm[k].nome)).join(', ') + ')' : ''} la vedono sempre.</p>
        <div class="fav-list">${ids.length ? ids.map(k => `<label class="flag"><input type="checkbox" data-share="${esc(k)}" ${(pm[k].ville || []).includes(villaId) ? 'checked' : ''}><span><b>${esc(pm[k].nome || 'Profilo')}</b><small>${(pm[k].ville || []).filter(x => villaById(x)).length} ville condivise</small></span></label>`).join('') : '<p class="note">Nessun profilo limitato: creali in Impostazioni → Account e accessi.</p>'}</div>
        <div class="foot"><button type="button" class="btn primary" id="share-ok">Fatto</button></div></form>`;
      $$('#share-form [data-share]').forEach(cb => cb.addEventListener('change', () => {
        const pm2 = JSON.parse(JSON.stringify(data().profili || {})); const pr = pm2[cb.dataset.share]; if (!pr) return;
        pr.ville = (pr.ville || []).filter(x => x !== villaId); if (cb.checked) pr.ville.push(villaId);
        Promise.resolve(store.setProfili(pm2)).then(() => draw(), err => { cb.checked = !cb.checked; toast(err && err.code === 'permission-denied' ? 'Solo un amministratore può cambiare la condivisione' : 'Salvataggio non riuscito'); });
      }));
      $('#share-ok').onclick = () => dlg.close();
    };
    draw();
    dlg.onclose = () => { dlg.onclose = null; if (after) after(); };
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
  }
  function openFav(villaId, after) {
    const dlg = $('#dlg'); const v = villaById(villaId);
    const draw = () => {
      const lists = favLists();
      dlg.innerHTML = `<form class="dlg" id="fav-form" autocomplete="off">
        <h3>Preferiti</h3><p class="note">Scegli in quali elenchi mettere <b>${esc(v ? v.name : '')}</b>. Gli elenchi sono condivisi con il tuo collega.</p>
        <div class="fav-list">${lists.length ? lists.map(l => `<label class="flag"><input type="checkbox" data-l="${esc(l.id)}" ${(l.ville || []).includes(villaId) ? 'checked' : ''}><span><b>${esc(l.nome)}</b><small>${(l.ville || []).length} ville</small></span></label>`).join('') : '<p class="note">Non hai ancora elenchi: creane uno qui sotto.</p>'}</div>
        <div class="fav-new"><input id="fav-name" placeholder="Nuovo elenco, es. Clienti agosto"><button type="submit" class="btn">Crea e aggiungi</button></div>
        <div class="foot"><button type="button" class="btn primary" id="fav-ok">Fatto</button></div></form>`;
      $$('#fav-form [data-l]').forEach(cb => cb.addEventListener('change', () => {
        const ls = JSON.parse(JSON.stringify(favLists())); const l = ls.find(x => x.id === cb.dataset.l); if (!l) return;
        l.ville = (l.ville || []).filter(x => x !== villaId); if (cb.checked) l.ville.push(villaId);
        store.setPreferiti(ls); draw();
      }));
      $('#fav-form').addEventListener('submit', e => {
        e.preventDefault(); const nome = $('#fav-name').value.trim(); if (!nome) { $('#fav-name').focus(); return; }
        store.setPreferiti(favLists().concat([{ id: S.uid('l'), nome, ville: [villaId] }])); draw();
      });
      $('#fav-ok').onclick = () => dlg.close();
    };
    draw();
    dlg.onclose = () => { dlg.onclose = null; if (after) after(); };
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
  }
  // compressione foto (stesso metodo dell'app Scontrini): JPEG ridimensionato sotto il limite di un documento
  async function compressImage(file, lato, maxLen) {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('immagine non leggibile')); i.src = URL.createObjectURL(file); });
    let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, lato / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
    let q = 0.78, url = c.toDataURL('image/jpeg', q);
    while (url.length > maxLen && q > 0.35) { q -= 0.08; url = c.toDataURL('image/jpeg', q); }
    let cc = c;
    while (url.length > maxLen && cc.width > 300) { const c2 = document.createElement('canvas'); c2.width = Math.round(cc.width * 0.75); c2.height = Math.round(cc.height * 0.75); c2.getContext('2d').drawImage(cc, 0, 0, c2.width, c2.height); cc = c2; url = cc.toDataURL('image/jpeg', 0.6); }
    return url;
  }
  /* Dati della scheda prenotazione per l'esportazione Word della pagina Spese.
     I prezzi di acquisto compaiono solo per chi li può vedere. */
  function schedaPren(bookingId) {
    const b = data().bookings.find(x => x.id === bookingId); if (!b) return null;
    const v = villaById(b.villaId) || { name: b.villaId };
    const notti = S.diffDays(b.from, b.to);
    const acq = canAcq();
    const assegn = (data().assegnazioni || []).filter(a => (a.prenotazioni || []).includes(b.id) || (a.ville || []).includes(b.villaId)).map(a => a.nome || a.email);
    const righe = [
      ['Villa', v.name], ['Località', v.location || ''], ['Cliente', b.cliente || ''],
      ...(b.telefono ? [['Telefono', b.telefono]] : []), ...(b.email ? [['Email', b.email]] : []),
      ...(b.leader && (b.leader.nome || b.leader.tel) ? [['Party leader', [b.leader.nome, b.leader.tel].filter(Boolean).join(' · ')]] : []),
      ...((b.persone || []).length ? [['Persone del gruppo', b.persone.map(x => [x.nome, x.tel].filter(Boolean).join(' · ')).join('\n')]] : []),
      ['Check-in', S.dmy(b.from) + (b.earlyIn ? ' · early check-in' : '')], ['Check-out', S.dmy(b.to) + (b.lateOut ? ' · late check-out' : '')],
      ['Notti', String(notti)], ['Stato', statoLabel(b.status) + (conScad(b.status) ? (b.scadenzaOpzione ? ' · scade il ' + S.dmy(b.scadenzaOpzione) : ' · scadenza non indicata') : '')],
      ['Prezzo di vendita concordato', typeof b.prezzoVendita === 'number' ? S.money(b.prezzoVendita) : '—']
    ];
    if (acq) righe.push(['Prezzo di acquisto concordato', typeof b.prezzoAcquisto === 'number' ? S.money(b.prezzoAcquisto) : '—']);
    if (typeof b.deposito === 'number') righe.push(['Deposito di sicurezza', S.money(b.deposito)]);
    if (pagatoDi(b)) { const lib = pagatiLiberi(b), pg = pagatoDi(b);
      righe.push(['Pagata al proprietario', `${S.dmy(pg.dal)} → ${S.dmy(pg.al)} · ${S.diffDays(pg.dal, pg.al)} notti`]);
      righe.push(['Notti pagate libere', lib.length ? `${nottiDi(lib)}: ${lib.map(r => S.dm(r.from) + ' → ' + S.dm(r.to)).join(', ')}` : 'nessuna']); }
    if (assegn.length) righe.push(['Assegnata a (app Scontrini)', assegn.join(', ')]);
    if (b.note) righe.push(['Note', b.note]);
    const srvRighe = servizi(null, null, true).filter(x => hasSrv(b, x)).map(x => { const d = srvDet(b, x.key); return [x.label, S.CARICO_LABEL[d.carico]].concat(acq ? [d.carico === 'proprietario' || typeof d.acquisto !== 'number' ? '' : S.money(d.acquisto)] : [], [d.carico !== 'parte' || typeof d.vendita !== 'number' ? '' : S.money(d.vendita), d.note || '']); });
    const sv = srvTot(b);
    const totVendita = (typeof b.prezzoVendita === 'number' ? b.prezzoVendita : 0) + sv.vendita;
    const totAcquisto = acq ? (typeof b.prezzoAcquisto === 'number' ? b.prezzoAcquisto : 0) + sv.acquisto : null;
    // come è stato presentato al cliente ogni servizio a parte: 'totale' (prezzo unico con l'affitto) o 'separato' (prezzo a parte)
    const srvInfo = servizi(null, null, true).filter(x => hasSrv(b, x)).map(x => { const d = srvDet(b, x.key); return { k: x.key, label: x.label, carico: d.carico, vendita: typeof d.vendita === 'number' ? d.vendita : null, quota: d.quota === 'totale' ? 'totale' : 'separato', ore: d.orePreviste || '' }; });
    return { srvInfo, affitto: typeof b.prezzoVendita === 'number' ? b.prezzoVendita : null, id: b.id, villaId: b.villaId, villa: v.name, cliente: b.cliente || 'Senza nome', from: b.from, to: b.to, righe, servizi: srvRighe, acq, totVendita, totAcquisto, haPrezzo: typeof b.prezzoVendita === 'number', deposito: typeof b.deposito === 'number' ? b.deposito : null };
  }
  // pagina Prenotazioni: riepilogo di una prenotazione, oppure l'elenco filtrato per villa
  // account abilitati all'app Scontrini (meta/accessi) con le loro assegnazioni (meta/assegnazioni): elenco unico, senza doppio inserimento
  const accScontrini = () => { const as = data().assegnazioni || [];
    return (((data().accessi || {}).utenti) || []).filter(u => (u.app || []).includes('scontrini')).map(u => { const e = String(u.email || '').toLowerCase(); const a = as.find(x => x.email === e) || {};
      return { email: e, nome: u.nome || a.nome || '', ville: a.ville || [], prenotazioni: a.prenotazioni || [] }; }); };
  const goSpese = (opts) => { if (opts.spPren) { location.hash = 'prenotazioni-' + encodeURIComponent(opts.spPren); return; } Object.assign(ui, { prVilla: opts.spVilla || '', prQ: '', prStato: '' }); saveUI(); location.hash = 'prenotazioni'; };
  // vendita (affitto + servizi a parte) e acquisto previsto (solo per chi vede i prezzi di acquisto) di una prenotazione
  // acquisto unico ripartito a mano: root.ripartizione = { idCollegata: euro }; la principale tiene il resto (totale − collegate)
  // senza ripartizione scritta (o incompleta) si divide in proporzione alle notti; la principale tiene sempre il resto
  const ripNotti = (g, tot) => { const nt = g.membri.reduce((t, m) => t + S.diffDays(m.from, m.to), 0) || 1, out = {};
    g.membri.forEach(m => { if (m.id !== g.root.id) out[m.id] = Math.round(tot * S.diffDays(m.from, m.to) / nt * 100) / 100; }); return out; };
  const ripDi = (g, rip, tot) => { const altri = g.membri.filter(m => m.id !== g.root.id);
    const man = !!(rip && typeof rip === 'object' && altri.every(m => typeof rip[m.id] === 'number')); const r = man ? rip : ripNotti(g, tot);
    const q = {}; altri.forEach(m => { q[m.id] = r[m.id]; }); q[g.root.id] = Math.round((tot - altri.reduce((t, m) => t + r[m.id], 0)) * 100) / 100; return { q, manuale: man }; };
  const quotaAcq = b => { const g = gruppoAcq(b); if (!g) return null;
    const tot = typeof g.root.prezzoAcquisto === 'number' ? g.root.prezzoAcquisto : 0;
    return ripDi(g, g.root.ripartizione, tot).q[b.id]; };
  // agenzie (Impostazioni): meta/settings.agenzie = [{ id, nome, perc }] (perc 0,08 = 8%); nella prenotazione agenziaId + agenziaPerc (copiata alla scelta)
  // commissione = perc × vendita (affitto + servizi a parte), sul prezzo finale
  const agenzie = () => (settings().agenzie || []).filter(a => a && a.id);
  const commAgenzia = b => { if (!b || !b.agenziaId) return null; const a = agenzie().find(x => x.id === b.agenziaId);
    const perc = typeof b.agenziaPerc === 'number' ? b.agenziaPerc : a ? Number(a.perc) || 0 : 0; const v = valoriPren(b, true).vendita;
    const vl = data().villas.find(x => x.id === b.villaId), pl = vl && vl.pricing && vl.pricing.settimanale, agL = pl && typeof pl.agenzia === 'number' ? pl.agenzia : S.AGENZIA_DEF;
    const base = typeof v === 'number' ? v : null;
    return { nome: a ? a.nome : 'agenzia non più in elenco', perc, agL, vendita: v, base, importo: base === null ? null : Math.round(base * perc * 100) / 100 }; };
  const valoriPren = (b, intero) => { const sv = srvTot(b); const hv = typeof b.prezzoVendita === 'number', ha = typeof b.prezzoAcquisto === 'number';
    const q = intero || !canAcq() ? null : quotaAcq(b), affA = q != null ? q : ha ? b.prezzoAcquisto : null;
    return { vendita: hv || sv.vendita ? (hv ? b.prezzoVendita : 0) + sv.vendita : null, acquisto: canAcq() && (affA != null || sv.acquisto) ? (affA || 0) + sv.acquisto : null, affAcq: canAcq() ? affA : null, quota: q != null, deposito: typeof b.deposito === 'number' ? b.deposito : null }; };
  // pulsante "Installa app" (Chrome/Edge su Android, Windows, Mac)
  let installEvt = window.__sdbInstall || null;
  const isInstalled = () => { try { return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches || navigator.standalone === true; } catch (_) { return false; } };
  const showInstall = () => { const b = $('#install'); if (b) b.hidden = !installEvt || isInstalled(); };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; showInstall(); });
  window.addEventListener('appinstalled', () => { installEvt = null; showInstall(); toast('App installata'); });
  $('#install').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (_) {} installEvt = null; showInstall(); });
  showInstall();

  function refreshShell(route) {
    $('#brand-name').textContent = settings().seasonName || 'Summer 2027';
    $$('.nav a').forEach(a => { a.classList.toggle('on', a.dataset.r === route || (route === 'villa' && a.dataset.r === 'ville')); a.hidden = !canSee(a.dataset.r) || (a.dataset.r === 'vendita' && hiddenField('realEstate')); });
    const nv = $('.nav'); if (nv) nv.style.setProperty('--n', $$('.nav a').filter(a => !a.hidden).length);
    const sy = $('#sync');
    sy.className = 'sync ' + store.mode;
    sy.querySelector('span').textContent = store.mode === 'online' ? (store.online === false ? 'Offline · si sincronizza appena torna la rete' : 'Online') : (store.canPersist ? 'Salvato su questo dispositivo' : 'Memoria non disponibile');
  }

  // contesto della pagina Prenotazioni (spese.js)
  const ctxPren = () => ({ borsPersone: () => accScontrini().map(a => ({ email: a.email, nome: a.nome || a.email })), ui, saveUI, esc, data, spese, store, $, $$, toast, schedaPren, compressImage, canAcq, canEdit, isFull, S, catSpese, hasSrv: (b, k) => hasSrv(b, servizi(null, null, true).find(x => x.key === k) || { key: k }), srvDet,
    stati, statoLabel, bookingColor, valori: valoriPren, openBooking, gruppoAcq, ripDi, commAgenzia, agenzie, ridisegna: () => route(), pagatiLiberi: b => nottiDi(pagatiLiberi(b)),
    nuovaPren: villaId => { const v = villaById(villaId) || sortedVillas()[0]; if (!v) { toast('Prima inserisci una villa'); return; } openBooking(Object.assign({ villaId: v.id }, julyWeek(v))); }, cover: id => (thumbs.map[id] || {}).thumb || '', onThumbs: f => { villasRedraw = f; },
    contratto: window.SDBContratto && isAdmin() ? (b, onSaved) => window.SDBContratto.apri(b, ctxContr(onSaved)).catch(err => toast(err && err.code === 'permission-denied' ? 'Contratto: pubblica le regole nuove (contratti) nella console Firebase' : 'Contratto: ' + (err.message || err))) : null,
    contrInfo: window.SDBContratto && isAdmin() ? id => Promise.resolve(store.getContratto(id)).then(c => c ? (c.firmatoIl ? 'firmato il ' + S.dmy(c.firmatoIl) : c.inviatoIl ? 'inviato il ' + S.dmy(c.inviatoIl) : 'dati inseriti') : '', () => '') : null });
  /* dipendenze della finestra del contratto (contratto.js) */
  const ctxContr = onSaved => ({ store, esc, toast, S, onSaved, villa: villaById, valori: valoriPren, user: () => store.user || '',
    offerte: () => new Promise(res => { let fatto = false, off = null; const fine = l => { if (fatto) return; fatto = true; res(l || []); setTimeout(() => { if (off) off(); }, 0); }; try { off = store.listenOfferte(fine, () => fine([])); } catch (_) { fine([]); } setTimeout(() => fine([]), 4000); }),
    inclusi: (b, l) => { const inc = S.inclusioniDi ? S.inclusioniDi(settings()) : []; return servizi(null, null, true).filter(x => hasSrv(b, x)).map(x => { const i = inc.find(y => y.servizio === x.key); return (i && (i[l] || i.en || i.it)) || x.label; }); } });
  /* ---------- router ---------- */
  function route() {
    let h = (location.hash || '#disponibilita').slice(1);
    spesePage = null; speseHooks.clear(); villasRedraw = null;
    if (canSee('prenotazioni')) startSpese(); else stopSpese();
    // pagina non permessa a questo account: vado alla prima consentita
    if (h === 'spese' || h.startsWith('spese-')) { location.hash = 'prenotazioni'; return; }
    const pageOf = h.startsWith('villa-') ? (canSee('ville') ? 'ville' : 'disponibilita') : h.startsWith('impostazioni-') ? 'impostazioni' : h.startsWith('prenotazioni-') ? 'prenotazioni' : (PAGES.some(p => p[0] === h) ? h : 'disponibilita');
    if (!canSee(pageOf)) {
      const first = allowedPages()[0];
      if (!first) { refreshShell(''); main.innerHTML = `<div class="page"><div class="wrap"><div class="card"><p class="note">${ME().none ? 'Al tuo account non è ancora stato assegnato un profilo. Chiedi all\'amministratore.' : 'Al tuo profilo non è stata assegnata nessuna pagina. Chiedi all\'amministratore.'}</p></div></div></div>`; return; }
      if (location.hash !== '#' + first) { location.hash = first; return; }
      h = first;
    }
    if (h.startsWith('villa-')) { refreshShell('villa'); return viewVilla(h.slice(6)); }
    if (h.startsWith('impostazioni-')) { refreshShell('impostazioni'); return viewSettings(h.slice(13)); }
    if (h.startsWith('prenotazioni-') && window.SDBSpese) { refreshShell('prenotazioni'); spesePage = window.SDBSpese.mount(main, ctxPren(), decodeURIComponent(h.slice(13))); return; }
    refreshShell(h);
    if (h === 'ville') return viewVillas();
    if (h === 'vendita') return viewVendita();
    if (h === 'prenotazioni' && window.SDBSpese) { spesePage = window.SDBSpese.mount(main, ctxPren(), ''); return; }
    if (h === 'borsellini' && window.SDBBorsellini) { spesePage = window.SDBBorsellini.mount(main, { ui, saveUI, esc, store, toast, data, spese, accScontrini, compressImage }); return; }
    if (h === 'appunti') return viewNotes();
    // promemoria settimanale delle offerte (contatti da classificare, offerte non prese né perse): una volta per apertura dell'app
    if (!promoFatto && canSee('offerte') && window.SDBOfferte && window.SDBOfferte.promemoria) { promoFatto = true; setTimeout(() => window.SDBOfferte.promemoria({ store, toast, ui, saveUI, opzioni: canEdit() ? opzioniLista : null, openBooking: canEdit() ? openBooking : null }), 2500); }
    if (!opzFatto && canEdit()) { opzFatto = true; setTimeout(() => avvisoOpzioni(), 3200); }
    if (h === 'offerte' && window.SDBOfferte) { return window.SDBOfferte.mount(main, { opzioni: canEdit() ? opzioniLista : null, ui, saveUI, esc, data, store, $, $$, toast, S, settings, blocks, hiddenField, favLists, locations, normLoc, coverOf: id => (thumbs.map[id] || {}).fotoId || null, openBooking, canEdit, stati }); }
    if (h === 'impostazioni') return viewSettings();
    return viewAvail();
  }
  var promoFatto = false;
  var opzFatto = false;
  // avviso delle opzioni che scadono entro 2 giorni (o già scadute), all'apertura dell'app: Apri, Proroga, Ricordamelo domani
  const rinvioKey = () => 'sdb-opz-rinvio:' + String(store.user || '').toLowerCase();
  const rinvii = () => { try { return JSON.parse(localStorage.getItem(rinvioKey()) || '{}') || {}; } catch (_) { return {}; } };
  const setRinvii = x => { try { localStorage.setItem(rinvioKey(), JSON.stringify(x)); } catch (_) {} };
  function avvisoOpzioni(forza) {
    const oggi = S.iso(new Date()), lim = S.addDays(oggi, 2), rv = rinvii();
    const l = opzioniInCorso().filter(b => b.scadenzaOpzione && b.scadenzaOpzione <= lim && (forza || !(rv[b.id] && rv[b.id] > oggi)));
    if (!l.length) { if (forza) toast('Nessuna opzione in scadenza'); return; }
    let d = document.getElementById('dlg-opz'); if (!d) { d = document.createElement('dialog'); d.id = 'dlg-opz'; d.className = 'dlg-conf dlg-promo dlg-opz'; document.body.appendChild(d); }
    const quando = sc => sc < oggi ? `scaduta il ${S.dmy(sc)}` : sc === oggi ? 'scade oggi' : sc === S.addDays(oggi, 1) ? 'scade domani' : `scade il ${S.dmy(sc)}`;
    const draw = () => { const ll = l.filter(b => !b._fatto);
      if (!ll.length) { try { d.close(); } catch (_) {} return; }
      d.innerHTML = `<form class="dlg" method="dialog"><h3>Opzioni in scadenza</h3><p class="note">Opzioni scadute o che scadono entro 2 giorni.</p><div class="promo-l">${ll.map(b => `<div class="promo-r opz-r ${b.scadenzaOpzione < oggi ? 'opz-scaduta' : 'opz-vicina'}" data-ob="${esc(b.id)}">
        <div><b>${esc((villaById(b.villaId) || { name: b.villaId }).name)}</b><small class="note">${esc([b.cliente, S.dm(b.from) + ' → ' + S.dm(b.to), statoLabel(b.status)].filter(Boolean).join(' · '))}</small></div>
        <span class="opz-sc">${esc(quando(b.scadenzaOpzione))}</span>
        <span class="opz-act"><button type="button" class="btn small" data-oa>Apri</button><input type="date" data-od value="${esc(S.addDays(oggi, 3))}" aria-label="Nuova scadenza"><button type="button" class="btn small" data-op>Proroga</button><button type="button" class="btn small" data-or>Ricordamelo domani</button></span></div>`).join('')}</div>
        <div class="foot"><button type="button" class="btn primary" data-oc>Chiudi</button></div></form>`; };
    draw();
    d.onclick = e => { const r = e.target.closest('[data-ob]'), b = r && l.find(z => z.id === r.dataset.ob);
      if (e.target.closest('[data-oc]') || e.target === d) { try { d.close(); } catch (_) {} return; }
      if (!b) return;
      if (e.target.closest('[data-oa]')) { try { d.close(); } catch (_) {} openBooking({ id: b.id }); return; }
      if (e.target.closest('[data-or]')) { const x = rinvii(); x[b.id] = S.addDays(oggi, 1); setRinvii(x); b._fatto = true; draw(); toast('Te lo ricordo domani'); return; }
      if (e.target.closest('[data-op]')) { const nd = r.querySelector('[data-od]').value; if (!nd) { toast('Scegli la nuova data'); return; }
        const cur = data().bookings.find(z => z.id === b.id); if (!cur) return;
        Promise.resolve(store.upsertBooking(Object.assign(JSON.parse(JSON.stringify(cur)), { scadenzaOpzione: nd }))).then(() => { toast('Opzione prorogata al ' + S.dmy(nd)); }, err => toast('Non salvato: ' + (err && err.message || err)));
        b._fatto = true; draw(); } };
    d.oncancel = ev => { ev.preventDefault(); try { d.close(); } catch (_) {} };
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  }
  window.addEventListener('hashchange', route);
  let listiniOk = false;
  store.subscribe((st, origin) => {
    if (!listiniOk && store.mode === 'online' && origin === 'remote' && isFull() && store.riallineaListini) { listiniOk = true;
      setTimeout(() => { try { if (!settings().caricoV2) store.setSettings(S.migraCarichi(settings())); riallineaSpese(); const n = store.riallineaListini(); if (n) console.info('[SDB] listini di vendita aggiornati:', n); } catch (e) { console.warn(e); } }, 6000); }
    if (origin !== 'remote') return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && main.contains(a)) return;
    route();
  });

  /* =====================================================================
     DISPONIBILITÀ
     ===================================================================== */
  /* Quale listino usare per una villa con la tariffa scelta:
     - Settimanale: serve almeno un prezzo settimanale, altrimenti la villa non si affitta a settimana e non compare.
     - Altre tariffe: se la villa ha prezzi per quella tariffa li uso; se non li ha ma ha prezzi settimanali,
       mostro quelli (si sommano le settimane); se non ha né l'una né l'altra, non compare. */
  const hasNumPrice = (v, t) => S.periodsFor(settings(), v, t).some((p, i) => typeof S.priceAt(v, t, i, 'netto') === 'number' || typeof S.priceAt(v, t, i, 'listino') === 'number');
  function tariffFor(v, t) {
    // profilo che non vede il listino: la villa compare comunque, con le sole disponibilità
    if (hiddenField('listino')) return t;
    if (hasNumPrice(v, t)) return t;
    if (t !== 'settimanale' && hasNumPrice(v, 'settimanale')) return 'settimanale';
    return null;
  }
  let hiddenNoPrice = 0;
  function filteredVillas() {
    const st = settings();
    const per = st.periods[ui.tariff] || [];
    const q = ui.q.trim().toLowerCase();
    const da = S.parseMoney(ui.da), a = S.parseMoney(ui.a);
    const g = num(ui.guests), bd = num(ui.beds);
    const hasRange = ui.dal && ui.al && ui.al > ui.dal;
    const priceFilter = (typeof da === 'number') || (typeof a === 'number');
    const bookings = data().bookings;
    hiddenNoPrice = 0;
    // le ville senza prezzi per la tariffa si vedono se le cerchi per nome o con "mostra anche quelle senza prezzo"
    const nomeOk = v => q && `${v.name} ${v.nomeReale} ${v.proprietario} ${v.location} ${v.indirizzo}`.toLowerCase().includes(q);
    return sortedVillas().filter(v => {
      let tv = tariffFor(v, ui.tariff);
      if (!tv) { if (ui.senzaPrezzo || nomeOk(v)) tv = ui.tariff; else { hiddenNoPrice++; return false; } }
      const perV = S.periodsFor(st, v, tv);
      if (q && !(`${v.name} ${v.nomeReale} ${v.proprietario} ${v.location} ${v.indirizzo}`.toLowerCase().includes(q))) return false;
      if (ui.loc && String(v.location || '').trim().toUpperCase() !== ui.loc) return false;
      if (ui.fav) { const fl = favLists().find(l => l.id === ui.fav); if (fl && !(fl.ville || []).includes(v.id)) return false; }
      if (g !== null) { const vg = num(v.guests) ?? num(v.pax); if (vg === null || vg < g) return false; }
      if (bd !== null) { const vb = num(v.totalBedrooms) ?? num(v.guestBedrooms); if (vb === null || vb < bd) return false; }
      if (hasRange) {
        if (bookings.some(b => b.villaId === v.id && blocks(b.status) && b.from < ui.al && b.to > ui.dal)) return false;
        if (ndSpans(v, tv).some(s => s.from < ui.al && s.to > ui.dal)) return false;
      }
      if (priceFilter) {
        let hit = false;
        perV.forEach((p, i) => {
          if (hasRange && !(p.from < ui.al && p.to > ui.dal)) return;
          const pr = S.priceAt(v, tv, i, ui.mode);
          if (typeof pr === 'number' && (typeof da !== 'number' || pr >= da) && (typeof a !== 'number' || pr <= a)) hit = true;
        });
        if (!hit) return false;
      }
      return true;
    });
  }

  const normLoc = s => String(s || '').trim().replace(/\s+/g, ' ').toUpperCase();
  // elenco località (Impostazioni → Località), condiviso; comprende anche quelle già usate dalle ville
  function locList() {
    const set = new Set((settings().localita || []).map(normLoc).filter(Boolean));
    data().villas.forEach(v => { const l = normLoc(v.location); if (l) set.add(l); });
    return Array.from(set).sort((x, y) => x.localeCompare(y, 'it'));
  }
  function locations() {
    const set = new Set(); data().villas.forEach(v => { const l = normLoc(v.location); if (l) set.add(l); });
    return Array.from(set).sort();
  }
  function addLocation(name) {
    const n = normLoc(name); if (!n) return '';
    const st = JSON.parse(JSON.stringify(settings())); st.localita = locList();
    if (!st.localita.includes(n)) { st.localita.push(n); st.localita.sort((x, y) => x.localeCompare(y, 'it')); store.setSettings(st); }
    return n;
  }

  function viewAvail() {
    const st = settings();
    if (!canAcq() && ui.mode !== 'listino') { ui.mode = 'listino'; saveUI(); }
    main.innerHTML = `
      <form class="toolbar${ui.open ? ' open' : ''}" id="tb" autocomplete="off">
        <label class="field f-search"><span>Cerca villa</span><input type="search" id="f-q" placeholder="Nome, proprietario, zona" value="${esc(ui.q)}"></label>
        <button type="button" class="btn filters-toggle" id="f-more" aria-expanded="${ui.open}">Filtri</button>
        <div class="field"><span>Tariffa</span><div class="seg" id="f-tariff">${S.TARIFFE.map(t => `<button type="button" data-v="${t.key}" class="${ui.tariff === t.key ? 'on' : ''}">${t.label}</button>`).join('')}</div></div>
        <div class="field"${canAcq() ? '' : ' hidden'}><span>Prezzi</span><div class="seg" id="f-mode"><button type="button" data-v="listino" class="${ui.mode === 'listino' ? 'on' : ''}">Listino</button><button type="button" data-v="netto" class="${ui.mode === 'netto' ? 'on' : ''}">Netto</button></div></div>
        <div class="more">
          <label class="field f-num"><span>Prezzo da</span><input id="f-da" inputmode="numeric" placeholder="es. 25k" value="${esc(ui.da)}"></label>
          <label class="field f-num"><span>Prezzo a</span><input id="f-a" inputmode="numeric" placeholder="es. 75k" value="${esc(ui.a)}"></label>
          <label class="field f-date"><span>Libera dal</span><input type="date" id="f-dal" min="${st.seasonStart}" max="${st.seasonEnd}" value="${esc(ui.dal)}"></label>
          <label class="field f-date"><span>al</span><input type="date" id="f-al" min="${st.seasonStart}" max="${st.seasonEnd}" value="${esc(ui.al)}"></label>
          <label class="field f-sel"><span>Preferiti</span><select id="f-fav"><option value="">Tutte le ville</option>${favLists().map(l => `<option value="${esc(l.id)}" ${ui.fav === l.id ? 'selected' : ''}>♥ ${esc(l.nome)} (${(l.ville || []).length})</option>`).join('')}</select></label>
          <label class="field f-sel"><span>Location</span><select id="f-loc"><option value="">Tutte</option>${locations().map(l => `<option ${ui.loc === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
          <label class="field f-num"><span>Ospiti min</span><input id="f-guests" inputmode="numeric" value="${esc(ui.guests)}"></label>
          <label class="field f-num"><span>Camere min</span><input id="f-beds" inputmode="numeric" value="${esc(ui.beds)}"></label>
          <div class="field"><span>Zoom</span><div class="seg" id="f-zoom">${[[12, 'S'], [18, 'M'], [26, 'L']].map(([z, l]) => `<button type="button" data-v="${z}" class="${Math.abs(ui.zoom - z) <= 4 ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <button type="button" class="btn ghost" id="f-reset">Azzera filtri</button>
        </div>
        <span class="count" id="count"></span>
        <div class="legend" style="width:100%">${stati().map(s => `<span><i style="background:${esc(s.color)}"></i>${esc(s.label)}</span>`).join('')}<span>${canEdit() ? 'Colori predefiniti: ogni affitto può avere il suo. Tocca un prezzo per prenotare quel periodo; tocca un giorno senza prezzo per una settimana da quel giorno; col mouse puoi anche trascinare.' : canDetail() ? 'Tocca una prenotazione per vederne il dettaglio.' : 'ND = periodo non disponibile.'}</span></div>
      </form>
      <div class="cal" id="cal"></div>`;
    bindToolbar();
    drawCalendar();
  }

  function bindToolbar() {
    const tb = $('#tb');
    tb.addEventListener('submit', e => e.preventDefault());
    if (ui.fav && !favLists().some(l => l.id === ui.fav)) { ui.fav = ''; saveUI(); }
    const map = { 'f-fav': 'fav', 'f-q': 'q', 'f-da': 'da', 'f-a': 'a', 'f-dal': 'dal', 'f-al': 'al', 'f-loc': 'loc', 'f-guests': 'guests', 'f-beds': 'beds' };
    let t;
    Object.entries(map).forEach(([id, k]) => {
      const el = $('#' + id);
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input', () => {
        ui[k] = el.value;
        if (k === 'dal' && ui.dal && (!ui.al || ui.al <= ui.dal)) { ui.al = S.addDays(ui.dal, 7); $('#f-al').value = ui.al; }
        saveUI(); clearTimeout(t); t = setTimeout(drawCalendar, 120);
      });
    });
    const seg = (id, k, cast) => $('#' + id).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      ui[k] = cast ? cast(b.dataset.v) : b.dataset.v; saveUI();
      $$('#' + id + ' button').forEach(x => x.classList.toggle('on', x === b));
      drawCalendar();
    });
    seg('f-tariff', 'tariff'); seg('f-mode', 'mode'); seg('f-zoom', 'zoom', Number);
    $('#f-more').addEventListener('click', () => { ui.open = !ui.open; saveUI(); tb.classList.toggle('open', ui.open); $('#f-more').setAttribute('aria-expanded', ui.open); });
    $('#f-reset').addEventListener('click', () => {
      Object.assign(ui, { fav: '', q: '', loc: '', da: '', a: '', guests: '', beds: '', dal: '', al: '' }); saveUI(); viewAvail();
    });
  }

  function drawCalendar() {
    const cal = $('#cal'); if (!cal) return;
    const keepX = cal.scrollLeft, keepY = cal.scrollTop;
    const st = settings();
    const W = ui.zoom;
    const start = st.seasonStart;
    const nDays = S.diffDays(start, st.seasonEnd) + 1;
    const days = Array.from({ length: nDays }, (_, i) => S.addDays(start, i));
    const width = nDays * W;
    const nameW = isMobile() ? 112 : 168;

    // intestazione mesi e giorni
    const months = []; days.forEach((d, i) => { const m = d.slice(0, 7); if (!months.length || months[months.length - 1].m !== m) months.push({ m, i, n: 0 }); months[months.length - 1].n++; });
    const mHtml = months.map((m, k) => `<div style="width:${m.n * W}px;background:var(--m${(k % 6) + 1})">${m.n * W > 60 ? S.MESI_L[Number(m.m.slice(5)) - 1] : S.MESI[Number(m.m.slice(5)) - 1]}</div>`).join('');
    const dHtml = days.map((d, i) => {
      const dt = new Date(S.parse(d)); const dow = dt.getUTCDay(); const dd = dt.getUTCDate();
      return `<div class="${dow === 0 || dow === 6 ? 'we' : ''}${dd === 1 && i ? ' som' : ''}" style="width:${W}px">${W >= 14 ? dd : (dd % 5 === 1 ? dd : '')}${W >= 16 ? `<small>${S.GG[dow]}</small>` : ''}</div>`;
    }).join('');

    const dow0 = new Date(S.parse(start)).getUTCDay();
    const sat0 = (6 - dow0 + 7) % 7; // primo sabato
    const trackBg = `background-image:repeating-linear-gradient(90deg, var(--weekend) 0 ${2 * W}px, transparent ${2 * W}px ${7 * W}px),repeating-linear-gradient(90deg, var(--line-soft) 0 1px, transparent 1px ${W}px);background-position:${sat0 * W}px 0,0 0;width:${width}px`;
    const mLines = months.slice(1).map(m => `<span class="mline" style="left:${m.i * W}px"></span>`).join('');

    const vs = filteredVillas();
    const per = st.periods[ui.tariff] || [];
    const da = S.parseMoney(ui.da), a = S.parseMoney(ui.a);
    const priceFilter = (typeof da === 'number') || (typeof a === 'number');
    const byVilla = {}; data().bookings.forEach(b => { (byVilla[b.villaId] = byVilla[b.villaId] || []).push(b); });
    const X = d => S.diffDays(start, d) * W;

    const rows = vs.map(v => {
      const tv = tariffFor(v, ui.tariff) || ui.tariff;
      const perV = S.periodsFor(st, v, tv);
      const fallback = tv !== ui.tariff;
      const spans = [];
      const bars = (byVilla[v.id] || []).map(b => {
        let l = X(b.from) + (b.earlyIn ? 0 : W / 2), r = X(b.to) + (b.lateOut ? W : W / 2);
        if (r < 0 || l > width) return '';
        l = Math.max(l, 0); r = Math.min(r, width); const w = Math.max(r - l, W / 2);
        const col = bookingColor(b);
        const vuoto = b.status === 'vuoto' && !b._nd;
        spans.push({ l, r: l + w, ink: vuoto ? '#8a4508' : S.inkFor(col) });
        const txt = b._nd ? 'ND' : b.cliente || (b.status === 'owner' ? 'OWNER' : b.status === 'richiesta' ? 'SU RICHIESTA' : b.status === 'vuoto' ? 'VUOTO PER PIENO' : '');
        // prezzo complessivo: concordato, altrimenti stima da listino
        let tot = '';
        if (b._nd) tot = '';
        else if (ui.mode === 'netto' ? typeof b.prezzoAcquisto === 'number' : typeof b.prezzoVendita === 'number') { const sv = srvTot(b); tot = S.money(ui.mode === 'netto' ? b.prezzoAcquisto + sv.acquisto : b.prezzoVendita + sv.vendita); }
        else if (b.status !== 'owner' && b.status !== 'richiesta' && b.status !== 'vuoto') { const li = listinoApprox(v, b.from, b.to); const val = li && (li.approx ? li.sale : (ui.mode === 'netto' ? li.net : li.sale)); if (typeof val === 'number') tot = '≈ ' + S.money(val); }
        if (tot && w < 74) tot = tot.replace(' €', '').replace(/\.000$/, 'k');
        const extras = srvLabels(b);
        const tip = [statoLabel(b.status) + (conScad(b.status) && b.scadenzaOpzione ? ' · scade il ' + S.dmy(b.scadenzaOpzione) : ''), S.dm(b.from) + ' → ' + S.dm(b.to), b.cliente, typeof b.prezzoVendita === 'number' ? 'Vendita ' + S.money(b.prezzoVendita) : '', typeof b.prezzoAcquisto === 'number' ? 'Acquisto ' + S.money(b.prezzoAcquisto) : '', b.earlyIn ? 'Early check-in' : '', b.lateOut ? 'Late check-out' : ''].concat(extras).filter(Boolean).join(' · ');
        return `<div class="bar${vuoto ? ' vuotobar' : ''}" data-b="${esc(b.id)}" style="left:${l}px;width:${w}px;background:${esc(col)};color:${S.inkFor(col)}" title="${esc(tip)}"><span class="who">${esc(txt)}</span>${tot ? `<span class="tot">${esc(tot)}</span>` : ''}</div>`;
      }).join('');
      // notti pagate al proprietario ma libere: fascia arancione (un clic sopra apre una prenotazione nuova, come la riga)
      const pagL = data().bookings.filter(b0 => b0.villaId === v.id && pagatoDi(b0)).flatMap(b0 => pagatiLiberi(b0).map(r => Object.assign({ b0 }, r))).map(r => {
        const l = Math.max(X(r.from) + W / 2, 0), rr = Math.min(X(r.to) + W / 2, width);
        if (rr <= 0 || l >= width) return '';
        const nn = S.diffDays(r.from, r.to);
        return `<div class="pagfree" data-pf-b="${esc(r.b0.id)}" data-pf-from="${r.from}" data-pf-to="${r.to}" style="left:${l}px;width:${rr - l}px" title="Clic per inserire una prenotazione su questi giorni (acquisto unico con ${esc(r.b0.status === 'vuoto' ? 'il vuoto per pieno' : r.b0.cliente || statoLabel(r.b0.status))}) · Pagata al proprietario ma libera · ${S.dm(r.from)} → ${S.dm(r.to)} (${nn} ${nn === 1 ? 'notte' : 'notti'}) · ${esc(r.b0.cliente || statoLabel(r.b0.status))}">${r.b0.status === 'vuoto' ? `<button type="button" class="pf-edit" data-b="${esc(r.b0.id)}" title="Modifica il vuoto per pieno">✎</button>` : ''}${rr - l > 70 && r.b0.status !== 'vuoto' ? '<span>pagata · libera</span>' : ''}</div>`;
      }).join('');
      const nds = ndSpans(v, tv).map(s => {
        const l = Math.max(X(s.from) + W / 2, 0), r = Math.min(X(s.to) + W / 2, width);
        if (r <= 0 || l >= width) return '';
        spans.push({ l, r, ink: '#fff', nd: true });
        return `<div class="bar ndbar" data-nd="${esc(v.id)}" style="left:${l}px;width:${r - l}px" title="Non disponibile da listino · ${S.dm(s.from)} → ${S.dm(s.to)}"><span class="tot">ND</span></div>`;
      }).join('');
      // il prezzo resta sullo sfondo; se il periodo è impegnato il testo prende il colore leggibile sopra la barra
      const pills = perV.map((p, i) => {
        const pr = S.priceAt(v, tv, i, ui.mode); if (pr === null) return '';
        const l = X(p.from), w = Math.max(X(p.to) - l, W);
        const hit = priceFilter && typeof pr === 'number' && (typeof da !== 'number' || pr >= da) && (typeof a !== 'number' || pr <= a);
        const txt = pr === 'ND' ? 'ND' : (w >= 74 ? S.money(pr) : S.short(pr));
        const mid = l + w / 2; const cov = spans.find(s => s.l <= mid && s.r >= mid);
        if (cov || pr === 'ND') return ''; // periodo impegnato o ND: niente prezzo settimanale sotto
        return `<div class="pill${pr === 'ND' ? ' nd' : ''}${hit ? ' hit' : ''}${cov ? ' on' : ''}${fallback ? ' wk' : ''}" data-from="${p.from}" data-to="${p.to}" style="left:${l}px;width:${w}px${cov ? ';color:' + cov.ink : ''}"${cov ? '' : ` role="button" tabindex="0" aria-label="Prenota ${esc(v.name)} ${esc(p.label)}" title="${fallback ? 'Solo prezzo settimanale · ' : ''}Prenota ${esc(p.label)}"`}>${esc(txt)}${fallback && w >= 60 ? '<small>/sett.</small>' : ''}</div>`;
      }).join('');
      const sub = [fallback ? 'solo settimanale' : '', v.location, v.guests || v.pax ? (v.guests || v.pax) + ' osp.' : '', v.totalBedrooms ? v.totalBedrooms + ' cam.' : ''].filter(Boolean).join(' · ');
      return `<div class="vrow" data-v="${esc(v.id)}">
        <div class="vname" data-open="${esc(v.id)}" title="Apri scheda ${esc(v.name)}"><b>${esc(v.name)}</b><small>${esc(sub || ' ')}</small></div>
        <div class="track" style="${trackBg}">${mLines}<div class="lane-a">${pagL}${nds}${bars}${pills}</div></div>
      </div>`;
    }).join('');

    const hasRange = ui.dal && ui.al && ui.al > ui.dal;
    cal.style.setProperty('--name-w', nameW + 'px');
    cal.innerHTML = `<div class="cal-inner" style="width:${nameW + width}px">
        <div class="cal-head"><div class="corner">${esc(S.TARIFFE.find(t => t.key === ui.tariff).label)} · ${ui.mode === 'netto' ? 'Netto' : 'Listino'}</div>
          <div class="days" style="width:${width}px"><div class="months">${mHtml}</div><div class="dnums">${dHtml}</div></div></div>
        ${rows || `<div class="empty">Nessuna villa corrisponde ai filtri. <button type="button" class="btn small" id="empty-reset">Azzera filtri</button></div>`}
        ${hasRange ? `<div class="selrange" style="left:${nameW + X(ui.dal) + W / 2}px;width:${(S.diffDays(ui.dal, ui.al)) * W}px;top:52px;bottom:0;z-index:1"></div>` : ''}
        <div class="hover-col" hidden></div><div class="hover-tag" hidden></div>
      </div>`;
    cal.scrollLeft = keepX; cal.scrollTop = keepY;
    const nNo = data().villas.filter(v => !tariffFor(v, ui.tariff)).length;
    $('#count').innerHTML = esc(`${vs.length} di ${data().villas.length} ville`) + (hiddenNoPrice ? esc(` · ${hiddenNoPrice} senza prezzo ${ui.tariff === 'settimanale' ? 'settimanale' : S.TARIFFE.find(t => t.key === ui.tariff).label.toLowerCase() + ' né settimanale'} non mostrate`) + ' · <a href="#" id="count-np">mostrale</a>'
      : ui.senzaPrezzo && nNo ? ` · <a href="#" id="count-np">${nNo === 1 ? 'nascondi quella senza prezzo' : `nascondi le ${nNo} senza prezzo`}</a>` : '');
    const cnp = $('#count-np'); if (cnp) cnp.onclick = e => { e.preventDefault(); ui.senzaPrezzo = !ui.senzaPrezzo; saveUI(); drawCalendar(); };
    const er = $('#empty-reset'); if (er) er.addEventListener('click', () => $('#f-reset').click());
    bindCalendar(cal, { W, start, nDays, nameW });
  }

  function bindCalendar(cal, g) {
    const inner = $('.cal-inner', cal), hc = $('.hover-col', cal), ht = $('.hover-tag', cal);
    const dayAt = (lane, clientX) => {
      const r = lane.getBoundingClientRect();
      return Math.max(0, Math.min(g.nDays - 1, Math.floor((clientX - r.left) / g.W)));
    };
    inner.addEventListener('click', e => {
      const open = e.target.closest('[data-open]'); if (open) { location.hash = 'villa-' + open.dataset.open; return; }
      const nd = e.target.closest('.ndbar'); if (nd) { location.hash = 'villa-' + nd.dataset.nd; return; }
      const pe = e.target.closest('.pf-edit'); if (pe) { openBooking({ id: pe.dataset.b }); return; }
      const bar = e.target.closest('.bar'); if (bar) { openBooking({ id: bar.dataset.b }); return; }
      const pill = e.target.closest('.pill:not(.on)');
      if (pill) { openBooking({ villaId: pill.closest('.vrow').dataset.v, from: pill.dataset.from, to: pill.dataset.to }); return; }
    });
    inner.addEventListener('keydown', e => {
      const pill = e.target.closest('.pill:not(.on)'); if (!pill || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault(); openBooking({ villaId: pill.closest('.vrow').dataset.v, from: pill.dataset.from, to: pill.dataset.to });
    });
    // inserimento: click o trascinamento sulla riga disponibilità
    let drag = null;
    inner.addEventListener('pointerdown', e => {
      const lane = e.target.closest('.lane-a'); if (!lane || e.target.closest('.bar') || e.target.closest('.pf-edit') || e.target.closest('.pill:not(.on)') || e.button !== 0) return;
      const d0 = dayAt(lane, e.clientX);
      const pf = e.target.closest('.pagfree');
      drag = { lane, d0, d1: d0, villa: lane.closest('.vrow').dataset.v, type: e.pointerType, x: e.clientX, y: e.clientY, el: null, pf: pf ? { b: pf.dataset.pfB, from: pf.dataset.pfFrom, to: pf.dataset.pfTo } : null };
    });
    inner.addEventListener('pointermove', e => {
      // mirino con la data
      const r = inner.getBoundingClientRect();
      const x = e.clientX - r.left - g.nameW;
      if (x >= 0 && e.pointerType === 'mouse') {
        const i = Math.floor(x / g.W);
        if (i < g.nDays) {
          hc.hidden = false; ht.hidden = false;
          hc.style.left = (g.nameW + i * g.W + g.W / 2) + 'px'; hc.style.height = inner.scrollHeight + 'px';
          ht.style.left = (g.nameW + i * g.W + g.W / 2) + 'px'; ht.style.top = (cal.scrollTop + 2) + 'px';
          ht.textContent = S.dmy(S.addDays(g.start, i));
        }
      } else { hc.hidden = true; ht.hidden = true; }
      if (!drag || drag.type !== 'mouse') return;
      drag.d1 = dayAt(drag.lane, e.clientX);
      if (drag.d1 !== drag.d0) {
        if (!drag.el) { drag.el = document.createElement('div'); drag.el.className = 'selrange'; drag.lane.appendChild(drag.el); }
        const a = Math.min(drag.d0, drag.d1), b = Math.max(drag.d0, drag.d1);
        drag.el.style.left = (a * g.W + g.W / 2) + 'px'; drag.el.style.width = ((b - a) * g.W) + 'px';
      }
    });
    inner.addEventListener('pointerleave', () => { hc.hidden = true; ht.hidden = true; });
    window.addEventListener('pointerup', function up(e) {
      if (!document.body.contains(inner)) { window.removeEventListener('pointerup', up); return; }
      if (!drag) return;
      const d = drag; drag = null;
      if (d.el) d.el.remove();
      if (d.type !== 'mouse' && (Math.abs(e.clientX - d.x) > 8 || Math.abs(e.clientY - d.y) > 8)) return; // era uno scroll
      const a = Math.min(d.d0, d.d1), b = Math.max(d.d0, d.d1);
      // clic sui giorni pagati e liberi: prenotazione su quei giorni, collegata all'acquisto unico della prenotazione che li ha pagati
      if (d.pf && b === a) { openBooking({ villaId: d.villa, from: d.pf.from, to: d.pf.to, pre: { acquistoDi: d.pf.b } }); return; }
      // trascinando: le date scelte; con un clic: la settimana che contiene il giorno (da sabato a sabato o da domenica a domenica)
      const per = b > a ? { from: S.addDays(g.start, a), to: S.addDays(g.start, b) } : settimanaDi(villaById(d.villa), S.addDays(g.start, a));
      openBooking({ villaId: d.villa, from: per.from, to: per.to });
    });
  }

  /* =====================================================================
     PRENOTAZIONE (finestra)
     ===================================================================== */
  // settimana che contiene un giorno: il periodo settimanale del listino, altrimenti dal giorno di cambio della villa
  // (sabato o domenica, come nella scheda) al successivo, anche per le ville senza prezzi
  const settimanaDi = (v, day) => {
    const p = v ? S.periodsFor(settings(), v, 'settimanale').find(x => x.from <= day && day < x.to) : null;
    if (p) return { from: p.from, to: p.to };
    const cd = S.cambioDi(settings(), v) === 'sabato' ? 6 : 0, dw = new Date(day + 'T00:00:00Z').getUTCDay();
    const from = S.addDays(day, -((dw - cd + 7) % 7)); return { from, to: S.addDays(from, 7) };
  };
  const julyWeek = v => { const wk = S.periodsFor(settings(), v, 'settimanale'); const p = wk.find(x => x.from >= '2027-07-01') || wk[0]; return p ? { from: p.from, to: p.to } : { from: '2027-07-04', to: '2027-07-11' }; };
  const fmtNum = x => new Intl.NumberFormat('it-IT', { useGrouping: 'always' }).format(x);
  function openBooking(init) {
    const dlg = $('#dlg');
    const existing = init.id ? data().bookings.find(b => b.id === init.id) : null;
    // profilo "solo ND": nessun dettaglio da mostrare; profilo in sola lettura: niente nuove prenotazioni
    if (existing && existing._nd) { toast('Periodo non disponibile'); return; }
    if (!existing && !canEdit()) { toast('Il tuo profilo può solo visualizzare le prenotazioni'); return; }
    const ro = !canEdit();
    // init.pre: dati iniziali di una prenotazione nuova (es. da un'offerta: cliente, stato, prezzo); init.onSaved(b) dopo il salvataggio
    const b = existing ? Object.assign({}, existing) : Object.assign({ id: S.uid('b'), villaId: init.villaId, status: 'occupato', from: init.from, to: init.to, cliente: '', note: '' }, init.pre || {});
    let color = bookingColor(b); let colorTouched = !isDefaultColor(b);
    const villas = sortedVillas();
    dlg.innerHTML = `<form class="dlg" method="dialog" id="bform">
      <h3>${ro ? 'Prenotazione' : existing ? 'Modifica periodo' : 'Nuovo periodo'}</h3>
      ${canSee('prenotazioni') && accScontrini().length ? `<div class="field b-assegn"><span>Assegnata a (app Scontrini)</span><div class="as-mini">${accScontrini().map(ac => `<label class="as-check"><input type="checkbox" data-bacc="${esc(ac.email)}" ${(ac.prenotazioni || []).includes(b.id) || (ac.ville || []).includes(b.villaId) ? 'checked' : ''} ${(ac.ville || []).includes(b.villaId) ? 'disabled title="Ha già tutta la villa"' : ''}> ${esc(ac.nome || ac.email)}</label>`).join('')}</div></div>` : ''}
      <div class="bcols"><div class="bcol"><section class="dsec sec-date"><h4>Villa e date</h4>
      <label class="field"><span>Villa</span><select id="b-villa">${villas.map(v => `<option value="${esc(v.id)}" ${v.id === b.villaId ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <div class="row">
        <label class="field"><span>Check-in</span><input type="date" id="b-from" value="${esc(b.from)}" required></label>
        <label class="field"><span>Check-out</span><input type="date" id="b-to" value="${esc(b.to)}" required></label>
      </div>
      <div class="nights" id="b-nights"></div>
      <div class="flags">
        <label class="flag"><input type="checkbox" id="b-early" ${b.earlyIn ? 'checked' : ''}><span><b>Early check-in</b><small>Il giorno di arrivo resta tutto a questo affitto</small></span></label>
        <label class="flag"><input type="checkbox" id="b-late" ${b.lateOut ? 'checked' : ''}><span><b>Late check-out</b><small>Il giorno di partenza resta tutto a questo affitto</small></span></label>
      </div>
      </section>
      <section class="dsec sec-cli"><h4>Cliente e prezzo</h4>
      <div class="row"><label class="field"><span>Cliente</span><input id="b-cliente" value="${esc(b.cliente)}" placeholder="Cognome cliente"></label>
      <label class="field b-osp-f" title="Per i servizi con prezzo a gruppi o fasce di ospiti (es. transfer ogni 6 persone). Vuoto = capienza della villa"><span>Ospiti</span><input id="b-osp" inputmode="numeric" value="${b.ospiti > 0 ? esc(String(b.ospiti)) : ''}" placeholder="capienza villa"></label></div>
      <div class="row"><label class="field"><span>Telefono del cliente</span><input id="b-tel" inputmode="tel" value="${esc(b.telefono || '')}" placeholder="+39 …"></label>
      <label class="field"><span>Email del cliente</span><input id="b-mail" inputmode="email" value="${esc(b.email || '')}"></label></div>
      <div class="b-occ"><div class="b-occ-h"><b>Occupanti</b><small class="note">Party leader e persone del gruppo, con il cellulare se c'è. Li vedono anche i concierge nell'app Scontrini.</small>
        ${isAdmin() && existing && window.SDBContratto ? '<button type="button" class="btn small" id="b-occ-ct" hidden>Riprendi dal contratto</button>' : ''}</div>
        <div id="b-occ-list"></div><button type="button" class="btn small" id="b-occ-add">+ Aggiungi persona</button></div>
      <div class="row">
        <label class="field" title="Il prezzo unico dato al cliente: affitto + servizi nel totale. L'affitto della villa si calcola togliendo i servizi nel totale"><span>Totale unico €</span><input id="b-tot" inputmode="numeric" value="${(() => { if (typeof b.prezzoVendita !== 'number') return ''; let t = b.prezzoVendita; servizi(null, null, true).forEach(x => { if (!hasSrv(b, x)) return; const d = srvDet(b, x.key); if (d.carico === 'parte' && d.quota === 'totale' && typeof d.vendita === 'number') t += d.vendita; }); return esc(fmtNum(t)); })()}"><input type="hidden" id="b-sale" value="${typeof b.prezzoVendita === 'number' ? esc(fmtNum(b.prezzoVendita)) : ''}"></label>
      </div>
      <div class="row">
        <label class="field"><span>Deposito di sicurezza €</span><input id="b-dep" inputmode="numeric" value="${typeof b.deposito === 'number' ? esc(fmtNum(b.deposito)) : ''}" placeholder="ricevuto dal cliente"></label>
        <div class="field b-dep-note"><span>&nbsp;</span><small class="note">La restituzione si registra come nota spesa "Restituzione deposito sicurezza".</small></div>
      </div>
      <div class="b-pcli" id="b-pcli"></div>
      <div class="pricehint" id="b-hint"></div>
      <div id="b-spese"></div>
      </section>
      <section class="dsec sec-prop"><h4>Affitto al proprietario</h4>
      <div class="row">
        <label class="field"${canAcq() ? '' : ' hidden'}><span>Acquisto concordato €</span><input id="b-buy" inputmode="numeric" value="${typeof b.prezzoAcquisto === 'number' && !b.acquistoDi ? esc(fmtNum(b.prezzoAcquisto)) : ''}"${b.acquistoDi ? ' disabled placeholder="compreso nell\'acquisto unico"' : ''}></label>
        <div class="field b-dep-note"><span>&nbsp;</span><small class="note">Quanto si paga al proprietario per la villa (previsto). Il pagato si registra come nota spesa "Affitto proprietario".</small></div>
      </div>
      ${(() => { const rt = b.acquistoDi ? data().bookings.find(x => x.id === b.acquistoDi) : null; const coll = existing ? data().bookings.filter(x => x.acquistoDi === b.id) : [];
        const dsc = x => `${esc(x.cliente || statoLabel(x.status))} ${S.dm(x.from)} → ${S.dm(x.to)}`;
        return rt ? `<div class="warn b-acq-un" id="b-acq-un"><b>Acquisto unico dal proprietario</b> con ${dsc(rt)}: l'acquisto si conta una volta sola, in quella prenotazione. Vendita e spese di questa restano separate. <button type="button" class="btn small" id="b-acq-open" data-id="${esc(rt.id)}">Apri</button> <button type="button" class="btn small" id="b-acq-off">Scollega</button></div>`
          : coll.length ? `<div class="warn b-acq-un"><b>Acquisto unico dal proprietario</b> anche per: ${coll.map(dsc).join(', ')}. L'acquisto di questa prenotazione vale per tutte.</div>` : ''; })()}
      <label class="flag b-pag-flag"><input type="checkbox" id="b-pag" ${b.pagatoDal ? 'checked' : ''}><span><b>Giorni pagati al proprietario diversi</b><small>Se paghi la villa al proprietario per più giorni di quelli prenotati dal cliente</small></span></label>
      <div id="b-pag-box" ${b.pagatoDal ? '' : 'hidden'}>
        <div class="row">
          <label class="field"><span>Pagata dal</span><input type="date" id="b-pag-from" value="${esc(b.pagatoDal || b.from || '')}"></label>
          <label class="field"><span>Pagata fino al</span><input type="date" id="b-pag-to" value="${esc(b.pagatoAl || b.to || '')}"></label>
        </div>
        <div id="b-pag-info"></div>
      </div>
      </section>
      <section class="dsec sec-ag"><h4>Agenzia</h4>
<div class="row">
        <label class="field"><span>Agenzia</span><select id="b-ag"><option value="">Nessuna (vendita diretta)</option>${agenzie().map(a => `<option value="${esc(a.id)}" ${b.agenziaId === a.id ? 'selected' : ''}>${esc(a.nome)} · ${esc(String(Math.round((Number(a.perc) || 0) * 1000) / 10).replace('.', ','))}%</option>`).join('')}${b.agenziaId && !agenzie().some(a => a.id === b.agenziaId) ? `<option value="${esc(b.agenziaId)}" selected>agenzia non più in elenco</option>` : ''}</select></label>
        <div class="field"><span>&nbsp;</span><small class="note" id="b-ag-n"></small></div>
      </div>
      ${agenzie().length ? '' : '<small class="note">Nessuna agenzia in elenco: si aggiungono in Impostazioni → Servizi e inclusioni → Agenzie.</small>'}
      </section>
      </div><div class="bcol"><section class="dsec sec-srv"><h4>Servizi</h4>
      <div class="srv-list">
        ${servizi(null, null, true).filter(x => !x.off || hasSrv(b, x)).map(x => { const d = srvDet(b, x.key); const on = hasSrv(b, x); return `<div class="srv-item${on ? ' on' : ''}" data-sk="${esc(x.key)}">
          <label class="flag"><input type="checkbox" class="srv-cb" ${x.base ? `id="b-${x.key}"` : `data-srv="${esc(x.key)}"`} ${on ? 'checked' : ''}><span><b>${esc(x.label)}</b></span></label>
          <div class="srv-det"${on ? '' : ' hidden'}>
            <div class="seg small srv-mode">${S.CARICHI.map(c => `<button type="button" data-car="${c}" class="${d.carico === c ? 'on' : ''}">${S.CARICO_LABEL[c]}</button>`).join('')}</div>
            <div class="row srv-prices"${d.carico === 'proprietario' || (d.carico === 'esmeralda' && !canAcq()) ? ' hidden' : ''}>
              <label class="field"${canAcq() ? '' : ' hidden'}><span>Acquisto €</span><input data-sa inputmode="numeric" value="${typeof d.acquisto === 'number' ? esc(fmtNum(d.acquisto)) : ''}"></label>
              <label class="field srv-vend"${d.carico === 'parte' ? '' : ' hidden'}><span>Vendita €</span><input data-sv inputmode="numeric" value="${typeof d.vendita === 'number' ? esc(fmtNum(d.vendita)) : ''}"></label>
            </div>
            <div class="srv-quota"${d.carico === 'parte' ? '' : ' hidden'}><span class="note">Prezzo al cliente</span><div class="seg small">${[['totale', 'Totale unico'], ['separato', 'Voce separata']].map(([q, l]) => `<button type="button" data-q="${q}" class="${((b.serviziDett || {})[x.key] ? (d.quota === 'totale' ? 'totale' : 'separato') : S.quotaTarDi(settings(), x.key, b.from && b.to ? S.tarDaNotti(S.diffDays(b.from, b.to)) : null)) === q ? 'on' : ''}">${l}</button>`).join('')}</div></div>
            ${S.srvUnita(settings(), x.key).orario ? `<label class="field srv-oreh"><span>Ore</span><input data-sh inputmode="decimal" value="${esc(typeof d.ore === 'number' ? String(d.ore).replace('.', ',') : '')}" placeholder="${esc(String(((settings().prezziServizi || {})[x.key] || {}).ore || 1).replace('.', ','))}" title="Ore del servizio: prezzo all'ora × ore"></label>` : ''}
            ${S.isOre(settings(), x.key) && !S.isGiorn(settings(), x.key) ? `<label class="field"><span>Ore previste (dall'offerta)</span><input data-so value="${esc(d.orePreviste || '')}" placeholder="es. Chef 6 h/giorno × 14 gg = 84 h"></label>` : ''}
            <p class="note srv-carnota"${d.carico === 'parte' ? ' hidden' : ''}>${d.carico === 'proprietario' ? 'A carico del proprietario' : 'A carico di Esmeralda (omaggio al cliente)'}</p>
            <p class="note srv-calc" data-sc hidden></p>
            <label class="field"><span>Note</span><input data-sn value="${esc(d.note)}" placeholder="es. 3 cene, orari, fornitore"></label>
          </div></div>`; }).join('')}
      </div>
      <div class="pricehint" id="b-srv-hint"></div>
      </section>
      <section class="dsec sec-look"><h4>Stato e colore</h4>
      <div class="row">
        <label class="field"><span>Stato</span><select id="b-status">${stati().map(s => `<option value="${esc(s.key)}" ${s.key === b.status ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}</select></label>
        <label class="field" id="b-scad-w" ${conScad(b.status) ? '' : 'hidden'}><span>Scadenza opzione</span><input type="date" id="b-scad" value="${esc(b.scadenzaOpzione || '')}"></label>
        <div class="field"><span>Colore</span><div class="swatch-prev" id="b-prev"></div></div>
      </div>
      <div class="swatches" id="b-sw" role="radiogroup" aria-label="Colore dell'affitto">
        ${S.PALETTE.map(c => `<button type="button" role="radio" class="sw" data-c="${c}" style="background:${c}" aria-label="Colore ${c}"></button>`).join('')}
        <label class="sw custom" title="Altro colore"><input type="color" id="b-color" value="${esc(color)}" aria-label="Altro colore"></label>
      </div>
      </section>
      <label class="field"><span>Note</span><textarea id="b-note" rows="2">${esc(b.note)}</textarea></label></div></div>
      <div id="b-warn"></div>
      <div id="b-confirm"></div>
      <div class="foot">
        ${existing && !ro ? '<button type="button" class="btn danger left" id="b-del">Elimina</button>' : ''}
        <button type="button" class="btn" id="b-cancel">${ro ? 'Chiudi' : 'Annulla'}</button>
        ${ro ? '' : '<button type="submit" class="btn primary" id="b-save">Salva</button>'}
      </div>
    </form>`;
    const f = $('#bform', dlg);
    if (ro) { f.classList.add('readonly'); $$('input,select,textarea,button.sw,.srv-mode button,#b-uselist', f).forEach(el => { el.disabled = true; }); }
    const paint = () => {
      const p = $('#b-prev'); p.style.background = color; p.style.color = S.inkFor(color); p.textContent = $('#b-cliente').value.trim() || 'Anteprima';
      $$('#b-sw .sw[data-c]').forEach(s => { const on = s.dataset.c.toLowerCase() === color.toLowerCase(); s.classList.toggle('on', on); s.setAttribute('aria-checked', on); });
      $('#b-color').value = color;
    };
    $('#b-sw').addEventListener('click', e => { const s = e.target.closest('.sw[data-c]'); if (!s) return; color = s.dataset.c; colorTouched = true; paint(); });
    $('#b-color').addEventListener('input', e => { color = e.target.value; colorTouched = true; paint(); });
    $('#b-status').addEventListener('change', e => { if (!colorTouched) { color = statoColor(e.target.value); paint(); } $('#b-scad-w').hidden = !conScad(e.target.value); });
    // occupanti: prima riga = party leader (bookings.leader = { nome, tel }), poi le persone del gruppo (bookings.persone = [{ nome, tel }])
    let occ = [Object.assign({ nome: '', tel: '' }, b.leader || {})].concat((b.persone || []).map(x => Object.assign({ nome: '', tel: '' }, x)));
    const occDraw = () => { $('#b-occ-list').innerHTML = occ.map((x, i) => `<div class="row b-occ-r"><label class="field"><span>${i ? 'Persona ' + (i + 1) : 'Party leader'}</span><input data-on="${i}" value="${esc(x.nome)}" placeholder="${i ? 'Nome e cognome' : esc($('#b-cliente') ? $('#b-cliente').value || 'Nome e cognome' : 'Nome e cognome')}"></label>
      <label class="field"><span>Cellulare</span><input data-ot="${i}" inputmode="tel" value="${esc(x.tel)}"></label>${i ? `<button type="button" class="btn small b-occ-x" data-ox="${i}" title="Togli">×</button>` : '<span class="b-occ-x"></span>'}</div>`).join(''); };
    function occLeggi() { const pul = x => ({ nome: String(x.nome || '').trim(), tel: String(x.tel || '').trim() }); const l = occ.map(pul);
      const ld = l[0] && (l[0].nome || l[0].tel) ? l[0] : null; return { leader: ld, persone: l.slice(1).filter(x => x.nome || x.tel) }; }
    occDraw();
    $('#b-occ-list').addEventListener('input', e => { const t = e.target; if (t.dataset.on != null) occ[+t.dataset.on].nome = t.value; if (t.dataset.ot != null) occ[+t.dataset.ot].tel = t.value; });
    $('#b-occ-list').addEventListener('click', e => { const x = e.target.closest('[data-ox]'); if (x) { occ.splice(+x.dataset.ox, 1); occDraw(); } });
    $('#b-occ-add').onclick = () => { occ.push({ nome: '', tel: '' }); occDraw(); const l = $$('#b-occ-list [data-on]'); if (l.length) l[l.length - 1].focus(); };
    // dal contratto: party leader = anagrafica (nome, cognome, telefono), persone = righe di "Persons in your party" (senza età né documenti)
    if ($('#b-occ-ct')) store.getContratto(b.id).then(c => { const C = (c && c.cliente) || {}; const nm = [C.nome, C.cognome].filter(Boolean).join(' ').trim();
      const pers = String((c && c.persone) || '').split('\n').map(r => r.replace(/[,;(\-–]?\s*\(?\d{1,2}\s*(anni|years?|y\.?o\.?)?\)?\s*$/i, '').trim()).filter(Boolean);
      if (!nm && !pers.length) return; const bt = $('#b-occ-ct'); bt.hidden = false;
      bt.onclick = () => { occ = [{ nome: nm || occ[0].nome, tel: C.tel || occ[0].tel }].concat(pers.map(p => ({ nome: p, tel: '' }))); occDraw(); toast('Occupanti ripresi dal contratto'); }; }).catch(() => {});
    let acqDi = b.acquistoDi || null;
    const read = () => ({ villaId: $('#b-villa').value, status: $('#b-status').value, from: $('#b-from').value, to: $('#b-to').value, cliente: $('#b-cliente').value.trim(), telefono: $('#b-tel').value.trim() || null, email: $('#b-mail').value.trim().toLowerCase() || null, ...occLeggi(), note: $('#b-note').value.trim(), color: colorTouched ? color : null, earlyIn: $('#b-early').checked, lateOut: $('#b-late').checked,
      acquistoDi: acqDi,
      scadenzaOpzione: conScad($('#b-status').value) && $('#b-scad').value ? $('#b-scad').value : null,
      agenziaId: $('#b-ag') ? $('#b-ag').value || null : (b.agenziaId || null),
      agenziaPerc: $('#b-ag') && $('#b-ag').value ? ($('#b-ag').value === b.agenziaId && typeof b.agenziaPerc === 'number' ? b.agenziaPerc : (() => { const a = agenzie().find(x => x.id === $('#b-ag').value); return a ? Number(a.perc) || 0 : null; })()) : null,
      pagatoDal: $('#b-pag').checked && $('#b-status').value !== 'vuoto' && $('#b-pag-from').value ? $('#b-pag-from').value : null, pagatoAl: $('#b-pag').checked && $('#b-status').value !== 'vuoto' && $('#b-pag-to').value ? $('#b-pag-to').value : null, prezzoVendita: money('#b-sale'), ospiti: Number(String($('#b-osp').value).replace(/\D/g, '')) || null, prezzoAcquisto: money('#b-buy'), deposito: money('#b-dep'), pulizia: $('#b-pulizia') ? $('#b-pulizia').checked : !!b.pulizia, cuoco: $('#b-cuoco') ? $('#b-cuoco').checked : !!b.cuoco, transfer: $('#b-transfer') ? $('#b-transfer').checked : !!b.transfer, serviziDett: readSrv(), servizi: $$('#bform [data-srv]').filter(c => c.checked).map(c => c.dataset.srv).concat((b.servizi || []).filter(k => !servizi().some(x => x.key === k))) });
    function money(sel) { const v = S.parseMoney($(sel).value); return typeof v === 'number' ? v : null; }
    const num = el => { const v = S.parseMoney(el.value); return typeof v === 'number' ? v : null; };
    // dettagli dei servizi: tengo anche quelli di servizi non spuntati o non più in elenco, così non si perdono
    // riepilogo del prezzo al cliente: affitto + servizi "nel totale" (prezzo unico) e servizi quotati a parte
    function pcli() { const el = $('#b-pcli'); if (!el) return; const totU = money('#b-tot'); const tot = [], sep = [], inc = [];
      $$('#bform .srv-item').forEach(it => { if (!it.querySelector('.srv-cb').checked) return; const lb = it.querySelector('.flag b').textContent; const car = (it.querySelector('.srv-mode .on') || { dataset: {} }).dataset.car || 'parte';
        if (car !== 'parte') { inc.push(lb); return; } const v = num(it.querySelector('[data-sv]')) || 0, q = (it.querySelector('.srv-quota .on') || { dataset: {} }).dataset.q || 'separato'; (q === 'totale' ? tot : sep).push([lb, v]); });
      const sm = l => l.reduce((t, x) => t + x[1], 0);
      // affitto della villa = totale unico − servizi nel totale (è il dato salvato in prezzoVendita)
      const aff = totU === null ? null : Math.max(0, totU - sm(tot)); $('#b-sale').value = aff === null ? '' : fmtNum(aff);
      if (totU === null && !sep.length) { el.innerHTML = totU === null && tot.length ? '<small class="note">Scrivi il totale unico: l\'affitto si calcola togliendo i servizi nel totale.</small>' : ''; return; }
      const r = (l, v, c) => `<div class="${c || ''}"><span>${l}</span><b>${v}</b></div>`;
      el.innerHTML = r('Totale unico', totU === null ? '—' : esc(S.money(totU)), 'pc-g')
        + r('di cui affitto villa', aff === null ? '—' : esc(S.money(aff)), 'pc-s') + tot.map(x => r('di cui ' + esc(x[0]), esc(S.money(x[1])), 'pc-s')).join('')
        + (totU !== null && sm(tot) > totU ? '<div class="pc-err">I servizi nel totale superano il totale unico</div>' : '')
        + (sep.length ? r('+ Voci separate', esc(S.money(sm(sep))), 'pc-g') + sep.map(x => r(esc(x[0]), esc(S.money(x[1])), 'pc-s')).join('') : '')
        + r('= Prezzo al cliente', esc(S.money((totU || 0) + sm(sep))), 'pc-t')
        + (inc.length ? `<div class="pc-n"><small class="note">Inclusi senza costo per il cliente: ${inc.map(esc).join(', ')}</small></div>` : ''); }
    $('#bform').addEventListener('input', () => pcli()); $('#bform').addEventListener('change', () => pcli()); $('#bform').addEventListener('click', e => { if (e.target.closest('.srv-mode')) setTimeout(pcli, 0); });
    setTimeout(pcli, 0);
    function readSrv() {
      const out = JSON.parse(JSON.stringify(b.serviziDett || {}));
      $$('#bform .srv-item').forEach(it => {
        const k = it.dataset.sk; const cb = it.querySelector('.srv-cb');
        const car = (it.querySelector('.srv-mode .on') || {}).dataset ? it.querySelector('.srv-mode .on').dataset.car : 'parte';
        const qq = it.querySelector('.srv-quota .on'); const d = { carico: car, incluso: car !== 'parte', acquisto: num(it.querySelector('[data-sa]')), vendita: num(it.querySelector('[data-sv]')), quota: car === 'parte' ? (qq ? qq.dataset.q : 'separato') : null, orePreviste: it.querySelector('[data-so]') ? it.querySelector('[data-so]').value.trim() || null : (((b.serviziDett || {})[k] || {}).orePreviste || null), ore: it.querySelector('[data-sh]') ? (h => h !== '' && Number(h) >= 0 ? Number(h) : null)(String(it.querySelector('[data-sh]').value).trim().replace(',', '.')) : (((b.serviziDett || {})[k] || {}).ore ?? null), note: it.querySelector('[data-sn]').value.trim() };
        if (!cb.checked && d.acquisto === null && d.vendita === null && !d.note) delete out[k]; else out[k] = d;
      });
      return out;
    }
    $$('#bform .srv-item').forEach(it => {
      // prezzi predefiniti (Impostazioni → Servizi e inclusioni): riempiono solo le caselle vuote
      const k = it.dataset.sk; const def = Object.assign({}, ((settings().prezziServizi || {})[k]) || {}); const defA = (data().serviziAcquisto || {})[k];
      // prezzi adattati alla villa e agli ospiti (Impostazioni → Prezzi variabili)
      const optV = acq => ({ villa: data().villas.find(z => z.id === $('#b-villa').value), ospiti: Number(String($('#b-osp').value).replace(/\D/g, '')) || 0, ore: (it.querySelector('[data-sh]') || {}).value, acq: acq ? (data().serviziAcquisto || {}) : null });
      const riempi = () => { const v = it.querySelector('[data-sv]'), a = it.querySelector('[data-sa]'), x0 = read(), n0 = x0.from && x0.to ? S.diffDays(x0.from, x0.to) : 0;
        const pv = S.srvPrezzoV(settings(), k, def.vendita, n0, optV()), pa = S.srvPrezzoV(settings(), k, defA, n0, optV(true));
        if (!v.value.trim() && typeof pv === 'number') v.value = fmtNum(pv);
        if (canAcq() && !a.value.trim() && typeof pa === 'number') a.value = fmtNum(pa); };
      // a carico di: Esmeralda (solo il costo), a parte (costo e vendita, sommati al prezzo), proprietario (niente)
      const modo = car => { it.querySelectorAll('.srv-mode button').forEach(z => z.classList.toggle('on', z.dataset.car === car));
        it.querySelector('.srv-prices').hidden = car === 'proprietario' || (car === 'esmeralda' && !canAcq()); it.querySelector('.srv-vend').hidden = car !== 'parte';
        it.querySelector('.srv-quota').hidden = car !== 'parte'; const cn = it.querySelector('.srv-carnota'); cn.hidden = car === 'parte'; cn.textContent = car === 'proprietario' ? 'A carico del proprietario' : 'A carico di Esmeralda (omaggio al cliente)'; if (car !== 'proprietario') riempi(); };
      it.querySelector('.srv-cb').addEventListener('change', e => { it.classList.toggle('on', e.target.checked); it.querySelector('.srv-det').hidden = !e.target.checked;
        if (e.target.checked && !(b.serviziDett || {})[k]) { const vl = data().villas.find(z => z.id === $('#b-villa').value); const fr = $('#b-from').value, to = $('#b-to').value, tr = fr && to ? S.tarDaNotti(S.diffDays(fr, to)) : null; modo(S.caricoDef(settings(), vl, k, tr)); const q0 = S.quotaTarDi(settings(), k, tr); it.querySelectorAll('.srv-quota [data-q]').forEach(z => z.classList.toggle('on', z.dataset.q === q0)); pcli(); } check(); });
      const sh = it.querySelector('[data-sh]'); if (sh) sh.addEventListener('input', () => check());
      it.querySelector('.srv-mode').addEventListener('click', e => { const bt = e.target.closest('button'); if (!bt) return; modo(bt.dataset.car); check(); });
      it.querySelector('.srv-quota').addEventListener('click', e => { const bt = e.target.closest('[data-q]'); if (!bt) return; it.querySelectorAll('.srv-quota [data-q]').forEach(z => z.classList.toggle('on', z === bt)); pcli(); });
    });
    // servizi "Early check-in" / "Late check-out" collegati alle caselle della prenotazione (#b-early, #b-late): spuntandone uno si spunta l'altro, e togliendolo si toglie
    [[/early\s*-?\s*check/i, '#b-early'], [/late\s*-?\s*check/i, '#b-late']].forEach(([re, sel]) => { const fl = $(sel); if (!fl) return;
      const it = $$('#bform .srv-item').find(z => re.test((z.querySelector('.flag b') || {}).textContent || '')); if (!it) return; const cb = it.querySelector('.srv-cb');
      if (fl.checked && !cb.checked) { cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); } else if (cb.checked && !fl.checked) fl.checked = true;
      fl.addEventListener('change', () => { if (cb.checked !== fl.checked) { cb.checked = fl.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); } });
      cb.addEventListener('change', () => { if (fl.checked !== cb.checked) { fl.checked = cb.checked; fl.dispatchEvent(new Event('change', { bubbles: true })); } }); });
    // servizi con prezzo settimanale (Impostazioni): calcolo sulle notti del soggiorno, con "Usa questi" per riscrivere i prezzi
    const srvCalc = n => { $$('#bform .srv-item').forEach(it => { const k = it.dataset.sk, el = it.querySelector('[data-sc]'); if (!el) return;
      const u = S.srvUnita(settings(), k), pr = it.querySelector('.srv-prices');
      const dS = (settings().prezziServizi || {})[k] || {}, varia = !!((dS.regola && dS.regola.tipo) || (dS.loc && Object.keys(dS.loc).length) || S.isOre(settings(), k));
      if ((u.unita === 'soggiorno' && !varia) || !pr || pr.hidden || !it.classList.contains('on')) { el.hidden = true; return; }
      const def = (settings().prezziServizi || {})[k] || {}, defA = (data().serviziAcquisto || {})[k];
      const oV = acq => ({ villa: data().villas.find(z => z.id === $('#b-villa').value), ospiti: Number(String($('#b-osp').value).replace(/\D/g, '')) || 0, ore: (it.querySelector('[data-sh]') || {}).value, acq: acq ? (data().serviziAcquisto || {}) : null });
      const v = S.srvPrezzoV(settings(), k, def.vendita, n, oV()), a = canAcq() ? S.srvPrezzoV(settings(), k, defA, n, oV(true)) : null;
      const sw = S.srvSettimane(n), sett = String(Math.round(sw * 100) / 100).replace('.', ','), dopo = Math.round((sw - 1) * 100) / 100;
      el.hidden = false;
      const mt = u.giornaliero ? ` × ${S.srvGiorniK(settings(), k, n)} gg` : u.settimanale ? ` × ${sett} sett.` : '', hOre = (it.querySelector('[data-sh]') || {}).value;
      const oreTxt = () => { const r = S.oreCalc(settings(), k, n, oV(canAcq())), rv = S.oreCalc(settings(), k, n, oV()); return 'Personale: ' + rv.righe.map((z, i) => `${esc(z.it)} ${canAcq() && r.righe[i].ah != null ? fmtNum(r.righe[i].ah) + ' / ' : ''}${z.vh != null ? fmtNum(z.vh) : '?'} ${rv.giorn ? rv.lbl : `€/h × ${z.ore != null ? fmtNum(z.ore) : '?'} h`}${mt}`).join(' + ') + ` (${rv.perCamere ? rv.camere + ' camere' : rv.ospiti + ' ospiti'})`; };
      el.innerHTML = `${S.isOre(settings(), k) ? oreTxt() : u.orario ? `Prezzo all'ora × ${String(hOre || ((settings().prezziServizi || {})[k] || {}).ore || 1).replace('.', ',')} h` : u.giornaliero ? `Prezzo al giorno × ${S.srvGiorniK(settings(), k, n)} giorni (${n} notti + 1)` : u.settimanale ? `Prezzo settimanale: ${sett} sett.${n > 0 ? ` (${n} notti)` : ''} = 1ª settimana${dopo > 0 ? ` + ${String(dopo).replace('.', ',')} × ${String(u.coeff).replace('.', ',')}` : ''}` : 'Prezzo per questa villa e questi ospiti'}${v != null || a != null ? ` = ${a != null ? 'acquisto ' + fmtNum(a) + ' € · ' : ''}${v != null ? 'vendita ' + fmtNum(v) + ' €' : ''} <button type="button" class="btn small" data-scu>Usa questi</button>` : ''}`;
      const bu = el.querySelector('[data-scu]'); if (bu) bu.onclick = () => { if (v != null) it.querySelector('[data-sv]').value = fmtNum(v); if (a != null && it.querySelector('[data-sa]')) it.querySelector('[data-sa]').value = fmtNum(a); check(); }; }); };
    // regola: check-out e check-in possono cadere nello stesso giorno (massimo 2 affitti in quel giorno);
    // se due affitti condividono anche una sola notte il salvataggio è bloccato.
    let blocked = false;
    const check = () => { pcli();
      const x = read(); const n = x.from && x.to ? S.diffDays(x.from, x.to) : 0; srvCalc(n);
      $('#b-nights').textContent = n > 0 ? `${n} notti · ${S.dmy(x.from)} → ${S.dmy(x.to)}` : 'Il check-out deve essere dopo il check-in.';
      // il vuoto per pieno non si scontra con gli affitti (anzi li contiene), solo con un altro vuoto per pieno
      const others = x.status === 'richiesta' ? [] : data().bookings.filter(o => o.id !== b.id && o.villaId === x.villaId && o.status !== 'richiesta' && (o.status === 'vuoto') === (x.status === 'vuoto'));
      const clash = others.filter(o => o.from < x.to && o.to > x.from);
      const swap = others.filter(o => o.to === x.from || o.from === x.to);
      const desc = o => `${o.cliente ? esc(o.cliente) : esc(statoLabel(o.status))} ${S.dm(o.from)} → ${S.dm(o.to)}`;
      // giorno di cambio non condivisibile se c'è un early check-in o un late check-out
      const swapBad = [];
      swap.forEach(o => {
        if (o.to === x.from && (x.earlyIn || o.lateOut)) swapBad.push(`${S.dmy(x.from)}: ${x.earlyIn ? 'questo affitto ha l\'early check-in' : ''}${x.earlyIn && o.lateOut ? ' e ' : ''}${o.lateOut ? desc(o) + ' ha il late check-out' : ''}`);
        if (o.from === x.to && (x.lateOut || o.earlyIn)) swapBad.push(`${S.dmy(x.to)}: ${x.lateOut ? 'questo affitto ha il late check-out' : ''}${x.lateOut && o.earlyIn ? ' e ' : ''}${o.earlyIn ? desc(o) + ' ha l\'early check-in' : ''}`);
      });
      // giorni pagati al proprietario: quante notti, e quali restano libere (pagate ma senza affitto)
      let pagBad = false;
      const isV = x.status === 'vuoto';
      $('.b-pag-flag').hidden = isV; $('#b-pag-box').hidden = isV || !$('#b-pag').checked;
      if (!isV && $('#b-pag').checked) {
        const pn = x.pagatoDal && x.pagatoAl ? S.diffDays(x.pagatoDal, x.pagatoAl) : 0;
        if (pn <= 0) { pagBad = true; $('#b-pag-info').innerHTML = '<div class="warn err">La fine del periodo pagato deve essere dopo l\'inizio.</div>'; }
        else { const lib = pagatiLiberi(Object.assign({ id: b.id }, x));
          $('#b-pag-info').innerHTML = `<p class="note">Pagate al proprietario <b>${pn} notti</b> · prenotate dal cliente <b>${Math.max(0, n)} notti</b>.</p>`
            + (lib.length ? `<div class="warn"><b>${nottiDi(lib)} ${nottiDi(lib) === 1 ? 'notte pagata e libera' : 'notti pagate e libere'}:</b> ${lib.map(r => S.dm(r.from) + ' → ' + S.dm(r.to)).join(', ')}. Nel calendario sono evidenziate in arancione.</div>` : '<div class="warn ok">Tutte le notti pagate sono occupate.</div>'); }
      }
      blocked = clash.length > 0 || swapBad.length > 0 || pagBad;
      const vInfo = isV && n > 0 ? (() => { const lib = pagatiLiberi(Object.assign({ id: b.id }, x)); return `<div class="warn b-vuoto"><b>Vuoto per pieno:</b> villa pagata al proprietario per ${n} ${n === 1 ? 'notte' : 'notti'}${lib.length ? `, ${nottiDi(lib) === n ? 'tutte ancora libere' : nottiDi(lib) + ' ancora libere'}` : ', tutte affittate'}. Nel calendario i giorni liberi sono in arancione: un clic sopra inserisce l'affitto del cliente con acquisto unico (l'acquisto resta in questa).</div>`; })() : '';
      $('#b-warn').innerHTML = clash.length
        ? `<div class="warn err"><b>Non disponibile.</b> Oltre al giorno di cambio coincidono altri giorni con ${clash.map(desc).join(', ')}.</div>`
        : swapBad.length ? `<div class="warn err"><b>Giorno di cambio non disponibile.</b> ${swapBad.join('; ')}.</div>`
        : swap.length ? `<div class="warn ok">Coincide solo il giorno di cambio con ${swap.map(desc).join(', ')}.</div>` : '';
      // ND da listino: avviso (non blocca)
      const vv = villaById(x.villaId);
      const ndHit = vv && n > 0 ? ndSpans(vv, ui.tariff).filter(s => s.from < x.to && s.to > x.from) : [];
      if (vInfo) $('#b-warn').innerHTML += vInfo;
      if (!clash.length && !swapBad.length && ndHit.length) $('#b-warn').innerHTML += `<div class="warn">Il listino segna ND dal ${ndHit.map(s => S.dm(s.from) + ' al ' + S.dm(s.to)).join(', ')}. Puoi salvare se la villa è stata confermata.</div>`;
      // prezzi
      const li = n > 0 ? listinoFor(vv, x.from, x.to) : null;
      $('#b-tot').placeholder = li ? fmtNum(li.sale) : '';
      $('#b-buy').placeholder = li && li.net ? fmtNum(li.net) : '';
      const sv = srvTot(x); const hasSv = sv.vendita || sv.acquisto;
      const mg = typeof x.prezzoVendita === 'number' && typeof x.prezzoAcquisto === 'number' ? x.prezzoVendita + sv.vendita - x.prezzoAcquisto - sv.acquisto : null;
      const totV = typeof x.prezzoVendita === 'number' ? x.prezzoVendita + sv.vendita : null;
      if ($('#b-ag-n')) { const x0 = read(); const c = commAgenzia(Object.assign({}, b, x0, { serviziDett: x0.serviziDett || b.serviziDett }));
        $('#b-ag-n').innerHTML = !c ? 'Scegli l\'agenzia che ha portato il cliente: si calcola quanto le spetta.' : c.importo === null ? 'Inserisci la vendita concordata per calcolare la commissione.'
          : `Da riconoscere all'agenzia: <b>${S.money(c.importo)}</b> = ${String(Math.round(c.perc * 1000) / 10).replace('.', ',')}% di ${S.money(Math.round(c.base))}. Si registra come spesa dal riepilogo della prenotazione.`; }
      $('#b-hint').innerHTML = [
        li ? `Listino: <b>${S.money(li.sale)}</b>${li.net ? ` · netto ${S.money(li.net)}` : ''} <span class="muted">(${esc(li.label)})</span>${ro ? '' : ' <button type="button" class="btn small" id="b-uselist">Usa listino</button>'}` : '<span class="muted">Nessun prezzo di listino per queste date esatte.</span>',
        hasSv ? `Servizi a parte: vendita <b>${S.money(sv.vendita)}</b>${canAcq() ? ` · acquisto ${S.money(sv.acquisto)}` : ''}${totV !== null ? ` · <b>Totale cliente ${S.money(totV)}</b>` : ''}` : '',
        mg !== null && canAcq() ? `Guadagno${hasSv ? ' con i servizi' : ''}: <b>${S.money(mg)}</b>${totV ? ` (${Math.round(mg / totV * 1000) / 10}%)` : ''}` : ''
      ].filter(Boolean).join('<br>');
      const sh = $('#b-srv-hint'); if (sh) sh.innerHTML = hasSv ? `Servizi a parte: vendita <b>${S.money(sv.vendita)}</b>${canAcq() ? ` · acquisto ${S.money(sv.acquisto)}` : ''} · si sommano al prezzo dell'affitto.` : '';
      const ul = $('#b-uselist'); if (ul) ul.onclick = () => { $('#b-tot').value = fmtNum(li.sale); if (li.net) $('#b-buy').value = fmtNum(li.net); check(); };
      const sb = $('#b-save'); if (sb) sb.disabled = !(n > 0) || blocked;
      paint();
    };
    if ($('#b-acq-open')) $('#b-acq-open').onclick = () => { const id = $('#b-acq-open').dataset.id; try { dlg.close(); } catch (_) {} openBooking({ id }); };
    if ($('#b-acq-off')) $('#b-acq-off').onclick = () => { acqDi = null; $('#b-acq-un').outerHTML = '<div class="warn">Scollegata: salva per confermare. Ora puoi scrivere un acquisto proprio.</div>'; const bb = $('#b-buy'); bb.disabled = false; bb.placeholder = ''; check(); };
    // attivando i giorni pagati si parte dalle date del cliente
    $('#b-pag').addEventListener('change', e => { if (e.target.checked) { if (!$('#b-pag-from').value) $('#b-pag-from').value = $('#b-from').value; if (!$('#b-pag-to').value) $('#b-pag-to').value = $('#b-to').value; } });
    f.addEventListener('input', check); f.addEventListener('change', check); check();
    if (existing && store.mode === 'online' && window.SDBSpese && canSee('prenotazioni')) {
      const drawSp = () => {
        const el = $('#b-spese'); if (!el) return;
        if (!spese.ready) { el.innerHTML = ''; return; }
        const t = window.SDBSpese.totaleBooking(spese.list, data().bookings, b.id);
        el.innerHTML = `<div class="sp-inline"><span>Spese: <b>${window.SDBSpese.euro(t.tot)}</b> · ${t.n} ${t.n === 1 ? 'scontrino' : 'scontrini'}</span>${t.n ? '<button type="button" class="btn small" id="b-spese-go">Vedi spese</button>' : ''}</div>`;
        const g = $('#b-spese-go'); if (g) g.onclick = () => { dlg.close(); goSpese({ spVilla: b.villaId, spPren: b.id, spPeriodo: 'tutto' }); };
      };
      drawSp(); speseHooks.add(drawSp);
    }
    $('#b-cancel').addEventListener('click', () => dlg.close());
    f.addEventListener('submit', e => {
      e.preventDefault(); if (ro) return; check(); const x = read(); if (!(S.diffDays(x.from, x.to) > 0) || blocked) return;
      store.upsertBooking(Object.assign(b, x));
      const accBoxes = $$('[data-bacc]', dlg);
      if (accBoxes.length) {
        const l = JSON.parse(JSON.stringify(data().assegnazioni || [])); let changed = false;
        accBoxes.forEach(cb => { if (cb.disabled) return; let ac = l.find(z => z.email === cb.dataset.bacc);
          if (!ac) { if (!cb.checked) return; const u = accScontrini().find(z => z.email === cb.dataset.bacc); ac = { email: cb.dataset.bacc, nome: (u && u.nome) || '', ville: [], prenotazioni: [] }; l.push(ac); } ac.prenotazioni = ac.prenotazioni || []; const has = ac.prenotazioni.includes(b.id); if (cb.checked && !has) { ac.prenotazioni.push(b.id); changed = true; } if (!cb.checked && has) { ac.prenotazioni = ac.prenotazioni.filter(z => z !== b.id); changed = true; } });
        if (changed) store.setAssegnazioni(l);
      }
      dlg.close(); toast(existing ? 'Periodo aggiornato' : 'Periodo inserito');
      if (typeof init.onSaved === 'function') { try { init.onSaved(Object.assign({}, b)); } catch (_) {} }
      route();
    });
    const del = $('#b-del');
    if (del) del.addEventListener('click', () => {
      // la principale di un acquisto unico non si elimina finché ci sono prenotazioni collegate
      const coll = data().bookings.filter(x => x.acquistoDi === b.id);
      if (coll.length) { $('#b-confirm').innerHTML = `<div class="warn err">Questa prenotazione ha l'acquisto unico dal proprietario anche per ${coll.map(x => esc(x.cliente || statoLabel(x.status)) + ' ' + S.dm(x.from) + ' → ' + S.dm(x.to)).join(', ')}. Prima scollega o elimina ${coll.length === 1 ? 'quella prenotazione' : 'quelle prenotazioni'}.</div>`; return; }
      // una prenotazione con scontrini non si cancella: prima si spostano gli scontrini su un'altra prenotazione o si eliminano
      if (store.mode === 'online' && window.SDBSpese && store.listenScontrini) {
        const msg = h => { $('#b-confirm').innerHTML = `<div class="warn err">${h}</div>`; };
        if (spese.error || !canSee('prenotazioni')) { msg('Non posso controllare se questa prenotazione ha scontrini, quindi non la elimino. Chiedi a chi vede la pagina Prenotazioni.'); return; }
        if (!spese.ready) { msg('Sto controllando gli scontrini di questa prenotazione: riprova tra un attimo.'); return; }
        const t = window.SDBSpese.totaleBooking(spese.list, data().bookings, b.id);
        if (t.n) {
          msg(`Questa prenotazione ha <b>${t.n} ${t.n === 1 ? 'scontrino' : 'scontrini'}</b> (${window.SDBSpese.euro(t.tot)}): non si può eliminare. Prima sposta ${t.n === 1 ? 'lo scontrino' : 'gli scontrini'} su un'altra prenotazione (Modifica → Prenotazione) oppure elimina${t.n === 1 ? 'lo' : 'li'}. <button type="button" class="btn small" id="b-del-sp">Apri le spese</button>`);
          $('#b-del-sp').onclick = () => { dlg.close(); goSpese({ spPren: b.id }); };
          return;
        }
      }
      $('#b-confirm').innerHTML = `<div class="confirm-bar">Eliminare questo periodo? <button type="button" class="btn small danger solid" id="b-del-ok">Elimina</button><button type="button" class="btn small" id="b-del-no">No</button></div>`;
      $('#b-del-ok').addEventListener('click', () => { store.removeBooking(b.id); dlg.close(); toast('Periodo eliminato'); route(); });
      $('#b-del-no').addEventListener('click', () => { $('#b-confirm').innerHTML = ''; });
    });
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(() => (existing ? $('#b-cliente') : $('#b-status')).focus(), 30);
  }

  /* =====================================================================
     ELENCO VILLE
     ===================================================================== */
  function weeklyRange(v) {
    const n = (settings().periods.settimanale || []).length; const vals = [];
    for (let i = 0; i < n; i++) { const p = S.priceAt(v, 'settimanale', i, 'listino'); if (typeof p === 'number') vals.push(p); }
    if (!vals.length) return '';
    const mn = Math.min(...vals), mx = Math.max(...vals);
    return mn === mx ? S.money(mn) : `${S.short(mn)} – ${S.short(mx)}`;
  }
  const LOC_TONES = ['--m1', '--m2', '--m3', '--m4', '--m5', '--m6'];
  function villaStats(v) {
    const st = settings(); const wk = S.periodsFor(st, v, 'settimanale');
    const bks = data().bookings.filter(b => b.villaId === v.id);
    let free = 0, nd = 0, booked = 0;
    const prices = wk.map((p, i) => {
      const pr = S.priceAt(v, 'settimanale', i, 'listino');
      const busy = bks.some(b => blocks(b.status) && b.from < p.to && b.to > p.from && S.diffDays(b.from > p.from ? b.from : p.from, b.to < p.to ? b.to : p.to) >= 3);
      if (pr === 'ND') nd++; else if (busy) booked++; else free++;
      return { pr, busy };
    });
    return { prices, free, nd, booked, bks, total: wk.length };
  }
  const ICON = {
    ospiti: '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><circle cx="12" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    camere: '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M3 18V7m0 6h18v5M7 13V10h5v3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    bagni: '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM7 12V6a2 2 0 0 1 4 0" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    area: '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
  };
  function viewVillas() {
    const locs = locations();
    const sortOpts = [['name', 'Nome A–Z'], ['priceAsc', 'Prezzo più basso'], ['priceDesc', 'Prezzo più alto'], ['guests', 'Più ospiti'], ['free', 'Più settimane libere']];
    if (!ui.vsort || ui.vsort === 'order') ui.vsort = 'name'; ui.vloc = ui.vloc || ''; ui.vlist = ui.vlist || '';
    main.innerHTML = `<div class="page"><div class="wrap">
      <div class="head"><div><h1>Ville</h1><div class="sub" id="vl-sub"></div></div>
        <div class="actions">${isFull() ? '<button class="btn primary" id="vl-add">+ Nuova villa</button>' : ''}</div></div>
      <div class="vl-tools">
        <input type="search" id="vl-q" placeholder="Cerca per nome, proprietario, zona" value="${esc(ui.q)}">
        <label class="field vl-sort"><span>Ordina</span><select id="vl-sort">${sortOpts.map(([k, l]) => `<option value="${k}" ${ui.vsort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <div class="fav-bar" id="vl-lists"></div>
      <div class="fav-bar" id="vl-share" hidden></div>
      <div class="loc-chips" id="vl-locs">
        <button type="button" data-l="" class="${!ui.vloc ? 'on' : ''}">Tutte le zone</button>
        ${locs.map((l, i) => `<button type="button" data-l="${esc(l)}" class="${ui.vloc === l ? 'on' : ''}" style="--tone:var(${LOC_TONES[i % 6]})"><i></i>${esc(l)} <em>${data().villas.filter(v => String(v.location || '').trim().toUpperCase() === l).length}</em></button>`).join('')}
      </div>
      <div class="vcards" id="vl-body"></div>
    </div></div>`;
    const body = $('#vl-body');
    const st = settings(); const total = S.diffDays(st.seasonStart, st.seasonEnd) + 1;
    const drawLists = () => {
      const ls = favLists();
      if (ui.vlist && !ls.some(l => l.id === ui.vlist)) ui.vlist = '';
      const cur = ls.find(l => l.id === ui.vlist);
      $('#vl-lists').innerHTML = `<span class="fav-lbl">Elenchi preferiti</span>
        <button type="button" data-fl="" class="fav-chip ${!ui.vlist ? 'on' : ''}">Tutte le ville</button>
        ${ls.map(l => `<button type="button" data-fl="${esc(l.id)}" class="fav-chip ${ui.vlist === l.id ? 'on' : ''}">${HEART(true)}${esc(l.nome)} <em>${(l.ville || []).length}</em></button>`).join('')}
        <button type="button" class="fav-chip add" id="fl-new">+ Nuovo elenco</button>
        ${cur ? `<span class="fav-tools"><button type="button" class="btn small" id="fl-ren">Rinomina</button><button type="button" class="btn small danger" id="fl-del">Elimina elenco</button></span>` : ''}
        <div id="fl-edit" class="fav-edit" hidden></div>`;
      const edit = $('#fl-edit');
      const ask = (label, val, ok) => {
        edit.hidden = false;
        edit.innerHTML = `<input id="fl-in" value="${esc(val)}" placeholder="Nome dell'elenco"><button type="button" class="btn small primary" id="fl-ok">${label}</button><button type="button" class="btn small" id="fl-no">Annulla</button>`;
        const inp = $('#fl-in'); inp.focus(); inp.select();
        const go = () => { const n = inp.value.trim(); if (!n) { inp.focus(); return; } ok(n); };
        $('#fl-ok').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
        $('#fl-no').onclick = () => { edit.hidden = true; };
      };
      $('#fl-new').onclick = () => ask('Crea', '', n => { const id = S.uid('l'); store.setPreferiti(favLists().concat([{ id, nome: n, ville: [] }])); ui.vlist = id; saveUI(); drawLists(); draw(); toast('Elenco creato: tocca il cuore sulle ville per aggiungerle'); });
      const ren = $('#fl-ren'); if (ren) ren.onclick = () => ask('Salva', cur.nome, n => { store.setPreferiti(favLists().map(l => l.id === cur.id ? Object.assign({}, l, { nome: n }) : l)); drawLists(); });
      const del = $('#fl-del'); if (del) del.onclick = () => {
        edit.hidden = false;
        edit.innerHTML = `<span>Eliminare l'elenco <b>${esc(cur.nome)}</b>? Le ville restano, si toglie solo l'elenco.</span><button type="button" class="btn small danger solid" id="fl-dok">Elimina</button><button type="button" class="btn small" id="fl-no">Annulla</button>`;
        $('#fl-dok').onclick = () => { store.setPreferiti(favLists().filter(l => l.id !== cur.id)); ui.vlist = ''; saveUI(); drawLists(); draw(); };
        $('#fl-no').onclick = () => { edit.hidden = true; };
      };
    };
    // gruppi di condivisione (profili utente senza accesso completo, solo amministratori): filtra le ville condivise con un profilo, o con nessuno
    const shareProf = () => { const pm = data().profili || {}; return Object.keys(pm).filter(k => !pm[k].completo).sort((a, b) => String(pm[a].nome).localeCompare(String(pm[b].nome), 'it')).map(k => ({ id: k, nome: pm[k].nome || 'Profilo', ville: pm[k].ville || [] })); };
    const drawShare = () => {
      const box = $('#vl-share'); const ps = isAdmin() ? shareProf() : [];
      if (!ps.length) { box.hidden = true; ui.vshare = ''; return; }
      if (ui.vshare && ui.vshare !== '-' && !ps.some(p => p.id === ui.vshare)) ui.vshare = '';
      const ids = new Set(data().villas.map(v => v.id)); const condivise = new Set(ps.flatMap(p => p.ville));
      const nessuna = data().villas.filter(v => !condivise.has(v.id)).length;
      box.hidden = false;
      box.innerHTML = `<span class="fav-lbl">Gruppi di condivisione</span>
        <button type="button" data-sh="" class="fav-chip ${!ui.vshare ? 'on' : ''}">Tutte le ville</button>
        ${ps.map(p => `<button type="button" data-sh="${esc(p.id)}" class="fav-chip ${ui.vshare === p.id ? 'on' : ''}">${esc(p.nome)} <em>${p.ville.filter(id => ids.has(id)).length}</em></button>`).join('')}
        <button type="button" data-sh="-" class="fav-chip ${ui.vshare === '-' ? 'on' : ''}" title="Ville che non vede nessun profilo (solo gli amministratori e chi ha accesso completo)">Non condivise <em>${nessuna}</em></button>`;
    };
    const draw = () => {
      const q = $('#vl-q').value.trim().toLowerCase();
      const cur = favLists().find(l => l.id === ui.vlist);
      const sp = ui.vshare ? shareProf() : null; const spCur = sp && ui.vshare !== '-' ? sp.find(p => p.id === ui.vshare) : null;
      const spTutte = sp && ui.vshare === '-' ? new Set(sp.flatMap(p => p.ville)) : null;
      let list = sortedVillas().filter(v => (!q || `${v.name} ${v.location} ${v.proprietario} ${v.nomeReale}`.toLowerCase().includes(q)) && (!ui.vloc || String(v.location || '').trim().toUpperCase() === ui.vloc) && (!cur || (cur.ville || []).includes(v.id))
        && (!spCur || spCur.ville.includes(v.id)) && (!spTutte || !spTutte.has(v.id)))
        .map(v => ({ v, s: villaStats(v) }));
      const minP = x => { const n = x.s.prices.map(p => p.pr).filter(p => typeof p === 'number'); return n.length ? Math.min(...n) : null; };
      const maxP = x => { const n = x.s.prices.map(p => p.pr).filter(p => typeof p === 'number'); return n.length ? Math.max(...n) : null; };
      const cmp = {
        name: (a, b) => byName(a.v, b.v),
        priceAsc: (a, b) => (minP(a) ?? 1e12) - (minP(b) ?? 1e12),
        priceDesc: (a, b) => (maxP(b) ?? -1) - (maxP(a) ?? -1),
        guests: (a, b) => ((num(b.v.guests) ?? num(b.v.pax) ?? -1) - (num(a.v.guests) ?? num(a.v.pax) ?? -1)),
        free: (a, b) => b.s.free - a.s.free
      }[ui.vsort];
      list.sort(cmp);
      $('#vl-sub').textContent = `${list.length} ville${cur ? ' nell\'elenco ' + cur.nome : ''}${ui.vloc ? ' a ' + ui.vloc : ''} · prezzi di vendita settimanali`;
      body.innerHTML = list.length ? list.map(({ v, s }) => {
        const mn = minP({ s }), mx = maxP({ s });
        const area = v.indoorSqm ? (/mq|m2|m²/i.test(String(v.indoorSqm)) ? v.indoorSqm : v.indoorSqm + ' mq') : '';
        const statList = [[v.guests || v.pax, 'Ospiti', ICON.ospiti], [v.totalBedrooms || v.guestBedrooms, 'Camere da letto', ICON.camere], [v.bathrooms, 'Bagni', ICON.bagni], [area, 'Area', ICON.area]].filter(([x]) => x !== '' && x != null);
        const strip = ndSpans(v, 'settimanale').map(x => `<i class="ndseg" style="left:${S.diffDays(st.seasonStart, x.from) / total * 100}%;width:${S.diffDays(x.from, x.to) / total * 100}%"></i>`).join('')
          + s.bks.map(b => `<i style="background:${esc(bookingColor(b))};left:${(S.diffDays(st.seasonStart, b.from) + .5) / total * 100}%;width:${Math.max(S.diffDays(b.from, b.to), .5) / total * 100}%"></i>`).join('');
        const desc = String((!hiddenField('servizi') && v.servizi) || (!hiddenField('note') && v.note) || '').replace(/\s+/g, ' ').trim();
        const th = thumbs.map[v.id];
        const badge = [v.location, v.seafront && S.mareLabel(v.seafront)].filter(Boolean).map(x => String(x).trim()).join(', ');
        const fav = isFav(v.id);
        return `<article class="vcard" data-id="${esc(v.id)}" tabindex="0">
          <div class="vc-media">
            ${th && th.thumb ? `<img src="${esc(th.thumb)}" alt="${esc(v.name)}" loading="lazy">` : `<div class="vc-ph"><span>${esc(String(v.name || '?').trim().charAt(0))}</span><small>${store.mode === 'online' ? 'Aggiungi foto dalla scheda' : 'Nessuna foto'}</small></div>`}
            <button type="button" class="vc-heart${fav ? ' on' : ''}" data-act="fav" aria-label="${fav ? 'Nei preferiti' : 'Aggiungi ai preferiti'}" title="Preferiti">${HEART(fav)}</button>
            ${badge ? `<span class="vc-badge">${esc(badge)}</span>` : ''}
          </div>
          <div class="vc-body">
            <h3 class="vc-name">${esc(v.name)}</h3>
            <p class="vc-desc">${desc ? esc(desc) : (v.proprietario && !hiddenField('proprietario') ? 'Proprietario: ' + esc(v.proprietario) : isFull() ? 'Descrizione da completare' : '')}</p>
            ${statList.length ? `<div class="vc-stats2">${statList.map(([x, l, ic]) => `<div><span>${l}</span><b>${ic}${esc(x)}</b></div>`).join('')}</div>` : '<div class="vc-missing">Caratteristiche da completare</div>'}
            <hr>
            ${hiddenField('listino') ? '' : `<div class="vc-price2"><span>Affitto settimanale</span><b${mn === null ? ' class="missing"' : ''}>${mn === null ? 'Prezzi da inserire' : mn === mx ? S.money(mn) : `€ ${S.short(mn)} – ${S.short(mx)}`}</b></div>`}
            <div class="vc-avail"><div class="strip">${strip}</div><div class="vc-free"><b>${s.free}</b> settimane libere su ${s.total}${s.nd ? ` · <span class="ndtxt">${s.nd} ND</span>` : ''}</div></div>
          </div>
          <footer class="vc-foot">
            <button type="button" class="btn dark" data-act="open">Scheda ↗</button>
            ${canEdit() ? '<button type="button" class="btn" data-act="book">Prenota</button>' : ''}
            <button type="button" class="btn" data-act="cal">Calendario</button>
          </footer>
        </article>`;
      }).join('') : `<div class="empty">${cur ? 'Questo elenco è vuoto: tocca il cuore su una villa per aggiungerla.' : 'Nessuna villa trovata.'}</div>`;
    };
    drawLists(); drawShare(); draw();
    villasRedraw = () => { drawLists(); draw(); };
    let t; $('#vl-q').addEventListener('input', e => { ui.q = e.target.value; saveUI(); clearTimeout(t); t = setTimeout(draw, 100); });
    $('#vl-sort').addEventListener('change', e => { ui.vsort = e.target.value; saveUI(); draw(); });
    $('#vl-locs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ui.vloc = b.dataset.l; saveUI(); $$('#vl-locs button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    $('#vl-lists').addEventListener('click', e => { const b = e.target.closest('[data-fl]'); if (!b) return; ui.vlist = b.dataset.fl; saveUI(); drawLists(); draw(); });
    $('#vl-share').addEventListener('click', e => { const b = e.target.closest('[data-sh]'); if (!b) return; ui.vshare = b.dataset.sh; saveUI(); drawShare(); draw(); });
    const go = e => {
      const c = e.target.closest('.vcard'); if (!c) return;
      const act = e.target.closest('[data-act]'); const v = villaById(c.dataset.id);
      if (act && act.dataset.act === 'fav') { e.stopPropagation(); openFav(v.id, () => { drawLists(); draw(); }); return; }
      if (act && act.dataset.act === 'book') { openBooking(Object.assign({ villaId: v.id }, julyWeek(v))); return; }
      if (act && act.dataset.act === 'cal') { ui.q = v.name; saveUI(); location.hash = 'disponibilita'; return; }
      location.hash = 'villa-' + c.dataset.id;
    };
    body.addEventListener('click', go);
    body.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('vcard')) go(e); });
    if ($('#vl-add')) $('#vl-add').addEventListener('click', newVilla);
  }

  /* ---------- Vendita: ville con un prezzo di vendita dell'immobile (campo realEstate) ---------- */
  // "4.200.000", "€ 4,2M", "4.2 mln", "850k" → euro; testo senza un prezzo ("NO", "-") → null: la villa non è in vendita
  function prezzoImmobile(x) {
    let t = String(x == null ? '' : x).trim().toLowerCase(); if (!t) return null;
    t = t.replace(/€|eur(o)?|\s/g, '');
    let mult = 1;
    const m = t.match(/^(.*?)(milioni|milione|mln|mio|m|k|mila)$/);
    if (m) { t = m[1]; mult = /^k|mila/.test(m[2]) ? 1e3 : 1e6; }
    if (mult > 1) t = t.replace(',', '.'); else t = t.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.');
    const n = Number(t); return isFinite(n) && n > 0 ? Math.round(n * mult) : null;
  }
  function viewVendita() {
    if (hiddenField('realEstate')) { main.innerHTML = '<div class="page"><div class="wrap"><div class="card"><p class="note">Il prezzo di vendita delle ville non è visibile per questo account.</p></div></div></div>'; return; }
    // solo le ville con un prezzo vero: "NO", "-" o altre note nel campo non contano
    const tutte = sortedVillas().map(v => ({ v, p: prezzoImmobile(v.realEstate) })).filter(x => x.p != null);
    const locs = locations().filter(l => tutte.some(x => String(x.v.location || '').trim().toUpperCase() === l));
    const sortOpts = [['priceDesc', 'Prezzo più alto'], ['priceAsc', 'Prezzo più basso'], ['name', 'Nome A–Z'], ['mq', '€/mq più basso']];
    if (!sortOpts.some(o => o[0] === ui.vdSort)) ui.vdSort = 'priceDesc';
    if (ui.vdLoc && !locs.includes(ui.vdLoc)) ui.vdLoc = '';
    const mq = v => { const n = parseFloat(String(v.indoorSqm || '').replace(/\./g, '').replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
    const fmt = n => n >= 1e6 ? (n / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 2, useGrouping: 'always' }) + ' mln €' : S.money(n);
    main.innerHTML = `<div class="page"><div class="wrap">
      <div class="head"><div><h1>Vendita</h1><div class="sub" id="vd-sub"></div></div></div>
      <div class="vl-tools vd-tools">
        <input type="search" id="vd-q" placeholder="Cerca per nome, proprietario, zona" value="${esc(ui.vdQ || '')}">
        <label class="field"><span>Prezzo da</span><input id="vd-min" inputmode="numeric" placeholder="es. 2M" value="${esc(ui.vdMin || '')}"></label>
        <label class="field"><span>a</span><input id="vd-max" inputmode="numeric" placeholder="es. 5M" value="${esc(ui.vdMax || '')}"></label>
        <label class="field vl-sort"><span>Ordina</span><select id="vd-sort">${sortOpts.map(([k, l]) => `<option value="${k}" ${ui.vdSort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      ${locs.length > 1 ? `<div class="loc-chips" id="vd-locs">
        <button type="button" data-l="" class="${!ui.vdLoc ? 'on' : ''}">Tutte le zone</button>
        ${locs.map(l => `<button type="button" data-l="${esc(l)}" class="${ui.vdLoc === l ? 'on' : ''}" style="--tone:var(${LOC_TONES[locations().indexOf(l) % 6]})"><i></i>${esc(l)} <em>${tutte.filter(x => String(x.v.location || '').trim().toUpperCase() === l).length}</em></button>`).join('')}
      </div>` : ''}
      <div class="vcards" id="vd-body"></div>
    </div></div>`;
    const body = $('#vd-body');
    const draw = () => {
      const q = String(ui.vdQ || '').trim().toLowerCase();
      const lo = prezzoImmobile(ui.vdMin), hi = prezzoImmobile(ui.vdMax);
      const list = tutte.filter(({ v, p }) => (!q || `${v.name} ${v.codice} ${v.location} ${hiddenField('proprietario') ? '' : v.proprietario} ${hiddenField('nomeReale') ? '' : v.nomeReale}`.toLowerCase().includes(q))
        && (!ui.vdLoc || String(v.location || '').trim().toUpperCase() === ui.vdLoc)
        && (lo == null || (p != null && p >= lo)) && (hi == null || (p != null && p <= hi)));
      const pmq = x => x.p != null && mq(x.v) ? x.p / mq(x.v) : null;
      const cmp = {
        name: (a, b) => byName(a.v, b.v),
        priceAsc: (a, b) => (a.p ?? 1e15) - (b.p ?? 1e15) || byName(a.v, b.v),
        priceDesc: (a, b) => (b.p ?? -1) - (a.p ?? -1) || byName(a.v, b.v),
        mq: (a, b) => (pmq(a) ?? 1e15) - (pmq(b) ?? 1e15) || byName(a.v, b.v)
      }[ui.vdSort];
      list.sort(cmp);
      const nums = list.map(x => x.p).filter(p => p != null);
      const tot = nums.reduce((a, b) => a + b, 0);
      $('#vd-sub').textContent = tutte.length
        ? `${list.length} ${list.length === 1 ? 'villa' : 'ville'} in vendita${ui.vdLoc ? ' a ' + ui.vdLoc : ''}${nums.length ? ` · valore totale ${fmt(tot)} · da ${fmt(Math.min(...nums))} a ${fmt(Math.max(...nums))}` : ''}`
        : 'Nessuna villa ha ancora un prezzo di vendita';
      body.innerHTML = list.length ? list.map(({ v, p }) => {
        const area = v.indoorSqm ? (/mq|m2|m²/i.test(String(v.indoorSqm)) ? v.indoorSqm : v.indoorSqm + ' mq') : '';
        const statList = [[v.guests || v.pax, 'Ospiti', ICON.ospiti], [v.totalBedrooms || v.guestBedrooms, 'Camere da letto', ICON.camere], [v.bathrooms, 'Bagni', ICON.bagni], [area, 'Area', ICON.area]].filter(([x]) => x !== '' && x != null);
        const desc = String((!hiddenField('descrizione') && v.descrizione) || (!hiddenField('servizi') && v.servizi) || '').replace(/\s+/g, ' ').trim();
        const th = thumbs.map[v.id];
        const badge = [v.location, v.seafront && S.mareLabel(v.seafront)].filter(Boolean).map(x => String(x).trim()).join(', ');
        const m = mq(v);
        return `<article class="vcard" data-id="${esc(v.id)}" tabindex="0">
          <div class="vc-media">
            ${th && th.thumb ? `<img src="${esc(th.thumb)}" alt="${esc(v.name)}" loading="lazy">` : `<div class="vc-ph"><span>${esc(String(v.name || '?').trim().charAt(0))}</span><small>Nessuna foto</small></div>`}
            ${badge ? `<span class="vc-badge">${esc(badge)}</span>` : ''}
          </div>
          <div class="vc-body">
            <h3 class="vc-name">${esc(v.name)}${v.codice ? ` <small class="vd-cod">${esc(v.codice)}</small>` : ''}</h3>
            <p class="vc-desc">${desc ? esc(desc) : (v.proprietario && !hiddenField('proprietario') ? 'Proprietario: ' + esc(v.proprietario) : '')}</p>
            ${statList.length ? `<div class="vc-stats2">${statList.map(([x, l, ic]) => `<div><span>${l}</span><b>${ic}${esc(x)}</b></div>`).join('')}</div>` : '<div class="vc-missing">Caratteristiche da completare</div>'}
            <hr>
            <div class="vc-price2"><span>Prezzo di vendita</span><b>${p != null ? esc(S.money(p)) : esc(v.realEstate)}</b>${p != null && m ? `<small class="vd-mq">${esc(S.money(Math.round(p / m)))} al mq</small>` : ''}</div>
          </div>
          <footer class="vc-foot"><button type="button" class="btn dark" data-act="open">Scheda ↗</button></footer>
        </article>`;
      }).join('') : `<div class="empty">${tutte.length ? 'Nessuna villa con questi filtri.' : 'Scrivi il prezzo di vendita nel campo "Real estate (prezzo di vendita)" della scheda villa: la villa comparirà qui.'}</div>`;
    };
    draw();
    villasRedraw = draw;
    let t; $('#vd-q').addEventListener('input', e => { ui.vdQ = e.target.value; saveUI(); clearTimeout(t); t = setTimeout(draw, 100); });
    ['min', 'max'].forEach(k => $('#vd-' + k).addEventListener('input', e => { ui['vd' + (k === 'min' ? 'Min' : 'Max')] = e.target.value; saveUI(); clearTimeout(t); t = setTimeout(draw, 250); }));
    $('#vd-sort').addEventListener('change', e => { ui.vdSort = e.target.value; saveUI(); draw(); });
    const lc = $('#vd-locs'); if (lc) lc.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ui.vdLoc = b.dataset.l; saveUI(); $$('#vd-locs button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    const go = e => { const c = e.target.closest('.vcard'); if (c) location.hash = 'villa-' + c.dataset.id; };
    body.addEventListener('click', go);
    body.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('vcard')) go(e); });
  }

  function newVilla() {
    const st = settings();
    const order = Math.max(-1, ...data().villas.map(v => v.order ?? 0)) + 1;
    const v = { id: S.uid('v'), order, name: 'NUOVA VILLA', codice: '', realEstate: '', nomeReale: '', proprietario: '', indirizzo: '', servizi: '', note: '', location: '', seafront: '', indoorSqm: '', outdoorSqm: '', pax: '', guests: '', staff: '', totalBedrooms: '', guestBedrooms: '', staffBedrooms: '', doubleBedrooms: '', twinBedrooms: '', singleBedrooms: '', bathrooms: '', pool: '', gym: '', spa: '', parking: '', kitchens: '', linkSito: '', webBrochure: '', webBrochureAnonima: '', mediaProprietario: '', googleMaps: '', youtube: '', vimeo: '', psw: '', pricing: S.emptyPricing(st) };
    store.upsertVilla(v);
    location.hash = 'villa-' + v.id;
    setTimeout(() => { const n = $('[data-k="name"]'); if (n) { n.focus(); n.select(); } }, 50);
  }

  /* =====================================================================
     SCHEDA VILLA
     ===================================================================== */
  const FIELDS = {
    anagrafica: [['name', 'Nome'], ['codice', 'Codice (es. MRN-PRT)'], ['nomeReale', 'Nome reale'], ['proprietario', 'Proprietario'], ['realEstate', 'Real estate (prezzo di vendita)'], ['indirizzo', 'Indirizzo'], ['location', 'Location'], ['seafront', 'Seafront – Seaview']],
    caratteristiche: [['indoorSqm', 'Indoor mq'], ['outdoorSqm', 'Outdoor mq'], ['pax', 'Pax'], ['guests', 'N° ospiti'], ['staff', 'N° staff'], ['totalBedrooms', 'Camere totali'], ['guestBedrooms', 'Camere ospiti'], ['staffBedrooms', 'Camere staff'], ['doubleBedrooms', 'Matrimoniali'], ['twinBedrooms', 'Twin'], ['singleBedrooms', 'Singole'], ['bathrooms', 'Bagni'], ['pool', 'Piscina'], ['gym', 'Palestra'], ['spa', 'Spa'], ['parking', 'Parcheggio'], ['kitchens', 'Cucine']],
    link: [['linkSito', 'Link sito'], ['webBrochure', 'Web brochure'], ['webBrochureAnonima', 'Web brochure anonima'], ['mediaProprietario', 'Media proprietario'], ['googleMaps', 'Google Maps'], ['youtube', 'Video YouTube'], ['vimeo', 'Video Vimeo'], ['psw', 'Password']]
  };
  let villaTab = 'settimanale';
  const RIS_FIELDS = S.CAMPI_SCHEDA;
  const hiddenField = k => !isFull() && (ME().nascosti || S.CAMPI_NASCOSTI_DEFAULT).includes(k);

  function viewVilla(id) {
    const v0 = villaById(id);
    if (!v0) { main.innerHTML = `<div class="page"><div class="wrap"><a class="crumb" href="#ville">← Ville</a><p>Questa villa non esiste più.</p></div></div>`; return; }
    let v = JSON.parse(JSON.stringify(v0));
    const st = settings();
    // profilo limitato: scheda in sola lettura; senza prezzi di acquisto c'è solo il listino di vendita
    const ro = !isFull();
    if (!ro && !v.pricing) v.pricing = S.emptyPricing(st);
    if (v.pricing) S.TARIFFE.forEach(t => {
      const n = st.periods[t.key].length;
      if (!v.pricing[t.key]) v.pricing[t.key] = S.emptyPricing(st)[t.key];
      const p = v.pricing[t.key];
      ['acquisto', 'rettifica', 'fisso'].forEach(k => { p[k] = p[k] || []; while (p[k].length < n) p[k].push(k === 'rettifica' ? 0 : null); });
    });
    const locSelect = () => `<label class="field"><span>Location</span><div class="loc-pick"><select id="v-loc"><option value="">— scegli —</option>${locList().map(l => `<option ${normLoc(v.location) === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}<option value="__new">+ Nuova località…</option></select></div><div class="loc-new" id="v-loc-new" hidden><input id="v-loc-in" placeholder="Nome della località, es. PORTO CERVO"><button type="button" class="btn small primary" id="v-loc-add">Aggiungi</button><button type="button" class="btn small" id="v-loc-x">Annulla</button></div></label>`;
    const inp = (k, label, wide) => k === 'seafront' ? mareSel(label) : `<label class="field"${wide ? ' style="grid-column:1/-1"' : ''}><span>${label}</span><input data-k="${k}" value="${esc(v[k])}"></label>`;
    // Seafront – Seaview: solo le 4 voci; un valore scritto a mano si mostra già convertito (si salva così alla prossima modifica)
    const mareSel = label => { const cur = String(v.seafront || '').trim(), n = S.mareLivello(cur);
      return `<label class="field"><span>${label}</span><select data-k="seafront"><option value="" ${!cur ? 'selected' : ''}>—</option>${S.MARE.map(([, t, l]) => `<option value="${esc(t)}" ${n === l ? 'selected' : ''}>${esc(t)}</option>`).join('')}${cur && n === null ? `<option value="${esc(cur)}" selected>${esc(cur)} (da scegliere)</option>` : ''}</select></label>`; };
    const linkInp = (k, label) => {
      const val = String(v[k] || ''); const isUrl = /^https?:\/\//i.test(val.trim());
      return `<label class="field"><span>${label}</span><div class="linkrow"><input data-k="${k}" value="${esc(val)}">${isUrl ? `<a href="${esc(val.trim().split(/\s+/)[0])}" target="_blank" rel="noopener">Apri ↗</a>` : ''}</div></label>`;
    };
    main.innerHTML = `<div class="page"><div class="wrap">
      <a class="crumb" href="#disponibilita">← Disponibilità</a>
      <div class="head">
        <div><h1 id="v-title">${esc(v.name)}</h1><div class="sub">${esc([v.location, !hiddenField('seafront') && S.mareLabel(v.seafront), !hiddenField('proprietario') && v.proprietario && 'Prop. ' + v.proprietario].filter(Boolean).join(' · '))}</div><div id="v-spese"></div></div>
        <div class="actions"><span class="saved" id="saved" aria-live="polite"></span>
          ${isAdmin() && store.mode === 'online' ? '<button class="btn" id="v-share" title="Profili che vedono questa villa"></button>' : ''}
          <button class="btn vfav${isFav(v.id) ? ' on' : ''}" id="v-fav" title="Preferiti">${HEART(isFav(v.id))} Preferiti</button>
          ${canEdit() ? '<button class="btn" id="v-book">+ Periodo</button>' : ''}${ro ? '' : '<button class="btn" id="v-dup">Duplica</button><button class="btn danger" id="v-del">Elimina villa</button>'}</div>
      </div>
      <div id="v-confirm"></div>
      <div class="cols2">
        <section class="card"><h2>Anagrafica</h2><div class="grid wide">${FIELDS.anagrafica.filter(([k]) => !hiddenField(k)).map(([k, l]) => k === 'location' ? locSelect() : inp(k, l)).join('')}</div></section>
        <section class="card"><h2>Servizi e note</h2>
          <label class="field"><span>Descrizione (per offerte e clienti)</span><textarea data-k="descrizione" rows="5">${esc(v.descrizione || '')}</textarea></label>
          ${hiddenField('servizi') ? '' : `<label class="field"><span>Servizi inclusi</span><textarea data-k="servizi" rows="4">${esc(v.servizi)}</textarea></label>`}
          ${hiddenField('note') ? '' : `<label class="field"><span>Note</span><textarea data-k="note" rows="4">${esc(v.note)}</textarea></label>`}${hiddenField('servizi') && hiddenField('note') ? '<p class="note">Riservati.</p>' : ''}</section>
      </div>
      <section class="card"><h2>Caratteristiche</h2><div class="grid">${FIELDS.caratteristiche.map(([k, l]) => inp(k, l)).join('')}</div>
        <label class="field" style="margin-top:12px"><span>Layout (contratto) <small class="note">un testo per italiano e inglese; vuoto = camere e bagni</small></span><textarea data-k="layout" rows="3" placeholder="es. Main villa: 4 double bedrooms en suite · Guest house: 2 twin bedrooms">${esc(v.layout || '')}</textarea></label></section>
      <section class="card v-srv-card"><h2>Servizi della villa</h2><h3 class="v-srv-h3">Compresi nel prezzo</h3>
        <p class="note">I servizi che in questa villa dà il proprietario, con la <b>quantità compresa</b> (ore al giorno, giorni a settimana, settimane; per il personale le ore di ogni figura). Nelle Offerte, se la quantità offerta è uguale o minore, il servizio risulta compreso per intero; se è maggiore il cliente paga solo la differenza (al cliente non si vede). Campi vuoti = compreso tutto. I servizi non aggiunti seguono Impostazioni.</p>
        <div class="v-srv" id="v-srv"></div>
        ${hiddenField('listino') ? '' : '<div id="v-srvp"></div>'}
      </section>
      <section class="card"><h2>Contatori delle utenze</h2>
        <p class="note">I contatori della villa (luce, acqua, gas), anche più di uno per tipo. Nella prenotazione si scrivono le letture di ognuno; <b>Addebita al cliente</b>: il consumo va nel totale da far pagare, altrimenti resta visibile come costo interno. Senza contatori la prenotazione usa Acqua, Gas ed Elettricità, tutti addebitati.</p>
        <div id="v-cont"></div>
      </section>
      <section class="card v-media"><h2>Link e media</h2><div class="grid wide">${FIELDS.link.filter(([k]) => !hiddenField(k)).map(([k, l]) => linkInp(k, l)).join('')}</div>
        <div class="v-sub" id="v-photos"><h3>Foto</h3>
          <div class="ph-grid" id="ph-grid"></div>
          <div class="ph-tools">${store.mode === 'online' && !ro ? `<label class="btn" for="ph-add">+ Aggiungi foto</label><input type="file" id="ph-add" accept="image/*" multiple hidden>` : ''}<span class="note" id="ph-msg"></span></div>
        </div>
        ${store.listBrochure ? `<div class="v-sub" id="v-bro"><h3>Brochure</h3>
          <div class="bro-list" id="bro-list"><p class="note">Caricamento…</p></div>
          ${ro ? '' : `<div class="ph-tools"><select id="bro-lang" aria-label="Lingua della brochure"><option value="en">Inglese</option><option value="it">Italiano</option><option value="">Altra lingua</option></select><label class="btn" for="bro-add">+ Carica brochure PDF</label><input type="file" id="bro-add" accept="application/pdf,.pdf" hidden><span class="note" id="bro-msg"></span></div>`}
        </div>` : ''}
      </section>
      ${hiddenField('listino') ? '' : '<section class="card" id="prices"></section>'}
      <section class="card"><h2>Disponibilità ${esc(st.seasonName)}</h2><div class="minitl" id="v-tl"></div><div class="blist" id="v-blist"></div></section>
    </div></div>`;

    if (ro) $$('[data-k], #v-loc', main).forEach(el => { el.disabled = true; });
    // condivisione con i profili (solo amministratori): pulsante accanto a Preferiti
    const drawShareBtn = () => {
      const b = $('#v-share'); if (!b) return;
      const pm = data().profili || {}; const n = Object.keys(pm).filter(k => !pm[k].completo && (pm[k].ville || []).includes(v.id)).length;
      b.classList.toggle('on', n > 0);
      b.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.4c2.4.1 4.3 1.7 4.9 4.6"/></svg> Condivisa con${n ? ' · ' + n : ''}`;
    };
    drawShareBtn();
    if ($('#v-share')) $('#v-share').addEventListener('click', () => openShare(v.id, drawShareBtn));
    // salvataggio automatico
    let saveT;
    const save = () => {
      clearTimeout(saveT); $('#saved').textContent = 'Modifiche in corso…';
      saveT = setTimeout(() => { store.upsertVilla(JSON.parse(JSON.stringify(v))); $('#saved').textContent = 'Salvato'; }, 350);
    };
    // (v306) servizi compresi: solo quelli aggiunti (villas.serviziInclusi), sempre con la quantità (villas.inclusiParte[k] = { q, gg } o { fig, figGg }); vuoto = tutto
    const drawVsrv = () => { const stS = settings(), tuttiS = servizi(stS.servizi, null, true), nomeS = k => (tuttiS.find(z => z.key === k) || {}).label, inE = k => servizi(stS.servizi).some(z => z.key === k);
      const lst = (v.serviziInclusi || []).slice();
      const righe = lst.map(k => { const p = (v.inclusiParte || {})[k] || {}, u = S.srvUnita(stS, k), pers = S.isOre(stS, k), d = (stS.prezziServizi || {})[k] || {};
        const uni = pers ? (S.oreOrarie(stS, k) ? 'h al giorno' : u.giornaliero ? 'giorni' : u.settimanale ? 'settimane' : '') : u.orario ? 'ore' : u.giornaliero ? 'giorni' : u.settimanale ? 'settimane' : '';
        const nq = z => typeof z === 'number' ? String(z).replace('.', ',') : '';
        const ggIn = (attr, val) => `<input data-vpg="${attr}" inputmode="numeric" value="${S.ggOk(val) != null ? val : ''}" placeholder="7" title="Vuoto o 7 = ogni giorno" ${ro ? 'disabled' : ''}> giorni a settimana`;
        const oreOr = pers && S.oreOrarie(stS, k), giornP = pers && !oreOr && u.giornaliero;
        const campi = pers ? S.figureDi(stS, k).map(f => giornP ? `<label class="v-srv-q"><span>${esc(f.it)}</span>${ggIn(esc(k) + '|' + esc(f.id), (p.figGg || {})[f.id])}</label>`
          : oreOr ? `<label class="v-srv-q"><span>${esc(f.it)}</span><input data-vpf="${esc(k)}|${esc(f.id)}" inputmode="decimal" value="${esc(nq((p.fig || {})[f.id]))}" placeholder="0" ${ro ? 'disabled' : ''}> h al giorno · ${ggIn(esc(k) + '|' + esc(f.id), (p.figGg || {})[f.id])}</label>`
          : uni ? `<label class="v-srv-q"><span>${esc(f.it)}</span><input data-vpf="${esc(k)}|${esc(f.id)}" inputmode="decimal" value="${esc(nq((p.fig || {})[f.id]))}" placeholder="0" ${ro ? 'disabled' : ''}> ${uni}</label>` : `<label class="flag v-srv-q"><input type="checkbox" data-vpc="${esc(k)}|${esc(f.id)}" ${(p.fig || {})[f.id] ? 'checked' : ''} ${ro ? 'disabled' : ''}><span>${esc(f.it)} compreso</span></label>`).join('')
          : u.giornaliero ? `<label class="v-srv-q"><span>Dà il proprietario</span>${ggIn(esc(k), p.gg)}${typeof p.q === 'number' && S.ggOk(p.gg) == null ? ` <small class="note">(prima: ${nq(p.q)} giorni in tutto)</small>` : ''}</label>`
          : u.orario ? `<label class="v-srv-q"><span>Dà il proprietario</span><input data-vpq="${esc(k)}" inputmode="decimal" value="${esc(nq(p.q))}" placeholder="${typeof d.ore === 'number' ? esc(nq(d.ore)) : 'tutte'}" ${ro ? 'disabled' : ''}> ore al giorno · ${ggIn(esc(k), p.gg)}</label>`
          : uni ? `<label class="v-srv-q"><span>Dà il proprietario</span><input data-vpq="${esc(k)}" inputmode="decimal" value="${esc(nq(p.q))}" placeholder="tutte" ${ro ? 'disabled' : ''}> ${uni}</label>` : '<small class="note">a soggiorno: compreso</small>';
        const vuoto = !S.inclParte(v, k) && uni ? ' <small class="note v-srv-tutto">· campi vuoti = compreso tutto</small>' : '';
        return `<div class="v-srv-i on"><span><b>${esc(nomeS(k) || k)}</b>${inE(k) ? '' : ' <small class="note">(non più tra i servizi di Impostazioni)</small>'}${vuoto}</span>${ro ? '' : `<button type="button" class="btn small v-srv-del" data-vsdel="${esc(k)}">Togli</button>`}${inE(k) ? `<div class="v-srv-qs">${campi}</div>` : ''}</div>`; }).join('');
      const liberi = servizi(stS.servizi).filter(x => !lst.includes(x.key));
      $('#v-srv').innerHTML = (righe || '<p class="note">Nessun servizio compreso.</p>')
        + (ro || !liberi.length ? '' : `<p class="v-srv-add"><select id="v-srv-sel" aria-label="Servizio da aggiungere"><option value="">Scegli un servizio…</option>${liberi.map(x => `<option value="${esc(x.key)}">${esc(x.label)}</option>`).join('')}</select> <button type="button" class="btn small" id="v-srv-addb">+ Aggiungi servizio compreso</button></p>`); };
    // aggiunto come compreso: parte con i valori di Impostazioni (ore di norma, giorni a settimana, ore delle figure di base), poi restano fissi
    const vsrvNuovo = k => { const stS = settings(), d = (stS.prezziServizi || {})[k] || {}, u = S.srvUnita(stS, k), p = {};
      if (S.isOre(stS, k)) { if (S.oreOrarie(stS, k)) { p.fig = {}; S.figureDi(stS, k).filter(f => (Number(f.da) || 1) <= 1 && typeof f.ore === 'number').forEach(f => { p.fig[f.id] = f.ore; }); if (!Object.keys(p.fig).length) delete p.fig; } }
      else if (u.orario) { if (typeof d.ore === 'number') p.q = d.ore; if (S.ggOk(d.ggSett) != null) p.gg = d.ggSett; }
      else if (u.giornaliero) { if (S.ggOk(d.ggSett) != null) p.gg = d.ggSett; }
      return p; };
    drawVsrv();
    // contatori delle utenze: villas.contatori = [{ id, nome, tipo: 'luce'|'acqua'|'gas', numero, addebita }]
    const TIPI_CONT = [['luce', 'Elettricità (kWh)'], ['acqua', 'Acqua (m³)'], ['gas', 'Gas (m³)']];
    const drawCont = () => { const l = Array.isArray(v.contatori) ? v.contatori : [];
      $('#v-cont').innerHTML = (l.length ? `<div class="tbl-wrap"><table class="v-cont-t"><thead><tr><th>Nome</th><th>Tipo</th><th>Numero / matricola</th><th>Addebita al cliente</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>${l.map((c, i) => `<tr data-ci="${i}">
        <td><input data-cf="nome" value="${esc(c.nome || '')}" placeholder="es. Luce villa" ${ro ? 'disabled' : ''}></td>
        <td><select data-cf="tipo" ${ro ? 'disabled' : ''}>${TIPI_CONT.map(([k, t]) => `<option value="${k}" ${c.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
        <td><input data-cf="numero" value="${esc(c.numero || '')}" placeholder="facoltativo" ${ro ? 'disabled' : ''}></td>
        <td><label class="v-cont-ad"><input type="checkbox" data-cf="addebita" ${c.addebita !== false ? 'checked' : ''} ${ro ? 'disabled' : ''}><span>${c.addebita !== false ? 'sì' : 'no, costo interno'}</span></label></td>
        ${ro ? '' : '<td><button type="button" class="btn small" data-cdel>Togli</button></td>'}</tr>`).join('')}</tbody></table></div>` : '<p class="note">Nessun contatore inserito.</p>')
        + (ro ? '' : '<p style="margin:8px 0 0"><button type="button" class="btn small" id="v-cont-add">+ Aggiungi contatore</button></p>'); };
    drawCont();
    $('#v-cont').addEventListener('click', async e => { if (e.target.closest('#v-cont-add')) { v.contatori = (Array.isArray(v.contatori) ? v.contatori : []).concat([{ id: 'c' + Date.now().toString(36), nome: '', tipo: 'luce', numero: '', addebita: true }]); drawCont(); save(); const ins = $$('#v-cont [data-cf="nome"]'); if (ins.length) ins[ins.length - 1].focus(); return; }
      const d = e.target.closest('[data-cdel]'); if (!d) return; const i = Number(d.closest('[data-ci]').dataset.ci), c = v.contatori[i];
      if (!(await window.SDBConferma(`Togliere il contatore "${c.nome || 'senza nome'}"? Le letture già scritte nelle prenotazioni restano salvate ma non si vedono più.`, { titolo: 'Togliere il contatore?', ok: 'Togli', danger: true }))) return;
      v.contatori.splice(i, 1); drawCont(); save(); });
    $('#v-cont').addEventListener('change', e => { const f = e.target.closest('[data-cf]'); if (!f) return; const c = v.contatori[Number(f.closest('[data-ci]').dataset.ci)]; if (!c) return;
      const k = f.dataset.cf; c[k] = k === 'addebita' ? f.checked : f.value.trim(); if (k === 'addebita') drawCont(); save(); });
    const vsrvSalva = () => { applicaSpese(v); save(); if ($('#prices')) drawPrices(); };
    const vpP = k => { v.inclusiParte = v.inclusiParte || {}; return (v.inclusiParte[k] = v.inclusiParte[k] || {}); };
    $('#v-srv').addEventListener('change', e => {
      const fc = e.target.closest('[data-vpc]'); if (fc) { const [k, id] = fc.dataset.vpc.split('|'), p = vpP(k); p.fig = p.fig || {}; if (fc.checked) p.fig[id] = 1; else delete p.fig[id]; vsrvSalva(); return; }
      const gq = e.target.closest('[data-vpg]'); if (gq) { const [k, id] = gq.dataset.vpg.split('|'), p = vpP(k), z = Number(String(gq.value).replace(/\D/g, '')), val = z >= 1 && z < 7 ? z : null;
        if (id) { p.figGg = p.figGg || {}; if (val == null) delete p.figGg[id]; else p.figGg[id] = val; } else if (val == null) delete p.gg; else { p.gg = val; if (S.srvUnita(settings(), k).giornaliero) delete p.q; }
        vsrvSalva(); return; }
      const q = e.target.closest('[data-vpq],[data-vpf]'); if (!q) return; const n = String(q.value).trim().replace(',', '.'), val = n !== '' && Number(n) >= 0 ? Number(n) : null;
      if (q.dataset.vpq) { const p = vpP(q.dataset.vpq); if (val == null) delete p.q; else p.q = val; }
      else { const [k, id] = q.dataset.vpf.split('|'), p = vpP(k); p.fig = p.fig || {}; if (val == null) delete p.fig[id]; else p.fig[id] = val; }
      vsrvSalva(); });
    $('#v-srv').addEventListener('click', async e => {
      if (e.target.closest('#v-srv-addb')) { const k = $('#v-srv-sel').value; if (!k) { toast('Scegli un servizio'); return; }
        v.serviziInclusi = (v.serviziInclusi || []).concat([k]); const p = vsrvNuovo(k); v.inclusiParte = v.inclusiParte || {}; if (Object.keys(p).length) v.inclusiParte[k] = p; else delete v.inclusiParte[k]; drawVsrv(); vsrvSalva(); return; }
      const dl = e.target.closest('[data-vsdel]'); if (!dl) return; const k = dl.dataset.vsdel;
      if (!(await window.SDBConferma('Togliere il servizio dai compresi della villa?', { titolo: 'Togliere il servizio?', ok: 'Togli', danger: true }))) return;
      v.serviziInclusi = (v.serviziInclusi || []).filter(x => x !== k); if (v.inclusiParte) delete v.inclusiParte[k]; drawVsrv(); vsrvSalva(); });
    $$('[data-k]').forEach(el => el.addEventListener('input', () => {
      v[el.dataset.k] = el.value;
      if (el.dataset.k === 'name') $('#v-title').textContent = el.value || 'Senza nome';
      save();
    }));
    const locSel = $('#v-loc');
    if (locSel) {
      const showNew = on => { $('#v-loc-new').hidden = !on; if (on) $('#v-loc-in').focus(); };
      locSel.addEventListener('change', () => {
        if (locSel.value === '__new') { showNew(true); return; }
        showNew(false); v.location = locSel.value; save();
      });
      const addIt = () => {
        const n = $('#v-loc-in').value; const norm = normLoc(n); if (!norm) { $('#v-loc-in').focus(); return; }
        const similar = locList().find(l => l !== norm && (l.replace(/[^A-Z]/g, '') === norm.replace(/[^A-Z]/g, '') || l.replace(/^P\.?\s*/, 'PORTO ') === norm || norm.replace(/^P\.?\s*/, 'PORTO ') === l));
        if (similar && !$('#v-loc-new').dataset.ok) { $('#v-loc-new').dataset.ok = '1'; toast(`Esiste già "${similar}": premi di nuovo Aggiungi per crearla comunque`); return; }
        const val = addLocation(norm); v.location = val; save();
        locSel.insertAdjacentHTML('beforeend', ''); // l'elenco si aggiorna al prossimo disegno
        const opt = document.createElement('option'); opt.textContent = val; locSel.insertBefore(opt, locSel.querySelector('option[value="__new"]')); locSel.value = val;
        showNew(false); toast('Località aggiunta');
      };
      $('#v-loc-add').onclick = addIt;
      $('#v-loc-in').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addIt(); } };
      $('#v-loc-x').onclick = () => { showNew(false); locSel.value = normLoc(v.location) || ''; };
    }

    // (v307) servizi a pagamento con condizioni della villa: nello stesso riquadro dei compresi (visibili solo a chi vede il listino)
    function drawSrvp() { const box = $('#v-srvp'); if (!box) return; box.innerHTML = srvPrezziHtml(ro); if (ro) return;
      const vspT = $('.v-srvp', box); if (vspT) vspT.addEventListener('input', e => { const el = e.target.closest('input'); if (!el) return;
        const raw = String(el.value).trim(), val = el.hasAttribute('data-dec') ? (raw !== '' && isFinite(Number(raw.replace(',', '.'))) ? Number(raw.replace(',', '.')) : null) : S.parseMoney(raw), num = typeof val === 'number' ? val : null;
        const put = (obj, key) => { if (num == null) delete obj[key]; else obj[key] = num; };
        const svK = k => { v.srvVilla = Object.assign({}, v.srvVilla); v.srvVilla[k] = JSON.parse(JSON.stringify(v.srvVilla[k] || {})); return v.srvVilla[k]; };
        let k;
        if (el.dataset.vsp) { k = el.dataset.vsp; v.prezziServizi = Object.assign({}, v.prezziServizi); put(v.prezziServizi, k); }
        else if (el.dataset.va) { const key = el.dataset.va; k = key.split('@')[0]; v.pricing = Object.assign({}, v.pricing); v.pricing.srvAcq = Object.assign({}, v.pricing.srvAcq); put(v.pricing.srvAcq, key); }
        else if (el.dataset.vso) { const [k0, c] = el.dataset.vso.split('|'); k = k0; put(svK(k), c); }
        else if (el.dataset.vsl) { k = el.dataset.vsl; const o = svK(k); o.loc = o.loc || {}; put(o.loc, String(v.location || '').trim().toUpperCase()); }
        else if (el.dataset.vsf) { const [k0, da] = el.dataset.vsf.split('|'); k = k0; const o = svK(k); o.fasce = o.fasce || {}; put(o.fasce, da); }
        else if (el.dataset.vsg) { const [k0, id, c] = el.dataset.vsg.split('|'); k = k0; const o = svK(k); o.fig = o.fig || {}; o.fig[id] = o.fig[id] || {}; put(o.fig[id], c); }
        else if (el.dataset.vtv) { const [k0, id, c] = el.dataset.vtv.split('|'); k = k0; const o = svK(k); if (id) { o.fig = o.fig || {}; o.fig[id] = o.fig[id] || {}; put(o.fig[id], c); } else put(o, c); }
        else return;
        const pr = $(`[data-vspr="${CSS.escape(k)}"]`, box); if (pr) pr.textContent = prova(k);
        if (applicaSpese(v) && $('#prices')) drawPrices(); save();
      });
      const spB = $('.v-srvp-box', box); if (spB) { const svK2 = k => { v.srvVilla = Object.assign({}, v.srvVilla); v.srvVilla[k] = JSON.parse(JSON.stringify(v.srvVilla[k] || {})); return v.srvVilla[k]; };
        const rif = () => { applicaSpese(v); save(); drawSrvp(); if ($('#prices')) drawPrices(); };
        spB.addEventListener('change', e => { const c = e.target.closest('[data-vtt]'); if (!c) return; const [k, f] = c.dataset.vtt.split('|'), o = svK2(k); if (c.checked) o[f] = true; else delete o[f]; rif(); });
        spB.addEventListener('click', async e => {
          if (e.target.closest('#v-srvp-addb')) { const k = $('#v-srvp-sel', box).value; if (!k) { toast('Scegli un servizio'); return; } svK2(k); rif(); return; }
          const dl = e.target.closest('[data-vsdel2]'); if (!dl) return; const k = dl.dataset.vsdel2;
          if (!(await window.SDBConferma('Togliere il servizio a pagamento della villa? I suoi prezzi e tetti si cancellano e vale di nuovo Impostazioni.', { titolo: 'Togliere il servizio?', ok: 'Togli', danger: true }))) return;
          if (v.srvVilla) { v.srvVilla = Object.assign({}, v.srvVilla); delete v.srvVilla[k]; } if (v.prezziServizi) { v.prezziServizi = Object.assign({}, v.prezziServizi); delete v.prezziServizi[k]; }
          if (v.pricing && v.pricing.srvAcq) { v.pricing = Object.assign({}, v.pricing); v.pricing.srvAcq = Object.assign({}, v.pricing.srvAcq); Object.keys(v.pricing.srvAcq).forEach(z => { if (z === k || z.indexOf(k + '@') === 0) delete v.pricing.srvAcq[z]; }); }
          rif(); }); }
    }
    drawSrvp();
    if ($('#prices')) drawPrices();
    function drawPrices() {
      if (ro) return drawPricesRO();
      if (applicaSpese(v)) save(); // spese servizi automatiche (servizi a carico di Esmeralda)
      const box = $('#prices'); const t = villaTab; const p = v.pricing[t]; const per = S.periodsFor(st, v, t);
      const defC = st.cambio || 'domenica';
      box.innerHTML = `<h2>Listino prezzi</h2>
        <div class="cambio-row"><span class="lbl">Giorno di cambio</span><div class="seg" id="p-cambio">${[['', 'Predefinito (' + defC + ')'], ['sabato', 'Sabato'], ['domenica', 'Domenica']].map(([k, l]) => `<button type="button" data-c="${k}" class="${(v.cambio || '') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <span class="note">${v.cambio ? 'Questa villa usa un giorno diverso dal predefinito.' : 'Segue il giorno impostato in Impostazioni.'}</span></div>
        <div class="tabs" id="p-tabs">${S.TARIFFE.map(x => `<button type="button" data-t="${x.key}" class="${x.key === t ? 'on' : ''}">${x.label}</button>`).join('')}</div>
        ${t !== 'settimanale' ? `<div class="cambio-row"><span class="lbl">Date dei periodi</span><div class="seg" id="p-perm">${[['def', 'Predefinite'], ['own', 'Personalizzate per questa villa']].map(([k, l]) => `<button type="button" data-m="${k}" class="${(v.periodi && v.periodi[t] ? 'own' : 'def') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <span class="note">${v.periodi && v.periodi[t] ? 'Modifica le date direttamente nella tabella.' : 'Uguali per tutte le ville (Impostazioni).'}</span></div>` : ''}
        <div class="params">
          ${speseAutoOn() ? (() => { const sa = speseAuto(v, t); return `<div class="field sp-auto"><span>Spese servizi €</span><b class="sp-auto-v">${S.money(sa.tot) || '0 €'}</b><small class="lbl-sub" title="${esc(sa.det.map(([l, z]) => l + ': ' + (z === null ? 'senza prezzo' : S.money(z))).join(' · '))}">${sa.det.length ? 'automatiche' : 'nessun servizio predefinito a carico del cliente'}</small></div>`; })()
            : `<label class="field"><span>Spese servizi €</span><input data-p="spese" inputmode="numeric" value="${esc(p.spese)}"><small class="lbl-sub">Netto vendita · diventano automatiche scegliendo in Impostazioni i servizi a carico di Esmeralda</small></label>`}
          <label class="field"><span>Arrotonda a €</span><input data-p="arrotonda" inputmode="numeric" value="${esc(p.arrotonda)}"></label>
          <label class="field"><span>Margine %</span><input data-p="margine" inputmode="decimal" value="${esc(Math.round((Number(p.margine) || 0) * 1000) / 10)}"></label>
          <label class="field"><span>Margine minimo €</span><input data-p="minimo" inputmode="numeric" value="${esc(p.minimo === undefined || p.minimo === null ? S.MARGINE_MIN : p.minimo)}"><small class="lbl-sub">per prenotazione</small></label>
          <label class="field"><span>Agenzia %</span><input data-p="agenzia" inputmode="decimal" value="${esc(Math.round((p.agenzia === undefined || p.agenzia === null ? S.AGENZIA_DEF : Number(p.agenzia) || 0) * 1000) / 10)}"><small class="lbl-sub">sopra il minimo; nel margine è già compresa</small></label>
          <div class="formula">Vendita = il più alto tra acquisto ÷ (1 − margine) + spese (il margine comprende già l'agenzia) e (acquisto + margine minimo + spese) + la percentuale dell'agenzia, arrotondato per eccesso, + rettifica. Scrivi ND se non disponibile.</div>
        </div>
        <div class="tbl-wrap"><table class="prices"><thead><tr><th>Periodo</th><th>Acquisto (netto)</th><th>Rettifica</th><th style="text-align:right">Vendita (listino)</th><th style="text-align:right">Guadagno<small class="lbl-sub">dopo l'agenzia</small></th></tr></thead><tbody>
          ${per.map((pp, i) => `<tr data-i="${i}"><td class="per">${t !== 'settimanale' && v.periodi && v.periodi[t] ? `${esc(pp.label)}<span class="per-edit"><input type="date" data-vp="${i}" data-vk="from" value="${esc(pp.from)}"><input type="date" data-vp="${i}" data-vk="to" value="${esc(pp.to)}"></span>` : `${esc(pp.label)}${pp.label.includes(S.dm(pp.from)) ? '' : `<small>${S.dm(pp.from)} → ${S.dm(pp.to)}</small>`}`}</td>
            <td><input data-f="acquisto" data-i="${i}" inputmode="numeric" value="${esc(fmtIn(p.acquisto[i]))}" placeholder="${(() => { const z = S.acqDaSett(v, t, i); return z === 'ND' ? 'ND (dalle settimane)' : typeof z === 'number' ? esc(fmtIn(z)) : '—'; })()}" title="Vuoto = somma degli acquisti delle settimane del periodo"></td>
            <td><input class="adj" data-f="rettifica" data-i="${i}" inputmode="numeric" value="${esc(p.rettifica[i] ? fmtIn(p.rettifica[i]) : '')}" placeholder="0"></td>
            <td class="sale" data-sale="${i}"></td><td class="mg" data-mg="${i}"></td></tr>`).join('')}
        </tbody></table></div>`;
      per.forEach((_, i) => upd(i));
      const pm = $('#p-perm', box);
      if (pm) pm.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        v.periodi = v.periodi || {};
        if (b.dataset.m === 'own' && !v.periodi[t]) v.periodi[t] = JSON.parse(JSON.stringify(S.autoPeriodsFor(st, v, t)));
        if (b.dataset.m === 'def') delete v.periodi[t];
        save(); drawPrices();
      });
      $$('[data-vp]', box).forEach(el => el.addEventListener('change', () => {
        const p = v.periodi[t][Number(el.dataset.vp)]; const prev = p[el.dataset.vk]; if (!el.value) return; p[el.dataset.vk] = el.value;
        if (!(p.to > p.from)) { p[el.dataset.vk] = prev; toast('Il check-out deve essere dopo il check-in'); drawPrices(); return; }
        save(); drawPrices();
      }));
      $('#p-cambio', box).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; v.cambio = b.dataset.c; save(); drawPrices(); });
      $('#p-tabs', box).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; villaTab = b.dataset.t; drawPrices(); });
      $$('[data-p]', box).forEach(el => el.addEventListener('input', () => {
        const k = el.dataset.p; let val = S.parseMoney(el.value);
        if (k === 'margine' || k === 'agenzia') { const n = Number(String(el.value).replace(',', '.')); val = isFinite(n) ? n / 100 : 0; }
        p[k] = typeof val === 'number' ? val : 0;
        per.forEach((_, i) => upd(i)); save();
      }));
      $$('[data-f]', box).forEach(el => el.addEventListener('input', () => {
        const i = Number(el.dataset.i), f = el.dataset.f; const val = S.parseMoney(el.value);
        if (f === 'acquisto') { p.acquisto[i] = val; p.fisso[i] = null; }
        else p.rettifica[i] = typeof val === 'number' ? val : 0;
        upd(i); save();
      }));
      function upd(i) {
        const acq = S.acqAt(v, t, i), daS = S.acqDaSett(v, t, i) != null, sale = S.salePrice(acq, S.parDi(p, t), p.rettifica[i], p.fisso[i]);
        const c = $(`[data-sale="${i}"]`, box); c.textContent = sale === null ? '—' : S.money(sale) + (daS && sale !== 'ND' ? ' *' : ''); c.title = daS ? 'Calcolato dalla somma degli acquisti settimanali' : ''; c.classList.toggle('nd', sale === 'ND' || sale === null);
        // guadagno dopo la commissione massima dell'agenzia: vendita − acquisto − agenzia × vendita
        const ag = p.agenzia === undefined || p.agenzia === null || p.agenzia === '' ? S.AGENZIA_DEF : (Number(p.agenzia) || 0);
        $(`[data-mg="${i}"]`, box).textContent = typeof sale === 'number' && typeof acq === 'number' ? S.money(Math.round(sale - acq - sale * ag)) : '';
      }
    }
    function drawPricesRO() {
      const box = $('#prices'); const t = villaTab; const per = S.periodsFor(st, v, t);
      box.innerHTML = `<h2>Listino prezzi</h2>
        <div class="tabs" id="p-tabs">${S.TARIFFE.map(x => `<button type="button" data-t="${x.key}" class="${x.key === t ? 'on' : ''}">${x.label}</button>`).join('')}</div>
        <div class="tbl-wrap"><table class="prices"><thead><tr><th>Periodo</th>${canAcq() ? '<th style="text-align:right">Acquisto (netto)</th>' : ''}<th style="text-align:right">Vendita (listino)</th></tr></thead><tbody>
          ${per.map((pp, i) => { const sale = S.priceAt(v, t, i, 'listino'); const net = canAcq() ? S.priceAt(v, t, i, 'netto') : null;
            return `<tr><td class="per">${esc(pp.label)}${pp.label.includes(S.dm(pp.from)) ? '' : `<small>${S.dm(pp.from)} → ${S.dm(pp.to)}</small>`}</td>${canAcq() ? `<td class="sale">${net === null ? '—' : S.money(net)}</td>` : ''}<td class="sale${sale === 'ND' || sale === null ? ' nd' : ''}">${sale === null ? '—' : S.money(sale)}</td></tr>`; }).join('')}
        </tbody></table></div>`;
      $('#p-tabs', box).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; villaTab = b.dataset.t; drawPrices(); });
    }
    // (v306) servizi a pagamento con condizioni della villa: solo quelli aggiunti (srvVilla[k] presente o prezzi della villa scritti);
    // prezzo della villa (acquisto a sinistra, vendita a destra; vuoto = Impostazioni) e, con le spunte, tetto minimo / massimo nell'unità del servizio
    function srvAgg(k) { const SV = v.srvVilla || {}, PV = v.prezziServizi || {}, VA = (v.pricing && v.pricing.srvAcq) || {}; return !!SV[k] || typeof PV[k] === 'number' || Object.keys(VA).some(z => z === k || z.indexOf(k + '@') === 0); }
    // unità dei tetti: null = senza tetti (a soggiorno, personale a settimana / a soggiorno)
    function tettoUn(k) { const u = S.srvUnita(st, k); if (S.isOre(st, k)) return S.oreOrarie(st, k) ? 'h/giorno' : u.giornaliero ? 'giorni' : null;
      return u.orario ? (S.ggSettSet(st, k) != null ? 'h/giorno' : 'ore') : u.giornaliero ? 'giorni' : u.settimanale ? 'settimane' : null; }
    function srvPrezziHtml(sola) {
      const tutti = servizi(st.servizi), l = tutti.filter(x => srvAgg(x.key)), liberi = tutti.filter(x => !srvAgg(x.key));
      if (!l.length && (sola || !liberi.length)) return '';
      const acq = canAcq(), AG = data().serviziAcquisto || {}, VA = (v.pricing && v.pricing.srvAcq) || {}, SV = v.srvVilla || {}, PV = v.prezziServizi || {};
      const loc = String(v.location || '').trim().toUpperCase(), n2 = x => typeof x === 'number' ? fmtIn(x) : '', dec = x => typeof x === 'number' ? String(x).replace('.', ',') : '';
      const cel = (attr, val, ph, d) => sola ? `<td class="num">${typeof val === 'number' ? (d ? dec(val) : S.money(val)) : `<span class="note">${ph === '' ? '—' : esc(ph)}</span>`}</td>`
        : `<td class="num"><input ${attr} inputmode="decimal" value="${esc(d ? dec(val) : n2(val))}" placeholder="${esc(ph === '' ? '—' : ph)}"></td>`;
      const vuota = '<td></td>';
      const UN = { soggiorno: 'a soggiorno', settimana: 'a settimana', giorno: 'al giorno', ore: 'a ore' };
      const righe = l.map(x => { const k = x.key, d = (st.prezziServizi || {})[k] || {}, u = S.srvUnita(st, k), pers = S.isOre(st, k), r = S.regolaDi(st, k), o = SV[k] || {}, tu = tettoUn(k);
        const conGg = u.giornaliero || u.orario, desc = [UN[u.unita] || '', conGg ? (S.soloNotti(st, k) ? 'solo notti' : 'notti + 1') : '', r && r.tipo ? ((S.REGOLE.find(z => z[0] === r.tipo) || [])[1] || '') : ''].filter(Boolean).join(' · ');
        const mnOn = !!(tu && o.minOn), mxOn = !!(tu && o.maxOn);
        const spunte = !tu ? '' : sola ? [mnOn ? 'tetto minimo' : '', mxOn ? 'tetto massimo' : ''].filter(Boolean).map(t => `<small class="note"> · ${t}</small>`).join('')
          : `<span class="vsp-tt"><label class="flag"><input type="checkbox" data-vtt="${esc(k)}|minOn" ${mnOn ? 'checked' : ''}><span>Tetto minimo</span></label><label class="flag"><input type="checkbox" data-vtt="${esc(k)}|maxOn" ${mxOn ? 'checked' : ''}><span>Tetto massimo</span></label></span>`;
        const hdr = `<tr class="vsp-h"><td colspan="${(acq ? 4 : 3) + 1}"><b>${esc(x.label)}</b> <small class="note">${esc(desc)}</small>${spunte}<span class="vsp-pr" data-vspr="${esc(k)}">${prova(k)}</span>${sola ? '' : `<button type="button" class="btn small vsp-del" data-vsdel2="${esc(k)}">Togli</button>`}</td></tr>`;
        // colonne: voce · acquisto · vendita · minimo · massimo (solo con la spunta)
        const tt = (z, fid) => [['min', mnOn], ['max', mxOn]].map(([c, on]) => on ? cel(`data-vtv="${esc(k)}|${esc(fid || '')}|${c}" data-dec`, z[c], tu, true) : vuota).join('');
        const riga = (lbl, a, vd, t) => `<tr><td class="vsp-l">${lbl}</td>${acq ? a : ''}${vd}${t || vuota + vuota}</tr>`;
        const rows = [];
        if (pers) S.figureDi(st, k).forEach(f => { const z = (o.fig || {})[f.id] || {};
          rows.push(riga(esc(f.it || f.en || 'Figura') + ` <small class="note">${f.da > 1 ? 'da ' + f.da : ''} ${esc(S.lblPrezzo(st, k))}</small>`, cel(`data-va="${esc(k + '@h:' + f.id)}"`, VA[k + '@h:' + f.id], n2(AG[k + '@h:' + f.id])), cel(`data-vsg="${esc(k)}|${esc(f.id)}|vendita"`, z.vendita, n2(f.vendita)), tt(z, f.id))); });
        else { rows.push(riga('Prezzo normale', cel(`data-va="${esc(k)}"`, VA[k], n2(AG[k])), cel(`data-vsp="${esc(k)}"`, PV[k], n2(d.vendita)), tt(o)));
          if (Object.keys(d.loc || {}).length || Object.keys(o.loc || {}).length || Object.keys(AG).some(z => z.indexOf(k + '@loc:') === 0)) rows.push(riga('Prezzo a ' + esc(loc || '(località della villa)'), loc ? cel(`data-va="${esc(k + '@loc:' + loc)}"`, VA[k + '@loc:' + loc], n2(AG[k + '@loc:' + loc])) : vuota, loc ? cel(`data-vsl="${esc(k)}"`, (o.loc || {})[loc], n2(((d.loc || {})[loc] || {}).vendita)) : vuota));
          if (r && r.tipo && r.tipo.indexOf('gruppi') === 0) rows.push(riga('Gruppi di ' + (/Ospiti$/.test(r.tipo) ? 'ospiti' : 'camere'), vuota, cel(`data-vso="${esc(k)}|n" data-dec`, o.n, r.n ? String(r.n) : '', true)));
          if (r && r.tipo && r.tipo.indexOf('fasce') === 0) S.fasceDi(r).forEach(f => rows.push(riga(`da ${f.da}${f.a != null ? ' a ' + f.a : ' e oltre'} ${/Ospiti$/.test(r.tipo) ? 'ospiti' : 'camere'}`, cel(`data-va="${esc(k + '@f:' + f.da)}"`, VA[k + '@f:' + f.da], n2(AG[k + '@f:' + f.da])), cel(`data-vsf="${esc(k)}|${f.da}"`, (o.fasce || {})[f.da], n2(f.vendita))))); }
        return hdr + rows.join(''); }).join('');
      const add = sola || !liberi.length ? '' : `<p class="v-srv-add"><select id="v-srvp-sel" aria-label="Servizio a pagamento da aggiungere"><option value="">Scegli un servizio…</option>${liberi.map(x => `<option value="${esc(x.key)}">${esc(x.label)}</option>`).join('')}</select> <button type="button" class="btn small" id="v-srvp-addb">+ Aggiungi servizio a pagamento</button></p>`;
      return `<div class="v-sub v-srvp-box"><h3>A pagamento con condizioni della villa</h3>
        <p class="note">Servizi che la villa offre a pagamento con un suo prezzo. In grigio il valore di Impostazioni: vuoto = vale quello. <b>Tetto minimo</b>: sotto si conta il minimo (anche nella mail). <b>Tetto massimo</b>: fino al massimo vale il prezzo della villa, oltre il prezzo di Impostazioni. Se il servizio è anche compreso, i tetti valgono sopra la parte compresa. I servizi non aggiunti seguono Impostazioni. A destra la prova su 7 notti con la capienza della villa.</p>
        ${l.length ? `<div class="tbl-wrap"><table class="prices v-srvp"><thead><tr><th>Voce</th>${acq ? '<th class="num">Acquisto €</th>' : ''}<th class="num">Vendita €</th><th class="num">Minimo</th><th class="num">Massimo</th></tr></thead><tbody>${righe}</tbody></table></div>` : '<p class="note">Nessun servizio aggiunto.</p>'}${add}</div>`;
    }
    // prova su 7 notti con la capienza della villa: acquisto · vendita
    function prova(k) { const d = (st.prezziServizi || {})[k] || {}, AG = data().serviziAcquisto || {};
      const vv = S.srvPrezzoV(st, k, typeof d.vendita === 'number' ? d.vendita : null, 7, { villa: v }), aa = canAcq() ? S.srvPrezzoV(st, k, typeof AG[k] === 'number' ? AG[k] : null, 7, { villa: v, acq: AG }) : null;
      return 'Prova 7 notti: ' + (canAcq() ? (typeof aa === 'number' ? S.money(aa) : '—') + ' · ' : '') + (typeof vv === 'number' ? S.money(vv) : '—'); }
    function fmtIn(x) { if (x === null || x === undefined || x === '') return ''; if (x === 'ND') return 'ND'; return new Intl.NumberFormat('it-IT', { useGrouping: 'always' }).format(x); }

    // periodi della villa
    const drawBookings = () => {
      const list = data().bookings.filter(b => b.villaId === v.id).sort((a, b) => a.from < b.from ? -1 : 1);
      const total = S.diffDays(st.seasonStart, st.seasonEnd) + 1;
      $('#v-tl').innerHTML = list.map(b => `<div class="bar" style="background:${esc(bookingColor(b))};left:${(S.diffDays(st.seasonStart, b.from) + .5) / total * 100}%;width:${Math.max(S.diffDays(b.from, b.to), .5) / total * 100}%" title="${esc(S.dm(b.from) + ' → ' + S.dm(b.to))}"></div>`).join('');
      $('#v-blist').innerHTML = list.length ? list.map(b => `<div class="bitem" data-b="${esc(b.id)}" tabindex="0"><span class="chip" style="background:${esc(bookingColor(b))};color:${S.inkFor(bookingColor(b))}">${esc(statoLabel(b.status))}</span><span class="dates">${S.dm(b.from)} → ${S.dm(b.to)}</span><span class="nights">${S.diffDays(b.from, b.to)} notti${b.earlyIn ? ' · early check-in' : ''}${b.lateOut ? ' · late check-out' : ''}${srvLabels(b).map(l => ' · ' + esc(l.toLowerCase())).join('')}</span>${typeof b.prezzoVendita === 'number' ? `<span class="dates">${S.money(b.prezzoVendita)}</span>` : ''}<span class="who">${esc([b.cliente, b.note].filter(Boolean).join(' · '))}</span></div>`).join('')
        : '<div class="note">Nessun periodo inserito. Usa “+ Periodo” o clicca sul calendario.</div>';
    };
    drawBookings();
    if (store.mode === 'online' && window.SDBSpese && canSee('prenotazioni')) {
      const anno = new Date().getFullYear();
      const drawSp = () => {
        const el = $('#v-spese'); if (!el || !spese.ready) return;
        const t = window.SDBSpese.totaleVillaAnno(spese.list, v.id, anno);
        el.innerHTML = `<div class="sp-inline">Spese ${anno}: <b>${window.SDBSpese.euro(t.tot)}</b> · ${t.n} ${t.n === 1 ? 'scontrino' : 'scontrini'} <button type="button" class="btn small" id="v-spese-go">Vedi spese</button></div>`;
        $('#v-spese-go').onclick = () => goSpese({ spVilla: v.id, spPeriodo: 'anno' });
      };
      drawSp(); speseHooks.add(drawSp);
    }
    $('#v-blist').addEventListener('click', e => { const it = e.target.closest('[data-b]'); if (it) openBooking({ id: it.dataset.b }); });
    $('#v-blist').addEventListener('keydown', e => { if (e.key === 'Enter') { const it = e.target.closest('[data-b]'); if (it) openBooking({ id: it.dataset.b }); } });
    if ($('#v-book')) $('#v-book').addEventListener('click', () => openBooking(Object.assign({ villaId: v.id }, julyWeek(v))));
    $('#v-fav').addEventListener('click', () => openFav(v.id, () => { const f = isFav(v.id); const b = $('#v-fav'); if (b) { b.classList.toggle('on', f); b.innerHTML = HEART(f) + ' Preferiti'; } }));
    // foto della villa
    let foto = [];
    const phMsg = t => { const m = $('#ph-msg'); if (m) m.textContent = t || ''; };
    const rulesMsg = err => err && err.code === 'permission-denied' ? 'Per salvare le foto bisogna prima aggiornare le regole di Firestore (vedi istruzioni).' : 'Errore: ' + (err && err.message || err);
    const drawFoto = () => {
      const g = $('#ph-grid'); if (!g) return;
      const coverId = (thumbs.map[v.id] || {}).fotoId;
      g.innerHTML = foto.length ? foto.map(f => `<figure class="ph-item${f.id === coverId ? ' cover' : ''}" data-f="${esc(f.id)}">
          <button type="button" class="ph-open" data-open-f="${esc(f.id)}"><img src="${esc(f.thumb || f.img)}" alt="Foto di ${esc(v.name)}" loading="lazy"></button>
          <figcaption>${ro ? '' : f.id === coverId ? '<span class="ph-badge">Copertina</span>' : `<button type="button" class="btn small" data-cover="${esc(f.id)}">Copertina</button>`}<button type="button" class="btn small danger" data-delf="${esc(f.id)}">Elimina</button></figcaption>
        </figure>`).join('') : `<p class="note">${ro ? 'Nessuna foto.' : store.mode === 'online' ? 'Nessuna foto. Aggiungi la prima: diventa la copertina della scheda.' : 'Le foto si possono caricare solo con i dati online.'}</p>`;
    };
    const loadFoto = () => {
      if (store.mode !== 'online' || !store.listFoto) { drawFoto(); return; }
      $('#ph-grid').innerHTML = '<p class="note">Caricamento foto…</p>';
      store.listFoto(v.id).then(l => { foto = l; drawFoto(); }, err => { $('#ph-grid').innerHTML = ''; phMsg(rulesMsg(err)); });
    };
    loadFoto();
    // brochure PDF della villa (si allegano alle offerte)
    if ($('#v-bro')) {
      const LING = { it: 'Italiano', en: 'Inglese', '': 'Altra lingua' };
      let bro = [];
      const broMsg = t => { const m = $('#bro-msg'); if (m) m.textContent = t || ''; };
      const kb = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.round(n / 1000) + ' KB';
      const drawBro = () => { const el = $('#bro-list'); if (!el) return;
        el.innerHTML = bro.length ? bro.map(b => `<div class="bro-item"><span class="bro-ico">PDF</span><span class="bro-nm"><b>${esc(b.nome)}</b><small>${esc(LING[b.lingua || ''] || b.lingua)} · ${kb(b.size || 0)}</small></span>
            <button type="button" class="btn small" data-bro-dl="${esc(b.id)}">Scarica</button>${ro ? '' : `<button type="button" class="btn small danger" data-bro-del="${esc(b.id)}">Elimina</button>`}</div>`).join('')
          : `<p class="note">${ro ? 'Nessuna brochure.' : 'Nessuna brochure. Carica il PDF (fino a 10 MB): nelle Offerte potrai allegarlo alla mail.'}</p>`; };
      const loadBro = () => store.listBrochure(v.id).then(l => { bro = l.sort((a, b) => String(a.lingua).localeCompare(String(b.lingua))); drawBro(); }, err => { $('#bro-list').innerHTML = ''; broMsg(err && err.code === 'permission-denied' ? 'Per le brochure bisogna prima pubblicare le nuove regole di Firestore.' : 'Errore: ' + (err && err.message || err)); });
      loadBro();
      $('#bro-list').addEventListener('click', async e => {
        const d = e.target.closest('[data-bro-dl]'), x = e.target.closest('[data-bro-del]');
        const b = bro.find(y => y.id === (d || x || {}).dataset?.[d ? 'broDl' : 'broDel']); if (!b) return;
        if (d) { broMsg('Scaricamento…'); try { window.SDBExport.scarica(b.nome, await store.getBrochure(b)); broMsg(''); } catch (err) { broMsg('Errore: ' + (err.message || err)); } }
        if (x) { if (!(await window.SDBConferma(`La brochure "${b.nome}" verrà tolta dalla scheda della villa.`, { titolo: 'Eliminare la brochure?', ok: 'Elimina', danger: true }))) return; try { await store.deleteBrochure(b); toast('Brochure eliminata'); loadBro(); } catch (err) { broMsg('Errore: ' + (err.message || err)); } }
      });
      const ba = $('#bro-add');
      if (ba) ba.addEventListener('change', async () => {
        const f = ba.files[0]; ba.value = ''; if (!f) return;
        if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { broMsg('Serve un file PDF.'); return; }
        if (f.size > 10e6) { broMsg(`Il file è ${kb(f.size)}: il massimo è 10 MB. Esportalo più leggero (es. "dimensione file ridotta").`); return; }
        try { await store.addBrochure(v.id, f, $('#bro-lang').value, (k, n) => broMsg(n > 1 ? `Caricamento ${k} di ${n}…` : 'Caricamento…')); broMsg(''); toast('Brochure caricata'); loadBro(); }
        catch (err) { broMsg(err && err.code === 'permission-denied' ? 'Per le brochure bisogna prima pubblicare le nuove regole di Firestore.' : 'Errore: ' + (err.message || err)); }
      });
    }
    const add = $('#ph-add');
    if (add) add.addEventListener('change', async () => {
      const files = Array.from(add.files || []); add.value = ''; if (!files.length) return;
      for (let i = 0; i < files.length; i++) {
        phMsg(`Caricamento ${i + 1} di ${files.length}…`);
        try {
          const img = await compressImage(files[i], 1600, 700000);
          const th = await compressImage(files[i], 640, 70000);
          await store.addFoto(v.id, img, th, Date.now() + i, !thumbs.map[v.id] && i === 0 && !foto.length);
        } catch (err) { phMsg(rulesMsg(err)); return; }
      }
      phMsg(files.length === 1 ? 'Foto aggiunta' : files.length + ' foto aggiunte'); loadFoto();
    });
    $('#ph-grid').addEventListener('click', async e => {
      const o = e.target.closest('[data-open-f]');
      if (o) {
        const f = foto.find(x => x.id === o.dataset.openF); if (!f) return;
        const dlg = $('#dlg');
        dlg.innerHTML = `<div class="dlg sp-photo"><h3>${esc(v.name)}</h3><div class="sp-photo-box"><img src="${esc(f.img)}" alt="Foto di ${esc(v.name)}"></div><div class="foot"><a class="btn" href="${esc(f.img)}" download="${esc(v.name)}-${esc(f.id.slice(0, 6))}.jpg">Scarica</a><button type="button" class="btn primary" id="ph-close">Chiudi</button></div></div>`;
        $('#ph-close').onclick = () => dlg.close(); dlg.onclick = ev => { if (ev.target === dlg) dlg.close(); };
        if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
        return;
      }
      const c = e.target.closest('[data-cover]');
      if (c) { const f = foto.find(x => x.id === c.dataset.cover); try { await store.setCover(v.id, f.id, f.thumb); thumbs.map[v.id] = { thumb: f.thumb, fotoId: f.id }; drawFoto(); phMsg('Copertina aggiornata'); } catch (err) { phMsg(rulesMsg(err)); } return; }
      const d = e.target.closest('[data-delf]');
      if (d) {
        const fig = d.closest('figure'); const id = d.dataset.delf;
        fig.querySelector('figcaption').innerHTML = `<span class="ph-q">Eliminare?</span><button type="button" class="btn small danger solid" data-delok="${esc(id)}">Sì</button><button type="button" class="btn small" data-delno="1">No</button>`;
        return;
      }
      if (e.target.closest('[data-delno]')) { drawFoto(); return; }
      const ok = e.target.closest('[data-delok]');
      if (ok) {
        const id = ok.dataset.delok; const rest = foto.filter(x => x.id !== id);
        try { await store.deleteFoto(v.id, id, rest[0] || null); foto = rest; if ((thumbs.map[v.id] || {}).fotoId === id) thumbs.map[v.id] = rest[0] ? { thumb: rest[0].thumb, fotoId: rest[0].id } : undefined; drawFoto(); phMsg('Foto eliminata'); }
        catch (err) { phMsg(rulesMsg(err)); }
      }
    });
    if (!ro) $('#v-dup').addEventListener('click', () => {
      store.upsertVilla(JSON.parse(JSON.stringify(v)));
      const c = JSON.parse(JSON.stringify(v)); c.id = S.uid('v'); c.name = v.name + ' (copia)'; c.order = (v.order ?? 0) + 0.5;
      store.upsertVilla(c); toast('Villa duplicata'); location.hash = 'villa-' + c.id;
    });
    if (!ro) $('#v-del').addEventListener('click', () => {
      const n = data().bookings.filter(b => b.villaId === v.id).length;
      $('#v-confirm').innerHTML = `<div class="confirm-bar"><div><b>Eliminare ${esc(v.name)}?</b> ${n ? `Verranno eliminati anche i suoi <b>${n} periodi</b> dal calendario. ` : ''}Gli scontrini collegati restano nell'app Scontrini, ma non saranno più agganciati ${n ? 'a queste prenotazioni' : 'a questa villa'}. L'operazione non si può annullare.</div><button class="btn small danger solid" id="vd-ok">Elimina</button><button class="btn small" id="vd-no">Annulla</button></div>`;
      $('#vd-ok').addEventListener('click', () => { clearTimeout(saveT); store.removeVilla(v.id); toast('Villa eliminata'); location.hash = 'ville'; });
      $('#vd-no').addEventListener('click', () => { $('#v-confirm').innerHTML = ''; });
    });
  }

  /* =====================================================================
     APPUNTI
     ===================================================================== */
  function viewNotes() {
    main.innerHTML = `<div class="page"><div class="wrap">
      <div class="head"><div><h1>Appunti</h1><div class="sub">Ville da valutare, prezzi da chiedere, promemoria. Era il foglio “90”.</div></div><div class="actions"><span class="saved" id="saved"></span></div></div>
      <textarea class="notes-area" id="notes" aria-label="Appunti">${esc(data().notes)}</textarea></div></div>`;
    let t; $('#notes').addEventListener('input', e => { $('#saved').textContent = 'Modifiche in corso…'; clearTimeout(t); t = setTimeout(() => { store.setNotes(e.target.value); $('#saved').textContent = 'Salvato'; }, 400); });
  }

  /* =====================================================================
     IMPOSTAZIONI
     ===================================================================== */
  let perTab = 'bisettimanale';
  /* Impostazioni divise in pagine: al computer menu a sinistra, sul cellulare un indice a voci
     (#impostazioni) che apre ogni pagina (#impostazioni-<pagina>) con "‹ Impostazioni" per tornare. */
  function setPages() {
    const nAcc = ((data().accessi && data().accessi.utenti) || []).length; const nLoc = locList().length;
    return [
      ['generale', 'Generale', 'Tema, nome e date della stagione'],
      ['listini', 'Listini e periodi', 'Giorno di cambio, periodi, valori per le nuove ville'],
      ['aspetto', 'Aspetto predefiniti', 'Stati e colori, ' + nLoc + ' località'],
      ['servizi', 'Servizi e inclusioni', 'Prezzi predefiniti dei servizi, voci incluse nelle offerte'],
      store.mode === 'online' && isFull() ? ['account', 'Account e accessi', nAcc ? nAcc + (nAcc === 1 ? ' account autorizzato' : ' account autorizzati') : 'Chi può entrare e in quali pagine'] : null,
      window.SDBReport ? ['schede', 'Schede incomplete', 'Campi non compilati di ogni villa'] : null,
      store.mode === 'online' && isAdmin() && window.SDBBorsellini ? ['carte', 'Carte di credito', (() => { const n = S.carteDi(settings()).length; return n ? n + (n === 1 ? ' carta' : ' carte') + ' e chi le usa' : 'Carte dei concierge, per dividere le spese'; })()] : null,
      window.SDBContratto && isAdmin() ? ['contratto', 'Contratto', 'Modello del Booking Form, acconto, saldo, dati bancari'] : null,
      ['dati', 'Dati e backup', 'Backup e pulizia di fine stagione']
    ].filter(Boolean).filter(p => isFull() || p[0] === 'generale');
  }
  function viewSettings(sub) {
    const st = S.migraCarichi(settings());
    const pages = setPages();
    if (sub && !pages.some(p => p[0] === sub)) { location.hash = 'impostazioni'; return; }
    const cur = sub || 'generale'; const curP = pages.find(p => p[0] === cur);
    const pg = (k, html) => `<div class="set-page" data-sp="${k}"${k === cur ? '' : ' hidden'}>${html}</div>`;
    window.scrollTo(0, 0);
    main.innerHTML = `<div class="page"><div class="wrap">
      <div class="head set-head ${sub ? 'has-sub' : 'is-index'}"><div><a class="set-back" href="#impostazioni">‹ Impostazioni</a><h1><span class="t-main">Impostazioni</span><span class="t-sub">${esc(curP[1])}</span></h1></div><div class="actions"><span class="saved" id="saved"></span></div></div>
      <div class="set-layout ${sub ? 'has-sub' : 'is-index'}">
      <nav class="set-nav" aria-label="Pagine delle impostazioni">${pages.map(([k, l, d]) => `<a href="#impostazioni-${k}" class="${k === cur ? 'on' : ''}"><span class="sn-t">${esc(l)}<small>${esc(d)}</small></span><span class="sn-chev" aria-hidden="true">›</span></a>`).join('')}</nav>
      <div class="set-body"><h2 class="set-title">${esc(curP[1])}</h2>
      ${pg('generale', `      <section class="card"><h2>Tema</h2>
        <div class="field"><span>Tema</span><div class="seg" id="s-theme">${[['light', 'Chiaro (panna)'], ['dark', 'Scuro'], ['auto', 'Come il dispositivo']].map(([k, l]) => `<button type="button" data-v="${k}" class="${ui.theme === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <p class="note">La scelta vale solo per questo dispositivo.</p></section>
      <section class="card"><h2>Stagione</h2><div class="grid">
        <label class="field"><span>Nome</span><input id="s-name" value="${esc(st.seasonName)}"></label>
        <label class="field"><span>Inizio calendario</span><input type="date" id="s-start" value="${esc(st.seasonStart)}"></label>
        <label class="field"><span>Fine calendario</span><input type="date" id="s-end" value="${esc(st.seasonEnd)}"></label></div></section>`)}
      ${store.mode === 'online' && isFull() ? pg('account', `${isAdmin() ? `<section class="card${data().protezione ? '' : ' danger-card'}" id="prot-card"></section>` : ''}
      <section class="card" id="acc-card"><h2>Account autorizzati</h2>
        <p class="note">Chi è in questo elenco può accedere con il proprio account Google. Scegli a quale app può entrare e, per Summer Database, il suo profilo. Senza profilo l'account non vede nessuna villa. Solo gli amministratori possono modificare l'elenco.</p>
        <div id="acc-list"></div>
        <form class="loc-new" id="acc-add" autocomplete="off"><input id="acc-email" type="email" placeholder="email Google"><input id="acc-nome" placeholder="Nome (facoltativo)"><button class="btn small">Aggiungi account</button></form>
        <div id="acc-msg"></div>
      </section>
      <section class="card" id="prof-card"><h2>Profili utente</h2>
        <p class="note">Ogni account usa un profilo, che decide cosa vede e cosa può fare. Le ville si condividono dalla scheda di ogni villa, nella sezione "Condivisa con": un profilo nuovo e una villa nuova non sono condivisi con nessuno. Gli amministratori vedono sempre tutto.</p>
        <div id="prof-list"></div>
        ${isAdmin() ? '<form class="loc-new" id="prof-add" autocomplete="off"><input id="prof-name" placeholder="Nome del profilo (es. Agenti esterni)"><button class="btn small">Aggiungi profilo</button></form>' : ''}
        <div id="prof-msg"></div>
      </section>
      <section class="card"><h2>Questo dispositivo</h2>
        <p class="note">Accesso come <b>${esc(store.user || '')}</b>.</p>
        <div><button class="btn" id="s-logout">Esci da questo dispositivo</button></div></section>`) : ''}
      ${pg('aspetto', `<section class="card"><h2>Stati delle prenotazioni</h2>
        <p class="note">Sono gli stati che scegli nella finestra della prenotazione, con il loro colore predefinito. Nella prenotazione puoi sempre dare un colore diverso al singolo affitto. Le prenotazioni con un colore scelto a mano lo mantengono; le altre seguono il colore dello stato. "Blocca" indica se lo stato rende la villa non disponibile.</p>
        <div id="st-list" class="st-admin"></div>
        <form class="loc-new st-new" id="st-add" autocomplete="off"><input id="st-add-n" placeholder="Nuovo stato (es. Manutenzione)"><input type="color" class="dot" id="st-add-c" value="#2f6fd6" aria-label="Colore"><label class="st-blk"><input type="checkbox" id="st-add-b" checked> Blocca</label><button class="btn small">Aggiungi stato</button></form>
      </section>
      <section class="card"><h2>Località</h2>
        <p class="note">È l'elenco da cui scegli la località nella scheda di ogni villa e che usi come filtro. Se due nomi indicano lo stesso posto (es. P.CERVO e PORTO CERVO), usa "Unisci in…": tutte le ville passano al nome scelto.</p>
        <div id="loc-list" class="loc-admin"></div>
        <div class="loc-new"><input id="loc-add-in" placeholder="Nuova località"><button type="button" class="btn small" id="loc-add">Aggiungi</button></div>
      </section>`)}
      ${pg('servizi', `<section class="card"><div class="h2-bar"><h2>Servizi delle offerte e delle prenotazioni</h2><button type="button" class="btn small" data-srvord aria-pressed="false">Riordina e togli</button></div>
        <div class="srv-intro"><p class="note">Ogni riga mostra <b>come funziona per periodo</b> (Sett. · Bisett. · Mese · 2 mesi): chi paga (<b>Cliente</b>, <b>Omaggio Esmeralda</b> = le spese riducono il nostro margine, <b>Omaggio proprietario</b> = spese a carico del proprietario) e come si presenta nell'offerta (<b>non di default</b> = extra da aggiungere a mano; <b>totale unico</b> = già spuntato, compreso nel prezzo e nel listino della villa; <b>a parte</b> = già spuntato, voce separata con il suo prezzo). Si cambia con <b>Modifica…</b>, insieme ai prezzi (a soggiorno, a settimana, al giorno, regole), all'acquisto previsto (solo per la <b>Verifica di stagione</b>) e a "In offerta" (togliendolo il servizio diventa una voce solo delle note spese). Nelle note spese un servizio spuntato nella prenotazione è una spesa offerta; altrimenti è un extra del cliente (spese aggiuntive). Per una sola villa i servizi a carico del proprietario si scelgono nella scheda villa ("Servizi compresi nel prezzo").</p>
          <div class="srv-prova" id="srv-prova"><h4>Prova</h4><p class="note">Scegli una villa o scrivi le condizioni: ogni servizio e voce mostra qui sotto quanto costa e quanto si vende.</p>
            <div class="pv-sg"><label>Villa <select id="sp-villa"><option value="">— nessuna —</option>${data().villas.slice().sort((x, y) => String(x.name).localeCompare(String(y.name), 'it', { numeric: true })).map(v0 => `<option value="${esc(v0.id)}">${esc(v0.name)}</option>`).join('')}</select></label>
              <label>Località <select id="sp-loc"><option value="">—</option>${Array.from(new Set((st.localita && st.localita.length ? st.localita : locList()).map(x => String(x).trim().toUpperCase()).filter(Boolean))).sort().map(l => `<option value="${esc(l)}">${esc(l)}</option>`).join('')}</select></label>
              <label>Camere <input id="sp-cam" inputmode="numeric" placeholder="—"></label><label>Ospiti <input id="sp-osp" inputmode="numeric" placeholder="—"></label><label>Notti <input id="sp-n" inputmode="numeric" placeholder="7"></label></div></div></div>
        <div class="tbl-wrap"><table class="prices srv-tbl srv-noedit"><thead><tr><th>Voce</th><th title="Con la spunta la voce è un servizio: compare nella prenotazione e nelle offerte, con i prezzi">In offerta</th><th>Di norma a carico di</th><th title="Predefinito: entra da solo nel prezzo di listino (spese servizi della scheda villa, se a carico del cliente) e nell'offerta parte già spuntato">Predefinito</th><th>Prezzo</th>${canAcq() ? '<th title="Solo per la verifica di fine stagione: non entra nelle spese">Acquisto previsto €</th>' : ''}<th title="Prezzo proposto nelle offerte">Vendita €</th><th>Usato</th><th class="col-act"></th></tr></thead>
          <tbody id="srv-list"></tbody></table></div>
        <form class="loc-new" id="srv-add" autocomplete="off"><input id="srv-add-n" placeholder="Nuovo servizio (es. Baby sitter, Noleggio barca)"><button class="btn small">Aggiungi servizio</button></form>
      </section>
      <section class="card"><div class="h2-bar"><h2>Voci delle note spese</h2><button type="button" class="btn small" data-srvord aria-pressed="false">Riordina e togli</button></div>
        <p class="note">Categorie delle note spese che non sono servizi (es. carburante, manutenzione): non compaiono nella prenotazione né nei testi dell'offerta. A carico di Cliente = spesa aggiuntiva, Proprietario = a carico del proprietario, Esmeralda = spesa della prenotazione. Chi paga, i prezzi e come si presenta nell'offerta (con un prezzo di vendita si può proporre al punto 3) si cambiano con Modifica…; con "In offerta" nella stessa finestra la voce diventa un servizio. Rinominare o togliere una voce non cambia gli scontrini già inseriti.</p>
        <div class="tbl-wrap"><table class="prices srv-tbl srv-noedit">
          <tbody id="cat-list"></tbody>
          <tbody><tr class="srv-sep"><td colspan="${canAcq() ? 10 : 9}"><b>Voci fisse</b> <small class="note">regole proprie, non si cambiano</small> <span class="cat-chips">${CAT_FISSE.map(c => `<span>${esc(c)} <small class="note">· ${({ 'Affitto proprietario': 'Esmeralda', 'Commissione agenzia': 'Esmeralda', 'Danni villa': 'cliente (aggiuntiva)', 'Restituzione deposito sicurezza': 'deposito', 'Addebito cliente': 'entrata', 'Addebito proprietario': 'entrata' })[c] || ''}</small></span>`).join('')}</span></td></tr></tbody></table></div>
        <form class="loc-new" id="vc-add" autocomplete="off"><input id="vc-add-n" placeholder="Nuova voce delle note spese (es. Carburante)"><button class="btn small">Aggiungi voce</button></form>
        <div id="cat-srv" hidden></div>
        <form id="cat-add" hidden><input id="cat-add-n"><input type="checkbox" id="cat-add-agg"></form>
      </section>
      <section class="card"><h2>Inclusioni delle offerte</h2>
        <p class="note">Sono le voci "Le tariffe includono" della mail di offerta, in italiano e in inglese. Quelle con la spunta sono già selezionate in ogni nuova offerta; nell'offerta le puoi togliere o aggiungere una alla volta. Puoi <b>collegare una voce a un servizio</b>: nell'offerta quella voce si attiva solo quando spunti il servizio come incluso (es. "Pulizia finale e lavanderia finale standard" con il servizio Pulizia finale).</p>
        <div id="inc-list" class="inc-admin"></div>
        <form class="inc-new" id="inc-add" autocomplete="off"><input id="inc-add-it" placeholder="Nuova voce in italiano"><input id="inc-add-en" placeholder="In inglese"><button class="btn small">Aggiungi</button></form>
      </section>
      <section class="card"><h2>Tariffe delle utenze</h2>
        <p class="note">Prezzo per unità usato per calcolare le utenze dalle letture dei contatori (riepilogo della prenotazione). In una prenotazione si può scrivere una tariffa diversa.</p>
        <div class="ut-def">${[['acqua', 'Acqua', '€ / m³'], ['gas', 'Gas', '€ / m³'], ['luce', 'Elettricità', '€ / kWh']].map(([k, l, u]) => { const t = (st.tariffeUtenze || {})[k];
          return `<label class="field"><span>${l} <small class="note">${u}</small></span><input data-utd="${k}" inputmode="decimal" value="${typeof t === 'number' ? esc(String(t).replace('.', ',')) : ''}" placeholder="es. 0,45"></label>`; }).join('')}</div>
      </section>
      <section class="card"><h2>Agenzie</h2>
        <p class="note">Le agenzie che portano clienti, con la loro percentuale. Il listino delle ville comprende già la percentuale massima (campo Agenzia % del listino, di norma 10%): se a un'agenzia dai meno, il nostro margine aumenta. Nella prenotazione scegli l'agenzia e vedi quanto riconoscerle.</p>
        <div class="tbl-wrap"><table class="prices ag-tbl"><thead><tr><th>Agenzia</th><th>Percentuale %</th><th>Usata</th><th></th></tr></thead><tbody id="ag-list"></tbody></table></div>
        <form class="loc-new" id="ag-add" autocomplete="off"><input id="ag-add-n" placeholder="Nuova agenzia (es. Agenzia Rossi)"><input id="ag-add-p" inputmode="decimal" placeholder="%" style="max-width:90px"><button class="btn small">Aggiungi agenzia</button></form>
      </section>`)}
      ${pg('listini', `<section class="card"><h2>Giorno di cambio</h2>
        <div class="field"><span>Le settimane predefinite vanno</span><div class="seg" id="s-cambio">${[['sabato', 'Da sabato a sabato'], ['domenica', 'Da domenica a domenica']].map(([k, l]) => `<button type="button" data-c="${k}" class="${(st.cambio || 'domenica') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <p class="note">Vale per tutte le ville. Nella scheda di ogni villa, sopra il listino prezzi, puoi scegliere un giorno diverso solo per quella villa. Anche le tariffe bisettimanali, mensili e bimensili seguono lo stesso giorno. I prezzi già inseriti restano collegati alla stessa settimana.</p>
        <p class="note" id="s-cambio-n"></p></section>
      <section class="card"><h2>Periodi di bisettimanale, mensile e bimensile</h2>
        <div class="tabs" id="sp-tabs">${S.TARIFFE.filter(x => x.key !== 'settimanale').map(x => `<button type="button" data-t="${x.key}" class="${x.key === perTab ? 'on' : ''}">${x.label}</button>`).join('')}</div>
        <div id="sp-state" class="cambio-row"></div>
        <div class="tbl-wrap"><table class="prices ptable"><thead><tr><th>Periodo</th><th>Dal (check-in)</th><th>Al (check-out)</th><th>Notti</th></tr></thead><tbody id="sp-per"></tbody></table></div>
        <p class="note">Sono le date predefinite per tutte le ville. Nella scheda di una villa puoi sostituirle solo per quella villa. Il numero dei periodi resta fisso, così ogni prezzo resta collegato al suo periodo.</p></section>
      <section class="card"><h2>Valori iniziali per una nuova villa</h2><div class="tbl-wrap"><table class="prices ptable"><thead><tr><th>Tariffa</th><th>Arrotonda a €</th><th>Margine %</th><th>Margine minimo €</th><th>Agenzia %</th></tr></thead><tbody>
        ${S.TARIFFE.map(x => `<tr><td class="per">${x.label}</td><td><input data-d="${x.key}" data-k="arrotonda" value="${esc(st.defaults[x.key].arrotonda)}"></td><td><input data-d="${x.key}" data-k="margine" value="${esc(Math.round(st.defaults[x.key].margine * 1000) / 10)}"></td><td><input data-d="${x.key}" data-k="minimo" value="${esc(st.defaults[x.key].minimo === undefined ? S.MARGINE_MIN : st.defaults[x.key].minimo)}"></td><td><input data-d="${x.key}" data-k="agenzia" value="${esc(Math.round((st.defaults[x.key].agenzia === undefined ? S.AGENZIA_DEF : Number(st.defaults[x.key].agenzia) || 0) * 1000) / 10)}"></td></tr>`).join('')}
      </tbody></table></div></section>`)}
      ${window.SDBReport ? pg('schede', '<section class="card" id="rp-card"></section>') : ''}
      ${store.mode === 'online' && isAdmin() && window.SDBBorsellini ? pg('carte', '<div id="carte-card"></div>') : ''}
      ${window.SDBContratto && isAdmin() ? pg('contratto', '<div id="ct-card"><p class="note">Caricamento…</p></div>') : ''}
      ${pg('dati', `${store.mode === 'online' && isFull() ? `<section class="card" id="ab-card"><h2>Backup automatico su questo dispositivo</h2>
        <p class="note">Ogni giorno, la prima volta che apri l'app, scarica da solo un backup completo nella cartella <b>Download</b>: ville con listini di acquisto e vendita, prenotazioni, impostazioni, profili e note spese (senza foto). Una volta a settimana copia i file su una chiavetta e staccala: una copia scollegata resta al sicuro anche se Firebase venisse cancellato.</p>
        <label class="flag ab-flag"><input type="checkbox" id="ab-on" ${lsGet(AUTOKEY) === 'si' ? 'checked' : ''}><span><b>Scarica un backup ogni giorno</b><small>Vale solo per questo computer o telefono. Consigliato sul computer.</small></span></label>
        <p class="note" id="ab-last">${lsGet(LASTKEY) ? 'Ultimo backup automatico su questo dispositivo: ' + esc(S.dmy(lsGet(LASTKEY))) + '.' : 'Nessun backup automatico ancora su questo dispositivo.'}</p>
      </section>` : ''}
      ${store.mode === 'online' && isFull() && window.SDBImportaSito ? '<section class="card" id="is-card"></section>' : ''}
      ${isFull() && window.SDBCaricaCartella ? '<section class="card" id="cc-card"></section>' : ''}
      <section class="card"><h2>Backup e dati</h2>
        <p class="note">${store.mode === 'online' ? `Dati online, condivisi tra gli account autorizzati. Accesso come <b>${esc(store.user || '')}</b>. Esporta comunque un backup ogni tanto.` : 'I dati sono salvati solo in questo browser. Esporta un backup ogni tanto.'}</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          <button class="btn" id="s-export">Esporta backup (.json)</button>
          <label class="btn" for="s-import" title="Aggiunge e aggiorna ville e periodi. Non cancella nulla.">Importa backup</label><input type="file" id="s-import" accept=".json,.txt,application/json,text/plain,*/*" hidden>
          <button class="btn" id="s-copy">Copia backup negli appunti</button>
          ${store.listenOfferte ? '<button class="btn" id="s-contatti" title="Excel con email e telefoni dei clienti a cui è stata fatta un\'offerta (dallo Storico delle offerte)">Esporta contatti</button>' : ''}
          ${window.SDB_SEED && store.mode === 'local' ? `<button class="btn danger" id="s-reset">Ripristina dati dall'Excel</button>` : ''}
        </div>
        <p class="note">L'importazione aggiunge e aggiorna ville e periodi presenti nel file. Non cancella nulla e non tocca gli scontrini.</p>
        <div id="s-msg"></div>
      </section>
      <section class="card danger-card"><h2>Pulizia per la nuova stagione</h2>
        <p class="note">Svuota il calendario e le note spese per ripartire con l'anno successivo. <b>Le schede delle ville restano intatte</b>: dati, prezzi settimanali, bisettimanali, mensili e bimensili, foto, preferiti e impostazioni. Prima di cancellare l'app scarica un archivio con tutto quello che sta per eliminare. Serve la password di pulizia.</p>
        <div id="wipe-pass"></div>
        <div class="wipe-btns">
          <button class="btn danger" id="w-book">Cancella tutte le prenotazioni (${data().bookings.length})</button>
          ${store.mode === 'online' ? `<button class="btn danger" id="w-sc">Cancella tutte le note spese${spese.ready ? ' (' + spese.list.length + ')' : ''}</button>` : ''}
        </div>
        <div id="wipe-box"></div>
      </section>`)}
    </div></div></div></div>`;
    $('#s-theme').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ui.theme = b.dataset.v; saveUI(); applyTheme(); $$('#s-theme button').forEach(x => x.classList.toggle('on', x === b)); });
    let t;
    const save = () => { $('#saved').textContent = 'Modifiche in corso…'; clearTimeout(t); t = setTimeout(() => { store.setSettings(JSON.parse(JSON.stringify(st))); refreshShell('impostazioni'); $('#saved').textContent = 'Salvato'; programmaSpese(); }, 400); };
    if (!isFull()) ['#s-name', '#s-start', '#s-end'].forEach(q => { const el = $(q); if (el) el.disabled = true; });
    $('#s-name').addEventListener('input', e => { st.seasonName = e.target.value; save(); });
    $('#s-start').addEventListener('change', e => { if (e.target.value) { st.seasonStart = e.target.value; save(); } });
    $('#s-end').addEventListener('change', e => { if (e.target.value) { st.seasonEnd = e.target.value; save(); } });
    const drawPerDef = () => {
      const t = perTab; const custom = !!(st.periodiPredefiniti && st.periodiPredefiniti[t]);
      const list = S.periodsFor(st, null, t);
      $('#sp-state').innerHTML = custom
        ? `<span class="note">Date modificate a mano.</span><button type="button" class="btn small" id="sp-reset">Torna alle date automatiche</button>`
        : `<span class="note">Date automatiche: seguono il giorno di cambio (${esc(st.cambio || 'domenica')}). Modificane una per personalizzarle.</span>`;
      $('#sp-per').innerHTML = list.map((p, i) => `<tr><td><input data-pi="${i}" data-pk="label" value="${esc(p.label)}"></td><td><input type="date" data-pi="${i}" data-pk="from" value="${esc(p.from)}"></td><td><input type="date" data-pi="${i}" data-pk="to" value="${esc(p.to)}"></td><td class="mg">${S.diffDays(p.from, p.to)}</td></tr>`).join('');
      const r = $('#sp-reset'); if (r) r.onclick = () => { delete st.periodiPredefiniti[t]; save(); drawPerDef(); };
    };
    drawPerDef();
    $('#sp-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; perTab = b.dataset.t; $$('#sp-tabs button').forEach(x => x.classList.toggle('on', x === b)); drawPerDef(); });
    $('#sp-per').addEventListener('change', e => {
      const el = e.target; if (!el.dataset.pk || !el.value) return;
      const t = perTab; st.periodiPredefiniti = st.periodiPredefiniti || {};
      if (!st.periodiPredefiniti[t]) st.periodiPredefiniti[t] = JSON.parse(JSON.stringify(S.periodsFor(st, null, t)));
      const p = st.periodiPredefiniti[t][Number(el.dataset.pi)]; const prev = p[el.dataset.pk]; p[el.dataset.pk] = el.value;
      if (!(p.to > p.from)) { p[el.dataset.pk] = prev; toast('Il check-out deve essere dopo il check-in'); drawPerDef(); return; }
      save(); drawPerDef();
    });
    // ---- account autorizzati (meta/accessi) ----
    const APPS = [['summer', 'Summer Database'], ['scontrini', 'Scontrini']];
    const accUsers = () => JSON.parse(JSON.stringify((data().accessi && data().accessi.utenti) || []));
    const accSave = list => Promise.resolve(store.setAccessi(list)).then(() => { $('#acc-msg').innerHTML = ''; drawAcc(); toast('Account aggiornati'); }, err => {
      $('#acc-msg').innerHTML = `<div class="warn err">${err && err.code === 'permission-denied' ? 'Non puoi modificare l\'elenco: serve un account amministratore, e le regole di Firestore devono essere aggiornate (vedi istruzioni).' : 'Salvataggio non riuscito: ' + esc(err.message || err)}</div>`;
    });
    const profMap = () => data().profili || {};
    const profIds = () => Object.keys(profMap()).sort((a, b) => String(profMap()[a].nome || '').localeCompare(String(profMap()[b].nome || ''), 'it'));
    const drawAcc = () => {
      const box = $('#acc-list'); if (!box) return;
      const list = accUsers(); const pm = profMap();
      box.innerHTML = list.length ? `<div class="tbl-wrap"><table class="prices acc-tbl"><thead><tr><th>Account</th>${APPS.map(([, l]) => `<th>${l}</th>`).join('')}<th>Profilo in Summer Database</th><th></th></tr></thead><tbody>
        ${list.map((u, i) => `<tr><td><b>${esc(u.nome || u.email)}</b>${u.nome ? `<small class="note">${esc(u.email)}</small>` : ''}</td>${APPS.map(([k, l]) => `<td class="acc-app" data-l="${l}"><input type="checkbox" data-ui="${i}" data-app="${k}" ${(u.app || []).includes(k) ? 'checked' : ''} aria-label="${l}"></td>`).join('')}
          <td class="acc-prof">${(u.app || []).includes('summer') ? `<select data-up="${i}" aria-label="Profilo"><option value="">— nessun profilo (non vede niente) —</option>${profIds().map(k => `<option value="${esc(k)}" ${u.profilo === k ? 'selected' : ''}>${esc(pm[k].nome || 'Profilo')}${pm[k].completo ? ' · completo' : ''}</option>`).join('')}</select>` : '<span class="note">—</span>'}</td>
          <td><button type="button" class="btn small danger" data-urm="${i}">Togli</button></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="note">Nessun account nell\'elenco: per ora entrano solo gli amministratori scritti nelle regole di Firestore.</p>';
    };
    if ($('#acc-card')) {
      drawAcc();
      $('#acc-list').addEventListener('change', e => {
        const sel = e.target.closest('[data-up]'); if (!sel) return;
        const l = accUsers(); const u = l[Number(sel.dataset.up)]; const pr = profMap()[sel.value];
        if (u.email === String(store.user || '').toLowerCase() && !(pr && pr.completo)) { sel.value = u.profilo || ''; toast('Al tuo account puoi dare solo un profilo con accesso completo'); return; }
        if (sel.value) u.profilo = sel.value; else delete u.profilo;
        accSave(l);
      });
      $('#acc-list').addEventListener('change', e => { const cb = e.target.closest('[data-ui]'); if (!cb) return; const l = accUsers(); const u = l[Number(cb.dataset.ui)];
        if (u.email === String(store.user || '').toLowerCase() && cb.dataset.app === 'summer' && !cb.checked) { cb.checked = true; toast('Non puoi togliere a te stesso l\'accesso a Summer Database'); return; } u.app = (u.app || []).filter(x => x !== cb.dataset.app); if (cb.checked) u.app.push(cb.dataset.app); accSave(l); });
      $('#acc-list').addEventListener('click', e => {
        const b = e.target.closest('[data-urm]'); if (!b) return;
        const l = accUsers(); const u = l[Number(b.dataset.urm)];
        if (u.email === String(store.user || '').toLowerCase()) { toast('Non puoi togliere il tuo account mentre lo stai usando'); return; }
        b.outerHTML = `<span class="as-rmq">Togliere ${esc(u.email)}? Non potrà più entrare. <button type="button" class="btn small danger solid" data-urmok="${b.dataset.urm}">Togli</button></span>`;
      });
      $('#acc-list').addEventListener('click', e => { const b = e.target.closest('[data-urmok]'); if (!b) return; const l = accUsers(); l.splice(Number(b.dataset.urmok), 1); accSave(l); });
      $('#acc-add').addEventListener('submit', e => {
        e.preventDefault(); const email = $('#acc-email').value.trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Email non valida'); $('#acc-email').focus(); return; }
        const l = accUsers(); if (l.some(u => u.email === email)) { toast('Account già presente'); return; }
        l.push({ email, nome: $('#acc-nome').value.trim(), app: email === String(store.user || '').toLowerCase() ? ['summer', 'scontrini'] : ['scontrini'] }); $('#acc-email').value = ''; $('#acc-nome').value = ''; accSave(l);
      });
    }
    // ---- profili utente (meta/profili) ----
    const PROF_OPTS = [
      ['acquisto', 'Prezzi', [[false, 'Solo listino di vendita'], [true, 'Anche prezzi di acquisto']]],
      ['dettaglio', 'Prenotazioni nel calendario', [[true, 'Con tutti i dettagli'], [false, 'Solo ND, senza dettagli']]],
      ['modifica', 'Prenotazioni', [[false, 'Solo visualizzare'], [true, 'Aggiungere e modificare']]]
    ];
    const profMsg = h => { const m = $('#prof-msg'); if (m) m.innerHTML = h || ''; };
    const profSave = map => Promise.resolve(store.setProfili(map)).then(() => { profMsg(''); drawProf(); drawAcc(); }, err => profMsg(`<div class="warn err">${err && err.code === 'permission-denied' ? 'Solo un amministratore può modificare i profili.' : 'Salvataggio non riuscito: ' + esc(err.message || err)}</div>`));
    // profili aperti/chiusi (si ricordano su questo dispositivo); il profilo appena creato si apre
    const PROFKEY = 'summer-db-profili-aperti';
    const profOpen = (() => { try { return new Set(JSON.parse(localStorage.getItem(PROFKEY) || '[]')); } catch (_) { return new Set(); } })();
    const saveOpen = () => { try { localStorage.setItem(PROFKEY, JSON.stringify(Array.from(profOpen))); } catch (_) {} };
    const drawProf = () => {
      const box = $('#prof-list'); if (!box) return; const pm = profMap(); const users = accUsers(); const adm = isAdmin();
      box.innerHTML = profIds().length ? profIds().map(k => { const p = pm[k]; const nAcc = users.filter(u => u.profilo === k).length; const nV = (p.ville || []).filter(id => villaById(id)).length;
        const riass = p.completo ? 'Completo: vede e modifica tutto' : [(p.pagine || []).length ? (p.pagine || []).map(x => (PAGES.find(y => y[0] === x) || [x, x])[1]).join(', ') : 'nessuna pagina', p.acquisto ? 'anche acquisto' : 'solo vendita', (p.pagine || []).includes('disponibilita') ? (!p.dettaglio ? 'solo ND' : p.modifica ? 'modifica prenotazioni' : 'vede prenotazioni') : ''].filter(Boolean).join(' · ');
        return `<details class="prof-item" data-pid="${esc(k)}"${profOpen.has(k) ? ' open' : ''}>
          <summary class="prof-sum"><b>${esc(p.nome || 'Profilo')}</b><span class="note">${nAcc} account · ${p.completo ? 'tutte le ville' : nV + (nV === 1 ? ' villa' : ' ville')} · ${esc(riass)}</span><i class="chev" aria-hidden="true"></i></summary>
          <div class="prof-body">
          <div class="prof-top"><input data-pn value="${esc(p.nome || '')}" aria-label="Nome del profilo" ${adm ? '' : 'disabled'}>
            ${adm && !nAcc ? '<button type="button" class="btn small danger" data-pdel>Elimina</button>' : ''}</div>
          <div class="prof-opt"><span class="lbl">Accesso</span><div class="seg small" data-pk="completo">${[[false, 'Limitato'], [true, 'Completo: vede e modifica tutto']].map(([v, l]) => `<button type="button" data-v="${v}" class="${!!p.completo === v ? 'on' : ''}" ${adm ? '' : 'disabled'}>${l}</button>`).join('')}</div></div>
          ${p.completo ? '' : `<div class="prof-opt"><span class="lbl">Pagine</span><div class="pg-chips">${PAGES.filter(([pk]) => pk !== 'borsellini').map(([pk, l]) => `<label class="pg-chip"><input type="checkbox" data-ppg="${pk}" ${(p.pagine || []).includes(pk) ? 'checked' : ''} ${adm ? '' : 'disabled'}><span>${l}</span></label>`).join('')}</div></div>`}
          ${p.completo ? '' : PROF_OPTS.filter(([pk]) => pk === 'acquisto' ? (p.pagine || []).includes('disponibilita') || (p.pagine || []).includes('ville') : (p.pagine || []).includes('disponibilita')).map(([pk, lbl, opts]) => { const off = pk === 'modifica' && !p.dettaglio; return `<div class="prof-opt"><span class="lbl">${lbl}</span><div class="seg small" data-pk="${pk}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${(off ? false : !!p[pk]) === v ? 'on' : ''}" ${adm && !off ? '' : 'disabled'}>${l}</button>`).join('')}</div>${off ? '<span class="note">Con "Solo ND" le prenotazioni si possono solo vedere.</span>' : ''}</div>`; }).join('')}
          ${p.completo || !(p.pagine || []).includes('ville') ? '' : `<div class="prof-opt"><span class="lbl">Dati della scheda villa nascosti</span><div class="pg-chips ris-chips">${RIS_FIELDS.map(([fk, l]) => `<label class="pg-chip"><input type="checkbox" data-pris="${fk}" ${S.nascostiDi(p).includes(fk) ? 'checked' : ''} ${adm ? '' : 'disabled'}><span>${l}</span></label>`).join('')}</div></div>`}
        </div></details>`; }).join('') : '<p class="note">Nessun profilo. Creane uno, poi assegnalo agli account qui sopra.</p>';
    };
    if ($('#prof-card')) {
      drawProf();
      $('#prof-list').addEventListener('toggle', e => { const d = e.target; if (!d.matches || !d.matches('details.prof-item')) return; if (d.open) profOpen.add(d.dataset.pid); else profOpen.delete(d.dataset.pid); saveOpen(); }, true);
      const upd = (pid, f) => { const pm = JSON.parse(JSON.stringify(profMap())); if (!pm[pid]) return; f(pm[pid]); profSave(pm); };
      $('#prof-list').addEventListener('click', e => {
        const it = e.target.closest('[data-pid]'); if (!it) return; const pid = it.dataset.pid;
        const b = e.target.closest('[data-pk] button'); if (b && !b.disabled) { const pk = b.closest('[data-pk]').dataset.pk; upd(pid, p => { p[pk] = b.dataset.v === 'true'; if (pk === 'dettaglio' && !p.dettaglio) p.modifica = false; }); return; }
        if (e.target.closest('[data-pdel]')) { const pm = JSON.parse(JSON.stringify(profMap())); delete pm[pid]; profSave(pm); toast('Profilo eliminato'); }
      });
      $('#prof-list').addEventListener('change', e => {
        const it = e.target.closest('[data-pid]'); if (!it) return; const pid = it.dataset.pid;
        const rc = e.target.closest('[data-pris]'); if (rc) { upd(pid, p => { const s0 = new Set(S.nascostiDi(p)); if (rc.checked) s0.add(rc.dataset.pris); else s0.delete(rc.dataset.pris); p.nascosti = RIS_FIELDS.map(f => f[0]).filter(k => s0.has(k)); delete p.scheda; }); return; }
        const cb = e.target.closest('[data-ppg]'); if (cb) { upd(pid, p => { const s0 = new Set(p.pagine || []); if (cb.checked) s0.add(cb.dataset.ppg); else s0.delete(cb.dataset.ppg); p.pagine = PAGES.map(x => x[0]).filter(k => s0.has(k)); }); return; }
        const nm = e.target.closest('[data-pn]'); if (nm && nm.value.trim()) upd(pid, p => { p.nome = nm.value.trim(); });
      });
      const pa = $('#prof-add'); if (pa) pa.addEventListener('submit', e => {
        e.preventDefault(); const nome = $('#prof-name').value.trim(); if (!nome) { $('#prof-name').focus(); return; }
        const pm = JSON.parse(JSON.stringify(profMap())); const id = S.uid('p'); profOpen.add(id); saveOpen();
        pm[id] = { nome, completo: false, acquisto: false, dettaglio: true, modifica: false, nascosti: S.CAMPI_NASCOSTI_DEFAULT.slice(), pagine: ['disponibilita', 'ville'], ville: [] };
        $('#prof-name').value = ''; profSave(pm); toast(`Profilo ${nome} creato: ora condividi le ville dalla loro scheda`);
      });
    }
    // ---- protezione dei dati nel database (una volta sola) ----
    const drawProt = () => {
      const box = $('#prot-card'); if (!box) return;
      if (data().protezione && data().campiSeparati) { box.className = 'card'; box.innerHTML = `<h2>Protezione dei dati</h2><div class="warn ok">Attiva. Prezzi di acquisto, dettagli delle prenotazioni e campi delle schede stanno in archivi separati: ogni profilo riceve solo le ville e i dati che gli spettano.</div>`; return; }
      if (data().protezione) {
        box.className = 'card danger-card';
        box.innerHTML = `<h2>Protezione dei campi delle schede: da aggiornare</h2>
          <p class="note">Per scegliere i campi nascosti profilo per profilo, ogni campo della scheda va salvato a parte. Una volta sola:</p>
          <ol class="prot-steps"><li>Pubblica le <b>regole di Firestore aggiornate</b>.</li><li>Premi <b>Aggiorna la protezione</b>. Le schede restano identiche; finché non lo fai, i campi nascosti si nascondono solo sullo schermo.</li></ol>
          <div><button type="button" class="btn danger solid" id="sep-go">Aggiorna la protezione</button></div><div id="sep-msg"></div>`;
        $('#sep-go').onclick = async () => {
          const m = $('#sep-msg'); const go = $('#sep-go'); go.disabled = true;
          try { const n = await store.separaCampi(t => { m.innerHTML = `<p class="note">${esc(t)}</p>`; }); m.innerHTML = `<div class="warn ok">Fatto: ${n} schede aggiornate. L'app si ricarica…</div>`; setTimeout(() => location.reload(), 1500); }
          catch (x) { go.disabled = false; m.innerHTML = `<div class="warn err">${x && x.code === 'permission-denied' ? 'Le regole di Firestore aggiornate non sono ancora pubblicate: pubblicale e riprova. Non è stato modificato nulla.' : 'Operazione non riuscita: ' + esc(x.message || x)}</div>`; }
        };
        return;
      }
      box.innerHTML = `<h2>Protezione dei dati: da attivare</h2>
        <p class="note">Finché non è attiva, i profili limitano solo quello che si vede nell'app. Per attivarla:</p>
        <ol class="prot-steps"><li>Pubblica le <b>nuove regole di Firestore</b> nella console Firebase (Firestore → Regole).</li><li>Torna qui e premi <b>Attiva la protezione</b>. L'app scarica prima un backup completo, poi sposta prezzi di acquisto e dettagli riservati negli archivi protetti. Ville, prezzi e prenotazioni restano gli stessi.</li></ol>
        <div><button type="button" class="btn danger solid" id="prot-go">Attiva la protezione</button></div><div id="prot-msg"></div>`;
      $('#prot-go').onclick = async () => {
        const m = $('#prot-msg'); const go = $('#prot-go'); go.disabled = true;
        try {
          const blob = new Blob([JSON.stringify(Object.assign({ exportedAt: new Date().toISOString(), nota: 'backup prima della protezione dei dati' }, data()), null, 1)], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'summer-database-backup-prima-protezione-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove();
          const r = await store.protectData(t => { m.innerHTML = `<p class="note">${esc(t)}</p>`; });
          m.innerHTML = `<div class="warn ok">Protezione attiva: ${r.villas} ville e ${r.bookings} prenotazioni. L'app si ricarica…</div>`;
          setTimeout(() => location.reload(), 1500);
        } catch (x) {
          go.disabled = false;
          m.innerHTML = `<div class="warn err">${x && x.code === 'permission-denied' ? 'Le nuove regole di Firestore non sono ancora pubblicate: pubblicale e riprova. Non è stato modificato nulla.' : 'Operazione non riuscita: ' + esc(x.message || x)}</div>`;
        }
      };
    };
    drawProt();
    // ---- stati delle prenotazioni (settings.stati) ----
    const stSave = list => { st.stati = list.map(x => ({ key: x.key, label: x.label, color: x.color, blocks: !!x.blocks, scadenza: !!x.scadenza })); save(); };
    const stDraft = cfg => stati(cfg).map(x => ({ key: x.key, label: x.label, color: x.color, blocks: x.blocks, scadenza: conScadSt(x), base: x.base }));
    const drawStati = () => {
      const cfgNow = st.stati; const list = stDraft(cfgNow);
      const count = k => data().bookings.filter(b => b.status === k).length;
      $('#st-list').innerHTML = list.map((x, i) => `<div class="st-row" data-si="${i}">
        <input data-sl value="${esc(x.label)}" aria-label="Nome dello stato">
        <input type="color" class="dot" data-sc value="${esc(x.color)}" aria-label="Colore di ${esc(x.label)}">
        <label class="st-blk"><input type="checkbox" data-sb ${x.blocks ? 'checked' : ''}> Blocca</label>
        <label class="st-blk" title="Nella prenotazione compare la data di scadenza; avviso 2 giorni prima"><input type="checkbox" data-sx ${x.scadenza ? 'checked' : ''}> Con scadenza</label>
        <span class="note">${count(x.key)} ${count(x.key) === 1 ? 'prenotazione' : 'prenotazioni'}</span>
        <span class="chip" style="background:${esc(x.color)};color:${S.inkFor(x.color)}">${esc(x.label)}</span>
        <span class="loc-act">${x.base && String(x.color).toLowerCase() !== S.STATUS_COLOR[x.key] ? `<button type="button" class="btn small" data-sr>Colore originale</button>` : ''}${!x.base && !count(x.key) ? '<button type="button" class="btn small danger" data-sd>Togli</button>' : ''}</span></div>`).join('');
      return list;
    };
    let stList = drawStati();
    const stUpd = (i, f, redraw) => { f(stList[i]); stSave(stList); if (redraw) stList = drawStati(); else { const r = $(`#st-list [data-si="${i}"] .chip`); r.style.background = stList[i].color; r.style.color = S.inkFor(stList[i].color); r.textContent = stList[i].label; } };
    $('#st-list').addEventListener('input', e => { const row = e.target.closest('[data-si]'); if (!row) return; const i = Number(row.dataset.si);
      if (e.target.matches('[data-sc]')) stUpd(i, x => { x.color = e.target.value; });
      if (e.target.matches('[data-sl]')) { const v = e.target.value.trim(); if (v) stUpd(i, x => { x.label = v; }); } });
    $('#st-list').addEventListener('change', e => { const row = e.target.closest('[data-si]'); if (!row) return; const i = Number(row.dataset.si);
      if (e.target.matches('[data-sb]')) stUpd(i, x => { x.blocks = e.target.checked; }, true);
      if (e.target.matches('[data-sx]')) stUpd(i, x => { x.scadenza = e.target.checked; }, true);
      if (e.target.matches('[data-sc]')) stList = drawStati();
      if (e.target.matches('[data-sl]') && !e.target.value.trim()) e.target.value = stList[i].label; });
    $('#st-list').addEventListener('click', e => { const row = e.target.closest('[data-si]'); if (!row) return; const i = Number(row.dataset.si);
      if (e.target.closest('[data-sr]')) stUpd(i, x => { x.color = S.STATUS_COLOR[x.key]; }, true);
      if (e.target.closest('[data-sd]')) { stList.splice(i, 1); stSave(stList); stList = drawStati(); toast('Stato tolto'); } });
    $('#st-add').addEventListener('submit', e => {
      e.preventDefault(); const label = $('#st-add-n').value.trim(); if (!label) { $('#st-add-n').focus(); return; }
      if (stList.some(x => x.label.toLowerCase() === label.toLowerCase())) { toast('Esiste già uno stato con questo nome'); return; }
      const slug = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'stato';
      let key = slug; let n = 2; while (stList.some(x => x.key === key)) key = slug + '-' + n++;
      stList.push({ key, label, color: $('#st-add-c').value, blocks: $('#st-add-b').checked }); stSave(stList); stList = drawStati();
      $('#st-add-n').value = ''; toast(`Aggiunto lo stato ${label}`);
    });
    // ---- servizi (settings.servizi) ----
    const srvUsed = k => data().bookings.filter(b => Array.isArray(b.servizi) && b.servizi.includes(k)).length;
    const srvBaseUsed = k => data().bookings.filter(b => b[k]).length;
    const prezziSrv = () => (st.prezziServizi = st.prezziServizi || {});
    const srvTbls = { addEventListener: (ev, fn) => $$('.srv-tbl').forEach(t => t.addEventListener(ev, fn)) };
    let acqSrv = JSON.parse(JSON.stringify(data().serviziAcquisto || {})); let tAcq = null;
    const fmtP = x => typeof x === 'number' ? fmtNum(x) : '';
    // celle dei prezzi (unità, acquisto, vendita), uguali per servizi e voci delle note spese (chiave 'voce:<nome>')
    // riassunto dei prezzi variabili (località, gruppi o fasce) sul tasto della riga
    const varTxt = k => { const pz = prezziSrv()[k] || {}, r = pz.regola || {}, nl = Object.keys(pz.loc || {}).length, cosa = /Ospiti$/.test(r.tipo || '') ? 'ospiti' : 'camere';
      const t = r.tipo && !S.REG_PERS.includes(r.tipo) ? (r.tipo.indexOf('gruppi') === 0 ? `ogni ${r.n || '?'} ${cosa}` : `${(r.fasce || []).length} fasce di ${cosa}`) : ''; return [t, nl ? `${nl} località` : ''].filter(Boolean).join(' · '); };
    // come funziona per periodo: carico (servizi: per tariffa, caricoTar) e in offerta ('no' = non offerto di default, 'tot' = offerto · totale unico / offerto, 'sep' = offerto · a parte)
    const perCar = (k, t) => S.caricoSet(st, k, S.isVoceKey(k) ? null : t);
    const perOff = (k, t) => !(S.predefSet(st, k) && S.predefSet(st, k, t)) ? (S.esclTarDi(st, k, t) ? 'escl' : 'no') : perCar(k, t) === 'parte' && S.quotaTarDi(st, k, t) === 'separato' ? 'sep' : 'tot';
    const PER_CAR = { esmeralda: 'Omaggio Esmeralda', parte: 'Cliente', proprietario: 'Omaggio proprietario' };
    const perTxt = (c, o) => o === 'escl' ? (c === 'parte' ? 'Cliente' : PER_CAR[c]) + ' · non incluso' : c === 'parte' ? 'Cliente · ' + ({ no: 'non di default', tot: 'totale unico', sep: 'a parte' })[o] : PER_CAR[c] + (o === 'no' ? ' · non di default' : '');
    // riepilogo in sola lettura: periodi uguali uniti (es. "Sett. · Bisett.: Cliente · totale unico")
    const perHtml = k => { const g = []; S.TARIFFE.forEach(t => { const c = perCar(k, t.key), o = perOff(k, t.key), x = g[g.length - 1]; if (x && x.c === c && x.o === o) x.t.push(t.key); else g.push({ c, o, t: [t.key] }); });
      return `<span class="srv-per">${g.map(x => `<span class="per-chip per-${x.c}${x.o === 'no' ? ' per-no' : x.o === 'escl' ? ' per-no per-escl' : ''}"><b>${x.t.length === S.TARIFFE.length ? 'Tutti i periodi' : x.t.map(t => S.TAR_BREVE[t]).join(' · ')}</b> ${esc(perTxt(x.c, x.o))}</span>`).join('')}</span>`; };
    // riga 2: riepilogo non modificabile (i prezzi si cambiano nella finestra "Prezzi variabili…")
    const prezziTd = k => { const pz = prezziSrv()[k] || {}; const vt = varTxt(k), u = S.srvUnita(st, k);
      const ul = u.giornaliero ? 'al giorno' : u.settimanale ? `a settimana${u.coeff !== 1 ? ` · dalla 2ª sett. × ${String(u.coeff).replace('.', ',')}` : ''}` : 'a soggiorno';
      const cosaF = S.perCamere(st, k) ? 'camere' : 'ospiti';
      const un = S.isOre(st, k) ? `${ul} · personale ${S.isGiorn(st, k) ? S.lblPrezzo(st, k) : 'a ore'} secondo ${cosaF === 'camere' ? 'le camere' : 'gli ospiti'}: ${S.figureDi(st, k).map(f => f.it + (f.da > 1 ? ` (da ${f.da} ${cosaF})` : '')).join(', ')}` : ul;
      const eur = x => typeof x === 'number' ? fmtNum(x) + ' €' : '—';
      return `<td class="c-per">${perHtml(k)}</td>` + `<td class="c-var"><button type="button" class="btn small" data-pvar title="Prezzi, regole, acquisto previsto e In offerta">Modifica…</button></td>
        <td class="srv-sum"><span>${esc(un)}</span>${vt ? `<span class="note">${esc(vt)}</span>` : ''}${provaHtml(k)}</td>`; };
    // riquadro Prova (accanto al testo): le stesse condizioni per tutte le voci, risultato nel riepilogo di ogni riga
    const prova = { villa: '', loc: '', cam: '', osp: '', n: '' };
    const provaHtml = k => { const vill = { location: prova.loc, totalBedrooms: Number(prova.cam) || 0, guests: Number(prova.osp) || 0 }, notti = Number(prova.n) || 7, opz = { villa: vill, ospiti: vill.guests };
      const pz = prezziSrv()[k] || {}, eur = x => typeof x === 'number' ? fmtNum(x) + ' €' : '—';
      // a ore: la formula di ogni figura e il totale
      if (S.isOre(st, k)) { const r = S.oreCalc(st, k, notti, Object.assign({}, opz, { acq: canAcq() ? acqSrv : null })), n2 = x => x != null ? fmtNum(x) : '?';
        const mt = r.unita === 'giorno' ? ` × ${fmtNum(r.giorni)} gg` : r.unita === 'settimana' ? ` × ${fmtNum(Math.round(r.giorni * 100) / 100)} sett.` : '';
        const riga = (z, c, h) => r.giorn ? `${esc(z.it)} ${n2(z[h])} ${r.lbl}${mt} = ${eur(z[c])}` : `${esc(z.it)} ${n2(z[h])} €/h × ${n2(z.ore)} h${mt} = ${eur(z[c])}`;
        return `<span class="srv-pr srv-pr-ore">Prova (${r.perCamere ? r.camere + ' camere' : r.ospiti + ' ospiti'}, ${notti} notti)${canAcq() ? `<span>Acquisto: ${r.righe.map(z => riga(z, 'a', 'ah')).join(' + ')} = <b>${eur(r.acquisto)}</b></span>` : ''}<span>Vendita: ${r.righe.map(z => riga(z, 'v', 'vh')).join(' + ')} = <b>${eur(r.vendita)}</b></span>${canAcq() && r.vendita != null && r.acquisto != null ? `<span>Margine <b>${eur(r.vendita - r.acquisto)}</b></span>` : ''}</span>`; }
      const fV = S.srvPrezzoV(st, k, typeof pz.vendita === 'number' ? pz.vendita : null, notti, opz), fA = canAcq() ? S.srvPrezzoV(st, k, typeof acqSrv[k] === 'number' ? acqSrv[k] : null, notti, Object.assign({}, opz, { acq: acqSrv })) : null;
      return `<span class="srv-pr">Prova (${notti} notti): ${canAcq() ? `acquisto <b>${eur(fA)}</b> · ` : ''}vendita <b>${eur(fV)}</b>${typeof fV === 'number' && typeof fA === 'number' ? ` · margine <b>${eur(fV - fA)}</b>` : ''}</span>`; };
    const salvaAcq = () => { ($('#saved') || {}).textContent = 'Modifiche in corso…'; clearTimeout(tAcq); tAcq = setTimeout(() => { Promise.resolve(store.setServiziAcquisto(JSON.parse(JSON.stringify(acqSrv)))).then(() => { ($('#saved') || {}).textContent = 'Salvato'; }, err => { ($('#saved') || {}).textContent = ''; toast(err && err.code === 'permission-denied' ? 'Per i prezzi di acquisto predefiniti bisogna pubblicare la nuova regola di Firestore' : 'Errore: ' + (err && err.message || err)); }); }, 500); };
    // sposta i prezzi da una chiave all'altra (rinomina di una voce, voce ↔ servizio)
    const muoviPrezzi = (da, a, copia) => { const p0 = prezziSrv(); if (p0[da]) { const o0 = Object.assign({}, p0[da]); if (S.isVoceKey(a)) { delete o0.carico; delete o0.incluso; } p0[a] = Object.assign({}, p0[a], o0); if (!copia) delete p0[da]; }
      let ch = false; Object.keys(acqSrv).forEach(z => { if (z === da || z.indexOf(da + '@') === 0) { acqSrv[a + z.slice(da.length)] = acqSrv[z]; if (!copia) delete acqSrv[z]; ch = true; } }); if (ch) salvaAcq(); };
    // righe raggruppate per carico: Esmeralda → Proprietario → Cliente (servizi in ordine alfabetico; voci nel loro ordine, frecce dentro il gruppo)
    const GRP_ORD = ['esmeralda', 'proprietario', 'parte'];
    const GRP_TIT = { esmeralda: 'A carico di Esmeralda', proprietario: 'A carico del proprietario', parte: 'A carico del cliente' };
    const grpRow = c => `<tr class="srv-grp"><td colspan="${canAcq() ? 10 : 9}">${GRP_TIT[c]}</td></tr>`;
    // (v289) ordine dei servizi scelto con le frecce: meta/settings.ordineServizi = [chiave] (dentro il gruppo del carico e della spunta di default; i mai spostati in ordine alfabetico dopo)
    const srvGk = k => S.caricoSet(st, k) + (S.predefSet(st, k) ? '+' : '');
    const srvOrdinati = () => { const ord = Array.isArray(st.ordineServizi) ? st.ordineServizi : [], pos = k => { const i = ord.indexOf(k); return i < 0 ? 1e6 : i; };
      return servizi(st.servizi, st.serviziBase || {}).slice().sort((a, b) => (GRP_ORD.indexOf(S.caricoSet(st, a.key)) - GRP_ORD.indexOf(S.caricoSet(st, b.key))) || (S.predefSet(st, b.key) - S.predefSet(st, a.key)) || (pos(a.key) - pos(b.key)) || a.label.localeCompare(b.label, 'it')); };
    const srvVicino = (l, i, d) => { const g = srvGk(l[i].key); let j = i + d; while (j >= 0 && j < l.length && srvGk(l[j].key) !== g) j += d; return j >= 0 && j < l.length ? j : -1; };
    const drawSrv = () => {
      const list = srvOrdinati(); const giaVoce = n0 => catLibere(st).some(c => c.toLowerCase() === n0.toLowerCase());
      const tolti = servizi(st.servizi, st.serviziBase || {}, true).filter(x => x.off && !giaVoce(x.label));
      $('#srv-list').innerHTML = list.map((x, i) => { const g = S.caricoSet(st, x.key), gh = !i || S.caricoSet(st, list[i - 1].key) !== g ? grpRow(g) : ''; const n = x.base ? srvBaseUsed(x.key) : srvUsed(x.key); const pz = prezziSrv()[x.key] || {}; const inc = pz.incluso !== false; return gh + `<tr class="srv-tr" data-sk="${esc(x.key)}" data-pk="${esc(x.key)}">
        <td class="c-nome"><input data-sl value="${esc(x.label)}" aria-label="Nome del servizio"></td>
        ${prezziTd(x.key)}
        <td class="note c-uso">${n} prenot.</td>
        <td class="loc-act col-act"><span class="inc-act"><button type="button" class="btn small" data-smv="-1" ${srvVicino(list, i, -1) >= 0 ? '' : 'disabled'} aria-label="Sposta su">↑</button><button type="button" class="btn small" data-smv="1" ${srvVicino(list, i, 1) >= 0 ? '' : 'disabled'} aria-label="Sposta giù">↓</button>${x.base || !n ? '<button type="button" class="btn small danger" data-sd>Togli</button>' : ''}</span></td></tr>`; }).join('')
        + (tolti.length ? `<tr class="srv-tolti"><td colspan="10" class="note">Tolti: ${tolti.map(x => `${esc(x.label)} <button type="button" class="btn small" data-sr="${esc(x.key)}">Rimetti</button>`).join(' ')}</td></tr>` : '');
    };
    srvTbls.addEventListener('input', e => { const row = e.target.closest('[data-pk]'); if (!row) return; const k = row.dataset.pk;
      if (e.target.matches('[data-pv]')) { const v = S.parseMoney(e.target.value); prezziSrv()[k] = Object.assign({}, prezziSrv()[k], { vendita: typeof v === 'number' ? v : null }); save(); }
      if (e.target.matches('[data-pq]')) { const t = String(e.target.value).trim().replace(',', '.'), v = Number(t); if (t !== '' && v >= 0) { const o0 = Object.assign({}, prezziSrv()[k], { coeff: v }); delete o0.volte; prezziSrv()[k] = o0; save(); } }
      if (e.target.matches('[data-pa]')) { const v = S.parseMoney(e.target.value); if (typeof v === 'number') acqSrv[k] = v; else delete acqSrv[k];
        salvaAcq(); }
    });
    srvTbls.addEventListener('click', e => { const bt = e.target.closest('[data-pvar]'); if (!bt) return; const row = bt.closest('[data-pk]'); apriVar(row.dataset.pk, (row.querySelector('[data-sl],[data-cn]') || {}).value || ''); });
    // finestra "Prezzi variabili": regola (gruppi / fasce di ospiti o camere) e prezzo per località; acquisti nella parte protetta
    const apriVar = (k, nome) => {
      const vec = document.getElementById('dlg-pvar'); if (vec) vec.remove(); const d = document.createElement('dialog'); d.id = 'dlg-pvar'; d.className = 'dlg-pvar'; document.body.appendChild(d);
      const pz = prezziSrv()[k] || {}, r0 = JSON.parse(JSON.stringify(S.regolaDi(st, k) || { tipo: '' })), acq = canAcq(), u0 = S.unitaDi(st, k);
      const locs = Array.from(new Set((st.localita && st.localita.length ? st.localita : locList()).map(x => String(x).trim().toUpperCase()).filter(Boolean))).sort();
      const fz = S.fasceDi(r0).map(f => ({ da: f.da, a: f.a, vendita: f.vendita, acquisto: typeof acqSrv[k + '@f:' + f.da] === 'number' ? acqSrv[k + '@f:' + f.da] : acqSrv[k + '@f:' + f.a] }));
      const num = v => { const x = S.parseMoney(v); return typeof x === 'number' ? x : null; }, fmt = x => typeof x === 'number' ? fmtNum(x) : '';
      const gz = S.figureDi(st, k).map(f => Object.assign({}, f, { acquisto: acqSrv[k + '@h:' + f.id] }));
      const uSel = () => d.querySelector('#pv-u').value, gdOn = () => uSel() !== 'ore', ggOn = () => ['ore', 'giorno'].includes(uSel()), lblU = () => ({ ore: '€/h', giorno: '€/giorno', settimana: '€/settimana', soggiorno: '€ a soggiorno' })[uSel()];
      const drawG = () => { d.querySelector('#pv-gl').classList.toggle('pv-gd', gdOn()); d.querySelector('#pv-gl').classList.toggle('pv-gg', ggOn()); d.querySelector('#pv-gl').innerHTML = `<div class="pv-gr pv-gh${acq ? ' acq' : ''}"><span>Figura (italiano)</span><span>English</span><span>da ${/Camere$/.test(d.querySelector('#pv-t').value) ? 'camere' : 'ospiti'}</span>${acq ? `<span>acquisto ${lblU()}</span>` : ''}<span>vendita ${lblU()}</span>${gdOn() ? '' : '<span>ore al giorno</span>'}${ggOn() ? '<span>giorni a sett.</span>' : ''}<span></span></div>` + gz.map((f, i) => `<div class="pv-gr${acq ? ' acq' : ''}" data-gi="${i}"><input data-git value="${esc(f.it || '')}" placeholder="es. Butler"><input data-gen value="${esc(f.en || '')}" placeholder="es. Butler"><input data-gda inputmode="numeric" value="${f.da != null ? f.da : ''}" placeholder="1">${acq ? `<input data-gac inputmode="decimal" value="${esc(fmt(f.acquisto))}" placeholder="—">` : ''}<input data-gve inputmode="decimal" value="${esc(fmt(f.vendita))}" placeholder="—">${gdOn() ? '' : `<input data-gor inputmode="decimal" value="${esc(fmt(f.ore))}" placeholder="—">`}${ggOn() ? `<input data-ggg inputmode="numeric" value="${f.gg != null ? f.gg : ''}" placeholder="7" title="Giorni a settimana di norma: vuoto o 7 = ogni giorno (notti + 1)">` : ''}<button type="button" class="btn small danger" data-gdel ${gz.length > 1 ? '' : 'disabled'}>Togli</button></div>`).join(''); };
      const leggiG = () => { d.querySelectorAll('.pv-gr[data-gi]').forEach(rw => { const f = gz[Number(rw.dataset.gi)]; if (!f) return; f.it = rw.querySelector('[data-git]').value.trim(); f.en = rw.querySelector('[data-gen]').value.trim();
        f.da = Number(String(rw.querySelector('[data-gda]').value).replace(/\D/g, '')) || 1; if (acq) f.acquisto = num(rw.querySelector('[data-gac]').value); f.vendita = num(rw.querySelector('[data-gve]').value);
        const go = rw.querySelector('[data-gor]'); if (go) { const oz = String(go.value).trim().replace(',', '.'); f.ore = oz !== '' && Number(oz) >= 0 ? Number(oz) : null; }
        const gq = rw.querySelector('[data-ggg]'); if (gq) { const z = Number(String(gq.value).replace(/\D/g, '')); f.gg = z >= 1 && z < 7 ? z : null; } }); };
      const draw = () => { const t = d.querySelector('#pv-t').value, cosa = /Ospiti$/.test(t) ? 'ospiti' : 'camere', pers = S.REG_PERS.includes(t);
        d.querySelector('#pv-std').hidden = pers; d.querySelector('#pv-fig').hidden = !pers;
        const gd = uSel() !== 'ore', pu = d.querySelector('#pv-u'); pu.disabled = false; pu.title = ''; d.querySelector('#pv-hw').hidden = !(uSel() === 'ore' && !pers);
        d.querySelector('#pv-ggw').hidden = !(['ore', 'giorno'].includes(uSel()) && !pers);
        d.querySelector('#pv-snw').hidden = !['ore', 'giorno'].includes(uSel());
        const fn0 = d.querySelector('#pv-fnote'); if (fn0.dataset.ore == null) fn0.dataset.ore = fn0.innerHTML;
        d.querySelector('#pv-fnote').innerHTML = gd ? `Ogni figura entra quando gli ospiti (o le camere della villa) sono almeno "da". Prezzo = Σ figure (${lblU()})${({ giorno: ' × giorni (notti + 1, o i giorni scritti nell\'offerta)', settimana: ' × settimane', soggiorno: ', una volta per il soggiorno' })[uSel()]}. Ospiti = quelli dell\'offerta o della prenotazione, se no la capienza della villa.` : d.querySelector('#pv-fnote').dataset.ore;
        d.querySelector('#pv-g').hidden = t.indexOf('gruppi') !== 0; d.querySelector('#pv-f').hidden = t.indexOf('fasce') !== 0;
        d.querySelectorAll('.pv-cosa').forEach(z => { z.textContent = cosa; });
        d.querySelector('#pv-fl').innerHTML = fz.map((f, i) => `<div class="pv-fr" data-fi="${i}"><span>da</span><input data-fd inputmode="numeric" value="${f.da != null ? f.da : ''}"><span>a</span><input data-ff inputmode="numeric" value="${f.a != null ? f.a : ''}" placeholder="oltre" title="Vuoto = e oltre"><span class="pv-cosa">${cosa}</span>${acq ? `<span>→ acquisto €</span><input data-fa inputmode="numeric" value="${esc(fmt(f.acquisto))}">` : '<span>→</span>'}<span>vendita €</span><input data-fv inputmode="numeric" value="${esc(fmt(f.vendita))}"><button type="button" class="btn small danger" data-fdel>Togli</button></div>`).join('') || '<p class="note">Nessuna fascia.</p>'; };
      d.innerHTML = `<form class="dlg" method="dialog"><h3>Modifica · ${esc(nome)}</h3>
        <label class="flag pv-off"><input type="checkbox" id="pv-off" ${S.isVoceKey(k) ? '' : 'checked'}><span><b>In offerta</b> <small class="note">servizio della prenotazione e delle offerte; senza spunta è solo una voce delle note spese</small></span></label>
        <div class="pv-per"><h4>Come funziona per periodo</h4><table class="pv-pt"><thead><tr><th></th>${S.TARIFFE.map(t => `<th>${S.TAR_BREVE[t.key]}</th>`).join('')}</tr></thead><tbody>
          <tr><th>A carico di</th>${S.isVoceKey(k) ? `<td colspan="${S.TARIFFE.length}"><select data-pc="*">${S.CARICHI.map(c => `<option value="${c}" ${perCar(k) === c ? 'selected' : ''}>${PER_CAR[c]}</option>`).join('')}</select></td>` : S.TARIFFE.map(t => `<td><select data-pc="${t.key}">${S.CARICHI.map(c => `<option value="${c}" ${perCar(k, t.key) === c ? 'selected' : ''}>${PER_CAR[c]}</option>`).join('')}</select></td>`).join('')}</tr>
          <tr><th>In offerta</th>${S.TARIFFE.map(t => `<td><select data-po="${t.key}" data-v="${perOff(k, t.key)}"></select></td>`).join('')}</tr></tbody></table>
          <p class="note"><b>In offerta</b>: Non di default = extra da aggiungere a mano; Totale unico / A parte / Offerto = già spuntato nell'offerta. Nelle offerte e nel listino vale il periodo scelto; nella prenotazione e nelle note spese quello delle notti (meno di 14 = Sett., 14–27 = Bisett., 28–55 = Mese, 56 e oltre = 2 mesi). <b>Totale unico</b> = compreso nel prezzo e nel listino della villa; <b>a parte</b> = voce separata con il suo prezzo. Gli omaggi non si sommano al prezzo.${S.isVoceKey(k) ? ' Per una voce delle note spese chi paga vale per tutti i periodi (lo usano anche le note spese dell\'app Scontrini).' : ''}</p></div>
        <div class="pv-g"><span>Il prezzo vale</span><select id="pv-u">${[['soggiorno', 'a soggiorno (una volta)'], ['settimana', 'a settimana'], ['giorno', 'al giorno'], ['ore', 'a ore']].map(([v0, l]) => `<option value="${v0}" ${u0 === v0 ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <span id="pv-cw" ${u0 === 'settimana' ? '' : 'hidden'}>dalla 2ª sett. × <input id="pv-c" inputmode="decimal" value="${esc(String(S.srvUnita(st, k).coeff).replace('.', ','))}" title="Coefficiente delle settimane dopo la prima: 1 = stesso prezzo, 0,8 = 20% in meno"></span>
          <span id="pv-hw" hidden>ore di norma <input id="pv-h" inputmode="decimal" value="${esc(typeof pz.ore === 'number' ? String(pz.ore).replace('.', ',') : '')}" placeholder="1" title="Ore quando l'offerta o la prenotazione non le scrive (al giorno se ci sono i giorni a settimana)"></span>
          <span id="pv-snw" hidden>conta i giorni su <select id="pv-sn"><option value="">notti + 1</option><option value="notti" ${pz.giorni === 'notti' ? 'selected' : ''}>solo notti</option></select></span>
          <span id="pv-ggw" hidden>giorni a settimana di norma <input id="pv-gg" inputmode="numeric" value="${Number(pz.ggSett) >= 1 && Number(pz.ggSett) <= 7 ? pz.ggSett : ''}" placeholder="7" title="Vuoto o 7 = ogni giorno (notti + 1); es. 6 = 12 giorni su 2 settimane"></span></div>
        <p class="note">A soggiorno = una volta (es. pulizia finale); a settimana = × settimane (es. pulizia ordinaria); al giorno = × giorni, cioè notti + 1 (es. governante); a ore = prezzo all'ora × ore (es. babysitter; con il personale: €/h × ore al giorno × giorni, es. cuoco). Giorni a settimana (al giorno, a ore e per ogni figura): vuoto o 7 = ogni giorno; es. 6 = 12 giorni su 2 settimane; a ore con i giorni = €/h × ore al giorno × giorni.</p>
        <label class="field"><span>Regola</span><select id="pv-t">${S.REGOLE.map(([v0, l]) => `<option value="${v0}" ${r0.tipo === v0 ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div id="pv-std"><div class="pv-g pv-norm"><span>Prezzo normale</span>${acq ? `<label>acquisto previsto € <input id="pv-na" inputmode="numeric" value="${esc(fmt(acqSrv[k]))}" placeholder="—"></label>` : ''}<label>vendita € <input id="pv-nv" inputmode="numeric" value="${esc(fmt(pz.vendita))}" placeholder="—"></label></div>
        <p class="note">Il prezzo normale cambia secondo la villa con la regola. Ospiti = quelli dell'offerta o della prenotazione, se no la capienza della villa; camere = camere della villa. Poi si moltiplica secondo "Il prezzo vale".</p>
        <div id="pv-g" class="pv-g"><span>Prezzo × gruppi di</span><input id="pv-n" inputmode="numeric" value="${r0.n || ''}" placeholder="6"><span class="pv-cosa">ospiti</span><small class="note">es. ogni 6: da 1 a 6 × 1, da 7 a 12 × 2</small></div>
        <div id="pv-f"><div id="pv-fl"></div><button type="button" class="btn small" id="pv-fadd">+ Fascia</button><p class="note">Esempio fiori: da 1 a 4 camere → 100 €, da 5 camere (lascia vuoto "a" = e oltre) → 250 €. Fuori dalle fasce vale il prezzo normale.</p></div>
        <details class="pv-loc" ${Object.keys(pz.loc || {}).length ? 'open' : ''}><summary>Prezzo per località (es. transfer)</summary>
          <div class="pv-ll">${locs.map(l => `<div class="pv-lr" data-loc="${esc(l)}"><span>${esc(l)}</span>${acq ? `<input data-la inputmode="numeric" value="${esc(fmt(acqSrv[k + '@loc:' + l]))}" placeholder="acquisto">` : ''}<input data-lv inputmode="numeric" value="${esc(fmt(((pz.loc || {})[l] || {}).vendita))}" placeholder="vendita"></div>`).join('') || '<p class="note">Nessuna località: si aggiungono in Impostazioni → Generale.</p>'}</div>
          <p class="note">Vuoto = prezzo normale. Il prezzo della località sostituisce quello normale, poi si applica la regola (es. transfer a Porto Rafael 150 € × gruppi di 6 ospiti).</p></details></div>
        <div id="pv-fig" hidden><p class="note" id="pv-fnote">Ogni figura entra quando gli ospiti (o le camere della villa) sono almeno "da". Prezzo = Σ figure (€/h × ore al giorno) × giorni (notti + 1, o i giorni scritti nell'offerta). Ospiti = quelli dell'offerta o della prenotazione, se no la capienza della villa. Nella mail il nome è quello delle figure presenti (es. "Chef, Butler, extra Waiter and Kitchen Aid").</p>
          <div id="pv-gl"></div><button type="button" class="btn small" id="pv-gadd">+ Figura</button></div>
        <div class="foot"><button type="button" class="btn" id="pv-no">Annulla</button><button type="button" class="btn primary" id="pv-ok">Salva</button></div></form>`;
      const leggiF = () => { d.querySelectorAll('.pv-fr').forEach(rw => { const f = fz[Number(rw.dataset.fi)]; if (!f) return; const n0 = sel => { const z = Number(String(rw.querySelector(sel).value).replace(/\D/g, '')); return z > 0 ? z : null; }; f.da = n0('[data-fd]'); f.a = n0('[data-ff]'); f.vendita = num(rw.querySelector('[data-fv]').value); if (acq) f.acquisto = num(rw.querySelector('[data-fa]').value); }); };
      d.querySelector('#pv-t').onchange = () => { leggiF(); leggiG(); draw(); drawG(); };
      d.querySelector('#pv-u').onchange = e => { d.querySelector('#pv-cw').hidden = e.target.value !== 'settimana'; leggiF(); leggiG(); draw(); drawG(); };
      d.querySelector('#pv-gadd').onclick = () => { leggiG(); gz.push({ id: S.uid('f'), it: '', en: '', da: 1, vendita: null, ore: null }); drawG(); };
      d.querySelector('#pv-gl').addEventListener('click', e => { if (!e.target.closest('[data-gdel]')) return; leggiG(); gz.splice(Number(e.target.closest('[data-gi]').dataset.gi), 1); drawG(); });
      d.querySelector('#pv-fadd').onclick = () => { leggiF(); const ul = fz[fz.length - 1]; fz.push({ da: ul ? (ul.a != null ? ul.a + 1 : null) : 1, a: null, vendita: null, acquisto: null }); draw(); };
      d.querySelector('#pv-fl').addEventListener('click', e => { if (!e.target.closest('[data-fdel]')) return; leggiF(); fz.splice(Number(e.target.closest('[data-fi]').dataset.fi), 1); draw(); });
      d.querySelector('#pv-no').onclick = () => d.close();
      // legge la finestra senza salvare: { o0 = prezziServizi[k], acqK = acquisti di questa voce, err }
      const leggiTutto = () => { leggiF(); const t = d.querySelector('#pv-t').value, o0 = Object.assign({}, prezziSrv()[k]), acqK = {};
        const ff = fz.filter(f => f.da > 0).sort((a, b) => a.da - b.da);
        const err = t.indexOf('fasce') === 0 && (ff.some(f => f.a != null && f.a < f.da) || ff.some((f, i) => i && (ff[i - 1].a == null || ff[i - 1].a >= f.da)));
        const pers = S.REG_PERS.includes(t);
        if (!t) delete o0.regola; else if (pers) o0.regola = { tipo: t }; else o0.regola = t.indexOf('gruppi') === 0 ? { tipo: t, n: Number(String(d.querySelector('#pv-n').value).replace(/\D/g, '')) || null } : { tipo: t, fasce: ff.map(f => ({ da: f.da, a: f.a, vendita: f.vendita })) };
        if (t.indexOf('fasce') === 0 && acq) ff.forEach(f => { if (typeof f.acquisto === 'number') acqK[k + '@f:' + f.da] = f.acquisto; });
        const loc = {}; d.querySelectorAll('.pv-lr').forEach(rw => { const l = rw.dataset.loc, v0 = num(rw.querySelector('[data-lv]').value); if (typeof v0 === 'number') loc[l] = { vendita: v0 }; if (acq) { const a0 = num(rw.querySelector('[data-la]').value); if (typeof a0 === 'number') acqK[k + '@loc:' + l] = a0; } });
        if (Object.keys(loc).length) o0.loc = loc; else delete o0.loc;
        const nv = num(d.querySelector('#pv-nv').value); o0.vendita = typeof nv === 'number' ? nv : null;
        if (acq) { const na = num(d.querySelector('#pv-na').value); if (typeof na === 'number') acqK[k] = na; }
        const un = d.querySelector('#pv-u').value; o0.unita = un; o0.v2 = true; delete o0.volte;
        if (un === 'ore' && !pers) { const h = String(d.querySelector('#pv-h').value).trim().replace(',', '.'); if (h !== '' && Number(h) >= 0) o0.ore = Number(h); else delete o0.ore; } else delete o0.ore;
        if (['ore', 'giorno'].includes(un) && d.querySelector('#pv-sn').value === 'notti') o0.giorni = 'notti'; else delete o0.giorni;
        { const gz0 = Number(String(d.querySelector('#pv-gg').value).replace(/\D/g, '')); if (['ore', 'giorno'].includes(un) && !pers && gz0 >= 1 && gz0 <= 7) o0.ggSett = gz0; else delete o0.ggSett; }
        if (pers) { leggiG(); o0.figure = gz.map(f => Object.assign({ id: f.id, it: f.it, en: f.en, da: f.da || 1, vendita: f.vendita, ore: f.ore }, ['ore', 'giorno'].includes(un) && f.gg ? { gg: f.gg } : {})); if (acq) gz.forEach(f => { if (typeof f.acquisto === 'number') acqK[k + '@h:' + f.id] = f.acquisto; }); } if (un === 'settimana') { const ct = String(d.querySelector('#pv-c').value).trim().replace(',', '.'), cv = Number(ct); o0.coeff = ct !== '' && cv >= 0 ? cv : (typeof o0.coeff === 'number' ? o0.coeff : 1); }
        const tutte = S.TARIFFE.map(t => t.key), offT = tutte.filter(t => !['no', 'escl'].includes(d.querySelector(`[data-po="${t}"]`).value)), esclT = tutte.filter(t => d.querySelector(`[data-po="${t}"]`).value === 'escl'), sepT = tutte.filter(t => d.querySelector(`[data-po="${t}"]`).value === 'sep');
        o0.predef = offT.length > 0; if (!offT.length || offT.length === tutte.length) delete o0.predefTar; else o0.predefTar = offT;
        if (esclT.length) o0.esclTar = esclT; else delete o0.esclTar;
        delete o0.quota; if (sepT.length) { o0.quotaTar = {}; sepT.forEach(t => { o0.quotaTar[t] = 'separato'; }); } else delete o0.quotaTar;
        let carV = null; if (S.isVoceKey(k)) carV = carDi('*'); else { const cs = tutte.map(carDi); o0.carico = cs[0]; o0.incluso = cs[0] !== 'parte'; if (cs.every(c => c === cs[0])) delete o0.caricoTar; else { o0.caricoTar = {}; tutte.forEach((t, i) => { o0.caricoTar[t] = cs[i]; }); } }
        return { o0, acqK, err, carV }; };
      d.querySelector('#pv-ok').onclick = () => { const { o0, acqK, err, carV } = leggiTutto();
        if (err) { toast('Le fasce si sovrappongono o "a" è minore di "da": controlla i numeri'); return; }
        if (acq) { Object.keys(acqSrv).forEach(z => { if (z === k || z.indexOf(k + '@') === 0) delete acqSrv[z]; }); Object.assign(acqSrv, acqK); }
        if (carV) { const c = S.voceNome(k); st.categorieAggiuntive = catAgg(st).filter(x => x !== c).concat(carV === 'parte' ? [c] : []); st.categorieProprietario = catProp(st).filter(x => x !== c).concat(carV === 'proprietario' ? [c] : []); }
        prezziSrv()[k] = o0; save(); if (acq) salvaAcq(); d.close(); const off = d.querySelector('#pv-off').checked;
        if (!S.isVoceKey(k) && !off) { voceOff(k); return; } if (S.isVoceKey(k) && off) { voceOn(S.voceNome(k)); return; }
        if (S.isVoceKey(k)) drawCat(); else drawSrv(); toast('Salvato'); };
      const carDi = t => (d.querySelector(`[data-pc="${t}"]`) || d.querySelector('[data-pc="*"]')).value;
      const opzOff = t => { const sl = d.querySelector(`[data-po="${t}"]`), v0 = sl.value || sl.dataset.v, cl = carDi(t) === 'parte';
        sl.innerHTML = (cl ? [['no', 'Non di default'], ['tot', 'Totale unico'], ['sep', 'A parte']] : [['no', 'Non di default'], ['tot', 'Offerto']]).concat(S.isVoceKey(k) ? [] : [['escl', 'Non incluso']]).map(([v1, l]) => `<option value="${v1}">${l}</option>`).join('');
        sl.value = !cl && v0 === 'sep' ? 'tot' : v0; };
      S.TARIFFE.forEach(t => opzOff(t.key));
      d.querySelector('.pv-pt').addEventListener('change', e => { const c = e.target.closest('[data-pc]'); if (!c) return; S.TARIFFE.forEach(t => { if (c.dataset.pc === '*' || c.dataset.pc === t.key) opzOff(t.key); }); });
      draw(); drawG(); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };
    // tariffe in cui il servizio è offerto di default (predef + predefTar) e come si presenta al cliente (quotaTar)
    srvTbls.addEventListener('change', e => { if (!e.target.matches('[data-pt]')) return; const k = e.target.closest('[data-pk]').dataset.pk;
      const tutte = S.TARIFFE.map(t => t.key), a = tutte.filter(t => S.predefSet(st, k) && S.predefSet(st, k, t)), t0 = e.target.dataset.pt, i = a.indexOf(t0); if (i >= 0) a.splice(i, 1); else a.push(t0);
      const o0 = Object.assign({}, prezziSrv()[k]); o0.predef = a.length > 0; if (!a.length || a.length === tutte.length) delete o0.predefTar; else o0.predefTar = tutte.filter(t => a.includes(t));
      prezziSrv()[k] = o0; save(); if (S.isVoceKey(k)) drawCat(); else drawSrv(); });
    srvTbls.addEventListener('click', e => { const b = e.target.closest('[data-ptq]'); if (!b) return; const k = b.closest('[data-pk]').dataset.pk;
      const q = {}; S.TARIFFE.forEach(t => { q[t.key] = S.quotaTarDi(st, k, t.key); }); q[b.dataset.ptq] = q[b.dataset.ptq] === 'separato' ? 'totale' : 'separato';
      const o0 = Object.assign({}, prezziSrv()[k]); delete o0.quota; const sep = Object.keys(q).filter(t => q[t] === 'separato'); if (sep.length) { o0.quotaTar = {}; sep.forEach(t => { o0.quotaTar[t] = 'separato'; }); } else delete o0.quotaTar;
      prezziSrv()[k] = o0; save(); if (S.isVoceKey(k)) drawCat(); else drawSrv(); });
    srvTbls.addEventListener('change', e => { if (!e.target.matches('[data-pu]')) return; const row = e.target.closest('[data-pk]'), k = row.dataset.pk, sett = e.target.value === 'settimana';
      prezziSrv()[k] = Object.assign({}, prezziSrv()[k], { unita: sett ? 'settimana' : 'soggiorno' }); if (sett && typeof prezziSrv()[k].coeff !== 'number') prezziSrv()[k].coeff = 1; delete prezziSrv()[k].volte;
      row.querySelector('.srv-volte').hidden = !sett; save(); });
    $('#srv-list').addEventListener('click', e => { const bt = e.target.closest('[data-pi] button'); if (!bt) return; const k = bt.closest('[data-sk]').dataset.sk;
      prezziSrv()[k] = Object.assign({}, prezziSrv()[k], { carico: bt.dataset.i, incluso: bt.dataset.i !== 'parte' }); save(); drawSrv(); });
    // ---- inclusioni delle offerte (settings.inclusioni) ----
    const incList = () => (st.inclusioni = JSON.parse(JSON.stringify(S.inclusioniDi(st))));
    const drawInc = () => {
      $('#inc-list').innerHTML = S.inclusioniDi(st).map((x, i, l) => `<div class="inc-row" data-ii="${esc(x.id)}">
        <label class="inc-on" title="Spuntata di norma nelle nuove offerte"><input type="checkbox" data-ion ${x.on !== false ? 'checked' : ''}></label>
        <input data-iit value="${esc(x.it || '')}" placeholder="Italiano" aria-label="Voce in italiano"><input data-ien value="${esc(x.en || '')}" placeholder="English" aria-label="Voce in inglese">
        <select data-isrv aria-label="Servizio collegato" title="Se la colleghi a un servizio, nell'offerta la voce si attiva solo quando quel servizio è spuntato come incluso"><option value="">Sempre disponibile</option>${servizi(st.servizi, st.serviziBase || {}).map(z => `<option value="${esc(z.key)}" ${x.servizio === z.key ? 'selected' : ''}>Servizio: ${esc(z.label)}</option>`).join('')}</select>
        <span class="inc-act"><button type="button" class="btn small" data-imv="-1" ${i ? '' : 'disabled'} aria-label="Sposta su">↑</button><button type="button" class="btn small" data-imv="1" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Sposta giù">↓</button><button type="button" class="btn small danger" data-idel>Togli</button></span></div>`).join('') || '<p class="note">Nessuna voce.</p>';
    };
    drawInc();
    $('#inc-list').addEventListener('input', e => { const row = e.target.closest('[data-ii]'); if (!row) return; const l = incList(); const x = l.find(y => y.id === row.dataset.ii); if (!x) return;
      if (e.target.matches('[data-iit]')) x.it = e.target.value; else if (e.target.matches('[data-ien]')) x.en = e.target.value; else if (e.target.matches('[data-ion]')) x.on = e.target.checked; else return; st.inclusioni = l; save(); });
    $('#inc-list').addEventListener('change', e => { if (e.target.matches('[data-isrv]')) { const l = incList(); const x = l.find(y => y.id === e.target.closest('[data-ii]').dataset.ii); if (x) { x.servizio = e.target.value || ''; st.inclusioni = l; save(); } return; }
      if (!e.target.matches('[data-ion]')) return; const row = e.target.closest('[data-ii]'); const l = incList(); const x = l.find(y => y.id === row.dataset.ii); if (x) { x.on = e.target.checked; st.inclusioni = l; save(); } });
    $('#inc-list').addEventListener('click', e => { const row = e.target.closest('[data-ii]'); if (!row) return; const l = incList(); const i = l.findIndex(y => y.id === row.dataset.ii); if (i < 0) return;
      const mv = e.target.closest('[data-imv]'); if (mv) { const j = i + Number(mv.dataset.imv); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; st.inclusioni = l; save(); drawInc(); return; }
      if (e.target.closest('[data-idel]')) { l.splice(i, 1); st.inclusioni = l; save(); drawInc(); toast('Voce tolta'); } });
    $('#inc-add').addEventListener('submit', e => { e.preventDefault(); const it = $('#inc-add-it').value.trim(), en = $('#inc-add-en').value.trim(); if (!it && !en) { $('#inc-add-it').focus(); return; }
      const l = incList(); l.push({ id: S.uid('i'), it, en, on: true }); st.inclusioni = l; save(); drawInc(); $('#inc-add-it').value = ''; $('#inc-add-en').value = ''; toast('Voce aggiunta'); });
    const srvCustom = () => JSON.parse(JSON.stringify(st.servizi || (settings().servizi || [])));
    // ---- categorie delle spese (settings.categorieSpese) ----
    const drawCat = () => {
      const sv = servizi(st.servizi, st.serviziBase || {});
      $('#cat-srv').innerHTML = sv.length ? sv.map(x => `<span>${esc(x.label)}</span>`).join('') : '<span class="note">Nessun servizio</span>';
      const l = catLibere(st);
      // voci delle note spese senza prezzo, nella stessa tabella dei servizi: a carico di Esmeralda (spesa della prenotazione), cliente (aggiuntiva), proprietario
      const carC = c => catAgg(st).includes(c) ? 'parte' : catProp(st).includes(c) ? 'proprietario' : 'esmeralda';
      const ord = l.map((c, i) => ({ c, i })).sort((a, b) => (GRP_ORD.indexOf(carC(a.c)) - GRP_ORD.indexOf(carC(b.c))) || (S.predefSet(st, S.voceKey(b.c)) - S.predefSet(st, S.voceKey(a.c))) || a.i - b.i);
      const gk = c => carC(c) + (S.predefSet(st, S.voceKey(c)) ? '+' : '');
      const vicino = (c, i, d) => { const g = gk(c); let j = i + d; while (j >= 0 && j < l.length && gk(l[j]) !== g) j += d; return j >= 0 && j < l.length ? j : -1; };
      $('#cat-list').innerHTML = ord.map(({ c, i }, n0) => (!n0 || carC(ord[n0 - 1].c) !== carC(c) ? grpRow(carC(c)) : '') + `<tr class="catv-row" data-ci="${i}" data-pk="${esc(S.voceKey(c))}"><td class="c-nome"><input data-cn value="${esc(c)}" aria-label="Nome della voce"></td>
        ${prezziTd(S.voceKey(c))}<td class="note c-uso">nota spese</td>
        <td class="col-act"><span class="inc-act"><button type="button" class="btn small" data-cmv="-1" ${vicino(c, i, -1) >= 0 ? '' : 'disabled'} aria-label="Sposta su">↑</button><button type="button" class="btn small" data-cmv="1" ${vicino(c, i, 1) >= 0 ? '' : 'disabled'} aria-label="Sposta giù">↓</button><button type="button" class="btn small danger" data-cdel>Togli</button></span></td></tr>`).join('') || `<tr><td colspan="10" class="note">Nessuna voce.</td></tr>`;
    };
    const catEsiste = (n, salta) => { const t = n.toLowerCase(); return catLibere(st).some((c, i) => i !== salta && c.toLowerCase() === t) || CAT_FISSE.some(c => c.toLowerCase() === t) || servizi(st.servizi, st.serviziBase || {}).some(x => x.label.toLowerCase() === t); };
    $$('[data-srvord]').forEach(b0 => b0.addEventListener('click', e => { const on = !e.currentTarget.closest('.card').querySelector('.srv-tbl').classList.toggle('srv-noedit'); e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Fatto' : 'Riordina e togli'; }));
    $('#cat-list').addEventListener('change', e => { if (!e.target.matches('[data-cn]')) return; const row0 = e.target.closest('[data-ci]'); const i = Number(row0.dataset.ci); const v = e.target.value.trim(); const l = catLibere(st);
      if (!v || catEsiste(v, i)) { if (v) toast('Esiste già una categoria o un servizio con questo nome'); drawCat(); return; }
      const ag = catAgg(st); const was = l[i]; l[i] = v; st.categorieSpese = l; muoviPrezzi(S.voceKey(was), S.voceKey(v)); row0 && row0.setAttribute('data-pk', S.voceKey(v)); if (ag.includes(was)) st.categorieAggiuntive = ag.map(x => x === was ? v : x); const pp = catProp(st); if (pp.includes(was)) st.categorieProprietario = pp.map(x => x === was ? v : x); save(); toast('Categoria rinominata'); });
    // a carico di: cliente = categorieAggiuntive, proprietario = categorieProprietario, Esmeralda = nessuna delle due (dati letti anche dall'app Scontrini)
    $('#cat-list').addEventListener('click', e => { const bt = e.target.closest('[data-ccar]'); if (!bt) return;
      const row = bt.closest('[data-ci]'), c = catLibere(st)[Number(row.dataset.ci)], k = bt.dataset.ccar;
      st.categorieAggiuntive = catAgg(st).filter(x => x !== c).concat(k === 'parte' ? [c] : []); st.categorieProprietario = catProp(st).filter(x => x !== c).concat(k === 'proprietario' ? [c] : []);
      save(); drawCat(); toast(`${c}: ${S.CARICO_LABEL[k].toLowerCase()}`); });
    $('#cat-list').addEventListener('click', e => { const row = e.target.closest('[data-ci]'); if (!row) return; const i = Number(row.dataset.ci); const l = catLibere(st);
      const mv = e.target.closest('[data-cmv]'); if (mv) { const gj = c => (catAgg(st).includes(c) ? 1 : catProp(st).includes(c) ? 2 : 0) + (S.predefSet(st, S.voceKey(c)) ? 10 : 0), g = gj(l[i]); let j = i + Number(mv.dataset.cmv); while (j >= 0 && j < l.length && gj(l[j]) !== g) j += Number(mv.dataset.cmv); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; st.categorieSpese = l; save(); drawCat(); return; }
      if (e.target.closest('[data-cdel]')) { const was = l[i]; l.splice(i, 1); delete prezziSrv()[S.voceKey(was)]; if (typeof acqSrv[S.voceKey(was)] === 'number') { delete acqSrv[S.voceKey(was)]; salvaAcq(); } st.categorieSpese = l; st.categorieAggiuntive = catAgg(st).filter(x => x !== was); st.categorieProprietario = catProp(st).filter(x => x !== was); save(); drawCat(); toast('Categoria tolta'); } });
    // un solo modulo per aggiungere: servizio della prenotazione o solo voce delle note spese
    $('#vc-add').addEventListener('submit', e => { e.preventDefault(); $('#cat-add-n').value = $('#vc-add-n').value; $('#cat-add-agg').checked = false; $('#cat-add').dispatchEvent(new Event('submit', { cancelable: true })); if (!$('#cat-add-n').value) $('#vc-add-n').value = ''; });
    $('#cat-add').addEventListener('submit', e => { e.preventDefault(); const v = $('#cat-add-n').value.trim(); if (!v) { $('#cat-add-n').focus(); return; }
      if (catEsiste(v, -1)) { toast('Esiste già una categoria o un servizio con questo nome'); return; }
      const l = catLibere(st); l.push(v); st.categorieSpese = l; if ($('#cat-add-agg').checked) st.categorieAggiuntive = catAgg(st).concat(v); save(); drawCat(); $('#cat-add-n').value = ''; toast(`Aggiunta la categoria ${v}`); });
    drawCat();
    // Prova: villa (riempie località, camere, ospiti) o valori a mano; ridisegna i riepiloghi di tutte le righe
    const provaAgg = () => { prova.loc = $('#sp-loc').value; prova.cam = $('#sp-cam').value.replace(/\D/g, ''); prova.osp = $('#sp-osp').value.replace(/\D/g, ''); prova.n = $('#sp-n').value.replace(/\D/g, ''); drawSrv(); drawCat(); };
    $('#sp-villa').addEventListener('change', e => { const v0 = data().villas.find(z => z.id === e.target.value); if (v0) { $('#sp-loc').value = String(v0.location || '').trim().toUpperCase(); $('#sp-cam').value = S.numCampo(v0.totalBedrooms) || ''; $('#sp-osp').value = S.numCampo(v0.guests) || ''; } provaAgg(); });
    ['#sp-loc', '#sp-cam', '#sp-osp', '#sp-n'].forEach(id => $(id).addEventListener('input', provaAgg));
    drawSrv();
    $('#srv-list').addEventListener('input', e => { const row = e.target.closest('[data-sk]'); if (!row || !e.target.matches('[data-sl]')) return; const v = e.target.value.trim(); if (!v) return;
      if (EXTRAS.some(([k]) => k === row.dataset.sk)) { const bc = JSON.parse(JSON.stringify(st.serviziBase || {})); bc[row.dataset.sk] = Object.assign({}, bc[row.dataset.sk], { label: v }); st.serviziBase = bc; save(); return; }
      const l = srvCustom(); const x = l.find(y => y.key === row.dataset.sk); if (x) { x.label = v; st.servizi = l; save(); } });
    $('#srv-list').addEventListener('change', e => { const row = e.target.closest('[data-sk]'); if (row && e.target.matches('[data-sl]') && !e.target.value.trim()) drawSrv(); });
    // voce ↔ servizio: togliendo "In offerta" il servizio si nasconde (prenotazioni e note spese restano) e diventa una voce delle note spese
    // con lo stesso nome e lo stesso carico; spuntandolo una voce diventa servizio (riattiva quello con lo stesso nome, se c'era)
    const carDaVoce = c => catAgg(st).includes(c) ? 'parte' : catProp(st).includes(c) ? 'proprietario' : 'esmeralda';
    const voceOff = k => { const x = servizi(st.servizi, st.serviziBase || {}, true).find(z => z.key === k); if (!x) return; const car = S.caricoSet(st, k);
      if (x.base) { const bc = JSON.parse(JSON.stringify(st.serviziBase || {})); bc[k] = Object.assign({}, bc[k], { off: true }); st.serviziBase = bc; }
      else st.servizi = srvCustom().map(y => y.key === k ? Object.assign({}, y, { off: true }) : y);
      const l = catLibere(st); if (!l.some(c => c.toLowerCase() === x.label.toLowerCase())) l.push(x.label); st.categorieSpese = l; muoviPrezzi(k, S.voceKey(x.label), true);
      st.categorieAggiuntive = catAgg(st).filter(c => c !== x.label).concat(car === 'parte' ? [x.label] : []); st.categorieProprietario = catProp(st).filter(c => c !== x.label).concat(car === 'proprietario' ? [x.label] : []);
      save(); drawSrv(); drawInc(); drawCat(); toast(`${x.label}: ora è solo una voce delle note spese`); };
    const voceOn = nome => { const car = carDaVoce(nome); const t = nome.toLowerCase(); let x = servizi(st.servizi, st.serviziBase || {}, true).find(z => z.label.toLowerCase() === t);
      if (x && x.base) { const bc = JSON.parse(JSON.stringify(st.serviziBase || {})); bc[x.key] = Object.assign({}, bc[x.key], { off: false }); st.serviziBase = bc; }
      else if (x) st.servizi = srvCustom().map(y => y.key === x.key ? Object.assign({}, y, { off: false, label: nome }) : y);
      else { const slug = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'servizio';
        const l0 = srvCustom(); let key = slug, n = 2; while (l0.some(y => y.key === key) || EXTRAS.some(([z]) => z === key)) key = slug + '-' + n++; l0.push({ key, label: nome }); st.servizi = l0; x = { key }; }
      muoviPrezzi(S.voceKey(nome), x.key); prezziSrv()[x.key] = Object.assign({}, prezziSrv()[x.key], { carico: car, incluso: car !== 'parte' });
      st.categorieSpese = catLibere(st).filter(c => c !== nome); st.categorieAggiuntive = catAgg(st).filter(c => c !== nome); st.categorieProprietario = catProp(st).filter(c => c !== nome);
      save(); drawSrv(); drawInc(); drawCat(); toast(`${nome}: ora è un servizio (prenotazione e offerte)`); };
    $('#srv-list').addEventListener('click', e => {
      const r = e.target.closest('[data-sr]'); if (r) { const bc = JSON.parse(JSON.stringify(st.serviziBase || {})); bc[r.dataset.sr] = Object.assign({}, bc[r.dataset.sr], { off: false }); st.serviziBase = bc; save(); drawSrv(); drawInc(); drawCat(); toast('Servizio rimesso'); return; }
      const mv = e.target.closest('[data-smv]'); if (mv) { const rw = mv.closest('[data-sk]'), l = srvOrdinati(), i = l.findIndex(x => x.key === rw.dataset.sk), j = i < 0 ? -1 : srvVicino(l, i, Number(mv.dataset.smv)); if (j < 0) return;
        const t = l[i]; l[i] = l[j]; l[j] = t; st.ordineServizi = l.map(x => x.key); save(); drawSrv(); return; }
      const row = e.target.closest('[data-sk]'); if (!row || !e.target.closest('[data-sd]')) return; const k = row.dataset.sk;
      // i 3 di base non si cancellano: si nascondono (il campo resta nelle prenotazioni che lo avevano già)
      if (EXTRAS.some(([z]) => z === k)) { const bc = JSON.parse(JSON.stringify(st.serviziBase || {})); bc[k] = Object.assign({}, bc[k], { off: true }); st.serviziBase = bc; }
      else st.servizi = srvCustom().filter(y => y.key !== k);
      save(); drawSrv(); drawInc(); drawCat(); toast('Servizio tolto'); });
    $$('[data-utd]').forEach(i => i.addEventListener('input', () => { const t = i.value.trim().replace(/\s/g, '').replace(',', '.'), n = Number(t);
      st.tariffeUtenze = Object.assign({}, st.tariffeUtenze); if (t === '') delete st.tariffeUtenze[i.dataset.utd]; else if (isFinite(n) && n >= 0) st.tariffeUtenze[i.dataset.utd] = n; else return; save(); }));
    // agenzie: [{ id, nome, perc }]; l'id non cambia (va in bookings.agenziaId)
    const drawAg = () => { const box = $('#ag-list'); if (!box) return; const l = st.agenzie || [];
      box.innerHTML = l.length ? l.map((a, i) => { const n = data().bookings.filter(b => b.agenziaId === a.id).length;
        return `<tr data-ai="${i}"><td><input data-an value="${esc(a.nome)}"></td><td><input data-ap inputmode="decimal" value="${esc(String(Math.round((Number(a.perc) || 0) * 1000) / 10).replace('.', ','))}" style="max-width:90px"></td><td class="note">${n} prenot.</td><td><button type="button" class="btn small" data-adel>Togli</button></td></tr>`; }).join('')
        : '<tr><td colspan="4" class="note">Nessuna agenzia: aggiungine una qui sotto.</td></tr>'; };
    drawAg();
    if ($('#ag-list')) {
      $('#ag-list').addEventListener('input', e => { const tr = e.target.closest('[data-ai]'); if (!tr) return; const i = Number(tr.dataset.ai), l = st.agenzie = (st.agenzie || []).slice(); const a = l[i] = Object.assign({}, l[i]);
        if (e.target.matches('[data-an]')) { const v = e.target.value.trim(); if (!v) return; a.nome = v; }
        if (e.target.matches('[data-ap]')) { const n = Number(e.target.value.trim().replace(',', '.')); if (!isFinite(n) || n < 0 || e.target.value.trim() === '') return; a.perc = n / 100; }
        save(); });
      $('#ag-list').addEventListener('click', async e => { if (!e.target.closest('[data-adel]')) return; const i = Number(e.target.closest('[data-ai]').dataset.ai), a = (st.agenzie || [])[i]; if (!a) return;
        const n = data().bookings.filter(b => b.agenziaId === a.id).length;
        if (n && !(await window.SDBConferma(`${a.nome} è scelta in ${n} ${n === 1 ? 'prenotazione' : 'prenotazioni'}: la percentuale salvata lì resta. Togliere l'agenzia dall'elenco?`, { titolo: 'Agenzie', ok: 'Togli' }))) return;
        st.agenzie = st.agenzie.filter((_, j) => j !== i); save(); drawAg(); });
      $('#ag-add').addEventListener('submit', e => { e.preventDefault(); const nome = $('#ag-add-n').value.trim(), n = Number($('#ag-add-p').value.trim().replace(',', '.'));
        if (!nome) return; if ((st.agenzie || []).some(a => a.nome.toLowerCase() === nome.toLowerCase())) { toast('Esiste già un\'agenzia con questo nome'); return; }
        st.agenzie = (st.agenzie || []).concat([{ id: 'ag' + Date.now().toString(36), nome, perc: isFinite(n) && $('#ag-add-p').value.trim() !== '' ? n / 100 : S.AGENZIA_DEF }]); save(); drawAg(); $('#ag-add-n').value = ''; $('#ag-add-p').value = ''; });
    }
    $('#srv-add').addEventListener('submit', e => {
      e.preventDefault(); const label = $('#srv-add-n').value.trim(); if (!label) { $('#srv-add-n').focus(); return; }
      if (servizi(st.servizi, st.serviziBase || {}, true).some(x => x.label.toLowerCase() === label.toLowerCase())) { toast('Esiste già questo servizio (se è tra i tolti, rimettilo)'); return; }
      const slug = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'servizio';
      const l = srvCustom(); let key = slug; let n = 2; while (l.some(x => x.key === key) || EXTRAS.some(([k]) => k === key)) key = slug + '-' + n++;
      l.push({ key, label }); st.servizi = l; save(); drawSrv(); drawCat(); $('#srv-add-n').value = ''; toast(`Aggiunto il servizio ${label}`);
    });
    const drawLocs = () => {
      const list = locList(); const count = l => data().villas.filter(v => normLoc(v.location) === l).length;
      $('#loc-list').innerHTML = list.length ? list.map(l => `<div class="loc-row" data-l="${esc(l)}"><b>${esc(l)}</b><span class="note">${count(l)} ville</span>
        <span class="loc-act"><button type="button" class="btn small" data-lact="ren">Rinomina</button>${list.length > 1 ? `<button type="button" class="btn small" data-lact="merge">Unisci in…</button>` : ''}${count(l) ? '' : '<button type="button" class="btn small danger" data-lact="del">Togli</button>'}</span><div class="loc-edit"></div></div>`).join('') : '<p class="note">Nessuna località.</p>';
    };
    // rinomina/unisci: aggiorna il campo "location" delle ville interessate (un documento per villa) e l'elenco
    const renameLoc = (from, to) => {
      const t = normLoc(to); if (!t || t === from) return;
      data().villas.filter(v => normLoc(v.location) === from).forEach(v => store.upsertVilla(Object.assign(JSON.parse(JSON.stringify(v)), { location: t })));
      const s2 = JSON.parse(JSON.stringify(settings())); s2.localita = locList().filter(x => x !== from); if (!s2.localita.includes(t)) s2.localita.push(t); s2.localita.sort((x, y) => x.localeCompare(y, 'it'));
      store.setSettings(s2); Object.assign(st, { localita: s2.localita });
      if (ui.loc === from) { ui.loc = t; saveUI(); } if (ui.vloc === from) { ui.vloc = t; saveUI(); }
      drawLocs();
    };
    drawLocs();
    $('#loc-list').addEventListener('click', e => {
      const b = e.target.closest('[data-lact]'); if (!b) return;
      const row = b.closest('.loc-row'); const l = row.dataset.l; const ed = row.querySelector('.loc-edit');
      if (b.dataset.lact === 'ren') {
        ed.innerHTML = `<input value="${esc(l)}"><button type="button" class="btn small primary">Salva</button>`;
        const inp = ed.querySelector('input'); inp.focus(); inp.select();
        ed.querySelector('button').onclick = () => { const t = normLoc(inp.value); if (locList().includes(t) && t !== l) { toast('Esiste già: usa "Unisci in…"'); return; } renameLoc(l, t); toast('Località rinominata'); };
      } else if (b.dataset.lact === 'merge') {
        ed.innerHTML = `<select>${locList().filter(x => x !== l).map(x => `<option>${esc(x)}</option>`).join('')}</select><button type="button" class="btn small primary">Unisci</button>`;
        ed.querySelector('button').onclick = () => { const t = ed.querySelector('select').value; renameLoc(l, t); toast(`Unita in ${t}`); };
      } else if (b.dataset.lact === 'del') {
        const s2 = JSON.parse(JSON.stringify(settings())); s2.localita = locList().filter(x => x !== l); store.setSettings(s2); Object.assign(st, { localita: s2.localita }); drawLocs();
      }
    });
    const addLocUi = () => { const n = $('#loc-add-in').value; if (!normLoc(n)) return; const val = addLocation(n); st.localita = locList(); $('#loc-add-in').value = ''; drawLocs(); toast(`Aggiunta ${val}`); };
    $('#loc-add').onclick = addLocUi; $('#loc-add-in').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addLocUi(); } };
    const cambioNote = () => { const n = data().villas.filter(v => v.cambio && v.cambio !== (st.cambio || 'domenica')).length; $('#s-cambio-n').textContent = n ? `${n} ${n === 1 ? 'villa usa' : 'ville usano'} un giorno diverso, impostato ${n === 1 ? 'nella sua scheda' : 'nelle loro schede'}.` : ''; };
    cambioNote();
    $('#s-cambio').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.cambio = b.dataset.c; $$('#s-cambio button').forEach(x => x.classList.toggle('on', x === b)); save(); cambioNote(); drawPerDef(); });
    $$('[data-d]').forEach(el => el.addEventListener('input', () => {
      const k = el.dataset.k; let val = k === 'margine' || k === 'agenzia' ? Number(el.value.replace(',', '.')) / 100 : S.parseMoney(el.value);
      st.defaults[el.dataset.d][k] = isFinite(val) && val !== null ? val : 0; save();
    }));
    const msg = h => { $('#s-msg').innerHTML = h; };
    // ---- password di pulizia: salvata solo come impronta (SHA-256 con sale), mai in chiaro ----
    const hashPw = async (pw, salt) => { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + pw)); return Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, '0')).join(''); };
    const sec = () => data().sicurezza || null;
    const checkPw = async pw => { const s0 = sec(); return !!(s0 && s0.hash && pw && (await hashPw(pw, s0.salt)) === s0.hash); };
    const drawPass = () => {
      const box = $('#wipe-pass'); const has = !!(sec() && sec().hash);
      // solo gli amministratori impostano, cambiano o reimpostano la password (anche le regole lo impongono)
      const adm = isAdmin();
      box.innerHTML = `<div class="wipe-pass"><span>${has ? 'Password di pulizia impostata.' : '<b>Prima imposta una password di pulizia.</b>'}</span>${adm ? `<button type="button" class="btn small" id="pw-set">${has ? 'Cambia password' : 'Imposta password'}</button>${has && store.reauthGoogle ? '<button type="button" class="linkbtn" id="pw-forgot">Password dimenticata?</button>' : ''}` : '<span class="note">Solo un amministratore può impostarla o cambiarla.</span>'}</div><div id="pw-form"></div>`;
      if (!adm) return;
      // password dimenticata: nuovo accesso con Google per confermare che è l'amministratore, poi password nuova
      if ($('#pw-forgot')) $('#pw-forgot').onclick = async () => {
        const f = $('#pw-form'); f.innerHTML = '<p class="note">Conferma il tuo account Google nella finestra che si apre…</p>';
        try { const em = await store.reauthGoogle(); showForm(false, `Accesso confermato come <b>${esc(em)}</b>. Scegli la nuova password di pulizia.`); }
        catch (x) { f.innerHTML = `<div class="warn err">${x && /popup/i.test(x.code || '') ? 'Il browser ha bloccato la finestra di accesso: consenti i popup per questo sito e riprova.' : x && /mismatch|user-mismatch/i.test(x.code || '') ? 'Devi scegliere lo stesso account Google con cui sei collegato.' : 'Accesso non confermato: la password non è stata cambiata.'}</div>`; }
      };
      $('#pw-set').onclick = () => showForm(has);
      function showForm(askOld, intro) {
        $('#pw-form').innerHTML = `${intro ? `<p class="note">${intro}</p>` : ''}<form class="wipe-form" id="pw-f" autocomplete="off">${askOld ? '<input type="password" id="pw-old" placeholder="Password attuale" autocomplete="current-password">' : ''}<input type="password" id="pw-new" placeholder="Nuova password (almeno 6 caratteri)" autocomplete="new-password"><input type="password" id="pw-new2" placeholder="Ripeti la nuova password" autocomplete="new-password"><button class="btn small primary">Salva password</button><span class="wipe-err" id="pw-err"></span></form>`;
        $('#pw-f').addEventListener('submit', async e => {
          e.preventDefault(); const err = $('#pw-err');
          if (askOld && !(await checkPw($('#pw-old').value))) { err.textContent = 'La password attuale non è corretta.'; return; }
          const n1 = $('#pw-new').value, n2 = $('#pw-new2').value;
          if (n1.length < 6) { err.textContent = 'Usa almeno 6 caratteri.'; return; }
          if (n1 !== n2) { err.textContent = 'Le due password non coincidono.'; return; }
          const salt = S.uid('s'); const hash = await hashPw(n1, salt);
          try { await Promise.resolve(store.setSicurezza({ salt, hash, impostataDa: store.user || '', impostataIl: new Date().toISOString() })); toast(askOld === false && intro ? 'Nuova password di pulizia salvata' : 'Password di pulizia salvata'); drawPass(); }
          catch (x) { err.textContent = x && x.code === 'permission-denied' ? 'Solo un amministratore può cambiare la password.' : 'Salvataggio non riuscito: ' + (x.message || x); }
        });
      }
    };
    drawPass();
    const downloadJson = (obj, name) => {
      const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }); const aEl = document.createElement('a');
      aEl.href = URL.createObjectURL(blob); aEl.download = name; document.body.appendChild(aEl); aEl.click(); aEl.remove(); setTimeout(() => URL.revokeObjectURL(aEl.href), 2000);
    };
    const askWipe = (what) => {
      const box = $('#wipe-box');
      if (!(sec() && sec().hash)) { box.innerHTML = '<div class="warn err">Imposta prima la password di pulizia.</div>'; return; }
      const label = what === 'book' ? `tutte le ${data().bookings.length} prenotazioni` : 'tutte le note spese (scontrini e foto), anche nelle app Scontrini e Spese Ville';
      box.innerHTML = `<form class="wipe-confirm" id="w-f" autocomplete="off"><div><b>Stai per cancellare ${label}.</b> L'operazione non si può annullare. Prima viene scaricato l'archivio${what === 'sc' ? ' (senza le foto)' : ''}.</div>
        <input type="password" id="w-pw" placeholder="Password di pulizia" autocomplete="off">
        <div class="wipe-actions"><button class="btn danger solid" id="w-go">Scarica archivio e cancella</button><button type="button" class="btn" id="w-no">Annulla</button></div><span class="wipe-err" id="w-err"></span></form>`;
      $('#w-pw').focus();
      $('#w-no').onclick = () => { box.innerHTML = ''; };
      $('#w-f').addEventListener('submit', async e => {
        e.preventDefault(); const err = $('#w-err'); const go = $('#w-go');
        if (!(await checkPw($('#w-pw').value))) { err.textContent = 'Password non corretta.'; $('#w-pw').select(); return; }
        go.disabled = true; err.textContent = 'Preparazione dell\'archivio…';
        const day = new Date().toISOString().slice(0, 10);
        try {
          if (what === 'book') {
            downloadJson({ tipo: 'archivio prenotazioni', creatoIl: new Date().toISOString(), da: store.user || '', bookings: data().bookings, assegnazioni: data().assegnazioni || [] }, `archivio-prenotazioni-${day}.json`);
            err.textContent = 'Cancellazione in corso…';
            const n = await store.wipeBookings();
            box.innerHTML = `<div class="warn ok">Cancellate ${n} prenotazioni. L'archivio è stato scaricato.</div>`; toast(`Cancellate ${n} prenotazioni · ville e listini intatti`);
          } else {
            const list = await store.listScontriniArchivio();
            downloadJson({ tipo: 'archivio note spese', creatoIl: new Date().toISOString(), da: store.user || '', nota: 'Le foto degli scontrini non sono incluse.', scontrini: list }, `archivio-note-spese-${day}.json`);
            err.textContent = 'Cancellazione in corso…';
            const n = await store.wipeScontrini(list);
            box.innerHTML = `<div class="warn ok">Cancellate ${n} note spese con le loro foto. L'archivio è stato scaricato.</div>`; toast(`Cancellate ${n} note spese · ville e listini intatti`);
          }
        } catch (x) { go.disabled = false; err.textContent = 'Operazione non riuscita: ' + (x.message || x); }
      });
    };
    $('#w-book').addEventListener('click', () => askWipe('book'));
    if ($('#w-sc')) $('#w-sc').addEventListener('click', () => askWipe('sc'));
    if ($('#carte-card') && cur === 'carte') window.SDBBorsellini.mountCarte($('#carte-card'), { store, esc, toast, data, accScontrini });
    if ($('#ct-card') && cur === 'contratto') window.SDBContratto.mountSettings($('#ct-card'), { store, esc, toast }).catch(err => { $('#ct-card').innerHTML = `<div class="warn err">${err && err.code === 'permission-denied' ? 'Pubblica le regole nuove (contratti) nella console Firebase.' : 'Errore: ' + esc(err.message || err)}</div>`; });
    if ($('#rp-card') && cur === 'schede') window.SDBReport.mount($('#rp-card'), { data, esc, store, FIELDS, hiddenField, S, coverOf: id => (thumbs.map[id] || {}).fotoId || null });
    if ($('#cc-card')) window.SDBCaricaCartella.mount($('#cc-card'), { data, store, esc, $, $$, toast, compressImage, coverOf: id => (thumbs.map[id] || {}).fotoId || null });
    if ($('#is-card')) window.SDBImportaSito.mount($('#is-card'), { data, store, esc, $, $$, toast, compressImage, coverOf: id => (thumbs.map[id] || {}).fotoId || null });
    if ($('#ab-on')) $('#ab-on').addEventListener('change', e => {
      lsSet(AUTOKEY, e.target.checked ? 'si' : 'no');
      if (e.target.checked) autoBackup(true).then(() => { toast('Backup automatico attivo: primo backup scaricato'); const l = $('#ab-last'); if (l) l.textContent = 'Ultimo backup automatico su questo dispositivo: ' + S.dmy(oggiLocale()) + '.'; }, () => toast('Backup non riuscito'));
      else toast('Backup automatico disattivato su questo dispositivo');
    });
    // contatti dei clienti dallo Storico delle offerte: una riga per email, in un CSV che Excel apre direttamente
    if ($('#s-contatti')) $('#s-contatti').addEventListener('click', () => {
      const btn = $('#s-contatti'); btn.disabled = true; let fatto = false, stop = null;
      const fine = () => { btn.disabled = false; if (stop) { try { stop(); } catch (_) {} } };
      stop = store.listenOfferte(l => {
        if (fatto) return; fatto = true; setTimeout(fine);
        // un contatto per email; chi ha solo il telefono si riconosce dal numero (unito all'email se un'altra offerta li ha insieme)
        const telN = t => { let d = String(t || '').trim(); const piu = d.startsWith('+'); d = d.replace(/\D/g, ''); if (!d) return ''; if (!piu && d.startsWith('00')) d = d.slice(2); else if (!piu && /^3\d{8,9}$/.test(d)) d = '39' + d; return d; };
        const telEm = {}; l.forEach(x => { const em = String(x.email || '').trim().toLowerCase(), tn = telN(x.telefono); if (em && tn) telEm[tn] = em; });
        const per = {};
        l.forEach(x => { const em = String(x.email || '').trim().toLowerCase(), tn = telN(x.telefono); const k = em || telEm[tn] || (tn ? 't:' + tn : ''); if (!k) return;
          const c = per[k] = per[k] || { email: k.startsWith('t:') ? '' : k, tel: new Set(), nomi: new Set(), n: 0, prima: '', ultima: '', ville: new Set(), lingua: '', tipo: '', tipoQ: '' };
          if (['lead', 'prospect'].includes(x.tipoContatto) && String(x.quando || '') >= c.tipoQ) { c.tipo = x.tipoContatto === 'lead' ? 'Lead' : 'Prospect'; c.tipoQ = String(x.quando || ''); }
          if (String(x.telefono || '').trim()) c.tel.add(String(x.telefono).trim());
          if (String(x.cliente || '').trim()) c.nomi.add(String(x.cliente).trim()); c.n++;
          const q = String(x.quando || ''); if (!c.prima || q < c.prima) c.prima = q; if (q >= c.ultima) { c.ultima = q; c.lingua = x.lingua === 'en' ? 'Inglese' : 'Italiano'; }
          (x.ville || []).forEach(v => v && v.name && c.ville.add(v.name)); });
        const righe = Object.values(per).sort((a, b) => b.ultima.localeCompare(a.ultima));
        if (!righe.length) { toast(l.length ? 'Nessuna offerta con email o telefono del cliente' : 'Lo storico delle offerte è vuoto'); return; }
        const d = iso => iso ? new Date(iso).toLocaleDateString('it-IT') : '';
        const cell = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
        const csv = '﻿' + [['Cliente', 'Tipo', 'Email', 'Telefono', 'Lingua', 'Offerte', 'Prima offerta', 'Ultima offerta', 'Ville proposte']]
          .concat(righe.map(c => [Array.from(c.nomi).join(' / '), c.tipo, c.email, Array.from(c.tel).join(' / '), c.lingua, c.n, d(c.prima), d(c.ultima), Array.from(c.ville).join(', ')]))
          .map(r => r.map(cell).join(';')).join('\r\n');
        window.SDBExport.scarica('Contatti offerte ' + S.iso(new Date()) + '.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        toast(righe.length + (righe.length === 1 ? ' contatto esportato' : ' contatti esportati'));
      }, err => { fine(); toast(err && err.code === 'permission-denied' ? 'Per i contatti serve la regola di Firestore delle offerte' : 'Errore: ' + (err && err.message || err)); });
    });
    $('#s-export').addEventListener('click', async () => {
      try {
        downloadText('summer-database-backup-' + oggiLocale() + '.json', await buildBackup());
        msg('<p class="note">Se il download non parte, usa “Copia backup negli appunti” e incolla il testo in un file.</p>');
      } catch (e) { msg('<p class="note">Il download non è disponibile qui: usa “Copia backup negli appunti”.</p>'); }
    });
    $('#s-copy').addEventListener('click', async () => {
      const txt = await buildBackup();
      navigator.clipboard && navigator.clipboard.writeText(txt).then(() => toast('Backup copiato'), () => {
        msg(`<textarea readonly rows="6" id="s-bk">${esc(txt)}</textarea>`); const ta = $('#s-bk'); ta.focus(); ta.select();
      });
    });
    /* Prezzi di acquisto mancanti dal primo caricamento dell'Excel (celle scritte come formula, es. =1200*7):
       file { tipo: 'sdb-prezzi-acquisto', ville: [{ id, name, acquisto: { tariffa: [euro|'ND'|null] } }] }.
       Riempie solo le caselle di acquisto vuote (non tocca i prezzi già scritti), una villa alla volta. */
    async function importaPrezziAcquisto(d) {
      if (!isFull()) { msg('<p class="note">Solo chi ha accesso completo può aggiornare i prezzi di acquisto.</p>'); return; }
      const mod = [];
      (d.ville || []).forEach(x => {
        const v = villaById(x.id); if (!v || !v.pricing) return;
        const nv = JSON.parse(JSON.stringify(v)); let n = 0, salt = 0;
        Object.keys(x.acquisto || {}).forEach(t => {
          const ps = nv.pricing[t]; if (!ps || !Array.isArray(ps.acquisto)) return;
          (x.acquisto[t] || []).forEach((val, i) => {
            if (val === null || val === undefined || i >= ps.acquisto.length) return;
            const cur = ps.acquisto[i];
            if (cur === null || cur === undefined || cur === '') { ps.acquisto[i] = val; n++; } else if (cur !== val) salt++;
          });
        });
        if (n || salt) mod.push({ v: nv, nome: v.name, n, salt });
      });
      const nuovi = mod.filter(m => m.n);
      if (!nuovi.length) { msg('<p class="note">Nessun prezzo da aggiungere: le caselle di acquisto di queste ville sono già compilate.</p>'); return; }
      const tot = nuovi.reduce((a, m) => a + m.n, 0), saltati = mod.reduce((a, m) => a + m.salt, 0);
      const ok = await window.SDBConferma(`Aggiungo ${tot} prezzi di acquisto in ${nuovi.length} ville (${nuovi.map(m => m.nome).join(', ')}). Riempio solo le caselle vuote${saltati ? `; ${saltati} caselle già scritte a mano restano come sono` : ''}. I prezzi di vendita si ricalcolano con spese, margine e arrotondamento di ogni villa.`, { titolo: 'Prezzi di acquisto dall\'Excel', ok: 'Aggiungi i prezzi' });
      if (!ok) return;
      nuovi.forEach(m => store.upsertVilla(m.v));
      msg(`<p class="note">Aggiunti ${tot} prezzi di acquisto in ${nuovi.length} ville.</p>`); toast('Prezzi di acquisto aggiornati');
    }
    $('#s-import').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        let d; try { d = JSON.parse(r.result); if (d && d.tipo === 'sdb-prezzi-acquisto') { e.target.value = ''; return importaPrezziAcquisto(d); } if (!Array.isArray(d.villas)) throw new Error('formato'); }
        catch (err) { msg('<p class="note">Questo file non è un backup valido di Summer Database.</p>'); return; }
        msg('<p class="note">Importazione in corso…</p>');
        Promise.resolve(store.mergeAll(d)).then(r => { toast(`Backup importato: ${r.villas} ville e ${r.bookings} periodi aggiunti o aggiornati`); route(); }, err => msg(`<p class="note">Importazione non riuscita: ${esc(err.message || err)}</p>`));
      };
      r.readAsText(f);
    });
    const lo = $('#s-logout'); if (lo) lo.addEventListener('click', () => store.signOut());
    if ($('#s-reset')) $('#s-reset').addEventListener('click', () => {
      msg(`<div class="confirm-bar">Sostituire tutti i dati con quelli importati dall'Excel? Le modifiche fatte nell'app andranno perse. <button class="btn small danger solid" id="s-reset-ok">Ripristina</button><button class="btn small" id="s-reset-no">Annulla</button></div>`);
      $('#s-reset-ok').addEventListener('click', () => { store.resetToSeed(); toast('Dati ripristinati'); route(); });
      $('#s-reset-no').addEventListener('click', () => msg(''));
    });
  }

  window.addEventListener('resize', (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => { if ($('#cal')) drawCalendar(); }, 200); }; })());
  route();
  // backup automatico del giorno (se attivo su questo dispositivo)
  setTimeout(() => { autoBackup().then(ok => { if (ok) toast('Backup del giorno scaricato nella cartella Download'); }, () => {}); }, 2500);
});
