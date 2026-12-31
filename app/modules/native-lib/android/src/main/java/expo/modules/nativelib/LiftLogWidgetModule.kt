package expo.modules.nativelib

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.nativelib.widgets.SnapshotWidgetProvider

class LiftLogWidgetModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("LiftLogWidget")

        Function("updateSessionFrequency") { snapshot: SessionFrequencyWidgetSnapshot ->
            appContext.reactContext?.let { SessionFrequencyWidgetProvider.saveSnapshot(it, snapshot) }
        }

        Function("updateWidgets") { snapshotJson: String ->
            appContext.reactContext?.let { SnapshotWidgetProvider.saveSnapshot(it, snapshotJson) }
        }

        Function("refreshWidgetAt") { provider: String, timeMs: Double? ->
            appContext.reactContext?.let { refreshWidgetAt(it, provider, timeMs?.toLong()) }
        }
    }
}

private fun refreshWidgetAt(context: Context, provider: String, timeMs: Long?) {
    val component = ComponentName(context.packageName, "${context.packageName}.$provider")
    val intent = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .setComponent(component)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, AppWidgetManager.getInstance(context).getAppWidgetIds(component))
    val pending = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val alarms = context.getSystemService(AlarmManager::class.java)
    if (timeMs != null && timeMs > System.currentTimeMillis()) alarms.set(AlarmManager.RTC, timeMs, pending) else alarms.cancel(pending)
}

class SessionFrequencyWidgetSnapshot : Record {
    @Field
    val sessionsPerWeek: Double = 0.0

    @Field
    val label: String = ""

    @Field
    val total: String = ""
}
