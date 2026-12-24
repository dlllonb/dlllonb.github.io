/* motion.js: the site-wide "nothing jumps" layer, using the same rules as the Andromeda viewer:
   things fade and glide into place, durations grow with distance, and nothing stops dead.
   - reveal: content below the fold eases up into place the first time it scrolls into view
   - images fade in once they have loaded, instead of popping in
   - same-page links scroll with an eased glide (longer jumps take a little longer); any wheel/touch cancels it
   - flip(): helper for filters, so tiles glide to their new places instead of jumping
   Everything is skipped under prefers-reduced-motion. Page-to-page fades are CSS (@view-transition in site.css). */

export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const EASE = "cubic-bezier(.16, 1, .3, 1)";       // long, soft landing
const easeInOut = (u) => (u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const immersive = document.body.classList.contains("immersive");

/* ---------- reveal on scroll ---------- */
const REVEAL = [
  "main .content > *:not(.subnav)", "main section > *", "main [data-reveal]",
  "main .chapter", "main .entry", "main .pub", "main .tile", "main figure",
].join(",");
const SKIP = ".lb, .lb *, dialog, dialog *, .a26, .a26 *, [data-gallery] *, [data-collection] *, .compare *, .no-reveal, .no-reveal *, .story-stage, .story-stage *";

function reveal() {
  if (still || immersive || !("IntersectionObserver" in window)) return;
  const fold = innerHeight * 0.98;
  const els = [...document.querySelectorAll(REVEAL)].filter((el) =>
    !el.matches(SKIP) && !el.closest(".rv") && el.getBoundingClientRect().top > fold);
  if (!els.length) return;
  // only the outermost candidate moves, so nested items don't double up
  const set = new Set(els);
  const top = els.filter((el) => { for (let p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false; return true; });
  top.forEach((el) => el.classList.add("rv"));
  let batch = [], raf = 0;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { batch.push(e.target); io.unobserve(e.target); }
    if (!raf) raf = requestAnimationFrame(() => {
      // siblings that arrive together come in one after another
      batch.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        .forEach((el, i) => { el.style.transitionDelay = `${Math.min(i, 6) * 70}ms`; el.classList.add("in"); });
      batch = []; raf = 0;
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  top.forEach((el) => io.observe(el));
  // clear the delay afterwards, so later hovers etc. aren't delayed
  document.addEventListener("transitionend", (e) => { if (e.target.classList?.contains("in")) e.target.style.transitionDelay = ""; });
}

/* ---------- images fade in when loaded ---------- */
function fadeImages(root = document) {
  if (still) return;
  root.querySelectorAll?.("main img:not(.fi)").forEach((img) => {
    if (img.closest(".lb, .a26, .story-stage")) return;   // (the story stage does its own fades)
    if (img.complete && img.naturalWidth) return;      // already there: leave it alone
    img.classList.add("fi");
    const done = () => img.classList.add("ok");
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  });
}

/* ---------- eased scrolling for same-page links ---------- */
let scrollRaf = 0;
export function glideTo(y, after) {
  cancelAnimationFrame(scrollRaf);
  const y0 = scrollY, d = y - y0;
  if (still || Math.abs(d) < 2) { scrollTo(0, y); after?.(); return; }
  const T = Math.min(1500, 450 + Math.sqrt(Math.abs(d)) * 18);   // longer trips take longer, but not proportionally
  const t0 = performance.now();
  const stop = () => { cancelAnimationFrame(scrollRaf); off(); };
  const off = () => { removeEventListener("wheel", stop); removeEventListener("touchstart", stop); removeEventListener("keydown", stop); };
  addEventListener("wheel", stop, { passive: true }); addEventListener("touchstart", stop, { passive: true }); addEventListener("keydown", stop);
  const step = (t) => {
    const u = Math.min(1, (t - t0) / T);
    scrollTo(0, y0 + d * easeInOut(u));
    if (u < 1) scrollRaf = requestAnimationFrame(step); else { off(); after?.(); }
  };
  scrollRaf = requestAnimationFrame(step);
}
function anchors() {
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href*='#']");
    if (!a || a.origin !== location.origin || a.pathname !== location.pathname || !a.hash || a.hash === "#") return;
    const el = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!el || el.closest(".lb, dialog")) return;
    e.preventDefault();
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    history.pushState(null, "", a.hash);
    glideTo(el.getBoundingClientRect().top + scrollY - pad, () => {
      if (!el.matches("a, button, input, select, textarea, [tabindex]")) el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true });
    });
  });
}

/* ---------- FLIP: tiles glide to new positions when a filter changes ---------- */
// usage: flip(items, () => { ...change what's hidden... })
export function flip(items, mutate, { dur = 700 } = {}) {
  items = [...items];
  if (still || !items[0]?.animate) { mutate(); return; }
  const before = new Map(items.map((el) => [el, el.hidden ? null : el.getBoundingClientRect()]));
  const leaving = items.filter((el) => !el.hidden);
  mutate();
  for (const el of items) {
    const a = before.get(el); if (el.hidden) continue;
    const b = el.getBoundingClientRect();
    if (!a) { el.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: dur, easing: EASE, delay: 120 }); continue; }
    const dx = a.left - b.left, dy = a.top - b.top, resized = Math.abs(a.width - b.width) + Math.abs(a.height - b.height) > 4;
    if (Math.abs(dx) + Math.abs(dy) < 1 && !resized) continue;
    // move only (scaling would stretch the text); a tile that changes size also fades back in
    el.animate(resized
      ? [{ transform: `translate(${dx}px, ${dy}px)`, opacity: .35 }, { transform: "none", opacity: 1 }]
      : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: dur, easing: EASE });
  }
  // tiles that just left get a short fade on a ghost copy, so they don't simply blink out
  // (the ghost goes in the same parent, so the page's styles for it still apply)
  for (const el of leaving) if (el.hidden) {
    const box = el.parentElement, r = before.get(el), g = el.cloneNode(true);
    if (getComputedStyle(box).position === "static") box.style.position = "relative";
    const p = box.getBoundingClientRect();
    Object.assign(g.style, { position: "absolute", left: `${r.left - p.left - box.clientLeft}px`, top: `${r.top - p.top - box.clientTop}px`, width: `${r.width}px`, height: `${r.height}px`, margin: 0, pointerEvents: "none", zIndex: 0 });
    g.hidden = false; g.removeAttribute("id"); g.removeAttribute("data-id"); g.setAttribute("aria-hidden", "true"); g.inert = true;
    box.prepend(g);   // first, so tiles that are moving paint over it
    g.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.94)" }], { duration: 260, easing: "ease-in", fill: "forwards" }).onfinish = () => g.remove();
  }
}

/* ---------- go ---------- */
reveal();
fadeImages();
anchors();
if (!still) new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) fadeImages(n.parentElement || n); })
  .observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
