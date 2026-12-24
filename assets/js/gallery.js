/* gallery.js: image grids on the astrophotography pages, with filters and the lightbox.

   <div data-gallery="/data/astro.json" data-filters="..."></div>       justified grid of the main gallery
   <div data-collection="/data/galaxies.json"></div>                    galaxy collection, one section per type
   Deep links: /astrophotography/#heart opens that image (a variant id opens that version). */

import { Lightbox, src, srcset } from "./lightbox.js";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");
const CATS = [
  ["all", "All"],
  ["nebulae", "Nebulae"],
  ["galaxies", "Galaxies"],
  ["clusters", "Star clusters"],
  ["moon", "The Moon"],
  ["sun", "Sun and planets"],
  ["sky", "Night sky"],
];
let lb;
const lightbox = () => (lb ||= new Lightbox());
// was the last input a pointer (mouse, touch, pen) or the keyboard? The viewer shows a focus ring only for the keyboard.
let byPointer = false;
addEventListener("pointerdown", () => (byPointer = true), true);
addEventListener("keydown", () => (byPointer = false), true);

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function meta(it) {
  return [it.catalog, it.con, it.dist, it.year].filter(Boolean).join(" · ");
}

function toItem(rec, base) {
  const main = { id: rec.id, label: rec.label, base, widths: rec.widths, aspect: rec.aspect, anim: rec.anim, credit: rec.credit };
  const versions = [main, ...(rec.variants || []).map((v) => ({ ...v, base }))];
  // a version can override details like the year; the header line follows the selected version
  versions.forEach((v, k) => (v.meta = meta(k ? { ...rec, ...v } : rec)));
  return { id: rec.id, title: rec.title, meta: meta(rec), text: rec.text, versions, rec };
}

