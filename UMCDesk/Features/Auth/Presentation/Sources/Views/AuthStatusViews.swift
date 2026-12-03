//
//  AuthStatusViews.swift
//  AuthPresentation
//
//  Created by euijjang97 on 10/10/26.
//

import UMCFoundation
import CoreDesignSystem
import CoreRouting
import SwiftUI

struct AuthStatusPage: View {
    let screen: AuthScreen
    @Bindable var viewModel: AuthViewModel

    var body: some View {
        VStack(spacing: UMCSpacing.value64) {
            AuthHeading(
                title: screen.copy.title,
                subtitle: screen.copy.subtitle,
                icon: screen.copy.icon,
                subtitleTypography: screen == .maintenance || screen == .updateAvailable ?
                    .title4Regular : .title3Regular
            )
            VStack(spacing: UMCSpacing.value24) {
                AuthStatusBanner(screen: screen)
                AuthStatusActions(screen: screen, viewModel: viewModel)
            }
        }
    }
}

private struct AuthStatusBanner: View {
    let screen: AuthScreen

    var body: some View {
        switch screen {
        case .memberFailure:
            AuthBanner(
                title: AppLocalization.string("잠시 후 다시 확인해 주세요."),
                message: AppLocalization.string("다시 확인하면 회원 정보 조회부터 이어서 진행할게요.")
            )
        case .sessionExpired:
            VStack(spacing: UMCSpacing.value20) {
                AuthBanner(
                    title: AppLocalization.string("저장한 프로젝트는 유지돼요."),
                    message: AppLocalization.string("같은 계정으로 로그인하면 저장한 기록을 다시 볼 수 있어요.")
                )
                AuthBanner(
                    title: AppLocalization.string("임시 내용은 유지되지 않아요."),
                    message: AppLocalization.string("저장하지 않은 초안과 외부 웹 로그인 세션은 정리돼요.")
                )
            }
        case .signupLoginFailure:
            AuthBanner(
                title: AppLocalization.string("회원가입을 다시 할 필요는 없어요."),
                message: AppLocalization.string("같은 로그인 방법을 선택하면 가입한 계정으로 이어서 진행할 수 있어요.")
            )
        case .maintenance:
            AuthBanner(
                title: AppLocalization.string("지금은 앱을 이용할 수 없어요."),
                message: AppLocalization.string("점검 종료 후 아래 버튼으로 다시 확인해 주세요.")
            )
        case .updateAvailable:
            AuthBanner(
                title: AppLocalization.string("업데이트 후 앱이 다시 시작돼요."),
                message: AppLocalization.string("진행 중인 작업을 저장한 뒤 업데이트해 주세요.")
            )
        case .updateDownloadError, .updateVerificationError, .updateInstallationError:
            AuthBanner(
                title: AppLocalization.string("업데이트를 완료하지 못했어요."),
                message: AppLocalization.string("같은 문제가 반복되면 고객센터에 문의해 주세요."),
                isError: true
            )
        case .withdrawalConfirmation:
            AuthBanner(
                title: AppLocalization.string("탈퇴하면 현재 계정이 삭제돼요."),
                message: AppLocalization.string("이 작업은 되돌릴 수 없어요."), isError: true
            )
        default:
            EmptyView()
        }
    }
}

private struct AuthStatusActions: View {
    let screen: AuthScreen
    @Bindable var viewModel: AuthViewModel

