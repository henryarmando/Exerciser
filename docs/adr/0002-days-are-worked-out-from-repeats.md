# Days are worked out from Repeats, and changed days are stored whole

A repeating Workout Item is stored once, in parts that each start on a day, and any day's Workout is worked out from those when it is needed. Only a day with items of its own, or one changed by hand, is stored, as a complete Workout with copies of its repeating items. When a repeating item changes for "this and future days", each stored day from then on is compared with what it would have been: whatever is still the same follows the change, and whatever differs was changed on purpose and stays.

This keeps the list of one day as simple as it was before Repeats, means that nothing before the day of a change can alter, and stores nothing as days go by. The cost is that a day changed by hand to exactly what it already was isn't seen as changed.

## Considered Options

- **Storing every future day**: rejected, because a Repeat without an end has no last day to store.
- **Storing only each day's differences**: rejected, because order, Rests and items of that day alone all depend on each other, and every screen would have to put them together.
