/* CORE Vertrags-App: Formular → Unterschriften → PDF → Microsoft 365 (Mail + OneDrive). */
{
const CFG = window.CORE_CONFIG || {};
const $ = id => document.getElementById(id);
const PH = 841.92; // Seitenhöhe A4 in pt (Vorlage)

const TARIFE = [
  { key: "basic", name: "CORE Basic", units: "1x Trainingseinheit / Woche", price: 14, monat: 59, sub: "Der Einstieg ins CORE-Training" },
  { key: "lover", name: "CORE Lover", units: "3x Trainingseinheiten / Woche", price: 28, monat: 120, sub: "Für alle, die regelmäßig dranbleiben" },
  { key: "addicted", name: "CORE Addicted", units: "Unbegrenzte Trainingseinheiten / Woche", price: 33, monat: 140, sub: "Training so oft du willst" }
];
const QUELLEN = [["instagram","Instagram"],["facebook","Facebook"],["google","Google"],["website","Website"],
  ["empfehlung","Freunde / Mitglieder"],["firma","Firmenfitness"],["vorbei","Vorbeigelaufen"],["sonstiges","Sonstiges"]];
const NO_TARIF = { key: "", name: "kein Tarif gewählt (siehe Sondervermerk)", price: "–", monat: 0 };
const tarifObj = () => TARIFE.find(t => t.key === state.tarif) || NO_TARIF;
const monatTxt = t => t.monat ? eur(t.monat) : "–";
const SIG_LABEL = { sepa: "Unterschrift Kontoinhaber/in", mitglied: "Unterschrift Mitglied", trainer: "Unterschrift Trainer/in" };

// Feldpositionen in der Vorlage (pt, Ursprung oben links) – aus dem Tablet-PDF übernommen.
const POS = {
  vorname:[34.8,127.5,231.5,146.5], nachname:[241.8,127.5,438.5,146.5], geburtsdatum:[448.8,127.5,560,146.5],
  strasse:[34.8,159.8,263,178.8], plz:[273.2,159.8,322.2,178.8], ort:[332.5,159.8,560,178.8],
  telefon:[34.8,192,292.2,211], email:[303.2,192,560,211], quelle_text:[163.8,227.2,246.5,240.2],
  vertragsstart:[34.8,380.2,231.5,399.2], trainingsstart:[241.8,380.2,438.5,399.2], anteilige_tage:[448.8,380.2,560,399.2],
  kontoinhaber:[310.8,436.5,560,455.5], iban:[310.8,469.5,560,488.5], bank:[310.8,501.8,461,520.8], bic:[471.2,501.8,560,520.8],
  sepa_ort_datum:[34.8,543.8,123.5,562.8], sondervermerk:[34.8,600,560,656.5], ort_datum:[34.8,728.2,123.5,746.5]
};
const CB = {
  quelle_instagram:[146.5,216.2,154.3,224], quelle_facebook:[201.2,216.2,209,224], quelle_google:[255.2,216.2,263,224],
  quelle_website:[301,216.2,308.8,224], quelle_empfehlung:[349,216.2,356.8,224], quelle_firma:[437.5,216.2,445.3,224],
  quelle_vorbei:[34.7,230.5,42.5,237.5], quelle_sonstiges:[106.7,230.5,114.5,237.5],
  tarif_basic:[44.5,277.7,54.5,287], tarif_lover:[223,277.7,233,287], tarif_addicted:[401.5,277.7,411.5,287]
};
const SIGPOS = { sepa:[136,522,420,552], mitglied:[136,703,340,735.5], trainer:[355,703,559,735.5] };

const TEXT_IDS = ["vorname","nachname","geburtsdatum","strasse","plz","ort","telefon","email","quelle_text",
  "trainingsstart","vertragsstart","anteilige_tage","iban","kontoinhaber","bank","bic","sepa_ort_datum","sondervermerk","ort_datum"];

const state = { tarif: null, sigs: {}, pdf: null, fileName: "", blobUrl: "", done: { upload: false, mail: false, intern: false }, id: "" };

/* ---------- Hilfen ---------- */
const pad = n => String(n).padStart(2, "0");
const de = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const eur = n => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
let toastT;
function toast(msg, ms = 3500) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); }

function parseDe(s) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s.trim()); if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  return d.getDate() == +m[1] && d.getMonth() == +m[2] - 1 ? d : null;
}
function ibanOk(v) {
  const s = v.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  if (s.startsWith("DE") && s.length !== 22) return false;
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
  let mod = 0; for (const ch of r) mod = (mod * 10 + +ch) % 97;
  return mod === 1;
}

