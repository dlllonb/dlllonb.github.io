/* projects.js: the Projects board. Tiles in mixed sizes with filters; a tile opens a detail panel (a <dialog>).
   <div data-projects="/data/projects.json" data-images="/data/pages.json"></div>
   Deep links: /projects/#heliostat opens that project. */
import { flip } from "./motion.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const TAGS = [["all", "Everything"], ["hardware", "Hardware"], ["code", "Code"], ["sky", "Sky"], ["web", "Web"], ["fun", "Just for fun"]];
const TAG_LABEL = Object.fromEntries(TAGS);

// small line drawings for tiles without a picture, all in one style
const GLYPH = {
  satellite: '<path d="M14 18l6 6M24 14l-4 4M18 10l-4 4"/><rect x="16" y="12" width="10" height="10" rx="1" transform="rotate(45 21 17)"/><path d="M8 6l6 6M30 28l6 6M34 4l-8 8M10 30l8-8"/><path d="M30 34a10 10 0 0 0 4-4M28 40a16 16 0 0 0 12-12"/>',
  orbit: '<circle cx="22" cy="22" r="3.5"/><ellipse cx="22" cy="22" rx="16" ry="7"/><ellipse cx="22" cy="22" rx="10" ry="15" transform="rotate(50 22 22)"/><circle cx="38" cy="22" r="2"/><circle cx="12" cy="11" r="1.6"/>',
  sensor: '<rect x="12" y="20" width="20" height="16" rx="2"/><path d="M16 20v-6M22 20v-9M28 20v-6M17 36v4M27 36v4"/><circle cx="22" cy="28" r="3"/><path d="M8 8c2 2 2 4 0 6M36 8c-2 2-2 4 0 6"/>',
  curve: '<path d="M4 18h9l3 8h12l3-8h9"/><path d="M4 30h36" opacity=".4"/><circle cx="22" cy="26" r="1.2"/>',
  star: '<path d="M22 6l3.6 9.4 10 .6-7.8 6.3 2.6 9.7L22 26.6l-8.4 5.4 2.6-9.7-7.8-6.3 10-.6z"/><path d="M6 38h32" opacity=".4"/>',
  web: '<rect x="5" y="8" width="34" height="26" rx="2"/><path d="M5 14h34M10 11h.01M14 11h.01M18 11h.01"/><path d="M16 21l-4 4 4 4M28 21l4 4-4 4M24 19l-4 12"/>',
  spider: '<circle cx="22" cy="24" r="5"/><circle cx="22" cy="16" r="3"/><path d="M17 22l-8-6-3 4M17 26l-9 2-2 6M27 22l8-6 3 4M27 26l9 2 2 6M18 29l-5 7M26 29l5 7M22 13V3"/>',
  cube: '<path d="M22 5l15 8v18l-15 8-15-8V13z"/><path d="M7 13l15 8 15-8M22 21v18"/><path d="M14 17v6M30 17v6" opacity=".5"/>',
};

// year and tags; each kept whole so a wrapped line never starts or ends on a stray dot
const meta = (p) => [p.year, ...p.tags.map((t) => TAG_LABEL[t])].filter(Boolean).map((t) => `<span class="nw">${esc(t)}</span>`).join(" · ");

