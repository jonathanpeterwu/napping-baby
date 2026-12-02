import Foundation
#if canImport(ActivityKit)
import ActivityKit

/// Shared between the App target (starts/updates the activity) and the
/// NurtureRhythmWidgets extension (renders Lock Screen + Dynamic Island).
@available(iOS 16.1, *)
public struct NapActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var startedAt: Date
        public var targetEnd: Date?
        public var paused: Bool

        public init(startedAt: Date, targetEnd: Date?, paused: Bool) {
            self.startedAt = startedAt
            self.targetEnd = targetEnd
            self.paused = paused
        }
    }

    public var babyName: String

    public init(babyName: String) {
        self.babyName = babyName
    }
}
#endif

/// Keys shared by the app and the widget extension.
public enum NurtureShared {
    public static let appGroup = "group.com.nurturerhythm.app"
    public static let snapshotKey = "widgetSnapshot.v1"
}
