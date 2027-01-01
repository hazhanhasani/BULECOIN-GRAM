"""Offline browser tests. Only checked-in pages and synthetic API fixtures are served."""

import shutil
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1] / "site"
BASE = "https://bluecoin.test/BULECOIN-GRAM/"
MASTER = "EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ"
POOL = "EQAJTo3VcLriSaMj-HdTzeEX6NJoQCyzG59bdvMW0k9956WX"
POOL_DATA = {
    "address": POOL, "token0_address": "EQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM9c",
    "token1_address": MASTER, "is_locked": False, "deprecated": False,
    "reserve0": "5000000027", "reserve1": "6960185222757",
    "lp_total_supply_usd": "7.025146542",
    "tags": ["pool:liquidity:no", "pool:type:constant_product"],
}
TOKEN = {
    "metadata": {
        "symbol": "BLUEX", "decimals": "9",
        "address": "0:947208b54f4cd23af44820ce2e723f37188db1a93c6b2e1680970687f2d3b0f6",
    },
    "verification": "none", "mintable": False, "total_supply": "100000000000000000", "holders_count": 3,
}
FIXTURES = {
    "https://api.ston.fi/v1/pools/" + POOL: {"pool": POOL_DATA},
    "https://tonapi.io/v2/jettons/" + MASTER: TOKEN,
    "https://tonapi.io/v2/rates?tokens=" + MASTER + "&currencies=usd,ton":
        {"rates": {MASTER: {"prices": {"USD": 0}}}},
}
TYPES = {"index.html": "text/html", "styles.css": "text/css", "app.js": "text/javascript",
         "market.mjs": "text/javascript", "bluecoin-logo.png": "image/png"}


def test_site(browser):
    context = browser.new_context(permissions=["clipboard-write", "clipboard-read"])
    page = context.new_page()
    page.set_default_timeout(7000)
    errors, requests, offline = [], [], False

    def serve(route):
        url = route.request.url
        requests.append(url)
        if url.startswith(BASE):
            name = urlparse(url[len(BASE):]).path or "index.html"
            if name in TYPES:
                return route.fulfill(path=SITE / name, content_type=TYPES[name])
        if url in FIXTURES:
            cors = {"Access-Control-Allow-Origin": "*"}
            if offline:
                return route.fulfill(status=503, body="Unavailable", headers=cors)
            return route.fulfill(json=FIXTURES[url], headers=cors)
        errors.append("Unexpected request " + url)
        route.abort()

    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    page.clock.install()
    # Observe the actual page's request starts under the deterministic browser
    # clock; the route fixtures still prevent any live network request.
    page.add_init_script("""(() => {
      const original=window.fetch.bind(window);
      window.tonApiStarts=[];
      window.fetch=(url,options)=>{
        if(new URL(url,location.href).hostname==="tonapi.io")
          window.tonApiStarts.push(performance.now());
        return original(url,options);
      };
    })()""")
    page.goto(BASE)
    page.get_by_text("No quote", exact=True).wait_for()
    assert page.locator("#holders").inner_text() == "3"
    assert page.locator("#indexVerification").get_attribute("data-state") == "none"
    assert page.locator("#indexVerification").inner_text() == "none · no verification classification"
    starts = page.evaluate("window.tonApiStarts")
    assert len(starts) == 2 and starts[1] - starts[0] >= 4250, starts
    assert page.locator("#priceGram").inner_text().startswith("0.00071837")
    assert page.locator("#poolUsd").inner_text() == "$7.03"
    assert page.locator(".orbit img").evaluate("img => img.naturalWidth") == 1254
    page.locator("#copyContract").click()
    assert page.evaluate("navigator.clipboard.readText()") == MASTER
    address = page.locator("#addressInput")
    count = len(requests)
    address.fill(MASTER)
    assert page.locator("#match").get_attribute("data-state") == "match"
    address.fill(POOL)
    assert page.locator("#match").get_attribute("data-state") == "different"
    address.fill("")
    assert len(requests) == count, "Address lookup must stay local"

    for language, direction in [("en", "ltr"), ("fa", "rtl")]:
        if language == "fa":
            page.locator("#language").click()
            page.reload()
            page.get_by_text("بدون قیمت", exact=True).wait_for()
            assert page.locator("#indexVerification").inner_text() == "none · بدون طبقه‌بندی تأیید"
        assert page.locator("html").get_attribute("lang") == language
        assert page.locator("html").get_attribute("dir") == direction
        for width in [320, 360, 393, 540, 760, 768, 1024, 1440]:
            page.set_viewport_size({"width": width, "height": 810})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (language, width)
            assert page.locator("#contractAddress").inner_text() == MASTER
            assert page.locator("#copyContract").is_visible()
            assert page.locator("#language").is_visible()
            print(language, width, "layout passed")

    page.locator("#language").click()
    offline = True
    page.clock.fast_forward(61000)
    page.get_by_text("STON.fi unavailable", exact=True).wait_for()
    for field in ["holders", "poolUsd", "priceGram", "poolRatio", "bluexReserve", "gramReserve"]:
        assert page.locator("#" + field).inner_text() == "—"
    assert page.locator("#usdRate").inner_text() == "Unavailable"
    assert page.locator("#indexVerification").get_attribute("data-state") == "unavailable"
    offline = False
    page.clock.fast_forward(61000)
    page.get_by_text("No quote", exact=True).wait_for()
    assert page.locator("#holders").inner_text() == "3"
    assert page.locator("#indexVerification").get_attribute("data-state") == "none"
    starts = page.evaluate("window.tonApiStarts")
    assert len(starts) == 6 and all(b-a >= 4250 for a,b in zip(starts,starts[1:])), starts
    assert not errors, errors
    print("Clipboard, local comparison, language preference, outage and recovery passed")
    print("Actual browser TonAPI requests serialized and paced at >= 4250 ms")
    context.close()


if __name__ == "__main__":
    with sync_playwright() as runtime:
        chrome = runtime.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
        try:
            test_site(chrome)
        finally:
            chrome.close()
