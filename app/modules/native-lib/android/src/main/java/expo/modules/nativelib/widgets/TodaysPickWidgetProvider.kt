package expo.modules.nativelib.widgets

import android.content.Context
import android.widget.RemoteViews
import expo.modules.nativelib.R
import java.util.concurrent.TimeUnit
import kotlin.math.roundToInt

private val fullRecoveryMs = TimeUnit.HOURS.toMillis(72).toDouble()

class TodaysPickWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews =
        RemoteViews(context.packageName, R.layout.widget_todays_pick).apply {
            setOnClickPendingIntent(R.id.widget_root, openApp(context))
            val ranked = snapshot?.let { mostRecovered(it, System.currentTimeMillis()) }.orEmpty()
            if (ranked.isEmpty()) {
                removeAllViews(R.id.widget_root)
                addView(R.id.widget_root, emptyState(context, "No workouts yet"))
                return@apply
            }
            val (workout, percent) = ranked.first()
            val type = kindLabel(workout.kind)
            setVisible(R.id.widget_todays_pick_tile, size.widthDp >= 190)
            setInt(R.id.widget_todays_pick_tile, "setBackgroundResource", kindBackground(workout.kind))
            setTextViewText(R.id.widget_todays_pick_type, type)
            setVisible(R.id.widget_todays_pick_type, type != null)
            setVisible(R.id.widget_todays_pick_icon, type == null)
            setTextViewText(R.id.widget_todays_pick_name, workout.name)
            setTextViewText(R.id.widget_todays_pick_recovered, "$percent% recovered")
            setProgressBar(R.id.widget_todays_pick_bar, 100, percent, false)
            val others = ranked.drop(1).take(((size.heightDp - 84) / rowHeightDp).coerceAtLeast(0))
            setRows(context, R.id.widget_todays_pick_rows, others.map { (other, recovered) -> other.name to "$recovered%" })
        }

    private fun mostRecovered(snapshot: WidgetSnapshot, nowMs: Long): List<Pair<Workout, Int>> {
        val lastTrained = snapshot.muscles.associate { it.key to it.lastTrainedMs }
        fun recovery(muscle: String) = lastTrained[muscle]?.let { ((nowMs - it) / fullRecoveryMs).coerceIn(0.0, 1.0) } ?: 1.0
        return snapshot.planWorkouts
            .filter { it.muscles.isNotEmpty() }
            .map { it to (it.muscles.map(::recovery).average() * 100).roundToInt() }
            .sortedWith(compareByDescending<Pair<Workout, Int>> { it.second }.thenBy { it.first.name != snapshot.nextSession?.name })
    }
}
