/* publications.js: fills in the long author-dot rows (from the aria-label, "Author N of M"). */
document.querySelectorAll(".dots.many").forEach((el) => {
  const [, n, m] = el.getAttribute("aria-label").match(/(\d+) of (\d+)/).map(Number);
  el.innerHTML = Array.from({ length: m }, (_, i) => `<i${i + 1 === n ? ' class="me"' : ""}></i>`).join("");
});
