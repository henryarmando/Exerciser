package com.henryarmando.exerciser.lockedphone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * Keeps the app running with the phone locked. Android requires its notification to be
 * visible for as long as it runs.
 */
class LockedPhoneService : Service() {
  private var wakeLock: PowerManager.WakeLock? = null
  private var latestStart = 0

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val type = when {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.Q -> 0
      else -> {
        val location =
          if (intent?.getBooleanExtra(WITH_LOCATION, false) == true) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0
        val health =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else 0
        location or health
      }
    }
    ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(content), type)

    if (wakeLock == null) {
      // Without this the processor sleeps soon after the screen does, and timers stop.
      wakeLock = (getSystemService(Context.POWER_SERVICE) as PowerManager)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Exerciser:LockedPhone")
        .apply { acquire(LONGEST_USE_MS) }
    }

    service = this
    latestStart = startId
    stopIfUnwanted()
    return START_NOT_STICKY
  }

  /** The user swiped the app away, which also ends the code this service was keeping alive. */
  override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

  override fun onDestroy() {
    wakeLock?.takeIf { it.isHeld }?.release()
    if (service === this) service = null
    super.onDestroy()
  }

  private fun notification(content: Content): Notification {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      // Many phones hide low-importance notifications on the lock screen, so this one has normal
      // importance with its sound and vibration removed.
      val channel = NotificationChannel(CHANNEL, "Workout in progress", NotificationManager.IMPORTANCE_DEFAULT).apply {
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
      (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).run {
        createNotificationChannel(channel)
        deleteNotificationChannel(OLD_CHANNEL)
      }
    }
    val openApp = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    return NotificationCompat.Builder(this, CHANNEL)
      .setContentTitle(content.title)
      .setContentText(content.text)
      .setSmallIcon(R.drawable.locked_phone_notification)
      .setColor(0xFFFF6A4D.toInt())
      .setContentIntent(openApp)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      // Android keeps this clock running by itself.
      .setShowWhen(content.clockAt != null)
      .setUsesChronometer(content.clockAt != null)
      .setChronometerCountDown(content.clockAt != null && content.countsDown)
      .setWhen(content.clockAt ?: System.currentTimeMillis())
      .build()
  }

  /** What the notification says. Its clock runs down to `clockAt` or up from it. Null shows none. */
  class Content(val title: String, val text: String, val clockAt: Long?, val countsDown: Boolean)

  companion object {
    private const val CHANNEL = "workout-in-progress"
    private const val OLD_CHANNEL = "workout" // Used by 0.2.0. A channel's importance can't be raised later.
    private const val NOTIFICATION_ID = 1
    private const val WITH_LOCATION = "withLocation"
    private const val LONGEST_USE_MS = 6 * 60 * 60 * 1000L

    @Volatile
    private var wanted = false
    val isWanted get() = wanted
    private var service: LockedPhoneService? = null // Main thread only

    /** Kept here, so that a change made before the service has started isn't lost. */
    @Volatile
    private var content = Content("", "", null, false)

    /** Throws if the app isn't on screen, because Android only allows this from there. */
    fun start(context: Context, content: Content, withLocation: Boolean) {
      this.content = content
      wanted = true
      ContextCompat.startForegroundService(
        context,
        Intent(context, LockedPhoneService::class.java)
          .putExtra(WITH_LOCATION, withLocation)
      )
    }

    /** Call on the main thread. Works from the background too, unlike `start`. */
    fun update(content: Content) {
      if (!wanted) return
      this.content = content
      service?.let {
        // The same id, so this replaces the service's own notification
        (it.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
          .notify(NOTIFICATION_ID, it.notification(content))
      }
    }

    fun noLongerWanted() {
      wanted = false
    }

    /**
     * Call on the main thread. Android crashes an app that stops a service it is still
     * starting, so in that case this does nothing and the service stops itself once started.
     */
    fun stopIfUnwanted() {
      if (!wanted) service?.let { it.stopSelfResult(it.latestStart) }
    }
  }
}
