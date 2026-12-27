package com.henryarmando.exerciser.lockedphone

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * Shows notifications at times set ahead, with the app closed too. The app works out which ones,
 * and this holds them. Their times are kept as the phone's clock will show them, so they stay right
 * when the time zone changes. tests/fakeReminders.ts follows the same rules, so change both together.
 */
internal object Reminders {
  private const val STORE = "reminders"
  private const val LIST = "list"
  private const val CHANNEL = "reminders"
  private const val NOTIFICATION_ID = 2 // Told apart by their tags. 1 is the Session's.
  private const val OPENED = "com.henryarmando.exerciser.REMINDER_OPENED"

  private const val WAITING = "waiting"
  private const val SHOWN = "shown"
  /** Its time had passed before the app asked for it, so it isn't shown. */
  private const val PAST = "past"

  private class Reminder(val id: String, val at: String, val title: String, val text: String, var state: String)

  /** Takes the app's whole list. Those it knew already keep their state, so none is shown twice. */
  @Synchronized
  fun replaceAll(context: Context, json: String) {
    val known = stored(context).associateBy { it.id }
    val now = System.currentTimeMillis()
    val reminders = parse(json, stateIfNew = { at -> if (timeOf(at) > now) WAITING else PAST })
    reminders.forEach { reminder -> known[reminder.id]?.let { reminder.state = it.state } }
    val ids = reminders.map { it.id }.toSet()
    val notifications = NotificationManagerCompat.from(context)
    known.keys.filter { it !in ids }.forEach { notifications.cancel(it, NOTIFICATION_ID) }
    settle(context, reminders)
  }

  /** Shows what is due and sets the alarm for the next one. Harmless to call at any moment. */
  @Synchronized
  fun settle(context: Context) {
    settle(context, stored(context))
  }

  private fun settle(context: Context, reminders: List<Reminder>) {
    createChannel(context)
    val now = System.currentTimeMillis()
    val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(now))
    for (reminder in reminders) {
      if (reminder.state == SHOWN) {
        // The clock or time zone may have moved on to another day before its time was up
        if (!reminder.at.startsWith(today)) NotificationManagerCompat.from(context).cancel(reminder.id, NOTIFICATION_ID)
        continue
      }
      if (timeOf(reminder.at) > now) {
        reminder.state = WAITING // Also when the clock was turned back to before it
      } else if (reminder.state == WAITING && reminder.at.startsWith(today)) {
        // Late if the phone was off, but never on another day
        show(context, reminder)
        reminder.state = SHOWN
      }
    }
    store(context, reminders)
    setAlarm(context, reminders.filter { it.state == WAITING }.map { timeOf(it.at) }.filter { it > now }.minOrNull())
  }

  /** Android forgets alarms when it restarts, so there is only ever one, for the next reminder. */
  private fun setAlarm(context: Context, time: Long?) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, RemindersReceiver::class.java),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
    when {
      time == null -> alarms.cancel(intent)
      Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms() ->
        alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, intent)
      // Only on Android 12, where the user can take exact alarms away. Then it may be late.
      else -> alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, intent)
    }
  }

  private fun show(context: Context, reminder: Reminder) {
    val openApp = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      // Another number than the Session's notification uses, or they would share one intent
      PendingIntent.getActivity(
        context,
        1,
        it.putExtra(OPENED, true),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      )
    }
    val notification = NotificationCompat.Builder(context, CHANNEL)
      .setContentTitle(reminder.title)
      .setContentText(reminder.text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(reminder.text))
      .setSmallIcon(R.drawable.locked_phone_notification)
      .setColor(0xFFFF6A4D.toInt())
      .setContentIntent(openApp)
      .setAutoCancel(true)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setDefaults(NotificationCompat.DEFAULT_ALL) // Only for Android 7. Later the channel decides.
      .setTimeoutAfter(untilMidnight()) // It speaks of today
      .build()
    // Android drops it if the user doesn't allow notifications.
    (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
      .notify(reminder.id, NOTIFICATION_ID, notification)
  }

  private fun untilMidnight(): Long {
    val midnight = Calendar.getInstance().apply {
      add(Calendar.DAY_OF_MONTH, 1)
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    return (midnight.timeInMillis - System.currentTimeMillis()).coerceAtLeast(1)
  }

  private fun createChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    // Its importance gives it the phone's usual notification sound
    val channel = NotificationChannel(CHANNEL, "Reminders", NotificationManager.IMPORTANCE_DEFAULT).apply {
      enableVibration(true)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(channel)
  }

  /** False if the user turned off the app's notifications, or only its reminders. */
  fun canShow(context: Context): Boolean {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
    return manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
  }

  fun openSettings(context: Context) {
    val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
    }
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  fun wasOpenedBy(intent: Intent) = intent.getBooleanExtra(OPENED, false)

  /** A time the clocks skip counts as the same length after the change. */
  private fun timeOf(at: String): Long = SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US).parse(at)!!.time

  private fun stored(context: Context): List<Reminder> {
    val json = context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(LIST, null) ?: return emptyList()
    return parse(json, stateIfNew = { WAITING })
  }

  private fun store(context: Context, reminders: List<Reminder>) {
    val list = JSONArray()
    for (reminder in reminders) {
      list.put(
        JSONObject()
          .put("id", reminder.id)
          .put("at", reminder.at)
          .put("title", reminder.title)
          .put("text", reminder.text)
          .put("state", reminder.state)
      )
    }
    // At once, because Android may end the app right after an alarm
    context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString(LIST, list.toString()).commit()
  }

  private fun parse(json: String, stateIfNew: (String) -> String): List<Reminder> {
    val list = JSONArray(json)
    return List(list.length()) { index ->
      val each = list.getJSONObject(index)
      val at = each.getString("at")
      val state = if (each.has("state")) each.getString("state") else stateIfNew(at)
      Reminder(each.getString("id"), at, each.getString("title"), each.getString("text"), state)
    }
  }
}

/**
 * Called for the alarm of the next reminder. Also after the phone restarts, the app is updated, or the
 * time or time zone changes, each of which loses the alarm or makes it wrong.
 */
class RemindersReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    Reminders.settle(context)
  }
}
