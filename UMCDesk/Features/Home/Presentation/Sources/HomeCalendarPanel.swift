//  HomeCalendarPanel.swift
//  HomePresentation
//
//  Created by euijjang97 on 12/2/26.
//

import CoreDesignSystem
import HomeDomain
import SwiftUI

struct HomeCalendarPanel: View {
    let model: HomeDashboardModel
    let paper: DeskPaper
    let retry: () -> Void

    @Environment(\.locale) private var locale
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .body) private var dayHeight = 30.0
    @FocusState private var focusedDay: Date?

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value8) {
            DeskPanelHeader(title: "내 일정", paper: paper) { monthControls }
            month
            calendarGrid
            Rectangle()
                .fill(paper.muted.opacity(0.23))
                .frame(height: 1)
                .accessibilityHidden(true)
            HomeCalendarAgenda(model: model, paper: paper, retry: retry)
        }
        .foregroundStyle(paper.ink)
        .padding(UMCSpacing.value20)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background { DeskPaperSurface(paper: paper, showsCalendar: false) }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("home.calendar")
    }

    private var month: some View {
        Text(model.month, format: .dateTime.year().month(.wide).locale(locale))
            .umcTypography(.title3Bold)
            .accessibilityIdentifier("home.calendar.month")
    }

    private var monthControls: some View {
        HStack(spacing: UMCSpacing.value4) {
            Button("오늘") { model.select(.now) }
                .buttonStyle(
                    DeskButtonStyle(paper: paper, surface: .action, hasControlBackdrop: true)
                )
                .accessibilityIdentifier("home.calendar.today")
            monthButton("이전 달", icon: "chevron.backward", offset: -1,
                        identifier: "home.calendar.previous")
            monthButton("다음 달", icon: "chevron.forward", offset: 1,
                        identifier: "home.calendar.next")
        }
        .modifier(DeskControlBackdrop(paper: paper))
    }

    private func monthButton(
        _ title: LocalizedStringKey, icon: String, offset: Int, identifier: String
    ) -> some View {
        Button {
            model.moveMonth(by: offset)
        } label: {
            Image(systemName: icon)
                .font(.system(size: 14, weight: .medium))
        }
        .buttonStyle(DeskButtonStyle(paper: paper, surface: .icon, hasControlBackdrop: true))
        .accessibilityLabel(title)
        .help(Text(title))
        .accessibilityIdentifier(identifier)
    }

    private var calendarGrid: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 2), count: 7),
                  spacing: 2) {
            ForEach(Array(model.weekdays(for: locale).enumerated()), id: \.offset) { _, weekday in
                Text(weekday)
                    .umcTypography(.calloutRegular)
                    .foregroundStyle(paper.muted)
                    .accessibilityHidden(true)
            }
            ForEach(0..<model.leadingDayCount, id: \.self) { _ in
                Color.clear.frame(height: dayHeight).accessibilityHidden(true)
            }
            ForEach(model.days, id: \.self) { day in
                dayButton(day)
            }
        }
    }

    private func dayButton(_ day: Date) -> some View {
        let selected = model.calendar.isDate(day, inSameDayAs: model.selectedDate)
        let today = model.calendar.isDateInToday(day)
        let scheduled = model.hasSchedule(on: day)
        let dayNumber = model.calendar.component(.day, from: day)
        let focus = focusedDay == day
        return Button {
            model.select(day)
        } label: {
            VStack(spacing: 1) {
                Text(dayNumber, format: .number.locale(locale))
                    .umcTypography(selected ? .headlineBold : .headlineRegular)
                    .monospacedDigit()
                Circle().fill(scheduled ? (selected ? paper.buttonText : paper.button) : .clear)
                    .frame(width: 4, height: 4)
            }
            .foregroundStyle(selected ? paper.buttonText : paper.ink)
            .frame(minWidth: 36, minHeight: dayHeight)
            .background {
                RoundedRectangle(cornerRadius: UMCRadius.value6)
                    .fill(selected ? paper.button : .clear)
            }
            .overlay {
                RoundedRectangle(cornerRadius: UMCRadius.value6)
                    .strokeBorder(today ? paper.button : .clear)
                if selected && today {
                    RoundedRectangle(cornerRadius: UMCRadius.value4)
                        .strokeBorder(paper.buttonText.opacity(0.8))
                        .padding(2)
                }
                if focus {
                    RoundedRectangle(cornerRadius: UMCRadius.value8)
                        .strokeBorder(paper.ink, lineWidth: 2)
                        .padding(-2)
                }
            }
            .animation(reduceMotion ? nil : DeskInteraction.feedback, value: selected)
            .frame(maxWidth: .infinity)
            .contentShape(.rect)
        }
        .buttonStyle(DeskButtonStyle(paper: paper, surface: .day))
        .focused($focusedDay, equals: day)
        .accessibilityLabel(
            Text(day, format: .dateTime.year().month(.wide).day().weekday(.wide).locale(locale))
        )
        .accessibilityValue(dayStatus(today: today, scheduled: scheduled))
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityIdentifier("home.calendar.day.\(dayNumber)")
    }

    private func dayStatus(today: Bool, scheduled: Bool) -> Text {
        guard case .loaded = model.schedules else { return today ? Text("오늘") : Text("") }
        if today { return scheduled ? Text("오늘, 일정 있음") : Text("오늘, 일정 없음") }
        return scheduled ? Text("일정 있음") : Text("일정 없음")
    }
}

