//  StudyToolsView.swift
//  ActivityPresentation
//
//  Created by euijjang97 on 11/23/26.
//

import ActivityDomain
import CoreDesignSystem
import CoreUIComponents
import SwiftUI
import UMCFoundation

struct StudyToolsView: View {
    let permissions: StudyTools?
    let group: ActivityRow?
    var panel = false
    let open: (Tool) -> Void

    var body: some View {
        let canCreate = permissions?.create == true
        let canEdit = group != nil && permissions?.edit == true
        let canSchedule = group != nil && permissions?.mentor == true
        if canCreate {
            Button(AppLocalization.string("그룹 만들기"), systemImage: "plus") { open(.create) }
        }
        if panel, let group, canEdit || canSchedule {
            if canCreate { Divider() }
            UMCToolGroupHeading(group.title)
        }
        if canEdit {
            toolButton(AppLocalization.string("그룹 편집"), symbol: "pencil", tool: .rename)
            toolButton(AppLocalization.string("멤버·멘토 배정"), symbol: "person.badge.plus",
                       tool: .assign)
        }
        if canSchedule {
            toolButton(AppLocalization.string("스터디 일정 등록"), symbol: "calendar.badge.plus",
                       tool: .schedule)
        }
        if panel, canCreate || canEdit || canSchedule { Divider() }
    }

    private func toolButton(_ title: String, symbol: String, tool: Tool) -> some View {
        Button {
            open(tool)
        } label: {
            if panel { Label(title, systemImage: symbol) } else { Text(title) }
        }
    }

    enum Tool: String, Identifiable {
        case create = "스터디 그룹 만들기"
        case rename = "그룹 편집"
        case assign = "멤버·멘토 배정"
        case schedule = "스터디 일정 등록"
        var id: Self { self }

        func permitted(by access: StudyTools, groupID: String?) -> Bool {
            switch self {
            case .create: access.create
            case .rename, .assign: groupID != nil && access.edit
            case .schedule: groupID != nil && access.mentor
            }
        }
    }
}

struct StudyEditor: View {
    let repository: any ActivityRepository
    let tool: StudyToolsView.Tool
    let group: ActivityRow?
    let saved: () -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var keyword = ""
    @State private var mentors: [ActivityRow] = []
    @State private var members: [ActivityRow] = []
    @State private var results: [ActivityRow] = []
    @State private var asMentor = false
    @State private var schedules: [ActivitySchedule] = []
    @State private var weeks: [ActivityRow] = []
    @State private var scheduleID: String?
    @State private var weekID: String?
    @State private var error: String?
    @State private var loadError: String?
    @State private var loadingSchedules = false
    @State private var working = false
    @State private var searching = false
    @State private var searchError: String?
    @State private var searchRetry = UUID()
    @State private var scheduleRetry = UUID()

