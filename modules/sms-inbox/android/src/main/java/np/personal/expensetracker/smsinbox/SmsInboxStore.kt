package np.personal.expensetracker.smsinbox

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/**
 * Durable native hand-off queue. The receiver writes here even when the JS
 * runtime is not running; the app drains it and acks rows only after they are
 * committed to the main database. Never log message contents.
 */
class SmsInboxStore private constructor(context: Context) :
  SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {

  override fun onCreate(db: SQLiteDatabase) {
    db.execSQL(
      """
      CREATE TABLE inbox (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender TEXT NOT NULL,
        body TEXT NOT NULL,
        received_at INTEGER NOT NULL
      )
      """.trimIndent()
    )
  }

  override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
    // No upgrades yet. Never drop the table: it may hold unprocessed messages.
  }

  fun insert(sender: String, body: String, receivedAt: Long): Long {
    val values = ContentValues().apply {
      put("sender", sender)
      put("body", body)
      put("received_at", receivedAt)
    }
    return writableDatabase.insertOrThrow("inbox", null, values)
  }

  fun pending(limit: Int = 500): List<Map<String, Any>> {
    val rows = mutableListOf<Map<String, Any>>()
    readableDatabase.query(
      "inbox", arrayOf("id", "sender", "body", "received_at"),
      null, null, null, null, "id ASC", limit.toString()
    ).use { c ->
      while (c.moveToNext()) {
        rows.add(
          mapOf(
            // Doubles cross the JS bridge as numbers; ids and ms timestamps fit exactly.
            "nativeId" to c.getLong(0).toDouble(),
            "sender" to c.getString(1),
            "body" to c.getString(2),
            "receivedAt" to c.getLong(3).toDouble(),
          )
        )
      }
    }
    return rows
  }

  fun count(): Long =
    readableDatabase.compileStatement("SELECT COUNT(*) FROM inbox").use { it.simpleQueryForLong() }

  fun delete(ids: List<Long>) {
    if (ids.isEmpty()) return
    val db = writableDatabase
    db.beginTransaction()
    try {
      db.compileStatement("DELETE FROM inbox WHERE id = ?").use { stmt ->
        for (id in ids) {
          stmt.bindLong(1, id)
          stmt.executeUpdateDelete()
          stmt.clearBindings()
        }
      }
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
  }

  companion object {
    private const val DB_NAME = "sms_inbox.db"
    private const val DB_VERSION = 1

    @Volatile private var instance: SmsInboxStore? = null

    fun get(context: Context): SmsInboxStore =
      instance ?: synchronized(this) {
        instance ?: SmsInboxStore(context.applicationContext).also { instance = it }
      }
  }
}
