/* site.js: shared header, nav, and footer for every page.
   Edit NAV / LINKS here and every page updates. */

const SITE_NAME = "Dillon Bass";

const NAV = [
  ["/", "Home"],
  ["/about/", "About"],
  ["/research/", "Research"],
  ["/publications/", "Publications"],
  ["/astrophotography/", "Astrophotography"],
  ["/projects/", "Projects"],
  ["/interests/", "Interests"],
  ["/cv/", "CV"],
  ["/contact/", "Contact"],
];

// Email is assembled at runtime to deter simple scrapers.
const EMAIL = ["ntk5ga", "virginia.edu"].join("@");

const LINKS = [
  ["Email", `mailto:${EMAIL}`],
  ["GitHub", "https://github.com/dlllonb"],
  ["LinkedIn", "https://www.linkedin.com/in/dillon-bass-845656232/"],
];

function isCurrent(href) {
  const path = location.pathname.replace(/index\.html$/, "");
  return href === "/" ? path === "/" : path.startsWith(href);
}

function renderHeader(el) {
  const items = NAV.map(([href, label]) =>
    `<li><a href="${href}"${isCurrent(href) ? ' aria-current="page"' : ""}>${label}</a></li>`
  ).join("");
  el.innerHTML = `
    <div class="inner">
      <a class="site-name" href="/">${SITE_NAME}</a>
      <button class="nav-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">&#9776;</button>
      <nav class="site-nav" id="site-nav" aria-label="Main"><ul>${items}</ul></nav>
    </div>`;
  const btn = el.querySelector(".nav-toggle");
  const nav = el.querySelector(".site-nav");
  btn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
  });
}

function renderFooter(el) {
  const links = LINKS.map(([label, href]) =>
    `<li><a href="${href}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${label}</a></li>`
  ).join("");
  el.innerHTML = `
    <div class="inner">
      <span>&copy; ${new Date().getFullYear()} ${SITE_NAME} · All images are my own unless noted</span>
      <ul>${links}</ul>
    </div>`;
}

// Fill any element marked data-email with a mailto link.
function fillEmail() {
  document.querySelectorAll("[data-email]").forEach((el) => {
    el.innerHTML = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;
  });
}

const header = document.querySelector(".site-header");
const footer = document.querySelector(".site-footer");
if (header) renderHeader(header);
if (footer) renderFooter(footer);
fillEmail();
