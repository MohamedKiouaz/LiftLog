package expo.modules.nativelib.widgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import expo.modules.nativelib.R
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlin.math.abs
import kotlin.math.roundToInt

private val fallbackGapMs = TimeUnit.HOURS.toMillis(48)

internal sealed interface AdaptiveState {
    data class Recap(val session: LastSession, val untilMs: Long) : AdaptiveState
    data class Next(val workout: Workout) : AdaptiveState
    data class InProgress(val name: String, val workout: Workout?) : AdaptiveState
    data object Empty : AdaptiveState
}

internal fun adaptiveStateAt(snapshot: WidgetSnapshot?, nowMs: Long): AdaptiveState {
    val last = snapshot?.lastSession
    val next = snapshot?.nextSession
    val untilMs = (last?.finishedAtMs ?: 0) + (snapshot?.medianGapMs ?: fallbackGapMs) / 2
    return when {
        snapshot?.workoutInProgress != null -> AdaptiveState.InProgress(snapshot.workoutInProgress, snapshot.workoutNamed(snapshot.workoutInProgress))
        last != null && (next == null || nowMs < untilMs) -> AdaptiveState.Recap(last, untilMs)
        next != null -> AdaptiveState.Next(next)
        else -> AdaptiveState.Empty
    }
}

class AdaptiveWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val now = System.currentTimeMillis()
        val state = adaptiveStateAt(snapshot, now)
        if (state is AdaptiveState.Recap && state.untilMs > now) {
            context.getSystemService(AlarmManager::class.java).set(AlarmManager.RTC, state.untilMs, updateIntent(context))
        }
        val content = when (state) {
            is AdaptiveState.Recap -> recap(context, state.session, size)
            is AdaptiveState.Next -> workoutCard(context, "NEXT", "Start", state.workout.name, state.workout, size)
            is AdaptiveState.InProgress -> workoutCard(context, "IN PROGRESS", "Resume", state.name, state.workout, size)
            AdaptiveState.Empty -> emptyState(context)
        }
        return RemoteViews(context.packageName, R.layout.widget_adaptive).apply {
            removeAllViews(R.id.widget_root)
            addView(R.id.widget_root, content)
            setOnClickPendingIntent(R.id.widget_root, openApp(context))
        }
    }

    override fun onDisabled(context: Context) {
        context.getSystemService(AlarmManager::class.java).cancel(updateIntent(context))
    }

    private fun updateIntent(context: Context): PendingIntent {
        val ids = AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, javaClass))
        return PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, javaClass)
                .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun workoutCard(context: Context, eyebrow: String, action: String, name: String, workout: Workout?, size: WidgetSize): RemoteViews {
        val type = kindLabel(workout?.kind) ?: name
        return RemoteViews(context.packageName, R.layout.widget_adaptive_next).apply {
            setInt(R.id.widget_adaptive_card, "setBackgroundResource", kindBackground(workout?.kind))
            setTextViewText(R.id.widget_adaptive_eyebrow, eyebrow)
            setTextViewText(R.id.widget_adaptive_type, type)
            setTextViewText(R.id.widget_adaptive_name, name)
            setVisible(R.id.widget_adaptive_eyebrow, size.heightDp >= 64)
            setVisible(R.id.widget_adaptive_name, !name.equals(type, ignoreCase = true) && size.heightDp >= 78)
            setStartButton(context, R.id.widget_adaptive_play, R.id.widget_adaptive_start, action, wide = size.widthDp >= 230)
            setRows(context, R.id.widget_adaptive_rows, exerciseRows(workout, (size.heightDp - 86) / rowHeightDp), R.layout.widget_adaptive_row_on_kind)
        }
    }

    private class Page(val title: String, val headline: String?, val detail: String?, val rows: List<Pair<String, String>> = emptyList())

    private fun recap(context: Context, session: LastSession, size: WidgetSize): RemoteViews {
        val pages = recapPages(session, size)
        return RemoteViews(context.packageName, R.layout.widget_adaptive_recap).apply {
            removeAllViews(R.id.widget_adaptive_flipper)
            if (pages.size == 1) {
                setInt(R.id.widget_adaptive_flipper, "setFlipInterval", Int.MAX_VALUE)
            }
            pages.forEachIndexed { index, page ->
                val dots = if (pages.size > 1) pages.indices.joinToString("") { if (it == index) "●" else "○" } else ""
                addView(R.id.widget_adaptive_flipper, pageViews(context, page, dots))
            }
        }
    }

    private fun pageViews(context: Context, page: Page, dots: String) =
        RemoteViews(context.packageName, R.layout.widget_adaptive_page).apply {
            setTextViewText(R.id.widget_adaptive_page_title, page.title)
            setTextViewText(R.id.widget_adaptive_page_dots, dots)
            setTextViewText(R.id.widget_adaptive_page_headline, page.headline)
            setTextViewText(R.id.widget_adaptive_page_detail, page.detail)
            setVisible(R.id.widget_adaptive_page_headline, page.headline != null)
            setVisible(R.id.widget_adaptive_page_detail, page.detail != null)
            setRows(context, R.id.widget_adaptive_page_rows, page.rows)
        }

    private fun recapPages(session: LastSession, size: WidgetSize): List<Page> {
        val extraRows = ((size.heightDp - 100) / rowHeightDp).coerceIn(0, 5)
        return recordPages(session, extraRows) + performancePages(session, size, extraRows) + volumePage(session, extraRows)
    }

    private fun recordPages(session: LastSession, extraRows: Int): List<Page> {
        val records = session.records.distinctBy { it.exercise }
        fun page(record: PersonalRecord, rows: List<PersonalRecord>) = Page(
            title = "NEW PR · ${recordLabel(record.kind)}",
            headline = "${record.previous} → ${record.value}",
            detail = record.exercise,
            rows = rows.map { it.exercise to "${it.previous} → ${it.value}" },
        )
        return if (extraRows > 0) {
            records.take(1).map { page(it, records.drop(1).take(extraRows)) }
        } else {
            records.take(2).map { page(it, emptyList()) }
        }
    }

    private fun recordLabel(kind: String) = when (kind) {
        "heaviest" -> "WEIGHT"
        "oneRepMax" -> "1RM"
        "mostReps" -> "REPS"
        else -> "SET"
    }

    private fun performancePages(session: LastSession, size: WidgetSize, extraRows: Int): List<Page> {
        val best = session.exercises.filter { it.sets.isNotEmpty() }.sortedByDescending(::volumeOf)
        val listed = ((size.heightDp - 38) / rowHeightDp).coerceAtMost(8)
        return when {
            best.isEmpty() -> emptyList()
            listed < 2 || extraRows == 0 && size.widthDp < 230 -> best.take(2).map { Page("TOP LIFT", performance(it), it.name) }
            else -> listOf(Page("TOP LIFTS", null, null, best.take(listed).map { it.name to performance(it) }))
        }
    }

    private fun volumeOf(exercise: Exercise): Double {
        val numbers = Regex("\\d+(?:[.,]\\d+)?").findAll("${exercise.sets} ${exercise.weight}")
        val values = numbers.map { it.value.replace(',', '.').toDouble() }.toList()
        return if (values.size < 3) 0.0 else values[0] * values[1] * values[2]
    }

    private fun volumePage(session: LastSession, extraRows: Int): Page {
        val name = kindLabel(session.kind) ?: session.name.uppercase()
        val sets = "${session.setCount} ${if (session.setCount == 1) "set" else "sets"}"
        val duration = session.durationMinutes?.takeIf { it > 0 }?.let { "$it min" }
        if (session.volumeKg <= 0) {
            return Page("$name DONE", sets, duration ?: session.name)
        }
        val change = session.previousVolumeKg?.takeIf { it > 0 }?.let { ((session.volumeKg / it - 1) * 100).roundToInt() }
        val detail = when {
            change == null -> listOfNotNull(sets, duration).joinToString(" · ")
            change == 0 -> "Same as last time"
            else -> "${if (change > 0) "▲" else "▼"} ${abs(change)}% vs last time"
        }
        val rows = if (change == null) emptyList() else listOfNotNull("Sets" to "${session.setCount}", duration?.let { "Duration" to it })
        return Page("$name VOLUME", String.format(Locale.US, "%,d kg", session.volumeKg.roundToInt()), detail, rows.take(extraRows))
    }
}