async function init(root) {
  const [pd, im] = await Promise.all([root.dataset.projects, root.dataset.images].map((u) => fetch(u).then((r) => r.json())));
  const imgs = Object.fromEntries(im.images.map((i) => [i.id, i]));
  const items = pd.projects;
  const pic = (id, sizes, cls = "") => {
    const r = imgs[id]; if (!r) return "";
    const w0 = r.widths[Math.min(1, r.widths.length - 1)];
    const set = r.widths.map((w) => `${im.base}${id}-${w}.webp ${w}w`).join(", ");
    return `<img class="${cls}" src="${im.base}${id}-${w0}.webp" srcset="${set}" sizes="${sizes}" width="${w0}" height="${Math.round(w0 / r.aspect)}" alt="" loading="lazy" decoding="async">`;
  };
  const tileArt = (p) => p.imgsrc ? `<img src="${p.imgsrc}" alt="" width="1135" height="831" loading="lazy" decoding="async">`
    : p.img ? pic(p.img, p.size === "big" ? "(max-width: 700px) 100vw, 560px" : p.size === "wide" ? "(max-width: 700px) 100vw, 560px" : "(max-width: 700px) 100vw, 280px")
    : `<svg class="glyph" viewBox="0 0 44 44" aria-hidden="true">${GLYPH[p.glyph] || GLYPH.star}</svg>`;

  // filter buttons with counts
  const bar = document.createElement("div");
  bar.className = "board-filters"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Show projects about");
  bar.innerHTML = TAGS.map(([k, label]) => {
    const n = k === "all" ? items.length : items.filter((p) => p.tags.includes(k)).length;
    return `<button type="button" data-tag="${k}" aria-pressed="${k === "all"}">${label} <span>${n}</span></button>`;
  }).join("");
  root.before(bar);

  root.innerHTML = items.map((p) => {
    const kind = p.img || p.imgsrc ? "has-img" : "no-img";
    const inner = `<span class="art">${tileArt(p)}</span><span class="cap"><span class="meta">${meta(p)}</span><b>${esc(p.title)}</b><span class="blurb">${esc(p.blurb)}</span></span>`;
    return p.href
      ? `<a class="tile ${kind} ${p.size || ""}" href="${p.href}" data-id="${p.id}">${inner}<span class="go" aria-hidden="true">→</span></a>`
      : `<button class="tile ${kind} ${p.size || ""}" type="button" data-id="${p.id}" aria-haspopup="dialog">${inner}</button>`;
  }).join("");

  // the detail panel
  const dlg = document.createElement("dialog");
  dlg.className = "project-panel"; dlg.setAttribute("aria-labelledby", "pp-title");
  document.body.append(dlg);
  let opener = null;
  const open = (p, from) => {
    opener = from;
    const art = p.img ? pic(p.img, "(max-width: 760px) 100vw, 720px", "main") : `<svg class="glyph big" viewBox="0 0 44 44" aria-hidden="true">${GLYPH[p.glyph] || GLYPH.star}</svg>`;
    const art2 = p.img2 ? pic(p.img2, "(max-width: 760px) 100vw, 360px", "second") : "";
    const links = (p.links || []).map(([t, h]) => `<a href="${h}"${h.startsWith("http") ? ' rel="noopener"' : ""}>${esc(t)} →</a>`).join("");
    dlg.innerHTML = `<button class="pp-close" type="button" aria-label="Close">×</button><div class="pp-art${p.img ? "" : " glyph-only"}${art2 ? " two" : ""}">${art}${art2}</div>
      <div class="pp-text"><p class="kicker">${meta(p)}</p>
      <h2 id="pp-title">${esc(p.title)}</h2>${p.text}${links ? `<p class="pp-links">${links}</p>` : ""}</div>`;
    dlg.querySelectorAll("img").forEach((i) => { i.loading = "eager"; });
    dlg.showModal();
    dlg.querySelector(".pp-close").focus({ focusVisible: false });
    // a history entry per panel, so Back closes it (like the gallery viewer)
    if (location.hash !== `#${p.id}`) history.pushState({ panel: p.id }, "", `#${p.id}`);
  };
  const close = () => dlg.close();
  dlg.addEventListener("close", () => {
    if (history.state?.panel) history.back(); else history.replaceState(null, "", location.pathname + location.search);
    if (!opener) return;
    const r = opener.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) opener.scrollIntoView({ block: "nearest" });
    opener.focus({ preventScroll: true });
  });
  const fromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1)), p = items.find((x) => x.id === id && !x.href);
    if (p && !dlg.open) open(p, root.querySelector(`[data-id="${id}"]`));
    else if (!p && dlg.open) dlg.close();
  };
  addEventListener("popstate", fromHash);
  addEventListener("hashchange", fromHash);
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest(".pp-close")) close(); });

  root.addEventListener("click", (e) => {
    const t = e.target.closest("button.tile"); if (!t) return;
    open(items.find((p) => p.id === t.dataset.id), t);
  });
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    bar.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    const tag = b.dataset.tag, tiles = root.querySelectorAll(".tile[data-id]");
    // tiles glide to their new places instead of jumping (motion.js)
    flip(tiles, () => tiles.forEach((t) => {
      const p = items.find((x) => x.id === t.dataset.id);
      t.hidden = tag !== "all" && !p.tags.includes(tag);
    }));
  });

  fromHash();
}

document.querySelectorAll("[data-projects]").forEach((el) => init(el).catch(() => (el.innerHTML = '<p class="muted">The projects didn\'t load.</p>')));
