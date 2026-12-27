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
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread
import kotlin.math.max

/** Firefly's voice and its hearing for a spoken conversation. Sound never leaves this process, and none is saved. */
class VoiceModule : Module() {
  // One at a time: opening, speaking and closing all touch the same engine.
  private val work = Cores.worker("firefly-words")
  private val hearing = Cores.worker("firefly-hearing")
  @Volatile private var mouth = 0L
  private var ears = 0L
  private var bangla: Bangla? = null
  @Volatile private var earsPath = ""
  @Volatile private var deaf = false
  // What it made of the words so far, begun while waiting to be sure they were the last.
  @Volatile private var early: Early? = null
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
          mouth = Engine.open(path(words), path(sound), path(steer), (Cores.quick / 2).coerceAtLeast(1))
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
          shutEars()
          runCatching {
            if (model.endsWith(".onnx")) bangla = open(model) else ears = Engine.earsOpen(path(model), Cores.quick)
          }
          if (ears != 0L || bangla != null) earsPath = model
        }
        promise.resolve(earsPath == model)
      }
    }
    AsyncFunction("closeEars") { promise: Promise ->
      deafen(true)
      hearing.execute { shutEars(); promise.resolve(null) }
    }
    // The words in what listen() last heard.
    AsyncFunction("understand") { language: String, promise: Promise ->
      deafen(false)
      hearing.execute {
        val sound = heard
        val known = early
        early = null
        promise.resolve(
          if (sound.isEmpty()) ""
          else runCatching {
            bangla?.let { if (known != null && known.of == sound.size) known.words else it.words(sound) { deaf } }
              ?: if (ears == 0L) "" else String(Engine.understand(ears, sound, language), Charsets.UTF_8).trim()
          }.getOrDefault("")
        )
        heard = ShortArray(0)
      }
    }
    AsyncFunction("stopUnderstanding") { deafen(true) }
    // Writes down spoken Bengali from 16 kHz sound, as Base64 of 16-bit samples.
    AsyncFunction("writeBangla") { model: String, pcm: String, promise: Promise ->
      deafen(false)
      hearing.execute {
        runCatching {
          val bytes = java.nio.ByteBuffer.wrap(android.util.Base64.decode(pcm, android.util.Base64.DEFAULT)).order(java.nio.ByteOrder.LITTLE_ENDIAN).asShortBuffer()
          val sound = ShortArray(bytes.remaining()).also { bytes.get(it) }
          val mine = if (earsPath == model) null else open(model)
          try { (mine ?: bangla!!).words(sound) { deaf } } finally { mine?.close() }
        }.onSuccess { promise.resolve(it) }.onFailure { promise.reject("ears", "The words could not be written down", it) }
      }
    }
    // How many of the phone's cores are quick ones.
    Function("cores") { Cores.quick }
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
      deafen(true)
      hearing.execute { shutEars() }
      hearing.shutdown()
      work.execute { val old = mouth; mouth = 0; if (old != 0L) Engine.close(old) }
      work.shutdown()
    }
  }

  private fun path(uri: String) = requireNotNull(Uri.parse(uri).path)
  private fun open(model: String) = Bangla(requireNotNull(appContext.reactContext), path(model), Cores.quick)
  private fun deafen(on: Boolean) { deaf = on; Engine.earsStop(on) }
  private fun shutEars() {
    if (ears != 0L) Engine.earsClose(ears)
    bangla?.close()
    ears = 0
    bangla = null
    early = null
    earsPath = ""
  }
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
        var guessed = 0
        early = null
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
          // The Bengali ears are quick enough to read the words in the pause that ends a turn. If more
          // words come, they simply read it all again.
          val still = Engine.still(ear)
          if (still == 0) guessed = 0
          else if (still >= PAUSE && guessed == 0 && earsPath.endsWith(".onnx")) {
            guessed = 1
            val sofar = Engine.heard(ear)
            hearing.execute { runCatching { early = bangla?.let { Early(sofar.size, it.words(sofar) { stopped }) } } }
          }
          if (now == Engine.NOBODY) return 0.0
          if (now == Engine.DONE || (finished && talking)) {
            val all = Engine.heard(ear)
            // The silence after the last word says nothing, so what was read in it still holds.
            heard = if (guessed == 1 && still >= PAUSE) all.copyOf(all.size - (still - PAUSE) * STEP) else all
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

  private class Early(val of: Int, val words: String)

  private companion object {
    const val PAUSE = 16
    const val STEP = 320
    val sound: AudioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    fun loudness(pcm: ShortArray, from: Int, n: Int): Double {
      var sum = 0.0
      for (i in from until from + n) sum += pcm[i].toDouble() * pcm[i]
      return kotlin.math.sqrt(sum / n) / 32768
    }
  }
}