/* ---------- Formular aufbauen ---------- */
$("quellen").innerHTML = QUELLEN.map(([k, v]) =>
  `<label class="chip"><input type="checkbox" id="quelle_${k}"><span>${v}</span></label>`).join("");
$("tarife").innerHTML = TARIFE.map(t => `
  <button type="button" class="tarif" role="radio" aria-checked="false" data-t="${t.key}">
    <span class="tn"><i></i>${t.name}</span><span class="tu">${t.units}</span>
    <span class="tp">${t.price} € <small>pro Woche</small></span><span class="ts">${t.sub}</span>
  </button>`).join("");

function setTarif(k) {
  state.tarif = k;
  document.querySelectorAll(".tarif").forEach(b => b.setAttribute("aria-checked", b.dataset.t === k));
  $("tarife").classList.remove("bad");
  const t = TARIFE.find(t => t.key === k);
  $("monat").textContent = t ? ` = ${eur(t.monat)} pro Monat` : "";
}
$("tarife").addEventListener("click", e => { const b = e.target.closest(".tarif"); if (b) setTarif(b.dataset.t); });

function fillVertragsstart(sel) {
  const s = $("vertragsstart"), now = new Date(), opts = [];
  const first = now.getDate() === 1 ? 0 : 1; // heute der 1.? dann ab heute, sonst ab nächstem Monat
  for (let i = first; i < first + 6; i++) { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); opts.push(iso(d)); }
  if (sel && !opts.includes(sel)) opts.unshift(sel);
  s.innerHTML = `<option value="">Bitte wählen</option>` + opts.map(v => `<option value="${v}">${de(fromIso(v))}</option>`).join("");
  s.value = sel || "";
}
function autoStart() {
  const tsv = $("trainingsstart").value; if (!tsv) return;
  const ts = fromIso(tsv);
  const vs = ts.getDate() === 1 ? ts : new Date(ts.getFullYear(), ts.getMonth() + 1, 1);
  fillVertragsstart(iso(vs));
  $("anteilige_tage").value = Math.round((vs - ts) / 864e5);
}
$("trainingsstart").addEventListener("change", autoStart);
$("vertragsstart").addEventListener("change", () => {
  $("vertragsstart").classList.remove("bad");
  const tsv = $("trainingsstart").value; if (!tsv || !$("vertragsstart").value) return;
  const n = Math.round((fromIso($("vertragsstart").value) - fromIso(tsv)) / 864e5);
  $("anteilige_tage").value = Math.max(0, n);
});

$("geburtsdatum").addEventListener("input", e => {
  const el = e.target; if (e.inputType && e.inputType.startsWith("delete")) return;
  let d = el.value.replace(/[^\d]/g, "").slice(0, 8);
  if (d.length > 4) d = d.slice(0, 2) + "." + d.slice(2, 4) + "." + d.slice(4);
  else if (d.length > 2) d = d.slice(0, 2) + "." + d.slice(2);
  el.value = d;
});
$("geburtsdatum").addEventListener("change", () => {
  const b = parseDe($("geburtsdatum").value), t = new Date();
  let age = b ? t.getFullYear() - b.getFullYear() - ((t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) ? 1 : 0) : 99;
  $("minorWarn").hidden = age >= 18;
});
$("iban").addEventListener("input", e => {
  const el = e.target, s = el.value.replace(/\s+/g, "").toUpperCase();
  el.value = s.replace(/(.{4})/g, "$1 ").trim();
});
$("bic").addEventListener("input", e => e.target.value = e.target.value.toUpperCase().replace(/\s/g, ""));
$("quelle_text").addEventListener("input", e => { if (e.target.value.trim()) $("quelle_sonstiges").checked = true; $("quellen").classList.remove("bad"); });
$("quellen").addEventListener("change", () => $("quellen").classList.remove("bad"));
document.addEventListener("input", e => e.target.classList?.remove("bad"));

function defaults() {
  const today = new Date();
  $("trainingsstart").value = iso(today);
  fillVertragsstart(); $("anteilige_tage").value = "";
  $("sepa_ort_datum").value = $("ort_datum").value = `Darmstadt, ${de(today)}`;
}

function resetForm() {
  $("f").reset(); setTarif(null); state.sigs = {};
  document.querySelectorAll(".sig").forEach(b => { b.classList.remove("has", "bad"); b.innerHTML = "<span>Zum Unterschreiben tippen</span>"; });
  document.querySelectorAll(".bad").forEach(el => el.classList.remove("bad"));
  $("minorWarn").hidden = true;
  if (state.blobUrl) URL.revokeObjectURL(state.blobUrl);
  Object.assign(state, { pdf: null, blobUrl: "", fileName: "", webUrl: "", done: { upload: false, mail: false, intern: false } });
  defaults();
}
$("resetBtn").addEventListener("click", () => {
  if ($("resetBtn").dataset.arm) { delete $("resetBtn").dataset.arm; $("resetBtn").textContent = "Leeren"; resetForm(); window.scrollTo(0, 0); return; }
  $("resetBtn").dataset.arm = 1; $("resetBtn").textContent = "Wirklich alles leeren?";
  setTimeout(() => { delete $("resetBtn").dataset.arm; $("resetBtn").textContent = "Leeren"; }, 4000);
});

