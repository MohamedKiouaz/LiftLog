import { AppText } from '@/components/foundation/app-text';
import { Chip } from '@/components/foundation/chip';
import { NativeIconButton } from '@/components/foundation/native-icon-button';
import { SearchField } from '@/components/foundation/search-field';
import { SegmentedList, SegmentListFormElement } from '@/components/foundation/segmented-list';
import { fuzzyMatchScore } from '@/components/exercises/exercise-fuzzy-match';
import { spacing } from '@/hooks/useAppTheme';
import { selectExercises, updateExercise } from '@/store/stored-sessions';
import { useAppSelector } from '@/store';
import { translateExerciseMeta } from '@/utils/exercise-meta';
import { getMuscleRole, MuscleRole, sortExercisesForMuscle, toggleMuscleRole } from '@/utils/muscle-roles';
import { ExerciseSets } from '@/utils/muscle-volume';
import CloseIcon from '@expo/material-symbols/close.xml';
import { DescriptorIndex, getExerciseNameKey, indexDescriptorsByName } from '@liftlog/models/exercise-descriptor-index';
import { newExerciseDescriptor } from '@liftlog/models/exercise-models';
import { uuid } from '@liftlog/models/utils/uuid';
import { useTranslate } from '@tolgee/react';
import { useState } from 'react';
import { View } from 'react-native';
import { useDispatch } from 'react-redux';

export function MuscleExerciseList(props: {
  muscle: string;
  sets: number;
  exercises: ExerciseSets[];
  onClose: () => void;
  onSearchFocusChange: (focused: boolean) => void;
}) {
  const { muscle, exercises } = props;
  const { t } = useTranslate();
  const dispatch = useDispatch();
  const index = indexDescriptorsByName(useAppSelector(selectExercises));
  const [searchText, setSearchText] = useState('');
  // Kept from when the muscle was opened, so that a row stays in place when its role changes.
  const [order] = useState(() => orderKeys(exercises, index, muscle));

  const position = ({ name }: ExerciseSets) => order.get(getExerciseNameKey(name)) ?? order.size;
  const shown = exercises
    .filter(({ name }) => !searchText.trim() || fuzzyMatchScore(searchText, name) !== null)
    .sort((a, b) => position(a) - position(b));

  const setCount = (sets: number) =>
    t(sets === 1 ? 'plan.muscle_analysis.sets.one' : 'plan.muscle_analysis.sets.other', {
      count: sets.toLocaleString(),
    });

  const toggleRole = (name: string, role: MuscleRole) => {
    const entry = index.get(getExerciseNameKey(name));
    const exercise = toggleMuscleRole(entry?.descriptor ?? newExerciseDescriptor(name), muscle, role);
    dispatch(updateExercise({ id: entry?.id ?? uuid(), exercise }));
  };

  return (
    <View style={{ gap: spacing[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <AppText variant="titleLarge" style={{ flex: 1 }}>
          {translateExerciseMeta(t, 'muscle', muscle)}
        </AppText>
        <AppText variant="labelLarge" color="onSurfaceVariant" testID="muscle-sets">
          {setCount(props.sets)}
        </AppText>
        <NativeIconButton
          icon={CloseIcon}
          systemImage="xmark"
          label={t('generic.close.button')}
          onPress={props.onClose}
          testID="muscle-close"
        />
      </View>
      <SearchField
        value={searchText}
        onChangeText={setSearchText}
        onFocus={() => props.onSearchFocusChange(true)}
        onBlur={() => props.onSearchFocusChange(false)}
        autoCorrect={false}
        testID="muscle-exercise-search"
      />
      <SegmentedList
        items={shown}
        itemKey={({ name }) => name}
        renderItem={({ name, sets }) => {
          const role = getMuscleRole(index.get(getExerciseNameKey(name))?.descriptor, muscle);
          return (
            <SegmentListFormElement
              label={name}
              supportingText={setCount(sets)}
              action={
                <View
                  style={{
                    flexDirection: 'row',
                    gap: spacing[2],
                    paddingInlineStart: spacing[2],
                    paddingInlineEnd: spacing[3],
                  }}
                >
                  {(['primary', 'secondary'] as const).map((option) => (
                    <Chip
                      key={option}
                      mode="outlined"
                      selected={role === option}
                      onPress={() => toggleRole(name, option)}
                      testID={`muscle-role-${option}`}
                    >
                      {t(
                        option === 'primary'
                          ? 'plan.muscle_analysis.primary.label'
                          : 'plan.muscle_analysis.secondary.label',
                      )}
                    </Chip>
                  ))}
                </View>
              }
            />
          );
        }}
      />
    </View>
  );
}

function orderKeys(exercises: ExerciseSets[], index: DescriptorIndex, muscle: string) {
  return new Map(sortExercisesForMuscle(exercises, index, muscle).map((x, i) => [getExerciseNameKey(x.name), i]));
}
