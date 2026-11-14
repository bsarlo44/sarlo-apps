import Foundation
import Capacitor
import UIKit

@objc(StewardFilesPlugin)
public class StewardFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "StewardFilesPlugin"
    public let jsName = "StewardFiles"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "saveBackup", returnType: CAPPluginReturnPromise)]
    private var pending: CAPPluginCall?
    private var temporary: URL?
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
    private func finish(_ canceled: Bool) {
        if let url = temporary { try? FileManager.default.removeItem(at: url) }; temporary = nil
        pending?.resolve(["canceled": canceled]); pending = nil
    }
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(true) }
    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { finish(false) }
}
