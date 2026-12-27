# Exerciser

A personal fitness app for planning workouts, doing them with guided timers, and seeing progress over time.

## Language

### Planning

**Exercise**:
An activity in the user's library, such as Push-ups or Run, with a name, a description, one **Category** and one or more **Tracking Types**.
_Avoid_: Workout (for a single activity), movement

**Category**:
The group an **Exercise** belongs to: Chest, Legs, Arms, Cardio or Abdomen.

**Tracking Type**:
A way an **Exercise** can be measured: distance, time or reps.
_Avoid_: Unit, metric

**Workout**:
An ordered list of **Workout Items** planned for one calendar day. A day can have several, each with a time and a **Session** of its own.
_Avoid_: Routine, session

**Workout Item**:
One entry in a **Workout**: either an **Exercise** with a target, or a **Rest**.
_Avoid_: Step, exercise (for the planned entry)

**Target**:
What a **Workout Item** asks for: an amount in one of the **Exercise**'s **Tracking Types**, the number of **Sets**, and an optional weight.
_Avoid_: Goal

**Set**:
One round of a **Workout Item**'s **Target** amount. An item has one or more, with a pause between them.
_Avoid_: Round, lap

**Repeat**:
The pattern on which a **Workout Item** recurs: daily, every other day, weekly or monthly, with an optional last day. It belongs to the item, not to the **Workout**. A change to a repeating item is for just one day, or for that day and future ones.
_Avoid_: Schedule, recurrence

**Rest**:
A timed pause planned as a **Workout Item**. It is not an **Exercise** and has no **Category**.
_Avoid_: Break, rest day

**Any Time**:
The state of a **Workout** that has no set time of day.

**GPS run**:
A **Workout Item** measured by distance or time for which GPS measures how far the user goes. It need not be running: a walk or a bike ride is one too.
_Avoid_: Tracked run

### Doing

**Session**:
The record of what the user actually did when carrying out a **Workout**.
_Avoid_: Workout (for the performed record), log

**Result**:
What the user actually achieved for a **Workout Item** in a **Session**, which may differ from its **Target**. An **Exercise** is finished once every **Set** of its **Target** was done, however much was achieved in each. A **GPS run** broken off before its **Target**, by skipping the rest of it or because the **Session** ended, keeps what was measured but isn't finished. One the user completes themselves is.
_Avoid_: Actual, score

**Held**:
The state of a **Session** after a **GPS run**, until the user says they are back where they exercise. What follows starts then.
_Avoid_: Paused, waiting

**Skipped**:
The state of a **Workout Item** the user passed over during a **Session** without doing any of it. It adds nothing to totals. An **Exercise** left partway keeps the **Sets** done, and what GPS measured of a run, and is not Skipped.
_Avoid_: Missed

**Hand-Logged Session**:
A **Session** the user entered afterwards instead of carrying it out with the app. It counts like any other **Session**.
_Avoid_: Manual workout

**Ended Early**:
A **Session** that stopped before its last **Workout Item**, because the user chose to, because the app closed and the user didn't carry on that day, or because its day was over and nothing had happened in it for an hour. It still counts as a **Workout Day** if at least one **Exercise** was finished.
_Avoid_: Failed, cancelled, incomplete

**Missed**:
The state of a **Workout** whose day has passed with no **Session**.
_Avoid_: Skipped, failed

### Consistency

**Workout Day**:
A calendar day with a **Session** in which at least one **Exercise** was finished.

**Rest Day**:
A calendar day without a **Workout Day**, permitted by the **Streak Rule**.
_Avoid_: Rest

**Streak**:
The number of **Workout Days** in the current unbroken run. **Rest Days** do not add to it.

**Streak Rule**:
How often the user must have a **Workout Day** to keep a **Streak**: every day, or every other day, meaning never two days in a row without one.

**Reminder**:
A notification that comes by itself, at the set time of a **Workout** or as the **Evening nudge**.
_Avoid_: Alarm, alert

**Evening nudge**:
The **Reminder** that comes on the evening of a day that would break the **Streak**, unless the day becomes a **Workout Day** first.
_Avoid_: Streak warning

### Progress

**Goal**:
A total the user wants to reach for one **Exercise**, in one **Tracking Type**, within a week, month or year. It restarts every period.
_Avoid_: Target

**Growth**:
The change in an **Exercise**'s total so far this period against the same point in the previous period. Today counts once the **Exercise** was done today. A period that is over is compared whole.
_Avoid_: Progress, trend

**Personal Best**:
The user's best single **Result** for an **Exercise**: most reps in one **Set**, longest time or distance, heaviest weight, or fastest mile or kilometre, which is the average over a whole **Set** of at least that distance. A distance measured with a poor GPS signal counts only once the user corrected or confirmed it.
_Avoid_: Record, PR

### Keeping data

**Backup**:
A file with everything the app keeps, saved by the user wherever they choose. **Restoring** it replaces everything in the app with what it holds.
_Avoid_: Export, import, sync
