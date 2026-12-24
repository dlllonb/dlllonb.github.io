/* research.js: the two small demos on the Research page.
   [data-demo="leak"]   E-mode polarization pattern; rotating every stick by a small error turns some of it into fake B-mode
   [data-steps]         scroll steps beside the first demo, each easing it to its own angle
   [data-demo="grating"] star camera looking through a grating locked to the wire grid: the rainbow streaks point along the grid,
                         and since the stars are in the same picture, the grid angle is measured against the sky directly */

import { strip } from "./strip.js";

const DPR = () => Math.min(2, devicePixelRatio || 1);
const rad = (d) => (d * Math.PI) / 180;

function fit(canvas) {
  const r = canvas.getBoundingClientRect(), k = DPR(), W = Math.round(r.width * k), H = Math.round(r.height * k);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }   // only reallocate when the size changes
  const g = canvas.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0);
  return { g, w: r.width, h: r.height };
}
const still = matchMedia("(prefers-reduced-motion: reduce)");

/* The pictures never jump: what's drawn eases toward the inputs' values (time constant tau, in ms),
   the way the Andromeda viewer follows its targets. set() moves an input from code (a scroll step, a drag),
   and then the slider thumb glides along with the picture. period: angles that wrap (the grid's 0..180)
   take the short way round. */
function follower(inputs, draw, { tau = 260, period = [] } = {}) {
  const v = inputs.map((i) => +i.value), tg = [...v], auto = inputs.map(() => false);
  let raf = 0, last = 0;
  const diff = (n) => { const p = period[n], d = tg[n] - v[n]; return p ? ((d % p) + p * 1.5) % p - p / 2 : d; };
  function tick(t) {
    const dt = last ? Math.min(64, t - last) : 16; last = t;
    const k = still.matches ? 1 : 1 - Math.exp(-dt / tau);
    let moving = false;
    v.forEach((_, n) => {
      const d = diff(n);
      if (Math.abs(d) < 0.002) v[n] += d; else { v[n] += d * k; moving = true; }
      if (auto[n]) inputs[n].value = String(period[n] ? ((v[n] % period[n]) + period[n]) % period[n] : v[n]);
    });
    draw(v, !moving);
    if (moving) raf = requestAnimationFrame(tick); else { raf = 0; last = 0; auto.fill(false); }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  inputs.forEach((inp, n) => inp.addEventListener("input", () => { tg[n] = +inp.value; auto[n] = false; kick(); }));
  return {
    v, redraw: () => draw(v, !raf),
    set(n, val) { tg[n] = val; auto[n] = true; kick(); },
  };
}
// seeded random numbers, so the star field is the same on every visit
function rng(seed) { return () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }

/* ---------- 1: E to B leakage ---------- */
function leak(root) {
  const canvas = root.querySelector("canvas"), slider = root.querySelector("input"), out = root.querySelector("output"), bar = root.querySelector(".leak-bar i");
  // a few hot and cold spots; around a hot spot E-mode sticks run tangentially, around a cold spot radially
  // spread on a jittered grid so each one reads as its own little rosette
  const R = rng(7), spots = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) spots.push({ x: (i + 0.5 + (R() - 0.5) * 0.5) / 4, y: (j + 0.5 + (R() - 0.5) * 0.4) / 2, s: (i + j) % 2 ? 1 : -1, r: 0.075 + R() * 0.03 });
  function draw([deg]) {
    const { g, w, h } = fit(canvas), a = rad(deg);
    g.clearRect(0, 0, w, h);
    const step = w < 420 ? 14 : 17;
    for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) {
      let sx = 0, sy = 0;
      for (const p of spots) {   // sum each spot's pattern as a spin-2 field (angles doubled), weighted by distance
        const dx = x / w - p.x, dy = (y - p.y * h) / w, d2 = dx * dx + dy * dy, wgt = Math.exp(-d2 / (p.r * p.r)) * p.s;
        const phi = Math.atan2(dy, dx) * 2;
        sx += wgt * Math.cos(phi); sy += wgt * Math.sin(phi);
      }
      const amp = Math.min(1, Math.hypot(sx, sy) * 1.6);
      if (amp < 0.18) continue;
      const ang = Math.atan2(sy, sx) / 2 + Math.PI / 2 + a, L = 3 + amp * (step * 0.36);
      g.strokeStyle = `rgba(232, 184, 106, ${0.35 + amp * 0.6})`; g.lineWidth = 1.6; g.lineCap = "round";
      g.beginPath(); g.moveTo(x - Math.cos(ang) * L, y - Math.sin(ang) * L); g.lineTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L); g.stroke();
    }
    const f = Math.sin(2 * a) ** 2;
    // the readout changes every frame, so it isn't a live region; the slider itself says the result
    slider.setAttribute("aria-valuetext", `${(+slider.value).toFixed(1)} degrees, ${(f * 100).toPrecision(2)}% leaks into B-mode`);
    out.textContent = `${deg.toFixed(1)}° off → ${f < 0.001 ? (f * 100).toPrecision(2) : (f * 100).toFixed(f < 0.1 ? 2 : 0)}% of the E-mode signal shows up as fake B-mode`;
    bar.style.width = `${Math.max(0.4, f * 100)}%`;
  }
  const fol = follower([slider], draw, { tau: 300 });
  new ResizeObserver(fol.redraw).observe(canvas);
  return fol;
}