private struct HomeCalendarAgenda: View {
    let model: HomeDashboardModel
    let paper: DeskPaper
    let retry: () -> Void
    @Environment(\.locale) private var locale

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value8) {
            Text(model.selectedDate, format: .dateTime.month().day().weekday(.wide).locale(locale))
                .umcTypography(.title4Bold)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("home.calendar.selectedDate")
            switch model.schedules {
            case .idle, .loading:
                ProgressView("일정을 불러오는 중")
                    .controlSize(.small)
                    .umcTypography(.headlineRegular)
            case .loaded:
                if model.agenda.isEmpty {
                    Text("선택한 날짜에 일정이 없어요.")
                        .umcTypography(.headlineRegular)
                } else {
                    ForEach(model.agenda) { item in
                        ViewThatFits(in: .horizontal) {
                            HStack(alignment: .firstTextBaseline, spacing: UMCSpacing.value12) {
                                time(item)
                                title(item)
                            }
                            VStack(alignment: .leading, spacing: UMCSpacing.value4) {
                                title(item)
                                time(item)
                            }
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
            case .failed:
                Text("일정을 불러오지 못했어요.").umcTypography(.headlineRegular)
                Button("다시 시도", action: retry)
                    .buttonStyle(DeskButtonStyle(paper: paper, surface: .action))
                    .accessibilityIdentifier("home.calendar.retry")
            }
        }
        .foregroundStyle(paper.muted)
    }

    private func title(_ item: HomeCalendarSchedule) -> some View {
        Text(item.name)
            .umcTypography(.headlineBold)
            .foregroundStyle(paper.ink)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func time(_ item: HomeCalendarSchedule) -> some View {
        timeLabel(item)
            .umcTypography(.headlineRegular)
            .monospacedDigit()
            .fixedSize()
    }

    private func timeLabel(_ item: HomeCalendarSchedule) -> Text {
        let starts = model.calendar.isDate(item.startsAt, inSameDayAs: model.selectedDate)
        let ends = model.calendar.isDate(item.endsAt, inSameDayAs: model.selectedDate)
        let format = Date.FormatStyle.dateTime.hour().minute().locale(locale)
        if starts && ends && item.startsAt != item.endsAt {
            return Text("\(item.startsAt, format: format) – \(item.endsAt, format: format)")
        }
        if starts {
            return ends ? Text(item.startsAt, format: format)
                        : Text("\(item.startsAt, format: format) 시작")
        }
        if ends { return Text("\(item.endsAt, format: format) 종료") }
        return Text("이어지는 일정")
    }
}