/* ---------- Pflichtfelder markieren ---------- */
["vorname","nachname","email","vertragsstart","iban"].forEach(id => {
  const l = $(id).closest("label"); if (!l) return;
  const sp = document.createElement("span"), field = $(id);
  while (l.firstChild && l.firstChild !== field) sp.appendChild(l.firstChild);
  sp.firstChild.after(Object.assign(document.createElement("b"), { className: "req", textContent: "*" }));
  l.prepend(sp);
});
document.querySelectorAll(".siglbl, .chips legend").forEach(el => el.firstChild.after(Object.assign(document.createElement("b"), { className: "req", textContent: "*" })));

/* ---------- AGB ---------- */
fetch("agb.html").then(r => r.text()).then(h => {
  const d = new DOMParser().parseFromString(h, "text/html");
  d.querySelectorAll("script,style").forEach(x => x.remove());
  $("agbBox").replaceChildren(...d.body.childNodes);
}).catch(() => {});
$("agbLink").addEventListener("click", e => { e.preventDefault(); $("agbFrame").src = "agb.html"; $("agbModal").hidden = false; document.body.classList.add("lock"); });
$("agbClose").addEventListener("click", () => { $("agbModal").hidden = true; document.body.classList.remove("lock"); });

/* ---------- Unterschrift ---------- */
const cv = $("sigCanvas"), ctx = cv.getContext("2d");
let sigKey = null, strokes = [], cur = null;
function sizeCanvas() {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); redraw();
}
function lineW() { return Math.max(2.2, Math.min(3.4, cv.getBoundingClientRect().width / 330)); }
function drawStroke(s) {
  ctx.lineWidth = lineW(); ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = "#141414";
  const p = s; if (!p.length) return;
  ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
  if (p.length === 1) { ctx.lineTo(p[0][0] + .1, p[0][1] + .1); }
  for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my); }
  if (p.length > 1) ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
  ctx.stroke();
}
function redraw() { const r = cv.getBoundingClientRect(); ctx.clearRect(0, 0, r.width, r.height); strokes.forEach(drawStroke); $("sigHint").hidden = strokes.length > 0; }
const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener("pointerdown", e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); redraw(); });
cv.addEventListener("pointermove", e => {
  if (!cur) return; e.preventDefault();
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs) cur.push(pt(ev));
  redraw();
});
const end = () => { cur = null; };
cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);

