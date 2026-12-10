# dlllonb.github.io

Personal website of Dillon Bass, served by GitHub Pages at <https://dlllonb.github.io>.

Plain HTML, CSS, and JavaScript with no framework or build step.

## Layout

```
index.html              home (rotating astrophoto background)
<page>/index.html       about, research, publications, astrophotography, projects, interests, cv, contact
404.html
assets/css/site.css     all styles; design tokens at the top
assets/js/site.js       shared header/nav/footer (edit NAV and LINKS here)
assets/js/slideshow.js  homepage background crossfade
assets/img/             optimized images only (generated)
data/                   JSON content read by the pages
tools/                  image pipeline + manifests
```

## Preview locally

```sh
python -m http.server 8000
# open http://localhost:8000
```

## Images

Originals live outside the repo. To add or change homepage slides, edit
`tools/manifests/slides.json`, then run:

```sh
python tools/optimize_images.py slides
```

This writes resized WebP files to `assets/img/slides/` and updates `data/slides.json`.
Source images are only ever read, never modified.
