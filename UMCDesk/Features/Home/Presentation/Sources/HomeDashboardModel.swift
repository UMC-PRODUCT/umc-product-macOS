//  HomeDashboardModel.swift
//  HomePresentation
//
//  Created by euijjang97 on 12/2/26.
//

import Foundation
import HomeDomain
import Observation
import UMCFoundation

@MainActor @Observable
final class HomeDashboardModel {
    private let repository: any HomeRepository
    let calendar: Calendar

    private(set) var today: Date
    private(set) var month: Date
    private(set) var selectedDate: Date
    private(set) var schedules: Loadable<[Date: [HomeCalendarSchedule]]> = .idle
    private(set) var notifications: Loadable<[HomeNotification]> = .idle
    private(set) var nextCursor: String?
    private(set) var isLoadingMore = false
    private(set) var pageFailed = false

    @ObservationIgnored private var scheduleRequest: UUID?
    @ObservationIgnored private var notificationRequest: UUID?
    @ObservationIgnored private var pageRequest: UUID?
    @ObservationIgnored private var visitedCursors: Set<String> = []

    init(
        _ repository: any HomeRepository, calendar: Calendar = .autoupdatingCurrent,
        today: Date = .now
    ) {
        self.repository = repository
        self.calendar = calendar
        let startOfToday = calendar.startOfDay(for: today)
        self.today = startOfToday
        selectedDate = startOfToday
        month = calendar.dateInterval(of: .month, for: today)?.start ?? startOfToday
    }

    var days: [Date] {
        guard let range = calendar.range(of: .day, in: .month, for: month) else { return [] }
        return range.compactMap { day in
            calendar.date(byAdding: .day, value: day - range.lowerBound, to: month)
        }
    }

    var leadingDayCount: Int {
        (calendar.component(.weekday, from: month) + 7 - calendar.firstWeekday) % 7
    }

    func weekdays(for locale: Locale) -> [String] {
        var localizedCalendar = calendar
        localizedCalendar.locale = locale
        let symbols = localizedCalendar.veryShortStandaloneWeekdaySymbols
        let start = calendar.firstWeekday - 1
        return Array(symbols[start...] + symbols[..<start])
    }

    var agenda: [HomeCalendarSchedule] {
        guard case .loaded(let days) = schedules else { return [] }
        return days[selectedDate] ?? []
    }

    func hasSchedule(on day: Date) -> Bool {
        guard case .loaded(let days) = schedules else { return false }
        return days[day]?.isEmpty == false
    }

    func select(_ day: Date) {
        let date = calendar.startOfDay(for: day)
        guard let month = calendar.dateInterval(of: .month, for: date)?.start else { return }
        if self.month != month {
            self.month = month
            scheduleRequest = nil
            schedules = .idle
        }
        selectedDate = date
    }

    func advanceToday(to now: Date) {
        let day = calendar.startOfDay(for: now)
        guard day != today else { return }
        let followsToday = selectedDate == today
        today = day
        if followsToday { select(day) }
    }

    func moveMonth(by offset: Int) {
        if let target = calendar.date(byAdding: .month, value: offset, to: month) {
            select(target)
        }
    }

    func loadSchedules(for month: Date) async {
        guard !Task.isCancelled, self.month == month,
              let interval = calendar.dateInterval(of: .month, for: month) else { return }
        let request = UUID()
        scheduleRequest = request
        if case .loaded = schedules {} else { schedules = .loading }

        do {
            let items = try await repository.schedules(in: interval)
            guard !Task.isCancelled, scheduleRequest == request else { return }
            let ordered = items.sorted { $0.startsAt < $1.startsAt }
            schedules = .loaded(Dictionary(uniqueKeysWithValues: days.compactMap { date in
                guard let day = calendar.dateInterval(of: .day, for: date) else { return nil }
                let items = ordered.filter { item in
                    item.startsAt < day.end &&
                    (item.startsAt >= day.start || item.endsAt > day.start)
                }
                return (date, items)
            }))
        } catch {
            guard !Task.isCancelled, scheduleRequest == request else { return }
            schedules = .failed(error)
        }
    }

