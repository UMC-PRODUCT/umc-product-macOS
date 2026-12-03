//
//  AuthFormTests.swift
//  AuthPresentationTests
//
//  Created by euijjang97 on 10/10/26.
//

import AuthData
import CoreNetwork
import Foundation
import Testing
@testable import AuthPresentation

@MainActor
struct AuthFormTests {
    @Test("Only an offline transport failure shows the internet connection screen")
    func showsOfflineAndRecovers() async {
        let model = AuthViewModel()
        await checkStatus(model, response: "offline")
        #expect(model.screen == .offline)
        await checkStatus(model, response: "normal")
        #expect(model.screen == .loginSelection)
        #expect(model.hasCheckedStatus)
    }

    @Test("Service check failures require retry without showing an offline claim",
          arguments: ["interrupted", "dns", "timeout", "http", "malformed", "missing-scope"])
    func serviceCheckFailureAndRecovery(response: String) async {
        let model = AuthViewModel()
        await checkStatus(model, response: response)
        #expect(model.screen == .statusCheckFailed)
        #expect(!model.hasCheckedStatus)
        await checkStatus(model, response: "normal")
        #expect(model.screen == .loginSelection)
        #expect(model.hasCheckedStatus)
    }

    @Test("Confirmed full maintenance stays visible until a non-full status is confirmed")
    func keepsConfirmedFullMaintenance() async {
        let model = AuthViewModel()
        await checkStatus(model, response: "full")
        #expect(model.screen == .maintenance)
        for response in ["http", "offline", "cancelled", "missing-scope", "full"] {
            await checkStatus(model, response: response)
            #expect(model.screen == .maintenance)
        }
        await checkStatus(model, response: "partial")
        #expect(model.screen == .loginSelection)
        #expect(model.hasCheckedStatus)
    }

    @Test("Cancellation before a status result keeps the original screen")
    func cancellationKeepsEntryScreen() async {
        let model = AuthViewModel()
        await checkStatus(model, response: "cancelled")
        #expect(model.screen == .loginSelection)
        #expect(!model.hasCheckedStatus)
        #expect(!model.isWorking)
    }

