package np.personal.expensetracker.smsinbox

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import android.util.Log

/**
 * Receives SMS_RECEIVED, keeps only messages from the configured bank sender,
 * and persists them to [SmsInboxStore]. Parsing happens later in TypeScript.
 */
class SmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

    val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
    if (parts.isEmpty()) return

    // One broadcast carries the PDUs of one (possibly multipart) message;
    // group by sender anyway in case a device batches several.
    val messages = parts
      .filterNotNull()
      .groupBy { it.originatingAddress ?: it.displayOriginatingAddress }
      .filterKeys { SmsSettings.matches(context, it) }
    if (messages.isEmpty()) return

    // Time the phone received it (the SMSC timestamp can be skewed).
    val receivedAt = System.currentTimeMillis()
    val pending = goAsync()
    Thread {
      try {
        val store = SmsInboxStore.get(context)
        for ((sender, pdus) in messages) {
          val body = pdus.joinToString(separator = "") { it.messageBody ?: "" }
          store.insert(sender!!, body, receivedAt)
        }
        SmsInboxModule.notifyNewMessages()
      } catch (e: Exception) {
        // Exception type only: never log sender/body/amounts.
        Log.e(TAG, "Failed to persist bank SMS: ${e.javaClass.simpleName}")
      } finally {
        pending.finish()
      }
    }.start()
  }

  companion object {
    private const val TAG = "SmsInbox"
  }
}