    private var trimmed: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var valid: Bool {
        switch tool {
        case .create:
            !trimmed.isEmpty && trimmed.count <= 50 && !mentors.isEmpty && !members.isEmpty
        case .rename: !trimmed.isEmpty && trimmed.count <= 50 && trimmed != group?.title
        case .assign: !members.isEmpty || !mentors.isEmpty
        case .schedule: scheduleID != nil && weekID != nil
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text(tool.rawValue).umcTypography(.title2Bold)
                    if tool == .create || tool == .rename {
                        TextField("스터디 그룹명", text: $name)
                            .umcInputField()
                        Text(AppLocalization.string("앞뒤 공백을 제외한 이름 1~50자 · 편집 시 기존 이름과 다르게 입력"))
                            .umcTypography(.calloutRegular)
                    }
                    if tool == .create || tool == .assign {
                        Picker("배정 역할", selection: $asMentor) {
                            Text("스터디원").tag(false)
                            Text("멘토").tag(true)
                        }.pickerStyle(.segmented)
                        UMCSearchField(AppLocalization.string("이름으로 검색"), text: $keyword)
                        if searching { ProgressView().controlSize(.small) }
                        VStack(alignment: .leading, spacing: 12) {
                            ForEach(results) { row in
                                HStack {
                                    Text(row.title)
                                    Text(row.detail).foregroundStyle(.secondary)
                                    Spacer()
                                    Button("선택") { select(row) }
                                }
                            }
                            if !searching && searchError == nil && !keyword.isEmpty
                                && results.isEmpty
                            {
                                Text("검색 결과가 없어요").foregroundStyle(.secondary)
                            }
                        }
                        if let searchError {
                            ActivityLoadMessage(section: "검색 결과", message: searchError)
                            Button("다시 시도") { searchRetry = UUID() }
                        }
                        Text("멘토 · " + mentors.map(\.title).joined(separator: ", "))
                        Text("스터디원 · " + members.map(\.title).joined(separator: ", "))
                        if !members.isEmpty || !mentors.isEmpty {
                            Button("선택 초기화") {
                                mentors = []
                                members = []
                            }
                        }
                    }
                    if let loadError {
                        ActivityLoadMessage(section: "일정·주차", message: loadError)
                        Button("다시 시도") { scheduleRetry = UUID() }
                    }
                    if loadingSchedules {
                        ProgressView(AppLocalization.string("\("일정")을 불러오는 중"))
                    }
                    if tool == .schedule {
                        Picker("출석 일정", selection: $scheduleID) {
                            Text("일정 선택").tag(String?.none)
                            ForEach(schedules) { Text($0.name).tag(Optional($0.id)) }
                        }
                        Picker("주차", selection: $weekID) {
                            Text("주차 선택").tag(String?.none)
                            ForEach(weeks) { Text($0.title).tag(Optional($0.id)) }
                        }
                    }
                    if !valid {
                        Text(
                            tool == .create
                                ? AppLocalization.string("이름과 멘토·스터디원을 각각 1명 이상 선택해 주세요.")
                                : tool == .assign
                                    ? AppLocalization.string("배정할 사람 한 명을 선택해 주세요.")
                                    : tool == .schedule
                                        ? AppLocalization.string("연결할 일정과 주차를 선택해 주세요.")
                                        : AppLocalization.string("유효한 새 그룹명을 입력해 주세요.")
                        )
                        .umcTypography(.calloutRegular)
                    }
                    if let error { ActivityFeedback(message: error, failed: true) }
                }.umcTypography(.headlineRegular)
                    .frame(maxWidth: .infinity, alignment: .leading).padding(24)
            }
            ActivityDivider()
            HStack(spacing: 12) {
                if working { ProgressView("저장 중") }
                Spacer()
                Button("취소") { dismiss() }.keyboardShortcut(.cancelAction)
                Button("저장") { Task { await save() } }.buttonStyle(.borderedProminent).disabled(
                    !valid)
            }.padding(16)
        }
        .frame(
            minWidth: 440, idealWidth: 520, maxWidth: 640,
            minHeight: 300, idealHeight: 500, maxHeight: 620
        ).disabled(working).interactiveDismissDisabled(working)
        .task(id: scheduleRetry) {
            if tool == .rename { name = group?.title ?? "" }
            if tool == .schedule {
                loadError = nil
                loadingSchedules = true
                defer { loadingSchedules = false }
                do {
                    async let available = repository.schedules()
                    async let curriculum = repository.study()
                    let result = try await (available, curriculum)
                    try Task.checkCancellation()
                    (schedules, weeks) = result
                } catch { if !Task.isCancelled { loadError = error.localizedDescription } }
            }
        }
        .task(id: ActivitySearchRequest(keyword: keyword, retry: searchRetry)) {
            let query = keyword.trimmingCharacters(in: .whitespacesAndNewlines)
            results = []
            searchError = nil
            searching = !query.isEmpty
            guard !query.isEmpty else { return }
            do {
                try await Task.sleep(for: .milliseconds(250))
                let rows = try await repository.searchMembers(keyword: query)
                try Task.checkCancellation()
                results = rows
            } catch {
                if Task.isCancelled { return }
                searchError = error.localizedDescription
            }
            searching = false
        }
    }

    private func select(_ row: ActivityRow) {
        if tool == .assign {
            mentors = []
            members = []
        }
        mentors.removeAll { $0.id == row.id }
        members.removeAll { $0.id == row.id }
        if asMentor { mentors.append(row) } else { members.append(row) }
    }

    private func save() async {
        guard !working, valid else { return }
        working = true
        defer { working = false }
        do {
            let access = try await repository.studyTools(groupID: group?.id)
            guard tool.permitted(by: access, groupID: group?.id) else {
                error = AppLocalization.string("권한이 없습니다")
                return
            }
            switch tool {
            case .create, .rename:
                try await repository.saveGroup(
                    id: tool == .rename ? group?.id : nil, name: trimmed,
                    mentors: mentors.map(\.id), members: members.map(\.id))
            case .assign:
                guard let group, let person = mentors.first ?? members.first else { return }
                try await repository.assign(
                    groupID: group.id, memberID: person.id,
                    mentor: !mentors.isEmpty)
            case .schedule:
                guard let group, let scheduleID, let weekID else { return }
                try await repository.link(
                    groupID: group.id, scheduleID: scheduleID, weekID: weekID)
            }
            saved()
        } catch { self.error = error.localizedDescription }
    }
}

