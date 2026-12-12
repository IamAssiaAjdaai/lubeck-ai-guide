// Offline macOS Vision OCR: verifies decoded standalone PNG pixels, never provider output or metadata.
import Foundation
import Vision
import ImageIO
guard CommandLine.arguments.count > 1 else { fatalError("No PNG inputs") }
var results: [[String: Any]] = []
for path in CommandLine.arguments.dropFirst() {
 let request = VNRecognizeTextRequest()
 request.recognitionLevel = .accurate
 request.recognitionLanguages = ["de-DE", "en-US"]
 request.usesLanguageCorrection = false
 let handler = VNImageRequestHandler(url: URL(fileURLWithPath:path))
 try handler.perform([request])
 let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
 let text = lines.joined(separator:"\n")
 let pass = text.contains("MOCK") && text.contains("OHNE KI GENERIERT") && text.contains("SYNTHETISCHE ILLUSTRATION")
 results.append(["file":path,"pass":pass,"recognizedLines":lines])
}
let data = try JSONSerialization.data(withJSONObject:results,options:[.prettyPrinted,.sortedKeys])
print(String(data:data,encoding:.utf8)!)
if results.contains(where: { !($0["pass"] as! Bool) }) { exit(1) }
