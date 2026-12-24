/* publications.js: the "first author only" filter, and the long author-dot rows (data from the aria-label, "Author N of M"). */

document.querySelectorAll(".dots.many").forEach((el) => {
  const [, n, m] = el.getAttribute("aria-label").match(/(\d+) of (\d+)/).map(Number);
  el.innerHTML = Array.from({ length: m }, (_, i) => `<i${i + 1 === n ? ' class="me"' : ""}></i>`).join("");
});

const buttons = document.querySelectorAll("[data-show]");
buttons.forEach((b) => b.addEventListener("click", () => {
  const first = b.dataset.show === "first";
  buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  document.querySelectorAll(".pub").forEach((p) => (p.hidden = first && !p.classList.contains("first")));
  // a year with nothing left to show hides too
  document.querySelectorAll(".year").forEach((y) => (y.hidden = !y.querySelector(".pub:not([hidden])")));
}));
