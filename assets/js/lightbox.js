/* lightbox.js: full-screen image viewer shared by the astrophotography pages.

   new Lightbox().open(items, index, { hash: true, from: element })
   item = { id, title, meta, text (HTML), credit, link,
            versions: [{ id, label, base, widths: [..], aspect, anim, credit }] }

   Motion: every movement (open, close, zoom, pan, edges, swipes) runs through a critically damped
   spring, so it starts gently and settles instead of stopping hard. Reduced-motion users get instant changes. */

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");
const FINE = matchMedia("(hover: hover) and (pointer: fine)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PANEL = 380;   // side panel width on wide screens (astro.css .lb.info-open --panel)

export const src = (v, w) => `${v.base}${v.id}-${w}.webp`;
export const srcset = (v) => v.widths.map((w) => `${src(v, w)} ${w}w`).join(", ");

/* A critically damped spring per axis: pos follows target with no overshoot.
   omega sets the speed (about 4.7 / omega seconds to settle within 1%). */
class Spring {
  constructor(v) { this.p = v; this.t = v; this.v = 0; }
  step(dt, omega) {
    const x = this.p - this.t;
    const a = -omega * omega * x - 2 * omega * this.v;
    this.v += a * dt;
    this.p += this.v * dt;
    if (Math.abs(this.p - this.t) < 1e-4 && Math.abs(this.v) < 1e-3) { this.p = this.t; this.v = 0; return false; }
    return true;
  }
  set(v) { this.p = this.t = v; this.v = 0; }
}

const ICON = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
};

export class Lightbox {
  constructor() {
    this.el = document.createElement("div");
    this.el.className = "lb";
    this.el.hidden = true;
    this.el.setAttribute("role", "dialog");
    this.el.setAttribute("aria-modal", "true");
    this.el.setAttribute("aria-labelledby", "lb-title");
    this.el.innerHTML = `
      <div class="lb-backdrop"></div>
      <div class="lb-stage" aria-live="off"></div>
      <div class="lb-bar">
        <span class="lb-where"><span class="lb-brand">Dillon Bass · Astrophotography</span><span class="lb-count" aria-hidden="true"></span></span>
        <span class="lb-say visually-hidden" aria-live="polite"></span>
        <span class="lb-tools">
          <button type="button" class="lb-btn lb-zoom lb-zin" aria-label="Zoom in (+)">${ICON.plus}</button>
          <button type="button" class="lb-btn lb-zoom lb-zout" aria-label="Zoom out (−)">${ICON.minus}</button>
          <button type="button" class="lb-btn lb-info-btn" aria-label="Show or hide the description (I)" aria-pressed="true">${ICON.info}</button>
          <button type="button" class="lb-btn lb-close" aria-label="Close (Esc)">${ICON.close}</button>
        </span>
      </div>
      <button type="button" class="lb-btn lb-nav lb-prev" aria-label="Previous image">${ICON.prev}</button>
      <button type="button" class="lb-btn lb-nav lb-next" aria-label="Next image">${ICON.next}</button>
      <aside class="lb-info">
        <div class="lb-head">
          <h2 id="lb-title"></h2>
          <p class="lb-meta"></p>
        </div>
        <div class="lb-versions" role="group" aria-label="Versions"></div>
        <div class="lb-body">
          <div class="lb-text"></div>
          <p class="lb-credit"></p>
          <p class="lb-actions"><button type="button" class="lb-copy">${ICON.link}<span>Copy link</span></button>
            <span class="lb-hint">Scroll to zoom. Keys: arrows, + and −, I for info</span></p>
        </div>
      </aside>`;
    document.body.append(this.el);
    this.$ = (s) => this.el.querySelector(s);
    this.stage = this.$(".lb-stage");
    this.items = [];
    this.i = 0;
    this.frame = null;      // the frame being shown
    this.leaving = [];      // frames fading out
    this.pointers = new Map();
    this.raf = 0;
    this.infoOpen = true;
    this.bind();
  }