/* ---------- 2: the grating trick ---------- */
function grating(root) {
  const canvas = root.querySelector("canvas");
  const [gridIn, rollIn] = root.querySelectorAll("input");
  const outs = root.querySelectorAll("output");
  const R = rng(42);
  const stars = Array.from({ length: 150 }, () => ({ x: R() * 2 - 1, y: R() * 2 - 1, m: R() ** 3 }));   // mostly faint, a few bright
  let jitter = 0;
  function draw([gd, rd], settled) {
    const { g, w, h } = fit(canvas);
    const th = rad(gd), ph = rad(rd), cx = w / 2, cy = h / 2, S = Math.hypot(w, h) / 2;
    g.fillStyle = "#06080d"; g.fillRect(0, 0, w, h);
    const dir = th + ph, ux = Math.cos(dir), uy = Math.sin(dir), k = Math.min(1, w / 760);   // k: shorter streaks on small screens   // streaks point along the grid, as the camera sees it
    for (const s of stars) {
      const x = cx + (s.x * Math.cos(ph) - s.y * Math.sin(ph)) * S, y = cy + (s.x * Math.sin(ph) + s.y * Math.cos(ph)) * S;
      if (x < -60 || y < -60 || x > w + 60 || y > h + 60) continue;
      const b = 0.25 + s.m * 0.75;
      if (s.m > 0.12) {   // the brighter stars get first-order spectra on both sides, blue end nearest the star
        for (const side of [-1, 1]) for (let t = 0; t < 1; t += 0.08) {
          const d0 = (8 + t * (14 + s.m * 34)) * k + 3, d1 = d0 + (14 + s.m * 34) * 0.09 * k;
          g.strokeStyle = `hsla(${250 - t * 250}, 90%, 62%, ${0.15 + s.m * 0.55})`; g.lineWidth = 1 + s.m * 2.2;
          g.beginPath(); g.moveTo(x + side * ux * d0, y + side * uy * d0); g.lineTo(x + side * ux * d1, y + side * uy * d1); g.stroke();
        }
      }
      g.fillStyle = `rgba(235, 240, 255, ${b})`;
      g.beginPath(); g.arc(x, y, 0.6 + s.m * 2.4, 0, Math.PI * 2); g.fill();
    }
    // the grid dial, bottom left: wires drawn across the direction the light gets spread
    const r = Math.min(46, w * 0.09), dx = 16 + r, dy = h - 16 - r;
    g.save(); g.translate(dx, dy);
    g.fillStyle = "rgba(14, 19, 32, .85)"; g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.clip(); g.rotate(dir + Math.PI / 2); g.strokeStyle = "rgba(200, 210, 230, .55)";
    for (let k = -r; k <= r; k += 5) { g.beginPath(); g.moveTo(k, -r); g.lineTo(k, r); g.stroke(); }
    g.restore();
    const wrap = (d) => ((d % 180) + 180) % 180;
    if (settled) jitter = (R() - 0.5) * 0.004;   // single-exposure scatter in the paper's simulations is about 0.002°: a new "exposure" each time it comes to rest
    outs[0].textContent = `${wrap(gd + rd).toFixed(1)}°`;
    outs[1].textContent = `${rd.toFixed(1)}°`;
    outs[2].textContent = `${wrap(gd + jitter).toFixed(3)}°`;
    for (const i of [gridIn, rollIn]) i.setAttribute("aria-valuetext", `${(+i.value).toFixed(1)} degrees`);
  }
  const fol = follower([gridIn, rollIn], draw, { tau: 140, period: [180] });
  // dragging on the picture turns the grid
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    const r = canvas.getBoundingClientRect();
    drag = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, a0: Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2), v0: fol.v[0] };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx), d = ((a - drag.a0) * 180) / Math.PI;
    fol.set(0, drag.v0 + d);
  });
  const end = () => (drag = null);
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
  new ResizeObserver(fol.redraw).observe(canvas);
}

/* ---------- the problem, as a scroll story: each step turns the leak demo to its own angle ---------- */
function steps(root, demo) {
  const list = [...root.querySelectorAll(".step")];
  let cur = -1;
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) {
      const i = list.indexOf(e.target); if (i === cur) continue; cur = i;
      list.forEach((s, k) => s.classList.toggle("on", k === i));
      demo.set(0, +e.target.dataset.angle);
    }
  }, { rootMargin: "-50% 0px -30% 0px" });
  list.forEach((s) => io.observe(s));
}

const demos = new Map();
document.querySelectorAll('[data-demo="leak"]').forEach((el) => demos.set(el, leak(el)));
document.querySelectorAll('[data-demo="grating"]').forEach(grating);
document.querySelectorAll("[data-steps]").forEach((root) => { const d = demos.get(root.querySelector('[data-demo="leak"]')); if (d) steps(root, d); });
document.querySelectorAll(".before").forEach((sec) => {
  const nav = sec.querySelector(".strip-nav"), [prev, next] = nav.querySelectorAll("button");
  strip(sec.querySelector(".strip"), { prev, next, nav });
});
