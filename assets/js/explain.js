/* explain.js: small interactive figures for the text pages.
   .compare  before/after slider (drag, click, or keyboard via the range input); the divider eases toward the pointer.
 */

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");

function compare(el) {
  const range = el.querySelector("input[type=range]");
  let pos = 50, target = 50, vel = 0, raf = 0, last = 0;
  const draw = () => {
    el.style.setProperty("--pos", `${pos}%`);
    range.value = String(Math.round(target));
  };
  const tick = (t) => {
    const dt = Math.min(0.034, (t - last) / 1000);
    last = t;
    const w = 14;   // critically damped spring: no overshoot, gentle start
    vel += (-w * w * (pos - target) - 2 * w * vel) * dt;
    pos += vel * dt;
    if (Math.abs(pos - target) < 0.02 && Math.abs(vel) < 0.05) { pos = target; vel = 0; raf = 0; draw(); return; }
    draw();
    raf = requestAnimationFrame(tick);
  };
  const to = (p, instant) => {
    target = Math.min(100, Math.max(0, p));
    if (instant || REDUCED.matches) { pos = target; vel = 0; draw(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };
  const fromEvent = (e) => {
    const r = el.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * 100;
  };
  let dragging = false;
  el.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    dragging = true;
    try { el.setPointerCapture(e.pointerId); } catch {}
    el.classList.add("dragging");
    to(fromEvent(e));
  });
  el.addEventListener("pointermove", (e) => { if (dragging) to(fromEvent(e)); });
  const stop = () => { dragging = false; el.classList.remove("dragging"); };
  el.addEventListener("pointerup", stop);
  el.addEventListener("pointercancel", stop);
  range.addEventListener("input", () => to(+range.value));
  draw();

  // a slow sweep the first time it comes into view, to show it can be moved
  if (!REDUCED.matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => {
      if (!es.some((x) => x.isIntersecting)) return;
      io.disconnect();
      setTimeout(() => { if (!dragging) to(22); }, 500);
      setTimeout(() => { if (!dragging) to(50); }, 1700);
    }, { threshold: 0.6 });
    io.observe(el);
  }
}

document.querySelectorAll(".compare").forEach(compare);
