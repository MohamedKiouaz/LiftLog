package expo.modules.nativelib.widgets

import android.content.Context
import android.widget.RemoteViews
import expo.modules.nativelib.R

class NextWorkoutWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews =
        RemoteViews(context.packageName, R.layout.widget_next_workout).apply {
            setOnClickPendingIntent(R.id.widget_root, openApp(context))
            val inProgress = snapshot?.workoutInProgress
            val workout = if (inProgress != null) snapshot.workoutNamed(inProgress) else snapshot?.nextSession
            val name = inProgress ?: workout?.name
            if (name == null) {
                removeAllViews(R.id.widget_root)
                addView(R.id.widget_root, emptyState(context, if (snapshot?.lastSession == null) "No workouts yet" else "No workout planned"))
                return@apply
            }
            val type = kindLabel(workout?.kind)?.takeUnless { it.equals(name, ignoreCase = true) }
            setTextViewText(R.id.widget_next_workout_badge, if (inProgress != null) "IN PROGRESS" else type ?: "NEXT")
            setInt(R.id.widget_next_workout_badge, "setBackgroundResource", kindBackground(workout?.kind))
            setTextViewText(R.id.widget_next_workout_name, name)
            setStartButton(
                context,
                R.id.widget_next_workout_play,
                R.id.widget_next_workout_start,
                if (inProgress != null) "Resume" else "Start",
                wide = size.widthDp >= 230,
            )
            setRows(context, R.id.widget_next_workout_rows, exerciseRows(workout, (size.heightDp - 80) / rowHeightDp))
        }
}
