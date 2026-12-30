package expo.modules.nativelib.widgets

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/** The Kotlin side of `WidgetSnapshot` in `src/store/widgets/widget-snapshot.ts`. */
class WidgetSnapshot(json: JSONObject) {
    val lastSession = json.optJSONObject("lastSession")?.let(::LastSession)
    val nextSession = json.optJSONObject("nextSession")?.let(::Workout)
    val workoutInProgress = json.optText("workoutInProgress")
    val medianGapMs = json.optNumber("medianGapMs")?.toLong()
    val days = json.getJSONArray("days").map { Day(LocalDate.parse(it.getString("date")), it.getInt("workouts"), it.getDouble("volumeKg")) }
    val streak = json.getJSONObject("streak").let { streak ->
        Streak(
            streak.getInt("weeks"),
            streak.getBoolean("trainedThisWeek"),
            streak.getJSONArray("trainedWeekStarts").let { weeks -> List(weeks.length()) { LocalDate.parse(weeks.getString(it)) } },
            streak.getInt("firstDayOfWeek"),
        )
    }
    val muscles = json.getJSONArray("muscles").map {
        Muscle(it.getString("key"), it.getString("label"), it.optNumber("lastTrainedMs")?.toLong(), it.getDouble("lastSets"), it.getDouble("setsLast7Days"))
    }
    val planWorkouts = json.getJSONArray("planWorkouts").map(::Workout)
    val throwbacks = json.getJSONArray("throwbacks").map {
        Throwback(it.getString("exercise"), LocalDate.parse(it.getString("date")), it.getInt("daysAgo"), it.getString("before"), it.getString("now"), it.getInt("gainPercent"))
    }
}

/** `kind` is push, pull, legs, upper, lower, full or null. */
open class Workout(json: JSONObject) {
    val name: String = json.getString("name")
    val kind = json.optText("kind")
    val exercises = json.getJSONArray("exercises").map { Exercise(it.getString("name"), it.getString("sets"), it.getString("weight")) }
    val muscles = json.getJSONArray("muscles").let { muscles -> List(muscles.length()) { muscles.getString(it) } }
}

class LastSession(json: JSONObject) : Workout(json) {
    val finishedAtMs = json.getLong("finishedAtMs")
    val durationMinutes = json.optNumber("durationMinutes")?.toInt()
    val volumeKg = json.getDouble("volumeKg")
    val previousVolumeKg = json.optNumber("previousVolumeKg")?.toDouble()
    val setCount = json.getInt("setCount")
    val records = json.getJSONArray("records").map {
        PersonalRecord(it.getString("kind"), it.getString("exercise"), it.getString("value"), it.getString("previous"))
    }
}

data class Exercise(val name: String, val sets: String, val weight: String)
/** `kind` is heaviest, oneRepMax, mostReps or bestSet. */
data class PersonalRecord(val kind: String, val exercise: String, val value: String, val previous: String)
data class Day(val date: LocalDate, val workouts: Int, val volumeKg: Double)
data class Muscle(val key: String, val label: String, val lastTrainedMs: Long?, val lastSets: Double, val setsLast7Days: Double)
data class Throwback(val exercise: String, val date: LocalDate, val daysAgo: Int, val before: String, val now: String, val gainPercent: Int)

class Streak(val weeksWhenWritten: Int, val trainedThisWeekWhenWritten: Boolean, val trainedWeekStarts: List<LocalDate>, val firstDayOfWeek: Int) {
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
