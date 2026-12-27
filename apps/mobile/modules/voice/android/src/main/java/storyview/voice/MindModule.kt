package storyview.voice

import android.content.ComponentCallbacks2
import android.content.Context
import android.content.res.Configuration
import android.net.Uri
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.MessageCallback
import com.google.ai.edge.litertlm.SamplerConfig
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.atomic.AtomicInteger
import com.google.ai.edge.litertlm.Engine as Mind

/**
 * Thinks with Google's LiteRT-LM, on the graphics chip where that works and on the quick cores where it doesn't.
 * What has been said stays read, so that only the newest message has to be taken in.
 */
class MindModule : Module() {
  private val work = Cores.worker("firefly-mind")
  private var mind: Mind? = null
  private var path = ""
  private var onGpu = false
  // The conversation that is open, and every turn it has already read.
  private var talk: Conversation? = null
  private var read: List<List<String>> = emptyList()
  private var warmth = 0.0
  @Volatile private var thinking: Conversation? = null
  // Getting ready gives way to anything asked after it.
  private val asked = AtomicInteger()
  private val stops = AtomicInteger()

  private val context get() = requireNotNull(appContext.reactContext)
  private val notes get() = context.getSharedPreferences("firefly-mind", Context.MODE_PRIVATE)
  private val tight = object : ComponentCallbacks2 {
    override fun onConfigurationChanged(next: Configuration) {}
    @Deprecated("Deprecated in Java") override fun onLowMemory() { sendEvent("tight", emptyMap<String, Any>()) }
    override fun onTrimMemory(level: Int) {
      @Suppress("DEPRECATION")
      if (level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL) sendEvent("tight", emptyMap<String, Any>())
    }
  }

  override fun definition() = ModuleDefinition {
    Name("Mind")
    Events("thought", "tight")
    OnCreate { appContext.reactContext?.registerComponentCallbacks(tight) }

    // Whether this engine can be used on this phone at all.
    Function("works") { notes.getInt("coreTries", 0) < 2 }
    // Opens the model, and reads these turns ahead of the next message if nothing newer was asked.
    AsyncFunction("prepare") { model: String, turns: List<List<String>>, temperature: Double, promise: Promise ->
      val mine = asked.incrementAndGet()
      work.execute {
        runCatching {
          open(model)
          if (mine == asked.get() && turns.isNotEmpty() && !holds(turns, temperature)) risky(onGpu) { begin(turns, temperature) }
        }.onSuccess { promise.resolve(true) }.onFailure { shut(); promise.resolve(false) }
      }
    }
    // Answers the last of the turns. The words so far come as “thought” events.
    AsyncFunction("think") { model: String, turns: List<List<String>>, temperature: Double, promise: Promise ->
      asked.incrementAndGet()
      val before = stops.get()
      work.execute {
        runCatching {
          open(model)
          if (before != stops.get()) throw Exception("Stopped")
          risky(onGpu) { answer(turns, temperature, before) }
        }.onSuccess { promise.resolve(it) }.onFailure { promise.reject("mind", it.message ?: "It could not think", it) }
      }
    }
    AsyncFunction("stop") { quit() }
    AsyncFunction("close") { promise: Promise ->
      quit()
      asked.incrementAndGet()
      work.execute { shut(); promise.resolve(null) }
    }
    OnDestroy {
      runCatching { appContext.reactContext?.unregisterComponentCallbacks(tight) }
      quit()
      work.execute { shut() }
      work.shutdown()
    }
  }

  private fun quit() { stops.incrementAndGet(); runCatching { thinking?.cancelProcess() } }

