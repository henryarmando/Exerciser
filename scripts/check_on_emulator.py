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
WELCOME = "Welcome."
TODAY = "Nothing planned today"
TABS = {
    "Calendar": "No workouts yet",
    "Exercises": "No exercises yet",
    "Today": TODAY,
    "Reports": "Nothing to report yet",
    "Settings": "Nothing to set up",
}


def adb(*args, check=True):
    result = subprocess.run(["adb", *args], capture_output=True, check=False)
    if check and result.returncode != 0:
        sys.exit(f"adb {' '.join(args)} failed: {result.stdout.decode()}{result.stderr.decode()}")
    return result.stdout


def find(text):
    """The centre of the first thing on screen that shows or is labelled with the text."""
    adb("shell", "uiautomator", "dump", "/sdcard/screen.xml", check=False)
    dump = adb("exec-out", "cat", "/sdcard/screen.xml", check=False)
    try:
        nodes = ET.fromstring(dump).iter("node")
    except ET.ParseError:
        return None
    for node in nodes:
        if text in node.get("text", "") or text in node.get("content-desc", ""):
            left, top, right, bottom = map(int, re.findall(r"\d+", node.get("bounds")))
            return (left + right) // 2, (top + bottom) // 2
    return None


def wait_for(text, seconds=60):
    deadline = time.time() + seconds
    while time.time() < deadline:
        if place := find(text):
            return place
        close_system_dialog()
        time.sleep(1)
    explain_failure()
    sys.exit(f"Never saw: {text}")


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
    x, y = wait_for(text)
    adb("shell", "input", "tap", str(x), str(y))


def screenshot(name):
    Path("screenshots").mkdir(exist_ok=True)
    Path(f"screenshots/{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def reopen():
    adb("shell", "am", "force-stop", APP)
    adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")
    wait_for(TODAY)


def check_welcome_is_gone(when):
    if find(WELCOME):
        screenshot("failure")
        sys.exit(f"The dismissed welcome came back after {when}")
    print(f"Saved value kept after {when}")


def main(new, previous=None):
    if previous and Path(previous).exists():
        adb("install", previous)
        reopen()
        tap("Got it")
        time.sleep(1)
        adb("install", "-r", new)
        reopen()
        check_welcome_is_gone("installing the new release over the previous one")
    else:
        print("No previous release, so there is no update to check")
        adb("install", new)
        reopen()
        screenshot("first-open")
        tap("Got it")
        time.sleep(1)

    reopen()
    check_welcome_is_gone("closing and reopening")

    for mode, night in ("light", "no"), ("dark", "yes"):
        adb("shell", "cmd", "uimode", "night", night)
        for tab, empty_state in TABS.items():
            tap(tab)
            wait_for(empty_state)
            time.sleep(0.5)
            screenshot(f"{mode}-{tab.lower()}")
        print(f"All tabs open in {mode} mode")

    version = json.loads(Path("package.json").read_text())["version"]
    tap("Settings")
    wait_for(f"Version {version}")
    print(f"Version {version} is installed")


main(*sys.argv[1:])
