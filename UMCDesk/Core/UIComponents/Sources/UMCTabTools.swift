//
//  UMCTabTools.swift
//  CoreUIComponents
//
//  Created by euijjang97 on 11/25/26.
//

import CoreDesignSystem
import SwiftUI

public extension EnvironmentValues {
    /// Changed by the enclosing window when an action outside the feature takes focus.
    @Entry var tabToolsDismissalRequest = 0
}

extension EnvironmentValues {
    @Entry var isInToolPanel = false
}

public enum UMCToolPanelWidth: CGFloat {
    case standard = 300
    case wide = 390
}

private extension EnvironmentValues {
    @Entry var hostsTabTools = false
    @Entry var toolSearchFocusRequest: ToolSearchFocusRequest?
}

private struct ToolPanelPreference: PreferenceKey {
    static var defaultValue: AnyView? { nil }

    static func reduce(value: inout AnyView?, nextValue: () -> AnyView?) {
        if let next = nextValue() { value = next }
    }
}

public extension View {
    /// Place at the window workspace root so the dismissal layer also covers its sidebar.
    func umcTabToolsHost() -> some View {
        environment(\.hostsTabTools, true)
            .overlayPreferenceValue(ToolPanelPreference.self, alignment: .topTrailing) { $0 }
    }

    /// Focus a tool panel's search field when its window handles Find.
    func umcToolSearchFocus(_ focus: FocusState<Bool>.Binding? = nil) -> some View {
        modifier(ToolSearchFocus(binding: focus))
    }

    /// Hosts the active feature's commands beneath its trailing window toolbar button.
    func umcTabTools<Actions: View>(
        _ title: String, width: UMCToolPanelWidth = .standard, findShortcut: Bool = false,
        isPresented: Binding<Bool>? = nil, inlineTrigger: Bool = false,
        @ViewBuilder actions: @escaping (@escaping () -> Void) -> Actions
    ) -> some View {
        modifier(TabTools(title: title, width: width, findShortcut: findShortcut,
                          externalPresentation: isPresented, inlineTrigger: inlineTrigger,
                          actions: actions))
    }
}

@MainActor
private final class ToolSearchFocusRequest {
    private var pending = true

    func apply(to focus: FocusState<Bool>.Binding) {
        guard pending else { return }
        pending = false
        focus.wrappedValue = true
    }
}

private struct ToolSearchFocus: ViewModifier {
    @Environment(\.toolSearchFocusRequest) private var request
    @FocusState private var localFocus: Bool
    let binding: FocusState<Bool>.Binding?

    func body(content: Content) -> some View {
        let focus = binding ?? $localFocus
        content
            .focused(focus)
            .task(id: request.map(ObjectIdentifier.init)) {
                guard let request else { return }
                await Task.yield()
                if !Task.isCancelled { request.apply(to: focus) }
            }
    }
}

