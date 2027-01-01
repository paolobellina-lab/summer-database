/* Logica condivisa: date della stagione, periodi tariffari, calcolo prezzo di vendita. */
(function () {
  const DAY = 86400000;
  const MESI = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
  const MESI_L = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  const GG = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];

  function parse(iso) { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(isoDate, n) { return iso(parse(isoDate) + n * DAY); }
  function diffDays(a, b) { return Math.round((parse(b) - parse(a)) / DAY); }
  function dm(isoDate) { const d = new Date(parse(isoDate)); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0'); }
  function dmy(isoDate) { const d = new Date(parse(isoDate)); return d.getUTCDate() + ' ' + MESI[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }

  const TARIFFE = [
    { key: 'settimanale', label: 'Settimanale' },
    { key: 'bisettimanale', label: 'Bisettimanale' },
    { key: 'mensile', label: 'Mensile' },
    { key: 'bimensile', label: 'Bimensile' }
  ];
  const STATI = [
    { key: 'occupato', label: 'Occupato', blocks: true },
    { key: 'confermato', label: 'Confermato (nostro)', blocks: true },
    { key: 'opzione', label: 'Opzione', blocks: true },
    { key: 'richiesta', label: 'Su richiesta', blocks: false },
    { key: 'owner', label: 'Proprietario', blocks: true },
    // villa pagata al proprietario ma non ancora affittata: i giorni liberi si comportano come quelli pagati in più (fascia arancione, acquisto unico)
    { key: 'vuoto', label: 'Vuoto per pieno', blocks: false }
  ];

  const STATUS_COLOR = { occupato: '#d93025', confermato: '#3f9b3a', opzione: '#f0a000', richiesta: '#f2d73a', owner: '#5c4a72', vuoto: '#e9801c' };
  const PALETTE = ['#d93025', '#a3172b', '#e8590c', '#f0a000', '#f2d73a', '#3f9b3a', '#0b7a75', '#2f6fd6', '#23408e', '#7b4bc4', '#d14d8b', '#8a5a2b', '#6b7470'];
  // testo bianco o scuro a seconda della luminosità del colore della barra
  function inkFor(hex) {
    const h = String(hex || '').replace('#', ''); if (h.length !== 6) return '#ffffff';
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? '#1f1a00' : '#ffffff';
  }

  function P(label, from, to) { return { label, from, to }; }

  // Stessi periodi dell'Excel 2027 (cambi di domenica). Modificabili in Impostazioni.
  function defaultPeriods() {
    const week = [];
    let d = '2027-05-02';
    for (let i = 0; i < 26; i++) { const e = addDays(d, 7); week.push(P(dm(d) + ' – ' + dm(e), d, e)); d = e; }
    return {
      settimanale: week,
      bisettimanale: [
        P('Maggio 1ª–2ª sett.', '2027-05-02', '2027-05-16'), P('Maggio 3ª–4ª sett.', '2027-05-16', '2027-05-30'),
        P('Giugno 1ª–2ª sett.', '2027-05-30', '2027-06-13'), P('Giugno 3ª–4ª sett.', '2027-06-13', '2027-06-27'),
        P('Luglio 1ª metà', '2027-06-27', '2027-07-11'), P('Luglio 2ª metà', '2027-07-11', '2027-08-01'),
        P('Agosto 1ª–2ª sett.', '2027-08-01', '2027-08-15'), P('Agosto 3ª–4ª sett.', '2027-08-15', '2027-08-29'),
        P('Settembre 1ª–2ª sett.', '2027-08-29', '2027-09-12'), P('Settembre 3ª–4ª sett.', '2027-09-12', '2027-09-26'),
        P('Ottobre 1ª metà', '2027-10-03', '2027-10-17'), P('Ottobre 2ª metà', '2027-10-17', '2027-10-31')
      ],
      mensile: [
        P('Maggio', '2027-05-02', '2027-05-30'), P('Giugno', '2027-05-30', '2027-06-27'), P('Luglio', '2027-06-27', '2027-08-01'),
        P('Agosto', '2027-08-01', '2027-08-29'), P('Settembre', '2027-08-29', '2027-09-26'), P('Ottobre', '2027-09-26', '2027-10-31')
      ],
      bimensile: [
        P('Maggio – Giugno', '2027-05-02', '2027-06-27'), P('Luglio – Agosto', '2027-06-27', '2027-08-29'), P('Settembre – Ottobre', '2027-08-29', '2027-10-31')
      ]
    };
  }

  /* Periodi tariffari per una villa: quelli dell'Excel (cambio di domenica) oppure gli stessi
     anticipati di un giorno (cambio di sabato). Il numero e l'ordine dei periodi non cambia,
     così i prezzi restano collegati al periodo giusto. villa.cambio vince sul predefinito. */
  const _perCache = {};
  function cambioDi(settings, villa) { return (villa && (villa.cambio === 'sabato' || villa.cambio === 'domenica') && villa.cambio) || (settings && settings.cambio) || 'domenica'; }
  function autoPeriods(cambio, tariff) {
    const key = cambio + '|' + tariff;
    if (_perCache[key]) return _perCache[key];
    const base = defaultPeriods()[tariff] || [];
    const out = cambio === 'domenica' ? base : base.map(p => {
      const from = addDays(p.from, -1), to = addDays(p.to, -1);
      return { label: tariff === 'settimanale' ? dm(from) + ' – ' + dm(to) : p.label, from, to };
    });
    return (_perCache[key] = out);
  }
  /* Ordine di precedenza per bisettimanale/mensile/bimensile:
     1) periodi personalizzati della villa (villa.periodi[tariffa])
     2) periodi predefiniti modificati in Impostazioni (settings.periodiPredefiniti[tariffa])
     3) periodi automatici dell'Excel, spostati in base al giorno di cambio.
     Il settimanale segue sempre il giorno di cambio. Il numero dei periodi non cambia mai. */
  const validList = (l, n) => Array.isArray(l) && l.length === n && l.every(p => p && p.from && p.to && p.to > p.from);
  function periodsFor(settings, villa, tariff) {
    const auto = autoPeriods(cambioDi(settings, villa), tariff);
    if (tariff === 'settimanale') return auto;
    const vp = villa && villa.periodi && villa.periodi[tariff];
    if (validList(vp, auto.length)) return vp;
    const sp = settings && settings.periodiPredefiniti && settings.periodiPredefiniti[tariff];
    if (validList(sp, auto.length)) return sp;
    return auto;
  }
  function autoPeriodsFor(settings, villa, tariff) {
    if (tariff === 'settimanale') return autoPeriods(cambioDi(settings, villa), tariff);
    const sp = settings && settings.periodiPredefiniti && settings.periodiPredefiniti[tariff];
    return validList(sp, autoPeriods('domenica', tariff).length) ? sp : autoPeriods(cambioDi(settings, villa), tariff);
  }

  function defaultSettings() {
    return {
      seasonName: 'Summer 2027',
      seasonStart: '2027-05-01',
      seasonEnd: '2027-10-31',
      cambio: 'domenica',   // giorno di cambio predefinito: 'sabato' o 'domenica'
      periods: defaultPeriods(),
      defaults: {
        settimanale: { spese: 2500, arrotonda: 5000, margine: 0.2, minimo: 7000, agenzia: 0.1 },
        bisettimanale: { spese: 2500, arrotonda: 5000, margine: 0.2, minimo: 7000, agenzia: 0.1 },
        mensile: { spese: 5000, arrotonda: 5000, margine: 0.2, minimo: 7000, agenzia: 0.1 },
        bimensile: { spese: 5000, arrotonda: 5000, margine: 0.2, minimo: 7000, agenzia: 0.1 }
      }
    };
  }

  /* Stessa formula dell'Excel, con un margine minimo in euro e la commissione dell'agenzia:
     ARROTONDA.ECCESSO( MAX( acquisto / (1 - margine) + spese ; (acquisto + minimo + spese) × (1 + agenzia) ) ; arrotonda ) + rettifica
     minimo: params.minimo (euro), se manca MARGINE_MIN (7.000 €); agenzia: params.agenzia (0,10 = 10%), se manca AGENZIA_DEF.
     Il margine % comprende già l'agenzia; il minimo € no (l'agenzia si aggiunge sopra). Commissione = agenzia × prezzo finale. */
  const MARGINE_MIN = 7000, AGENZIA_DEF = 0.1;
  function salePrice(acq, params, rett, fisso) {
    if (fisso !== null && fisso !== undefined && fisso !== '') return Number(fisso);
    if (acq === null || acq === undefined || acq === '') return null;
    if (String(acq).toUpperCase() === 'ND') return 'ND';
    const a = Number(acq); if (!isFinite(a)) return null;
    const m = Number(params.margine) || 0;
    const mn = params.minimo === undefined || params.minimo === null || params.minimo === '' ? MARGINE_MIN : (Number(params.minimo) || 0);
    const ag = params.agenzia === undefined || params.agenzia === null || params.agenzia === '' ? AGENZIA_DEF : (Number(params.agenzia) || 0);
    const sp = Number(params.spese) || 0;
    // il margine % comprende già l'agenzia; il minimo € è netto, quindi l'agenzia si aggiunge sopra
    const x = Math.max(a / (1 - m) + sp, (a + mn + sp) * (1 + ag));
    const r = Number(params.arrotonda) || 0;
    const base = r > 0 ? Math.ceil(Math.round((x / r) * 1e6) / 1e6) * r : Math.round(x * 100) / 100;
    return base + (Number(rett) || 0);
  }

  /* (v298) tariffe oltre la settimanale senza acquisto scritto: acquisto = somma degli acquisti delle settimane del periodo
     (settimane intere del listino settimanale; una settimana ND → ND; una mancante → nessun prezzo), poi la formula della tariffa scelta
     (margine, minimo, agenzia, arrotondamento e spese servizi del periodo, già calcolate per quella tariffa: i servizi a soggiorno non si moltiplicano). */
  let STG = null; const setStg = st => { STG = st || null; };
  const stgNow = () => STG || (window.SDBStore && window.SDBStore.get && (window.SDBStore.get() || {}).settings) || null;
  const perC = new WeakMap();
  const perDi = (st, villa, t) => { let c = perC.get(villa); if (!c || c.st !== st || c.pe !== villa.periodi || c.ca !== villa.cambio) { c = { st, pe: villa.periodi, ca: villa.cambio, m: {} }; perC.set(villa, c); }
    return c.m[t] || (c.m[t] = periodsFor(st, villa, t)); };
  const vuotoA = a => a === null || a === undefined || a === '';
  // (v299) periodo coperto esattamente dai periodi di una tariffa più corta: somma dei loro acquisti (scritti o, a loro volta, ricavati)
  const acqTile = (st, villa, t, from, to) => { if (!villa.pricing || !villa.pricing[t]) return null; const pt = perDi(st, villa, t); let d = from, tot = 0, k = 0, nd = false;
    while (d < to) { const j = pt.findIndex(x => x.from === d); if (j < 0) return null; const a = t === 'settimanale' ? (villa.pricing.settimanale.acquisto || [])[j] : acqAt(villa, t, j); if (vuotoA(a)) return null;
      if (String(a).toUpperCase() === 'ND') nd = true; else { const n = Number(a); if (!isFinite(n)) return null; tot += n; } d = pt[j].to; k++; }
    return d === to && k ? (nd ? 'ND' : tot) : null; };
  // (v300) date che non combaciano: media per notte dei periodi che le toccano (acquisto ÷ notti del periodo × notti in comune), se coprono tutte le notti
  const acqMedia = (st, villa, t, from, to) => { if (!villa.pricing || !villa.pricing[t]) return null; const pt = perDi(st, villa, t), tn = diffDays(from, to); if (!(tn > 0)) return null;
    let tot = 0, cop = 0, nd = false;
    for (let j = 0; j < pt.length; j++) { const p = pt[j], a0 = p.from > from ? p.from : from, b0 = p.to < to ? p.to : to; const ov = diffDays(a0, b0); if (!(ov > 0)) continue;
      const a = t === 'settimanale' ? (villa.pricing.settimanale.acquisto || [])[j] : acqAt(villa, t, j); if (vuotoA(a)) return null;
      if (String(a).toUpperCase() === 'ND') nd = true; else { const n = Number(a), pn = diffDays(p.from, p.to); if (!isFinite(n) || !(pn > 0)) return null; tot += n * ov / pn; } cop += ov; }
    return cop === tn ? (nd ? 'ND' : Math.round(tot)) : null; };
  const TAR_ORD = ['settimanale', 'bisettimanale', 'mensile', 'bimensile'];
  // acquisto di date qualsiasi: prima la tariffa più lunga che le copre esattamente, poi le più corte, fino al settimanale; sotto = solo tariffe più corte di 'sotto'
  const acqSett = (st, villa, from, to, sotto) => { if (!st || !villa || !villa.pricing || !from || !to) return null; const lim = sotto ? TAR_ORD.indexOf(sotto) : TAR_ORD.length;
    for (let x = lim - 1; x >= 0; x--) { const r = acqTile(st, villa, TAR_ORD[x], from, to); if (r != null) return r; const mi = x > 0 ? acqMisto(st, villa, x, from, to) : null; if (mi != null) return mi;
      if (x === lim - 1) { const m = acqMediaMista(st, villa, lim, from, to); if (m != null) return m; } } return null; };
  /* (v303) media per notte mista: ogni notte prende il periodo della tariffa più lunga (più corta di 'sotto') che la contiene e ha un acquisto,
     valore = acquisto ÷ notti del periodo; così i buchi tra i periodi (es. la settimana fuori dai bisettimanali, o date dei mesi non al sabato) si coprono con le tariffe più corte */
  const acqMediaMista = (st, villa, lim, from, to) => { const tn = diffDays(from, to); if (!(tn > 0) || !villa.pricing) return null; let tot = 0, nd = false;
    const pts = TAR_ORD.slice(0, lim).map(t => villa.pricing[t] ? perDi(st, villa, t) : []);
    // notti fuori da tutti i periodi (es. il 30–31 ottobre oltre l'ultima settimana): valgono come la notte vicina, al massimo 3
    let ult = null, attesa = 0, fuori = 0;
    for (let d = from, k = 0; k < tn; k++, d = addDay(d)) { let ok = false, fuoriTutti = true; const t0 = tot;
      for (let x = lim - 1; x >= 0 && !ok; x--) { const t = TAR_ORD[x], pt = pts[x], j = pt.findIndex(p => p.from <= d && d < p.to); if (j < 0) continue;
        const a = t === 'settimanale' ? (villa.pricing.settimanale.acquisto || [])[j] : acqAt(villa, t, j); if (vuotoA(a)) continue;
        if (String(a).toUpperCase() === 'ND') { nd = true; ok = true; continue; } const n = Number(a), pn = diffDays(pt[j].from, pt[j].to); if (!isFinite(n) || !(pn > 0)) continue; tot += n / pn; ok = true; }
      if (!ok) { const dentro = pts.some(pt => pt.some(p => p.from <= d && d < p.to)); if (dentro || ++fuori > 3) return null; if (ult != null) tot += ult; else attesa++; continue; }
      if (tot > t0) { ult = tot - t0; if (attesa) { tot += ult * attesa; attesa = 0; } } }
    if (attesa) return null;
    return nd ? 'ND' : Math.round(tot); };
  const addDay = d => new Date(parse(d) + DAY).toISOString().slice(0, 10);
  // (v301) periodi della tariffa x dove ci sono, le parti che restano fuori con le tariffe più corte (es. mese = due bisettimane + la settimana rimasta)
  const acqMisto = (st, villa, x, from, to) => { let d = from, tot = 0, nd = false, usati = 0;
    while (d < to) { let ok = false;
      for (let y = x; y >= 0 && !ok; y--) { const t = TAR_ORD[y]; if (!villa.pricing || !villa.pricing[t]) continue; const pt = perDi(st, villa, t), j = pt.findIndex(p => p.from === d && p.to <= to); if (j < 0) continue;
        const a = t === 'settimanale' ? (villa.pricing.settimanale.acquisto || [])[j] : acqAt(villa, t, j); if (vuotoA(a)) continue;
        if (String(a).toUpperCase() === 'ND') nd = true; else { const n = Number(a); if (!isFinite(n)) continue; tot += n; } if (y === x) usati++; d = pt[j].to; ok = true; }
      if (!ok) return null; }
    return usati ? (nd ? 'ND' : tot) : null; };
  // acquisto del periodo: scritto, altrimenti (non settimanale) dai periodi della tariffa più corta (bimensile ← mesi, mese ← bisettimane, … ← settimane)
  const acqAt = (villa, tariff, i) => { const p = villa.pricing && villa.pricing[tariff], a = p && p.acquisto ? p.acquisto[i] : null;
    if (!vuotoA(a) || tariff === 'settimanale') return a; const st = stgNow(); if (!st) return a; const per = perDi(st, villa, tariff)[i]; return per ? acqSett(st, villa, per.from, per.to, tariff) : a; };
  const acqDaSett = (villa, tariff, i) => { const p = villa.pricing && villa.pricing[tariff], a = p && p.acquisto ? p.acquisto[i] : null; return vuotoA(a) && tariff !== 'settimanale' ? acqAt(villa, tariff, i) : null; };

  function priceAt(villa, tariff, i, mode) {
    const p = villa.pricing && villa.pricing[tariff];
    if (!p) {
      // profili senza prezzi di acquisto: solo il listino di vendita già calcolato (villa.listino)
      const l = villa.listino && villa.listino[tariff]; const x = l ? l[i] : null;
      if (x === undefined || x === null) return null;
      if (x === 'ND') return 'ND';
      return mode === 'netto' ? null : Number(x);
    }
    const acq = acqAt(villa, tariff, i);
    if (mode === 'netto') {
      if (acq === null || acq === undefined || acq === '') return null;
      return String(acq).toUpperCase() === 'ND' ? 'ND' : Number(acq);
    }
    return salePrice(acq, parDi(p, tariff), p.rettifica ? p.rettifica[i] : 0, p.fisso ? p.fisso[i] : null);
  }
  // (v298) ricarichi del listino: quelli della scheda villa, i campi vuoti da Impostazioni → Valori iniziali della tariffa
  function parDi(p, tariff) { const st = stgNow(), d = st && st.defaults && st.defaults[tariff]; if (!d) return p; const x = Object.assign({}, p);
    ['margine', 'minimo', 'agenzia', 'arrotonda'].forEach(k => { if (vuotoA(x[k]) && !vuotoA(d[k])) x[k] = d[k]; }); return x; }

  function emptyPricing(settings) {
    const out = {};
    TARIFFE.forEach(t => {
      const n = settings.periods[t.key].length; const d = settings.defaults[t.key];
      out[t.key] = { spese: d.spese, arrotonda: d.arrotonda, margine: d.margine, minimo: d.minimo === undefined ? MARGINE_MIN : d.minimo, agenzia: d.agenzia === undefined ? AGENZIA_DEF : d.agenzia, acquisto: Array(n).fill(null), rettifica: Array(n).fill(0), fisso: Array(n).fill(null) };
    });
    return out;
  }

  const eur = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
  function money(v) { if (v === null || v === undefined) return ''; if (v === 'ND') return 'ND'; return eur.format(v) + ' €'; }
  function short(v) {
    if (v === null || v === undefined) return ''; if (v === 'ND') return 'ND';
    if (Math.abs(v) >= 1000) { const k = v / 1000; return (Number.isInteger(k) ? k : k.toFixed(1).replace('.', ',')) + 'k'; }
    return String(v);
  }
  function parseMoney(s) {
    if (s === null || s === undefined) return null;
    s = String(s).trim(); if (!s) return null;
    if (s.toUpperCase() === 'ND') return 'ND';
    let t = s.replace(/[€\s]/g, '').toLowerCase();
    let mult = 1; if (t.endsWith('k')) { mult = 1000; t = t.slice(0, -1); }
    t = t.replace(/\./g, '').replace(',', '.');
    const n = Number(t); return isFinite(n) ? Math.round(n * mult) : null;
  }
  function uid(p) { return (p || 'id') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // campi della scheda villa che un profilo può non vedere (salvati a parte: villas_campi/{villaId}/campi/{campo})
  const CAMPI_SCHEDA = [['listino', 'Listino prezzi'], ['nomeReale', 'Nome reale'], ['proprietario', 'Proprietario'], ['realEstate', 'Real estate (prezzo di vendita)'], ['indirizzo', 'Indirizzo'], ['seafront', 'Seafront – Seaview'], ['servizi', 'Servizi inclusi'], ['note', 'Note'], ['linkSito', 'Link sito'], ['mediaProprietario', 'Media proprietario'], ['googleMaps', 'Google Maps'], ['youtube', 'Video YouTube'], ['vimeo', 'Video Vimeo'], ['psw', 'Password']];
  const CAMPI_NASCOSTI_DEFAULT = ['nomeReale', 'proprietario', 'realEstate', 'indirizzo', 'note', 'mediaProprietario', 'googleMaps', 'psw'];
  // campi nascosti a un profilo: elenco del profilo; per i profili creati prima, dalla vecchia scelta "scheda"
  const nascostiDi = pr => Array.isArray(pr && pr.nascosti) ? pr.nascosti : (pr && pr.scheda ? [] : CAMPI_NASCOSTI_DEFAULT.slice());
  // voci "Le tariffe includono" delle offerte (Impostazioni → Servizi e inclusioni: settings.inclusioni)
  const INCLUSIONI = [
    ['pulizia', 'Pulizia giornaliera della casa', 'Daily Cleaning for the resetting of the house'],
    ['giardino', 'Giardinaggio e pulizia della piscina regolari', 'Regular Gardening and pool cleaning'],
    ['biancheria', 'Cambio biancheria e asciugamani due volte a settimana', 'Linen & towel change twice per week'],
    ['bagno', 'Prodotti da bagno di lusso all\'arrivo', 'Luxury bath products on arrival'],
    ['concierge', 'Servizio concierge per tutte le prenotazioni in Costa Smeralda', 'Concierge Services for all reservations in Costa Smeralda'],
    ['finale', 'Pulizia finale e lavanderia finale standard', 'Standard Final Cleaning and Final Laundry'],
    ['utenze', 'Tutte le utenze, escluso il riscaldamento della piscina se presente', 'All Utilities except the cost for the pool heating if present']
  ].map(([id, it, en]) => ({ id, it, en, on: true }));
  // posizione sul mare, dalla migliore: si sceglie da un menu; i valori scritti a mano (sito, Excel) si riconoscono
  const MARE = [['pieds', "Pieds dans l'eau", 3], ['seafront', 'Seafront', 2], ['seaview', 'Seaview', 1], ['none', 'None', 0]];
  function mareLivello(s) { const t = String(s || '').trim().toLowerCase(); if (!t) return null;
    if (/pied|dans l.?eau|feet in the water|on the water|direct (sea|beach) access/.test(t)) return 3;
    if (/beach ?front|sea ?fri?ont|fronte ?mare|waterfront/.test(t)) return 2;
    if (/sea ?view|vista ?mare|panoram/.test(t)) return 1;
    if (/^(none|no|nessun[ao]?|-)$/.test(t)) return 0;
    return null; }
  const mareLabel = s => { const n = mareLivello(s); return n === null ? String(s || '') : MARE.find(m => m[2] === n)[1]; };
  const inclusioniDi = st => (Array.isArray(st && st.inclusioni) ? st.inclusioni : INCLUSIONI).filter(x => x && x.id);
  // prezzo di un servizio: a soggiorno (fisso, fattore 1) o settimanale: la prima settimana a prezzo pieno,
  // ogni settimana successiva × coeff (1 = stesso prezzo, 0,8 = ridotta del 20%); settimane = notti / 7, almeno 1
  // settings.prezziServizi[k] = { incluso, vendita, unita: 'soggiorno'|'settimana', coeff }
  // unità: 'soggiorno' (una volta), 'settimana' (× settimane, coeff dalla 2ª), 'giorno' (× giorni = notti + 1); il vecchio 'ore' vale come 'giorno' + personale secondo gli ospiti
  // dal 26/11/2026 (prezziServizi[k].v2 = true, scritto dalla finestra Modifica…): unità 'soggiorno'|'settimana'|'giorno'|'ore' e il personale le segue
  // (figure a € per soggiorno, settimana, giorno o €/h × ore al giorno × giorni). Senza v2: il vecchio 'ore' = a ore + personale secondo gli ospiti;
  // il vecchio personale "a ore" al giorno = 'ore'; il vecchio personale "al giorno" = 'giorno'; il vecchio personale "a ore" a settimana / a soggiorno resta come prima
  const psD = (st, k) => ((st && st.prezziServizi) || {})[k] || {};
  /* (v297) valori dei servizi per villa (scheda villa → Servizi non compresi nel prezzo): villas.prezziServizi[k] = vendita normale,
     villas.srvVilla[k] = { ore, ggSett, n, loc: { LOCALITÀ: vendita }, fasce: { da: vendita }, fig: { id: { vendita, ore, gg } } },
     acquisti nella parte protetta villas.pricing.srvAcq (stesse chiavi di meta/servizi_acquisto: k, k@h:id, k@loc:L, k@f:da).
     stV sovrappone la villa a Impostazioni; vuoto = Impostazioni. */
  const stVc = new WeakMap();
  const stV = (st, villa) => { if (!st || !villa) return st; const sv = villa.srvVilla || null, pv = villa.prezziServizi || null;
    if (!(sv && Object.keys(sv).length) && !(pv && Object.keys(pv).length)) return st;
    const c = stVc.get(villa); if (c && c.st === st && c.sv === sv && c.pv === pv) return c.r;
    const ps = Object.assign({}, st.prezziServizi || {}), isN = x => typeof x === 'number' && isFinite(x);
    Object.keys(Object.assign({}, sv, pv)).forEach(k => { const d = Object.assign({}, ps[k] || {}), o = (sv || {})[k] || {};
      if (isN((pv || {})[k])) d.vendita = pv[k];
      if (isN(o.ore)) d.ore = o.ore; if (isN(o.ggSett) && o.ggSett >= 1 && o.ggSett <= 7) d.ggSett = o.ggSett;
      if (o.loc && Object.keys(o.loc).length) { d.loc = Object.assign({}, d.loc); Object.keys(o.loc).forEach(L => { if (isN(o.loc[L])) d.loc[L] = Object.assign({}, d.loc[L], { vendita: o.loc[L] }); }); }
      if (d.regola && d.regola.tipo) { if (isN(o.n) && o.n > 0) d.regola = Object.assign({}, d.regola, { n: o.n });
        if (o.fasce && Object.keys(o.fasce).length) d.regola = Object.assign({}, d.regola, { fasce: fasceDi(d.regola).map(f => isN(o.fasce[f.da]) ? Object.assign({}, f, { vendita: o.fasce[f.da] }) : f) }); }
      if (o.fig && Object.keys(o.fig).length) { const f0 = Array.isArray(d.figure) && d.figure.length ? d.figure : FIG_DEF;
        d.figure = f0.map(f => { const z = o.fig[f.id] || {}, x = Object.assign({}, f); ['vendita', 'ore', 'gg'].forEach(c2 => { if (isN(z[c2])) x[c2] = z[c2]; }); return x; }); }
      ps[k] = d; });
    const r = Object.assign({}, st, { prezziServizi: ps }); stVc.set(villa, { st, sv, pv, r }); return r; };
  const acqV = (acq, villa) => acq && villa && villa.pricing && villa.pricing.srvAcq ? Object.assign({}, acq, villa.pricing.srvAcq) : acq;
  const unitaDi = (st, k) => { const d = psD(st, k), r = d.regola, u = d.unita;
    if (r && REG_GIORNO.includes(r.tipo)) return 'giorno';
    if (!d.v2 && isOre(st, k) && (u === 'giorno' || u === 'ore' || !u)) return 'ore';
    return u === 'ore' || u === 'giorno' || u === 'settimana' ? u : 'soggiorno'; };
  // personale con le ore (€/h × ore): unità "a ore", o il vecchio personale "a ore" non ancora risalvato
  const oreOrarie = (st, k) => { if (!isOre(st, k)) return false; const d = psD(st, k); if (d.regola && REG_GIORNO.includes(d.regola.tipo)) return false; return d.v2 ? d.unita === 'ore' : true; };
  const srvUnita = (st, k) => { const d = psD(st, k); const c = Number(d.coeff), un = unitaDi(st, k), pers = isOre(st, k);
    return { unita: un, settimanale: un === 'settimana', giornaliero: un === 'giorno' || (un === 'ore' && pers), orario: un === 'ore' && !pers, coeff: c >= 0 && d.coeff !== null && d.coeff !== undefined && d.coeff !== '' ? c : 1 }; };
  // etichetta del prezzo (figure del personale e prezzo normale)
  const lblPrezzo = (st, k) => oreOrarie(st, k) ? '€/h' : ({ ore: '€/h', giorno: '€/giorno', settimana: '€/settimana', soggiorno: '€ a soggiorno' })[unitaDi(st, k)];
  const srvSettimane = notti => Math.max(1, (Number(notti) || 0) / 7);
  const srvGiorni = notti => (Number(notti) || 0) + 1;
  /* (v294) giorni a settimana di norma (servizi al giorno e a ore, figure del personale, parte compresa dalla villa): 1–6;
     vuoto o 7 = ogni giorno (notti + 1); altrimenti giorni × notti ÷ 7 arrotondato per eccesso, mai più di notti + 1 */
  const ggOk = g => { const n = Number(g); return n >= 1 && n < 7 ? n : null; };
  // (v296) prezziServizi[k].giorni = 'notti' → i giorni sono le notti (es. pulizia quotidiana); mancante = notti + 1
  const soloNotti = (st, k) => ((((st && st.prezziServizi) || {})[k]) || {}).giorni === 'notti';
  const giorniDa = (gg, notti, sn) => { const n = Number(notti) || 0, g = ggOk(gg), m = sn ? n : n + 1; return g == null ? m : Math.min(m, Math.ceil(g * n / 7)); };
  const srvGiorniK = (st, k, notti) => giorniDa(null, notti, soloNotti(st, k));
  const ggSettDi = (st, k) => ggOk(((((st && st.prezziServizi) || {})[k]) || {}).ggSett);
  // giorni a settimana scritti (1–7, anche 7 = ogni giorno): per i servizi a ore vuol dire ore al giorno × giorni
  const ggSettSet = (st, k) => { const n = Number(((((st && st.prezziServizi) || {})[k]) || {}).ggSett); return n >= 1 && n <= 7 ? n : null; };
  // compreso IN PARTE dal proprietario (scheda villa: villas.serviziInclusi + villas.inclusiParte[k] = { q } o { fig: { idFigura: q } }):
  // q nell'unità del servizio (giorni, settimane, ore in tutto; per il personale ore al giorno o giorni/settimane della figura; a soggiorno 1 = compreso);
  // il cliente paga solo la differenza. Senza inclusiParte[k] il servizio spuntato è tutto del proprietario.
  const inclParte = (villa, k) => { if (!villa || !(villa.serviziInclusi || []).includes(k)) return null; const p = (villa.inclusiParte || {})[k]; return p && (typeof p.q === 'number' || ggOk(p.gg) != null || (p.fig && Object.keys(p.fig).length) || (p.figGg && Object.keys(p.figGg).length)) ? p : null; };
  const inclQ = (villa, k, fid) => { const p = inclParte(villa, k); if (!p) return 0; const z = fid ? (p.fig || {})[fid] : p.q; return typeof z === 'number' && z > 0 ? z : 0; };
  // opz.giorni / opz.settimane: valori scritti nella singola offerta (es. solo weekend, 1 settimana su 2); opz._q = quantità compresa dal proprietario da togliere
  // (v306) quantità da pagare (qp) nell'unità del servizio, con fat(x) = fattore del prezzo e mul = giorni (tetti "al giorno" dei servizi a ore con i giorni)
  const fatX = x => x, srvQta = (st, k, notti, opz) => { st = stV(st, opz && !opz.prezziImp && opz.villa); const u = srvUnita(st, k), o = opz || {}, q = o._q != null ? o._q : (isOre(st, k) || o.noIncl ? 0 : inclQ(o.villa, k)); // noIncl: a carico del cliente per scelta, senza la parte del proprietario
    const gScr = o.giorni != null && o.giorni !== '' ? Math.max(0, Number(o.giorni) || 0) : null, pp = o._q == null && !o.noIncl && !isOre(st, k) ? inclParte(o.villa, k) : null;
    if (u.giornaliero) { const sn = soloNotti(st, k), tot = gScr != null ? gScr : giorniDa(ggSettDi(st, k), notti, sn);
      // parte del proprietario in giorni a settimana (v294: inclusiParte[k].gg) o, per le schede vecchie, giorni in tutto (q)
      const own = pp && ggOk(pp.gg) != null ? Math.min(tot, giorniDa(pp.gg, notti, sn)) : q; return { qp: Math.max(0, tot - own), fat: fatX, mul: 1, un: 'gg' }; }
    if (u.settimanale) { const sw = Math.max(0, (o.settimane != null && o.settimane !== '' ? Math.max(0, Number(o.settimane) || 0) : srvSettimane(notti)) - q); return { qp: sw, fat: x => x <= 0 ? 0 : 1 + (x - 1) * u.coeff, mul: 1, un: 'sett.' }; }
    // a ore (senza personale): × ore scritte nell'offerta o nella prenotazione, altrimenti le ore di norma (prezziServizi[k].ore), altrimenti 1
    if (u.orario) { const h = nOr(o.ore, nOr(psD(st, k).ore, 1)), gs = ggSettSet(st, k); if (!(h >= 0)) return { f: 1 };
      // (v294) con i giorni a settimana: ore al giorno × giorni; la villa copre q ore al giorno per i suoi giorni a settimana (gg, altrimenti tutti)
      if (gs != null || gScr != null || (pp && ggOk(pp.gg) != null)) { const sn = soloNotti(st, k), dd = gScr != null ? gScr : giorniDa(gs, notti, sn), gv = pp && ggOk(pp.gg) != null ? Math.min(dd, giorniDa(pp.gg, notti, sn)) : dd;
        return { qp: Math.max(0, h * dd - q * gv), fat: fatX, mul: dd, un: 'h' }; }
      return { qp: Math.max(0, h - q), fat: fatX, mul: 1, un: 'h' }; }
    return { f: q >= 1 ? 0 : 1 }; };
  const srvFattore = (st, k, notti, opz) => { const r = srvQta(st, k, notti, opz); return r.f != null ? r.f : r.fat(r.qp); };
  /* (v306) tetti del prezzo della villa (scheda villa → Servizi a pagamento della villa): villas.srvVilla[k] = { minOn, min, maxOn, max }
     e per il personale le spunte sul servizio e i valori in fig[id] = { min, max }; nell'unità del servizio (ore al giorno, giorni, settimane). Sotto il minimo si conta il minimo;
     fino al massimo vale il prezzo della villa, oltre il prezzo di Impostazioni. */
  const isNum = x => typeof x === 'number' && isFinite(x);
  const tettiDi = (villa, k, fid) => { const o = ((villa && villa.srvVilla) || {})[k]; if (!o) return null; const z = fid ? ((o.fig || {})[fid] || {}) : o;
    const mn = o.minOn && isNum(z.min) && z.min > 0 ? z.min : null, mx = o.maxOn && isNum(z.max) && z.max >= 0 ? z.max : null; return mn != null || mx != null ? { min: mn, max: mx } : null; };
  const fq = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const srvPrezzo = (st, k, base, notti, opz) => typeof base === 'number' ? Math.round(base * srvFattore(st, k, notti, opz)) : null;
  /* Prezzo che cambia secondo la villa (fasce: { da, a, vendita }, acquisto '<k>@f:<da>') (Impostazioni → "Prezzi variabili" del servizio o della voce), prima del fattore settimanale:
     prezziServizi[k].loc = { LOCALITÀ: { vendita } } (es. transfer) → sostituisce il prezzo normale nella località della villa;
     prezziServizi[k].regola = { tipo: 'gruppiOspiti'|'gruppiCamere'|'fasceOspiti'|'fasceCamere', n, fasce: [{ fino, vendita }] }:
     gruppi = prezzo × gruppi di n (1–6 ospiti × 1, 7–12 × 2…); fasce = il prezzo della prima fascia con quantità ≤ "fino", oltre l'ultima il prezzo normale.
     Ospiti = quelli dell'offerta / prenotazione, se no la capienza della villa (guests); camere = camere della villa (totalBedrooms).
     Acquisto: stessi criteri, importi in meta/servizi_acquisto con chiavi '<k>@loc:<LOCALITÀ>' e '<k>@f:<fino>' (opz.acq = quella mappa). */
  const numCampo = x => { const m = String(x == null ? '' : x).match(/\d+/g); return m ? m.map(Number).reduce((a, b) => a + b, 0) : 0; };
  const REGOLE = [['', 'Prezzo fisso'], ['gruppiOspiti', 'A gruppi di ospiti'], ['gruppiCamere', 'A gruppi di camere'], ['fasceOspiti', 'A fasce di ospiti'], ['fasceCamere', 'A fasce di camere'], ['personaleOspiti', 'Personale secondo gli ospiti'], ['personaleCamere', 'Personale secondo le camere']];
  // personale: a ore (€/h × ore × giorni) o al giorno (€/giorno × giorni), con le figure che entrano secondo gli ospiti o le camere
  // personale: figure che entrano secondo gli ospiti o le camere; il prezzo di ogni figura segue "Il prezzo vale" (REG_GIORNO = vecchie regole "al giorno", lette come personale + al giorno)
  const REG_PERS = ['personaleOspiti', 'personaleCamere'], REG_GIORNO = ['personaleGiornoOspiti', 'personaleGiornoCamere'];
  const regolaDi = (st, k) => { const d = psD(st, k), r = d.regola;
    if (r && REG_GIORNO.includes(r.tipo)) return Object.assign({}, r, { tipo: r.tipo === 'personaleGiornoCamere' ? 'personaleCamere' : 'personaleOspiti' });
    if (r && REG_PERS.includes(r.tipo)) return r;
    if (!d.v2 && d.unita === 'ore' && !(r && r.tipo)) return { tipo: 'personaleOspiti' };
    return r && r.tipo ? r : null; };
  const srvAdatta = (st, k, base, opz) => { opz = opz || {}; if (opz.villa && !opz.prezziImp) { st = stV(st, opz.villa); if (opz.acq) opz = Object.assign({}, opz, { acq: acqV(opz.acq, opz.villa) }); } const d = ((st && st.prezziServizi) || {})[k] || {}, v = opz.villa || null; let p = base;
    const loc = v && v.location ? String(v.location).trim().toUpperCase() : '';
    if (loc) { const lv = opz.acq ? opz.acq[k + '@loc:' + loc] : ((d.loc || {})[loc] || {}).vendita; if (typeof lv === 'number') p = lv; }
    const r = d.regola; if (!r || !r.tipo || REG_PERS.includes(r.tipo)) return p;
    const q = /Ospiti$/.test(r.tipo) ? (Number(opz.ospiti) > 0 ? Number(opz.ospiti) : numCampo(v && v.guests)) : numCampo(v && v.totalBedrooms);
    if (!q) return p;
    if (r.tipo.indexOf('gruppi') === 0) { const n = Number(r.n) || 0; return n > 0 && typeof p === 'number' ? p * Math.ceil(q / n) : p; }
    const f = fasceDi(r).find(x => q >= x.da && (x.a == null || q <= x.a)); if (!f) return p;
    const fv = opz.acq ? (typeof opz.acq[k + '@f:' + f.da] === 'number' ? opz.acq[k + '@f:' + f.da] : opz.acq[k + '@f:' + f.a]) : f.vendita; return typeof fv === 'number' ? fv : p; };
  // fasce "da … a …" (a vuoto = e oltre); le vecchie con solo "fino" partono dalla fine della precedente
  function fasceDi(r) { let prev = 0; return (r.fasce || []).map(x => Object.assign({}, x)).sort((x, y) => (x.da != null ? x.da : x.fino || 0) - (y.da != null ? y.da : y.fino || 0))
    .map(x => { const da = typeof x.da === 'number' ? x.da : prev + 1, a = typeof x.a === 'number' ? x.a : typeof x.fino === 'number' ? x.fino : null; prev = a != null ? a : prev; return { da, a, vendita: x.vendita }; }); }
  /* Prezzo "a ore, con il personale" (prezziServizi[k].unita = 'ore', es. cuoco): figure = [{ id, it, en, da, vendita (€/h), ore (al giorno) }];
     una figura entra quando gli ospiti sono almeno "da" (cuoco 1, butler 7, extra waiter e kitchen aid 13). Acquisto €/h di ogni figura nella parte
     protetta: chiave '<k>@h:<id>'. Totale = Σ figure attive (€/h × ore × giorni), giorni = notti del soggiorno. opz.over = { id: { vendita, ore } }
     = valori cambiati nella singola offerta; opz.giorni = giorni effettivi se il servizio non è tutti i giorni (es. solo weekend). */
  const isOre = (st, k) => { const r = regolaDi(st, k); return !!(r && REG_PERS.includes(r.tipo)); };
  const perCamere = (st, k) => { const r = regolaDi(st, k); return !!(r && r.tipo === 'personaleCamere'); };
  // personale senza ore (prezzo della figura a soggiorno, a settimana o al giorno)
  const isGiorn = (st, k) => isOre(st, k) && !oreOrarie(st, k);
  const FIG_DEF = [{ id: 'f1', it: 'Cuoco', en: 'Chef', da: 1, vendita: null, ore: 6 }];
  const figureDi = (st, k) => { const f = ((((st && st.prezziServizi) || {})[k]) || {}).figure; return Array.isArray(f) && f.length ? f : FIG_DEF; };
  const nOr = (x, y) => { const z = typeof x === 'string' ? Number(x.replace(/\./g, '').replace(',', '.')) : x; return typeof z === 'number' && isFinite(z) && String(x).trim() !== '' ? z : y; };
  const oreCalc = (st, k, notti, opz) => { opz = opz || {}; const st0 = st, acq0 = opz.acq; if (opz.villa && !opz.prezziImp) { st = stV(st, opz.villa); if (opz.acq) opz = Object.assign({}, opz, { acq: acqV(opz.acq, opz.villa) }); } const v = opz.villa || null, over = opz.over || {};
    const osp = (Number(opz.ospiti) > 0 ? Number(opz.ospiti) : numCampo(v && v.guests)) || 1, cam = numCampo(v && v.totalBedrooms) || 1, cc = perCamere(st, k), q = cc ? cam : osp;
    // le figure danno il prezzo di base (€/h × ore); l'unità moltiplica: al giorno × giorni, a settimana × settimane (coeff), a soggiorno una volta
    const gd = !oreOrarie(st, k), g = srvFattore(st, k, notti, { giorni: opz.giorni, settimane: opz.settimane }), u = srvUnita(st, k);
    // over[id].on: true/false forza la figura nell'offerta, mancante = secondo ospiti o camere
    // (v280) una figura compresa dalla scheda villa (inclusiParte.fig) c'è sempre, anche se gli ospiti non la richiederebbero; in quel caso solo la parte del proprietario, senza costo per il cliente
    const perOsp = f => q >= (Number(f.da) || 1), daVilla = f => { if (opz.noIncl) return false; if (inclQ(v, k, f.id) > 0) return true; const pp = inclParte(v, k); return !!(pp && pp.figGg && ggOk(pp.figGg[f.id]) != null && !oreOrarie(st, k) && srvUnita(st, k).giornaliero); };
    const gScr = opz.giorni != null && opz.giorni !== '' ? Math.max(0, Number(opz.giorni) || 0) : null, pv = opz.noIncl ? null : inclParte(v, k);
    const righe = figureDi(st, k).filter(f => { const fz = (over[f.id] || {}).on; return fz === true || (fz !== false && (perOsp(f) || daVilla(f))); }).map(f => { const o2 = over[f.id] || {}, iq = opz.noIncl ? 0 : inclQ(v, k, f.id);
      // (v294) giorni a settimana della figura (f.gg): solo per il personale al giorno / a ore al giorno; i giorni scritti nell'offerta fanno da tetto
      const ggF = u.giornaliero ? ggOk(o2.gg != null ? o2.gg : f.gg) : null, gfig = ggF != null ? (gScr != null ? Math.min(gScr, giorniDa(ggF, notti, soloNotti(st, k))) : giorniDa(ggF, notti, soloNotti(st, k))) : g;
      const ggV = pv && pv.figGg ? ggOk(pv.figGg[f.id]) : null, gOwn = ggV != null ? Math.min(gfig, giorniDa(ggV, notti, soloNotti(st, k))) : null;
      const solo = (over[f.id] || {}).on !== true && !perOsp(f) && iq > 0; // presente solo perché la villa la comprende
      // (v306) tetti della villa per la figura: a ore in ore al giorno, al giorno in giorni
      const T = v && !opz.prezziImp && !solo ? tettiDi(v, k, f.id) : null, tettoH = T && !gd, tettoG = T && gd && u.giornaliero;
      const oreT1 = gd ? 1 : nOr(o2.ore, typeof f.ore === 'number' ? f.ore : null), oreT0 = tettoH && T.min != null && oreT1 != null && oreT1 - iq > 0 ? Math.max(oreT1, iq + T.min) : oreT1, oreT = solo && !gd && oreT0 != null ? Math.min(oreT0, iq) : oreT0;
      const vh = nOr(o2.vendita, typeof f.vendita === 'number' ? f.vendita : null), ah = opz.acq ? nOr(o2.acquisto, opz.acq[k + '@h:' + f.id]) : null;
      // parte del proprietario: a ore = ore al giorno in meno; altrimenti giorni / settimane in meno (a soggiorno: compresa)
      let ore = !gd && oreT != null ? Math.max(0, oreT - iq) : oreT, gf = gd && (iq || gOwn != null) ? (u.giornaliero ? Math.max(0, gfig - (gOwn != null ? gOwn : iq)) : srvFattore(st, k, notti, { giorni: opz.giorni, settimane: opz.settimane, _q: iq })) : gfig;
      // a ore con la parte della villa a giorni: ore totali = ore × giorni − ore della villa × suoi giorni
      if (!gd && oreT != null && iq && gOwn != null) { const hT = Math.max(0, oreT * gfig - iq * gOwn); gf = gfig; ore = gfig ? hT / gfig : 0; }
      let vv = solo ? 0 : vh != null && ore != null ? Math.round(vh * ore * gf) : null, aa = solo ? 0 : ah != null && ore != null ? Math.round(ah * ore * gf) : null, tetto = '';
      if ((tettoH || tettoG) && ore != null && ore > 0 && gf > 0) { const fD = figureDi(st0, k).find(z => z.id === f.id) || {};
        const vD = o2.vendita != null && o2.vendita !== '' ? vh : nOr(fD.vendita, vh), aD = o2.acquisto != null && o2.acquisto !== '' ? ah : (acq0 && isNum(acq0[k + '@h:' + f.id]) ? acq0[k + '@h:' + f.id] : ah);
        if (tettoG) { const g0 = gf; if (T.min != null) gf = Math.max(gf, T.min); const gv = T.max != null ? Math.min(gf, T.max) : gf;
          if (gf > g0) tetto = `minimo ${fq(T.min)} gg`; if (gv < gf) tetto += (tetto ? ' · ' : '') + `${fq(gv)} gg prezzo villa + ${fq(gf - gv)} gg prezzo standard`;
          if (vh != null) vv = Math.round(vh * ore * gv + (vD != null ? vD : vh) * ore * (gf - gv)); if (ah != null) aa = Math.round(ah * ore * gv + (aD != null ? aD : ah) * ore * (gf - gv)); }
        else { if (oreT0 > oreT1) tetto = `minimo ${fq(T.min)} h al giorno`; const hv = T.max != null ? Math.min(ore, T.max) : ore;
          if (hv < ore) tetto += (tetto ? ' · ' : '') + `${fq(hv)} h/giorno prezzo villa + ${fq(ore - hv)} h/giorno prezzo standard`;
          if (vh != null) vv = Math.round((vh * hv + (vD != null ? vD : vh) * (ore - hv)) * gf); if (ah != null) aa = Math.round((ah * hv + (aD != null ? aD : ah) * (ore - hv)) * gf); } }
      return { id: f.id, it: f.it, en: f.en, ore, oreTot: oreT, incl: iq, soloVilla: solo, giorni: gf, gg: ggF, vh, ah, v: vh != null ? vv : null, a: ah != null ? aa : null, tetto }; });
    const tot = c => righe.some(r => typeof r[c] === 'number') ? righe.reduce((t, r) => t + (r[c] || 0), 0) : null;
    return { righe, ospiti: osp, camere: cam, perCamere: cc, giorn: gd, lbl: lblPrezzo(st, k), unita: u.unita, giorni: g, vendita: tot('v'), acquisto: tot('a') }; };
  // nomi delle figure attive per la mail: "Chef", "Chef and Butler", "Chef, Butler, extra Waiter and Kitchen Aid"
  const nomeFigure = (righe, lingua) => { const n = righe.map(r => (lingua === 'en' ? r.en : r.it) || r.it || r.en).filter(Boolean); const e = lingua === 'en' ? ' and ' : ' e ';
    return n.length < 2 ? (n[0] || '') : n.slice(0, -1).join(', ') + e + n[n.length - 1]; };
  // opz.info (array): riceve le note dei tetti della villa ("4 h prezzo villa + 2 h prezzo standard", "minimo 4 h")
  const srvPrezzoV = (st, k, base, notti, opz) => { const vv = opz && !opz.prezziImp && opz.villa, b0 = base; // (v304) prezziImp: prezzi di Impostazioni anche se la villa ha i suoi
    if (vv) { if (opz.acq) { const a = (vv.pricing && vv.pricing.srvAcq || {})[k]; if (typeof a === 'number') base = a; } else { const p = (vv.prezziServizi || {})[k]; if (typeof p === 'number') base = p; } }
    if (isOre(st, k)) { const r = oreCalc(st, k, notti, opz); if (opz && Array.isArray(opz.info)) r.righe.forEach(f => { if (f.tetto) opz.info.push(((f.it || f.en) ? (f.it || f.en) + ': ' : '') + f.tetto); }); return opz && opz.acq ? r.acquisto : r.vendita; }
    const pA = srvAdatta(st, k, base, opz), T = vv ? tettiDi(vv, k) : null;
    if (T && typeof pA === 'number') { const r = srvQta(st, k, notti, opz);
      if (r.f == null) { let qp = r.qp; const q0 = qp; if (qp > 0 && T.min != null) qp = Math.max(qp, T.min * r.mul); const qv = T.max != null ? Math.min(qp, T.max * r.mul) : qp;
        const pD0 = qv < qp ? srvAdatta(st, k, b0, Object.assign({}, opz, { prezziImp: true })) : pA, pD = typeof pD0 === 'number' ? pD0 : pA;
        if (Array.isArray(opz.info)) { if (qp > q0) opz.info.push(`minimo ${fq(T.min)} ${r.un}${r.mul > 1 ? ' al giorno' : ''}`); if (qv < qp) { const d = r.mul > 1 ? r.mul : 1, uu = r.mul > 1 ? r.un + '/giorno' : r.un; opz.info.push(`${fq(qv / d)} ${uu} prezzo villa + ${fq((qp - qv) / d)} ${uu} prezzo standard`); } }
        return Math.round(pA * r.fat(qv) + pD * (r.fat(qp) - r.fat(qv))); } }
    return srvPrezzo(st, k, pA, notti, opz); };
  // a carico di chi è un servizio: 'esmeralda' (incluso, lo paghiamo noi: spese servizi del listino), 'parte' (si somma al prezzo),
  // 'proprietario' (incluso, lo fornisce il proprietario). Di norma da Impostazioni (prezziServizi[k].carico, vecchio "incluso"),
  // per la villa "Servizi compresi nel prezzo" (villas.serviziInclusi) = a carico del proprietario. Mai impostato = a parte.
  const CARICHI = ['esmeralda', 'parte', 'proprietario'];
  const CARICO_LABEL = { esmeralda: 'A carico di Esmeralda', parte: 'A carico del cliente', proprietario: 'A carico del proprietario' };
  const CARICO_BREVE = { esmeralda: 'Esmeralda', parte: 'Cliente', proprietario: 'Proprietario' };
  // voci delle note spese con prezzo: chiave 'voce:<nome>' in prezziServizi / servizi_acquisto; il carico viene dalle liste
  // categorieAggiuntive (cliente) e categorieProprietario (proprietario), altrimenti Esmeralda (come per le note spese)
  const VOCE = 'voce:';
  const voceKey = nome => VOCE + nome;
  const isVoceKey = k => String(k || '').startsWith(VOCE);
  const voceNome = k => String(k || '').slice(VOCE.length);
  // tar (facoltativo): carico della tariffa (prezziServizi[k].caricoTar = { tariffa: carico }, solo servizi); senza = carico generale
  const caricoSet = (st, k, tar) => { if (tar && !isVoceKey(k)) { const ct = ((((st && st.prezziServizi) || {})[k] || {}).caricoTar) || {}; if (CARICHI.includes(ct[tar])) return ct[tar]; }
    if (isVoceKey(k)) { const n = voceNome(k); return ((st && st.categorieAggiuntive) || []).includes(n) ? 'parte' : ((st && st.categorieProprietario) || []).includes(n) ? 'proprietario' : 'esmeralda'; }
    const c = caricoGrezzo(st, k); return c === 'esmeralda' && !(st && st.caricoV2) ? 'parte' : c; };
  // carico com'era salvato (prima del 20/11/2026 "Esmeralda" voleva dire "compreso nel listino": ora è Cliente + Predefinito; caricoV2 = convertito)
  function caricoGrezzo(st, k) { const d = ((st && st.prezziServizi) || {})[k] || {}; return CARICHI.includes(d.carico) ? d.carico : d.incluso === true ? 'esmeralda' : 'parte'; }
  // Predefinito: entra da solo nel listino (spese servizi della scheda villa, se a carico del cliente) e nell'offerta parte già spuntato
  // tar (facoltativo): Predefinito solo per le tariffe di predefTar (mancante = tutte)
  const TAR_BREVE = { settimanale: 'Sett.', bisettimanale: 'Bisett.', mensile: 'Mese', bimensile: '2 mesi' };
  const predefTarDi = (st, k) => { const a = ((((st && st.prezziServizi) || {})[k] || {}).predefTar); return Array.isArray(a) ? a : null; };
  // tariffa di una prenotazione dalle notti: < 14 settimanale, 14–27 bisettimanale, 28–55 mensile, 56+ bimensile
  // come si presenta al cliente un servizio offerto di default in quella tariffa: 'totale' (nel totale unico e nel listino) o 'separato' (a parte);
  // prezziServizi[k].quotaTar = { tariffa: 'separato'|'totale' }, altrimenti il vecchio prezziServizi[k].quota (Sommato / Non sommato)
  // non incluso di default in quella tariffa (nell'offerta parte con ✕ e va tra "Le tariffe non includono"): prezziServizi[k].esclTar = [tariffa]
  const esclTarDi = (st, k, tar) => { const d = ((st && st.prezziServizi) || {})[k] || {}; return !!tar && Array.isArray(d.esclTar) && d.esclTar.includes(tar) && !(predefSet(st, k) && predefSet(st, k, tar)); };
  const quotaTarDi = (st, k, tar) => { const d = ((st && st.prezziServizi) || {})[k] || {}; const q = d.quotaTar && tar ? d.quotaTar[tar] : null; return q === 'separato' || q === 'totale' ? q : (d.quota === 'separato' ? 'separato' : 'totale'); };
  const tarDaNotti = n => n >= 56 ? 'bimensile' : n >= 28 ? 'mensile' : n >= 14 ? 'bisettimanale' : 'settimanale';
  const predefSet = (st, k, tar) => { const b = predefBase(st, k); if (!b || !tar) return b; const a = predefTarDi(st, k); return !a || a.includes(tar); };
  const predefBase = (st, k) => { const d = ((st && st.prezziServizi) || {})[k] || {}; if (typeof d.predef === 'boolean') return d.predef; if (st && st.caricoV2) return false;
    if (isVoceKey(k)) { const n = voceNome(k); return !((st.categorieAggiuntive || []).includes(n) || (st.categorieProprietario || []).includes(n)) && typeof d.vendita === 'number'; }
    return caricoGrezzo(st, k) === 'esmeralda'; };
  // conversione una tantum delle impostazioni al nuovo significato (servizi "Esmeralda" → Cliente + Predefinito; voci Esmeralda con prezzo → Predefinite)
  const migraCarichi = st0 => { const st = JSON.parse(JSON.stringify(st0 || {})); if (st.caricoV2) return st; const ps = st.prezziServizi = st.prezziServizi || {};
    Object.keys(ps).forEach(k => { const pd = predefSet(st0, k); if (!isVoceKey(k) && caricoGrezzo(st0, k) === 'esmeralda') { ps[k].carico = 'parte'; ps[k].incluso = false; } ps[k].predef = pd; });
    st.caricoV2 = true; return st; };
  // (v306) compreso con una quantità che copre quella di norma di Impostazioni (prova su 7 notti): vale come compreso per intero
  const coperto = (st, villa, k) => { try { if (isOre(st, k)) return oreCalc(st, k, 7, { villa }).righe.every(r => r.soloVilla || !((r.ore || 0) * (r.giorni || 0) > 0)); return srvFattore(st, k, 7, { villa }) === 0; } catch (e) { return false; } };
  const caricoDef = (st, villa, k, tar) => villa && (villa.serviziInclusi || []).includes(k) && (!inclParte(villa, k) || coperto(st, villa, k)) ? 'proprietario' : caricoSet(st, k, tar);
  // dettaglio di una prenotazione: carico salvato, altrimenti il vecchio "incluso" (incluso = a carico di Esmeralda)
  const caricoDi = d => d && CARICHI.includes(d.carico) ? d.carico : d && d.incluso === false ? 'parte' : 'esmeralda';
  const TAR_SETT = { settimanale: 1, bisettimanale: 2, mensile: 4, bimensile: 8 };
  // (v292) carte di credito nominali: meta/settings.carte = [{ id, nome, persone: [email] }]; la carta di una spesa = quella della persona
  const carteDi = st => (Array.isArray(st && st.carte) ? st.carte : []).filter(c => c && c.id);
  const cartaDi = (st, email) => { const e = String(email || '').toLowerCase(); const c = carteDi(st).find(x => (x.persone || []).map(y => String(y).toLowerCase()).includes(e)); return c ? c.id : null; };
  window.SDB = { tettiDi, srvQta, parDi, setStg, acqSett, acqAt, acqDaSett, stV, acqV, soloNotti, srvGiorniK, ggOk, giorniDa, ggSettDi, ggSettSet, carteDi, cartaDi, esclTarDi, inclParte, inclQ, lblPrezzo, oreOrarie, isGiorn, REG_GIORNO, quotaTarDi, TAR_BREVE, predefTarDi, tarDaNotti, isOre, perCamere, regolaDi, unitaDi, srvGiorni, REG_PERS, figureDi, oreCalc, nomeFigure, fasceDi, srvAdatta, srvPrezzoV, REGOLE, numCampo, predefSet, migraCarichi, voceKey, isVoceKey, voceNome, CARICHI, CARICO_LABEL, CARICO_BREVE, caricoSet, caricoDef, caricoDi, TAR_SETT, MARGINE_MIN, AGENZIA_DEF, srvUnita, srvSettimane, srvFattore, srvPrezzo, MARE, mareLivello, mareLabel, INCLUSIONI, inclusioniDi, CAMPI_SCHEDA, CAMPI_NASCOSTI_DEFAULT, nascostiDi, periodsFor, autoPeriods, autoPeriodsFor, cambioDi, STATUS_COLOR, PALETTE, inkFor, DAY, MESI, MESI_L, GG, parse, iso, addDays, diffDays, dm, dmy, TARIFFE, STATI, defaultSettings, defaultPeriods, salePrice, priceAt, emptyPricing, money, short, parseMoney, uid };
})();
