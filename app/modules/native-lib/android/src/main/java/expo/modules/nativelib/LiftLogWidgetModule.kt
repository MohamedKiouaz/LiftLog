package expo.modules.nativelib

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
    }
}

class SessionFrequencyWidgetSnapshot : Record {
    @Field
    val sessionsPerWeek: Double = 0.0

    @Field
    val label: String = ""

    @Field
    val total: String = ""
}
