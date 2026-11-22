import Foundation
import Capacitor
import UIKit
import UniformTypeIdentifiers
import PDFKit
import Vision
import ImageIO

@objc(StewardFilesPlugin)
public class StewardFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "StewardFilesPlugin"
    public let jsName = "StewardFiles"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "saveBackup", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "pickDocument", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "cancelDocument", returnType: CAPPluginReturnPromise)]
    private var pending: CAPPluginCall?
    private var temporary: URL?
    private var importing = false
    private var importProgress: Progress?
    @objc func saveBackup(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pending == nil, let data = call.getString("data"), data.utf8.count < 34_001_000 else { call.reject("Backup export is unavailable."); return }
            do {
                let directory = FileManager.default.temporaryDirectory.appendingPathComponent("StewardExport", isDirectory: true)
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.complete])
                var excluded = directory; var resources = URLResourceValues(); resources.isExcludedFromBackup = true; try excluded.setResourceValues(resources)
                let url = directory.appendingPathComponent("Steward-Backup.steward")
                try Data(data.utf8).write(to: url, options: [.atomic, .completeFileProtection])
                guard let viewController = self.bridge?.viewController else { throw CocoaError(.fileWriteUnknown) }
                let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true); picker.delegate = self
                self.temporary = url; self.pending = call; viewController.present(picker, animated: true)
            } catch { call.reject("The encrypted backup could not be exported.") }
        }
    }
    @objc func pickDocument(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pending == nil, let vc = self.bridge?.viewController else { call.reject("Another file operation is in progress."); return }
            self.pending = call; self.importing = true; self.importProgress = Progress(totalUnitCount: 30)
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf, .image, .json, .plainText], asCopy: false)
            picker.allowsMultipleSelection = false; picker.delegate = self
            vc.present(picker, animated: true)
        }
    }
    @objc func cancelDocument(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.importing { self.importProgress?.cancel(); self.importProgress = nil; self.pending?.resolve(["canceled": true]); self.pending = nil; self.importing = false }
            call.resolve()
        }
    }
    private func recognize(_ cgImage: CGImage, orientation: CGImagePropertyOrientation = .up, progress: Progress) throws -> String {
        guard cgImage.width * cgImage.height <= 30_000_000 else { throw ImportFailure.message("Image exceeds 30 megapixels. Resize it and try again.") }
        let request = VNRecognizeTextRequest(); request.recognitionLevel = .accurate
        request.usesLanguageCorrection = false; request.recognitionLanguages = ["en-US"]
        progress.cancellationHandler = { request.cancel() }
        defer { progress.cancellationHandler = nil }
        if progress.isCancelled { throw ImportFailure.message("Import canceled.") }
        try VNImageRequestHandler(cgImage: cgImage, orientation: orientation, options: [:]).perform([request])
        // Preserve reading order, and avoid treating OCR confidence as confirmed facts.
        return (request.results ?? []).sorted {
            abs($0.boundingBox.midY - $1.boundingBox.midY) > 0.008 ? $0.boundingBox.midY > $1.boundingBox.midY : $0.boundingBox.minX < $1.boundingBox.minX
        }.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    }
    private enum ImportFailure: Error { case message(String) }
    private func readDocument(_ url: URL, call: CAPPluginCall, progress: Progress) {
        let access = url.startAccessingSecurityScopedResource(); defer { if access { url.stopAccessingSecurityScopedResource() } }
        do {
            if progress.isCancelled { return }
            let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
            guard size <= 20_000_000 else { throw ImportFailure.message("Document exceeds 20 MB.") }
            let data = try Data(contentsOf: url, options: .mappedIfSafe)
            guard data.count <= 20_000_000 else { throw ImportFailure.message("Document exceeds 20 MB.") }
            let ext = url.pathExtension.lowercased()
            if ["json", "txt"].contains(ext) {
                guard data.count <= 2_000_000, let text = String(data: data, encoding: .utf8) else { throw ImportFailure.message("Use a UTF-8 import file under 2 MB.") }
                self.completeImport(call, result: ["name": url.lastPathComponent, "json": text, "pages": [], "warnings": []]); return
            }
            var pages: [[String: Any]] = []; var warnings: [String] = []; var total = 0
            if ext == "pdf" {
                guard let document = PDFDocument(data: data), !document.isLocked else { throw ImportFailure.message("PDF is locked or unreadable. Export an unlocked copy first.") }
                guard document.pageCount > 0 && document.pageCount <= 30 else { throw ImportFailure.message("Use a PDF with 1–30 pages.") }
                for index in 0..<document.pageCount {
                    if progress.isCancelled { return }
                    guard let page = document.page(at: index) else { throw ImportFailure.message("A PDF page could not be read.") }
                    var text = page.string ?? ""; var detail: String? = nil
                    if text.trimmingCharacters(in: .whitespacesAndNewlines).count < 20 {
                        let bounds = page.bounds(for: .mediaBox)
                        guard bounds.width > 0, bounds.height > 0, bounds.width * bounds.height * 4 <= 30_000_000 else { throw ImportFailure.message("PDF page is too large to scan safely.") }
                        let format = UIGraphicsImageRendererFormat(); format.scale = 1
                        let renderer = UIGraphicsImageRenderer(size: CGSize(width: bounds.width * 2, height: bounds.height * 2), format: format)
                        let image = renderer.image { context in
                            UIColor.white.setFill(); context.fill(CGRect(origin: .zero, size: CGSize(width: bounds.width * 2, height: bounds.height * 2)))
                            context.cgContext.translateBy(x: 0, y: bounds.height * 2); context.cgContext.scaleBy(x: 2, y: -2)
                            page.draw(with: .mediaBox, to: context.cgContext)
                        }
                        guard let cg = image.cgImage else { throw ImportFailure.message("A PDF scan could not be rendered.") }
                        text = try self.recognize(cg, progress: progress)
                        warnings.append("Page \(index + 1) used OCR. Check dates, mileage and wording against the original.")
                    } else {
                        // Supported Safari Car Care exports have a duplicate index on the left.
                        // Select only the detailed cards; the parser checks full-page date coverage.
                        let bounds = page.bounds(for: .mediaBox)
                        detail = page.selection(for: CGRect(x: bounds.minX + bounds.width * 0.40, y: bounds.minY + 45, width: bounds.width * 0.59, height: bounds.height - 93))?.string
                    }
                    total += text.utf8.count + (detail?.utf8.count ?? 0)
                    guard total <= 1_000_000 else { throw ImportFailure.message("Extracted text exceeds the supported limit.") }
                    var row: [String: Any] = ["page": index + 1, "text": text]
                    if let detail = detail { row["detailText"] = detail }
                    pages.append(row)
                }
            } else {
                guard let image = UIImage(data: data), let cg = image.cgImage else { throw ImportFailure.message("Use PDF, JSON, JPEG or PNG.") }
                let orientation: CGImagePropertyOrientation
                switch image.imageOrientation {
                case .up: orientation = .up
                case .down: orientation = .down
                case .left: orientation = .left
                case .right: orientation = .right
                case .upMirrored: orientation = .upMirrored
                case .downMirrored: orientation = .downMirrored
                case .leftMirrored: orientation = .leftMirrored
                case .rightMirrored: orientation = .rightMirrored
                @unknown default: orientation = .up
                }
                let text = try self.recognize(cg, orientation: orientation, progress: progress)
                guard text.utf8.count <= 1_000_000 else { throw ImportFailure.message("Extracted text is too large.") }
                pages.append(["page": 1, "text": text]); warnings.append("Image used OCR. Check every extracted value against the original.")
            }
            guard pages.contains(where: { !($0["text"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }) else { throw ImportFailure.message("No readable text was found.") }
            self.completeImport(call, result: ["name": url.lastPathComponent, "pages": pages, "warnings": warnings])
        } catch ImportFailure.message(let message) { self.failImport(call, message: message) }
        catch { self.failImport(call, message: "Document could not be read. Try a local unlocked copy in Files.") }
    }
    private func completeImport(_ call: CAPPluginCall, result: [String: Any]) {
        DispatchQueue.main.async { guard self.pending === call else { return }; self.pending = nil; self.importing = false; self.importProgress = nil; call.resolve(result) }
    }
    private func failImport(_ call: CAPPluginCall, message: String) {
        DispatchQueue.main.async { guard self.pending === call else { return }; self.pending = nil; self.importing = false; self.importProgress = nil; call.reject(message) }
    }
    private func finish(_ canceled: Bool) {
        if let url = temporary { try? FileManager.default.removeItem(at: url) }; temporary = nil
        importProgress?.cancel(); importProgress = nil; pending?.resolve(["canceled": canceled]); pending = nil; importing = false
    }
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(true) }
    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard importing, let call = pending, let progress = importProgress, let url = urls.first else { finish(false); return }
        DispatchQueue.global(qos: .userInitiated).async { self.readDocument(url, call: call, progress: progress) }
    }
}
