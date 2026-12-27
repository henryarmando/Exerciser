"""TEMPORARY: proves on an emulator what the fake phone can't. Usage: check_android.py APK

Plans a Workout, reorders it by dragging, survives being killed during a Session, then does the
Session with the phone locked. Goes on after a failed check, and lists every failure at the end.
"""
import base64, io, re, subprocess, sys, time, xml.etree.ElementTree as ET
from datetime import datetime
from PIL import Image

APP = "com.henryarmando.exerciser"
REST, PLANK, WALL_SIT = 15, 30, 25
PIN = "1234"
failures = []


def adb(*args):
    return subprocess.run(["adb", *args], capture_output=True).stdout


def sh(command):
    return adb("shell", command).decode(errors="replace").strip()


def check(what, passed, seen=""):
    print(f"{'PASS' if passed else 'FAIL'} {what}. {seen}")
    if not passed:
        failures.append(what)


# ---- What is on screen. uiautomator never sees a settled screen while a timer is running. ----

def nodes():
    sh("rm -f /sdcard/s.xml; uiautomator dump /sdcard/s.xml")
    try:
        root = ET.fromstring(adb("exec-out", "cat", "/sdcard/s.xml"))
    except ET.ParseError:
        return []
    return [(n.get("text") or "", n.get("content-desc") or "", tuple(map(int, re.findall(r"\d+", n.get("bounds")))))
            for n in root.iter("node")]


def shown():
    return [text or label for text, label, _ in nodes() if text or label]


def picture(name):
    image = Image.open(io.BytesIO(adb("exec-out", "screencap", "-p"))).convert("RGB")
    image.thumbnail((360, 800))
    out = io.BytesIO()
    image.save(out, "JPEG", quality=60)
    print(f"PICTURE {name} {base64.b64encode(out.getvalue()).decode()}")


def give_up(why):
    picture("failure")
    print("On screen:", shown())
    print(sh("logcat -d -v time ReactNativeJS:V AndroidRuntime:V ActivityManager:W *:S | tail -60"))
    print("CRASHES", sh("logcat -d -b crash"))
    sys.exit(f"{why}. Failed before that: {failures}")


def find(name, on_screen=None):
    """By exact text or label, or the start of it if the name ends in *. The lowest if there are several."""
    def matches(value):
        return value.startswith(name[:-1]) if name.endswith("*") else value == name
    places = [place for text, label, place in on_screen or nodes()
              if (matches(text) or matches(label)) and place[3] - place[1] > 20]
    return max(places, key=lambda place: place[1], default=None)


def wait_for(name, seconds=60, scroll=False):
    end = time.time() + seconds
    while time.time() < end:
        on_screen = nodes()
        if place := find(name, on_screen):
            return place
        if any("isn't responding" in text for text, _, _ in on_screen) and (close := find("Close app", on_screen)):
            print("Closed a dialog about an app that isn't responding:", [t for t, _, _ in on_screen if t])
            touch(close)
        elif scroll and on_screen:
            sh(f"input swipe {width // 2} {int(height * .65)} {width // 2} {int(height * .4)} 400")
        time.sleep(1)
    give_up(f"Never saw {name}")


def touch(place):
    left, top, right, bottom = place
    sh(f"input tap {(left + right) // 2} {(top + bottom) // 2}")


def tap(name, **options):
    place = wait_for(name, **options)
    touch(place)
    print("tapped", name)
    time.sleep(1)
    return place


def fill(field, number):
    tap(field)
    sh("input keyevent KEYCODE_MOVE_END; input keyevent 67 67 67 67")
    sh(f"input text {number}")


# ---- What Android says the app is doing ----

def notification():
    """The app's notification: its title, text, and which way its clock runs to or from when."""
    records = sh("dumpsys notification --noredact").split("NotificationRecord(")[1:]
    for record in records:
        title = re.search(r"android\.title=\w+ \((.*)\)", record)
        if f"pkg={APP}" in record[:300] and title:
            text = re.search(r"android\.text=\w+ \((.*)\)", record)
            flag = lambda name: f"android.{name}=Boolean (true)" in record
            clock = ("down" if flag("chronometerCountDown") else "up") if flag("showChronometer") else None
            when = re.search(r"\bwhen=(\d{12,})", record)
            return title[1], text and text[1], clock, when and int(when[1]) / 1000, record
    return None


