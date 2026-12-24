// Science page: mark the ledger row for the section being read.
const rows = new Map([...document.querySelectorAll('.ledger tr[data-for]')].map((r) => [r.dataset.for, r]));
if (rows.size && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) {
      rows.forEach((r) => r.classList.remove('here'));
      rows.get(e.target.id)?.classList.add('here');
    }
  }, { rootMargin: '-40% 0px -55% 0px' });
  rows.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
}
