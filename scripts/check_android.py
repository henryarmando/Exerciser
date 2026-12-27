"""TEMPORARY: proves on an emulator what the fake phone can't. Usage: check_android.py APK PART

The parts are at the end. Each scenario starts with an empty app, so a failed one doesn't stop the
next. Goes on after a failed check, and lists every failure at the end.
"""
import base64, io, json, math, re, subprocess, sys, threading, time, traceback, zlib, xml.etree.ElementTree as ET
from datetime import datetime, timedelta
from PIL import Image

APP = "com.henryarmando.exerciser"
PIN = "1234"
failures = []


class GaveUp(Exception):
    pass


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
    raise GaveUp(why)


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

def notification(channel="workout-in-progress"):
    """The app's notification: its title, text, and which way its clock runs to or from when."""
    records = sh("dumpsys notification --noredact").split("NotificationRecord(")[1:]
    for record in records:
        title = re.search(r"android\.title=\w+ \((.*)\)", record)
        if f"pkg={APP}" in record[:300] and f"(channel={channel} " in record[:600] and title:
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
    sh(f"locksettings set-pin {PIN}; dumpsys battery unplug; input keyevent KEYCODE_SLEEP")
    time.sleep(1)
    print("force-idle:", sh("dumpsys deviceidle force-idle"), awake(), "lock screen up:", lock_screen_is_up())


def unlock():
    sh(f"dumpsys deviceidle unforce; locksettings clear --old {PIN}")
    for _ in range(10):
        sh("input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard")
        time.sleep(3)
        if awake() == "Awake" and not lock_screen_is_up():
            return
    print("Still locked:", awake(), sh("dumpsys window policy | grep -i showing"))


# ---- Steps the scenarios share ----

def launch():
    print(sh(f"am start -W -n {APP}/.MainActivity").replace("\n", " "))


def fresh():
    """The app as after installing it, which also takes back every permission."""
    unlock()
    sh(f"input keyevent KEYCODE_HOME; pm clear {APP}")
    launch()
    wait_for("Nothing planned today", seconds=90)


def add(exercise, **fields):
    tap("Add exercise", scroll=True)
    tap(exercise, seconds=90, scroll=True)
    for field, number in fields.items():
        fill(field.replace("_", " "), number)
    picture(f"form-{exercise}")
    tap("Save")
    wait_for("Start workout")


def set_rest_length(seconds):
    tap("Settings")
    tap("Rest length*", scroll=True)
    fill("Rest in seconds", seconds)
    tap("Save")
    wait_for(f"Rest length, {seconds} seconds")
    tap("Today")


def compare(what, times, expected):
    off = [round(at - wanted, 2) for at, wanted in zip(times, expected)]
    check(what, len(times) == len(expected) and all(abs(each) < .5 for each in off),
          f"{len(times)} of {len(expected)}, seconds off: {off}")


def nothing_left_running():
    check("No notification or service is left", notification() is None and not service())
    wake_locks = re.findall(r".*Exerciser:.*", sh("dumpsys power | sed -n '/^Wake Locks/,/^$/p'"))
    check("The app no longer keeps the processor awake", not wake_locks, wake_locks)


# ---- Smoke test ----

def smoke():
    """A short Session, which ends with the phone locked."""
    fresh()
    add("Plank", Minutes=0, Seconds=20)
    tap("Start workout")
    tap("Allow", seconds=20)
    until("Plank")
    lock()
    check("The phone locks", is_locked())
    while notification():
        time.sleep(.5)
    check("Finished while locked", is_locked(), awake())
    time.sleep(3)
    nothing_left_running()
    unlock()
    wait_for("Workout complete")
    picture("finished")


def until(title, seconds=60):
    """Waits until the Session's notification has this title, and returns it."""
    end = time.time() + seconds
    while time.time() < end:
        if (now := notification()) and now[0] == title:
            return now
        time.sleep(.3)
    give_up(f"The notification never said {title}, but {now and now[:4]}")


# ---- GPS runs ----

SPEED = 2.5  # Metres a second
MILE = 1609.344


class Walk:
    """Moves the emulator along a parallel, once a second."""
    LATITUDE, LONGITUDE = 40.0, -3.0

    def __init__(self):
        self.metres, self.speed, self.is_on = 0.0, 0.0, True
        self.log = []  # (device time, metres)
        self.ahead = device_time() - time.time()
        self.thread = threading.Thread(target=self.run, daemon=True)
        self.thread.start()

    def run(self):
        last = time.time()
        while self.is_on:
            now = time.time()
            self.metres += self.speed * (now - last)
            last = now
            east = self.LONGITUDE + self.metres / (111195 * math.cos(math.radians(self.LATITUDE)))
            answer = adb("emu", "geo", "fix", f"{east:.7f}", f"{self.LATITUDE:.7f}", "600", "10", f"{self.speed * 1.94384:.2f}")
            if not self.log:
                print("geo fix:", answer)
            self.log.append((now + self.ahead, self.metres))
            time.sleep(max(0, 1 - (time.time() - now)))

    def at(self, moment):
        after = next((n for n, (at, _) in enumerate(self.log) if at >= moment), len(self.log) - 1)
        (t0, m0), (t1, m1) = self.log[max(0, after - 1)], self.log[after]
        return m0 + (m1 - m0) * min(1, max(0, (moment - t0) / ((t1 - t0) or 1)))

    def stop(self):
        self.is_on = False
        self.thread.join()


