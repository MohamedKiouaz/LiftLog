import { MuscleMap } from '@/components/muscles/muscle-map';
import { spacing } from '@/hooks/useAppTheme';
import { useAppSelector } from '@/store';
import { selectExercises } from '@/store/stored-sessions';
import { analyseMuscleVolume, plannedExerciseSets } from '@/utils/muscle-volume';
import { SessionBlueprint } from '@liftlog/models/blueprint-models';
import { indexDescriptorsByName } from '@liftlog/models/exercise-descriptor-index';

export function PlannedMuscleMap({ session }: { session: SessionBlueprint }) {
  const exercises = useAppSelector(selectExercises);
  const { muscles } = analyseMuscleVolume(plannedExerciseSets([session]), indexDescriptorsByName(exercises), []);
  const topSets = muscles[0]?.sets;

  if (!topSets) {
    return null;
  }

  return (
    <MuscleMap
      intensities={Object.fromEntries(muscles.map((m) => [m.muscle, m.sets / topSets]))}
      style={{ width: 96, marginTop: spacing[2] }}
    />
  );
}
