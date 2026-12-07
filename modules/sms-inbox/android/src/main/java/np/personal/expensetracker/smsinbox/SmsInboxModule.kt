package np.personal.expensetracker.smsinbox

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class SmsInboxModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }.applicationContext

  override fun definition() = ModuleDefinition {
    Name("SmsInbox")

    // Payload-free: JS reacts by draining the inbox. No SMS content crosses as an event.
    Events("onSms")

    OnCreate { active = WeakReference(this@SmsInboxModule) }
    OnDestroy {
      if (active?.get() === this@SmsInboxModule) active = null
    }

    Function("getPending") { SmsInboxStore.get(context).pending() }

    Function("pendingCount") { SmsInboxStore.get(context).count().toInt() }

    Function("ack") { ids: List<Double> ->
      SmsInboxStore.get(context).delete(ids.map { it.toLong() })
    }

    Function("getSenderId") { SmsSettings.senderId(context) }

    Function("setSenderId") { value: String ->
      require(value.isNotBlank()) { "Sender ID must not be empty" }
      SmsSettings.setSenderId(context, value)
    }

    /** Strings are preformatted in JS so money formatting lives in one place. */
    Function("updateWidget") { income: String, expense: String, monthKey: String ->
      TotalsWidgetProvider.save(context, income, expense, monthKey)
    }

    Function("isIgnoringBatteryOptimizations") {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    /** Shows the system "Let app always run in background?" dialog. */
    Function("requestIgnoreBatteryOptimizations") {
      val intent = Intent(
        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
        Uri.parse("package:${context.packageName}")
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
      } catch (e: Exception) {
        context.startActivity(
          Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
    }
  }

  companion object {
    @Volatile private var active: WeakReference<SmsInboxModule>? = null

    /** Called by the receiver; a no-op when the app/JS is not running. */
    fun notifyNewMessages() {
      active?.get()?.let { module ->
        try {
          module.sendEvent("onSms")
        } catch (_: Exception) {
          // JS not ready; rows stay in the inbox and are drained on next launch/foreground.
        }
      }
    }
  }
}