function openSig(key) {
  sigKey = key; strokes = state.sigs[key]?.strokes?.map(s => s.map(p => p.slice())) || [];
  $("sigTitle").textContent = SIG_LABEL[key];
  const n = key === "trainer" ? "" : key === "sepa" && $("kontoinhaber").value.trim() ? $("kontoinhaber").value.trim()
    : `${$("vorname").value.trim()} ${$("nachname").value.trim()}`.trim();
  $("sigName").textContent = n;
  $("sigModal").hidden = false; document.body.classList.add("lock");
  requestAnimationFrame(() => { sizeCanvas(); if (state.sigs[key]?.w) rescale(state.sigs[key].w, state.sigs[key].h); });
}
// Bei anderer Bildschirmgröße die gespeicherten Striche mitskalieren.
function rescale(w0, h0) {
  const r = cv.getBoundingClientRect(), k = Math.min(r.width / w0, r.height / h0);
  if (Math.abs(k - 1) < .01) return;
  strokes = strokes.map(s => s.map(([x, y]) => [x * k, y * k])); redraw();
}
function closeSig() { $("sigModal").hidden = true; document.body.classList.remove("lock"); sigKey = null; }
document.querySelectorAll(".sig").forEach(b => b.addEventListener("click", () => openSig(b.dataset.sig)));
$("sigClear").addEventListener("click", () => { strokes = []; redraw(); });
$("sigCancel").addEventListener("click", closeSig);
$("sigOk").addEventListener("click", () => {
  const btn = $("sig_" + sigKey);
  if (!strokes.length) { delete state.sigs[sigKey]; btn.classList.remove("has"); btn.innerHTML = "<span>Zum Unterschreiben tippen</span>"; closeSig(); return; }
  const png = trimmedPng();
  const r = cv.getBoundingClientRect();
  state.sigs[sigKey] = { png, strokes: strokes.map(s => s.map(p => p.slice())), w: r.width, h: r.height, at: new Date() };
  btn.classList.add("has"); btn.classList.remove("bad");
  btn.innerHTML = `<img alt="${SIG_LABEL[sigKey]}" src="${png}">`;
  closeSig();
});
function trimmedPng() {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  strokes.forEach(s => s.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
  const m = lineW() * 2; x0 -= m; y0 -= m; x1 += m; y1 += m;
  const sc = 3, w = Math.max(10, x1 - x0), h = Math.max(10, y1 - y0);
  const c = document.createElement("canvas"); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
  const g = c.getContext("2d"); g.scale(sc, sc); g.translate(-x0, -y0);
  g.lineWidth = lineW(); g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#141414";
  for (const p of strokes) {
    g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    if (p.length === 1) g.lineTo(p[0][0] + .1, p[0][1] + .1);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    if (p.length > 1) g.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
    g.stroke();
  }
  return c.toDataURL("image/png");
}
window.addEventListener("resize", () => { if (!$("sigModal").hidden) { const r0 = { w: cv.width / (devicePixelRatio || 1), h: cv.height / (devicePixelRatio || 1) }; sizeCanvas(); rescale(r0.w, r0.h); } });

/* ---------- Prüfen ---------- */
function validate() {
  const bad = [];
  const need = ["vorname","nachname","email","vertragsstart","iban"];
  need.forEach(id => { if (!$(id).value.trim()) bad.push([id, id === "vertragsstart" ? "Vertragsstart bitte vom Trainer auswählen" : "Bitte ausfüllen"]); });
  if ($("geburtsdatum").value && !parseDe($("geburtsdatum").value)) bad.push(["geburtsdatum", "Geburtsdatum als TT.MM.JJJJ"]);
  if ($("plz").value && !/^\d{5}$/.test($("plz").value.trim())) bad.push(["plz", "PLZ hat 5 Ziffern"]);
  if ($("email").value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($("email").value.trim())) bad.push(["email", "E-Mail-Adresse prüfen"]);
  if ($("iban").value && !ibanOk($("iban").value)) bad.push(["iban", "IBAN ist ungültig, bitte prüfen"]);
  if (!QUELLEN.some(([k]) => $("quelle_" + k).checked)) bad.push(["quellen", "Bitte angeben, wie das Mitglied auf uns aufmerksam wurde"]);
  else if ($("quelle_sonstiges").checked && !$("quelle_text").value.trim()) bad.push(["quelle_text", "Bitte bei Sonstiges kurz eintragen, wodurch"]);
  ["sepa", "mitglied", "trainer"].forEach(k => { if (!state.sigs[k]) bad.push(["sig_" + k, SIG_LABEL[k] + " fehlt"]); });
  document.querySelectorAll(".bad").forEach(el => el.classList.remove("bad"));
  bad.forEach(([id]) => $(id).classList.add("bad"));
  if (bad.length) {
    const el = $(bad[0][0]); el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el.tagName === "INPUT") setTimeout(() => el.focus({ preventScroll: true }), 350);
    toast(bad.length === 1 ? bad[0][1] : `${bad[0][1]} (noch ${bad.length - 1} weitere Angabe${bad.length > 2 ? "n" : ""})`);
  }
  return !bad.length;
}

/* ---------- PDF ---------- */
let tplBytes;
async function template() { if (!tplBytes) tplBytes = await (await fetch("vertrag-vorlage.pdf")).arrayBuffer(); return tplBytes; }

