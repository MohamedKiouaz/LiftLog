import { calculateStreak } from '@/store/activity';
import { weekStart } from '@/store/activity/week-start';
import { personalRecordsOf, PersonalRecord } from '@/store/stats/personal-records';
import { formatWeight } from '@/utils/format-weight';
import { analyseMuscleVolume, completedExerciseSets, plannedExerciseSets } from '@/utils/muscle-volume';
import { toKeySegment } from '@/utils/exercise-meta';
import { DayOfWeek, LocalDate } from '@js-joda/core';
import type { Performance } from '@liftlog/database/performance';
import { SessionBlueprint } from '@liftlog/models/blueprint-models';
import { DescriptorIndex } from '@liftlog/models/exercise-descriptor-index';
import { RecordedWeightedExercise, Session } from '@liftlog/models/session-models';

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
  exercises: WidgetExercise[];
  /** Muscle keys, most trained first. */
  muscles: string[];
}

interface WidgetRecord {
  kind: PersonalRecord['kind'];
  exercise: string;
  value: string;
  previous: string;
}

/** Everything the Android home screen widgets show. They work out anything that depends on the time themselves. */
export interface WidgetSnapshot {
  lastSession:
    | (WidgetWorkout & {
        finishedAtMs: number;
        durationMinutes: number | null;
        volumeKg: number;
        /** Volume of the workout with the same name before this one. */
        previousVolumeKg: number | null;
        setCount: number;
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
    /** Weeks in a row including the current one once trained, as of when this was written. */
    weeks: number;
    trainedThisWeek: boolean;
    /** Newest first, as ISO dates. */
    trainedWeekStarts: string[];
    /** 1 is Monday and 7 is Sunday. */
    firstDayOfWeek: number;
  };
  muscles: { key: string; label: string; lastTrainedMs: number | null; lastSets: number; setsLast7Days: number }[];
  planWorkouts: WidgetWorkout[];
  /** Best weight then and now of an exercise done about a month, half a year or a year ago, longest ago first. */
  throwbacks: { exercise: string; date: string; daysAgo: number; before: string; now: string; gainPercent: number }[];
}

const recentGapCount = 20;
const throwbackDays = [365, 180, 90, 30];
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
  muscleLabel: (muscle: string) => string;
}): WidgetSnapshot {
  const { descriptors, allMuscles, today, firstDayOfWeek } = input;
  const finished = input.sessions
    .flatMap((session) => {
      const end = endMs(session);
      return session.isStarted && end !== null ? [{ session, end }] : [];
    })
    .sort((a, b) => b.end - a.end);
  const kgOf = (session: Session) => session.totalWeightLifted.convertTo('kilograms').value.toNumber();
  const musclesOf = (sets: { name: string; sets: number }[]) =>
    analyseMuscleVolume(sets, descriptors, allMuscles)
      .muscles.filter((x) => x.sets > 0)
      .map((x) => ({ key: toKeySegment(x.muscle), muscle: x.muscle, sets: x.sets }));

  const workoutOf = (session: Session): WidgetWorkout => {
    const muscles = musclesOf(plannedExerciseSets([session.blueprint]));
    return {
      name: session.blueprint.name,
      kind: workoutKind(session.blueprint.name, muscles),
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
      muscles: muscles.map((x) => x.key),
    };
  };

  const days = new Map<string, { date: string; workouts: number; volumeKg: number }>();
  for (const { session } of [...finished].reverse()) {
    const date = session.date.toString();
    const day = days.get(date) ?? { date, workouts: 0, volumeKg: 0 };
    days.set(date, { date, workouts: day.workouts + 1, volumeKg: day.volumeKg + kgOf(session) });
  }

  const streak = calculateStreak(
    finished.map(({ session }) => ({ date: session.date, isStarted: true })),
    firstDayOfWeek,
    today,
  );

  const muscles = new Map(
    allMuscles.map((muscle) => [
      toKeySegment(muscle),
      {
        key: toKeySegment(muscle),
        label: input.muscleLabel(muscle),
        lastTrainedMs: null as number | null,
        lastSets: 0,
        setsLast7Days: 0,
      },
    ]),
  );
  for (const { session, end } of finished.filter((x) => !x.session.date.isBefore(today.minusDays(60)))) {
    for (const { key, sets } of musclesOf(completedExerciseSets(session))) {
      const muscle = muscles.get(key);
      if (!muscle) {
        continue;
      }
      if (muscle.lastTrainedMs === null) {
        muscle.lastTrainedMs = end;
        muscle.lastSets = sets;
      }
      if (session.date.isAfter(today.minusDays(7))) {
        muscle.setsLast7Days += sets;
      }
    }
  }

  const last = finished[0];
  const previous = last && finished.slice(1).find((x) => x.session.blueprint.name === last.session.blueprint.name);

  return {
    lastSession: last
      ? {
          ...workoutOf(
            last.session.with({ recordedExercises: last.session.recordedExercises.filter((x) => x.isStarted) }),
          ),
          finishedAtMs: last.end,
          durationMinutes: last.session.duration ? last.session.duration.toMinutes() : null,
          volumeKg: kgOf(last.session),
          previousVolumeKg: previous ? kgOf(previous.session) : null,
          setCount: last.session.completedSetCount,
          records: (personalRecordsOf(input.performances).get(last.session.id) ?? []).map(widgetRecordOf),
        }
      : null,
    nextSession: input.nextSession ? workoutOf(input.nextSession) : null,
    workoutInProgress: input.activeSession?.blueprint.name ?? null,
    medianGapMs: medianGapMs(finished.map((x) => x.end)),
    days: [...days.values()],
    streak: {
      weeks: streak.weeks + (streak.state === 'secured' ? 1 : 0),
      trainedThisWeek: streak.state === 'secured',
      trainedWeekStarts: [...new Set(finished.map((x) => weekStart(x.session.date, firstDayOfWeek).toString()))],
      firstDayOfWeek: firstDayOfWeek.value(),
    },
    muscles: [...muscles.values()],
    planWorkouts: input.planSessions.map((blueprint) => {
      const planned = musclesOf(plannedExerciseSets([blueprint]));
      return {
        name: blueprint.name,
        kind: workoutKind(blueprint.name, planned),
        exercises: plannedExerciseSets([blueprint]).map((x) => ({ name: x.name, sets: `${x.sets}`, weight: '' })),
        muscles: planned.map((x) => x.key),
      };
    }),
    throwbacks: throwbacksOf(
      finished.map((x) => x.session),
      today,
    ),
  };
}

function widgetRecordOf(record: PersonalRecord): WidgetRecord {
  const format = (value: typeof record.value) => (typeof value === 'number' ? `${value} reps` : formatWeight(value, 1));
  return {
    kind: record.kind,
    exercise: record.exerciseName,
    value: format(record.value),
    previous: format(record.previous),
  };
}

function throwbacksOf(newestFirst: Session[], today: LocalDate): WidgetSnapshot['throwbacks'] {
  const weighted = (session: Session) =>
    session.recordedExercises.flatMap((x) =>
      x instanceof RecordedWeightedExercise && x.isStarted && x.maxWeight.value.isGreaterThan(0) ? [x] : [],
    );
  return throwbackDays.flatMap((daysAgo) => {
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
                  date: session.date.toString(),
                  daysAgo,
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
