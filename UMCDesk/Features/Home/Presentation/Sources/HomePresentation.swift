//  HomePresentation.swift
//  HomePresentation
//
//  Created by euijjang97 on 11/23/26.
//

import AppKit
import CoreDesignSystem
import CoreUIComponents
import HomeDomain
import SwiftUI
import UMCFoundation

public enum HomeDestination {
    case activity, notice, project
}

@MainActor @Observable
final class HomeViewModel {
    var profile: HomeProfile?
    var schedule: Loadable<HomeSchedule?> = .idle
    var notice: Loadable<String?> = .idle
    var project: Loadable<String?> = .idle
    let repository: any HomeRepository

    init(_ repository: any HomeRepository) { self.repository = repository }

    func load() async {
        schedule = refreshing(schedule)
        notice = refreshing(notice)
        project = refreshing(project)
        async let identity: Void = loadProfile()
        async let schedules: Void = read(repository.schedule) { self.schedule = $0 }
        async let notices: Void = read(repository.notice) { self.notice = $0 }
        async let projects: Void = read(repository.project) { self.project = $0 }
        _ = await (identity, schedules, notices, projects)
    }

    private func loadProfile() async {
        if let value = try? await repository.profile(), !Task.isCancelled { profile = value }
    }

    private func refreshing<Value>(_ state: Loadable<Value>) -> Loadable<Value> {
        if case .loaded = state { return state }
        return .loading
    }

    private func read<Value: Sendable>(
        _ read: @Sendable () async throws -> Value,
        apply: @MainActor (Loadable<Value>) -> Void
    ) async {
        let result: Loadable<Value>
        do { result = .loaded(try await read()) } catch { result = .failed(error) }
        if !Task.isCancelled { apply(result) }
    }

}

fileprivate enum Constants {
    static let arcadeColumnMinimum: CGFloat = 380
    static let artworkAspect: CGFloat = 16.0 / 9.0
    static let cardRadius: CGFloat = 14
    static let actionHeight: CGFloat = 40
}

private enum ArcadeGame: Hashable {
    case dock, molt

    var title: LocalizedStringKey {
        self == .dock ? "소인이 찍겠습니다!" : "MOLT · 허물숲 첫 원정"
    }

    var goal: LocalizedStringKey {
        self == .dock
            ? "소인기 세 면을 펼쳐 배달을 마쳐요."
            : "유리날개사마귀를 추적해 잡아요."
    }

    var action: LocalizedStringKey {
        self == .dock ? "한 판 하기" : "원정 시작"
    }

    var actionIcon: String { self == .dock ? "play.fill" : "location.fill" }

    var voiceOverLabel: LocalizedStringKey {
        self == .dock ? "소인이 찍겠습니다! 한 판 하기" : "MOLT 허물숲 첫 원정 시작"
    }
}

public struct HomeView: View {
    private struct Owner: Hashable {
        let memberID: String?
        let defaults: ObjectIdentifier
    }

    private let repository: any HomeRepository
    private let recordStore: DockRecordStore
    private let onOpen: ((HomeDestination) -> Void)?

    public init(
        repository: any HomeRepository, memberID: String? = nil,
        defaults: UserDefaults = .standard,
        onOpen: ((HomeDestination) -> Void)? = nil
    ) {
        self.repository = repository
        recordStore = DockRecordStore(defaults: defaults, memberID: memberID)
        self.onOpen = onOpen
    }

    public var body: some View {
        HomeWorkspace(repository: repository, recordStore: recordStore, onOpen: onOpen)
            .id(Owner(memberID: recordStore.memberID,
                      defaults: ObjectIdentifier(recordStore.defaults)))
    }
}

private struct HomeWorkspace: View {
    private struct ScheduleLoad: Hashable {
        let month: Date
        let revision: UUID
    }

    private struct GameSession: Equatable {
        let id = UUID()
        let game: ArcadeGame
        let owner: DockRecordStore
    }

    @State private var model: HomeViewModel
    @State private var dashboard: HomeDashboardModel
    @State private var gameSession: GameSession?
    @State private var returningGame: GameSession?
    @State private var dockSnapshot: (owner: DockRecordStore, records: DockRecords)?
    @FocusState private var focusedGame: ArcadeGame?
    private let recordStore: DockRecordStore
    @State private var reload = UUID()
    @State private var scheduleReload = UUID()
    @State private var notificationReload = UUID()
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast
    private var paper: DeskPaper { DeskPaper(dark: scheme == .dark) }
    private let onOpen: ((HomeDestination) -> Void)?

    init(
        repository: any HomeRepository,
        recordStore: DockRecordStore,
        onOpen: ((HomeDestination) -> Void)?
    ) {
        _model = State(initialValue: HomeViewModel(repository))
        _dashboard = State(initialValue: HomeDashboardModel(repository))
        self.recordStore = recordStore
        self.onOpen = onOpen
    }