private struct TabTools<Actions: View>: ViewModifier {
    let title: String
    let width: UMCToolPanelWidth
    let findShortcut: Bool
    let externalPresentation: Binding<Bool>?
    let inlineTrigger: Bool
    let actions: (@escaping () -> Void) -> Actions
    @Environment(\.tabToolsDismissalRequest) private var dismissalRequest
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.hostsTabTools) private var hasHost
    @Environment(\.self) private var environment
    @State private var presented = false
    @State private var searchFocusRequest: ToolSearchFocusRequest?
    @State private var triggerFocus = UMCWindowButtonFocus()
    @State private var commandFocus = ToolPanelFocus()
    @AccessibilityFocusState private var triggerAccessible: Bool

    private var presentation: Binding<Bool> { externalPresentation ?? $presented }

    func body(content: Content) -> some View {
        Group {
            if inlineTrigger {
                VStack(alignment: .trailing, spacing: 0) {
                    trigger
                        .padding(.horizontal, UMCSpacing.value16)
                        .frame(maxWidth: .infinity, minHeight: 36, alignment: .trailing)
                        .background {
                            Color.clear.contentShape(.rect)
                                .onTapGesture { presentation.wrappedValue = false }
                        }
                    content.overlay(alignment: .topTrailing) {
                        if presentation.wrappedValue { panel }
                    }
                }
                .background(UMCColor.Custom.backgroundDefault, in: .rect(cornerRadius: 24))
            } else if hasHost {
                feature(content)
            } else {
                feature(content).umcTabToolsHost()
            }
        }
        .onChange(of: presentation.wrappedValue, initial: true) { _, isPresented in
            searchFocusRequest = isPresented ? ToolSearchFocusRequest() : nil
        }
        .onDisappear { presentation.wrappedValue = false }
        .onChange(of: dismissalRequest) { presentation.wrappedValue = false }
        .onChange(of: isEnabled) { if !isEnabled { presentation.wrappedValue = false } }
    }

    private func feature(_ content: Content) -> some View {
        content
            .preference(
                key: ToolPanelPreference.self,
                value: presentation.wrappedValue
                    ? AnyView(panel.environment(\.self, environment)) : nil
            )
            .toolbar {
                ToolbarSpacer(.flexible, placement: .primaryAction)
                ToolbarItem(placement: .primaryAction) { trigger }
                    .sharedBackgroundVisibility(.hidden)
            }
    }

    private var trigger: some View {
        ToolsTrigger(
            title: title, presented: presentation.wrappedValue, findShortcut: findShortcut,
            isEnabled: isEnabled, focus: triggerFocus, commandFocus: commandFocus,
            dismiss: dismissFromKeyboard,
            find: {
                if presentation.wrappedValue { searchFocusRequest = ToolSearchFocusRequest() }
                presentation.wrappedValue = true
            },
            activate: { if isEnabled { presentation.wrappedValue.toggle() } }
        )
        .frame(width: 32, height: 28)
        .accessibilityLabel(title)
        .accessibilityValue(presentation.wrappedValue ? "열림" : "닫힘")
        .accessibilityFocused($triggerAccessible)
    }

    private var panel: some View {
        ZStack(alignment: .topTrailing) {
            Color.clear
                .contentShape(.rect)
                .onTapGesture { presentation.wrappedValue = false }
                .accessibilityHidden(true)

            ToolPanelFocusHost(focus: commandFocus, width: width.rawValue) {
                ToolPanelScrollLayout {
                    ScrollView { commands }
                        .scrollBounceBehavior(.basedOnSize)
                }
            }
            .padding(UMCSpacing.value12)
            .frame(maxWidth: width.rawValue, alignment: .leading)
            .background {
                RoundedRectangle(cornerRadius: UMCRadius.value16)
                    .fill(UMCColor.Custom.backgroundSurfaceWhite)
                    .shadow(color: .black.opacity(0.16), radius: 10, y: 4)
            }
            .overlay {
                RoundedRectangle(cornerRadius: UMCRadius.value16)
                    .strokeBorder(UMCColor.Semantic.borderNeutralWeak200, lineWidth: 1)
                    .allowsHitTesting(false)
            }
            .foregroundStyle(UMCColor.Semantic.textNeutralDefault)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(title)
            .accessibilityAddTraits(.isModal)
            .padding(.horizontal, UMCSpacing.value16)
            .padding(.bottom, UMCSpacing.value16)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
    }

    private var commands: some View {
        VStack(alignment: .leading, spacing: UMCSpacing.value4) {
            actions { presentation.wrappedValue = false }
        }
        .environment(\.toolSearchFocusRequest, findShortcut ? searchFocusRequest : nil)
        .environment(\.isInToolPanel, true)
        .umcTypography(.bodyRegular)
        .buttonStyle(UMCToolPrimaryButtonStyle())
        .controlSize(.small)
        .labelStyle(ToolCommandLabelStyle())
    }

    private func dismissFromKeyboard() {
        presentation.wrappedValue = false
        Task { @MainActor in
            await Task.yield()
            if triggerFocus.focus() { triggerAccessible = true }
        }
    }

}

private struct ToolPanelScrollLayout: Layout {
    func sizeThatFits(
        proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
    ) -> CGSize {
        guard let scroll = subviews.first else { return .zero }
        let ideal = scroll.sizeThatFits(.init(width: proposal.width, height: nil))
        return CGSize(width: ideal.width, height: min(ideal.height, proposal.height ?? ideal.height))
    }

