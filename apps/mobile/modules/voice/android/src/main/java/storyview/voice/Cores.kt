package storyview.voice

import android.os.Process
import java.io.File
import java.util.concurrent.Executors

/** How to work hard without making the phone feel stuck. */
internal object Cores {
  /** The quick cores. Many phones have two, and waiting for a slow one makes everything slower. */
  val quick: Int by lazy {
    val all = 0 until Runtime.getRuntime().availableProcessors()
    fun read(name: String) = all.mapNotNull { runCatching { File("/sys/devices/system/cpu/cpu$it/$name").readText().trim().toDouble() }.getOrNull() }
    val power = read("cpu_capacity")
    val speed = read("cpufreq/cpuinfo_max_freq")
    val n = when {
      power.size == all.count() && power.max() > 0 -> power.count { it >= power.max() * 0.6 }
      speed.size == all.count() -> speed.count { it >= speed.max() * 0.85 }
      else -> all.count() / 2
    }
    // When every core is alike, one or two are left for the screen.
    n.coerceAtMost(all.count() - if (all.count() > 4) 2 else 1).coerceIn(1, 4)
  }

  /** One thing at a time, a step behind the screen. The model's own threads take on the same manners. */
  fun worker(name: String) = Executors.newSingleThreadExecutor { work ->
    Thread({
      Process.setThreadPriority(4)
      work.run()
    }, name)
  }
}
