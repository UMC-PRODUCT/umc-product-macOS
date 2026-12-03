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
    var schedule: Loadable<HomeSchedule?> = .idle
    var notice: Loadable<String?> = .idle
    var project: Loadable<String?> = .idle
    let repository: any HomeRepository

    init(_ repository: any HomeRepository) { self.repository = repository }

    func load() async {
        schedule = refreshing(schedule)
        notice = refreshing(notice)
        project = refreshing(project)
        async let schedules: Void = read(repository.schedule) { self.schedule = $0 }
        async let notices: Void = read(repository.notice) { self.notice = $0 }
        async let projects: Void = read(repository.project) { self.project = $0 }
        _ = await (schedules, notices, projects)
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
    static let arcadeColumnMinimum: CGFloat = 400
    static let artworkWidth: CGFloat = 92
    static let artworkAspect: CGFloat = 16.0 / 9.0
    static let actionHeight: CGFloat = 30
    static let hoverDuration: TimeInterval = 0.16
    static let pressDuration: TimeInterval = 0.12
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
    @FocusState private var briefingFocus: HomeBriefingFocus?
    @AccessibilityFocusState private var briefingAccessibilityFocus: HomeBriefingFocus?
    @State private var briefingReturn: HomeBriefingFocus?
    @State private var briefingSelection: (id: String, origin: HomeBriefingFocus)?
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.umcBodyTextScale) private var bodyScale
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
            let hasSchedule = schedule != nil
            let hasNotice = if case .loaded(.some) = model.notice { true } else { false }
            let hasProject = if case .loaded(.some) = model.project { true } else { false }
            if let onOpen, hasSchedule || hasNotice || hasProject {
                UMCToolGroupHeading(AppLocalization.string("바로 가기"))
                if hasSchedule {
                    Button(AppLocalization.string("일정 보기"), systemImage: "calendar") {
                        dismiss()
                        onOpen(.activity)
                    }
                }
                if hasNotice {
                    Button(AppLocalization.string("공지 보기"), systemImage: "megaphone") {
                        dismiss()
                        onOpen(.notice)
                    }
                }
                if hasProject {
                    Button(AppLocalization.string("프로젝트 보기"), systemImage: "folder") {
                        dismiss()
                        onOpen(.project)
                    }
                }
                Divider()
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
                    briefing(in: proxy)
                    DeskCardLayout(
                        prefersStack: typeSize.isAccessibilitySize || bodyScale >= 1.2
                    ) {
                        HomeCalendarPanel(
                            model: dashboard, paper: paper, selectedID: briefingSelection?.id,
                            focus: $briefingFocus, accessibilityFocus: $briefingAccessibilityFocus,
                            select: { id in
                                openBriefing(id, from: .agenda(id))
                                proxy.scrollTo("home.briefing", anchor: .top)
                            },
                            retry: { scheduleReload = UUID() }
                        )
                        HomeNotificationOverview(model: dashboard, paper: paper) {
                            notificationReload = UUID()
                        }
                        Rectangle().fill(paper.muted.opacity(contrast == .increased ? 0.65 : 0.18))
                            .accessibilityHidden(true)
                    }
                    Divider().accessibilityHidden(true)
                    arcade
                    dockScoreSection
                    HomeWorkSummary(model: model, paper: paper, onOpen: onOpen)
                }
                .frame(maxWidth: 1120)
                .padding(UMCSpacing.value24)
                .frame(maxWidth: .infinity)
                .transformEnvironment(\.umcFontDesign) { design in
                    if design == nil { design = .default }
                }
            }
            .onChange(of: dashboard.selectedDate) {
                briefingSelection = nil
                briefingReturn = nil
            }
            .onChange(of: briefingSelection?.id) { _, id in
                if id != nil {
                    briefingFocus = .action
                    briefingAccessibilityFocus = .schedule
                } else if let origin = briefingReturn {
                    briefingFocus = origin
                    briefingAccessibilityFocus = origin
                    briefingReturn = nil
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

    private func briefing(in proxy: ScrollViewProxy) -> some View {
        TimelineView(.everyMinute) { context in
            if let briefing = HomeBriefing(
                date: dashboard.selectedDate, now: context.date, calendar: dashboard.calendar,
                schedules: dashboard.agenda
            ) {
                HomeScheduleBriefing(
                    model: dashboard, briefing: briefing, paper: paper,
                    selectedID: briefingSelection?.id, focus: $briefingFocus,
                    accessibilityFocus: $briefingAccessibilityFocus, select: openBriefing,
                    close: { closeBriefing(in: proxy) }, refresh: refresh,
                    retry: { scheduleReload = UUID() }
                )
                .id("home.briefing")
                .onExitCommand {
                    if briefingSelection != nil { closeBriefing(in: proxy) }
                }
                .onChange(of: dashboard.calendar.startOfDay(for: context.date), initial: true) {
                    dashboard.advanceToday(to: context.date)
                }
                .onChange(of: briefing.schedules.map(\.id)) { _, ids in
                    if let selection = briefingSelection, !ids.contains(selection.id) {
                        briefingSelection = nil
                    }
                }
            }
        }
    }

    private func openBriefing(_ id: String, from origin: HomeBriefingFocus) {
        briefingSelection = (id, origin)
    }

    private func closeBriefing(in proxy: ScrollViewProxy) {
        guard let selection = briefingSelection else { return }
        briefingReturn = selection.origin
        briefingSelection = nil
        if case .agenda = selection.origin {
            proxy.scrollTo(selection.origin, anchor: .center)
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
            Label("홈 아케이드", systemImage: "gamecontroller")
                .umcTypography(.title2Bold)
                .foregroundStyle(paper.ink)
                .accessibilityAddTraits(.isHeader)
            ArcadeCardLayout {
                arcadeCard(.dock)
                arcadeCard(.molt)
            }
        }
    }

    private func arcadeCard(_ game: ArcadeGame) -> some View {
        ArcadeGameCard(paper: paper, game: game, best: dockRecords.best, focus: $focusedGame) {
            gameSession = GameSession(game: game, owner: recordStore)
        }
        .id(game)
    }

    private var dockRecords: DockRecords {
        if let dockSnapshot, dockSnapshot.owner == recordStore { return dockSnapshot.records }
        return DockRecords()
    }

    private var dockScoreSection: some View {
        DockScoreSummary(
            paper: paper,
            records: dockRecords,
            savesScores: recordStore.memberID?.isEmpty == false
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

private struct ArcadeCardLayout: Layout {
    private let gap = UMCSpacing.value16

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? (2 * Constants.arcadeColumnMinimum + gap)
        let columns = widths(available: width, count: subviews.count)
        let height = cardHeight(at: columns.width, subviews: subviews)
        let rows = columns.sideBySide ? 1 : subviews.count
        return CGSize(width: width, height: CGFloat(rows) * height + CGFloat(max(0, rows - 1)) * gap)
    }

    func placeSubviews(
        in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
    ) {
        let columns = widths(available: bounds.width, count: subviews.count)
        let height = cardHeight(at: columns.width, subviews: subviews)
        for (index, subview) in subviews.enumerated() {
            let offset = CGFloat(index)
            let point = CGPoint(
                x: bounds.minX + (columns.sideBySide ? offset * (columns.width + gap) : 0),
                y: bounds.minY + (columns.sideBySide ? 0 : offset * (height + gap))
            )
            subview.place(at: point, anchor: .topLeading,
                          proposal: ProposedViewSize(width: columns.width, height: height))
        }
    }

    private func widths(available width: CGFloat, count: Int) -> (sideBySide: Bool, width: CGFloat) {
        let sideBySide = count == 2 && width >= 2 * Constants.arcadeColumnMinimum + gap
        return (sideBySide, sideBySide ? (width - gap) / 2 : width)
    }

    private func cardHeight(at width: CGFloat, subviews: Subviews) -> CGFloat {
        subviews.map { $0.sizeThatFits(.init(width: width, height: nil)).height }.max() ?? 0
    }
}

private struct ArcadeGameCard: View {
    let paper: DeskPaper
    let game: ArcadeGame
    let best: Int
    let focus: FocusState<ArcadeGame?>.Binding
    let play: () -> Void
    @State private var hovered = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorSchemeContrast) private var contrast

    private static let moltCover: NSImage? = Bundle.module
        .url(forResource: "molt-cover", withExtension: "webp")
        .flatMap(NSImage.init(contentsOf:))

    private var focused: Bool { focus.wrappedValue == game }
    private var actionFill: Color { game == .dock ? paper.dockAction : paper.moltAction }
    private var actionText: Color { game == .dock ? paper.dockActionText : paper.moltActionText }
    private var hoverAnimation: Animation? {
        reduceMotion ? nil : .easeOut(duration: Constants.hoverDuration)
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: UMCRadius.value16)
        Button(action: play) {
            HStack(spacing: UMCSpacing.value12) {
                artwork
                VStack(alignment: .leading, spacing: UMCSpacing.value4) {
                    Text(game.title)
                        .umcTypography(.title3Bold)
                        .foregroundStyle(paper.ink)
                    (game == .dock && best > 0
                        ? briefingText("내 최고 점수 \(best.formatted())점") : Text(game.goal))
                        .umcTypography(.calloutRegular)
                        .foregroundStyle(paper.muted)
                }
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: game.actionIcon)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(actionText)
                    .frame(width: Constants.actionHeight, height: Constants.actionHeight)
                    .background(actionFill, in: .circle)
                    .accessibilityHidden(true)
            }
            .padding(UMCSpacing.value8)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .background {
                shape.fill(paper.panel.opacity(hovered ? 1 : 0))
                    .overlay {
                        shape.fill(paper.mint.opacity(hovered ? 0.45 : 0))
                            .animation(hoverAnimation, value: hovered)
                    }
            }
            .overlay {
                shape.strokeBorder(paper.ink.opacity(outlineOpacity), lineWidth: focused ? 3 : 1)
                    .animation(hoverAnimation, value: hovered)
            }
            .contentShape(shape)
        }
        .buttonStyle(ArcadeCardButtonStyle(reduceMotion: reduceMotion))
        .focused(focus, equals: game)
        .onHover { hovered = $0 }
        .onKeyPress(.return) {
            play()
            return .handled
        }
        .accessibilityLabel(game.voiceOverLabel)
        .accessibilityHint(game.goal)
        .help(Text(game.action))
    }

    private var outlineOpacity: Double {
        if focused { return 1 }
        if hovered || contrast == .increased { return 0.72 }
        return 0
    }

    private var artwork: some View {
        paper.mint
            .frame(width: Constants.artworkWidth,
                   height: Constants.artworkWidth / Constants.artworkAspect)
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
            .clipShape(.rect(cornerRadius: UMCRadius.value8))
            .accessibilityHidden(true)
    }
}

private struct ArcadeCardButtonStyle: ButtonStyle {
    let reduceMotion: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.89 : 1)
            .animation(reduceMotion ? nil : .easeOut(duration: Constants.pressDuration),
                       value: configuration.isPressed)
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
