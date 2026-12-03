//
//  HomeData.swift
//  HomeData
//
//  Created by euijjang97 on 11/23/26.
//

import CoreNetwork
import Foundation
import HomeDomain
import UMCFoundation

public struct LiveHomeRepository: HomeRepository {
    private let client: NetworkClient
    private let baseURL: URL

    public init(client: NetworkClient, baseURL: URL) {
        self.client = client
        self.baseURL = baseURL
    }

    public func profile() async throws -> HomeProfile {
        let profile: ProfileDTO = try await request("api/v1/member/me")
        return HomeProfile(id: profile.id, nickname: profile.nickname)
    }

    public func schedule() async throws -> HomeSchedule? {
        let now = Date.now
        let today = Calendar.current.startOfDay(for: now)
        guard let tomorrow = Calendar.current.date(byAdding: .day, value: 1, to: today) else {
            throw URLError(.badURL)
        }
        return try await scheduleList(from: now, to: tomorrow.addingTimeInterval(-1)).map { item in
            let start = try Date.ISO8601FormatStyle().parse(item.startsAt)
            return HomeSchedule(name: item.name, startsAt: start)
        }.min { $0.startsAt < $1.startsAt }
    }

    public func schedules(in interval: DateInterval) async throws -> [HomeCalendarSchedule] {
        guard interval.duration > 0 else { return [] }
        let dates = Date.ISO8601FormatStyle()
        let records = try await scheduleList(from: interval.start, to: interval.end)
        let schedules = try records.map { item in
            try HomeCalendarSchedule(id: item.id, name: item.name,
                                     startsAt: dates.parse(item.startsAt),
                                     endsAt: dates.parse(item.endsAt))
        }
        var seen = Set<String>()
        return schedules.filter { schedule in
            // The server includes both query boundaries; the calendar month owns its start.
            schedule.startsAt < interval.end &&
                (schedule.endsAt > interval.start || schedule.startsAt >= interval.start) &&
                seen.insert(schedule.id).inserted
        }.sorted { ($0.startsAt, $0.id) < ($1.startsAt, $1.id) }
    }

    public func notifications(cursor: String?) async throws -> HomeNotificationPage {
        let query = cursor.map { [URLQueryItem(name: "cursor", value: $0)] } ?? []
        let page: NotificationPageDTO
        do {
            page = try await request("api/v1/notifications", query: query)
        } catch NetworkError.requestFailed(let status, _) where status == 404 || status == 405 {
            throw HomeNotificationError.unsupported
        }
        let next = page.hasNext ? page.nextCursor : nil
        if page.hasNext, next == nil || next == "" || next == cursor {
            throw URLError(.cannotParseResponse)
        }
        let dates = Date.ISO8601FormatStyle()
        var seen = Set<String>()
        let items = try page.content.filter { seen.insert($0.id).inserted }.map { item in
            try HomeNotification(id: item.id, title: item.title, body: item.body,
                                 createdAt: dates.parse(item.createdAt))
        }
        return HomeNotificationPage(items: items, nextCursor: next)
    }

    public func notice() async throws -> String? {
        let gisu: GisuDTO = try await request("api/v1/gisu/active")
        let page: PageDTO<NoticeDTO> = try await request(
            "api/v1/notices",
            query: [
                URLQueryItem(name: "gisuId", value: gisu.gisuId),
                URLQueryItem(name: "noticeTab", value: "CHALLENGER"),
                URLQueryItem(name: "size", value: "1"),
            ])
        return page.content.first?.title
    }

    public func project() async throws -> String? {
        let gisu: GisuDTO = try await request("api/v1/gisu/active")
        let page: PageDTO<ProjectDTO> = try await request(
            "api/v1/projects/me/managed",
            query: [
                URLQueryItem(name: "gisuId", value: gisu.gisuId),
                URLQueryItem(name: "size", value: "1"),
            ])
        return page.content.first?.name
    }

    private func scheduleList(from: Date, to: Date) async throws -> [ScheduleDTO] {
        func list(requiresAttendance: Bool) async throws -> [ScheduleDTO] {
            let query = [
                URLQueryItem(name: "from", value: from.ISO8601Format()),
                URLQueryItem(name: "to", value: to.ISO8601Format()),
                URLQueryItem(name: "isAttendanceRequired", value: String(requiresAttendance)),
            ]
            return try await request("api/v2/schedules/me", query: query)
        }
        async let tracked = list(requiresAttendance: true)
        async let other = list(requiresAttendance: false)
        return try await tracked + other
    }

    private func request<T: Codable>(
        _ path: String,
        query: [URLQueryItem] = []
    ) async throws -> T {
        var url = baseURL.appending(path: path)
        if !query.isEmpty { url.append(queryItems: query) }
        let (data, _) = try await client.request(URLRequest(url: url))
        return try JSONDecoder().decode(APIResponse<T>.self, from: data).unwrap()
    }
}
