# Several Workouts a day are separate plans, side by side

A day can have several Workouts. Each has a slot, counted from 0, and each slot has a whole plan of its own: its own changed days, repeating items and usual times. A Session is stored with the slot it carried out, so each Workout has at most one. A Session that nobody planned takes the first free slot.

This leaves all rules for one plan exactly as they were, including how Repeats and changed days work together (ADR 0002). Data from before has everything in the first slot. The cost is that an item can't be moved from one Workout to another, and that slots say nothing about order: screens sort Workouts by their time, and number those without one.

## Considered Options

- **One list a day, in which each Session takes what is left**: rejected, because a morning and an evening Workout couldn't have their own time and reminder.
- **Putting the Workout into each item**: rejected, because order, Rests and times of one Workout would have to be picked out of a shared list at every step.
