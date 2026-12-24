// Science page: the "short version" ledger, plus a slim rail of the same sections that fades in once the ledger
// has scrolled away, so you can see where you are and jump around. Both mark the section being read.
const rows = new Map([...document.querySelectorAll('.ledger tr[data-for]')].map((r) => [r.dataset.for, r]));
const ledger = document.querySelector('.ledger');
if (rows.size && ledger && 'IntersectionObserver' in window) {
  const rail = document.createElement('nav');
  rail.className = 'sci-rail'; rail.setAttribute('aria-label', 'Sections on this page');
  rail.innerHTML = '<ol>' + [...rows].map(([id, r]) =>
    `<li><a href="#${id}"><span>${r.cells[0].textContent}</span> ${r.querySelector('th').textContent}</a></li>`).join('') + '</ol>';
  ledger.after(rail);
  const links = new Map([...rail.querySelectorAll('a')].map((a) => [a.hash.slice(1), a]));
  const mark = (id) => {
    rows.forEach((r, k) => r.classList.toggle('here', k === id));
    links.forEach((a, k) => {
      const on = k === id; a.toggleAttribute('aria-current', on); if (on) a.setAttribute('aria-current', 'location');
      // keep the current one in view on narrow screens, where the rail scrolls sideways
      if (on && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: a.offsetLeft - rail.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' });
    });
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) mark(e.target.id);
  }, { rootMargin: '-40% 0px -55% 0px' });
  rows.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  // the rail shows once the ledger is out of sight (and the first section has started)
  const first = document.getElementById(rows.keys().next().value);
  const show = () => rail.classList.toggle('shown', ledger.getBoundingClientRect().bottom < 0 && first.getBoundingClientRect().top < innerHeight * 0.5);
  addEventListener('scroll', show, { passive: true }); show();
}
