import Capacitor
import UIKit
public class StewardViewController: CAPBridgeViewController {
    private var privacyCover: UIView?
    public override func capacitorDidLoad() {
        bridge?.registerPluginInstance(StewardNativePlugin())
        bridge?.registerPluginInstance(StewardCalendarPlugin())
        bridge?.registerPluginInstance(StewardFilesPlugin())
        NotificationCenter.default.addObserver(self, selector: #selector(conceal), name: UIApplication.willResignActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(reveal), name: UIApplication.didBecomeActiveNotification, object: nil)
        // Remove any interrupted export's encrypted temporary file at next launch.
        try? FileManager.default.removeItem(at: FileManager.default.temporaryDirectory.appendingPathComponent("StewardExport"))
    }
    @objc private func conceal() {
        guard privacyCover == nil else { return }
        let cover = UIView(frame: view.bounds); cover.backgroundColor = UIColor.systemBackground; cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        let label = UILabel(frame: cover.bounds); label.text = "Steward"; label.textAlignment = .center; label.font = .preferredFont(forTextStyle: .largeTitle); label.autoresizingMask = [.flexibleWidth, .flexibleHeight]; cover.addSubview(label)
        view.addSubview(cover); privacyCover = cover
    }
    @objc private func reveal() { privacyCover?.removeFromSuperview(); privacyCover = nil }
    deinit { NotificationCenter.default.removeObserver(self) }
}