def service():
    return "isForeground=true" in sh(f"dumpsys activity services {APP}")


def awake():
    return re.search(r"mWakefulness=(\w+)", sh("dumpsys power"))[1]


def device_time():
    return float(sh("date +%s.%N"))


def audio_events():
    """Each time the app took or gave back the audio focus, and how it asked for it."""
    dump = sh("dumpsys audio")
    uid = re.search(r"\d+", sh(f"pm list packages -U {APP}").split("uid:")[1])[0]
    year = sh("date +%Y")
    zone = sh("date +%z")
    events = []
    for line in dump.splitlines():
        if f"uid/pid {uid}/" not in line or not (kind := re.search(r"(request|abandon)AudioFocus\(\)", line)):
            continue
        stamp = re.search(r"(\d\d-\d\d \d\d:\d\d:\d\d)[:.](\d{3})", line)
        at = datetime.strptime(f"{year}-{stamp[1]} {zone}", "%Y-%m-%d %H:%M:%S %z").timestamp() + int(stamp[2]) / 1000
        events.append((at, kind[1], line.strip()))
    return events, dump


def crashes():
    return [line for line in sh("logcat -d -b crash").splitlines() if APP in line]


def lock_screen_is_up():
    return "mKeyguardShowing=true" in sh("dumpsys activity activities") or bool(
        re.search(r"^\s*showing=true", sh("dumpsys window policy"), re.M))


def is_locked():
    """Asleep, and with the lock screen up, which this emulator doesn't have until there is a PIN."""
    return awake() != "Awake" and lock_screen_is_up()


def keeps_screen_on():
    return bool(re.search(rf"Window #\d+ Window{{[^}}]*{APP}/(?:(?!Window #).)*?KEEP_SCREEN_ON", sh("dumpsys window windows"), re.S))


def lock():
    sh("dumpsys battery unplug; input keyevent KEYCODE_SLEEP")
    time.sleep(1)
    print("force-idle:", sh("dumpsys deviceidle force-idle"), awake(), "lock screen up:", lock_screen_is_up())


def unlock():
    sh(f"dumpsys deviceidle unforce; locksettings clear --old {PIN}; input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard")
    time.sleep(3)


# ---- The checks ----

def add(exercise, **fields):
    tap("Add exercise", scroll=True)
    tap(exercise, seconds=90, scroll=True)
    for field, number in fields.items():
        fill(field.replace("_", " "), number)
    picture(f"form-{exercise}")
    tap("Save")
    wait_for("Start workout")


def rows(on_screen):
    """The Exercises planned, from top to bottom."""
    labels = {label.split(",")[0]: place for _, label, place in on_screen
              if re.match(r"(Plank|Push-ups|Wall sit), .* set", label) and place[3] > place[1]}  # Upside down if out of view
    return sorted(labels, key=lambda name: labels[name][1]), labels


def plan():
    tap("Settings")
    tap("Rest length*", scroll=True)
    fill("Rest in seconds", REST)
    tap("Save")
    wait_for(f"Rest length, {REST} seconds")
    tap("Today")
    add("Plank", Minutes=0, Seconds=PLANK)
    add("Push-ups", Number_of_reps=10)
    add("Wall sit", Minutes=0, Seconds=WALL_SIT)