def location_requests():
    """What the app asks Android's location service for at this moment."""
    now = sh("dumpsys location").split("Event Log")[0]
    return [line.strip() for line in now.splitlines() if APP in line and "Request[" in line]


def has_location_service():
    types = re.search(r"isForeground=true.*?types=(?:0x)?([0-9a-fA-F]+)", sh(f"dumpsys activity services {APP}"))
    return bool(types and int(types[1], 16) & 8), types and types[0]


def check_no_background_location():
    package = sh(f"dumpsys package {APP}")
    print("LOCATION PERMISSIONS", re.findall(r".*_LOCATION.*", package))
    check("Background location is never asked for or granted", "ACCESS_BACKGROUND_LOCATION" not in package)
    return "ACCESS_FINE_LOCATION: granted=true" in package


def gps_run():
    fresh()
    set_rest_length(15)
    add("Run", Miles="0.1")
    add("Plank", Minutes=0, Seconds=10)
    check("Location isn't read before a Session", not location_requests(), location_requests())
    walk = Walk()
    time.sleep(3)
    tap("Start workout")
    place = wait_for("While using the app", seconds=20)
    picture("asks-for-location")
    print("Location question:", shown())
    touch(place)
    tap("Allow", seconds=20)
    walk.speed = SPEED
    run = until("Run")
    started = run[3]
    time.sleep(1.5)
    picture("run")
    lock()
    check("The phone locks", is_locked())
    check("Location was allowed while using the app", check_no_background_location())
    requests = location_requests()
    check("Location is read during the run", requests, requests)
    check("The service is one that uses location", has_location_service()[0], has_location_service()[1])

    texts, end, began = {}, None, time.time()
    while (now := notification()) and now[0] != "Ready when you are":
        if time.time() - began > 200:
            give_up(f"The run never reached its Target: {texts}")
        if now[1] not in texts:
            texts[now[1]] = device_time()
            print(f"{texts[now[1]]:.1f} {now[:4]}, walked {walk.at(texts[now[1]]) - walk.at(started):.0f} m, {awake()}")
        if now[2] == "down":
            end = now[3]
        time.sleep(.3)
    held_at = device_time()
    held = now
    check("The run is followed by a wait, without a clock", held and held[2] is None, held and held[:4])
    check("Distance grew while locked", len(texts) >= 4 and is_locked(), list(texts))
    check("The last seconds count down to the end", end and abs(held_at - end) < 1.5, f"Until {end}, moved on at {held_at:.1f}")
    end = end or held_at
    reached = walk.at(end - 3) - walk.at(started)
    check("The Target is noticed where it is reached", abs(reached - .1 * MILE) < 10, f"After {reached:.0f} of {.1 * MILE:.0f} m")
    time.sleep(2)
    check("Location is off after the run", not location_requests(), location_requests())
    events, _ = audio_events()
    print("AUDIO EVENTS\n" + "\n".join(line for _, _, line in events))
    compare("The starting countdown beeps at 3, 2 and 1", [at for at, kind, _ in events if kind == "request" and started - 10 < at < started],
            [started - 3, started - 2, started - 1])
    compare("A beep at 3, 2 and 1, and a sound at the end", [at for at, kind, _ in events if kind == "request" and at > started], [end - 3, end - 2, end - 1, end])
    compare("Other audio comes back", [at for at, kind, _ in events if kind == "abandon" and at > started + 10], [end + 1])
    walk.speed = 0
    time.sleep(25)
    now = notification()
    check("The Rest is still held after longer than it takes", now and now[0] == "Ready when you are" and is_locked(), now and now[:4])
    sh("input keyevent KEYCODE_WAKEUP")
    time.sleep(2)
    picture("held-lock-screen")

    unlock()
    picture("held")
    global main_button
    main_button = tap("I'm ready")
    rest = until("Rest")
    check("The Rest counts down from then on", rest[2] == "down" and 10 < rest[3] - device_time() < 16, rest[:4])
    until("Plank")
    check("Location stays off", not location_requests(), location_requests())
    while notification():
        time.sleep(.5)
    wait_for("Workout complete")
    result = next((label for label in shown() if label.startswith("Run, ")), "")
    picture("result")
    measured = re.search(r"Run, ([\d.]+) miles? in ", result)
    walked = walk.at(end) - walk.at(started)
    check("The Result is the way covered", measured and abs(float(measured[1]) * MILE - walked) < 13, f"{result}, walked {walked:.0f} m")
    time.sleep(3)
    nothing_left_running()
    check_no_background_location()
    walk.stop()


def print_first_beeps():
    """How the beeps before each Session came: about three, a second apart."""
    asked = [at for at, kind, _ in audio_events()[0] if kind == "request"]
    print("SOUNDS", [round(at % 100000, 2) for at in asked])


