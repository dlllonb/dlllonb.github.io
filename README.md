# dlllonb.github.io

Personal website of Dillon Bass, served by GitHub Pages at <https://dlllonb.github.io>.

Plain HTML, CSS, and JavaScript with no framework or build step.

## Layout

```
index.html                  home (rotating astrophoto background)
about/                      story, bookshelf (data/books.json)
research/                   current work + two interactive demos
publications/               papers, software, talks
projects/                   workbench grid + detail panel (data/projects.json)
cv/                         timeline + full CV; prints to assets/files/cv.pdf
contact/                    contact list + "tonight over Charlottesville"
astrophotography/           gallery (filters + full-screen viewer)
  andromeda/                interactive Andromeda image
  galaxies/                 galaxy collection, sorted by type
  science/                  photometry, spectra, quasar, supernova, ...
  equipment/                gear and how the pictures are made
404.html, robots.txt, sitemap.xml

assets/css/site.css         site-wide styles; design tokens at the top
assets/css/astro.css        astrophotography section (gallery, viewer, articles)
assets/css/a26.css          Andromeda viewer
assets/js/site.js           shared header/nav/footer (edit NAV and LINKS here)
assets/js/slideshow.js      homepage background crossfade
assets/js/gallery.js        gallery, galaxy collection, zoomable figures
assets/js/lightbox.js       full-screen image viewer
assets/js/explain.js        before/after slider
assets/js/a26.js            Andromeda viewer
assets/js/bookshelf.js      about-page bookshelf
assets/js/research.js       research demos (polarization leakage, grating), scroll steps
assets/js/strip.js          shared sideways strip (eased buttons, drag with coasting)
assets/js/tour.js           astrophotography H-alpha tour (strip + galactic-plane marker)
assets/js/story.js          pinned scroll stories (about; equipment data-to-image)
assets/js/motion.js         site-wide motion: page fades, scroll reveal, image fade-in, eased anchors, FLIP
assets/js/rail.js           sticky section rail for [data-rail] contents (science ledger, equipment chips)
assets/js/publications.js   author dots
assets/js/projects.js       projects workbench
assets/js/cv.js             CV swimlane timeline
assets/js/tonight.js        Sun/Moon/darkness for Charlottesville (no network)
assets/img/                 optimized images only (generated)
data/                       JSON content read by the pages
tools/                      image scripts + manifests
```

## Preview locally

```sh
python -m http.server 8000
# open http://localhost:8000
```

Pages use root-relative paths, so open them through the server, not from the file system.

## Images

Originals live outside the repo and are only ever read, never modified.

Each set of images has a manifest in `tools/manifests/` that lists sources, crops and captions:

| Manifest | Used by | Output |
|---|---|---|
| `slides.json` | homepage background | `assets/img/slides/`, `data/slides.json` |
| `astro.json` | astrophotography gallery (order = order shown) | `assets/img/astro/`, `data/astro.json` |
| `galaxies.json` | galaxy collection | `assets/img/galaxies/`, `data/galaxies.json` |
| `figures.json` | figures on the science and equipment pages | `assets/img/astro/fig/`, `data/figures.json` |
| `banners.json` | page banners (middle strip of a photo) | `assets/img/banners/` |
| `pages.json` | photos and figures on about, research, projects, the H-alpha tour and the data-to-image stages | `assets/img/pages/`, `data/pages.json` |

After editing a manifest:

```sh
python tools/optimize_images.py astro            # or slides, galaxies, figures, banners
python tools/optimize_images.py astro --prune    # also delete outputs no longer listed
python tools/optimize_images.py --all
```

This writes resized WebP files (and animated WebP for GIFs) and the matching data file.
Options per image (crop, max width, quality, variants, ...) are described at the top of
`tools/optimize_images.py`.

Link-preview images (`assets/img/social/`, 1200x630 JPEG) come from `python tools/social_images.py`.
Each page points to one in its `og:image` tag.

### Adding a photo to the gallery

Add an entry to `tools/manifests/astro.json` with `id`, `src`, `cat`
(nebulae, galaxies, clusters, moon, sun or sky), `title`, and optionally `catalog`, `year`,
`con`, `dist`, `text` (may contain links) and `variants` for other versions. Then run
`python tools/optimize_images.py astro`. A gallery image can be linked directly as
`/astrophotography/#<id>`.

## CV PDF

`assets/files/cv.pdf` is printed from `/cv/` itself (print stylesheet in `assets/css/cv.css`).
With a local server on port 8765, run `python tools/make_cv_pdf.py` (needs Playwright).
Edit `cv/index.html`, not the PDF.

## New pages

Copy the `<head>` of an existing page and update the title, description, `canonical`, `og:*` tags, and
add the page to `sitemap.xml` and to `NAV` in `assets/js/site.js` if it belongs in the menu.
