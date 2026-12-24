/* tonight.js: "tonight over Charlottesville" on the Contact page. Everything is computed here, nothing is fetched:
   low-precision Sun and Moon positions (good to about a degree, plenty for "is it dark"), the Moon's phase,
   and when astronomical darkness (Sun 18° below the horizon) starts and ends. */

const LAT = 38.03, LON = -78.48, TZ = "America/New_York";
const D2R = Math.PI / 180;
const sin = (d) => Math.sin(d * D2R), cos = (d) => Math.cos(d * D2R);
const norm = (d) => ((d % 360) + 360) % 360;
const jd = (t) => t / 86400000 + 2440587.5;

function sunEq(t) {   // apparent RA/Dec of the Sun (degrees)
  const n = jd(t) - 2451545.0, L = norm(280.46 + 0.9856474 * n), g = norm(357.528 + 0.9856003 * n);
  const lam = L + 1.915 * sin(g) + 0.02 * sin(2 * g), eps = 23.439 - 0.0000004 * n;
  return { ra: norm(Math.atan2(cos(eps) * sin(lam), cos(lam)) / D2R), dec: Math.asin(sin(eps) * sin(lam)) / D2R, lam };
}
function moonEq(t) {   // a few main terms of the lunar theory: about a degree
  const d = jd(t) - 2451545.0;
  const L = norm(218.316 + 13.176396 * d), M = norm(134.963 + 13.064993 * d), F = norm(93.272 + 13.22935 * d);
  const D = norm(297.85 + 12.190749 * d), Ms = norm(357.529 + 0.98560028 * d);
  const lon = L + 6.289 * sin(M) + 1.274 * sin(2 * D - M) + 0.658 * sin(2 * D) - 0.186 * sin(Ms) - 0.114 * sin(2 * F);
  const lat = 5.128 * sin(F), eps = 23.439;
  const ra = Math.atan2(sin(lon) * cos(eps) - Math.tan(lat * D2R) * sin(eps), cos(lon)) / D2R;
  const dec = Math.asin(sin(lat) * cos(eps) + cos(lat) * sin(eps) * sin(lon)) / D2R;
  return { ra: norm(ra), dec, lon };
}
function alt(t, { ra, dec }) {
  const gmst = norm(280.46061837 + 360.98564736629 * (jd(t) - 2451545.0));
  const H = norm(gmst + LON - ra);
  return Math.asin(sin(LAT) * sin(dec) + cos(LAT) * cos(dec) * cos(H)) / D2R;
}
const sunAlt = (t) => alt(t, sunEq(t)), moonAlt = (t) => alt(t, moonEq(t));
function moonPhase(t) {   // elongation from the Sun: 0 new, 180 full; waxing if under 180
  const e = norm(moonEq(t).lon - sunEq(t).lam);
  return { illum: (1 - cos(e)) / 2, waxing: e < 180, e };
}
// first time after t (within the next day and a half) that f crosses the level, going down or up
function nextCross(t, f, level, down) {
  let prev = f(t);
  for (let k = 1; k <= 36 * 12; k++) {
    const u = t + k * 300000, v = f(u);
    if (down ? prev > level && v <= level : prev < level && v >= level) return u;
    prev = v;
  }
  return null;
}
const clock = (t) => new Date(t).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const pct = (x) => `${Math.round(x * 100)}%`;

function moonSvg({ illum, waxing }) {
  // the lit part: a half disc plus or minus an ellipse; waxing means lit on the right
  const r = 26, k = 1 - 2 * illum, sweep = waxing ? 1 : 0;
  const rx = Math.abs(k) * r, inner = k > 0 ? 1 - sweep : sweep;
  return `<svg viewBox="-30 -30 60 60" aria-hidden="true"><circle r="${r}" fill="#1a2030" stroke="rgba(255,255,255,.18)"/>
    <path d="M0,${-r} A${r},${r} 0 0 ${sweep} 0,${r} A${rx},${r} 0 0 ${inner} 0,${-r}Z" fill="#e9e4d4"/></svg>`;
}

function render(el) {
  const t = Date.now(), s = sunAlt(t), m = moonAlt(t), ph = moonPhase(t);
  const darkStart = s > -18 ? nextCross(t, sunAlt, -18, true) : null;
  const darkEnd = nextCross(s > -18 && darkStart ? darkStart : t, sunAlt, -18, false);
  const moonUp = m > 0;
  const moonWord = ph.illum < 0.03 ? "new" : ph.illum > 0.97 ? "full" : `${pct(ph.illum)} lit and ${ph.waxing ? "waxing" : "waning"}`;

  let now;
  if (s > 0) now = `The Sun is up, ${Math.round(s)}° above the horizon, so nothing to see yet.`;
  else if (s > -18) now = sunAlt(t + 600000) < s
    ? `The Sun set a little while ago and is ${Math.round(-s)}° below the horizon, which is still twilight as far as a camera is concerned.`
    : `The Sun is ${Math.round(-s)}° below the horizon and on its way up, so the night is basically over.`;
  else now = `It's properly dark right now: the Sun is ${Math.round(-s)}° below the horizon.`;
  const when = s > -18 && darkStart ? `Full darkness starts at ${clock(darkStart)}${darkEnd ? ` and lasts until ${clock(darkEnd)}` : ""}.`
    : darkEnd ? `It stays dark until ${clock(darkEnd)}.` : "";
  const moon = `The Moon is ${moonWord}, and ${moonUp ? `up, ${Math.round(m)}° high` : "below the horizon"} right now.`;
  const bright = ph.illum > 0.6;
  const verdict = bright ? "Bright Moon, so it's narrowband nebulae or nothing. Assuming it's clear, which it probably isn't."
    : ph.illum < 0.25 ? "A good night for galaxies, if it's clear. It probably isn't."
    : "A decent night, if it's clear. It probably isn't.";

  // only touch the DOM when something changed, so the live region isn't re-announced every refresh
  const svg = moonSvg(ph), txt = `<p>${now} ${when}</p><p>${moon}</p><p class="verdict">${verdict}</p>`;
  if (el.dataset.last === txt) return;
  el.dataset.last = txt;
  el.querySelector(".moon").innerHTML = svg;
  el.querySelector(".sky-text").innerHTML = txt;
  el.querySelector(".asof").textContent = `As of ${clock(t)} Eastern. Computed in your browser, good to a degree or so.`;
}

document.querySelectorAll("[data-tonight]").forEach((el) => { render(el); setInterval(() => render(el), 300000); });
