// Das Gehirn: gerendertes Bild, darüber Glut und Signale. Es bewegt sich nur, solange wirklich jemand arbeitet.
import { esc } from './kern.js';
import { ORTE, REIHE } from './orte.js';
const B = 1000, H = 720, ruhig = matchMedia('(prefers-reduced-motion:reduce)');
let box = null, ctx = null, glut = {}, maske = null, soll = { aktiv: new Set(), wartet: new Set(), pause: new Set(), kanten: [], spuren: [] }, ist = {}, blitz = {}, ueber = '', lauf = 0, zuletzt = 0, punkt = null, geladen = false;
const ort = id => ORTE[id] && [ORTE[id][0] / 100 * B, ORTE[id][1] / 100 * H];

function bilder() {
  if (geladen) return; geladen = true;
  for (const id of REIHE) { const i = new Image(); i.onload = () => { glut[id] = i; wecke(); }; i.src = `img/glut-${id}.webp`; }
  const m = new Image(); m.onload = () => { try { const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); maske = { b: m.width, h: m.height, d: g.getImageData(0, 0, m.width, m.height).data }; } catch { maske = null; } }; m.src = 'img/maske.png';
  punkt = document.createElement('canvas'); punkt.width = punkt.height = 48; const p = punkt.getContext('2d'), v = p.createRadialGradient(24, 24, 0, 24, 24, 24); v.addColorStop(0, '#fff6e6'); v.addColorStop(.18, '#ffc478'); v.addColorStop(.5, '#e0601c55'); v.addColorStop(1, '#e0601c00'); p.fillStyle = v; p.fillRect(0, 0, 48, 48);
}
/** Baut die Bühne einmal auf. `gross` lädt die volle Auflösung. */
export function baue(e, gross) {
  e.innerHTML = `<div class="hirn"><img src="img/hirn${gross ? '' : '-s'}.webp" width="${B}" height="${H}" alt="Gehirn von der Seite. Jedes Areal ist eine Abteilung, in der Mitte liegt der Boardroom."><canvas width="${B}" height="${H}" aria-hidden="true"></canvas><div class="marken"></div></div>`;
  box = e.firstChild; ctx = box.querySelector('canvas').getContext('2d'); bilder();
  const welches = ev => { if (!maske) return ''; const r = box.getBoundingClientRect(), x = Math.floor((ev.clientX - r.left) / r.width * maske.b), y = Math.floor((ev.clientY - r.top) / r.height * maske.h), i = (y * maske.b + x) * 4; if (x < 0 || y < 0 || x >= maske.b || y >= maske.h || maske.d[i + 3] < 128) return ''; return REIHE[Math.round((maske.d[i] - 20) / 24)] || ''; };
  box.onpointermove = ev => { const a = ev.target.closest('a')?.dataset.id || welches(ev); if (a !== ueber) { ueber = a; box.style.cursor = a ? 'pointer' : ''; wecke(); } };
  box.onpointerleave = () => { ueber = ''; wecke(); };
  box.onclick = ev => { if (ev.target.closest('a')) return; const a = welches(ev); if (a) location.hash = a === 'boardroom' ? '#boardroom' : '#agent-' + a; };
  wecke();
}
export const weg = () => { box = ctx = null; };
/** Neuer Stand aus der echten Aufgabenliste. */
export function zeige(neu, marken) {
  for (const id of soll.aktiv) if (!neu.aktiv.has(id)) blitz[id] = performance.now();
  soll = neu; if (!box) return;
  box.querySelector('.marken').innerHTML = marken.map(m => { const o = ORTE[m.id] || m.ort; return o ? `<a class="marke ${m.klasse}" data-id="${esc(m.id)}" href="${esc(m.ziel)}" style="left:${o[0]}%;top:${o[1]}%" title="${esc(m.titel || '')}"><b>${esc(m.name)}</b>${m.text ? `<small>${esc(m.text)}</small>` : ''}${m.punkte || ''}</a>` : ''; }).join('');
  wecke();
}
const bewegt = t => !ruhig.matches && (soll.aktiv.size > 0 || soll.kanten.some(k => k.aktiv) || Object.values(blitz).some(b => t - b < 2400));
function wecke() { if (!lauf && box) lauf = requestAnimationFrame(bildlauf); }
function bildlauf(t) {
  lauf = 0; if (!box || !box.isConnected) return; const b = bewegt(t);
  if (b && t - zuletzt < 32) { lauf = requestAnimationFrame(bildlauf); return; }
  zuletzt = t; const fertig = male(t, b); if (b || !fertig) lauf = requestAnimationFrame(bildlauf);
}
function kurve(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, h = Math.min(120, l * .32), s = dx >= 0 ? 1 : -1; return [(a[0] + b[0]) / 2 + dy / l * h * s, (a[1] + b[1]) / 2 - dx / l * h * s]; }
function male(t, b) {
  let da = true; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, B, H); ctx.globalCompositeOperation = 'lighter';
  REIHE.forEach((id, n) => {
    let z = soll.pause.has(id) ? .03 : soll.aktiv.has(id) ? (b ? .84 + .16 * Math.sin(t / 520 + n * 1.7) : .92) : soll.wartet.has(id) ? .36 : .08;
    if (blitz[id]) { const q = (t - blitz[id]) / 2400; if (q < 1 && !ruhig.matches) z = Math.max(z, 1.15 * (1 - q)); else delete blitz[id]; } if (ueber === id) z += .32;
    const v = ist[id] ?? .08, w = Math.abs(z - v) < .012 || ruhig.matches ? z : v + (z - v) * .16; ist[id] = w; if (w !== z) da = false;
    if (glut[id] && w > .01) { ctx.globalAlpha = Math.min(1, w); ctx.drawImage(glut[id], 0, 0, B, H); }
  });
  const linie = (k, farbe, d, strich) => { const a = ort(k.von), z = ort(k.nach); if (!a || !z || k.von === k.nach) return null; const c = kurve(a, z); ctx.globalAlpha = 1; ctx.strokeStyle = farbe; ctx.lineWidth = d; ctx.setLineDash(strich || []); ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...c, ...z); ctx.stroke(); ctx.setLineDash([]); return [a, c, z]; };
  soll.spuren.forEach(k => linie(k, 'rgba(255,170,105,.20)', 1.5));
  soll.kanten.forEach((k, n) => {
    const p = linie(k, k.aktiv ? 'rgba(255,186,120,.62)' : 'rgba(190,205,230,.42)', k.aktiv ? 2.2 : 1.6, k.aktiv ? null : [3, 7]); if (!p || !k.aktiv) return;
    for (let i = 0; i < 3; i++) { const u = b ? ((t / 1900 + i / 3 + n * .13) % 1) : (i + 1) / 4, q = 1 - u, x = q * q * p[0][0] + 2 * q * u * p[1][0] + u * u * p[2][0], y = q * q * p[0][1] + 2 * q * u * p[1][1] + u * u * p[2][1], g = 30; ctx.drawImage(punkt, x - g / 2, y - g / 2, g, g); }
  });
  return da;
}
addEventListener('visibilitychange', () => { if (!document.hidden) wecke(); }); ruhig.addEventListener?.('change', wecke);
/** Nur für Prüfungen: läuft gerade eine Bewegung? */
export const laeuft = () => !!lauf;
