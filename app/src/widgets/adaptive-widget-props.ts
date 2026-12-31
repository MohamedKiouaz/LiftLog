import { WidgetSnapshot, WorkoutKind } from '@/store/widgets/widget-snapshot';

export type AdaptiveWidgetProps = {
  /** What to show of the last workout, one page at a time. */
  pages: { title: string; headline: string; detail: string }[];
  page: number;
  /** Null to keep showing the last workout. */
  recapUntilMs: number | null;
  next: { eyebrow: string; name: string; color: string; action: string } | null;
  empty: string;
};

const fallbackGapMs = 48 * 3600_000;
const pageCount = 2;
const colors: Record<WorkoutKind, string> = {
  push: '#C2410C',
  pull: '#1D5FC4',
  legs: '#6D3FD1',
  upper: '#0B7285',
  lower: '#B0215A',
  full: '#25793A',
};

export function adaptiveWidgetPropsOf(snapshot: WidgetSnapshot): AdaptiveWidgetProps {
  const { labels, lastSession: last, workoutInProgress } = snapshot;
  const upper = (text: string) => text.toLocaleUpperCase(snapshot.locale);
  const workout = workoutInProgress
    ? snapshot.planWorkouts.find((x) => x.name === workoutInProgress)
    : snapshot.nextSession;
  const records = last?.records.filter((x, i, all) => all.findIndex((y) => y.exercise === x.exercise) === i) ?? [];
  const name = workout?.kindLabel ?? workoutInProgress ?? workout?.name;

  return {
    pages:
      !last || workoutInProgress
        ? []
        : [
            ...records.slice(0, pageCount).map((x) => ({
              title: upper(x.label),
              headline: `${x.previous} → ${x.value}`,
              detail: x.exercise,
            })),
            ...[...last.exercises]
              .sort((a, b) => b.volumeKg - a.volumeKg)
              .slice(0, pageCount)
              .map((x) => ({
                title: upper(labels.topLift),
                headline: [x.sets, x.weight].filter(Boolean).join(' · '),
                detail: x.name,
              })),
            {
              title: upper(last.volumeTitle),
              headline: last.volume ?? last.sets,
              detail: last.volumeChange ?? last.duration ?? last.name,
            },
          ],
    page: 0,
    recapUntilMs: last && name ? last.finishedAtMs + (snapshot.medianGapMs ?? fallbackGapMs) / 2 : null,
    next: name
      ? {
          eyebrow: upper(workoutInProgress ? labels.inProgress : labels.next),
          name: upper(name),
          action: workoutInProgress ? labels.resume : labels.start,
          color: workout?.kind ? colors[workout.kind] : '#46534A',
        }
      : null,
    empty: labels.noWorkouts,
  };
}
