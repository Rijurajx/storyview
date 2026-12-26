package storyview.keepsake

import android.media.*
import android.net.Uri
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteOrder
import java.security.MessageDigest

class KeepsakeModule : Module() {
  private val reader = ReplyReader()
  override fun definition() = ModuleDefinition {
    Name("Keepsake")
    AsyncFunction("speak") { text: String, volume: Double, pace: Double, pitch: Double, promise: expo.modules.kotlin.Promise ->
      reader.start(requireNotNull(appContext.reactContext),text,volume,pace,pitch,promise)
    }
    AsyncFunction("stopSpeaking") { reader.stop() }
    OnActivityEntersBackground { reader.stop() }
    OnDestroy { reader.stop() }
    AsyncFunction("digest") { uri: String ->
      val hash = MessageDigest.getInstance("SHA-256")
      local(uri).inputStream().use { stream ->
        val buf = ByteArray(262144)
        while (true) {
          val n = stream.read(buf)
          if (n < 0) break
          hash.update(buf, 0, n)
        }
      }
      hash.digest().joinToString("") { "%02x".format(it) }
    }
    AsyncFunction("speech") { uri: String -> decode(local(uri)) }
  }

  private fun local(raw: String): File {
    val uri = Uri.parse(raw)
    require(uri.scheme == "file")
    val file = File(requireNotNull(uri.path)).canonicalFile
    val context = requireNotNull(appContext.reactContext)
    require(listOf(context.filesDir, context.cacheDir).any { file.startsWith(it.canonicalFile) })
    return file
  }

  // Decode at most two minutes. Average channels and integrate samples into 16 kHz bins.
  private fun decode(file: File): String {
    val source = MediaExtractor()
    try {
      source.setDataSource(file.path)
      val track = (0 until source.trackCount).first {
        source.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
      }
      source.selectTrack(track)
      val format = source.getTrackFormat(track)
      val codec = MediaCodec.createDecoderByType(requireNotNull(format.getString(MediaFormat.KEY_MIME)))
      try {
        codec.configure(format, null, null, 0)
        codec.start()
        val info = MediaCodec.BufferInfo()
        val bytes = ByteArrayOutputStream()
        var finished = false
        var phase = 0
        var sum = 0L
        var count = 0
        var peak = 0
        val deadline = android.os.SystemClock.elapsedRealtime() + 60000
        while (bytes.size() < 120*32000) {
          check(android.os.SystemClock.elapsedRealtime() < deadline)
          if (!finished) {
            val i = codec.dequeueInputBuffer(5000)
            if (i >= 0) {
              val n = source.readSampleData(requireNotNull(codec.getInputBuffer(i)), 0)
              finished = n < 0
              if (finished) codec.queueInputBuffer(i,0,0,0,MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              else {
                codec.queueInputBuffer(i,0,n,source.sampleTime,0)
                source.advance()
              }
            }
          }
          val i = codec.dequeueOutputBuffer(info,5000)
          if (i < 0) continue
          val fmt = codec.outputFormat
          val rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
          val channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
          require(rate in 8000..384000 && channels in 1..16)
          if (fmt.containsKey(MediaFormat.KEY_PCM_ENCODING))
            require(fmt.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_16BIT)
          val buf = requireNotNull(codec.getOutputBuffer(i)).order(ByteOrder.LITTLE_ENDIAN)
          while (buf.remaining() >= channels*2 && bytes.size() < 120*32000) {
            repeat(channels) { sum += buf.short.toLong(); count++ }
            phase += 16000
            if (phase >= rate) {
              val value = (sum/count).toInt()
              peak = maxOf(peak, kotlin.math.abs(value))
              while (phase >= rate) {
                bytes.write(value); bytes.write(value shr 8); phase -= rate
              }
              sum = 0L; count = 0
            }
          }
          codec.releaseOutputBuffer(i,false)
          if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break
        }
        require(peak > 80 && bytes.size() >= 8000)
        return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
      } finally { codec.release() }
    } finally { source.release() }
  }
}