    var body: some View {
        let scheduleLoad = ScheduleLoad(month: dashboard.month, revision: scheduleReload)
        Group {
            if let gameSession, gameSession.owner == recordStore {
                switch gameSession.game {
                case .dock:
                    DockSessionView(record: { score in
                        guard self.gameSession == gameSession else { return }
                        dockSnapshot = (recordStore, recordStore.record(score))
                    }, close: { closeGame(gameSession) })
                case .molt:
                    MoltSessionView { closeGame(gameSession) }
                }
            } else {
                home
            }
        }
        .umcTabTools(AppLocalization.string("홈 도구")) { dismiss in
            if let onOpen {
                if schedule != nil {
                    Button(AppLocalization.string("일정 보기"), systemImage: "calendar") {
                        dismiss()
                        onOpen(.activity)
                    }
                }
                if case .loaded(.some) = model.notice {
                    Button(AppLocalization.string("공지 보기"), systemImage: "megaphone") {
                        dismiss()
                        onOpen(.notice)
                    }
                }
                if case .loaded(.some) = model.project {
                    Button(AppLocalization.string("프로젝트 보기"), systemImage: "folder") {
                        dismiss()
                        onOpen(.project)
                    }
                }
            }
            Button(AppLocalization.string("새로고침"), systemImage: "arrow.clockwise") {
                dismiss()
                refresh()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(paper.background)
        .tint(UMCColor.Semantic.textBrandDefault)
        .task(id: reload) { await model.load() }
        .task(id: scheduleLoad) { await dashboard.loadSchedules(for: scheduleLoad.month) }
        .task(id: notificationReload) { await dashboard.loadNotifications() }
        .onChange(of: recordStore, initial: true) { _, store in
            if gameSession?.owner != store { gameSession = nil }
            if returningGame?.owner != store { returningGame = nil }
            dockSnapshot = (store, store.load())
        }
    }

    private var home: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: UMCSpacing.value24) {
                    homeHeader
                    DeskCardLayout {
                        HomeCalendarPanel(model: dashboard, paper: paper) { scheduleReload = UUID() }
                        HomeNotificationOverview(model: dashboard, paper: paper) {
                            notificationReload = UUID()
                        }
                    }
                    HomeWorkSummary(model: model, paper: paper, onOpen: onOpen)
                    arcade
                    dockScoreSection
                }
                .frame(maxWidth: 1120)
                .padding(UMCSpacing.value24)
                .frame(maxWidth: .infinity)
                .transformEnvironment(\.umcFontDesign) { design in
                    if design == nil { design = .default }
                }
            }
            .task(id: returningGame?.id) {
                guard let session = returningGame, session.owner == recordStore else { return }
                proxy.scrollTo(session.game, anchor: .center)
                focusedGame = session.game
                returningGame = nil
            }
        }
    }

    private var homeHeader: some View {
        HStack {
            Text(model.profile.map { "안녕, " + $0.nickname + "." } ?? "나만의 공간")
                .umcTypography(.largeTitle2Bold)
                .foregroundStyle(paper.ink)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            Button {
                refresh()
            } label: {
                Image(systemName: "arrow.clockwise")
                    .font(.system(size: 19, weight: .medium))
                    .frame(width: 32, height: 32).contentShape(.rect)
            }
            .buttonStyle(.borderless)
            .accessibilityLabel("새로고침")
            .accessibilityIdentifier("home.refresh")
            .help("새로고침")
        }
    }

    private func refresh() {
        reload = UUID()
        scheduleReload = UUID()
        notificationReload = UUID()
    }

    private var schedule: HomeSchedule? {
        if case .loaded(let item) = model.schedule { return item }
        return nil
    }

    private var arcade: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            Text("홈 아케이드")
                .umcTypography(.largeTitle3Bold)
                .foregroundStyle(paper.ink)
                .accessibilityAddTraits(.isHeader)
            LazyVGrid(
                columns: [GridItem(.adaptive(minimum: Constants.arcadeColumnMinimum),
                                   spacing: UMCSpacing.value16)],
                spacing: UMCSpacing.value16
            ) {
                arcadeCard(.dock)
                arcadeCard(.molt)
            }
        }
    }

    private func arcadeCard(_ game: ArcadeGame) -> some View {
        ArcadeGameCard(paper: paper, game: game, focus: $focusedGame) {
            gameSession = GameSession(game: game, owner: recordStore)
        }
        .id(game)
    }

    private var dockScoreSection: some View {
        let records = if let dockSnapshot, dockSnapshot.owner == recordStore {
            dockSnapshot.records
        } else {
            DockRecords()
        }
        return DockScoreSummary(
            paper: paper, records: records, savesScores: recordStore.memberID?.isEmpty == false
        )
        .padding(UMCSpacing.value20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background { panelSurface }
    }

    private func closeGame(_ session: GameSession) {
        guard gameSession == session, session.owner == recordStore else { return }
        gameSession = nil
        returningGame = session
    }

    private var panelSurface: some View {
        RoundedRectangle(cornerRadius: 14)
            .fill(paper.panel)
            .overlay {
                RoundedRectangle(cornerRadius: 14)
                    .strokeBorder(.primary.opacity(contrast == .increased ? 0.55 : 0.13))
            }
            .shadow(color: .black.opacity(0.07), radius: 3, y: 2)
    }
}

