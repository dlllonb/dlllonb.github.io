/* tour.js: the H-alpha tour on the astrophotography page. The pictures sit in a sideways strip, in order of
   galactic longitude; the line above it is the plane of the Milky Way, and its marker slides along
   continuously with the strip (between two stops it sits in between them). Clicking a stop glides there. */
import { strip } from "./strip.js";

const sec = document.querySelector(".tour");
if (sec) {
  const ol = sec.querySelector(".tour-strip"), items = [...ol.children], nav = sec.querySelector(".strip-nav");
  const [prev, next] = nav.querySelectorAll("button"), dots = [...sec.querySelectorAll(".tour-line button")];
  const here = sec.querySelector(".tour-here");
  const xs = dots.map((d) => +d.style.getPropertyValue("--x"));
  let cur = -1;
  const centre = (li) => li.offsetLeft - items[0].offsetLeft + li.offsetWidth / 2;
  const update = () => {
    // where the middle of the view is, as a fractional stop number
    const c = ol.scrollLeft + ol.clientWidth / 2;
    let i = 0;
    while (i < items.length - 1 && centre(items[i + 1]) < c) i++;
    const a = centre(items[i]), b = items[i + 1] ? centre(items[i + 1]) : a;
    const f = b > a ? Math.max(0, Math.min(1, (c - a) / (b - a))) : 0;
    // at the two ends the strip can't centre the first/last card, so pin to them
    let x = xs[i] + (xs[Math.min(i + 1, xs.length - 1)] - xs[i]) * f;
    if (ol.scrollLeft < 2) x = xs[0];
    if (ol.scrollLeft > ol.scrollWidth - ol.clientWidth - 2) x = xs[xs.length - 1];
    here.style.setProperty("--x", x);
    const n = ol.scrollLeft < 2 ? 0 : ol.scrollLeft > ol.scrollWidth - ol.clientWidth - 2 ? items.length - 1 : f > 0.5 ? i + 1 : i;
    if (n !== cur) {
      cur = n;
      items.forEach((li, k) => li.classList.toggle("on", k === n));
      dots.forEach((d, k) => d.setAttribute("aria-current", k === n ? "true" : "false"));
      prev.disabled = n === 0; next.disabled = n === items.length - 1;
    }
  };
  const s = strip(ol, { nav, onScroll: update });
  const goTo = (k) => s.glideTo(centre(items[Math.max(0, Math.min(items.length - 1, k))]) - ol.clientWidth / 2);
  prev.addEventListener("click", () => goTo(cur - 1));
  next.addEventListener("click", () => goTo(cur + 1));
  dots.forEach((d, k) => d.addEventListener("click", () => goTo(k)));
  // with fixed-height pictures, positions are only right once they've loaded
  items.forEach((li) => li.querySelector("img").addEventListener("load", update, { once: true }));
  update();
}
