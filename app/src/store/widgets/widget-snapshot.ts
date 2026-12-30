import { weekStart } from '@/store/activity/week-start';
import { personalRecordsOf, PersonalRecord } from '@/store/stats/personal-records';
import { formatWeight } from '@/utils/format-weight';
import { analyseMuscleVolume, completedExerciseSets, plannedExerciseSets } from '@/utils/muscle-volume';
import { toKeySegment, translateExerciseMeta } from '@/utils/exercise-meta';
import { WidgetLabels, widgetLabelsOf } from '@/store/widgets/widget-labels';
import { DayOfWeek, LocalDate } from '@js-joda/core';
import type { Performance } from '@liftlog/database/performance';
import { SessionBlueprint } from '@liftlog/models/blueprint-models';
import { DescriptorIndex } from '@liftlog/models/exercise-descriptor-index';
import { RecordedWeightedExercise, Session } from '@liftlog/models/session-models';
import { WeightUnit } from '@liftlog/models/weight';
import { useTranslate } from '@tolgee/react';

type TranslateFn = ReturnType<typeof useTranslate>['t'];

export type WorkoutKind = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full';

interface WidgetExercise {
  name: string;
  /** Such as `3 × 10`. */
  sets: string;
  /** Such as `80kg`, or empty without a weight. */
  weight: string;
}

interface WidgetWorkout {
  name: string;
  kind: WorkoutKind | null;
  kindLabel: string | null;
  exercises: WidgetExercise[];
}

interface WidgetRecord {
  /** Such as `New PR · Weight`. */
  label: string;
  exercise: string;
  value: string;
  previous: string;
}

/** Everything the Android home screen widgets show. They work out anything that depends on the time themselves. */
export interface WidgetSnapshot {
  /** Language tag of the app, for the names of months and days. */
  locale: string;
  labels: WidgetLabels;
  lastSession:
    | (WidgetWorkout & {
        finishedAtMs: number;
        sets: string;
        duration: string | null;
        volumeKg: number;
        /** Title of the volume, or of the workout when it has no weight. */
        volumeTitle: string;
        /** In the preferred unit, or null without any weight. */
        volume: string | null;
        /** Compared to the workout with the same name before this one. */
        volumeChange: string | null;
        records: WidgetRecord[];
      })
    | null;
  nextSession: WidgetWorkout | null;
  workoutInProgress: string | null;
  /** Median time between the ends of recent workouts. */
  medianGapMs: number | null;
  /** Oldest first, only days with a workout. */
  days: { date: string; workouts: number; volumeKg: number }[];
  streak: {
    /** Newest first, as ISO dates. */
    trainedWeekStarts: string[];
    /** 1 is Monday and 7 is Sunday. */
    firstDayOfWeek: number;
  };
  muscles: { key: string; label: string; lastTrainedMs: number | null }[];
  planWorkouts: WidgetWorkout[];
  /** Best weight then and now of an exercise done about a month, half a year or a year ago, longest ago first. */
  throwbacks: { exercise: string; when: string; before: string; now: string; gainPercent: number }[];
}

const recentGapCount = 20;
const throwbackPeriods = [
  { daysAgo: 365, label: 'widget.throwback.year.label' },
  { daysAgo: 180, label: 'widget.throwback.half_year.label' },
  { daysAgo: 90, label: 'widget.throwback.quarter.label' },
  { daysAgo: 30, label: 'widget.throwback.month.label' },
] as const;
const recordLabels = {
  heaviest: 'widget.adaptive.record.heaviest.label',
  oneRepMax: 'widget.adaptive.record.one_rep_max.label',
  mostReps: 'widget.adaptive.record.most_reps.label',
  bestSet: 'widget.adaptive.record.best_set.label',
} as const satisfies Record<PersonalRecord['kind'], string>;
const throwbackToleranceDays = 7;

const endMs = (session: Session) =>
  (session.lastExercise?.latestTime ?? session.finishedAt)?.toInstant().toEpochMilli() ?? null;

export function medianGapMs(endTimesNewestFirst: number[]): number | null {
  const gaps = endTimesNewestFirst
    .slice(0, recentGapCount + 1)
    .flatMap((end, i, all) => (i + 1 < all.length ? [end - all[i + 1]!] : []))
    .filter((gap) => gap > 0)
    .sort((a, b) => a - b);
  if (!gaps.length) {
    return null;
  }
  const middle = gaps.length >> 1;
  return gaps.length % 2 ? gaps[middle]! : (gaps[middle - 1]! + gaps[middle]!) / 2;
}

const pushMuscles = new Set(['chest', 'shoulders', 'triceps']);
const pullMuscles = new Set(['lats', 'middle_back', 'biceps', 'traps', 'forearms']);
const legMuscles = new Set(['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors']);

