/* strip.js: a sideways strip (an overflowing <ol>) that moves smoothly. Buttons and glideTo() ease it
   (450-1100 ms, scaled by distance), a mouse can drag it and a flick coasts to a stop (touch already does
   this natively), and any new input takes over from a glide in progress. Used by the Research page's
   "Before" cards and the astrophotography page's H-alpha tour. */
const still = matchMedia("(prefers-reduced-motion: reduce)");

export function strip(ol, { prev, next, nav, onScroll, onInput } = {}) {
  let anim = 0;
  const max = () => ol.scrollWidth - ol.clientWidth;
  const sync = () => {
    const over = max() > 4;
    if (nav) nav.hidden = !over;
    prev?.setAttribute("aria-disabled", String(ol.scrollLeft < 4));
    next?.setAttribute("aria-disabled", String(ol.scrollLeft > max() - 4));
    ol.classList.toggle("more-l", over && ol.scrollLeft >= 4); ol.classList.toggle("more-r", over && ol.scrollLeft <= max() - 4);
    onScroll?.();
  };
  const glideTo = (x) => {
    cancelAnimationFrame(anim);
    const x0 = ol.scrollLeft, d = Math.max(0, Math.min(max(), x)) - x0;
    if (still.matches || Math.abs(d) < 1) { ol.scrollLeft = x0 + d; return; }
    const T = Math.min(1100, 450 + Math.sqrt(Math.abs(d)) * 16), t0 = performance.now();
    const step = (t) => { const u = Math.min(1, (t - t0) / T); ol.scrollLeft = x0 + d * (1 - (1 - u) ** 3); if (u < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  };
  // the next/previous item whose left edge is past the current scroll position
  const edges = () => [...ol.children].map((li) => li.offsetLeft - ol.children[0].offsetLeft);
  prev?.addEventListener("click", () => { const x = ol.scrollLeft - 2; glideTo([...edges()].reverse().find((e) => e < x) ?? 0); });
  next?.addEventListener("click", () => { const x = ol.scrollLeft + 2; glideTo(edges().find((e) => e > x) ?? max()); });
  ol.addEventListener("wheel", () => { cancelAnimationFrame(anim); onInput?.(); }, { passive: true });
  ol.addEventListener("touchstart", () => { cancelAnimationFrame(anim); onInput?.(); }, { passive: true });

  let drag = null;
  ol.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || e.target.closest("a, button")) return;
    cancelAnimationFrame(anim); onInput?.();
    drag = { x: e.clientX, s: ol.scrollLeft, t: e.timeStamp, v: 0, moved: false };
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; ol.classList.add("dragging"); }
    if (!drag.moved) return;
    const dt = Math.max(1, e.timeStamp - drag.t), x = drag.s - dx;
    drag.v = 0.7 * drag.v + 0.3 * ((x - ol.scrollLeft) / dt); drag.t = e.timeStamp;
    ol.scrollLeft = x;
  });
  addEventListener("pointerup", () => {
    if (!drag) return;
    const { v, moved } = drag; drag = null; ol.classList.remove("dragging");
    if (moved && !still.matches && Math.abs(v) > 0.05) glideTo(ol.scrollLeft + v * 300);   // coast about as far as the flick would carry it
  });
  ol.addEventListener("dragstart", (e) => e.preventDefault());
  ol.addEventListener("scroll", sync, { passive: true });
  new ResizeObserver(sync).observe(ol); sync();
  return { glideTo, sync };
}
