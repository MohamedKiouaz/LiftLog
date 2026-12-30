import { useServices } from '@/components/app-shell/services-provider';
import { useAppSelector } from '@/store';
import { selectActiveProgram } from '@/store/program';
import { selectActiveSession, selectExercises, selectMuscles, selectSessionsRevision } from '@/store/stored-sessions';
import { widgetSnapshotOf } from '@/store/widgets/widget-snapshot';
import { translateExerciseMeta } from '@/utils/exercise-meta';
import { LocalDate } from '@js-joda/core';
import { readPerformances, readSessionsBetween } from '@liftlog/database/sessions';
import { indexDescriptorsByName } from '@liftlog/models/exercise-descriptor-index';
import { useTranslate } from '@tolgee/react';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { updateWidgets } from '~/modules/native-lib/src/LiftLogWidgetModule';

/** Keeps the Android home screen widgets in step with your workouts and plan. */
export function useWidgetSnapshot() {
  const { db } = useServices();
  const { t } = useTranslate();
  const revision = useAppSelector(selectSessionsRevision);
  const upcoming = useAppSelector((x) => x.program.upcomingSessions);
  const plan = useAppSelector(selectActiveProgram);
  const activeSession = useAppSelector(selectActiveSession);
  const exercises = useAppSelector(selectExercises);
  const allMuscles = useAppSelector(selectMuscles);
  const firstDayOfWeek = useAppSelector((x) => x.settings.firstDayOfWeek);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }
    const handle = requestIdleCallback(() => {
      const today = LocalDate.now();
      updateWidgets(
        widgetSnapshotOf({
          sessions: readSessionsBetween(db, today.minusDays(400), today),
          performances: readPerformances(db),
          nextSession: upcoming.unwrapOr([])[0],
          activeSession,
          planSessions: plan.sessions,
          descriptors: indexDescriptorsByName(exercises),
          allMuscles,
          firstDayOfWeek,
          today,
          muscleLabel: (muscle) => translateExerciseMeta(t, 'muscle', muscle),
        }),
      );
    });
    return () => cancelIdleCallback(handle);
  }, [db, revision, t, upcoming, plan, activeSession, exercises, allMuscles, firstDayOfWeek]);
}