    private func checkStatus(_ model: AuthViewModel, response: String) async {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [StatusURLProtocol.self]
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }
        let environment = NetworkEnvironment(baseURL: URL(string: "https://\(response).invalid")!)
        let client = AuthSystemFactory.makeNetworkClient(
            environment: environment, tokenStore: StatusTestTokenStore(), session: session
        )
        let adapter = MoyaNetworkAdapter(networkClient: client)
        model.repository = LiveEmailLoginRepository(
            client: client, adapter: adapter, environment: environment
        )
        await model.checkStatus()
    }

    @Test("A direct withdrawal cancellation returns to the account host")
    func directWithdrawalCancellation() {
        let model = AuthViewModel()
        var didClose = false
        model.entry = .withdrawal
        model.onCloseAccount = { didClose = true }
        model.navigate(to: .withdrawalConfirmation)
        model.cancelAccountAction()
        #expect(didClose)
        #expect(!model.withdrew)
    }

    @Test("Public pre-release metadata requires matching uploaded assets and official notes")
    func validatesReleaseContract() throws {
        let base = "https://github.com/UMC-PRODUCT/umc-product-macOS/releases"
        let tag = "v0.0.1-build.10"
        let prefix = "\(base)/download/\(tag)/"
        let name = "UMC-Desk-0.0.1-build10.dmg"
        let notes = "\(base)/tag/\(tag)"
        let manifest: [String: Any] = [
            "status": "available", "version": "0.0.1", "dmgUrl": prefix + name,
            "notesUrl": notes, "sizeBytes": 200,
        ]
        func release(_ manifest: [String: Any], draft: Bool = false) throws -> [String: Any] {
            let json = try JSONSerialization.data(withJSONObject: manifest)
            return [
                "tag_name": tag, "draft": draft, "prerelease": true,
                "body": "```json\n" + String(decoding: json, as: UTF8.self) + "\n```",
                "assets": [("release.json", 50), (name, 200)].map { name, size in
                    ["name": name, "size": size, "state": "uploaded",
                     "browser_download_url": prefix + name] as [String: Any]
                },
            ]
        }
        let valid = try release(manifest)
        let entries = [
            valid, try release(manifest, draft: true),
            try release(manifest.merging(["notesUrl": "https://example.com"]) { $1 }),
            try release(manifest.merging(["sizeBytes": 100]) { $1 }),
            valid.merging(["assets": []]) { $1 },
        ]
        let data = try JSONSerialization.data(withJSONObject: entries)
        let page = try AuthReleaseCatalog.releases(in: data)
        #expect(page.count == 5)
        #expect(page.valid.count == 1)
        let latest = try #require(page.valid.first)
        #expect(latest.notes.absoluteString == notes)
        let installed = try #require(AuthReleaseVersion(version: "0.0.1", build: "9"))
        let newerVersion = try #require(AuthReleaseVersion(version: "0.0.10", build: "1"))
        #expect(installed < latest.version)
        #expect(latest.version < newerVersion)
    }

    @Test("Moving between authentication screens preserves entered form data")
    func navigationPreservesInput() {
        let viewModel = AuthViewModel()
        viewModel.form.email = "member@example.com"
        viewModel.form.name = "김유엠"
        viewModel.navigate(to: .passwordReset)
        viewModel.navigate(to: .emailLogin)
        #expect(viewModel.form.email == "member@example.com")
        #expect(viewModel.form.name == "김유엠")
    }

    @Test("A different form keeps identity but starts a new email verification")
    func formVerificationIsScoped() {
        let viewModel = AuthViewModel()
        viewModel.navigate(to: .signup)
        viewModel.form.email = "member@example.com"
        viewModel.form.emailVerification = .verified
        viewModel.form.password = "oldPassword1!"
        viewModel.navigate(to: .passwordReset)
        #expect(viewModel.form.email == "member@example.com")
        #expect(viewModel.form.emailVerification == .idle)
        #expect(viewModel.form.password.isEmpty)
    }

    @Test("Cancel returns from account confirmation without clearing entered data")
    func accountCancellationRestoresScreen() {
        for screen in [AuthScreen.signup, .passwordReset, .challengerCode] {
            for confirmation in [AuthScreen.logoutConfirmation, .withdrawalConfirmation] {
                let viewModel = AuthViewModel()
                viewModel.navigate(to: screen)
                viewModel.form.challengerCode = "UMC123"
                viewModel.form.emailVerification = .verified
                viewModel.form.password = "password1!"
                viewModel.navigate(to: confirmation)
                viewModel.cancelAccountAction()
                #expect(viewModel.screen == screen)
                #expect(viewModel.form.challengerCode == "UMC123")
                #expect(viewModel.form.emailVerification == .verified)
                #expect(viewModel.form.password == "password1!")
            }
        }
    }

    #if DEBUG || UMC_PRERELEASE
    @Test("Social login preview continues through session and member checks")
    func loginPreviewCompletesWaitingScreens() {
        let viewModel = AuthViewModel()
        viewModel.navigate(to: .socialLogin)
        for _ in 0..<3 {
            viewModel.advancePreviewFlow(for: viewModel.navigationID)
        }
        #expect(viewModel.screen == .challengerIntro)
        #expect(!viewModel.hasPendingPreviewStep)
    }

    @Test("A simulated failure is consumed so retry can recover")
    func previewRetryRecovers() {
        let viewModel = AuthViewModel()
        viewModel.form.email = "member@example.com"
        viewModel.previewScenario = .memberFailure
        viewModel.navigate(to: .memberChecking)
        viewModel.advancePreviewFlow(for: viewModel.navigationID)
        #expect(viewModel.screen == .memberFailure)
        viewModel.navigate(to: .memberChecking)
        viewModel.advancePreviewFlow(for: viewModel.navigationID)
        #expect(viewModel.screen == .challengerIntro)
        #expect(viewModel.form.email == "member@example.com")
    }

    @Test("Update preview completes download, verification and installation")
    func updatePreviewCompletes() {
        let viewModel = AuthViewModel()
        viewModel.navigate(to: .updateDownloading)
        for _ in 0..<20 {
            viewModel.advancePreviewFlow(for: viewModel.navigationID)
        }
        #expect(viewModel.downloadProgress == 1)
        #expect(viewModel.screen == .updateVerifying)
        viewModel.advancePreviewFlow(for: viewModel.navigationID)
        #expect(viewModel.screen == .updateReady)
        #expect(!viewModel.hasPendingPreviewStep)
        viewModel.navigate(to: .updateInstalling)
        viewModel.advancePreviewFlow(for: viewModel.navigationID)
        #expect(viewModel.screen == .updateComplete)
    }

    @Test("Cancelled preview work cannot move the new screen or restart a download")
    func cancelledPreviewCannotNavigate() {
        let viewModel = AuthViewModel()
        viewModel.navigate(to: .updateDownloading)
        let cancelledNavigation = viewModel.navigationID
        viewModel.navigate(to: .updateAvailable)
        viewModel.advancePreviewFlow(for: cancelledNavigation)
        #expect(viewModel.screen == .updateAvailable)
        #expect(viewModel.downloadProgress == 0)
    }

    @Test("All design screens are reachable while gallery snapshots stay still")
    func galleryCoversEveryScreen() {
        #expect(Set(AuthDesignPreview.all.map(\.screen)) == Set(AuthScreen.allCases))
        for preview in AuthDesignPreview.all {
            #expect(!preview.makeViewModel().playsPreviewFlow)
        }
    }
    #endif

    @Test("Email requires nonempty domain labels before requesting verification")
    func emailRequiresValidDomain() {
        let form = AuthFormState()
        for email in ["member@.", "member@example.", "member@.com", "member@@example.com"] {
            form.email = email
            #expect(!form.canRequestCode)
        }
        form.email = "member@example.com"
        #expect(form.canRequestCode)
    }

    @Test("Email submission is enabled by input while invalid addresses cannot send a code")
    func emailSubmissionValidatesBeforeSending() {
        let form = AuthFormState()
        #expect(!form.canSubmitEmailVerification)
        for email in ["member", "member@.", "member@example.", "   "] {
            form.email = email
            #expect(form.canSubmitEmailVerification)
            #expect(!form.requestVerificationCode())
            #expect(form.showsEmailError)
            #expect(form.emailVerification == .idle)
            #expect(!form.canRegister)
            #expect(!form.canResetPassword)
        }
        form.email = "member@example.com"
        #expect(!form.showsEmailError)
        #expect(form.requestVerificationCode())
        #expect(form.emailVerification == .sent)
        form.emailVerification = .verified
        #expect(!form.canSubmitEmailVerification)
        #expect(!form.requestVerificationCode())
        #expect(form.emailVerification == .verified)
    }

    @Test("Changing an email clears its displayed verification state")
    func changingEmailClearsVerification() {
        let form = AuthFormState()
        form.email = "member@example.com"
        form.emailVerification = .verified
        form.verificationCode = "123456"
        form.email = "other@example.com"
        #expect(form.emailVerification == .idle)
        #expect(form.verificationCode.isEmpty)
    }

    @Test("Registration requires both agreements and matching password requirements")
    func registrationRequirements() {
        let form = AuthFormState()
        form.name = "김유엠"
        form.nickname = "유엠"
        form.email = "member@example.com"
        form.emailVerification = .verified
        form.school = "가천대학교"
        form.password = "password1!"
        form.passwordConfirmation = "password1!"
        #expect(!form.canRegister)
        form.agreesToService = true
        form.agreesToPrivacy = true
        #expect(form.canRegister)
        form.passwordConfirmation = "different1!"
        #expect(!form.canRegister)
    }

    @Test("Whitespace-only identity fields cannot enable registration")
    func whitespaceIdentityIsRejected() {
        let form = AuthFormState()
        form.name = "   "
        form.nickname = "유엠"
        form.email = "member@example.com"
        form.emailVerification = .verified
        form.school = "가천대학교"
        form.password = "password1!"
        form.passwordConfirmation = "password1!"
        form.agreesToService = true
        form.agreesToPrivacy = true
        #expect(!form.canRegister)
    }

    @Test("Password input needs eight characters with two character classes")
    func passwordRequirements() {
        let form = AuthFormState()
        for password in ["short1!", "password", "12345678", "password "] {
            form.password = password
            form.passwordConfirmation = password
            #expect(!form.passwordsMatchRequirements)
        }
        form.password = "password1!"
        form.passwordConfirmation = "password1!"
        #expect(form.passwordsMatchRequirements)
    }
}

