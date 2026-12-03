//
//  HomeDomain.swift
//  HomeDomain
//
//  Created by euijjang97 on 11/23/26.
//

import Foundation

public struct HomeProfile: Sendable {
    public let id: String
    public let nickname: String

    public init(
        id: String,
        nickname: String
    ) {
        self.id = id
        self.nickname = nickname
    }
}

public struct HomeSchedule: Sendable {
    public let name: String
    public let startsAt: Date

    public init(name: String, startsAt: Date) {
        self.name = name
        self.startsAt = startsAt
    }
}

public struct HomeCalendarSchedule: Identifiable, Sendable {
    public let id: String
    public let name: String
    public let startsAt: Date
    public let endsAt: Date

    public init(id: String, name: String, startsAt: Date, endsAt: Date) {
        self.id = id
        self.name = name
        self.startsAt = startsAt
        self.endsAt = endsAt
    }
}

public struct HomeNotification: Identifiable, Sendable {
    public let id: String
    public let title: String
    public let body: String
    public let createdAt: Date

    public init(id: String, title: String, body: String, createdAt: Date) {
        self.id = id
        self.title = title
        self.body = body
        self.createdAt = createdAt
    }
}

public struct HomeNotificationPage: Sendable {
    public let items: [HomeNotification]
    public let nextCursor: String?

    public init(items: [HomeNotification], nextCursor: String?) {
        self.items = items
        self.nextCursor = nextCursor
    }
}

public enum HomeNotificationError: Error, Equatable {
    case unsupported
}

public protocol HomeRepository: Sendable {
    func profile() async throws -> HomeProfile
    func schedule() async throws -> HomeSchedule?
    func schedules(in interval: DateInterval) async throws -> [HomeCalendarSchedule]
    func notifications(cursor: String?) async throws -> HomeNotificationPage
    func notice() async throws -> String?
    func project() async throws -> String?
}
