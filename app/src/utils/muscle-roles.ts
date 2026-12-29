import { DescriptorIndex, getExerciseNameKey } from '@liftlog/models/exercise-descriptor-index';
import { ExerciseDescriptor } from '@liftlog/models/exercise-models';
import { ExerciseSets } from '@/utils/muscle-volume';

export type MuscleRole = 'primary' | 'secondary';

export function getMuscleRole(descriptor: ExerciseDescriptor | undefined, muscle: string): MuscleRole | undefined {
  if (!descriptor?.muscles.includes(muscle)) {
    return undefined;
  }
  return descriptor.secondaryMuscles?.includes(muscle) ? 'secondary' : 'primary';
}

/** Gives the muscle that role, or takes the muscle off the exercise when it already has it. */
export function toggleMuscleRole(descriptor: ExerciseDescriptor, muscle: string, role: MuscleRole): ExerciseDescriptor {
  const current = getMuscleRole(descriptor, muscle);
  const otherSecondary = (descriptor.secondaryMuscles ?? []).filter((x) => x !== muscle);
  return {
    ...descriptor,
    muscles:
      current === role
        ? descriptor.muscles.filter((x) => x !== muscle)
        : current
          ? descriptor.muscles
          : [...descriptor.muscles, muscle],
    secondaryMuscles: role === 'secondary' && current !== role ? [...otherSecondary, muscle] : otherSecondary,
  };
}

/** Exercises of the muscle first, then those without any muscle, then the others, the most performed first in each. */
export function sortExercisesForMuscle(exercises: ExerciseSets[], index: DescriptorIndex, muscle: string) {
  const rank = ({ name }: ExerciseSets) => {
    const descriptor = index.get(getExerciseNameKey(name))?.descriptor;
    if (getMuscleRole(descriptor, muscle)) {
      return 0;
    }
    return descriptor?.muscles.length ? 2 : 1;
  };
  return [...exercises].sort((a, b) => rank(a) - rank(b) || b.sets - a.sets || a.name.localeCompare(b.name));
}
