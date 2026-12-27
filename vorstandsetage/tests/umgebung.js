// NUR FÜR TESTS: ersetzt die Claude-Umgebung durch eine lokale Nachbildung. Wird nie veröffentlicht.
(() => {
  const o = window.__opt || {}, T = window.__t = { rufe: [], gleich: 0, max: 0, abbrueche: 0, gesprochen: [], dateien: [] };
  if (!o.arbeiter && !localStorage.getItem('db')) localStorage.setItem('db', JSON.stringify({ 'data/users/u_test/einstellungen': { arbeiter: 0 } })); // Ältere Abläufe prüfen den Denker allein.
  const lies = () => JSON.parse(localStorage.getItem('db') || '{}'), schreib = d => localStorage.setItem('db', JSON.stringify(d));
  const snap = (p, v) => ({ id: p.split('/').pop(), exists: v !== undefined, data: () => v });
  const doc = p => { if (p.split('/').length % 2) throw new TypeError('Pfad ' + p); return { get: async () => snap(p, lies()[p]), set: async v => { if (JSON.stringify(v).length > 262144) throw { code: 'invalid_argument' }; const d = lies(); d[p] = v; schreib(d); }, delete: async () => { const d = lies(); delete d[p]; schreib(d); } }; };
  const db = { doc, collection: c => { if (!(c.split('/').length % 2)) throw new TypeError('Pfad ' + c); return { doc: i => doc(c + '/' + i), limit() { return this; }, get: async () => ({ docs: Object.entries(lies()).filter(([p]) => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/')).map(([p, v]) => snap(p, v)) }) }; } };
  const warte = (ms, s) => new Promise((r, x) => { const t = setTimeout(r, ms), ab = () => { clearTimeout(t); T.abbrueche++; x({ code: 'cancelled', text: 'Teil' }); }; if (s?.aborted) return ab(); s?.addEventListener('abort', ab); });
  const ruf = async (ein, op) => {
    const p = typeof ein === 'string' ? ein : ein.map(m => m.content).join('\n'); T.rufe.push({ p, web: !!op.webSearch, tief: op.modelTier, modell: op.model, werkzeug: op.tools?.[0]?.name }); T.gleich++; T.max = Math.max(T.max, T.gleich);
    try {
      await warte(window.__ms ?? 60, op.signal); if (window.__fehler) { const c = window.__fehler; window.__fehler = 0; throw { code: c }; }
      const wer = p.match(/^Du bist ([^,]+),/)?.[1] || '?'; let text;
      if (p.startsWith('Du bist ein Arbeiter')) { const typ = p.match(/\((\p{L}+)\)/u)[1]; if (window.__ausfall === typ) throw { code: 'upstream_error' }; text = `Fund von ${typ} ${T.rufe.length} <img src=x onerror="window.__xss=1">` + (op.tools ? ' ' + await op.tools[0].execute({ zeilen: ['a = 25 * 0.6', 'b = a * 7'] }) : ''); }
      else if (p.includes('JETZT NUR SCHRITT 1')) text = JSON.stringify({ ansatz: 'Es hängt am Preis', arbeiter: window.__arbeiter || [{ typ: 'sucher', auftrag: 'Suche Anbieter' }, { typ: 'sucher', auftrag: 'Suche Preise' }, { typ: 'rechner', auftrag: 'Rechne drei Fälle' }, { typ: 'pruefer', auftrag: 'Prüfe die Funde', nach: [0, 1] }, { typ: 'schreiber', auftrag: 'Schreibe die Übersicht', material: true, nach: [3] }, { typ: 'sucher', auftrag: 'Sechster, zu viel' }] });
      else if (Array.isArray(ein) && window.__aktion) text = 'Gefunden: Der Markt ist **umkämpft**, eine Nische ist offen.\n\n===AKTION===\n' + JSON.stringify(window.__aktion);
      else if (Array.isArray(ein)) text = `Ich widerspreche. Antwort von ${wer}. <img src=x onerror="window.__xss=1">`;
      else if (p.includes('"schritte"')) text = JSON.stringify({ schritte: [{ person: 'recherche', auftrag: 'Suche Belege', braucht: [] }, { person: 'finanzen', auftrag: 'Rechne durch', braucht: [] }, { person: 'vorsitz', auftrag: 'Fasse zusammen', braucht: [0, 1] }], meilensteine: ['Entscheidung liegt vor'] });
      else if (p.includes('"personen"')) text = JSON.stringify({ personen: [...p.matchAll(/<beitrag person="([^"]+)"/g)].map((m, i) => ({ person: m[1], noten: { wert: 9 - i, qualitaet: 8 }, grund: 'Belegter Nutzen' })) });
      else text = `**Ergebnis von ${wer}** ${T.rufe.length}\n\n- Punkt <script>window.__xss=1</script>\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n===AKTE===\n` + JSON.stringify({ kurz: `Kernaussage ${wer}`, sicherheit: 'mittel', annahmen: ['Annahme'], offen: [], lehre: `Lehre-${wer}`, urteil: 'nachbessern', dissens: [{ wer: 'Albrecht Thorn', punkt: 'Zu teuer' }], anfragen: window.__anfrage ? [{ an: window.__anfrage, auftrag: `Folgeauftrag ${T.rufe.length}`, grund: 'Lücke' }] : [] });
      op.onText?.({ text: text.slice(0, 40), delta: text.slice(0, 40) }); await warte((window.__ms ?? 60) / 2, op.signal); op.onText?.({ text, delta: text.slice(40) });
      return { text, truncated: false, modelTierApplied: op.modelTier, ...(op.model ? { modelApplied: op.model } : {}), ...(op.webSearch ? { sources: [{ url: 'https://example.org/a', title: 'Quelle A' }, { url: 'javascript:alert(1)', title: 'Böse' }] } : {}) };
    } finally { T.gleich--; }
  };
  const sample = Object.assign(ruf, { json: async (e, op) => JSON.parse((await ruf(e, op)).text), limits: async () => ({ maxPromptBytes: 262144, webSearch: { maxSearches: 5 }, tools: { maxCount: 8 }, modelTiers: ['default', 'complex', 'quick', 'inherit'] }) });
  const h = {}, dik = { start: async () => { h.s?.({ state: 'listening' }); setTimeout(() => h.f?.({ text: ' diktierter Text' }), 20); }, stop: async () => h.s?.({ state: 'idle', reason: 'stopped' }), onFinal: f => { h.f = f; }, onPartial() {}, onState: f => { h.s = f; } };
  const tts = { speak: async l => { T.gesprochen.push(l); }, stop: async () => {}, pause: async () => {}, resume: async () => {}, onState() {}, setRate() {} };
  const n = { sample: o.ohneKi ? null : sample, db, user: { id: async () => 'u_test' }, dictation: o.ohneTon ? null : dik, tts: o.ohneTon ? null : tts, downloads: { save: async f => { T.dateien.push(f); return { status: 'saved' }; } } };
  window.claude = { use: async k => n[k] ?? null };
})();
