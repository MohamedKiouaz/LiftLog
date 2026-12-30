import { medianGapMs, workoutKind } from '@/store/widgets/widget-snapshot';
import { describe, expect, it } from 'vitest';

describe('medianGapMs', () => {
  it('ignores one long break', () => {
    const day = 24 * 3600_000;
    expect(medianGapMs([30, 29, 28, 14, 13].map((x) => x * day))).toBe(day);
  });

  it('needs two workouts', () => {
    expect(medianGapMs([5])).toBeNull();
  });
});

describe('workoutKind', () => {
  it('trusts the name', () => {
    expect(workoutKind('Leg day', [])).toBe('legs');
    expect(workoutKind('Push A', [{ key: 'lats', sets: 9 }])).toBe('push');
  });

  it('falls back to the muscles', () => {
    expect(
      workoutKind('Workout 1', [
        { key: 'lats', sets: 6 },
        { key: 'biceps', sets: 3 },
      ]),
    ).toBe('pull');
    expect(workoutKind('Workout 2', [{ key: 'neck', sets: 3 }])).toBeNull();
  });
});
