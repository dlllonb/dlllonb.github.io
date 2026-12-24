/* bookshelf.js: the reading list on the About page, drawn as shelves of book spines.
   <div class="shelves" data-books="/data/books.json"></div>, with .readout and .next nearby.
   Picking a spine lights up every book by the same author. One tab stop; arrow keys move along the spines. */

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// a stable small hash, so a book always gets the same size and an author always the same color
const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
// muted cloth-and-leather colors that sit well on the dark background
const COLORS = ["#3b4a6b", "#5a2f35", "#2f4a3e", "#6b5532", "#40355e", "#2b4a57", "#6a3d2a", "#4b5a33", "#56304f", "#34404f", "#704a2c", "#2d3a5e", "#4f2b2b", "#3d5a52", "#5e5a40"];

async function init(root) {
  const data = await (await fetch(root.dataset.books)).json();
  const section = root.closest("section");
  const readout = section.querySelector(".readout");
  const next = section.querySelector(".next");
  const all = [];
  // one continuous bookcase in reading order; a bookend marks the start of each school year
  const lis = data.shelves.map((s) => {
    const n = s.books.length;
    // the bookend shares an <li> with the year's first book, so a year label never ends a row by itself
    const end = `<span aria-hidden="true">${esc(s.years)}</span>`;
    return s.books.map((b, i) => {
      const k = all.push(b) - 1, h = hash(b.t);
      const w = Math.round(Math.min(36, Math.max(18, 14 + b.t.length * 0.55 + (h % 7))));
      const ht = 104 + (h % 46);
      const c = COLORS[hash(b.a) % COLORS.length];
      return `<li${i === 0 ? ' class="bookend"' : ""}>${i === 0 ? end : ""}<button class="spine" type="button" tabindex="-1" aria-pressed="false" data-k="${k}" style="--w:${w}px;--h:${ht}px;--c:${c}" aria-label="${esc(b.t)} by ${esc(b.a)}, ${esc(s.label.toLowerCase())}${b.reread ? ", reread" : ""}">${esc(b.t)}</button></li>`;
    }).join("");
  }).join("");
  const years = data.shelves.map((s) => `${s.years}: ${s.books.length}`).join(", ");
  root.innerHTML = `<p class="visually-hidden">Books per school year, ${years}.</p><ul class="books">${lis}</ul>`;
  if (data.next?.length) next.textContent = `Next up, supposedly: ${data.next.join(", ")}.`;

  const spines = [...root.querySelectorAll(".spine")];
  let picked = -1, cur = 0;
  spines[0].tabIndex = 0;

  const say = (k) => {
    if (k < 0) { readout.innerHTML = ""; return; }
    const b = all[k];
    const count = all.filter((x) => x.a === b.a).length;
    readout.innerHTML = `<i>${esc(b.t)}</i> <span class="by">· ${esc(b.a)}</span>${b.reread ? '<span class="tag">reread</span>' : ""}${
      picked === k && count > 1 ? `<span class="tag">${count} on the shelves</span>` : ""}`;
  };
  const pick = (k) => {
    picked = picked === k ? -1 : k;
    root.classList.toggle("picked", picked >= 0);
    const a = picked >= 0 ? all[picked].a : null;
    spines.forEach((el, i) => { el.classList.toggle("same", a !== null && all[i].a === a); el.classList.toggle("on", i === picked); el.setAttribute("aria-pressed", String(i === picked)); });
    say(picked >= 0 ? picked : k);
  };
  const focusAt = (k) => { spines[cur].tabIndex = -1; cur = (k + spines.length) % spines.length; spines[cur].tabIndex = 0; spines[cur].focus(); };

  root.addEventListener("click", (e) => { const el = e.target.closest(".spine"); if (el) { cur = +el.dataset.k; spines.forEach((s, i) => (s.tabIndex = i === cur ? 0 : -1)); pick(cur); } });
  root.addEventListener("pointerover", (e) => { const el = e.target.closest(".spine"); if (el && picked < 0 && e.pointerType === "mouse") say(+el.dataset.k); });
  root.addEventListener("pointerleave", () => { if (picked < 0) say(-1); });
  root.addEventListener("focusin", (e) => { const el = e.target.closest(".spine"); if (el && picked < 0) say(+el.dataset.k); });
  root.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); focusAt(cur + step); }
    else if (e.key === "Home") { e.preventDefault(); focusAt(0); }
    else if (e.key === "End") { e.preventDefault(); focusAt(spines.length - 1); }
    else if (e.key === "Escape" && picked >= 0) { e.preventDefault(); pick(picked); }
  });
}

document.querySelectorAll("[data-books]").forEach((el) => init(el).catch(() => (el.innerHTML = '<p class="muted">The bookshelf didn\'t load.</p>')));