    func placeSubviews(
        in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
    ) {
        subviews.first?.place(at: bounds.origin, anchor: .topLeading, proposal: .init(bounds.size))
    }
}

@MainActor
private final class ToolPanelFocus {
    weak var host: NSView?

    func move(from trigger: NSButton, backward: Bool) {
        guard let host, let window = trigger.window, host.window === window else { return }
        window.recalculateKeyViewLoop()
        let responder = window.firstResponder
        let editor = responder as? NSTextView
        let control = editor?.isFieldEditor == true ? editor?.delegate as? NSView
            : responder as? NSView
        var current = control.flatMap { $0.isDescendant(of: host) ? $0 : nil } ?? trigger
        var visited = Set<ObjectIdentifier>()
        // Native pop-up buttons accept focus even when the default Tab loop skips them.
        while let next = backward ? current.previousKeyView : current.nextKeyView,
              visited.insert(ObjectIdentifier(next)).inserted {
            if next !== host, next.isDescendant(of: host), next.acceptsFirstResponder,
               !next.isHiddenOrHasHiddenAncestor, (next as? NSControl)?.isEnabled != false,
               window.makeFirstResponder(next) {
                return
            }
            current = next
        }
        window.makeFirstResponder(trigger)
    }
}

/// Distinguishes the active panel's native key views from the workspace key views.
private struct ToolPanelFocusHost<Content: View>: NSViewControllerRepresentable {
    let focus: ToolPanelFocus
    let width: CGFloat
    @ViewBuilder let content: () -> Content

    struct Root: View {
        let content: Content
        let environment: EnvironmentValues

        var body: some View { content.environment(\.self, environment).focusSection() }
    }

    func makeNSViewController(context: Context) -> NSHostingController<Root> {
        let controller = NSHostingController(rootView: root(context))
        focus.host = controller.view
        return controller
    }

    func updateNSViewController(_ controller: NSHostingController<Root>, context: Context) {
        controller.rootView = root(context)
    }

    func sizeThatFits(
        _ proposal: ProposedViewSize, nsViewController controller: NSHostingController<Root>,
        context: Context
    ) -> CGSize? {
        controller.sizeThatFits(in: proposal.replacingUnspecifiedDimensions(
            by: CGSize(width: width, height: CGFloat.infinity)))
    }

    private func root(_ context: Context) -> Root {
        Root(content: content(), environment: context.environment)
    }
}

/// Keeps explicitly styled tool commands in the same row treatment as the other commands.
public struct UMCToolPrimaryButtonStyle: PrimitiveButtonStyle {
    public init() {}

    public func makeBody(configuration: Configuration) -> some View {
        ToolKeyboardButton(configuration: configuration)
    }
}

private struct ToolCommandLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: UMCSpacing.value8) {
            configuration.icon
                .frame(width: UMCSpacing.value16)
                .foregroundStyle(UMCColor.Semantic.textNeutralMedium600)
                .accessibilityHidden(true)
            configuration.title
        }
    }
}

public struct UMCToolGroupHeading: View {
    private let title: String

    public init(_ title: String) { self.title = title }

    public var body: some View {
        Text(title)
            .umcTypography(.subheadlineRegular)
            .foregroundStyle(UMCColor.Semantic.textNeutralMedium600)
            .padding(.horizontal, UMCSpacing.value8)
            .padding(.top, UMCSpacing.value4)
            .accessibilityAddTraits(.isHeader)
    }
}

public struct UMCToolPicker<SelectionValue: Hashable, Options: View>: View {
    private let title: String
    private let selection: Binding<SelectionValue>
    private let options: Options

    public init(
        _ title: String, selection: Binding<SelectionValue>, @ViewBuilder options: () -> Options
    ) {
        self.title = title
        self.selection = selection
        self.options = options()
    }

    public var body: some View {
        HStack(spacing: UMCSpacing.value8) {
            Text(title)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityHidden(true)
            Spacer(minLength: 0)
            Picker(title, selection: selection) { options }
                .labelsHidden()
                .pickerStyle(.menu)
                .buttonStyle(.borderless)
                .controlSize(.regular)
                .toggleStyle(.automatic)
                .tint(UMCColor.Semantic.textNeutralMedium600)
        }
        .padding(.horizontal, UMCSpacing.value8)
        .frame(minHeight: 28)
    }
}