  private fun open(model: String) {
    if (mind != null && path == model) return
    shut()
    val gpu = suited()
    try {
      start(model, gpu)
    } catch (e: Exception) {
      if (!gpu) throw e
      notes.edit().putFloat("gpu", 0f).apply()
      start(model, false)
    }
    path = model
  }
  private fun start(model: String, gpu: Boolean) {
    val room = File(context.cacheDir, "mind").apply { mkdirs() }
    val next = Mind(EngineConfig(
      modelPath = requireNotNull(Uri.parse(model).path),
      backend = if (gpu) Backend.GPU() else Backend.CPU(Cores.quick, null),
      maxNumTokens = 4096,
      cacheDir = room.path,
    ))
    try { risky(gpu) { next.initialize() } } catch (e: Exception) { runCatching { next.close() }; throw e }
    mind = next
    onGpu = gpu
  }
  // Some graphics drivers, and a few processors, take the whole app down with them. Until something has worked once,
  // what is being tried is written down first. After two tries that never came back, it is left alone.
  private fun <T> risky(gpu: Boolean, work: () -> T): T {
    val (pace, tries) = if (gpu) "gpu" to "tries" else "cpu" to "coreTries"
    if (notes.getFloat(pace, -1f) >= 0) return work()
    val before = notes.getInt(tries, 0)
    notes.edit().putInt(tries, before + 1).commit()
    try { return work() } finally { notes.edit().putInt(tries, before).commit() }
  }
  // Whichever was quicker on this phone. The graphics chip goes first, and if it is slow the cores get a turn too.
  private fun suited(): Boolean {
    val gpu = notes.getFloat("gpu", -1f)
    val cpu = notes.getFloat("cpu", -1f)
    if (gpu < 0) return notes.getInt("tries", 0) < 2
    return if (cpu < 0) gpu >= SLOW else gpu >= cpu
  }
  private fun shut() {
    runCatching { talk?.close() }
    runCatching { mind?.close() }
    talk = null
    mind = null
    read = emptyList()
    path = ""
  }

  private fun holds(turns: List<List<String>>, temperature: Double) = talk != null && read == turns && warmth == temperature
  private fun begin(turns: List<List<String>>, temperature: Double) {
    runCatching { talk?.close() }
    talk = null
    val (first, rest) = if (turns.firstOrNull()?.first() == "system") turns.first() to turns.drop(1) else null to turns
    talk = requireNotNull(mind).createConversation(ConversationConfig(
      systemInstruction = first?.let { Contents.of(it[1]) },
      initialMessages = rest.map { if (it[0] == "user") Message.user(it[1]) else Message.model(it[1]) },
      samplerConfig = if (temperature > 0) SamplerConfig(40, 0.9, temperature, (System.nanoTime() and 0xffff).toInt()) else SamplerConfig(1, 1.0, 1.0, 1),
      prefillPrefaceOnInit = true,
      maxOutputToken = MOST,
    ))
    read = turns
    warmth = temperature
  }

  private fun answer(turns: List<List<String>>, temperature: Double, before: Int): String {
    if (!holds(turns.dropLast(1), temperature)) begin(turns.dropLast(1), temperature)
    val now = requireNotNull(talk)
    val text = StringBuilder()
    val done = CountDownLatch(1)
    var wrong: Throwable? = null
    var pieces = 0
    val since = System.nanoTime()
    var first = 0L
    var last = 0L
    thinking = now
    try {
      now.sendMessageStream(turns.last()[1], object : MessageCallback {
        override fun onMessage(message: Message) {
          val more = message.contents.contents.filterIsInstance<Content.Text>().joinToString("") { it.text }
          last = System.nanoTime()
          if (pieces++ == 0) first = last
          text.append(more)
          // Only a finished sentence can be shown, so the screen isn't woken for less.
          if (more.any { it in ".!?।。？" }) sendEvent("thought", mapOf("text" to text.toString()))
        }
        override fun onDone() = done.countDown()
        override fun onError(throwable: Throwable) { wrong = throwable; done.countDown() }
      })
      if (before != stops.get()) now.cancelProcess()
      done.await()
    } finally {
      thinking = null
    }
    if (wrong != null || before != stops.get()) {
      // What it still remembers of a broken-off answer can't be relied on.
      runCatching { talk?.close() }
      talk = null
      throw wrong ?: Exception("Stopped")
    }
    read = turns + listOf(listOf("assistant", text.toString().trim()))
    if (pieces > 12) {
      val pace = ((pieces - 1) / ((last - first) / 1e9)).toFloat()
      notes.edit().putFloat(if (onGpu) "gpu" else "cpu", pace).apply()
      android.util.Log.i("Firefly", "first word after ${(first - since) / 1_000_000} ms, then $pace a second, ${if (onGpu) "gpu" else "cpu"}")
    }
    return text.toString().trim()
  }

  private companion object {
    // Bengali letters take more of its words than English ones.
    const val MOST = 170
    const val SLOW = 8f
  }
}
