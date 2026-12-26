import ExpoModulesCore
import AVFoundation
import CryptoKit

public class KeepsakeModule: Module {
  private let reader = ReplyReader()
  private func local(_ raw: String) throws -> URL {
    guard let url = URL(string: raw), url.isFileURL,
      url.resolvingSymlinksInPath().path.hasPrefix(URL(fileURLWithPath: NSHomeDirectory()).resolvingSymlinksInPath().path + "/")
    else { throw CocoaError(.fileReadNoPermission) }
    return url
  }

  public func definition() -> ModuleDefinition {
    Name("Keepsake")
    AsyncFunction("speak") { (text: String, volume: Double, pace: Double, pitch: Double, promise: Promise) in
      self.reader.start(text, volume: volume, pace: pace, pitch: pitch) { result in promise.resolve(result) }
    }.runOnQueue(.main)
    AsyncFunction("stopSpeaking") { self.reader.stop() }.runOnQueue(.main)
    OnAppEntersBackground { DispatchQueue.main.async { self.reader.stop() } }
    OnDestroy { DispatchQueue.main.async { self.reader.stop() } }
    AsyncFunction("digest") { (uri: String) throws -> String in
      let input = try FileHandle(forReadingFrom: self.local(uri))
      defer { try? input.close() }
      var hash = SHA256()
      while let bytes = try input.read(upToCount: 262144), !bytes.isEmpty { hash.update(data: bytes) }
      return hash.finalize().map { String(format: "%02x", $0) }.joined()
    }
    AsyncFunction("speech") { (uri: String, from: Double) throws -> String in
      let asset = AVURLAsset(url: try self.local(uri))
      if from > 0 && from >= asset.duration.seconds { return "" }
      let reader = try AVAssetReader(asset: asset)
      guard let track = asset.tracks(withMediaType: .audio).first else { throw CocoaError(.fileReadCorruptFile) }
      let out = AVAssetReaderTrackOutput(track: track, outputSettings: [
        AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: 16000,
        AVNumberOfChannelsKey: 1, AVLinearPCMBitDepthKey: 16,
        AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false,
        AVLinearPCMIsNonInterleaved: false
      ])
      reader.timeRange = CMTimeRange(start: CMTime(seconds: from, preferredTimescale: 16000), duration: CMTime(seconds: 120, preferredTimescale: 16000))
      guard reader.canAdd(out) else { throw CocoaError(.fileReadUnsupportedScheme) }
      reader.add(out)
      guard reader.startReading() else { throw CocoaError(.fileReadCorruptFile) }
      defer { reader.cancelReading() }
      var bytes = Data()
      while let sample = out.copyNextSampleBuffer(), let block = CMSampleBufferGetDataBuffer(sample) {
        let size = CMBlockBufferGetDataLength(block)
        var buffer = [UInt8](repeating: 0, count: size)
        guard CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: size, destination: &buffer) == noErr else { throw CocoaError(.fileReadCorruptFile) }
        bytes.append(contentsOf: buffer)
      }
      guard reader.status == .completed else { throw CocoaError(.fileReadCorruptFile) }
      guard bytes.count >= 8000,
        bytes.withUnsafeBytes({ $0.bindMemory(to: Int16.self).contains { abs(Int($0)) > 80 } })
      else { return "" }
      return bytes.base64EncodedString()
    }
    Function("memory") { () -> Double in Double(ProcessInfo.processInfo.physicalMemory) }
    AsyncFunction("tags") { (uri: String) throws -> [String: String?] in
      let items = AVURLAsset(url: try self.local(uri)).commonMetadata
      func text(_ key: AVMetadataIdentifier) -> String? {
        AVMetadataItem.metadataItems(from: items, filteredByIdentifier: key).first?.stringValue
      }
      let art = AVMetadataItem.metadataItems(from: items, filteredByIdentifier: .commonIdentifierArtwork).first?.dataValue
      return [
        "title": text(.commonIdentifierTitle), "artist": text(.commonIdentifierArtist),
        "album": text(.commonIdentifierAlbumName),
        "art": art.flatMap { $0.count <= 3000000 ? "data:image/jpeg;base64," + $0.base64EncodedString() : nil }
      ]
    }
    // Apple gives no file for songs in the Music app, so iPhone uses Files.
    AsyncFunction("songs") { () -> [[String: String]] in [] }
    Function("galleries") { 0 }
    AsyncFunction("gallery") { () -> [[String: String]] in [] }
    AsyncFunction("bring") { (_: String, _: String) throws in throw CocoaError(.fileReadUnsupportedScheme) }
  }
}
