# Exerciser

A personal Android app for planning workouts, doing them with guided timers, and seeing progress over time. It works offline and keeps all of its data on the phone.

## Install or update

You need an Android phone.

1. On the phone, open the [latest release](https://github.com/henryarmando/Exerciser/releases/latest).
2. Under "Assets", tap the file that ends in `.apk`. If the browser warns about this kind of file, choose to download it anyway.
3. Open the downloaded file. The first time, Android asks to allow installing apps from your browser: tap "Settings", turn on "Allow from this source" and go back.
4. Tap "Install", or "Update" if you have Exerciser already.

Install newer versions the same way, over the old one. Everything in the app is kept. Don't uninstall the old version first, because that deletes your data.

If Android says "There was a problem parsing the package", the download was probably cut short. Delete the file and download it again.

## A short tour

- **Today** is where the app opens. Tap "Add exercise", choose one and set how much of it to do. Drag exercises and rests by their handles to change the order. "Set a time" adds a reminder. "Add another workout" plans a second one for the same day. "Start workout" guides you through it: timers run by themselves, also with the phone locked, and your music only gets quieter for the beeps.
- **Calendar** shows which days are planned, completed, ended early or missed. Tap a day to plan it, to see what you did, or to log something you did without the app. A small flag marks the days on which you reached a goal, and your goals are summed up under the month.
- **Exercises** is your library. It starts with 25 common ones, and you can change, add or delete any. "Goals and progress" in an exercise shows how it is going.
- **Goals** lists your weekly, monthly and yearly goals and how far you are. Add, change and delete them here.
- **Reports** has your streak, workout time and totals for a day, week, month or year. Tap an exercise there for its charts and personal bests.
- **Settings**, the button with two sliders at the top right of Today, has miles or kilometres, pounds or kilograms, rests, the streak rule, reminders and backups.

For runs and walks outdoors, the phone measures the distance with GPS. Android asks for your location when you start one. Everything else works without it.

Everything stays on your phone, and nothing is copied anywhere by itself. In Settings, "Save a backup" now and then, and keep the file somewhere other than the phone.

To check a new version on a real phone, follow the [phone checklist](docs/phone-checklist.md).

## Development

You need Node 22.

```bash
npm install
npm test             # the automated tests
npm run typecheck
npm run preview      # the app in a browser, for looking at screens
```

- `src/phone` is the phone layer: the only code that touches phone features, behind the interface in `Phone.ts`.
- `modules/locked-phone` is the phone layer's own Android code, for what must keep working with the screen locked, and for reminders. `scripts/make_sounds.py` makes its sounds.
- `modules/backup-files` saves and opens a backup through Android's own file screens.
- `src/reminders` works out every reminder of the next 90 days from the plan and the Streak. The phone only holds them, in `Reminders.kt`.
- `src/session` is doing a Workout. `session.ts` is what a Session is and how it moves on, as plain data and functions. `sessionRunner.ts` carries it out on the phone. Timers are here too, and measuring a run with GPS: `distance.ts` turns readings into metres, and `runMeter.ts` listens for them only during a run and the part right before it, which gives GPS time to find the user.
- `src/exercises` is the library of Exercises, and the ones it starts with.
- `src/plan` is the Workouts of each day, which are kept in slots (see `docs/adr/0003`): its items, their order, its time and how long it takes. `repeat.ts` is one item that Repeats, and `plan.ts` works out any day from those and from what was changed by hand.
- `src/amounts` turns stored amounts into words, and typed ones into stored amounts. `src/text.ts` has the plurals and capitals that all words share.
- `src/calendar` decides what state each day is in, and draws the month.
- `src/streak` works out the Streak from history, under the Streak Rule in force on each day.
- `src/periods` is weeks, months and years. `src/reports` adds up what was done in them, and compares them. `src/goals` is the Goals for them.
- `src/settings` is what the user chose in Settings.
- `src/data` is what the app keeps, and its version. `backup.ts` turns all of it into a file and back, and `checkData.ts` decides whether a file is safe to restore.
- `src/screens` and `src/look` are the screens and the Modern look they share. A screen that is hidden isn't drawn again when data changes, only when it shows: see `Showing.tsx`. Text grows with the phone's text size as far as `Words.tsx` allows.
- `tests` uses the whole app through the screen, on the fake phone in `fakePhone.ts`. Start from `app.test.tsx`.

The words used in the app and its code are defined in [GLOSSARY.md](GLOSSARY.md).

## Releasing

Raise `version` in `package.json` (`npm version patch --no-git-tag-version`) and merge it to `main`. The Release workflow builds and signs the app, installs it over the previous release on an emulator to check that saved data is kept, and then publishes it. It does nothing if that version is already released.

Signing needs a [key that the repository's owner adds once](docs/signing-key.md).
