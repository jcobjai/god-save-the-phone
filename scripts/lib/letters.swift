// The Mac's own type-setter gives the outlines of names, for `scripts/letter-signs.ts`, which says what goes in and out (JSON).
import CoreText
import Foundation

struct Job: Codable { let name: String, words: String, face: String, font: String, weight: Double, track: Double, heavy: Double }
struct Placed: Codable { let glyph: String, x: Int }
struct Name: Codable { let name: String, box: [Int], at: [Placed] }
struct Out: Codable { var glyphs: [String: [String: String]] = [:], names: [Name] = [] }

func fail(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }
let args = CommandLine.arguments
let jobs = try JSONDecoder().decode([Job].self, from: Data(contentsOf: URL(fileURLWithPath: args[2])))
let EM = 1000.0

func tag(_ s: String) -> Int { s.utf8.reduce(0) { $0 << 8 | Int($1) } }
func load(_ file: String, _ weight: Double) -> CTFont {
  let url = URL(fileURLWithPath: args[1]).appendingPathComponent(file)
  guard let all = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor], let d = all.first else { fail("no typeface in \(file)") }
  let plain = CTFontCreateWithFontDescriptor(d, EM, nil)
  let axes = (CTFontCopyVariationAxes(plain) as? [[String: Any]]) ?? []
  if axes.isEmpty { return plain }
  // `opsz`: the cut for small print, whose thin strokes hold from across a street.
  var at: [Int: Double] = [:]
  for (axis, want) in [("wght", weight), ("opsz", 11.0)] {
    guard let a = axes.first(where: { ($0[kCTFontVariationAxisIdentifierKey as String] as? Int) == tag(axis) }) else { continue }
    let lo = a[kCTFontVariationAxisMinimumValueKey as String] as! Double, hi = a[kCTFontVariationAxisMaximumValueKey as String] as! Double
    if axis == "wght" && (want < lo || want > hi) { fail("\(file) has no weight \(want), only \(lo) to \(hi)") }
    at[tag(axis)] = min(hi, max(lo, want))
  }
  return CTFontCreateWithFontDescriptor(CTFontDescriptorCreateCopyWithAttributes(d, [kCTFontVariationAttribute: at] as CFDictionary), EM, nil)
}
func svg(_ p: CGPath) -> String {
  var s = ""
  func n(_ q: CGPoint) -> String { "\(Int(q.x.rounded())) \(Int((-q.y).rounded()))" }
  p.applyWithBlock { e in
    let q = e.pointee.points
    switch e.pointee.type {
    case .moveToPoint: s += "M" + n(q[0])
    case .addLineToPoint: s += "L" + n(q[0])
    case .addQuadCurveToPoint: s += "Q" + n(q[0]) + " " + n(q[1])
    case .addCurveToPoint: s += "C" + n(q[0]) + " " + n(q[1]) + " " + n(q[2])
    case .closeSubpath: s += "Z"
    @unknown default: fail("a path element nobody knows")
    }
  }
  return s
}

var out = Out()
var fonts: [String: CTFont] = [:]
for j in jobs {
  let key = "\(j.font)|\(j.weight)"
  let font = fonts[key] ?? load(j.font, j.weight)
  fonts[key] = font
  var how: [NSAttributedString.Key: Any] = [
    NSAttributedString.Key(kCTFontAttributeName as String): font,
    NSAttributedString.Key(kCTLigatureAttributeName as String): j.track == 0 ? 1 : 0,
  ]
  // Tracking is put on top of the typeface's own kerning; kCTKernAttributeName would be instead of it.
  if j.track != 0 { how[NSAttributedString.Key(kCTTrackingAttributeName as String)] = j.track * EM }
  let own = CTFontCopyPostScriptName(font) as String
  var at: [Placed] = []
  var box = CGRect.null
  for run in CTLineGetGlyphRuns(CTLineCreateWithAttributedString(NSAttributedString(string: j.words, attributes: how))) as! [CTRun] {
    let attributes = CTRunGetAttributes(run) as! [String: Any]
    let used = CTFontCopyPostScriptName(attributes[kCTFontAttributeName as String] as! CTFont) as String
    // Never a letter from one of the machine's own typefaces.
    if used != own { fail("\(j.name): \(j.font) has not all its letters (\(used) was used)") }
    let n = CTRunGetGlyphCount(run)
    var g = [CGGlyph](repeating: 0, count: n), p = [CGPoint](repeating: .zero, count: n)
    CTRunGetGlyphs(run, CFRange(), &g)
    CTRunGetPositions(run, CFRange(), &p)
    for i in 0..<n {
      if g[i] == 0 { fail("\(j.name): \(j.font) lacks a letter") }
      guard let thin = CTFontCreatePathForGlyph(font, g[i], nil), !thin.isEmpty else { continue }
      let path = j.heavy == 0 ? thin : thin.union(thin.copy(strokingWithWidth: j.heavy * 2 * EM, lineCap: .round, lineJoin: .round, miterLimit: 1), using: .winding)
      let id = String(g[i]), x = p[i].x.rounded()
      if out.glyphs[j.face]?[id] == nil { out.glyphs[j.face, default: [:]][id] = svg(path) }
      at.append(Placed(glyph: id, x: Int(x)))
      box = box.union(path.boundingBoxOfPath.offsetBy(dx: x, dy: 0))
    }
  }
  out.names.append(Name(name: j.name, box: [box.minX, -box.maxY, box.maxX, -box.minY].map { Int($0.rounded()) }, at: at))
}
try JSONEncoder().encode(out).write(to: URL(fileURLWithPath: args[3]))