private struct ArcadeGameCard: View {
    let paper: DeskPaper
    let game: ArcadeGame
    let focus: FocusState<ArcadeGame?>.Binding
    let play: () -> Void
    @State private var hovered = false
    @Environment(\.colorSchemeContrast) private var contrast

    private static let moltCover: NSImage? = Bundle.module
        .url(forResource: "molt-cover", withExtension: "webp")
        .flatMap(NSImage.init(contentsOf:))

    private var focused: Bool { focus.wrappedValue == game }
    private var actionFill: Color { game == .dock ? paper.dockAction : paper.moltAction }
    private var actionText: Color { game == .dock ? paper.dockActionText : paper.moltActionText }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Constants.cardRadius)
        Button(action: play) {
            VStack(alignment: .leading, spacing: 0) {
                artwork
                VStack(alignment: .leading, spacing: UMCSpacing.value12) {
                    VStack(alignment: .leading, spacing: UMCSpacing.value4) {
                        Text(game.title)
                            .umcTypography(.title1Bold)
                            .foregroundStyle(paper.ink)
                        Text(game.goal)
                            .umcTypography(.headlineRegular)
                            .foregroundStyle(paper.muted)
                    }
                    .lineLimit(nil)
                    Label(game.action, systemImage: game.actionIcon)
                        .umcTypography(.headlineBold)
                        .padding(.horizontal, UMCSpacing.value16)
                        .frame(minHeight: Constants.actionHeight)
                        .foregroundStyle(actionText)
                        .background(actionFill, in: .rect(cornerRadius: 8))
                }
                .padding(UMCSpacing.value20)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(paper.panel, in: shape)
            .clipShape(shape)
            .overlay {
                shape.strokeBorder(paper.ink.opacity(outlineOpacity), lineWidth: focused ? 3 : 1)
            }
            .contentShape(shape)
        }
        .buttonStyle(ArcadeCardButtonStyle())
        .focused(focus, equals: game)
        .onHover { hovered = $0 }
        .onKeyPress(.return) {
            play()
            return .handled
        }
        .accessibilityLabel(game.voiceOverLabel)
        .accessibilityHint(game.goal)
    }

    private var outlineOpacity: Double {
        if focused { return 1 }
        if hovered || contrast == .increased { return 0.72 }
        return 0.18
    }

    private var artwork: some View {
        paper.mint
            .aspectRatio(Constants.artworkAspect, contentMode: .fit)
            .overlay {
                switch game {
                case .dock:
                    Image("dock-thumbnail", bundle: .module).resizable().scaledToFill()
                case .molt:
                    if let image = Self.moltCover {
                        Image(nsImage: image).resizable().scaledToFill()
                    }
                }
            }
            .clipped()
            .accessibilityHidden(true)
    }
}

private struct ArcadeCardButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.82 : 1)
    }
}

private struct DockScoreSummary: View {
    let paper: DeskPaper
    let records: DockRecords
    let savesScores: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            Text("나의 첫 부두 기록")
                .umcTypography(.title3Bold)
                .foregroundStyle(paper.ink)
                .accessibilityAddTraits(.isHeader)
            if !savesScores {
                Text("로그인하면 완료한 판의 점수가 저장돼요.")
                    .umcTypography(.calloutRegular)
            } else if !records.hasScores {
                Text("한 판을 끝내면 최고·누적 점수와 최근 기록이 쌓여요.")
                    .umcTypography(.calloutRegular)
            } else {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .top, spacing: UMCSpacing.value24) { scores }
                    VStack(alignment: .leading, spacing: UMCSpacing.value12) { scores }
                }
            }
        }
        .foregroundStyle(paper.muted)
    }

    @ViewBuilder
    private var scores: some View {
        score("최고 점수", value: Text("\(records.best, format: .number)점"))
        score("누적 점수", value: Text("\(records.total, format: .number)점"))
        let recent = records.recent.prefix(3)
        score("최근 기록", value: recent.isEmpty
            ? Text("아직 없어요")
            : Text(recent.map { "\($0.formatted())점" }.joined(separator: ", ")))
    }

    private func score(_ label: LocalizedStringKey, value: Text) -> some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value4) {
            Text(label).umcTypography(.calloutRegular)
            value.umcTypography(.title3Bold).monospacedDigit().foregroundStyle(paper.ink)
        }
        .accessibilityElement(children: .combine)
    }
}