private struct ToolKeyboardButton: View {
    @Environment(\.isEnabled) private var isEnabled
    let configuration: PrimitiveButtonStyle.Configuration

    var body: some View {
        Button(configuration)
            .buttonStyle(ToolButtonAppearance())
            .focusable(isEnabled)
            .onKeyPress(keys: [.space, .return]) { _ in
                configuration.trigger()
                return .handled
            }
    }
}

private struct ToolButtonAppearance: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        Row(configuration: configuration)
    }

    private struct Row: View {
        let configuration: ButtonStyle.Configuration
        @Environment(\.isEnabled) private var isEnabled
        @State private var hovering = false

        var body: some View {
            configuration.label
                .umcTypography(.bodyRegular)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, UMCSpacing.value8)
                .padding(.vertical, UMCSpacing.value4)
                .frame(maxWidth: .infinity, minHeight: 28, alignment: .leading)
                .contentShape(.rect)
                .background {
                    if isEnabled && (hovering || configuration.isPressed) {
                        RoundedRectangle(cornerRadius: UMCRadius.value6)
                            .fill(.primary.opacity(configuration.isPressed ? 0.15 : 0.08))
                    }
                }
                .opacity(isEnabled ? 1 : 0.5)
                .onHover { hovering = $0 }
        }
    }
}

/// A toolbar control remains in the native window key loop after its panel disappears.
private struct ToolsTrigger: NSViewRepresentable {
    let title: String
    let presented: Bool
    let findShortcut: Bool
    let isEnabled: Bool
    let focus: UMCWindowButtonFocus
    let commandFocus: ToolPanelFocus
    let dismiss: () -> Void
    let find: () -> Void
    let activate: () -> Void

    func makeNSView(context: Context) -> Control {
        let button = Control()
        button.setButtonType(.toggle)
        button.isBordered = false
        button.focusRingType = .none
        if let cell = button.cell as? NSButtonCell {
            cell.highlightsBy = []
            cell.showsStateBy = []
        }
        button.imagePosition = .imageOnly
        button.target = button
        button.action = #selector(Control.toggleTools)
        return button
    }

    func updateNSView(_ button: Control, context: Context) {
        focus.control = button
        button.isEnabled = isEnabled
        button.activate = activate
        button.find = find
        button.observeKeyboard(when: presented, focus: commandFocus, dismiss: dismiss)
        let symbol = "slider.horizontal.3"
        button.state = presented ? .on : .off
        button.toolTitle = title
        button.image = NSImage(systemSymbolName: symbol, accessibilityDescription: title)
        button.symbolConfiguration = .init(pointSize: 16, weight: .medium)
        button.contentTintColor = .labelColor
        button.toolTip = title
        button.setAccessibilityLabel(title)
        button.setAccessibilityValue(presented ? "열림" : "닫힘")
        button.setAccessibilityIdentifier("sidebar.right")
        button.keyEquivalent = findShortcut ? "f" : ""
        button.keyEquivalentModifierMask = .command
    }

    func sizeThatFits(_ proposal: ProposedViewSize, nsView: Control, context: Context) -> CGSize? {
        proposal.replacingUnspecifiedDimensions()
    }

    static func dismantleNSView(_ button: Control, coordinator: ()) {
        button.stopObservingKeyboard()
    }

    final class Control: NSButton {
        private var hoverArea: NSTrackingArea?
        private var hovering = false
        private var keyboardMonitor: Any?
        private var dismiss: (() -> Void)?

