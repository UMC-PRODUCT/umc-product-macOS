//  DeskPaper.swift
//  HomePresentation
//
//  Created by euijjang97 on 11/25/26.
//

import CoreDesignSystem
import SwiftUI

struct DeskPaper {
    let dark: Bool

    private func color(_ light: UInt32, _ night: UInt32) -> Color {
        let rgb = dark ? night : light
        return Color(red: Double(rgb >> 16) / 255, green: Double((rgb >> 8) & 255) / 255,
                     blue: Double(rgb & 255) / 255)
    }

    var background: Color { UMCColor.Custom.backgroundDefault }
    var ink: Color { UMCColor.Semantic.textNeutralDefault }
    var muted: Color { UMCColor.Semantic.textNeutralStrong800 }
    var panel: Color { UMCColor.Custom.backgroundSurfaceWhite }
    var mint: Color { UMCColor.Semantic.surfaceBrandMedium }
    var button: Color { UMCColor.Primitives.teal700 }
    var buttonText: Color { color(0xFFFFFF, 0x10282A) }
    var orbitInk: Color { color(0x31595E, 0xB0D3DA) }
    var orbitRule: Color { color(0x83A5A9, 0x597781) }
    var orbitWall: Color { color(0x9BB8BB, 0x10212A) }
    var orbitLens: Color { color(0xE0EFF0, 0x233A44) }
    var orbitHighlight: Color { color(0xF9FFFF, 0x4B6168) }
    var secondaryOrbit: Color { color(0x476D74, 0x8BAFB9) }
    var now: Color { color(0x895009, 0xFFC995) }
    var dockAction: Color { color(0x673C22, 0xF3C989) }
    var dockActionText: Color { color(0xFFFFFF, 0x2A190D) }
    var moltAction: Color { color(0x385315, 0xCBE17A) }
    var moltActionText: Color { color(0xFFFFFF, 0x222F0D) }
}
