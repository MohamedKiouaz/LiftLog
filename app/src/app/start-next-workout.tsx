import { useStartWorkoutWithConfirmation } from '@/hooks/useStartWorkoutWithConfirmation';
import { useAppSelector } from '@/store';
import { selectActiveSession } from '@/store/stored-sessions';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

const loadTimeoutMs = 5000;

/** Opened by the home screen widgets: resumes the workout in progress, or starts the next one in the plan. */
export default function StartNextWorkoutPage() {
  const { dismissTo } = useRouter();
  const activeSession = useAppSelector(selectActiveSession);
  const next = useAppSelector((x) => x.program.upcomingSessions).unwrapOr([])[0];
  const { start, startNew } = useStartWorkoutWithConfirmation();
  const isHandled = useRef(false);

  // A cold start opens this page before the next workout is loaded.
  useEffect(() => {
    if (isHandled.current) {
      return;
    }
    if (!activeSession && !next) {
      const timeout = setTimeout(() => dismissTo('/(tabs)/(session)'), loadTimeoutMs);
      return () => clearTimeout(timeout);
    }
    isHandled.current = true;
    dismissTo('/(tabs)/(session)');
    if (activeSession) {
      start(activeSession);
    } else if (next) {
      startNew(next);
    }
  });

  return null;
}
