package np.personal.expensetracker.smsinbox

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.view.View
import android.widget.RemoteViews
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

/**
 * Home-screen widget: this month's incoming / outgoing totals.
 * It never computes money itself: JS writes preformatted strings via
 * SmsInbox.updateWidget(); the widget only checks the month is still current.
 */
class TotalsWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids)
  }

  companion object {
    private const val PREFS = "widget_state"
    private const val ZERO = "Rs 0.00"

    fun save(context: Context, income: String, expense: String, monthKey: String) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        .putString("income", income)
        .putString("expense", expense)
        .putString("month", monthKey)
        .apply()
      refresh(context)
    }

    /** Re-render every placed widget (e.g. after save or when an SMS lands). */
    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, TotalsWidgetProvider::class.java))
      if (ids.isNotEmpty()) render(context, manager, ids)
    }

    private fun currentMonthKey(): String {
      val cal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kathmandu"))
      return String.format(Locale.US, "%04d-%02d", cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1)
    }

    private fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val sameMonth = prefs.getString("month", null) == currentMonthKey()
      val income = if (sameMonth) prefs.getString("income", ZERO) else ZERO
      val expense = if (sameMonth) prefs.getString("expense", ZERO) else ZERO
      val pending = try { SmsInboxStore.get(context).count() } catch (_: Exception) { 0L }

      val views = RemoteViews(context.packageName, R.layout.widget_totals).apply {
        setTextViewText(R.id.widget_income, income)
        setTextViewText(R.id.widget_expense, expense)
        if (pending > 0) {
          setTextViewText(R.id.widget_pending, context.getString(R.string.widget_pending, pending))
          setViewVisibility(R.id.widget_pending, View.VISIBLE)
        } else {
          setViewVisibility(R.id.widget_pending, View.GONE)
        }
        context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { launch ->
          val pi = PendingIntent.getActivity(
            context, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
          )
          setOnClickPendingIntent(R.id.widget_root, pi)
        }
      }
      manager.updateAppWidget(ids, views)
    }
  }
}