private final class StatusURLProtocol: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        guard let url = request.url, url.path == "/api/v1/system/status",
              request.httpMethod == "GET",
              request.value(forHTTPHeaderField: "Authorization") == nil else {
            client?.urlProtocol(self, didFailWithError: URLError(.badURL))
            return
        }
        let reply: (status: Int, json: String)
        switch url.host {
        case "offline.invalid": return fail(.notConnectedToInternet)
        case "interrupted.invalid": return fail(.networkConnectionLost)
        case "cancelled.invalid": return fail(.cancelled)
        case "dns.invalid": return fail(.cannotFindHost)
        case "timeout.invalid": return fail(.timedOut)
        case "http.invalid":
            reply = (503, #"{"success":false,"code":"SERVICE","message":"Unavailable"}"#)
        case "malformed.invalid":
            reply = (200, #"{"success":true,"result":{"inMaintenance":"no","current":null}}"#)
        case "missing-scope.invalid":
            reply = (200, #"{"success":true,"result":{"inMaintenance":true,"current":null}}"#)
        case "normal.invalid":
            reply = (200, #"{"success":true,"result":{"inMaintenance":false,"current":null}}"#)
        case "full.invalid":
            reply = (200, #"""
                {"success":true,"result":{"inMaintenance":true,"current":{"scope":"FULL"}}}
                """#)
        case "partial.invalid":
            reply = (200, #"""
                {"success":true,"result":{"inMaintenance":true,"current":{"scope":"PER_DOMAIN"}}}
                """#)
        default: return fail(.unsupportedURL)
        }
        let response = HTTPURLResponse(url: url, statusCode: reply.status, httpVersion: nil,
                                       headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(reply.json.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}

    private func fail(_ code: URLError.Code) {
        client?.urlProtocol(self, didFailWithError: URLError(code))
    }
}

private struct StatusTestTokenStore: TokenStore {
    func getAccessToken() async -> String? { "unused-test-token" }
    func getRefreshToken() async -> String? { nil }
    func save(accessToken: String, refreshToken: String) async throws {}
    func clear() async throws {}
}
