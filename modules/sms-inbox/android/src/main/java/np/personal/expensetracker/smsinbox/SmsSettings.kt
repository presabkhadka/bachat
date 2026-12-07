package np.personal.expensetracker.smsinbox

import android.content.Context

/** Sender filter shared by the receiver (native) and the settings screen (JS). */
object SmsSettings {
  private const val PREFS = "sms_inbox_prefs"
  private const val KEY_SENDER = "sender_id"
  const val DEFAULT_SENDER = "NABIL_ALERT"

  fun senderId(context: Context): String =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getString(KEY_SENDER, DEFAULT_SENDER) ?: DEFAULT_SENDER

  fun setSenderId(context: Context, value: String) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit().putString(KEY_SENDER, value.trim()).apply()
  }

  fun matches(context: Context, sender: String?): Boolean =
    sender != null && sender.trim().equals(senderId(context), ignoreCase = true)
}
