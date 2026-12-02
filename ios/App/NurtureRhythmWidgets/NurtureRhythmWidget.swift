import WidgetKit
import SwiftUI

// MARK: - Palette (warm, calm)

enum NRPalette {
    static let oat = Color(red: 0xfb / 255.0, green: 0xf8 / 255.0, blue: 0xf3 / 255.0)      // #fbf8f3
    static let terracotta = Color(red: 0xd9 / 255.0, green: 0x7a / 255.0, blue: 0x66 / 255.0) // #d97a66
    static let deep = Color(red: 0x3b / 255.0, green: 0x30 / 255.0, blue: 0x2c / 255.0)       // #3b302c
    static let soft = Color(red: 0x3b / 255.0, green: 0x30 / 255.0, blue: 0x2c / 255.0).opacity(0.62)
    static let track = Color(red: 0xd9 / 255.0, green: 0x7a / 255.0, blue: 0x66 / 255.0).opacity(0.18)
}

extension View {
    /// iOS 17 requires containerBackground for widgets; fall back to .background earlier.
    @ViewBuilder
    func nrWidgetBackground(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            self.containerBackground(color, for: .widget)
        } else {
            self.background(color)
        }
    }
}

// MARK: - Snapshot model (mirrors WidgetSnapshot in src/engine/widgetBridge.ts)

struct WidgetSnapshotData: Codable {
    var mode: String
    var babyName: String
    var pregnancyLabel: String?
    var pregnancyCountdown: String?
    var pregnancyProgressPct: Double?
    var nextNapAtMs: Double?
    var nextNapLabel: String?
    var lastFeedAtMs: Double?
    var napActiveSinceMs: Double?
    var updatedAtMs: Double?

    var isPregnancy: Bool { mode == "pregnancy" }
    var nextNapAt: Date? { nextNapAtMs.map { Date(timeIntervalSince1970: $0 / 1000.0) } }
    var lastFeedAt: Date? { lastFeedAtMs.map { Date(timeIntervalSince1970: $0 / 1000.0) } }
    var napActiveSince: Date? { napActiveSinceMs.map { Date(timeIntervalSince1970: $0 / 1000.0) } }

    static func load() -> WidgetSnapshotData? {
        guard let defaults = UserDefaults(suiteName: NurtureShared.appGroup),
              let json = defaults.string(forKey: NurtureShared.snapshotKey),
              let data = json.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(WidgetSnapshotData.self, from: data)
    }

    static let placeholder = WidgetSnapshotData(
        mode: "postbirth", babyName: "Baby",
        pregnancyLabel: nil, pregnancyCountdown: nil, pregnancyProgressPct: nil,
        nextNapAtMs: Date().addingTimeInterval(45 * 60).timeIntervalSince1970 * 1000,
        nextNapLabel: nil,
        lastFeedAtMs: Date().addingTimeInterval(-80 * 60).timeIntervalSince1970 * 1000,
        napActiveSinceMs: nil, updatedAtMs: nil
    )
}

// MARK: - Timeline

struct NurtureEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshotData?
}

struct NurtureProvider: TimelineProvider {
    func placeholder(in context: Context) -> NurtureEntry {
        NurtureEntry(date: Date(), snapshot: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (NurtureEntry) -> Void) {
        let snap = context.isPreview ? (WidgetSnapshotData.load() ?? .placeholder) : WidgetSnapshotData.load()
        completion(NurtureEntry(date: Date(), snapshot: snap))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NurtureEntry>) -> Void) {
        let now = Date()
        let snap = WidgetSnapshotData.load()
        var entries = [NurtureEntry(date: now, snapshot: snap)]
        // Extra entry exactly when the suggested nap is due so the copy flips to "Nap time".
        if let next = snap?.nextNapAt, next > now, next < now.addingTimeInterval(6 * 3600) {
            entries.append(NurtureEntry(date: next, snapshot: snap))
        }
        let refresh = now.addingTimeInterval(15 * 60)
        completion(Timeline(entries: entries, policy: .after(refresh)))
    }
}

// MARK: - Views

