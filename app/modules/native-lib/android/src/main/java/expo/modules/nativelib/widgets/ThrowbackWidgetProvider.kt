package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.Paint
import android.graphics.Typeface
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import expo.modules.nativelib.R
import java.time.LocalDate

class ThrowbackWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_throwback)
        views.setOnClickPendingIntent(R.id.widget_root, openHistory(context))

        val throwback = snapshot?.throwbacks?.takeIf { it.isNotEmpty() }
            ?.let { it[Math.floorMod(LocalDate.now().toEpochDay(), it.size.toLong()).toInt()] }
        val isNarrow = size.widthDp < 200
        val isTall = size.heightDp >= 120
        val visible = { condition: Boolean -> if (condition) View.VISIBLE else View.GONE }

        views.setViewVisibility(R.id.throwback_bars, visible(!isNarrow))
        views.setViewVisibility(R.id.throwback_when, visible(throwback != null))
        views.setViewVisibility(R.id.throwback_gain, visible(throwback != null && isNarrow))
        views.setViewVisibility(R.id.throwback_values, visible(throwback != null && size.heightDp >= 62))
        views.setInt(R.id.throwback_exercise, "setMaxLines", if (isTall || throwback == null) 2 else 1)
        views.setTextViewTextSize(R.id.throwback_exercise, TypedValue.COMPLEX_UNIT_SP, if (isTall) 20f else 15f)
        views.setTextViewTextSize(R.id.throwback_values, TypedValue.COMPLEX_UNIT_SP, if (isTall) 16f else 13f)
        views.setTextViewText(
            R.id.throwback_exercise,
            throwback?.exercise ?: if (snapshot?.lastSession == null) "No workouts yet" else "No throwback yet",
        )
        if (throwback != null) {
            views.setTextViewText(R.id.throwback_when, whenText(throwback.daysAgo))
            views.setTextViewText(R.id.throwback_gain, "+${throwback.gainPercent}%")
            views.setTextViewText(R.id.throwback_values, "${throwback.before} → ${throwback.now}")
        }
        if (!isNarrow) {
            val height = (size.heightDp - 20f).coerceIn(36f, 140f)
            val width = if (isTall) minOf(size.widthDp * 0.38f, 130f) else 64f
            views.setImageViewBitmap(R.id.throwback_bars, drawBars(context, throwback?.gainPercent, width, height))
        }
        return views
    }

    private fun whenText(daysAgo: Int) = when {
        daysAgo >= 330 -> "A year ago"
        daysAgo >= 150 -> "6 months ago"
        daysAgo >= 60 -> "3 months ago"
        else -> "A month ago"
    }

    private fun drawBars(context: Context, gainPercent: Int?, width: Float, height: Float) = recoveryBitmap(context, width, height) { canvas ->
        val primary = context.getColor(R.color.widget_primary)
        val muted = context.getColor(R.color.widget_surface_high)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val gap = width * 0.08f
        val barWidth = (width * 0.76f - gap) / 2
        val left = width - barWidth * 2 - gap
        val textSize = minOf(width * 0.25f, height * 0.3f)
        val top = textSize * 1.3f
        val radius = minOf(barWidth * 0.28f, 10f)
        val thenHeight = (height - top) * 100f / (100f + (gainPercent ?: 60).coerceAtLeast(0))

        paint.color = if (gainPercent == null) muted else blendColors(muted, primary, 0.25f)
        canvas.drawRoundRect(left, height - thenHeight, left + barWidth, height, radius, radius, paint)
        paint.color = if (gainPercent == null) muted else primary
        canvas.drawRoundRect(width - barWidth, top, width, height, radius, radius, paint)
        if (gainPercent == null) return@recoveryBitmap

        val confetti = listOf(primary, context.getColor(R.color.widget_accent), blendColors(muted, primary, 0.5f))
        val area = (height - thenHeight - top).coerceAtLeast(0f)
        listOf(0.02f to 0.15f, 0.2f to 0.55f, 0.38f to 0.05f, 0.5f to 0.4f, 0.05f to 0.8f).forEachIndexed { index, (x, y) ->
            paint.color = confetti[index % confetti.size]
            val dot = width * 0.022f
            if (area > dot * 3) canvas.drawCircle(dot + x * width * 0.9f, top + dot + y * (area - dot * 3), dot, paint)
        }

        paint.color = primary
        paint.textSize = textSize
        paint.typeface = Typeface.DEFAULT_BOLD
        paint.textAlign = Paint.Align.RIGHT
        canvas.drawText("+$gainPercent%", width, -paint.ascent() * 0.9f, paint)
    }
}
