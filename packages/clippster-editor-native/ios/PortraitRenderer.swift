import AVFoundation
import CoreImage

/// Compose source crops before the editor adds captions and branding.
enum PortraitRenderer {
  private struct Box: Decodable {
    var x, y, width, height: CGFloat
    func rect(in size: CGSize) -> CGRect {
      CGRect(x: x * size.width, y: (1-y-height) * size.height,
             width: width * size.width, height: height * size.height)
    }
  }
  private struct Key: Decodable { let x, y: CGFloat; let time: Double; let cut: Bool? }
  private struct Region: Decodable {
    let source, output: Box
    let mediaAssetId, mediaType: String?
    let mediaSourceOffset: Double?
    let cornerRadiusEnabled: Bool?
    let cornerRadiusPx: CGFloat?
    let sourceKeyframes: [Key]?
    func crop(at time: Double) -> Box {
      guard let keys = sourceKeyframes, let first = keys.first else { return source }
      var box = source
      let a = keys.last(where: { $0.time <= time }) ?? first
      let b = keys.first(where: { $0.time > time }) ?? a
      let t = b.cut == true || b.time == a.time ? 0 : CGFloat(max(0, (time-a.time)/(b.time-a.time)))
      let u = t*t*(3-2*t)
      box.x = a.x + (b.x-a.x)*u
      box.y = a.y + (b.y-a.y)*u
      return box
    }
  }
  private struct Segment: Decodable { let startTime, endTime: Double; let regions: [Region] }
  private struct Roll: Decodable { let startTime, endTime: Double; let region: Region }
  private struct Layout: Decodable {
    let baseRect: Box
    let sourceFrameMode: String?
    let blurEnabled: Bool?
    let blurAmount: Double?
    let regions: [Region]
    let segmentConfigs: [Segment]?
    let brollConfigs: [Roll]?
  }

  private static func place(_ source: CIImage, from crop: CGRect, into frame: CGRect) -> CIImage {
    source.cropped(to: crop)
      .transformed(by: CGAffineTransform(translationX: -crop.minX, y: -crop.minY))
      .transformed(by: CGAffineTransform(scaleX: frame.width/crop.width, y: frame.height/crop.height))
      .transformed(by: CGAffineTransform(translationX: frame.minX, y: frame.minY))
  }

  private enum Overlay {
    case still(CIImage)
    case movie(AVAssetImageGenerator, Double)

    func frame(at seconds: Double) throws -> CIImage {
      switch self {
      case .still(let image): return image
      case .movie(let generator, let duration):
        let time = CMTime(seconds: max(0, seconds).truncatingRemainder(dividingBy: duration), preferredTimescale: 600)
        return CIImage(cgImage: try generator.copyCGImage(at: time, actualTime: nil))
      }
    }
  }

  private static func overlays(_ config: Layout) throws -> [String: Overlay] {
    var assets = [String: Overlay]()
    let segments = (config.segmentConfigs ?? []).flatMap { $0.regions }
    let rolls = (config.brollConfigs ?? []).map { $0.region }
    for region in config.regions + segments + rolls {
      guard let id = region.mediaAssetId, assets[id] == nil else { continue }
      guard let url = URL(string: id), url.isFileURL else { throw CocoaError(.fileReadInvalidFileName) }
      if region.mediaType == "image" {
        guard let image = CIImage(contentsOf: url, options: [.applyOrientationProperty: true]) else { throw CocoaError(.fileReadCorruptFile) }
        assets[id] = .still(image)
      } else {
        let asset = AVURLAsset(url: url)
        let duration = asset.duration.seconds
        guard duration.isFinite, duration > 0 else { throw CocoaError(.fileReadCorruptFile) }
        let generator = AVAssetImageGenerator(asset: asset)
        generator.appliesPreferredTrackTransform = true
        generator.requestedTimeToleranceBefore = CMTime(value: 1, timescale: 30)
        generator.requestedTimeToleranceAfter = .zero
        assets[id] = .movie(generator, duration)
      }
    }
    return assets
  }

