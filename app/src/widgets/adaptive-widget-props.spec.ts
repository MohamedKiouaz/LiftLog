import { WidgetSnapshot } from '@/store/widgets/widget-snapshot';
import { adaptiveWidgetPropsOf } from '@/widgets/adaptive-widget-props';
import { describe, expect, it } from 'vitest';

const hour = 3600_000;
const legs = { name: 'Legs', kind: 'legs', kindLabel: 'Legs' };
const snapshot = {
  locale: 'en',
  labels: {
    next: 'Next',
    start: 'Start',
    inProgress: 'In progress',
    resume: 'Resume',
    topLift: 'Top lift',
    noWorkouts: 'No workouts yet',
  },
  lastSession: {
    name: 'Pull',
    finishedAtMs: 100 * hour,
    records: [
      { label: 'New PR · Weight', exercise: 'Row', previous: '77.5kg', value: '80kg' },
      { label: 'New PR · 1RM', exercise: 'Row', previous: '96kg', value: '100kg' },
    ],
    exercises: [
      { name: 'Curl', sets: '3 × 10', weight: '15kg', volumeKg: 450 },
      { name: 'Row', sets: '4 × 8', weight: '80kg', volumeKg: 2560 },
    ],
    sets: '12 sets',
    volumeTitle: 'Pull volume',
    volume: '6,400kg',
    volumeChange: null,
    duration: '60 min',
  },
  nextSession: legs,
  planWorkouts: [legs],
  workoutInProgress: null,
  medianGapMs: 24 * hour,
} as unknown as WidgetSnapshot;

describe('adaptiveWidgetPropsOf', () => {
  it('shows the last workout for half the usual gap, then the next one', () => {
    const props = adaptiveWidgetPropsOf(snapshot);
    expect(props.recapUntilMs).toBe(112 * hour);
    expect(props.next).toMatchObject({ eyebrow: 'NEXT', name: 'LEGS', action: 'Start' });
  });

  it('shows one record per exercise, then the heaviest work first', () => {
    expect(adaptiveWidgetPropsOf(snapshot).pages.map((x) => [x.title, x.detail])).toEqual([
      ['NEW PR · WEIGHT', 'Row'],
      ['TOP LIFT', 'Row'],
      ['TOP LIFT', 'Curl'],
      ['PULL VOLUME', '60 min'],
    ]);
  });

  it('keeps showing the last workout when nothing comes next', () => {
    const props = adaptiveWidgetPropsOf({ ...snapshot, nextSession: null });
    expect(props.recapUntilMs).toBeNull();
    expect(props.next).toBeNull();
  });

  it('shows the workout in progress instead of the last one', () => {
    const props = adaptiveWidgetPropsOf({ ...snapshot, workoutInProgress: 'Legs' });
    expect(props.pages).toEqual([]);
    expect(props.next).toMatchObject({ eyebrow: 'IN PROGRESS', name: 'LEGS', action: 'Resume' });
  });
});
