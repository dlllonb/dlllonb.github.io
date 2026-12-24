// rail.js: an on-page contents list ([data-rail]: the science ledger, the equipment page's chips) gets a slim
// copy pinned under the header once the original has scrolled out of sight. Both mark the section being read,
// and clicking glides there (motion.js handles same-page links).
const src = document.querySelector('[data-rail]');
const links = src ? [...src.querySelectorAll('a[href^="#"]')] : [];
const targets = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
if (targets.length > 1 && 'IntersectionObserver' in window) {
  const rail = document.createElement('nav');
  rail.className = 'page-rail'; rail.setAttribute('aria-label', 'Sections on this page');
  rail.innerHTML = '<ol>' + links.map((a) => {
    const num = a.closest('tr')?.cells[0]?.textContent;   // the ledger numbers its rows
    return `<li><a href="${a.hash}">${num ? `<span>${num}</span> ` : ''}${a.textContent}</a></li>`;
  }).join('') + '</ol>';
  src.after(rail);
  const copies = [...rail.querySelectorAll('a')];
  const mark = (id) => {
    links.forEach((a, k) => {
      const on = a.hash.slice(1) === id;
      a.closest('tr')?.classList.toggle('here', on);
      if (on) copies[k].setAttribute('aria-current', 'location'); else copies[k].removeAttribute('aria-current');
      // keep the current one in view when the rail scrolls sideways (phones)
      if (on && rail.firstChild.scrollWidth > rail.firstChild.clientWidth) {
        const c = copies[k], ol = rail.firstChild;
        ol.scrollTo({ left: c.offsetLeft - ol.clientWidth / 2 + c.offsetWidth / 2, behavior: 'smooth' });
      }
    });
  };
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) mark(e.target.id); }, { rootMargin: '-40% 0px -55% 0px' });
  targets.forEach((t) => io.observe(t));
  // it steps aside where something else is pinned under the header ([data-rail-hide], e.g. the data-to-image story)
  const away = [...document.querySelectorAll('[data-rail-hide]')];
  const show = () => rail.classList.toggle('shown', src.getBoundingClientRect().bottom < 0 && targets[0].getBoundingClientRect().top < innerHeight * 0.5
    && !away.some((el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4; }));
  addEventListener('scroll', show, { passive: true }); show();
}
