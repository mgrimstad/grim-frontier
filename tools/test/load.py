# Grim Frontier test suite: load.py (see tools/test/README.md)
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); page = await (await b.new_context(has_touch=True)).new_page(); errs=[]
        page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.type+': '+m.text))
        await page.goto('http://localhost:8765/?t=82'); await page.wait_for_timeout(2500)
        print(errs, await page.evaluate("() => document.querySelectorAll('#modal-btns .btn').length"))
        await b.close()
asyncio.run(main())
