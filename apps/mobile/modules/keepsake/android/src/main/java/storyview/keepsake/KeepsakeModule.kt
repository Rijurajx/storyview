package storyview.keepsake

import android.app.ActivityManager
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.media.*
import android.net.Uri
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteOrder
import java.security.MessageDigest
import kotlin.concurrent.thread

class KeepsakeModule : Module() {
  private val reader = ReplyReader()
  private var choosing: expo.modules.kotlin.Promise? = null
  private val pick = 7316
  private fun pickIntent() = Intent(Intent.ACTION_PICK).setType("image/*")
    .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "video/*"))
    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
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
    AsyncFunction("speech") { uri: String, from: Double -> decode(local(uri), from) }
    Function("memory") {
      val info = ActivityManager.MemoryInfo()
      val context = requireNotNull(appContext.reactContext)
      (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(info)
      info.totalMem.toDouble()
    }
    AsyncFunction("tags") { uri: String -> tags(local(uri)) }
    AsyncFunction("songs") { songs() }
    // Gallery apps such as Google Photos, which the system picker leaves out.
    Function("galleries") {
      requireNotNull(appContext.reactContext).packageManager.queryIntentActivities(pickIntent(), 0).size
    }
    AsyncFunction("gallery") { promise: expo.modules.kotlin.Promise ->
      choosing?.resolve(emptyList<Any>())
      choosing = promise
      try {
        appContext.throwingActivity.startActivityForResult(
          Intent.createChooser(pickIntent(), null), pick)
      } catch (e: Exception) {
        choosing = null
        promise.reject("GALLERY", "No gallery", e)
      }
    }
    OnActivityResult { _, result ->
      if (result.requestCode != pick) return@OnActivityResult
      val promise = choosing ?: return@OnActivityResult
      choosing = null
      val data = result.data
      val chosen = data?.clipData?.let { c -> (0 until c.itemCount).mapNotNull { c.getItemAt(it).uri } }
        ?: listOfNotNull(data?.data)
      // Copied here at once. The permission to read them ends with this visit.
      thread {
        promise.resolve(chosen.distinct().take(30).mapNotNull { uri -> runCatching { copied(uri) }.getOrNull() })
      }
    }
    AsyncFunction("bring") { uri: String, to: String ->
      val source = Uri.parse(uri)
      require(source.scheme == "content" && source.authority == MediaStore.AUTHORITY)
      val context = requireNotNull(appContext.reactContext)
      requireNotNull(context.contentResolver.openInputStream(source)).use { input ->
        local(to).outputStream().use { input.copyTo(it) }
      }
      Unit
    }
  }

  // Title, artist and cover written inside the file itself.
  private fun tags(file: File): Map<String, String?> {
    val reader = MediaMetadataRetriever()
    try {
      reader.setDataSource(file.path)
      val art = reader.embeddedPicture?.takeIf { it.size in 1..3000000 }
      return mapOf(
        "title" to reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE),
        "artist" to reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST),
        "album" to reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM),
        "art" to art?.let { "data:image/jpeg;base64," + Base64.encodeToString(it, Base64.NO_WRAP) }
      )
    } finally { reader.release() }
  }

  private fun copied(uri: Uri): Map<String, String?>? {
    if (uri.scheme != "content") return null
    val context = requireNotNull(appContext.reactContext)
    val type = context.contentResolver.getType(uri) ?: return null
    if (!type.startsWith("image/") && !type.startsWith("video/")) return null
    val extension = MimeTypeMap.getSingleton().getExtensionFromMimeType(type) ?: return null
    val file = File.createTempFile("gallery", ".$extension", context.cacheDir)
    try {
      requireNotNull(context.contentResolver.openInputStream(uri)).use { input ->
        file.outputStream().use { input.copyTo(it) }
      }
    } catch (e: Exception) { file.delete(); throw e }
    val taken = if (type.startsWith("image/"))
      runCatching { ExifInterface(file.path).getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL) }.getOrNull() else null
    return mapOf("uri" to Uri.fromFile(file).toString(), "type" to type, "taken" to taken)
  }

  private fun songs(): List<Map<String, Any?>> {
    val context = requireNotNull(appContext.reactContext)
    val table = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
    val columns = arrayOf(MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST,
      MediaStore.Audio.Media.DISPLAY_NAME, MediaStore.Audio.Media.DURATION)
    val found = mutableListOf<Map<String, Any?>>()
    context.contentResolver.query(table, columns, MediaStore.Audio.Media.DURATION + ">1000", null,
      MediaStore.Audio.Media.TITLE + " COLLATE NOCASE")?.use { row ->
      while (row.moveToNext() && found.size < 5000)
        found.add(mapOf("uri" to ContentUris.withAppendedId(table, row.getLong(0)).toString(), "title" to row.getString(1),
          "artist" to row.getString(2)?.takeIf { it != MediaStore.UNKNOWN_STRING }, "name" to row.getString(3),
          "seconds" to row.getLong(4) / 1000.0))
    }
    return found
  }

  private fun local(raw: String): File {
    val uri = Uri.parse(raw)
    require(uri.scheme == "file")
    val file = File(requireNotNull(uri.path)).canonicalFile
    val context = requireNotNull(appContext.reactContext)
    require(listOf(context.filesDir, context.cacheDir).any { file.startsWith(it.canonicalFile) })
    return file
  }

  // Decode at most two minutes, starting at the given second. Silence is empty. Average channels and integrate samples into 16 kHz bins.
  private fun decode(file: File, from: Double): String {
    val source = MediaExtractor()
    try {
      source.setDataSource(file.path)
      val track = (0 until source.trackCount).first {
        source.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
      }
      source.selectTrack(track)
      if (from > 0) {
        source.seekTo((from * 1000000).toLong(), MediaExtractor.SEEK_TO_CLOSEST_SYNC)
        // Past the end, some formats jump back to the start.
        if (source.sampleTime < (from * 1000000).toLong() - 3000000) return ""
      }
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
        if (peak <= 80 || bytes.size() < 8000) return ""
        return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
      } finally { codec.release() }
    } finally { source.release() }
  }
}
