package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.RectF
import android.widget.RemoteViews
import expo.modules.nativelib.R
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.min

class CalendarWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val today = LocalDate.now()
        val locale = snapshot?.locale ?: Locale.getDefault()
        val days = snapshot?.days.orEmpty().filter { it.date.year == today.year && it.date.month == today.month }
        val workouts = days.sumOf { it.workouts }

        val views = RemoteViews(context.packageName, R.layout.widget_calendar)
        views.setTextViewText(R.id.widget_calendar_month, today.month.getDisplayName(TextStyle.FULL_STANDALONE, locale).replaceFirstChar { it.titlecase(locale) })
        views.setTextViewText(
            R.id.widget_calendar_count,
            when {
                size.widthDp < 200 -> "$workouts"
                snapshot == null || snapshot.days.isEmpty() -> noWorkouts(context, snapshot)
                workouts == 1 -> snapshot.labels.workout.withCount(1)
                else -> snapshot.labels.workouts.withCount(workouts)
            },
        )
        drawMonth(context, views, size.widthDp - 28f, size.heightDp - 56f, today, days, snapshot?.streak?.firstDayOfWeek ?: 1, locale)
        views.setOnClickPendingIntent(R.id.widget_root, openHistory(context))
        return views
    }

    private fun drawMonth(
        context: Context,
        views: RemoteViews,
        width: Float,
        height: Float,
        today: LocalDate,
        days: List<Day>,
        firstDayOfWeek: Int,
        locale: Locale,
    ) {
        val first = today.withDayOfMonth(1)
        val offset = (first.dayOfWeek.value - firstDayOfWeek + 7) % 7
        val weeks = (offset + today.lengthOfMonth() + 6) / 7
        val labelled = height / (weeks + 1) >= 15
        val header = if (labelled) min(height / (weeks + 1), 18f) else 0f
        val column = width / 7
        val row = (height - header) / weeks
        val cellHeight = min(row - 2.5f, column - 2.5f)
        val cellWidth = min(column - 2.5f, cellHeight * 1.5f)
        val textSize = min(cellHeight * 0.55f, 13f)
        val trained = days.associateBy { it.date }
        val highest = days.maxOfOrNull { it.volumeKg }?.coerceAtLeast(1.0) ?: 1.0

        WidgetCanvas.setImage(context, views, R.id.widget_calendar_grid, width, height) { themed ->
            val surface = themed.getColor(R.color.widget_surface)
            val primary = themed.getColor(R.color.widget_primary)
            val onSurface = themed.getColor(R.color.widget_on_surface)
            val muted = themed.getColor(R.color.widget_on_surface_variant)
            if (labelled) {
                repeat(7) {
                    val initial = DayOfWeek.of((firstDayOfWeek - 1 + it) % 7 + 1).getDisplayName(TextStyle.NARROW_STANDALONE, locale)
                    drawText(initial, column * (it + 0.5f), header - 6, WidgetCanvas.text(muted, 10f))
                }
            }
            repeat(today.lengthOfMonth()) { index ->
                val date = first.plusDays(index.toLong())
                val x = column * ((offset + index) % 7 + 0.5f)
                val y = header + row * ((offset + index) / 7 + 0.5f)
                val cell = RectF(x - cellWidth / 2, y - cellHeight / 2, x + cellWidth / 2, y + cellHeight / 2)
                val radius = cellHeight * 0.32f
                val strength = trained[date]?.let { 0.35f + 0.65f * (it.volumeKg / highest).toFloat() }
                if (strength != null) {
                    drawRoundRect(cell, radius, radius, WidgetCanvas.fill(WidgetCanvas.mix(surface, primary, strength)))
                }
                if (date == today) {
                    drawRoundRect(cell, radius, radius, WidgetCanvas.stroke(onSurface, 1.5f))
                }
                val color = when {
                    strength != null && strength > 0.6f -> themed.getColor(R.color.widget_on_primary)
                    strength != null || date == today -> onSurface
                    date > today -> WidgetCanvas.mix(surface, muted, 0.5f)
                    else -> muted
                }
                val paint = WidgetCanvas.text(color, textSize, strength != null || date == today)
                drawText("${index + 1}", x, y - (paint.ascent() + paint.descent()) / 2, paint)
            }
        }
    }
}