        override func updateTrackingAreas() {
            super.updateTrackingAreas()
            if let hoverArea { removeTrackingArea(hoverArea) }
            let area = NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .activeInKeyWindow,
                                                             .inVisibleRect], owner: self)
            addTrackingArea(area)
            hoverArea = area
            hovering = window.map { bounds.contains(convert($0.mouseLocationOutsideOfEventStream,
                                                             from: nil)) } ?? false
            needsDisplay = true
        }

        override func mouseEntered(with event: NSEvent) {
            super.mouseEntered(with: event)
            hovering = true
            needsDisplay = true
        }

        override func mouseExited(with event: NSEvent) {
            super.mouseExited(with: event)
            hovering = false
            needsDisplay = true
        }

        private var circleBounds: NSRect {
            let diameter = min(28, bounds.width, bounds.height)
            return NSRect(x: bounds.midX - diameter / 2, y: bounds.midY - diameter / 2,
                          width: diameter, height: diameter)
        }

        override func becomeFirstResponder() -> Bool {
            needsDisplay = true
            return super.becomeFirstResponder()
        }

        override func resignFirstResponder() -> Bool {
            needsDisplay = true
            return super.resignFirstResponder()
        }

        override func draw(_ dirtyRect: NSRect) {
            let activeHover = hovering && window?.isKeyWindow == true
            if isEnabled && (isHighlighted || state == .on || activeHover) {
                let opacity: CGFloat = isHighlighted ? 0.22 : (state == .on ? 0.16 : 0.10)
                NSColor.labelColor.withAlphaComponent(opacity).setFill()
                NSBezierPath(ovalIn: circleBounds).fill()
            }
            super.draw(dirtyRect)
            if isEnabled, window?.isKeyWindow == true, window?.firstResponder === self {
                NSColor.keyboardFocusIndicatorColor.setStroke()
                let ring = NSBezierPath(ovalIn: circleBounds.insetBy(dx: 1, dy: 1))
                ring.lineWidth = 2
                ring.stroke()
            }
        }

        func observeKeyboard(
            when presented: Bool, focus: ToolPanelFocus, dismiss: @escaping () -> Void
        ) {
            self.dismiss = dismiss
            guard presented else {
                stopObservingKeyboard()
                return
            }
            guard keyboardMonitor == nil else { return }
            keyboardMonitor = NSEvent.addLocalMonitorForEvents(
                matching: .keyDown
            ) { [weak self] event in
                guard let self, let window, event.window === window, window.isKeyWindow,
                      window.attachedSheet == nil else { return event }
                let modifiers = event.modifierFlags
                switch event.keyCode {
                case 53:
                    window.makeFirstResponder(self)
                    self.dismiss?()
                    return nil
                case 48 where modifiers.intersection([.command, .control, .option]).isEmpty:
                    focus.move(from: self, backward: modifiers.contains(.shift))
                    return nil
                default:
                    return event
                }
            }
        }

        func stopObservingKeyboard() {
            if let keyboardMonitor { NSEvent.removeMonitor(keyboardMonitor) }
            keyboardMonitor = nil
            dismiss = nil
        }

        var toolTitle = ""
        override func accessibilityLabel() -> String? { toolTitle }
        override func accessibilityTitle() -> String? { toolTitle }
        var activate: (() -> Void)?
        var find: (() -> Void)?
        override var acceptsFirstResponder: Bool { true }
        override var canBecomeKeyView: Bool { !isHiddenOrHasHiddenAncestor && isEnabled }

        @objc func toggleTools() {
            guard isEnabled else { return }
            if let event = NSApp.currentEvent, event.type == .keyDown,
               event.modifierFlags.contains(.command), event.charactersIgnoringModifiers == "f" {
                guard window?.isKeyWindow == true, window?.attachedSheet == nil else { return }
                find?()
            } else {
                window?.makeFirstResponder(self)
                activate?()
            }
        }

        override func keyDown(with event: NSEvent) {
            let modifiers = event.modifierFlags.intersection([.command, .shift, .control, .option])
            if modifiers.isEmpty, [" ", "\r"].contains(event.charactersIgnoringModifiers ?? "") {
                performClick(nil)
            } else {
                super.keyDown(with: event)
            }
        }
    }
}

/// A document-level modal can cover the shared rail as well as the selected workspace.
@MainActor @Observable public final class UMCWorkspaceModalHost {
    public var content: AnyView?
    public init() {}
}

public extension EnvironmentValues {
    @Entry var umcWorkspaceModalHost: UMCWorkspaceModalHost?
}