def press_main_button():
    # uiautomator doesn't see a screen that changes every second, so go by where the main button was
    for up in 0, 80, -80, 160, -160:
        left, top, right, bottom = main_button or (0, int(height * .82), width, int(height * .9))
        touch((left, top - up, right, bottom - up))
        time.sleep(2)
        if not notification():
            break


def gps_without_fix():
    """Location is allowed, but turned off on the phone."""
    fresh()
    add("Run", Miles="0.05")
    sh("cmd location set-location-enabled false --user 0")
    print("Location is on:", sh("cmd location is-location-enabled --user 0"))
    try:
        if any_of("Close", "Start workout")[0] == "Close":  # Android says that location is off
            tap("Close")
        tap("Start workout")
        tap("While using the app", seconds=20)
        tap("Allow", seconds=20)
        until("Run")
        time.sleep(8)
        picture("run-without-fix")
        press_main_button()
        wait_for("Workout complete")
        picture("without-fix-result")
        result = next((label for label in shown() if label.startswith("Run, ")), "")
        check("Without a fix only the time is recorded", re.fullmatch(r"Run, \d+ seconds\. GPS found no distance\. You can add it", result), result)
        nothing_left_running()
        print_first_beeps()
        check("Location is off afterwards", not location_requests(), location_requests())
    finally:
        sh("cmd location set-location-enabled true --user 0")


def gps_refused():
    fresh()
    add("Run", Miles="0.05")
    tap("Start workout")
    wait_for("While using the app", seconds=20)
    tap("Don*")
    tap("Allow", seconds=20)
    run = until("Run")
    time.sleep(8)
    picture("run-refused")
    check("Without location the notification says no distance", "so far" not in notification()[1], notification()[:4])
    check("Without access location isn't read", not location_requests() and not has_location_service()[0], has_location_service()[1])
    check("Location wasn't allowed", not check_no_background_location())
    press_main_button()
    ended = device_time()
    wait_for("Workout complete")
    picture("refused-result")
    result = next((label for label in shown() if label.startswith("Run, ")), "")
    check("The run is completed by hand", re.fullmatch(r"Run, 0\.05 miles in \d+ seconds", result), f"{result}, after {ended - run[3]:.0f} s")
    nothing_left_running()


# ---- Reminders ----

WORKOUT = "Time for your workout"
NUDGE = "Keep your streak going"


def end_app():
    """As Android does in the background. Not force-stop, which also drops the alarms."""
    end = time.time() + 30
    while (pid := sh(f"pidof {APP}")) and time.time() < end:
        sh(f"am kill {APP}")
        time.sleep(3)
    if pid:
        print("Android keeps it for now, so end it harder:", sh(f"cat /proc/{pid}/oom_score_adj"))
        sh(f"su 0 kill -9 {pid}")
        time.sleep(2)
    check("The app isn't running", not sh(f"pidof {APP}"), sh(f"pidof {APP}"))


def alarms():
    """When the reminders' alarms are set for, on the phone's clock, and how exactly."""
    dump = sh("dumpsys alarm")
    found = re.findall(r"tag=\*walarm\*:\S*RemindersReceiver\s+type=(\w+) origWhen=(\S+ \S+) window=(\S+)", dump)
    if not found:
        print("ALARM LINES", re.findall(r".*RemindersReceiver.*", dump)[:6])
    return found


def check_alarm(what, wanted, seconds=5):
    """Exactly one, at 'YYYY-MM-DD HH:MM'."""
    end = time.time() + seconds
    while True:
        found = alarms()
        passed = len(found) == 1 and found[0][0] == "RTC_WAKEUP" and found[0][1].startswith(wanted) and found[0][2] == "0"
        if passed or time.time() > end:
            return check(what, passed, f"{found}, wanted {wanted}")
        time.sleep(1)


def local(moment=None):
    """The phone's date and time, at this moment or at one in seconds."""
    return sh("date" + (f" -d @{int(moment)}" if moment else "") + " '+%Y-%m-%d %H:%M'")


def set_time(clock):
    """Gives today's Workout this time, as 'HH:MM'."""
    hour, minute = map(int, clock.split(":"))
    touch(any_of("Change time", "Set a time", seconds=60, scroll=True)[1])
    time.sleep(1)
    tap("At a set time")
    tap("pm" if hour >= 12 else "am")  # First, as the keyboard may cover it later
    fill("Hour", hour % 12 or 12)
    fill("Minute", f"{minute:02}")
    picture("time")
    tap("Save")


def set_time_soon(seconds):
    """Returns the moment, a whole minute at least this many seconds from now."""
    moment = math.ceil((device_time() + seconds) / 60) * 60
    set_time(local(moment)[-5:])
    return moment


def wait_for_reminder(title, moment, within=10):
    """Waits for the reminder due at this moment, and checks that it isn't early or late."""
    while device_time() < moment + 60:
        if now := notification("reminders"):
            created = re.search(r"mCreationTimeMs=(\d+)", now[4])
            late = (int(created[1]) / 1000 if created else device_time()) - moment
            check(f"The reminder arrives on time: {title}", now[0] == title and -.1 < late < within, f"{now[:2]}, {late:.1f} s late")
            return now
        time.sleep(1)
    check(f"The reminder arrives: {title}", False, f"It is {local()}")
    return None