struct NurtureWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: NurtureEntry

    var body: some View {
        content
            .nrWidgetBackground(isAccessory ? Color.clear : NRPalette.oat)
            .widgetURL(URL(string: "nurturerhythm://home"))
    }

    private var isAccessory: Bool {
        switch family {
        case .accessoryCircular, .accessoryRectangular, .accessoryInline: return true
        default: return false
        }
    }

    @ViewBuilder
    private var content: some View {
        if let snap = entry.snapshot {
            switch family {
            case .accessoryInline: InlineView(snap: snap, now: entry.date)
            case .accessoryCircular: CircularView(snap: snap, now: entry.date)
            case .accessoryRectangular: RectangularView(snap: snap, now: entry.date)
            case .systemMedium: MediumView(snap: snap, now: entry.date)
            default: SmallView(snap: snap, now: entry.date)
            }
        } else {
            EmptyStateView(compact: isAccessory)
        }
    }
}

struct EmptyStateView: View {
    let compact: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("NurtureRhythm").font(.caption.bold()).foregroundColor(compact ? .primary : NRPalette.terracotta)
            Text("Open the app to sync").font(.caption2).foregroundColor(compact ? .secondary : NRPalette.soft)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

struct NapStatusText: View {
    let snap: WidgetSnapshotData
    let now: Date
    var font: Font = .title3.bold()

