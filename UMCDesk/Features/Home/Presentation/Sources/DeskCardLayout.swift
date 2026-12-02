//  DeskCardLayout.swift
//  HomePresentation
//
//  Created by euijjang97 on 11/25/26.
//

import CoreDesignSystem
import SwiftUI

/// Home cards share their outer edges and stack when their contents need more room.
struct DeskCardLayout: Layout {
    enum Columns {
        case dashboard, shortcuts

        var minimumWidth: CGFloat { self == .dashboard ? 760 : 528 }
        var spacing: CGFloat { self == .dashboard ? UMCSpacing.value20 : UMCSpacing.value12 }
        var fractions: [CGFloat] { self == .dashboard ? [0.57, 0.43] : [1.0 / 3, 1.0 / 3, 1.0 / 3] }
    }

    var columns: Columns = .dashboard

    enum Arrangement {
        case columns, stack

        init(width: CGFloat, columns: Columns = .dashboard) {
            self = width >= columns.minimumWidth ? .columns : .stack
        }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? columns.minimumWidth
        let frames = frames(width: width, subviews: subviews)
        return CGSize(width: width, height: frames.map(\.maxY).max() ?? 0)
    }

    func placeSubviews(
        in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
    ) {
        for (view, frame) in zip(subviews, frames(width: bounds.width, subviews: subviews)) {
            view.place(at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
                       anchor: .topLeading, proposal: ProposedViewSize(frame.size))
        }
    }

    private func frames(width: CGFloat, subviews: Subviews) -> [CGRect] {
        let spacing = columns.spacing
        func height(_ view: LayoutSubview, width: CGFloat) -> CGFloat {
            view.sizeThatFits(ProposedViewSize(width: width, height: nil)).height
        }

        let fractions = columns.fractions
        if Arrangement(width: width, columns: columns) == .columns,
           subviews.count == fractions.count {
            let contentWidth = width - CGFloat(subviews.count - 1) * spacing
            let widths = fractions.map { contentWidth * $0 }
            let rowHeight = zip(subviews, widths).map { height($0, width: $1) }.max() ?? 0
            var left: CGFloat = 0
            return widths.map { width in
                defer { left += width + spacing }
                return CGRect(x: left, y: 0, width: width, height: rowHeight)
            }
        }

        var top: CGFloat = 0
        return subviews.map { view in
            let height = height(view, width: width)
            defer { top += height + spacing }
            return CGRect(x: 0, y: top, width: width, height: height)
        }
    }
}

struct DeskPanelSurface: View {
    let paper: DeskPaper
    @Environment(\.colorSchemeContrast) private var contrast

    var body: some View {
        let border = RoundedRectangle(cornerRadius: UMCRadius.value16)
        border.fill(paper.panel)
            .overlay {
                border.strokeBorder(paper.ink.opacity(contrast == .increased ? 0.7 : 0.17))
            }
            .shadow(color: .black.opacity(0.07), radius: 3, y: 2)
    }
}

enum DeskInteraction {
    static let feedback = Animation.easeOut(duration: 0.14)
    static let disclosure = Animation.easeOut(duration: 0.18)
    static let controlHeight = 30.0
}

struct DeskPanelHeader<Actions: View>: View {
    let title: LocalizedStringKey
    let paper: DeskPaper
    @ViewBuilder let actions: Actions

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: UMCSpacing.value8) {
                heading
                Spacer(minLength: UMCSpacing.value8)
                actions
            }
            VStack(alignment: .leading, spacing: UMCSpacing.value8) {
                heading
                actions
            }
        }
    }

    private var heading: some View {
        Text(title)
            .umcTypography(.title2Bold)
            .foregroundStyle(paper.ink)
            .accessibilityAddTraits(.isHeader)
    }
}

struct DeskControlBackdrop: ViewModifier {
    let paper: DeskPaper
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast

    func body(content: Content) -> some View {
        let shape = Capsule()
        if reduceTransparency || contrast == .increased {
            content.background {
                shape.fill(paper.panel)
                    .overlay {
                        shape.strokeBorder(paper.ink.opacity(contrast == .increased ? 0.72 : 0.32))
                    }
                    .accessibilityHidden(true)
                    .allowsHitTesting(false)
            }
        } else {
            content.glassEffect(.regular, in: shape)
        }
    }
}

struct DeskButtonStyle: ButtonStyle {
    enum Surface {
        case action, icon, day, row, card

        var radius: CGFloat {
            switch self {
            case .day: UMCRadius.value8
            case .card: UMCRadius.value16
            default: UMCRadius.value8
            }
        }

        var isControl: Bool { self == .action || self == .icon }
    }

    let paper: DeskPaper
    let surface: Surface
    var hasControlBackdrop = false

    func makeBody(configuration: Configuration) -> some View {
        Feedback(configuration: configuration, paper: paper, surface: surface,
                 hasControlBackdrop: hasControlBackdrop)
    }

    private struct Feedback: View {
        let configuration: Configuration
        let paper: DeskPaper
        let surface: Surface
        let hasControlBackdrop: Bool
        @Environment(\.accessibilityReduceMotion) private var reduceMotion
        @Environment(\.isEnabled) private var enabled
        @Environment(\.isFocused) private var focused
        @State private var hovered = false

        var body: some View {
            let radius = hasControlBackdrop ? DeskInteraction.controlHeight / 2 : surface.radius
            let shape = RoundedRectangle(cornerRadius: radius)
            label
                .overlay {
                    shape.fill(paper.ink.opacity(backgroundOpacity))
                        .allowsHitTesting(false)
                        .animation(reduceMotion ? nil : DeskInteraction.feedback, value: hovered)
                        .animation(reduceMotion ? nil : DeskInteraction.feedback,
                                   value: configuration.isPressed)
                }
                .overlay {
                    if focused && surface != .day {
                        shape.strokeBorder(paper.ink, lineWidth: 2).allowsHitTesting(false)
                    }
                }
                .opacity(enabled ? 1 : 0.45)
                .contentShape(shape)
                .onHover { hovered = $0 }
        }

        @ViewBuilder private var label: some View {
            if surface.isControl {
                configuration.label
                    .umcTypography(.headlineBold)
                    .foregroundStyle(paper.ink)
                    .padding(.horizontal, surface == .icon ? 0 : UMCSpacing.value12)
                    .frame(width: surface == .icon ? DeskInteraction.controlHeight : nil)
                    .frame(minHeight: DeskInteraction.controlHeight)
            } else {
                configuration.label
            }
        }

        private var backgroundOpacity: Double {
            let rest = surface.isControl && !hasControlBackdrop ? 0.09 : 0
            guard enabled else { return rest }
            if configuration.isPressed { return rest + 0.13 }
            if hovered { return rest + 0.07 }
            return rest
        }
    }
}
