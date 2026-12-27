# Exerciser

A personal Android app for planning workouts, doing them with guided timers, and seeing progress over time. It works offline and keeps all of its data on the phone.

## Install or update

On your Android phone, open the [latest release](https://github.com/henryarmando/Exerciser/releases/latest), download the `.apk` file and open it. Android asks once for permission to install apps from your browser. Install newer versions the same way, over the old one: your data is kept.

If Android says "There was a problem parsing the package", the download was probably cut short. Delete the file and download it again.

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
- `src/plan` is the Workout of each day: its items, their order, its time and how long it takes. `repeat.ts` is one item that Repeats, and `plan.ts` works out any day from those and from what was changed by hand.
- `src/amounts` turns stored amounts into words, and typed ones into stored amounts.
- `src/streak` works out the Streak from history, under the Streak Rule in force on each day.
- `src/settings` is what the user chose in Settings.
- `src/data` is what the app keeps, and its version. `backup.ts` turns all of it into a file and back, and `checkData.ts` decides whether a file is safe to restore.
- `src/screens` and `src/look` are the five tabs and the Modern look they share.
- `tests` uses the whole app through the screen, on the fake phone in `fakePhone.ts`. Start from `app.test.tsx`.

The words used in the app and its code are defined in [GLOSSARY.md](GLOSSARY.md).

## Releasing

Raise `version` in `package.json` (`npm version patch --no-git-tag-version`) and merge it to `main`. The Release workflow builds and signs the app, installs it over the previous release on an emulator to check that saved data is kept, and then publishes it. It does nothing if that version is already released.

Signing needs a [key that the repository's owner adds once](docs/signing-key.md).