    var body: some View {
        if let since = snap.napActiveSince {
            Text(since, style: .timer).font(font).monospacedDigit()
        } else if let next = snap.nextNapAt, next > now {
            Text(next, style: .relative).font(font).monospacedDigit()
        } else if snap.nextNapAt != nil {
            Text("Nap time").font(font)
        } else {
            Text("—").font(font)
        }
    }
}

private func napHeadline(_ snap: WidgetSnapshotData, _ now: Date) -> String {
    if snap.napActiveSince != nil { return "Napping" }
    if let next = snap.nextNapAt, next <= now { return "Nap window open" }
    return "Next nap"
}

struct SmallView: View {
    let snap: WidgetSnapshotData
    let now: Date
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(snap.babyName).font(.caption.weight(.semibold)).foregroundColor(NRPalette.terracotta).lineLimit(1)
            if snap.isPregnancy {
                Text(snap.pregnancyLabel ?? "Pregnancy").font(.title2.bold()).foregroundColor(NRPalette.deep)
                if let c = snap.pregnancyCountdown {
                    Text(c).font(.caption).foregroundColor(NRPalette.soft).lineLimit(2)
                }
                Spacer(minLength: 0)
                ProgressBar(pct: snap.pregnancyProgressPct ?? 0)
            } else {
                Text(napHeadline(snap, now)).font(.caption).foregroundColor(NRPalette.soft)
                NapStatusText(snap: snap, now: now).foregroundColor(NRPalette.deep).lineLimit(1).minimumScaleFactor(0.6)
                if let label = snap.nextNapLabel, snap.napActiveSince == nil {
                    Text("at \(label)").font(.caption2).foregroundColor(NRPalette.soft)
                }
                Spacer(minLength: 0)
                if let feed = snap.lastFeedAt {
                    HStack(spacing: 3) {
                        Image(systemName: "drop.fill").font(.caption2)
                        Text(feed, style: .relative).font(.caption2)
                        Text("ago").font(.caption2)
                    }
                    .foregroundColor(NRPalette.terracotta)
                    .lineLimit(1)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct MediumView: View {
    let snap: WidgetSnapshotData
    let now: Date
    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                Text(snap.babyName).font(.subheadline.weight(.semibold)).foregroundColor(NRPalette.terracotta).lineLimit(1)
                if snap.isPregnancy {
                    Text(snap.pregnancyLabel ?? "Pregnancy").font(.title.bold()).foregroundColor(NRPalette.deep)
                    Text(snap.pregnancyCountdown ?? "").font(.caption).foregroundColor(NRPalette.soft)
                    Spacer(minLength: 0)
                    ProgressBar(pct: snap.pregnancyProgressPct ?? 0)
                } else {
                    Text(napHeadline(snap, now)).font(.caption).foregroundColor(NRPalette.soft)
                    NapStatusText(snap: snap, now: now, font: .title.bold()).foregroundColor(NRPalette.deep).lineLimit(1).minimumScaleFactor(0.6)
                    if let label = snap.nextNapLabel, snap.napActiveSince == nil {
                        Text("Suggested at \(label)").font(.caption).foregroundColor(NRPalette.soft)
                    }
                    Spacer(minLength: 0)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if !snap.isPregnancy {
                VStack(alignment: .leading, spacing: 6) {
                    Label("Last feed", systemImage: "drop.fill").font(.caption).foregroundColor(NRPalette.terracotta)
                    if let feed = snap.lastFeedAt {
                        Text(feed, style: .relative).font(.headline).foregroundColor(NRPalette.deep).lineLimit(1)
                        Text("ago").font(.caption2).foregroundColor(NRPalette.soft)
                    } else {
                        Text("Not logged").font(.subheadline).foregroundColor(NRPalette.soft)
                    }
                    Spacer(minLength: 0)
                }
                .padding(10)
                .frame(maxWidth: 130, maxHeight: .infinity, alignment: .topLeading)
                .background(RoundedRectangle(cornerRadius: 14).fill(NRPalette.track))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct ProgressBar: View {
    let pct: Double
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(NRPalette.track)
                Capsule().fill(NRPalette.terracotta)
                    .frame(width: max(6, geo.size.width * CGFloat(min(max(pct, 0), 100) / 100.0)))
            }
        }
        .frame(height: 6)
    }
}

struct RectangularView: View {
    let snap: WidgetSnapshotData
    let now: Date
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            if snap.isPregnancy {
                Text(snap.pregnancyLabel ?? "Pregnancy").font(.headline)
                Text(snap.pregnancyCountdown ?? "").font(.caption).foregroundColor(.secondary)
                ProgressView(value: min(max(snap.pregnancyProgressPct ?? 0, 0), 100), total: 100)
            } else {
                Text("\(snap.babyName) · \(napHeadline(snap, now))").font(.caption).lineLimit(1)
                NapStatusText(snap: snap, now: now, font: .headline)
                if let feed = snap.lastFeedAt {
                    HStack(spacing: 2) {
                        Text("Fed")
                        Text(feed, style: .relative)
                        Text("ago")
                    }
                    .font(.caption2).foregroundColor(.secondary).lineLimit(1)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct CircularView: View {
    let snap: WidgetSnapshotData
    let now: Date
    var body: some View {
        if snap.isPregnancy {
            Gauge(value: min(max(snap.pregnancyProgressPct ?? 0, 0), 100), in: 0...100) {
                Text("Wk")
            } currentValueLabel: {
                Text(weekNumber(snap.pregnancyLabel)).font(.system(size: 14, weight: .bold))
            }
            .gaugeStyle(.accessoryCircularCapacity)
        } else {
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 0) {
                    Image(systemName: snap.napActiveSince != nil ? "moon.zzz.fill" : "moon.fill").font(.system(size: 12))
                    if let since = snap.napActiveSince {
                        Text(since, style: .timer).font(.system(size: 11, weight: .semibold)).multilineTextAlignment(.center).monospacedDigit()
                    } else if let next = snap.nextNapAt {
                        Text(next, style: .time).font(.system(size: 11, weight: .semibold)).minimumScaleFactor(0.6)
                    } else {
                        Text("—").font(.system(size: 11))
                    }
                }
                .padding(4)
            }
        }
    }

    private func weekNumber(_ label: String?) -> String {
        guard let label = label else { return "–" }
        let digits = label.drop(while: { !$0.isNumber }).prefix(while: { $0.isNumber })
        return digits.isEmpty ? "–" : String(digits)
    }
}

struct InlineView: View {
    let snap: WidgetSnapshotData
    let now: Date
    var body: some View {
        if snap.isPregnancy {
            Text("\(snap.pregnancyLabel ?? "Pregnancy") · \(snap.pregnancyCountdown ?? "")")
        } else if let since = snap.napActiveSince {
            Text("Napping \(since, style: .timer)")
        } else if let next = snap.nextNapAt, next > now {
            Text("Nap in \(next, style: .relative)")
        } else if snap.nextNapAt != nil {
            Text("Nap window open")
        } else {
            Text("NurtureRhythm")
        }
    }
}

// MARK: - Widget

struct NurtureRhythmWidget: Widget {
    let kind = "NurtureRhythmWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NurtureProvider()) { entry in
            NurtureWidgetView(entry: entry)
        }
        .configurationDisplayName("Nap & Feed")
        .description("Next nap countdown, nap timer and last feed — or your pregnancy week.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}