def open_from_shade(title):
    sh("cmd statusbar expand-notifications")
    time.sleep(2)
    picture("shade")
    tap(title, seconds=20)
    time.sleep(3)
    picture("opened-by-reminder")
    seen = shown()
    check("The reminder opens Today", "Start workout" in seen and "Evening nudge" not in seen, seen[:8])
    check("Opening it takes the notification away", notification("reminders") is None)


def reminders():
    fresh()
    add("Plank", Minutes=0, Seconds=20)
    check("Without a set time there is no alarm", not alarms(), alarms())
    moment = set_time_soon(90)
    place = wait_for("Allow", seconds=20)
    picture("asks-for-notifications")
    touch(place)
    wait_for("Change time", scroll=True)
    print("ALARM", sh("dumpsys alarm | grep -B1 -A6 RemindersReceiver | head -40"))
    check_alarm("One exact alarm at the set time", local(moment))

    sh("input keyevent KEYCODE_HOME")
    time.sleep(2)
    end_app()
    lock()
    check("Locked, and in Doze", is_locked() and sh("dumpsys deviceidle get deep") == "IDLE", sh("dumpsys deviceidle get deep"))
    before = device_time()
    check("It hasn't come yet", notification("reminders") is None and before < moment, f"{moment - before:.0f} s to go")
    shown_now = wait_for_reminder(WORKOUT, moment)
    print("still in Doze:", sh("dumpsys deviceidle get deep"), awake())
    if shown_now:
        print("RECORD", shown_now[4][:5000])
    print("AUDIO", "\n".join(re.findall(r".*USAGE_NOTIFICATION\b.*", sh("dumpsys audio")))[-2500:])
    sh("input keyevent KEYCODE_WAKEUP")
    time.sleep(2)
    check("The lock screen is what shows", lock_screen_is_up())
    picture("reminder-on-lock-screen")
    unlock()
    open_from_shade(WORKOUT)

    print("From another screen of the open app")
    moment = set_time_soon(90)
    check_alarm("Changing the time moves the alarm", local(moment))
    tap("Settings")
    tap("Time of the nudge*", scroll=True)
    wait_for("Hour")
    wait_for_reminder(WORKOUT, moment)
    open_from_shade(WORKOUT)

    print("App update")
    set_time("23:58")
    wanted = local()[:10] + " 23:58"
    check_alarm("Set for tonight", wanted)
    print(adb("install", "-r", sys.argv[1]).decode())
    check_alarm("The alarm is there after an update of the app, without opening it", wanted, seconds=30)
    check("The app wasn't opened", APP not in sh("dumpsys activity activities | grep -i resumed"))
    check("The update doesn't show an old reminder again", notification("reminders") is None)
    print("EXACT", sh(f"cmd appops get {APP} SCHEDULE_EXACT_ALARM"), re.findall(r".*EXACT_ALARM.*", sh(f"dumpsys package {APP}")))


BLOCKED = "Your phone is holding reminders back"


def reminders_refused():
    fresh()
    tap("Settings")
    wait_for(BLOCKED, scroll=True)
    check("Settings explains that notifications aren't allowed", True)
    picture("blocked")
    for time_ in "first", "second":
        tap("Turn on notifications", scroll=True)
        wait_for("Allow", seconds=20)
        tap("Don*")
        check(f"Still explained after the {time_} refusal", find(BLOCKED) or find("Turn on notifications"))
    tap("Turn on notifications", scroll=True)
    time.sleep(3)
    picture("phone-settings")
    seen = shown()
    in_front = sh("dumpsys activity activities | grep -i ResumedActivity")
    check("After two refusals the button opens the phone's settings", "com.android.settings" in in_front, f"{in_front} {seen}")

    print("Allowed there")
    tap("All Exerciser notifications")
    time.sleep(2)
    picture("phone-settings-on")
    print(shown())
    sh("input keyevent KEYCODE_BACK")
    time.sleep(3)
    check("Settings notices that they are allowed", not find(BLOCKED), shown())
    picture("allowed")

    print("Only the channel off")
    print(sh(f"am start -W -a android.settings.CHANNEL_NOTIFICATION_SETTINGS --es android.provider.extra.APP_PACKAGE {APP}"
             " --es android.provider.extra.CHANNEL_ID reminders"))
    time.sleep(2)
    print(shown())
    tap("Show notifications")
    picture("channel-off")
    print("CHANNEL", re.findall(r".*mId='reminders'.*", sh("dumpsys notification"))[:1])
    launch()
    wait_for(BLOCKED, scroll=True)
    check("Settings explains when only the channel is off", True)


def set_clock(when):
    """To 'YYYY-MM-DD HH:MM:SS' in the phone's time zone."""
    seconds = sh(f"date -d '{when}' +%s")
    sh(f"su 0 cmd alarm set-time {seconds}000")
    print("clock:", sh("date"))
    check(f"The clock is set to {when}", abs(device_time() - int(seconds)) < 10)


def reboot():
    boot = sh("cat /proc/sys/kernel/random/boot_id")
    adb("reboot")
    for _ in range(120):
        time.sleep(2)
        if sh("getprop sys.boot_completed") == "1" and sh("cat /proc/sys/kernel/random/boot_id") not in ("", boot):
            break
    else:
        raise GaveUp("The phone never restarted")
    print("restarted, it is", sh("date"), "up for", sh("cat /proc/uptime"))


