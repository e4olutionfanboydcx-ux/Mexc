// Browserprüfung mit nachgebauter Umgebung: node tests/e2e.cjs [Ordner für Bilder]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const W = path.join(__dirname, '..'), B = process.argv[2], TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(W, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(f)] || 'text/plain' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`, br = await chromium.launch(); let gut = 0, schlecht = 0;
  const seite = async (opt = {}, x = {}) => { const c = await br.newContext({ viewport: { width: 1280, height: 900 }, ...x }); await c.route(/fonts\.g/, r => r.abort()); await c.addInitScript(`window.__opt=${JSON.stringify(opt)}`); await c.addInitScript({ path: path.join(__dirname, 'umgebung.js') }); const p = await c.newPage(); p.fehler = []; p.on('pageerror', e => p.fehler.push(e.message)); await p.goto(url); await p.waitForSelector('#ziel'); await p.waitForTimeout(80); return p; };
  const klick = (p, t) => p.getByRole('button', { name: t }).first().click();
  const da = (p, t) => p.getByText(t).first().waitFor({ timeout: 4000 });
  const db = p => p.evaluate(() => JSON.parse(localStorage.getItem('db') || '{}'));
  const liste = async (p, l) => Object.entries(await db(p)).filter(([k]) => k.startsWith(`data/users/u_test/lists/${l}/`)).map(x => x[1]);
  const pruefe = async (n, f, o, x) => { let p; try { p = await seite(o, x); await f(p); assert.deepEqual(p.fehler, []); assert.equal(await p.evaluate(() => window.__xss), undefined); gut++; console.log('ok   ' + n); } catch (e) { schlecht++; console.log('FEHLT ' + n + '\n     ' + String(e.message).split('\n').slice(0, 6).join('\n     ')); if (B && p) await p.screenshot({ path: `${B}/fehler-${schlecht}.png` }); } await p?.context().close(); };
  const bild = async (p, n, voll) => { if (B) { await p.waitForTimeout(150); await p.screenshot({ path: `${B}/${n}.png`, fullPage: !!voll }); } };
  const geplant = async p => { await p.fill('#ziel', 'Finde heraus, ob sich die Idee lohnt'); await klick(p, 'Plan erstellen lassen'); await da(p, 'Plan zur Freigabe'); };
  const nur = process.argv[3]; let alle = [
    ['Ziel → Plan → Freigabe → Ergebnisse, höchstens 2 gleichzeitig, Quellen sicher', async p => {
      await bild(p, 'zentrale'); await geplant(p); assert.equal(await p.evaluate(() => __t.rufe.length), 1); await bild(p, 'plan'); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.rufe.length === 4 && !__t.gleich); await p.waitForTimeout(100);
      const a = await liste(p, 'aufgaben'); assert.equal(a.filter(t => t.st === 'fertig').length, 3); assert.equal(await p.evaluate(() => __t.max), 2);
      const r = await p.evaluate(() => __t.rufe.map(x => x.p)); assert.match(r[3], /Ergebnis von Ines Marquard/); assert.match(r[3], /Ergebnis von Mirjam Adeyemi/); assert.doesNotMatch(r[3], /Lehre-Ines/); assert.deepEqual(a.find(t => t.person === 'recherche').src.map(x => x.url), ['https://example.org/a']);
      assert.equal(await p.locator('a[href^="javascript"]').count(), 0); await bild(p, 'projekt', true);
    }],
    ['Ergebnisse, Gedächtnis und Verbrauch überstehen das Neuladen', async p => {
      await geplant(p); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.rufe.length === 4 && !__t.gleich); await p.waitForTimeout(100); await p.reload(); await p.waitForSelector('.auf'); await da(p, 'Kernaussage Viktoria'); assert.match(await p.textContent('#budget'), /^4 von 40/);
      await p.goto(url + '#agent-finanzen'); await klick(p, 'Gedächtnis'); await da(p, 'Lehre-Mirjam Adeyemi'); assert.equal(await p.getByText('Lehre-Ines').count(), 0);
    }],
    ['Idee: unabhängige Urteile ohne fremde Meinung, dann Entscheidung des Gründers', async p => {
      await p.fill('#ziel', 'Idee: Lernkarten-Dienst'); await klick(p, 'Als Idee festhalten'); await klick(p, /Prüfung starten \(5/); await da(p, 'Deine Entscheidung'); const r = await p.evaluate(() => __t.rufe.map(x => x.p)); assert.equal(r.length, 5);
      r.slice(0, 4).forEach(x => assert.doesNotMatch(x, /<material/)); assert.equal(new Set(r.map(x => x.match(/^Du bist ([^,]+)/)[1])).size, 5); assert.equal((r[4].match(/<material/g) || []).length, 4);
      await p.locator('[id^="ie-"]').fill('Erst mit 5 Leuten testen'); await klick(p, 'Verwerfen'); await da(p, 'Verwerfen: Erst mit 5 Leuten testen');
    }],
    ['Boardroom: Positionen, Gegenrede, Protokoll, Widerspruch, Beschluss, Aufgabe', async p => {
      await p.goto(url + '#boardroom'); await p.fill('#s-thema', 'Sollen wir starten?'); await bild(p, 'boardroom'); await p.evaluate(() => { __anfrage = 'technik'; }); await klick(p, /Sitzung beginnen \(9/); await da(p, 'Ungelöster Widerspruch'); const r = await p.evaluate(() => __t.rufe.map(x => x.p)); assert.equal(r.length, 9);
      r.slice(0, 4).forEach(x => assert.doesNotMatch(x, /<material/)); r.slice(4, 8).forEach(x => assert.equal(x.match(/<material/g).length, 4)); assert.equal(r[8].match(/<material/g).length, 8);
      await p.locator('[id^="sb-"]').fill('Wir testen zwei Wochen.'); await klick(p, 'Beschluss festhalten'); await da(p, 'Dein Beschluss'); await bild(p, 'sitzung', true); await p.evaluate(() => { __anfrage = 0; }); await p.locator('[data-a=punkt]').click(); await p.waitForFunction(() => __t.rufe.length === 10 && !__t.gleich); assert.match(await p.evaluate(() => __t.rufe[9].p), /Wir testen zwei Wochen/);
    }],
    ['Not-Halt bricht laufende Aufrufe ab und sperrt neue, auch nach Neuladen', async p => {
      await geplant(p); await p.evaluate(() => { __ms = 5000; }); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.gleich === 2); await klick(p, /Alles stoppen/); await p.waitForFunction(() => __t.gleich === 0); assert.equal(await p.evaluate(() => __t.abbrueche), 2); await da(p, /Not-Halt ist aktiv/); const n = await p.evaluate(() => __t.rufe.length); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => __t.rufe.length), n);
      await p.waitForTimeout(100); await p.reload(); await da(p, /Not-Halt ist aktiv/); await klick(p, 'Fortsetzen'); await p.waitForTimeout(250); assert.equal(await p.evaluate(() => __t.rufe.length), 0); await klick(p, 'Wieder freigeben'); await klick(p, /Fortsetzen|Alles hier anhalten/); 
    }],
    ['Neuladen mitten in der Arbeit: ehrlich angehalten, kein stiller Neustart', async p => {
      await geplant(p); await p.evaluate(() => { __ms = 5000; }); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.gleich === 2); await p.waitForTimeout(100); p.on('dialog', d => d.accept()); await p.reload(); await da(p, /während diese Aufgabe lief/); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => __t.rufe.length), 0);
    }],
    ['Budget: Tageslimit und Versuchslimit halten auch bei Fehlern', async p => {
      await p.goto(url + '#einstellungen'); await p.fill('#li-tag', '3'); await p.fill('#li-versuche', '2'); await klick(p, 'Speichern'); await p.goto(url + '#agent-risiko'); await klick(p, 'Aufträge'); await p.fill('#da-risiko', 'Prüfe'); await p.evaluate(() => { __fehler = 'rate_limited'; }); await klick(p, 'Beauftragen'); await da(p, /Kontingent ist erreicht/);
      await p.evaluate(() => { __fehler = 'upstream_error'; }); await klick(p, 'Erneut versuchen'); await da(p, /Verbindung ist abgebrochen/); await klick(p, 'Erneut versuchen'); await da(p, /Versuchslimit erreicht/); assert.equal(await p.evaluate(() => __t.rufe.length), 2);
      await p.fill('#da-risiko', 'Zweites'); await klick(p, 'Beauftragen'); await da(p, 'Kernaussage Albrecht'); await p.fill('#da-risiko', 'Drittes'); await klick(p, 'Beauftragen'); await da(p, /Tagesbudget erreicht/); assert.equal(await p.evaluate(() => __t.rufe.length), 3);
    }],
    ['Selbstständigkeit: ohne Erlaubnis Rückfrage, mit Erlaubnis begrenzte Kette', async p => {
      await p.goto(url + '#projekte'); await p.fill('#p-neu', 'Autonomietest'); await klick(p, 'Nur anlegen'); await p.evaluate(() => { __anfrage = 'betrieb'; }); await p.locator('[id^="na-"]').and(p.locator('textarea')).fill('Los'); await klick(p, /^Beauftragen$/); await da(p, /bittet Selma Yildirim/); assert.equal(await p.evaluate(() => __t.rufe.length), 1);
      await klick(p, 'Ablehnen'); await p.locator('summary', { hasText: 'Selbstständigkeit' }).click(); await p.locator('[id^="pa-"]').check(); await klick(p, 'Speichern'); await p.locator('[id^="na-"]').and(p.locator('textarea')).fill('Nochmal'); await klick(p, /^Beauftragen$/); await p.waitForFunction(() => __t.rufe.length >= 3 && !__t.gleich); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => __t.rufe.length), 3);
    }],
    ['Punkte: Überziehen, Skriptklick und Doppelvergabe abgewiesen, Gleichstand geteilt', async p => {
      await geplant(p); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.rufe.length === 4 && !__t.gleich); await p.goto(url + '#rangliste'); await p.fill('#t-titel', 'Januar'); await p.fill('#t-summe', '100'); await klick(p, 'Topf anlegen'); const f = i => p.locator(`input[id^="pt-"][data-p="${i}"]`);
      await f('finanzen').fill('80'); await f('recherche').fill('40'); await da(p, '20 Punkte zu viel'); await klick(p, 'Punkte endgültig vergeben'); await klick(p, 'Ja, endgültig vergeben'); await p.waitForTimeout(150); assert.equal((await liste(p, 'konto')).length, 0);
      await f('finanzen').fill('40'); await klick(p, 'Punkte endgültig vergeben'); await p.waitForSelector('[data-a=vergib][data-ja]'); await p.evaluate(() => document.querySelector('[data-a=vergib][data-ja]').click()); await p.waitForTimeout(150); assert.equal((await liste(p, 'konto')).length, 0); await klick(p, 'Punkte endgültig vergeben'); await klick(p, 'Ja, endgültig vergeben'); await p.waitForTimeout(150); const k = await liste(p, 'konto'); assert.equal(k.length, 2); assert.equal(k[0].belege.length, 1);
      assert.deepEqual((await p.locator('.platz').allTextContents()).slice(0, 3), ['1', '1', '–']); await p.reload(); await p.waitForSelector('.platz'); assert.equal(await p.locator('.platz').first().textContent(), '1'); await bild(p, 'rang', true);
    }],
    ['Punktevorschlag ist neutral, änderbar und vergibt nichts selbst', async p => {
      await geplant(p); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.rufe.length === 4 && !__t.gleich); await p.goto(url + '#rangliste'); await p.fill('#t-titel', 'Q'); await klick(p, 'Topf anlegen'); await klick(p, /Neutralen Vorschlag/); await da(p, 'Vorschlag: Belegter Nutzen'); const w = await p.locator('input[id^="pt-"]').evaluateAll(l => l.map(x => +x.value)); assert.equal(w.reduce((a, b) => a + b), 1000); assert.equal(w.filter(Boolean).length, 3); assert.equal((await liste(p, 'konto')).length, 0);
    }],
    ['Gespräch, Diktat in editierbares Feld, Vorlesen, HTML bleibt Text', async p => {
      await p.locator('.schild', { hasText: 'Risiko' }).click(); await p.waitForSelector('#ch-risiko'); await klick(p, 'Diktieren'); await p.waitForFunction(() => document.getElementById('ch-risiko').value === 'diktierter Text'); await klick(p, 'Aufnahme beenden'); await p.fill('#ch-risiko', 'Ist die Idee gut?'); await p.press('#ch-risiko', 'Control+Enter'); await da(p, /Ich widerspreche/); await klick(p, 'Vorlesen'); assert.equal(await p.evaluate(() => __t.gesprochen.length), 1); await bild(p, 'agent');
      const n = await p.evaluate(() => __t.rufe[0].p); assert.match(n, /Albrecht Thorn/); await p.reload(); await da(p, 'Ist die Idee gut?');
    }],
    ['Ohne Sprache und ohne Modell bleibt alles bedienbar, nichts wird vorgetäuscht', async p => {
      assert.equal(await p.getByRole('button', { name: 'Diktieren' }).count(), 0); await da(p, /Claude ist hier nicht erreichbar/); assert.ok(await p.getByRole('button', { name: 'Plan erstellen lassen' }).isDisabled()); await p.fill('#ziel', 'Nur notieren'); await klick(p, 'Als Idee festhalten'); await da(p, 'Prüfen lassen'); assert.equal((await liste(p, 'aufgaben')).length, 0);
    }, { ohneKi: 1, ohneTon: 1 }],
    ['Bilder aus: alles nutzbar, keine Dauer-Animation', async p => {
      await p.goto(url + '#einstellungen'); await p.selectOption('#e-bilder', 'aus'); await p.locator('#nav a', { hasText: 'Zentrale' }).click(); await p.waitForSelector('#ziel'); assert.ok(await p.locator('#bild').isHidden()); assert.equal(await p.locator('img').count(), 0); assert.equal(await p.evaluate(() => document.getAnimations().length), 0); let n = await p.evaluate(() => new Promise(r => { let n = 0; const o = new MutationObserver(() => n++); o.observe(document.body, { childList: true, subtree: true, characterData: true }); setTimeout(() => r(n), 700); })); assert.equal(n, 0);
      await p.goto(url + '#einstellungen'); await klick(p, 'Leistung kurz messen'); await da(p, 'Nicht messbar'); await bild(p, 'einstellungen', true);
    }],
    ['Sicherung lässt sich einlesen, Löschen räumt auf', async p => {
      await geplant(p); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.rufe.length === 4 && !__t.gleich); await p.goto(url + '#einstellungen'); await klick(p, 'Alles sichern'); const d = await p.evaluate(() => __t.dateien[0].data); await klick(p, 'Alle Daten löschen'); await klick(p, 'Unwiderruflich'); await p.waitForTimeout(400); assert.equal((await liste(p, 'aufgaben')).length, 0); await p.goto(url + '#einstellungen'); await p.setInputFiles('#e-datei', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(d) }); await da(p, /ergänzt/); await p.waitForTimeout(300); assert.equal((await liste(p, 'aufgaben')).length, 3);
    }],
    ['Eigene Rolle und geändertes Profil wirken im Kontext', async p => {
      await p.goto(url + '#team'); await bild(p, 'team', true); await p.locator('summary', { hasText: 'Neue Rolle' }).click(); await p.fill('#nr-name', 'Tilda Brooks'); await p.fill('#nr-rolle', 'Lektorat'); await p.fill('#nr-auftrag', 'Kürzt Texte'); await klick(p, 'Rolle anlegen'); await p.locator('.mitglied', { hasText: 'Tilda Brooks' }).click(); await klick(p, 'Profil'); await p.fill('#pf-stil', 'BESONDERER-TON'); await klick(p, 'Profil speichern'); await klick(p, 'Aufträge'); await p.locator('[id^="da-"]').fill('Kürze'); await klick(p, 'Beauftragen'); await da(p, 'Kernaussage Tilda'); assert.match(await p.evaluate(() => __t.rufe[0].p), /BESONDERER-TON/);
    }],
    ['Handybreite ohne Querscrollen, dunkle Ansicht', async p => {
      await geplant(p); await klick(p, /Freigeben und starten/); await p.waitForFunction(() => __t.rufe.length === 4 && !__t.gleich); for (const h of ['zentrale', 'team', 'agent-risiko', 'boardroom', 'ideen', 'projekte', 'rangliste', 'einstellungen']) { await p.goto(url + '#' + h); await p.waitForTimeout(60); const [a, b] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(a <= b, `${h}: ${a} > ${b}`); if (h === 'zentrale') await bild(p, 'handy'); }
    }, {}, { viewport: { width: 380, height: 780 }, colorScheme: 'dark' }],
  ];
  if (nur) alle = alle.filter(a => new RegExp(nur).test(a[0])); const q = [...alle]; await Promise.all([0, 1, 2].map(async () => { let t; while ((t = q.shift())) await pruefe(...t); }));
  console.log(`${gut} bestanden, ${schlecht} nicht`); await br.close(); srv.close(); process.exit(schlecht ? 1 : 0);
})();
