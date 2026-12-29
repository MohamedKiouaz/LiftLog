import { AppText } from '@/components/foundation/app-text';
import FullHeightScrollView from '@/components/layout/full-height-scroll-view';
import { MuscleExerciseList } from '@/components/muscles/muscle-exercise-list';
import { MuscleLevelList } from '@/components/muscles/muscle-level-list';
import { MuscleMap } from '@/components/muscles/muscle-map';
import { spacing } from '@/hooks/useAppTheme';
import { useAppSelector } from '@/store';
import { selectExercises, selectMuscles } from '@/store/stored-sessions';
import { toKeySegment } from '@/utils/exercise-meta';
import { analyseMuscleVolume, ExerciseSets, mergeExerciseSets, muscleIntensities } from '@/utils/muscle-volume';
import { indexDescriptorsByName } from '@liftlog/models/exercise-descriptor-index';
import { useState } from 'react';
import { View } from 'react-native';

const maxMapWidth = 360;
const mapShareOfHeight = 0.38;

/** The body above the list of muscles, or above the exercises of the pressed muscle. */
export function MuscleVolumeExplorer(props: { exercises: ExerciseSets[]; setsLabel: string }) {
  const [height, setHeight] = useState(0);
  const exercises = mergeExerciseSets(props.exercises);
  const index = indexDescriptorsByName(useAppSelector(selectExercises));
  const analysis = analyseMuscleVolume(exercises, index, useAppSelector(selectMuscles));
  const intensities = muscleIntensities(analysis);
  const [selectedMuscle, setSelectedMuscle] = useState<string>();
  const [searching, setSearching] = useState(false);
  const selected = analysis.muscles.find((x) => x.muscle === selectedMuscle);

  const select = (muscle: string | undefined) => {
    setSelectedMuscle(muscle);
    setSearching(false);
  };
  const pressMuscleOnMap = (muscleKey: string) => {
    const pressed = analysis.muscles.find((x) => toKeySegment(x.muscle) === muscleKey);
    select(pressed?.muscle === selectedMuscle ? undefined : pressed?.muscle);
  };

  return (
    <View style={{ flex: 1 }} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {/* The keyboard leaves too little room for both the body and the results. */}
      {!searching && (
        <MuscleMap
          intensities={intensities}
          selectedMuscle={selectedMuscle}
          onPressMuscle={pressMuscleOnMap}
          style={{ width: Math.min(maxMapWidth, height * mapShareOfHeight), maxWidth: '100%', alignSelf: 'center' }}
        />
      )}
      <FullHeightScrollView
        key={selectedMuscle}
        narrow
        avoidKeyboard
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: spacing[2] }}
      >
        {selected ? (
          <MuscleExerciseList
            muscle={selected.muscle}
            sets={selected.sets}
            exercises={exercises}
            onClose={() => select(undefined)}
            onSearchFocusChange={setSearching}
          />
        ) : (
          <>
            <AppText variant="labelMedium" color="onSurfaceVariant" style={{ alignSelf: 'flex-end' }}>
              {props.setsLabel}
            </AppText>
            <MuscleLevelList muscles={analysis.muscles} intensities={intensities} onPressMuscle={select} />
          </>
        )}
      </FullHeightScrollView>
    </View>
  );
}
