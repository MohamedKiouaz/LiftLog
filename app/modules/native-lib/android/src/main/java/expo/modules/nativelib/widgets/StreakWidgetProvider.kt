package expo.modules.nativelib.widgets

import android.content.Context
import android.view.View
import android.widget.RemoteViews
import expo.modules.nativelib.R
import java.time.LocalDate

private const val streakDots = 8

class StreakWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val today = LocalDate.now()
        val streak = snapshot?.streak
        val trained = streak?.trainedThisWeek(today) ?: false
        val hasWorkouts = !snapshot?.days.isNullOrEmpty()
        val tall = size.heightDp >= 158

        val views = RemoteViews(context.packageName, if (tall) R.layout.widget_streak_tall else R.layout.widget_streak)
        views.setImageViewResource(
            R.id.widget_streak_flame,
            if (trained) R.drawable.widget_streak_flame else R.drawable.widget_streak_flame_off,
        )
        views.setTextViewText(R.id.widget_streak_weeks, "${streak?.weeks(today) ?: 0}")
        views.setViewVisibility(R.id.widget_streak_weeks, if (hasWorkouts) View.VISIBLE else View.GONE)
        views.setTextViewText(
            R.id.widget_streak_label,
            (if (snapshot != null && hasWorkouts) snapshot.labels.weekStreak else noWorkouts(context, snapshot))
                .let { if (tall) it else it.replaceFirst(' ', '\n') },
        )

        val showDots = streak != null && hasWorkouts && size.heightDp >= 72
        views.setViewVisibility(R.id.widget_streak_dots, if (showDots) View.VISIBLE else View.GONE)
        if (streak != null && showDots) {
            val thisWeek = streak.weekStart(today)
            val weeks = List(streakDots) { thisWeek.minusWeeks((streakDots - 1 - it).toLong()) in streak.trainedWeekStarts }
            WidgetCanvas.setImage(context, views, R.id.widget_streak_dots, streakDots * 14f - 6, 8f) { themed ->
                weeks.forEachIndexed { i, done ->
                    val x = 4f + i * 14
                    when {
                        done -> drawCircle(x, 4f, 4f, WidgetCanvas.fill(themed.getColor(R.color.widget_streak_flame)))
                        i == weeks.lastIndex ->
                            drawCircle(x, 4f, 3.25f, WidgetCanvas.stroke(themed.getColor(R.color.widget_on_surface_variant), 1.5f))
                        else -> drawCircle(x, 4f, 4f, WidgetCanvas.fill(themed.getColor(R.color.widget_surface_high)))
                    }
                }
            }
        }
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context))
        return views
    }
}
