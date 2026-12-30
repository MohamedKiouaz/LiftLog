import { useStartWorkoutWithConfirmation } from '@/hooks/useStartWorkoutWithConfirmation';
import { useMountEffect } from '@/hooks/useMountEffect';
import { useAppSelector } from '@/store';
import { selectActiveSession } from '@/store/stored-sessions';
import { useRouter } from 'expo-router';

/** Opened by the home screen widgets: resumes the workout in progress, or starts the next one in the plan. */
export default function StartNextWorkoutPage() {
  const { dismissTo } = useRouter();
  const activeSession = useAppSelector(selectActiveSession);
  const next = useAppSelector((x) => x.program.upcomingSessions).unwrapOr([])[0];
  const { start, startNew } = useStartWorkoutWithConfirmation();

  useMountEffect(() => {
    dismissTo('/(tabs)/(session)');
    if (activeSession) {
      start(activeSession);
    } else if (next) {
      startNew(next);
    }
  });

  return null;
}
