import { describe, expect, it } from 'vitest';
import { indexDescriptorsByName } from '@liftlog/models/exercise-descriptor-index';
import { newExerciseDescriptor } from '@liftlog/models/exercise-models';
import { getMuscleRole, sortExercisesForMuscle, toggleMuscleRole } from '@/utils/muscle-roles';

const bench = { ...newExerciseDescriptor('Bench', ['chest', 'triceps']), secondaryMuscles: ['triceps'] };

describe('getMuscleRole', () => {
  it('tells a primary, a secondary and an unrelated muscle apart', () => {
    expect(getMuscleRole(bench, 'chest')).toBe('primary');
    expect(getMuscleRole(bench, 'triceps')).toBe('secondary');
    expect(getMuscleRole(bench, 'calves')).toBeUndefined();
    expect(getMuscleRole(undefined, 'chest')).toBeUndefined();
  });
});

describe('toggleMuscleRole', () => {
  it.each(['primary', 'secondary'] as const)('adds a muscle as %s and takes it off again', (role) => {
    const added = toggleMuscleRole(bench, 'shoulders', role);
    expect(getMuscleRole(added, 'shoulders')).toBe(role);
    expect(toggleMuscleRole(added, 'shoulders', role)).toEqual(bench);
  });

  it('switches between the roles without repeating the muscle', () => {
    const secondary = toggleMuscleRole(bench, 'chest', 'secondary');
    expect(secondary).toMatchObject({ muscles: ['chest', 'triceps'], secondaryMuscles: ['triceps', 'chest'] });
    expect(toggleMuscleRole(secondary, 'chest', 'primary')).toEqual(bench);
  });

  it('works on an exercise that has no muscles yet', () => {
    const added = toggleMuscleRole(newExerciseDescriptor('Machine'), 'lats', 'secondary');
    expect(added).toMatchObject({ name: 'Machine', muscles: ['lats'], secondaryMuscles: ['lats'] });
  });
});

describe('sortExercisesForMuscle', () => {
  it('puts the exercises of the muscle first, then those without muscles, by sets', () => {
    const index = indexDescriptorsByName({
      a: bench,
      b: newExerciseDescriptor('Dips', ['triceps']),
      c: newExerciseDescriptor('Squat', ['quadriceps']),
      d: newExerciseDescriptor('Machine'),
    });
    const exercises = [
      { name: 'Squat', sets: 30 },
      { name: 'Machine', sets: 2 },
      { name: 'Never listed', sets: 5 },
      { name: 'Dips', sets: 3 },
      { name: 'Bench', sets: 9 },
    ];
    expect(sortExercisesForMuscle(exercises, index, 'triceps').map((x) => x.name)).toEqual([
      'Bench',
      'Dips',
      'Never listed',
      'Machine',
      'Squat',
    ]);
  });
});
