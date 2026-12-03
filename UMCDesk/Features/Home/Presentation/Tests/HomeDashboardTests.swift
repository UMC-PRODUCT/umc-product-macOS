//  HomeDashboardTests.swift
//  HomePresentationTests
//
//  Created by euijjang97 on 12/2/26.
//

import Foundation
import HomeDomain
import Testing

@testable import HomePresentation

@MainActor
struct HomeDashboardTests {
    private let calendar: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "America/Los_Angeles")!
        calendar.firstWeekday = 2
        return calendar
    }()

    @Test func monthUsesLocalDaysAndSortsOnlyOverlappingAgendaItems() async throws {
        let start = date(3, 1)
        let previousMidnight = schedule("전날 종료", date(2, 28, 21), start)
        let overnight = schedule("전날부터", date(2, 28, 23), date(3, 1, 2))
        let morning = schedule("오전 일정", date(3, 1, 8), date(3, 1, 9))
        let afternoon = schedule("오후 일정", date(3, 1, 15), date(3, 1, 16))
        let nextDay = schedule("다음 날", date(3, 2), date(3, 2, 1))
        let nextMonth = schedule("다음 달", date(4, 1), date(4, 1, 1))
        let fixture = DashboardFixture(schedules: { interval in
            #expect(interval.start == start)
            #expect(interval.duration == 31 * 86_400 - 3_600)
            return [afternoon, nextDay, previousMidnight, morning, nextMonth, overnight]
        })
        let model = HomeDashboardModel(fixture, calendar: calendar, today: date(3, 1, 13))
        await model.loadSchedules(for: model.month)

        #expect(model.selectedDate == start)
        #expect(model.days.count == 31)
        #expect(model.leadingDayCount == 6)
        #expect(model.weekdays(for: Locale(identifier: "ko_KR")).first == "월")
        #expect(model.agenda.map(\.id) == [overnight.id, morning.id, afternoon.id])
        #expect(model.hasSchedule(on: date(3, 2)))
        #expect(!model.hasSchedule(on: date(3, 3)))
        model.select(date(3, 2, 17))
        #expect(model.agenda.map(\.id) == [nextDay.id])
    }

    @Test func briefingPrefersAnOngoingScheduleUntilItsEnd() throws {
        let overnight = schedule("overnight", date(2, 28, 23), date(3, 1, 2))
        let ongoing = schedule("overlap", date(3, 1, 1), date(3, 1, 3))
        let next = schedule("next", date(3, 1, 4), date(3, 1, 5))
        let briefing = try #require(HomeBriefing(
            date: date(3, 1), now: date(3, 1, 2), calendar: calendar,
            schedules: [next, overnight, ongoing]
        ))

        #expect(briefing.primary?.id == "overlap")
        #expect(briefing.following(overnight)?.id == "next")
        #expect(briefing.range(for: overnight).lowerBound == date(3, 1))
        #expect(briefing.range(for: overnight).upperBound == date(3, 1, 2))
    }

    @Test func orbitGroupsEveryOverlappingStartWithoutDroppingSchedules() throws {
        let overlapping = (0..<7).map { index in
            schedule("shared-\(index)", date(3, 1, 10), date(3, 1, 11))
        }
        let nearby = schedule("nearby", date(3, 1, 10).addingTimeInterval(15 * 60), date(3, 1, 11))
        let afternoon = schedule("afternoon", date(3, 1, 14), date(3, 1, 15))
        let briefing = try #require(HomeBriefing(
            date: date(3, 1), now: date(3, 1, 10), calendar: calendar,
            schedules: [afternoon, nearby] + overlapping.reversed()
        ))

        #expect(briefing.markerGroups == [
            ["shared-0", "shared-1", "shared-2", "shared-3", "shared-4", "shared-5", "shared-6",
             "nearby"], ["afternoon"]
        ])
        #expect(briefing.following(afternoon) == nil)
    }

    @Test func nearbyMarkersDoNotAbsorbEveryLaterStartThroughAChain() throws {
        let first = date(3, 1, 8)
        let schedules = (0..<5).map { index in
            let start = first.addingTimeInterval(Double(index) * 1_800)
            return schedule("slot-\(index)", start, start.addingTimeInterval(900))
        }
        let briefing = try #require(HomeBriefing(
            date: first, now: first, calendar: calendar, schedules: schedules
        ))

        #expect(briefing.markerGroups == [["slot-0", "slot-1"], ["slot-2", "slot-3"], ["slot-4"]])
    }

    @Test func briefingDistinguishesCompletedTodayFromAnotherDate() throws {
        let morning = schedule("morning", date(3, 1, 8), date(3, 1, 9))
        let today = try #require(HomeBriefing(
            date: date(3, 1), now: date(3, 1, 13), calendar: calendar, schedules: [morning]
        ))
        let previousDay = try #require(HomeBriefing(
            date: date(3, 1), now: date(3, 2), calendar: calendar, schedules: [morning]
        ))

        #expect(today.isToday)
        #expect(today.primary == nil)
        #expect(!previousDay.isToday)
        #expect(previousDay.primary?.id == "morning")
    }

    @Test func briefingClipsTheOrbitToTheActualLocalDay() throws {
        let overnight = schedule("overnight", date(3, 8, 23), date(3, 9, 2))
        let briefing = try #require(HomeBriefing(
            date: date(3, 8), now: date(3, 8, 1), calendar: calendar, schedules: [overnight]
        ))

        #expect(briefing.scale.start == date(3, 8, 1))
        #expect(briefing.scale.end == date(3, 9))
        #expect(briefing.range(for: overnight).upperBound == date(3, 9))
    }

    @Test func midnightTracksTodayUntilTheMemberBrowsesAnotherDate() {
        let model = HomeDashboardModel(DashboardFixture(), calendar: calendar, today: date(3, 31))
        model.advanceToday(to: date(4, 1))

        #expect(model.selectedDate == date(4, 1))
        #expect(model.month == date(4, 1))

        model.select(date(3, 31))
        model.advanceToday(to: date(4, 2))

        #expect(model.selectedDate == date(3, 31))
        #expect(model.month == date(3, 1))
    }

    @Test func aLateMonthCannotOverwriteTheDisplayedMonth() async {
        let firstMonth = date(3, 1)
        let suspended = PendingResponse<[HomeCalendarSchedule]>()
        let old = schedule("이전 월", date(3, 1, 1), date(3, 1, 2))
        let current = schedule("현재 월", date(4, 1, 1), date(4, 1, 2))
        let fixture = DashboardFixture(schedules: { interval in
            if interval.start == firstMonth { return await suspended.response() }
            return [current]
        })
        let model = HomeDashboardModel(fixture, calendar: calendar, today: firstMonth)
        let stale = Task { await model.loadSchedules(for: firstMonth) }
        var started = suspended.started.makeAsyncIterator()
        _ = await started.next()

        model.moveMonth(by: 1)
        #expect(model.agenda.isEmpty)
        await model.loadSchedules(for: model.month)
        await suspended.resolve([old])
        await stale.value

        #expect(model.agenda.map(\.id) == [current.id])
    }

    @Test func notificationPreviewUsesTheFirstMeaningfulBodyLine() {
        let title = "프로젝트  공유회 안내"
        #expect(HomeNotificationOverview.bodyPreview(title: title, body: " \n\t ") == nil)
        #expect(HomeNotificationOverview.bodyPreview(
            title: title, body: " 프로젝트\r\n 공유회 안내  "
        ) == nil)
        #expect(HomeNotificationOverview.bodyPreview(
            title: title, body: "\n프로젝트 공유회 안내\r\n\t장소는   세미나실입니다.\n진행 순서"
        ) == "장소는 세미나실입니다.")
        #expect(HomeNotificationOverview.bodyPreview(
            title: title, body: "\n\t첫 줄입니다.  \n두 번째 줄입니다."
        ) == "첫 줄입니다.")
    }

    @Test func paginationKeepsLoadedItemsOnFailureAndRetriesTheSameCursor() async {
        let newer = notification("new", date(3, 1, 13))
        let older = notification("old", date(3, 1, 12))
        let pages = NotificationPages(newer: newer, older: older)
        let fixture = DashboardFixture(notifications: { try await pages.page($0) })
        let model = HomeDashboardModel(fixture)

        await model.loadNotifications()
        await model.loadMoreNotifications()
        #expect(model.pageFailed)
        #expect(model.nextCursor == "opaque")
        if case .loaded(let items) = model.notifications { #expect(items.map(\.id) == ["new"]) }
        else { Issue.record("실패한 추가 요청이 기존 알림을 지웠습니다.") }

        await model.loadMoreNotifications()
        #expect(!model.pageFailed)
        #expect(model.nextCursor == nil)
        if case .loaded(let items) = model.notifications {
            #expect(items.map(\.id) == ["new", "old"])
        } else {
            Issue.record("페이지를 다시 불러오지 못했습니다.")
        }
        #expect(await pages.cursors == [nil, "opaque", "opaque"])
    }

    @Test func cancelledOwnerAndStalePagesCannotPublishAfterRefresh() async {
        let suspended = PendingResponse<HomeNotificationPage>()
        let old = notification("old", date(3, 1, 10))
        let fresh = notification("new", date(3, 1, 11))
        let fixture = DashboardFixture(notifications: { cursor in
            if cursor != nil { return await suspended.response() }
            return HomeNotificationPage(items: [fresh], nextCursor: "cursor")
        })
        let previousOwner = HomeDashboardModel(fixture)
        let activeOwner = HomeDashboardModel(DashboardFixture(notifications: { _ in
            throw HomeNotificationError.unsupported
        }))

        await previousOwner.loadNotifications()
        let page = Task { await previousOwner.loadMoreNotifications() }
        var started = suspended.started.makeAsyncIterator()
        _ = await started.next()

        page.cancel()
        await activeOwner.loadNotifications()
        await previousOwner.loadNotifications()
        await suspended.resolve(HomeNotificationPage(items: [old], nextCursor: nil))
        await page.value

        #expect(!previousOwner.isLoadingMore)
        if case .loaded(let items) = previousOwner.notifications {
            #expect(items.map(\.id) == ["new"])
        } else {
            Issue.record("이전 요청이 새로고침 결과를 바꿨습니다.")
        }
        if case .failed(let error) = activeOwner.notifications {
            #expect(error as? HomeNotificationError == .unsupported)
        } else {
            Issue.record("이전 계정의 상태가 새 계정에 표시되었습니다.")
        }
    }

    private func date(_ month: Int, _ day: Int, _ hour: Int = 0) -> Date {
        calendar.date(from: DateComponents(year: 2026, month: month, day: day, hour: hour))!
    }

    private func schedule(_ name: String, _ start: Date, _ end: Date) -> HomeCalendarSchedule {
        HomeCalendarSchedule(id: name, name: name, startsAt: start, endsAt: end)
    }

    private func notification(_ id: String, _ createdAt: Date) -> HomeNotification {
        HomeNotification(id: id, title: id, body: "내용", createdAt: createdAt)
    }
}

