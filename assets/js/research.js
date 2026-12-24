/* research.js: the two small demos on the Research page.
   [data-demo="leak"]   E-mode polarization pattern; rotating every stick by a small error turns some of it into fake B-mode
   [data-demo="grating"] star camera looking through a grating locked to the wire grid: the rainbow streaks point along the grid,
                         and since the stars are in the same picture, the grid angle is measured against the sky directly */

const DPR = () => Math.min(2, devicePixelRatio || 1);
const rad = (d) => (d * Math.PI) / 180;

function fit(canvas) {
  const r = canvas.getBoundingClientRect(), k = DPR();
  canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k);
  const g = canvas.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0);
  return { g, w: r.width, h: r.height };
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
  function draw() {
    const { g, w, h } = fit(canvas), a = rad(+slider.value);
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
    slider.setAttribute("aria-valuetext", `${(+slider.value).toFixed(1)} degrees`);
    out.textContent = `${(+slider.value).toFixed(1)}° off → ${f < 0.001 ? (f * 100).toPrecision(2) : (f * 100).toFixed(f < 0.1 ? 2 : 0)}% of the E-mode signal shows up as fake B-mode`;
    bar.style.width = `${Math.max(0.4, f * 100)}%`;
  }
  slider.addEventListener("input", draw);
  new ResizeObserver(draw).observe(canvas);
}

/* ---------- 2: the grating trick ---------- */
function grating(root) {
  const canvas = root.querySelector("canvas");
  const [gridIn, rollIn] = root.querySelectorAll("input");
  const outs = root.querySelectorAll("output");
  const R = rng(42);
  const stars = Array.from({ length: 150 }, () => ({ x: R() * 2 - 1, y: R() * 2 - 1, m: R() ** 3 }));   // mostly faint, a few bright
  let jitter = 0;
  function draw() {
    const { g, w, h } = fit(canvas);
    const th = rad(+gridIn.value), ph = rad(+rollIn.value), cx = w / 2, cy = h / 2, S = Math.hypot(w, h) / 2;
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
    jitter = (R() - 0.5) * 0.004;   // single-exposure scatter in the paper's simulations is about 0.002°
    outs[0].textContent = `${wrap(+gridIn.value + +rollIn.value).toFixed(1)}°`;
    outs[1].textContent = `${(+rollIn.value).toFixed(1)}°`;
    outs[2].textContent = `${wrap(+gridIn.value + jitter).toFixed(3)}°`;
    for (const i of [gridIn, rollIn]) i.setAttribute("aria-valuetext", `${(+i.value).toFixed(1)} degrees`);
  }
  for (const i of [gridIn, rollIn]) i.addEventListener("input", draw);
  // dragging on the picture turns the grid
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    const r = canvas.getBoundingClientRect();
    drag = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, a0: Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2), v0: +gridIn.value };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx), d = ((a - drag.a0) * 180) / Math.PI;
    gridIn.value = String(((drag.v0 + d) % 180 + 180) % 180); draw();
  });
  const end = () => (drag = null);
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
  new ResizeObserver(draw).observe(canvas);
}

document.querySelectorAll('[data-demo="leak"]').forEach(leak);
document.querySelectorAll('[data-demo="grating"]').forEach(grating);
