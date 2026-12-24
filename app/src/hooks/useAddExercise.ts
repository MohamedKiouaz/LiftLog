import { useServices } from '@/components/app-shell/services-provider';
import { readLatestExercises } from '@liftlog/database/sessions';
import { CardioExerciseBlueprint, ProgressionKey, WeightedExerciseBlueprint } from '@liftlog/models/blueprint-models';
import { deloadExercise } from '@liftlog/models/deload';
import { ExerciseDescriptor } from '@liftlog/models/exercise-models';
import { RecordedWeightedExercise } from '@liftlog/models/session-models';
import { nextRecordedExercise } from '@/services/session-service';
import { useAppSelector, useAppSelectorWithArg } from '@/store';
import { showSnackbar } from '@/store/app';
import { selectSession, updateStoredSession } from '@/store/stored-sessions';
import { useTranslate } from '@tolgee/react';
import { useDispatch } from 'react-redux';

/**
 * Adds an exercise to a session, set up the way it was last performed when `lastPerformedAs` is given. Takes the
 * place of the exercise at `replaceIndex`, or follows it once it has logged sets to keep.
 */
export function useAddExercise(sessionId: string, replaceIndex?: number) {
  const { db } = useServices();
  const { t } = useTranslate();
  const dispatch = useDispatch();
  const settings = useAppSelector((x) => x.settings);
  const session = useAppSelectorWithArg(selectSession, sessionId);

  return ({ name, category }: ExerciseDescriptor, lastPerformedAs: ProgressionKey | undefined) => {
    const weightUnit = settings.useImperialUnits ? 'pounds' : 'kilograms';
    const replaced = replaceIndex === undefined ? undefined : session?.recordedExercises[replaceIndex];
    const swapped = replaced?.isStarted ? undefined : replaced;
    const supersetWithNext = replaced instanceof RecordedWeightedExercise && replaced.blueprint.supersetWithNext;

    const last = lastPerformedAs && readLatestExercises(db, [lastPerformedAs])[lastPerformedAs];
    const empty = category === 'cardio' ? CardioExerciseBlueprint.empty() : WeightedExerciseBlueprint.empty();
    const previous = last?.blueprint ?? empty.with({ name });
    const blueprint = previous instanceof WeightedExerciseBlueprint ? previous.with({ supersetWithNext }) : previous;
    let added = nextRecordedExercise(blueprint, last, weightUnit);
    if (added instanceof RecordedWeightedExercise && session?.deload) {
      added = deloadExercise(added, {
        style: settings.deloadStyle,
        weightPercent: settings.deloadWeightPercent,
        setsPercent: settings.deloadSetsPercent,
      });
    }

    const place = <TItem>(items: readonly TItem[], item: TItem) =>
      items.toSpliced(replaced ? replaceIndex! + (swapped ? 0 : 1) : items.length, swapped ? 1 : 0, item);
    dispatch(
      updateStoredSession({
        sessionId,
        update: (s) =>
          s.with({
            blueprint: s.blueprint.with({ exercises: place(s.blueprint.exercises, blueprint) }),
            recordedExercises: place(s.recordedExercises, added),
          }),
      }),
    );
    dispatch(
      showSnackbar({
        text: swapped
          ? t('exercise.replaced.message', { exercise: swapped.blueprint.name, replacement: blueprint.name })
          : t('exercise.added_to_workout.message', { exercise: blueprint.name }),
        action: t('generic.undo.button'),
        onAction: () =>
          dispatch(
            updateStoredSession({
              sessionId,
              update: (s) => {
                const index = s.recordedExercises.findLastIndex((x) => x.blueprint.name === blueprint.name);
                if (s.recordedExercises[index]?.isStarted !== false) {
                  return s;
                }
                return swapped ? s.withExercise(index, swapped) : s.withRemovedExercise(index);
              },
            }),
          ),
      }),
    );
  };
}
