package np.personal.expensetracker.smsinbox

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Boots the JS runtime without UI so the TypeScript parser can drain the
 * native inbox and refresh the widget while the app is closed.
 * Task "SmsDrain" is registered in /index.js.
 */
class SmsHeadlessService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig =
    HeadlessJsTaskConfig(
      TASK_KEY,
      Arguments.createMap(),
      TIMEOUT_MS,
      true // also fine while the UI is open: draining is idempotent
    )

  companion object {
    const val TASK_KEY = "SmsDrain"
    private const val TIMEOUT_MS = 30_000L
  }
}
