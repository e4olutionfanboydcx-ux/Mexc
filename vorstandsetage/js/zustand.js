// Gemeinsamer Zustand und dauerhafter Speicher. Alles liegt im privaten Bereich des angemeldeten Nutzers (data/users/<id>).
import { TEAM } from './team.js';
import { LIMITS, uid, tag } from './kern.js';
export const LISTEN = ['agenten', 'projekte', 'aufgaben', 'sitzungen', 'vorschlaege', 'toepfe', 'konto', 'chat', 'tage'];
export const S = {
  phase: 'laden', hinweis: '', e: {}, mem: {},
  agenten: [], projekte: [], aufgaben: [], sitzungen: [], vorschlaege: [], toepfe: [], konto: [], chat: [], tage: [],
  ki: null, kiStand: 'wartet', suche: false, werkzeuge: false, stufen: null, tts: null, mikro: null, speichern: null,
};
export const ui = { entwurf: {}, sicher: '', offen: {}, messung: null };
const RUF = new Set(); export const beiAenderung = f => RUF.add(f); export const melde = () => RUF.forEach(f => f());
export const limits = () => ({ ...LIMITS, ...S.e.limits });

let db = null, basis = '', plaetze = 4; const schlange = [];
// Höchstens vier Schreibvorgänge zugleich, damit große Importe den Speicher nicht überlasten.
const platz = () => plaetze > 0 ? (plaetze--, Promise.resolve()) : new Promise(r => schlange.push(r)), raeume = () => schlange.length ? schlange.shift()() : plaetze++;
const ort = l => `${basis}/lists/${l}`, laeuft = new Map();
/** Pro Dokument nur ein Schreibvorgang zugleich; der letzte Stand gewinnt. */
function schreibe(pfad, daten) {
  if (!db) return; const w = laeuft.get(pfad); if (w) { w.naechst = daten; return; }
  const z = { naechst: null }; laeuft.set(pfad, z);
  (async () => {
    await platz(); let d = z.naechst ?? daten;
    while (d !== undefined && d !== null) {
      z.naechst = null; const k = d === LOESCHEN ? null : JSON.parse(JSON.stringify(d));
      for (let v = 0; ; v++) try { await (k ? db.doc(pfad).set(k) : db.doc(pfad).delete()); if (S.hinweis === NICHT) { S.hinweis = ''; melde(); } break; }
      catch (e) { if ((e?.code === 'unavailable' && !v) || (e?.code === 'resource_exhausted' && v < 4)) { await new Promise(r => setTimeout(r, 700 * (v + 1) + Math.random() * 600)); continue; } S.hinweis = e?.code === 'quota_exceeded' ? 'Der Speicher ist voll. Exportiere alte Projekte und lösche sie.' : NICHT; melde(); break; }
      d = z.naechst;
    }
    laeuft.delete(pfad); raeume();
  })();
}
const LOESCHEN = Symbol('weg'), NICHT = 'Die letzte Änderung wurde nicht gespeichert.';
export const merke = (liste, o) => { const l = liste.startsWith('mem-') ? (S.mem[liste.slice(4)] ??= []) : S[liste]; if (!l.includes(o)) l.push(o); schreibe(`${ort(liste)}/${o.id}`, o); return o; };
export const vergiss = (liste, o) => { const l = liste.startsWith('mem-') ? S.mem[liste.slice(4)] : S[liste]; const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); schreibe(`${ort(liste)}/${o.id}`, LOESCHEN); };
export const merkeE = (aend = {}) => { Object.assign(S.e, aend); schreibe(`${basis}/einstellungen`, { ...S.e }); };

export const team = () => {
  const ae = new Map(S.agenten.map(a => [a.id, a]));
  return [...TEAM.map(a => ({ version: 1, web: true, ...a, ...ae.get(a.id) })), ...S.agenten.filter(a => a.eigen).map(a => ({ web: true, stimme: 'buttery', version: 1, ...a }))].filter(a => !a.entfernt);
};
export const person = id => team().find(a => a.id === id) || (id === 'archiv' ? null : { ...(TEAM.find(a => a.id === id) || S.agenten.find(a => a.id === id) || { name: 'Ehemalige Rolle', rolle: '', kurz: '' }), id });
export const finde = (l, id) => S[l].find(x => x.id === id);
export function heute() { const id = tag(); return finde('tage', id) || { id, n: 0, per: {}, ein: 0, aus: 0, log: [] }; }
export function protokolliere(art, text, x = {}) {
  const h = heute(); h.log.push({ t: Date.now(), art, text: String(text).slice(0, 220), ...x }); if (h.log.length > 400) h.log.splice(0, h.log.length - 400); merke('tage', h);
}

