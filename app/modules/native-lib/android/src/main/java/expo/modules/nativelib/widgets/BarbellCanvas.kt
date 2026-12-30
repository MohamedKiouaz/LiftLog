package expo.modules.nativelib.widgets

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.Icon
import android.os.Build
import android.widget.RemoteViews
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

/** Draws in dp into an ImageView, once for light and once for dark so the launcher can switch by itself. */
internal object BarbellCanvas {
    private const val maxPixels = 300_000f

    fun setImage(context: Context, views: RemoteViews, viewId: Int, widthDp: Float, heightDp: Float, draw: Canvas.(Context) -> Unit) {
        fun bitmap(themed: Context) = bitmap(themed, widthDp.coerceAtLeast(16f), heightDp.coerceAtLeast(8f), draw)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            views.setIcon(
                viewId,
                "setImageIcon",
                Icon.createWithBitmap(bitmap(themed(context, Configuration.UI_MODE_NIGHT_NO))),
                Icon.createWithBitmap(bitmap(themed(context, Configuration.UI_MODE_NIGHT_YES))),
            )
        } else {
            views.setImageViewBitmap(viewId, bitmap(context))
        }
    }

    fun setTextColor(context: Context, views: RemoteViews, viewId: Int, color: Int) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            views.setColor(viewId, "setTextColor", color)
        } else {
            views.setTextColor(viewId, context.getColor(color))
        }
    }

    fun fill(color: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }

    fun stroke(color: Int, width: Float) = fill(color).apply {
        style = Paint.Style.STROKE
        strokeWidth = width
    }

    fun text(color: Int, size: Float, bold: Boolean = false) = fill(color).apply {
        textSize = size
        textAlign = Paint.Align.CENTER
        typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
    }

    fun mix(from: Int, to: Int, amount: Float): Int {
        fun channel(a: Int, b: Int) = (a + (b - a) * amount).roundToInt()
        return Color.rgb(
            channel(Color.red(from), Color.red(to)),
            channel(Color.green(from), Color.green(to)),
            channel(Color.blue(from), Color.blue(to)),
        )
    }

    private fun bitmap(context: Context, width: Float, height: Float, draw: Canvas.(Context) -> Unit): Bitmap {
        val scale = min(context.resources.displayMetrics.density, sqrt(maxPixels / (width * height)))
        val bitmap = Bitmap.createBitmap(
            (width * scale).toInt().coerceAtLeast(1),
            (height * scale).toInt().coerceAtLeast(1),
            Bitmap.Config.ARGB_8888,
        )
        Canvas(bitmap).apply { scale(scale, scale) }.draw(context)
        return bitmap
    }

    private fun themed(context: Context, night: Int): Context {
        val configuration = Configuration(context.resources.configuration)
        configuration.uiMode = (configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or night
        return context.createConfigurationContext(configuration)
    }
}