def drag():
    """Push-ups from the middle to the top, holding it at the top edge so that the list scrolls."""
    for _ in range(2):
        sh(f"input swipe {width // 2} {int(height * .6)} {width // 2} {int(height * .35)} 300")
    time.sleep(1.5)
    for _ in range(6):
        before, places = rows(nodes())
        if "Push-ups" in places and places["Push-ups"][3] - places["Push-ups"][1] > 230:  # All 80 of it in view
            break
        sh(f"input swipe {width // 2} {int(height * .4)} {width // 2} {int(height * .47)} 600")
        time.sleep(1.5)
    else:
        give_up("Couldn't scroll to Push-ups")
    picture("before-drag")
    print("Before the drag:", before, places)
    _, top, right, bottom = places["Push-ups"]
    x, y = right + 60, (top + bottom) // 2  # The handle is at the right of the row, 48 wide
    edge = int(height * .32)
    sh(f"input motionevent DOWN {x} {y}")
    for step in range(1, 9):
        sh(f"input motionevent MOVE {x} {y + (edge - y) * step // 8}")
    picture("dragging")
    time.sleep(1.5)
    sh(f"input motionevent UP {x} {edge}")
    time.sleep(1.5)
    after, places_after = rows(nodes())
    picture("after-drag")
    print("After the drag:", after, places_after)
    check("Dragging reorders the list", after == ["Push-ups", "Plank", "Wall sit"], after)
    scrolled = places_after["Wall sit"][1] - places["Wall sit"][1] if "Wall sit" in places_after else None
    check("Holding a row at the edge scrolls the list", scrolled and scrolled > 60, f"By {scrolled} pixels")


def start(first_time):
    tap("Start workout")
    if first_time:
        place = wait_for("Allow", seconds=20)
        picture("asks-for-notifications")
        touch(place)


def kill_and_rebuild():
    """Android can end an app at any time in the background, and rebuilds its screen from what it kept."""
    start(first_time=True)
    time.sleep(2)
    check("The Session has a service and a notification", service() and notification() is not None)
    sh("input keyevent KEYCODE_HOME")
    time.sleep(2)
    pid = sh(f"pidof {APP}")
    print("kill:", sh(f"su 0 kill -9 {pid}"))
    time.sleep(3)
    check("The app was killed", sh(f"pidof {APP}") != pid, f"{pid}, now {sh(f'pidof {APP}') or 'none'}")
    check("Killing the app removes its notification", notification() is None)
    print(sh(f"am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n {APP}/.MainActivity"))
    time.sleep(4)
    picture("rebuilt")
    wait_for("Carry on with your workout?")
    check("The interrupted Session doesn't run until the user says so", notification() is None and not service())
    tap("Carry on")
    wait_for("Paused")
    resumed = notification()
    check("Carrying on has a service and a paused notification", service() and resumed and resumed[0] == "Push-ups, paused",
          resumed and resumed[:4])
    picture("carried-on")
    tap("End early")
    tap("End workout")
    time.sleep(1)
    tap("Done")
    wait_for("Start workout")
    order, _ = rows(nodes())
    check("The rebuilt app still has the Workout", order == ["Push-ups", "Plank", "Wall sit"], order)
    check("Rebuilding doesn't crash", not crashes(), crashes())


