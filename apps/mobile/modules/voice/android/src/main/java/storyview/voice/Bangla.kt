package storyview.voice

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import java.nio.FloatBuffer
import java.nio.LongBuffer
import java.text.Normalizer
import kotlin.math.abs

/** Writes down spoken Bengali with AI4Bharat's IndicConformer. It reads a whole turn in one pass, so it is quick. */
internal class Bangla(context: Context, model: String, threads: Int) : AutoCloseable {
  private val env = OrtEnvironment.getEnvironment()
  private val session: OrtSession = OrtSession.SessionOptions().use {
    it.setIntraOpNumThreads(threads)
    // Waiting threads sleep instead of spinning, which leaves the processor to everyone else.
    it.addConfigEntry("session.intra_op.allow_spinning", "0")
    env.createSession(model, it)
  }
  // One piece of a word on each line, and its number after it.
  private val pieces = context.assets.open("bangla-pieces.txt").bufferedReader().readLines().map { it.substringBeforeLast(' ') }

  /** `stop` is asked between parts of a long recording. */
  fun words(pcm: ShortArray, stop: () -> Boolean): String {
    val said = ArrayList<String>()
    var from = 0
    while (from < pcm.size && !stop()) {
      val to = cut(pcm, from)
      if (to - from >= RATE / 4) read(pcm.copyOfRange(from, to)).let { if (it.isNotEmpty()) said.add(it) }
      from = to
    }
    return said.joinToString(" ")
  }

  // Long recordings are read in parts of up to 24 seconds, parted at the quietest moment near the end.
  private fun cut(pcm: ShortArray, from: Int): Int {
    if (pcm.size - from <= 24 * RATE) return pcm.size
    val step = RATE / 10
    return (from + 14 * RATE until from + 24 * RATE step step).minByOrNull { at ->
      var sum = 0L
      for (i in at - step until at + step) sum += abs(pcm[i].toInt())
      sum
    }!!
  }

  private fun read(pcm: ShortArray): String {
    val seen = Engine.mel(pcm)
    val frames = (seen.size / BANDS).toLong()
    val names = session.inputNames.toList()
    return OnnxTensor.createTensor(env, FloatBuffer.wrap(seen), longArrayOf(1, BANDS.toLong(), frames)).use { sound ->
      OnnxTensor.createTensor(env, LongBuffer.wrap(longArrayOf(frames)), longArrayOf(1)).use { length ->
        session.run(mapOf(names[0] to sound, names[1] to length)).use { result ->
          val out = result[0] as OnnxTensor
          val kinds = out.info.shape[2].toInt()
          val odds = out.floatBuffer
          val text = StringBuilder()
          var last = -1
          for (t in 0 until out.info.shape[1].toInt()) {
            var best = 0
            for (k in 1 until kinds) if (odds[t * kinds + k] > odds[t * kinds + best]) best = k
            // The last kind is “nothing new”, and 0 is “unknown”.
            if (best != last && best != kinds - 1 && best != 0) text.append(pieces[best])
            last = best
          }
          tidy(text.toString().replace('▁', ' ').trim())
        }
      }
    }
  }

  override fun close() = session.close()

  private companion object {
    const val RATE = 16000
    const val BANDS = 80
    // It sometimes writes two vowel signs on one letter, which Bengali never does. The first is the right one.
    val twice = Regex("([\u09be-\u09cc])[\u09be-\u09cc]+")
    fun tidy(text: String) = twice.replace(Normalizer.normalize(text, Normalizer.Form.NFC), "$1")
  }
}
