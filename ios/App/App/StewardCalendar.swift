import Foundation
import Capacitor
import EventKit
import EventKitUI
import UIKit

@objc(StewardCalendarPlugin)
public class StewardCalendarPlugin: CAPPlugin, CAPBridgedPlugin, EKEventEditViewDelegate {
    public let identifier = "StewardCalendarPlugin"
    public let jsName = "StewardCalendar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "permission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "calendars", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "events", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "exportOccasion", returnType: CAPPluginReturnPromise)
    ]
    private let store = EKEventStore()
    private var observer: NSObjectProtocol?
    private var exportCall: CAPPluginCall?
    public override func load() {
        observer = NotificationCenter.default.addObserver(forName: .EKEventStoreChanged, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("changed", data: [:])
        }
    }
    deinit { if let observer = observer { NotificationCenter.default.removeObserver(observer) } }
    private var status: String {
        switch EKEventStore.authorizationStatus(for: .event) {
        case .fullAccess: return "granted"
        case .notDetermined: return "notDetermined"
        case .denied, .writeOnly: return "denied"
        default: return "restricted"
        }
    }
    @objc func permission(_ call: CAPPluginCall) { call.resolve(["status": status]) }
    @objc func requestAccess(_ call: CAPPluginCall) {
        Task {
            do { _ = try await store.requestFullAccessToEvents(); call.resolve(["status": status]) }
            catch { call.reject("Calendar access could not be requested.") }
        }
    }
    @objc func calendars(_ call: CAPPluginCall) {
        guard status == "granted" else { call.reject("Calendar access is off."); return }
        let rows = store.calendars(for: .event).map { calendar -> [String: Any] in
            ["id": calendar.calendarIdentifier, "title": calendar.title, "color": "#58735f", "readOnly": !calendar.allowsContentModifications]
        }
        call.resolve(["calendars": rows])
    }
    private func parse(_ string: String) -> Date? {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f.date(from: string) ?? ISO8601DateFormatter().date(from: string)
    }
    @objc func events(_ call: CAPPluginCall) {
        guard status == "granted", let startText = call.getString("start"), let endText = call.getString("end"), let start = parse(startText), let end = parse(endText), end > start, end.timeIntervalSince(start) < 32 * 86400 else { call.reject("Calendar access or date range is unavailable."); return }
        let ids = call.getArray("calendarIds", String.self) ?? []
        let selected = store.calendars(for: .event).filter { ids.contains($0.calendarIdentifier) }
        if selected.isEmpty { call.resolve(["events": []]); return }
        // EventKit expands recurrence and applies exceptions, cancellations and rescheduling.
        let predicate = store.predicateForEvents(withStart: start, end: end, calendars: selected)
        let events = store.events(matching: predicate).filter { $0.status != .canceled }
        let iso = ISO8601DateFormatter()
        let rows = events.map { event -> [String: Any] in
            let date = DateFormatter(); date.calendar = Calendar(identifier: .gregorian); date.locale = Locale(identifier: "en_US_POSIX"); date.timeZone = event.isAllDay ? (event.timeZone ?? TimeZone.current) : TimeZone.current; date.dateFormat = "yyyy-MM-dd"
            return ["id": event.eventIdentifier ?? event.calendarItemIdentifier, "calendarId": event.calendar.calendarIdentifier, "title": event.title ?? "Untitled event", "start": iso.string(from: event.startDate), "end": iso.string(from: event.endDate), "allDay": event.isAllDay, "localDate": date.string(from: event.startDate), "timeZone": event.timeZone?.identifier as Any? ?? NSNull(), "location": event.location ?? ""]
        }
        call.resolve(["events": rows])
    }
    @objc func exportOccasion(_ call: CAPPluginCall) {
        guard status == "granted" else { call.reject("Enable Calendar access first."); return }
        DispatchQueue.main.async {
            guard self.exportCall == nil else { call.reject("A calendar preview is already open."); return }
            if let externalId = call.getString("externalId"), let existing = self.store.event(withIdentifier: externalId) {
                call.resolve(["id": existing.eventIdentifier ?? externalId, "canceled": false]); return
            }
            let formatter = DateFormatter(); formatter.calendar = Calendar(identifier: .gregorian); formatter.locale = Locale(identifier: "en_US_POSIX"); formatter.timeZone = .current; formatter.dateFormat = "yyyy-MM-dd"
            guard let dateText = call.getString("date"), let date = formatter.date(from: dateText), let calendar = self.store.defaultCalendarForNewEvents else { call.reject("A writable calendar is unavailable."); return }
            let event = EKEvent(eventStore: self.store); event.title = call.getString("title") ?? "Occasion"; event.startDate = date; event.endDate = Calendar.current.date(byAdding: .day, value: 1, to: date); event.isAllDay = true; event.calendar = calendar
            let editor = EKEventEditViewController(); editor.eventStore = self.store; editor.event = event; editor.editViewDelegate = self
            guard let controller = self.bridge?.viewController else { call.reject("Calendar preview is unavailable."); return }
            self.exportCall = call
            controller.present(editor, animated: true)
        }
    }
    public func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        let id = controller.event?.eventIdentifier
        controller.dismiss(animated: true)
        exportCall?.resolve(["id": id as Any? ?? NSNull(), "canceled": action != .saved]); exportCall = nil
    }
}
