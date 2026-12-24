/* Andromeda26 viewer: a pan/zoom canvas over two aligned images (with / without the Milky Way's foreground stars). Select any object
   for what it is, how certain the classification is, and the evidence with its sources. Needs window.A26 (a26_data.js) and one or more
   <div class="a26" data-base="..."> roots holding the markup in index.html. No dependencies.
   Root attributes: data-base  folder of the images (relative to the page), data-back  optional back link,
                    data-hash  "off" to stop the viewer writing #o=NAME deep links into the address bar.
                    data-layout  "overlay" for the immersive layout below.
   Layout: on wide screens (aspect >= 1.45, width >= 1000 px) the image fills the full height on the left and a side panel on the right
   holds the controls and the object details; on narrower screens the image fills the screen and the details open over it.
   Overlay layout (data-layout="overlay", used on dlllonb.github.io): the image always fills the whole screen and slightly overfills it, so
   no edge of the frame shows; the title is a drop-down bar at the top right, details open below it, controls sit bottom right. The page
   opens with an intro: the photograph fades in with its stars, then the stars fade away (skipped for reduced motion and deep links).
   Since 2026-12-23 the site's copies of a26.js / a26.css / the page markup are the canonical versions. */
(() => {
"use strict";
const D = window.A26; if (!D) return;
const IX = {}; D.fields.forEach((f, i) => IX[f] = i);
const [X, Y, C, P, G, RA, DE, PM, PMS, PLX, EPLX, NAME, EV, U, R, EA, Z, LB, REM, NT, BK, K, DS, IQ, GS, FL, SIM, NED, R2, VS, VB] =
  ["x", "y", "c", "p", "g", "ra", "dec", "pm", "pms", "plx", "eplx", "name", "ev", "u", "r", "ea", "z", "lb", "rem", "nt", "bk", "k", "ds", "iq", "gs", "fl", "sim", "ned", "r2", "vs", "vb"].map(f => IX[f]);
const W0 = D.meta.W, H0 = D.meta.H, rows = D.rows, STR = D.strs || [], counts = D.meta.counts, REFS = D.meta.refs || {}, VZT = D.meta.vzt || [];

// ---------- words
const CATS = [            // label categories (labels mode); the first three are on by default
  {k: "gc", n: "Star clusters in Andromeda", col: "#7fdcff", on: true, also: ["yc", "hc"]},
  {k: "gal", n: "Background galaxies", col: "#ff8fe0", on: true, also: ["gcand"]},
  {k: "qso", n: "Quasars", col: "#ffe066", on: true},
  {k: "gcw", n: "Probable background galaxies", col: "#ffc2ef", on: false},
  {k: "qc", n: "Possible quasars", col: "#fff0a8", on: false},
  {k: "up", n: "Unidentified point sources", col: "#d8d8d8", on: false},
  {k: "cc", n: "Possible star clusters", col: "#b9ecff", on: false},
  {k: "hii", n: "HII regions and nebulae", col: "#ff7a7a", on: false},
  {k: "m31s", n: "Luminous stars in Andromeda", col: "#9fb4ff", on: false},
  {k: "knot", n: "Knots in Andromeda's disk", col: "#c9b6ff", on: false},
  {k: "bl", n: "Objects behind a foreground star", col: "#ffb15e", on: false},
];
const KIND = {gc: "Globular cluster", yc: "Young star cluster", hc: "Star cluster", cc: "Possible star cluster", gal: "Background galaxy", gcand: "Background galaxy",
  gcw: "Probable background galaxy", qso: "Quasar", qc: "Possible quasar", up: "Unidentified point source", m31s: "Luminous star or star group", hii: "HII region",
  knot: "Knot of stars", bl: "Object behind a foreground star", mw: "Foreground star", nuc: "Galaxy"};
const NUC = {"Centre of Andromeda (M31)": ["The bright central bulge of the Andromeda Galaxy", "About 2.5 million light-years away."],
  "M32 (NGC 221)": ["Small elliptical galaxy orbiting Andromeda", "About 2.5 million light-years away."],
  "M110 (NGC 205)": ["Dwarf elliptical galaxy orbiting Andromeda", "About 2.7 million light-years away."]};
const NAMEDX = {
  "Andromeda Galaxy (M31)": "Its glow is the combined light of hundreds of billions of stars, too distant and crowded to separate. The points of light on top of it are its brightest stars, star clusters and gas clouds, and galaxies far behind it. Select one to see which.",
  "M32": "A compact elliptical galaxy in orbit around Andromeda, seen against the edge of its disk. Its stars are packed unusually densely, perhaps because Andromeda's gravity stripped away its outer parts, and its centre holds a black hole of about 2.5 million suns.",
  "M110": "A dwarf elliptical companion of Andromeda, slightly farther away than Andromeda itself. Unusually for a galaxy of its type, its centre holds patches of dust and young blue stars formed within the last few hundred million years.",
  "Centre of Andromeda": "The core of Andromeda's bulge, the densest concentration of its old stars. At its very centre lies a black hole of about 140 million suns, measured from the motions of the stars around it.",
  "NGC 206": "The brightest star cloud in Andromeda's disk: a region full of hot, young blue stars.",
  "UGC 394": "Far behind Andromeda: just past M110 on the sky, but about 100 times farther away.",
};
const BKC = {"Quasar": "qso", "Background galaxy": "gal", "Young star cluster": "yc", "Star cluster": "hc", "Globular cluster": "gc", "Possible star cluster": "cc", "Star in Andromeda": "m31s", "Probable star in Andromeda": "m31s", "Glowing gas in Andromeda": "hii", "Possible background galaxy": "gcw"};
const M31 = new Set(["gc", "yc", "hc", "cc", "m31s", "hii", "knot"]), FAR = new Set(["gal", "gcand", "gcw", "qso", "qc"]);

// ---------- shared helpers
const esc = t => String(t).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const link = (url, label) => "<a href='" + esc(url) + "' target='_blank' rel='noopener'>" + esc(label) + "</a>";
// text with citation tokens {key} or {key|label} -> escaped HTML with links to the papers
const mins = t => String(t).replace(/(^|[\s(=≈~:])-(?=\d)/g, "$1\u2212").replace(/([\s(=])\u2212(0\.0+)(?!\d*[1-9])/g, "$1$2");
const rich = t => esc(mins(t)).replace(/\{([a-z0-9]+)(?:\|([^{}]*))?\}/g, (m, k, lab) => REFS[k] ? link(REFS[k][1], lab || REFS[k][0]) : esc(lab || k));
const plain = t => mins(t).replace(/\{([a-z0-9]+)(?:\|([^{}]*))?\}/g, (m, k, lab) => lab || (REFS[k] ? REFS[k][0] : k));
const norm = v => v.toLowerCase().replace(/[\s()]+/g, " ").trim(), key = v => norm(v).replace(/[^a-z0-9]/g, "");
const fmtN = v => Number(v.toPrecision(2)).toLocaleString("en-US");
const drift = q => q[PM] == null ? "{gaia|Gaia DR3} sees it move across the sky, far too fast for anything at Andromeda's distance" :
  "Moves across the sky at " + q[PM].toFixed(1) + " mas/yr in {gaia|Gaia DR3}, " + (q[PMS] < 1000 ? Math.round(q[PMS]) + "×" : ">1000×") + " its uncertainty: " + (q[PMS] < 10 ? "too fast for anything at Andromeda's distance" : "far too fast for anything at Andromeda's distance");
const txt = (q, L) => (Array.isArray(L) ? L : []).map(t => typeof t == "number" ? (t ? STR[t - 1] : drift(q)) : t);
const lyr = plx => { const d = 3261.56 / plx; return d < 1000 ? Math.round(d / 10) * 10 : Number(d.toPrecision(2)); };
const ago = lb => lb >= 1 ? (lb < 10 ? lb.toFixed(1) : Math.round(lb)) + " billion years" : Math.max(10, Math.round(lb * 100) * 10) + " million years";
function hms(ra, de) {
  const T = Math.round(ra / 15 * 36000), h = Math.floor(T / 36000), m = Math.floor(T % 36000 / 600), st = T % 600;
  const A = Math.round(Math.abs(de) * 3600), d = Math.floor(A / 3600), am = Math.floor(A % 3600 / 60), as = A % 60;
  return h + "h" + String(m).padStart(2, "0") + "m" + (st / 10).toFixed(1).padStart(4, "0") + "s " + (de < 0 ? "−" : "+") + d + "°" + String(am).padStart(2, "0") + "′" + String(as).padStart(2, "0") + "″";
}
const namedOf = nm => nm ? D.named.find(n => key(n.n) == key(nm)) : null;
const nameOf = q => (q[NAME] || "").replace(/^LAMOSTJ/, "LAMOST J");
const isAGN = q => q[C] == "gal" && txt(q, q[EV]).some(t => /quasar/i.test(t) && !/galaxy or quasar/i.test(t));
const kindOf = q => q[C] == "bl" ? (q[BK] || "Object") + " behind a foreground star" : isAGN(q) ? "Galaxy with an active nucleus" : (q[K] || KIND[q[C]] || "Object");
const inM110 = q => /seen against M110/.test(q[DS] || "");
const sureM31 = q => { const pr = q[P] == null ? 1 : q[P];
  return ((pr >= .99 && q[C] != "cc") || (txt(q, q[EV]).concat(NT == null ? [] : txt(q, q[NT])).some(t => typeof t == "string" && /Hubble images resolve|velocity in Andromeda|Andromeda's velocity|confirmed star cluster|spectrum confirms a star cluster|supergiant star in Andromeda/.test(t)))) && !(q[DS] && /cannot be ruled out|background galaxy|foreground star/.test(q[DS])); };
const where = q => { if (q[C] == "nuc" || q[C] == "bl" || !M31.has(q[C])) return "";
  const pr = q[P] == null ? 1 : q[P], alt = /cannot be ruled out|background galaxy|foreground star|quasar far behind|Milky Way star\./.test(q[DS] || "");
  const pre = (pr > .99 || (pr >= .9 && sureM31(q))) && !alt ? " in " : pr >= .9 ? " probably in " : " possibly in ";
  return pre + (inM110(q) ? "M110" : /halo/.test(q[K] || "") ? "Andromeda's halo" : "Andromeda"); };
function titleOf(q) {
  const c = q[C], nm = nameOf(q);
  if (c == "nuc") return q[NAME];
  if (nm && nm.length <= 16 && !/^HII region/.test(nm) && !(q[IQ] && q[IQ][0] == 3 && q[IQ][1].includes(nm))) return nm;
  return kindOf(q);
}
const shortOf = q => { const t = titleOf(q), k = kindOf(q); return t == k ? k + (q[G] != null ? " · G " + q[G].toFixed(1) : "") : t + " · " + k; };
// spatial index, shared by every viewer on the page
const byCat = {}; rows.forEach((q, i) => (byCat[q[C]] = byCat[q[C]] || []).push(i));
const big = rows.map((q, i) => i).filter(i => Math.max(rows[i][R] || 0, rows[i][R2] || 0) > 24);
const CELL = 32; let GW = 0, grid = new Map(), gridAng = null;
function buildGrid() { gridAng = ANG; GW = Math.ceil(W / CELL); grid = new Map(); rows.forEach((q, i) => { const k = Math.floor(q[X] / CELL) + Math.floor(q[Y] / CELL) * GW; (grid.get(k) || grid.set(k, []).get(k)).push(i); }); }
// Turned view (overlay layout): the image can be shown turned by ANG degrees (clockwise) about its centre, so the galaxy's long axis lies
// along the screen's diagonal (bestAngle). The shown frame is the turned image's bounding box, W x H; every x, y used for drawing and
// picking (objects, named objects, the grid) is in shown coordinates, recomputed from the originals on each turn. drawPic draws the
// image with the same turn; clamp keeps the screen inside the turned image, so no corner ever shows.
// FIT is the angle that fits the galaxy to the screen (eased on resize); ANG, the angle actually shown, equals FIT at the opening zoom
// and eases back to square (the nearest multiple of 90) as the view zooms in (tiltAt): a tilted screen cannot reach the image's corners,
// a square one reaches every edge. The grid is rebuilt lazily (pick) after a turn.
let W = W0, H = H0, ANG = 0, CS = 1, SN = 0, FIT = 0;
const XY0 = rows.map(q => [q[X], q[Y]]), NM0 = D.named.map(n => ({x: n.x, y: n.y, ell: n.ell && n.ell.slice()}));
function setAngle(deg) {
  const r = deg * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), w = W0 * Math.abs(c) + H0 * Math.abs(sn), h = W0 * Math.abs(sn) + H0 * Math.abs(c);
  const f = (x, y) => { const dx = x - W0 / 2, dy = y - H0 / 2; return [c * dx - sn * dy + w / 2, sn * dx + c * dy + h / 2]; };
  rows.forEach((q, i) => { const [a, b] = f(XY0[i][0], XY0[i][1]); q[X] = a; q[Y] = b; });
  D.named.forEach((n, i) => { const o = NM0[i], [a, b] = f(o.x, o.y); n.x = a; n.y = b; if (o.ell) n.ell = [o.ell[0], o.ell[1], o.ell[2] + deg]; });
  ANG = deg; CS = c; SN = sn; W = w; H = h;
}
buildGrid();
function findIndex(text) {      // -> row index, a named object, or null
  const t = norm(text), tk = key(t); if (!tk) return null;
  const id = /^id\s*(\d+)$/.exec(t); if (id) { const i = rows.findIndex(q => q[0] == +id[1]); return i >= 0 ? i : null; }
  let i = rows.findIndex(q => q[NAME] && key(q[NAME]) == tk);
  if (i < 0) i = rows.findIndex(q => q[NAME] && q[NAME].split(/[()]/).some(part => part.trim() && key(part) == tk));
  if (i < 0) i = rows.findIndex(q => q[SIM] && key(q[SIM]) == tk);
  if (i >= 0) return i;
  const nd = D.named.find(n => key(n.n) == tk || n.n.split(/[()]/).some(part => part.trim() && key(part) == tk)) || D.named.find(n => tk.length >= 3 && key(n.n).includes(tk));
  if (nd) return nd;
  i = rows.findIndex(q => { if (!q[NAME]) return false; const n = key(q[NAME]); return n.startsWith(tk) && !(/[0-9]$/.test(tk) && /[0-9]/.test(n[tk.length] || "")); });
  if (i < 0 && tk.length >= 4) i = rows.findIndex(q => q[NAME] && key(q[NAME]).includes(tk));
  return i >= 0 ? i : null;
}

document.querySelectorAll(".a26").forEach((root, rootN) => { try { init(root, rootN); } catch (e) { console.error("a26 viewer:", e); } });

function init(root, rootN) {
const base = (root.dataset.base || "").replace(/([^/])$/, "$1/");
const $ = s => root.querySelector(s), A = a => root.querySelector("[data-a='" + a + "']");
const cv = $("canvas"), ctx = cv.getContext("2d"), card = $(".card"), live = $(".live"), tb = $(".tbtn"), info = $(".info");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const css = v => getComputedStyle(root).getPropertyValue(v).trim();
const useHash = root.dataset.hash != "off" && rootN == 0;
const overlay = root.dataset.layout == "overlay";
if (coarse) root.classList.add("touch");
if (overlay) root.classList.add("overlay");

// ---------- state
let kbd = false;
let mode = "bg", labels = false, sel = -1, selN = null, hov = -1, user = false, pad = [0, 0], wide = false, pw = 0;
let labA = 0, labRaf = 0;     // how far the labels have faded in (0 to 1); they fade over 250 ms
let s = 1, ox = 0, oy = 0, dpr = 1, vw = 0, vh = 0, raf = 0, anim = 0, fadeFrom = null, fadeT = 1, introA = 1, introOn = false;
// intro (overlay layout): black, then the photograph with its stars fades in, then the stars fade out
const playIntro = overlay && !reduce && !/^#o=/.test(location.hash);
if (playIntro) { root.classList.add("intro"); fadeFrom = "stars"; fadeT = 0; introA = 0; } else root.classList.remove("intro");   // the page markup may start with "intro" so nothing flashes before this runs
const on = {}, colOf = {};
CATS.forEach(c => [c.k, ...(c.also || [])].forEach(k => { on[k] = c.on; colOf[k] = c.col; }));

// ---------- images (WebP, JPG fallback; small preview first)
const img = {bg: new Image(), stars: new Image()}, sm = {bg: new Image(), stars: new Image()};
const FILES = {bg: "stars_removed", stars: "with_stars"};
function load(im, stem, cb) { im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(cb); im.onerror = () => { if (im.src.endsWith(".webp")) im.src = base + stem + ".jpg"; }; im.src = base + stem + ".webp"; }
const ok = im => im.complete && im.naturalWidth > 0;
const pic = m => ok(img[m]) ? img[m] : ok(sm[m]) ? sm[m] : null;
let nfull = 0; const ld = $(".loading");
function loadFull(m) { load(img[m], FILES[m], () => { if (++nfull == 2 && ld) ld.remove(); draw(); maybeIntro(); }); }
if (playIntro) { loadFull("stars"); loadFull("bg"); } else { loadFull("bg"); setTimeout(() => loadFull("stars"), 400); }
// the page preloads the full images while the catalogue downloads, so they are usually ready by now: a small preview
// is only fetched if its full image still hasn't arrived shortly after this point
for (const m of ["bg", "stars"]) setTimeout(() => { if (!ok(img[m])) load(sm[m], FILES[m] + "_small", draw); }, 150);

// ---------- view (the image area is the root minus the side panel on wide screens)
const aw = () => vw - (wide ? pw : 0);
// overlay: the image always overfills the screen by 5%, so no edge of the frame is ever in view
// (for a turned image: the smallest scale at which the screen, turned back into the image's frame, still fits inside the image)
const coverAt = a => { const r = a * Math.PI / 180, c = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)); return Math.max((aw() * c + vh * sn) / W0, (aw() * sn + vh * c) / H0) * (overlay ? 1.05 : 1); };
const coverS = () => coverAt(FIT);       // the opening zoom (at the fitted angle); any angle between square and FIT needs no more than this
// the angle shown at the current zoom: FIT at the opening zoom, turning to square by Z1 times the opening zoom. Progress is measured
// in log zoom (each wheel notch counts the same) and eased by 1 - (1-t)^4 (1+4t): the turn starts gently, is quickest at a quarter
// of the way, and then slows over a long tail (its speed falls as (1-t)^3), so it settles rather than stopping. By 1.8x it is
// within about a degree of square.
const Z1 = 2.6;
function tiltAt() { const B = 90 * Math.round(FIT / 90), t = Math.max(0, Math.min(1, Math.log(s / coverS()) / Math.log(Z1))), r = 1 - t;
  return B + (FIT - B) * r * r * r * r * (1 + 4 * t); }
const imgOf = (x, y) => { const dx = x - W / 2, dy = y - H / 2; return [CS * dx + SN * dy + W0 / 2, -SN * dx + CS * dy + H0 / 2]; };      // shown -> image
const shownOf = u => { const dx = u[0] - W0 / 2, dy = u[1] - H0 / 2; return [CS * dx - SN * dy + W / 2, SN * dx + CS * dy + H / 2]; };   // image -> shown
const imgAt = (px, py) => imgOf((px - ox) / s, (py - oy) / s);
function tilt(px, py) {        // show the angle for the current zoom, keeping the image point under screen point (px, py) where it is
  if (!overlay) return; const a = tiltAt(); if (Math.abs(a - ANG) < 1e-4) return;
  const u = imgAt(px, py); setAngle(a); const [x, y] = shownOf(u); ox = px - x * s; oy = py - y * s;
}
const minS = () => overlay ? coverS() : Math.min(aw() / W, vh / H);
// the angle (whole degrees) at which the galaxy's outline fits this screen best, allowing for the zoom a turn needs; portrait screens
// start from a quarter turn. A tilt is used only if it fits clearly better (3%) than none.
const ELL0 = (NM0.find(n => n.ell) || {}).ell;
function fitAt(deg, w, h) {
  const r = deg * Math.PI / 180, c = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)), sc = Math.max((w * c + h * sn) / W0, (w * sn + h * c) / H0) * 1.05;
  const t = (ELL0[2] + deg) * Math.PI / 180, ex = Math.hypot(ELL0[0] * Math.cos(t), ELL0[1] * Math.sin(t)), ey = Math.hypot(ELL0[0] * Math.sin(t), ELL0[1] * Math.cos(t));
  return Math.min(w / (2 * ex * sc), h / (2 * ey * sc));
}
function firstAngle(w, h) {       // opening choice: base 0 (or 90 on portrait screens) plus the best tilt in -10..+35, if it fits 3% better
  const base = h > w * 1.15 ? 90 : 0; let best = base, bf = fitAt(base, w, h) * 1.03;
  for (let d = -10; d <= 35; d++) { const f = fitAt(base + d, w, h); if (f > bf) { bf = f; best = base + d; } }
  return best;
}
function bestAngle(cur) {         // cur == null: opening choice. Otherwise (resizing) follow the optimum next to the current angle, so the image
  if (!overlay || !ELL0) return 0;   // turns gradually; switch to the opening choice only if it fits clearly (5%) better
  const w = aw(), h = vh, fit = a => fitAt(a, w, h);
  if (cur == null) return firstAngle(w, h);
  let a = cur;
  for (const st of [4, 1, 0.25]) for (let n = 0; n < 200; n++) { const f0 = fit(a), up = fit(a + st), dn = fit(a - st); if (up > f0 && up >= dn) a += st; else if (dn > f0) a -= st; else break; }
  const m = Math.round(a / 90) * 90; if (Math.abs(a - m) <= 12 && fit(m) * 1.03 >= fit(a)) a = m;      // no needless small tilt (as when opening)
  const g = firstAngle(w, h);                  // always upright (-10..125): coming back from portrait the image turns back the way it came
  if (a < -45 || a > 135) a = g;               // never drift toward upside down
  return fit(g) > fit(a) * 1.05 ? g : a;
}
// smooth turns: the angle eases toward its target (time constant 300 ms, at most 200 degrees a second) while the target follows the window; the scale follows the
// angle (at the opening zoom it stays at the opening zoom, otherwise it only grows as needed), and the image point at the centre stays put
let angT = 0, angRaf = 0, angLast = 0;
function applyTurn(a) {
  const u = imgAt(aw() / 2, vh / 2), atMin = s <= coverS() * 1.002;
  FIT = a; const ns = atMin ? coverS() : Math.max(s, coverS()); s = ns; setAngle(tiltAt());
  if (!user) { const [cx, cy] = startCentre(); setView(ns, cx, cy); } else { const [x, y] = shownOf(u); setView(ns, x, y); }
  scaleBar();
}
function turnTo(target) {
  angT = target; if (Math.abs(target - FIT) < 0.05 && !angRaf) return;
  if (reduce) { applyTurn(target); return; }
  hov = -1; if (!angRaf) { angLast = performance.now(); angRaf = requestAnimationFrame(turnStep); }
}
function turnStep(t) {
  const dt = Math.max(0, Math.min(64, t - angLast)); angLast = t; const d = angT - FIT;
  if (Math.abs(d) < 0.05) { angRaf = 0; applyTurn(angT); return; }
  const st = d * (1 - Math.exp(-dt / 300)), cap = 0.2 * dt;
  applyTurn(FIT + Math.max(-cap, Math.min(cap, st))); angRaf = requestAnimationFrame(turnStep);
}
function clamp() {      // keep the image on screen; while an overlay card is open the image may slide out from under it
  if (overlay) {        // overlay: keep the whole screen inside the (turned) image. Work in the image's own frame, about its centre:
    const w = aw(), cx = (w / 2 - ox) / s - W / 2, cy = (vh / 2 - oy) / s - H / 2, hw = w / 2 / s, hh = vh / 2 / s, c = CS, sn = SN;
    const ex = hw * Math.abs(c) + hh * Math.abs(sn), ey = hw * Math.abs(sn) + hh * Math.abs(c), mx = Math.max(0, W0 / 2 - ex), my = Math.max(0, H0 / 2 - ey);
    const ux = Math.max(-mx, Math.min(mx, c * cx + sn * cy)), uy = Math.max(-my, Math.min(my, -sn * cx + c * cy));
    ox = w / 2 - (c * ux - sn * uy + W / 2) * s; oy = vh / 2 - (sn * ux + c * uy + H / 2) * s; return;
  }
  const w = aw(), iw = W * s, ih = H * s, cx = (w - iw) / 2, cy = (vh - ih) / 2, px = wide ? 0 : pad[0], py = wide ? 0 : pad[1];
  ox = Math.min(Math.max(0, cx), Math.max(Math.min(w - px - iw, cx), ox));
  oy = Math.min(Math.max(0, cy), Math.max(Math.min(vh - py - ih, cy), oy));
}
function setView(ns, cx, cy) { stopWheel(); stopGlide(); s = ns; ox = aw() / 2 - cx * s; oy = vh / 2 - cy * s; tilt(aw() / 2, vh / 2); clamp(); draw(); }
function tween(T, f) {
  cancelAnimationFrame(anim); stopWheel(); stopGlide(); if (reduce || !T) { f(1); return; }
  let t0 = null; const step = t => { if (t0 === null) t0 = t; const u = Math.min(1, (t - t0) / T), e = u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2; f(e); if (u < 1) anim = requestAnimationFrame(step); };
  anim = requestAnimationFrame(step);
}
function animTo(ns, cx, cy, T) {  // (cx, cy) in shown coordinates now; the path runs in image coordinates, as the angle may change on the way
  user = true; zT = 0; const s0 = s, u0 = imgAt(aw() / 2, vh / 2), u1 = imgOf(cx, cy);
  if (!T) { const d = Math.hypot(u1[0] - u0[0], u1[1] - u0[1]) * Math.sqrt(s0 * ns) / Math.hypot(aw(), vh);   // the flight's length in screens
    T = Math.min(1500, 550 + 450 * Math.min(1.5, d) + 250 * Math.abs(Math.log(ns / s0))); }
  tween(T, e => { const [x, y] = shownOf([u0[0] + (u1[0] - u0[0]) * e, u0[1] + (u1[1] - u0[1]) * e]); setView(s0 * Math.pow(ns / s0, e), x, y); scaleBar(); });
}
function settle() { const a = [ox, oy]; clamp(); const b = [ox, oy]; if (a[0] == b[0] && a[1] == b[1]) return; ox = a[0]; oy = a[1];
  tween(300, e => { ox = a[0] + (b[0] - a[0]) * e; oy = a[1] + (b[1] - a[1]) * e; draw(); }); }
// start: fill the image area; on a portrait screen centre on the trio M31 + M32 + M110
const trio = D.named.filter(n => /M31|M32|M110/.test(n.n));
function startCentre() {
  const m31 = D.named.find(n => n.ell);
  if (overlay && m31) return [m31.x, m31.y];          // overlay: the galaxy's centre
  let cx = W / 2, cy = H / 2;
  if (vh > aw() * 1.15 && trio.length) { cx = (Math.min(...trio.map(n => n.x - n.r - 120)) + Math.max(...trio.map(n => n.x + n.r))) / 2; cy = (Math.min(...trio.map(n => n.y)) + Math.max(...trio.map(n => n.y + n.r))) / 2; }
  return [cx, cy];
}
function startView() { const [cx, cy] = startCentre(); setView(coverS(), cx, cy); }
function layout() {     // wide: image at full height on the left, side panel on the right (340-480 px)
  const w0 = wide; wide = !overlay && vw >= 1000 && vw / vh >= 1.45; pw = wide ? Math.round(Math.min(480, Math.max(340, vw * 0.2 + 96))) : 0;
  root.classList.toggle("wide", wide); root.style.setProperty("--pw", pw + "px"); { const t = $(".title"); if (t) root.style.setProperty("--th", (wide ? t.offsetTop + t.offsetHeight : 66) + "px"); }
  if (wide && !card.classList.contains("show")) home(); else if (!wide && w0 && sel < 0 && !selN) close();
}
function resize() {
  const r = root.getBoundingClientRect(); if (!r.width || !r.height) return;
  const first = !vw, cx = first ? 0 : (aw() / 2 - ox) / s, cy = first ? 0 : (vh / 2 - oy) / s;
  vw = r.width; vh = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(16e6 / Math.max(1, vw * vh))); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  layout();
  // overlay: turn the image to the best angle for this screen; after a resize, only once it has settled (and the angle changed by 3+
  // degrees), then start again from the opening view. In between, the current angle still keeps every corner out of view.
  if (overlay && first) { FIT = bestAngle(null); setAngle(FIT); }
  if (first || !user) startView(); else setView(Math.max(s, minS()), cx, cy);
  if (card.classList.contains("show")) pad = pads();
  scaleBar(); if (first) fromHash();
  if (overlay && !first) turnTo(bestAngle(angRaf ? angT : FIT));       // ease toward the angle that suits the new shape
}
new ResizeObserver(resize).observe(root);
function zoomCore(f, px, py) {
  const ns = Math.max(minS(), Math.min(4, s * f)), k = ns / s;
  ox = px - (px - ox) * k; oy = py - (py - oy) * k; s = ns; tilt(px, py); clamp(); draw(); scaleBar();
}
function zoomAt(f, px, py) { cancelAnimationFrame(anim); stopWheel(); if (!gKey) stopGlide(); zT = 0; user = true; zoomCore(f, px, py); }
// the wheel (and trackpad pinch): each event moves a target zoom, and the view follows it unhurriedly (in log zoom, time constant
// 200 ms, and never faster than a factor e^1.3, about 3.7x, per second), so a run of notches is one glide, and reaching the closest
// or widest zoom is a slow settle rather than a stop
let wT = 0, wRaf = 0, wP = [0, 0];
function stopWheel() { cancelAnimationFrame(wRaf); wRaf = 0; }
function wheelZoom(f, px, py) {
  if (reduce) { zoomAt(f, px, py); return; }
  cancelAnimationFrame(anim); zT = 0; user = true;
  wT = Math.max(minS(), Math.min(4, (wRaf ? wT : s) * f)); wP = [px, py];
  if (wRaf) return;
  let last = null;
  const step = t => {
    const dt = last === null ? 16 : Math.min(50, t - last); last = t;
    const d = Math.log(wT / s), step1 = Math.max(-1.3e-3 * dt, Math.min(1.3e-3 * dt, d * (1 - Math.exp(-dt / 200)))), nd = Math.abs(d - step1) < 2e-4 ? 0 : d - step1;
    zoomCore(Math.exp(d - nd), wP[0], wP[1]); hoverAt(mp);
    wRaf = nd ? requestAnimationFrame(step) : 0;
  };
  wRaf = requestAnimationFrame(step);
}
// pan by (dx, dy) screen px, gliding there with time constant tau ms: arrow keys (repeats add up), and the coast after a flicked drag
let gD = [0, 0], gRaf = 0, gTau = 70, gKey = false;
function stopGlide() { cancelAnimationFrame(gRaf); gRaf = 0; gD = [0, 0]; }
function glide(dx, dy, tau, key) {
  const fin = () => { if (gKey) hov = pick(aw() / 2, vh / 2, 24); else hoverAt(mp); draw(); };
  if (reduce) { ox += dx; oy += dy; clamp(); gKey = key; fin(); return; }
  { const a = [ox, oy]; ox += gD[0] + dx; oy += gD[1] + dy; clamp(); gD = [ox - a[0], oy - a[1]]; ox = a[0]; oy = a[1]; }   // end where the edge allows, so the coast eases into it
  gTau = tau; gKey = key; if (gRaf) return;
  let last = null;
  const step = t => {
    const dt = last === null ? 16 : Math.min(50, t - last); last = t; const k = 1 - Math.exp(-dt / gTau);
    let mx = gD[0] * k, my = gD[1] * k; if (Math.hypot(gD[0] - mx, gD[1] - my) < .3) { mx = gD[0]; my = gD[1]; }
    const ox0 = ox, oy0 = oy; ox += mx; oy += my; clamp(); gD = [gD[0] - mx, gD[1] - my];
    if (Math.abs(ox - ox0 - mx) > .5 && Math.abs(gD[0]) > 0) gD[0] = 0;       // stop along an axis once the edge holds it
    if (Math.abs(oy - oy0 - my) > .5 && Math.abs(gD[1]) > 0) gD[1] = 0;
    fin(); gRaf = gD[0] || gD[1] ? requestAnimationFrame(step) : 0;
  };
  gRaf = requestAnimationFrame(step);
}
// buttons, keys and double-click: the same zoom, eased over 600 ms; a click during a zoom continues from where that zoom was heading
let zT = 0;
function zoomBy(f, px, py) {
  const ns = Math.max(minS(), Math.min(4, (zT || s) * f)); if (Math.abs(ns - s) < 1e-6) return;
  if (reduce) { zoomAt(ns / s, px, py); return; }
  user = true; zT = ns; const s0 = s;
  tween(600, e => { zoomCore(s0 * Math.pow(ns / s0, e) / s, px, py); if (e >= 1) zT = 0; });
}

// ---------- drawing
function draw() { if (!raf) raf = requestAnimationFrame(render); }
// visible radius and contrast in the current view, measured on the image. The cores of stars brighter than G ~12 are saturated, so the
// measured radius stops growing and the contrast is low although the glow is large: for these the radius follows a fit to the visible
// glow (20 px at G 8, shrinking by a factor 10^0.1 per magnitude) and they count as clearly visible. Fainter stars whose measured radius
// is inflated by a neighbour's halo are capped near the same fit.
const rFit = g => 20 * Math.pow(10, -0.1 * (g - 8));
const sat = q => mode == "stars" && q[G] != null && q[G] < 12.5 && q[VS] < 12 && q[C] != "nuc";
const radOf = i => { const q = rows[i]; let r = (mode == "bg" ? q[R2] : q[R]) || 3;
  if (sat(q)) r = Math.max(r, rFit(q[G])); else if (mode == "stars" && q[C] == "mw" && q[G] >= 12) r = Math.min(r, 1.5 * rFit(q[G]) + 1);
  return r; };
const visOf = i => { const q = rows[i]; return sat(q) ? Math.max(q[VS], 30) : mode == "bg" ? q[VB] : q[VS]; };
const ringR = i => Math.max(6, (radOf(i) * 1.15 + 1) * s + 3);                // just outside what is visible, at this zoom
function circle(x, y, r, col, w, alpha) {
  ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.lineWidth = w + 2; ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); ctx.globalAlpha = 1;
}
function tag(t, x, y, size, col, sans) {
  ctx.font = (sans ? "500 " : "600 ") + size + "px " + css(sans ? "--sans" : "--serif"); ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  ctx.lineWidth = sans ? 3 : 4; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeText(t, x, y); ctx.fillStyle = col || "#fff"; ctx.fillText(t, x, y);
}
function drawPic(im) {          // the image at the current view, turned by ANG about its centre
  if (!ANG) { ctx.drawImage(im, ox, oy, W * s, H * s); return; }
  ctx.save(); ctx.translate(ox + W * s / 2, oy + H * s / 2); ctx.rotate(ANG * Math.PI / 180); ctx.drawImage(im, -W0 * s / 2, -H0 * s / 2, W0 * s, H0 * s); ctx.restore();
}
function render() {
  if (kbd && document.activeElement == cv) setTimeout(() => { const x = aw() / 2, y = vh / 2; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(x - 12, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 12, y); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 12); ctx.stroke(); }, 0);
  raf = 0; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = css("--bg") || "#000"; ctx.fillRect(0, 0, vw, vh);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const a = pic(mode), b = fadeFrom && pic(fadeFrom), fa = b && fadeT < 1 ? fadeT : 1;
  if (b && fadeT < 1) { ctx.globalAlpha = introA; drawPic(b); }
  if (a && fa > 0) { ctx.globalAlpha = introA * fa; drawPic(a); }
  ctx.globalAlpha = 1;
  if (introOn || root.classList.contains("intro")) return;
  const x0 = -ox / s - 30, x1 = (aw() - ox) / s + 30, y0 = -oy / s - 30, y1 = (vh - oy) / s + 30;
  if (labA > 0) {
    for (const k in on) {
      if (!on[k] || !byCat[k]) continue;
      ctx.strokeStyle = colOf[k]; ctx.lineWidth = s > .5 ? 1.5 : 1; ctx.globalAlpha = .85 * labA; ctx.beginPath();
      for (const i of byCat[k]) { const q = rows[i]; if (q[X] < x0 || q[X] > x1 || q[Y] < y0 || q[Y] > y1) continue;
        const x = ox + q[X] * s, y = oy + q[Y] * s, r = Math.max(3.5, ringR(i) - 1); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    const fs = Math.round(Math.max(13, Math.min(18, 12 + 8 * s)));
    const cr = cv.getBoundingClientRect(), ui = [".legend", ".bar", ".zoom", ".scale", ".title", ".search.open", ".card.show"].map(q => root.querySelector(q)).filter(e => e && e.offsetParent)
      .map(e => { const b = e.getBoundingClientRect(); return [b.left - cr.left - 6, b.top - cr.top - 6, b.right - cr.left + 6, b.bottom - cr.top + 6]; }).filter(b => b[2] > b[0]);
    ctx.font = "600 " + fs + "px " + css("--serif"); ctx.globalAlpha = labA;
    for (const n of D.named) {
      const x = ox + n.x * s, y = oy + n.y * s; if (x < -200 || x > aw() + 50 || y < -50 || y > vh + 50) continue;
      const d = Math.max(10, n.r * s * .75), lx = x + d + 10, ly = y - d - 8;
      const tw = ctx.measureText(n.n).width; if (ui.some(b => lx < b[2] && lx + tw > b[0] && ly - fs < b[3] && ly + 4 > b[1])) continue;
      ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + d * .7, y - d * .7); ctx.lineTo(lx - 3, ly + 3); ctx.stroke();
      tag(n.n, lx, ly, fs);
    }
    ctx.globalAlpha = 1;
  }
  if (selN) {
    const x = ox + selN.x * s, y = oy + selN.y * s;
    if (selN.ell) { const [ea, eb, et] = selN.ell; ctx.save(); ctx.translate(x, y); ctx.rotate(et * Math.PI / 180); ctx.scale(1, eb / ea);
      ctx.beginPath(); ctx.arc(0, 0, ea * s, 0, 7); ctx.restore(); ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = css("--accent"); ctx.stroke(); ctx.setLineDash([]); }
    else circle(x, y, Math.max(12, selN.r * s * 1.1 + 5), css("--accent"), 2, 1);
  }
  if (hov >= 0 && hov != sel) {
    const q = rows[hov], x = ox + q[X] * s, y = oy + q[Y] * s, r = ringR(hov);
    if (q[C] != "nuc") circle(x, y, r, "#ffffff", 1.25, .75);
    const t = shortOf(q); ctx.font = "500 13px " + css("--sans"); const tw = ctx.measureText(t).width;
    const lx = x + r + 6 + tw > aw() - 8 ? x - r - 6 - tw : x + r + 6; tag(t, lx, y, 13, "rgba(255,255,255,.95)", true);
  }
  if (sel >= 0) { const q = rows[sel]; circle(ox + q[X] * s, oy + q[Y] * s, ringR(sel) + (labels ? 3 : 0), labels ? "#ffffff" : css("--accent"), labels ? 2.5 : 2, q[C] == "nuc" || (visOf(sel) || 0) >= 3 ? 1 : .45); }
}
const LY = 727;          // light-years per arcminute at Andromeda's distance (2.5 million light-years)
function scaleBar() {
  const el = $(".scale"); if (!el) return;
  const opts = [0.5, 1, 2, 5, 10, 20]; let best = opts[0]; for (const o of opts) if (o * 60 / D.meta.pix * s <= 120) best = o;
  el.querySelector("span").textContent = best < 1 ? "30″" : best + "′";
  el.querySelector("em").textContent = "≈ " + Number((best * LY).toPrecision(2)).toLocaleString("en-US") + " light-years at Andromeda";
  el.querySelector("i").style.width = Math.round(best * 60 / D.meta.pix * s) + "px";
}

// ---------- picking: only what is visible in the current view (or marked in labels mode); among the rings under the pointer the
// visually dominant object wins (close to its centre, high contrast), so a bright star is easy to select and a faint speck inside its
// glare is not; failing that, the nearest visible object within a small tolerance
const pickable = i => { const q = rows[i]; if (q[C] == "mw" && mode == "bg") return false; if (i == sel || q[C] == "nuc") return true;
  if (labels && on[q[C]]) return true; return (visOf(i) || 0) >= 3; };
function pick(px, py, tol) {
  if (gridAng !== ANG) buildGrid();      // mid-turn the grid is stale: rebuild on demand
  const ix = (px - ox) / s, iy = (py - oy) / s, rad = Math.max(tol, 40 * s) / s;
  let best = -1, bs = Infinity;
  const test = i => {
    if (!pickable(i)) return; const q = rows[i], d = Math.hypot(q[X] - ix, q[Y] - iy) * s, rr = ringR(i);
    if (d > Math.max(tol, rr)) return;
    const sc = q[C] == "nuc" ? (d <= rr ? 2e4 + d / rr : Infinity) : d <= rr ? d / rr - 0.25 * Math.log10(1 + Math.max(0, visOf(i) || 0)) : 1e4 + d;
    if (sc < bs) { bs = sc; best = i; }
  };
  const c0 = Math.floor((ix - rad) / CELL), c1 = Math.floor((ix + rad) / CELL), r0 = Math.floor((iy - rad) / CELL), r1 = Math.floor((iy + rad) / CELL);
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { const L = grid.get(cx + cy * GW); if (L) L.forEach(test); }
  big.forEach(test);
  return best;
}
function pickNamed(px, py) {      // the galaxy itself, when no object was hit
  const ix = (px - ox) / s, iy = (py - oy) / s;
  const n = D.named.filter(n => n.r && Math.hypot(n.x - ix, n.y - iy) <= n.r).sort((a, b) => a.r - b.r)[0]; if (n) return n;
  for (const m of D.named) if (m.ell) { const [a, b, t] = m.ell, th = t * Math.PI / 180, dx = ix - m.x, dy = iy - m.y;
    const u = dx * Math.cos(th) + dy * Math.sin(th), v = -dx * Math.sin(th) + dy * Math.cos(th); if ((u / a) ** 2 + (v / b) ** 2 <= 1) return m; }
  return null;
}

// ---------- card (overlay on narrow screens; the side panel on wide screens)
const sheet = () => !wide && card.getBoundingClientRect().width > vw * .7;
function pads() { if (wide || overlay) return [0, 0]; const rr = root.getBoundingClientRect(), cr = card.getBoundingClientRect(); return sheet() ? [0, rr.bottom - cr.top + 8] : [rr.right - cr.left + 8, 0]; }
function openCard(html, say) {
  card.innerHTML = "<button class='x' aria-label='Close details'>×</button>" + html;
  card.classList.add("show"); card.classList.remove("home"); root.classList.add("carded"); card.scrollTop = 0; card.querySelector(".x").onclick = () => close(true);
  const mb = card.querySelector(".more"); if (mb) mb.onclick = () => { const f = card.querySelector("li[hidden]"); card.querySelectorAll("[hidden]").forEach(e => e.hidden = false); if (f) { f.tabIndex = -1; f.focus({preventScroll: true}); } mb.remove(); };
  if (live) { live.textContent = ""; requestAnimationFrame(() => { live.textContent = say; }); } pad = pads(); idle(false); dismissHint(); setInfo(false);
}
function home() {        // wide screens: what the side panel shows when nothing is selected
  card.innerHTML = "<p class='intro'>Nearly every star scattered over a photograph of Andromeda belongs to our own galaxy, a screen of foreground stars. Without them, what remains is Andromeda itself, its companion galaxies and galaxies far behind it.</p>" +
    "<p class='tip'>" + (coarse ? "Tap" : "Select") + " any point of light to see what it is and the evidence. Use <b>Milky Way stars</b> to compare with the original photograph.</p>" +
    "<div class='nums'>" + homeNums() + "</div>";
  card.classList.add("show", "home"); root.classList.remove("carded");
}
function close(focusBack) {
  const had = card.classList.contains("show") && !card.classList.contains("home"), inCard = card.contains(document.activeElement); sel = -1; selN = null;
  if (wide) home(); else { card.classList.remove("show"); root.classList.remove("carded"); }
  pad = [0, 0]; draw();
  if (had) { settle(); setHash(""); if (focusBack || inCard) cv.focus({preventScroll: true}); }
}
function keepVisible(x, y, r, fly, ns) {        // move the view so (x, y) is not under the card
  const rr = root.getBoundingClientRect(), cr = card.getBoundingClientRect(), sh = sheet();
  const tx = wide ? aw() / 2 : sh ? vw / 2 : (cr.left - rr.left) / 2, ty = wide ? vh / 2 : sh ? (cr.top - rr.top) / 2 : vh / 2;
  if (fly) { animTo(ns, x + (aw() / 2 - tx) / ns, y + (vh / 2 - ty) / ns); return; }
  const px = ox + x * s, py = oy + y * s, p = r + 8;
  const hidden = !wide && px + p > cr.left - rr.left && px - p < cr.right - rr.left && py + p > cr.top - rr.top && py - p < cr.bottom - rr.top;
  const off = px < 0 || px > aw() || py < 0 || py > vh;
  if (hidden || off) animTo(s, x + (aw() / 2 - tx) / s, y + (vh / 2 - ty) / s); else draw();
}
function confidence(q) {        // -> [verdict, probability line, share 0..1]
  const mw = q[C] == "mw", pr = mw ? 1 - q[P] : q[P], pc = Math.round(100 * pr);
  const pct = pr > .99 ? ">99%" : Math.max(51, Math.min(99, pc)) + "%";
  const tier = pr >= .95 ? 0 : pr >= .75 ? 1 : 2;
  const v = mw ? ["A foreground star in the Milky Way", "Probably a foreground star in the Milky Way", "Uncertain: more likely a foreground star than an object beyond the Milky Way"][tier]
               : ["Beyond the Milky Way", "Probably beyond the Milky Way", "Uncertain: more likely beyond the Milky Way than a foreground star"][tier];
  const even = pr < .6 ? (mw ? "Uncertain: roughly even odds, leaning toward a foreground star" : "Uncertain: roughly even odds, leaning toward an object beyond the Milky Way") : v;
  return [even, (mw ? "Probability that it is a Milky Way star: " : "Probability that it lies beyond the Milky Way: ") + pct, pr, pct];
}
function mwBlurb(q) {           // a foreground star's own description, from Gaia DR3
  const plx = q[PLX], e = q[EPLX], out = [];
  if (plx != null && e && plx / e >= 5) {
    const dly = lyr(plx), vt = q[PM] != null ? 4.74 * q[PM] / plx : null, M = q[G] != null && q[GS] ? q[G] + 5 * Math.log10(plx / 100) : null;
    out.push("A star in the Milky Way about " + dly.toLocaleString("en-US") + " light-years away, measured by its {gaia|Gaia DR3} parallax.");
    if (vt != null) out.push("It crosses the sky at " + q[PM].toFixed(1) + " mas/yr, a sideways speed of about " + Math.round(vt) + " km/s" + (vt > 200 ? ", fast enough to suggest it belongs to the Milky Way's halo rather than its disk." : vt > 100 ? ", fast for a star of the Milky Way's disk; it may belong to the halo." : "."));
    if (M != null) { const Lsun = Math.pow(10, (4.67 - M) / 2.5); out.push(Lsun > 1.15 ? "It shines about " + (Lsun < 10 ? Lsun.toFixed(1) : fmtN(Lsun)) + " times as brightly as the Sun in Gaia's G band" + (Lsun > 30 ? ", too luminous for a Sun-like dwarf: most likely a giant star." : ".") : Lsun > 0.87 ? "It is about as luminous as the Sun in Gaia's G band." : "It is fainter than the Sun: about " + Number((100 * Lsun).toPrecision(2)) + "% of its luminosity in Gaia's G band, " + (Lsun >= 0.4 ? "typical of a dwarf star slightly cooler than the Sun." : "typical of a cool dwarf star.")); }
  } else if (plx != null && e && plx / e >= 2) {
    out.push("A star in the Milky Way, roughly " + lyr(plx).toLocaleString("en-US") + " light-years away (the {gaia|Gaia DR3} parallax is uncertain).");
    if (q[PM] != null) out.push("It crosses the sky at " + q[PM].toFixed(1) + " mas/yr.");
  } else if (q[PM] != null && q[PMS] >= 3) out.push("A star in the Milky Way. Its {gaia|Gaia DR3} parallax is too uncertain for a reliable distance, but its motion across the sky, " + q[PM].toFixed(1) + " mas/yr, " + (q[PMS] < 10 ? "indicates that it is much closer than Andromeda." : "places it far closer than Andromeda."));
  else out.push("A star without a measured distance; the evidence below points to a foreground star in the Milky Way.");
  return out.join(" ");
}
function recordLinks(q) {      // only records that exist: SIMBAD / NED counterparts and the catalogue rows that matched
  const L = [], ra = q[RA].toFixed(5), de = (q[DE] >= 0 ? "+" : "") + q[DE].toFixed(5);
  if (q[SIM]) L.push(link(D.meta.simbad + encodeURIComponent(q[SIM]), "SIMBAD"));
  if (q[NED]) L.push(link(D.meta.ned + encodeURIComponent(q[NED]), "NED"));
  const fl = q[FL] || 0;
  VZT.forEach((t, b) => { if (Math.floor(fl / Math.pow(2, b)) % 2) L.push(link(D.meta.vizier + "?-source=" + encodeURIComponent(t[0]) + "&-c=" + encodeURIComponent(ra + " " + de) + "&-c.rs=" + t[1] + "&-out.max=10", t[2])); });
  return L;
}
function select(i, fly) {
  sel = i; selN = null; hov = -1;
  if (i < 0) { close(); return; }
  const q = rows[i], c = q[C], mw = c == "mw", bl = c == "bl", nm = namedOf(q[NAME]), big_ = c == "nuc" || !!nm;
  const kc = bl ? BKC[q[BK]] : c, pr0 = q[P] == null ? 1 : mw ? 1 - q[P] : q[P];
  let title = titleOf(q), kind = (/ in the halo$/.test(kindOf(q)) && /halo/.test(where(q)) ? kindOf(q).replace(/ in the halo$/, "") : kindOf(q)) + (/^(Possib|Probab)/.test(kindOf(q)) ? where(q).replace(/^ (probably|possibly) in /, " in ") : where(q));
  if (!big_ && !bl && q[P] != null && pr0 < .75 && title == kindOf(q) && !/^(Possibl|Probabl|Unidentified|Uncertain)/.test(title)) title = "Possibly " + (/^[aeiou]/i.test(title) ? "an " : "a ") + title.replace(/^(?!Milky|Andromeda)\w/, ch => ch.toLowerCase());
  const code = nameOf(q);
  let sub = c == "nuc" ? (NUC[q[NAME]] || [""])[0] : nm ? nm.s : title == kindOf(q) ? (code ? ((q[IQ] && q[IQ][1].includes(code) ? (q[IQ][0] == 3 ? "Possibly " : q[IQ][0] == 2 ? "Probably " : "Catalogued as ") : "Catalogued as ") + code) : (where(q) ? where(q).trim().replace(/^./, ch => ch.toUpperCase()) : "")) : kind;
  if (title != kindOf(q) && !nm && c != "nuc") sub = /^Possibly/.test(title) ? where(q).trim().replace(/^./, ch => ch.toUpperCase()) : kind;
  let head;
  if (bl) {
    const f = q[REM], share = f == null ? "some" : "about " + Math.max(1, Math.round(100 * f)) + "%";
    head = "<p class='verdict'>A Milky Way star sits right in front of it and supplies " + share + " of the light here; with the Milky Way stars hidden, only the object behind it shows.</p>";
  } else if (big_) head = "";
  else if (q[P] == null) head = "<p class='verdict'>A known star cluster in Andromeda, beyond the Milky Way.</p>";
  else {
    const [v, ch, pr, pct] = confidence(q);
    head = "<p class='verdict'><span>" + esc(v) + "</span><b class='pct' aria-hidden='true'>" + pct + "</b></p><div class='meter" + (mw ? " mw" : "") + "' aria-hidden='true'><i style='width:" + Math.round(100 * pr) + "%'></i></div>" +
      "<p class='chance'><span class='sr'>" + esc(ch) + "</span><span aria-hidden='true'>" + (mw ? "chance it is a Milky Way star" : "chance it lies beyond the Milky Way") + "</span>" + (q[U] == 2 ? " · some of the evidence conflicts (see below)" : "") + "</p>";
  }
  const iq = q[IQ] ? "<p class='iq lv" + q[IQ][0] + "'>" + rich(q[IQ][1]) + "</p>" : "";
  let dist = "";
  if (mw) dist = "";
  else if (c == "nuc") dist = (NUC[q[NAME]] || ["", ""])[1];
  else if (nm) dist = "";
  else if (q[Z] != null && q[LB] != null) dist = "";
  else if (M31.has(kc) && inM110(q)) dist = "If it belongs to M110, it is about 2.7 million light-years away.";
  else if (M31.has(kc)) dist = (c == "bl" ? sureM31(q) && kc != "cc" : where(q).startsWith(" in ")) ? "Distance: about 2.5 million light-years, with Andromeda." : "If it belongs to Andromeda, it is about 2.5 million light-years away.";
  const desc = c == "nuc" ? esc(NAMEDX[{"M32 (NGC 221)": "M32", "M110 (NGC 205)": "M110", "Centre of Andromeda (M31)": "Centre of Andromeda"}[q[NAME]]] || "") : nm && NAMEDX[nm.n] ? esc(NAMEDX[nm.n]) : mw ? rich(mwBlurb(q)) : q[DS] ? rich(q[DS]) : "";
  const fix = t => t.replace(/^Redshift ([\d.]+)(.*?): its light left it (.*)$/, (m, zz, src, rest) => "Redshift " + zz + src + ": the expanding universe has stretched its light by a factor of " + (1 + +zz).toFixed(2) + " since it left, " + rest);
  const pro = txt(q, q[EV]).map(fix), con = txt(q, q[EA]).map(fix), nt = NT == null ? [] : txt(q, q[NT]);
  const li = (t, hide) => "<li" + (hide ? " hidden" : "") + ">" + rich(t) + "</li>";
  const all = pro.length + con.length + nt.length <= 6, np = all ? pro.length : Math.min(4, pro.length), nc = all ? con.length : Math.min(2, con.length), nn = all ? nt.length : Math.min(2, nt.length);
  const hidden = pro.length - np + con.length - nc + nt.length - nn;
  const list = (h, L, n) => L.length ? "<h3>" + h + "</h3><ul>" + L.map((t, k) => li(t, k >= n)).join("") + "</ul>" : "";
  const recs = recordLinks(q);
  const mag = q[G] == null || c == "nuc" ? "" : (q[GS] ? "G " + q[G].toFixed(2) + " (" + link(REFS.gaia[1], "Gaia DR3") + ")" : "G ≈ " + q[G].toFixed(1) + " (measured in this image)") + " · ";
  if (dist && /million light-years/.test(desc)) dist = "";
  openCard("<h2>" + esc(title) + "</h2>" + (sub ? "<p class='kind'>" + esc(sub) + "</p>" : "") + head +
    (desc ? "<p class='what'>" + desc + "</p>" : "") + (dist ? "<p class='dist'>" + esc(dist) + "</p>" : "") + iq +
    list(bl ? "About the object behind" : "Evidence", pro, np) + list(bl ? "About the star in front" : "Evidence against", con, nc) + list("Other notes", nt, nn) +
    (hidden ? "<button class='more'>+" + hidden + " more</button>" : "") +
    (recs.length ? "<h3>Records</h3><p class='recs'>" + recs.map(r => "<span class='rl'>" + r + "</span>").join(" ") + "</p>" : "") +
    "<p class='meta'>" + mag + esc(hms(q[RA], q[DE])) + "</p>",
    title + ". " + (bl ? "Behind a Milky Way star; with the Milky Way stars hidden, only the object behind it shows." : big_ ? sub : q[P] == null ? "A known star cluster in Andromeda." : confidence(q)[0] + "."));
  setHash(q[NAME] || "id" + q[0]);
  keepVisible(q[X], q[Y], ringR(i), fly, Math.max(s, Math.min(radOf(i) <= 6 ? 2 : 1.25, 30 / Math.max(radOf(i), 4))));
}
function showNamed(n, fly) {
  sel = -1; selN = n; hov = -1;
  openCard("<h2>" + esc(n.n) + "</h2><p class='kind'>" + esc(n.s) + "</p>" + (NAMEDX[n.n] ? "<p class='what'>" + esc(NAMEDX[n.n]) + "</p>" : ""), n.n + ". " + n.s);
  setHash(n.n);
  if (n.ell) { if (fly || sheet()) animTo(sheet() ? minS() : coverS(), n.x, n.y); else draw(); }
  else keepVisible(n.x, n.y, n.r * s, fly, Math.max(s, Math.min(1.25, 160 / Math.max(n.r, 20))));
}
function show(t, fly) { if (t == null) return false; if (typeof t == "number") { if (rows[t][C] == "mw" && mode == "bg") setMode("stars"); select(t, fly); } else showNamed(t, fly); return true; }

// ---------- deep links (#o=B023)
function setHash(h) { if (!useHash) return; try { history.replaceState(null, "", h ? "#o=" + encodeURIComponent(h).replace(/%20/g, "+") : location.pathname + location.search); } catch (e) { } }
function fromHash() { const m = /^#o=(.+)$/.exec(location.hash); if (useHash && m) { user = true; show(findIndex(decodeURIComponent(m[1].replace(/\+/g, " "))), true); } }
if (useHash) window.addEventListener("hashchange", fromHash);

// ---------- pointer interaction
let ptrs = new Map(), moved = false, pinch0 = 0, hint = $(".hint");
if (hint && coarse) hint.textContent = "Tap anything to see what it is";
const pos = e => { const r = cv.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
function dismissHint() { if (hint) { hint.classList.add("gone"); const h = hint; setTimeout(() => h.remove(), 700); hint = null; } }
if (!playIntro) setTimeout(dismissHint, 9000);
let idleT = 0, touched = false;
function idle(v) { clearTimeout(idleT); root.classList.remove("idle"); if (v !== false && !coarse && touched) idleT = setTimeout(() => { if (!root.classList.contains("carded") && !root.classList.contains("searching") && !labels) root.classList.add("idle"); }, 5000); }
root.addEventListener("pointermove", () => idle()); root.addEventListener("keydown", () => idle());
root.addEventListener("pointerdown", () => { touched = true; idle(); }, true); root.addEventListener("wheel", () => { touched = true; }, {passive: true, capture: true});
const inImage = c => !wide || c.x < aw();
let mp = null;               // last mouse position over the canvas, so the hover follows zoom, view and label changes
function hoverAt(c) { if (!c || root.classList.contains("intro") || angRaf) return; const h = inImage(c) ? pick(c.x, c.y, 8) : -1; if (h != hov) { hov = h; draw(); } cv.classList.toggle("hot", h >= 0); }
let vel = [0, 0], velT = 0;    // the drag's recent velocity (px/ms, smoothed), for the coast on release
cv.addEventListener("pointerdown", e => { cancelAnimationFrame(anim); stopWheel(); stopGlide(); vel = [0, 0]; zT = 0; cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, pos(e)); moved = false;
  if (ptrs.size == 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
cv.addEventListener("pointermove", e => {
  const p = ptrs.get(e.pointerId), c = pos(e);
  if (!p) { if (e.pointerType == "mouse") { mp = c; hoverAt(c); } return; }
  if (ptrs.size == 1) { const dx = c.x - p.x, dy = c.y - p.y; if (Math.abs(dx) + Math.abs(dy) > (e.pointerType == "touch" ? 10 : 4) || moved) { moved = true; user = true; cv.classList.add("drag"); ox += dx; oy += dy; clamp(); draw(); p.x = c.x; p.y = c.y;
    const now = e.timeStamp, dt = Math.max(1, now - (velT || now - 16)), w = Math.min(1, dt / 40); vel = [vel[0] * (1 - w) + dx / dt * w, vel[1] * (1 - w) + dy / dt * w]; velT = now; } }
  else if (ptrs.size == 2) { vel = [0, 0]; p.x = c.x; p.y = c.y; const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) zoomAt(d / pinch0, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch0 = d; moved = true; }
});
cv.addEventListener("pointerup", e => {
  if (ptrs.size == 1 && !moved && infoOpen()) setInfo(false);
  else if (ptrs.size == 1 && !moved) {
    const c = pos(e), i = inImage(c) ? pick(c.x, c.y, e.pointerType == "touch" ? 18 : 8) : -1;
    if (i >= 0) select(i);
    else if (card.classList.contains("show") && !card.classList.contains("home")) close();          // a click on empty sky first closes the open card
    else { const n = inImage(c) && pickNamed(c.x, c.y); if (n) showNamed(n); }
    dismissHint();
  }
  else if (ptrs.size == 1 && moved && e.timeStamp - velT < 60) {           // a flick coasts on, slowing over about a third of a second
    const v = Math.hypot(vel[0], vel[1]), cap = Math.min(1, 4 / (v || 1)); if (v > .25) glide(vel[0] * cap * 300, vel[1] * cap * 300, 300, false); }
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; cv.classList.remove("drag"); velT = 0;
});
cv.addEventListener("pointerdown", () => { kbd = false; }, true);
cv.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); cv.classList.remove("drag"); });
cv.addEventListener("pointerleave", () => { mp = null; if (hov >= 0) { hov = -1; cv.classList.remove("hot"); draw(); } });
cv.addEventListener("wheel", e => { e.preventDefault(); if (!e.deltaY) return; const c = pos(e); wheelZoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), c.x, c.y); }, {passive: false});
let gs = 1;
cv.addEventListener("gesturestart", e => { e.preventDefault(); gs = 1; });
cv.addEventListener("gesturechange", e => { e.preventDefault(); if (ptrs.size || !e.scale) return; const c = pos(e); wheelZoom(e.scale / gs, c.x, c.y); gs = e.scale; });
cv.addEventListener("gestureend", e => { e.preventDefault(); });
cv.addEventListener("dblclick", e => { const c = pos(e); zoomBy(2, c.x, c.y); });
// keys are heard page-wide: Safari does not focus a button when it is clicked, so after a click the focus is often on the page itself
document.addEventListener("keydown", e => {
  if (!root.contains(e.target) && (e.target != document.body || e.defaultPrevented || document.querySelector(".site-nav.open"))) return;
  if (e.target.tagName == "INPUT") { if (e.key == "Escape") { e.preventDefault(); closeSearch(); A("find").focus(); } return; }
  if (aboutEl.classList.contains("show")) { trap(e); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key, st = 80, onCv = e.target == cv; kbd = true;
  if (k == "Escape") { if (infoOpen()) { setInfo(false); tb.focus(); } else close(true); }
  else if ((k == "Enter" || k == " ") && onCv) { const i = pick(aw() / 2, vh / 2, 24); if (i >= 0) select(i, true); else { const n = pickNamed(aw() / 2, vh / 2); if (n) showNamed(n); else flash("Nothing to select at the centre; move with the arrow keys"); } }
  else if (k == "+" || k == "=") zoomBy(1.4, aw() / 2, vh / 2); else if (k == "-") zoomBy(1 / 1.4, aw() / 2, vh / 2);
  else if (k == "s") setMode(mode == "bg" ? "stars" : "bg"); else if (k == "l") setLabels(!labels); else if (k == "/") openSearch();
  else if (k.startsWith("Arrow") && onCv) { user = true; glide(k == "ArrowLeft" ? st : k == "ArrowRight" ? -st : 0, k == "ArrowUp" ? st : k == "ArrowDown" ? -st : 0, 70, true); }
  else return;
  e.preventDefault();
});

// ---------- controls
function setMode(m) {
  if (m == mode) return; fadeFrom = mode; mode = m; A("stars").setAttribute("aria-checked", m == "stars");
  flash(m == "stars" ? "Original photograph: " + (counts.mw || 0).toLocaleString("en-US") + " Milky Way stars shown" : "Milky Way stars hidden");
  if (reduce) { fadeT = 1; draw(); }
  else { fadeT = 0; let t0 = null; const step = t => { if (t0 === null) t0 = t; fadeT = Math.max(0, Math.min(1, (t - t0) / 300)); render(); if (fadeT < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  if (sel >= 0 && m == "bg" && rows[sel][C] == "mw") close();
  if (hov >= 0 && !pickable(hov)) hov = -1; hoverAt(mp);
}
function setLabels(v) { if (v) dismissHint(); labels = v; cancelAnimationFrame(labRaf);
  if (reduce) labA = v ? 1 : 0;
  else { const a0 = labA, a1 = v ? 1 : 0; let t0 = null; const step = t => { if (t0 === null) t0 = t; const u = Math.min(1, (t - t0) / 250); labA = a0 + (a1 - a0) * u * (2 - u); draw(); labRaf = u < 1 ? requestAnimationFrame(step) : 0; }; labRaf = requestAnimationFrame(step); } A("labels").setAttribute("aria-pressed", v); legend.classList.toggle("show", v); root.classList.toggle("labels-on", v); draw(); hoverAt(mp); }
A("stars").onclick = () => setMode(mode == "bg" ? "stars" : "bg");
A("labels").onclick = () => setLabels(!labels);
A("in").onclick = () => zoomBy(1.6, aw() / 2, vh / 2); A("out").onclick = () => zoomBy(1 / 1.6, aw() / 2, vh / 2);
A("fit").onclick = () => { user = true; if (overlay) { const [cx, cy] = startCentre(); animTo(coverS(), cx, cy); } else animTo(minS(), W / 2, H / 2); };
const legend = $(".legend"), nOf = c => (counts[c.k] || 0) + (c.also || []).reduce((t, a) => t + (counts[a] || 0), 0);
legend.innerHTML = CATS.map((c, k) => "<button data-k='" + c.k + "' aria-pressed='" + c.on + "'" + (k >= 3 ? " class='extra'" : "") + "><svg width='12' height='12' aria-hidden='true'><circle cx='6' cy='6' r='4.5' fill='none' stroke='" + c.col + "' stroke-width='1.8'/></svg>" +
  esc(c.n) + " <b>" + nOf(c).toLocaleString("en-US") + "</b></button>").join("") + "<button class='fold' aria-expanded='false'>+" + (CATS.length - 3) + " more</button>";
legend.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.classList.contains("fold")) { const v = !legend.classList.contains("all"); legend.classList.toggle("all", v); b.setAttribute("aria-expanded", v); b.textContent = v ? "Fewer" : "+" + (CATS.length - 3) + " more"; return; }
  const c = CATS.find(c => c.k == b.dataset.k), v = !on[c.k]; [c.k, ...(c.also || [])].forEach(a => on[a] = v); b.setAttribute("aria-pressed", v); draw();
});
let flashT = 0;
function flash(t) { if (root.classList.contains("searching")) return; if (live) { live.textContent = ""; requestAnimationFrame(() => { live.textContent = t; }); } msg.textContent = t; msg.hidden = false; clearTimeout(flashT); flashT = setTimeout(() => { msg.hidden = true; }, 2200); }
const sw = $(".search"), si = sw.querySelector("input"), msg = $(".msg");
let dl = null;
function openSearch() {
  if (!dl) {
    dl = document.createElement("datalist"); dl.id = "a26-names-" + rootN; si.setAttribute("list", dl.id);
    const L = D.named.map(n => n.n).concat(rows.filter(q => q[NAME] && /^(gc|yc|hc|gal|qso|nuc)$/.test(q[C])).map(q => q[NAME]));
    dl.innerHTML = [...new Set(L)].map(t => "<option value='" + esc(t) + "'>").join(""); root.appendChild(dl);
  }
  sw.classList.add("open"); root.classList.add("searching"); si.focus(); dismissHint();
}
function closeSearch() { sw.classList.remove("open"); root.classList.remove("searching"); si.value = ""; msg.hidden = true; si.blur(); }
if (A("sclose")) A("sclose").onclick = () => { closeSearch(); A("find").focus(); };
A("find").onclick = () => { if (!sw.classList.contains("open")) openSearch(); else if (si.value.trim()) find(); else closeSearch(); };
si.addEventListener("keydown", e => { if (e.key == "Enter") { e.preventDefault(); find(); } });
si.addEventListener("input", () => { msg.hidden = true; });
si.addEventListener("blur", () => setTimeout(() => { if (!si.value.trim() && !sw.contains(document.activeElement) && document.activeElement != A("find")) closeSearch(); }, 150));
function find() {
  const t = si.value.trim(); if (!t) return;
  const r = findIndex(t);
  if (r == null) { msg.textContent = "No match for “" + t + "”. Try B023, UGC 394 or M110."; msg.hidden = false; return; }
  user = true; closeSearch(); show(r, true); const h = card.querySelector("h2"); if (h) { h.tabIndex = -1; h.focus({preventScroll: true}); }
}
const aboutEl = $(".about"); let aboutFrom = null;
function about(v) {
  aboutEl.classList.toggle("show", v); [...root.children].forEach(e => { if (e !== aboutEl) e.inert = v; });
  if (v) { aboutFrom = document.activeElement; aboutEl.querySelector(".x").focus(); } else if (aboutFrom && aboutFrom.focus) aboutFrom.focus();
}
function trap(e) {
  if (e.key == "Escape") { e.preventDefault(); about(false); return; }
  if (e.key != "Tab") return;
  const f = [...aboutEl.querySelectorAll("a[href], button")]; if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i == f.length - 1) { e.preventDefault(); f[0].focus(); }
}
A("about").onclick = () => about(true); aboutEl.querySelector(".x").onclick = () => about(false);
aboutEl.addEventListener("click", e => { if (e.target == aboutEl) about(false); });
const kept = rows.length - (counts.mw || 0);
const NUMS = [[counts.mw, "Milky Way stars in front of Andromeda"], [kept, "objects beyond the Milky Way: in Andromeda or far behind it"], [(counts.gc || 0) + (counts.yc || 0) + (counts.hc || 0), "star clusters in Andromeda"],
  [(counts.gal || 0) + (counts.gcand || 0), "galaxies far behind Andromeda (" + (counts.gal || 0) + " of them catalogued)"], [counts.qso, "quasars with measured redshifts"]];
function homeNums() { return NUMS.map(f => "<div><b>" + (f[0] || 0).toLocaleString("en-US") + "</b>" + esc(f[1]) + "</div>").join(""); }
root.querySelectorAll(".about .nums, .info .nums").forEach(e => { e.innerHTML = homeNums(); });

// ---------- title drop-down (overlay layout): the project description and the numbers
function setInfo(v) { if (!tb) return; info.hidden = !v; tb.setAttribute("aria-expanded", v); root.classList.toggle("info-open", v); if (v) { idle(false); draw(); } }
function infoOpen() { return !!tb && !info.hidden; }
if (tb) tb.onclick = () => { const v = info.hidden; if (v && card.classList.contains("show") && !wide) close(); setInfo(v); };

// ---------- intro: wait for both full-size images (at most 3.5 s, then use what has arrived), fade in with stars, then remove them
const T_IN = 1500, T_HOLD = 600, T_OUT = 1400, introT0 = performance.now();
let introPoll = 0, introDone = !playIntro;
const ease = u => u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
function maybeIntro() {
  if (introDone || introOn) return;
  if ((ok(img.stars) && ok(img.bg)) || (performance.now() - introT0 > 3500 && pic("stars") && pic("bg"))) startIntro();
}
function startIntro() {
  clearInterval(introPoll); introOn = true; root.classList.add("playing"); let t0 = null; root.dataset.introStarted = Math.round(performance.now());
  const step = t => {
    if (!introOn) return; if (t0 === null) t0 = t; const u = t - t0;
    introA = ease(Math.min(1, u / T_IN)); fadeT = ease(Math.max(0, Math.min(1, (u - T_IN - T_HOLD) / T_OUT)));
    if (u >= T_IN + T_HOLD + T_OUT) { endIntro(); return; }
    render(); requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function endIntro() {
  if (introDone) return; introDone = true; introOn = false; clearInterval(introPoll);
  introA = 1; fadeT = 1; fadeFrom = null; root.classList.remove("intro", "playing"); draw();
  root.dataset.introEnded = Math.round(performance.now());
  setTimeout(dismissHint, 8000);
}
if (playIntro) {
  introPoll = setInterval(maybeIntro, 150);
  const skip = () => endIntro();          // any interaction skips the intro
  root.addEventListener("pointerdown", skip, {capture: true, once: true}); root.addEventListener("wheel", skip, {capture: true, once: true, passive: true});
  root.addEventListener("keydown", skip, {capture: true, once: true});
}
if (window.self === window.top && root.parentElement === document.body) cv.focus({preventScroll: true});
const back = $(".back"); if (back && root.dataset.back) { back.href = root.dataset.back; back.hidden = false; }
root.a26 = {img, sm, rows, get mode() { return mode; }, get view() { return {s, ox, oy, vw, vh, wide, pw, W, H, ang: ANG, fit: FIT, cover: coverS()}; }, zoomAt, select, show, setView, find: findIndex, setMode, setLabels, pick, pickable, ringR, radOf};   // inspection hook (tests)
}
})();
