import ActivityKit
import WidgetKit
import SwiftUI

/// Nap-timer Live Activity: Lock Screen banner + Dynamic Island.
struct NapLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NapActivityAttributes.self) { context in
            NapLockScreenView(attributes: context.attributes, state: context.state)
                .activityBackgroundTint(NRPalette.oat)
                .activitySystemActionForegroundColor(NRPalette.deep)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label {
                        Text(context.attributes.babyName).lineLimit(1)
                    } icon: {
                        Image(systemName: "moon.zzz.fill").foregroundColor(NRPalette.terracotta)
                    }
                    .font(.caption.weight(.semibold))
                }
                DynamicIslandExpandedRegion(.trailing) {
                    ElapsedText(state: context.state)
                        .font(.title3.bold())
                        .foregroundColor(NRPalette.terracotta)
                        .frame(maxWidth: 90, alignment: .trailing)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text(context.state.paused ? "Nap paused" : "Napping")
                            .font(.caption).foregroundColor(.secondary)
                        Spacer()
                        if let end = context.state.targetEnd {
                            Text("Target \(end, style: .time)").font(.caption).foregroundColor(.secondary)
                        }
                    }
                }
            } compactLeading: {
                Image(systemName: "moon.zzz.fill").foregroundColor(NRPalette.terracotta)
            } compactTrailing: {
                ElapsedText(state: context.state)
                    .font(.caption.monospacedDigit())
                    .frame(maxWidth: 52)
                    .foregroundColor(NRPalette.terracotta)
            } minimal: {
                Image(systemName: context.state.paused ? "pause.fill" : "moon.zzz.fill")
                    .foregroundColor(NRPalette.terracotta)
            }
            .keylineTint(NRPalette.terracotta)
            .widgetURL(URL(string: "nurturerhythm://nap"))
        }
    }
}

struct ElapsedText: View {
    let state: NapActivityAttributes.ContentState
    var body: some View {
        if state.paused {
            Text("Paused")
        } else {
            Text(state.startedAt, style: .timer).monospacedDigit().multilineTextAlignment(.trailing)
        }
    }
}

struct NapLockScreenView: View {
    let attributes: NapActivityAttributes
    let state: NapActivityAttributes.ContentState

    var body: some View {
        HStack(spacing: 14) {
            ZStack {
                Circle().fill(NRPalette.track)
                Image(systemName: state.paused ? "pause.fill" : "moon.zzz.fill")
                    .font(.title3)
                    .foregroundColor(NRPalette.terracotta)
            }
            .frame(width: 44, height: 44)

            VStack(alignment: .leading, spacing: 2) {
                Text(state.paused ? "\(attributes.babyName)'s nap · paused" : "\(attributes.babyName) is napping")
                    .font(.subheadline.weight(.semibold))
                    .foregroundColor(NRPalette.deep)
                    .lineLimit(1)
                if let end = state.targetEnd {
                    if !state.paused, end > Date() {
                        ProgressView(timerInterval: state.startedAt...max(end, state.startedAt.addingTimeInterval(1)), countsDown: false) {
                            EmptyView()
                        } currentValueLabel: {
                            EmptyView()
                        }
                        .tint(NRPalette.terracotta)
                    }
                    Text("Target wake \(end, style: .time)")
                        .font(.caption)
                        .foregroundColor(NRPalette.soft)
                } else {
                    Text("Tap to open the nap timer").font(.caption).foregroundColor(NRPalette.soft)
                }
            }

            Spacer(minLength: 0)

            ElapsedText(state: state)
                .font(.title2.bold())
                .foregroundColor(NRPalette.terracotta)
                .frame(maxWidth: 100, alignment: .trailing)
        }
        .padding(16)
    }
}
