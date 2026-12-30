package expo.modules.nativelib.widgets

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.Locale

/** The Kotlin side of `WidgetSnapshot` in `src/store/widgets/widget-snapshot.ts`. */
class WidgetSnapshot(json: JSONObject) {
    val locale: Locale = Locale.forLanguageTag(json.getString("locale"))
    val labels = Labels(json.getJSONObject("labels"))
    val lastSession = json.optJSONObject("lastSession")?.let(::LastSession)
    val nextSession = json.optJSONObject("nextSession")?.let(::Workout)
    val workoutInProgress = json.optText("workoutInProgress")
    val medianGapMs = json.optNumber("medianGapMs")?.toLong()
    val days = json.getJSONArray("days").map { Day(LocalDate.parse(it.getString("date")), it.getInt("workouts"), it.getDouble("volumeKg")) }
    val streak = json.getJSONObject("streak").let { streak ->
        Streak(
            streak.getJSONArray("trainedWeekStarts").let { weeks -> List(weeks.length()) { LocalDate.parse(weeks.getString(it)) } },
            streak.getInt("firstDayOfWeek"),
        )
    }
    val muscles = json.getJSONArray("muscles").map {
        Muscle(it.getString("key"), it.getString("label"), it.optNumber("lastTrainedMs")?.toLong())
    }
    val planWorkouts = json.getJSONArray("planWorkouts").map(::Workout)
    val throwbacks = json.getJSONArray("throwbacks").map {
        Throwback(it.getString("exercise"), it.getString("when"), it.getString("before"), it.getString("now"), it.getInt("gainPercent"))
    }
}

/** `kind` is push, pull, legs, upper, lower, full or null. */
open class Workout(json: JSONObject) {
    val name: String = json.getString("name")
    val kind = json.optText("kind")
    val kindLabel = json.optText("kindLabel")
    val exercises = json.getJSONArray("exercises").map { Exercise(it.getString("name"), it.getString("sets"), it.getString("weight")) }
}

class LastSession(json: JSONObject) : Workout(json) {
    val finishedAtMs = json.getLong("finishedAtMs")
    val sets: String = json.getString("sets")
    val duration = json.optText("duration")
    val volumeTitle: String = json.getString("volumeTitle")
    val volume = json.optText("volume")
    val volumeChange = json.optText("volumeChange")
    val records = json.getJSONArray("records").map {
        PersonalRecord(it.getString("label"), it.getString("exercise"), it.getString("value"), it.getString("previous"))
    }
}

/** Translated by the app. Some leave a `{count}` to fill in. */
class Labels(json: JSONObject) {
    val noWorkouts: String = json.getString("noWorkouts")
    val next: String = json.getString("next")
    val start: String = json.getString("start")
    val inProgress: String = json.getString("inProgress")
    val resume: String = json.getString("resume")
    val topLift: String = json.getString("topLift")
    val topLifts: String = json.getString("topLifts")
    val sets: String = json.getString("sets")
    val duration: String = json.getString("duration")
    val exercises: String = json.getString("exercises")
    val moreExercises: String = json.getString("moreExercises")
    val weekStreak: String = json.getString("weekStreak")
    val workout: String = json.getString("workout")
    val workouts: String = json.getString("workouts")
    val longestRest: String = json.getString("longestRest")
    val days: String = json.getString("days")
    val noThrowback: String = json.getString("noThrowback")
}

internal fun String.withCount(count: Number) = replace("{count}", "$count")

data class Exercise(val name: String, val sets: String, val weight: String)
data class PersonalRecord(val label: String, val exercise: String, val value: String, val previous: String)
data class Day(val date: LocalDate, val workouts: Int, val volumeKg: Double)
data class Muscle(val key: String, val label: String, val lastTrainedMs: Long?)
data class Throwback(val exercise: String, val whenText: String, val before: String, val now: String, val gainPercent: Int)

class Streak(val trainedWeekStarts: List<LocalDate>, val firstDayOfWeek: Int) {
    fun weekStart(date: LocalDate): LocalDate = date.minusDays(((date.dayOfWeek.value - firstDayOfWeek + 7) % 7).toLong())

    fun trainedThisWeek(today: LocalDate = LocalDate.now()) = weekStart(today) in trainedWeekStarts

    /** Weeks in a row, counting this week once trained. A streak survives until a whole week is missed. */
    fun weeks(today: LocalDate = LocalDate.now()): Int {
        val trained = trainedWeekStarts.toSet()
        var week = weekStart(today)
        var weeks = if (week in trained) 1 else 0
        week = week.minusWeeks(1)
        while (week in trained) {
            weeks++
            week = week.minusWeeks(1)
        }
        return weeks
    }
}

private fun JSONObject.optText(key: String) = if (isNull(key)) null else getString(key)
private fun JSONObject.optNumber(key: String) = if (isNull(key)) null else get(key) as? Number
private fun <T> JSONArray.map(transform: (JSONObject) -> T) = List(length()) { transform(getJSONObject(it)) }
