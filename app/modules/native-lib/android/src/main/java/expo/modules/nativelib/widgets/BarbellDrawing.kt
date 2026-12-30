package expo.modules.nativelib.widgets

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import expo.modules.nativelib.R
import kotlin.math.atan
import kotlin.math.min

/** One side carries 2.5 kg for every week. `diameter` and `thickness` are relative to the largest plate. */
private enum class BarbellPlate(val kg: Double, val color: Int, val diameter: Float, val thickness: Float) {
    RED(25.0, 0xFFD7302C.toInt(), 1f, 0.17f),
    BLUE(20.0, 0xFF1F66D1.toInt(), 1f, 0.15f),
    YELLOW(15.0, 0xFFF4B90B.toInt(), 0.9f, 0.135f),
    GREEN(10.0, 0xFF2C9C47.toInt(), 0.78f, 0.12f),
    WHITE(5.0, 0xFFEDEEE9.toInt(), 0.58f, 0.105f),
    SMALL(2.5, 0xFF5C6166.toInt(), 0.44f, 0.09f),
}

internal class BarbellDrawing(
    private val canvas: Canvas,
    private val context: Context,
    private val width: Float,
    private val height: Float,
    weeks: Int,
    private val lifted: Boolean,
) {
    private val largest = min(height * 0.74f, width * 0.27f)
    private val half = width / 2 - 1
    private val sleeveStart = half * 0.5f
    private val collarWidth = largest * 0.07f
    private val clipWidth = largest * 0.1f
    private val platesStart = sleeveStart + collarWidth
    private val gap = largest * 0.015f
    private val plates = load(weeks)
    private val floor = height - 2f
    private val stackDiameter = (plates.maxOfOrNull { it.diameter } ?: 0f) * largest
    private val bend = if (lifted) min(plates.sumOf { it.kg } / 75, 1.0).toFloat() * height * 0.07f else 0f
    private val restHeight = maxOf(stackDiameter / 2, largest * 0.29f)
    private val centerY = if (lifted) largest / 2 + 1 else floor - 1 - restHeight

    fun draw() {
        drawFloor()
        for (side in listOf(-1, 1)) {
            steel(side, 0f, sleeveStart, largest * 0.075f)
            knurling(side)
            steel(side, sleeveStart, half - 1, largest * 0.125f)
            part(side, sleeveStart + collarWidth / 2, collarWidth, largest * 0.24f, 0xFF9BA1A6.toInt())
            var at = platesStart + gap
            for (plate in plates) {
                val thickness = plate.thickness * largest
                part(side, at + thickness / 2, thickness, plate.diameter * largest, plate.color)
                at += thickness + gap
            }
            if (plates.isNotEmpty()) {
                part(side, at + clipWidth / 2, clipWidth, largest * 0.21f, 0xFF3F4448.toInt())
            }
        }
    }

    private fun load(weeks: Int): List<BarbellPlate> {
        var kg = weeks * 2.5
        var room = half - platesStart - clipWidth - 2
        return BarbellPlate.entries.flatMap { plate ->
            val taken = mutableListOf<BarbellPlate>()
            val space = plate.thickness * largest + gap
            while (kg >= plate.kg && room >= space) {
                taken += plate
                kg -= plate.kg
                room -= space
            }
            taken
        }
    }

    private fun drawFloor() {
        val line = BarbellCanvas.stroke(context.getColor(R.color.widget_surface_high), 2f).apply { strokeCap = Paint.Cap.ROUND }
        canvas.drawLine(2f, floor, width - 2, floor, line)
        val reach = (platesStart + half) / 2
        for (side in listOf(-1, 1)) {
            val x = width / 2 + side * reach
            if (lifted) {
                for ((radius, alpha) in listOf(0.42f to 40, 0.28f to 60)) {
                    val shadow = BarbellCanvas.fill(Color.argb(alpha, 0, 0, 0))
                    canvas.drawOval(RectF(x - largest * radius, floor - 2, x + largest * radius, floor + 2), shadow)
                }
            } else if (stackDiameter / 2 < restHeight) {
                val block = BarbellCanvas.fill(context.getColor(R.color.widget_on_surface_variant))
                val blockHalf = largest * 0.1f
                val blockX = width / 2 + side * (half - largest * 0.16f)
                canvas.drawRoundRect(
                    RectF(blockX - blockHalf, centerY + largest * 0.06f, blockX + blockHalf, floor),
                    1.5f, 1.5f, block,
                )
            }
        }
    }

    private fun yAt(distance: Float) = centerY + bend * (distance / half) * (distance / half)

    private fun steel(side: Int, from: Float, to: Float, thickness: Float) {
        fun line(color: Int, stroke: Float, offset: Float) {
            val path = Path()
            for (step in 0..12) {
                val distance = from + (to - from) * step / 12
                val x = width / 2 + side * distance
                if (step == 0) path.moveTo(x, yAt(distance) + offset) else path.lineTo(x, yAt(distance) + offset)
            }
            canvas.drawPath(path, BarbellCanvas.stroke(color, stroke))
        }
        line(0xFF666C71.toInt(), thickness, 0f)
        line(0xFF9CA2A7.toInt(), thickness * 0.66f, -thickness * 0.12f)
        line(0xFFE4E8EB.toInt(), thickness * 0.24f, -thickness * 0.2f)
    }

    private fun knurling(side: Int) {
        val paint = BarbellCanvas.stroke(0xAA474C50.toInt(), 0.5f)
        val reach = largest * 0.034f
        var distance = sleeveStart * 0.22f
        while (distance < sleeveStart * 0.84f) {
            val x = width / 2 + side * distance
            val y = yAt(distance)
            canvas.drawLine(x - reach / 2, y - reach, x + reach / 2, y + reach, paint)
            canvas.drawLine(x + reach / 2, y - reach, x - reach / 2, y + reach, paint)
            distance += 1.7f
        }
    }

    private fun part(side: Int, distance: Float, thickness: Float, diameter: Float, color: Int) {
        val rect = RectF(-thickness / 2, -diameter / 2, thickness / 2, diameter / 2)
        val radius = min(thickness * 0.35f, 2.5f)
        val shine = BarbellCanvas.mix(color, Color.WHITE, 0.35f)
        val shade = BarbellCanvas.mix(color, Color.BLACK, 0.35f)
        val body = BarbellCanvas.fill(color).apply {
            shader = LinearGradient(
                0f, rect.top, 0f, rect.bottom,
                intArrayOf(color, shine, color, shade), floatArrayOf(0f, 0.22f, 0.5f, 1f), Shader.TileMode.CLAMP,
            )
        }
        canvas.save()
        canvas.translate(width / 2 + side * distance, yAt(distance))
        canvas.rotate(side * Math.toDegrees(atan(2.0 * bend * distance / (half * half))).toFloat())
        canvas.drawRoundRect(rect, radius, radius, body)
        rect.inset(0.25f, 0.25f)
        canvas.drawRoundRect(rect, radius, radius, BarbellCanvas.stroke(shade, 0.5f))
        canvas.restore()
    }
}
