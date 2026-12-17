"""Smoke test: opens the built game in headless Chrome, clicks through every screen,
and fails if any JS error, console error, or on-screen error box appears.
Usage: python3 scripts/smoke.py play/GrandLine.html [screenshot_dir]
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

path = pathlib.Path(sys.argv[1]).resolve()
shots = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path("/tmp/grandline-shots")
shots.mkdir(parents=True, exist_ok=True)
errors: list[str] = []


def check(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1400, "height": 900})
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("dialog", lambda d: d.accept())

    page.goto(path.as_uri())
    page.wait_for_selector(".title", timeout=15000)
    page.click("#new")
    page.wait_for_selector(".village-name", timeout=15000)
    first_name = page.inner_text(".village-name")
    # Include a school: the village must become level 2+ and show the school as "in".
    page.click('[data-feature="school"][data-choice="include"]')
    page.wait_for_selector('[data-feature="school"][data-choice="include"].active')
    check("level" in page.inner_text(".preview"), "preview missing level")
    page.screenshot(path=str(shots / "1-creation.png"), full_page=True)
    name = page.inner_text(".village-name")
    page.click("#begin")
    page.wait_for_selector("#topbar", timeout=15000)
    check(name in page.inner_text("#topbar"), "top bar doesn't show the village name")
    check("school" in page.inner_text("#tab-content").lower(), "school missing from the village map")
    page.screenshot(path=str(shots / "2-village.png"), full_page=True)

    # Time runs at the fastest speed, then pauses.
    clock_before = page.inner_text(".clock")
    page.click('[data-speed="3"]')
    page.wait_for_timeout(2500)
    page.click('[data-speed="0"]')
    check(page.inner_text(".clock") != clock_before, "clock didn't move at fast speed")

    for tab, expect, shot in [("ledger", "People and their needs", "3-ledger"), ("market", "Prices", "4-market"), ("news", "News and gossip", "5-news")]:
        page.click(f'[data-tab="{tab}"]')
        check(expect.lower() in page.inner_text("#tab-content").lower(), f"{tab} tab missing {expect!r}")
        page.screenshot(path=str(shots / f"{shot}.png"), full_page=True)

    page.click("#debug")
    page.click("#dbg-120")
    page.wait_for_timeout(300)
    check("healthy" in page.inner_text("#debug-state"), "state not healthy after a year: " + page.inner_text("#debug-state"))
    page.click("#dbg-trader")
    page.click("#plus-day")
    page.click('[data-tab="market"]')
    check("trader in port" in page.inner_text("#tab-content").lower(), "debug trader did not arrive")
    page.screenshot(path=str(shots / "6-market-trader.png"), full_page=True)

    # The save must survive a reload.
    date_before = page.inner_text("#topbar")
    page.reload()
    page.wait_for_selector("#topbar", timeout=15000)
    check(name in page.inner_text("#topbar"), "save did not persist across reload")
    check(page.inner_text("#topbar").split("\n")[0] == date_before.split("\n")[0], "village changed after reload")

    if page.locator(".error-box").count():
        errors.append("error box shown: " + page.inner_text(".error-box"))
    browser.close()
    print(f"(first preview village was {first_name}; played {name})")

if errors:
    print("SMOKE FAILED:\n" + "\n".join(errors))
    sys.exit(1)
print("Smoke test passed.")