    var body: some View {
        VStack(spacing: UMCSpacing.value16) {
            switch screen {
            case .offline, .statusCheckFailed:
                AuthButton(title: AppLocalization.string("다시 확인")) {
                    if viewModel.repository != nil { Task { await viewModel.checkStatus() } }
                    else { viewModel.navigate(to: .sessionChecking) }
                }
                AuthButton(title: AppLocalization.string("고객센터 문의"), kind: .tertiary) {
                    openWindow(id: DeskWindow.support)
                }
            case .loginFailure:
                AuthButton(title: AppLocalization.string("다시 확인")) {
                    viewModel.navigate(to: .emailLogin)
                }
                AuthButton(title: AppLocalization.string("다른 로그인 방법 선택"), kind: .secondary) {
                    viewModel.navigate(to: .loginSelection)
                }
                AuthButton(title: AppLocalization.string("고객센터 문의"), kind: .tertiary) {
                    openWindow(id: DeskWindow.support)
                }
            case .memberFailure:
                AuthButton(title: AppLocalization.string("회원 정보 다시 확인")) {
                    if let refresh = viewModel.onMemberRefresh {
                        viewModel.perform {
                            try await refresh()
                            if viewModel.linkedCode { viewModel.navigate(to: .challengerComplete) }
                        }
                    } else { viewModel.navigate(to: .memberChecking) }
                }
                if viewModel.repository != nil {
                    AuthButton(title: AppLocalization.string("로그아웃"), kind: .secondary) {
                        viewModel.navigate(to: .logoutConfirmation)
                    }
                } else {
                    AuthButton(title: AppLocalization.string("로그인으로 돌아가기"), kind: .secondary) {
                        viewModel.navigate(to: .emailLogin)
                    }
                    AuthButton(title: AppLocalization.string("다른 로그인 방법"), kind: .tertiary) {
                        viewModel.navigate(to: .loginSelection)
                    }
                }
            case .sessionExpired:
                AuthButton(title: AppLocalization.string("다시 로그인")) {
                    viewModel.navigate(to: .loginSelection)
                }
            case .signupComplete, .challengerPending:
                AuthButton(title: AppLocalization.string("확인")) {
                    if let refresh = viewModel.onMemberRefresh {
                        viewModel.perform { try await refresh() }
                    } else { viewModel.navigate(to: .loginSelection) }
                }
            case .signupLoginFailure, .passwordResetComplete:
                AuthButton(title: AppLocalization.string("로그인으로 이동")) {
                    viewModel.navigate(to: .emailLogin)
                }
            case .maintenance:
                AuthButton(title: AppLocalization.string("점검 상태 다시 확인")) {
                    if viewModel.repository != nil { Task { await viewModel.checkStatus() } }
                    else { viewModel.navigate(to: .sessionChecking) }
                }
            case .updateAvailable:
                AuthButton(title: AppLocalization.string("지금 업데이트")) {
                    viewModel.navigate(to: .updateDownloading)
                }
                AuthButton(title: AppLocalization.string("나중에"), kind: .secondary) {
                    viewModel.navigate(to: .loginSelection)
                }
            case .updateDownloadError, .updateVerificationError:
                AuthButton(title: AppLocalization.string("다시 다운로드")) {
                    viewModel.navigate(to: .updateDownloading)
                }
                AuthButton(title: AppLocalization.string("나중에"), kind: .secondary) {
                    viewModel.navigate(to: .loginSelection)
                }
                AuthSupportButton()
            case .updateInstallationError:
                AuthButton(title: AppLocalization.string("앱 다시 시작")) {
                    viewModel.navigate(to: .loginSelection)
                }
                AuthSupportButton()
            case .logoutConfirmation, .withdrawalConfirmation:
                HStack(spacing: UMCSpacing.value12) {
                    AuthButton(title: AppLocalization.string("취소"), kind: .secondary) {
                        viewModel.cancelAccountAction()
                    }
                    AuthButton(
                        title: screen == .logoutConfirmation
                            ? AppLocalization.string("로그아웃") : AppLocalization.string("회원 탈퇴"),
                        kind: screen == .logoutConfirmation ? .primary : .destructive
                    ) {
                        viewModel.confirmAccountAction()
                    }
                }
            default:
                EmptyView()
            }
        }

    }

    @Environment(\.openWindow) private var openWindow
}

struct AuthChallengerIntro: View {
    let screen: AuthScreen
    @Bindable var viewModel: AuthViewModel
    @State private var showsWebsiteNotice = false

    var body: some View {
        VStack(spacing: UMCSpacing.value64) {
            AuthHeading(
                title: screen.copy.title,
                subtitle: screen.copy.subtitle
            )
            VStack(spacing: UMCSpacing.value24) {
                AuthBanner(
                    title: AppLocalization.string("기존 챌린저라면?"),
                    message: AppLocalization.string(
                        "운영진에게 발급받은 6자리 코드를 등록해 주세요.\n등록 후에도 최종 승인이 필요할 수 있어요.")
                )
                VStack(spacing: UMCSpacing.value16) {
                    AuthButton(title: AppLocalization.string("UMC 챌린저 인증하기")) {
                        viewModel.navigate(to: .challengerCode)
                    }
                    AuthButton(title: AppLocalization.string("UMC 홈페이지"), kind: .brand) {
                        showsWebsiteNotice = true
                    }
                    HStack(spacing: UMCSpacing.value12) {
                        AuthButton(title: AppLocalization.string("로그아웃"), kind: .secondary) {
                            viewModel.navigate(to: .logoutConfirmation)
                        }
                        AuthButton(title: AppLocalization.string("회원 탈퇴"), kind: .destructiveQuiet)
                        {
                            viewModel.navigate(to: .withdrawalConfirmation)
                        }
                    }
                    if viewModel.entry == .challenger, let close = viewModel.onCloseAccount {
                        AuthButton(title: authLocalized("마이페이지로 돌아가기"), kind: .tertiary) {
                            close()
                        }
                    }
                    AuthSupportButton()
                }
            }
        }
        .alert(AppLocalization.string("홈페이지 연결 준비 중"), isPresented: $showsWebsiteNotice) {
            Button(AppLocalization.string("확인"), role: .cancel) { }
        }
    }
}

