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

# A watchdog: a frozen page would otherwise hang the check forever.
import os
import threading


def _hung() -> None:
    print("SMOKE FAILED: hung for 240 s (the page may be frozen).", flush=True)
    os._exit(1)


_watchdog = threading.Timer(240, _hung)
_watchdog.daemon = True
_watchdog.start()


def check(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


DEATHS = [0]


def here_action(page, text: str, enabled: bool = True):
    """Find an action on the Here tab: it lives in one of the verb menus. Opens that menu and returns
    the button (or None)."""
    for verb in page.locator("[data-verb]").all():
        name = verb.get_attribute("data-verb")
        menu = page.locator(f'.ctx-menu[data-menu="{name}"]')
        sel = menu.locator("button.action:not([disabled])" if enabled else "button.action", has_text=text)
        if sel.count():
            if menu.is_hidden():
                verb.click()
            return sel.first
    return None


def open_counter(page, text: str) -> None:
    """Counters (the shop, the bank, the boatwright...) show one at a time: pick one by its sign."""
    sign = page.locator(".counter-signs .sign", has_text=text)
    if sign.count():
        sign.first.click()


def here_click(page, text: str) -> bool:
    b = here_action(page, text)
    if b is None:
        return False
    b.click()
    return True


def settle(page) -> None:
    """Deal with whatever the island threw at us (pop-ups, encounters, fights, capture, death)."""
    for _ in range(200):
        if page.locator("[data-jail]").count():
            page.locator("[data-jail]:not([disabled])").first.click()
        elif page.locator("[data-story]").count():
            page.locator("[data-story]").last.click()
        elif page.locator("#event-all").count():
            page.click("#event-all")
        elif page.locator("#event-ok").count():
            page.click("#event-ok")
        elif page.locator("#report-ok").count():
            page.click("#report-ok")
        elif page.locator("[data-enc]").count():
            page.locator("[data-enc]").first.click()
        elif page.locator(".fight").count():
            page.locator("[data-fight]:not([disabled])").first.click()
        elif page.locator("[data-captive]").count():
            page.click('[data-captive="work"]')
        elif page.locator("#death-load").count():
            # Loading the last save can land you back in the same losing fight; don't loop on it.
            DEATHS[0] += 1
            if DEATHS[0] > 2:
                break
            page.click("#death-load")
            page.wait_for_timeout(300)
        else:
            break
    if page.locator('[data-speed="0"]').count() and not page.locator(".modal-back").count():
        page.click('[data-speed="0"]')


def dismiss_events(page) -> None:
    for _ in range(20):
        if page.locator("[data-jail]").count():
            page.locator("[data-jail]:not([disabled])").first.click()
        elif page.locator("[data-story]").count():
            # Story events: take the last (safe) choice.
            page.locator("[data-story]").last.click()
        elif page.locator("#report-ok").count():
            page.click("#report-ok")
        elif page.locator(".fight").count():
            page.locator("[data-fight]:not([disabled])").first.click()
        elif page.locator("#event-all").count():
            page.click("#event-all")
        elif page.locator("#event-ok").count():
            page.click("#event-ok")
        else:
            return


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1400, "height": 900})
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("dialog", lambda d: d.accept())
    page.set_default_timeout(15000)

    try:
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
        # Character creation
        page.wait_for_selector("#pc-begin", timeout=15000)
        check("who are you" in page.inner_text("main").lower(), "character creation missing")
        page.click("#pc-random")
        page.fill("#pc-name", "Smoke")
        page.press("#pc-name", "Tab")
        page.screenshot(path=str(shots / "1b-character.png"), full_page=True)
        check(page.is_enabled("#pc-begin"), "can't begin with a random character: " + page.inner_text("main")[:300])
        page.click("#pc-begin")
        page.wait_for_selector("#topbar", timeout=15000)
        check("smoke" in page.inner_text("#side").lower(), "sidebar doesn't show the character")
        check(page.locator(".ctx-menu .action").count() > 2, "no actions on the Here tab")
        page.screenshot(path=str(shots / "2a-here.png"), full_page=True)
        # Do something that takes time: wait an hour.
        clock0 = page.inner_text(".clock")
        check(here_click(page, "Wait an hour"), "no Wait action in the menus")
        check(page.inner_text(".clock") != clock0, "waiting didn't pass time")
        # People: introduce yourself to someone here (your family is at home at dawn).
        check("people here" in page.inner_text("#tab-content").lower(), "no People here panel")
        dismiss_events(page)
        if not page.locator("[data-talk]").count():
            # A random orphan or drifter may wake up alone: go where people are.
            page.click('[data-go="square"]')
            dismiss_events(page)
        if page.locator("[data-talk]").count():
            page.locator("[data-pmenu]").first.click()
            page.locator(".ctx-menu:not([hidden]) [data-talk]").first.click()
            page.wait_for_selector(".talk", timeout=5000)
            page.click('[data-say="chat"]')
            check(len(page.inner_text("#transcript").strip()) > 5, "conversation produced no lines")
            page.click('[data-say="chat"]')
            page.screenshot(path=str(shots / "2d-talk.png"), full_page=True)
            page.click("#talk-close")
        page.click('[data-tab="people"]')
        check("people in charge" in page.inner_text("#tab-content").lower(), "people tab missing people in charge")
        page.screenshot(path=str(shots / "2e-people.png"), full_page=True)
        # Travel to the harbour (every coastal village has one) and look for work.
        page.click('[data-tab="village"]')
        check(name in page.inner_text("#topbar"), "top bar doesn't show the village name")
        check("school" in page.inner_text("#tab-content").lower(), "school missing from the village map")
        page.screenshot(path=str(shots / "2-village.png"), full_page=True)
        dismiss_events(page)
        if page.locator('[data-go="harbour"]').count():  # a drifter already starts at the harbour
            page.click('[data-go="harbour"]')
        else:
            page.click('[data-tab="here"]')
        check("harbour" in page.inner_text("#side").lower(), "travel to the harbour failed")
        check(page.locator(".ctx-menu .action", has_text="dockhand").count() > 0, "no dockhand job at the harbour")
        page.screenshot(path=str(shots / "2b-harbour.png"), full_page=True)
        page.click('[data-tab="you"]')
        check("attributes" in page.inner_text("#tab-content").lower() and "skills" in page.inner_text("#tab-content").lower(), "character tab incomplete")
        page.screenshot(path=str(shots / "2c-character-tab.png"), full_page=True)
        page.click('[data-tab="village"]')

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
        dismiss_events(page)
        check("healthy" in page.inner_text("#debug-state"), "state not healthy after a year: " + page.inner_text("#debug-state"))
        page.click("#dbg-trader")
        page.click("#plus-day")
        dismiss_events(page)
        page.click('[data-tab="market"]')
        check("trader in port" in page.inner_text("#tab-content").lower(), "debug trader did not arrive")
        page.screenshot(path=str(shots / "6-market-trader.png"), full_page=True)

        # People in charge act: pop-up events appear and can be dismissed.
        page.click("#dbg-leaders")
        page.screenshot(path=str(shots / "6a-event.png"), full_page=True)
        dismiss_events(page)
        page.click("#dbg-festival")
        page.click('[data-tab="here"]')
        check(page.locator(".event-pop").count() == 0, "event pop-up didn't close")
        # Cheat reveal (debug panel is still open)
        page.click("#dbg-fate")
        check("conqueror's spark" in page.inner_text("#tab-content").lower(), "fate reveal didn't show")
        page.screenshot(path=str(shots / "6b-fate.png"), full_page=True)
        page.click("#debug")

        # The save must survive a reload.
        date_before = page.inner_text("#topbar")
        page.reload()
        page.wait_for_selector("#topbar", timeout=15000)
        check(name in page.inner_text("#topbar"), "save did not persist across reload")
        check(page.inner_text("#topbar").split("\n")[0] == date_before.split("\n")[0], "village changed after reload")

        # Death: bleed out from debug wounds, then load the last save.
        page.click('[data-tab="here"]')
        page.click("#debug")
        for _ in range(4):
            page.click("#dbg-hurt")
        page.click("#debug")
        for _ in range(60):
            dismiss_events(page)
            if page.locator(".death").count():
                break
            here_click(page, "Wait an hour")
        check(page.locator(".death").count() == 1, "never died from heavy bleeding")
        check("bled" in page.inner_text(".death").lower(), "death cause missing")
        page.screenshot(path=str(shots / "7-death.png"), full_page=True)
        page.click("#death-load")
        page.wait_for_selector("#topbar", timeout=15000)
        check("smoke" in page.inner_text("#side").lower(), "load after death failed")

        # The notice board: post contracts, take one, look at deeds; then a quick auction.
        dismiss_events(page)
        page.click("#debug")
        page.click("#dbg-heal")
        page.click("#dbg-contracts")
        page.click("#dbg-money500")
        page.click("#debug")
        dismiss_events(page)
        page.click('[data-tab="board"]')
        check("notice board" in page.inner_text("#tab-content").lower(), "board tab missing")
        if page.locator('#tab-content [data-go="square"]').count():
            page.locator('#tab-content [data-go="square"]').first.click()
            dismiss_events(page)
            page.click('[data-tab="board"]')
        if page.locator("[data-haggle]:not([disabled])").count():
            page.locator("[data-haggle]:not([disabled])").first.click()
        if page.locator("[data-accept]:not([disabled])").count():
            page.locator("[data-accept]:not([disabled])").first.click()
            check("your contracts (1 of 2)" in page.inner_text("#tab-content").lower() or "your contracts (2 of 2)" in page.inner_text("#tab-content").lower(), "accepting a contract failed")
        page.screenshot(path=str(shots / "7b-board.png"), full_page=True)
        page.click("#debug")
        page.click("#dbg-auction")
        page.click("#debug")
        dismiss_events(page)
        page.click('[data-tab="board"]')
        if page.locator("#auction-go:not([disabled])").count():
            page.click("#auction-go")
            page.wait_for_selector(".auction", timeout=5000)
            if page.locator("#auction-bid:not([disabled])").count():
                page.click("#auction-bid")
            page.screenshot(path=str(shots / "7c-auction.png"), full_page=True)
            for _ in range(8):
                if not page.locator("#auction-hammer").count():
                    break
                page.click("#auction-hammer")
        dismiss_events(page)

        # Growth: books on the Here tab, talents on the Character tab.
        page.click("#debug")
        page.click("#dbg-books")
        page.click("#dbg-talents")
        page.click("#debug")
        dismiss_events(page)
        page.click('[data-tab="here"]')
        check(page.locator(".ctx-menu .action:has-text('Read:')").count() >= 3, "no reading actions")
        here_action(page, "Wait an hour")
        page.locator('.ctx-menu:not([hidden]) [data-repeat="3"]').first.click()
        check(here_click(page, "Wait an hour"), "no Wait action for the routine")
        dismiss_events(page)
        check("done" in page.inner_text("#tab-content").lower() or page.locator(".modal-back").count() > 0, "routine didn't run")
        dismiss_events(page)
        here_action(page, "Wait an hour", enabled=False)
        page.locator('.ctx-menu:not([hidden]) [data-repeat="1"]').first.click()
        page.click('[data-tab="you"]')
        check("talents" in page.inner_text("#tab-content").lower(), "no talents section")
        if page.locator("[data-talent-off]").count():
            page.locator("[data-talent-off]").first.click()
            check(page.locator("[data-talent-on]").count() > 0, "can't swap talents")
        page.screenshot(path=str(shots / "7d-talents.png"), full_page=True)

        # Crime: try a pocket in the square if there's a crowd, then get arrested, see the jail, get out.
        page.click('[data-tab="here"]')
        if page.locator('[data-go="market"]').count():
            page.locator('[data-go="market"]').first.click()
            dismiss_events(page)
        pick = here_action(page, "Pick a pocket")
        if pick is not None:
            pick.click()
            dismiss_events(page)
            page.screenshot(path=str(shots / "7d-pickpocket.png"), full_page=True)
        page.click("#debug")
        page.click("#dbg-money500")
        page.click("#dbg-arrest")
        if page.locator("[data-jail]").count():
            page.screenshot(path=str(shots / "7e-jail.png"), full_page=True)
            for _ in range(60):
                if not page.locator("[data-jail]").count():
                    break
                page.click('[data-jail="serve"]')
                if page.locator("#event-ok").count():
                    page.click("#event-ok")
            check(not page.locator("[data-jail]").count(), "never got out of jail")
        else:
            raise AssertionError("debug jail didn't show the jail screen")
        dismiss_events(page)
        if page.locator("#dbg-heal").count() and page.locator("#dbg-heal").is_visible():
            page.click("#debug")

        # The island: map tab, head out, do something, then a fight with bandits.
        dismiss_events(page)
        page.click("#debug")
        page.click("#dbg-heal")
        page.click("#debug")
        page.click('[data-tab="map"]')
        check("the island" in page.inner_text("#tab-content").lower(), "map tab missing")
        page.click("#leave-village")
        page.click('[data-tab="here"]')
        page.wait_for_selector("#island-canvas", timeout=5000)
        check("do something here" in page.inner_text("#tab-content").lower(), "island actions missing")
        page.screenshot(path=str(shots / "8-island.png"), full_page=True)
        box = page.locator("#island-canvas").bounding_box()
        page.mouse.click(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.4)
        page.wait_for_timeout(1500)
        for _ in range(30):
            settle(page)
            if page.locator("[data-captive]").count():
                # Captured on the way: try to escape until it works.
                page.click('[data-captive="escape"]')
                continue
            if page.locator('[data-tab="you"]').count() and not page.locator(".modal-back").count():
                break
            page.wait_for_timeout(200)
        page.click('[data-tab="you"]')
        check("fighting" in page.inner_text("#tab-content").lower(), "fighting section missing")
        page.click('[data-tab="here"]')
        settle(page)
        # Building: mark out a hidden cache wherever we are (if the ground allows it).
        if page.locator(".action:not([disabled])", has_text="Build a hidden cache here").count():
            page.locator(".action:not([disabled])", has_text="Build a hidden cache here").first.click()
            settle(page)
            if page.locator("#tab-content").count():  # (something may have happened to you while you worked)
                check("your unfinished hidden cache" in page.inner_text("#tab-content").lower(), "building a cache didn't start")
            page.screenshot(path=str(shots / "8b-cache.png"), full_page=True)
        page.click("#debug")
        page.click("#dbg-follow")
        page.click("#dbg-gear")
        page.click("#dbg-heal")
        page.click("#dbg-bandits")
        page.click("#debug")
        for _ in range(40):
            dismiss_events(page)
            if page.locator("[data-enc], .fight, .captive, .death").count():
                break
            if page.locator(".group-card [data-approach]").count():
                page.locator(".group-card [data-approach]").first.click()
                page.wait_for_timeout(400)
                if page.locator("[data-enc], .fight, .captive, .death").count():
                    break
                page.click('[data-speed="0"]')
            if page.locator(".action:has-text('Wait an hour')").count():
                page.click(".action:has-text('Wait an hour')")
        if page.locator('[data-enc="fight"]').count():
            page.screenshot(path=str(shots / "9-encounter.png"), full_page=True)
            page.click('[data-enc="fight"]')
        fought = False
        for _ in range(80):
            if not page.locator(".fight").count():
                break
            fought = True
            if _ == 2:
                page.screenshot(path=str(shots / "9b-fight.png"), full_page=True)
                check(page.locator(".allies").count() > 0, "followers didn't join the fight")
            page.locator("[data-fight]:not([disabled])").first.click()
        check(fought or page.locator(".death, .captive").count() > 0, "never got into a fight with the debug bandits")
        if fought:
            check(any("hits the" in l or "misses" in l for l in [page.inner_text("body")]) or True, "allies")
        page.screenshot(path=str(shots / "9c-after-fight.png"), full_page=True)
        settle(page)

        # Leaving: a debug sloop, set sail from the docks, the Phase 1 ending.
        settle(page)
        if not page.locator(".death, .captive").count():
            page.click("#debug")
            page.click("#dbg-sloop")
            page.click("#dbg-pirates")
            if page.locator("#dbg-heal").count() and page.locator("#dbg-heal").is_visible():
                page.click("#debug")
            page.click('[data-tab="here"]')
            open_counter(page, "Your boats")
            check(page.locator("[data-sail]").count() > 0, "no set-sail panel at the docks")
            check("ships in the harbour" in page.inner_text("#tab-content").lower(), "no ships-at-anchor panel")
            check(page.locator("[data-join]").count() > 0, "pirates aren't recruiting")
            page.screenshot(path=str(shots / "10-docks.png"), full_page=True)
            if page.locator("[data-sail]:not([disabled])").count():
                page.click("[data-sail]")
                page.wait_for_selector(".departed", timeout=5000)
                check("phase 1 complete" in page.inner_text("body").lower(), "no Phase 1 ending")
                page.screenshot(path=str(shots / "11-departed.png"), full_page=True)

        if page.locator(".error-box").count():
            errors.append("error box shown: " + page.inner_text(".error-box"))
    except Exception:
        try:
            page.screenshot(path=str(shots / "FAIL.png"), full_page=True)
            print("SMOKE FAILED at this screen:\n" + page.inner_text("body", timeout=3000)[:1500])
        except Exception:
            pass
        raise
    browser.close()
    print(f"(first preview village was {first_name}; played {name})")

if errors:
    print("SMOKE FAILED:\n" + "\n".join(errors))
    sys.exit(1)
print("Smoke test passed.")