export function workoutKind(name: string, muscleSets: { key: string; sets: number }[]): WorkoutKind | null {
  const named = /\b(push|pull|legs?|upper|lower|full)\b/i.exec(name)?.[1]?.toLowerCase();
  if (named) {
    return named === 'leg' ? 'legs' : (named as WorkoutKind);
  }
  const setsOf = (keys: Set<string>) => muscleSets.reduce((sum, x) => sum + (keys.has(x.key) ? x.sets : 0), 0);
  const [push, pull, legs] = [setsOf(pushMuscles), setsOf(pullMuscles), setsOf(legMuscles)];
  const total = push + pull + legs;
  if (!total) {
    return null;
  }
  const mostly = (sets: number) => sets / total >= 0.6;
  if (mostly(push)) {
    return 'push';
  }
  if (mostly(pull)) {
    return 'pull';
  }
  if (mostly(legs)) {
    return 'legs';
  }
  return legs / total < 0.2 ? 'upper' : 'full';
}

export function widgetSnapshotOf(input: {
  /** Finished and started sessions of about the last 13 months. */
  sessions: Session[];
  /** Every finished performance, oldest first. */
  performances: Performance[];
  nextSession: Session | undefined;
  activeSession: Session | undefined;
  planSessions: SessionBlueprint[];
  descriptors: DescriptorIndex;
  allMuscles: string[];
  firstDayOfWeek: DayOfWeek;
  today: LocalDate;
  weightUnit: WeightUnit;
  locale: string;
  t: TranslateFn;
}): WidgetSnapshot {
  const { descriptors, allMuscles, today, firstDayOfWeek, t } = input;
  const finished = input.sessions
    .flatMap((session) => {
      const end = endMs(session);
      return session.isStarted && end !== null ? [{ session, end }] : [];
    })
    .sort((a, b) => b.end - a.end);
  const kgOf = (session: Session) => session.totalWeightLifted.convertTo('kilograms').value.toNumber();
  const kindOf = (name: string, muscleSets: { key: string; sets: number }[]) => {
    const kind = workoutKind(name, muscleSets);
    return { kind, kindLabel: kind && t(`widget.kind.${kind}.label`) };
  };
  const musclesOf = (sets: { name: string; sets: number }[]) =>
    analyseMuscleVolume(sets, descriptors, allMuscles)
      .muscles.filter((x) => x.sets > 0)
      .map((x) => ({ key: toKeySegment(x.muscle), muscle: x.muscle, sets: x.sets }));

  const workoutOf = (session: Session): WidgetWorkout => {
    const muscles = musclesOf(plannedExerciseSets([session.blueprint]));
    return {
      name: session.blueprint.name,
      ...kindOf(session.blueprint.name, muscles),
      exercises: session.recordedExercises.map((exercise) => {
        if (!(exercise instanceof RecordedWeightedExercise)) {
          return { name: exercise.blueprint.name, sets: '', weight: '' };
        }
        const done = exercise.potentialSets.flatMap((x) => (x.set ? [x.set.repsCompleted] : []));
        const targets = exercise.potentialSets.map((x) => x.target.max);
        const reps = done.length ? done : targets;
        return {
          name: exercise.blueprint.name,
          sets: `${reps.length} × ${Math.max(0, ...reps)}`,
          weight: exercise.maxWeight.value.isGreaterThan(0) ? formatWeight(exercise.maxWeight) : '',
        };
      }),
    };
  };

  const days = new Map<string, { date: string; workouts: number; volumeKg: number }>();
  for (const { session } of [...finished].reverse()) {
    const date = session.date.toString();
    const day = days.get(date) ?? { date, workouts: 0, volumeKg: 0 };
    days.set(date, { date, workouts: day.workouts + 1, volumeKg: day.volumeKg + kgOf(session) });
  }

  const muscles = new Map(
    allMuscles.map((muscle) => [
      toKeySegment(muscle),
      {
        key: toKeySegment(muscle),
        label: translateExerciseMeta(t, 'muscle', muscle),
        lastTrainedMs: null as number | null,
      },
    ]),
  );
  for (const { session, end } of finished.filter((x) => !x.session.date.isBefore(today.minusDays(60)))) {
    for (const { key } of musclesOf(completedExerciseSets(session))) {
      const muscle = muscles.get(key);
      if (muscle) {
        muscle.lastTrainedMs ??= end;
      }
    }
  }

  const last = finished[0];
  const previous = last && finished.slice(1).find((x) => x.session.blueprint.name === last.session.blueprint.name);

  const lastVolumeKg = last ? kgOf(last.session) : 0;
  const lastKind = last && workoutOf(last.session).kindLabel;
  const lastMinutes = last?.session.duration?.toMinutes() ?? 0;

  return {
    locale: input.locale,
    labels: widgetLabelsOf(t),
    lastSession: last
      ? {
          ...workoutOf(
            last.session.with({ recordedExercises: last.session.recordedExercises.filter((x) => x.isStarted) }),
          ),
          finishedAtMs: last.end,
          sets: t(last.session.completedSetCount === 1 ? 'widget.adaptive.sets.one' : 'widget.adaptive.sets.other', {
            count: last.session.completedSetCount,
          }),
          duration: lastMinutes > 0 ? t('widget.adaptive.minutes.label', { count: lastMinutes }) : null,
          volumeKg: lastVolumeKg,
          volumeTitle: t(lastVolumeKg > 0 ? 'widget.adaptive.volume.label' : 'widget.adaptive.done.label', {
            workout: lastKind ?? last.session.blueprint.name,
          }),
          volume: lastVolumeKg > 0 ? formatWeight(last.session.totalWeightLifted.convertTo(input.weightUnit), 0) : null,
          volumeChange: volumeChangeOf(lastVolumeKg, previous ? kgOf(previous.session) : 0, t),
          records: (personalRecordsOf(input.performances).get(last.session.id) ?? []).map((record) =>
            widgetRecordOf(record, t),
          ),
        }
      : null,
    nextSession: input.nextSession ? workoutOf(input.nextSession) : null,
    workoutInProgress: input.activeSession?.blueprint.name ?? null,
    medianGapMs: medianGapMs(finished.map((x) => x.end)),
    days: [...days.values()],
    streak: {
      trainedWeekStarts: [...new Set(finished.map((x) => weekStart(x.session.date, firstDayOfWeek).toString()))],
      firstDayOfWeek: firstDayOfWeek.value(),
    },
    muscles: [...muscles.values()],
    planWorkouts: input.planSessions.map((blueprint) => {
      const planned = musclesOf(plannedExerciseSets([blueprint]));
      return {
        name: blueprint.name,
        ...kindOf(blueprint.name, planned),
        exercises: plannedExerciseSets([blueprint]).map((x) => ({ name: x.name, sets: `${x.sets}`, weight: '' })),
      };
    }),
    throwbacks: throwbacksOf(
      finished.map((x) => x.session),
      today,
      t,
    ),
  };
}