internal const val rowHeightDp = 22

internal fun WidgetSnapshot.workoutNamed(name: String): Workout? = (listOfNotNull(nextSession) + planWorkouts).find { it.name == name }

internal fun kindLabel(kind: String?) = kind?.uppercase(Locale.ROOT)

internal fun kindBackground(kind: String?) = when (kind) {
    "push" -> R.drawable.widget_adaptive_kind_push
    "pull" -> R.drawable.widget_adaptive_kind_pull
    "legs" -> R.drawable.widget_adaptive_kind_legs
    "upper" -> R.drawable.widget_adaptive_kind_upper
    "lower" -> R.drawable.widget_adaptive_kind_lower
    "full" -> R.drawable.widget_adaptive_kind_full
    else -> R.drawable.widget_adaptive_kind_other
}

internal fun performance(exercise: Exercise) = listOf(exercise.sets, exercise.weight).filter { it.isNotEmpty() }.joinToString(" · ")

internal fun exerciseRows(workout: Workout?, fits: Int): List<Pair<String, String>> {
    val rows = workout?.exercises.orEmpty().map { it.name to performance(it) }
    return when {
        fits <= 0 -> emptyList()
        rows.size <= fits -> rows
        fits == 1 -> listOf("${rows.size} exercises" to "")
        else -> rows.take(fits - 1) + ("+${rows.size - fits + 1} more" to "")
    }
}

internal fun emptyState(context: Context, text: String = "No workouts yet") =
    RemoteViews(context.packageName, R.layout.widget_adaptive_empty).apply {
        setTextViewText(R.id.widget_adaptive_empty_text, text)
    }

internal fun RemoteViews.setVisible(id: Int, visible: Boolean) = setViewVisibility(id, if (visible) View.VISIBLE else View.GONE)

internal fun RemoteViews.setRows(context: Context, id: Int, rows: List<Pair<String, String>>, layout: Int = R.layout.widget_adaptive_row) {
    setVisible(id, rows.isNotEmpty())
    removeAllViews(id)
    rows.forEach { (name, value) ->
        addView(id, RemoteViews(context.packageName, layout).apply {
            setTextViewText(R.id.widget_adaptive_row_name, name)
            setTextViewText(R.id.widget_adaptive_row_value, value)
        })
    }
}

internal fun RemoteViews.setStartButton(context: Context, playId: Int, startId: Int, action: String, wide: Boolean) {
    setVisible(playId, !wide)
    setVisible(startId, wide)
    setContentDescription(playId, action)
    setTextViewText(startId, action)
    val start = SnapshotWidgetProvider.startNextWorkout(context)
    setOnClickPendingIntent(playId, start)
    setOnClickPendingIntent(startId, start)
}
