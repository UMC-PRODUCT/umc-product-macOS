//  HomeNotificationArchive.swift
//  HomePresentation
//
//  Created by euijjang97 on 12/2/26.
//

import CoreDesignSystem
import HomeDomain
import SwiftUI
import UMCFoundation

struct HomeNotificationOverview: View {
    private struct ArchiveSelection: Identifiable {
        let id = UUID()
        var notificationID: String?
    }

    let model: HomeDashboardModel
    let paper: DeskPaper
    let retry: () -> Void

    @State private var archive: ArchiveSelection?

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            DeskPanelHeader(title: "알림 보관함", paper: paper) { archiveButton }
            switch model.notifications {
            case .loaded(let items) where !items.isEmpty:
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(items.prefix(3)) { item in
                        Divider().accessibilityHidden(true)
                        Button {
                            archive = ArchiveSelection(notificationID: item.id)
                        } label: {
                            HStack(spacing: UMCSpacing.value12) {
                                NotificationHeading(
                                    item: item, paper: paper,
                                    preview: Self.bodyPreview(title: item.title, body: item.body)
                                )
                                Spacer(minLength: 0)
                                Image(systemName: "chevron.forward")
                                    .font(.system(size: 10, weight: .semibold))
                                    .foregroundStyle(paper.muted)
                                    .accessibilityHidden(true)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.vertical, UMCSpacing.value8)
                            .padding(.horizontal, UMCSpacing.value4)
                            .frame(minHeight: 52)
                            .contentShape(.rect)
                        }
                        .buttonStyle(DeskButtonStyle(paper: paper, surface: .row))
                        .accessibilityIdentifier("home.notifications.preview.\(item.id)")
                    }
                }
            default:
                NotificationStatus(state: model.notifications, paper: paper, retry: retry)
                    .padding(.top, UMCSpacing.value8)
            }
        }
        .padding(UMCSpacing.value20)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background { DeskPanelSurface(paper: paper) }
        .sheet(item: $archive) { selection in
            HomeNotificationArchive(
                model: model, initialNotificationID: selection.notificationID, retry: retry
            )
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("home.notifications")
    }

    static func bodyPreview(title: String, body: String) -> String? {
        func normalized(_ text: some StringProtocol) -> String {
            text.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        }
        let title = normalized(title)
        guard normalized(body) != title else { return nil }
        return body.split(whereSeparator: \.isNewline).lazy
            .map { normalized($0) }
            .first { !$0.isEmpty && $0 != title }
    }

    private var archiveButton: some View {
        Button("전체 보기") { archive = ArchiveSelection() }
            .buttonStyle(DeskButtonStyle(paper: paper, surface: .action, hasControlBackdrop: true))
            .modifier(DeskControlBackdrop(paper: paper))
            .accessibilityIdentifier("home.notifications.open")
            .accessibilityHint("알림 보관함 열기")
    }
}

private struct HomeNotificationArchive: View {
    let model: HomeDashboardModel
    let initialNotificationID: String?
    let retry: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var requestedPage: UUID?
    @State private var expanded: Set<String>
    private var paper: DeskPaper { DeskPaper(dark: scheme == .dark) }