def reminders_restart():
    fresh()
    sh(f"pm grant {APP} android.permission.POST_NOTIFICATIONS")
    add("Plank", Minutes=0, Seconds=20)
    set_time("23:58")
    wanted = local()[:10] + " 23:58"
    check_alarm("Set for tonight", wanted)
    reboot()
    check_alarm("The alarm is there after a restart, without opening the app", wanted, seconds=120)
    check("Nothing was due, so nothing is shown", notification("reminders") is None)

    print("Due while the phone is off")
    unlock()
    launch()
    wait_for("Start workout", seconds=120)
    moment = set_time_soon(100)
    check_alarm("Set for soon", local(moment))
    time.sleep(max(0, moment - 8 - device_time()))
    check("Not shown before the restart", notification("reminders") is None and device_time() < moment, f"{moment - device_time():.0f} s to go")
    reboot()
    end = time.time() + 120
    while not (late := notification("reminders")) and time.time() < end:
        time.sleep(1)
    check("A reminder missed while the phone was off is shown after it starts", late and late[0] == WORKOUT,
          f"{late and late[:2]}, {device_time() - moment:.0f} s late")
    time.sleep(5)
    picture("after-restart")
    open_from_shade(WORKOUT)


def today_title():
    return next((text for text in shown() if text.endswith("day") and text[0] in "MTWFS"), None)


def reminders_time_zone():
    sh("su 0 cmd alarm set-timezone UTC")
    set_clock("2027-01-15 08:00:00")  # A Friday
    fresh()
    sh(f"pm grant {APP} android.permission.POST_NOTIFICATIONS")
    add("Plank", Minutes=0, Seconds=20)
    set_time("20:00")
    check_alarm("Set for 20:00 in UTC", "2027-01-15 20:00")
    sh("su 0 cmd alarm set-timezone Asia/Tokyo")
    time.sleep(3)
    print("zone:", sh("date"))
    check("The time zone changed", sh("date +%z") == "+0900", sh("date"))
    check_alarm("The alarm moves to the same time in Tokyo", "2027-01-15 20:00", seconds=15)
    set_clock("2027-01-15 19:59:40")
    wait_for_reminder(WORKOUT, int(sh("date -d '2027-01-15 20:00:00' +%s")))

    print("JavaScript's own time zone, at 01:00 on Saturday in Tokyo, which is still Friday in UTC")
    set_clock("2027-01-16 01:00:00")
    time.sleep(5)
    picture("tokyo")
    running = today_title()
    print("While on screen the app says", running)
    pid = sh(f"pidof {APP}")
    sh("input keyevent KEYCODE_HOME")
    time.sleep(3)
    launch()
    time.sleep(6)
    picture("tokyo-returned")
    check("Returning to the running app, it follows the time zone", today_title() == "Saturday" and pid == sh(f"pidof {APP}"),
          f"{today_title()}, process {pid}, now {sh(f'pidof {APP}')}")
    check("A reminder of yesterday is gone", notification("reminders") is None, (notification("reminders") or [])[:2])
    sh("input keyevent KEYCODE_HOME")
    sh(f"su 0 kill -9 $(pidof {APP})")
    time.sleep(2)
    launch()
    time.sleep(5)
    check("After a restart of the app too", today_title() == "Saturday", today_title())


def log_by_hand(day):
    """Logs a Plank on a day this month, such as 'Tuesday 19 January'."""
    tap("Calendar")
    tap(f"{day}*")
    tap("Log by hand")
    tap("Add exercise", scroll=True)
    tap("Plank", seconds=90, scroll=True)
    fill("Minutes", 1)
    tap("Save")
    wait_for("Plank, 1 minute")
    tap("Save")
    wait_for("Logged by hand")
    picture(f"logged-{day}")
    tap("Back")
    tap("Today")


def reminders_evening():
    sh("su 0 cmd alarm set-timezone UTC")
    set_clock("2027-01-20 10:00:00")  # A Wednesday
    fresh()
    sh(f"pm grant {APP} android.permission.POST_NOTIFICATIONS")
    tap("Settings")
    tap("Every day", scroll=True)
    check("Without a Streak there is nothing to warn of", not alarms(), alarms())
    log_by_hand("Tuesday 19 January")
    check_alarm("The nudge is set for the evening", "2027-01-20 19:00")
    sh("input keyevent KEYCODE_HOME")
    time.sleep(2)
    end_app()
    set_clock("2027-01-20 18:59:30")
    wait_for_reminder(NUDGE, int(sh("date -d '2027-01-20 19:00:00' +%s")))
    picture("nudge")
    launch()
    wait_for("Nothing planned today")
    check("Opening the app leaves it on show", notification("reminders") is not None)
    log_by_hand("Wednesday 20 January")
    check("Finishing an Exercise takes the nudge away", notification("reminders") is None)
    check_alarm("The next one is tomorrow's", "2027-01-21 19:00")

    print("With an Exercise finished before the evening")
    set_clock("2027-01-21 10:00:00")
    time.sleep(3)
    log_by_hand("Thursday 21 January")
    check_alarm("None is left for today", "2027-01-22 19:00")
    sh("input keyevent KEYCODE_HOME")
    set_clock("2027-01-21 18:59:40")
    time.sleep(50)
    check("No nudge comes", notification("reminders") is None and local() >= "2027-01-21 19:00", local())


