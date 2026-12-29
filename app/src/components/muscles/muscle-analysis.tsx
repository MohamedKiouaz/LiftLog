import { indexDescriptorsByName } from '@liftlog/models/exercise-descriptor-index';
import { FormPage } from '@/components/layout/form-page';
import EmptyInfo from '@/components/foundation/empty-info';
import { SegmentedList } from '@/components/foundation/segmented-list';
import { SegmentedListLink } from '@/components/foundation/segmented-list-link';
import { MuscleMap } from '@/components/muscles/muscle-map';
import { MuscleLevelList } from '@/components/muscles/muscle-level-list';
import { getExerciseDescriptorEditorHref } from '@/components/exercises/exercise-descriptor-editor';
import { spacing, useAppTheme } from '@/hooks/useAppTheme';
import { useAppSelector, useAppSelectorWithArg } from '@/store';
import { selectProgram } from '@/store/program';
import { selectExercises, selectMuscles, updateExercise } from '@/store/stored-sessions';
import { analyseMuscleVolume, plannedExerciseSets, UnmatchedExercise } from '@/utils/muscle-volume';
import { toKeySegment } from '@/utils/exercise-meta';
import { uuid } from '@liftlog/models/utils/uuid';
import { useTranslate } from '@tolgee/react';
import { Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from '@/components/foundation/app-text';
import { Chip } from '@/components/foundation/chip';
import { useDispatch } from 'react-redux';

export function getMuscleAnalysisHref(programId: string): Href {
  return `/muscle-analysis?programId=${encodeURIComponent(programId)}`;
}

export function MuscleAnalysis(props: { programId: string }) {
  const { t } = useTranslate();
  const { colors } = useAppTheme();
  const dispatch = useDispatch();
  const { push } = useRouter();
  const program = useAppSelectorWithArg(selectProgram, props.programId);
  const exercises = useAppSelector(selectExercises);
  const allMuscles = useAppSelector(selectMuscles);
  const [sessionIndex, setSessionIndex] = useState<number>();
  const [selection, setSelection] = useState<{ muscle: string; fromMap: boolean }>();

  const sessions =
    sessionIndex === undefined ? program.sessions : program.sessions.slice(sessionIndex, sessionIndex + 1);
  const planned = plannedExerciseSets(sessions);
  const analysis = analyseMuscleVolume(planned, indexDescriptorsByName(exercises), allMuscles);
  const topSets = analysis.muscles[0]?.sets ?? 0;
  const intensities = Object.fromEntries(analysis.muscles.map((m) => [m.muscle, topSets ? m.sets / topSets : 0]));

  // The row for a muscle pressed on the map may be far down the list, so it moves up next to the map.
  const listedMuscles = selection?.fromMap
    ? [
        ...analysis.muscles.filter((m) => m.muscle === selection.muscle),
        ...analysis.muscles.filter((m) => m.muscle !== selection.muscle),
      ]
    : analysis.muscles;

  const toggleMuscle = (muscle: string, fromMap: boolean) =>
    setSelection(selection?.muscle === muscle ? undefined : { muscle, fromMap });

  const pressMuscleOnMap = (muscleKey: string) => {
    const pressed = analysis.muscles.find((m) => toKeySegment(m.muscle) === muscleKey);
    if (pressed) {
      toggleMuscle(pressed.muscle, true);
    }
  };

  const editExercise = (exercise: UnmatchedExercise) => {
    if (exercise.exerciseId) {
      push(getExerciseDescriptorEditorHref(exercise.exerciseId));
      return;
    }
    const id = uuid();
    dispatch(
      updateExercise({
        id,
        exercise: {
          name: exercise.name,
          category: '',
          equipment: null,
          force: null,
          instructions: '',
          level: 'beginner',
          mechanic: null,
          muscles: [],
        },
      }),
    );
    push(getExerciseDescriptorEditorHref(id));
  };

  return (
    <FormPage title={t('plan.muscle_analysis.title')}>
      {program.sessions.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -spacing.pageHorizontalMargin }}
          contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing.pageHorizontalMargin }}
        >
          <Chip mode="outlined" selected={sessionIndex === undefined} onPress={() => setSessionIndex(undefined)}>
            {t('plan.muscle_analysis.whole_plan.label')}
          </Chip>
          {program.sessions.map((session, index) => (
            <Chip mode="outlined" key={index} selected={sessionIndex === index} onPress={() => setSessionIndex(index)}>
              {session.name}
            </Chip>
          ))}
        </ScrollView>
      )}
      {planned.length ? (
        <>
          <MuscleMap
            intensities={intensities}
            selectedMuscle={selection?.muscle}
            onPressMuscle={pressMuscleOnMap}
            style={{ width: 360, maxWidth: '100%', alignSelf: 'center' }}
          />
          <AppText variant="labelMedium" style={{ alignSelf: 'flex-end', color: colors.onSurfaceVariant }}>
            {t('plan.muscle_analysis.sets_per_cycle.label')}
          </AppText>
          <MuscleLevelList
            muscles={listedMuscles}
            intensities={intensities}
            selectedMuscle={selection?.muscle}
            onPressMuscle={(muscle) => toggleMuscle(muscle, false)}
          />
          {analysis.unmatchedExercises.length > 0 && (
            <View style={{ gap: spacing[2] }}>
              <AppText variant="titleSmall">{t('plan.muscle_analysis.unmatched.title')}</AppText>
              <AppText variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>
                {t('plan.muscle_analysis.unmatched.subtitle')}
              </AppText>
              <SegmentedList
                items={analysis.unmatchedExercises}
                itemKey={(exercise) => exercise.name}
                renderItem={(exercise) => (
                  <SegmentedListLink label={exercise.name} onPress={() => editExercise(exercise)} />
                )}
              />
            </View>
          )}
        </>
      ) : (
        <EmptyInfo style={{ marginTop: spacing[8] }}>
          <AppText>{t('plan.muscle_analysis.empty.body')}</AppText>
        </EmptyInfo>
      )}
    </FormPage>
  );
}
