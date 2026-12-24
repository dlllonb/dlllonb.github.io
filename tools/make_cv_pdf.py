"""Print the CV page (/cv/) to assets/files/cv.pdf with headless Chromium, so the PDF always matches the page.
Needs a local server on port 8765 (python -m http.server 8765, from the repo root) and Playwright.
    python tools/make_cv_pdf.py"""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

OUT = Path(__file__).resolve().parent.parent / "assets" / "files" / "cv.pdf"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("http://localhost:8765/cv/", wait_until="networkidle")
        # links in the PDF should point at the live site, not the local server
        await pg.evaluate("""() => document.querySelectorAll('a[href]').forEach(a => {
            const u = new URL(a.href);
            if (u.hostname === 'localhost') a.href = 'https://dlllonb.github.io' + u.pathname + u.search + u.hash;
        })""")
        await pg.emulate_media(media="print")
        await pg.pdf(path=str(OUT), format="Letter", print_background=False, prefer_css_page_size=True)
        await b.close()
    print("wrote", OUT, OUT.stat().st_size // 1024, "KB")

asyncio.run(main())
