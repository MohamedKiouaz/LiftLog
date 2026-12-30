package expo.modules.nativelib.widgets

import android.content.Context
import android.view.View
import android.widget.RemoteViews
import expo.modules.nativelib.R
import kotlin.math.min

class BarbellWidgetProvider : SnapshotWidgetProvider() {
    override fun render(context: Context, snapshot: WidgetSnapshot?, size: WidgetSize): RemoteViews {
        val weeks = snapshot?.streak?.weeks() ?: 0
        val lifted = snapshot?.streak?.trainedThisWeek() ?: false
        val hasWorkouts = !snapshot?.days.isNullOrEmpty()
        val tall = size.heightDp >= 130
        val stacked = tall || size.widthDp < 250
        val showState = hasWorkouts && (tall || !stacked)

        val views = RemoteViews(context.packageName, if (stacked) R.layout.widget_barbell_stacked else R.layout.widget_barbell)
        views.setTextViewText(
            R.id.widget_barbell_title,
            when {
                !hasWorkouts -> "No workouts yet"
                weeks == 0 -> "Empty bar"
                else -> "$weeks week streak"
            },
        )
        views.setTextViewText(R.id.widget_barbell_state, if (lifted) "Lifted this week" else "Not lifted yet this week")
        views.setViewVisibility(R.id.widget_barbell_state, if (showState) View.VISIBLE else View.GONE)

        val width = size.widthDp - if (stacked) 28f else 154f
        val height = min(size.heightDp - if (tall) 72f else if (stacked) 42f else 24f, width * 0.42f)
        BarbellCanvas.setImage(context, views, R.id.widget_barbell_image, width, height) { themed ->
            BarbellDrawing(this, themed, width, height, weeks, lifted).draw()
        }
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context))
        return views
    }
}
