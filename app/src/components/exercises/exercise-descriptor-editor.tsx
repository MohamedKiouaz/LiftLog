import { FormPage } from '@/components/layout/form-page';
import ExerciseMuscleSelector from '@/components/exercises/exercise-muscle-selector';
import { WordSuggestions } from '@/components/exercises/word-suggestions';
import { spacing } from '@/hooks/useAppTheme';
import { useOnDismiss } from '@/hooks/useOnDismiss';
import { ExerciseDescriptor } from '@liftlog/models/exercise-models';
import { useAppSelector, useAppSelectorWithArg } from '@/store';
import { selectExerciseById, setFilteredExerciseIds, updateExercise } from '@/store/stored-sessions';
import { useTranslate } from '@tolgee/react';
import { Href, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SegmentedGroup } from '@/components/foundation/segmented-list';
import { SegmentedListTextInput } from '@/components/foundation/segmented-list-text-input';
import { useDispatch } from 'react-redux';

export function getExerciseDescriptorEditorHref(exerciseId: string, opts?: { isNew?: boolean }): Href {
  return `/exercise-descriptor-editor?exerciseId=${encodeURIComponent(exerciseId)}${opts?.isNew ? '&isNew=1' : ''}`;
}

export function ExerciseDescriptorEditor(props: { exerciseId: string; isNew?: boolean }) {
  const { t } = useTranslate();
  const dispatch = useDispatch();
  const { dismiss } = useRouter();
  const saved = useAppSelectorWithArg(selectExerciseById, props.exerciseId);
  const filteredExerciseIds = useAppSelector((s) => s.storedSessions.filteredExerciseIds);
  const emptyExercise: ExerciseDescriptor = {
    name: t('exercise.new_default_name.label'),
    category: '',
    equipment: null,
    force: null,
    instructions: '',
    level: 'beginner',
    mechanic: null,
    muscles: [],
  };
  const exercise = saved ?? (props.isNew ? emptyExercise : undefined);
  const [draft, setDraft] = useState<ExerciseDescriptor>();
  const [isNaming, setIsNaming] = useState(false);
  const shown = draft ?? exercise;

  const update = (changes: Partial<ExerciseDescriptor>) => {
    if (shown) {
      setDraft({ ...shown, ...changes });
    }
  };

  useOnDismiss(() => {
    if (draft && exercise) {
      dispatch(updateExercise({ id: props.exerciseId, exercise: draft }));
      if (!saved) {
        dispatch(setFilteredExerciseIds([props.exerciseId, ...filteredExerciseIds]));
      }
    }
  });

  const hasExercise = !!exercise;
  useEffect(() => {
    if (!hasExercise) {
      dismiss();
    }
  }, [hasExercise, dismiss]);

  return (
    <FormPage
      title={props.isNew ? t('exercise.add.title') : t('exercise.edit.title')}
      avoidKeyboard
      keyboardShouldPersistTaps="handled"
    >
      {shown && (
        <>
          <SegmentedGroup>
            <View>
              <SegmentedListTextInput
                label={t('exercise.name.label')}
                value={shown.name}
                onChangeText={(name) => update({ name })}
                selectTextOnFocus={props.isNew}
                onFocus={() => setIsNaming(true)}
                onBlur={() => setIsNaming(false)}
                autoCapitalize="words"
                autoCorrect={false}
                testID="exercise-name-input"
              />
              {isNaming && (
                <WordSuggestions
                  text={shown.name}
                  onChangeText={(name) => update({ name })}
                  style={{ marginHorizontal: spacing[4], marginBottom: spacing[3] }}
                />
              )}
            </View>
            <SegmentedListTextInput
              label={t('generic.instructions.label')}
              value={shown.instructions}
              onChangeText={(instructions) => update({ instructions })}
              multiline
              testID="exercise-instructions-input"
            />
          </SegmentedGroup>
          <ExerciseMuscleSelector
            muscles={shown.muscles}
            secondaryMuscles={shown.secondaryMuscles ?? []}
            onChange={(muscles, secondaryMuscles) => update({ muscles, secondaryMuscles })}
            showMuscleMap
          />
        </>
      )}
    </FormPage>
  );
}
