//  MoltSessionView.swift
//  HomePresentation
//
//  Created by euijjang97 on 11/29/26.
//

import SwiftUI
import WebKit

struct MoltSessionView: View {
    let close: () -> Void
    @State private var failed = false

    private static let pageURL: URL? = {
        guard let bundle = Bundle.main.url(
            forResource: "Home_HomePresentation", withExtension: "bundle"
        ).flatMap(Bundle.init(url:)),
        let page = bundle.url(forResource: "molt", withExtension: "html")
        else { return nil }

        let directory = page.deletingLastPathComponent()
        let files = [
            "molt.css", "molt-engine.js", "molt-view.js", "molt-cover.webp", "molt-skills.png",
        ]
        guard files.allSatisfy({
            FileManager.default.isReadableFile(atPath: directory.appending(path: $0).path)
        }) else { return nil }
        return page.resolvingSymlinksInPath()
    }()

    var body: some View {
        Group {
            if let pageURL = Self.pageURL, !failed {
                MoltWebView(pageURL: pageURL, close: close, fail: { failed = true })
            } else {
                ContentUnavailableView {
                    Label("MOLT를 열 수 없어요", systemImage: "exclamationmark.triangle")
                } description: {
                    Text("홈으로 돌아가 다시 시도해 주세요.")
                } actions: {
                    Button("홈으로", systemImage: "chevron.left", action: close)
                        .keyboardShortcut("[", modifiers: .command)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct MoltWebView: NSViewRepresentable {
    private static let closeMessage = "moltClose"
    let pageURL: URL
    let close: () -> Void
    let fail: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(pageURL: pageURL, close: close, fail: fail)
    }

    func makeNSView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.userContentController.add(context.coordinator, name: Self.closeMessage)
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        context.coordinator.closeShortcutMonitor = NSEvent.addLocalMonitorForEvents(
            matching: .keyDown
        ) { [weak webView, close] event in
            let modifiers = event.modifierFlags.intersection([.command, .option, .control, .shift])
            guard let window = webView?.window, event.window === window,
                  modifiers == .command, event.charactersIgnoringModifiers == "[" else {
                return event
            }
            close()
            return nil
        }
        webView.loadFileURL(pageURL, allowingReadAccessTo: pageURL.deletingLastPathComponent())
        return webView
    }

    func updateNSView(_ webView: WKWebView, context: Context) {}

    static func dismantleNSView(_ webView: WKWebView, coordinator: Coordinator) {
        if let monitor = coordinator.closeShortcutMonitor {
            NSEvent.removeMonitor(monitor)
        }
        webView.navigationDelegate = nil
        webView.configuration.userContentController.removeScriptMessageHandler(
            forName: closeMessage
        )
        webView.stopLoading()
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        var closeShortcutMonitor: Any?
        private let pageURL: URL
        private let close: () -> Void
        private let fail: () -> Void

        init(pageURL: URL, close: @escaping () -> Void, fail: @escaping () -> Void) {
            self.pageURL = pageURL
            self.close = close
            self.fail = fail
        }

        func webView(
            _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction
        ) async -> WKNavigationActionPolicy {
            let isMainFrame = navigationAction.targetFrame?.isMainFrame == true
            return isMainFrame && isGamePage(navigationAction.request.url) ? .allow : .cancel
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            if let window = webView.window, window.isKeyWindow {
                window.makeFirstResponder(webView)
            }
        }

        func webView(
            _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
            withError error: any Error
        ) {
            if (error as? URLError)?.code != .cancelled { fail() }
        }

        func webView(
            _ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error
        ) {
            fail()
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            fail()
        }

        func userContentController(
            _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
        ) {
            guard message.name == MoltWebView.closeMessage, message.frameInfo.isMainFrame,
                  isGamePage(message.frameInfo.request.url) else { return }
            close()
        }

        private func isGamePage(_ url: URL?) -> Bool {
            guard let url, url.isFileURL else { return false }
            return url.standardizedFileURL == pageURL
        }
    }
}
