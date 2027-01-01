/*
 * Pagina "Offerte": scegli tariffa e periodo, scegli le ville, e prepara per il cliente
 *  - un documento Word con foto, informazioni e prezzo di ogni villa;
 *  - una mail da incollare in Gmail (testo e foto copiati negli appunti), con "Apri Gmail";
 *  - un messaggio WhatsApp (testo, aperto già scritto nella chat del cliente) oppure un PDF da mandare su WhatsApp.
 * Italiano o inglese a scelta. Usa solo i dati che l'account può vedere (campi riservati esclusi).
 */
(function () {
  const T = {
    it: {
      titolo: 'Proposta ville', per: 'Periodo', ospiti: 'Ospiti', camere: 'Camere', bagni: 'Bagni', interni: 'Interni', esterni: 'Esterni',
      piscina: 'Piscina', spa: 'Spa', palestra: 'Palestra', mare: 'Posizione', localita: 'Località', servizi: 'Servizi inclusi', sito: 'Scopri di più',
      prezzo: 'Prezzo per il periodo', richiesta: 'Su richiesta', dal: 'dal', al: 'al', saluti: 'Cordiali saluti',
      intro: (c, p) => `${c ? 'Gentile ' + c + ',' : 'Gentile cliente,'}\ncome richiesto, di seguito le nostre proposte per il periodo ${p}.`,
      chiusa: 'I prezzi si intendono per l\'intero periodo indicato. Restiamo a disposizione per qualsiasi informazione o per organizzare una visita.',
      oggetto: p => `La sua richiesta · ${p}`,
      proposte: 'Ecco le nostre proposte:', extra: 'Servizi a parte', totale: 'Totale con i servizi', inclVilla: 'Compreso per questa villa', webBro: 'Web brochure', video: 'Guarda il video', qui: 'qui', tariffa: 'Tariffa', inclusiTit: 'Le tariffe includono:', esclTit: 'Le tariffe non includono:', esclVilla: 'Non compreso per questa villa',
      inclusi: 'Pulizia giornaliera della casa\nGiardinaggio e pulizia della piscina regolari\nCambio biancheria e asciugamani due volte a settimana\nProdotti da bagno di lusso all\'arrivo\nServizio concierge per tutte le prenotazioni in Costa Smeralda\nPulizia finale e lavanderia finale standard\nTutte le utenze, escluso il riscaldamento della piscina se presente',
      chiusaMail: 'Il nostro Concierge sarà a disposizione per qualsiasi servizio extra durante il soggiorno.',
      soggetta: 'Offerta soggetta a disponibilità e ad approvazione finale del proprietario.',
      villeTit: 'Ville proposte', sitoWeb: 'Sito web',
      waBreve: (c, p) => `${c ? 'Gentile ' + c : 'Buongiorno'},\nin allegato la nostra proposta di ville per il periodo ${p}.\nRestiamo a disposizione per qualsiasi informazione.`
    },
    en: {
      titolo: 'Villa proposal', per: 'Dates', ospiti: 'Guests', camere: 'Bedrooms', bagni: 'Bathrooms', interni: 'Indoor', esterni: 'Outdoor',
      piscina: 'Pool', spa: 'Spa', palestra: 'Gym', mare: 'Position', localita: 'Location', servizi: 'Included services', sito: 'Discover more',
      prezzo: 'Price for the period', richiesta: 'On request', dal: 'from', al: 'to', saluti: 'Kind regards',
      intro: (c, p) => `${c ? 'Dear ' + c + ',' : 'Dear guest,'}\nplease find our suggested options below for the period ${p}.`,
      chiusa: 'Prices refer to the whole period indicated. We remain at your disposal for any further information.',
      oggetto: p => `Your Enquiry · ${p}`,
      proposte: 'Herewith our suggestions:', extra: 'Extra services', totale: 'Total including services', inclVilla: 'Included for this villa', webBro: 'Web brochure', video: 'Watch the video', qui: 'here', tariffa: 'Rate', inclusiTit: 'The rates do include:', esclTit: 'The rates do not include:', esclVilla: 'Not included for this villa',
      inclusi: 'Daily Cleaning for the resetting of the house\nRegular Gardening and pool cleaning\nLinen & towel change twice per week\nLuxury bath products on arrival\nConcierge Services for all reservations in Costa Smeralda\nStandard Final Cleaning and Final Laundry\nAll Utilities except the cost for the pool heating if present',
      chiusaMail: 'Our Concierge will be ready to accommodate any requests for extra services needed during your stay.',
      soggetta: 'Offer subject to availability and owner\'s final approval.',
      villeTit: 'Proposed villas', sitoWeb: 'Website',
      waBreve: (c, p) => `${c ? 'Dear ' + c : 'Hello'},\nplease find attached our villa proposal for the period ${p}.\nWe remain at your disposal for any further information.`
    }
  };
  const FIRMA = 'Esmeralda Luxury Villas';
  // esito delle offerte e tipo dei contatti (salvati nei documenti di offerte/)
  const ESITI = [['corso', 'In corso'], ['sollecitata', 'Sollecitata'], ['opzione', 'In opzione'], ['presa', 'Presa'], ['persa', 'Persa']];
  const esitoDi = x => ESITI.some(e => e[0] === x.esito) ? x.esito : 'corso';
  const aperta = x => !['presa', 'persa'].includes(esitoDi(x));
  const TIPI_C = [['lead', 'Lead'], ['prospect', 'Prospect']];
  // numero di telefono con il prefisso internazionale, solo cifre (+39 / 0039 / cellulare italiano senza prefisso → 39…)
  const telN = t => { let d = String(t || '').trim(); const piu = d.startsWith('+'); d = d.replace(/\D/g, '');
    if (!d) return ''; if (!piu && d.startsWith('00')) d = d.slice(2); else if (!piu && /^3\d{8,9}$/.test(d)) d = '39' + d; return d; };
  const chiaveCli = x => x.email ? 'm:' + String(x.email).toLowerCase() : x.telefono ? 't:' + (telN(x.telefono) || x.telefono) : x.cliente ? 'n:' + String(x.cliente).trim().toLowerCase() : '-';
  // un contatto = le offerte con la stessa email (o telefono, o nome); il tipo è quello dell'offerta più recente che lo ha
  function contatti(lista) {
    const g = {}; lista.forEach(x => { const k = chiaveCli(x); (g[k] = g[k] || []).push(x); });
    return Object.entries(g).map(([k, l]) => { l.sort((a, b) => String(b.quando).localeCompare(String(a.quando)));
      const c = l.find(x => x.cliente) || l[0], em = l.find(x => x.email), tl = l.find(x => x.telefono), tp = l.find(x => TIPI_C.some(t => t[0] === x.tipoContatto));
      return { k, l, ultimo: l[0].quando, nome: c.cliente || '', email: em ? em.email : '', tel: tl ? tl.telefono : '', tipo: tp ? tp.tipoContatto : '' }; })
      .sort((a, b) => String(b.ultimo).localeCompare(String(a.ultimo)));
  }
  const setTipo = (store, c, tipo) => Promise.all(c.l.map(x => store.updateOfferta(x.id, { tipoContatto: tipo })));
  const setEsito = (store, id, esito) => store.updateOfferta(id, { esito, esitoIl: new Date().toISOString() });
  const dataBreve = iso => { try { return new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }); } catch (_) { return ''; } };
  const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const selEsito = x => `<select class="off-esito es-${esitoDi(x)}" data-esito="${escH(x.id)}" aria-label="Esito dell'offerta">${ESITI.map(([k, t]) => `<option value="${k}" ${esitoDi(x) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const segTipo = c => `<div class="seg off-tipo" data-tipo-c="${escH(c.k)}">${TIPI_C.map(([k, t]) => `<button type="button" data-tipo="${k}" class="${c.tipo === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;

  function mount(main, ctx) {
    const { ui, saveUI, esc, data, store, $, $$, toast, S, settings, blocks, hiddenField } = ctx;
    const favLists = ctx.favLists || (() => []), locations = ctx.locations || (() => []), normLoc = ctx.normLoc || (x => String(x || '').trim().toUpperCase());
    const X = window.SDBExport;
    const o = ui.off = Object.assign({ tariff: 'settimanale', idx: 0, ville: [], prezzi: {}, cliente: '', email: '', tel: '', lingua: 'it', nFoto: 3, soloLibere: true, q: '', intro: '', chiusa: '', introMod: false, chiusaMod: false, note: {}, incSel: null, incExtra: '', firma: 'Esmeralda Luxury Villas' }, ui.off || {});
    const L = () => T[o.lingua] || T.it;
    if (!o.note) o.note = {};
    if (!o.f || typeof o.f !== 'object') o.f = {};
    if (!o.srv || typeof o.srv !== 'object') o.srv = {};
    if (!o.srvOsp || typeof o.srvOsp !== 'object') o.srvOsp = {}; // ospiti occupanti per servizio (gruppi/fasce di ospiti, personale a ore); vuoto = capienza della villa
    if (!o.srvOre || typeof o.srvOre !== 'object') o.srvOre = {}; // servizi a ore: €/h e ore al giorno cambiati in questa offerta { chiave: { idFigura: { vendita, ore } } }
    if (!o.srvVilla || typeof o.srvVilla !== 'object') o.srvVilla = {}; // prezzi dei servizi scritti per una sola villa nel riepilogo: { villaId: { chiave: '1.200' } }
    // servizi dell'offerta: quelli delle prenotazioni (Impostazioni → Servizi e inclusioni), con prezzo di vendita modificabile qui
    const SRV_EN = { pulizia: 'Final cleaning', cuoco: 'Private chef', transfer: 'Transfer' };
    // servizi di base (rinominabili o tolti in Impostazioni: settings.serviziBase) + quelli aggiunti
    const srvList = () => [['pulizia', 'Pulizia finale'], ['cuoco', 'Cuoco'], ['transfer', 'Transfer']].filter(([key]) => !((st.serviziBase || {})[key] || {}).off).map(([key, label]) => ({ key, label: String(((st.serviziBase || {})[key] || {}).label || '').trim() || label }))
      .concat(((st.servizi) || []).filter(x => x && x.key && !x.off).map(x => ({ key: x.key, label: x.label })))
      // voci delle note spese con un prezzo di vendita in Impostazioni: si possono proporre (prezzo e carico), ma senza testi nella mail
      .concat(Object.keys(st.prezziServizi || {}).filter(k => S.isVoceKey(k) && typeof st.prezziServizi[k].vendita === 'number' && (!Array.isArray(st.categorieSpese) || st.categorieSpese.includes(S.voceNome(k)))).map(k => ({ key: k, label: S.voceNome(k), voce: true })));
    // spuntati di norma: i Predefiniti di Impostazioni e quelli compresi nella scheda di una villa scelta (a carico del proprietario)
    const srvDefOn = k => (nP() > 1 ? ogniP(() => S.predefSet(st, k, o.tariff)).some(Boolean) : S.predefSet(st, k, o.tariff)) || (o.ville || []).some(id => { const v = (data().villas || []).find(z => z.id === id); return v && (v.serviziInclusi || []).includes(k); });
    const srvDi = k => { const d = (st.prezziServizi || {})[k] || {}; const x = o.srv[k] || {};
      // a carico di: Predefinito (Impostazioni + scheda villa) · Esmeralda (omaggio) · Cliente (sommato) · Proprietario; il vecchio "Includi tutti" vale come Esmeralda
      const m0 = x.modo === 'inc' ? 'esmeralda' : x.modo, modo = ['pred', 'esmeralda', 'parte', 'proprietario'].includes(m0) ? m0 : x.incluso === true ? 'esmeralda' : x.incluso === false ? 'parte' : 'pred';
      // non ancora toccato nell'offerta: spuntato di norma se compreso nel prezzo (a carico di Esmeralda o del proprietario, in Impostazioni
      // o nella scheda di una delle ville scelte); togliendo la spunta il servizio non c'è più (né testo né valore)
      // terzo stato "non incluso" (escl): non nell'offerta ma scritto tra "Le tariffe non includono"; di norma da Impostazioni per la tariffa del primo periodo (esclTar)
      const on = x.on === undefined ? srvDefOn(k) : !!x.on, escl = !on && !S.isVoceKey(k) && (x.on === undefined ? S.esclTarDi(st, k, ((nP() > 1 && o.periodi[0]) || o).tariff) : !!x.escl);
      // esclForza: "non incluso" anche nelle ville che lo comprendono dalla scheda
      return { on, escl, esclForza: escl && !!x.esclForza, modo, quota: x.quota === 'separato' || x.quota === 'totale' ? x.quota : null, prezzo: fonteDi(x) === 'forz' && x.prezzo !== undefined && String(x.prezzo).trim() !== '' ? String(x.prezzo) : '' }; };
    // (v305) Prezzo: '' = Da scheda villa, 'imp' = Predefinito, 'forz' = Forzato (vale il prezzo scritto, uguale per tutte le ville);
    // le bozze vecchie con un prezzo scritto e senza scelta valgono come Forzato
    const fonteDi = x => x.fonte === 'imp' || x.fonte === 'forz' ? x.fonte : (x.prezzo !== undefined && String(x.prezzo).trim() !== '' ? 'forz' : '');
    // prezzo di un servizio per una villa: quello scritto qui nell'offerta (uguale per tutte), altrimenti quello della scheda villa, altrimenti Impostazioni
    // prezzo "di base" (senza modifiche nell'offerta): scheda villa, altrimenti Impostazioni; se settimanale, sulle settimane del periodo
    const prezzoSrvBase = (v, k, pieno, info) => { const pe = v ? perOf(v) : null, notti = pe && pe.from && pe.to ? S.diffDays(pe.from, pe.to) : 0;
      // "A carico cliente" scelto a mano: il cliente paga il 100%, anche se la scheda villa lo comprende (tutto o in parte)
      const tempo = { giorni: giorniOre(k, pe), settimane: settOre(k), ore: oreH(k), villa: v, noIncl: pieno || srvDi(k).modo === 'parte', prezziImp: (o.srv[k] || {}).fonte === 'imp' };
      const d = (st.prezziServizi || {})[k] || {};
      return S.srvPrezzoV(st, k, typeof d.vendita === 'number' ? d.vendita : null, notti, Object.assign({ villa: v, ospiti: ospK(k), over: o.srvOre[k], info }, tempo)); };
    // (v306) tetti della villa (minimo / massimo del suo prezzo): nota per il riepilogo interno
    const tettoTxt = (v, k) => { if (!v || fonteDi(o.srv[k] || {}) === 'forz' || !S.tettiDi(v, k) && !Object.values(((v.srvVilla || {})[k] || {}).fig || {}).length) return ''; const info = []; prezzoSrvBase(v, k, false, info); return info.join(' · '); };
    // servizi a ore: giorni della settimana in cui c'è il servizio (o.srvOre[k]._gg = [0..6], 0 = domenica; mancante = tutti) → giorni del soggiorno che cadono in quei giorni
    // ospiti occupanti scritti sotto il servizio che li usa (vuoto = capienza della villa)
    const ospK = k => Number((o.srvOsp || {})[k]) || 0;
    const usaOspiti = k => { const d = (st.prezziServizi || {})[k] || {}; if (S.isOre(st, k)) return !S.perCamere(st, k) && S.figureDi(st, k).some(f => Number(f.da) > 1); return !!(d.regola && /Ospiti$/.test(d.regola.tipo || '')); };
    const ospIn = k => `<label class="off-ospk"><span>Ospiti occupanti</span><input data-oosp="${esc(k)}" inputmode="numeric" value="${esc(ospK(k) ? String(ospK(k)) : '')}" placeholder="capienza villa" title="Per calcolare il prezzo di questo servizio; vuoto = capienza di ogni villa"></label>`;
    const GG = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'G'], [5, 'V'], [6, 'S'], [0, 'D']];
    const ggSel = k => { const g = (o.srvOre[k] || {})._gg; return Array.isArray(g) ? g : [0, 1, 2, 3, 4, 5, 6]; };
    // servizi al giorno: giorni = notti + 1 (dal giorno di arrivo a quello di partenza compresi); "Solo weekend" conta i sabati e le domeniche; _n = giorni scritti a mano
    const giorniOre = (k, pe) => { const uu = S.srvUnita(st, k); if (!uu.giornaliero && !(uu.orario && S.ggSettSet(st, k) != null)) return null; const nn = (o.srvOre[k] || {})._n; if (nn != null && nn !== '' && Number(nn) >= 0) return Number(nn); const g = ggSel(k); if (g.length === 7 || !pe || !pe.from || !pe.to) return g.length === 7 ? null : pe && pe.from && pe.to ? 0 : null; let n = 0;
      for (let d = new Date(pe.from + 'T00:00:00'), e = new Date(pe.to + 'T00:00:00'), sn = S.soloNotti(st, k); sn ? d < e : d <= e; d.setDate(d.getDate() + 1)) if (g.includes(d.getDay())) n++; return n; };
    // servizi a settimana: settimane scritte nell'offerta (_s); vuoto = notti / 7
    // servizi a ore (senza personale): ore scritte nell'offerta (_h); vuoto = ore di norma di Impostazioni
    const oreH = k => { if (!S.srvUnita(st, k).orario) return null; const h = (o.srvOre[k] || {})._h; return h != null && h !== '' && Number(h) >= 0 ? Number(h) : null; };
    const settOre = k => { if (!S.srvUnita(st, k).settimanale) return null; const sw = (o.srvOre[k] || {})._s; return sw != null && sw !== '' && Number(sw) >= 0 ? Number(sw) : null; };
    // ordine: prezzo scritto per questa villa nel riepilogo → prezzo scritto per tutte al punto 3 → base
    const prezzoSrv = (v, k) => { const y = v && (o.srvVilla[v.id] || {})[k]; if (y !== undefined && String(y).trim() !== '') return S.parseMoney(y);
      const x = srvDi(k).prezzo; if (x !== '') return S.parseMoney(x); return prezzoSrvBase(v, k); };
    // stili della mail: due di base + quelli salvati da tutti in meta/settings.stiliMail
    const FONT = [['tahoma,sans-serif', 'Tahoma'], ['Arial,Helvetica,sans-serif', 'Arial'], ['Verdana,Geneva,sans-serif', 'Verdana'], ["'Trebuchet MS',Helvetica,sans-serif", 'Trebuchet'],
      ["Georgia,'Times New Roman',serif", 'Georgia'], ["'Palatino Linotype',Palatino,'Book Antiqua',serif", 'Palatino'], ["Garamond,'EB Garamond',Georgia,serif", 'Garamond'], ["'Times New Roman',Times,serif", 'Times']];
    const STILI_BASE = [
      { id: 'classico', nome: 'Classico', font: 'tahoma,sans-serif', size: 14, testo: '#000000', accento: '#000000', titoli: 'sottolineato', separatori: false },
      { id: 'elegante', nome: 'Elegante', font: "Georgia,'Times New Roman',serif", size: 15, testo: '#2b2b2b', accento: '#9a7b4f', titoli: 'maiuscoletto', separatori: true }];
    const stiliSalvati = () => (Array.isArray(settings().stiliMail) ? settings().stiliMail : []).filter(x => x && x.id);
    const stili = () => { const sv = stiliSalvati(); return STILI_BASE.map(b => sv.find(x => x.id === b.id) || b).concat(sv.filter(x => !STILI_BASE.some(b => b.id === x.id)).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'it'))); };
    if (!o.stile || typeof o.stile !== 'object') o.stile = Object.assign({}, stili().find(x => x.id === settings().stileMailDi) || STILI_BASE[0]);
    const salvaStili = l => { const cur = JSON.parse(JSON.stringify(settings())); cur.stiliMail = l; return Promise.resolve(store.setSettings(cur)); };
    // link alle web brochure (normale e/o anonima) sotto il prezzo di ogni villa
    // nome o codice della villa (offerte alle agenzie senza il nome: niente link al sito, nome tolto dalle descrizioni)
    const conCod = () => o.nomeV === 'codice';
    const codOf = v => vis(v, 'codice') ? String(v.codice || '').trim() : '';
    const ambo = () => o.nomeV === 'entrambi'; // nome della villa + codice: come "Nome" (link, sito, brochure con il nome) e accanto al nome il codice
    const nomeOff = v => conCod() && codOf(v) ? codOf(v) : 'Villa ' + String(v.name || '').replace(/^villa\s+/i, '').replace(/\b\w+/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase()) + (ambo() && codOf(v) ? ' · ' + codOf(v) : '');
    const anonTxt = (v, t) => { t = String(t == null ? '' : t); const c = codOf(v); if (!conCod() || !c) return t;
      const n = String(v.name || '').replace(/^villa\s+/i, '').trim(); if (!n) return t; const rx = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return t.replace(new RegExp((n.length < 3 ? '\\bvilla\\s+' : '\\b(villa\\s+)?') + rx + '\\b', 'gi'), c); };
    const linkWb = v => [!conCod() && o.linkWB && vis(v, 'webBrochure') && String(v.webBrochure || '').trim(), conCod() && o.linkWBA && vis(v, 'webBrochureAnonima') && String(v.webBrochureAnonima || '').trim()].filter(u => u && /^https?:\/\//i.test(u));
    // servizi a ore (es. cuoco): il nome segue le figure presenti per gli ospiti della villa ("Chef and Butler")
    const figOff = (k, v) => S.oreCalc(st, k, 7, { villa: v, prezziImp: (o.srv[k] || {}).fonte === 'imp', ospiti: ospK(k), over: o.srvOre[k] }).righe;
    // ore previste nell'offerta per i servizi a ore: "Chef 6 h/giorno × 14 gg = 84 h; Butler …" (per la prenotazione)
    // parte compresa dal proprietario (solo uso interno: nella mail il servizio è intero)
    const parteTxt = (v, k) => { const p = S.inclParte(v, k); if (!p || srvDi(k).modo === 'parte') return ''; const u = S.srvUnita(st, k), nq = z => String(z).replace('.', ',');
      const uni = S.isOre(st, k) ? (S.oreOrarie(st, k) ? 'h/giorno' : u.giornaliero ? 'gg' : u.settimanale ? 'sett.' : '') : u.orario ? 'h' : u.giornaliero ? 'gg' : u.settimanale ? 'sett.' : '';
      const z = S.isOre(st, k) ? S.figureDi(st, k).filter(f => (p.fig || {})[f.id]).map(f => `${f.it} ${uni ? nq(p.fig[f.id]) + ' ' + uni : 'compreso'}`).join(', ') : `${nq(p.q)} ${uni}`;
      return z ? 'A carico del proprietario: ' + z : ''; };
    const oreTxt = (k, v) => { if (!S.isOre(st, k) || S.isGiorn(st, k)) return null; const pe = perOf(v), n = pe && pe.from && pe.to ? S.diffDays(pe.from, pe.to) : 7;
      const r = S.oreCalc(st, k, n, { villa: v, prezziImp: (o.srv[k] || {}).fonte === 'imp', ospiti: ospK(k), over: o.srvOre[k], giorni: giorniOre(k, pe), settimane: settOre(k) });
      const un = r.unita === 'settimana' ? 'sett.' : r.unita === 'soggiorno' ? '' : 'gg', uh = r.unita === 'settimana' ? 'h/sett.' : r.unita === 'soggiorno' ? 'h' : 'h/giorno';
      const l = r.righe.filter(f => typeof f.ore === 'number').map(f => `${f.it || f.en} ${String(f.ore).replace('.', ',')} ${uh}${un ? ` × ${String(Math.round(f.giorni * 10) / 10).replace('.', ',')} ${un}` : ''} = ${String(Math.round(f.ore * f.giorni * 10) / 10).replace('.', ',')} h`);
      return l.length ? l.join('; ') : null; };
    // ore offerte al cliente (intere, senza la parte del proprietario): "Governante 8 h/giorno" o "6 h"
    const oreCli = (k, v) => { const en = o.lingua === 'en', f2 = z => String(Math.round(z * 10) / 10).replace('.', en ? '.' : ',');
      if (S.isOre(st, k)) { if (S.isGiorn(st, k)) return ''; const r = S.oreCalc(st, k, 7, { villa: v, prezziImp: (o.srv[k] || {}).fonte === 'imp', ospiti: ospK(k), over: o.srvOre[k] }), uh = r.unita === 'settimana' ? (en ? 'h/week' : 'h/sett.') : r.unita === 'soggiorno' ? 'h' : (en ? 'h/day' : 'h/giorno');
        return r.righe.filter(f => typeof f.oreTot === 'number' && f.oreTot > 0).map(f => `${(en ? f.en : f.it) || f.it || f.en} ${f2(f.oreTot)} ${uh}`).join(', '); }
      if (S.srvUnita(st, k).orario) { const h = oreH(k), hd = ((st.prezziServizi || {})[k] || {}).ore; let z = h != null ? h : hd;
        // (v306) tetto minimo della villa: nella mail le ore del minimo (sopra la parte compresa)
        const T = v && (o.srv[k] || {}).fonte !== 'imp' ? S.tettiDi(v, k) : null, iq = srvDi(k).modo === 'parte' ? 0 : S.inclQ(v, k); if (T && T.min != null && typeof z === 'number' && z - iq > 0) z = Math.max(z, iq + T.min);
        return typeof z === 'number' && z > 0 ? `${f2(z)} h` : ''; }
      return ''; };
    // compreso dalla scheda della villa (tutto o in parte) con "Da scheda villa": va sempre sotto il prezzo di quella villa, con le ore
    // anche se il servizio non è scelto nell'offerta (nascosto o non incluso): la villa lo comprende, quindi si scrive sotto la villa
    const daScheda = (v, k) => { const d = srvDi(k); return !!v && !d.esclForza && (v.serviziInclusi || []).includes(k) && (!d.on || d.modo === 'pred'); };
    const srvNome = (x, v) => { if (x && S.isOre(st, x.key)) { const n = S.nomeFigure(figOff(x.key, v), o.lingua); if (n) return n; } return o.lingua === 'en' ? (SRV_EN[x.key] || x.label) : x.label; };
    // un servizio è incluso per una villa se "Includi tutti", oppure con "Predefinito" se la scheda villa lo ha tra i servizi compresi nel prezzo
    // compreso nel prezzo della villa: a carico di Esmeralda (già nelle spese servizi del listino) o del proprietario (scheda villa)
    // compreso nel prezzo per questa villa: omaggio di Esmeralda, a carico del proprietario, o del cliente ma Predefinito (già nel listino)
    const inclVilla = (v, k) => { const c = S.caricoDef(settings(), v, k, o.tariff); return c !== 'parte' || (S.predefSet(settings(), k, o.tariff) && S.quotaTarDi(settings(), k, o.tariff) === 'totale'); };
    // chi paga il servizio in questa villa (con Predefinito: Impostazioni e scheda villa)
    const caricoOff = (v, k) => { const d = srvDi(k); return d.modo === 'pred' ? S.caricoDef(settings(), v, k, o.tariff) : d.modo; };
    // non sommato al prezzo: omaggio di Esmeralda, fornito dal proprietario, o del cliente ma Predefinito (già nel listino)
    // compreso in parte dalla scheda ma la parte del proprietario copre tutto quello offerto (differenza 0 €): compreso come se fosse intero
    const parteCoperta = (v, k) => { if (!S.inclParte(v, k)) return false; const pr = prezzoSrv(v, k); return !(typeof pr === 'number' && pr > 0); };
    const inclusoPer = (v, k) => { const d = srvDi(k); if (d.modo === 'pred' && parteCoperta(v, k)) return true; return d.modo === 'pred' ? inclVilla(v, k) && !(d.quota === 'separato' && S.caricoDef(settings(), v, k, o.tariff) === 'parte') : d.modo !== 'parte'; };
    // servizio del cliente sommato al prezzo: "totale" = nel totale unico, "separato" = voce separata con il suo prezzo (di norma da Impostazioni)
    const quotaOff = k => { const d = srvDi(k); return d.quota || S.quotaTarDi(st, k, o.tariff); };
    const srvAttivi = () => srvList().map(x => Object.assign({}, x, srvDi(x.key))).filter(x => x.on).map(x => Object.assign(x, { eur: S.parseMoney(x.prezzo) }));
    const srvAparte = v => srvAttivi().filter(x => !inclusoPer(v, x.key)).map(x => Object.assign({}, x, { eur: prezzoSrv(v, x.key) }));
    // inclusi divisi per chi li paga: a carico del proprietario (scheda villa o Impostazioni), altrimenti Esmeralda
    const incRighe = (v, inc) => { const c = x => S.caricoDef(st, v, x.key, o.tariff), pr = inc.filter(x => c(x) === 'proprietario'), om = inc.filter(x => c(x) === 'esmeralda'), cl = inc.filter(x => !pr.includes(x) && !om.includes(x));
      const r = (t, l) => l.length ? `<small class="off-riep-l">${t}: ${esc(l.map(x => x.label).join(', '))}</small>` : '';
      return r('Inclusi nel prezzo', cl) + r('Omaggio Esmeralda', om) + r('Inclusi proprietario', pr); };
    const srvInclVilla = v => srvList().filter(x => srvDi(x.key).on && inclusoPer(v, x.key));
    const extraTot = v => srvAparte(v).reduce((t, x) => t + (typeof x.eur === 'number' ? x.eur : 0), 0);
    // inclusi per tutte le ville scelte: vanno nell'elenco comune "Le tariffe includono"; gli altri inclusi si scrivono sotto la singola villa
    // per il cliente: un servizio a parte con prezzo risulta incluso (il prezzo è già nel totale); a parte senza prezzo non compare
    const incluseVilla = v => srvAttivi().filter(x => inclusoPer(v, x.key) || (typeof x.eur === 'number' && x.eur > 0));
    const prezzoTot = v => { const pr = prezzoDi(v); return pr === null ? null : pr + extraTot(v); };
    // voci separate (servizi del cliente con il prezzo scritto a parte) e totale unico = affitto + servizi nel totale
    // nome con le ore offerte ("Chef 10 h/giorno"): solo le ore se il nome è già quello delle figure, altrimenti "nome (ore)"
    const nomeOre = (k, v, nome) => { const h = oreCli(k, v), x = srvList().find(z => z.key === k); if (!h) return nome; return nome === (x && x.label) || (x && nome === srvNome(x, v)) || h.indexOf(nome) === 0 ? h : `${nome} (${h})`; };
    const sepVilla = v => srvAparte(v).filter(x => quotaOff(x.key) === 'separato' && typeof x.eur === 'number' && x.eur > 0).map(x => Object.assign({}, x, { nome: nomeOre(x.key, v, srvNome(x, v)) }));
    const prezzoUnico = v => { const pr = prezzoTot(v); return pr === null ? null : pr - sepVilla(v).reduce((t, x) => t + x.eur, 0); };
    // elenco comune: "Includi tutti", oppure "A parte tutti" con un prezzo; con "Predefinito" il servizio va sempre sotto le singole ville
    const prezzato = x => typeof x.eur === 'number' && x.eur > 0;
    // il cliente "ha" il servizio in questa villa: se non è spuntato nell'offerta, mai (tolto dall'offerta);
    // se è spuntato: Includi tutti → sì; A parte tutti → se ha un prezzo; Predefinito → se la scheda lo comprende o se ha un prezzo
    const haServ = (v, k) => { const d = srvDi(k); if (!d.on) return !S.isVoceKey(k) && !d.esclForza && (villaComprende(v, k) || (!!v && (v.serviziInclusi || []).includes(k) && parteCoperta(v, k)));
      if (inclusoPer(v, k)) return true; const pr = prezzoSrv(v, k); if (!(typeof pr === 'number' && pr > 0)) return false;
      return quotaOff(k) !== 'separato'; };
    // il servizio è nell'offerta per questa villa (compreso, nel totale unico o voce separata): va nella prenotazione
    const inOfferta = (v, k) => { const d = srvDi(k); if (!d.on) return false; if (inclusoPer(v, k)) return true; const pr = prezzoSrv(v, k); return typeof pr === 'number' && pr > 0; };
    // elenco comune: i servizi che hanno tutte le ville dell'offerta (compresi o a pagamento); gli altri vanno sotto le ville che li hanno
    const inclTutte = () => { const vv = scelte(); return vv.length ? srvList().filter(x => vv.every(v => haServ(v, x.key)) && !(vv.some(v => daScheda(v, x.key)) && !(srvDi(x.key).on && quotaOff(x.key) === 'totale')) && oreUguale(x.key)).map(x => x.key) : srvAttivi().filter(x => x.modo === 'esmeralda' || x.modo === 'proprietario').map(x => x.key); };
    const descrSel = k => { const sel = incSel(); return S.inclusioniDi(st).filter(i => i.servizio === k && sel.includes(i.id)); };
    const testiSrv = (k, v) => { if (S.isVoceKey(k)) return []; let l = descrSel(k).map(i => String((o.lingua === 'en' ? i.en : i.it) || i.it || i.en || '').trim()).filter(Boolean); const x = srvList().find(z => z.key === k);
      if (l.length && S.isOre(st, k) && figOff(k, v).length > 1) l = [srvNome(x || { key: k, label: k }, v) + ': ' + l.join(', ')];
      return l.length ? l : S.inclusioniDi(st).some(i => i.servizio === k) ? [] : [srvNome(x || { key: k, label: k }, v)]; };
    // servizio a ore con nomi diversi tra le ville scelte (capienze diverse): va sotto ogni villa, non nell'elenco comune
    const oreUguale = k => { if (!S.isOre(st, k)) return true; const vv = scelte(); const n = vv.map(v => S.nomeFigure(figOff(k, v), 'it')); return n.every(z => z === n[0]); };
    // con le ore offerte se uguali in tutte le ville scelte ("Governante 8 h/giorno")
    const srvInclusi = () => inclTutte().filter(k => !S.isVoceKey(k) && !S.inclusioniDi(st).some(i => i.servizio === k)).map(k => { const vv = scelte(), x = srvList().find(z => z.key === k) || { key: k, label: k }, n = srvNome(x, vv[0]);
      const hh = vv.map(v => oreCli(k, v)), h = hh[0]; return h && hh.every(z => z === h) ? (n === x.label || h.indexOf(n) === 0 || S.isOre(st, k) ? h : `${n} (${h})`) : n; });
    // non inclusi: testo delle voci collegate (tutte) o il nome; in una villa che lo comprende per intero dalla scheda (proprietario) il servizio è compreso, non escluso
    const srvVilleScheda = k => scelte().filter(v => (v.serviziInclusi || []).includes(k)).length;
    const villaComprende = (v, k) => !!v && (v.serviziInclusi || []).includes(k) && !S.inclParte(v, k);
    const testiEscl = k => { const l = S.inclusioniDi(st).filter(i => i.servizio === k).map(i => String((o.lingua === 'en' ? i.en : i.it) || i.it || i.en || '').trim()).filter(Boolean); const x = srvList().find(z => z.key === k); return l.length ? l : S.inclusioniDi(st).some(i => i.servizio === k) ? [] : [x ? x.label : k]; };
    const txtSrv = (k, v) => srvDi(k).on ? testiSrv(k, v) : testiEscl(k);
    // testo sotto la villa: con le ore offerte, se il servizio è a ore
    const txtVilla = (k, v) => { const t = txtSrv(k, v).join(', ') || (daScheda(v, k) ? testiEscl(k).join(', ') : ''), h = oreCli(k, v), x = srvList().find(z => z.key === k); if (!h) return t; return t === srvNome(x || { key: k, label: k }, v) || (x && t === x.label) ? h : `${t} (${h})`; };
    const esclK = () => srvList().filter(x => srvDi(x.key).escl).map(x => x.key);
    const esclPer = (v, k) => { const d = srvDi(k); return d.escl && (d.esclForza || !(villaComprende(v, k) || (!!v && (v.serviziInclusi || []).includes(k) && parteCoperta(v, k)))); };
    const esclTutte = () => { const vv = scelte(); return esclK().filter(k => vv.length ? vv.every(v => esclPer(v, k)) : true); };
    const esclTesti = () => esclTutte().reduce((a, k) => a.concat(testiEscl(k)), []);
    const esclSoloVilla = v => { const t = esclTutte(); return esclK().filter(k => esclPer(v, k) && !t.includes(k)); };
    const inclSoloVilla = v => { const tutti = inclTutte(); return srvList().filter(x => haServ(v, x.key) && !tutti.includes(x.key) && txtVilla(x.key, v)); };
    const st = settings();
    const fmtD = (iso, lang) => new Date(S.parse(iso)).toLocaleDateString(lang === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const rangeTxt = (p, lang) => lang === 'en' ? `${fmtD(p.from, lang)} – ${fmtD(p.to, lang)}` : `dal ${fmtD(p.from, lang)} al ${fmtD(p.to, lang)}`;
    const ville = () => data().villas.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'it', { numeric: true }));
    /* (v293) bisettimanale "a cavallo": idx = SH + i = seconda settimana del periodo i + prima del periodo i + 1 (es. 2ª e 3ª settimana);
       prezzo = media dei due bisettimanali, se ne manca uno la somma delle due settimane del settimanale, ND se uno dei due è ND */
    const SH = 1000, isSh = (tar, idx) => tar === 'bisettimanale' && idx >= SH;
    const addD = (d, n) => new Date(S.parse(d) + n * 864e5).toISOString().slice(0, 10);
    // (v302) a cavallo anche con la settimana rimasta fuori dai bisettimanali (es. l'ultima di ottobre): seconda settimana del periodo + la settimana dopo
    const shOk = (v, i) => { const ps = S.periodsFor(st, v, 'bisettimanale'), a = ps[i]; if (!a) return false; if (ps[i + 1]) return true;
      return S.periodsFor(st, v, 'settimanale').some(w => w.from === a.to); };
    const perAt = (v, tar, idx) => { const ps = S.periodsFor(st, v, tar); if (!isSh(tar, idx)) return ps[idx] || null;
      const a = ps[idx - SH], b = ps[idx - SH + 1]; if (!a || !shOk(v, idx - SH)) return null;
      if (!b || b.from !== a.to) { const wk = S.periodsFor(st, v, 'settimanale').find(w => w.from === a.to);
        return { from: addD(a.to, -7), to: addD(a.to, 7), label: `${a.label || ''} 2ª sett. + ${wk ? wk.label : 'settimana dopo'} (a cavallo)`, cavallo: true }; }
      const ra = /^(.*?)\s*(\d+)ª\s*[–-]\s*(\d+)ª\s*sett\.?$/.exec(a.label || ''), rb = /^(.*?)\s*(\d+)ª\s*[–-]\s*(\d+)ª\s*sett\.?$/.exec(b.label || '');
      const label = ra && rb ? (ra[1] === rb[1] ? `${ra[1]} ${ra[3]}ª–${rb[2]}ª sett.` : `${ra[1]} ${ra[3]}ª sett. – ${rb[1]} ${rb[2]}ª sett.`) : null;
      return { from: addD(a.from, 7), to: addD(b.from, 7), label: label ? label + ' (a cavallo)' : `A cavallo tra ${a.label || ''} e ${b.label || ''}`, cavallo: true }; };
    const perOf = v => perAt(v, o.tariff, o.idx);
    /* più periodi alternativi nella stessa offerta: o.periodi = [{ tariff, idx, prezzi, srvVilla }] (tutti, con quello attivo o.pAtt);
       il periodo attivo sta anche in o.tariff / o.idx / o.prezzi / o.srvVilla; conP(i, fn) esegue fn con il periodo i al posto di quello attivo */
    const nP = () => Array.isArray(o.periodi) && o.periodi.length > 1 ? o.periodi.length : 1;
    const caricaP = q => { o.tariff = q.tariff; o.idx = q.idx; o.prezzi = q.prezzi || {}; o.srvVilla = q.srvVilla || {}; };
    const syncP = () => { if (nP() > 1) o.periodi[o.pAtt] = { tariff: o.tariff, idx: o.idx, prezzi: o.prezzi, srvVilla: o.srvVilla }; };
    if (Array.isArray(o.periodi) && o.periodi.length < 2) delete o.periodi;
    if (!(o.pAtt >= 0 && o.pAtt < nP())) o.pAtt = 0;
    if (nP() > 1) caricaP(o.periodi[o.pAtt]);
    const conP = (i, fn) => { if (nP() < 2 || i === o.pAtt) return fn(); syncP(); const cur = o.pAtt; caricaP(o.periodi[i]); o.pAtt = i;
      try { return fn(); } finally { syncP(); caricaP(o.periodi[cur]); o.pAtt = cur; } };
    const ogniP = fn => Array.from({ length: nP() }, (_, i) => conP(i, () => fn(i)));
    // listino della villa; se un servizio Predefinito a carico del cliente (già nelle spese servizi del listino) è tolto dall'offerta
    // o messo "a parte", il listino si rifà con la stessa formula (agenzia e arrotondamento) senza quel servizio
    const inListinoOff = (v, k) => S.predefSet(st, k, o.tariff) && S.quotaTarDi(st, k, o.tariff) === 'totale' && S.caricoDef(st, v, k, o.tariff) === 'parte';
    const prezzoListinoSrv = (v, k) => { const n = (S.TAR_SETT[o.tariff] || 1) * 7, pv = (v.prezziServizi || {})[k], d = (st.prezziServizi || {})[k] || {};
      const z = S.srvPrezzoV(st, k, typeof pv === 'number' ? pv : typeof d.vendita === 'number' ? d.vendita : null, n, { villa: v }); return typeof z === 'number' ? z : 0; };
    const srvToltiListino = v => srvList().filter(x => inListinoOff(v, x.key) && (!srvDi(x.key).on || !inclusoPer(v, x.key)));
    const listinoAt = (v, ix) => { const x = S.priceAt(v, o.tariff, ix, 'listino'); const p = v.pricing && v.pricing[o.tariff];
      if (typeof x !== 'number' || !p) return x; const tolti = srvToltiListino(v); if (!tolti.length) return x;
      const meno = tolti.reduce((t, y) => t + prezzoListinoSrv(v, y.key), 0); if (!meno) return x;
      const y = S.salePrice(S.acqAt(v, o.tariff, ix), Object.assign({}, S.parDi(p, o.tariff), { spese: Math.max(0, (Number(p.spese) || 0) - meno) }), p.rettifica ? p.rettifica[ix] : 0, p.fisso ? p.fisso[ix] : null);
      return typeof y === 'number' ? y : x; };
    const listinoOf = v => { if (!isSh(o.tariff, o.idx)) return listinoAt(v, o.idx);
      const i = o.idx - SH, a = listinoAt(v, i), b = listinoAt(v, i + 1); if (a === 'ND' || b === 'ND') return 'ND';
      const arr = Number(((v.pricing || {}).bisettimanale || {}).arrotonda) || 0, tondo = n => arr > 0 ? Math.ceil(n / arr) * arr : Math.round(n);
      if (typeof a === 'number' && typeof b === 'number') return tondo((a + b) / 2);
      // (v298) manca un bisettimanale: acquisto delle due settimane + formula del bisettimanale (spese servizi del periodo)
      const p = perOf(v), pb = (v.pricing || {}).bisettimanale; if (!p) return null;
      if (!pb) return null; const aq = S.acqSett(st, v, p.from, addD(p.from, 14), 'bisettimanale'); if (aq === 'ND') return 'ND'; if (typeof aq !== 'number') return null;
      const y = S.salePrice(aq, S.parDi(pb, 'bisettimanale'), 0, null); return typeof y === 'number' ? y : null; };
    const stato = v => {
      const p = perOf(v); if (!p) return 'nd';
      const pr = listinoOf(v); if (pr === 'ND') return 'nd';
      const busy = data().bookings.some(b => b.villaId === v.id && blocks(b.status) && b.from < p.to && b.to > p.from);
      return busy ? 'occupata' : 'libera';
    };
    const prezzoDi = v => { const k = o.prezzi[v.id]; if (k !== undefined && k !== '') { const n = S.parseMoney(k); return typeof n === 'number' ? n : null; } const x = listinoOf(v); return typeof x === 'number' ? x : null; };
    const euro = n => new Intl.NumberFormat(o.lingua === 'en' ? 'en-GB' : 'it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' }).format(n);
    const baseP = () => S.periodsFor(st, null, o.tariff);
    const periodoTxt = () => nP() > 1 ? ogniP(() => periodoTxt1()).filter(Boolean).join(o.lingua === 'en' ? ' or ' : ' oppure ') : periodoTxt1();
    const periodoTxt1 = () => {
      const sel = ville().filter(v => o.ville.includes(v.id)); const ps = sel.map(perOf).filter(Boolean);
      const same = ps.length && ps.every(p => p.from === ps[0].from && p.to === ps[0].to);
      const p = same ? ps[0] : perAt(null, o.tariff, o.idx); if (!p) return '';
      return same || o.tariff === 'settimanale' ? rangeTxt(p, o.lingua) : (p.label + ' ' + String(p.from).slice(0, 4));
    };
    // anteprima della mail, aggiornata a ogni modifica
    let tPrev = null;
    const schedPrev = () => { clearTimeout(tPrev); tPrev = setTimeout(async () => { const el = document.getElementById('off-anteprima'); if (!el) return;
      const og = document.getElementById('off-ogg'); if (og) og.innerHTML = `<b>Oggetto:</b> ${esc(oggettoMail())}${o.email ? ` · <b>A:</b> ${esc(o.email)}` : ''}`;
      if (!o.ville.length) { el.innerHTML = '<p class="note">Scegli almeno una villa per vedere l\'anteprima.</p>'; return; }
      try { el.innerHTML = await htmlMail(); } catch (err) { console.warn('anteprima', err); } }, 150); };
    const oggettoMail = () => (o.oggettoMod && String(o.oggetto || '').trim()) ? o.oggetto.trim() : L().oggetto(periodoTxt());
    const save = () => { syncP(); saveUI(); schedPrev(); };

    main.innerHTML = `<div class="page"><div class="wrap off-page">
      <div class="head"><div><h1>Offerte</h1><div class="sub">Scegli il periodo e le ville: prepari un documento Word o una mail per il cliente, con foto, informazioni e prezzo</div></div>
        <div class="seg off-tabs" id="off-tabs"><button type="button" data-tab="nuova" class="${!['storico', 'contatti'].includes(o.tab) ? 'on' : ''}">Nuova offerta</button><button type="button" data-tab="storico" class="${o.tab === 'storico' ? 'on' : ''}">Storico<span id="off-st-n"></span></button><button type="button" data-tab="contatti" class="${o.tab === 'contatti' ? 'on' : ''}">Contatti<span id="off-ct-n"></span></button></div>
        <button type="button" class="btn small" id="off-reset" title="Svuota l'offerta in corso: cliente, ville, prezzi e servizi tornano quelli di partenza (le Impostazioni non cambiano)">Ricomincia da zero</button></div>
      <div id="off-storico" ${o.tab === 'storico' ? '' : 'hidden'}></div>
      <div id="off-contatti" ${o.tab === 'contatti' ? '' : 'hidden'}></div>
      <div id="off-editor" ${['storico', 'contatti'].includes(o.tab) ? 'hidden' : ''}>
      <section class="card"><h2>2 · Periodo</h2>
        <div class="off-ptabs" id="off-ptabs"></div>
        <div class="seg off-tar" id="off-tar">${S.TARIFFE.map(t => `<button type="button" data-t="${t.key}" class="${o.tariff === t.key ? 'on' : ''}">${t.label}</button>`).join('')}</div>
        <div class="off-pernav"><button type="button" class="btn" id="off-prev" aria-label="Periodo precedente">‹</button><div class="off-persel" id="off-persel"></div><button type="button" class="btn" id="off-next" aria-label="Periodo successivo">›</button></div>
        <div class="off-cal" id="off-cal"></div>
        <p class="note">Le ville con giorno di cambio o periodi diversi mostrano le loro date esatte.</p>
      </section>
      <section class="card"><h2>3 · Ville <span class="off-count" id="off-count"></span></h2>
        <div class="off-tools"><label class="flag off-all" title="Seleziona o deseleziona tutte le ville dell'elenco"><input type="checkbox" id="off-all"><span><b>Tutte</b></span></label><input type="search" id="off-q" placeholder="Cerca villa o località" value="${esc(o.q)}">
          <label class="flag off-free"><input type="checkbox" id="off-free" ${o.soloLibere ? 'checked' : ''}><span><b>Solo ville libere</b></span></label>
          <button type="button" class="btn off-ftog" id="off-ftog" aria-expanded="${o.fOpen ? 'true' : 'false'}"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>Filtri<span class="off-fn" id="off-fn"></span></button></div>
        <div class="off-filters" id="off-filters" ${o.fOpen ? '' : 'hidden'}>
          <label class="field"><span>Location</span><select id="off-f-loc"><option value="">Tutte</option>${locations().map(l => `<option ${o.f.loc === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
          <label class="field"><span>Preferiti</span><select id="off-f-fav"><option value="">Tutte le ville</option>${favLists().map(l => `<option value="${esc(l.id)}" ${o.f.fav === l.id ? 'selected' : ''}>♥ ${esc(l.nome)} (${(l.ville || []).length})</option>`).join('')}</select></label>
          <label class="field"><span>Seafront – Seaview</span><select id="off-f-mare"><option value="">Tutte</option>${S.MARE.filter(m => m[2] > 0).map(([, t, n]) => `<option value="${n}" ${String(o.f.mare || '') === String(n) ? 'selected' : ''}>${esc(t)}${n < 3 ? ' o superiore' : ''}</option>`).join('')}</select></label>
          <label class="field f-num"><span>Ospiti min</span><input id="off-f-osp" inputmode="numeric" value="${esc(o.f.osp || '')}"></label>
          <label class="field f-num"><span>Camere min</span><input id="off-f-cam" inputmode="numeric" value="${esc(o.f.cam || '')}"></label>
          <label class="field f-num"><span>Prezzo da</span><input id="off-f-da" inputmode="numeric" placeholder="es. 25k" value="${esc(o.f.da || '')}"></label>
          <label class="field f-num"><span>Prezzo a</span><input id="off-f-a" inputmode="numeric" placeholder="es. 75k" value="${esc(o.f.a || '')}"></label>
          <label class="flag"><input type="checkbox" id="off-f-pisc" ${o.f.pisc ? 'checked' : ''}><span><b>Con piscina</b></span></label>
          <button type="button" class="btn ghost" id="off-f-reset">Azzera filtri</button>
        </div>
        <div id="off-list" class="off-list"></div>
      </section>
      <section class="card"><h2>4 · Servizi e prezzi</h2>
        <div class="field"><span>Servizi</span><div class="tbl-wrap"><table class="prices off-srv"><thead><tr><th>Servizio</th><th>Nell'offerta</th><th>Prezzo €</th></tr></thead><tbody id="off-srv"></tbody></table></div>
          <small class="note off-srv-note">Clic sulla casella: <b>✓</b> incluso nell'offerta → <b>✕</b> non incluso (scritto tra "Le tariffe non includono") → vuota = nascosto. <b>Da scheda villa</b>: come in Impostazioni (offerto di default, totale unico o a parte secondo il periodo) e nella scheda della villa (servizi compresi = omaggio del proprietario). <b>Omaggio Esmeralda</b> e <b>Omaggio proprietario</b>: compreso, non si somma. <b>A carico cliente</b>: si somma al prezzo. Con il cliente: <b>Totale unico</b> = compreso nel prezzo mostrato; <b>Voce separata</b> = riga a parte con il suo prezzo e il totale. Un servizio a parte senza prezzo non compare. Con il prezzo vuoto ogni villa usa il prezzo della sua scheda, o quello di Impostazioni; un prezzo scritto qui vale per tutte le ville di questa offerta (0 = senza prezzo).</small></div>
        <div class="field"><span>Le tariffe includono</span><div class="off-incl" id="off-incl"></div>
          <textarea id="off-incx" rows="2" placeholder="Altre voci solo per questa offerta (una per riga)">${esc(o.incExtra || '')}</textarea>
          <small class="note">L'elenco e le voci spuntate di norma si cambiano in Impostazioni → Servizi e inclusioni.</small></div>
        <div class="field"><span>Riepilogo prezzi per villa</span><div class="tbl-wrap"><table class="prices off-riep"><thead><tr><th>Villa</th><th title="Affitto di listino e servizi che di norma (Impostazioni) sono già compresi; barrati quelli tolti o messi a parte in questa offerta">Listino</th><th title="Servizi che di norma non sono compresi ma in questa offerta sono nel totale unico (omaggi non sommati)">Servizi inclusi</th><th title="Servizi mostrati al cliente come voce separata">Servizi voce separata</th><th>Totale</th></tr></thead><tbody id="off-riep"></tbody></table></div></div>
      </section>
      <section class="card"><h2>1 · Offerta</h2>
        <div class="row off-row">
          <label class="field"><span>Cliente</span><input id="off-cli" value="${esc(o.cliente)}" placeholder="es. Mr Smith"></label>
          <label class="field"><span>Email del cliente</span><input id="off-mail" type="text" inputmode="email" autocomplete="off" value="${esc(o.email)}" placeholder="facoltativa"></label>
          <label class="field"><span>Telefono (WhatsApp)</span><input id="off-tel" type="tel" inputmode="tel" autocomplete="off" value="${esc(o.tel || '')}" placeholder="es. +39 333 1234567"></label>
          <div class="field"><span>Lingua</span><div class="seg" id="off-lang"><button type="button" data-l="it" class="${o.lingua === 'it' ? 'on' : ''}">Italiano</button><button type="button" data-l="en" class="${o.lingua === 'en' ? 'on' : ''}">English</button></div></div>
          <label class="field"><span>Foto per villa (Word e PDF)</span><select id="off-nf">${[1, 3, 5, 8].map(n => `<option value="${n}" ${Number(o.nFoto) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        ${(() => { const ag = (st.agenzie || []).filter(a => a && a.id); const cur = ag.find(a => a.id === o.agenziaId);
          return `<div class="row off-row"><label class="field off-ag-f"><span>Agenzia</span><select id="off-ag"><option value="">Nessuna (cliente diretto)</option>${ag.map(a => `<option value="${esc(a.id)}" ${a.id === o.agenziaId ? 'selected' : ''}>${esc(a.nome)} · ${esc(String(Math.round((Number(a.perc) || 0) * 1000) / 10).replace('.', ','))}%</option>`).join('')}${o.agenziaId && !cur ? '<option value="' + esc(o.agenziaId) + '" selected>agenzia non più in elenco</option>' : ''}</select>${ag.length ? '' : '<small class="note">Nessuna agenzia in Impostazioni → Servizi e inclusioni → Agenzie</small>'}</label></div>`; })()}
        <label class="field off-ogg-f"><span>Oggetto della mail</span><input id="off-ogg-in"></label>
        <div class="off-prevbar"><span class="note" id="off-ogg" hidden></span><div class="off-prevact"><label class="off-st-pick"><span>Stile</span><select id="off-st-sel" aria-label="Stile della mail"></select></label><button type="button" class="btn off-ftog" id="off-pers-t" aria-expanded="${o.persOpen ? 'true' : 'false'}"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z M13 7l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>Personalizza</button></div></div>
        <div class="off-pers" id="off-pers" ${o.persOpen ? '' : 'hidden'}>
        <div class="field off-stile"><span>Stile della mail</span>
          <div class="off-st-row">
            <select id="off-st-font" aria-label="Carattere">${FONT.map(([v, t]) => `<option value="${esc(v)}">${t}</option>`).join('')}</select>
            <select id="off-st-size" aria-label="Dimensione">${[13, 14, 15, 16, 17].map(n => `<option value="${n}">${n} px</option>`).join('')}</select>
            <label class="off-col" title="Colore del testo"><input type="color" id="off-st-testo"> Testo</label>
            <label class="off-col" title="Colore di titoli, nomi delle ville e link"><input type="color" id="off-st-acc"> Accento</label>
            <select id="off-st-tit" aria-label="Titoli"><option value="sottolineato">Titoli sottolineati</option><option value="maiuscoletto">Titoli in maiuscoletto</option></select>
            <label class="off-col"><input type="checkbox" id="off-st-sep"> Linee tra le ville</label></div>
          <div class="off-st-row"><input id="off-st-nome" placeholder="Nome per salvare questo stile"><button type="button" class="btn small" id="off-st-new">Salva come nuovo</button><button type="button" class="btn small" id="off-st-upd">Aggiorna lo stile scelto</button><button type="button" class="btn small" id="off-st-def">Usa di norma</button><button type="button" class="btn small danger" id="off-st-del">Elimina</button></div>
        </div>
        <label class="field"><span>Testo iniziale</span><textarea id="off-intro" rows="3"></textarea></label>
        <label class="field"><span>Testo finale</span><textarea id="off-chiusa" rows="2"></textarea></label>
        <label class="field"><span>Firma</span><textarea id="off-firma" rows="2">${esc(o.firma || '')}</textarea></label>
        </div>
        <div class="off-prev" id="off-anteprima"><p class="note">Scegli almeno una villa per vedere l'anteprima.</p></div>
        <div class="off-nv"><span>Nelle ville scrivi</span><div class="seg" id="off-nv"><button type="button" data-nv="nome" class="${conCod() || ambo() ? '' : 'on'}">Nome della villa</button><button type="button" data-nv="codice" class="${conCod() ? 'on' : ''}">Codice</button><button type="button" data-nv="entrambi" class="${ambo() ? 'on' : ''}">Nome villa + codice</button></div><small class="note" id="off-nv-info"></small></div>
        <div class="off-allega">
        ${store.listBrochure ? `<label class="flag off-bro"><input type="checkbox" id="off-bro" ${o.brochure ? 'checked' : ''}><span><b>Allega brochure</b><small id="off-bro-info">Scarica i PDF delle ville scelte, nella lingua dell'offerta, da trascinare nella mail.</small></span></label>` : ''}
          <label class="flag off-wb${conCod() ? ' off-dis' : ''}"><input type="checkbox" id="off-wb" ${o.linkWB && !conCod() ? 'checked' : ''} ${conCod() ? 'disabled' : ''}><span><b>Link Web Brochure</b><small>Sotto il prezzo di ogni villa che ce l'ha.</small></span></label>
          <label class="flag off-wb${conCod() ? '' : ' off-dis'}"><input type="checkbox" id="off-wba" ${o.linkWBA && conCod() ? 'checked' : ''} ${conCod() ? '' : 'disabled'}><span><b>Link Web Brochure anonima</b><small>La versione senza logo, sotto il prezzo di ogni villa che ce l'ha.</small></span></label>
        </div>
        <div class="off-actions off-act-gr">
          <div class="off-act"><span>Email</span><div><button type="button" class="btn primary" id="off-copy">Copia per email</button><button type="button" class="btn" id="off-gmail">Apri Gmail</button></div></div>
          <div class="off-act"><span>WhatsApp</span><div><button type="button" class="btn off-wa" id="off-wa-txt">Messaggio</button><button type="button" class="btn off-wa" id="off-wa-pdf">PDF</button></div></div>
          <div class="off-act"><span>File</span><div><button type="button" class="btn" id="off-word">Scarica Word</button><button type="button" class="btn" id="off-pdf">Scarica PDF</button>${store.listBrochure ? '<button type="button" class="btn" id="off-bro-dl">Scarica brochure</button>' : ''}</div></div>
        </div>
        <p class="note">Nell'anteprima vedi la mail come arriverà al cliente. <b>Email</b>: premi <b>Copia per email</b>, poi <b>Apri Gmail</b> e incolla nel messaggio (Ctrl+V, o ⌘V sul Mac). <b>WhatsApp → Messaggio</b>: apre la chat del cliente con l'offerta già scritta in testo. <b>WhatsApp → PDF</b>: prepara l'offerta in PDF con le foto e la invia con due righe di accompagnamento (dal telefono si allegano da soli; dal computer si trascinano dalla cartella Download, come le brochure). Cliente, lingua, testi e voci incluse si cambiano con <b>Personalizza</b>.</p>
        <div id="off-msg"></div>
      </section>
      </div>
    </div></div>`;

    // impaginazione: da pc due colonne (sezioni 1–4 a sinistra, anteprima e invio a destra, fissa); da telefono schede 1–5
    (() => { const ed = $('#off-editor'); if (!ed) return; const secs = [...ed.querySelectorAll(':scope > section.card')]; if (secs.length < 4) return;
      const s4 = secs[3], prev = $('#off-anteprima'), left = document.createElement('div'), right = document.createElement('div');
      left.className = 'off-left'; right.className = 'off-right'; [s4, secs[0], secs[1], secs[2]].forEach(x => left.appendChild(x)); // Offerta (cliente) per prima
      const card = document.createElement('section'); card.className = 'card off-invio'; card.innerHTML = '<h2>5 · Anteprima e invio</h2>';
      ['.off-prevbar'].forEach(q => { const x = s4.querySelector(q); if (x) card.appendChild(x); }); if (prev) card.appendChild(prev);
      [...s4.querySelectorAll(':scope > .off-nv, :scope > .off-allega, :scope > .off-actions, :scope > .note, :scope > #off-msg')].forEach(x => card.appendChild(x));
      right.appendChild(card);
      const tabs = ['Cliente', 'Date', 'Ville', 'Servizi', 'Invio'], panes = [s4, secs[0], secs[1], secs[2], card];
      const tb = document.createElement('div'); tb.className = 'off-ph-tabs'; tb.innerHTML = tabs.map((t, i) => `<button type="button" data-phi="${i}">${i + 1} ${t}</button>`).join('');
      ed.appendChild(tb); ed.appendChild(left); ed.appendChild(right); panes.forEach(x => x.classList.add('off-pane'));
      const vai = (i, scroll) => { o.phTab = i; panes.forEach((x, j) => x.classList.toggle('on', i === j)); $$('button', tb).forEach((b, j) => b.classList.toggle('on', i === j));
        $$('.off-ph-nav', ed).forEach(n => n.remove()); const nv = document.createElement('div'); nv.className = 'off-ph-nav';
        nv.innerHTML = (i ? `<button type="button" class="btn" data-phi="${i - 1}">‹ Indietro</button>` : '<span></span>') + (i < 4 ? `<button type="button" class="btn primary" data-phi="${i + 1}">Avanti: ${tabs[i + 1]} ›</button>` : '');
        panes[i].appendChild(nv); if (scroll) { const pg = ed.closest('.page'); if (pg && window.matchMedia('(max-width: 700px)').matches) pg.scrollTop = Math.max(0, tb.offsetTop - 8); } };
      ed.addEventListener('click', e => { const b = e.target.closest('[data-phi]'); if (!b || !ed.contains(b)) return; vai(Number(b.dataset.phi), true); saveUI(); });
      vai(Math.min(4, Math.max(0, Number(o.phTab) || 0)), false);
      // passando da telefono a pc (o viceversa) la pagina si ridisegna con l'impaginazione giusta
      const mqTel = window.matchMedia('(max-width: 700px)'), tel = mqTel.matches;
      const cambioMq = () => { if (!ed.isConnected) { mqTel.removeEventListener('change', cambioMq); return; } mqTel.removeEventListener('change', cambioMq); window.dispatchEvent(new HashChangeEvent('hashchange')); };
      mqTel.addEventListener('change', cambioMq);
      // (v279) da pc e tablet: i riquadri 1–4 diventano bottoni affiancati in cima che aprono una finestra (chiusa con OK o cliccando fuori);
      // a sinistra resta fisso il riepilogo prezzi per villa (listino, servizi inclusi, voci separate, totale)
      if (!tel) {
        const riep = $('#off-riep') && $('#off-riep').closest('.field');
        const rc = document.createElement('section'); rc.className = 'card off-riepcard';
        rc.innerHTML = '<h2>Riepilogo prezzi per villa <small class="off-pop-sub">listino, servizi inclusi e voci separate</small></h2>';
        if (riep) { const sp = riep.querySelector(':scope > span'); if (sp) sp.remove(); rc.appendChild(riep); }
        const voci = [[s4, 'Cliente e offerta'], [secs[0], 'Periodo'], [secs[1], 'Ville'], [secs[2], 'Servizi e inclusioni']];
        const lng = { it: 'Italiano', en: 'English' };
        const sub = i => { try {
          if (i === 0) return [o.cliente || 'senza nome', lng[o.lingua] || ''].filter(Boolean).join(' · ');
          if (i === 1) { const t = (S.TARIFFE.find(x => x.key === o.tariff) || {}).label || ''; const el = $('#off-persel'); return nP() > 1 ? `${nP()} periodi alternativi` : [t, el ? [...el.children].map(c => c.textContent.trim()).filter(Boolean).join(' · ') : ''].filter(Boolean).join(' · '); }
          if (i === 2) return o.ville.length ? `${o.ville.length} ${o.ville.length === 1 ? 'scelta' : 'scelte'}` : 'nessuna villa scelta';
          const n = $$('#off-srv .off-tri.st-on').length; return n ? `${n} ${n === 1 ? 'servizio' : 'servizi'} nell'offerta` : 'servizi, prezzi e inclusioni';
        } catch (_) { return ''; } };
        const bar = document.createElement('div'); bar.className = 'off-popbar';
        const pops = voci.map(([sec, tit], i) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'off-popbtn'; b.dataset.pop = i;
          b.innerHTML = `<span class="off-popt"><b>${esc(tit)}</b><small></small></span><span class="off-popar" aria-hidden="true">▾</span>`; bar.appendChild(b);
          const d = document.createElement('dialog'); d.className = 'off-pop'; const h = sec.querySelector(':scope > h2');
          const hd = document.createElement('div'); hd.className = 'off-pop-h'; hd.innerHTML = `<h2>${h ? h.innerHTML.replace(/^\s*\d+\s*·\s*/, '') : esc(tit)}</h2><button type="button" class="btn primary" data-popok>OK</button>`; if (h) h.remove();
          const bd = document.createElement('div'); bd.className = 'off-pop-b'; bd.appendChild(sec); d.appendChild(hd); d.appendChild(bd); left.appendChild(d);
          d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-popok]')) d.close(); });
          d.addEventListener('close', () => { aggSub(); o.popAperto = null; saveUI(); });
          b.onclick = () => { aggSub(); d.showModal(); o.popAperto = i; };
          return d; });
        const aggSub = () => $$('.off-popbtn', bar).forEach((b, i) => { const t = b.querySelector('small'); if (t) t.textContent = sub(i); });
        left.prepend(rc); left.prepend(bar); requestAnimationFrame(aggSub);
        // aggiorna i riassunti mentre si lavora nelle finestre
        let tAgg; left.addEventListener('input', () => { clearTimeout(tAgg); tAgg = setTimeout(aggSub, 250); }); left.addEventListener('click', () => { clearTimeout(tAgg); tAgg = setTimeout(aggSub, 250); });
        { const dI = document.createElement('dialog'); dI.className = 'off-pop'; const hI = document.createElement('div'); hI.className = 'off-pop-h'; hI.innerHTML = '<h2>Invio e allegati</h2><button type="button" class="btn primary" data-popok>OK</button>';
          const bI = document.createElement('div'); bI.className = 'off-pop-b';
          // (v284) stile della mail e Personalizza (stile, testi, firma) nella finestra di invio
          [card.querySelector(':scope > .off-prevbar'), $('#off-pers')].forEach(x => { if (x) bI.appendChild(x); });
          [...card.querySelectorAll(':scope > .off-nv, :scope > .off-allega, :scope > .off-actions, :scope > #off-msg, :scope > .note')].forEach(x => bI.appendChild(x));
          dI.appendChild(hI); dI.appendChild(bI); right.appendChild(dI);
          const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'off-popbtn off-invbtn';
          const subI = () => { const nv = o.nomeV === 'codice' ? 'Codice' : o.nomeV === 'entrambi' ? 'Nome villa + codice' : 'Nome della villa'; const al = [o.brochure ? 'brochure' : '', o.linkWB || o.linkWBA ? 'web brochure' : ''].filter(Boolean).join(', '); return `${nv}${al ? ' · ' + al : ''} · email, WhatsApp, Word, PDF`; };
          bt.innerHTML = '<span class="off-popt"><b>Invio e allegati</b><small></small></span><span class="off-popar" aria-hidden="true">▾</span>';
          const aggI = () => { bt.querySelector('small').textContent = subI(); }; aggI();
          bt.onclick = () => { aggI(); dI.showModal(); };
          dI.addEventListener('click', e => { if (e.target === dI || e.target.closest('[data-popok]')) dI.close(); }); dI.addEventListener('close', aggI);
          right.insertBefore(bt, card); } // fuori dal riquadro, sopra l'anteprima, in fila con gli altri bottoni
        ed.classList.add('off-popmode'); const h5 = card.querySelector(':scope > h2'); if (h5) h5.textContent = 'Anteprima'; // niente numeri sui riquadri
      }
      // freccia in alto a destra di ogni riquadro di sinistra per compattarlo (resta solo il titolo); scelta in o.compatti
      const cmp = () => (Array.isArray(o.compatti) ? o.compatti : []);
      if (!tel) secs.length = 0; // con le finestre la freccia per compattare non serve
      secs.forEach((x, i) => { x.classList.add('off-cmpable'); x.classList.toggle('off-cmp', cmp().includes(i));
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'off-cmp-btn'; bt.dataset.cmp = i;
        const tit = () => { bt.title = x.classList.contains('off-cmp') ? 'Espandi' : 'Compatta'; bt.setAttribute('aria-expanded', String(!x.classList.contains('off-cmp'))); }; tit();
        bt.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 10l4.5-4.5 4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        bt.onclick = () => { const on = x.classList.toggle('off-cmp'); o.compatti = on ? cmp().concat([i]) : cmp().filter(z => z !== i); tit(); saveUI(); };
        x.prepend(bt); });
      // da pc il riquadro di destra finisce sempre dentro lo schermo, anche con la pagina tutta in alto
      const pg = ed.closest('.page') || window, mq = window.matchMedia('(min-width: 1360px)');
      const fit = () => { if (!right.isConnected) { pg.removeEventListener('scroll', fit); window.removeEventListener('resize', fit); return; }
        if (!mq.matches) { right.style.height = ''; right.style.top = ''; left.style.height = ''; return; }
        if (ed.classList.contains('off-popmode')) { // (v284) pagina ferma: scorrono solo i due riquadri
          [left, right].forEach(c => { c.style.top = ''; const t = c.getBoundingClientRect().top; c.style.height = Math.max(320, Math.round(window.innerHeight - Math.max(t, 0) - 20)) + 'px'; }); return; } const hd = ed.parentElement && ed.parentElement.querySelector(':scope > .head'); right.style.top = (hd ? Math.max(0, hd.offsetHeight - 8) : 0) + 'px'; const t = right.getBoundingClientRect().top; right.style.height = Math.max(320, Math.round(window.innerHeight - Math.max(t, 0) - 20)) + 'px'; };
      pg.addEventListener('scroll', fit, { passive: true }); window.addEventListener('resize', fit); requestAnimationFrame(fit); })();

    // periodi della tariffa (date del giorno di cambio predefinito)
    const iso = t => new Date(t).toISOString().slice(0, 10);
    const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
    const pLab = q => { const p = perAt(null, q.tariff, q.idx), t = (S.TARIFFE.find(x => x.key === q.tariff) || {}).label || ''; return p ? `${t} · ${S.dm(p.from)} → ${S.dm(p.to)}` : t; };
    const drawTabs = () => { const el = $('#off-ptabs'); if (!el) return; syncP();
      el.innerHTML = nP() < 2 ? `<button type="button" class="btn small" data-padd title="Proponi la stessa offerta anche per un altro periodo: il cliente ne sceglie uno">+ Aggiungi un periodo alternativo</button>`
        : `<div class="seg off-pseg">${o.periodi.map((q, i) => `<button type="button" data-psel="${i}" class="${i === o.pAtt ? 'on' : ''}"><b>Periodo ${i + 1}</b><small>${esc(pLab(q))}</small><span class="off-pdel" data-pdel="${i}" title="Togli questo periodo" role="button" aria-label="Togli il periodo ${i + 1}">✕</span></button>`).join('')}</div><button type="button" class="btn small" data-padd>+ Periodo</button><small class="note">Periodi alternativi: il cliente ne sceglie uno. Si modifica quello evidenziato.</small>`; };
    const ridisegnaTutto = () => { $$('#off-tar button').forEach(x => x.classList.toggle('on', x.dataset.t === o.tariff)); drawPer(); drawList(); drawSrv(); drawRiep(); drawTexts(); save(); };
    const drawPer = () => {
      drawTabs();
      const ps = baseP(), sh = o.tariff === 'bisettimanale'; if (isSh(o.tariff, o.idx) ? !shOk(null, o.idx - SH) : o.idx >= ps.length) o.idx = 0;
      const p = perAt(null, o.tariff, o.idx);
      $('#off-persel').innerHTML = p ? `<b>${esc(o.tariff === 'settimanale' ? 'Settimana ' + (o.idx + 1) : p.label)}</b><span>${esc(S.dm(p.from) + ' → ' + S.dm(p.to))}</span>` : '<span class="note">Nessun periodo</span>';
      $('#off-prev').disabled = posOf(o.idx) <= 0; $('#off-next').disabled = posOf(o.idx) >= maxPos();
      if (!ps.length) { $('#off-cal').innerHTML = ''; return; }
      const idxB = d => { for (let i = 0; i < ps.length; i++) if (ps[i].from <= d && d < ps[i].to) return i; return -1; };
      // bisettimanale: clic sulla seconda settimana di un periodo = periodo a cavallo con la prima settimana del successivo
      const idxOf = d => { const i = idxB(d);
        // settimana fuori dai bisettimanali: a cavallo con il periodo che finisce subito prima
        if (sh && i < 0) { const j = ps.findIndex(x => x.to <= d && d < addD(x.to, 7)); return j >= 0 && shOk(null, j) ? SH + j : -1; }
        if (!sh || i < 0 || d < addD(ps[i].to, -7) || !shOk(null, i)) return i; return SH + i; };
      const inSel = d => p && p.from <= d && d < p.to;
      const first = new Date(ps[0].from + 'T00:00:00Z'), last = new Date(ps[ps.length - 1].to + 'T00:00:00Z');
      let html = '';
      for (let y = first.getUTCFullYear(), m = first.getUTCMonth(); y < last.getUTCFullYear() || (y === last.getUTCFullYear() && m <= last.getUTCMonth()); m === 11 ? (y++, m = 0) : m++) {
        const start = Date.UTC(y, m, 1), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), lead = (new Date(start).getUTCDay() + 6) % 7;
        let cells = '<i></i>'.repeat(lead);
        for (let k = 0; k < n; k++) {
          const d = iso(start + k * 864e5), i = idxOf(d), ib = idxB(d), sel = inSel(d), out = p && d === p.to;
          const cls = ['d', ib < 0 ? 'off' : 'p' + (ib % 2), sel ? 'sel' : '', sel && d === p.from ? 'first' : '', out ? 'out' : ''].filter(Boolean).join(' ');
          cells += i < 0 && !out ? `<span class="${cls}">${k + 1}</span>` : `<button type="button" class="${cls}" data-i="${i < 0 ? o.idx : i}" title="${esc(i < 0 ? '' : (perAt(null, o.tariff, i) || {}).label || '')}">${k + 1}</button>`;
        }
        html += `<div class="off-month"><div class="off-mname">${MESI[m]} ${y}</div><div class="off-wd">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => `<i>${x}</i>`).join('')}</div><div class="off-days">${cells}</div></div>`;
      }
      $('#off-cal').innerHTML = html;
    };
    const posOf = ix => o.tariff === 'bisettimanale' ? (ix >= SH ? 2 * (ix - SH) + 1 : 2 * ix) : ix;
    const daPos = k => o.tariff === 'bisettimanale' ? (k % 2 ? SH + (k - 1) / 2 : k / 2) : k;
    const maxPos = () => { const n = baseP().length; return o.tariff === 'bisettimanale' ? 2 * (n - 1) + (shOk(null, n - 1) ? 1 : 0) : n - 1; };
    const setIdx = i => { const ps = baseP(); if (!(isSh(o.tariff, i) ? i - SH >= 0 && shOk(null, i - SH) : i >= 0 && i < ps.length) || i === o.idx) return; o.idx = i; o.prezzi = {}; o.srvVilla = {}; drawPer(); drawList(); drawTexts(); save(); };
    let visibili = [];
    const drawList = () => {
      const q = (o.q || '').trim().toLowerCase();
      const f = o.f, nr = x => { const m = /\d+/.exec(String(x || '')); return m ? Number(m[0]) : 0; };
      const fav = f.fav ? (favLists().find(l => l.id === f.fav) || {}).ville || [] : null;
      const da = f.da ? S.parseMoney(f.da) : null, a = f.a ? S.parseMoney(f.a) : null;
      const nF = ['loc', 'mare', 'fav', 'osp', 'cam', 'da', 'a', 'pisc'].filter(k => f[k]).length; $('#off-fn').textContent = nF ? ' · ' + nF : ''; $('#off-ftog').classList.toggle('on', !!nF);
      const list = ville().filter(v => !q || `${v.name} ${v.location || ''}`.toLowerCase().includes(q))
        .filter(v => (!f.loc || normLoc(v.location) === f.loc) && (!f.mare || (S.mareLivello(v.seafront) || 0) >= Number(f.mare)) && (!fav || fav.includes(v.id)) && (!f.osp || nr(v.guests) >= Number(f.osp)) && (!f.cam || nr(v.guestBedrooms || v.totalBedrooms) >= Number(f.cam))
          && (!f.pisc || String(v.pool || '').trim() && !/^(no|n\/?a|-)$/i.test(String(v.pool).trim())))
        .filter(v => { if (typeof da !== 'number' && typeof a !== 'number') return true; const pr = listinoOf(v); return typeof pr === 'number' && (typeof da !== 'number' || pr >= da) && (typeof a !== 'number' || pr <= a); }).map(v => ({ v, s: stato(v), p: perOf(v), pr: listinoOf(v) }))
        .filter(x => !o.soloLibere || x.s === 'libera' || o.ville.includes(x.v.id));
      visibili = list.map(x => x.v.id);
      const nSel = visibili.filter(id => o.ville.includes(id)).length, all = $('#off-all');
      all.checked = !!visibili.length && nSel === visibili.length; all.indeterminate = nSel > 0 && nSel < visibili.length; all.disabled = !visibili.length;
      $('#off-list').innerHTML = list.length ? list.map(({ v, s, p, pr }) => {
        const on = o.ville.includes(v.id);
        return `<div class="off-item${on ? ' on' : ''}${s !== 'libera' ? ' busy' : ''}" data-v="${esc(v.id)}">
          <label class="off-pick"><input type="checkbox" data-pick="${esc(v.id)}" ${on ? 'checked' : ''} ${s === 'nd' && (nP() < 2 || ogniP(() => stato(v)).every(z => z === 'nd')) ? 'disabled' : ''}>
            <span><b>${esc(v.name)}</b><small>${esc(v.location || '')}${p ? ' · ' + S.dm(p.from) + ' → ' + S.dm(p.to) : ''}</small>${nP() > 1 ? `<small class="off-pst">${ogniP(i => { const s2 = stato(v); return `<em class="st-${s2}">P${i + 1} ${s2 === 'libera' ? 'libera' : s2 === 'occupata' ? 'occupata' : 'ND'}</em>`; }).join(' ')}</small>` : ''}</span></label>
          <span class="off-st st-${s}">${s === 'libera' ? 'Libera' : s === 'occupata' ? 'Occupata' : 'ND'}</span>
          <span class="off-list-pr">${typeof pr === 'number' ? S.money(pr) : pr === 'ND' ? 'ND' : 'Senza listino'}</span>
          ${on ? `<label class="off-price"><span>Prezzo in offerta €</span><input data-price="${esc(v.id)}" inputmode="numeric" value="${esc(o.prezzi[v.id] !== undefined ? o.prezzi[v.id] : typeof pr === 'number' ? String(pr) : '')}" placeholder="su richiesta"></label>
            <label class="off-price off-nota"><span>Nota</span><input data-nota="${esc(v.id)}" value="${esc(o.note[v.id] || '')}" placeholder="es. In trattativa di vendita"></label>` : ''}
        </div>`; }).join('') : '<p class="note">Nessuna villa per questi filtri.</p>';
      $('#off-count').textContent = o.ville.length ? `· ${o.ville.length} ${o.ville.length === 1 ? 'scelta' : 'scelte'}` : '';
      updBro();
    };
    // voci "Le tariffe includono": di norma quelle spuntate in Impostazioni; in questa offerta si spuntano e tolgono a mano
    // di norma: quelle spuntate in Impostazioni e quelle collegate a un servizio già nell'offerta (anche spuntato da solo, es. compreso nella scheda villa)
    const incSel = () => Array.isArray(o.incSel) ? o.incSel : S.inclusioniDi(st).filter(x => x.on !== false || (x.servizio && srvDi(x.servizio).on)).map(x => x.id);
    // voci collegate a un servizio: attive solo se quel servizio è spuntato come incluso
    const incAttiva = x => { if (!x.servizio) return true; const vv = scelte(); return vv.length ? vv.some(v => haServ(v, x.servizio)) : srvDi(x.servizio).on; };
    const incTesti = () => { const sel = incSel(); return S.inclusioniDi(st).filter(x => String(x.it || x.en || '').trim() && sel.includes(x.id) && (x.servizio ? inclTutte().includes(x.servizio) : true)).map(x => { const t = (o.lingua === 'en' ? x.en : x.it) || x.it || x.en; const v0 = scelte()[0]; if (x.servizio) { const hh = (scelte().length ? scelte() : [v0]).map(v => oreCli(x.servizio, v)); if (hh[0] && hh.every(z => z === hh[0])) return `${t} (${hh[0]})`; } return x.servizio && S.isOre(st, x.servizio) && figOff(x.servizio, v0).length > 1 ? S.nomeFigure(figOff(x.servizio, v0), o.lingua) + ': ' + t : t; }).concat(srvInclusi())
      .concat(String(o.incExtra || '').split('\n').map(t => t.trim()).filter(Boolean)).filter(t => String(t || '').trim()); };
    // come esce il servizio in ogni villa scelta (con Da scheda villa): già nel listino, omaggio, sommato nel totale unico o voce separata
    const chiInclude = k => { const vv = scelte(); if (!vv.length) return 'Secondo la scheda di ogni villa';
      const LBL = { listino: 'già compreso nel listino', omaggio: 'omaggio, non sommato', totale: 'sommato nel totale unico', separata: 'voce separata' };
      const cls = v => inclusoPer(v, k) ? (S.caricoDef(st, v, k, o.tariff) === 'parte' && !parteCoperta(v, k) ? 'listino' : 'omaggio') : (quotaOff(k) === 'separato' ? 'separata' : 'totale');
      const n = {}; vv.forEach(v => { const c = cls(v); n[c] = (n[c] || 0) + 1; }); const ks = Object.keys(n);
      if (ks.length === 1) return (vv.length === 1 ? 'Nella villa scelta: ' : 'In tutte le ville scelte: ') + LBL[ks[0]];
      return ks.map(c => LBL[c] + ' in ' + n[c] + ' ' + (n[c] === 1 ? 'villa' : 'ville')).join(' · '); };
    // default tra le ville scelte: il carico più frequente (a parità quello di Impostazioni); eccezioni = le scelte con un carico diverso
    const carScelte = k => { const gen = S.caricoSet(st, k, o.tariff), vv = scelte(); if (!vv.length) return { def: gen, ecc: [] };
      const n = {}; vv.forEach(v => { const c = S.caricoDef(st, v, k, o.tariff); n[c] = (n[c] || 0) + 1; });
      const def = Object.keys(n).sort((a, b) => (n[b] - n[a]) || ((b === gen) - (a === gen)))[0];
      return { def, ecc: vv.filter(v => S.caricoDef(st, v, k, o.tariff) !== def) }; };
    const drawSrv = () => {
      // in alto i servizi predefiniti (compresi nel prezzo: Esmeralda o proprietario), sotto gli extra (a parte); l'ordine non cambia con la spunta
      const lst = srvList(), pre = lst.filter(x => srvDefOn(x.key)), ext = lst.filter(x => !srvDefOn(x.key));
      const tit = t => `<tr class="off-srv-grp"><td colspan="3">${t}</td></tr>`;
      $('#off-srv').innerHTML = (pre.length ? tit('Servizi predefiniti') : '') + pre.concat(ext).map((x, i) => { const d = srvDi(x.key), cv = carScelte(x.key), cDef = cv.def, qDef = S.quotaTarDi(st, x.key, o.tariff), nEcc = cv.ecc.length; return (i === pre.length && ext.length ? tit('Servizi extra') : '') + `<tr data-ok="${esc(x.key)}" class="${d.on ? 'on' : d.escl ? 'escl' : 'off'}">
        <td><span class="off-inc"><button type="button" class="off-tri ${d.on ? 'st-on' : d.escl ? 'st-escl' : 'st-off'}" data-son title="${d.on ? 'Incluso nell\'offerta' : d.escl ? 'Non incluso (scritto tra le voci non incluse)' : 'Nascosto'} · clic: ${d.on ? (x.voce ? 'nascosto' : 'non incluso') : d.escl ? 'nascosto' : 'incluso'}" aria-label="${esc(x.label)}">${d.on ? '✓' : d.escl ? '✕' : ''}</button><span>${esc(x.label)}${x.voce ? ' <small class="note" title="Voce delle note spese: entra nel prezzo, ma non è scritta nella mail">· voce</small>' : ''}</span></span></td>${!d.on ? `<td colspan="2">${d.escl ? `<span class="off-nincl">Not included</span>${srvVilleScheda(x.key) ? `<label class="flag off-nforza" title="Scrive il servizio tra i non inclusi anche nelle ville che lo comprendono dalla scheda villa"><input type="checkbox" data-sforza="${esc(x.key)}" ${d.esclForza ? 'checked' : ''}><span>anche nelle ville che lo comprendono (${srvVilleScheda(x.key)})</span></label>` : ''}` : ''}</td></tr>` : `
        <td><div class="off-srv-sel">${(() => { const CH = [['pred', 'Da scheda villa'], ['esmeralda', 'Omaggio Esmeralda'], ['parte', 'A carico cliente'], ['proprietario', 'Omaggio proprietario']], QU = [['', 'Predefinito'], ['totale', 'Totale unico'], ['separato', 'Voce separata']];
            // (v290) "Chi paga" e "Al cliente" come menu a tendina sulla riga del servizio; il valore di norma ha "· di norma"
            const dn = (m, t) => m === 'pred' && cDef ? `${t} (${S.CARICO_BREVE[cDef] || cDef})` : t;
            return `<label class="off-ssel"><span>Chi paga</span><select data-smsel aria-label="Chi paga ${esc(x.label)}">${CH.map(([m, t]) => `<option value="${m}" ${d.modo === m ? 'selected' : ''}>${esc(dn(m, t))}${d.modo === 'pred' && m === cDef ? ' · di norma' : ''}</option>`).join('')}</select></label>`
              + (d.modo === 'parte' || d.modo === 'pred' ? `<label class="off-ssel"><span>Al cliente</span><select data-sqsel aria-label="Al cliente ${esc(x.label)}">${QU.map(([q, t]) => `<option value="${q}" ${(d.quota || '') === q ? 'selected' : ''}>${esc(q === '' && qDef ? `Predefinito (${qDef === 'separato' ? 'voce separata' : 'totale unico'})` : t)}</option>`).join('')}</select></label>` : '')
              + `<label class="off-ssel"><span>Prezzo</span><select data-sfsel aria-label="Prezzo di ${esc(x.label)}">${[['', 'Da scheda villa'], ['imp', 'Predefinito'], ['forz', 'Forzato']].map(([f, t]) => `<option value="${f}" ${fonteDi(o.srv[x.key] || {}) === f ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`
              + extraInline(x, d); })()}</div>${d.on && d.modo === 'pred' ? `<small class="note off-srv-who">${esc(chiInclude(x.key))}${nEcc ? ` · <span class="off-ecc" title="${esc(cv.ecc.map(v => v.name + ': ' + S.CARICO_BREVE[S.caricoDef(st, v, x.key, o.tariff)]).join(', '))}">${nEcc} ${nEcc === 1 ? 'villa' : 'ville'} eccezione: ${esc(cv.ecc.map(v => v.name).join(', '))}</span>` : ''}</small>` : ''}</td>
        <td>${fonteDi(o.srv[x.key] || {}) === 'forz' ? `<input data-sprz inputmode="numeric" value="${esc(d.prezzo)}" placeholder="prezzo forzato" title="${d.modo === 'esmeralda' || d.modo === 'proprietario' ? 'Omaggio: il valore mostrato (non sommato al totale). ' : ''}Prezzo forzato: uguale per tutte le ville; 0 = senza prezzo; vuoto = come Da scheda villa" aria-label="Prezzo forzato di ${esc(x.label)}">` : ''}</td></tr>`}` + extraRow(x, d); }).join('');
    };
    // sotto il servizio spuntato: ospiti occupanti (se il prezzo li usa), giorni (servizi al giorno) o settimane (a settimana) e il personale a ore
    // (v290) senza personale: ospiti e giorni/settimane/ore sulla riga del servizio, accanto ai menu
    const extraInline = (x, d) => { if (!d.on || S.isOre(st, x.key)) return ''; const t = extraParti(x); return t ? `<span class="off-sinl">${t}</span>` : ''; };
    const extraParti = x => { const k = x.key, u = S.srvUnita(st, k), osp = usaOspiti(k); if (!osp && !u.giornaliero && !u.settimanale && !u.orario) return '';
      const v0 = scelte()[0], pe = v0 ? perOf(v0) : null, notti = pe && pe.from && pe.to ? S.diffDays(pe.from, pe.to) : null;
      return (osp ? ospIn(k) : '') + tempoDi(k, u, pe, notti); };
    // (v294) giorni di norma = giorni a settimana di Impostazioni × notti ÷ 7 (per eccesso); il personale ha i giorni per figura
    const ggTempo = (k, u, pe, notti) => { const tot = notti != null ? S.srvGiorniK(st, k, notti) : null, n0 = giorniOre(k, pe), dn = notti != null && !S.isOre(st, k) ? S.giorniDa(S.ggSettDi(st, k), notti, S.soloNotti(st, k)) : tot;
          return `<span class="off-gg" data-ogg="${esc(k)}"><span class="off-ggn"><input data-ogn="${esc(k)}" inputmode="numeric" value="${esc(String(n0 != null ? n0 : dn != null ? dn : ''))}" title="Giorni con il servizio (notti + 1): si calcola dai giorni scelti, oppure scrivilo tu">gg / ${tot != null ? tot : '—'}gg</span><button type="button" class="btn small" data-gwe>Solo weekend</button><button type="button" class="btn small" data-gall>Tutti</button></span>`; };
    const tempoDi = (k, u, pe, notti) => u.giornaliero ? ggTempo(k, u, pe, notti)
        : u.settimanale ? (() => { const tot = notti != null ? Math.round(notti / 7 * 100) / 100 : null, s0 = settOre(k), f = z => String(z).replace('.', ',');
          return `<span class="off-ggn"><input data-osw="${esc(k)}" inputmode="decimal" value="${esc(s0 != null ? f(s0) : tot != null ? f(tot) : '')}" title="Settimane con il servizio: vuoto = tutto il soggiorno">sett. / ${tot != null ? f(tot) : '—'} sett.</span>`; })()
        : u.orario ? (() => { const h0 = oreH(k), hd = ((st.prezziServizi || {})[k] || {}).ore; return `<span class="off-ggn"><input data-ooh="${esc(k)}" inputmode="decimal" value="${esc(h0 != null ? String(h0).replace('.', ',') : '')}" placeholder="${esc(String(hd || 1).replace('.', ','))}" title="Ore del servizio in questa offerta: vuoto = ore di norma">${S.ggSettSet(st, k) != null ? 'h al giorno' : 'h'}</span>${S.ggSettSet(st, k) != null ? ggTempo(k, u, pe, notti) : ''}`; })() : '';
    const extraRow = (x, d) => { if (!d.on) return ''; const k = x.key, u = S.srvUnita(st, k), pers = S.isOre(st, k), osp = usaOspiti(k);
      if (!pers) return '';
      const v0 = scelte()[0], pe = v0 ? perOf(v0) : null, notti = pe && pe.from && pe.to ? S.diffDays(pe.from, pe.to) : null;
      const tempo = tempoDi(k, u, pe, notti);
      const nota = pers ? `Personale di questa offerta (vuoto = Impostazioni; entra secondo ${S.perCamere(st, k) ? 'le camere della villa' : 'gli ospiti'})` : osp ? 'Il prezzo cambia con gli ospiti' : u.giornaliero ? 'Servizio al giorno' : u.orario ? 'Servizio a ore: prezzo all\'ora × ore' : 'Servizio a settimana';
      const hl = u.giornaliero ? 'h/giorno' : u.settimanale ? 'h/sett.' : 'h in tutto', cosa = S.perCamere(st, k) ? 'camere' : 'ospiti';
      const ov = o.srvOre[k] || {}, f2 = v => typeof v === 'number' ? String(v).replace('.', ',') : '';
      // (v290) personale in un riquadro che si apre con un clic; chiuso mostra figure attive, giorni e ospiti
      const attive = S.figureDi(st, k).filter(f => { const z = ov[f.id] || {}; if (z.on === true || z.on === false) return z.on; return (scelte().length ? scelte() : [null]).some(v => S.oreCalc(st, k, 7, { villa: v, prezziImp: (o.srv[k] || {}).fonte === 'imp', ospiti: ospK(k), over: Object.assign({}, ov, { [f.id]: Object.assign({}, z, { on: undefined }) }) }).righe.some(r => r.id === f.id)); });
      const ggTxt = u.giornaliero ? (() => { const n0 = giorniOre(k, pe), tot = notti != null ? S.srvGiorniK(st, k, notti) : null; const n = n0 != null ? n0 : tot; return n != null ? `${n} gg` : ''; })() : u.settimanale ? (() => { const s0 = settOre(k), tot = notti != null ? Math.round(notti / 7 * 100) / 100 : null, n = s0 != null ? s0 : tot; return n != null ? `${String(n).replace('.', ',')} sett.` : ''; })() : '';
      const riass = [attive.length ? attive.map(f => f.it).join(' + ') : 'nessuna figura', ggTxt, osp && ospK(k) ? ospK(k) + ' ospiti' : ''].filter(Boolean).join(' · ');
      const aperto = !!(o.srvAperti || {})[k];
      return `<tr class="off-ore-r"><td colspan="3"><details class="off-ore-d" data-okd="${esc(k)}" ${aperto ? 'open' : ''}><summary>Personale: <b>${esc(riass)}</b></summary><div class="off-ore"><div class="off-ore-h"><span class="note">${nota}</span>${osp ? ospIn(k) : ''}${tempo}</div>
        ${pers ? S.figureDi(st, k).map(f => { const z = ov[f.id] || {};
        // casella: attiva secondo ospiti/camere (in almeno una delle ville scelte), oppure forzata a mano (z.on); ↺ torna automatica
        const autoOn = (scelte().length ? scelte() : [null]).some(v => S.oreCalc(st, k, 7, { villa: v, prezziImp: (o.srv[k] || {}).fonte === 'imp', ospiti: ospK(k), over: Object.assign({}, ov, { [f.id]: Object.assign({}, z, { on: undefined }) }) }).righe.some(r => r.id === f.id));
        const forz = z.on === true || z.on === false, attiva = forz ? z.on : autoOn;
        return `<div class="off-ore-f${attiva ? '' : ' off-fig-no'}"><label class="off-fig-on" title="${forz ? 'Forzata a mano' : 'Automatica: secondo ' + cosa}"><input type="checkbox" data-ofon="${esc(k)}|${esc(f.id)}" ${attiva ? 'checked' : ''}><b>${esc(f.it)}</b>${forz ? `<button type="button" class="off-fig-auto" data-ofauto="${esc(k)}|${esc(f.id)}" title="Torna automatica (secondo ${cosa})">↺</button>` : ''}</label><small class="note">${f.da > 1 ? 'da ' + f.da + ' ' + cosa : 'sempre'}</small><span><input data-ofv="${esc(k)}|${esc(f.id)}" inputmode="decimal" value="${esc(z.vendita != null ? String(z.vendita) : '')}" placeholder="${esc(f2(f.vendita))}"> ${S.isGiorn(st, k) ? S.lblPrezzo(st, k) : '€/h'}</span>${S.isGiorn(st, k) ? '' : `<span><input data-ofo="${esc(k)}|${esc(f.id)}" inputmode="decimal" value="${esc(z.ore != null ? String(z.ore) : '')}" placeholder="${esc(f2(f.ore))}"> ${hl}</span>`}${u.giornaliero ? `<span><input data-ofgg="${esc(k)}|${esc(f.id)}" inputmode="numeric" value="${esc(z.gg != null ? String(z.gg) : '')}" placeholder="${S.ggOk(f.gg) != null ? f.gg : 7}" title="Giorni a settimana di questa figura (vuoto = di norma)"> gg/sett.</span>` : ''}</div>`; }).join('') : ''}</div></details></td></tr>`; };
    // riepilogo interno: valore pieno del servizio e parte compresa dalla scheda villa (proprietario), da mostrare in negativo
    const pienoSrv = (v, k) => { const x = srvDi(k).prezzo; if (x !== '') return S.parseMoney(x); return prezzoSrvBase(v, k, true); };
    const quotaVilla = (v, k) => { if (!v || !(v.serviziInclusi || []).includes(k) || srvDi(k).modo !== 'pred') return 0; const pn = pienoSrv(v, k); if (typeof pn !== 'number' || pn <= 0) return 0;
      if (!S.inclParte(v, k)) return pn; const pr = prezzoSrv(v, k); return Math.max(0, pn - (typeof pr === 'number' ? pr : 0)); };
    // omaggio scelto nell'offerta (Esmeralda o proprietario): valore pieno e in rosso tutto il valore in negativo
    const quotaOmg = (v, k) => { let m = srvDi(k).modo; if ((!m || m === 'pred') && v && S.caricoDef(st, v, k, o.tariff) === 'esmeralda') m = 'esmeralda'; /* (v286) omaggio Esmeralda di norma */ if (m !== 'esmeralda' && m !== 'proprietario') return null; const pn = pienoSrv(v, k); return typeof pn === 'number' && pn > 0 ? { q: pn, lbl: m === 'esmeralda' ? 'omaggio Esmeralda' : 'omaggio proprietario' } : null; };
    const incVillaHtml = (v, k, label) => { const om = quotaOmg(v, k), qv = om ? om.q : quotaVilla(v, k); if (!qv) return ''; return `${label ? `<div class="off-ri-l"><span>${esc(label)}</span><b>${esc(S.money(pienoSrv(v, k)))}</b></div>` : ''}<div class="off-ri-l off-incv${om && om.lbl === 'omaggio Esmeralda' ? ' off-omge' : ''}"><span>${om ? om.lbl : 'incluso villa'}</span><b>− ${esc(S.money(qv))}</b></div>`; };
    const drawRiep = () => {
      const vv = scelte();
      $('#off-riep').innerHTML = vv.length ? vv.map(v => ogniP(pi => { const pr = prezzoDi(v), et = extraTot(v), inc = srvInclVilla(v), ag = srvAparte(v), li = listinoOf(v);
        const affIn = `<input class="off-rp" data-rp="${esc(v.id)}" inputmode="numeric" value="${esc(o.prezzi[v.id] !== undefined ? o.prezzi[v.id] : typeof li === 'number' ? String(li) : '')}" placeholder="su richiesta">${typeof li === 'number' && pr !== null && pr !== li ? `<small class="note off-mod">listino ${esc(S.money(li))}</small>` : ''}`;
        const rsIn = x => { const b0 = prezzoSrvBase(v, x.key), cur = (o.srvVilla[v.id] || {})[x.key]; const val0 = cur !== undefined ? cur : typeof x.eur === 'number' ? String(x.eur) : '';
          return incVillaHtml(v, x.key, x.label) + `<label class="off-rs-l"><span>${esc(quotaVilla(v, x.key) ? 'Da pagare' : x.label)}${parteTxt(v, x.key) ? ` <small class="note" title="${esc(parteTxt(v, x.key))}">· in parte proprietario</small>` : ''}${tettoTxt(v, x.key) ? ` <small class="note off-tetto">· ${esc(tettoTxt(v, x.key))}</small>` : ''}</span><input class="off-rs" data-rs="${esc(v.id)}|${esc(x.key)}" inputmode="numeric" value="${esc(val0)}" placeholder="—">${typeof b0 === 'number' && typeof x.eur === 'number' && x.eur !== b0 ? `<small class="note off-mod">scheda ${esc(S.money(b0))}</small>` : ''}</label>`; };
        const tag = k => { const c = S.caricoDef(st, v, k, o.tariff); return c === 'proprietario' ? ' <small class="note">· proprietario</small>' : c === 'esmeralda' ? ' <small class="note">· omaggio</small>' : ''; };
        // listino: i servizi che di norma (Impostazioni, scheda villa) sono già compresi in questo periodo; barrati se tolti o messi a parte in questa offerta
        const isDef = k => S.predefSet(st, k) && S.predefSet(st, k, o.tariff) && inclVilla(v, k);
        const defL = srvList().filter(x => isDef(x.key)), defIn = defL.length ? `<div class="off-li-d">${defL.map(x => { const tolto = !srvDi(x.key).on || !inclusoPer(v, x.key);
          // (v285) compreso dalla scheda villa: valore pieno e sotto in rosso "incluso villa − X" (al posto di "· proprietario")
          if (!tolto) { const h = incVillaHtml(v, x.key, x.label); if (h) return h; }
          return `<div class="off-ri-l${tolto ? ' off-tolto' : ''}" title="${tolto ? 'Tolto o messo a parte in questa offerta' : 'Compreso di norma'}"><span>${esc(x.label)}${tag(x.key)}</span><b>${(e0 => typeof e0 === 'number' ? esc(S.money(e0)) : '—')(prezzoSrv(v, x.key))}</b></div>`; }).join('')}</div>` : '';
        // servizi inclusi: di norma non compresi, in questa offerta nel totale unico (omaggi: valore non sommato; del cliente: prezzo sommato e modificabile)
        const sep = ag.filter(x => quotaOff(x.key) === 'separato'), agTot = ag.filter(x => quotaOff(x.key) !== 'separato');
        const omg = inc.filter(x => !isDef(x.key)).map(x => ({ x, eur: prezzoSrv(v, x.key) }));
        const incIn = omg.length || agTot.length ? omg.map(y => quotaVilla(v, y.x.key) || quotaOmg(v, y.x.key) ? incVillaHtml(v, y.x.key, y.x.label) : `<div class="off-ri-l"><span>${esc(y.x.label)}${tag(y.x.key)}</span><b>${typeof y.eur === 'number' ? esc(S.money(y.eur)) : '—'}</b></div>`).join('')
          + (omg.some(y => typeof y.eur === 'number' && !quotaVilla(v, y.x.key) && !quotaOmg(v, y.x.key)) ? `<small class="note">omaggi non sommati</small>` : '') + agTot.map(rsIn).join('') : '<span class="note">—</span>';
        const srvIn = sep.length ? sep.map(rsIn).join('') : '<span class="note">—</span>';
        const pp = perOf(v), s2 = stato(v), pTag = nP() > 1 ? `<small class="off-riep-p">Periodo ${pi + 1}${pp ? ' · ' + esc(S.dm(pp.from) + ' → ' + S.dm(pp.to)) : ''}${s2 !== 'libera' ? ` · <b class="st-${s2}">${s2 === 'occupata' ? 'occupata, non va nella mail' : 'ND'}</b>` : ''}</small>` : '';
        return `<tr data-rv="${esc(v.id)}" data-rpi="${pi}"${nP() > 1 && pi ? ' class="off-riep-alt"' : ''}><td>${nP() > 1 && pi ? '' : `<b>${esc(v.name)}</b>`}${pTag}${incRighe(v, inc)}</td><td>${affIn}${defIn}</td><td class="off-ri-c off-rs-c">${incIn}</td><td class="off-rs-c">${srvIn}</td><td><b data-rtot>${pr === null ? '—' : S.money(pr + et)}</b><small class="note" data-rt hidden></small></td></tr>`; }).join('')).join('')
        : '<tr><td colspan="5" class="note">Scegli le ville al punto 3.</td></tr>';
    };
    const drawTexts = () => {
      if (!o.introMod) o.intro = L().intro(o.cliente.trim(), periodoTxt());
      if (!o.chiusaMod) o.chiusa = L().chiusaMail;
      if (!o.oggettoMod) o.oggetto = L().oggetto(periodoTxt());
      $('#off-ogg-in').value = o.oggetto;
      $('#off-intro').value = o.intro; $('#off-chiusa').value = o.chiusa;
      const sel = incSel();
      const nomeSrv = k => (srvList().find(z => z.key === k) || {}).label || k;
      $('#off-incl').innerHTML = S.inclusioniDi(st).map(x => { const att = incAttiva(x); return `<label class="off-inc${att ? '' : ' off-dis'}"${x.servizio && !att ? ` title="Si attiva spuntando il servizio ${esc(nomeSrv(x.servizio))}"` : ''}><input type="checkbox" data-inc="${esc(x.id)}" ${sel.includes(x.id) && att ? 'checked' : ''} ${att ? '' : 'disabled'}><span>${esc((o.lingua === 'en' ? x.en : x.it) || x.it || x.en)}${x.servizio ? ` <em class="off-link">· ${esc(nomeSrv(x.servizio))}</em>` : ''}</span></label>`; }).join('');
      updBro();
    };
    // brochure PDF delle ville scelte: quella nella lingua dell'offerta, altrimenti un'altra
    const broCache = {};
    const broDi = id => (broCache[id] = broCache[id] || store.listBrochure(id).catch(() => []));
    // brochure anonima = nel nome del file il codice della villa (es. MRN-PRT_brochure.pdf) o "anonim"; le altre sono con il nome (Villa-<Nome>_Esmeralda.pdf)
    const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const broAnon = (b, v) => { const n = norm(b.nome), c = norm(codOf(v)); return n.includes('anonim') || (!!c && n.includes(c)); };
    const broScelta = (l0, v) => { const l = (l0 || []).filter(b => broAnon(b, v) === conCod()); return l.find(b => b.lingua === o.lingua) || l.find(b => !b.lingua) || l[0] || null; };
    let broTok = 0;
    function updBro() { setTimeout(() => { drawRiep(); if (document.getElementById('off-srv')) drawSrv(); updBro0(); }, 0); }
    function updNv() { const el = document.getElementById('off-nv-info'); if (!el) return;
      if (ambo()) { const manca = scelte().filter(v => !codOf(v)).map(v => v.name); el.innerHTML = 'Nome della villa e accanto il codice (es. «Villa Ambra · ADL-PRC»); link al sito, brochure e web brochure con il nome.' + (manca.length ? ` <b style="color:#b3261e">Senza codice: ${esc(manca.join(', '))}</b>` : ''); return; }
      if (!conCod()) { el.textContent = 'Con il codice (es. per le agenzie) il nome non compare: niente link al sito e nome tolto dalle descrizioni.'; return; }
      const manca = scelte().filter(v => !codOf(v)).map(v => v.name);
      el.innerHTML = manca.length ? `<b style="color:#b3261e">Senza codice (compare il nome): ${esc(manca.join(', '))}</b>` : 'Niente link al sito, nome tolto dalle descrizioni, solo brochure e web brochure anonime.'; }
    function updBro0() { updNv();
      const info = document.getElementById('off-bro-info'); if (!info || !store.listBrochure) return;
      if (!o.brochure) { info.textContent = "Scarica i PDF delle ville scelte, nella lingua dell'offerta, da trascinare nella mail."; return; }
      if (!o.ville.length) { info.textContent = 'Scegli le ville.'; return; }
      const tok = ++broTok; const vv = scelte();
      Promise.all(vv.map(v => broDi(v.id))).then(ls => {
        if (tok !== broTok) return;
        const manca = vv.filter((v, i) => !broScelta(ls[i], v)).map(v => v.name);
        const altra = vv.filter((v, i) => { const b = broScelta(ls[i], v); return b && b.lingua && b.lingua !== o.lingua; }).map(v => v.name);
        info.innerHTML = `Brochure ${conCod() ? 'anonime (con il codice)' : 'con il nome'} trovate: <strong>${vv.length - manca.length} di ${vv.length}</strong>${manca.length ? ` · mancano: ${esc(manca.join(', '))}` : ''}${altra.length ? ` · in un'altra lingua: ${esc(altra.join(', '))}` : ''}`;
      });
    }
    async function scaricaBro() {
      const vv = scelte(); let n = 0;
      for (const v of vv) {
        const b = broScelta(await broDi(v.id), v); if (!b) continue;
        msg(`<p class="note">Scarico la brochure di ${esc(v.name)}…</p>`);
        try { window.SDBExport.scarica(conCod() && codOf(v) ? codOf(v) + '.pdf' : b.nome, await store.getBrochure(b)); n++; await new Promise(r => setTimeout(r, 600)); } catch (_) {}
      }
      return n;
    }
    drawPer(); drawList(); drawTexts();

    $('#off-ptabs').addEventListener('click', e => {
      const del = e.target.closest('[data-pdel]'), sel = e.target.closest('[data-psel]'), add = e.target.closest('[data-padd]');
      if (del) { e.stopPropagation(); syncP(); const i = Number(del.dataset.pdel); o.periodi.splice(i, 1); if (o.pAtt >= o.periodi.length || o.pAtt > i) o.pAtt = Math.max(0, o.pAtt - (o.pAtt >= i ? 1 : 0));
        if (o.pAtt >= o.periodi.length) o.pAtt = o.periodi.length - 1; caricaP(o.periodi[o.pAtt]); if (o.periodi.length < 2) { delete o.periodi; o.pAtt = 0; } ridisegnaTutto(); return; }
      if (sel) { const i = Number(sel.dataset.psel); if (i === o.pAtt) return; syncP(); o.pAtt = i; caricaP(o.periodi[i]); ridisegnaTutto(); return; }
      if (add) { if (nP() < 2) { o.periodi = [{ tariff: o.tariff, idx: o.idx, prezzi: o.prezzi, srvVilla: o.srvVilla }]; o.pAtt = 0; } syncP();
        const ps = baseP(); o.periodi.push({ tariff: o.tariff, idx: Math.min(o.idx + 1, Math.max(0, ps.length - 1)), prezzi: {}, srvVilla: {} }); o.pAtt = o.periodi.length - 1; caricaP(o.periodi[o.pAtt]); ridisegnaTutto(); }
    });
    $('#off-tar').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; o.tariff = b.dataset.t; o.idx = 0; o.prezzi = {}; o.srvVilla = {}; $$('#off-tar button').forEach(x => x.classList.toggle('on', x === b)); drawPer(); drawList(); drawTexts(); save(); });
    $('#off-cal').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) setIdx(Number(b.dataset.i)); });
    $('#off-prev').addEventListener('click', () => setIdx(daPos(posOf(o.idx) - 1)));
    $('#off-next').addEventListener('click', () => setIdx(daPos(posOf(o.idx) + 1)));
    // seleziona / deseleziona tutte le ville dell'elenco (con i filtri di ricerca e "solo libere")
    $('#off-all').addEventListener('change', e => {
      if (e.target.checked) visibili.forEach(id => { if (!o.ville.includes(id)) o.ville.push(id); });
      else o.ville = o.ville.filter(id => !visibili.includes(id));
      drawList(); drawTexts(); save();
    });
    const drawStile = () => {
      const l = stili(); const cur = l.find(x => x.id === o.stile.id);
      $('#off-st-sel').innerHTML = (cur ? '' : `<option value="">${esc(o.stile.nome || 'Personalizzato')} (non salvato)</option>`) + l.map(x => `<option value="${esc(x.id)}" ${cur && x.id === cur.id ? 'selected' : ''}>${esc(x.nome)}${x.id === settings().stileMailDi ? ' · di norma' : ''}</option>`).join('');
      $('#off-st-font').value = o.stile.font; if ($('#off-st-font').value !== o.stile.font) $('#off-st-font').selectedIndex = 0;
      $('#off-st-size').value = String(o.stile.size || 14); $('#off-st-testo').value = o.stile.testo || '#000000'; $('#off-st-acc').value = o.stile.accento || '#000000';
      $('#off-st-tit').value = o.stile.titoli || 'sottolineato'; $('#off-st-sep').checked = !!o.stile.separatori;
      $('#off-st-del').disabled = !stiliSalvati().some(x => x.id === o.stile.id) ; $('#off-st-upd').disabled = !cur;
    };
    drawStile();
    $('#off-st-sel').addEventListener('change', e => { const x = stili().find(y => y.id === e.target.value); if (x) { o.stile = Object.assign({}, x); drawStile(); save(); } });
    [['off-st-font', 'font'], ['off-st-size', 'size'], ['off-st-testo', 'testo'], ['off-st-acc', 'accento'], ['off-st-tit', 'titoli']].forEach(([id, k]) => $('#' + id).addEventListener('input', e => { o.stile[k] = k === 'size' ? Number(e.target.value) : e.target.value; save(); }));
    $('#off-st-sep').addEventListener('change', e => { o.stile.separatori = e.target.checked; save(); });
    const errSt = err => toast(err && err.code === 'permission-denied' ? 'Solo chi ha accesso completo può salvare gli stili' : 'Errore: ' + (err && err.message || err));
    $('#off-st-new').addEventListener('click', () => { const nome = $('#off-st-nome').value.trim(); if (!nome) { $('#off-st-nome').focus(); toast('Scrivi un nome per lo stile'); return; }
      const x = Object.assign({}, o.stile, { id: S.uid('st'), nome }); salvaStili(stiliSalvati().concat([x])).then(() => { o.stile = x; $('#off-st-nome').value = ''; drawStile(); save(); toast('Stile salvato'); }, errSt); });
    $('#off-st-upd').addEventListener('click', () => { const x = Object.assign({}, o.stile); const l = stiliSalvati().filter(y => y.id !== x.id).concat([x]); salvaStili(l).then(() => { drawStile(); toast('Stile aggiornato'); }, errSt); });
    $('#off-st-def').addEventListener('click', () => { const go = () => { const cur = JSON.parse(JSON.stringify(settings())); cur.stileMailDi = o.stile.id; return Promise.resolve(store.setSettings(cur)); };
      (stili().some(x => x.id === o.stile.id) ? go() : Promise.reject(new Error('salva prima lo stile con un nome'))).then(() => { drawStile(); toast('Stile usato di norma'); }, errSt); });
    $('#off-st-del').addEventListener('click', async () => { if (!(await (window.SDBConferma ? window.SDBConferma : t => Promise.resolve(confirm(t)))(`Lo stile "${o.stile.nome}" verrà tolto per tutti gli account.`, { titolo: 'Eliminare lo stile?', ok: 'Elimina', danger: true }))) return; salvaStili(stiliSalvati().filter(y => y.id !== o.stile.id)).then(() => { o.stile = Object.assign({}, stili().find(x => x.id === o.stile.id) || STILI_BASE[0]); drawStile(); save(); toast('Stile eliminato'); }, errSt); });
    $('#off-pers-t').addEventListener('click', () => { o.persOpen = !o.persOpen; $('#off-pers').hidden = !o.persOpen; $('#off-pers-t').setAttribute('aria-expanded', o.persOpen ? 'true' : 'false'); saveUI(); });
    schedPrev();
    $('#off-ftog').addEventListener('click', () => { o.fOpen = !o.fOpen; $('#off-filters').hidden = !o.fOpen; $('#off-ftog').setAttribute('aria-expanded', o.fOpen ? 'true' : 'false'); save(); });
    [['off-f-loc', 'loc'], ['off-f-mare', 'mare'], ['off-f-fav', 'fav'], ['off-f-osp', 'osp'], ['off-f-cam', 'cam'], ['off-f-da', 'da'], ['off-f-a', 'a']].forEach(([id, k]) => $('#' + id).addEventListener('input', e => { o.f[k] = e.target.value.trim(); drawList(); save(); }));
    $('#off-f-pisc').addEventListener('change', e => { o.f.pisc = e.target.checked; drawList(); save(); });
    $('#off-f-reset').addEventListener('click', () => { o.f = {}; ['off-f-loc', 'off-f-mare', 'off-f-fav', 'off-f-osp', 'off-f-cam', 'off-f-da', 'off-f-a'].forEach(id => { $('#' + id).value = ''; }); $('#off-f-pisc').checked = false; drawList(); save(); });
    $('#off-q').addEventListener('input', e => { o.q = e.target.value; drawList(); save(); });
    $('#off-free').addEventListener('change', e => { o.soloLibere = e.target.checked; drawList(); save(); });
    $('#off-list').addEventListener('change', e => {
      const cb = e.target.closest('[data-pick]'); if (cb) { const id = cb.dataset.pick; o.ville = o.ville.filter(x => x !== id); if (cb.checked) o.ville.push(id); drawList(); drawTexts(); save(); }
    });
    $('#off-list').addEventListener('input', e => { const i = e.target.closest('[data-price]'); if (i) { o.prezzi[i.dataset.price] = i.value; drawRiep(); save(); } const n = e.target.closest('[data-nota]'); if (n) { o.note[n.dataset.nota] = n.value; save(); } });
    drawSrv();
    $('#off-srv').addEventListener('input', e => { const t = e.target.closest('[data-oosp]'); if (!t) return; const n = Number(String(t.value).replace(/\D/g, '')) || 0;
      if (n) o.srvOsp[t.dataset.oosp] = n; else delete o.srvOsp[t.dataset.oosp]; drawRiep(); drawTexts(); save(); });
    $('#off-srv').addEventListener('change', e => { if (e.target.closest('[data-oosp]')) drawSrv(); });
    // figure del personale forzate a mano nell'offerta (o.srvOre[k][id].on), ↺ = di nuovo secondo ospiti/camere
    $('#off-srv').addEventListener('change', e => { const c = e.target.closest('[data-ofon]'); if (!c) return; const [k, id] = c.dataset.ofon.split('|'), ov = o.srvOre[k] = o.srvOre[k] || {}; ov[id] = Object.assign({}, ov[id], { on: c.checked }); drawSrv(); drawTexts(); save(); });
    $('#off-srv').addEventListener('click', e => { const b = e.target.closest('[data-ofauto]'); if (!b) return; e.preventDefault(); const [k, id] = b.dataset.ofauto.split('|'), ov = o.srvOre[k] || {}; if (ov[id]) delete ov[id].on; drawSrv(); drawTexts(); save(); });
    $('#off-srv').addEventListener('change', e => { const f = e.target.closest('[data-sforza]'); if (!f) return; const k = f.dataset.sforza; o.srv[k] = Object.assign({}, o.srv[k], { esclForza: f.checked }); drawSrv(); drawTexts(); save(); });
    $('#off-srv').addEventListener('click', e => { const box = e.target.closest('[data-ogg]'); if (!box) return; const k = box.dataset.ogg, ov = o.srvOre[k] = o.srvOre[k] || {}; let g = ggSel(k).slice();
      const b = e.target.closest('[data-gg]'); if (b) { const n = Number(b.dataset.gg); g = g.includes(n) ? g.filter(z => z !== n) : g.concat(n); if (!g.length) return; }
      else if (e.target.closest('[data-gwe]')) g = [6, 0]; else if (e.target.closest('[data-gall]')) g = [0, 1, 2, 3, 4, 5, 6]; else return;
      ov._gg = g.length === 7 ? undefined : g; delete ov._n; drawSrv(); drawRiep(); drawTexts(); save(); });
    $('#off-srv').addEventListener('change', e => { const w = e.target.closest('[data-ooh]'); if (!w) return; const ov = o.srvOre[w.dataset.ooh] = o.srvOre[w.dataset.ooh] || {}, t0 = String(w.value).trim().replace(',', '.');
      if (t0 === '' || !(Number(t0) >= 0)) delete ov._h; else ov._h = Number(t0); drawSrv(); drawRiep(); drawTexts(); save(); });
    $('#off-srv').addEventListener('change', e => { const w = e.target.closest('[data-osw]'); if (!w) return; const ov = o.srvOre[w.dataset.osw] = o.srvOre[w.dataset.osw] || {}, t0 = String(w.value).trim().replace(',', '.');
      if (t0 === '' || !(Number(t0) >= 0)) delete ov._s; else ov._s = Number(t0); drawSrv(); drawRiep(); drawTexts(); save(); });
    $('#off-srv').addEventListener('change', e => { const t = e.target.closest('[data-ogn]'); if (!t) return; const k = t.dataset.ogn, ov = o.srvOre[k] = o.srvOre[k] || {}, n = String(t.value).replace(/\D/g, '');
      if (n === '') delete ov._n; else ov._n = Number(n); drawSrv(); drawRiep(); drawTexts(); save(); });
    $('#off-srv').addEventListener('change', e => { const t = e.target.closest('[data-ofgg]'); if (!t) return; const [k, id] = t.dataset.ofgg.split('|'), ov = o.srvOre[k] = o.srvOre[k] || {}, z = Number(String(t.value).replace(/\D/g, ''));
      ov[id] = Object.assign({}, ov[id]); if (z >= 1 && z <= 7) ov[id].gg = z; else delete ov[id].gg; drawSrv(); drawTexts(); save(); });
    $('#off-srv').addEventListener('input', e => { const t = e.target.closest('[data-ofv],[data-ofo]'); if (!t) return; const [k, id] = (t.dataset.ofv || t.dataset.ofo).split('|');
      const ov = o.srvOre[k] = o.srvOre[k] || {}, z = ov[id] = ov[id] || {}, val = String(t.value).trim(); z[t.dataset.ofv ? 'vendita' : 'ore'] = val === '' ? null : val; drawRiep(); drawTexts(); save(); });
    $('#off-srv').addEventListener('click', e => { const c = e.target.closest('[data-son]'); if (!c) return; const k = c.closest('[data-ok]').dataset.ok, d0 = srvDi(k), voce = S.isVoceKey(k);
      // tre stati a ogni clic: incluso → non incluso → nascosto → incluso (le voci delle note spese solo incluso / nascosto)
      const on = !d0.on && !d0.escl, escl = d0.on && !voce; o.srv[k] = Object.assign({}, o.srv[k], { on, escl });
      // spuntando il servizio si spuntano anche le sue descrizioni collegate (poi si possono togliere una per una)
      if (on) { const sel = incSel().slice(); S.inclusioniDi(st).filter(i => i.servizio === k).forEach(i => { if (!sel.includes(i.id)) sel.push(i.id); }); o.incSel = sel; } drawSrv(); drawTexts(); save(); });
    // (v304) Prezzo: Da scheda villa (villa, se no Impostazioni) / Predefinito (sempre Impostazioni) → o.srv[k].fonte
    $('#off-srv').addEventListener('change', e => { const sf = e.target.closest('[data-sfsel]'); if (!sf) return; const k = e.target.closest('[data-ok]').dataset.ok;
      o.srv[k] = Object.assign({}, o.srv[k]); o.srv[k].fonte = sf.value; if (sf.value !== 'forz') delete o.srv[k].prezzo; drawSrv(); if (sf.value === 'forz') { const i = $(`#off-srv [data-ok="${CSS.escape(k)}"] [data-sprz]`); if (i) i.focus(); } drawRiep(); drawTexts(); save(); });
    $('#off-srv').addEventListener('change', e => { const sm = e.target.closest('[data-smsel]'), sq = e.target.closest('[data-sqsel]'); if (!sm && !sq) return; const k = e.target.closest('[data-ok]').dataset.ok;
      if (sm) { const cur = Object.assign({}, o.srv[k]); delete cur.incluso; o.srv[k] = Object.assign(cur, { modo: sm.value }); }
      else { o.srv[k] = Object.assign({}, o.srv[k], { quota: sq.value || undefined }); if (!sq.value) delete o.srv[k].quota; }
      drawSrv(); drawTexts(); save(); });
    $('#off-srv').addEventListener('toggle', e => { const dd = e.target.closest && e.target.closest('[data-okd]'); if (!dd || dd !== e.target) return; o.srvAperti = Object.assign({}, o.srvAperti, { [dd.dataset.okd]: dd.open }); saveUI(); }, true);
    $('#off-srv').addEventListener('click', e => { const bq = e.target.closest('[data-squota] button'); if (bq && !bq.disabled) { const k = bq.closest('[data-ok]').dataset.ok; o.srv[k] = Object.assign({}, o.srv[k], { quota: bq.dataset.q || undefined }); if (!bq.dataset.q) delete o.srv[k].quota; drawSrv(); drawTexts(); save(); return; }
      const bt = e.target.closest('[data-smode] button'); if (!bt || bt.disabled) return; const k = bt.closest('[data-ok]').dataset.ok; const cur = Object.assign({}, o.srv[k]); delete cur.incluso; o.srv[k] = Object.assign(cur, { modo: bt.dataset.m }); drawSrv(); drawTexts(); save(); });
    // riepilogo prezzi per villa: affitto e servizi modificabili qui (l'affitto è lo stesso campo del punto 2)
    const totRiga = vid => { const v = scelte().find(z => z.id === vid), tr = $(`#off-riep tr[data-rv="${CSS.escape(vid)}"][data-rpi="${o.pAtt}"]`); if (!v || !tr) return;
      const pr = prezzoDi(v), et = extraTot(v); tr.querySelector('[data-rtot]').textContent = pr === null ? '—' : S.money(pr + et);  };
    $('#off-riep').addEventListener('input', e => { const a = e.target.closest('[data-rp]'), r = e.target.closest('[data-rs]'); if (!a && !r) return;
      const pi = Number((e.target.closest('[data-rpi]') || {}).dataset ? e.target.closest('[data-rpi]').dataset.rpi : o.pAtt) || 0; const attivo = pi === o.pAtt;
      conP(pi, () => {
      if (a) { o.prezzi[a.dataset.rp] = a.value; const li = attivo && $(`#off-list [data-price="${CSS.escape(a.dataset.rp)}"]`); if (li) li.value = a.value; totRiga(a.dataset.rp); }
      else { const [vid, k] = r.dataset.rs.split('|'); o.srvVilla[vid] = Object.assign({}, o.srvVilla[vid]); if (r.value.trim() === '') delete o.srvVilla[vid][k]; else o.srvVilla[vid][k] = r.value; totRiga(vid); }
      }); save(); });
    $('#off-srv').addEventListener('input', e => { if (!e.target.matches('[data-sprz]')) return; const k = e.target.closest('[data-ok]').dataset.ok; o.srv[k] = Object.assign({}, o.srv[k], { prezzo: e.target.value }); drawRiep(); save(); });
    $('#off-incl').addEventListener('change', e => { const c = e.target.closest('[data-inc]'); if (!c) return; const sel = incSel().filter(x => x !== c.dataset.inc); if (c.checked) sel.push(c.dataset.inc); o.incSel = sel; save(); });
    $('#off-incx').addEventListener('input', e => { o.incExtra = e.target.value; save(); });
    $('#off-firma').addEventListener('input', e => { o.firma = e.target.value; save(); });
    $('#off-cli').addEventListener('input', e => { o.cliente = e.target.value; drawTexts(); save(); });
    $('#off-mail').addEventListener('input', e => { o.email = e.target.value.trim(); save(); });
    $('#off-tel').addEventListener('input', e => { o.tel = e.target.value.trim(); save(); });
    $('#off-ag').addEventListener('change', e => { o.agenziaId = e.target.value || null; save(); });
    $('#off-lang').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; o.lingua = b.dataset.l; o.introMod = false; o.chiusaMod = false; o.oggettoMod = false; $$('#off-lang button').forEach(x => x.classList.toggle('on', x === b)); drawTexts(); save(); });
    $('#off-nf').addEventListener('change', e => { o.nFoto = Number(e.target.value); save(); });
    $('#off-ogg-in').addEventListener('input', e => { o.oggetto = e.target.value; o.oggettoMod = !!e.target.value.trim(); save(); });
    $('#off-intro').addEventListener('input', e => { o.intro = e.target.value; o.introMod = true; save(); });
    $('#off-chiusa').addEventListener('input', e => { o.chiusa = e.target.value; o.chiusaMod = true; save(); });

    /* ---------- contenuto dell'offerta ---------- */
    function scelte() { return ville().filter(v => o.ville.includes(v.id)); }
    const vis = (v, k) => !hiddenField(k) && v[k] !== undefined && v[k] !== null && String(v[k]).trim() !== '';
    function infoVilla(v) {
      const l = L(); const r = [];
      if (vis(v, 'location')) r.push([l.localita, v.location]);
      if (vis(v, 'seafront')) r.push([l.mare, S.mareLabel(v.seafront)]);
      const osp = vis(v, 'guests') ? v.guests : vis(v, 'pax') ? v.pax : null; if (osp) r.push([l.ospiti, osp]);
      const cam = vis(v, 'guestBedrooms') ? v.guestBedrooms : vis(v, 'totalBedrooms') ? v.totalBedrooms : null; if (cam) r.push([l.camere, cam]);
      if (vis(v, 'bathrooms')) r.push([l.bagni, v.bathrooms]);
      if (vis(v, 'indoorSqm')) r.push([l.interni, v.indoorSqm + ' m²']);
      if (vis(v, 'outdoorSqm')) r.push([l.esterni, v.outdoorSqm + ' m²']);
      [['pool', l.piscina], ['spa', l.spa], ['gym', l.palestra]].forEach(([k, lab]) => { if (vis(v, k)) r.push([lab, v[k]]); });
      return r;
    }
    // foto ridimensionate (larghezza massima) per non appesantire Word e mail
    const resize = (src, max, q) => new Promise(res => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res({ url: c.toDataURL('image/jpeg', q), w: c.width, h: c.height }); }; im.onerror = () => res(null); im.src = src; });
    async function fotoDi(v, max, q) {
      let l = []; try { l = await store.listFoto(v.id); } catch (_) { l = []; }
      const cov = ctx.coverOf ? ctx.coverOf(v.id) : null;
      l.sort((a, b) => (a.id === cov ? -1 : b.id === cov ? 1 : 0));
      const out = []; for (const f of l.slice(0, Number(o.nFoto) || 3)) { const r = await resize(f.img, max, q); if (r) out.push(r); }
      return out;
    }
    const pronto = () => { if (!o.ville.length) { $('#off-msg').innerHTML = '<div class="warn err">Scegli almeno una villa.</div>'; return false; } return true; };
    const msg = h => { $('#off-msg').innerHTML = h; };
    const nomeFile = () => X.nomeFile(`${L().titolo} ${o.cliente || ''} ${periodoTxt()}`);

    $('#off-word').addEventListener('click', async () => {
      if (!pronto()) return; const btn = $('#off-word'); btn.disabled = true;
      try {
        const l = L(); const B = [];
        try { const r = await fetch('icons/logo-240.png'); const bytes = new Uint8Array(await r.arrayBuffer()); B.push({ logo: { bytes, ext: 'png', w: 240, h: 240, width: 1500 } }); } catch (_) {}
        B.push({ p: l.titolo.toUpperCase(), center: true, bold: true, color: 'B29362', after: 40 }, { p: periodoTxt(), center: true, big: true, color: '142861', after: 240 });
        o.intro.split('\n').forEach(t => B.push({ p: t }));
        const sel = scelte(), RV = righeVille();
        for (let i = 0; i < sel.length; i++) {
          const v = sel[i]; msg(`<p class="note">Preparo ${esc(v.name)} (${i + 1} di ${sel.length})…</p>`);
          const fs = await fotoDi(v, 1400, 0.8);
          B.push({ pageBreak: true }, { h1: nomeOff(v) });
          const p = perOf(v); if (p && nP() < 2) B.push({ p: rangeTxt(p, o.lingua), small: true });
          // copertina grande, poi le altre foto tre per riga: così ogni villa sta in una pagina
          if (fs[0]) B.push({ img: { bytes: X.dataUrlBytes(fs[0].url).bytes, w: fs[0].w, h: fs[0].h, width: 7800 } });
          const rest = fs.slice(1); for (let k = 0; k < rest.length; k += 3) { const row = rest.slice(k, k + 3).map(f => ({ bytes: X.dataUrlBytes(f.url).bytes, w: f.w, h: f.h })); while (row.length < 3) row.push(null); B.push({ imgs: row }); }
          const info = infoVilla(v); if (info.length) B.push({ kv: info });
          if (vis(v, 'descrizione')) B.push({ p: anonTxt(v, v.descrizione) });
          if (vis(v, 'servizi')) B.push({ h2: l.servizi }, { p: anonTxt(v, v.servizi) });
          if (!conCod() && vis(v, 'linkSito')) B.push({ p: `${l.sito}: ${v.linkSito}`, small: true });
          const rv = RV.find(z => z.v.id === v.id); rv.per.forEach(q => { B.push({ price: [nP() > 1 ? q.lab : l.prezzo, q.pu === null ? l.richiesta : euro(q.pu)] }); });
          if (rv.incl) B.push({ p: `${l.inclVilla}: ${rv.incl}`, small: true });
          if (rv.escl) B.push({ p: `${l.esclVilla}: ${rv.escl}`, small: true });
          linkWb(v).forEach(u => B.push({ p: `${l.webBro}: ${u}`, small: true }));
          if ((o.note[v.id] || '').trim()) B.push({ p: o.note[v.id].trim(), small: true });
        }
        B.push({ pageBreak: true });
        { const inc = incTesti(), ex = esclTesti().concat(RV.sepComuni); if (inc.length) { B.push({ h2: l.inclusiTit }); inc.forEach(t => B.push({ p: '• ' + t, after: 0 })); B.push({ p: '' }); } if (ex.length) { B.push({ h2: l.esclTit }); ex.forEach(t => B.push({ p: '• ' + t, after: 0 })); B.push({ p: '' }); } }
        o.chiusa.split('\n').forEach(t => B.push({ p: t }));
        B.push({ p: l.soggetta, bold: true }, { p: l.saluti, after: 0 }); (o.firma || FIRMA).split('\n').forEach((t, k) => B.push({ p: t, bold: k === 0, after: 0 }));
        X.scarica(nomeFile() + '.docx', new Blob([X.docx(B)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
        msg(`<div class="warn ok">Documento Word scaricato: ${sel.length} ${sel.length === 1 ? 'villa' : 'ville'}.</div>`);
        salvaStorico('word');
      } catch (x) { msg(`<div class="warn err">Non riuscito: ${esc(x.message || x)}</div>`); }
      btn.disabled = false;
    });

    // dati di ogni villa per mail, WhatsApp e PDF: dalla villa più cara, quelle su richiesta in fondo (come nell'esempio delle offerte)
    const TOT = () => o.lingua === 'en' ? 'Total' : 'Totale';
    const eurT = n => new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' }).format(n) + ' €';
    function righeVille() {
      const l = L();
      // etichetta del prezzo per il periodo attivo (con più periodi sempre con le date)
      const labDi = v => { const tar = (S.TARIFFE.find(t => t.key === o.tariff) || {}).label || '';
        const tarEn = { settimanale: 'Weekly', bisettimanale: 'BiWeekly', mensile: 'Monthly', bimensile: 'Two-month' }[o.tariff] || tar;
        const base = perAt(null, o.tariff, o.idx), mese = base ? new Date(S.parse(base.from)).toLocaleDateString(o.lingua === 'en' ? 'en-GB' : 'it-IT', { month: 'long', timeZone: 'UTC' }) : '';
        const p = perOf(v), diverso = p && (nP() > 1 || (base && (p.from !== base.from || p.to !== base.to)));
        return (o.lingua === 'en' ? `${mese ? mese[0].toUpperCase() + mese.slice(1) + ' ' : ''}${tarEn} ${l.tariffa}` : `${l.tariffa} ${tar.toLowerCase()}${mese ? ' ' + mese : ''}`) + (diverso ? ' ' + rangeTxt(p, o.lingua) : ''); };
      const out = scelte().map(v => {
        // un prezzo per ogni periodo; con più periodi solo quelli in cui la villa è libera
        // pr = prezzo totale (per l'ordine), pu = totale unico mostrato come prezzo, sep = voci separate con il loro prezzo
        const tutti = ogniP(i => { const pr = prezzoTot(v), pu = prezzoUnico(v), sep = pr === null ? [] : sepVilla(v).map(x => ({ key: x.key, nome: x.nome, eur: x.eur }));
          return { i, disp: stato(v) === 'libera', p: perOf(v), pr, pu, sep, lab: labDi(v), prTxt: pu === null ? l.richiesta : eurT(pu), totTxt: pr === null ? '' : eurT(pr) }; });
        const per = nP() > 1 ? tutti.filter(q => q.disp) : tutti, f = per[0] || tutti[0];
        return { v, per: per.length ? per : [f], p: f.p, pr: f.pr, lab: f.lab, prTxt: f.prTxt }; })
        .sort((a, b) => (b.pr === null ? -1 : b.pr) - (a.pr === null ? -1 : a.pr)).map(z => { const v = z.v;
        const iv = inclSoloVilla(v);
        return Object.assign(z, { nota: (o.note[v.id] || '').trim(),
          titolo: nomeOff(v),
          codice: '', sito: !conCod() && vis(v, 'linkSito') ? String(v.linkSito).trim() : '',
          video: vis(v, 'vimeo') ? String(v.vimeo).trim() : vis(v, 'youtube') ? String(v.youtube).trim() : '', psw: vis(v, 'psw') ? String(v.psw).trim() : '',
          wb: linkWb(v), incl: iv.length ? iv.map(x => txtVilla(x.key, v)).join('; ') : '', escl: esclSoloVilla(v).map(k => testiEscl(k).join(', ')).join('; ') });
      });
      // servizi a voce separata: non sono compresi, vanno tra i non inclusi con il loro prezzo (in comune se uguali in tutte le ville)
      const sepDi = r => { const m = {}; r.per.forEach(q => q.sep.forEach(x => { (m[x.key] = m[x.key] || { nome: x.nome, eur: [] }).eur.push(x.eur); })); return m; };
      const mm = out.map(sepDi), chiavi = [...new Set(mm.reduce((a, m) => a.concat(Object.keys(m)), []))];
      const txtSep = z => `${z.nome}: ${[...new Set(z.eur)].map(e => eurT(e)).join(' / ')}`;
      const com = chiavi.filter(k => mm.every(m => m[k] && m[k].nome === mm[0][k].nome && m[k].eur.join() === mm[0][k].eur.join()));
      out.forEach((r, i) => { const sv = Object.keys(mm[i]).filter(k => !com.includes(k)).map(k => txtSep(mm[i][k])); r.escl = [r.escl].concat(sv).filter(Boolean).join('; '); });
      out.sepComuni = com.map(k => txtSep(mm[0][k]));
      return out;
    }
    // mail: HTML con stili in linea e foto incorporate, copiato negli appunti per incollarlo in Gmail
    async function htmlMail() {
      const l = L();
      const P = (x, st) => `<p style="margin:0${st ? ';' + st : ''}">${x}</p>`, BR = '<p style="margin:0"><br></p>';
      const z = Object.assign({}, STILI_BASE[0], o.stile || {}); const acc = z.accento || '#000000', sep = !!z.separatori;
      const link = (u, t) => `<a href="${esc(u)}" target="_blank" style="color:${acc === '#000000' ? '#1155cc' : acc}${acc === '#000000' ? '' : ';text-decoration:none;border-bottom:1px solid ' + acc + '66'}">${t}</a>`;
      const TIT = t => z.titoli === 'maiuscoletto' ? P(`<span style="font-size:${Math.max(11, z.size - 3)}px;letter-spacing:2px;text-transform:uppercase;font-weight:bold;color:${acc}">${esc(t)}</span>`) : P(`<b><u>${esc(t)}</u></b>`);
      const HR = `<div style="border-top:1px solid ${acc === '#000000' ? '#cccccc' : acc + '55'};margin:14px 0;height:0;line-height:0;font-size:0">&nbsp;</div>`;
      let h = `<div style="font-family:${z.font};color:${z.testo};font-size:${z.size}px;line-height:1.55">`;
      h += o.intro.split('\n').map(t => P(esc(t) || '<br>')).join('') + BR;
      h += TIT(l.proposte) + (sep ? HR : BR);
      const RV = righeVille();
      for (const r of RV) {
        const titolo = esc(r.titolo);
        h += P(`<b${acc !== '#000000' ? ` style="color:${acc};font-size:${z.size + 2}px"` : ''}>${r.sito ? link(r.sito, titolo) : titolo}</b>${r.codice ? ` <b style="${acc !== '#000000' ? 'font-weight:normal;font-size:' + (z.size - 2) + 'px;letter-spacing:1px;color:' + z.testo : ''}">${esc(r.codice)}</b>` : ''}`);
        if (r.video) h += P(`${esc(l.video)} ${link(r.video, esc(l.qui))}${r.psw ? ' (psw: ' + esc(r.psw) + ')' : ''}`);
        r.per.forEach((q, j) => { h += P(`<b>${esc(q.lab)}:</b> ${q.pu === null ? esc(l.richiesta) : eurT(q.pu)}${!j && r.nota ? ' - ' + esc(r.nota) + ' -' : ''}`);
        });
        if (r.incl) h += P(`${esc(l.inclVilla)}: ${esc(r.incl)}`);
        if (r.escl) h += P(`${esc(l.esclVilla)}: ${esc(r.escl)}`);
        r.wb.forEach(u => { h += P(`${esc(l.webBro)}: ${link(u, esc(l.qui))}`); });
        h += sep ? HR : BR;
      }
      const inc = incTesti();
      if (inc.length) h += TIT(l.inclusiTit) + `<ul style="margin:6px 0 12px;padding-left:22px">${inc.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
      const exc = esclTesti().concat(RV.sepComuni); if (exc.length) h += TIT(l.esclTit) + `<ul style="margin:6px 0 12px;padding-left:22px">${exc.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
      h += o.chiusa.split('\n').filter(t => t.trim()).map(t => P(esc(t))).join('');
      h += P(`<b><i>${esc(l.soggetta)}</i></b>`, acc !== '#000000' ? 'color:' + acc : '');
      h += P(esc(l.saluti) + ',', 'margin-top:8px') + (o.firma || FIRMA).split('\n').map((t, k) => P(k === 0 ? `<b>${esc(t)}</b>` : esc(t))).join('');
      return h + '</div>';
    }
    /* ---------- WhatsApp ---------- */
    // numero per wa.me: solo cifre con il prefisso internazionale (+39 / 0039 / cellulare italiano senza prefisso → 39…)
    const telWA = telN;
    const apriWA = testo => { const n = telWA(o.tel); window.open(`https://wa.me/${n}?text=${encodeURIComponent(testo)}`, '_blank', 'noopener'); };
    // l'offerta in testo semplice, con *grassetto* e _corsivo_ di WhatsApp; i link si vedono per intero
    function testoWA() {
      const l = L(); const B = t => `*${String(t).replace(/\*/g, '')}*`; const r0 = [];
      r0.push(o.intro.trim(), '', B(l.proposte), '');
      const RV = righeVille();
      RV.forEach(r => {
        r0.push(B(r.titolo) + (r.codice ? ' (' + r.codice + ')' : ''));
        if (r.sito) r0.push(r.sito);
        if (r.video) r0.push(`${l.video}: ${r.video}${r.psw ? ' (psw: ' + r.psw + ')' : ''}`);
        r.per.forEach((q, j) => { r0.push(`${q.lab}: ${B(q.prTxt)}${!j && r.nota ? ' – ' + r.nota : ''}`); });
        if (r.incl) r0.push(`${l.inclVilla}: ${r.incl}`);
        if (r.escl) r0.push(`${l.esclVilla}: ${r.escl}`);
        r.wb.forEach(u => r0.push(`${l.webBro}: ${u}`));
        r0.push('');
      });
      const inc = incTesti(); if (inc.length) r0.push(B(l.inclusiTit), ...inc.map(t => '• ' + t), '');
      const exc = esclTesti().concat(RV.sepComuni); if (exc.length) r0.push(B(l.esclTit), ...exc.map(t => '• ' + t), '');
      o.chiusa.split('\n').filter(t => t.trim()).forEach(t => r0.push(t.trim()));
      r0.push(`_${l.soggetta}_`, '', l.saluti + ',');
      (o.firma || FIRMA).split('\n').forEach((t, k) => { if (t.trim()) r0.push(k === 0 ? B(t.trim()) : t.trim()); });
      return r0.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    const testoBreve = () => L().waBreve(o.cliente.trim(), periodoTxt()) + '\n\n' + L().saluti + ',\n' + String(o.firma || FIRMA).split('\n')[0].trim();

    /* ---------- PDF ---------- */
    // pagine A4 disegnate su un canvas (1240×1754 px, 150 dpi), poi un PDF con un'immagine per pagina e i link cliccabili
    const caricaImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    async function pdfOfferta(passo) {
      const l = L(); const W = 1240, H = 1754, M = 96, CW = W - 2 * M, FONDO = H - M - 36;
      const z = Object.assign({}, STILI_BASE[0], o.stile || {}); const FF = z.font || 'Georgia,serif';
      const GOLD = '#B29362', NAVY = '#142861', TXT = '#2b2b2b', GREY = '#777777';
      const pagine = []; let c = null, g = null, y = 0, links = [];
      const font = (px, b, it) => `${it ? 'italic ' : ''}${b ? 'bold ' : ''}${px}px ${FF}`;
      const chiudi = async () => {
        if (!c) return; const n = pagine.length + 1;
        g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); g.moveTo(M, H - M + 6); g.lineTo(W - M, H - M + 6); g.stroke();
        g.font = font(18); g.fillStyle = GREY; g.textAlign = 'left'; g.fillText(String(o.firma || FIRMA).split('\n')[0].trim(), M, H - M + 36);
        g.textAlign = 'right'; g.fillText(String(n), W - M, H - M + 36); g.textAlign = 'left';
        const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
        pagine.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), w: W, h: H, links }); c = null;
      };
      const nuova = async () => { await chiudi(); c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); y = M; links = []; };
      const spezza = (t, maxW) => { const out = [];
        String(t == null ? '' : t).split('\n').forEach(par => { const ws = par.split(/\s+/).filter(Boolean); if (!ws.length) { out.push(''); return; } let cur = '';
          ws.forEach(w => { const prova = cur ? cur + ' ' + w : w; if (g.measureText(prova).width <= maxW) { cur = prova; return; } if (cur) out.push(cur);
            cur = w; while (g.measureText(cur).width > maxW && cur.length > 1) { let k = cur.length - 1; while (k > 1 && g.measureText(cur.slice(0, k)).width > maxW) k--; out.push(cur.slice(0, k)); cur = cur.slice(k); } });
          out.push(cur); });
        return out; };
      // testo a capo automatico; maxRighe/fino: si ferma e mette "…" invece di andare alla pagina dopo
      const testo = async (t, op = {}) => {
        const px = op.px || 25, LH = Math.round(px * (op.lh || 1.45)), x = op.x || M, w = op.w || CW;
        g.font = font(px, op.b, op.it); let righe = spezza(t, w);
        if (op.tronca) { const n = Math.max(1, Math.floor((FONDO - y) / LH)); if (righe.length > n) { righe = righe.slice(0, n); righe[n - 1] = righe[n - 1].replace(/\s*\S*$/, '') + ' …'; } }
        for (const r of righe) {
          if (y + LH > FONDO) { await nuova(); g.font = font(px, op.b, op.it); }
          const rw = g.measureText(r).width; const rx = op.center ? (W - rw) / 2 : x;
          if (op.spazio) { g.save(); g.letterSpacing = op.spazio + 'px'; }
          g.fillStyle = op.col || TXT; g.fillText(r, rx, y + px);
          if (op.spazio) g.restore();
          if (op.link && r) { links.push({ x: rx - 4, y: y - 4, w: rw + 8, h: LH + 4, url: op.link }); g.fillRect(rx, y + px + 5, rw, 1.5); }
          y += LH;
        }
        y += op.dopo != null ? op.dopo : 8;
      };
      const linea = (yy, col) => { g.strokeStyle = col || GOLD; g.lineWidth = 2; g.beginPath(); g.moveTo(M, yy); g.lineTo(W - M, yy); g.stroke(); };
      const copri = (im, x, yy, w, h) => { const k = Math.max(w / im.naturalWidth, h / im.naturalHeight); const sw = w / k, sh = h / k; g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, yy, w, h); };
      // etichetta: valore (valore con link)
      const riga = async (lab, val, link) => {
        const px = 23; g.font = font(px, true); const lw = g.measureText(lab + ': ').width;
        if (y + px * 1.5 > FONDO) await nuova();
        g.font = font(px, true); g.fillStyle = TXT; g.fillText(lab + ':', M, y + px);
        const yy = y; await testo(val, { px, x: M + lw, w: CW - lw, link, col: link ? NAVY : TXT, dopo: 4 }); if (y === yy) y += px * 1.45;
      };
      const R = righeVille();

      // copertina: logo, titolo, periodo, testo iniziale e riepilogo delle ville con i prezzi
      await nuova();
      try { const lg = await caricaImg('icons/logo-240.png'); if (lg) { g.drawImage(lg, (W - 200) / 2, y, 200, 200); y += 230; } } catch (_) {}
      await testo(l.titolo.toUpperCase(), { px: 30, b: true, col: GOLD, center: true, spazio: 6, dopo: 6 });
      await testo(periodoTxt(), { px: 40, col: NAVY, center: true, dopo: 40 });
      linea(y); y += 40;
      await testo(o.intro.trim(), { px: 26, dopo: 36 });
      await testo(l.villeTit.toUpperCase(), { px: 22, b: true, col: GOLD, spazio: 3, dopo: 10 });
      for (const r of R) {
        if (y + 56 > FONDO) await nuova();
        g.font = font(27, true); g.fillStyle = NAVY; g.fillText(r.titolo, M, y + 34);
        g.font = font(27, true); g.textAlign = 'right'; g.fillText(r.per.map(q => q.prTxt).join(' / '), W - M, y + 34); g.textAlign = 'left';
        g.strokeStyle = '#e4dccd'; g.lineWidth = 1; g.beginPath(); g.moveTo(M, y + 52); g.lineTo(W - M, y + 52); g.stroke(); y += 60;
      }

      // una pagina per villa
      for (let i = 0; i < R.length; i++) {
        const r = R[i], v = r.v; passo && passo(`Preparo ${v.name} (${i + 1} di ${R.length})…`);
        await nuova();
        await testo(r.titolo, { px: 46, b: true, col: NAVY, link: r.sito || null, dopo: 0 });
        const sub = [r.codice, r.p && nP() < 2 ? rangeTxt(r.p, o.lingua) : ''].filter(Boolean).join('  ·  ');
        if (sub) await testo(sub, { px: 22, col: GREY, dopo: 16 }); else y += 16;
        const fs = await fotoDi(v, 1400, 0.82); const ims = (await Promise.all(fs.slice(0, 4).map(f => caricaImg(f.url)))).filter(Boolean);
        if (ims[0]) { const h0 = ims.length > 1 ? 560 : 700; copri(ims[0], M, y, CW, h0); y += h0 + 12; }
        const resto = ims.slice(1, 4);
        if (resto.length) { const gap = 12, tw = (CW - gap * (resto.length - 1)) / resto.length, th = 230; resto.forEach((im, k) => copri(im, M + k * (tw + gap), y, tw, th)); y += th + 24; }
        // caratteristiche su due colonne
        const info = infoVilla(v);
        if (info.length) { const colW = CW / 2, rh = 40;
          for (let k = 0; k < info.length; k += 2) { if (y + rh > FONDO) await nuova();
            [info[k], info[k + 1]].forEach((kv, j) => { if (!kv) return; const x = M + j * colW; g.font = font(21); g.fillStyle = GREY; g.fillText(String(kv[0]), x, y + 26); g.font = font(23, true); g.fillStyle = TXT; g.fillText(String(kv[1]).slice(0, 40), x + 190, y + 26); });
            g.strokeStyle = '#eee6d8'; g.lineWidth = 1; g.beginPath(); g.moveTo(M, y + rh - 2); g.lineTo(W - M, y + rh - 2); g.stroke(); y += rh; }
          y += 20; }
        // riquadro del prezzo
        for (const q of r.per) { if (y + 110 > FONDO) await nuova();
          linea(y); g.font = font(nP() > 1 ? 19 : 23, true); g.fillStyle = GOLD; g.fillText(q.lab.toUpperCase().slice(0, 70), M, y + 62);
          g.font = font(40, true); g.fillStyle = NAVY; g.textAlign = 'right'; g.fillText(q.prTxt, W - M, y + 66); g.textAlign = 'left';
          linea(y + 96); y += 116;
        }
        if (r.nota) await testo(r.nota, { px: 23, it: true, dopo: 8 });
        if (r.incl) await riga(l.inclVilla, r.incl);
        if (r.escl) await riga(l.esclVilla, r.escl);
        if (r.video) await riga(l.video, l.qui, r.video);
        if (r.video && r.psw) await riga('Password', r.psw);
        for (const u of r.wb) await riga(l.webBro, l.qui, u);
        if (r.sito) await riga(l.sitoWeb, l.sito, r.sito);
        y += 8;
        if (vis(v, 'descrizione')) await testo(anonTxt(v, v.descrizione), { px: 22, lh: 1.5, col: TXT, tronca: true });
      }

      // ultima pagina: cosa comprendono le tariffe, testo finale e firma
      await nuova();
      const inc = incTesti();
      if (inc.length) { await testo(l.inclusiTit.toUpperCase(), { px: 24, b: true, col: GOLD, spazio: 3, dopo: 14 });
        for (const t of inc) { if (y + 40 > FONDO) await nuova(); g.fillStyle = GOLD; g.beginPath(); g.arc(M + 8, y + 17, 5, 0, 7); g.fill(); await testo(t, { px: 25, x: M + 32, w: CW - 32, dopo: 4 }); }
        y += 30; }
      const exc = esclTesti().concat(R.sepComuni);
      if (exc.length) { if (y + 120 > FONDO) await nuova(); await testo(l.esclTit.toUpperCase(), { px: 24, b: true, col: GOLD, spazio: 3, dopo: 14 });
        for (const t of exc) { if (y + 40 > FONDO) await nuova(); g.fillStyle = GOLD; g.beginPath(); g.arc(M + 8, y + 17, 5, 0, 7); g.fill(); await testo(t, { px: 25, x: M + 32, w: CW - 32, dopo: 4 }); }
        y += 30; }
      for (const t of o.chiusa.split('\n').filter(x => x.trim())) await testo(t.trim(), { px: 25, dopo: 10 });
      y += 10; await testo(l.soggetta, { px: 25, b: true, it: true, col: GOLD, dopo: 30 });
      await testo(l.saluti + ',', { px: 25, dopo: 4 });
      for (const [k, t] of String(o.firma || FIRMA).split('\n').entries()) if (t.trim()) await testo(t.trim(), { px: 25, b: k === 0, col: k === 0 ? NAVY : TXT, dopo: 2 });
      await chiudi();
      return X.pdf(pagine, `${l.titolo} ${o.cliente || ''} ${periodoTxt()}`.trim());
    }
    // ---- storico delle offerte ----
    let storico = [], aperte = {}, cercaSt = '', cercaCt = '', fEsito = '', fTipo = '';
    // ville per lo storico (periodo attivo): prezzo, affitto, listino, voci e servizi per Prenota
    const villeRec = () => scelte().map(v => { const disp = stato(v) === 'libera'; const li = listinoOf(v);
            return { id: v.id, name: v.name, disp, prezzo: prezzoTot(v), affitto: prezzoDi(v), listino: typeof li === 'number' ? li : null,
              voci: srvList().filter(x => x.voce && haServ(v, x.key)).map(x => x.label),
              // servizi dell'offerta per la prenotazione (Prenota): carico e prezzo di vendita (solo a carico del cliente)
              srvPren: srvList().filter(x => !x.voce && inOfferta(v, x.key)).map(x => { const c = caricoOff(v, x.key), pr = prezzoSrv(v, x.key);
                return { k: x.key, carico: c, vendita: c === 'parte' && typeof pr === 'number' ? pr : null, incluso: inclusoPer(v, x.key), quota: c === 'parte' ? (inclusoPer(v, x.key) ? 'totale' : quotaOff(x.key)) : null, ore: oreTxt(x.key, v), parte: parteTxt(v, x.key) || null, oreH: S.srvUnita(st, x.key).orario ? (oreH(x.key) ?? (((st.prezziServizi || {})[x.key] || {}).ore || null)) : null }; }),
              servizi: srvAparte(v).map(x => { const b0 = prezzoSrvBase(v, x.key); return { k: x.key, label: x.label, prezzo: typeof x.eur === 'number' ? x.eur : null, base: typeof b0 === 'number' ? b0 : null }; }) }; });
    async function salvaStorico(tipo, html) {
      if (!store.saveOfferta) return;
      try {
        html = html || await htmlMail();
        syncP(); const stato = JSON.parse(JSON.stringify(o)); ['tab', 'q', 'f', 'fOpen', 'persOpen', 'ultima'].forEach(k => delete stato[k]);
        const rec = { cliente: o.cliente.trim(), email: String(o.email || '').trim().toLowerCase(), telefono: String(o.tel || '').trim(), agenziaId: o.agenziaId || null, agenzia: (() => { const a = (st.agenzie || []).find(x => x && x.id === o.agenziaId); return a ? a.nome : null; })(), lingua: o.lingua, oggetto: oggettoMail(), periodo: periodoTxt(), tariffa: o.tariff,
          ville: conP(0, villeRec), ...(nP() > 1 ? { periodi: ogniP(() => ({ tariffa: o.tariff, idx: o.idx, periodo: periodoTxt1(), ville: villeRec() })) } : {}), html, stato, creatoDa: String(store.user || '').toLowerCase(), quando: new Date().toISOString() };
        // stessa offerta salvata poco fa (stesso testo): aggiorno quella invece di crearne un'altra
        const u = o.ultima; const firma = rec.html.length + '|' + rec.cliente + '|' + rec.email + '|' + rec.telefono + '|' + rec.oggetto + '|' + rec.ville.map(v => v.id + v.prezzo).join(',');
        if (u && u.firma === firma && storico.some(x => x.id === u.id)) { const x = storico.find(y => y.id === u.id); rec.id = u.id; rec.tipi = Array.from(new Set((x.tipi || []).concat(tipo))); rec.quando = x.quando; ['esito', 'esitoIl', 'tipoContatto'].forEach(k => { if (x[k] !== undefined) rec[k] = x[k]; }); }
        else { rec.tipi = [tipo]; rec.esito = 'corso'; const c = contatti(storico).find(z => z.k === chiaveCli(rec)); if (c && c.tipo) rec.tipoContatto = c.tipo; }
        const id = await store.saveOfferta(rec); o.ultima = { id, firma }; saveUI();
      } catch (err) { console.warn('storico offerte', err); toast(err && err.code === 'permission-denied' ? 'Offerta non salvata nello storico: bisogna pubblicare la nuova regola di Firestore' : 'Offerta non salvata nello storico'); }
    }
    const TIPI = { word: 'Word', mail: 'Mail', whatsapp: 'WhatsApp', pdf: 'PDF' };
    const dataOra = iso => { try { const d = new Date(iso); return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };
    // report dei prezzi modificati nelle offerte rispetto a listino (affitto) e scheda villa / Impostazioni (servizi)
    let repPrezzi = false;
    const reportPrezzi = () => { const R = {}; const pc = (a, b) => b ? (a - b) / b * 100 : null;
      storico.forEach(x => (x.ville || []).forEach(v => { const r = R[v.id] = R[v.id] || { id: v.id, name: v.name, n: 0, mod: 0, d: [], srv: {} };
        r.n++; const stp = x.stato && x.stato.prezzi ? x.stato.prezzi[v.id] : undefined;
        if (typeof v.listino === 'number' && typeof v.affitto === 'number') { if (v.affitto !== v.listino) { r.mod++; r.d.push(pc(v.affitto, v.listino)); } }
        else if (stp !== undefined && String(stp).trim() !== '') r.mod++;
        (v.servizi || []).forEach(z => { if (typeof z.base !== 'number') return; const q = r.srv[z.k] = r.srv[z.k] || { label: z.label, n: 0, mod: 0, d: [] }; q.n++;
          if (typeof z.prezzo === 'number' && z.prezzo !== z.base) { q.mod++; q.d.push(pc(z.prezzo, z.base)); } }); }));
      const media = l => { const a = l.filter(n => typeof n === 'number'); if (!a.length) return ''; const m = a.reduce((t, n) => t + n, 0) / a.length; return ` (in media ${m > 0 ? '+' : ''}${Math.round(m)}%)`; };
      const L0 = Object.values(R).map(r => Object.assign(r, { srvMod: Object.values(r.srv).reduce((t, q) => t + q.mod, 0) })).filter(r => r.mod || r.srvMod)
        .sort((a, b) => (b.mod + b.srvMod) - (a.mod + a.srvMod) || a.name.localeCompare(b.name, 'it'));
      return `<section class="card off-rep"><h3>Prezzi modificati nelle offerte</h3>
        <p class="note">Quante volte hai cambiato nell'offerta l'affitto rispetto al listino della villa, o il prezzo di un servizio rispetto alla scheda villa / Impostazioni. Se una villa compare spesso, probabilmente il valore nella scheda va aggiornato. Le offerte salvate prima di oggi contano solo l'affitto (senza la differenza).</p>
        ${L0.length ? `<div class="tbl-wrap"><table class="prices"><thead><tr><th>Villa</th><th class="r">Offerte</th><th>Affitto modificato</th><th>Servizi modificati</th></tr></thead><tbody>
          ${L0.map(r => `<tr><td><a href="#villa-${encodeURIComponent(r.id)}"><b>${esc(r.name)}</b></a></td><td class="r">${r.n}</td>
            <td>${r.mod ? `<b>${r.mod}</b> su ${r.n}${media(r.d)}` : '<span class="note">mai</span>'}</td>
            <td>${Object.values(r.srv).filter(q => q.mod).map(q => `${esc(q.label)}: <b>${q.mod}</b> su ${q.n}${media(q.d)}`).join('<br>') || '<span class="note">mai</span>'}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="note">Nessun prezzo modificato nelle offerte salvate.</p>'}</section>`; };
    function drawStorico() {
      const box = $('#off-storico'); if (!box) return;
      $('#off-st-n').textContent = storico.length ? ` · ${storico.length}` : '';
      const q = cercaSt.trim().toLowerCase();
      const conta = {}; storico.forEach(x => { conta[esitoDi(x)] = (conta[esitoDi(x)] || 0) + 1; });
      const lista = storico.filter(x => (!fEsito || (fEsito === 'aperte' ? aperta(x) : esitoDi(x) === fEsito)) && (!q || [x.cliente, x.email, x.telefono, x.oggetto, x.periodo].concat((x.ville || []).map(v => v.name)).join(' ').toLowerCase().includes(q)));
      const gruppi = {}; lista.forEach(x => { const k = chiaveCli(x); (gruppi[k] = gruppi[k] || []).push(x); });
      const G = Object.entries(gruppi).map(([k, l]) => { l.sort((a, b) => String(b.quando).localeCompare(String(a.quando))); return { k, l, ultimo: l[0].quando }; }).sort((a, b) => String(b.ultimo).localeCompare(String(a.ultimo)));
      box.innerHTML = `<section class="card"><h2>Storico delle offerte</h2>
        <p class="note">Ogni offerta si salva da sola quando la copi per la mail, la mandi su WhatsApp o scarichi Word o PDF, divisa per cliente (email, poi telefono, poi nome). Da qui la rivedi, la ricopi o la riapri per modificarla.</p>
        <div class="off-tools"><input type="search" id="off-st-q" placeholder="Cerca cliente, email, telefono, villa o periodo" value="${esc(cercaSt)}"><button type="button" class="btn${repPrezzi ? ' primary' : ''}" id="off-st-rep">Prezzi modificati</button></div>
        ${repPrezzi ? reportPrezzi() : ''}
        <div class="off-chips" id="off-st-f">${[['', 'Tutte', storico.length], ['aperte', 'Da chiudere', storico.filter(aperta).length]].concat(ESITI.map(([k, t]) => [k, t, conta[k] || 0])).map(([k, t, n]) => `<button type="button" class="rp-chip${fEsito === k ? ' on' : ''}" data-fe="${k}">${t} <b>${n}</b></button>`).join('')}</div>
        ${G.length ? G.map(g => { const c = g.l.find(x => x.cliente) || g.l[0]; const em = g.l.find(x => x.email); const tl = g.l.find(x => x.telefono); const open = aperte[g.k] !== false;
          return `<details class="off-cli" data-g="${esc(g.k)}" ${open ? 'open' : ''}><summary><b>${esc(c.cliente || (em ? em.email : tl ? tl.telefono : 'Senza cliente'))}</b>${em && c.cliente ? ` <span class="note">${esc(em.email)}</span>` : ''}${tl && (c.cliente || em) ? ` <span class="note">${esc(tl.telefono)}</span>` : ''}<span class="note off-cli-n">${g.l.length} ${g.l.length === 1 ? 'offerta' : 'offerte'} · ultima ${esc(dataOra(g.ultimo))}</span></summary>
            ${g.l.map(x => `<div class="off-rec" data-rec="${esc(x.id)}">
              <div class="off-rec-h"><div><b>${esc(x.oggetto || x.periodo || '')}</b><small class="note">${esc(dataOra(x.quando))} · ${esc((x.tipi || []).map(t => TIPI[t] || t).join(' + '))} · ${esc(x.lingua === 'en' ? 'inglese' : 'italiano')}${x.creatoDa && x.creatoDa !== String(store.user || '').toLowerCase() ? ' · ' + esc(x.creatoDa) : ''}</small>
                <small class="off-rec-v">${(x.ville || []).map(v => `${esc(v.name)} <span class="note">${typeof v.prezzo === 'number' ? esc(S.money(v.prezzo)) : 'su richiesta'}</span>`).join(' · ')}</small></div>
                <div class="off-rec-b">${selEsito(x)}<button type="button" class="btn small" data-act="vedi">${aperte['r' + x.id] ? 'Chiudi' : 'Vedi'}</button><button type="button" class="btn small" data-act="copia">Copia per email</button><button type="button" class="btn small" data-act="riapri">Riapri</button>${ctx.openBooking && ctx.canEdit && ctx.canEdit() ? `<button type="button" class="btn small${(x.prenotazioni || []).length ? '' : ' primary'}" data-act="pren">${(x.prenotazioni || []).length ? 'Prenotata ✓' : 'Prenota'}</button>` : ''}<button type="button" class="btn small danger" data-act="del">Elimina</button></div></div>
              ${aperte['r' + x.id] ? `<div class="off-prev off-rec-prev">${x.html || '<p class="note">Anteprima non disponibile.</p>'}</div>` : ''}</div>`).join('')}
          </details>`; }).join('') : `<p class="note">${storico.length ? 'Nessuna offerta corrisponde alla ricerca.' : 'Ancora nessuna offerta salvata: compariranno qui quando copi una mail, mandi un WhatsApp o scarichi Word o PDF.'}</p>`}
      </section>`;
      const qi = $('#off-st-q'); qi.oninput = () => { cercaSt = qi.value; const pos = qi.selectionStart; drawStorico(); const n = $('#off-st-q'); n.focus(); n.setSelectionRange(pos, pos); };
      $$('.off-cli', box).forEach(d => d.addEventListener('toggle', () => { aperte[d.dataset.g] = d.open; }));
      $$('[data-fe]', box).forEach(b => b.onclick = () => { fEsito = b.dataset.fe; drawStorico(); });
      const rb = $('#off-st-rep'); if (rb) rb.onclick = () => { repPrezzi = !repPrezzi; drawStorico(); };
    }
    // esito di un'offerta (Storico e Contatti)
    const cambiaEsito = e => { const sl = e.target.closest('[data-esito]'); if (!sl) return; sl.className = 'off-esito es-' + sl.value;
      Promise.resolve(setEsito(store, sl.dataset.esito, sl.value)).then(() => toast('Offerta: ' + (ESITI.find(z => z[0] === sl.value) || [, ''])[1].toLowerCase()), err => toast('Non salvato: ' + (err && err.code === 'permission-denied' ? 'solo chi ha fatto l\'offerta o ha accesso completo' : (err && err.message || err)))); };
    $('#off-storico').addEventListener('change', cambiaEsito);

    /* ---------- contatti: tutti i clienti dello storico, da classificare come Lead o Prospect ---------- */
    function drawContatti() {
      const box = $('#off-contatti'); if (!box) return;
      const C = contatti(storico); const da = C.filter(c => !c.tipo).length;
      $('#off-ct-n').textContent = da ? ` · ${da} da classificare` : C.length ? ` · ${C.length}` : '';
      const q = cercaCt.trim().toLowerCase();
      const vis2 = C.filter(c => (!fTipo || (fTipo === 'da' ? !c.tipo : c.tipo === fTipo)) && (!q || [c.nome, c.email, c.tel].concat(c.l.flatMap(x => (x.ville || []).map(v => v.name))).join(' ').toLowerCase().includes(q)));
      const chip = (k, t, n) => `<button type="button" class="rp-chip${fTipo === k ? ' on' : ''}" data-ft="${k}">${t} <b>${n}</b></button>`;
      box.innerHTML = `<section class="card"><h2>Contatti</h2>
        <p class="note">Tutti i clienti a cui hai fatto un'offerta (dallo Storico). Segna per ognuno se è un <b>Lead</b> o un <b>Prospect</b>; ogni settimana un promemoria ti ricorda quelli ancora da classificare. Il tipo vale anche per le prossime offerte allo stesso cliente.</p>
        <div class="off-tools"><input type="search" id="off-ct-q" placeholder="Cerca nome, email, telefono o villa" value="${esc(cercaCt)}"><button type="button" class="btn" id="off-promo" title="Contatti da classificare e opzioni in corso">Promemoria</button></div>
        <div class="off-chips">${chip('', 'Tutti', C.length)}${chip('da', 'Da classificare', da)}${TIPI_C.map(([k, t]) => chip(k, t, C.filter(c => c.tipo === k).length)).join('')}</div>
        ${vis2.length ? `<div class="tbl-wrap"><table class="prices off-ct"><thead><tr><th>Cliente</th><th>Contatti</th><th>Offerte</th><th>Tipo</th></tr></thead><tbody>
          ${vis2.map(c => { const n = {}; c.l.forEach(x => { n[esitoDi(x)] = (n[esitoDi(x)] || 0) + 1; });
            return `<tr class="${c.tipo ? '' : 'off-ct-da'}"><td><b>${esc(c.nome || c.email || c.tel || 'Senza nome')}</b></td>
              <td>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}${c.email && c.tel ? '<br>' : ''}${c.tel ? (telN(c.tel) ? `<a href="https://wa.me/${telN(c.tel)}" target="_blank" rel="noopener">${esc(c.tel)}</a>` : esc(c.tel)) : ''}${!c.email && !c.tel ? '<span class="note">—</span>' : ''}</td>
              <td><a href="#" data-vedi-c="${esc(c.k)}">${c.l.length} ${c.l.length === 1 ? 'offerta' : 'offerte'}</a><small class="note"> · ultima ${esc(dataBreve(c.ultimo))}</small><br><small>${ESITI.filter(([k]) => n[k]).map(([k, t]) => `<span class="off-es-b es-${k}">${n[k]} ${t.toLowerCase()}</span>`).join(' ')}</small></td>
              <td>${segTipo(c)}</td></tr>`; }).join('')}
        </tbody></table></div>` : `<p class="note">${C.length ? 'Nessun contatto per questi filtri.' : 'Ancora nessun contatto: compariranno qui con le offerte salvate nello Storico.'}</p>`}
      </section>`;
      const qi = $('#off-ct-q'); qi.oninput = () => { cercaCt = qi.value; const pos = qi.selectionStart; drawContatti(); const nq = $('#off-ct-q'); nq.focus(); nq.setSelectionRange(pos, pos); };
    }
    $('#off-contatti').addEventListener('click', e => {
      if (e.target.closest('#off-promo')) { promemoria(ctx, true); return; }
      const f = e.target.closest('[data-ft]'); if (f) { fTipo = f.dataset.ft; drawContatti(); return; }
      const v = e.target.closest('[data-vedi-c]'); if (v) { e.preventDefault(); const c = contatti(storico).find(z => z.k === v.dataset.vediC); if (!c) return;
        cercaSt = c.email || c.tel || c.nome; fEsito = ''; o.tab = 'storico'; $$('#off-tabs button').forEach(z => z.classList.toggle('on', z.dataset.tab === 'storico')); $('#off-storico').hidden = false; $('#off-contatti').hidden = true; drawStorico(); saveUI(); window.scrollTo(0, 0); return; }
      const b = e.target.closest('[data-tipo]'); if (!b) return; const c = contatti(storico).find(z => z.k === b.closest('[data-tipo-c]').dataset.tipoC); if (!c) return;
      const tipo = c.tipo === b.dataset.tipo ? '' : b.dataset.tipo;
      setTipo(store, c, tipo).then(() => toast(tipo ? `${c.nome || c.email || c.tel}: ${tipo === 'lead' ? 'Lead' : 'Prospect'}` : 'Tipo tolto'), err => toast('Non salvato: ' + (err && err.code === 'permission-denied' ? 'solo chi ha fatto le offerte o ha accesso completo' : (err && err.message || err))));
    });
    /* offerta → prenotazione: si sceglie la villa tra quelle proposte e lo stato (Opzione, Confermato…), poi si apre la
       finestra della prenotazione già compilata (villa, date del periodo dell'offerta, cliente, prezzo) da controllare e salvare.
       Salvata, l'offerta ricorda la prenotazione (prenotazioni: [id]) e, se lo stato è confermato, diventa "Presa". */
    function daOffertaAPrenotazione(x) {
      const tar = (x.stato && x.stato.tariff) || x.tariffa || o.tariff, idx = x.stato && typeof x.stato.idx === 'number' ? x.stato.idx : null;
      const multi = Array.isArray(x.periodi) && x.periodi.length > 1;
      const vl = multi ? x.periodi.flatMap((q, pi) => (q.ville || []).map(r => { const v = data().villas.find(z => z.id === r.id); const p = v && typeof q.idx === 'number' ? perAt(v, q.tariffa, q.idx) : null; return { r, v, p, pi, key: pi + '|' + r.id, occ: r.disp === false }; })).filter(z => z.v)
        : (x.ville || []).map(r => { const v = data().villas.find(z => z.id === r.id); const p = v && idx != null ? perAt(v, tar, idx) : null; return { r, v, p, pi: 0, key: '0|' + r.id }; }).filter(z => z.v);
      if (!vl.length) { toast('Le ville di questa offerta non ci sono più'); return; }
      const fatte = (x.prenotazioni || []).map(id => data().bookings.find(bk => bk.id === id)).filter(Boolean);
      const stList = (ctx.stati ? ctx.stati() : []).filter(z => z.key !== 'owner');
      const d = $('#dlg');
      d.innerHTML = `<form class="dlg" id="op-form"><h3>Trasforma in prenotazione</h3>
        <p class="note">${esc(x.cliente || x.email || x.telefono || 'Cliente')} · ${esc(x.periodo || '')}</p>
        ${fatte.length ? `<div class="warn">Da questa offerta c'è già ${fatte.length === 1 ? 'una prenotazione' : fatte.length + ' prenotazioni'}: ${fatte.map(bk => esc((data().villas.find(v => v.id === bk.villaId) || {}).name || '') + ' · ' + esc(S.dm(bk.from)) + ' → ' + esc(S.dm(bk.to))).join(', ')}.</div>` : ''}
        <section class="dsec sec-date"><h4>Villa</h4><div class="op-ville">
          ${vl.map((z, i) => `<label class="flag"><input type="radio" name="op-v" value="${esc(z.key)}" ${i === 0 ? 'checked' : ''}><span><b>${esc(z.v.name)}</b><small>${multi ? 'Periodo ' + (z.pi + 1) + ' · ' : ''}${z.p ? esc(S.dm(z.p.from)) + ' → ' + esc(S.dm(z.p.to)) : 'date da scegliere'} · ${typeof z.r.prezzo === 'number' ? esc(S.money(z.r.prezzo)) : 'prezzo su richiesta'}${z.occ ? ' · era occupata' : ''}</small></span></label>`).join('')}</div></section>
        <section class="dsec sec-st"><h4>Stato</h4><div class="seg" id="op-st">${stList.map(z => `<button type="button" data-st="${esc(z.key)}" class="${z.key === 'opzione' ? 'on' : ''}">${esc(z.label)}</button>`).join('')}</div>
          <p class="note">Nella finestra che si apre controlli date, prezzo e servizi prima di salvare. L'affitto è quello dell'offerta senza i servizi; i servizi dell'offerta si spuntano da soli, ognuno con il suo prezzo di vendita (a carico del cliente) o la scritta a carico di Esmeralda / del proprietario.</p></section>
        <div class="foot"><button type="button" class="btn" id="op-no">Annulla</button><button type="submit" class="btn primary">Continua</button></div></form>`;
      let stato = stList.some(z => z.key === 'opzione') ? 'opzione' : (stList[0] || {}).key || 'occupato';
      $$('#op-st button', d).forEach(bt => bt.onclick = () => { stato = bt.dataset.st; $$('#op-st button', d).forEach(z => z.classList.toggle('on', z === bt)); });
      $('#op-no').onclick = () => d.close();
      $('#op-form').onsubmit = ev => { ev.preventDefault();
        const z = vl.find(y => y.key === (d.querySelector('[name="op-v"]:checked') || {}).value) || vl[0]; d.close();
        const from = z.p ? z.p.from : S.iso(new Date()), to = z.p ? z.p.to : S.iso(new Date(Date.now() + 7 * 864e5));
        // affitto senza i servizi: totale dell'offerta − prezzi di vendita dei servizi a carico del cliente (a parte o compresi nel listino)
        const sp = Array.isArray(z.r.srvPren) ? z.r.srvPren : null, base = ['pulizia', 'cuoco', 'transfer'];
        const srvPre = {}; let venSrv = 0;
        if (sp) { srvPre.serviziDett = {}; srvPre.servizi = [];
          sp.forEach(q => { if (base.includes(q.k)) srvPre[q.k] = true; else srvPre.servizi.push(q.k);
            srvPre.serviziDett[q.k] = { carico: q.carico, incluso: q.carico !== 'parte', acquisto: null, vendita: q.vendita, quota: q.carico === 'parte' ? (q.quota === 'separato' ? 'separato' : 'totale') : null, orePreviste: q.ore || null, ore: typeof q.oreH === 'number' ? q.oreH : null, note: q.parte || '' }; if (typeof q.vendita === 'number') venSrv += q.vendita; }); }
        const tot = typeof z.r.prezzo === 'number' ? z.r.prezzo : null, aff = tot == null ? undefined : sp ? Math.max(0, tot - venSrv) : tot;
        ctx.openBooking({ villaId: z.v.id, from, to,
          pre: Object.assign({ cliente: x.cliente || '', telefono: x.telefono || null, email: x.email || null, leader: x.cliente || x.telefono ? { nome: x.cliente || '', tel: x.telefono || '' } : null, ospiti: (() => { const a = x.stato ? Object.values(x.stato.srvOsp || {}).map(Number).filter(n => n > 0) : []; return a.length ? Math.max(...a) : x.stato && Number(x.stato.ospiti) > 0 ? Number(x.stato.ospiti) : null; })(), status: stato, prezzoVendita: aff, ...((() => { const id = x.agenziaId || (x.stato && x.stato.agenziaId); const a = id && (st.agenzie || []).find(y => y && y.id === id); return a ? { agenziaId: a.id, agenziaPerc: Number(a.perc) || 0 } : {}; })()), vociOfferta: Array.isArray(z.r.voci) ? z.r.voci : undefined, note: `Da offerta del ${dataBreve(x.quando)}${x.email ? ' · ' + x.email : ''}${x.telefono ? ' · ' + x.telefono : ''}` }, srvPre),
          onSaved: bk => { const patch = { prenotazioni: Array.from(new Set((x.prenotazioni || []).concat(bk.id))) };
            const conf = (ctx.stati ? ctx.stati() : []).find(s0 => s0.key === bk.status);
            if (bk.status === 'confermato' || bk.status === 'occupato' || (conf && /conferm/i.test(conf.label))) { patch.esito = 'presa'; patch.esitoIl = new Date().toISOString(); }
            else if (bk.status === 'opzione' || (conf && /opzion/i.test(conf.label))) { patch.esito = 'opzione'; patch.esitoIl = new Date().toISOString(); }
            Promise.resolve(store.updateOfferta(x.id, patch)).then(() => toast(patch.esito ? 'Prenotazione inserita: offerta segnata come ' + (patch.esito === 'opzione' ? 'in opzione' : 'presa') : 'Prenotazione inserita e collegata all\'offerta'), () => {}); } });
      };
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    }
    $('#off-storico').addEventListener('click', async e => {
      const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('[data-rec]').dataset.rec; const x = storico.find(y => y.id === id); if (!x) return;
      if (b.dataset.act === 'vedi') { aperte['r' + id] = !aperte['r' + id]; drawStorico(); }
      if (b.dataset.act === 'copia') { const txt = (() => { const d = document.createElement('div'); d.innerHTML = x.html || ''; return d.innerText; })();
        try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([x.html || ''], { type: 'text/html' }), 'text/plain': new Blob([txt], { type: 'text/plain' }) })]); toast('Offerta copiata: incollala in Gmail'); } catch (_) { toast('Il browser non ha permesso di copiare'); } }
      if (b.dataset.act === 'pren') { daOffertaAPrenotazione(x); return; }
      if (b.dataset.act === 'riapri') { if (!(await (window.SDBConferma ? window.SDBConferma : t => Promise.resolve(confirm(t)))("L'offerta che stai preparando verrà sostituita da questa.", { titolo: "Riaprire l'offerta?", ok: 'Riapri' }))) return;
        Object.keys(o).forEach(k => { if (!['tab', 'q', 'f', 'fOpen', 'persOpen'].includes(k)) delete o[k]; }); Object.assign(o, JSON.parse(JSON.stringify(x.stato || {})), { tab: 'nuova', ultima: null }); saveUI(); mount(main, ctx); }
      if (b.dataset.act === 'del') { if (!(await (window.SDBConferma ? window.SDBConferma : t => Promise.resolve(confirm(t)))('L\'offerta verrà tolta dallo storico.', { titolo: "Eliminare l'offerta?", ok: 'Elimina', danger: true }))) return; try { await store.deleteOfferta(id); toast('Offerta eliminata'); } catch (err) { toast('Errore: ' + (err && err.message || err)); } }
    });
    // le scelte fatte nell'offerta (servizi tolti, prezzi cambiati…) valgono solo per l'offerta in corso: Ricomincia le azzera
    $('#off-reset').addEventListener('click', async () => { if (!(await (window.SDBConferma ? window.SDBConferma : t => Promise.resolve(confirm(t)))("Cliente, ville, prezzi, servizi e testi dell'offerta in corso tornano quelli di partenza. Le offerte già inviate restano nello storico.", { titolo: 'Ricominciare da zero?', ok: 'Ricomincia' }))) return;
      Object.keys(o).forEach(k => { if (!['tab', 'q', 'f', 'fOpen', 'persOpen', 'tariff', 'lingua', 'nFoto', 'firma', 'stile', 'soloLibere'].includes(k)) delete o[k]; }); o.tab = 'nuova'; saveUI(); mount(main, ctx); toast('Nuova offerta'); });
    $('#off-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; o.tab = b.dataset.tab; $$('#off-tabs button').forEach(z => z.classList.toggle('on', z === b)); $('#off-storico').hidden = o.tab !== 'storico'; $('#off-contatti').hidden = o.tab !== 'contatti'; $('#off-editor').hidden = ['storico', 'contatti'].includes(o.tab); saveUI(); window.scrollTo(0, 0); });
    if (store.listenOfferte) {
      if (window.__sdbOffOff) { try { window.__sdbOffOff(); } catch (_) {} }
      window.__sdbOffOff = store.listenOfferte(l => { storico = l; drawStorico(); drawContatti(); }, err => { $('#off-storico').innerHTML = `<section class="card"><h2>Storico delle offerte</h2><div class="warn err">${err && err.code === 'permission-denied' ? 'Per lo storico bisogna pubblicare la nuova regola di Firestore (offerte).' : 'Errore: ' + esc(err && err.message || err)}</div></section>`; });
    } else { $('#off-tabs [data-tab="storico"]').hidden = true; $('#off-tabs [data-tab="contatti"]').hidden = true; }
    $('#off-copy').addEventListener('click', async () => {
      if (!pronto()) return; const btn = $('#off-copy'); btn.disabled = true;
      try {
        const html = await htmlMail();
        const txt = (() => { const d = document.createElement('div'); d.innerHTML = html; return d.innerText; })();
        let ok = false;
        try { if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([txt], { type: 'text/plain' }) })]); ok = true; } } catch (_) {}
        if (!ok) {
          // ripiego: seleziono l'anteprima e uso il comando Copia del browser
          const box = document.createElement('div'); box.innerHTML = html; box.style.cssText = 'position:fixed;left:-9999px;top:0;width:640px'; box.contentEditable = 'true'; document.body.appendChild(box);
          const r = document.createRange(); r.selectNodeContents(box); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ok = document.execCommand('copy'); s.removeAllRanges(); box.remove();
        }
        const nb = ok && o.brochure && store.listBrochure ? await scaricaBro() : 0;
        if (ok) salvaStorico('mail', html);
        msg(ok ? `<div class="warn ok">Offerta copiata. Ora premi <b>Apri Gmail</b> e incolla nel testo del messaggio.${nb ? ` Poi trascina nella mail ${nb === 1 ? 'la brochure scaricata' : `le ${nb} brochure scaricate`} (cartella Download).` : ''}</div>` : '<div class="warn err">Il browser non ha permesso di copiare: usa Scarica Word e allega il documento.</div>');
      } catch (x) { msg(`<div class="warn err">Non riuscito: ${esc(x.message || x)}</div>`); }
      btn.disabled = false;
    });
    $('#off-nv').addEventListener('click', e => { const b = e.target.closest('[data-nv]'); if (!b) return; o.nomeV = ['codice', 'entrambi'].includes(b.dataset.nv) ? b.dataset.nv : 'nome'; $$('#off-nv button').forEach(x => x.classList.toggle('on', x === b)); const wb = $('#off-wb'), wba = $('#off-wba'); wb.disabled = conCod(); wba.disabled = !conCod(); wb.checked = !!o.linkWB && !conCod(); wba.checked = !!o.linkWBA && conCod(); wb.closest('label').classList.toggle('off-dis', conCod()); wba.closest('label').classList.toggle('off-dis', !conCod()); pdfPronto = null; save(); updBro(); });
    $('#off-wb').addEventListener('change', e => { o.linkWB = e.target.checked; save(); });
    $('#off-wba').addEventListener('change', e => { o.linkWBA = e.target.checked; save(); });
    if ($('#off-bro')) $('#off-bro').addEventListener('change', e => { o.brochure = e.target.checked; save(); updBro(); });
    if ($('#off-bro-dl')) $('#off-bro-dl').addEventListener('click', async () => {
      if (!pronto()) return; const btn = $('#off-bro-dl'); btn.disabled = true;
      const n = await scaricaBro();
      msg(n ? `<div class="warn ok">${n} ${n === 1 ? 'brochure scaricata' : 'brochure scaricate'}: trascinale dalla cartella Download nella mail.</div>` : '<div class="warn err">Nessuna brochure per le ville scelte: caricale nella scheda di ogni villa.</div>');
      btn.disabled = false;
    });
    // WhatsApp, messaggio di testo: apre la chat del cliente (o la scelta del contatto) con l'offerta già scritta; il testo resta anche negli appunti
    $('#off-wa-txt').addEventListener('click', () => {
      if (!pronto()) return; const t = testoWA();
      try { navigator.clipboard && navigator.clipboard.writeText(t).catch(() => {}); } catch (_) {}
      apriWA(t); salvaStorico('whatsapp');
      msg(`<div class="warn ok">WhatsApp aperto con l'offerta già scritta${telWA(o.tel) ? '' : ': scegli il contatto'}. Controlla e premi Invia. Il testo è anche negli appunti, se servisse incollarlo.${o.brochure ? ' Per le brochure usa <b>WhatsApp → PDF</b> dal telefono, oppure Scarica brochure e trascinale nella chat.' : ''}</div>`);
    });
    // PDF: prima si prepara (foto comprese), poi un tasto lo manda: dal telefono con Condividi (PDF e brochure già allegati),
    // dal computer si scarica e si apre WhatsApp con due righe di accompagnamento
    let pdfPronto = null;
    async function preparaPdf(btn) {
      if (!pronto()) return null; btn.disabled = true;
      try {
        const blob = await pdfOfferta(t => msg(`<p class="note">${esc(t)}</p>`));
        const file = new File([blob], nomeFile() + '.pdf', { type: 'application/pdf' });
        const bro = [];
        if (o.brochure && store.listBrochure) for (const v of scelte()) { const b = broScelta(await broDi(v.id), v); if (!b) continue; msg(`<p class="note">Preparo la brochure di ${esc(v.name)}…</p>`);
          try { const bl = await store.getBrochure(b); bro.push(new File([bl], conCod() && codOf(v) ? codOf(v) + '.pdf' : (b.nome || (v.name + '.pdf')), { type: 'application/pdf' })); } catch (_) {} }
        pdfPronto = { file, bro }; salvaStorico('pdf'); return pdfPronto;
      } catch (x) { msg(`<div class="warn err">PDF non riuscito: ${esc(x.message || x)}</div>`); return null; }
      finally { btn.disabled = false; }
    }
    const mb = n => (n / 1e6).toFixed(1).replace('.', ',') + ' MB';
    $('#off-pdf').addEventListener('click', async () => {
      const r = await preparaPdf($('#off-pdf')); if (!r) return;
      X.scarica(r.file.name, r.file); msg(`<div class="warn ok">PDF scaricato (${mb(r.file.size)}).</div>`);
    });
    $('#off-wa-pdf').addEventListener('click', async () => {
      const r = await preparaPdf($('#off-wa-pdf')); if (!r) return;
      const files = [r.file].concat(r.bro);
      const condividi = !!(navigator.canShare && (() => { try { return navigator.canShare({ files }); } catch (_) { return false; } })());
      msg(`<div class="warn ok">PDF pronto: ${r.file.name} (${mb(r.file.size)})${r.bro.length ? ` + ${r.bro.length} brochure` : ''}.
        <div class="off-wa-go"><button type="button" class="btn primary off-wa" id="off-wa-send">${condividi ? 'Invia su WhatsApp' : 'Scarica e apri WhatsApp'}</button></div>
        <small>${condividi ? 'Si apre la scelta dell\'app: scegli WhatsApp e il contatto. Il PDF' + (r.bro.length ? ' e le brochure arrivano' : ' arriva') + ' con due righe di accompagnamento.' : 'Il PDF' + (r.bro.length ? ' e le brochure si scaricano' : ' si scarica') + ' nella cartella Download e si apre WhatsApp con due righe già scritte: trascina i file nella chat e invia.'}</small></div>`);
      $('#off-wa-send').addEventListener('click', async () => {
        const breve = testoBreve();
        if (condividi) { try { await navigator.share({ files, text: breve }); } catch (err) { if (err && err.name !== 'AbortError') toast('Condivisione non riuscita: ' + (err.message || err)); } return; }
        apriWA(breve); X.scarica(r.file.name, r.file); r.bro.forEach((f, k) => setTimeout(() => X.scarica(f.name, f), 600 * (k + 1)));
      });
    });
    $('#off-gmail').addEventListener('click', () => {
      const u = `https://mail.google.com/mail/?view=cm&fs=1${o.email ? '&to=' + encodeURIComponent(o.email) : ''}&su=${encodeURIComponent(oggettoMail())}`;
      window.open(u, '_blank', 'noopener');
    });
  }

  /* ---------- promemoria settimanale (all'apertura dell'app, al massimo una volta ogni 7 giorni su questo dispositivo) ----------
   * contatti ancora da classificare (Lead/Prospect) e opzioni in corso */
  const SETTIMANA = 7 * 864e5;
  const chiavePromo = u => 'sdb-off-promemoria:' + String(u || '').toLowerCase();
  function promemoria(ctx, forza) {
    const { store, toast, ui, saveUI } = ctx;
    if (!store.listenOfferte || !store.updateOfferta) return;
    let last = 0; try { last = Number(localStorage.getItem(chiavePromo(store.user))) || 0; } catch (_) {}
    if (!forza && Date.now() - last < SETTIMANA) return;
    let stop = null, fatto = false;
    stop = store.listenOfferte(l => { if (fatto) return; fatto = true; setTimeout(() => { try { stop && stop(); } catch (_) {} }); mostra(l); }, () => {});
    function mostra(l) {
      const C = contatti(l).filter(c => !c.tipo);
      const O = []; // le offerte non prese né perse non sono più nel promemoria (v262, scelta del proprietario): l'esito si cambia nello Storico
      const OP = ctx.opzioni ? ctx.opzioni() : [], oggi = new Date().toISOString().slice(0, 10), dm = x => x ? x.slice(8, 10) + '/' + x.slice(5, 7) + '/' + x.slice(0, 4) : '';
      if (!C.length && !O.length && !OP.length) { if (forza) toast('Niente da aggiornare: contatti classificati e nessuna opzione in corso'); return; }
      try { localStorage.setItem(chiavePromo(store.user), String(Date.now())); } catch (_) {}
      const MAX = 25;
      let d = document.getElementById('dlg-promo'); if (!d) { d = document.createElement('dialog'); d.id = 'dlg-promo'; d.className = 'dlg-conf dlg-promo'; document.body.appendChild(d); }
      d.innerHTML = `<form class="dlg" method="dialog"><h3>Promemoria della settimana</h3>
        ${OP.length ? `<h4>Opzioni in corso <span class="note">${OP.length}</span></h4><div class="promo-l">${OP.map(x => { const sc = x.scad, cl = !sc ? '' : sc < oggi ? 'opz-scaduta' : sc <= new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10) ? 'opz-vicina' : '';
          return `<div class="promo-r ${cl}"><div><b>${escH(x.villa)}</b><small class="note">${escH([x.cliente, dm(x.from) + ' → ' + dm(x.to), x.stato].filter(Boolean).join(' · '))}</small></div><span class="opz-sc">${sc ? (sc < oggi ? 'scaduta il ' : 'scade il ') + escH(dm(sc)) : 'senza scadenza'}</span>${ctx.openBooking ? `<button type="button" class="btn small" data-oapri="${escH(x.id)}">Apri</button>` : ''}</div>`; }).join('')}</div>` : ''}
        ${C.length ? `<h4>Contatti da classificare <span class="note">${C.length}</span></h4><div class="promo-l">${C.slice(0, MAX).map(c => `<div class="promo-r"><div><b>${escH(c.nome || c.email || c.tel || 'Senza nome')}</b><small class="note">${escH([c.email, c.tel].filter(Boolean).join(' · '))}${c.email || c.tel ? ' · ' : ''}${c.l.length} ${c.l.length === 1 ? 'offerta' : 'offerte'}</small></div>${segTipo(c)}</div>`).join('')}${C.length > MAX ? `<p class="note">… e altri ${C.length - MAX} nella pagina Contatti.</p>` : ''}</div>` : ''}
        ${O.length ? `<h4>Offerte non ancora prese o perse <span class="note">${O.length}</span></h4><div class="promo-l">${O.slice(0, MAX).map(x => `<div class="promo-r"><div><b>${escH(x.cliente || x.email || x.telefono || 'Senza cliente')}</b><small class="note">${escH(dataBreve(x.quando))} · ${escH(x.periodo || x.oggetto || '')}${(x.ville || []).length ? ' · ' + escH(x.ville.map(v => v.name).join(', ')) : ''}</small></div>${selEsito(x)}</div>`).join('')}${O.length > MAX ? `<p class="note">… e altre ${O.length - MAX} nello Storico.</p>` : ''}</div>` : ''}
        <div class="foot"><button type="button" class="btn" data-dopo="1" title="La finestra si chiude e ricompare la prossima volta che apri l'app">Ricordamelo alla prossima apertura</button><button type="button" class="btn" data-vai="contatti">Apri Contatti</button><button type="button" class="btn" data-vai="storico">Apri Storico</button><button type="button" class="btn primary" data-chiudi="1">Fatto</button></div></form>`;
      const chiudi = () => { try { d.close(); } catch (_) { d.removeAttribute('open'); } };
      const errore = err => toast('Non salvato: ' + (err && err.code === 'permission-denied' ? 'solo chi ha fatto l\'offerta o ha accesso completo' : (err && err.message || err)));
      d.onclick = e => {
        if (e.target === d) { chiudi(); return; }
        if (e.target.closest('[data-chiudi]')) { chiudi(); return; }
        const ap = e.target.closest('[data-oapri]'); if (ap) { chiudi(); ctx.openBooking({ id: ap.dataset.oapri }); return; }
        // rimanda: tolgo la data dell'ultimo promemoria, così ricompare alla prossima apertura dell'app
        if (e.target.closest('[data-dopo]')) { try { localStorage.removeItem(chiavePromo(store.user)); } catch (_) {} chiudi(); toast('Te lo ricordo alla prossima apertura'); return; }
        const v = e.target.closest('[data-vai]'); if (v) { chiudi(); ui.off = Object.assign(ui.off || {}, { tab: v.dataset.vai }); saveUI();
          if (location.hash === '#offerte') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = 'offerte'; return; }
        const b = e.target.closest('[data-tipo]'); if (!b) return; const c = C.find(z => z.k === b.closest('[data-tipo-c]').dataset.tipoC); if (!c) return;
        const tipo = c.tipo === b.dataset.tipo ? '' : b.dataset.tipo; c.tipo = tipo;
        b.parentNode.querySelectorAll('button').forEach(z => z.classList.toggle('on', z.dataset.tipo === tipo));
        setTipo(store, c, tipo).catch(errore);
      };
      d.onchange = e => { const sl = e.target.closest('[data-esito]'); if (!sl) return; sl.className = 'off-esito es-' + sl.value; Promise.resolve(setEsito(store, sl.dataset.esito, sl.value)).catch(errore); };
      d.oncancel = ev => { ev.preventDefault(); chiudi(); };
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    }
  }

  window.SDBOfferte = { mount, promemoria };
})();
