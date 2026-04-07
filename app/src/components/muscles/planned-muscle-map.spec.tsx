import { PlannedMuscleMap } from '@/components/muscles/planned-muscle-map';
import { SessionBlueprint, WeightedExerciseBlueprint } from '@liftlog/models/blueprint-models';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const muscleMap = vi.fn<(props: { intensities: Record<string, number> }) => null>(() => null);

vi.mock('@/components/muscles/muscle-map', () => ({
  MuscleMap: (props: { intensities: Record<string, number> }) => muscleMap(props),
}));
vi.mock('@/hooks/useAppTheme', () => ({ spacing: { 2: 8 } }));
vi.mock('@/store/stored-sessions', () => ({ selectExercises: () => undefined }));
vi.mock('@/store', () => ({
  useAppSelector: () => ({
    bench: { name: 'Bench Press', muscles: ['chest', 'triceps'], secondaryMuscles: ['triceps'] },
  }),
}));

function session(exerciseName: string) {
  return new SessionBlueprint('Push', [WeightedExerciseBlueprint.of({ name: exerciseName, sets: 3 })], '');
}

describe('PlannedMuscleMap', () => {
  beforeEach(() => muscleMap.mockClear());

  it('shades each muscle relative to the most planned one', () => {
    render(<PlannedMuscleMap session={session('Bench Press')} />);

    expect(muscleMap.mock.lastCall?.[0].intensities).toEqual({ chest: 1, triceps: 0.5 });
  });

  it('draws nothing when no exercise has muscles', () => {
    render(<PlannedMuscleMap session={session('Mystery')} />);

    expect(muscleMap).not.toHaveBeenCalled();
  });
});
