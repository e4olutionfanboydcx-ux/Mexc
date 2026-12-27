// Start, Navigation und Bedienung.
import * as K from './kern.js';
import { S, ui, limits, merke, vergiss, merkeE, melde, beiAenderung, team, person, finde, heute, lade, sicherung, wiederherstellen, protokolliere, uid, LISTEN } from './zustand.js';
import * as M from './motor.js'; import * as V from './ansichten.js'; import { FELDER } from './team.js'; import * as H from './hirn.js'; import { ORTE } from './orte.js';
const $ = i => document.getElementById(i), seite = $('seite');
const NAV = [['zentrale', 'Zentrale'], ['team', 'Team'], ['boardroom', 'Boardroom'], ['ideen', 'Ideen'], ['projekte', 'Projekte'], ['rangliste', 'Rangliste'], ['einstellungen', 'Einstellungen']];
const weg = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'zentrale', m = h.match(/^(agent|projekt|sitzung)-(.+)$/); return m ? { s: m[1], id: m[2] } : { s: NAV.some(n => n[0] === h) ? h : 'zentrale' }; };
const gehe = h => { if (location.hash === h) zeichne(); else location.hash = h; };

/* ---------- Zeichnen: nur bei Änderungen, nie im Hintergrund ---------- */
let geplant = false, bildKey = '';
function zeichne() { if (geplant) return; geplant = true; setTimeout(() => { geplant = false; if (!document.hidden) male(); }, 0); }
function male() {
  const w = weg(), a = document.activeElement, fid = a && seite.contains(a) ? a.id : '', wahl = fid && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  const sek = { agent: 'team', sitzung: 'boardroom', projekt: finde('projekte', w.id)?.kind === 'idee' ? 'ideen' : 'projekte' }[w.s] || w.s;
  $('nav').innerHTML = NAV.map(([h, t]) => `<a href="#${h}" ${h === sek ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  $('budget').innerHTML = `${+heute().n} von ${+limits().tag}<span> heute</span>`; $('budget').title = `${heute().arb || 0} von ${+limits().arbeiter} Arbeiter-Anfragen`;
  const n = M.laufend.size, h = $('halt'); h.textContent = S.e.halt ? 'Wieder freigeben' : n ? `Alles stoppen (${n})` : 'Alles stoppen'; h.className = S.e.halt || n ? 'an' : '';
  const b = $('banner'), bt = [S.e.halt ? 'Not-Halt ist aktiv. Niemand arbeitet, bis du oben rechts wieder freigibst.' : '', S.hinweis].filter(Boolean).join(' '); b.hidden = !bt; b.textContent = bt;
  if (S.phase === 'laden') return;
  bild(w); let html = '';
  if (w.s === 'agent' && !team().some(x => x.id === w.id)) html = '<div class="kopf"><h1>Nicht im Team</h1><p>Diese Rolle gibt es nicht oder sie wurde entfernt. <a href="#team">Zum Team</a></p></div>';
  else html = { zentrale: V.zentrale, team: V.teamseite, agent: () => V.agent(w.id, ui.reiter || ''), boardroom: V.boardroom, sitzung: () => V.sitzung(w.id), ideen: V.ideen, projekte: V.projekte, projekt: () => V.projekt(w.id), rangliste: V.rang, einstellungen: V.einstellungen }[w.s]();
  seite.innerHTML = html;
  if (fid) { const e = $(fid); if (e) { e.focus({ preventScroll: true }); if (wahl && e.setSelectionRange) try { e.setSelectionRange(...wahl); } catch { /* Zahlenfelder */ } } }
}
/** Übersetzt die echte Aufgabenliste in Glut und Signale. */
function bild(w) {
  const aus = (S.e.bilder || 'sparsam') === 'aus', s = !aus && ['zentrale', 'boardroom', 'sitzung'].includes(w.s) ? (w.s === 'zentrale' ? 'gross' : 'klein') : '', e = $('bild'), k = s && 'an' + (S.e.bilder || '');
  e.hidden = !s; e.className = s; $('haupt').className = w.s === 'zentrale' && s ? 'zentrale' : w.s === 'zentrale' ? 'zentrale ohne' : '';
  if (k !== bildKey) { bildKey = k; if (s) H.baue(e, S.e.bilder === 'hoch'); else { H.weg(); e.innerHTML = ''; } } if (!s) return;
  const l = team(), da = new Set(l.map(a => a.id)), run = S.aufgaben.filter(t => t.st === 'läuft'), wart = S.aufgaben.filter(t => t.st === 'wartet' && M.scharf.has(t.id)), aktiv = new Set(run.map(t => t.person)), kanten = [], von = i => { const q = auf(i); return q && da.has(q.person) ? q.person : null; };
  l.forEach(a => { if (M.laufend.has('chat-' + a.id)) { aktiv.add(a.id); kanten.push({ von: 'du', nach: a.id, aktiv: true }); } }); S.projekte.filter(p => p.plant).forEach(() => { aktiv.add('vorsitz'); kanten.push({ von: 'du', nach: 'vorsitz', aktiv: true }); });
  run.forEach(t => { if (t.sid) { aktiv.add('boardroom'); kanten.push(t.art === 'protokoll' ? { von: 'boardroom', nach: t.person, aktiv: true } : { von: t.person, nach: 'boardroom', aktiv: true }); return; } const q = [...new Set(t.braucht.map(von).filter(x => x && x !== t.person))]; (q.length ? q : [da.has(t.von) && t.von !== t.person ? t.von : 'du']).forEach(x => kanten.push({ von: x, nach: t.person, aktiv: true })); if (t.web && S.suche) kanten.push({ von: 'web', nach: t.person, aktiv: false }); });
  const spuren = new Map(); S.aufgaben.filter(t => t.st === 'fertig' && da.has(t.person) && t.person).slice(-14).forEach(t => t.braucht.map(von).forEach(x => { if (x && x !== t.person) spuren.set(x + t.person, { von: x, nach: t.person }); }));
  const kz = t => t.length > 34 ? t.slice(0, 32).trimEnd() + '…' : t, eigen = l.filter(a => !ORTE[a.id]);
  H.zeige({ aktiv, wartet: new Set(wart.map(t => t.person)), pause: new Set(Object.keys(S.e.pausiert || {})), kanten, spuren: [...spuren.values()] }, [
    ...l.map(a => { const [k2] = V.zustandVon(a), t = run.find(x => x.person === a.id), n = wart.filter(x => x.person === a.id).length, i = eigen.indexOf(a); return { id: a.id, ort: i < 0 ? null : [60 + (i % 3) * 13, 88 + Math.floor(i / 3) * 7], name: a.kurz || a.rolle, klasse: aktiv.has(a.id) ? 'aktiv' : k2, titel: a.name, ziel: '#agent-' + a.id, punkte: V.punkte(t), text: t ? t.sid ? 'spricht im Boardroom' : t.phase ? V.phase(t) : kz(t.auftrag) : M.laufend.has('chat-' + a.id) ? 'antwortet dir' : aktiv.has(a.id) ? 'stellt den Plan auf' : k2 === 'pause' ? 'pausiert' : k2 === 'bitte' ? 'braucht dein Ja' : n ? (n === 1 ? 'ein Auftrag wartet' : n + ' Aufträge warten') : '' }; }),
    { id: 'boardroom', name: 'Boardroom', klasse: 'kern ' + (aktiv.has('boardroom') ? 'aktiv' : ''), ziel: '#' + (run.find(t => t.sid) ? 'sitzung-' + run.find(t => t.sid).sid : 'boardroom'), text: aktiv.has('boardroom') ? 'tagt' : S.projekte.some(p => p.danach && !p.danach.sid && p.st !== 'fertig' && S.aufgaben.some(t => t.pid === p.id && M.scharf.has(t.id) && t.st !== 'fertig')) ? 'tagt danach' : '' },
    ...(kanten.some(k3 => k3.von === 'du') ? [{ id: 'du', name: 'Du', klasse: 'aussen', ziel: '#zentrale', text: '' }] : []), ...(kanten.some(k3 => k3.von === 'web') ? [{ id: 'web', name: 'Web', klasse: 'aussen', ziel: '#einstellungen', text: 'Suche erlaubt' }] : []),
  ]);
}
M.verbinde((k, t) => { if (document.hidden) return; const e = seite.querySelector(`[data-live="${CSS.escape(k)}"]`); if (e) { const unten = e.scrollHeight - e.scrollTop - e.clientHeight < 40; e.textContent = t || 'Denkt nach …'; if (unten) e.scrollTop = e.scrollHeight; } }, meldung);
let mt; function meldung(t, ziel) { const e = $('meldung'); e.replaceChildren(t); if (ziel && ziel !== location.hash) { const a = document.createElement('a'); a.href = ziel; a.textContent = 'Ansehen'; e.append(a); } e.hidden = false; clearTimeout(mt); mt = setTimeout(() => { e.hidden = true; }, 7000); }

/* ---------- Eingaben ---------- */
const wert = id => { const e = $(id); return e ? e.type === 'checkbox' ? e.checked : e.value.trim() : ui.entwurf[id]; };
const leere = (...ids) => ids.forEach(i => { delete ui.entwurf[i]; });
const brauche = id => { const v = wert(id); if (!v) { $(id)?.focus(); throw new Error('Hier fehlt noch eine Eingabe.'); } return v; };
const zahl = (id, min, max) => { const v = Number(wert(id)); if (!Number.isInteger(v) || v < min || v > max) { $(id)?.focus(); throw new Error(`Bitte eine ganze Zahl von ${min} bis ${max} eingeben.`); } return v; };
const paar = v => { const i = v.lastIndexOf('|'); return [v.slice(0, i), v.slice(i + 1)]; };
const kopiere = t => navigator.clipboard.writeText(t).then(() => meldung('Kopiert.'), () => meldung('Kopieren ist hier gesperrt. Markiere den Text von Hand.'));
const name = s => s.toLowerCase().replace(/[äöüß]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }[c])).replace(/[^a-z0-9]+/g, '-').slice(0, 50).replace(/^-|-$/g, '') || 'export';
const sichere = (filename, data) => S.speichern.save({ filename, data }).then(() => meldung('Datei gesichert.'), e => { if (e?.code !== 'declined') meldung('Sichern hat nicht geklappt. Versuche es noch einmal.'); });
const mdAufgabe = t => `## ${t.person === 'archiv' ? t.firma : person(t.person).name + ', ' + person(t.person).rolle}\n\n*Auftrag: ${t.auftrag}*\n\n${t.text}\n${t.src?.length ? '\nQuellen:\n' + t.src.map(x => `- [${x.title}](${x.url})`).join('\n') + '\n' : ''}`;

/* ---------- Stimme ---------- */
function vorlesen(l) {
  const zeilen = l.flatMap(({ text, voice }) => { const r = []; let c = ''; for (const p of K.ohneAkte(text).replace(/\]\(https?:[^)]*\)/g, ']').replace(/https?:\S+/g, '').replace(/^\|[-:| ]+\|$/gm, '').split(/\n+/)) for (const s of p.match(/[\s\S]{1,1500}(?:\s|$)|[\s\S]{1,1500}/g) || []) { if ((c + s).length > 1700) { r.push(c); c = ''; } c += s + '\n'; } if (c.trim()) r.push(c); return r.map(x => ({ text: x, voice })); }).filter(x => x.text.trim()).slice(0, 90);
  S.tts.speak(zeilen, { rate: Number(S.e.tempo) || 1 }).catch(e => { if (e?.code === 'stopped') return; if (['not_granted', 'unavailable'].includes(e?.code)) { S.tts = null; zeichne(); } meldung({ rate_limited: 'Vorlesen ist gerade begrenzt. Versuche es später.', busy: 'Beende zuerst das Diktat.', not_granted: 'Vorlesen ist für diese Seite ausgeschaltet.' }[e?.code] || 'Vorlesen hat nicht geklappt. Der Text steht auf der Seite.'); });
}
let tonAn = null, hoertAn = null;
function verdrahte() {
  if (S.tts && tonAn !== S.tts) { tonAn = S.tts; S.tts.onState(({ state }) => { $('ton').hidden = state === 'idle'; $('tonpause').textContent = state === 'paused' ? 'Weiter' : 'Pause'; ui.ton = state; }); }
  if (S.mikro && hoertAn !== S.mikro) {
    hoertAn = S.mikro; const ziel = () => $(ui.hoert || ui.hoerte);
    S.mikro.onFinal(({ text }) => { const id = ui.hoert || ui.hoerte; if (!id) return; const alt = $(id)?.value ?? ui.entwurf[id] ?? '', neu = alt ? alt + text : text.trimStart(); ui.entwurf[id] = neu; const e = ziel(); if (e) e.value = neu; });
    S.mikro.onState(({ state, reason }) => { if (state !== 'idle') return; ui.hoerte = ui.hoert; ui.hoert = ''; if (reason === 'unavailable') { S.mikro = null; meldung('Diktieren ist hier nicht verfügbar. Tippen geht weiter.'); } zeichne(); });
  }
}
$('tonpause').onclick = () => (ui.ton === 'paused' ? S.tts.resume() : S.tts.pause()).catch(() => {}); $('tonstopp').onclick = () => S.tts.stop().catch(() => {});
$('tontempo').onclick = e => { const s = [1, 1.2, 1.4, .8], t = s[(s.indexOf(Number(S.e.tempo) || 1) + 1) % s.length]; merkeE({ tempo: t }); S.tts?.setRate?.(t); e.target.textContent = 'Tempo ' + String(t).replace('.', ','); };
$('halt').onclick = () => S.e.halt ? M.freigeben() : M.notHalt();

