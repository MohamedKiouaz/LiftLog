import { useTranslate } from '@tolgee/react';

type TranslateFn = ReturnType<typeof useTranslate>['t'];

/** The widgets work these numbers out themselves, so they fill in `{count}`. */
const count = '{count}';

export type WidgetLabels = ReturnType<typeof widgetLabelsOf>;

/** Text of the Android home screen widgets that does not depend on a workout. */
export function widgetLabelsOf(t: TranslateFn) {
  return {
    noWorkouts: t('widget.no_workouts.message'),
    next: t('workout.upcoming.next.label'),
    start: t('widget.adaptive.start.button'),
    inProgress: t('widget.adaptive.in_progress.label'),
    resume: t('widget.adaptive.resume.button'),
    topLift: t('widget.adaptive.top_lift.label'),
    topLifts: t('widget.adaptive.top_lifts.label'),
    sets: t('workout.post_workout.sets.label'),
    duration: t('widget.adaptive.duration.label'),
    exercises: t('widget.adaptive.exercises.label', { count }),
    moreExercises: t('widget.adaptive.more_exercises.label', { count }),
    weekStreak: t('widget.streak.weeks.label'),
    workout: t('widget.calendar.workouts.one', { count }),
    workouts: t('widget.calendar.workouts.other', { count }),
    longestRest: t('widget.muscle_map.longest_rest.label'),
    days: t('widget.muscle_map.days.label', { count }),
    noThrowback: t('widget.throwback.none.message'),
  };
}
