"""TEMPORARY: proves on an emulator what the fake phone can't. Usage: APK quick|long"""
import base64, io, math, re, subprocess, sys, threading, time, xml.etree.ElementTree as ET
from PIL import Image

APP = "com.henryarmando.exerciser"


def adb(*args, check=False):
    r = subprocess.run(["adb", *args], capture_output=True)
    if check and r.returncode:
        sys.exit(f"adb {args}: {r.stdout}{r.stderr}")
    return r.stdout


def sh(cmd):
    return adb("shell", cmd).decode(errors="replace")


def nodes():
    sh("rm -f /sdcard/s.xml; uiautomator dump /sdcard/s.xml")
    try:
        root = ET.fromstring(adb("exec-out", "cat", "/sdcard/s.xml"))
    except ET.ParseError:
        return []
    return [(n.get("text") or n.get("content-desc") or "", list(map(int, re.findall(r"\d+", n.get("bounds")))))
            for n in root.iter("node")]


def shown():
    return [t for t, _ in nodes() if t]


def picture(name):
    image = Image.open(io.BytesIO(adb("exec-out", "screencap", "-p"))).convert("RGB")
    image.thumbnail((360, 800))
    out = io.BytesIO()
    image.save(out, "JPEG", quality=60)
    print(f"PICTURE {name} {base64.b64encode(out.getvalue()).decode()}")


def tap(*texts, seconds=60):
    end = time.time() + seconds
    while time.time() < end:
        for text, (l, t, r, b) in nodes():
            if text.lower() in [x.lower() for x in texts] and b > t:
                sh(f"input tap {(l + r) // 2} {(t + b) // 2}")
                print("tapped", text)
                return
        if any("isn't responding" in t for t in shown()):
            sh("input keyevent 4")
        time.sleep(1)
    fail(f"never saw {texts}")


def fail(why):
    picture("failure")
    print(shown())
    print(sh("logcat -d -v time ReactNativeJS:V AndroidRuntime:V ActivityManager:W *:S | tail -60"))
    sys.exit(why)


def lock():
    sh("dumpsys battery unplug")
    sh("input keyevent KEYCODE_SLEEP")
    time.sleep(2)
    print("force-idle:", sh("dumpsys deviceidle force-idle").strip())
    print("screen:", sh("dumpsys power | grep -E 'mWakefulness=|Exerciser:'").strip())
    print("notification:", re.findall(r"android.title=.*|channel=workout.*", sh(f"dumpsys notification --noredact | grep -A60 'pkg={APP}'"))[:3])
    print("service:", sh(f"dumpsys activity services {APP} | grep -E 'isForeground|types='").strip())


def unlock():
    print("still locked:", sh("dumpsys power | grep mWakefulness=").strip())
    sh("dumpsys deviceidle unforce")
    sh("input keyevent KEYCODE_WAKEUP")
    sh("wm dismiss-keyguard")
    time.sleep(3)


def report(name):
    lines = [t for t in shown() if re.search(r"timer ended|Beeps|Distance|GPS|Details|Notif", t)]
    print(f"RESULT {name}: {lines}")
    picture(name)
    if not lines:
        fail("no result")
    return " ".join(lines)


def check_timer(minutes):
    tap(f"Start {minutes}-minute timer")
    tap("Allow", seconds=8) if any("notifications" in t for t in (time.sleep(3), shown())[1]) else None
    time.sleep(1)
    picture(f"timer-{minutes}")
    lock()
    start = time.time()
    sh("input keyevent KEYCODE_WAKEUP")
    time.sleep(3)
    picture("lock-screen")
    sh("wm dismiss-keyguard")
    time.sleep(2)
    sh("cmd statusbar expand-notifications")
    time.sleep(3)
    picture("shade")
    sh("cmd statusbar collapse")
    lock()
    time.sleep(max(0, minutes * 60 + 5 - (time.time() - start)))
    print("AUDIO", "\n".join(l for l in sh("dumpsys audio").splitlines() if APP in l or "udio Focus stack" in l)[-3500:])
    print("VIBRATION", "\n".join(l for l in sh("dumpsys vibrator_manager").splitlines() if APP in l)[-800:])
    print("service after:", sh(f"dumpsys activity services {APP} | grep isForeground").strip() or "stopped")
    unlock()
    result = report(f"timer-{minutes}")
    late = float(re.search(r"([\d.]+) s late\.", result)[1])
    assert late < 1, late
    assert re.search(r"3 \(.*2 \(.*1 \(", result), "beeps missing"


def check_walk():
    speed, seconds = 1.4, 150
    lat0, lon0 = 40.0, -3.0

    def fix(metres, v):
        lon = lon0 + metres / (111195 * math.cos(math.radians(lat0)))
        return adb("emu", "geo", "fix", f"{lon:.7f}", f"{lat0:.7f}", "600", "10", f"{v * 1.94384:.2f}").decode()

    print("geo:", fix(0, 0))
    tap("Start GPS walk")
    time.sleep(2)
    print("dialog:", shown())
    picture("location-dialog")
    tap("While using the app", "Only this time")
    time.sleep(5)
    lock()
    start = time.time()
    while (t := time.time() - start) < seconds:
        fix(t * speed, speed)
        time.sleep(1)
    walked = t * speed
    for _ in range(8):
        fix(walked, 0)
        time.sleep(1)
    print("background location:", sh(f"dumpsys package {APP} | grep -E 'LOCATION.*granted'"))
    unlock()
    picture("walk-running")
    # The clock redraws every second, so uiautomator never sees a settled screen to find the button in
    width, height = map(int, re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1])
    sh(f"input tap {width // 2} {int(height * 0.465)}")
    time.sleep(2)
    result = report("walk")
    measured = int(re.search(r"Distance: (\d+) m", result)[1])
    print(f"walked {walked:.0f} measured {measured}")
    assert abs(measured - walked) < max(0.05 * walked, 15)


adb("install", sys.argv[1], check=True)
sh(f"am start -W -n {APP}/.MainActivity")
tap("Settings")
tap("Locked-phone test")
time.sleep(1)
picture("test-screen")
if sys.argv[2] == "long":
    check_timer(20)
else:
    check_timer(1)
    check_walk()
print("CRASHES", sh("logcat -d -b crash") or "none")
print("ALL GOOD")
