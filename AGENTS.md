# AGENTS.md

UMC Desk는 UMC 활동과 운영 업무를 지원하는 SwiftUI 기반 macOS 앱이다.

첫 구현은 Figma 시안을 기준으로 한다. 사용자가 앱을 검토한 뒤 지시한 개선은 해당 범위에서 기존 시안보다 우선한다.
디자인 작업에서 필요한 기능이 현재 스킬에 없으면 `skills find`로 찾는다. 출처·원문·의존성을 확인한 뒤
적합한 스킬을 **지금 작업하는 도구에** 설치하고(설치 명령은 아래 «도구별 지침»), 해당 작업에 적용한
기준을 SecondBrain 스킬 가이드에 기록한다.

## 도구별 지침 (Claude Code · Codex 공용)

이 저장소의 에이전트 지침은 **`AGENTS.md` 한 파일**로 관리하고 Claude Code와 Codex가 같이 읽는다.
`.claude/`·`.codex/`·`.agents/`는 `.gitignore` 대상이라 저장소에 커밋되는 지침은 이 파일뿐이다.
따라서 규칙을 바꿀 때는 이 파일만 고치고, 도구 한쪽에만 맞춘 사본을 만들지 않는다.

**아래 «절대 규칙»과 아키텍처·코딩 스타일·에러 처리·빌드·Git/PR·협업 규약은 도구와 무관하게 똑같이
적용한다.** 도구마다 다른 것은 *위임·스킬·전역 규칙 파일의 위치*뿐이므로, 지금 쓰는 도구의 블록만
골라 따르고 다른 블록은 무시한다.

### Claude Code에서 작업할 때

- 전 프로젝트 공통 규칙은 `~/.claude/CLAUDE.md`에 있다. 모델·effort 배정표와 SecondBrain 기록 규칙,
  디자인 스킬 라우팅은 그 파일을 기준으로 한다.
- 위임은 `Agent` 도구로 하고 호출마다 `model`·`effort`를 명시한다(`CLAUDE_CODE_SUBAGENT_MODEL=inherit`
  때문에 생략하면 메인 세션 모델을 그대로 물려받는다). 역할 에이전트는 `~/.claude/agents/`의
  `ios-architect`(설계·난제) · `jeong-ios-dev`(구현) · `jihoon-reviewer`(코드 리뷰) ·
  `soyeon-ui-review`(디자인 시스템 감사) · `haeun-designer`(비주얼 방향) · `junho-pm`(이슈·PRD) ·
  `seyoon-docs-writer`(문서)를 쓴다.
- 프로젝트 스킬은 `.claude/skills/`에서 읽는다. 이슈·PR·배포는 `create-issue` · `create-pr` ·
  `deploy-testflight` · `deploy-release` 스킬을 쓰고, 아래 Git 규약을 손으로 다시 적지 않는다.
- 빌드·테스트는 `Bash`로 저장소 루트의 `make` 명령을 실행한다. macOS 앱이므로 iOS 시뮬레이터 도구는
  쓰지 않는다.

### Codex에서 작업할 때

- 전 프로젝트 공통 규칙은 `~/.codex/AGENTS.md`에 있다. 모델·추론 강도 배정과 SecondBrain 기록 규칙,
  디자인 스킬 라우팅은 그 파일을 기준으로 한다.
- 위임할 때는 `fork_turns="none"`과 해당 작업의 `model`·`reasoning_effort`를 명시한다. 역할 고정
  에이전트가 맞지 않으면 `default` 에이전트에 모델·강도와 역할 지침을 함께 전달한다.
- 프로젝트 스킬은 `.agents/skills/`에서 읽는다(`.claude/skills/`가 같은 디렉터리를 심볼릭 링크로
  가리키므로 두 도구가 같은 스킬을 공유한다). 이슈·PR·배포 스킬 이름은 Claude Code와 같다.
