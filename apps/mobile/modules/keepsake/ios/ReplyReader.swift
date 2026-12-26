import AVFoundation

final class ReplyReader: NSObject, AVSpeechSynthesizerDelegate {
  private var synth: AVSpeechSynthesizer?
  private var pending: ((String) -> Void)?

  func start(_ text: String, volume: Double, pace: Double, pitch: Double, completion: @escaping (String) -> Void) {
    stop()
    guard volume > 0, AVAudioSession.sharedInstance().outputVolume > 0 else {
      completion("silent")
      return
    }
    let language = AVSpeechSynthesisVoice.currentLanguageCode()
    let available = AVSpeechSynthesisVoice.speechVoices().filter { voice in
      if #available(iOS 17, *), voice.voiceTraits.contains(.isPersonalVoice) { return false }
      return voice.identifier.hasPrefix("com.apple.") && voice.language == language
    }
    guard let voice = available.first else {
      completion("unavailable")
      return
    }
    let speaker = AVSpeechSynthesizer()
    speaker.delegate = self
    speaker.usesApplicationAudioSession = true
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = voice
    utterance.volume = Float(min(1, volume))
    utterance.rate = AVSpeechUtteranceDefaultSpeechRate * Float(pace)
    utterance.pitchMultiplier = Float(pitch)
    pending = completion
    synth = speaker
    speaker.speak(utterance)
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self, weak speaker] in
      if let speaker, self?.synth === speaker { self?.stop("unavailable") }
    }
  }

  func stop(_ result: String = "stopped") {
    let speaker = synth
    synth = nil
    speaker?.delegate = nil
    speaker?.stopSpeaking(at: .immediate)
    let finish = pending
    pending = nil
    finish?(result)
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    if synth === synthesizer { stop("done") }
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    if synth === synthesizer { stop() }
  }
}