    func loadNotifications() async {
        guard !Task.isCancelled else { return }
        let request = UUID()
        notificationRequest = request
        pageRequest = nil
        isLoadingMore = false
        pageFailed = false
        nextCursor = nil
        visitedCursors.removeAll()
        if case .loaded = notifications {} else { notifications = .loading }

        do {
            let page = try await repository.notifications(cursor: nil)
            guard !Task.isCancelled, notificationRequest == request else { return }
            notifications = .loaded(merge(page.items))
            nextCursor = page.nextCursor
        } catch {
            guard !Task.isCancelled, notificationRequest == request else { return }
            notifications = .failed(error)
        }
    }

    func loadMoreNotifications() async {
        guard !Task.isCancelled, !isLoadingMore, let cursor = nextCursor,
              case .loaded(let existing) = notifications else { return }
        let request = UUID()
        pageRequest = request
        isLoadingMore = true
        pageFailed = false
        defer {
            if pageRequest == request { isLoadingMore = false }
        }

        do {
            let page = try await repository.notifications(cursor: cursor)
            guard !Task.isCancelled, pageRequest == request else { return }
            notifications = .loaded(merge(existing + page.items))
            visitedCursors.insert(cursor)
            nextCursor = page.nextCursor.flatMap { visitedCursors.contains($0) ? nil : $0 }
        } catch {
            guard !Task.isCancelled, pageRequest == request else { return }
            pageFailed = true
        }
    }

    private func merge(_ items: [HomeNotification]) -> [HomeNotification] {
        var ids = Set<String>()
        return items.filter { ids.insert($0.id).inserted }
            .sorted { $0.createdAt > $1.createdAt }
    }
}

struct HomeBriefing {
    let now: Date
    let calendar: Calendar
    let day: DateInterval
    let scale: DateInterval
    let schedules: [HomeCalendarSchedule]

    init?(date: Date, now: Date, calendar: Calendar, schedules: [HomeCalendarSchedule]) {
        guard let day = calendar.dateInterval(of: .day, for: date),
              let morning = calendar.date(bySettingHour: 8, minute: 0, second: 0, of: date),
              let evening = calendar.date(bySettingHour: 20, minute: 0, second: 0, of: date)
        else { return nil }
        self.day = day
        self.now = now
        self.calendar = calendar
        self.schedules = schedules.sorted {
            $0.startsAt == $1.startsAt ? $0.id < $1.id : $0.startsAt < $1.startsAt
        }

        let earliest = min(morning, schedules.map(\.startsAt).min() ?? morning)
        let latest = max(evening, schedules.map(\.endsAt).max() ?? evening,
                         schedules.map(\.startsAt).max() ?? evening)
        let nowHour = if now >= day.start && now < day.end {
            calendar.dateInterval(of: .hour, for: now)
        } else {
            nil as DateInterval?
        }
        scale = DateInterval(start: max(day.start, min(earliest, nowHour?.start ?? earliest)),
                             end: min(day.end, max(latest, nowHour?.end ?? latest)))
    }

    var isToday: Bool { now >= day.start && now < day.end }

    var primary: HomeCalendarSchedule? {
        guard isToday else { return schedules.first }
        return schedules.first { $0.endsAt > now || $0.startsAt >= now }
    }

    var markerGroups: [[String]] {
        var groups: [[String]] = []
        var groupStart: Date?
        for item in schedules {
            let start = range(for: item).lowerBound
            if let groupStart, start.timeIntervalSince(groupStart) < scale.duration * 0.08 {
                groups[groups.count - 1].append(item.id)
            } else {
                groups.append([item.id])
                groupStart = start
            }
        }
        return groups
    }

    func following(_ selected: HomeCalendarSchedule) -> HomeCalendarSchedule? {
        schedules.first { item in
            item.id != selected.id && item.startsAt >= max(selected.startsAt, selected.endsAt)
        }
    }

    func range(for item: HomeCalendarSchedule) -> ClosedRange<Date> {
        let start = min(day.end, max(day.start, item.startsAt))
        return start...min(day.end, max(start, item.endsAt))
    }
}
