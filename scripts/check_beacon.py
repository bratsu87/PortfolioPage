"""Test the official Cloudflare script with synthetic browser traffic only."""
import hashlib
import json
import os
from pathlib import Path
import re
import urllib.request

SITE = "https://brandontsueda.com"
VENDOR = "https://static.cloudflareinsights.com/beacon.min.js"
ASSET = "https://www.bratsusecureops.com/lab/api/portfolio-beacon.js"
ROOT = Path(__file__).resolve().parents[1]
PIN = re.compile(r"[0-9a-f]{96}")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("Unexpected redirect")


def download():
    req = urllib.request.Request(VENDOR, headers={
        "User-Agent": "PortfolioMetrics/1.0 (+https://brandontsueda.com/)",
        "Accept": "application/javascript,*/*", "Cache-Control": "no-cache"})
    with urllib.request.build_opener(NoRedirect).open(req, timeout=20) as res:
        if res.status != 200 or res.headers.get_content_type() not in ("text/javascript", "application/javascript"):
            raise ValueError("Expected vendor JavaScript")
        body = res.read(262145)
    if not 8192 <= len(body) <= 262144 or not all(
            marker in body for marker in (b"data-cf-beacon", b"/cdn-cgi/rum", b"__cfBeacon")):
        raise ValueError("Unexpected script size or format")
    body.decode("utf-8")
    return body


def digest(body):
    return hashlib.sha384(body).hexdigest()


def smoke(browser, body, mode):
    # Each test gets a fresh browser context, no real page, cookies or telemetry.
    ctx = browser.new_context(service_workers="block")
    page = ctx.new_page()
    sent, unexpected, loaded = [], [], []
    version = digest(body)
    previous = digest(b"broken")
    versions = [previous, version] if mode == "failover" else [version]
    if mode == "privacy":
        page.add_init_script("Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})")
    page.on("pageerror", lambda e: unexpected.append("JS error"))

    def respond(route):
        r = route.request
        url = r.url.split("?")[0]
        if url == SITE + "/":
            return route.fulfill(content_type="text/html", body='<title>Test</title><script defer src="/portfolio-metrics.js"></script>')
        if url == SITE + "/portfolio-metrics.js":
            return route.fulfill(path=ROOT / "portfolio-metrics.js", content_type="text/javascript")
        if url == SITE + "/beacon-releases.json":
            return route.fulfill(json={"approved": versions, "blocked": []})
        if url == VENDOR:
            if mode == "privacy":
                unexpected.append("opt-out ignored")
            return route.abort()
        if url == ASSET:
            loaded.append(r.url)
            return route.fulfill(content_type="text/javascript",
                headers={"Access-Control-Allow-Origin": SITE},
                body=b"window.badIntegrity=true" if r.url.endswith(previous) else body)
        if url == SITE + "/cdn-cgi/rum" and r.method == "POST":
            sent.append(json.loads(r.post_data_buffer))
            return route.fulfill(status=204)
        unexpected.append("unexpected request")
        route.abort()

    ctx.route("**/*", respond)
    try:
        page.goto(SITE + "/", timeout=12000)
        for _ in range(40 if mode != "privacy" else 8):
            page.wait_for_timeout(100)
            if sent:
                break
        if unexpected or page.evaluate("!!window.badIntegrity"):
            raise ValueError("Unsafe browser behavior in " + mode)
        if mode == "privacy":
            if sent or loaded:
                raise ValueError("Opt-out failed")
        elif not sent or not sent[0].get("siteToken") or len(loaded) != len(versions):
            raise ValueError("Beacon or fallback test failed: " + mode)
    finally:
        ctx.close()


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    data = download()
    with sync_playwright() as pw:
        with pw.chromium.launch(channel=os.getenv("CHECK_BROWSER", "chrome")) as browser:
            for mode in ("candidate", "failover", "privacy"):
                smoke(browser, data, mode)
                print(mode, "passed")
    print("Verified SHA-384", digest(data))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print("digest=" + digest(data), file=output)
