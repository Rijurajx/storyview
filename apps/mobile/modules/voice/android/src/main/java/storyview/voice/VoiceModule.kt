package storyview.voice

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.net.Uri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread
import kotlin.math.max

/** Firefly's voice and its hearing for a spoken conversation. Sound never leaves this process, and none is saved. */
class VoiceModule : Module() {
  // One at a time: opening, speaking and closing all touch the same engine.
  private val work = Executors.newSingleThreadExecutor()
  private val hearing = Executors.newSingleThreadExecutor()
  @Volatile private var mouth = 0L
  private var ears = 0L
  private var earsPath = ""
  @Volatile private var heard = ShortArray(0)
  @Volatile private var saying: Speech? = null
  @Volatile private var listening: Listener? = null

  override fun definition() = ModuleDefinition {
    Name("Voice")
    Events("level", "interrupted", "speaking")

    AsyncFunction("open") { words: String, sound: String, steer: String, promise: Promise ->
      work.execute {
        if (mouth == 0L) runCatching {
          // Making words and making sound run side by side, so each gets half of the quick cores.
          mouth = Engine.open(path(words), path(sound), path(steer), if (Runtime.getRuntime().availableProcessors() >= 8) 2 else 1)
        }
        promise.resolve(mouth != 0L)
      }
    }
    AsyncFunction("close") { promise: Promise ->
      hush()
      work.execute {
        val old = mouth
        mouth = 0
        if (old != 0L) Engine.close(old)
        promise.resolve(null)
      }
    }
    // Speaks the pieces one after another. Answers "done", "stopped", "silent" or "failed".
    AsyncFunction("say") { pieces: List<String>, feeling: Map<String, Double>, volume: Double, promise: Promise ->
      hush()
      val context = requireNotNull(appContext.reactContext)
      val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (volume <= 0 || audio.getStreamVolume(AudioManager.STREAM_MUSIC) == 0) promise.resolve("silent")
      else {
        val speech = Speech(audio, volume.toFloat())
        saying = speech
        work.execute {
          val result = runCatching { speech.run(pieces, feeling) }.getOrDefault("failed")
          if (saying === speech) saying = null
          promise.resolve(result)
        }
      }
    }
    AsyncFunction("hush") { hush() }
    // Whether earphones are in, so that Firefly can listen while it speaks without hearing itself.
    Function("earphones") { earphones() }
    AsyncFunction("openEars") { model: String, promise: Promise ->
      hearing.execute {
        if (earsPath != model) {
          Engine.earsClose(ears)
          ears = 0
          earsPath = ""
          runCatching { ears = Engine.earsOpen(path(model), 4) }
          if (ears != 0L) earsPath = model
        }
        promise.resolve(ears != 0L)
      }
    }
    AsyncFunction("closeEars") { promise: Promise ->
      Engine.earsStop(true)
      hearing.execute { shutEars(); promise.resolve(null) }
    }
    // The words in what listen() last heard.
    AsyncFunction("understand") { language: String, promise: Promise ->
      Engine.earsStop(false)
      hearing.execute {
        val sound = heard
        promise.resolve(
          if (ears == 0L || sound.isEmpty()) ""
          else runCatching { String(Engine.understand(ears, sound, language), Charsets.UTF_8).trim() }.getOrDefault("")
        )
        heard = ShortArray(0)
      }
    }
    AsyncFunction("stopUnderstanding") { Engine.earsStop(true) }
    // Waits for someone to speak, and answers with how many seconds they spoke for, or 0 if nobody did.
    // With `over`, it listens while Firefly speaks, and Firefly stops when it is clearly spoken to.
    AsyncFunction("listen") { over: Boolean, promise: Promise ->
      listening?.stop()
      val next = Listener(over, promise)
      listening = next
      next.start()
    }
    AsyncFunction("stopListening") { listening?.stop(); listening = null }
    // The person tapped to say that they have finished.
    AsyncFunction("finish") { listening?.finish() }
    OnActivityEntersBackground { hush(); listening?.stop(); listening = null }
    OnDestroy {
      hush(); listening?.stop()
      Engine.earsStop(true)
      hearing.execute { shutEars() }
      hearing.shutdown()
      work.execute { val old = mouth; mouth = 0; if (old != 0L) Engine.close(old) }
      work.shutdown()
    }
  }

  private fun path(uri: String) = requireNotNull(Uri.parse(uri).path)
  private fun shutEars() { Engine.earsClose(ears); ears = 0; earsPath = "" }
  private fun earphones(): Boolean {
    val audio = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
    return audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any {
      it.type in listOf(AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, AudioDeviceInfo.TYPE_USB_HEADSET, 26 /* TYPE_BLE_HEADSET */)
    }
  }
  private fun hush() { saying?.stop(); saying = null }