function volumeChangeOf(volumeKg: number, previousVolumeKg: number, t: TranslateFn): string | null {
  if (!volumeKg || !previousVolumeKg) {
    return null;
  }
  const percent = Math.round((volumeKg / previousVolumeKg - 1) * 100);
  return percent
    ? t('widget.adaptive.volume_change.label', { change: `${percent > 0 ? '▲' : '▼'} ${Math.abs(percent)}%` })
    : t('widget.adaptive.volume_same.label');
}

function widgetRecordOf(record: PersonalRecord, t: TranslateFn): WidgetRecord {
  const format = (value: typeof record.value) =>
    typeof value === 'number' ? t('workout.post_workout.reps.label', { count: value }) : formatWeight(value, 1);
  return {
    label: t(recordLabels[record.kind]),
    exercise: record.exerciseName,
    value: format(record.value),
    previous: format(record.previous),
  };
}

function throwbacksOf(newestFirst: Session[], today: LocalDate, t: TranslateFn): WidgetSnapshot['throwbacks'] {
  const weighted = (session: Session) =>
    session.recordedExercises.flatMap((x) =>
      x instanceof RecordedWeightedExercise && x.isStarted && x.maxWeight.value.isGreaterThan(0) ? [x] : [],
    );
  return throwbackPeriods.flatMap(({ daysAgo, label }) => {
    const target = today.minusDays(daysAgo);
    const gains = newestFirst
      .filter(
        (x) =>
          !x.date.isBefore(target.minusDays(throwbackToleranceDays)) &&
          !x.date.isAfter(target.plusDays(throwbackToleranceDays)),
      )
      .flatMap((session) =>
        weighted(session).flatMap((then) => {
          const now = newestFirst
            .slice(0, 12)
            .flatMap(weighted)
            .find((x) => x.movementKey() === then.movementKey());
          const kg = (x: RecordedWeightedExercise) => x.maxWeight.convertTo('kilograms').value.toNumber();
          return now && kg(now) > kg(then)
            ? [
                {
                  exercise: then.blueprint.name,
                  when: t(label),
                  before: formatWeight(then.maxWeight),
                  now: formatWeight(now.maxWeight),
                  gainPercent: Math.round((kg(now) / kg(then) - 1) * 100),
                },
              ]
            : [];
        }),
      )
      .sort((a, b) => b.gainPercent - a.gainPercent);
    return gains.slice(0, 1);
  });
}
