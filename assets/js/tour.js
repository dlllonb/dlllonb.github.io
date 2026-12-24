/* tour.js: the H-alpha tour on the astrophotography page. The pictures sit in a sideways strip, in order of
   galactic longitude; the line above it is the plane of the Milky Way, and its marker slides along
   continuously with the strip (between two stops it sits in between them). Clicking a stop glides there.
   On narrow screens the dots are spread out a bit (CSS) so each one can still be tapped; the marker
   follows the dots as drawn. */
import { strip } from "./strip.js";

const sec = document.querySelector(".tour");
if (sec) {
  const ol = sec.querySelector(".tour-strip"), items = [...ol.children], nav = sec.querySelector(".strip-nav");
  const [prev, next] = nav.querySelectorAll("button"), dots = [...sec.querySelectorAll(".tour-line button")];
  const line = sec.querySelector(".tour-line"), here = sec.querySelector(".tour-here");
  let cur = -1, aim = null;   // aim: where repeated arrow clicks are heading, so quick clicks add up
  const centre = (li) => li.offsetLeft - items[0].offsetLeft + li.offsetWidth / 2;
  const dotX = () => { const w = line.clientWidth || 1; return dots.map((d) => (d.offsetLeft + d.offsetWidth / 2) / w); };
  const update = () => {
    const xs = dotX(), c = ol.scrollLeft + ol.clientWidth / 2, end = ol.scrollWidth - ol.clientWidth - 2;
    let i = 0;
    while (i < items.length - 1 && centre(items[i + 1]) < c) i++;
    const a = centre(items[i]), b = items[i + 1] ? centre(items[i + 1]) : a;
    const f = b > a ? Math.max(0, Math.min(1, (c - a) / (b - a))) : 0;
    // at the two ends the strip can't centre the first/last card, so pin to them
    let x = xs[i] + (xs[Math.min(i + 1, xs.length - 1)] - xs[i]) * f;
    if (ol.scrollLeft < 2) x = xs[0];
    if (ol.scrollLeft > end) x = xs[xs.length - 1];
    here.style.setProperty("--x", x);
    const n = ol.scrollLeft < 2 ? 0 : ol.scrollLeft > end ? items.length - 1 : f > 0.5 ? i + 1 : i;
    if (n !== cur) {
      cur = n;
      items.forEach((li, k) => li.classList.toggle("on", k === n));
      dots.forEach((d, k) => d.setAttribute("aria-current", k === n ? "true" : "false"));
    }
    const at = aim ?? cur;
    prev.setAttribute("aria-disabled", String(at <= 0)); next.setAttribute("aria-disabled", String(at >= items.length - 1));
    if (aim === cur) aim = null;
  };
  const s = strip(ol, { nav, onScroll: update, onInput: () => (aim = null) });
  const goTo = (k) => {
    aim = Math.max(0, Math.min(items.length - 1, k));
    s.glideTo(centre(items[aim]) - ol.clientWidth / 2);
    update();
  };
  prev.addEventListener("click", () => goTo((aim ?? cur) - 1));
  next.addEventListener("click", () => goTo((aim ?? cur) + 1));
  dots.forEach((d, k) => d.addEventListener("click", () => goTo(k)));
  // with fixed-height pictures, positions are only right once they've loaded
  items.forEach((li) => li.querySelector("img").addEventListener("load", update, { once: true }));
  new ResizeObserver(update).observe(line);
  update();
}
