import Foundation
import Capacitor
import WidgetKit
#if canImport(ActivityKit)
import ActivityKit
#endif

/// Local Capacitor plugin backing src/engine/widgetBridge.ts.
/// - publishSnapshot: stores widget JSON in the App Group and reloads widget timelines.
/// - start/update/endNapActivity: drives the nap-timer Live Activity (iOS 16.2+).
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "publishSnapshot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startNapActivity", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateNapActivity", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endNapActivity", returnType: CAPPluginReturnPromise)
    ]

    private static func date(fromMs value: Any?) -> Date? {
        if let n = value as? NSNumber { return Date(timeIntervalSince1970: n.doubleValue / 1000.0) }
        if let d = value as? Double { return Date(timeIntervalSince1970: d / 1000.0) }
        if let i = value as? Int { return Date(timeIntervalSince1970: Double(i) / 1000.0) }
        return nil
    }

    @objc func publishSnapshot(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("Missing json")
            return
        }
        guard let defaults = UserDefaults(suiteName: NurtureShared.appGroup) else {
            call.reject("App Group unavailable")
            return
        }
        defaults.set(json, forKey: NurtureShared.snapshotKey)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func startNapActivity(_ call: CAPPluginCall) {
        let babyName = call.getString("babyName") ?? "Baby"
        let startedAt = WidgetBridgePlugin.date(fromMs: call.options["startedAtMs"]) ?? Date()
        let targetEnd = WidgetBridgePlugin.date(fromMs: call.options["targetEndMs"])
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                call.resolve(["started": false, "reason": "disabled"])
                return
            }
            let state = NapActivityAttributes.ContentState(startedAt: startedAt, targetEnd: targetEnd, paused: false)
            Task {
                // Only one nap activity at a time.
                for activity in Activity<NapActivityAttributes>.activities {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
                do {
                    _ = try Activity<NapActivityAttributes>.request(
                        attributes: NapActivityAttributes(babyName: babyName),
                        content: ActivityContent(state: state, staleDate: nil),
                        pushType: nil
                    )
                    call.resolve(["started": true])
                } catch {
                    call.reject("Live Activity request failed: \(error.localizedDescription)")
                }
            }
            return
        }
        #endif
        call.resolve(["started": false, "reason": "unsupported"])
    }

    @objc func updateNapActivity(_ call: CAPPluginCall) {
        let paused = call.getBool("paused") ?? false
        let startedAt = WidgetBridgePlugin.date(fromMs: call.options["startedAtMs"]) ?? Date()
        let targetEnd = WidgetBridgePlugin.date(fromMs: call.options["targetEndMs"])
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            let state = NapActivityAttributes.ContentState(startedAt: startedAt, targetEnd: targetEnd, paused: paused)
            Task {
                for activity in Activity<NapActivityAttributes>.activities {
                    await activity.update(ActivityContent(state: state, staleDate: nil))
                }
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }

    @objc func endNapActivity(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            Task {
                for activity in Activity<NapActivityAttributes>.activities {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }
}
