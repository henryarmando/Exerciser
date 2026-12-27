"""Checks a release on a running emulator, as the last step before it is published.

Usage: check_on_emulator.py NEW.apk [PREVIOUS.apk]

Installs the previous release if there is one, saves something in it, installs the
new release over it and checks that what was saved is still there. Then opens every
tab in light and dark mode, and leaves pictures of them in screenshots/.
"""

import json
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

APP = "com.henryarmando.exerciser"
WELCOME_BUTTON = "Got it"  # Dismisses the welcome, which is then never shown again
TABS = ["Calendar", "Exercises", "Today", "Goals", "Reports"]


def adb(*args, check=True):
    result = subprocess.run(["adb", *args], capture_output=True, check=False)
    if check and result.returncode != 0:
        sys.exit(f"adb {' '.join(args)} failed: {result.stdout.decode()}{result.stderr.decode()}")
    return result.stdout


def nodes():
    """Everything on screen."""
    adb("shell", "uiautomator", "dump", "/sdcard/screen.xml", check=False)
    dump = adb("exec-out", "cat", "/sdcard/screen.xml", check=False)
    try:
        return list(ET.fromstring(dump).iter("node"))
    except ET.ParseError:
        return []


def bounds(node):
    return tuple(map(int, re.findall(r"\d+", node.get("bounds"))))


def centre(node):
    left, top, right, bottom = bounds(node)
    return (left + right) // 2, (top + bottom) // 2


def find(text):
    """The centre of the first thing on screen that shows or is labelled with the text."""
    for node in nodes():
        if text in node.get("text", "") or text in node.get("content-desc", ""):
            return centre(node)
    return None


def find_tab(name, on_screen):
    """The tab bar's button. The lowest match, because a screen can use the same word higher up."""
    matches = [node for node in on_screen if node.get("content-desc") == name]
    return max(matches, key=lambda node: bounds(node)[1], default=None)


def is_open(tab):
    """
    Whether the tab is the selected one, with a screen that says something above the tab bar.
    It doesn't look for particular words, which change as the app grows.
    """
    on_screen = nodes()
    button = find_tab(tab, on_screen)
    if button is None or button.get("selected") != "true":
        return False
    return any(node.get("text") and bounds(node)[3] <= bounds(button)[1] for node in on_screen)


def wait_until(look, what, seconds=60):
    deadline = time.time() + seconds
    while time.time() < deadline:
        if seen := look():
            return seen
        close_system_dialog()
        time.sleep(1)
    explain_failure()
    sys.exit(f"Never saw: {what}")


def wait_for(text):
    return wait_until(lambda: find(text), text)


def close_system_dialog():
    """A busy emulator can report, over the app, that its own home screen isn't responding."""
    if find("isn't responding") and not find("Exerciser isn't responding"):
        if place := find("Close app"):
            print("Closed a dialog about another app that isn't responding")
            adb("shell", "input", "tap", *map(str, place))


def explain_failure():
    screenshot("failure")
    print("On screen:", adb("exec-out", "cat", "/sdcard/screen.xml", check=False).decode(errors="replace"))
    print(adb("shell", "dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'", check=False).decode())
    print("App process:", adb("shell", "pidof", APP, check=False).decode())
    print(adb("logcat", "-d", "-s", "ReactNativeJS", "ReactNative", "AndroidRuntime", "ActivityManager", "DEBUG").decode(errors="replace"))


def tap(text):
    adb("shell", "input", "tap", *map(str, wait_for(text)))


def open_tab(name):
    wait_until(lambda: find_tab(name, nodes()) is not None, f"the {name} tab")
    adb("shell", "input", "tap", *map(str, centre(find_tab(name, nodes()))))
    wait_until(lambda: is_open(name), f"the {name} screen")


def screenshot(name):
    Path("screenshots").mkdir(exist_ok=True)
    Path(f"screenshots/{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def reopen():
    adb("shell", "am", "force-stop", APP)
    adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")
    wait_until(lambda: is_open("Today"), "the Today screen")


def check_welcome_is_gone(when):
    if find(WELCOME_BUTTON):
        screenshot("failure")
        sys.exit(f"The dismissed welcome came back after {when}")
    print(f"Saved value kept after {when}")


def main(new, previous=None):
    if previous and Path(previous).exists():
        adb("install", previous)
        reopen()
        tap(WELCOME_BUTTON)
        time.sleep(1)
        adb("install", "-r", new)
        reopen()
        check_welcome_is_gone("installing the new release over the previous one")
    else:
        print("No previous release, so there is no update to check")
        adb("install", new)
        reopen()
        screenshot("first-open")
        tap(WELCOME_BUTTON)
        time.sleep(1)

    reopen()
    check_welcome_is_gone("closing and reopening")

    for mode, night in ("light", "no"), ("dark", "yes"):
        adb("shell", "cmd", "uimode", "night", night)
        for tab in TABS:
            open_tab(tab)
            time.sleep(0.5)
            screenshot(f"{mode}-{tab.lower()}")
        print(f"All tabs open in {mode} mode")

    version = json.loads(Path("package.json").read_text())["version"]
    open_tab("Today")
    tap("Settings")
    wait_for(f"Version {version}")
    print(f"Version {version} is installed")


main(*sys.argv[1:])
