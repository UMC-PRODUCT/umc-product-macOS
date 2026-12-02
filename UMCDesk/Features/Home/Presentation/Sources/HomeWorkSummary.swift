//  HomeWorkSummary.swift
//  HomePresentation
//
//  Created by euijjang97 on 12/2/26.
//

import CoreDesignSystem
import HomeDomain
import SwiftUI
import UMCFoundation

struct HomeWorkSummary: View {
    let model: HomeViewModel
    let paper: DeskPaper
    let onOpen: ((HomeDestination) -> Void)?

    var body: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value12) {
            Text("업무 바로가기")
                .umcTypography(.title2Bold)
                .foregroundStyle(paper.ink)
                .accessibilityAddTraits(.isHeader)
            DeskCardLayout(columns: .shortcuts) {
                shortcuts
            }
        }
    }

    @ViewBuilder private var shortcuts: some View {
        shortcut("일정", icon: "calendar", destination: .activity,
                 content: scheduleSummary)
        shortcut("공지", icon: "megaphone", destination: .notice,
                 content: summary(model.notice, empty: "새 공지가 없어요."))
        shortcut("프로젝트", icon: "folder", destination: .project,
                 content: summary(model.project, empty: "참여 중인 프로젝트가 없어요."))
    }

    private var scheduleSummary: Text {
        switch model.schedule {
        case .loaded(let item?):
            Text("\(item.startsAt, format: .dateTime.hour().minute()) \(item.name)")
        case .loaded(nil): Text("오늘 남은 일정이 없어요.")
        case .failed: Text("일정을 불러오지 못했어요.")
        case .idle, .loading: Text("불러오는 중")
        }
    }

    private func summary(_ state: Loadable<String?>, empty: LocalizedStringKey) -> Text {
        switch state {
        case .loaded(let value?): Text(value)
        case .loaded(nil): Text(empty)
        case .failed: Text("불러오지 못했어요.")
        case .idle, .loading: Text("불러오는 중")
        }
    }

    @ViewBuilder
    private func shortcut(
        _ title: LocalizedStringKey, icon: String, destination: HomeDestination, content: Text
    ) -> some View {
        if let onOpen {
            Button { onOpen(destination) } label: {
                shortcutLabel(title, icon: icon, content: content, actionable: true)
            }
            .buttonStyle(DeskButtonStyle(paper: paper, surface: .card))
            .accessibilityHint("해당 탭으로 이동")
        } else {
            shortcutLabel(title, icon: icon, content: content, actionable: false)
        }
    }

    private func shortcutLabel(
        _ title: LocalizedStringKey, icon: String, content: Text, actionable: Bool
    ) -> some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value4) {
            HStack(spacing: UMCSpacing.value8) {
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .medium))
                    .frame(width: 16)
                    .accessibilityHidden(true)
                Text(title).umcTypography(.headlineBold)
                if actionable {
                    Spacer(minLength: UMCSpacing.value8)
                    Image(systemName: "chevron.forward")
                        .font(.system(size: 10, weight: .semibold))
                        .accessibilityHidden(true)
                }
            }
            .foregroundStyle(paper.ink)
            content
                .umcTypography(.headlineRegular)
                .foregroundStyle(paper.muted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(UMCSpacing.value12)
        .frame(maxWidth: .infinity, minHeight: 70, maxHeight: .infinity,
               alignment: .topLeading)
        .background { DeskPanelSurface(paper: paper) }
        .contentShape(.rect(cornerRadius: UMCRadius.value16))
        .accessibilityElement(children: .combine)
    }
}
