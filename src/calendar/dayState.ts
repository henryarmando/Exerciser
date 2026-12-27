import type { SavedData } from '../data/savedData';
import type { Day } from '../plan/day';
import { planIn, workoutOn } from '../plan/plan';
import { hasFinishedExercise, hasResults, sessionIn } from '../session/session';

export type DayState = 'planned' | 'inProgress' | 'completed' | 'endedEarly' | 'nothingFinished' | 'missed' | 'nothing';

/** Also what a screen reader says, so they never depend on a mark or its colour. */
export const dayStates: Record<DayState, string> = {
  planned: 'Planned',
  inProgress: 'In progress',
  completed: 'Completed',
  endedEarly: 'Ended early',
  /** Carried out to the end, but no Exercise was. It isn't Missed, because there was a Session. */
  nothingFinished: 'No exercise finished',
  missed: 'Missed',
  nothing: 'Nothing planned',
};

/** With several Workouts, a day is as good as the best of them, so adding one never takes anything away. */
const BEST_FIRST: DayState[] = ['inProgress', 'completed', 'endedEarly', 'planned', 'nothingFinished', 'missed'];

/** The slots of a day's Workouts: those that are planned, and those that were done. */
export function slotsOn({ plans, sessions, sessionInProgress }: SavedData, day: Day): number[] {
  const slots = [
    ...plans.flatMap((plan, slot) => (workoutOn(plan, day) ? [slot] : [])),
    ...(sessions[day] ?? []).map(({ slot }) => slot),
    ...(sessionInProgress?.day === day ? [sessionInProgress.slot] : []),
  ];
  return [...new Set(slots)].sort((a, b) => a - b);
}

/** Where another Workout can go. */
export function freeSlotOn(data: SavedData, day: Day): number {
  const taken = slotsOn(data, day);
  let slot = 0;
  while (taken.includes(slot)) slot++;
  return slot;
}

/** The one place that decides how a day went, or is going to. */
export function dayStateOf(data: SavedData, day: Day, today: Day): DayState {
  const states = slotsOn(data, day).map((slot) => workoutStateOf(data, day, slot, today));
  return BEST_FIRST.find((state) => states.includes(state)) ?? 'nothing';
}

/** The same for one of its Workouts. */
export function workoutStateOf(data: SavedData, day: Day, slot: number, today: Day): DayState {
  const { sessionInProgress } = data;
  if (sessionInProgress?.day === day && sessionInProgress.slot === slot) return 'inProgress';
  const isPlanned = workoutOn(planIn(data, slot), day) !== undefined;
  const isOver = day < today;

  const session = sessionIn(data.sessions, day, slot);
  // After one in which nothing at all was done, Today still offers to start the Workout
  const canStartAgain = session && !hasResults(session) && isPlanned && !isOver;
  if (session && !canStartAgain) {
    if (session.endedEarly) return 'endedEarly';
    return hasFinishedExercise(session) ? 'completed' : 'nothingFinished';
  }
  if (!isPlanned) return 'nothing';
  return isOver ? 'missed' : 'planned';
}
