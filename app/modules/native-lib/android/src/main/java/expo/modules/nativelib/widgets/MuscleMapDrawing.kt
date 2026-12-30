package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import expo.modules.nativelib.R
import org.json.JSONObject

/** The front and back figures, side by side. */
internal class MuscleMapDrawing private constructor(json: JSONObject) {
    private class Region(val muscle: String?, val isMuscle: Boolean, val path: Path)

    private val figureWidth = json.getDouble("width").toFloat()
    private val height = json.getDouble("height").toFloat()
    private val width = figureWidth * 2 + figureGap
    private val regions = figure(json.getJSONObject("front"), 0f) + figure(json.getJSONObject("back"), figureWidth + figureGap)

    val aspectRatio = width / height

    private fun figure(json: JSONObject, left: Float): List<Region> {
        val dx = left - json.getDouble("x").toFloat()
        val dy = -json.getDouble("y").toFloat()
        val regions = json.getJSONArray("regions")
        return List(regions.length()) { index ->
            val region = regions.getJSONObject(index)
            val paths = region.getJSONArray("paths")
            val path = Path()
            repeat(paths.length()) { MusclePathParser(paths.getString(it)).addTo(path) }
            path.offset(dx, dy)
            Region(if (region.isNull("muscle")) null else region.getString("muscle"), region.getString("tone") == "muscle", path)
        }
    }

    fun draw(canvas: Canvas, widthDp: Float, bodyColor: Int, muscleColor: (String?) -> Int) {
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        canvas.save()
        canvas.scale(widthDp / width, widthDp / width)
        regions.forEach { region ->
            paint.color = if (region.isMuscle) muscleColor(region.muscle) else bodyColor
            canvas.drawPath(region.path, paint)
        }
        canvas.restore()
    }

    companion object {
        private const val figureGap = 40f

        @Volatile
        private var cached: MuscleMapDrawing? = null

        fun of(context: Context): MuscleMapDrawing = cached ?: MuscleMapDrawing(
            JSONObject(context.resources.openRawResource(R.raw.widget_muscle_map).bufferedReader().use { it.readText() }),
        ).also { cached = it }
    }
}

/**
 * Reads the commands the muscle map uses. Android's own parser cannot read arc flags written without a separator.
 * Arcs become lines, because each one here is a rounded corner of about a unit.
 */
private class MusclePathParser(private val data: String) {
    private var index = 0
    private var x = 0f
    private var y = 0f

    fun addTo(path: Path) {
        var command = ' '
        var startX = 0f
        var startY = 0f
        while (hasMore()) {
            if (data[index].isLetter()) command = data[index++]
            when (command) {
                'M', 'm' -> {
                    if (command == 'M') {
                        x = 0f
                        y = 0f
                    }
                    moveBy(number(), number())
                    startX = x
                    startY = y
                    path.moveTo(x, y)
                    command = 'l'
                }
                'l' -> {
                    moveBy(number(), number())
                    path.lineTo(x, y)
                }
                'q' -> {
                    val controlX = x + number()
                    val controlY = y + number()
                    moveBy(number(), number())
                    path.quadTo(controlX, controlY, x, y)
                }
                'c' -> {
                    val firstX = x + number()
                    val firstY = y + number()
                    val secondX = x + number()
                    val secondY = y + number()
                    moveBy(number(), number())
                    path.cubicTo(firstX, firstY, secondX, secondY, x, y)
                }
                'a' -> {
                    repeat(3) { number() }
                    repeat(2) { flag() }
                    moveBy(number(), number())
                    path.lineTo(x, y)
                }
                'z', 'Z' -> {
                    path.close()
                    x = startX
                    y = startY
                    command = ' '
                }
                else -> error("Unknown path command '$command'")
            }
        }
    }

    private fun moveBy(dx: Float, dy: Float) {
        x += dx
        y += dy
    }

    private fun hasMore(): Boolean {
        while (index < data.length && (data[index] == ' ' || data[index] == ',')) index++
        return index < data.length
    }

    private fun flag() {
        hasMore()
        index++
    }

    private fun number(): Float {
        hasMore()
        val start = index
        if (data[index] == '-' || data[index] == '+') index++
        var hasDot = false
        while (index < data.length && (data[index].isDigit() || (data[index] == '.' && !hasDot))) {
            if (data[index] == '.') hasDot = true
            index++
        }
        return data.substring(start, index).toFloat()
    }
}