  static func render(_ source: URL, to output: URL, layout: String) async throws {
    let config = try JSONDecoder().decode(Layout.self, from: Data(layout.utf8))
    let asset = AVURLAsset(url: source)
    let canvas = CGRect(x: 0, y: 0, width: 1080, height: 1920)
    let media = try overlays(config)
    let filter = AVVideoComposition(asset: asset, applyingCIFiltersWithHandler: { request in
      let image = request.sourceImage
      let t = request.compositionTime.seconds
      var result = CIImage(color: .black).cropped(to: canvas)
      if let mode = config.sourceFrameMode, mode != "none" {
        let r = config.baseRect
        let box = CGRect(x: r.x, y: canvas.height-r.y-r.height, width: r.width, height: r.height)
        let foreground = place(image, from: image.extent, into: box)
        let background = mode == "use16x9"
        if background {
          let width = image.extent.height * canvas.width / canvas.height
          let crop = CGRect(x: image.extent.midX-width/2, y: 0, width: width, height: image.extent.height)
          result = place(image, from: crop, into: canvas)
        } else { result = foreground.composited(over: result) }
        if config.blurEnabled == true {
          result = result.clampedToExtent().applyingFilter("CIGaussianBlur", parameters: [kCIInputRadiusKey: config.blurAmount ?? 12])
        }
        if background { result = foreground.composited(over: result) }
      }
      let regions = config.segmentConfigs?.first { t >= $0.startTime && t < $0.endTime }?.regions ?? config.regions
      var layers = regions.map { ($0, t) }
      for roll in config.brollConfigs ?? [] where t >= roll.startTime && t < roll.endTime {
        layers.append((roll.region, t - roll.startTime))
      }
      for (region, elapsed) in layers {
        let overlay = region.mediaAssetId.flatMap { media[$0] }
        let input: CIImage
        do { input = try overlay?.frame(at: elapsed + (region.mediaSourceOffset ?? 0)) ?? image }
        catch { request.finish(with: error); return }
        var crop = region.crop(at: t).rect(in: input.extent.size)
          .offsetBy(dx: input.extent.minX, dy: input.extent.minY)
        let destination = region.output.rect(in: canvas.size)
        guard !crop.isEmpty, !destination.isEmpty else { continue }
        if overlay != nil {
          let scale = min(crop.width / destination.width, crop.height / destination.height)
          crop = crop.insetBy(dx: (crop.width - destination.width * scale)/2,
                              dy: (crop.height - destination.height * scale)/2)
        }
        var layer = place(input, from: crop, into: destination)
        if region.cornerRadiusEnabled == true, let radius = region.cornerRadiusPx, radius > 0 {
          let mask = CIFilter(name: "CIRoundedRectangleGenerator", parameters: [
            "inputExtent": CIVector(cgRect: destination),
            "inputRadius": min(radius * destination.width / 1080, destination.width/2, destination.height/2),
            "inputColor": CIColor.white
          ])?.outputImage
          if let mask = mask {
            layer = layer.applyingFilter("CISourceInCompositing", parameters: [kCIInputBackgroundImageKey: mask])
          }
        }
        result = layer.composited(over: result)
      }
      request.finish(with: result.cropped(to: canvas), context: nil)
    })
    guard let composition = filter.mutableCopy() as? AVMutableVideoComposition else { throw CocoaError(.fileWriteUnknown) }
    composition.renderSize = canvas.size
    guard let session = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetHighestQuality) else {
      throw CocoaError(.fileWriteUnknown)
    }
    session.videoComposition = composition
    session.outputURL = output
    session.outputFileType = .mp4
    await session.export()
    if let error = session.error { throw error }
    guard session.status == .completed else { throw CocoaError(.fileWriteUnknown) }
  }
}
