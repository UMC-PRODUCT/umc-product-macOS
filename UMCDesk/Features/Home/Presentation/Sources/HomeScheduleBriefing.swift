//  HomeScheduleBriefing.swift
//  HomePresentation
//
//  Created by euijjang97 on 12/3/26.
//

import CoreDesignSystem
import HomeDomain
import SwiftUI
import UMCFoundation

enum HomeBriefingFocus: Hashable {
    case schedule, action, orbit(String), agenda(String)
}

struct HomeScheduleBriefing: View {
    let model: HomeDashboardModel
    let briefing: HomeBriefing
    let paper: DeskPaper
    let selectedID: String?
    let focus: FocusState<HomeBriefingFocus?>.Binding
    let accessibilityFocus: AccessibilityFocusState<HomeBriefingFocus?>.Binding
    let select: (String, HomeBriefingFocus) -> Void
    let close: () -> Void
    let refresh: () -> Void
    let retry: () -> Void
    @Environment(\.locale) private var locale
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.umcBodyTextScale) private var bodyScale
    @Environment(\.umcFontDesign) private var fontDesign
    @ScaledMetric(relativeTo: .largeTitle) private var titleSize = 48.0

    private var selected: HomeCalendarSchedule? {
        briefing.schedules.first { $0.id == selectedID }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            header
            DeskCardLayout(
                columns: .briefing, prefersStack: typeSize.isAccessibilitySize || bodyScale >= 1.2
            ) {
                content
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                HomeTimeOrbit(
                    briefing: briefing, paper: paper, selected: selected, hasSchedules: hasData,
                    primary: selected ?? briefing.primary, focus: focus,
                    accessibilityFocus: accessibilityFocus, select: select
                )
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .padding(UMCSpacing.value24)
            .background { background }
        }
        .foregroundStyle(paper.ink)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("home.briefing")

    }

    private var hasData: Bool {
        if case .loaded = model.schedules { return true }
        return false
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline, spacing: UMCSpacing.value12) {
            briefingText(heading)
                .umcTypography(.largeTitle3Bold)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("home.briefing.heading")
            Spacer(minLength: 0)
            Text(briefing.day.start, format: .dateTime.month().day().weekday(.wide).locale(locale))
                .umcTypography(.headlineRegular)
                .foregroundStyle(paper.muted)
                .multilineTextAlignment(.trailing)
            Button(action: refresh) {
                Image(systemName: "arrow.clockwise").font(.system(size: 15, weight: .medium))
            }
            .buttonStyle(DeskButtonStyle(paper: paper, surface: .icon))
            .accessibilityLabel(briefingText("새로고침"))
            .accessibilityIdentifier("home.refresh")
            .help(briefingText("새로고침"))
        }
    }

    private var heading: String.LocalizationValue {
        if selected != nil { return "일정 브리핑" }
        return briefing.isToday ? "오늘의 브리핑" : "선택한 날의 브리핑"
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            switch model.schedules {
            case .idle, .loading:
                ProgressView { briefingText("일정을 불러오는 중") }
                    .controlSize(.small)
                    .umcTypography(.headlineRegular)
            case .failed:
                briefingText("일정을 불러오지 못했어요.")
                    .umcTypography(.title2Bold)
                action("다시 시도", icon: "arrow.clockwise", identifier: "home.briefing.retry",
                       run: retry)
            case .loaded:
                if let item = selected ?? briefing.primary {
                    schedule(item)
                } else {
                    empty
                }
            }
        }
    }

    private func schedule(_ item: HomeCalendarSchedule) -> some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            HStack(spacing: UMCSpacing.value8) {
                Capsule().fill(paper.button).frame(width: 14, height: 1)
                    .accessibilityHidden(true)
                status(item).umcTypography(.headlineBold).foregroundStyle(paper.button)
            }
            title(item.name)
                .accessibilityAddTraits(.isHeader)
                .accessibilityFocused(accessibilityFocus, equals: .schedule)
                .accessibilityIdentifier("home.briefing.schedule")
            timeRange(item)
                .umcTypography(.bodyRegular)
                .foregroundStyle(paper.muted)
                .monospacedDigit()
            if selected != nil {
                following(item)
                action("브리핑으로 돌아가기", icon: "arrow.uturn.backward", run: close)
            } else {
                action("일정 자세히", icon: "arrow.right") { select(item.id, .action) }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func title(_ name: String) -> some View {
        ViewThatFits(in: .horizontal) {
            if !typeSize.isAccessibilitySize, bodyScale < 1.2 {
                Text(name)
                    .font(.system(size: titleSize, weight: .bold, design: fontDesign ?? .default))
                    .tracking(-2)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(minWidth: 280, idealWidth: 280, maxWidth: .infinity, alignment: .leading)
            }
            Text(name)
                .umcTypography(.largeTitle1Bold)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }

    private var empty: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            briefingText(emptyTitle)
                .umcTypography(.largeTitle1Bold)
                .fixedSize(horizontal: false, vertical: true)
            let date = briefing.day.start
            if briefing.isToday,
               let tomorrow = briefing.calendar.date(byAdding: .day, value: 1, to: date) {
                action("내일 일정 보기", icon: "arrow.right") { model.select(tomorrow) }
            } else {
                action("오늘로 돌아가기", icon: "arrow.uturn.backward") {
                    model.select(model.today)
                }
            }
        }
    }

    private var emptyTitle: String.LocalizationValue {
        guard briefing.isToday else { return "선택한 날짜에 일정이 없어요." }
        return briefing.schedules.isEmpty
            ? "오늘 예정된 일정이 없어요." : "오늘 일정이 모두 끝났어요."
    }

    private func action(
        _ title: String.LocalizationValue, icon: String,
        identifier: String = "home.briefing.action", run: @escaping () -> Void
    ) -> some View {
        Button(action: run) {
            Label { briefingText(title) } icon: { Image(systemName: icon) }
                .umcTypography(.headlineBold)
                .foregroundStyle(paper.buttonText)
                .padding(.horizontal, UMCSpacing.value12)
                .padding(.vertical, UMCSpacing.value4)
                .frame(minHeight: 32)
                .background(paper.button, in: .rect(cornerRadius: UMCRadius.value8))
        }
        .buttonStyle(DeskButtonStyle(paper: paper, surface: .row))
        .focused(focus, equals: .action)
        .accessibilityFocused(accessibilityFocus, equals: .action)
        .accessibilityIdentifier(identifier)
    }

    private func status(_ item: HomeCalendarSchedule) -> Text {
        let label: String.LocalizationValue = if selected != nil {
            "선택한 일정"
        } else if !briefing.isToday {
            "선택한 날의 일정"
        } else if item.startsAt <= briefing.now && item.endsAt > briefing.now {
            "진행 중"
        } else {
            "다음 일정"
        }
        guard briefing.isToday else { return briefingText(label) }
        let remaining = item.startsAt.timeIntervalSince(briefing.now)
        let summary = if remaining > 0 {
            briefingText("\(duration(ceil(remaining / 60) * 60)) 후 시작")
        } else if selected != nil {
            briefingText(item.endsAt <= briefing.now ? "종료" : "진행 중")
        } else {
            Text("")
        }
        return remaining > 0 || selected != nil
            ? Text("\(briefingText(label))  /  \(summary)") : briefingText(label)
    }

    private func timeRange(_ item: HomeCalendarSchedule) -> Text {
        var format = Date.FormatStyle.dateTime.hour().minute().locale(locale)
        if !briefing.calendar.isDate(item.startsAt, inSameDayAs: item.endsAt) {
            format = format.month().day()
        }
        format.timeZone = briefing.calendar.timeZone
        guard item.endsAt > item.startsAt else { return Text(item.startsAt, format: format) }
        let elapsed = duration(item.endsAt.timeIntervalSince(item.startsAt))
        let start = item.startsAt.formatted(format)
        let end = item.endsAt.formatted(format)
        return Text("\(start) – \(end)  ·  \(elapsed)")
    }

    private func following(_ item: HomeCalendarSchedule) -> some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value4) {
            if let next = briefing.following(item) {
                let gap = next.startsAt.timeIntervalSince(item.endsAt)
                (gap > 0 ? briefingText("종료 후 \(duration(gap)) · 다음 일정")
                         : briefingText("종료 직후 · 다음 일정"))
                    .umcTypography(.headlineBold)
                    .foregroundStyle(paper.button)
                let format = Date.FormatStyle.dateTime.hour().minute().locale(locale)
                Text("\(next.startsAt, format: format)  \(next.name)")
                    .umcTypography(.headlineRegular)
            } else {
                briefingText("이날은 종료 후 시작하는 일정이 없어요.")
                    .umcTypography(.headlineRegular)
            }
        }
        .padding(.leading, UMCSpacing.value12)
        .background(alignment: .leading) {
            Rectangle().fill(paper.button).frame(width: 2).accessibilityHidden(true)
        }
        .accessibilityElement(children: .combine)
    }

    private func duration(_ seconds: TimeInterval) -> String {
        let units: Set<Duration.UnitsFormatStyle.Unit> = seconds >= 60
            ? [.hours, .minutes] : [.seconds]
        return Duration.seconds(seconds).formatted(.units(allowed: units, width: .abbreviated)
            .locale(locale))
    }

    private var background: some View {
        let shape = RoundedRectangle(cornerRadius: UMCRadius.value16)
        let solid = paper.dark ? Color(red: 0.09, green: 0.14, blue: 0.16)
                               : Color(red: 0.93, green: 0.97, blue: 0.97)
        return shape.fill(solid)
            .overlay {
                if !reduceTransparency {
                    shape.fill(RadialGradient(
                        colors: [paper.orbitLens, solid], center: .init(x: 0.72, y: 0.44),
                        startRadius: 0, endRadius: 470
                    ))
                }
            }
            .overlay {
                shape.strokeBorder(paper.muted.opacity(contrast == .increased ? 0.85 : 0.36))
            }
            .accessibilityHidden(true)
    }
}

func briefingText(_ key: String.LocalizationValue) -> Text {
    Text(verbatim: AppLocalization.string(key))
}