    init(model: HomeDashboardModel, initialNotificationID: String?, retry: @escaping () -> Void) {
        self.model = model
        self.initialNotificationID = initialNotificationID
        self.retry = retry
        _expanded = State(initialValue: Set([initialNotificationID].compactMap { $0 }))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("알림 보관함")
                    .umcTypography(.title1Bold)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: UMCSpacing.value16)
                Button("닫기", role: .cancel) { dismiss() }
                    .buttonStyle(DeskButtonStyle(paper: paper, surface: .action))
                    .keyboardShortcut(.cancelAction)
                    .accessibilityIdentifier("home.notifications.close")
            }
            .padding(UMCSpacing.value20)
            Divider().accessibilityHidden(true)
            ScrollViewReader { proxy in
                ScrollView {
                    content
                        .padding(.horizontal, UMCSpacing.value20)
                        .padding(.vertical, UMCSpacing.value16)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .task {
                    if let initialNotificationID { proxy.scrollTo(initialNotificationID) }
                }
            }
        }
        .foregroundStyle(paper.ink)
        .background(paper.panel)
        .frame(minWidth: 360, idealWidth: 540, minHeight: 340, idealHeight: 460)
        .task(id: requestedPage) {
            if requestedPage != nil { await model.loadMoreNotifications() }
        }
    }

    @ViewBuilder private var content: some View {
        switch model.notifications {
        case .loaded(let items) where !items.isEmpty || model.nextCursor != nil:
            LazyVStack(alignment: .leading, spacing: 0) {
                ForEach(items) { item in
                    DisclosureGroup(isExpanded: Binding(
                        get: { expanded.contains(item.id) },
                        set: { setExpanded($0, for: item.id) }
                    )) {
                        Text(item.body)
                            .umcTypography(.headlineRegular)
                            .textSelection(.enabled)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, UMCSpacing.value8)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } label: {
                        NotificationHeading(item: item, paper: paper)
                            .padding(.vertical, UMCSpacing.value4)
                    }
                    .id(item.id)
                    .accessibilityIdentifier("home.notifications.item.\(item.id)")
                    .padding(.vertical, UMCSpacing.value8)
                    Divider().accessibilityHidden(true)
                }
                pagination
            }
        default:
            NotificationStatus(state: model.notifications, paper: paper, retry: retry)
        }
    }

    private func setExpanded(_ isExpanded: Bool, for id: String) {
        var transaction = Transaction(animation: reduceMotion ? nil : DeskInteraction.disclosure)
        transaction.disablesAnimations = reduceMotion
        withTransaction(transaction) {
            if isExpanded { expanded.insert(id) } else { expanded.remove(id) }
        }
    }

    @ViewBuilder private var pagination: some View {
        if model.isLoadingMore {
            ProgressView("이전 알림을 불러오는 중")
                .controlSize(.small)
                .padding(.top, UMCSpacing.value16)
        } else if model.nextCursor != nil {
            VStack(alignment: .leading, spacing: UMCSpacing.value8) {
                if model.pageFailed {
                    Text("이전 알림을 불러오지 못했어요.")
                        .umcTypography(.headlineRegular)
                        .foregroundStyle(paper.muted)
                }
                Button(model.pageFailed ? "다시 시도" : "더 보기") { requestedPage = UUID() }
                    .buttonStyle(DeskButtonStyle(paper: paper, surface: .action))
                    .accessibilityIdentifier("home.notifications.more")
            }
            .padding(.top, UMCSpacing.value16)
        }
    }
}

private struct NotificationHeading: View {
    let item: HomeNotification
    let paper: DeskPaper
    var preview: String? = nil
    @Environment(\.locale) private var locale

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value4) {
            Text(item.title)
                .umcTypography(.headlineBold)
                .foregroundStyle(paper.ink)
                .fixedSize(horizontal: false, vertical: true)
            if let preview {
                Text(preview)
                    .umcTypography(.headlineRegular)
                    .foregroundStyle(paper.muted)
                    .lineLimit(1)
            }
            Text(item.createdAt, format: .dateTime.month().day().hour().minute().locale(locale))
                .umcTypography(.calloutRegular)
                .foregroundStyle(paper.muted)
                .monospacedDigit()
        }
        .accessibilityElement(children: .combine)
    }
}

private struct NotificationStatus: View {
    let state: Loadable<[HomeNotification]>
    let paper: DeskPaper
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value8) {
            switch state {
            case .idle, .loading:
                ProgressView("알림을 불러오는 중")
                    .controlSize(.small)
            case .loaded:
                Text("아직 도착한 알림이 없어요.")
            case .failed(let error):
                if error as? HomeNotificationError == .unsupported {
                    Text("현재 서버에서 알림 보관함을 지원하지 않아요.")
                } else {
                    Text("알림을 불러오지 못했어요.")
                    Button("다시 시도", action: retry)
                        .buttonStyle(DeskButtonStyle(paper: paper, surface: .action))
                        .accessibilityIdentifier("home.notifications.retry")
                }
            }
        }
        .umcTypography(.headlineRegular)
        .foregroundStyle(paper.muted)
    }
}