function safe(text, font) {
  let out = "";
  for (const ch of String(text).replace(/\r/g, "")) {
    if (ch === "\n") { out += ch; continue; }
    try { font.encodeText(ch); out += ch; }
    catch { const b = ({ "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "ı": "i", "Ħ": "H", "ħ": "h" })[ch] || ch.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); try { font.encodeText(b); out += b; } catch { out += "?"; } }
  }
  return out;
}
function fitText(page, font, text, [x0, y0, x1, y1], size = 10) {
  text = safe(text, font).replace(/\n/g, " ").trim(); if (!text) return;
  const maxW = x1 - x0 - 6; let s = size;
  while (s > 5.5 && font.widthOfTextAtSize(text, s) > maxW) s -= .25;
  page.drawText(text, { x: x0 + 3, y: PH - y1 + (y1 - y0 - s * .72) / 2 + .6, size: s, font, color: PDFLib.rgb(.08, .08, .08) });
}
function wrapText(page, font, text, [x0, y0, x1, y1], size = 9.5) {
  text = safe(text, font).trim(); if (!text) return;
  const maxW = x1 - x0 - 6, lh = size * 1.25, lines = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/)) {
      const t = line ? line + " " + w : w;
      if (font.widthOfTextAtSize(t, size) > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    lines.push(line);
  }
  const maxL = Math.floor((y1 - y0 - 4) / lh);
  if (lines.length > maxL && size > 6.5) return wrapText(page, font, text, [x0, y0, x1, y1], size - .5);
  lines.slice(0, maxL).forEach((l, i) => page.drawText(l, { x: x0 + 3, y: PH - y0 - 3 - size - i * lh + 1, size, font, color: PDFLib.rgb(.08, .08, .08) }));
}
function check(page, [x0, y0, x1, y1]) {
  const c = PDFLib.rgb(.04, .55, .38), w = x1 - x0, h = y1 - y0, X = x => x0 + x * w, Y = y => PH - (y0 + y * h);
  page.drawLine({ start: { x: X(.18), y: Y(.52) }, end: { x: X(.42), y: Y(.78) }, thickness: 1.6, color: c });
  page.drawLine({ start: { x: X(.42), y: Y(.78) }, end: { x: X(.86), y: Y(.2) }, thickness: 1.6, color: c });
}

async function makePdf() {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.load(await template());
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.getPages()[0];
  const v = id => $(id).value.trim();
  const vals = {};
  TEXT_IDS.forEach(id => vals[id] = v(id));
  vals.trainingsstart = vals.trainingsstart ? de(fromIso(vals.trainingsstart)) : "";
  vals.vertragsstart = vals.vertragsstart ? de(fromIso(vals.vertragsstart)) : "";
  vals.anteilige_tage = vals.anteilige_tage !== "" ? `${vals.anteilige_tage} Tage` : "";
  for (const [id, r] of Object.entries(POS)) id === "sondervermerk" ? wrapText(page, font, vals[id], r) : fitText(page, font, vals[id], r);
  QUELLEN.forEach(([k]) => { if ($("quelle_" + k).checked) check(page, CB["quelle_" + k]); });
  if (state.tarif) check(page, CB["tarif_" + state.tarif]);
  for (const [k, [x0, y0, x1, y1]] of Object.entries(SIGPOS)) {
    const img = await doc.embedPng(state.sigs[k].png);
    const bw = x1 - x0, bh = y1 - y0, k2 = Math.min(bw / img.width, bh / img.height);
    page.drawImage(img, { x: x0, y: PH - y1, width: img.width * k2, height: img.height * k2 });
  }
  const now = new Date();
  state.id = state.id || Math.random().toString(16).slice(2, 10).toUpperCase();
  page.drawText(`Elektronisch erfasst und unterschrieben am ${de(now)} um ${pad(now.getHours())}:${pad(now.getMinutes())} Uhr · Vertrags-ID ${state.id}`,
    { x: 34.8, y: PH - 802, size: 6, font, color: rgb(.45, .45, .45) });
  doc.setTitle(`Mitgliedsvertrag ${vals.vorname} ${vals.nachname}`);
  doc.setAuthor("Gym One CS GmbH"); doc.setCreator("CORE Vertrags-App"); doc.setProducer("CORE Vertrags-App");
  doc.setCreationDate(now); doc.setModificationDate(now);
  return { bytes: await doc.save(), vals };
}

$("f").addEventListener("submit", async e => {
  e.preventDefault();
  if (!validate()) return;
  const b = $("makeBtn"); b.disabled = true; b.textContent = "Wird erstellt …";
  try {
    const { bytes, vals } = await makePdf();
    state.pdf = bytes;
    const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/Ł/g, "L").replace(/ł/g, "l").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
    state.fileName = `${iso(new Date())}_${slug(vals.nachname)}_${slug(vals.vorname)}_Mitgliedsvertrag.pdf`;
    if (state.blobUrl) URL.revokeObjectURL(state.blobUrl);
    state.blobUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    state.done = { upload: false, mail: false, intern: false }; state.vals = vals;
    showDone(vals);
  } catch (err) { console.error(err); toast("PDF konnte nicht erstellt werden: " + err.message, 6000); }
  b.disabled = false; b.textContent = "Vertrag erstellen";
});

function showDone(vals) {
  $("formView").hidden = true; $("doneView").hidden = false; window.scrollTo(0, 0);
  const t = tarifObj();
  $("doneTitle").textContent = "Vertrag ist erstellt";
  $("doneWho").textContent = `${vals.vorname} ${vals.nachname} · ${t.name} · Vertragsstart ${vals.vertragsstart}`;
  $("openPdf").href = $("dlPdf").href = state.blobUrl; $("dlPdf").download = state.fileName;
  const rows = [["Name", `${vals.vorname} ${vals.nachname}`], ["Geburtsdatum", vals.geburtsdatum], ["Adresse", `${vals.strasse}, ${vals.plz} ${vals.ort}`],
    ["E-Mail", vals.email], ["Telefon", vals.telefon], ["Tarif", state.tarif ? `${t.name}, ${t.price} € pro Woche (${eur(t.monat)} pro Monat)` : t.name],
    ["Trainingsbeginn", vals.trainingsstart], ["Vertragsstart", vals.vertragsstart], ["Anteilige Tage", vals.anteilige_tage], ["IBAN", vals.iban],
    ["Sondervermerk", vals.sondervermerk], ["Datei", state.fileName]].filter(r => r[1]);
  $("summary").innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
  renderSteps();
}
$("backBtn").addEventListener("click", () => { $("doneView").hidden = true; $("formView").hidden = false; });
$("nextBtn").addEventListener("click", () => {
  if (msReady() && !allDone() && !$("nextBtn").dataset.arm) {
    $("nextBtn").dataset.arm = 1; $("nextBtn").textContent = "Noch nicht gesendet. Trotzdem neu?";
    setTimeout(() => { delete $("nextBtn").dataset.arm; $("nextBtn").textContent = "Nächster Vertrag"; }, 4000); return;
  }
  delete $("nextBtn").dataset.arm; $("nextBtn").textContent = "Nächster Vertrag";
  state.id = ""; resetForm(); $("doneView").hidden = true; $("formView").hidden = false; window.scrollTo(0, 0);
});

/* ---------- Microsoft 365 ---------- */
const SCOPES = ["User.Read", "Mail.Send", "Mail.Send.Shared", "Files.ReadWrite"];
let msal = null, account = null;
const msReady = () => !!(CFG.clientId && CFG.tenantId);

async function initMs() {
  if (!msReady()) { renderAcct(); return; }
  try {
    msal = new window.msal.PublicClientApplication({
      auth: { clientId: CFG.clientId, authority: `https://login.microsoftonline.com/${CFG.tenantId}`, redirectUri: location.origin + location.pathname },
      cache: { cacheLocation: "localStorage" }
    });
    await msal.initialize();
    const res = await msal.handleRedirectPromise();
    account = res?.account || msal.getAllAccounts()[0] || null;
    if (account) msal.setActiveAccount(account);
  } catch (err) { console.error(err); toast("Anmeldung fehlgeschlagen: " + (err.errorMessage || err.message), 7000); }
  renderAcct();
  restoreAfterRedirect();
}
function renderAcct() {
  const a = $("acct");
  if (!msReady()) { a.innerHTML = `<span class="who">Microsoft nicht eingerichtet</span>`; return; }
  if (account) {
    a.innerHTML = `<span class="who">${esc(account.username)}</span><button type="button" id="logoutBtn">Abmelden</button>`;
    $("logoutBtn").onclick = () => msal.logoutRedirect({ account });
  } else {
    a.innerHTML = `<button type="button" id="loginBtn">Mit Microsoft anmelden</button>`;
    $("loginBtn").onclick = () => { stash(); msal.loginRedirect({ scopes: SCOPES }); };
  }
}
// Vor einer Weiterleitung zur Microsoft-Anmeldung den Formularstand kurz sichern (nur in diesem Tab).
function stash() {
  try {
    const d = { v: {}, c: {}, tarif: state.tarif, sigs: state.sigs, view: $("doneView").hidden ? "form" : "done", id: state.id };
    TEXT_IDS.forEach(id => d.v[id] = $(id).value);
    QUELLEN.forEach(([k]) => d.c[k] = $("quelle_" + k).checked);
    d.done = state.done;
    sessionStorage.setItem("core-stash", JSON.stringify(d));
  } catch (e) { console.warn(e); }
}
async function restoreAfterRedirect() {
  let d; try { d = JSON.parse(sessionStorage.getItem("core-stash") || "null"); sessionStorage.removeItem("core-stash"); } catch { d = null; }
  if (!d) return;
  if (d.v.vertragsstart) fillVertragsstart(d.v.vertragsstart);
  TEXT_IDS.forEach(id => { if (d.v[id] != null) $(id).value = d.v[id]; });
  QUELLEN.forEach(([k]) => $("quelle_" + k).checked = !!d.c[k]);
  if (d.tarif) setTarif(d.tarif);
  state.sigs = d.sigs || {}; state.id = d.id || "";
  for (const [k, s] of Object.entries(state.sigs)) { const b = $("sig_" + k); b.classList.add("has"); b.innerHTML = `<img alt="${SIG_LABEL[k]}" src="${s.png}">`; }
  $("geburtsdatum").dispatchEvent(new Event("change"));
  if (d.view === "done" && validate()) { $("f").requestSubmit(); state.pendingDone = d.done; }
}

async function token() {
  try { return (await msal.acquireTokenSilent({ scopes: SCOPES, account })).accessToken; }
  catch (err) {
    if (err instanceof window.msal.InteractionRequiredAuthError || err.errorCode === "no_account_error") {
      stash(); await msal.acquireTokenRedirect({ scopes: SCOPES, account }); return new Promise(() => {});
    }
    throw err;
  }
}
async function graph(method, path, body, headers = {}) {
  const r = await fetch("https://graph.microsoft.com/v1.0" + path, { method, headers: { Authorization: "Bearer " + await token(), ...headers }, body });
  if (!r.ok) {
    let msg = r.status + ""; try { const j = await r.json(); msg = j.error?.message || msg; } catch {}
    const e = new Error(msg); e.status = r.status; throw e;
  }
  return r.status === 202 || r.status === 204 ? null : r.json();
}
function b64(bytes) {
  return new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(",")[1]); fr.readAsDataURL(new Blob([bytes])); });
}

