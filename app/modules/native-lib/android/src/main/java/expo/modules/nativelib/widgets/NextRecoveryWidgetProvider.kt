package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import android.view.View
import android.widget.RemoteViews
import expo.modules.nativelib.R

class NextRecoveryWidgetProvider : SnapshotWidgetProvider() {
    private class Recovery(val label: String, val percent: Int, val remainingMs: Long)

    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_next_recovery)
        views.setOnClickPendingIntent(R.id.widget_root, openStats(context))
        views.removeAllViews(R.id.next_recovery_rows)

        val recovering = recoveringMuscles(snapshot)
        val next = recovering.firstOrNull()
        val hasWorkout = snapshot?.lastSession != null
        val ringDp = (size.heightDp - 24f).coerceIn(32f, 52f)
        views.setImageViewBitmap(R.id.next_recovery_ring, drawRing(context, ringDp, next?.percent ?: if (hasWorkout) 100 else null))

        views.setViewVisibility(R.id.next_recovery_overline, if (next != null && size.heightDp >= 66) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.next_recovery_time, if (hasWorkout) View.VISIBLE else View.GONE)
        views.setInt(R.id.next_recovery_name, "setMaxLines", if (next == null) 2 else 1)
        views.setTextViewText(
            R.id.next_recovery_name,
            next?.label ?: if (hasWorkout) "All muscles recovered" else "No workouts yet",
        )
        views.setTextViewText(R.id.next_recovery_time, next?.let { "in ${timeText(it.remainingMs)}" } ?: "Ready to train")

        val rowCount = ((size.heightDp - 24 - ringDp - rowsMarginDp) / rowDp).toInt().coerceIn(0, 7)
        val others = recovering.drop(1).take(rowCount)
        views.setViewVisibility(R.id.next_recovery_rows, if (others.isEmpty()) View.GONE else View.VISIBLE)
        others.forEach {
            val row = RemoteViews(context.packageName, R.layout.widget_next_recovery_row)
            row.setTextViewText(R.id.next_recovery_row_name, it.label)
            row.setTextViewText(R.id.next_recovery_row_time, timeText(it.remainingMs))
            row.setProgressBar(R.id.next_recovery_row_progress, 100, it.percent, false)
            views.addView(R.id.next_recovery_rows, row)
        }
        return views
    }

    private fun recoveringMuscles(snapshot: WidgetSnapshot?): List<Recovery> {
        val now = System.currentTimeMillis()
        return snapshot?.muscles.orEmpty().mapNotNull { muscle ->
            val trainedMs = muscle.lastTrainedMs ?: return@mapNotNull null
            val totalMs = (if (muscle.lastSets < 4) 48 else 72) * hourMs
            val elapsedMs = (now - trainedMs).coerceAtLeast(0)
            if (elapsedMs >= totalMs) null else Recovery(muscle.label, (elapsedMs * 100 / totalMs).toInt(), totalMs - elapsedMs)
        }.sortedBy { it.remainingMs }
    }

    private fun timeText(ms: Long) =
        if (ms < hourMs) "${(ms / 60_000).coerceAtLeast(1)}m" else "${(ms + hourMs / 2) / hourMs}h"

    /** Shows a check mark at 100%, and an empty ring without a percentage. */
    private fun drawRing(context: Context, sizeDp: Float, percent: Int?) = recoveryBitmap(context, sizeDp, sizeDp) { canvas ->
        val primary = context.getColor(R.color.widget_primary)
        val stroke = sizeDp * 0.12f
        val inset = stroke / 2
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = stroke
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
            color = context.getColor(R.color.widget_surface_high)
        }
        canvas.drawCircle(sizeDp / 2, sizeDp / 2, sizeDp / 2 - inset, paint)
        if (percent == null) return@recoveryBitmap
        paint.color = primary
        canvas.drawArc(inset, inset, sizeDp - inset, sizeDp - inset, -90f, 3.6f * percent.coerceAtLeast(1), false, paint)
        if (percent >= 100) drawCheck(canvas, sizeDp, paint) else drawPercent(canvas, sizeDp, percent, context.getColor(R.color.widget_on_surface))
    }

    private fun drawCheck(canvas: Canvas, size: Float, paint: Paint) = canvas.drawPath(
        Path().apply {
            moveTo(size * 0.32f, size * 0.52f)
            lineTo(size * 0.45f, size * 0.65f)
            lineTo(size * 0.69f, size * 0.38f)
        },
        paint,
    )

    private fun drawPercent(canvas: Canvas, size: Float, percent: Int, textColor: Int) {
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = textColor
            textSize = size * 0.29f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.DEFAULT_BOLD
        }
        canvas.drawText("$percent%", size / 2, size / 2 - (paint.ascent() + paint.descent()) / 2, paint)
    }

    private companion object {
        const val rowDp = 26f
        const val rowsMarginDp = 8f
    }
}
