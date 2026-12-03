//  HomeContractTests.swift
//  HomeDataTests
//
//  Created by euijjang97 on 11/23/26.
//

import CoreNetwork
import Foundation
import HomeDomain
import Testing
import UMCFoundation

@testable import HomeData

@Test func profileReadsNumericAndStringIdentifiers() throws {
    for id in ["123", "\"123\""] {
        let data = Data("{\"id\":\(id),\"nickname\":\"테스트\"}".utf8)
        let profile = try JSONDecoder().decode(ProfileDTO.self, from: data)
        #expect(profile.id == "123")
        #expect(profile.nickname == "테스트")
    }
}

@Test func noticePageRequiresServerContentField() throws {
    let data = Data(#"{"content":[{"title":"합성 공지"}]}"#.utf8)
    let page = try JSONDecoder().decode(PageDTO<NoticeDTO>.self, from: data)
    #expect(page.content.first?.title == "합성 공지")
}

private actor HomeFixtureStore: TokenStore {
    func getAccessToken() async -> String? { "synthetic-access" }
    func getRefreshToken() async -> String? { "synthetic-refresh" }
    func save(accessToken: String, refreshToken: String) async throws {}
    func clear() async throws {}
}

private final class HomeContractTransport: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        guard let url = request.url, request.httpMethod == "GET",
            request.value(forHTTPHeaderField: "Authorization") == "Bearer synthetic-access"
        else {
            client?.urlProtocol(self, didFailWithError: URLError(.userAuthenticationRequired))
            return
        }
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let result: String
        var statusCode = 200
        switch url.path {
        case "/api/v1/member/me": result = #"{"id":101,"nickname":"합성 회원"}"#
        case "/api/v1/gisu/active": result = #"{"gisuId":10}"#
        case "/api/v2/schedules/me":
            let tracked = query.contains(URLQueryItem(name: "isAttendanceRequired", value: "true"))
            if query.contains(URLQueryItem(name: "from", value: "2026-03-01T08:00:00Z")),
               query.contains(URLQueryItem(name: "to", value: "2026-04-01T07:00:00Z")) {
                result = tracked ? """
                    [{"scheduleId": "23", "name": "오후 회의",
                      "startsAt": "2026-03-05T09:00:00Z", "endsAt": "2026-03-05T10:00:00Z"},
                     {"scheduleId": "26", "name": "월 시작에 종료",
                      "startsAt": "2026-02-28T23:00:00Z", "endsAt": "2026-03-01T08:00:00Z"}]
                    """ : """
                    [{"scheduleId": 23, "name": "중복",
                      "startsAt": "2026-03-05T09:00:00Z", "endsAt": "2026-03-05T10:00:00Z"},
                     {"scheduleId": 22, "name": "이어지는 일정",
                      "startsAt": "2026-02-28T23:00:00Z", "endsAt": "2026-03-01T08:30:00.250Z"},
                     {"scheduleId": 25, "name": "다음 달 일정",
                      "startsAt": "2026-04-01T07:00:00Z", "endsAt": "2026-04-01T08:00:00Z"}]
                    """
                break
            }
            // The server includes ongoing events when the requested interval starts now.
            guard let from = query.first(where: { $0.name == "from" })?.value,
                let lowerBound = try? Date.ISO8601FormatStyle().parse(from),
                abs(lowerBound.timeIntervalSinceNow) < 10
            else {
                client?.urlProtocol(self, didFailWithError: URLError(.badURL))
                return
            }
            result = tracked ? """
                [{"scheduleId": 1, "name": "합성 발표", "startsAt": "2026-11-01T08:00:00.250Z",
                  "endsAt": "2026-11-01T09:00:00Z"}]
                """ : """
                [{"scheduleId": 2, "name": "다음 일정", "startsAt": "2026-11-01T08:01:00Z",
                  "endsAt": "2026-11-01T09:01:00Z"}]
                """
        case "/api/v1/notifications":
            statusCode = Int(url.host?.components(separatedBy: ".").first ?? "") ?? 200
            if query.isEmpty {
                result = """
                    {"content": [{"notificationId": 9223372036854775807, "title": "공지 등록",
                                 "body": "새 공지가 올라왔어요.",
                                 "deepLink": "https://example.test",
                                 "createdAt": "2026-12-02T05:30:00.123Z"}],
                     "nextCursor": 9223372036854775807, "hasNext": true}
                    """
            } else if query == [URLQueryItem(name: "cursor", value: "9223372036854775807")] {
                result = """
                    {"content": [{"notificationId": "3", "title": "리마인더",
                                 "body": "출석을 확인하세요.",
                                 "createdAt": "2026-12-01T05:30:00Z"}],
                     "nextCursor": null, "hasNext": false}
                    """
            } else if query == [URLQueryItem(name: "cursor", value: "7")] {
                result = #"{"content":[],"nextCursor":"7","hasNext":true}"#
            } else {
                client?.urlProtocol(self, didFailWithError: URLError(.badURL))
                return
            }
        case "/api/v1/notices"
        where query.contains(URLQueryItem(name: "noticeTab", value: "CHALLENGER"))
            && query.contains(URLQueryItem(name: "gisuId", value: "10")):
            result = #"{"content":[{"title":"합성 공지"}]}"#
        case "/api/v1/projects/me/managed"
        where query.contains(URLQueryItem(name: "gisuId", value: "10")):
            result = #"{"content":[{"name":"합성 프로젝트"}]}"#
        default:
            client?.urlProtocol(self, didFailWithError: URLError(.badURL))
            return
        }
        let response = HTTPURLResponse(
            url: url, statusCode: statusCode, httpVersion: nil, headerFields: nil)!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data("{\"success\":true,\"result\":\(result)}".utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}

private func fixtureHome(host: String = "fixture.example.test") throws -> LiveHomeRepository {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.protocolClasses = [HomeContractTransport.self]
    let baseURL = try #require(URL(string: "https://\(host)"))
    let client = AuthSystemFactory.makeNetworkClient(
        environment: NetworkEnvironment(baseURL: baseURL), tokenStore: HomeFixtureStore(),
        session: URLSession(configuration: configuration))
    return LiveHomeRepository(client: client, baseURL: baseURL)
}

@Test func homeCardsReadAuthenticatedCurrentMemberData() async throws {
    let home = try fixtureHome()
    #expect(try await home.profile().nickname == "합성 회원")
    let schedule = try #require(try await home.schedule())
    #expect(schedule.name == "합성 발표")
    #expect(schedule.startsAt == (try Date.ISO8601FormatStyle().parse("2026-11-01T08:00:00.250Z")))
    #expect(try await home.notice() == "합성 공지")
    #expect(try await home.project() == "합성 프로젝트")
}

@Test func monthRequestsBothAttendanceKindsAndExcludesAdjacentMonths() async throws {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = try #require(TimeZone(identifier: "America/Los_Angeles"))
    let date = try #require(calendar.date(from: DateComponents(year: 2026, month: 3, day: 10)))
    let month = try #require(calendar.dateInterval(of: .month, for: date))

    let schedules = try await fixtureHome().schedules(in: month)
    #expect(schedules.map(\.id) == ["22", "23"])
    #expect(schedules.map(\.name) == ["이어지는 일정", "오후 회의"])
    #expect(schedules.first?.endsAt == (try Date.ISO8601FormatStyle().parse(
        "2026-03-01T08:30:00.250Z"
    )))
}