async function upload() {
  const year = new Date().getFullYear();
  const path = [CFG.ablageOrdner || "Mitgliedsverträge", String(year), state.fileName].map(encodeURIComponent).join("/");
  const res = await graph("PUT", `${CFG.driveBasis || "/me/drive"}/root:/${path}:/content?@microsoft.graph.conflictBehavior=rename`, state.pdf, { "Content-Type": "application/pdf" });
  state.webUrl = res?.webUrl;
}
const STEPS = ["upload", "mail", "intern"];
const allDone = () => STEPS.every(k => state.done[k]);
async function sendMessage(message) {
  const sender = (CFG.absender || "").trim();
  const me = !sender || sender.toLowerCase() === account.username.toLowerCase();
  if (!me) message.from = { emailAddress: { address: sender } };
  await graph("POST", me ? "/me/sendMail" : `/users/${encodeURIComponent(sender)}/sendMail`, JSON.stringify({ message, saveToSentItems: true }), { "Content-Type": "application/json" });
}
async function intern() {
  const v = state.vals, t = tarifObj();
  const quellen = QUELLEN.filter(([k]) => $("quelle_" + k).checked).map(([k, l]) => k === "sonstiges" && v.quelle_text ? `Sonstiges: ${v.quelle_text}` : l).join(", ");
  const rows = [["Vorname", v.vorname], ["Nachname", v.nachname], ["Geburtsdatum", v.geburtsdatum], ["Straße", v.strasse], ["PLZ / Ort", `${v.plz} ${v.ort}`],
    ["E-Mail", v.email], ["Telefon", v.telefon], ["Tarif", state.tarif ? `${t.name} (${t.price} € / Woche)` : t.name], ["Monatsbeitrag", monatTxt(t)],
    ["Trainingsbeginn", v.trainingsstart], ["Vertragsstart", v.vertragsstart], ["Anteilige Tage", v.anteilige_tage],
    ["Kontoinhaber/in", v.kontoinhaber || `${v.vorname} ${v.nachname}`], ["IBAN", v.iban], ["BIC", v.bic], ["Kreditinstitut", v.bank],
    ["Aufmerksam durch", quellen], ["Sondervermerk", v.sondervermerk], ["Aufgenommen mit", account.username], ["Vertrags-ID", state.id]];
  const html = `<p><b>Neues Mitglied – bitte in Virtuagym anlegen.</b> Wenn erledigt, die Mail abhaken (Kennzeichnung "Als erledigt markieren").</p>
<table cellpadding="4" style="border-collapse:collapse;font-family:Segoe UI,Arial,sans-serif;font-size:14px">${rows.map(([k, x]) =>
    `<tr><td style="color:#666;padding-right:16px;vertical-align:top">${esc(k)}</td><td><b>${esc(x || "–")}</b></td></tr>`).join("")}</table>
${state.webUrl ? `<p><a href="${esc(state.webUrl)}">Vertrag im OneDrive öffnen</a></p>` : ""}`;
  await sendMessage({
    subject: `Neuer Vertrag – Virtuagym anlegen: ${v.nachname}, ${v.vorname} · ${t.name} · Start ${v.vertragsstart}`,
    body: { contentType: "HTML", content: html },
    toRecipients: [{ emailAddress: { address: CFG.internAn || "kontakt@core-darmstadt.com" } }],
    attachments: [{ "@odata.type": "#microsoft.graph.fileAttachment", name: state.fileName, contentType: "application/pdf", contentBytes: await b64(state.pdf) }]
  });
}
async function mail() {
  const to = $("email").value.trim(), vn = $("vorname").value.trim();
  const t = tarifObj();
  const html = `<p>Hallo ${esc(vn)},</p>
<p>herzlich willkommen im CORE Sportclub! Im Anhang findest du deinen Mitgliedsvertrag${state.tarif ? ` (${esc(t.name)})` : ""} mit unseren Allgemeinen Geschäftsbedingungen als PDF für deine Unterlagen.</p>
<p>In Kürze bekommst du von uns noch eine separate E-Mail mit der Einladung in unser Buchungssystem. Darüber richtest du deinen Zugang ein und kannst deine Kurse buchen.</p>
<p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
<p>Sportliche Grüße<br>Dein CORE-Team</p>
<p style="color:#888;font-size:12px">Gym One CS GmbH · CORE Sportclub · Donnersbergring 14 · 64295 Darmstadt · www.core-darmstadt.com</p>`;
  const message = {
    subject: "Dein Mitgliedsvertrag beim CORE Sportclub",
    body: { contentType: "HTML", content: html },
    toRecipients: [{ emailAddress: { address: to } }],
    attachments: [{ "@odata.type": "#microsoft.graph.fileAttachment", name: state.fileName, contentType: "application/pdf", contentBytes: await b64(state.pdf) }]
  };
  if (CFG.bccStudio) message.bccRecipients = [{ emailAddress: { address: CFG.bccStudio } }];
  await sendMessage(message);
}