  /* ---------- open / close ---------- */
  open(items, index = 0, opts = {}) {
    this.items = items;
    this.opts = opts;
    this.returnFocus = opts.from || document.activeElement;
    this.i = index;
    this.vi = opts.version || 0;
    const wasOpen = !this.el.hidden;
    if (!wasOpen) {
      this.el.hidden = false;
      document.documentElement.classList.add("lb-lock");
      // force a style flush so the fade-in transition runs
      void this.el.offsetWidth;
      this.el.classList.add("is-open");
      // wide screens: description panel open beside the image (remembered); narrow: collapsed to the title
      this.setInfo(this.narrow() ? false : this.infoPref ?? true, true);
    }
    this.show(index, { from: wasOpen ? null : opts.from, version: this.vi });
    if (opts.hash !== false) {
      const url = `#${this.currentId()}`;
      if (opts.fromHash && history.state?.lb) this.pushed = true;
      else if (opts.fromHash) history.replaceState({ lb: 1 }, "", url);
      else { history.pushState({ lb: 1 }, "", url); this.pushed = true; }
    }
    // opened from a link rather than the keyboard: focus still moves in, without drawing the focus ring
    const fo = { preventScroll: true };
    // opened by a link or a click: focus moves in without a ring; opened with the keyboard: the browser shows it
    if (opts.fromHash || opts.pointer) fo.focusVisible = false;
    this.$(".lb-close").focus(fo);
    this.wake();
  }