- 빌드·테스트는 셸에서 저장소 루트의 `make` 명령을 실행한다.

### 두 도구를 같이 쓸 때

- 새 스킬은 두 도구에 함께 설치해 어긋나지 않게 한다:
  `skills add <owner/repo> --skill <name> -a claude-code,codex -g -y`.
  한쪽에만 설치했으면 그 사실과 설치한 도구를 보고한다.
- 한 도구에서 정한 설계·결정·검증 결과는 **SecondBrain 문서 지도에 반영해** 다른 도구가 이어받게 한다.
  대화 이력은 공유되지 않으므로, 문서에 남기지 않은 결정은 없는 것으로 취급한다.
- 같은 이슈를 두 도구에서 동시에 작업하지 않는다. 브랜치·PR 규약(«절대 규칙» 9번)은 어느 도구로
  작업하든 동일하다.
- 보관함의 `저장소/docs/Codex/` 경로는 이관 당시의 폴더 이름이다. Codex 전용 문서가 아니라 두 도구가
  같이 보는 개발 가이드이므로, 경로 이름 때문에 건너뛰지 않는다.

## 작업을 시작할 때

1. SecondBrain의 [UMC Desk 문서 지도](obsidian://open?vault=SecondBrain&file=20_Notes%2Fumc%2FmacOS%2FUMC%20Desk%20GitHub%2FUMC%20Desk%20%EB%AC%B8%EC%84%9C%20%EC%A7%80%EB%8F%84.md)를 먼저 연다. 이 Mac의 보관함은
   `~/Library/Mobile Documents/iCloud~md~obsidian/Documents/SecondBrain/`에 있고,
   문서 지도는 `20_Notes/umc/macOS/UMC Desk GitHub/UMC Desk 문서 지도.md`이다.
2. 지도에서 해당 탭의 현행 설계·결정 이력, 디자인·개발 가이드를 읽고 대상 브랜치의 코드·테스트와 대조한다.
   기능 기획·API·권한 작업은 서버 조회 가이드와 실제 서버 계약도 확인한다.
3. 화면·컴포넌트·사용법·권한·API·기획이 달라지면 같은 작업에서 보관함의 해당 절과 색인을 갱신한다.
   날짜와 코드 커밋·파일 또는 PR을 근거로 기록하고, 기획과 구현·검증·출시 상태를 구분한다.
   홈·활동은 결정 이력, 공지는 구현 명세, 스레드는 기준 설계에 변경 이유와 근거를 남긴다.
   스레드의 Figma 시안만 바뀐 경우에도 적용한다.
4. 서버 전달 명세·기능 설계·PRD·구현 계획은 지도에서 해당 분류로 이동해 작성한다.
   기존 문서의 제목·양식과 보관함 `CLAUDE.md`의 템플릿 규칙을 따른다.
   보관함을 열 수 없으면 그 사실과 갱신 대상을 보고하고 [이관 시점 기록](https://github.com/UMC-PRODUCT/umc-product-macOS/tree/f10e5f059cbbb6d40ff9e6da24cdebb0175a74b6/docs)과 작업 소스를 확인한다.

홈 대시보드를 변경할 때는 문서 지도에 연결한 **홈 대시보드 기능 설계와 구현 지시**와
**홈 대시보드 디자인 명세**를 먼저 최신화한다. 에이전트에게 두 원본 경로, 변경할 파일과
유지할 계약, 화면 상태·검증·완료 기준을 전달한 뒤 구현한다. 구현 중 달라진 결정과 PR의
실제 검증 결과를 같은 작업에서 두 명세와 문서 지도에 반영한다.
macOS UI 작업은 보관함의 **macOS 화면 디자인 원칙과 검수 기준**에서 정렬·버튼·이미지 비중·
상태 전환 기준을 확인한다. 작업에 맞춰 macOS 컨트롤·SwiftUI·모션 스킬을 선택하고
Light/Dark·좁은 창·확대 글꼴·동작 줄이기에서 변경한 화면을 검수한다.

## 아키텍처 한눈에

- **macOS Figma 기준 파일**: https://www.figma.com/design/kM8a1siXgusAVRRgyUZ15U/UMC-Mac-OS
  UI·디자인 시스템 작업은 이 파일의 최신 Variables를 확인한다.
  `UMC Color`의 `Light`·`Dark`를 모두 반영하고, `Custom/Background`는 macOS 화면 배경에 사용한다.
  Primitive도 모드별 값이 달라지므로 고정 색상이 필요한 외부 브랜드에는 직접 적용하지 않는다.
  변수 값과 함께 노드의 `explicitVariableModes` 및 모드 상속도 확인한다.
  로그인·회원가입의 `Login/Left Panel`은 화면이 Dark여도 Light 모드를 유지한다.

**Feature-Based Modular + Clean Architecture + Observation**

```
View ←→ ViewModel(@Observable) → UseCase(Protocol) → Repository → DataSource
                                    ↑  DIContainer가 Protocol 구현체 주입
```

- **모듈 의존성은 Presentation → Domain ← Data**. UseCase는 Domain의 Repository Protocol에 의존하고 Data가 구현한다 (DIP).
- **Router 설계 원칙**: AppRouter(모듈 간/딥링크) + Feature Router(내부 화면), Tab별 독립 `NavigationStack`.

## 절대 규칙 (항상 적용)

이 항목들은 위반 시 컴파일 에러·런타임 크래시·리뷰 반려로 이어지므로 **예외 없이 지킵니다.**

1. **상태 관리는 `@Observable` 매크로만** — `@StateObject`/`@ObservedObject`/`@Published` 금지.
   예외: 앱 생명주기 전역 관리자(`AppFlowViewModel`). View는 `@State private var viewModel` 패턴.
2. **서버 응답 정수는 전 레이어 `String` 통일** — 서버가 모든 정수를 String으로 직렬화하는 경우.
   Response DTO·Domain Model·Repository Protocol 파라미터까지 `String`. Int 변환은 연산 시점에만.
   실제 wire 타입은 엔드포인트별 서버 코드로 확인한다. String 식별자는 `decodeFlexibleString` 계열로 읽는다.
3. **Response DTO는 synthesized Codable 금지** — custom `init(from:)` + `encode(to:)` 필수.
   정수 필드는 `decode(Int.self)` 직접 호출 금지 → `UMCFoundation`의 flexible decoding 헬퍼 사용.
   (Request/Encodable DTO는 제외 — Int 그대로 OK)
4. **모듈 간 노출 타입은 `public`** — Domain Model의 프로퍼티/이니셜라이저에 `public` 필수.
5. **Mock 데이터는 `#if DEBUG` 가드** — 정식 릴리스 빌드 미포함.
   일반 앱의 **보기 → 데이터 미리보기**에는 세션 전용 로컬 예시 데이터를 포함한다.
   이 메뉴의 저장소·권한·위치·네트워크 처리는 실제 계정과 격리한다(#162).
   승인된 인증 디자인·타이포·흐름 프리뷰만 `#if DEBUG || UMC_PRERELEASE`를 사용한다.
   `UMC_PRERELEASE`는 프로젝트 생성 시 `TUIST_PRERELEASE=1`로 켜며 일반 Mock에 확대하지 않는다.
6. **Network Router에 인라인 딕셔너리 금지** — 파라미터는 Query/Body DTO로 캡슐화.
7. **식별자에 의미 없는 숫자 접미사 금지** — `text1`/`btn2Color` 등 금지, 역할이 드러나는 이름 부여.
8. **커밋·PR·이슈에 AI 작성 흔적(attribution) 절대 금지** — 커밋 메시지의 `Co-Authored-By` 라인,
   PR·이슈 제목/본문의 `🤖 Generated with [Claude Code](...)`·`🤖 Generated with [Codex](...)` 푸터 등
   AI가 작성했음을 드러내는 문구 일체 추가 금지. 어느 도구로 작업했는지도 적지 않는다.
9. **작업 브랜치명은 `{타입}/{이슈번호}` — 이슈를 먼저 만들고 그 번호를 쓴다.**
   타입은 이슈 템플릿과 1:1로 맞춘다: `feat` · `bug` · `design` · `refac` · `docs` · `chore`.
   (예: `docs/1203`, `feat/1195`) 설명형 브랜치명(`docs/repo-rename-links` 등) 금지.
   - 대응 이슈가 없으면 **브랜치를 만들기 전에 이슈부터 생성**한다 (제목 접두사·라벨·Type·Priority/Effort까지 채워서 — 상세: 보관함의 Git Workflow 가이드).
   - **PR 제목은 `{이모지} [Type] {작업 내용} (#이슈번호)`** — 분류는 반드시 `[대괄호]`, 끝에 이슈번호.
     (예: `✨ [Feat] 명함 도메인 계층 — MyCard · 명함첩 · 교환 세션 UseCase (#1194)`)
     **이슈 제목 형식(`📄 Docs: …` — 콜론)을 PR 제목에 쓰지 않는다.** `[Docs]:`처럼 대괄호 뒤 콜론도 금지.
     (이모지·Type 매핑표: 보관함의 Git Workflow 가이드)
   - **PR 생성 시 Assignee 와 라벨을 반드시 지정한다** — `gh pr create` 에 `--assignee "@me"` 와
     `[Type]` 대응 라벨(`--label ":page_facing_up: Docs"` 등)을 같이 넘긴다. 나중에 붙이지 않는다.
     (라벨명은 `gh label list` 출력과 정확히 일치해야 하며, 누락 시 `gh pr edit <번호> --add-assignee --add-label` 로 보정)
   - **PR 본문은 `.github/pull_request_template.md` 섹션 구조를 그대로 따른다.**
     임의 목차(`## 무엇을`·`## 검증` 등) 금지. `Closes #이슈번호`는 `## 🔗 관련 이슈` 섹션에 넣는다.
     ⚠️ `gh pr create --body "..."`는 템플릿을 불러오지 않는다 — 템플릿을 복사해 채운 뒤
     `--body-file`로 넘길 것. (섹션 표·예시: 보관함의 Git Workflow 가이드 "PR 본문 형식")
   - 이미 푸시한 브랜치명을 고쳐야 하면 GitHub 브랜치 rename API는 **열려 있던 PR을 닫아버리므로**, rename 후 새 PR을 만들고 닫힌 PR에 후속 PR 번호를 코멘트로 남긴다.
   - 배포 브랜치는 예외: `testFlight/{번호}` · `release/{번호}` ·
     `prerelease/{앱버전}/{빌드번호}` (배포 번호이며 이슈번호 아님).
   - macOS 프리배포는 승인·병합된 `origin/develop`에서 위 `prerelease/` 브랜치를 만들어
     직접 푸시하면 Xcode Cloud가 시작한다. 별도 `prerelease` 대상 PR은 만들지 않는다.
     앱버전은 소스의 `MARKETING_VERSION`과 일치하고 빌드번호는 양의 정수여야 한다.

10. **macOS 체크박스는 공통 `UMCCheckboxStyle` 사용** — `CoreUIComponents`의
    `Toggle(...).toggleStyle(UMCCheckboxStyle())`를 사용하고 Feature 전용 스타일을 중복 구현하지 않는다.
    앱 루트에 기본 스타일을 지정하며 독립 Preview에서도 같은 스타일을 적용한다.
    체크·해제 시 SF Symbol의 `.replace.magic(fallback: .replace)` 전환을 적용한다.
    `accessibilityReduceMotion`이 켜지면 애니메이션을 끄고, 키보드 조작과 VoiceOver 체크 상태를 유지한다.

11. **SF Symbol은 코드로, Figma 이미지 에셋은 PDF로 사용** — SF Symbol을 이미지로 내보내지 않고
    `Image(systemName:)`으로 사용한다. 배경·레이어·여백은 SwiftUI의 `Circle`·`ZStack`·`padding`으로
    구성하고, 디자인 토큰과 Light·Dark 모드를 반영한다.
    사진을 포함해 Figma에서 내려받는 앱 이미지 에셋은 PNG 대신 PDF로 Export한다.
    원본이 벡터면 벡터 정보를 유지하고 Asset Catalog의 `preserves-vector-representation`을 켠다.
    PNG의 확장자만 PDF로 바꾸지 않는다. AppIcon·문서·스크린샷·DMG 그래픽은 각 용도에 맞는 포맷을 따른다.
    UI 검증용 스크린샷·화면 녹화는 저장소 안에 저장하거나 Git에 추가하지 않는다.
    캡처가 필요하면 `/tmp` 등 저장소 밖의 임시 디렉터리를 사용한다.

12. **`GeometryReader` 사용 금지** — 화면·컴포넌트의 크기 계산과 배치를 위해 사용하지 않는다.
    `background`·`overlay`에 숨겨 크기를 측정하는 방식도 금지한다. 창·스크롤 컨테이너에
    상대적인 크기는 `containerRelativeFrame`을 우선하고, SwiftUI 기본 레이아웃과
    `frame`·정렬·스크롤 API를 함께 사용한다. 기본 API로 표현하기 어려운 배치에만
    `Layout` 프로토콜의 제안 크기와 하위 뷰 배치를 사용한다. 측정값을
    `State`·`Binding`·`PreferenceKey` 등으로 전달한 뒤 다시 프레임에 반영하는 우회도 금지한다.
    지원 컨테이너와 예시는 [디자인 시스템 가이드](obsidian://open?vault=SecondBrain&file=20_Notes%2Fumc%2FmacOS%2FUMC%20Desk%20GitHub%2F%EC%A0%80%EC%9E%A5%EC%86%8C%2Fdocs%2FCodex%2Fdesign-system.md)를 따른다.

13. **공지 탭을 개선할 때는 같은 작업에서 보관함의 [공지 탭 구현 명세](obsidian://open?vault=SecondBrain&file=20_Notes%2Fumc%2FmacOS%2FUMC%20Desk%20GitHub%2F%EC%A0%80%EC%9E%A5%EC%86%8C%2Fdocs%2Fspecs%2F%EA%B3%B5%EC%A7%80_%EA%B3%B5%EC%A7%80%20%ED%83%AD_%EA%B5%AC%ED%98%84%EB%AA%85%EC%84%B8.md)도 갱신한다.**
    화면·문구·조작 흐름·목록 필터·권한·API 계약 중 바뀐 내용을 해당 절에 반영한다.
    공통 모듈을 수정해 공지 탭 동작이 달라지는 경우에도 적용한다.
14. **우측 상단 도구 버튼과 패널은 사용자가 직접 변경을 지시할 때만 수정한다.**
    실데이터·데이터 미리보기와 매칭 현황 별도 창 모두에 적용한다. 변경 범위와 원본은
    [우측 상단 도구 버튼과 패널](obsidian://open?vault=SecondBrain&file=20_Notes%2Fumc%2FmacOS%2FUMC%20Desk%20GitHub%2F%EC%A0%80%EC%9E%A5%EC%86%8C%2Fdocs%2FCodex%2Fdesign-system.md)을 따른다.

## 코딩 스타일 (요약)

- 들여쓰기 4 spaces(탭 금지) · 줄 길이 최대 99자 · 외부 불필요 상태는 `private`
- View 내부 전용 상수는 `fileprivate enum Constants`
- 약어 금지(`id`/`URL`/`API` 등 도메인 표준만 허용) · 타입명을 이름에 박지 않기
- MARK: `// MARK: - Property` / `// MARK: - Body` / `// MARK: - Function`
- 작성자 표기는 `euijjang97` 로 통일 — 소스 파일 헤더는 `//  Created by euijjang97 on {날짜}.`,
  스크립트(`.sh`/`.py`/`Makefile`/워크플로 `.yml`)는 같은 블록을 `#` 주석으로,
  문서(`.md`)·위키의 작성자 필드는 `제옹(euijjang97)`

## 에러 처리 (요약)

- **Loadable** (`.idle/.loading/.loaded/.failed`): 화면 내 인라인 상태 (리스트 로딩, 도메인 에러, 검증 실패)
- **ErrorHandler 설계 원칙**: 흐름 중단형 전역 Alert (세션 만료, 권한, 네트워크 오류)
- **AlertPrompt 설계 원칙**: 확인/취소 다이얼로그 (파괴적 작업, 분기점) — `.alertPrompt(item:)`
- 공통 에러 타입과 표시 API는 작업 브랜치에서 정의와 호출부를 확인한다.

## 빌드 명령 (요약)

```bash
# 저장소 루트 Makefile이 UMCDesk/로 위임한다
make bootstrap  # 최초 1회: mise로 고정 Tuist 설치
make install    # 패키지 설치
make generate   # 워크스페이스 생성
make open       # Xcode 열기(워크스페이스가 없으면 생성)
make test       # 앱·Core 테스트
make test SCHEME=AuthPresentation  # 인증 화면 테스트
make doctor     # 환경 진단
```

- Tuist 버전은 `UMCDesk/mise.toml` (`4.208.0`) 로 고정

## 참고 문서

문서 지도의 개발 규약에서 빌드·아키텍처·네트워크·DTO·코딩 스타일·Git·PR 리뷰 지침을 찾는다.
UI 작업은 디자인 시스템, 도구 패널, 입력 가이드와 Apple 프레임워크 인덱스를 확인한다.
SwiftUI·App Intents 코드를 작성하거나 리뷰할 때는 해당 Apple 스킬팩도 읽는다.
홈 아케이드는 첫 부두 설계와 게임별 검수 기준을 확인한다.

백엔드(서버) — **기능을 기획하거나 API를 붙이기 전에 먼저 연다**:

| 대상 | 위치 | 언제 참고하나 |
|------|------|--------------|
| 서버 레포 | https://github.com/UMC-PRODUCT/umc-product-server | 기능 기획 단계의 서버 현황 파악, API 엔드포인트·요청/응답 스펙 확인, 권한 규칙 확인, 에러 코드 조회, macOS DTO와 실제 응답이 어긋날 때 원인 추적 |

**상세 내비게이션은 보관함의 서버 레포 참고 가이드** — 도메인 패키지 매핑, 조회 명령어,
확인된 경로·권한 규약이 정리돼 있다. 서버 관련 작업을 시작할 때 그 파일을 먼저 읽는다.

- 조회 수단: `gh` CLI(`gh api "repos/UMC-PRODUCT/umc-product-server/contents/{경로}" --jq '.content' | base64 -d`).
  클론하지 않고 필요한 파일만 읽는다.
- **읽기 전용으로만 사용** — 서버 레포에 커밋·PR·이슈를 만들지 않는다(메인테이너가 명시적으로 지시한 경우 제외).
- **스펙 추측 금지** — 필드명·타입·nullable 여부는 서버의 컨트롤러/DTO 실제 코드로 확인한 뒤
  macOS Response DTO에 반영한다(절대 규칙 #2·#3과 함께 적용).
- **권한 규칙도 추측하지 않는다** — "이 역할이면 다 되겠지"로 화면을 분기하지 말고
  서버 저장소의 `docs/guides/프로젝트_권한_정책.md` 와 서버가 제공하는 capability API를 확인한다.
  기획 문서에 권한 서술을 쓸 때도 같은 기준을 적용한다.

## 다른 팀과의 협업 — 담당자 확인 후 사용자에게 보고

- **담당자·책임 범위의 기준은 [UMC PRODUCT Handbook](https://github.com/UMC-PRODUCT/umc-product-handbook)** 이다.
  다른 팀의 도움이나 설정·API·디자인·배포 변경이 필요하면 `README.md`와
  [`ownership-registry.md`](https://github.com/UMC-PRODUCT/umc-product-handbook/blob/main/ownership-registry.md)의
  최신 내용을 `gh api`로 먼저 확인한다. handbook은 필요한 파일만 읽기 전용으로 조회한다.
- **플랫폼 팀 관련 작업은 [공통 엔진 도메인 책임 범위 가이드](https://app.notion.com/p/makeus-challenge/3f2b57f4596b806f9532f2e82f73f15c?source=copy_link)도 함께 참고한다.**
  handbook에서 팀 DRI·조직 역할을, 엔진 가이드에서 알림·채팅·Form·인증인가의 상세 책임 경계와
  문제별 우선 확인 담당을 확인한다. Platform은 공통 처리 엔진을, 목적팀은 제품별 사용 정책을 맡는다.
  Notion에 접근할 수 없으면 [저장된 복사본](obsidian://open?vault=SecondBrain&file=20_Notes%2Fumc%2FmacOS%2FUMC%20Desk%20GitHub%2F%EC%A0%80%EC%9E%A5%EC%86%8C%2Fdocs%2FCodex%2Fplatform-domain-ownership.md)을 읽는다.
  복사본은 2026-10-10 사용자 제공 본문 기준이며, 최신본을 확인하지 못했으면 그 사실을 명시한다.
  책임 범위를 현재 구현·출시 상태로 해석하지 않는다. API 계약·제공 여부는 실제 서버 코드로 확인하고,
  확인되지 않은 작업 상태·담당자·일정은 추측하지 않는다.
- **어느 팀의 누구에게 전달할지 스스로 파악해 사용자에게 알려준다.**
  담당 팀·담당자 닉네임·역할, 요청할 작업과 이유, 관련 이슈·API·설정 및 근거 링크를 제시한다.
  사용자가 원하면 그대로 전달할 수 있는 요청 문안을 작성한다.
- **이슈는 웹 폼·CLI 모두 실제 `.github/ISSUE_TEMPLATE/*.yml`을 읽고 작성한다.**
  `서버 지원 상태`와 `서버 확인 근거 및 협업 전달` 항목을 포함하고, 서버 미지원·변경·미확인 시
  부족한 요구사항·담당 팀·담당자 닉네임과 역할·요청 내용·근거를 기록한다.
  협업이 필요 없으면 확인 근거와 이유를 적는다. 스킬에 복사된 예시보다 실제 양식을 우선한다.
- 팀 DRI의 책임 범위와 챕터 리드의 기술 기준 역할을 구분한다. 한 사람이 여러 역할을 맡아도
  이번 요청이 어느 역할에 해당하는지 명시한다. 공통 인증·API 계약과 인프라 설정처럼 책임이
  나뉘는 작업은 각 담당자에게 요청할 부분을 구분한다.
- 세부 실행 담당자가 확인되지 않으면 해당 팀 DRI에게 담당자 연결을 요청하도록 안내한다.
  `TBD`인 담당자·연락처·일정은 추측하지 않는다. 담당 팀 자체가 불명확하거나 접근할 수 없으면
  handbook의 문의 경로(`총괄단-문의`, `@UMC PRODUCT 총괄단`)를 안내한다.
- handbook에 이름이 있다는 사실을 새 작업의 수락·착수·기한 확정으로 해석하지 않는다.
  실제 전달·합의가 필요한 내용은 사용자에게 정리해 보고하고, 동료에게 메시지를 보내는 행동은
  사용자가 명시적으로 요청했을 때만 수행한다.
