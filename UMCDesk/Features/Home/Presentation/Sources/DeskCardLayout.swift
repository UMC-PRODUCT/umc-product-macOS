//  DeskCardLayout.swift
//  HomePresentation
//
//  Created by euijjang97 on 11/25/26.
//

import CoreDesignSystem
import SwiftUI

/// The calendar and archive share a row once both panels can fit their controls.
struct DeskCardLayout: Layout {
    enum Arrangement {
        case columns, stack

        init(width: CGFloat) {
            self = width >= 760 ? .columns : .stack
        }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 760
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
        let spacing = UMCSpacing.value20
        func height(_ view: LayoutSubview, width: CGFloat) -> CGFloat {
            view.sizeThatFits(ProposedViewSize(width: width, height: nil)).height
        }

        if Arrangement(width: width) == .columns, subviews.count == 2 {
            let calendarWidth = (width - spacing) * 0.57
            let archiveWidth = width - spacing - calendarWidth
            let height = max(height(subviews[0], width: calendarWidth),
                             height(subviews[1], width: archiveWidth))
            return [CGRect(x: 0, y: 0, width: calendarWidth, height: height),
                    CGRect(x: calendarWidth + spacing, y: 0, width: archiveWidth, height: height)]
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
