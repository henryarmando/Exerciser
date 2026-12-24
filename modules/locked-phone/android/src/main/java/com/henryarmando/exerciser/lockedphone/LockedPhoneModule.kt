package com.henryarmando.exerciser.lockedphone

import android.annotation.SuppressLint
import android.content.Context
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.WindowManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The phone features that must work with the screen locked. React Native's own timers stop
 * when the screen does, so the app asks this module to wake it at exact times instead.
 */
class LockedPhoneModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val handler = Handler(Looper.getMainLooper())
  private val wakes = mutableMapOf<Int, Runnable>()
  private var sounds: Sounds? = null

  private val locationManager
    get() = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
  private val locationListener = object : LocationListener {
    override fun onLocationChanged(location: android.location.Location) {
      sendEvent(
        "onLocation",
        mapOf(
          "latitude" to location.latitude,
          "longitude" to location.longitude,
          "accuracy" to if (location.hasAccuracy()) location.accuracy.toDouble() else null,
          "speed" to if (location.hasSpeed()) location.speed.toDouble() else null,
          "time" to location.time.toDouble()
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
    Events("onWake", "onLocation")

    OnCreate { sounds = appContext.reactContext?.let { Sounds(it) } }

    OnDestroy {
      handler.post {
        wakes.values.forEach(handler::removeCallbacks)
        wakes.clear()
      }
      sounds?.release()
      appContext.reactContext?.let {
        (it.getSystemService(Context.LOCATION_SERVICE) as LocationManager).removeUpdates(locationListener)
        LockedPhoneService.stop(it)
      }
    }

    Function("startRunningLocked") { title: String, text: String, withLocation: Boolean ->
      LockedPhoneService.start(context, title, text, withLocation)
    }

    Function("stopRunningLocked") { LockedPhoneService.stop(context) }

    Function("wakeAfter") { id: Int, milliseconds: Double ->
      handler.post {
        val wake = Runnable {
          wakes.remove(id)
          sendEvent("onWake", mapOf("id" to id))
        }
        wakes[id] = wake
        handler.postDelayed(wake, milliseconds.toLong().coerceAtLeast(0))
      }
      Unit
    }

    Function("cancelWake") { id: Int ->
      handler.post { wakes.remove(id)?.let(handler::removeCallbacks) }
      Unit
    }

    Function("playSound") { name: String ->
      val sound = Sounds.Sound.valueOf(name)
      handler.post { sounds?.play(sound) }
      Unit
    }

    Function("startLocation") { startLocation() }

    Function("stopLocation") { locationManager.removeUpdates(locationListener) }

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
