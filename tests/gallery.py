"""Offline browser test for the public gallery and the two submission formats."""
import json
import base64
import gzip
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FEED = "https://caihangnnn.github.io/Tendou-Kei-Wiki/data/"


def run(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 850})
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    rows = []
    payload = {}

    def feed(route):
        data = rows if route.request.url.endswith("kei-designs.json") else payload
        route.fulfill(json=data, headers={"Access-Control-Allow-Origin": "*"})

    page.route(FEED+"**", feed)
    page.goto((ROOT/"index.html").as_uri())
    page.locator('[data-do="export-menu"]').click()
    with page.expect_download() as menu:
        page.locator('#float [data-do="gallery-export"]').click()
    assert menu.value.suggested_filename.endswith(".json")
    exported = json.loads(menu.value.path().read_bytes())
    if width >= 1080:
        page.locator('[data-do="overview"]').first.click()
        with page.expect_download() as detail:
            page.locator('#details [data-do="gallery-export"]').click()
        assert detail.value.suggested_filename.endswith(".json")
        assert json.loads(detail.value.path().read_bytes()) == exported
    page.goto((ROOT/"index.html").as_uri()+"#gallery")
    page.reload()
    page.get_by_text("暂时还没有公开投稿").wait_for()
    original = page.evaluate("JSON.stringify(project)")
    click = lambda name: page.locator(f'[data-do="{name}"]').first.click()
    click("gallery-submit")
    with page.expect_download() as dl:
        click("gallery-export")
    payload.update(json.loads(dl.value.path().read_bytes()))
    assert payload == exported
    assert len(payload["project"]["boards"]) == 1
    click("gallery-code")
    page.wait_for_selector("[data-code]")
    codes = page.locator("[data-code]").evaluate_all("els=>els.map(e=>e.dataset.code)")
    encoded = "".join(s.split()[-1] for s in codes)
    assert json.loads(gzip.decompress(base64.urlsafe_b64decode(encoded))) == payload
    click("close-dialog")
    click("gallery-review")
    page.locator("#reviewInput").fill("\n".join(codes))
    with page.expect_download() as dl:
        click("gallery-decode")
    assert json.loads(dl.value.path().read_bytes()) == payload
    click("close-dialog")
    rows.append(dict(id=1, date="2026-12-30", title="蜘蛛养殖场", summary="<b>测试</b>", status="已计划", reply="下一版", nodes=6, ideas=3, boards=1))
    click("gallery-refresh")
    page.get_by_text("<b>测试</b>").wait_for()
    assert page.evaluate("document.querySelector('.page').scrollWidth<=document.querySelector('.page').clientWidth")
    page.locator("#galleryStatus").select_option(label="已采纳")
    page.get_by_text("没有匹配的投稿").wait_for()
    page.locator("#galleryStatus").select_option(label="已计划")
    page.locator("#gallerySearch").fill("下一版")
    click("gallery-preview")
    page.get_by_text("只读预览", exact=False).wait_for()
    assert page.locator(".design-map g").count() == len(payload["project"]["boards"][0]["nodes"])
    page.locator('#modal [data-do="gallery-import"]').click()
    page.get_by_text("备份并载入", exact=True).wait_for()
    page.keyboard.press("Escape")
    assert page.evaluate("JSON.stringify(project)") == original
    with page.expect_download() as dl:
        click("gallery-download")
    assert json.loads(dl.value.path().read_bytes()) == payload
    page.unroute(FEED+"**")
    page.route(FEED+"**", lambda route: route.abort())
    click("gallery-refresh")
    page.get_by_text("暂时无法读取投稿").wait_for()
    assert not errors, errors
    page.close()
    print(width, "OK, code parts", len(codes))
    return codes


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1440, 390):
            run(browser, width)
        browser.close()
