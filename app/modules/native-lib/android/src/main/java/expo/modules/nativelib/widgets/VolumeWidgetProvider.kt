package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.RectF
import android.text.SpannableString
import android.text.Spanned
import android.text.style.RelativeSizeSpan
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import expo.modules.nativelib.R
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.roundToInt

class VolumeWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val today = LocalDate.now()
        val volumes = snapshot?.days.orEmpty().associate { it.date to it.volumeKg }
        val dates = List(7) { today.minusDays(6L - it) }
        val bars = dates.map { volumes[it] ?: 0.0 }
        val total = bars.sum()
        val previous = dates.sumOf { volumes[it.minusDays(7)] ?: 0.0 }
        val tall = size.heightDp >= 130
        val showChart = tall || size.widthDp >= 200

        val views = RemoteViews(context.packageName, if (tall) R.layout.widget_volume_tall else R.layout.widget_volume)
        if (volumes.isEmpty()) {
            views.setTextViewText(R.id.widget_volume_total, "No workouts yet")
            views.setTextViewTextSize(R.id.widget_volume_total, TypedValue.COMPLEX_UNIT_SP, 14f)
            views.setInt(R.id.widget_volume_total, "setMaxLines", 2)
        } else {
            views.setTextViewText(R.id.widget_volume_total, kilograms(total))
        }

        views.setViewVisibility(R.id.widget_volume_change, if (previous > 0) View.VISIBLE else View.GONE)
        if (previous > 0) {
            val change = ((total / previous - 1) * 100).roundToInt()
            val arrow = if (change > 0) "▲ " else if (change < 0) "▼ " else ""
            views.setTextViewText(R.id.widget_volume_change, "$arrow${abs(change)}%")
            val color = if (change > 0) R.color.widget_primary else R.color.widget_on_surface_variant
            BarbellCanvas.setTextColor(context, views, R.id.widget_volume_change, color)
        }

        views.setViewVisibility(R.id.widget_volume_chart, if (showChart) View.VISIBLE else View.GONE)
        if (showChart) {
            val width = size.widthDp - if (tall) 28f else 136f
            val height = size.heightDp - if (tall) 86f else 24f
            drawChart(context, views, width, height, dates, bars)
        }
        views.setOnClickPendingIntent(R.id.widget_root, openStats(context))
        return views
    }

    private fun drawChart(context: Context, views: RemoteViews, width: Float, height: Float, dates: List<LocalDate>, bars: List<Double>) {
        val slot = width / bars.size
        val barWidth = min(slot * 0.68f, 22f)
        val labelled = height >= 40
        val textSize = if (height >= 80) 11f else 9f
        val bottom = if (labelled) height - textSize - 4 else height
        val highest = bars.max().coerceAtLeast(1.0)
        BarbellCanvas.setImage(context, views, R.id.widget_volume_chart, width, height) { themed ->
            val primary = themed.getColor(R.color.widget_primary)
            val surface = themed.getColor(R.color.widget_surface)
            bars.forEachIndexed { i, volume ->
                val isToday = i == bars.lastIndex
                val center = slot * (i + 0.5f)
                val color = when {
                    isToday -> primary
                    volume > 0 -> BarbellCanvas.mix(surface, primary, 0.45f)
                    else -> themed.getColor(R.color.widget_surface_high)
                }
                val top = bottom - (bottom * (volume / highest).toFloat()).coerceAtLeast(3f)
                val radius = min(barWidth * 0.3f, (bottom - top) / 2)
                drawRoundRect(RectF(center - barWidth / 2, top, center + barWidth / 2, bottom), radius, radius, BarbellCanvas.fill(color))
                if (labelled) {
                    val initial = dates[i].dayOfWeek.getDisplayName(TextStyle.NARROW, Locale.ENGLISH)
                    val textColor = themed.getColor(if (isToday) R.color.widget_on_surface else R.color.widget_on_surface_variant)
                    drawText(initial, center, height - 1.5f, BarbellCanvas.text(textColor, textSize, isToday))
                }
            }
        }
    }

    private fun kilograms(kg: Double): CharSequence {
        val text = String.format(Locale.ENGLISH, "%,d\u00A0kg", kg.roundToInt())
        return SpannableString(text).apply {
            setSpan(RelativeSizeSpan(0.65f), text.length - 2, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
    }
}