  private inner class Speech(private val audio: AudioManager, private val volume: Float) : Taker {
    private val queue = LinkedBlockingQueue<ShortArray>()
    private val end = ShortArray(0)
    @Volatile private var stopped = false
    @Volatile private var broken = false
    @Volatile private var made = 0L
    @Volatile private var began = 0L
    private var hope = 0.0

    fun stop() { stopped = true; queue.offer(end) }
    override fun take(pcm: ShortArray): Boolean {
      made += pcm.size
      queue.offer(pcm)
      return !stopped
    }

    fun run(pieces: List<String>, feeling: Map<String, Double>): String {
      if (stopped) return "stopped"
      if (mouth == 0L) return "failed"
      // About how long all of it will last, to know how much must be ready first on a slower phone.
      hope = pieces.sumOf { it.length } / 13.0
      began = System.nanoTime()
      val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(sound).build()
      audio.requestAudioFocus(focus)
      val player = thread(name = "firefly-voice") {
        runCatching { play() }.onFailure { broken = true; stopped = true }
      }
      var ok = true
      try {
        for ((i, piece) in pieces.withIndex()) {
          if (stopped) break
          if (i > 0) take(ShortArray(Engine.RATE / 5))
          ok = Engine.say(mouth, piece, feeling.keys.toTypedArray(), feeling.values.toDoubleArray(), 0.0, 4, this) || stopped
          if (!ok) break
        }
      } finally {
        queue.offer(end)
        player.join()
        audio.abandonAudioFocusRequest(focus)
      }
      return if (broken) "failed" else if (stopped) "stopped" else if (ok && made > 0) "done" else "failed"
    }

    private fun play() {
      val waiting = ArrayDeque<ShortArray>()
      var ready = 0
      var whole = false
      while (!whole) {
        val next = queue.take()
        if (next.isEmpty()) whole = true else { waiting.add(next); ready += next.size }
        if (stopped) return
        val pace = (System.nanoTime() - began) / 1e9 / max(0.1, made.toDouble() / Engine.RATE)
        // Start at once if the phone keeps up. Otherwise wait until it can finish without a gap.
        val need = 0.25 + if (pace > 0.9) hope * (1 - 0.9 / pace) else 0.0
        if (ready >= need * Engine.RATE) break
      }
      if (ready == 0) return
      val format = AudioFormat.Builder().setSampleRate(Engine.RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()
      val room = max(Engine.RATE / 4 * 2, AudioTrack.getMinBufferSize(Engine.RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT))
      val track = AudioTrack.Builder().setAudioAttributes(sound).setAudioFormat(format).setBufferSizeInBytes(room)
        .setTransferMode(AudioTrack.MODE_STREAM).build()
      var written = 0
      try {
        track.setVolume(volume)
        track.play()
        sendEvent("speaking", mapOf("after" to (System.nanoTime() - began) / 1e9))
        while (!stopped) {
          val pcm = waiting.removeFirstOrNull() ?: if (whole) break else queue.take()
          if (pcm.isEmpty()) break
          var at = 0
          // Small steps, so that it can stop in the middle of a word.
          while (at < pcm.size && !stopped) {
            val n = track.write(pcm, at, minOf(2205, pcm.size - at))
            if (n <= 0) return
            if (at % 4410 == 0) sendEvent("level", mapOf("level" to loudness(pcm, at, n), "mine" to true))
            at += n
          }
          written += at
        }
        if (!stopped) {
          track.stop()
          val until = System.nanoTime() + 2_000_000_000L
          while (!stopped && track.playbackHeadPosition < written && System.nanoTime() < until) Thread.sleep(20)
        }
      } finally {
        runCatching { track.pause(); track.flush() }
        track.release()
      }
    }
  }

  private inner class Listener(private val over: Boolean, private val promise: Promise) {
    @Volatile private var stopped = false
    @Volatile private var finished = false
    fun stop() { stopped = true }
    fun finish() { finished = true }
    fun start() { thread(name = "firefly-ear") { promise.resolve(runCatching { hear() }.getOrDefault(0.0)) } }

    @SuppressLint("MissingPermission")
    private fun hear(): Double {
      val rate = 16000
      // On the loudspeaker it would only interrupt itself. A tap still works.
      if (over && !earphones()) { while (!stopped) Thread.sleep(50); return 0.0 }
      val room = max(6400, AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT))
      // The call microphone takes Firefly's own voice out of what it hears.
      val source = if (over) MediaRecorder.AudioSource.VOICE_COMMUNICATION else MediaRecorder.AudioSource.VOICE_RECOGNITION
      val mic = AudioRecord(source, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, room)
      val echo = if (over && AcousticEchoCanceler.isAvailable()) AcousticEchoCanceler.create(mic.audioSessionId) else null
      val noise = if (NoiseSuppressor.isAvailable()) NoiseSuppressor.create(mic.audioSessionId) else null
      val ear = Engine.ear(over)
      try {
        if (mic.state != AudioRecord.STATE_INITIALIZED) return 0.0
        echo?.enabled = true
        noise?.enabled = true
        mic.startRecording()
        val pcm = ShortArray(320)
        var talking = false
        var turn = 0
        while (!stopped) {
          var n = 0
          while (n < pcm.size && !stopped) {
            val got = mic.read(pcm, n, pcm.size - n)
            if (got <= 0) return 0.0
            n += got
          }
          if (stopped) return 0.0
          val now = Engine.hear(ear, pcm)
          if (now == Engine.TALKING && !talking) {
            talking = true
            if (over) { hush(); sendEvent("interrupted", emptyMap<String, Any>()) }
          }
          if (++turn % 4 == 0 && (!over || talking)) sendEvent("level", mapOf("level" to Engine.level(ear), "mine" to false))
          if (now == Engine.NOBODY) return 0.0
          if (now == Engine.DONE || (finished && talking)) {
            heard = Engine.heard(ear)
            return heard.size / rate.toDouble()
          }
          if (finished) return 0.0
        }
        return 0.0
      } finally {
        Engine.forget(ear)
        runCatching { mic.stop() }
        echo?.release()
        noise?.release()
        mic.release()
      }
    }
  }

  private companion object {
    val sound: AudioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    fun loudness(pcm: ShortArray, from: Int, n: Int): Double {
      var sum = 0.0
      for (i in from until from + n) sum += pcm[i].toDouble() * pcm[i]
      return kotlin.math.sqrt(sum / n) / 32768
    }
  }
}
