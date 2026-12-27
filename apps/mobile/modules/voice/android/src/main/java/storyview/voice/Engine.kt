package storyview.voice

import java.io.File

/** Takes each new piece of sound. Answering false stops the speech at once. */
internal interface Taker { fun take(pcm: ShortArray): Boolean }

internal object Engine {
  const val RATE = 44100
  const val QUIET = 0
  const val TALKING = 1
  const val DONE = 2
  const val NOBODY = 3

  init {
    // Most phones since 2018 have the faster arithmetic. The plain build runs on all the others.
    val able = runCatching { File("/proc/cpuinfo").readText() }.getOrDefault("")
    System.loadLibrary(if ("asimddp" in able && "asimdhp" in able) "voice-fast" else "voice")
  }

  external fun open(words: String, sound: String, steer: String, threads: Int): Long
  external fun close(mouth: Long)
  external fun say(mouth: Long, text: String, feelings: Array<String>, doses: DoubleArray, rate: Double, seed: Int, to: Taker): Boolean
  external fun ear(over: Boolean): Long
  external fun hear(ear: Long, pcm: ShortArray): Int
  external fun still(ear: Long): Int
  external fun mel(pcm: ShortArray): FloatArray
  external fun level(ear: Long): Double
  external fun heard(ear: Long): ShortArray
  external fun forget(ear: Long)
  external fun earsOpen(model: String, threads: Int): Long
  external fun earsClose(words: Long)
  external fun earsStop(stop: Boolean)
  external fun understand(words: Long, pcm: ShortArray, language: String): ByteArray
}