struct ActivityMemberDetail: View {
    let repository: any ActivityRepository
    let member: ActivityRow
    @State private var profile: ActivityMemberProfile?
    @State private var selected: String?
    @State private var canGrant = false
    @State private var amount = ""
    @State private var reason = ""
    @State private var feedback: String?
    @State private var feedbackSymbol = "info.circle"
    @State private var profileError: String?
    @State private var loadingProfile = true
    @State private var profileRetry = UUID()
    @State private var working = false
    @State private var confirming = false
    @State private var operationID = UUID()
    @State private var awaitingLedger = false
    @State private var reviewing = false
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text("구성원 정보").umcTypography(.title2Bold)
                    Text(profile?.name ?? member.title).umcTypography(.title4Bold)
                    Text(profile?.school ?? member.detail).foregroundStyle(.secondary)
                    if loadingProfile { ProgressView(AppLocalization.string("프로필을 불러오는 중")) }
                    if let profileError {
                        Label("프로필을 불러오지 못했어요", systemImage: "exclamationmark.circle")
                        Text(profileError).textSelection(.enabled)
                        Button("다시 시도") { profileRetry = UUID() }
                    }
                    if let profile, !profile.records.isEmpty {
                        Picker("활동 이력", selection: $selected) {
                            ForEach(profile.records) { record in
                                Text(record.title + " · " + record.detail).tag(Optional(record.id))
                            }
                        }
                    }
                    if canGrant {
                        Divider()
                        Text("포인트 관리").umcTypography(.headlineBold)
                        TextField("부여할 점수", text: $amount)
                            .umcInputField().disabled(awaitingLedger)
                        TextField("지급 사유", text: $reason)
                            .umcInputField().disabled(awaitingLedger)
                        Button(awaitingLedger ? "지급 원장 다시 확인" : "포인트 지급") {
                            if awaitingLedger { submit() } else { confirming = true }
                        }
                        .disabled(
                            Int(amount) == nil
                                || reason.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                                || reason.count > 200)
                        if awaitingLedger {
                            Button("수동 확인 마치기") { reviewing = true }
                        }
                    }
                    if let feedback {
                        Label(feedback, systemImage: feedbackSymbol)
                            .umcTypography(.headlineRegular).textSelection(.enabled)
                    }
                }.umcTypography(.headlineRegular)
                    .frame(maxWidth: .infinity, alignment: .leading).padding(24)
            }
            ActivityDivider()
            HStack(spacing: 12) {
                if working { ProgressView(AppLocalization.string("포인트 처리 중")) }
                Spacer()
                Button("닫기") { dismiss() }.keyboardShortcut(.cancelAction)
            }.padding(16)
        }
        .frame(
            minWidth: 408, idealWidth: 480, maxWidth: 600,
            minHeight: 280, idealHeight: 480, maxHeight: 620
        ).disabled(working).interactiveDismissDisabled(working)
        .task(id: profileRetry) {
            loadingProfile = true
            profileError = nil
            defer { loadingProfile = false }
            do {
                let loaded = try await repository.memberProfile(id: member.id)
                try Task.checkCancellation()
                profile = loaded
                selected = loaded.records.first?.id
            } catch { if !Task.isCancelled { profileError = error.localizedDescription } }
        }
        .task(id: selected) {
            confirming = false
            reviewing = false
            feedback = nil
            awaitingLedger = false
            operationID = UUID()
            amount = ""
            reason = ""
            canGrant = false
            guard let selected else { return }
            let authorized = try? await repository.canGrantPoints(challengerID: selected)
            guard !Task.isCancelled, authorized == true else { return }
            canGrant = true
            do {
                if try restorePending(selected) { submit() }
            } catch {
                feedbackSymbol = "exclamationmark.circle"
                feedback = error.localizedDescription
            }

        }
        .alert("이전 지급을 수동으로 확인했나요?", isPresented: $reviewing) {
            Button("계속 확인", role: .cancel) {}
            Button("확인 마치기") {
                do {
                    try repository.finishManualReview(operationID: operationID)
                    awaitingLedger = false
                    operationID = UUID()
                    amount = ""
                    reason = ""
                    feedbackSymbol = "checkmark.circle"
                    feedback = "수동 확인을 마쳤어요. 추가 지급은 새로 입력해 주세요."
                } catch {
                    feedbackSymbol = "exclamationmark.circle"
                    feedback = error.localizedDescription
                }
            }
        } message: {
            Text("원장과 운영 기록을 대조한 뒤 선택해 주세요. 이후 같은 내용으로 지급하면 별도 지급으로 처리돼요.")
        }
        .alert("포인트를 지급할까요?", isPresented: $confirming) {
            Button("취소", role: .cancel) {}
            Button("지급") { submit() }
        } message: {
            Text("\(member.title)님에게 \(amount)점을 지급합니다.")
        }
    }
    private func restorePending(_ challengerID: String) throws -> Bool {
        guard let intent = try repository.pendingGrant(challengerID: challengerID) else {
            return false
        }
        awaitingLedger = true
        operationID = intent.id
        amount = String(intent.value)
        reason = intent.reason
        return true
    }

    private func submit() {
        guard let selected, canGrant, let value = Int(amount), !working else { return }
        working = true
        Task {
            defer { working = false }
            do {
                let result = try await repository.grantPoints(
                    operationID: operationID, challengerID: selected, value: value, reason: reason)
                awaitingLedger = result != .recorded
                switch result {
                case .awaitingLedger:
                    feedbackSymbol = "clock"
                    feedback = "지급 여부를 확인 중이에요. 원장을 다시 확인해 주세요."
                case .matchingUnverified:
                    feedbackSymbol = "clock"
                    feedback = "같은 금액과 사유의 기록이 있어요. 지급자를 식별할 수 없어 수동 확인이 필요해요."
                case .recorded:
                    feedbackSymbol = "checkmark.circle"
                    amount = ""
                    reason = ""
                    operationID = UUID()
                    feedback = "포인트를 지급했어요."
                }
            } catch {
                feedbackSymbol = "exclamationmark.circle"
                feedback = error.localizedDescription
                _ = try? restorePending(selected)
            }
        }
    }

}

