package com.henryarmando.exerciser.lockedphone

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.WindowManager
import com.facebook.react.ReactApplication
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.TimeZone
import kotlin.math.ceil

/**
 * The phone features that must work with the screen locked, and reminders. React Native's own timers stop
 * when the screen does, so the app asks this module to wake it at exact times instead.
 */
class LockedPhoneModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val handler = Handler(Looper.getMainLooper())
  private val wakes = mutableMapOf<Int, Runnable>()
  private var sounds: Sounds? = null
  private val timeZone = TimeZone.getDefault().id

  private val locationManager
    get() = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
  private val locationListener = object : LocationListener {
    override fun onLocationChanged(location: android.location.Location) {
      val ageMs = SystemClock.elapsedRealtime() - location.elapsedRealtimeNanos / 1_000_000
      sendEvent(
        "onLocation",
        mapOf(
          "latitude" to location.latitude,
          "longitude" to location.longitude,
          "accuracy" to if (location.hasAccuracy()) location.accuracy.toDouble() else null,
          "speed" to if (location.hasSpeed()) location.speed.toDouble() else null,
          // By the phone's clock, which can differ from the satellites' own time
          "time" to (System.currentTimeMillis() - ageMs).toDouble()
        )
      )
    }

    // Older Android versions crash if these are missing.
    override fun onProviderEnabled(provider: String) = Unit
    override fun onProviderDisabled(provider: String) = Unit

    @Deprecated("Only called by older Android versions")
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit
  }

  override fun definition() = ModuleDefinition {
    Name("LockedPhone")
    Events("onWake", "onLocation", "onReminderOpened")

    OnCreate { sounds = appContext.reactContext?.let { Sounds(it) } }

    OnDestroy {
      handler.post {
        wakes.values.forEach(handler::removeCallbacks)
        wakes.clear()
        sounds?.release()
        LockedPhoneService.noLongerWanted()
        LockedPhoneService.stopIfUnwanted()
      }
      appContext.reactContext?.let {
        (it.getSystemService(Context.LOCATION_SERVICE) as LocationManager).removeUpdates(locationListener)
      }
    }

    // JavaScript only learns the time zone when it starts, so without this the app would go on showing the
    // time and day of the place the user left. During a Session it waits until the next time.
    OnActivityEntersForeground {
      if (TimeZone.getDefault().id != timeZone && !LockedPhoneService.isWanted) {
        (context.applicationContext as? ReactApplication)?.reactHost?.reload("The time zone changed")
      }
    }

    Function("startRunningLocked") { title: String, text: String, clockAt: Double?, countsDown: Boolean, withLocation: Boolean ->
      LockedPhoneService.start(context, LockedPhoneService.Content(title, text, clockAt?.toLong(), countsDown), withLocation)
    }

    // Android refuses to start a service from the background, but lets a running one change its notification.
    Function("updateRunningLocked") { title: String, text: String, clockAt: Double?, countsDown: Boolean ->
      val content = LockedPhoneService.Content(title, text, clockAt?.toLong(), countsDown)
      handler.post { LockedPhoneService.update(content) }
      Unit
    }

    Function("stopRunningLocked") {
      LockedPhoneService.noLongerWanted()
      // Newer Android versions silence apps in the background, so let the last sound finish first.
      handler.postDelayed({ LockedPhoneService.stopIfUnwanted() }, sounds?.msUntilQuiet ?: 0)
      Unit
    }

    Function("elapsedRealtime") { SystemClock.elapsedRealtime().toDouble() }

    Function("wakeAfter") { id: Int, milliseconds: Double ->
      handler.post {
        val wake = Runnable {
          wakes.remove(id)
          sendEvent("onWake", mapOf("id" to id))
        }
        wakes[id] = wake
        handler.postDelayed(wake, ceil(milliseconds).toLong().coerceAtLeast(0))
      }
      Unit
    }

    Function("cancelWake") { id: Int ->
      handler.post { wakes.remove(id)?.let(handler::removeCallbacks) }
      Unit
    }

    // Not posted to the main thread, so that stopping right after a sound knows it is playing
    Function("playSound") { name: String -> sounds?.play(Sounds.Sound.valueOf(name)) }

    Function("startLocation") { startLocation() }

    Function("stopLocation") { locationManager.removeUpdates(locationListener) }

    Function("replaceReminders") { reminders: String -> Reminders.replaceAll(context, reminders) }

    Function("canShowReminders") { Reminders.canShow(context) }

    Function("openNotificationSettings") { Reminders.openSettings(context) }

    /** After one refusal Android asks once more. Before any, or after two, this is false. */
    Function("wereNotificationsRefusedOnce") {
      appContext.currentActivity?.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) ?: false
    }

    // Only when the app was running already. Otherwise it starts on Today anyway.
    OnNewIntent { intent ->
      if (Reminders.wasOpenedBy(intent)) sendEvent("onReminderOpened")
    }

    Function("keepScreenOn") { on: Boolean ->
      handler.post {
        val window = appContext.currentActivity?.window
        if (on) {
          window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
          window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
      }
      Unit
    }
  }

  /** The app asks for access first. If it was refused, this throws. */
  @SuppressLint("MissingPermission")
  private fun startLocation() {
    if (LocationManager.GPS_PROVIDER in locationManager.allProviders) {
      locationManager.requestLocationUpdates(
        LocationManager.GPS_PROVIDER,
        1000L,
        0f,
        locationListener,
        Looper.getMainLooper()
      )
    }
  }
}
