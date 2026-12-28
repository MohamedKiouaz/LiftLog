import { NativeButton } from '@/components/foundation/native-button';
import AddIcon from '@expo/material-symbols/add.xml';
import ExerciseSearchAndFilters from '@/components/exercises/exercise-search-and-filters';
import { rankExercises } from '@/components/exercises/rank-exercises';
import { PageList } from '@/components/layout/page-list';
import { ExerciseUsage, readExerciseUsage } from '@liftlog/database/sessions';
import { useAddExercise } from '@/hooks/useAddExercise';
import { spacing } from '@/hooks/useAppTheme';
import { useFormatDate } from '@/hooks/useFormatDate';
import { useSessionsQuery } from '@/hooks/useSessionsQuery';
import { normalizeExerciseName } from '@liftlog/models/blueprint-models';
import { ExerciseDescriptor, newExerciseDescriptor } from '@liftlog/models/exercise-models';
import { useAppSelector, useAppSelectorWithArg } from '@/store';
import { setExerciseSearchResult } from '@/store/app';
import { selectExercises, selectSession, updateExercise } from '@/store/stored-sessions';
import { translateExerciseMeta } from '@/utils/exercise-meta';
import { uuid } from '@liftlog/models/utils/uuid';
import { Instant, LocalDate } from '@js-joda/core';
import { useTranslate } from '@tolgee/react';
import { Stack, useRouter } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';
import { ListItem } from '@/components/foundation/list-item';
import { useDispatch } from 'react-redux';

interface ExerciseSearchProps {
  exerciseName?: string;
  sessionId?: string;
  replaceIndex?: number | undefined;
  onSelect: (exercise: ExerciseDescriptor, usage: ExerciseUsage | undefined) => void;
}

/** Hands the chosen exercise back to the searcher that asked for it. */
export function ExerciseSearchForRequest(props: { requestId: string; exerciseName: string }) {
  const dispatch = useDispatch();
  return (
    <ExerciseSearch
      exerciseName={props.exerciseName}
      onSelect={(exercise) => dispatch(setExerciseSearchResult({ requestId: props.requestId, exercise }))}
    />
  );
}

/** Adds the chosen exercise straight to a workout, in place of the one at `replaceIndex` if given. */
export function ExerciseSearchForSession(props: { sessionId: string; replaceIndex: number | undefined }) {
  const addExercise = useAddExercise(props.sessionId, props.replaceIndex);
  return <ExerciseSearch {...props} onSelect={(exercise, usage) => addExercise(exercise, usage?.progressionKey)} />;
}

function ExerciseSearch({ exerciseName = '', sessionId = '', replaceIndex, onSelect }: ExerciseSearchProps) {
  const { t } = useTranslate();
  const dispatch = useDispatch();
  const { dismiss } = useRouter();
  const formatDate = useFormatDate();
  const savedExercises = useAppSelector(selectExercises);
  const session = useAppSelectorWithArg(selectSession, sessionId);
  const usage = useSessionsQuery(readExerciseUsage, 'exercise-usage') ?? {};
  const [typedText, setTypedText] = useState<string>();
  const [muscles, setMuscles] = useState<string[]>([]);
  const searchText = useDeferredValue(typedText ?? '').trim();

  const savedNames = new Set(Object.values(savedExercises).map((x) => normalizeExerciseName(x.name)));
  const performedOnly = Object.entries(usage).filter(([key]) => !savedNames.has(key));
  const exercises = {
    ...savedExercises,
    ...Object.fromEntries(performedOnly.map(([, { name }]) => [name, newExerciseDescriptor(name)])),
  };
  const inSession = new Set(session?.recordedExercises.map((x) => normalizeExerciseName(x.blueprint.name)));
  const replacedName =
    replaceIndex === undefined ? undefined : session?.recordedExercises[replaceIndex]?.blueprint.name;
  const replaced =
    replacedName &&
    Object.values(exercises).find((x) => normalizeExerciseName(x.name) === normalizeExerciseName(replacedName));
  const searchedName = normalizeExerciseName(searchText);
  const canCreate = !!searchText && !savedNames.has(searchedName) && !usage[searchedName];

  const describeUse = (key: string) => {
    const performed = usage[key];
    if (inSession.has(key)) {
      return t('exercise.search.in_workout.label');
    }
    if (!performed) {
      return t('exercise.search.never_done.label');
    }
    const date = LocalDate.ofInstant(Instant.ofEpochMilli(performed.lastCompletedAtMs));
    return t('exercise.search.usage.label', {
      count: performed.count,
      date: formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' }),
    });
  };

  const describe = (exercise: ExerciseDescriptor) => {
    const muscleNames = exercise.muscles.map((m) => translateExerciseMeta(t, 'muscle', m)).join(', ');
    const use = describeUse(normalizeExerciseName(exercise.name));
    return muscleNames ? `${use} · ${muscleNames}` : use;
  };

  const select = (exercise: ExerciseDescriptor) => {
    onSelect(exercise, usage[normalizeExerciseName(exercise.name)]);
    dismiss();
  };
  const create = () => {
    const exercise = newExerciseDescriptor(searchText, muscles);
    dispatch(updateExercise({ id: uuid(), exercise }));
    select(exercise);
  };

  const exerciseIds = rankExercises(exercises, {
    searchText,
    muscles,
    usage,
    inSession,
    standInFor: searchText ? undefined : replaced || undefined,
  });
  const createButton = canCreate ? (
    <View style={{ paddingTop: spacing[2] }}>
      <NativeButton
        variant="outlined"
        icon={AddIcon}
        systemImage="plus"
        label={t('exercise.create.button', { exercise: searchText })}
        onPress={create}
        testID="create-exercise"
      />
    </View>
  ) : undefined;

  return (
    <>
      <Stack.Screen
        options={{
          title: replacedName
            ? t('exercise.replace.title', { exercise: replacedName })
            : t(sessionId ? 'exercise.add.title' : 'generic.search.button'),
        }}
      />
      <PageList
        narrow
        rows="segmented"
        data={exerciseIds}
        keyExtractor={(id) => id}
        keyboardShouldPersistTaps="handled"
        header={
          <ExerciseSearchAndFilters
            autoFocus
            suggestsWords
            searchText={typedText ?? exerciseName}
            setSearchText={setTypedText}
            muscleFilters={muscles}
            setMuscleFilters={setMuscles}
          />
        }
        footer={exerciseIds.length ? createButton : undefined}
        empty={createButton}
        renderItem={({ item: id }) => {
          const exercise = exercises[id]!;
          return (
            <ListItem
              title={exercise.name}
              description={describe(exercise)}
              descriptionNumberOfLines={1}
              onPress={() => select(exercise)}
              testID="exercise-search-result"
            />
          );
        }}
      />
    </>
  );
}
