package storyview.keepsake

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.Promise
import java.util.Locale

// Serialize setup, replacement and late engine callbacks on the main thread.
internal class ReplyReader {
  private val main = Handler(Looper.getMainLooper())
  private var engine: TextToSpeech? = null
  private var pending: Promise? = null
  private var timeout: Runnable? = null

  fun stop() { main.post { finish("stopped") } }

  private fun finish(result: String) {
    val old = pending ?: return
    pending = null
    timeout?.let { main.removeCallbacks(it) }
    timeout = null
    runCatching { engine?.stop() }
    runCatching { engine?.shutdown() }
    engine = null
    old.resolve(result)
  }

  fun start(context: Context, text: String, volume: Double, pace: Double, pitch: Double, promise: Promise) {
    main.post {
      finish("stopped")
      pending = promise
      val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (volume <= 0 || audio.ringerMode != AudioManager.RINGER_MODE_NORMAL ||
          audio.getStreamVolume(AudioManager.STREAM_MUSIC) == 0) {
        finish("silent")
        return@post
      }
      fun done(result: String) { main.post { if (pending === promise) finish(result) } }
      timeout = Runnable { if (pending === promise) finish("unavailable") }
      main.postDelayed(timeout!!, 60000)
      try {
        engine = TextToSpeech(context) { status ->
          main.post init@{
            if (pending !== promise) return@init
            val tts = engine
            if (tts == null || status != TextToSpeech.SUCCESS) {
              finish("unavailable")
              return@init
            }
            try {
              val default = tts.defaultEngine
              // Restrict private text to a preinstalled service and an installed offline voice.
              if (default == null || (context.packageManager.getApplicationInfo(default, 0).flags and android.content.pm.ApplicationInfo.FLAG_SYSTEM) == 0) {
                finish("unavailable")
                return@init
              }
              val locale = Locale.getDefault()
              val voices = tts.voices.orEmpty().filter {
                !it.isNetworkConnectionRequired &&
                  TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty() &&
                  it.locale.language == locale.language
              }
              val voice = voices.maxByOrNull { it.quality + if (it.locale == locale) 1000 else 0 }
              if (voice == null || tts.setVoice(voice) != TextToSpeech.SUCCESS ||
                  tts.voice?.name != voice.name || tts.voice?.isNetworkConnectionRequired != false) {
                finish("unavailable")
                return@init
              }
              tts.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
              tts.setSpeechRate(pace.toFloat())
              tts.setPitch(pitch.toFloat())
              tts.setOnUtteranceProgressListener(object: UtteranceProgressListener() {
                override fun onStart(id: String) {}
                override fun onDone(id: String) = done("done")
                @Deprecated("Android legacy callback")
                override fun onError(id: String) = done("unavailable")
              })
              val options = Bundle().apply {
                putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume.coerceIn(0.0,1.0).toFloat())
                putString(TextToSpeech.Engine.KEY_FEATURE_EMBEDDED_SYNTHESIS, "true")
              }
              if (tts.speak(text, TextToSpeech.QUEUE_FLUSH,options,"reply") != TextToSpeech.SUCCESS)
                finish("unavailable")
            } catch (_: Exception) { finish("unavailable") }
          }
        }
      } catch (_: Exception) { finish("unavailable") }
    }
  }
}