const stepInfo = { upload: "Im OneDrive abgelegt", mail: "Kopie an das Mitglied gesendet", intern: "Info an das Studio gesendet (Virtuagym anlegen)" };
function renderSteps(run, err) {
  const ul = $("steps"), to = $("email").value.trim();
  if (!msReady()) {
    ul.innerHTML = `<li class="run"><b>i</b><span>Microsoft 365 ist noch nicht eingerichtet. Du kannst das PDF ansehen und herunterladen.</span></li>`;
    $("sendBtn").hidden = true; return;
  }
  $("sendBtn").hidden = allDone();
  $("sendBtn").textContent = account ? (STEPS.some(k => state.done[k]) ? "Erneut versuchen" : "Kopie senden und ablegen") : "Anmelden, senden und ablegen";
  const lab = { upload: `Ablage in OneDrive: ${CFG.ablageOrdner || "Mitgliedsverträge"}/${new Date().getFullYear()}`, mail: `Kopie per E-Mail an ${to} (von ${CFG.absender || "deinem Konto"})`, intern: `Info "Virtuagym anlegen" an ${CFG.internAn || "kontakt@core-darmstadt.com"}` };
  ul.innerHTML = STEPS.map(k => {
    if (state.done[k]) return `<li class="ok"><b>✓</b><span>${esc(stepInfo[k])}${k === "upload" && state.webUrl ? ` · <a href="${esc(state.webUrl)}" target="_blank" rel="noopener">öffnen</a>` : ""}</span></li>`;
    if (err && err[k]) return `<li class="err"><b>!</b><span>${esc(lab[k])}: ${esc(err[k])}</span></li>`;
    return `<li class="run"><b>${run === k ? "…" : "○"}</b><span>${esc(lab[k])}</span></li>`;
  }).join("");
  if (allDone()) $("doneTitle").textContent = "Fertig: gesendet und abgelegt";
}
async function sendAll() {
  if (!account) { stash(); return msal.loginRedirect({ scopes: SCOPES }); }
  const b = $("sendBtn"); b.disabled = true; const err = {};
  for (const k of STEPS) {
    if (state.done[k]) continue;
    renderSteps(k, err);
    try { await ({ upload, mail, intern })[k](); state.done[k] = true; }
    catch (e) { console.error(e); err[k] = explain(e, k); }
  }
  renderSteps(null, err); b.disabled = false;
  if (allDone()) toast("Vertrag gesendet und abgelegt.");
}
function explain(e, k) {
  if (e.status === 403 && k !== "upload") return `Keine Berechtigung, als ${CFG.absender} zu senden. Im Exchange Admin Center beim Postfach "Senden als" für dein Konto freigeben.`;
  if (e.status === 401) return "Anmeldung abgelaufen. Bitte erneut versuchen.";
  if (!navigator.onLine) return "Keine Internetverbindung.";
  return e.message;
}
$("sendBtn").addEventListener("click", sendAll);

/* ---------- Start ---------- */
fillVertragsstart(); defaults();
initMs().then(() => {
  // Nach einer Anmeldung aus der Abschlussansicht direkt weitermachen.
  if (state.pendingDone) { state.done = state.pendingDone; delete state.pendingDone; setTimeout(sendAll, 300); }
});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
