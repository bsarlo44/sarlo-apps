import Foundation
import Capacitor
import SQLite3
import UIKit

// No personal values or database contents are logged. All database work is serialized off the UI thread.
@objc(StewardNativePlugin)
public class StewardNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StewardNativePlugin"
    public let jsName = "StewardNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "accessibility", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "appearance", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "query", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "batch", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configureProtection", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "deleteAll", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise)
    ]
    private var textObserver: NSObjectProtocol?
    public override func load() {
        textObserver = NotificationCenter.default.addObserver(forName: UIContentSizeCategory.didChangeNotification, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("textSizeChanged", data: ["scale": UIFont.preferredFont(forTextStyle: .body).pointSize / 17.0])
        }
    }
    deinit { if let observer = textObserver { NotificationCenter.default.removeObserver(observer) } }
    @objc func accessibility(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["scale": UIFont.preferredFont(forTextStyle: .body).pointSize / 17.0]) }
    }
    @objc func appearance(_ call: CAPPluginCall) {
        let theme = call.getString("theme") ?? "dark"
        DispatchQueue.main.async {
            let style: UIUserInterfaceStyle = theme == "dark" ? .dark : theme == "light" ? .light : .unspecified
            self.bridge?.viewController?.view.window?.overrideUserInterfaceStyle = style
            self.bridge?.viewController?.overrideUserInterfaceStyle = style
            self.bridge?.viewController?.setNeedsStatusBarAppearanceUpdate()
            call.resolve()
        }
    }
    private let work = DispatchQueue(label: "app.steward.database", qos: .userInitiated)
    private var database: OpaquePointer?
    private var directory: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Steward", isDirectory: true)
    }
    private func protect() throws {
        let manager = FileManager.default
        try manager.createDirectory(at: directory, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.complete])
        try manager.setAttributes([.protectionKey: FileProtectionType.complete], ofItemAtPath: directory.path)
        var url = directory
        var values = URLResourceValues()
        values.isExcludedFromBackup = !UserDefaults.standard.bool(forKey: "Steward.allowSystemBackup")
        try url.setResourceValues(values)
        for file in try manager.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil) {
            try manager.setAttributes([.protectionKey: FileProtectionType.complete], ofItemAtPath: file.path)
        }
    }
    private func open() throws {
        if database != nil { return }
        try protect()
        let file = directory.appendingPathComponent("steward.sqlite")
        guard sqlite3_open_v2(file.path, &database, SQLITE_OPEN_CREATE | SQLITE_OPEN_READWRITE | SQLITE_OPEN_FULLMUTEX, nil) == SQLITE_OK else { throw DBError.unavailable }
        sqlite3_busy_timeout(database, 5000)
        try execute("PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA journal_mode=DELETE;", [])
        try protect()
    }
    private enum DBError: Error { case unavailable, invalid, write }
    private func execute(_ sql: String, _ values: [Any]) throws {
        if values.isEmpty {
            guard sqlite3_exec(database, sql, nil, nil, nil) == SQLITE_OK else { throw DBError.write }
            return
        }
        var statement: OpaquePointer?
        guard sqlite3_prepare_v2(database, sql, -1, &statement, nil) == SQLITE_OK else { throw DBError.invalid }
        defer { sqlite3_finalize(statement) }
        try bind(statement, values)
        guard sqlite3_step(statement) == SQLITE_DONE else { throw DBError.write }
    }
    private func bind(_ statement: OpaquePointer?, _ values: [Any]) throws {
        for (offset, value) in values.enumerated() {
            let index = Int32(offset + 1)
            let code: Int32
            if value is NSNull { code = sqlite3_bind_null(statement, index) }
            else if let n = value as? NSNumber { code = sqlite3_bind_double(statement, index, n.doubleValue) }
            else if let text = value as? String { code = sqlite3_bind_text(statement, index, text, -1, unsafeBitCast(-1, to: sqlite3_destructor_type.self)) }
            else { throw DBError.invalid }
            guard code == SQLITE_OK else { throw DBError.invalid }
        }
    }
    @objc func query(_ call: CAPPluginCall) {
        work.async {
            do {
                try self.open()
                guard let sql = call.getString("sql") else { throw DBError.invalid }
                var statement: OpaquePointer?
                guard sqlite3_prepare_v2(self.database, sql, -1, &statement, nil) == SQLITE_OK else { throw DBError.invalid }
                defer { sqlite3_finalize(statement) }
                try self.bind(statement, call.getArray("values") ?? [])
                var rows: [[String: Any]] = []
                var code = sqlite3_step(statement)
                while code == SQLITE_ROW {
                    var row: [String: Any] = [:]
                    for i in 0..<sqlite3_column_count(statement) {
                        let name = String(cString: sqlite3_column_name(statement, i))
                        switch sqlite3_column_type(statement, i) {
                        case SQLITE_INTEGER: row[name] = sqlite3_column_int64(statement, i)
                        case SQLITE_FLOAT: row[name] = sqlite3_column_double(statement, i)
                        case SQLITE_TEXT: row[name] = String(cString: sqlite3_column_text(statement, i))
                        default: row[name] = NSNull()
                        }
                    }
                    rows.append(row)
                    code = sqlite3_step(statement)
                }
                guard code == SQLITE_DONE else { throw DBError.unavailable }
                call.resolve(["rows": rows])
            } catch { call.reject("Local storage is unavailable. Unlock your iPhone and try again. Your data was not reset.") }
        }
    }
    @objc func batch(_ call: CAPPluginCall) {
        work.async {
            do {
                try self.open()
                guard let statements = call.getArray("statements") as? [[String: Any]] else { throw DBError.invalid }
                try self.execute("BEGIN IMMEDIATE", [])
                do {
                    for item in statements {
                        guard let sql = item["sql"] as? String else { throw DBError.invalid }
                        try self.execute(sql, item["values"] as? [Any] ?? [])
                    }
                    try self.protect()
                    try self.execute("COMMIT", [])
                } catch {
                    try? self.execute("ROLLBACK", [])
                    throw error
                }
                call.resolve()
            } catch { call.reject("The local change could not be saved. Your previous data is intact.") }
        }
    }
    @objc func configureProtection(_ call: CAPPluginCall) {
        work.async {
            let old = UserDefaults.standard.bool(forKey: "Steward.allowSystemBackup")
            UserDefaults.standard.set(call.getBool("allowBackup") ?? false, forKey: "Steward.allowSystemBackup")
            do { try self.protect(); call.resolve() }
            catch { UserDefaults.standard.set(old, forKey: "Steward.allowSystemBackup"); call.reject("File protection could not be updated.") }
        }
    }
    @objc func deleteAll(_ call: CAPPluginCall) {
        work.async {
            sqlite3_close_v2(self.database); self.database = nil
            do {
                if FileManager.default.fileExists(atPath: self.directory.path) { try FileManager.default.removeItem(at: self.directory) }
                UserDefaults.standard.removeObject(forKey: "Steward.allowSystemBackup")
                try self.open()
                call.resolve()
            } catch { call.reject("Local deletion could not complete. Try again after unlocking your iPhone.") }
        }
    }
    @objc func close(_ call: CAPPluginCall) {
        work.async { sqlite3_close_v2(self.database); self.database = nil; call.resolve() }
    }
}
