package expo.modules.nativelib.widgets

import android.content.Context
import android.widget.RemoteViews
import expo.modules.nativelib.R

class NextRecoveryWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews =
        RemoteViews(context.packageName, R.layout.widget_next_recovery)
}