struct MemberDirectory: View {
    let repository: any ActivityRepository
    let retry: UUID
    @Binding var keyword: String
    @Binding var part: String?
    let open: (ActivityRow) -> Void
    @Binding var page: Int
    @State private var retryRequest = UUID()
    @Binding var result: ActivityMemberPage?
    @State private var error: String?

    static let parts = [
        "PLAN", "DESIGN", "WEB_PRODUCT_ENGINEER", "MOBILE_PRODUCT_ENGINEER",
        "WEB", "ANDROID", "IOS", "NODEJS", "SPRINGBOOT", "ADMIN",
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("구성원").umcTypography(.title4Bold)
            ActivityAdaptiveRow(minimumLeadingWidth: 260) {
                UMCSearchField(AppLocalization.string("이름 또는 닉네임 검색"), text: $keyword)
                Picker("파트", selection: $part) {
                    Text("전체 파트").tag(String?.none)
                    ForEach(Self.parts, id: \.self) { Text($0).tag(Optional($0)) }
                }.fixedSize()
            }
            if let error {
                ActivityLoadMessage(section: "구성원", message: error)
                Button("다시 시도") { retryRequest = UUID() }
            } else if let result {
                if result.members.isEmpty {
                    ContentUnavailableView("검색 결과가 없어요", systemImage: "person.2")
                }
                ForEach(result.members) { member in
                    ActivityMemberRow(member: member) { open(member) }
                    ActivityDivider()
                }
                MemberPageControls(page: $page, hasNext: result.hasNext)
            } else {
                ProgressView(AppLocalization.string("\("구성원")을 불러오는 중")).controlSize(.small)
            }
        }
        .onChange(of: keyword) { page = 0 }
        .onChange(of: part) { page = 0 }
        .task(
            id: DirectoryQuery(
                keyword: keyword, part: part, page: page, retry: retry, retryRequest: retryRequest)
        ) {
            result = nil
            error = nil
            do {
                if !keyword.isEmpty { try await Task.sleep(for: .milliseconds(250)) }
                let value = try await repository.directory(
                    keyword: keyword, part: part, page: page)
                try Task.checkCancellation()
                result = value
            } catch { if !Task.isCancelled { self.error = error.localizedDescription } }
        }
    }

    private struct DirectoryQuery: Equatable {
        let keyword: String
        let part: String?
        let page: Int
        let retry: UUID
        let retryRequest: UUID
    }
}

struct MemberPageControls: View {
    @Binding var page: Int
    let hasNext: Bool

    var body: some View {
        if page > 0 || hasNext {
            HStack {
                Button("이전") { page -= 1 }.disabled(page == 0)
                Text("\(page + 1)").monospacedDigit()
                Button("다음") { page += 1 }.disabled(!hasNext)
            }
        }
    }
}