function tileImg(v, alt, sizes) {
  const w0 = v.widths[0];
  return `<img src="${src(v, w0)}" srcset="${srcset({ ...v, widths: v.widths.filter((w) => w <= 1000) })}" sizes="${sizes}"
    width="${w0}" height="${Math.round(w0 / v.aspect)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
}

/* fade images in as they arrive instead of popping */
function softLoad(root) {
  root.querySelectorAll("img").forEach((img) => {
    const t = img.closest(".tile");
    if (img.complete && img.naturalWidth) t.classList.add("ready");
    else img.addEventListener("load", () => t.classList.add("ready"), { once: true }), img.addEventListener("error", () => t.classList.add("ready"), { once: true });
  });
}

function openFromHash(items, list, thumbOf) {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return false;
  for (let i = 0; i < items.length; i++) {
    const k = items[i].versions.findIndex((v) => v.id === id);
    if (k >= 0) {
      // an image hidden by the current filter opens within the full list
      let l = list();
      if (!l.includes(items[i])) l = items.filter((it) => !it.rec?.link);
      lightbox().open(l, l.indexOf(items[i]), { fromHash: true, version: k, thumb: thumbOf });
      return true;
    }
  }
  return false;
}

/* ---------- main gallery ---------- */
async function gallery(root) {
  const data = await (await fetch(root.dataset.gallery)).json();
  const items = data.images.map((r) => toItem(r, data.base));
  const byId = new Map(items.map((it) => [it.id, it]));
  let cat = "all";
  const shown = () => items.filter((it) => !it.rec.link && (cat === "all" || it.rec.cat === cat));

  // filter buttons
  // counts match the tiles a filter shows (the galaxy-collection link counts as one of the galaxies)
  const counts = Object.fromEntries(CATS.map(([k]) => [k, items.filter((it) => k === "all" || it.rec.cat === k).length]));
  const bar = document.createElement("div");
  bar.className = "filters";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Show");
  bar.innerHTML = CATS.filter(([k]) => counts[k]).map(([k, label]) =>
    `<button type="button" data-cat="${k}" aria-pressed="${k === cat}">${label}<span class="n"><span class="visually-hidden">, </span>${counts[k]}</span></button>`).join("");

  const grid = document.createElement("div");
  grid.className = "jgrid";
  grid.innerHTML = items.map((it) => {
    const v = it.versions[0], r = it.rec;
    const many = it.versions.length > 1 ? `<span class="badge" title="${it.versions.length} versions"><span aria-hidden="true">${it.versions.length}</span><span class="visually-hidden">, ${it.versions.length} versions</span></span>` : "";
    const anim = r.anim || it.versions.some((x) => x.anim) ? `<span class="badge play" title="Animated"><span aria-hidden="true">&#9654;</span><span class="visually-hidden">, animated</span></span>` : "";
    const href = r.link || `#${r.id}`;
    return `<a class="tile${r.link ? " tile-link" : ""}" href="${href}" data-id="${r.id}" data-cat="${r.cat}" style="--ar:${v.aspect}">
      ${tileImg(v, "", "(max-width: 600px) 47vw, (max-width: 900px) 34vw, 420px")}
      <span class="cap"><span class="t">${esc(r.title)}</span><span class="m">${esc(r.link ? r.text : [r.catalog, r.year].filter(Boolean).join(" · "))}</span></span>
      ${many}${anim}${r.link ? '<span class="go" aria-hidden="true">&rarr;</span>' : ""}
    </a>`;
  }).join("");
  root.replaceChildren(bar, grid);
  softLoad(grid);

  const thumbOf = (it) => grid.querySelector(`.tile[data-id="${CSS.escape(it.id)}"] img`);

  grid.addEventListener("click", (e) => {
    const a = e.target.closest(".tile");
    if (!a || a.classList.contains("tile-link") || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const it = byId.get(a.dataset.id);
    const list = shown();
    lightbox().open(list, list.indexOf(it), { from: a.querySelector("img"), thumb: thumbOf, pointer: byPointer });
  });

  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.dataset.cat === cat) return;
    cat = b.dataset.cat;
    bar.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    const apply = () => {
      grid.querySelectorAll(".tile").forEach((t) => {
        t.hidden = !(cat === "all" || t.dataset.cat === cat);
      });
    };
    if (REDUCED.matches) return apply();
    grid.classList.add("fading");
    // hold the height while the tiles swap, so the page doesn't jump, then let it settle
    grid.style.minHeight = `${grid.offsetHeight}px`;
    setTimeout(() => {
      apply();
      requestAnimationFrame(() => grid.classList.remove("fading"));
      setTimeout(() => (grid.style.minHeight = ""), 500);
    }, 450);
  });

  const fromHash = () => openFromHash(items, shown, thumbOf);
  fromHash();
  addEventListener("hashchange", () => { if (document.querySelector(".lb[hidden]")) fromHash(); });
}

/* ---------- galaxy collection ---------- */
async function collection(root) {
  const data = await (await fetch(root.dataset.collection)).json();
  const items = data.images.map((r) => {
    const it = toItem(r, data.base);
    const type = data.types.find((t) => t.key === r.type);
    it.meta = [type?.label.replace(/s$/, "").replace("Groups and pair", "Group or pair"), r.note].filter(Boolean).join(" · ");
    it.text = "";
    return it;
  });
  const tpl = root.querySelector("template");
  const blurbs = Object.fromEntries([...(tpl ? tpl.content : root).querySelectorAll("[data-type]")].map((el) => [el.dataset.type, el.innerHTML]));
  root.innerHTML = data.types.map((t) => {
    const list = items.filter((it) => it.rec.type === t.key);
    return `<section class="gtype" id="${t.key}">
      <div class="gtype-head"><h2>${t.label} <span class="n">${list.length}</span></h2>${blurbs[t.key] ? `<p>${blurbs[t.key]}</p>` : ""}</div>
      <div class="sgrid">${list.map((it) => `<a class="tile" href="#${it.id}" data-id="${it.id}">
        ${tileImg(it.versions[0], "", "(max-width: 600px) 31vw, 200px")}
        <span class="cap"><span class="t">${esc(it.title)}</span>${it.rec.note ? `<span class="m">${esc(it.rec.note)}</span>` : ""}</span></a>`).join("")}</div>
    </section>`;
  }).join("");
  softLoad(root);
  const byId = new Map(items.map((it) => [it.id, it]));
  const thumbOf = (it) => root.querySelector(`.tile[data-id="${CSS.escape(it.id)}"] img`);
  root.addEventListener("click", (e) => {
    const a = e.target.closest(".tile");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    lightbox().open(items, items.indexOf(byId.get(a.dataset.id)), { from: a.querySelector("img"), thumb: thumbOf, pointer: byPointer });
  });
  const fromHash = () => openFromHash(items, () => items, thumbOf);
  fromHash();
  addEventListener("hashchange", () => { if (document.querySelector(".lb[hidden]")) fromHash(); });
}