# ---- Backup and restore. The file picker is another app, called DocumentsUI. ----

DOWNLOADS = "/sdcard/Download"


def any_of(*names, seconds=30, scroll=False):
    """The first of these to show, with its place."""
    end = time.time() + seconds
    while time.time() < end:
        on_screen = nodes()
        for name in names:
            if place := find(name, on_screen):
                return name, place
        if scroll and on_screen:
            sh(f"input swipe {width // 2} {int(height * .65)} {width // 2} {int(height * .4)} 400")
        time.sleep(1)
    give_up(f"Never saw any of {names}")


def in_front():
    return re.findall(r"ResumedActivity.*? u0 (\S+)", sh("dumpsys activity activities"))


def file_name():
    return f"Exerciser backup {local()[:10]}.json"


def read_file(name):
    return adb("exec-out", f"cat '{DOWNLOADS}/{name}'").decode(errors="replace")


def files():
    return sh(f"ls {DOWNLOADS}").splitlines()


def check_file(what, name):
    """That it is a whole backup and nothing else. Returns the data in it."""
    text = read_file(name)
    try:
        backup = json.loads(text)
        data = text[text.index('"data":') + 7:-1]
        passed = backup["data"]["version"] >= 13 and zlib.crc32(data.encode("utf-16-le")) == backup["checksum"]
    except (ValueError, KeyError) as error:
        check(what, False, f"{error!r}: {len(text)} characters, {text[:80]!r}")
        return None
    check(what, passed, f"{len(text)} characters, data version {backup['data']['version']}")
    return backup["data"]


def empty_downloads():
    sh(f"rm -rf {DOWNLOADS}/*")


def to_downloads():
    """Goes to Downloads in the picker."""
    wait_for("Show roots", seconds=30)
    picture("picker")
    tap("Show roots")
    tap("Downloads")
    time.sleep(2)


def press_save():
    name, place = any_of("SAVE", "Save")
    touch(place)
    time.sleep(1)


def tap_file(name):
    """The file itself, and not its name in the field below."""
    wait_for(name, scroll=True)
    place = min((place for text, _, place in nodes() if text == name), key=lambda place: place[1])
    touch(place)
    print("tapped the file", name, place)
    time.sleep(2)


def save_backup(over=None):
    tap("Save a backup", scroll=True)
    to_downloads()
    if over:
        tap_file(over)
    picture("picker-downloads")
    press_save()
    if over:
        name, place = any_of("OK", "Overwrite", "Replace")
        picture("overwrite")
        touch(place)


def choose_backup(name):
    """From the Restore screen."""
    tap("Choose a backup")
    to_downloads()
    tap_file(name)


def open_restore():
    tap("Settings")
    tap("Restore a backup", scroll=True)
    wait_for("Choose a backup")


