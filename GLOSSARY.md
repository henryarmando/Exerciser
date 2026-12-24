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
The ordered list of **Workout Items** planned for one calendar day. A day has at most one.
_Avoid_: Routine, session

**Workout Item**:
One entry in a **Workout**: either an **Exercise** with a target, or a **Rest**.
_Avoid_: Step, exercise (for the planned entry)

**Rest**:
A timed pause planned as a **Workout Item**. It is not an **Exercise** and has no **Category**.
_Avoid_: Break, rest day

**Any Time**:
The state of a **Workout** that has no set time of day.

### Doing

**Session**:
The record of what the user actually did when carrying out a **Workout**.
_Avoid_: Workout (for the performed record), log

**Ended Early**:
A **Session** the user chose to stop before its last **Workout Item**. It still counts as a **Workout Day** if at least one **Exercise** was finished.
_Avoid_: Failed, cancelled, incomplete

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