def session():
    start(first_time=False)
    time.sleep(5)
    seen = notification()
    print("RECORD", seen and seen[4][:5000])
    check("An untimed Exercise counts up", seen and seen[0] == "Push-ups" and seen[2] == "up", seen and seen[:4])
    picture("push-ups")
    main_button = tap("Complete exercise")  # The Rest's "Pause" takes its place
    touch(main_button)
    time.sleep(1)
    paused = notification()
    check("Pausing stops the notification's clock", paused and paused[0] == "Rest, paused" and paused[2] is None,
          paused and paused[:4])
    time.sleep(3)
    tap("Resume")
    seen = {}
    resumed = time.time()

    def look():
        """Notes the notification each time it changes."""
        if time.time() - resumed > 240:
            give_up(f"The Session never got to its end: {seen}")
        now = notification()
        key = now and now[:4]
        if key not in seen:
            seen[key] = device_time()
            print(f"{seen[key]:.1f} notification {key}, service {service()}, {awake()}")
        return key

    sh("settings put system screen_off_timeout 15000")
    while (key := look()) and key[0] != "Plank":
        time.sleep(.3)
    picture("plank")
    check("The screen is kept on", keeps_screen_on())
    check("Not locked yet", not lock_screen_is_up())
    print(sh(f"locksettings set-pin {PIN}"))
    lock()
    check("The phone locks", is_locked())
    while (key := look()) and key[0] != "Wall sit":
        time.sleep(.5)
    check("Still locked after moving on twice", is_locked(), awake())
    print("idle:", sh("dumpsys deviceidle get deep"))
    sh("input keyevent KEYCODE_WAKEUP")
    time.sleep(2)
    check("The lock screen is what shows", lock_screen_is_up())
    picture("lock-screen")
    lock()
    while look():
        time.sleep(.5)
    ended = device_time()
    check("Finished while locked", is_locked(), awake())
    time.sleep(3)
    check("No notification after finishing", notification() is None and f"|{APP}|" not in sh("cmd notification list"))
    check("No service after finishing", not service())
    wake_locks = re.findall(r".*Exerciser:.*", sh("dumpsys power | sed -n '/^Wake Locks/,/^$/p'"))
    check("The app no longer keeps the processor awake", not wake_locks, wake_locks)

    changes = [key for key in seen if key]
    check("The notification went through every part", [key[0] for key in changes] == ["Rest", "Plank", "Rest", "Wall sit"],
          [key[0] for key in changes])
    check("Every clock counts down", all(key[2] == "down" and key[3] for key in changes), changes)
    for key, following in zip(changes, [*changes[1:], None]):
        late = seen[following] - key[3] if following else ended - key[3] - 2
        check(f"{key[0]} ended on time", -0.5 < late < 3, f"Seen {late:.1f} s after its end, looking about once a second")
    check_sounds(changes)

    unlock()
    picture("finished")
    wait_for("Workout complete")
    check("The screen may turn off again", not keeps_screen_on())
    tap("Done")
    wait_for("✓ Today's workout is done*")
    picture("today-done")


def check_sounds(changes):
    """Each beep and sound takes the focus, and gives it back when it is over."""
    events, dump = audio_events()
    print("AUDIO EVENTS\n" + "\n".join(line for _, _, line in events))
    print("PLAYED\n" + "\n".join(l for l in dump.splitlines() if "NAVIGATION_GUIDANCE" in l and "Focus" not in l)[-3000:])
    since = changes[0][3] - 5
    taken = [at for at, kind, _ in events if kind == "request" and at > since]
    given = [at for at, kind, _ in events if kind == "abandon" and at > since]
    expect_taken, expect_given = [], []
    for number, (title, _, _, end) in enumerate(changes):
        expect_taken += [end - 3, end - 2, end - 1]
        last = number == len(changes) - 1
        if title != "Rest":
            expect_taken.append(end)
        expect_given.append(end + (.2 if title == "Rest" else 2 if last else 1))

    def compare(what, times, expected):
        off = [round(at - wanted, 2) for at, wanted in zip(times, expected)]
        check(what, len(times) == len(expected) and all(abs(each) < .5 for each in off), f"Seconds off: {off}")

    compare("Audio focus is taken at every beep and sound, and at no other time", taken, expect_taken)
    compare("Audio focus is given back after each run of sounds", given, expect_given)
    kinds = {re.search(r"req=(\d)", line)[1] for _, kind, line in events if kind == "request"}
    check("Other audio is only lowered, for a moment", kinds == {"3"}, f"req={kinds}, where 3 is transient, may duck")
    stack = re.search(r"Audio Focus stack entries.*?(?=\n\s*\n)", dump, re.S)
    check("Nothing holds the audio focus afterwards", stack and APP not in stack[0], stack and stack[0])


print(adb("install", sys.argv[1]).decode())
sh("wm density 480")  # 360 by 800, a common size on which the list has to scroll
time.sleep(3)
width, height = map(int, re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1])
sh("logcat -b crash -c")
sh(f"am start -W -n {APP}/.MainActivity")
wait_for("Nothing planned today")
picture("opened")
check("The app opens", True)
plan()
drag()
kill_and_rebuild()
session()
check("No crash", not crashes(), crashes())
print("EXITS", "\n".join(re.findall(r"reason=.*", sh(f"dumpsys activity exit-info {APP}"))))
if failures:
    sys.exit(f"FAILED: {failures}")
print("ALL GOOD")