@Test func notificationsUseAuthenticatedCursorContract() async throws {
    let home = try fixtureHome()
    let first = try await home.notifications(cursor: nil)
    #expect(first.items.map(\.id) == ["9223372036854775807"])
    #expect(first.items.first?.title == "공지 등록")
    #expect(first.items.first?.body == "새 공지가 올라왔어요.")
    #expect(first.items.first?.createdAt == (try Date.ISO8601FormatStyle().parse(
        "2026-12-02T05:30:00.123Z"
    )))
    let cursor = try #require(first.nextCursor)
    #expect(cursor == "9223372036854775807")
    let second = try await home.notifications(cursor: cursor)
    #expect(second.items.map(\.id) == ["3"])
    #expect(second.nextCursor == nil)
}

@Test(arguments: [404, 405])
func missingNotificationsEndpointIsUnsupported(status: Int) async throws {
    let home = try fixtureHome(host: "\(status).example.test")
    await #expect(throws: HomeNotificationError.unsupported) {
        try await home.notifications(cursor: nil)
    }
}

@Test(arguments: [403, 503])
func notificationAccessFailureRemainsRetryable(status: Int) async throws {
    let home = try fixtureHome(host: "\(status).example.test")
    await #expect(throws: NetworkError.self) {
        try await home.notifications(cursor: nil)
    }
}

@Test func repeatedNotificationCursorFailsInsteadOfStallingPagination() async throws {
    let home = try fixtureHome()
    await #expect(throws: URLError(.cannotParseResponse)) {
        try await home.notifications(cursor: "7")
    }
}