/* ---------- Aktionen ---------- */
const vomPult = () => { const z = brauche('ziel'), b = wert('z-board'), p = M.neuesProjekt(z); if (b) { p.danach = { thema: `Was machen wir mit den Ergebnissen zu „${p.titel}“? Welcher Weg ist der beste?`, personen: [] }; merke('projekte', p); } leere('ziel'); $('ziel').value = ''; return p; };
const auf = id => finde('aufgaben', id), pro = id => finde('projekte', id), sit = id => finde('sitzungen', id);
const loesche = p => { M.haltAlles(S.aufgaben.filter(t => t.pid === p.id)); for (const l of ['aufgaben', 'sitzungen', 'vorschlaege']) S[l].filter(x => x.pid === p.id).forEach(x => vergiss(l, x)); vergiss('projekte', p); };
const A = {
  sicher(v) { ui.sicher = v; setTimeout(() => { if (ui.sicher === v) { ui.sicher = ''; zeichne(); } }, 6000); },
  plan() { const p = vomPult(); M.plane(p); gehe('#projekt-' + p.id); },
  los() { const p = vomPult(); p.los = true; M.plane(p, true).then(() => { delete p.los; if (p.planFehler) meldung(p.planFehler, '#projekt-' + p.id); }); meldung('Das Team legt los.', '#projekt-' + p.id); },
  jetzttagen(v) { M.beruf(pro(v)); }, ohneboard(v) { const p = pro(v); delete p.danach; merke('projekte', p); },
  idee() { const p = M.neuesProjekt(brauche('ziel'), 'idee'); leere('ziel'); gehe('#projekt-' + p.id); },
  ineu() { const p = M.neuesProjekt(brauche('i-neu'), 'idee'); leere('i-neu'); gehe('#projekt-' + p.id); },
  pneu(v) { const p = M.neuesProjekt(brauche('p-neu')); leere('p-neu'); if (v) M.plane(p); gehe('#projekt-' + p.id); },
  planen(v) { M.plane(pro(v)); }, planstopp(v) { M.laufend.get('plan-' + v)?.abort(); },
  planweg(v) { const p = pro(v); delete p.plan; merke('projekte', p); },
  schrittweg(v) { const [id, i] = paar(v), p = pro(id), n = +i; uebernimmPlan(p); p.plan.splice(n, 1); p.plan.forEach(s => { s.braucht = s.braucht.filter(x => x !== n).map(x => x > n ? x - 1 : x); }); merke('projekte', p); },
  freigabe(v) { const p = pro(v); uebernimmPlan(p); if (p.plan.some(s => !s.auftrag.trim())) throw new Error('Ein Schritt hat noch keinen Auftrag.'); M.starte(p); },
  ipruef(v) { const w = team().filter(a => a.id !== 'vorsitz' && wert(`iw-${v}-${a.id}`)).map(a => a.id); if (w.length < 2) throw new Error('Wähle mindestens zwei Personen.'); M.pruefeIdee(pro(v), w); },
  ientscheid(v) {
    const [id, was] = paar(v), p = pro(id), t = wert('ie-' + id) || '', b = { umsetzen: 'Umsetzen', ueberarbeiten: 'Überarbeiten', verwerfen: 'Verwerfen' }[was];
    p.beschluesse.push({ text: b + (t ? ': ' + t : ''), at: Date.now() }); leere('ie-' + id); protokolliere('beschluss', `${b}: ${p.titel}`);
    if (was === 'umsetzen') { p.kind = 'projekt'; p.st = 'offen'; merke('projekte', p); M.plane(p); } else { p.st = was === 'verwerfen' ? 'verworfen' : 'in Überarbeitung'; merke('projekte', p); if (was === 'ueberarbeiten') { M.neueAufgabe({ person: 'strategie', auftrag: `Überarbeite die Idee nach den Einwänden${t ? ` und dieser Vorgabe: ${t}` : ''}. Liefere die neue Fassung der Idee und sage, welche Einwände damit erledigt sind.`, pid: id, braucht: S.aufgaben.filter(x => x.pid === id && x.st === 'fertig').slice(-6).map(x => x.id) }); M.pumpe(); } }
  },
  auftrag(v) { const t = brauche('na-' + v), m = wert('na-m-' + v) ? S.aufgaben.filter(x => x.pid === v && x.st === 'fertig').slice(-6).map(x => x.id) : [], w = wert('na-w-' + v); M.neueAufgabe({ person: w, auftrag: t, pid: v, braucht: m, web: $('na-s-' + v) ? !!wert('na-s-' + v) : undefined }); leere('na-' + v); M.pumpe(); },
  selbst(v) { const a = person(wert('na-w-' + v)); M.neueAufgabe({ person: a.id, auftrag: `Sieh dir den Projektstand und die bisherigen Ergebnisse an und finde höchstens zwei entscheidende Lücken aus deinem Fachgebiet, vor allem: ${a.initiative || 'was andere übersehen'}. Schließe die wichtigste Lücke gleich selbst. Wenn nichts fehlt, sage das in einem Satz.`, pid: v, braucht: S.aufgaben.filter(x => x.pid === v && x.st === 'fertig').slice(-6).map(x => x.id) }); M.pumpe(); },
  prahmen(v) { const p = pro(v), b = zahl('pb-' + v, 1, 500); Object.assign(p, { ziel: brauche('pz-' + v), rahmen: wert('pr-' + v), budget: b, auto: wert('pa-' + v), pruefen: wert('pp-' + v) }); leere('pz-' + v, 'pr-' + v, 'pb-' + v, 'pa-' + v, 'pp-' + v); merke('projekte', p); meldung('Gespeichert.'); M.pumpe(); },
  ppause(v) { const p = pro(v); p.pausiert = !p.pausiert; if (p.pausiert) S.aufgaben.filter(t => t.pid === v && t.st === 'läuft').forEach(M.stoppe); merke('projekte', p); M.pumpe(); },
  pfertig(v) { const p = pro(v); p.st = p.st === 'fertig' ? 'offen' : 'fertig'; merke('projekte', p); },
  pweg(v) { const p = pro(v), k = p.kind; loesche(p); gehe(k === 'idee' ? '#ideen' : '#projekte'); },
  beraten(v) { ui.entwurf['s-pid'] = v; ui.entwurf['s-thema'] ??= ''; gehe('#boardroom'); },
  pexport(v) { const p = pro(v); sichere(name(p.titel) + '.md', `# ${p.titel}\n\n${p.ziel}\n\n${p.beschluesse.length ? '## Beschlüsse\n\n' + p.beschluesse.map(b => '- ' + b.text).join('\n') + '\n\n' : ''}${S.aufgaben.filter(t => t.pid === v && t.st === 'fertig').map(mdAufgabe).join('\n---\n\n')}`); },
  msneu(v) { const p = pro(v); (p.meilensteine ??= []).push({ t: brauche('ms-neu-' + v), ok: false }); leere('ms-neu-' + v); merke('projekte', p); },
  msweg(v) { const [id, i] = paar(v), p = pro(id); p.meilensteine.splice(+i, 1); merke('projekte', p); },
  halt(v) { const [a, id] = v.split('|'); M.haltAlles(S.aufgaben.filter(t => a === 's' ? t.sid === id : t.pid === id && !t.sid)); }, weiter(v) { const [a, id] = v.split('|'); M.weiter(S.aufgaben.filter(t => a === 's' ? t.sid === id : t.pid === id && !t.sid)); },
  stopp(v) { M.stoppe(auf(v)); }, nochmal(v) { M.nochmal(auf(v)); }, skip(v) { M.ueberspringe(auf(v)); },
  kopie(v) { const t = auf(v); kopiere(t.text + (t.src?.length ? '\n\nQuellen:\n' + t.src.map(x => x.title + ' ' + x.url).join('\n') : '')); },
  lies(v) { const t = auf(v); vorlesen([{ text: t.text, voice: person(t.person)?.stimme }]); },
  pruefen(v) { M.pruefen(auf(v)); M.pumpe(); meldung('Die Gegenprüfung ist beauftragt.'); },
  besser(v) { ui.besser = ui.besser === v ? '' : v; }, bessern(v) { const t = auf(v), a = wert('bt-' + v) || 'Verbessere das Ergebnis: genauer, kürzer und mit klar markierten Annahmen.'; M.neueAufgabe({ person: wert('bp-' + v), auftrag: a, pid: t.pid, braucht: [...new Set([...(t.art === 'pruefung' ? t.braucht : []), t.id])] }); ui.besser = ''; leere('bt-' + v, 'bp-' + v); M.pumpe(); },
  vja(v) { const x = finde('vorschlaege', v); x.st = 'angenommen'; merke('vorschlaege', x); M.neueAufgabe({ person: x.an, auftrag: x.auftrag, pid: x.pid, braucht: [x.quelle].filter(i => auf(i)), von: x.von, tiefe: x.tiefe }); protokolliere('freigabe', x.auftrag); M.pumpe(); },
  vnein(v) { const x = finde('vorschlaege', v); x.st = 'abgelehnt'; merke('vorschlaege', x); },
  tagen() { const wer = team().filter(a => wert('sw-' + a.id)).map(a => a.id); if (wer.length < 2 || wer.length > 8) throw new Error('Wähle 2 bis 8 Personen.'); const s = M.tagen({ thema: brauche('s-thema'), wer, pid: wert('s-pid'), gegenrede: wert('s-gegen') }); leere('s-thema', 's-pid'); gehe('#sitzung-' + s.id); },
  fragen(v) { const s = sit(v), t = brauche('sf-' + v); M.neueAufgabe({ person: wert('sf-w-' + v), auftrag: `Thema der Sitzung: ${s.thema}\nFrage des Gründers: ${t}`, art: 'frage', sid: v, pid: s.pid, web: false, braucht: S.aufgaben.filter(x => x.sid === v && x.st === 'fertig').slice(-14).map(x => x.id) }); leere('sf-' + v); M.pumpe(); },
  beschluss(v) { const s = sit(v), p = pro(s.pid); s.beschluss = brauche('sb-' + v); s.beschlussAm = Date.now(); leere('sb-' + v); merke('sitzungen', s); if (p) { p.beschluesse = p.beschluesse.filter(b => b.sid !== v); p.beschluesse.push({ text: s.beschluss, sid: v, at: Date.now() }); merke('projekte', p); } protokolliere('beschluss', s.beschluss); },
  punkt(v) { const [id, i] = paar(v), s = sit(id), t = S.aufgaben.find(x => x.sid === id && x.art === 'protokoll'), q = t.akte.anfragen[+i]; if (q.erteilt) return; let p = pro(s.pid); if (!p) { p = M.neuesProjekt(s.thema, 'projekt', s.beschluss ? { beschluesse: [{ text: s.beschluss, sid: id, at: Date.now() }] } : {}); s.pid = p.id; merke('sitzungen', s); S.aufgaben.filter(x => x.sid === id).forEach(x => { x.pid = p.id; merke('aufgaben', x); }); } q.erteilt = true; merke('aufgaben', t); M.neueAufgabe({ person: q.an, auftrag: q.auftrag, pid: p.id, braucht: [t.id], von: 'vorsitz' }); M.pumpe(); meldung('Beauftragt.', '#projekt-' + p.id); },
  runde(v) { vorlesen(S.aufgaben.filter(t => t.sid === v && t.st === 'fertig' && t.art !== 'protokoll').map(t => ({ text: `${person(t.person).name}: ${t.text}`, voice: person(t.person).stimme }))); },
  sexport(v) { const s = sit(v); sichere('sitzung-' + name(s.thema) + '.md', `# Sitzung: ${s.thema}\n\n${s.beschluss ? `**Beschluss:** ${s.beschluss}\n\n` : ''}${S.aufgaben.filter(t => t.sid === v && t.st === 'fertig').map(mdAufgabe).join('\n---\n\n')}`); },
  sweg(v) { M.haltAlles(S.aufgaben.filter(t => t.sid === v)); S.aufgaben.filter(t => t.sid === v).forEach(t => vergiss('aufgaben', t)); vergiss('sitzungen', sit(v)); gehe('#boardroom'); },
  reiter(v) { ui.reiter = v; },
  neuantwort(v) { const w = $('cw-' + v) ? !!wert('cw-' + v) : true; M.sprich(v, null, w).catch(e => meldung(M.fehlertext(e))); },
  senden(v) { const t = brauche('ch-' + v), w = $('cw-' + v) ? !!wert('cw-' + v) : true; leere('ch-' + v); M.sprich(v, t, w).catch(e => meldung(M.fehlertext(e))); male(); $('ch-' + v)?.focus(); }, chatstopp(v) { M.laufend.get('chat-' + v)?.abort(); },
  sprich(i) { const id = weg().id; vorlesen([{ text: finde('chat', id).msgs[+i].t, voice: person(id).stimme }]); },
  merken(i) { const id = weg().id; merke('mem-' + id, { id: uid(), von: id, text: finde('chat', id).msgs[+i].t.slice(0, 1200), fest: true, at: Date.now() }); meldung('Ins Gedächtnis übernommen.'); },
  alsauftrag(i) { const id = weg().id; ui.entwurf['da-' + id] = finde('chat', id).msgs[+i].t.slice(0, 1500); ui.reiter = 'auftraege'; },
  direkt(v) { M.neueAufgabe({ person: v, auftrag: brauche('da-' + v), web: $('dw-' + v) ? !!wert('dw-' + v) : undefined }); leere('da-' + v); M.pumpe(); },
  notiz(v) { merke('mem-' + v, { id: uid(), von: v, text: brauche('mn-' + v), fest: true, at: Date.now() }); leere('mn-' + v); },
  mfest(v) { const [a, id] = v.split('|'), m = S.mem[a].find(x => x.id === id); m.fest = true; merke('mem-' + a, m); }, mweg(v) { const [a, id] = v.split('|'); vergiss('mem-' + a, S.mem[a].find(x => x.id === id)); },
  profil(v) { const a = person(v), alt = finde('agenten', v) || { id: v }; Object.assign(alt, { name: brauche('pf-name'), rolle: brauche('pf-rolle'), stimme: wert('pf-stimme'), web: wert('pf-web'), version: (a.version || 1) + 1 }); if (alt.rolle !== a.rolle) alt.kurz = alt.rolle; FELDER.forEach(([f]) => { alt[f] = wert('pf-' + f); }); merke('agenten', alt); leerePf(); meldung('Profil gespeichert.'); },
  pause(v) { const p = { ...S.e.pausiert }; if (p[v]) delete p[v]; else { p[v] = true; S.aufgaben.filter(t => t.person === v && t.st === 'läuft').forEach(M.stoppe); M.laufend.get('chat-' + v)?.abort(); } merkeE({ pausiert: p }); M.pumpe(); },
  chatweg(v) { const c = finde('chat', v); if (c) vergiss('chat', c); meldung('Gespräch gelöscht.'); },
  rolleweg(v) { const a = finde('agenten', v) || { id: v }; S.aufgaben.filter(t => t.person === v).forEach(t => { if (t.st === 'läuft' || t.st === 'wartet') M.stoppe(t); }); a.entfernt = true; merke('agenten', a); gehe('#team'); }, zurueck(v) { const a = finde('agenten', v); delete a.entfernt; merke('agenten', a); },
  neurolle() { const n = brauche('nr-name'), r = brauche('nr-rolle'); merke('agenten', { id: 'p' + uid(), eigen: true, name: n, rolle: r, kurz: r, auftrag: brauche('nr-auftrag'), methoden: wert('nr-methoden') || 'Klar gegliedert, mit begründeten Annahmen', web: !!wert('nr-web'), kompetenzen: r, pruefung: 'Trennt Belegtes von Angenommenem.', kpi: 'Brauchbare, geprüfte Ergebnisse', stil: 'Sachlich und direkt', staerke: r, schwaeche: 'Noch wenig Erfahrung mit diesem Projekt', grenzen: 'Bleibt im eigenen Fachgebiet.', initiative: 'Lücken im eigenen Fachgebiet' }); leere('nr-name', 'nr-rolle', 'nr-auftrag', 'nr-methoden', 'nr-web'); meldung(`${n} ist im Team.`); },
  topf() { const t = merke('toepfe', { id: uid(), titel: brauche('t-titel'), summe: zahl('t-summe', 1, 1000000), pid: wert('t-pid') || null, st: 'offen', verteilung: {}, notizen: {}, at: Date.now() }); leere('t-titel', 't-summe', 't-pid'); ui.offen.topf = false; protokolliere('punktetopf', `${t.titel}: ${t.summe} Punkte`); },
  vergib(v, b, echt) { const t = finde('toepfe', v); t.belege = Object.fromEntries(team().map(a => [a.id, M.beitraege(t).filter(x => x.person === a.id).map(x => x.id)])); const r = K.vergib(t, S.konto, team().map(a => a.id), echt); r.neu.forEach(k => merke('konto', k)); Object.assign(t, r.topf); merke('toepfe', t); protokolliere('punkte', `${t.titel}: ${t.summe - t.rest} Punkte vergeben, ${t.rest} nicht verteilt`); meldung('Punkte vergeben.'); },
  pvor(v) { M.schlageVor(finde('toepfe', v)).then(() => meldung('Vorschlag eingetragen. Du kannst jede Zahl ändern.'), e => meldung(M.fehlertext(e))); },
  tweg(v) { vergiss('toepfe', finde('toepfe', v)); }, korr(v) { ui.korr = ui.korr === v ? '' : v; leere('kp', 'kg'); },
  korrja(v, b, echt) { const k = K.korrektur(S.konto, v, Number(wert('kp')), wert('kg'), echt); merke('konto', k); ui.korr = ''; leere('kp', 'kg'); protokolliere('korrektur', `${person(k.person).name}: ${k.punkte} (${k.notiz})`); },
  rubrik() { merkeE({ rubrik: Object.fromEntries(K.RUBRIK.map(([k]) => [k, zahl('ru-' + k, 0, 100)])) }); K.RUBRIK.forEach(([k]) => leere('ru-' + k)); meldung('Gespeichert.'); },
  grenzen() { const l = {}; for (const [k, a, b] of [['tag', 1, 500], ['arbeiter', 0, 1000], ['arbeiterZugleich', 1, 5], ['person', 1, 200], ['projekt', 1, 500], ['parallel', 1, 3], ['versuche', 1, 10], ['tiefe', 0, 4]]) l[k] = zahl('li-' + k, a, b); const id = i => { const m = wert(i) || ''; if (m && !/^[\w.:-]{3,80}$/.test(m)) throw new Error('Eine Modell-ID besteht nur aus Buchstaben, Ziffern, Punkt und Bindestrich.'); return m; }; merkeE({ modelle: { denker: id('e-mdenker'), arbeiter: id('e-marbeiter') }, arbeiter: Number(wert('e-arbeiter')), limits: l, tiefe: wert('e-tiefe') }); leere('e-mdenker', 'e-marbeiter', 'e-arbeiter'); Object.keys(l).forEach(k => leere('li-' + k)); leere('e-tiefe'); meldung('Gespeichert.'); M.pumpe(); },
  ton() { merkeE({ ton: wert('e-ton'), sprache: wert('e-sprache') || 'Deutsch', derb: wert('e-derb'), coaching: wert('e-coaching'), ueber: wert('e-ueber'), ueberweb: wert('e-ueberweb'), sofort: wert('e-sofort') }); leere('e-ton', 'e-sprache', 'e-derb', 'e-coaching', 'e-ueber', 'e-ueberweb', 'e-sofort'); meldung('Gespeichert.'); },
  messen() { messen(); }, sichern() { sichere(`kontrollzentrum-${K.tag()}.json`, sicherung()); }, sichernkopie() { kopiere(sicherung()); },
  alles() { M.notHalt(); LISTEN.forEach(l => [...S[l]].forEach(o => vergiss(l, o))); Object.keys(S.mem).forEach(i => [...S.mem[i]].forEach(o => vergiss('mem-' + i, o))); S.e = {}; merkeE(); meldung('Alles gelöscht.'); gehe('#zentrale'); },
  mikro(v) { if (ui.hoert) { const alt = ui.hoert; S.mikro.stop().catch(() => {}); if (alt === v) return; return; } const s = S.mikro.start({ language: 'de' }); ui.hoert = v; s.catch(e => { ui.hoert = ''; zeichne(); if (e?.code !== 'stopped' && e?.code !== 'dismissed') meldung(e?.code === 'not_granted' ? 'Das Mikrofon ist für diese Seite nicht erlaubt. Tippen geht immer.' : 'Diktieren hat nicht geklappt. Versuche es noch einmal.'); }); },
};
const leerePf = () => Object.keys(ui.entwurf).filter(k => k.startsWith('pf-')).forEach(k => delete ui.entwurf[k]);
const uebernimmPlan = p => p.plan.forEach((s, i) => { const a = `ps-${p.id}-${i}`, b = `pt-plan-${p.id}-${i}`; s.person = wert(a) || s.person; s.auftrag = wert(b) ?? s.auftrag; leere(a, b); });
seite.addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return; const { a, v, ja } = b.dataset;
  if (['vergib', 'tweg', 'alles', 'pweg', 'sweg', 'mweg', 'chatweg', 'rolleweg'].includes(a) && !ja) return;
  if (ja) ui.sicher = '';
  try { A[a](v, b, e.isTrusted); } catch (x) { meldung(M.fehlertext(x)); } zeichne();
});
seite.addEventListener('input', e => {
  const t = e.target; if (!t.id || t.type === 'file') return; ui.entwurf[t.id] = t.type === 'checkbox' ? t.checked : t.value;
  if (t.dataset.topf) { const p = finde('toepfe', t.dataset.topf); p.verteilung[t.dataset.p] = t.value === '' ? 0 : Number(t.value); seite.querySelector(`[data-rest="${p.id}"]`).textContent = V.rest(p); }
  if (t.dataset.neu) zeichne();
});
seite.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.topf || t.dataset.topfn) { const p = finde('toepfe', t.dataset.topf || t.dataset.topfn); if (t.dataset.topfn) (p.notizen ??= {})[t.dataset.p] = t.value.trim(); merke('toepfe', p); }
  if (t.dataset.a === 'ms') { const [id, i] = paar(t.dataset.v), p = pro(id); p.meilensteine[+i].ok = t.checked; leere(t.id); merke('projekte', p); }
  if (t.dataset.a === 'bilder') { merkeE({ bilder: t.value }); leere(t.id); zeichne(); }
  if (t.dataset.a === 'auf') { merkeE({ aufbewahrung: Number(t.value) || 0 }); leere(t.id); meldung('Gilt ab dem nächsten Laden.'); }
  if (t.id === 'e-datei' && t.files[0]) t.files[0].text().then(x => { const n = wiederherstellen(x); meldung(`${V.anz(n, 'Eintrag', 'Einträge')} ergänzt. Vorhandenes blieb unverändert.`); zeichne(); }).catch(x => meldung(x instanceof SyntaxError ? 'Die Datei ist kein gültiges JSON.' : x.message));
});
seite.addEventListener('click', e => { const d = e.target.closest('summary')?.parentElement, k = d?.dataset.k; if (k) ui.offen[k] = !d.open; }); // Nur eigene Klicks merken, nicht das automatische Öffnen.
seite.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id?.startsWith('ch-')) { e.preventDefault(); const id = e.target.id.slice(3); ui.entwurf[e.target.id] = e.target.value; if (e.target.value.trim() && !M.grund(id) && !M.laufend.has('chat-' + id)) { A.senden(id); zeichne(); } } });