def backup():
    unlock()
    empty_downloads()
    fresh()
    add("Plank", Minutes=0, Seconds=20)
    set_time("23:58")
    tap("Allow", seconds=20)
    wanted = local()[:10] + " 23:58"
    sh("logcat -c")

    tap("Settings")
    save_backup()
    wait_for("✓ Saved*", scroll=True)
    picture("saved")
    name = file_name()
    check("The file is where it was saved, by its name", files() == [name], files())
    before = check_file("The file is a whole backup", name)
    check("No permission for files was needed", not re.search(r"READ_EXTERNAL|WRITE_EXTERNAL|READ_MEDIA|MANAGE_EXTERNAL", sh(f"dumpsys package {APP}")))

    print("Backing out")
    tap("Save a backup", scroll=True)
    wait_for("Show roots")
    for _ in range(4):
        if any("documentsui" in each for each in in_front()):
            sh("input keyevent KEYCODE_BACK")
            time.sleep(2)
    wait_for("Nothing was saved.", scroll=True)
    check("Going back saves nothing", files() == [name], files())

    print("Over a longer file")
    sh(f"yes old | head -c 50000 >> '{DOWNLOADS}/{name}'")
    print("Now", len(read_file(name)), "characters")
    save_backup(over=name)
    wait_for("✓ Saved*", scroll=True)
    check("It replaced the file", files() == [name], files())
    check("Nothing else has changed", check_file("Nothing is left of the longer file", name) == before)

    print("Restoring")
    tap("Today")
    add("Wall sit", Minutes=0, Seconds=20)
    set_time("23:57")
    open_restore()
    choose_backup(name)
    wait_for("Replace everything")
    picture("replace")
    print(shown())
    tap("Replace everything")
    wait_for("All restored")
    picture("restored")
    tap("Go to today")
    wait_for("Start workout")
    seen = shown()
    check("The change is gone", any(each.startswith("Plank, ") for each in seen) and "Wall sit" not in seen, seen)
    check_alarm("The reminders are the backup's", wanted)

    print("On a phone that never had the app")
    print(adb("uninstall", APP).decode(), adb("install", sys.argv[1]).decode())
    check("There is no alarm without the app", not alarms())
    launch()
    wait_for("Nothing planned today", seconds=90)
    open_restore()
    choose_backup(name)
    tap("Replace everything")
    tap("Allow", seconds=20)
    wait_for("All restored")
    wait_for("Your reminders are set again too.")
    tap("Go to today")
    wait_for("Start workout")
    check("The plan is back", any(each.startswith("Plank, ") for each in shown()), shown())
    check_alarm("The reminders are back", wanted)
    tap("Settings")
    save_backup()
    wait_for("✓ Saved*", scroll=True)
    again = [each for each in files() if each != name]
    check("A second one gets another name", len(again) == 1, again)
    if again:
        check("Everything came back as it was", check_file("The new backup is whole", again[0]) == before)

    print("Other files")
    text = read_file(name)
    Image.effect_noise((600, 400), 60).save("photo.jpg")
    open("hello.txt", "w").write("hello\n")
    open("half.json", "w").write(text[:500])
    for each in "photo.jpg", "hello.txt", "half.json":
        print(adb("push", each, f"{DOWNLOADS}/{each}").decode())
        sh(f"am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://{DOWNLOADS}/{each}")
    time.sleep(3)
    open_restore()
    for each, message in ("photo.jpg", "This file isn't*"), ("hello.txt", "This file isn't*"), ("half.json", "This backup is damaged*"):
        choose_backup(each)
        found, _ = any_of("This file isn't*", "This backup is damaged*", "This file is too large*", "The file couldn't*", "Replace everything")
        picture(f"refused-{each}")
        check(f"{each} is refused", found == message, shown())
    tap("Cancel")
    tap("Today")
    check("Refused files change nothing", any(each.startswith("Plank, ") for each in shown()))
    log = sh("logcat -d")
    leaked = [line for line in log.splitlines() if "exerciserBackup" in line or "exerciseId" in line or "madeAt" in line]
    check("Nothing of the contents is logged", len(log) > 1000 and not leaked, f"{len(log)} characters of log. {leaked[:3]}")


def backup_cut_off():
    """Android ends the app while the user is choosing where to save."""
    empty_downloads()
    fresh()
    add("Plank", Minutes=0, Seconds=20)
    tap("Settings")
    tap("Save a backup", scroll=True)
    to_downloads()
    pid = sh(f"pidof {APP}")
    sh(f"su 0 kill -9 {pid}")
    time.sleep(2)
    check("The app was ended while choosing", sh(f"pidof {APP}") != pid)
    press_save()
    time.sleep(6)
    picture("after-cut-off")
    print("In front:", in_front(), "files:", files())
    if not any(APP in each for each in in_front()):
        launch()
    tap("Settings", seconds=90)
    wait_for("Your last backup wasn't saved*", scroll=True)
    check("Settings says that it wasn't saved", True)
    picture("cut-off")
    if file_name() in files():
        open_restore()
        choose_backup(file_name())
        found, _ = any_of("This backup is damaged*", "This file isn't*", "The file couldn't*", "Replace everything")
        check("What is left of it is refused", found == "This backup is damaged*", f"{found}, {len(read_file(file_name()))} characters")
        tap("Cancel")
    tap("Today")
    wait_for("Start workout")
    check("The plan is still there", any(each.startswith("Plank, ") for each in shown()))


def fill_storage(leaving):
    """Leaves this many kilobytes free."""
    for number in range(4):
        free = int(sh("df -k /data | tail -1").split()[3])
        if free > leaving:
            print(free, sh(f"fallocate -l {free - leaving}K /data/local/tmp/fill{number}"))
    print(sh("df -k /data"))


def large_backup(data):
    """The same with thousands of long Exercises, about 6 MB."""
    first = data["exercises"][0]
    start = data["nextExerciseId"]
    more = [{**first, "id": start + n, "name": f"Exercise {n}", "description": f"{n} " + "long " * 400} for n in range(3000)]
    data = {**data, "exercises": data["exercises"] + more, "nextExerciseId": start + len(more)}
    text = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    checksum = zlib.crc32(text.encode("utf-16-le"))
    return f'{{"exerciserBackup":1,"madeOn":"{local()[:10]}","madeAt":"09:00","checksum":{checksum},"data":{text}}}'


def backup_no_space():
    """A large backup, too, so that there can be room for the file but not for what goes in it."""
    empty_downloads()
    fresh()
    add("Plank", Minutes=0, Seconds=20)
    tap("Settings")
    save_backup()
    wait_for("✓ Saved*", scroll=True)
    small = file_name()
    open("large.json", "w").write(large_backup(check_file("A backup to make a large one of", small)))
    print(adb("push", "large.json", f"{DOWNLOADS}/large.json").decode())
    sh(f"am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://{DOWNLOADS}/large.json; rm '{DOWNLOADS}/{small}'")
    time.sleep(3)
    open_restore()
    choose_backup("large.json")
    tap("Replace everything", seconds=60)
    if any_of("All restored", "Allow", seconds=60)[0] == "Allow":
        tap("Allow")
    tap("Go to today", seconds=60)
    wait_for("Start workout")
    check("A backup of 6 MB can be restored", True, f"{len(read_file('large.json'))} characters")
    sh(f"rm {DOWNLOADS}/large.json")
    for attempt in range(1, 9):
        save_without_space(attempt)
    launch()
    tap("Settings")
    save_backup()
    wait_for("✓ Saved*", scroll=True)
    check_file("With space again it is saved", file_name())