private struct DashboardFixture: HomeRepository {
    var schedules: @Sendable (DateInterval) async throws -> [HomeCalendarSchedule] = { _ in [] }
    var notifications: @Sendable (String?) async throws -> HomeNotificationPage = { _ in
        HomeNotificationPage(items: [], nextCursor: nil)
    }

    func profile() async throws -> HomeProfile { HomeProfile(id: "1", nickname: "회원") }
    func schedule() async throws -> HomeSchedule? { nil }
    func schedules(in interval: DateInterval) async throws -> [HomeCalendarSchedule] {
        try await schedules(interval)
    }
    func notifications(cursor: String?) async throws -> HomeNotificationPage {
        try await notifications(cursor)
    }
    func notice() async throws -> String? { nil }
    func project() async throws -> String? { nil }
}

private actor PendingResponse<Value: Sendable> {
    let started: AsyncStream<Void>
    private let signal: AsyncStream<Void>.Continuation
    private var result: CheckedContinuation<Value, Never>?

    init() { (started, signal) = AsyncStream.makeStream() }

    func response() async -> Value {
        await withCheckedContinuation {
            result = $0
            signal.yield()
        }
    }

    func resolve(_ value: Value) {
        result?.resume(returning: value)
        result = nil
    }
}

private actor NotificationPages {
    let newer: HomeNotification
    let older: HomeNotification
    private(set) var cursors: [String?] = []

    init(newer: HomeNotification, older: HomeNotification) {
        self.newer = newer
        self.older = older
    }

    func page(_ cursor: String?) throws -> HomeNotificationPage {
        cursors.append(cursor)
        if cursor == nil { return HomeNotificationPage(items: [newer], nextCursor: "opaque") }
        if cursors.count == 2 { throw URLError(.timedOut) }
        return HomeNotificationPage(items: [newer, older], nextCursor: "opaque")
    }
}