  close() {
    if (this.el.hidden || this.closing) return;
    this.closing = true;
    const f = this.frame;
    const thumb = this.opts.thumb?.(this.items[this.i]);
    const r = thumb?.getBoundingClientRect();
    const onScreen = r && r.bottom > 0 && r.top < innerHeight && r.width > 0;
    if (f && onScreen && !REDUCED.matches) {
      this.flyTo(f, r);
    } else if (f) {
      f.z.t = f.z.p * 0.94;
    }
    this.el.classList.remove("is-open");
    this.el.classList.add("is-closing");
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.finishClose(), REDUCED.matches ? 0 : 480);
    if (this.opts.hash !== false) {
      if (this.pushed) { this.pushed = false; this.ignorePop = true; history.back(); }
      else history.replaceState(null, "", location.pathname + location.search);
    }
  }

  finishClose() {
    this.el.hidden = true;
    this.el.classList.remove("is-closing");
    this.closing = false;
    this.stage.replaceChildren();
    this.frame = null;
    this.leaving = [];
    document.documentElement.classList.remove("lb-lock");
    const t = this.opts.thumb?.(this.items[this.i]);
    const back = t?.closest("a, button") || t?.closest("figure")?.querySelector("button") || this.returnFocus;
    if (back?.focus) {
      back.focus({ preventScroll: true });
      const r = back.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) back.scrollIntoView({ block: "nearest", behavior: REDUCED.matches ? "auto" : "smooth" });
    }
    this.opts.onClose?.();
  }

  currentId() {
    const it = this.items[this.i];
    return this.vi ? it.versions[this.vi].id : it.id;
  }

  /* ---------- showing an item ---------- */
  show(index, { from = null, dir = 0, version = 0 } = {}) {
    const n = this.items.length;
    this.i = (index + n) % n;
    this.vi = version;
    const it = this.items[this.i];
    this.renderInfo(it);
    this.swapFrame(it.versions[this.vi], { from, dir });
    // neighbours load in the background so stepping through is instant
    clearTimeout(this.preT);
    this.preT = setTimeout(() => [1, -1].forEach((d) => {
      const nb = this.items[(this.i + d + n) % n];
      if (nb) { const img = new Image(); img.decoding = "async"; img.src = this.pickSrc(nb.versions[0], this.fitSize(nb.versions[0]).w); }
    }), 350);
  }

  go(d) {
    if (this.items.length < 2) return;
    this.show(this.i + d, { dir: d });
    this.updateHash();
  }

  setVersion(k) {
    if (k === this.vi) return;
    const it = this.items[this.i];
    const prev = this.frame;
    this.vi = k;
    [...this.$(".lb-versions").children].forEach((b, j) => b.setAttribute("aria-pressed", String(j === k)));
    this.renderCredit(it);
    this.renderMeta(it);
    const v = it.versions[k];
    // same shape: keep the zoom and position, so the versions can be compared at the same spot
    const keep = prev && Math.abs(prev.v.aspect - v.aspect) / v.aspect < 0.01 ? prev : null;
    this.swapFrame(v, { keep });
    this.updateHash();
  }

  updateHash() {
    if (this.opts.hash === false || this.el.hidden) return;
    history.replaceState({ lb: 1 }, "", `#${this.currentId()}`);
  }

  renderInfo(it) {
    const h = this.$("#lb-title");
    h.textContent = it.title || "";
    h.hidden = !it.title;
    if (it.title) { this.el.setAttribute("aria-labelledby", "lb-title"); this.el.removeAttribute("aria-label"); }
    else { this.el.removeAttribute("aria-labelledby"); this.el.setAttribute("aria-label", it.alt || "Image"); }
    this.$(".lb-say").textContent = this.items.length > 1 ? `${it.title || it.alt || ""}, ${this.i + 1} of ${this.items.length}` : "";
    this.renderMeta(it);
    this.$(".lb-text").innerHTML = it.text || "";
    this.$(".lb-count").textContent = this.items.length > 1 ? `${this.i + 1} / ${this.items.length}` : "";
    this.el.classList.toggle("single", this.items.length < 2);
    this.$(".lb-copy").hidden = this.opts.hash === false;
    this.renderVersions(it);
    this.renderCredit(it);
  }

  renderMeta(it) {
    const meta = this.$(".lb-meta");
    const m = it.versions[this.vi]?.meta || it.meta || "";
    meta.textContent = m;
    meta.hidden = !m;
  }

  renderVersions(it) {
    const box = this.$(".lb-versions");
    if (it.versions.length < 2) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    box.replaceChildren(...it.versions.map((v, k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = v.label || `Version ${k + 1}`;
      b.setAttribute("aria-pressed", String(k === this.vi));
      b.addEventListener("click", () => this.setVersion(k));
      return b;
    }));
  }

  renderCredit(it) {
    const c = it.versions[this.vi].credit || it.credit || "";
    const el = this.$(".lb-credit");
    el.textContent = c;
    el.hidden = !c;
  }

  /* ---------- frames: one image with its own zoom/pan springs ---------- */
  /* the area the image is fitted into. Worked out from where the panel is going, not measured, so a re-fit
     during the panel's slide lands in the right place: wide screens lose the side panel's width; narrow screens
     keep the image above the bottom sheet. */
  stageBox() {
    let w = innerWidth, h = innerHeight;
    if (!this.narrow()) { if (this.infoOpen) w -= PANEL; }
    else {
      const info = this.$(".lb-info"), body = this.$(".lb-body");
      const rest = info.offsetHeight - body.offsetHeight;   // title, versions, padding: these don't animate
      h -= Math.min(rest + (this.infoOpen ? body.scrollHeight : 0), innerHeight * 0.58);
    }
    return { w, h, x: 0, y: 0 };
  }

  fitSize(v) {
    const S = this.stageBox();
    const nat = v.widths[v.widths.length - 1];
    const pad = this.narrow() ? 0 : 24;
    const up = nat < 900 ? 2 : 1;   // small planetary/lunar images may be shown up to 2x
    const fit = Math.min((S.w - pad * 2) / nat, (S.h - pad * 2) / (nat / v.aspect), up);
    return { w: nat * fit, h: (nat * fit) / v.aspect, fit };
  }

  pickSrc(v, cssW, zoom = 1) {
    if (v.anim && !REDUCED.matches) return `${v.base}${v.id}-anim.webp`;
    const need = cssW * zoom * Math.min(devicePixelRatio || 1, 2.5);
    return src(v, v.widths.find((w) => w >= need) || v.widths[v.widths.length - 1]);
  }

  swapFrame(v, { from = null, dir = 0, keep = null } = {}) {
    const old = this.frame;
    const f = { v, el: document.createElement("div"), z: new Spring(1), x: new Spring(0), y: new Spring(0), loaded: 0 };
    f.el.className = "lb-frame";
    const img = (f.img = document.createElement("img"));
    const cur = this.items[this.i];
    img.alt = (cur.alt || cur.title) + (v.label && cur.versions.length > 1 ? `, ${v.label}` : "");
    img.draggable = false;
    img.decoding = "async";
    f.el.append(img);
    this.layout(f);
    this.frame = f;

    // start with the small image (usually cached from the grid), then upgrade once the right size has loaded
    // opening from a thumbnail: start with exactly what's on screen (already loaded at whatever size the page chose)
    const thumbSrc = v.anim && !REDUCED.matches ? null : from?.currentSrc && !v.anim ? from.currentSrc : src(v, v.widths[0]);
    if (thumbSrc) img.src = thumbSrc;
    this.upgrade(f);

    if (keep) {
      f.z.set(keep.z.p); f.x.set(keep.x.p); f.y.set(keep.y.p);
    } else if (from && !REDUCED.matches) {
      const r = from.getBoundingClientRect();
      this.placeAt(f, r);
      f.z.t = 1; f.x.t = 0; f.y.t = 0;
    } else if (dir && !REDUCED.matches) {
      f.x.set(dir * Math.min(90, this.stageBox().w * 0.08));
      f.x.t = 0;
    }
    this.stage.append(f.el);
    // fade in: immediately when opening from a thumbnail (it is already on screen), otherwise once the image is ready
    const reveal = () => requestAnimationFrame(() => f.el.classList.add("is-in"));
    if (from || keep || !thumbSrc) reveal();
    else if (img.complete) reveal();
    else img.addEventListener("load", reveal, { once: true }), img.addEventListener("error", reveal, { once: true }), setTimeout(reveal, 400);

    if (old) {
      if (dir && !REDUCED.matches) old.x.t = old.x.p - dir * Math.min(90, this.stageBox().w * 0.08);
      old.el.classList.remove("is-in");
      old.el.classList.add("is-out");
      this.leaving.push(old);
      setTimeout(() => { old.el.remove(); this.leaving = this.leaving.filter((o) => o !== old); }, REDUCED.matches ? 0 : 700);
    }
    this.wake();
  }

  upgrade(f, zoom = 1) {
    const want = this.pickSrc(f.v, f.w, zoom);
    if (f.want === want || f.img.src.endsWith(want)) return;
    f.want = want;
    const pre = new Image();
    pre.decoding = "async";
    pre.src = want;
    const swap = () => { if (this.frame === f || this.leaving.includes(f)) f.img.src = want; };
    (pre.decode ? pre.decode() : Promise.resolve()).then(swap, swap);
  }

  layout(f) {
    const { w, h, fit } = this.fitSize(f.v);
    const S = this.stageBox();
    Object.assign(f, { w, h, fit });
    f.el.style.width = `${w}px`;
    f.el.style.height = `${h}px`;
    f.el.style.left = `${(S.w - w) / 2}px`;
    f.el.style.top = `${(S.h - h) / 2}px`;
    // allow zooming to about 1.5x the full-resolution pixels (further just shows blur)
    f.zmax = clamp(1.5 / fit, 1.5, 10);
  }

  placeAt(f, r) {
    const S = this.stageBox();
    f.z.set(r.width / f.w);
    f.x.set(r.left + r.width / 2 - (S.x + S.w / 2));
    f.y.set(r.top + r.height / 2 - (S.y + S.h / 2));
  }

  flyTo(f, r) {
    const S = this.stageBox();
    f.z.t = r.width / f.w;
    f.x.t = r.left + r.width / 2 - (S.x + S.w / 2);
    f.y.t = r.top + r.height / 2 - (S.y + S.h / 2);
    this.wake();
  }

  /* pan limits for a zoom level: the image can't be dragged away from the stage edges */
  limits(f, z) {
    const S = this.stageBox();
    return { x: Math.max(0, (f.w * z - S.w) / 2), y: Math.max(0, (f.h * z - S.h) / 2) };
  }

  clampTarget(f) {
    f.z.t = clamp(f.z.t, 1, f.zmax);
    const L = this.limits(f, f.z.t);
    f.x.t = clamp(f.x.t, -L.x, L.x);
    f.y.t = clamp(f.y.t, -L.y, L.y);
  }

  /* zoom so that the stage point (px, py), relative to the stage centre, stays where it is */
  zoomAt(f, z2, px, py) {
    const z1 = f.z.t;
    z2 = clamp(z2, 1, f.zmax);
    f.x.t = px - (px - f.x.t) * (z2 / z1);
    f.y.t = py - (py - f.y.t) * (z2 / z1);
    f.z.t = z2;
    this.clampTarget(f);
    if (z2 > 1.05) this.upgrade(f, z2);
    this.wake();
  }

  /* ---------- animation loop ---------- */
  wake() {
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); }
  }

  tick(t) {
    const dt = Math.min(0.034, (t - this.last) / 1000);
    this.last = t;
    let busy = false;
    const omega = REDUCED.matches ? 400 : this.closing ? 13 : 10;
    for (const f of [this.frame, ...this.leaving]) {
      if (!f) continue;
      if (!f.dragging) {
        busy = f.z.step(dt, omega) | busy;
        busy = f.x.step(dt, omega) | busy;
        busy = f.y.step(dt, omega) | busy;
      }
      f.el.style.transform = `translate3d(${f.x.p}px, ${f.y.p}px, 0) scale(${f.z.p})`;
    }
    const f = this.frame;
    if (f) this.el.classList.toggle("zoomed", f.z.t > 1.02);
    this.raf = busy || (f && f.dragging) ? requestAnimationFrame((tt) => this.tick(tt)) : 0;
  }

  /* ---------- info panel ---------- */
  narrow() { return innerWidth < 900 || innerHeight > innerWidth * 1.15; }

  setInfo(open, silent) {
    this.infoOpen = open;
    if (!silent && !this.narrow()) this.infoPref = open;
    this.el.classList.toggle("info-open", open);
    this.$(".lb-info-btn").setAttribute("aria-pressed", String(open));
    // the space for the image changes with the panel: re-fit (the frame glides along with the panel)
    if (!silent && this.frame) this.relayout();
  }

  relayout() {
    const f = this.frame;
    if (!f) return;
    const old = f.w;
    this.layout(f);
    const k = f.w / old;
    f.x.p *= k; f.y.p *= k; f.x.t *= k; f.y.t *= k;
    this.clampTarget(f);
    this.upgrade(f, f.z.t);
    this.wake();
  }

  /* ---------- input ---------- */
  bind() {
    this.$(".lb-close").addEventListener("click", () => this.close());
    this.$(".lb-prev").addEventListener("click", () => this.go(-1));
    this.$(".lb-next").addEventListener("click", () => this.go(1));
    this.$(".lb-info-btn").addEventListener("click", () => this.setInfo(!this.infoOpen));
    this.$(".lb-backdrop").addEventListener("click", () => this.close());
    this.$(".lb-head").addEventListener("click", () => { if (this.narrow()) this.setInfo(!this.infoOpen); });
    // phones and tablets with a share sheet: share instead of copying
    const canShare = !!navigator.share && matchMedia("(pointer: coarse)").matches;
    if (canShare) this.$(".lb-copy").innerHTML = `${ICON.share}<span>Share</span>`;
    this.$(".lb-zin").addEventListener("click", () => { const f = this.frame; if (f) this.zoomAt(f, f.z.t * 1.6, 0, 0); });
    this.$(".lb-zout").addEventListener("click", () => { const f = this.frame; if (f) this.zoomAt(f, f.z.t / 1.6, 0, 0); });
    this.$(".lb-copy").addEventListener("click", async () => {
      const b = this.$(".lb-copy span");
      if (canShare) {
        const it = this.items[this.i], v = it.versions[this.vi];
        const title = (it.title || "Astrophotography") + (this.vi && v.label ? `, ${v.label}` : "");
        try { await navigator.share({ title: `${title} · Dillon Bass`, url: location.href }); return; }
        catch (e) { if (e?.name === "AbortError") return; }   // cancelled; any other failure falls back to copying
      }
      try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copied"; }
      catch { b.textContent = "Copy the address bar"; }
      clearTimeout(this.copyT);
      this.copyT = setTimeout(() => (b.textContent = "Copy link"), 1800);
    });

    document.addEventListener("keydown", (e) => {
      if (this.el.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
      const f = this.frame;
      const k = e.key;
      this.poke();
      const pan = { ArrowRight: [-1, 0], ArrowLeft: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k];
      if (k === "Escape") { e.preventDefault(); this.close(); }
      else if (pan && f && f.z.t > 1.02 && !e.target.closest?.(".lb-versions")) {
        // zoomed in: the arrows move around the image instead of changing it
        e.preventDefault();
        const S = this.stageBox();
        f.x.t += pan[0] * S.w * 0.18; f.y.t += pan[1] * S.h * 0.18;
        this.clampTarget(f); this.wake();
      }
      else if (k === "ArrowRight") { e.preventDefault(); this.go(1); }
      else if (k === "ArrowLeft") { e.preventDefault(); this.go(-1); }
      else if ((k === "+" || k === "=") && f) { e.preventDefault(); this.zoomAt(f, f.z.t * 1.6, 0, 0); }
      else if ((k === "-" || k === "_") && f) { e.preventDefault(); this.zoomAt(f, f.z.t / 1.6, 0, 0); }
      else if (k === "0" && f) { e.preventDefault(); this.zoomAt(f, 1, 0, 0); }
      else if (k === "i" || k === "I") { e.preventDefault(); this.setInfo(!this.infoOpen); }
      else if (k === "Tab") this.trap(e);
    });

    addEventListener("popstate", () => {
      if (this.ignorePop) { this.ignorePop = false; return; }
      if (!this.el.hidden) this.closeFromPop();
    });

    let rt;
    addEventListener("resize", () => {
      if (this.el.hidden) return;
      clearTimeout(rt);
      rt = setTimeout(() => this.relayout(), 60);
    });

    // controls fade out when the mouse rests, and come back when it moves
    this.el.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") this.poke(); });

    const st = this.stage;
    st.addEventListener("wheel", (e) => {
      const f = this.frame;
      if (!f) return;
      e.preventDefault();
      const S = this.stageBox();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? S.h : 1;
      const k = e.ctrlKey ? 0.012 : 0.0022;   // ctrlKey: trackpad pinch
      const dz = Math.exp(-clamp(e.deltaY * unit, -240, 240) * k);
      this.zoomAt(f, f.z.t * dz, e.clientX - S.x - S.w / 2, e.clientY - S.y - S.h / 2);
    }, { passive: false });

    // Safari trackpad pinch
    let g0 = 1;
    st.addEventListener("gesturestart", (e) => { e.preventDefault(); g0 = this.frame?.z.t || 1; });
    st.addEventListener("gesturechange", (e) => {
      e.preventDefault();
      if (this.pointers.size || !this.frame) return;
      const S = this.stageBox();
      this.zoomAt(this.frame, g0 * e.scale, e.clientX - S.x - S.w / 2, e.clientY - S.y - S.h / 2);
    });

    st.addEventListener("pointerdown", (e) => this.down(e));
    st.addEventListener("pointermove", (e) => this.move(e));
    st.addEventListener("pointerup", (e) => this.up(e));
    st.addEventListener("pointercancel", (e) => this.up(e, true));
    st.addEventListener("dblclick", (e) => {
      const f = this.frame;
      if (!f || this.lastType !== "mouse") return;
      const S = this.stageBox();
      const px = e.clientX - S.x - S.w / 2, py = e.clientY - S.y - S.h / 2;
      this.zoomAt(f, f.z.t > 1.1 ? 1 : Math.min(f.zmax, 2.5), px, py);
    });
  }

  closeFromPop() { this.pushed = false; const h = this.opts.hash; this.opts.hash = false; this.close(); this.opts.hash = h; }

  poke() {
    this.el.classList.remove("idle");
    clearTimeout(this.idleT);
    if (FINE.matches) this.idleT = setTimeout(() => { if (!this.el.querySelector(".lb-info:hover, .lb-btn:hover")) this.el.classList.add("idle"); }, 2600);
  }

  trap(e) {
    const els = [...this.el.querySelectorAll("button:not([hidden]), a[href]")].filter((x) => x.offsetParent !== null);
    if (!els.length) return;
    const first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  onImage(e) {
    const f = this.frame;
    if (!f) return false;
    const r = f.el.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }

  down(e) {
    const f = this.frame;
    this.lastType = e.pointerType;
    if (!f || e.button > 0) return;
    try { this.stage.setPointerCapture(e.pointerId); } catch {}
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const S = this.stageBox();
    if (this.pointers.size === 1) {
      this.drag = { x0: e.clientX, y0: e.clientY, fx: f.x.p, fy: f.y.p, t: performance.now(), moved: 0, hist: [], onImg: this.onImage(e), swipe: f.z.t <= 1.02 };
      f.x.t = f.x.p; f.y.t = f.y.p; f.x.v = f.y.v = 0;
      f.dragging = true;
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: f.z.t, mx: (a.x + b.x) / 2 - S.x - S.w / 2, my: (a.y + b.y) / 2 - S.y - S.h / 2, fx: f.x.t, fy: f.y.t };
      f.dragging = false;
      if (this.drag) this.drag.moved = 99;
    }
    this.wake();
  }

  move(e) {
    const f = this.frame;
    if (!f || !this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2 && this.pinch) {
      const S = this.stageBox();
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2 - S.x - S.w / 2, my = (a.y + b.y) / 2 - S.y - S.h / 2;
      const p = this.pinch;
      const z2 = clamp(p.z * (d / p.d), 0.85, f.zmax * 1.15);
      f.z.t = z2;
      f.x.t = mx - (p.mx - p.fx) * (z2 / p.z);
      f.y.t = my - (p.my - p.fy) * (z2 / p.z);
      this.wake();
      return;
    }
    const D = this.drag;
    if (!D) return;
    const dx = e.clientX - D.x0, dy = e.clientY - D.y0;
    D.moved = Math.max(D.moved, Math.hypot(dx, dy));
    D.hist.push([performance.now(), e.clientX, e.clientY]);
    if (D.hist.length > 6) D.hist.shift();
    if (D.swipe) {
      // not zoomed: the image follows the finger sideways (swipe to the next image)
      f.x.p = f.x.t = D.fx + dx;
      f.y.p = f.y.t = D.fy + dy * 0.25;
    } else {
      // zoomed: pan, with resistance past the edges
      const L = this.limits(f, f.z.p);
      const rub = (v, l) => (v > l ? l + (v - l) * 0.35 : v < -l ? -l + (v + l) * 0.35 : v);
      f.x.p = f.x.t = rub(D.fx + dx, L.x);
      f.y.p = f.y.t = rub(D.fy + dy, L.y);
    }
    this.wake();
  }

  up(e, cancel) {
    const f = this.frame;
    this.pointers.delete(e.pointerId);
    if (!f) return;
    if (this.pinch) {
      if (this.pointers.size < 2) {
        this.pinch = null;
        this.clampTarget(f);
        if (f.z.t > 1.05) this.upgrade(f, f.z.t);
        // the remaining finger continues as a drag from here
        if (this.pointers.size === 1) {
          const [p] = [...this.pointers.values()];
          this.drag = { x0: p.x, y0: p.y, fx: f.x.p, fy: f.y.p, moved: 99, hist: [], swipe: false };
          f.x.t = f.x.p; f.y.t = f.y.p;
          f.dragging = true;
        }
        this.wake();
      }
      return;
    }
    const D = this.drag;
    if (!D || this.pointers.size) return;
    this.drag = null;
    f.dragging = false;
    // release velocity from the last few pointer samples (px per second)
    let vx = 0, vy = 0;
    const h = D.hist;
    if (h.length > 1) {
      const a = h[0], b = h[h.length - 1], dt = Math.max(16, b[0] - a[0]);
      if (performance.now() - b[0] < 90) { vx = ((b[1] - a[1]) / dt) * 1000; vy = ((b[2] - a[2]) / dt) * 1000; }
    }
    const S = this.stageBox();
    if (D.swipe && !cancel) {
      const dx = f.x.p;
      if (this.items.length > 1 && (Math.abs(dx) > S.w * 0.16 || (Math.abs(vx) > 650 && Math.abs(dx) > 24))) {
        f.dragging = false;
        this.go(dx < 0 ? 1 : -1);
        return;
      }
      f.x.t = 0; f.y.t = 0;
      f.x.v = vx * 0.2; f.y.v = vy * 0.05;
    } else if (!cancel) {
      // coast: aim where the flick would carry the image, then let the spring ease into it (and into the edges)
      f.x.t = f.x.p + vx * 0.32;
      f.y.t = f.y.p + vy * 0.32;
      this.clampTarget(f);
    }
    if (D.moved < 6 && !cancel) this.tap(e, D);
    this.wake();
  }

  tap(e, D) {
    if (e.pointerType === "mouse") {
      if (!D.onImg) this.close();
      return;
    }
    // touch: double tap zooms, single tap shows/hides the controls and description
    const now = performance.now();
    const f = this.frame;
    if (this.lastTap && now - this.lastTap.t < 300 && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 40) {
      clearTimeout(this.tapT);
      this.lastTap = null;
      const S = this.stageBox();
      this.zoomAt(f, f.z.t > 1.1 ? 1 : Math.min(f.zmax, 2.5), e.clientX - S.x - S.w / 2, e.clientY - S.y - S.h / 2);
      return;
    }
    this.lastTap = { t: now, x: e.clientX, y: e.clientY };
    clearTimeout(this.tapT);
    this.tapT = setTimeout(() => this.el.classList.toggle("chrome-hidden"), 300);
  }
}