def save_without_space(attempt):
    print("Attempt", attempt)
    launch()
    tap("Settings")
    pid = sh(f"pidof {APP}")
    sh("logcat -c; logcat -b events -c")
    try:
        tap("Save a backup", scroll=True)
        to_downloads()
        fill_storage(leaving=3000)
        press_save()
        time.sleep(8)
        print("After SAVE:", in_front(), "process", pid, "now", sh(f"pidof {APP}"), "files", files())
        stayed = any(APP in each for each in in_front())
        check(f"The app is back after saving without space, {attempt}", stayed and sh(f"pidof {APP}") == pid, in_front())
        if stayed:
            found, _ = any_of("Not saved: there isn't*", "Not saved: something*", "Nothing was saved.", "✓ Saved*", "The file couldn't*", "Your last*", seconds=60, scroll=True)
            check(f"It says that there isn't enough space, {attempt}", found == "Not saved: there isn't*", found)
        else:
            picture(f"gone-{attempt}")
            print("EXITS", sh(f"dumpsys activity exit-info {APP} | head -40"))
            print("EVENTS", sh("logcat -d -b events | grep -E 'am_kill|am_proc_died|am_finish|am_destroy|wm_finish|wm_destroy|am_crash|am_low|wm_task|force_stop' | tail -40"))
            print("LOG", sh(f"logcat -d -v time | grep -iE '{APP}|{pid}|documentsui|lowmemory|storage|ENOSPC|No space' | tail -80"))
        left = files()
        crashed = "android.process.media" in sh("logcat -d -b events | grep am_crash")
        if left and crashed:
            # Then Android has also taken back the app's access to the file, so nothing can delete it
            print("Android's Downloads crashed on the full storage, and left the file", left)
            size = len(read_file(left[0]))
            check(f"What remains isn't a whole backup, {attempt}", size < 6_000_000, f"{size} characters")
        else:
            check(f"No file remains, {attempt}", not left, left)
        if left:
            print("LEFT", sh(f"ls -l {DOWNLOADS}; df -k /data"))
            print("LOG", sh("logcat -d -v time | grep -iE 'MediaProvider|documentsui|ExternalStorage|DownloadStorage|SQLite|ENOSPC|No space|disk full' | tail -60"))
            empty_downloads()
    finally:
        sh("rm -f /data/local/tmp/fill*")


def backup_without_activities():
    """With "Don't keep activities" Android drops the app's screen as soon as the picker covers it."""
    empty_downloads()
    fresh()
    sh("settings put global always_finish_activities 1")
    reboot()  # Android only reads this setting when it starts
    unlock()
    try:
        launch()
        wait_for("Add exercise", seconds=120)
        add("Plank", Minutes=0, Seconds=20)
        tap("Settings")
        tap("Save a backup", scroll=True)
        to_downloads()
        kept = re.findall(rf".*{APP}/\.MainActivity.*", sh("dumpsys activity activities"))
        states = re.findall(r"state=(\w+)", " ".join(sh(f"dumpsys activity activities | grep -A25 '{APP}/.MainActivity'").splitlines()))
        print("MainActivity while choosing:", kept[:3], states[:4])
        check("Android dropped the app's screen", "DESTROYED" in states or not kept, states[:4])
        press_save()
        time.sleep(8)
        picture("without-activities")
        print("In front:", in_front(), shown())
        check("The file is there", files() == [file_name()], files())
        check_file("It is whole all the same", file_name())
        check("The app is still running", any(APP in each for each in in_front()), in_front())
    finally:
        sh("settings put global always_finish_activities 0")


PARTS = {
    "gps": [smoke, gps_run, gps_refused, gps_without_fix],
    "reminders": [reminders, reminders_refused],
    "backup": [backup, backup_cut_off, backup_without_activities],
    "space": [backup_no_space],
    # The clock is the host's after a restart, so change it only after that
    "clock": [reminders_restart, reminders_time_zone, reminders_evening],
}
main_button = None

print(adb("install", sys.argv[1]).decode())
sh("settings put global auto_time 0; settings put global auto_time_zone 0; wm density 480")  # 360 by 800, a common size
time.sleep(3)
width, height = map(int, re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1])
print("It is", sh("date"))
for scenario in PARTS[sys.argv[2]]:
    print(f"\n==== {scenario.__name__} ====")
    began = time.time()
    sh("logcat -b crash -c")
    try:
        scenario()
    except Exception as error:
        traceback.print_exc(file=sys.stdout)
        failures.append(f"{scenario.__name__} stopped: {error}")
    check(f"No crash in {scenario.__name__}", not crashes(), crashes())
    print(f"took {time.time() - began:.0f} s")
if failures:
    sys.exit(f"FAILED: {failures}")
print("ALL GOOD")
