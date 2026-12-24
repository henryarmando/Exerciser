package com.henryarmando.exerciser.lockedphone

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.SoundPool
import android.os.Build
import android.os.Handler
import android.os.Looper

/** Plays the app's sounds, lowering other apps' audio only while they play. */
class Sounds(context: Context) {
  /**
   * How long other audio stays lowered. A countdown beep is followed by another sound
   * a second later, so it holds until then rather than letting the music jump up between beeps.
   */
  enum class Sound(val file: Int, val lowerOthersForMs: Long) {
    COUNTDOWN(R.raw.countdown, 1200),
    EXERCISE_COMPLETE(R.raw.exercise_complete, 1000),
    WORKOUT_COMPLETE(R.raw.workout_complete, 2000)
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
  private val restoreOthers = Runnable { restoreOtherAudio() }

  fun play(sound: Sound) {
    handler.removeCallbacks(restoreOthers)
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
  private fun restoreOtherAudio() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      audioManager.abandonAudioFocusRequest(focusRequest!!)
    } else {
      audioManager.abandonAudioFocus(oldFocusListener)
    }
  }
}
