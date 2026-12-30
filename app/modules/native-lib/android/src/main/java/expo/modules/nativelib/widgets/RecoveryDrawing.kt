package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import kotlin.math.roundToInt
import kotlin.math.sqrt

internal const val hourMs = 3_600_000L
private const val maxBitmapPixels = 500_000f

/** A bitmap of the given size in dp, drawn in dp coordinates. */
internal fun recoveryBitmap(context: Context, widthDp: Float, heightDp: Float, draw: (Canvas) -> Unit): Bitmap {
    val width = widthDp.coerceAtLeast(1f)
    val height = heightDp.coerceAtLeast(1f)
    val scale = minOf(context.resources.displayMetrics.density, sqrt(maxBitmapPixels / (width * height)))
    val bitmap = Bitmap.createBitmap(
        (width * scale).roundToInt().coerceAtLeast(1),
        (height * scale).roundToInt().coerceAtLeast(1),
        Bitmap.Config.ARGB_8888,
    )
    bitmap.density = (160 * scale).roundToInt().coerceAtLeast(1)
    draw(Canvas(bitmap).apply { scale(scale, scale) })
    return bitmap
}

internal fun blendColors(from: Int, to: Int, amount: Float): Int {
    val mix = { a: Int, b: Int -> (a + (b - a) * amount.coerceIn(0f, 1f)).roundToInt() }
    return Color.rgb(
        mix(Color.red(from), Color.red(to)),
        mix(Color.green(from), Color.green(to)),
        mix(Color.blue(from), Color.blue(to)),
    )
}