/* ---------- Leistung ---------- */
async function messen() {
  const z = []; await new Promise(r => { let l = 0; const f = t => { if (l) z.push(t - l); l = t; z.length < 45 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
  const m = [...z].sort((a, b) => a - b)[22], c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'), i = performance.getEntriesByType('resource').filter(r => /\/img\//.test(r.name)), kb = i.reduce((s, r) => s + (r.encodedBodySize || 0), 0) / 1024, k = (x, e = '') => x === undefined || x === null || x === 0 ? 'Unbekannt' : x + e;
  ui.messung = [['Bildabstand', `${m.toFixed(1).replace('.', ',')} ms (${Math.round(1000 / m)} Bilder/s)`, 'Gemessen, 45 Bilder in Ruhe'], ['Bewegung', H.laeuft() ? 'Läuft, weil gearbeitet wird' : 'Keine', 'Das Gehirn bewegt sich nur bei echter Arbeit'], ['Bilder geladen', kb ? `${i.length}, ${Math.round(kb)} KB` : `${i.length}, Größe unbekannt`, 'Gemessen'], ['Bildprofil', { aus: 'Aus', hoch: 'Hoch' }[S.e.bilder] || 'Sparsam', 'Deine Einstellung'], ['Prozessorkerne', k(navigator.hardwareConcurrency), 'Angabe des Browsers, kann gerundet sein'], ['Arbeitsspeicher', k(navigator.deviceMemory, ' GB'), 'Grobe Angabe des Browsers'], ['Fenster', `${innerWidth} × ${innerHeight}, Pixeldichte ${String(devicePixelRatio).replace('.', ',')}`, 'Gemessen'], ['WebGL', g ? `Vorhanden, Texturen bis ${g.getParameter(g.MAX_TEXTURE_SIZE)} px` : 'Nicht verfügbar', 'Geprüft, wird hier nicht genutzt'], ['Auslastung und Temperatur der Grafikkarte', 'Nicht messbar', 'Browser geben das nicht heraus']];
  g?.getExtension('WEBGL_lose_context')?.loseContext(); if (m > 40 && S.e.bilder === 'hoch') { merkeE({ bilder: 'sparsam' }); meldung('Die Anzeige war langsam. Das Bildprofil steht jetzt auf Sparsam.'); } zeichne();
}

/* ---------- Start ---------- */
beiAenderung(() => { verdrahte(); zeichne(); });
let letzte = ''; addEventListener('hashchange', () => { const w = weg(), k = w.s + (w.id || ''); if (k !== letzte) { letzte = k; if (w.s !== 'agent' || ui.reiterVon !== w.id) ui.reiter = ''; ui.reiterVon = w.id; ui.sicher = ui.besser = ui.korr = ''; leerePf(); male(); scrollTo(0, 0); } else zeichne(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) zeichne(); });
new MutationObserver(zeichne).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', zeichne);
addEventListener('beforeunload', e => { if (M.laufend.size) e.preventDefault(); });
const hot = window.claude?.hot;
function start(d) { if (d?.entwurf) { Object.assign(ui.entwurf, d.entwurf); ui.reiter = d.reiter || ''; } letzte = weg().s + (weg().id || ''); ui.reiterVon = weg().id; zeichne(); lade(); }
hot?.snapshot?.(() => ({ entwurf: ui.entwurf, reiter: ui.reiter || '' })); hot?.ready ? hot.ready(start) : start(hot?.data);
