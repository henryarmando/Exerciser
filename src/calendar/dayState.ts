import type { SavedData } from '../data/savedData';
import type { Day } from '../plan/day';
import { workoutOn } from '../plan/usePlan';
import { hasFinishedExercise, hasResults } from '../session/session';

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

/** The one place that decides how a day went, or is going to. */
export function dayStateOf(data: SavedData, day: Day, today: Day): DayState {
  if (data.sessionInProgress?.day === day) return 'inProgress';
  const isPlanned = workoutOn(data, day) !== undefined;
  const isOver = day < today;

  const session = data.sessions[day];
  // After one in which nothing at all was done, Today still offers to start the Workout
  const canStartAgain = session && !hasResults(session) && isPlanned && !isOver;
  if (session && !canStartAgain) {
    if (session.endedEarly) return 'endedEarly';
    return hasFinishedExercise(session) ? 'completed' : 'nothingFinished';
  }
  if (!isPlanned) return 'nothing';
  return isOver ? 'missed' : 'planned';
}
