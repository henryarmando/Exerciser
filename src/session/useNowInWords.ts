import { onTimer } from '../amounts/amounts';
import { secondsLeft } from './session';
import { useSession, useSessionTime } from './SessionContext';
import { nameOf } from './words';

/** What goes on behind a screen that opened over the Session: "Rest, 0:42 left" */
export function useNowInWords() {
  const { session } = useSession();
  const now = useSessionTime();
  if (!session) return 'Your workout is over';
  const name = nameOf(session, session.part);
  if (session.pausedAt !== null) return `${name}, paused`;
  const left = secondsLeft(session, now);
  if (session.part.kind === 'held') return 'Waiting until you are ready';
  return left === null ? `Now: ${name}` : `${name}, ${onTimer(Math.ceil(left))} left`;
}
