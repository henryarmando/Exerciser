package com.henryarmando.exerciser.lockedphone

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.SoundPool
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock

/** Plays the app's sounds, lowering other apps' audio only while they play. */
class Sounds(context: Context) {
  /**
   * How long other audio stays lowered. A countdown beep is followed by another sound
   * a second later, so it holds until then rather than letting the music jump up between beeps.
   */
  @Suppress("EnumEntryName") // Named as the app names them
  enum class Sound(val file: Int, val lowerOthersForMs: Long) {
    countdown(R.raw.countdown, 1200),
    exerciseComplete(R.raw.exercise_complete, 1000),
    workoutComplete(R.raw.workout_complete, 2000)
  }

  private val handler = Handler(Looper.getMainLooper())
  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  // Played at the music volume, and marked as guidance so Android lowers music rather than pausing it
  private val attributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()
  private val pool = SoundPool.Builder().setMaxStreams(2).setAudioAttributes(attributes).build()
  private val loaded = Sound.entries.associateWith { pool.load(context, it.file, 1) }

  private val focusRequest =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(attributes)
        .build()
    } else {
      null
    }
  private val oldFocusListener = AudioManager.OnAudioFocusChangeListener { }
  // Skipped if another sound has started since
  private val restoreOthers = Runnable { if (msUntilQuiet == 0L) restoreOtherAudio() }

  // Keeps the processor awake until other audio is restored, whatever else has stopped by then
  private val wakeLock = (context.getSystemService(Context.POWER_SERVICE) as PowerManager)
    .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Exerciser:Sounds")
    .apply { setReferenceCounted(false) }

  @Volatile
  private var quietAt = 0L

  /** How long until the last sound is over and other audio is restored. */
  val msUntilQuiet get() = (quietAt - SystemClock.uptimeMillis()).coerceAtLeast(0)

  @Synchronized
  fun play(sound: Sound) {
    handler.removeCallbacks(restoreOthers)
    wakeLock.acquire(sound.lowerOthersForMs + 1000)
    quietAt = SystemClock.uptimeMillis() + sound.lowerOthersForMs
    lowerOtherAudio()
    pool.play(loaded.getValue(sound), 1f, 1f, 1, 0, 1f)
    handler.postDelayed(restoreOthers, sound.lowerOthersForMs)
  }

  fun release() {
    handler.removeCallbacks(restoreOthers)
    restoreOtherAudio()
    pool.release()
  }

  @Suppress("DEPRECATION")
  private fun lowerOtherAudio() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      audioManager.requestAudioFocus(focusRequest!!)
    } else {
      audioManager.requestAudioFocus(
        oldFocusListener,
        AudioManager.STREAM_MUSIC,
        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
      )
    }
  }

  @Suppress("DEPRECATION")
  @Synchronized
  private fun restoreOtherAudio() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      audioManager.abandonAudioFocusRequest(focusRequest!!)
    } else {
      audioManager.abandonAudioFocus(oldFocusListener)
    }
    if (wakeLock.isHeld) wakeLock.release()
  }
}
