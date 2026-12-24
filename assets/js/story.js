/* story.js: scroll stories. In a [data-story] block, each .chapter carries its own <figure>.
   On wide screens the figures move into one pinned "stage" beside the text and crossfade as
   each chapter comes into view (slow, eased; see motion.css rules in the page CSS). On narrow
   screens nothing moves: every chapter just shows its own figure. A .story.build block is one picture
   developing in stages (same framing every time), so its stage stacks the frames instead of swapping them. */
import { glideTo } from "./motion.js";
const WIDE = matchMedia("(min-width: 900px)");

function init(root) {
  const chapters = [...root.querySelectorAll(":scope > .chapter")];
  if (chapters.length < 2) return;
  const stage = document.createElement("div");
  const build = root.classList.contains("build");
  stage.className = "story-stage";
  // the pictures are copies of the chapters' own (which stay readable for screen readers), so the stage is hidden from them
  stage.innerHTML = '<div class="story-frames" aria-hidden="true"></div><p class="story-cap" aria-hidden="true"></p>';
  const frames = stage.firstChild, cap = stage.lastChild;
  const caps = chapters.map((ch) => ch.querySelector("figcaption")?.innerHTML || "");
  chapters.forEach((ch) => {
    const img = ch.querySelector("figure img"); if (!img) return;
    const c = img.cloneNode(); if (!build) c.removeAttribute("loading"); c.alt = ""; c.className = "";
    frames.append(c);
  });
  root.prepend(stage);
  // a story that builds one picture gets a row of numbered stops, to jump back and forth between stages
  let ticks = [];
  if (build) {
    const row = document.createElement("div");
    row.className = "story-ticks"; row.setAttribute("role", "group"); row.setAttribute("aria-label", "Stages");
    row.innerHTML = chapters.map((ch, k) => `<button type="button" aria-label="${(ch.querySelector("h3, h2")?.textContent || `Stage ${k + 1}`).replace(/"/g, "&quot;")}">${k + 1}</button>`).join("");
    stage.append(row); ticks = [...row.children];
    ticks.forEach((b, k) => b.addEventListener("click", () => {
      const r = chapters[k].getBoundingClientRect();
      glideTo(scrollY + r.top + r.height / 2 - innerHeight * (WIDE.matches ? 0.5 : 0.62));
    }));
  }
  let cur = -1;
  const show = (i) => {
    if (i === cur) return; cur = i;
    // .past: the frames before the current one, so a story that builds an image (.story.build) can keep them
    // showing underneath, and each new stage fades in on top of the last one instead of through black
    [...frames.children].forEach((im, k) => { im.classList.toggle("on", k === i); im.classList.toggle("past", k < i); });
    chapters.forEach((ch, k) => ch.classList.toggle("on", k === i));
    ticks.forEach((b, k) => { b.setAttribute("aria-current", k === i ? "step" : "false"); b.classList.toggle("past", k < i); });
    cap.classList.remove("on");
    // the caption swaps a moment after the picture starts to change
    setTimeout(() => { if (cur === i) { cap.innerHTML = caps[i]; cap.classList.add("on"); } }, 350);
  };
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) show(chapters.indexOf(e.target));
  }, { rootMargin: "-45% 0px -45% 0px" });
  chapters.forEach((ch) => io.observe(ch));
  show(0);
  // a building picture stays pinned on phones too (at the top, with the text scrolling under it)
  const mode = () => root.classList.toggle("staged", build || WIDE.matches);
  WIDE.addEventListener("change", mode); mode();
}

document.querySelectorAll("[data-story]").forEach(init);