/* ---------- figures on the text pages: click to view large (no deep links) ---------- */
async function figures() {
  const figs = [...document.querySelectorAll("figure[data-fig]")];
  if (!figs.length) return;
  const data = await (await fetch("/data/figures.json")).json();
  const recs = new Map(data.images.map((r) => [r.id, r]));
  const items = [];
  for (const fig of figs) {
    const r = recs.get(fig.dataset.fig);
    if (!r) continue;
    const v = { id: r.id, base: data.base, widths: r.widths, aspect: r.aspect, anim: r.anim };
    const img = fig.querySelector("img") || document.createElement("img");
    if (!img.src) {
      const w = r.widths.find((w) => w >= (+fig.dataset.w || 900)) || r.widths[r.widths.length - 1];
      const anim = v.anim && !REDUCED.matches;   // reduced motion: a still frame instead
      img.src = anim ? `${data.base}${r.id}-anim.webp` : src(v, w);
      if (!anim) { img.srcset = srcset(v); img.sizes = fig.dataset.sizes || "(max-width: 760px) 100vw, 760px"; }
      img.width = r.widths[r.widths.length - 1];
      img.height = Math.round(img.width / r.aspect);
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = fig.dataset.alt || fig.querySelector("figcaption")?.textContent.trim() || "";
      fig.prepend(img);
    }
    const cap = fig.querySelector("figcaption");
    const item = { id: r.id, title: fig.dataset.title || "", alt: img.alt, meta: "", text: cap ? cap.innerHTML : "", versions: [v], fig };
    items.push(item);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "fig-zoom";
    b.setAttribute("aria-label", `View larger: ${item.title || img.alt}`);
    const open = () => lightbox().open(items, items.indexOf(item), { hash: false, from: img, thumb: (it) => it.fig.querySelector("img"), pointer: byPointer });
    b.addEventListener("click", open);
    img.after(b);
    img.addEventListener("click", open);
  }
}

const failed = (el) => () => el.insertAdjacentHTML("beforeend", '<p class="muted">The pictures didn\'t load. Try reloading the page.</p>');
document.querySelectorAll("[data-gallery]").forEach((el) => gallery(el).catch(failed(el)));
document.querySelectorAll("[data-collection]").forEach((el) => collection(el).catch(failed(el)));
figures().catch(() => {});

/* section nav: on small screens the row scrolls sideways; keep the current page in view and fade the cut-off edge */
function subnav() {
  const ul = document.querySelector(".subnav ul");
  if (!ul) return;
  const cur = ul.querySelector("[aria-current]");
  const update = () => {
    const scrolls = ul.scrollWidth > ul.clientWidth + 2;
    ul.classList.toggle("scrolls", scrolls);
    ul.classList.toggle("at-end", scrolls && ul.scrollLeft + ul.clientWidth >= ul.scrollWidth - 2);
  };
  if (cur && ul.scrollWidth > ul.clientWidth) {
    const r = cur.getBoundingClientRect(), u = ul.getBoundingClientRect();
    ul.scrollLeft += r.left + r.width / 2 - (u.left + u.width / 2);
  }
  update();
  ul.addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
}
subnav();
