import { fuzzyMatchScore } from '@/components/exercises/exercise-fuzzy-match';
import type { ExerciseUsage } from '@liftlog/database/sessions';
import { normalizeExerciseName } from '@liftlog/models/blueprint-models';
import { ExerciseDescriptor } from '@liftlog/models/exercise-models';

interface RankOptions {
  searchText?: string;
  muscles?: string[];
  /** Both keyed by normalized name. */
  usage?: Record<string, ExerciseUsage>;
  inSession?: Set<string>;
  /** Keeps what could stand in for this exercise: the same main muscle, trained the same way. */
  standInFor?: ExerciseDescriptor | undefined;
}

const mainMuscles = ({ muscles, secondaryMuscles = [] }: ExerciseDescriptor) =>
  muscles.filter((x) => !secondaryMuscles.includes(x));
const training = ({ category }: ExerciseDescriptor) =>
  category === 'cardio' || category === 'stretching' ? category : 'strength';

function canStandInFor(replaced: ExerciseDescriptor, exercise: ExerciseDescriptor): boolean {
  return (
    exercise.name !== replaced.name &&
    training(exercise) === training(replaced) &&
    mainMuscles(exercise).some((x) => mainMuscles(replaced).includes(x))
  );
}

/**
 * The ids of the exercises matching a search, best first. Ties keep the order they came in. Of several saved under
 * one name, only the one that says the most about its muscles is listed.
 */
export function rankExercises(
  exercises: Record<string, ExerciseDescriptor>,
  { searchText = '', muscles = [], usage = {}, inSession = new Set(), standInFor }: RankOptions,
): string[] {
  const query = searchText.trim();
  const listed = new Map<string, ExerciseDescriptor>();
  for (const exercise of Object.values(exercises)) {
    const key = normalizeExerciseName(exercise.name);
    if (exercise.muscles.length > (listed.get(key)?.muscles.length ?? -1)) {
      listed.set(key, exercise);
    }
  }
  return Object.entries(exercises)
    .flatMap(([id, exercise]) => {
      const key = normalizeExerciseName(exercise.name);
      if (listed.get(key) !== exercise) {
        return [];
      }
      const match = query ? fuzzyMatchScore(query, exercise.name) : 0;
      if (match === null || (muscles.length && !exercise.muscles.some((x) => muscles.includes(x)))) {
        return [];
      }
      if (standInFor && !canStandInFor(standInFor, exercise)) {
        return [];
      }
      const count = usage[key]?.count ?? 0;
      return {
        id,
        inSession: Number(inSession.has(key)),
        score: query ? match + Math.min(count, 10) * 0.15 : count,
        last: usage[key]?.lastCompletedAtMs ?? 0,
        sameMechanic: Number(!!standInFor && exercise.mechanic === standInFor.mechanic),
      };
    })
    .sort(
      (a, b) => a.inSession - b.inSession || b.score - a.score || b.last - a.last || b.sameMechanic - a.sameMechanic,
    )
    .map((x) => x.id);
}
