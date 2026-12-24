/* cv.js: the timeline at the top of the CV. Each bar points at a CV entry (by id); hovering or focusing a bar
   lights up that entry, and clicking scrolls to it. Dates are decimal years; "now" runs to the present. */

const NOW = 2026.98;
const LANES = [
  ["The sky", [["cv-astro", "Astrophotography", 2017.3, NOW]]],
  ["School", [["cv-uchicago", "UChicago", 2021.7, 2025.45], ["cv-uva", "UVA PhD", 2025.62, NOW]]],
  ["Research", [["cv-tess", "TESS planets", 2022.92, 2024.62], ["cv-helix", "HELIX", 2023.67, 2025.45], ["cv-lensing", "Lensing", 2024.1, 2025.45], ["cv-cmb", "CMB calibration", 2025.62, NOW]]],
  ["Building", [["cv-heliostat", "Heliostat", 2023.1, 2025.45], ["cv-pulsea", "PULSE-A", 2024.0, 2025.45], ["cv-rise", "Rise", 2024.42, 2024.72]]],
  ["People", [["cv-ras", "Astronomy club", 2022.67, 2025.45], ["cv-ta-uc", "TA", 2024.25, 2024.45], ["cv-ta-uva", "TA", 2025.67, 2025.95], ["cv-mentor", "Mentoring", 2026.3, NOW]]],
];
const Y0 = 2017, Y1 = 2027;
// 2017-2021 was mostly just the backyard, so it gets less room: the first four years share 22% of the width
const SPLIT = 2021, LEFT = 22;
const pct = (y) => (y < SPLIT ? ((y - Y0) / (SPLIT - Y0)) * LEFT : LEFT + ((y - SPLIT) / (Y1 - SPLIT)) * (100 - LEFT));
// bars that overlap in time go on separate rows within their lane
function rows(bars) {
  const ends = [];
  return bars.map((b) => { let r = ends.findIndex((e) => e <= b[2] - 0.02); if (r < 0) { r = ends.length; ends.push(0); } ends[r] = b[3]; return r; });
}

const root = document.querySelector("[data-lanes]");
if (root) {
  const years = Array.from({ length: Y1 - Y0 + 1 }, (_, i) => Y0 + i);
  root.innerHTML = `
    <div class="lane-axis" aria-hidden="true">${years.map((y) => `<span style="left:${pct(y)}%">${y === Y0 || (y >= SPLIT && y < Y1) ? y : ""}</span>`).join("")}</div>
    ${LANES.map(([name, bars]) => { const r = rows(bars), n = Math.max(...r) + 1; return `<div class="lane" style="--rows:${n}"><span class="lane-name">${name}</span><div class="lane-track">${
      years.map((y) => `<i class="tick" style="left:${pct(y)}%"></i>`).join("")}${
      bars.map(([id, label, a, b], i) => `<a class="bar${b === NOW ? " ongoing" : ""}" href="#${id}" data-ref="${id}" style="left:${pct(a)}%;width:${pct(b) - pct(a)}%;--row:${r[i]}"
        aria-label="${label}, ${Math.floor(a)} to ${b === NOW ? "now" : Math.floor(b)}"><span>${label}</span></a>`).join("")}</div></div>`; }).join("")}
    <div class="lane-now" style="left:calc(var(--name-w) + (100% - var(--name-w)) * ${pct(NOW) / 100})" aria-hidden="true"><span>now</span></div>`;

  // on narrow screens the chart scrolls sideways; start at the recent end, where most of the bars are
  const box = root.closest(".lanes");
  if (box && box.scrollWidth > box.clientWidth) box.scrollLeft = box.scrollWidth;

  const light = (id, on) => document.getElementById(id)?.classList.toggle("lit", on);
  root.addEventListener("pointerover", (e) => { const b = e.target.closest(".bar"); if (b) light(b.dataset.ref, true); });
  root.addEventListener("pointerout", (e) => { const b = e.target.closest(".bar"); if (b) light(b.dataset.ref, false); });
  root.addEventListener("focusin", (e) => { const b = e.target.closest(".bar"); if (b) light(b.dataset.ref, true); });
  root.addEventListener("focusout", (e) => { const b = e.target.closest(".bar"); if (b) light(b.dataset.ref, false); });
  root.addEventListener("click", (e) => {
    const b = e.target.closest(".bar"); if (!b) return;
    e.preventDefault();
    const el = document.getElementById(b.dataset.ref);
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el.tabIndex = -1; el.focus({ preventScroll: true }); history.replaceState(null, "", `#${b.dataset.ref}`);
    el.classList.add("lit", "flash"); setTimeout(() => el.classList.remove("lit", "flash"), 1800);
  });
}
