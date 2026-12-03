//  HomeTimeOrbit.swift
//  HomePresentation
//
//  Created by euijjang97 on 12/3/26.
//

import CoreDesignSystem
import HomeDomain
import SwiftUI

struct HomeTimeOrbit: View {
    let briefing: HomeBriefing
    let paper: DeskPaper
    let selected: HomeCalendarSchedule?
    let hasSchedules: Bool
    let primary: HomeCalendarSchedule?
    let focus: FocusState<HomeBriefingFocus?>.Binding
    let accessibilityFocus: AccessibilityFocusState<HomeBriefingFocus?>.Binding
    let select: (String, HomeBriefingFocus) -> Void

    @Environment(\.locale) private var locale
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.umcBodyTextScale) private var bodyScale
    @State private var hovered: String?

    var body: some View {
        let segments = segments
        let anchors = Dictionary(segments.map { ($0.id, $0) }) { first, _ in first }
        let groups = briefing.markerGroups.compactMap { ids -> OrbitMarker? in
            let members = ids.compactMap { anchors[$0] }
            guard let anchor = members.first else { return nil }
            return OrbitMarker(anchor: anchor, members: members)
        }
        VStack(spacing: UMCSpacing.value4) {
            ZStack {
                Canvas { context, size in
                    draw(context, projection: OrbitProjection(size: size), segments: segments)
                }
                .accessibilityHidden(true)
                .allowsHitTesting(false)

                clock
                    .offset(y: -7)
                    .allowsHitTesting(false)

                ForEach(segments) { segment in
                    Color.clear
                        .contentShape(OrbitArcHitArea(segment: segment))
                        .onTapGesture {
                            let origin = groups.first { group in
                                group.members.contains { $0.id == segment.id }
                            }
                            select(segment.id, .orbit(origin?.id ?? segment.id))
                        }
                        .accessibilityHidden(true)
                }

                OrbitMarkerLayout(segments: groups.map(\.anchor)) {
                    ForEach(groups) { group in
                        if group.members.count > 1 {
                            menu(group)
                        } else {
                            marker(group.anchor)
                        }
                    }
                }
            }
            .aspectRatio(2.2, contentMode: .fit)
            .frame(maxHeight: 270)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: UMCSpacing.value16) { legend }
                VStack(spacing: UMCSpacing.value4) { legend }
            }
            .foregroundStyle(paper.muted)
            .accessibilityHidden(true)
        }
    }

    private var clock: some View {
        VStack(spacing: 2) {
            centerTitle.umcTypography(.calloutRegular).foregroundStyle(paper.orbitInk)
            if let selected {
                Text(
                    Duration.seconds(max(0, selected.endsAt.timeIntervalSince(selected.startsAt))),
                    format: .units(allowed: [.hours, .minutes], width: .abbreviated).locale(locale)
                )
                .font(.system(.title2, design: .monospaced, weight: .medium))
            } else if briefing.isToday {
                Text(briefing.now, format: timeFormat)
                    .accessibilityIdentifier("home.briefing.currentTime")
                    .font(.system(.largeTitle, design: .monospaced, weight: .medium))
            } else {
                (hasSchedules ? Text(briefing.schedules.count, format: .number) : Text("–"))
                    .font(.system(.title2, design: .monospaced, weight: .medium))
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var centerTitle: Text {
        if selected != nil { return briefingText("선택한 일정의 소요 시간") }
        return briefing.isToday
            ? briefingText("현재 시각") : briefingText("선택한 날의 일정")
    }

    @ViewBuilder private var legend: some View {
        if briefing.isToday {
            let time = briefing.now.formatted(timeFormat)
            key(selected == nil ? "현재 시각" : "현재 시각 \(time)") {
                Image(systemName: "diamond.fill").font(.system(size: 7)).foregroundStyle(paper.now)
            }
        }
        if hasSchedules {
            key("일정 시작") { Circle().fill(paper.button).frame(width: 6, height: 6) }
            key("진행 구간") { Capsule().fill(paper.button).frame(width: 17, height: 3) }
        }
    }

    private func key(_ title: String.LocalizationValue, @ViewBuilder symbol: () -> some View)
        -> some View
    {
        HStack(spacing: UMCSpacing.value4) {
            symbol()
            briefingText(title).umcTypography(.calloutRegular)
        }
    }

    private func menu(_ group: OrbitMarker) -> some View {
        Menu {
            ForEach(group.members) { segment in
                Button {
                    select(segment.id, .orbit(group.id))
                } label: {
                    Text("\(segment.item.startsAt, format: timeFormat) \(segment.item.name)")
                }
                .accessibilityIdentifier("home.briefing.orbit.\(segment.id)")
            }
        } label: {
            markerLabel(id: group.id, active: group.members.contains { $0.id == primary?.id },
                        count: group.members.count)
        }
        .menuStyle(.borderlessButton)
        .menuIndicator(.hidden)
        .fixedSize()
        .focused(focus, equals: .orbit(group.id))
        .accessibilityFocused(accessibilityFocus, equals: .orbit(group.id))
        .accessibilityLabel(briefingText("가까운 일정 선택"))
        .accessibilityValue(Text(group.members.count, format: .number))
        .accessibilityIdentifier("home.briefing.orbit.group.\(group.id)")
        .help(briefingText("가까운 일정 선택"))
        .onHover { hovered = $0 ? group.id : nil }
    }

    private func marker(_ segment: OrbitSegment) -> some View {
        let start = segment.item.startsAt.formatted(timeFormat)
        let end = segment.item.endsAt.formatted(timeFormat)
        return Button {
            select(segment.id, .orbit(segment.id))
        } label: {
            markerLabel(id: segment.id, active: primary?.id == segment.id)
        }
        .buttonStyle(.plain)
        .focused(focus, equals: .orbit(segment.id))
        .accessibilityFocused(accessibilityFocus, equals: .orbit(segment.id))
        .accessibilityLabel(Text(segment.item.name))
        .accessibilityValue(Text("\(start) – \(end)"))
        .accessibilityAddTraits(selected?.id == segment.id ? .isSelected : [])
        .accessibilityIdentifier("home.briefing.orbit.\(segment.id)")
        .help(Text("\(segment.item.startsAt, format: timeFormat)  \(segment.item.name)"))
        .onHover { hovered = $0 ? segment.id : nil }
    }

    private func markerLabel(id: String, active: Bool, count: Int = 1) -> some View {
        let focused = focus.wrappedValue == .orbit(id)
        let diameter: CGFloat = count > 1 ? 18 : active ? 12 : 8
        return ZStack {
            Circle()
                .strokeBorder(focused || hovered == id ? paper.ink : .clear, lineWidth: 2)
                .frame(width: 24, height: 24)
            Circle()
                .fill(active || count > 1 ? paper.button : paper.orbitInk)
                .strokeBorder(paper.orbitLens, lineWidth: 1)
                .frame(width: diameter, height: diameter)
            if count > 1 {
                Text(count.formatted())
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(paper.buttonText)
            }
        }
        .frame(width: 28, height: 28)
        .contentShape(.circle)
    }

    private var timeFormat: Date.FormatStyle {
        var format = Date.FormatStyle.dateTime.hour().minute().locale(locale)
        format.timeZone = briefing.calendar.timeZone
        return format
    }

    private var segments: [OrbitSegment] {
        var occupiedUntil: [Double] = []
        return briefing.schedules.map { item in
            let range = briefing.range(for: item)
            let start = fraction(range.lowerBound)
            let end = fraction(range.upperBound)
            let lane = occupiedUntil.firstIndex { $0 <= start } ?? occupiedUntil.count
            let until = max(end, start + 0.035)
            if lane == occupiedUntil.count { occupiedUntil.append(until) } else {
                occupiedUntil[lane] = until
            }
            return OrbitSegment(item: item, start: start, end: end, lane: lane,
                                raised: selected?.id == item.id)
        }
    }

    private func fraction(_ time: Date) -> Double {
        time.timeIntervalSince(briefing.scale.start) / briefing.scale.duration
    }

    private func draw(
        _ context: GraphicsContext, projection: OrbitProjection, segments: [OrbitSegment]
    ) {
        let rim = projection.arc(0, 360, radius: 1.04, closed: true)
        let underside = projection.arc(0, 360, radius: 1.04, height: 8, closed: true)
        if !reduceTransparency {
            var shadow = context
            shadow.addFilter(.shadow(color: .black.opacity(paper.dark ? 0.45 : 0.16),
                                     radius: 10, x: 0, y: 5))
            shadow.fill(underside, with: .color(paper.orbitWall))
        } else {
            context.fill(underside, with: .color(paper.orbitWall))
        }
        let solid = GraphicsContext.Shading.color(paper.orbitLens)
        let gradient = GraphicsContext.Shading.linearGradient(
            Gradient(colors: [paper.orbitHighlight, paper.orbitLens, paper.orbitWall]),
            startPoint: projection.point(270, radius: 1.2),
            endPoint: projection.point(90, radius: 1.2)
        )
        context.fill(rim, with: reduceTransparency ? solid : gradient)
        context.stroke(rim, with: .color(paper.orbitInk), lineWidth: 1)
        context.stroke(projection.arc(0, 360, radius: 0.91), with: .color(paper.orbitRule))
        context.stroke(projection.arc(0, 360, radius: 0.77), with: .color(paper.orbitRule))
        context.fill(projection.arc(0, 360, radius: 0.74, closed: true), with: solid)
        drawTicks(context, projection)
        drawNow(context, projection)
        for segment in segments where segment.id != primary?.id {
            drawSegment(segment, context, projection, emphasized: false)
        }
        if let active = segments.first(where: { $0.id == primary?.id }) {
            drawSegment(active, context, projection, emphasized: true)
        }
    }

    private func drawSegment(
        _ segment: OrbitSegment, _ context: GraphicsContext, _ orbit: OrbitProjection,
        emphasized: Bool
    ) {
        let color = emphasized ? paper.button : paper.secondaryOrbit
        let start = segment.startAngle
        let end = segment.endAngle
        let radius = segment.radius
        if end > start {
            if segment.raised {
                context.stroke(
                    orbit.arc(start, end, radius: radius), with: .color(paper.orbitWall),
                    style: StrokeStyle(lineWidth: 15, lineCap: .round)
                )
                for angle in [start, end] {
                    line(context, orbit.point(angle, radius: radius),
                         orbit.point(angle, radius: radius, height: segment.height),
                         color: paper.orbitInk)
                }
            }
            context.stroke(segment.path(in: orbit), with: .color(color),
                           style: StrokeStyle(lineWidth: emphasized ? 9 : 5, lineCap: .round))
            let cap = orbit.point(end, radius: radius, height: segment.height)
            if segment.item.endsAt > briefing.day.end {
                let ring = CGRect(x: cap.x - 4, y: cap.y - 4, width: 8, height: 8)
                context.fill(Path(ellipseIn: ring), with: .color(paper.orbitLens))
                context.stroke(Path(ellipseIn: ring), with: .color(color), lineWidth: 1.3)
            } else {
                line(context, CGPoint(x: cap.x, y: cap.y - 5), CGPoint(x: cap.x, y: cap.y + 5),
                     color: paper.orbitHighlight)
            }
        }
        guard !typeSize.isAccessibilitySize, bodyScale < 1.2 else { return }
        if emphasized || (briefing.schedules.count <= 4 && orbit.size.width >= 370) {
            let date = segment.item.startsAt
            let label = date < briefing.day.start
                ? briefingText("전날부터 이어짐") : Text(date, format: timeFormat)
            callout(label, for: start, segment: segment, context, orbit,
                    style: color, bold: emphasized)
        }
        if segment.raised && end > start && orbit.size.width >= 370 {
            let date = segment.item.endsAt
            let time = date.formatted(timeFormat)
            let label = date > briefing.day.end
                ? briefingText("다음 날까지 이어짐") : briefingText("\(time) 종료")
            callout(label, for: end, segment: segment, context, orbit,
                    style: color, bold: true, marksEnd: true)
        }
    }

    private func callout(
        _ text: Text, for angle: Double, segment: OrbitSegment, _ context: GraphicsContext,
        _ orbit: OrbitProjection, style: Color, bold: Bool, marksEnd: Bool = false
    ) {
        let point = orbit.point(angle, radius: segment.radius, height: segment.height)
        let direction: CGFloat = point.x >= orbit.center.x ? 1 : -1
        let vertical: CGFloat = marksEnd || point.y > orbit.center.y ? 1 : -1
        let text = context.resolve(text.font(.system(size: 11, weight: bold ? .semibold : .regular,
                                                      design: .monospaced)).foregroundStyle(style))
        let labelWidth = text.measure(in: orbit.size).width
        let margin = labelWidth / 2 + 3
        let x = min(orbit.size.width - margin, max(margin, point.x + direction * 52))
        let y = min(orbit.size.height - 9, max(9, point.y + vertical * 23))
        let elbow = CGPoint(x: point.x + (x - point.x) * 0.52, y: y + 5)
        let underline = CGPoint(x: x + direction * labelWidth / 2, y: y + 5)
        line(context, point, elbow, color: style)
        line(context, elbow, underline, color: style)
        context.draw(text, at: CGPoint(x: x, y: y - 4))
    }

    private func drawTicks(_ context: GraphicsContext, _ orbit: OrbitProjection) {
        let tick: TimeInterval = orbit.size.width < 350 ? 1_800 : 900
        let hour = briefing.calendar.dateInterval(of: .hour, for: briefing.scale.start)?.start
        guard let hour else { return }
        let elapsed = ceil(briefing.scale.start.timeIntervalSince(hour) / tick) * tick
        let limit = briefing.scale.end.timeIntervalSince(hour)
        for offset in stride(from: elapsed, through: limit, by: tick) {
            let time = hour.addingTimeInterval(offset)
            let onHour = Int(offset) % 3_600 == 0
            let angle = OrbitProjection.angle(fraction(time))
            line(context, orbit.point(angle, radius: 1.015),
                 orbit.point(angle, radius: onHour ? 0.93 : 0.985),
                 color: onHour ? paper.orbitInk : paper.orbitRule)
            let labelInterval = orbit.size.width < 370 ? 14_400 : 7_200
            if Int(offset) % labelInterval == 0,
               !typeSize.isAccessibilitySize, bodyScale < 1.2 {
                let hour = briefing.calendar.component(.hour, from: time)
                    .formatted(.number.precision(.integerLength(2)).locale(locale))
                context.draw(Text(hour).font(.system(size: 9, design: .monospaced))
                    .foregroundStyle(paper.orbitInk), at: orbit.point(angle, radius: 0.84))
            }
        }
    }

    private func drawNow(_ context: GraphicsContext, _ orbit: OrbitProjection) {
        guard briefing.isToday else { return }
        let angle = OrbitProjection.angle(fraction(briefing.now))
        let center = orbit.point(angle, radius: 0.82)
        line(context, orbit.point(angle, radius: 0.76), orbit.point(angle, radius: 0.90),
             color: paper.now, width: 1.5)
        let diamond = Path { path in
            path.move(to: CGPoint(x: center.x, y: center.y - 5))
            path.addLine(to: CGPoint(x: center.x + 4, y: center.y))
            path.addLine(to: CGPoint(x: center.x, y: center.y + 5))
            path.addLine(to: CGPoint(x: center.x - 4, y: center.y))
            path.closeSubpath()
        }
        context.fill(diamond, with: .color(paper.now))
    }

    private func line(
        _ context: GraphicsContext, _ start: CGPoint, _ end: CGPoint, color: Color,
        width: CGFloat = 1
    ) {
        let path = Path { path in
            path.move(to: start)
            path.addLine(to: end)
        }
        context.stroke(path, with: .color(color), lineWidth: width)
    }
}

private struct OrbitMarker: Identifiable {
    let anchor: OrbitSegment
    let members: [OrbitSegment]
    var id: String { anchor.id }
}

private struct OrbitSegment: Identifiable {
    let item: HomeCalendarSchedule
    let start: Double
    let end: Double
    let lane: Int
    let raised: Bool

    var id: String { item.id }
    var radius: Double { 0.97 - Double(lane % 5) * 0.08 }
    var height: Double { raised ? -13 : 0 }
    var startAngle: Double { OrbitProjection.angle(start) }
    var endAngle: Double { OrbitProjection.angle(end) }

    func path(in orbit: OrbitProjection) -> Path {
        orbit.arc(startAngle, endAngle, radius: radius, height: height)
    }
}

private struct OrbitProjection {
    let size: CGSize

    var center: CGPoint { CGPoint(x: size.width / 2, y: size.height * 0.47) }
    var radiusX: Double { min(size.width * 0.36, size.height * 0.93) }

    static func angle(_ fraction: Double) -> Double { 157 + fraction * 270 }

    func point(_ degrees: Double, radius: Double, height: Double = 0) -> CGPoint {
        let radians = degrees * .pi / 180
        let x = radiusX * radius * cos(radians)
        let y = radiusX * 0.37 * radius * sin(radians) - x * 0.15
        return CGPoint(x: center.x + x, y: center.y + y + height)
    }

    func arc(
        _ start: Double, _ end: Double, radius: Double, height: Double = 0, closed: Bool = false
    ) -> Path {
        let steps = max(1, Int(ceil(abs(end - start) / 4)))
        return Path { path in
            path.move(to: point(start, radius: radius, height: height))
            for step in 1...steps {
                let angle = start + (end - start) * Double(step) / Double(steps)
                path.addLine(to: point(angle, radius: radius, height: height))
            }
            if closed { path.closeSubpath() }
        }
    }
}

private struct OrbitArcHitArea: Shape {
    let segment: OrbitSegment

    func path(in rect: CGRect) -> Path {
        segment.path(in: OrbitProjection(size: rect.size))
            .strokedPath(StrokeStyle(lineWidth: 17, lineCap: .round))
    }
}

private struct OrbitMarkerLayout: Layout {
    let segments: [OrbitSegment]

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        proposal.replacingUnspecifiedDimensions()
    }

    func placeSubviews(
        in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
    ) {
        let orbit = OrbitProjection(size: bounds.size)
        for (segment, view) in zip(segments, subviews) {
            let center = orbit.point(segment.startAngle, radius: segment.radius,
                                     height: segment.height)
            view.place(at: CGPoint(x: bounds.minX + center.x, y: bounds.minY + center.y),
                       anchor: .center, proposal: ProposedViewSize(width: 28, height: 28))
        }
    }
}
