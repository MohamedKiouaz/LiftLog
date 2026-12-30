package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.Canvas
import android.view.View
import android.widget.RemoteViews
import expo.modules.nativelib.R
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

class RecoveryMapWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_recovery_map)
        val isEmpty = snapshot?.lastSession == null
        val width = size.widthDp - paddingDp * 2f
        val height = size.heightDp - paddingDp * 2f - if (isEmpty) emptyLineDp else 0f
        val neglected = if (width >= minMapDp + listDp) neglectedMuscles(snapshot) else emptyList()

        val figures = MuscleMapDrawing.of(context)
        val mapWidth = minOf(height * figures.aspectRatio, width - if (neglected.isEmpty()) 0f else listDp).coerceAtLeast(24f)
        WidgetCanvas.setImage(context, views, R.id.recovery_map_image, mapWidth, mapWidth / figures.aspectRatio) { themed ->
            drawMap(themed, this, snapshot, figures, mapWidth)
        }

        val showTitle = height >= 140
        val rows = ((height - if (showTitle) titleDp else 0f) / rowDp).toInt().coerceIn(1, rowIds.size)
        views.setViewVisibility(R.id.recovery_map_list, if (neglected.isEmpty()) View.GONE else View.VISIBLE)
        views.setViewVisibility(R.id.recovery_map_title, if (showTitle) View.VISIBLE else View.GONE)
        rowIds.forEachIndexed { index, (row, days, label) ->
            val muscle = neglected.getOrNull(index)?.takeIf { index < rows }
            views.setViewVisibility(row, if (muscle == null) View.GONE else View.VISIBLE)
            if (muscle != null) {
                views.setTextViewText(days, snapshot?.labels?.days.orEmpty().withCount(muscle.second))
                views.setTextViewText(label, muscle.first)
            }
        }
        views.setTextViewText(R.id.recovery_map_title, snapshot?.labels?.longestRest)
        views.setTextViewText(R.id.recovery_map_empty, noWorkouts(context, snapshot))
        views.setViewVisibility(R.id.recovery_map_empty, if (isEmpty) View.VISIBLE else View.GONE)
        views.setOnClickPendingIntent(R.id.widget_root, openStats(context))
        return views
    }

    private fun drawMap(context: Context, canvas: Canvas, snapshot: WidgetSnapshot?, figures: MuscleMapDrawing, widthDp: Float) {
        val now = System.currentTimeMillis()
        val untrained = context.getColor(R.color.widget_surface_high)
        val trained = context.getColor(R.color.widget_primary)
        val body = WidgetCanvas.mix(context.getColor(R.color.widget_surface), context.getColor(R.color.widget_on_surface_variant), 0.35f)
        val colors = snapshot?.muscles.orEmpty().associate { muscle ->
            val age = muscle.lastTrainedMs?.let { (now - it).coerceIn(0, fadeMs) } ?: fadeMs
            muscle.key to WidgetCanvas.mix(untrained, trained, 1f - age.toFloat() / fadeMs)
        }
        figures.draw(canvas, widthDp, body) { colors[it] ?: untrained }
    }

    private fun neglectedMuscles(snapshot: WidgetSnapshot?): List<Pair<String, Long>> {
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        return snapshot?.muscles.orEmpty()
            .mapNotNull { muscle ->
                muscle.lastTrainedMs?.let { muscle.label to ChronoUnit.DAYS.between(Instant.ofEpochMilli(it).atZone(zone).toLocalDate(), today) }
            }
            .filter { it.second >= 2 }
            .sortedByDescending { it.second }
    }

    private companion object {
        const val fadeMs = 5 * 24 * 3_600_000L
        const val paddingDp = 12
        const val minMapDp = 56f
        const val listDp = 86f
        const val titleDp = 18f
        const val rowDp = 41f
        const val emptyLineDp = 20f
        val rowIds = listOf(
            Triple(R.id.recovery_map_row_1, R.id.recovery_map_days_1, R.id.recovery_map_label_1),
            Triple(R.id.recovery_map_row_2, R.id.recovery_map_days_2, R.id.recovery_map_label_2),
            Triple(R.id.recovery_map_row_3, R.id.recovery_map_days_3, R.id.recovery_map_label_3),
        )
    }
}
