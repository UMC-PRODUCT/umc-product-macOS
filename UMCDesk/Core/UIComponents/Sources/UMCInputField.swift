//
//  UMCInputField.swift
//  CoreUIComponents
//
//  Created by euijjang97 on 11/28/26.
//

import CoreDesignSystem
import SwiftUI
import UMCFoundation

public extension View {
    /// Pass an existing editor's focus value when its caller owns keyboard navigation.
    func umcInputField(
        isFocused: Bool? = nil,
        isInvalid: Bool = false,
        minHeight: CGFloat = 36,
        background: Color = UMCColor.Custom.backgroundSurfaceWhite,
        border: Color = UMCColor.Semantic.borderNeutralMedium300,
        focusBorder: Color = UMCColor.Semantic.borderPrimaryStrong500
    ) -> some View {
        modifier(InputFieldStyle(
            externalFocus: isFocused, isInvalid: isInvalid, minHeight: minHeight,
            fill: background, border: border, focusBorder: focusBorder
        ))
    }
}

private struct InputFieldStyle: ViewModifier {
    @Environment(\.isEnabled) private var isEnabled
    @FocusState private var localFocus: Bool
    let externalFocus: Bool?
    let isInvalid: Bool
    let minHeight: CGFloat
    let fill: Color
    let border: Color
    let focusBorder: Color

    func body(content: Content) -> some View {
        Group {
            if externalFocus == nil {
                content.focused($localFocus).focusEffectDisabled()
            } else {
                content
            }
        }
        .textFieldStyle(.plain)
        .umcTypography(.headlineRegular)
        .padding(.horizontal, UMCSpacing.value12)
        .frame(minHeight: minHeight)
        .background(isEnabled ? fill : UMCColor.Semantic.fillNeutralDisabled,
                    in: .rect(cornerRadius: UMCRadius.value12))
        .overlay {
            RoundedRectangle(cornerRadius: UMCRadius.value12)
                .strokeBorder(stroke, lineWidth: isInvalid && (externalFocus ?? localFocus) ? 2 : 1)
                .allowsHitTesting(false)
        }
    }

    private var stroke: Color {
        guard isEnabled else { return border }
        if isInvalid { return UMCColor.Semantic.borderErrorStrong500 }
        return (externalFocus ?? localFocus) ? focusBorder : border
    }
}

/// Shared search chrome. Custom editors keep their delegate, focus owner and submit behavior.
public struct UMCSearchField<Editor: View>: View {
    @Environment(\.isInToolPanel) private var isInToolPanel
    @Binding private var text: String
    @FocusState private var localFocus: Bool
    private var title = ""
    private var label: String?
    private var hint: String?
    private var externalFocus: Bool?
    private var onClear: (() -> Void)?
    private var editor: Editor?
    private var fill = UMCColor.Custom.backgroundSurfaceGreyWeak
    private var foreground = UMCColor.Semantic.textNeutralDefault
    private var focusBorder = UMCColor.Semantic.borderPrimaryStrong500

    public init(
        text: Binding<String>, isFocused: Bool,
        background: Color = UMCColor.Custom.backgroundSurfaceGreyWeak,
        foreground: Color = UMCColor.Semantic.textNeutralDefault,
        focusBorder: Color = UMCColor.Semantic.borderPrimaryStrong500,
        onClear: @escaping () -> Void, @ViewBuilder editor: () -> Editor
    ) {
        _text = text
        externalFocus = isFocused
        self.onClear = onClear
        self.editor = editor()
        fill = background
        self.foreground = foreground
        self.focusBorder = focusBorder
    }

    public init(
        _ title: String, text: Binding<String>,
        accessibilityLabel: String? = nil, accessibilityHint: String? = nil
    ) where Editor == EmptyView {
        _text = text
        self.title = title
        label = accessibilityLabel
        hint = accessibilityHint
    }

    public var body: some View {
        HStack(spacing: UMCSpacing.value8) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(iconColor)
                .accessibilityHidden(true)
            if let editor {
                editor.focusEffectDisabled()
            } else {
                TextField(title, text: $text, prompt: panelPrompt)
                    .umcToolSearchFocus($localFocus)
                    .focusEffectDisabled()
                    .accessibilityLabel(label ?? title)
                    .accessibilityHint(hint ?? "")
            }
            if !text.isEmpty {
                UMCFocusableButton(
                    AppLocalization.string("검색어 지우기"), cornerRadius: UMCRadius.value8,
                    action: clear
                ) { _ in
                    Image(systemName: "xmark.circle.fill")
                        .foregroundStyle(iconColor)
                        .frame(minWidth: 24, minHeight: isInToolPanel ? 24 : 28)
                }
            }
        }
        .textFieldStyle(.plain)
        .umcTypography(isInToolPanel ? .bodyRegular : .headlineRegular)
        .foregroundStyle(foreground)
        .padding(.horizontal, isInToolPanel ? UMCSpacing.value8 : UMCSpacing.value16)
        .frame(minHeight: isInToolPanel ? 28 : 36)
        .background {
            if isInToolPanel {
                searchBackground(
                    RoundedRectangle(cornerRadius: UMCRadius.value6),
                    fill: fill.mix(with: UMCColor.Custom.backgroundSurfaceWhite, by: 0.60)
                )
            } else {
                searchBackground(Capsule(style: .circular), fill: fill)
            }
        }
    }

    private var iconColor: Color {
        isInToolPanel ? UMCColor.Semantic.textNeutralMedium600 : foreground
    }

    private var panelPrompt: Text? {
        isInToolPanel ? Text(title).foregroundColor(iconColor) : nil
    }

    private func searchBackground(_ shape: some InsettableShape, fill: Color) -> some View {
        shape.fill(fill)
            .overlay {
                shape.strokeBorder((externalFocus ?? localFocus) ? focusBorder : .clear)
                    .allowsHitTesting(false)
            }
    }

    private func clear() {
        if let onClear {
            onClear()
        } else {
            text = ""
            localFocus = true
        }
    }
}
