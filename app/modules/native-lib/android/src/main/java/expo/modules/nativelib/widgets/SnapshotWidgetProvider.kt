package expo.modules.nativelib.widgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.widget.RemoteViews
import expo.modules.nativelib.R
import org.json.JSONException
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId

/** A widget drawn from the snapshot the app last wrote. It is redrawn every half hour and at midnight, so it can follow the time. */
abstract class SnapshotWidgetProvider : AppWidgetProvider() {
    /** `snapshot` is null until the app has run once. `size` is the widget's current size in dp. */
    abstract fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val snapshot = readSnapshot(context)
        ids.forEach { id ->
            try {
                manager.updateAppWidget(id, render(context, snapshot, WidgetSize.of(manager.getAppWidgetOptions(id))))
            } catch (error: Exception) {
                Log.e("LiftLogWidget", "Could not draw ${javaClass.simpleName}", error)
            }
        }
        updateAtMidnight(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
        onUpdate(context, manager, intArrayOf(id))
    }

    private fun updateAtMidnight(context: Context) {
        val intent = Intent(context, javaClass)
            .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, javaClass)))
        val pending = PendingIntent.getBroadcast(context, 100, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val midnight = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
        context.getSystemService(AlarmManager::class.java).set(AlarmManager.RTC, midnight, pending)
    }

    companion object {
        private const val preferencesName = "widget_snapshot"
        private const val snapshotKey = "json"

        private val providers = listOf(
            AdaptiveWidgetProvider::class.java,
            StreakWidgetProvider::class.java,
            CalendarWidgetProvider::class.java,
            RecoveryMapWidgetProvider::class.java,
            ThrowbackWidgetProvider::class.java,
        )

        fun saveSnapshot(context: Context, json: String) {
            context.getSharedPreferences(preferencesName, Context.MODE_PRIVATE).edit().putString(snapshotKey, json).commit()
            val manager = AppWidgetManager.getInstance(context)
            providers.forEach { provider ->
                val ids = manager.getAppWidgetIds(ComponentName(context, provider))
                if (ids.isNotEmpty()) {
                    context.sendBroadcast(
                        Intent(context, provider)
                            .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids),
                    )
                }
            }
        }

        private fun readSnapshot(context: Context): WidgetSnapshot? =
            context.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)
                .getString(snapshotKey, null)
                ?.let {
                    try {
                        WidgetSnapshot(JSONObject(it))
                    } catch (error: JSONException) {
                        Log.w("LiftLogWidget", "Another version of the app wrote the snapshot", error)
                        null
                    }
                }

        fun noWorkouts(context: Context, snapshot: WidgetSnapshot?): String =
            snapshot?.labels?.noWorkouts ?: context.getString(R.string.widget_no_workouts)

        /** Opens the app. */
        fun openApp(context: Context): PendingIntent = link(context, "liftlog://", 1)

        /** Resumes the workout in progress, or starts the next one in the plan. */
        fun startNextWorkout(context: Context): PendingIntent = link(context, "liftlog://start-next-workout", 2)

        fun openStats(context: Context): PendingIntent = link(context, "liftlog://stats", 3)

        fun openHistory(context: Context): PendingIntent = link(context, "liftlog://history", 4)

        private fun link(context: Context, url: String, requestCode: Int): PendingIntent =
            PendingIntent.getActivity(
                context,
                requestCode,
                Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
    }
}

data class WidgetSize(val widthDp: Int, val heightDp: Int) {
    companion object {
        fun of(options: Bundle) = WidgetSize(
            options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0).takeIf { it > 0 } ?: 160,
            options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0).takeIf { it > 0 } ?: 80,
        )
    }
}
