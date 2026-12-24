/* story.js: scroll stories. In a [data-story] block, each .chapter carries its own <figure>.
   On wide screens the figures move into one pinned "stage" beside the text and crossfade as
   each chapter comes into view (slow, eased; see motion.css rules in the page CSS). On narrow
   screens nothing moves: every chapter just shows its own figure. A .story.build block is one picture
   developing in stages (same framing every time), so its stage stacks the frames instead of swapping them. */
const WIDE = matchMedia("(min-width: 900px)");

function init(root) {
  const chapters = [...root.querySelectorAll(":scope > .chapter")];
  if (chapters.length < 2) return;
  const stage = document.createElement("div");
  stage.className = "story-stage"; stage.setAttribute("aria-hidden", "true");
  stage.innerHTML = '<div class="story-frames"></div><p class="story-cap"></p>';
  const frames = stage.firstChild, cap = stage.lastChild;
  const caps = chapters.map((ch) => ch.querySelector("figcaption")?.innerHTML || "");
  chapters.forEach((ch) => {
    const img = ch.querySelector("figure img"); if (!img) return;
    const c = img.cloneNode(); c.removeAttribute("loading"); c.alt = ""; c.className = "";
    frames.append(c);
  });
  root.prepend(stage);
  let cur = -1;
  const show = (i) => {
    if (i === cur) return; cur = i;
    // .past: the frames before the current one, so a story that builds an image (.story.build) can keep them
    // showing underneath, and each new stage fades in on top of the last one instead of through black
    [...frames.children].forEach((im, k) => { im.classList.toggle("on", k === i); im.classList.toggle("past", k < i); });
    chapters.forEach((ch, k) => ch.classList.toggle("on", k === i));
    cap.classList.remove("on");
    // the caption swaps a moment after the picture starts to change
    setTimeout(() => { if (cur === i) { cap.innerHTML = caps[i]; cap.classList.add("on"); } }, 350);
  };
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) show(chapters.indexOf(e.target));
  }, { rootMargin: "-45% 0px -45% 0px" });
  chapters.forEach((ch) => io.observe(ch));
  show(0);
  const mode = () => root.classList.toggle("staged", WIDE.matches);
  WIDE.addEventListener("change", mode); mode();
}

document.querySelectorAll("[data-story]").forEach(init);