const mitZeit = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r({ code: 'zeit' }), ms))]);
export async function lade() {
  const c = window.claude;
  if (!c?.use) { S.phase = 'bereit'; S.kiStand = 'aus'; S.hinweis = 'Ohne Claude-Umgebung geöffnet: Nichts wird gespeichert, und das Team kann nicht arbeiten.'; return melde(); }
  c.use('sample').then(async s => { S.ki = s; S.kiStand = s ? 'an' : 'aus'; if (s) { const l = await s.limits().catch(() => null); S.suche = !!l?.webSearch; S.werkzeuge = !!l?.tools; S.stufen = l?.modelTiers || null; } melde(); });
  for (const [n, k] of [['tts', 'tts'], ['dictation', 'mikro'], ['downloads', 'speichern']]) c.use(n).then(x => { S[k] = x; melde(); }, () => {});
  try {
    const [d, u] = await mitZeit(Promise.all([c.use('db'), c.use('user')]), 60000), id = d && u && await u.id(); if (!id) throw { code: 'kein-speicher' };
    db = d; basis = 'data/users/' + id;
    const alle = p => mitZeit(d.collection(p).limit(1000).get(), 15000);
    const [e, ...l] = await Promise.all([mitZeit(d.doc(basis + '/einstellungen').get(), 15000), ...LISTEN.map(n => alle(ort(n)))]);
    if (e.exists) Object.assign(S.e, structuredClone(e.data()));
    LISTEN.forEach((n, i) => { S[n] = l[i].docs.map(x => ({ ...structuredClone(x.data()), id: x.id })); });
    const ids = [...new Set([...TEAM.map(a => a.id), ...S.agenten.map(a => a.id)])], m = await Promise.all(ids.map(i => alle(ort('mem-' + i))));
    ids.forEach((i, k) => { S.mem[i] = m[k].docs.map(x => ({ ...structuredClone(x.data()), id: x.id })); });
    S.aufgaben.sort((a, b) => a.at - b.at || (a.nr || 0) - (b.nr || 0)); S.konto.sort((a, b) => a.at - b.at);
    // Nach dem Neuladen läuft nichts mehr: ehrlich als angehalten zeigen, nie still neu starten.
    S.aufgaben.forEach(t => { t.braucht ??= []; t.arbeiter?.forEach(w => { if (w.st === 'läuft') w.st = 'wartet'; }); if (t.st === 'läuft') { t.st = 'gestoppt'; t.fehler = 'Die Seite wurde geschlossen, während diese Aufgabe lief.'; } });
    S.projekte.forEach(p => { delete p.plant; delete p.los; }); S.toepfe.forEach(t => delete t.rechnet);
    const tage = S.e.aufbewahrung; if (tage) { const g = tag(new Date(Date.now() - tage * 864e5)); S.tage.filter(t => t.id < g).forEach(t => vergiss('tage', t)); }
  } catch (x) {
    db = null; S.hinweis = x?.code === 'kein-speicher' ? 'Kein Speicher verfügbar. Alles bleibt nur bis zum Neuladen erhalten.' : 'Deine Daten konnten nicht geladen werden. Zum Schutz wird gerade nichts gespeichert. Lade die Seite neu.';
  }
  S.phase = 'bereit'; melde();
}
export const dauerhaft = () => !!db;
/* ---------- Sichern und Wiederherstellen ---------- */
export const sicherung = () => JSON.stringify({ format: 'vorstandsetage', schema: 1, am: new Date().toISOString(), einstellungen: S.e, mem: S.mem, ...Object.fromEntries(LISTEN.map(l => [l, S[l]])) }, null, 1);
export function wiederherstellen(text) {
  const d = JSON.parse(text); if (d.format !== 'vorstandsetage' || d.schema !== 1) throw new Error('Das ist keine Sicherung dieser App.');
  let n = 0; const gut = o => o && typeof o === 'object' && /^[\w.:@+~-]{1,120}$/.test(o.id || '');
  for (const l of LISTEN) for (const o of Array.isArray(d[l]) ? d[l] : []) if (gut(o) && !finde(l, o.id)) { if (l === 'aufgaben') { o.braucht = Array.isArray(o.braucht) ? o.braucht : []; if (o.st === 'läuft') o.st = 'gestoppt'; } merke(l, o); n++; }
  for (const [i, l] of Object.entries(d.mem || {})) if (/^[\w-]{1,60}$/.test(i)) for (const o of Array.isArray(l) ? l : []) if (gut(o) && !(S.mem[i] || []).some(x => x.id === o.id)) { merke('mem-' + i, o); n++; }
  return n;
}
export { uid };