struct AuthChallengerCode: View {
    let screen: AuthScreen
    @Bindable var viewModel: AuthViewModel
    @FocusState private var focusedField: AuthField?

    var body: some View {
        @Bindable var form = viewModel.form
        VStack(spacing: UMCSpacing.value64) {
            AuthHeading(
                title: screen.copy.title,
                subtitle: screen.copy.subtitle
            )
            VStack(spacing: UMCSpacing.value24) {
                VStack(alignment: .leading, spacing: UMCSpacing.value20) {
                    AuthTextField(
                        AppLocalization.string("챌린저 코드"),
                        placeholder: AppLocalization.string("6자리 코드를 입력해 주세요."),
                        text: $form.challengerCode, field: .challengerCode, focus: $focusedField,
                        showsClear: screen == .challengerCodeError &&
                            focusedField == .challengerCode
                    )
                    if screen == .challengerCodeError {
                        AuthBanner(
                            title: AppLocalization.string("이미 사용된 챌린저 코드예요."),
                            message: AppLocalization.string(
                                "운영진에게 코드를 확인해 주세요.\n다른 코드를 받았다면 다시 입력할 수 있어요."),
                            isError: true
                        )
                    } else {
                        Text(AppLocalization.string("이름, 학교는 회원가입 때 입력한 정보와 일치해야 해요."))
                            .umcTypography(.headlineRegular)
                            .foregroundStyle(UMCColor.Semantic.textNeutralWeak500)
                    }
                }
                VStack(spacing: UMCSpacing.value16) {
                    AuthButton(
                        title: screen == .challengerCodeError
                            ? AppLocalization.string("다시 입력") : AppLocalization.string("코드 인증")
                    ) {
                        if screen == .challengerCodeError {
                            form.challengerCode = ""
                            form.initialFocus = .challengerCode
                            viewModel.navigate(to: .challengerCode)
                        } else {
                            viewModel.submitChallenger()
                        }
                    }
                    .disabled(screen == .challengerCode && !isValidCode)
                    AuthButton(
                        title: screen == .challengerCodeError
                            ? AppLocalization.string("뒤로") : AppLocalization.string("취소"),
                        kind: .secondary
                    ) { viewModel.navigate(to: .challengerIntro) }
                    if screen == .challengerCodeError {
                        AuthSupportButton()
                    }
                }
            }
        }
        .onSubmit { if isValidCode { viewModel.submitChallenger() } }
        .onAppear { focusedField = form.initialFocus }
    }

    private var isValidCode: Bool {
        viewModel.form.challengerCode.count == 6 &&
            viewModel.form.challengerCode.unicodeScalars.allSatisfy {
                CharacterSet.alphanumerics.contains($0) && $0.isASCII
            }
    }
}

struct AuthVerificationStatus: View {
    let screen: AuthScreen
    @Bindable var viewModel: AuthViewModel

    var body: some View {
        VStack(spacing: UMCSpacing.value64) {
            AuthHeading(
                title: screen.copy.title,
                subtitle: screen.copy.subtitle
            )
            VStack(spacing: UMCSpacing.value20) {
                AuthSteps(titles: titles, completedCount: completedCount)
                if screen == .challengerComplete {
                    AuthButton(title: AppLocalization.string("시작하기")) {
                        if let refresh = viewModel.onMemberRefresh {
                            viewModel.perform { try await refresh() }
                        } else { viewModel.navigate(to: .loginSelection) }
                    }
                } else {
                    AuthBanner(
                        title: AppLocalization.string("확인이 끝나면 자동으로 다음 화면으로 이동해요."),
                        symbol: "info.circle"
                    )
                }
            }
        }
    }

    private var completedCount: Int {
        switch screen {
        case .memberChecking: 1
        case .challengerComplete: 3
        default: 0
        }
    }

    private var titles: [String] {
        switch screen {
        case .memberChecking:
            [
                AppLocalization.string("계정 로그인 완료"), AppLocalization.string("회원 정보 확인 중"),
                AppLocalization.string("UMC 인증 확인"),
            ]
        case .challengerChecking:
            [
                AppLocalization.string("챌린저 코드 확인"), AppLocalization.string("회원 정보 재확인"),
                AppLocalization.string("UMC 승인 상태 확인"),
            ]
        case .challengerComplete:
            [
                AppLocalization.string("챌린저 코드 등록 완료"), AppLocalization.string("회원 정보 확인 완료"),
                AppLocalization.string("UMC 승인 확인 완료"),
            ]
        default:
            [
                AppLocalization.string("로그인 상태 확인 중"), AppLocalization.string("회원 정보 확인"),
                AppLocalization.string("UMC 인증 확인"),
            ]
        }
    }
}
