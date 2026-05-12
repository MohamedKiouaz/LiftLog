package expo.modules.nativelib

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import java.util.Locale

class SessionFrequencyWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        updateWidgets(context, appWidgetManager, appWidgetIds)
    }

    companion object {
        private const val preferencesName = "session_frequency_widget"
        private const val sessionsPerWeekKey = "sessions_per_week"
        private const val labelKey = "label"
        private const val totalKey = "total"

        fun saveSnapshot(context: Context, snapshot: SessionFrequencyWidgetSnapshot) {
            context
                .getSharedPreferences(preferencesName, Context.MODE_PRIVATE)
                .edit()
                .putFloat(sessionsPerWeekKey, snapshot.sessionsPerWeek.toFloat())
                .putString(labelKey, snapshot.label)
                .putString(totalKey, snapshot.total)
                .apply()

            val appWidgetManager = AppWidgetManager.getInstance(context)
            val componentName = ComponentName(context, SessionFrequencyWidgetProvider::class.java)
            updateWidgets(context, appWidgetManager, appWidgetManager.getAppWidgetIds(componentName))
        }

        private fun updateWidgets(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetIds: IntArray,
        ) {
            val preferences = context.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)
            val views = RemoteViews(context.packageName, R.layout.session_frequency_widget).apply {
                setTextViewText(
                    R.id.session_frequency_value,
                    String.format(Locale.US, "%.1f", preferences.getFloat(sessionsPerWeekKey, 0f)),
                )
                preferences.getString(labelKey, null)?.let { setTextViewText(R.id.session_frequency_label, it) }
                preferences.getString(totalKey, null)?.let { setTextViewText(R.id.session_frequency_total, it) }
                launchIntent(context)?.let { setOnClickPendingIntent(R.id.session_frequency_widget_root, it) }
            }

            appWidgetIds.forEach { appWidgetManager.updateAppWidget(it, views) }
        }

        private fun launchIntent(context: Context): PendingIntent? {
            val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
            intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)

            return PendingIntent.getActivity(
                context,
                0,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }
    }
}
