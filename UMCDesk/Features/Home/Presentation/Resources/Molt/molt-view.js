"use strict";

const jobs = {
    "검사": [
        "직검과 경갑 · 근접 반격",
        "받아치기"
    ],
    "암살자": [
        "쌍단검 · 침투와 배후 공격",
        "그림자 넘기"
    ],
    "창술사": [
        "장창 · 일직선 관통",
        "밀쳐내기"
    ],
    "격투가": [
        "싸움 붕대 · 근접 연타",
        "띄우기"
    ],
    "해머 전사": [
        "단조 망치 · 갑각 파쇄",
        "갑각 파쇄"
    ],
    "거너": [
        "황동 총 · 기동 사격",
        "속사"
    ],
    "궁수": [
        "반곡궁 · 원거리 관통",
        "관통시"
    ],
    "포격수": [
        "박격포 · 지연 폭발",
        "지연 포격"
    ],
    "원소술사": [
        "얼음 결정 · 냉기와 번개",
        // 지원(aid) 기술 이름. 주 직업 Q 이름은 엔진 kits에서 온다.
        "얼음창"
    ],
    "비전술사": [
        "비전 고리 · 포털과 광선",
        "귀환문"
    ],
    "성기사": [
        "기사검과 방패 · 충격 방어",
        "수호 방패"
    ],
    "사령술사": [
        "혼등 지팡이 · 소환과 표적 지정",
        "혼 소환"
    ],
    "드루이드": [
        "가지 지팡이 · 속박과 회복",
        "뿌리 속박"
    ],
    "연금술사": [
        "시약병 · 독과 연쇄 반응",
        "독 웅덩이"
    ],
    "엔지니어": [
        "렌치와 코일 · 설치와 방전",
        "방전 코일"
    ],
    "낫술사": [
        "초승달 낫 · 당기기와 넓은 베기",
        "회수 베기"
    ],
    "채찍술사": [
        "갈고리 채찍 · 접근과 끌어오기",
        "갈고리 채찍"
    ],
    "원반 사냥꾼": [
        "회전 원반 · 투척과 귀환",
        "귀환 원반"
    ],
    "변신술사": [
        "야수 발톱 · 연타와 돌진",
        "야수 돌진"
    ]
};

const byId = (id) => document.getElementById(id);
const setup = byId("setup");
const lead = byId("lead");
const aid = byId("aid");
const leadPicker = byId("leadPicker");
const aidPicker = byId("aidPicker");
const jobPicker = byId("jobPicker");
const jobRoster = byId("jobRoster");
const difficulty = byId("difficulty");
const difficultyOptions = document.querySelectorAll(".difficulty-options input");
const swap = byId("swap");
const expedition = byId("expedition");
const headsUp = byId("headsUp");
const pauseButton = byId("pause");
const arena = byId("arena");
const baseViewportWidth = arena.width;
const baseViewportHeight = arena.height;
let viewportWidth = baseViewportWidth;
let viewportHeight = baseViewportHeight;
let arenaDisplayWidth = 0;
let arenaDisplayHeight = 0;
let arenaPixelRatio = 0;
let arenaNeedsResize = false;
const overlay = byId("overlay");
const augmentDock = byId("augmentDock");
const augmentToggle = byId("augmentToggle");
const augmentPanel = byId("augmentPanel");
const cards = byId("cards");
const proceed = byId("proceed");
const ctx = arena.getContext("2d", { alpha: false });
const routeMotif = byId("routeMotif").getContext("2d");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const jobNames = Object.keys(jobs);
const techniqueKeys = [["special", "Q"], ["w", "W"], ["e", "E"], ["r", "R"]];
const spriteWidth = 52;
const spriteHeight = 48;
const leadPortrait = byId("leadPortrait").getContext("2d");
const aidPortrait = byId("aidPortrait").getContext("2d");
const skillSheet = new Image();
skillSheet.src = "molt-skills.png";
const forestArt = new Image();
forestArt.src = "molt-forest.webp";
const forestDepths = new Image();
forestDepths.src = "molt-depths.webp";
const mantisSheet = new Image();
mantisSheet.src = "molt-mantis.png";
const hunterSheet = new Image();
hunterSheet.src = "molt-hunter.png";
const broodSheet = new Image();
broodSheet.src = "molt-brood.png";
const routeMarks = Array.from(document.querySelectorAll(".route-lane span"));
const route = byId("expeditionRoute");
const soundButton = byId("sound");
const closeHandler = window.webkit?.messageHandlers?.moltClose;
const mastheadHome = byId("mastheadHome");
mastheadHome.hidden = !closeHandler;

aid.add(new Option("없음 · 단독 출격", ""));
for (const name of jobNames) {
    lead.add(new Option(name, name));
    aid.add(new Option(name, name));
}

function drawJobSprite(context, name, pose, x, y, width, height) {
    const row = jobNames.indexOf(name);
    if (row < 0 || hunterSheet.naturalHeight !== spriteHeight * jobNames.length) return;
    context.imageSmoothingEnabled = false;
    context.drawImage(hunterSheet, pose * spriteWidth, row * spriteHeight, spriteWidth,
        spriteHeight, x, y, width, height);
}

function refreshPortraits() {
    for (const [context, name] of [[leadPortrait, lead.value], [aidPortrait, aid.value]]) {
        if (!context) continue;
        context.clearRect(0, 0, spriteWidth, spriteHeight);
        if (!name) continue;
        ellipse(context, "#18251daa", 24, 40, 15, 3);
        ellipse(context, "#c9c78a33", 24, 42, 17, 1);
        drawJobSprite(context, name, 0, 0, 0, spriteWidth, spriteHeight);
    }
}

function paintJobPickerPortraits() {
    if (!jobPicker.open) return;
    for (const option of jobRoster.children) {
        const context = option.querySelector("canvas")?.getContext("2d");
        if (context) drawJobSprite(context, option.dataset.job, 0, 0, 0, spriteWidth, spriteHeight);
    }
}

function makeJobOption(name, active, occupiedLabel, isAid) {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "job-option";
    option.dataset.job = name;
    option.tabIndex = active ? 0 : -1;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", String(active));
    if (occupiedLabel) option.setAttribute("aria-disabled", "true");

    const portrait = document.createElement("span");
    portrait.className = "job-option-portrait";
    portrait.setAttribute("aria-hidden", "true");
    if (name) {
        const canvas = document.createElement("canvas");
        canvas.width = spriteWidth;
        canvas.height = spriteHeight;
        portrait.append(canvas);
    } else {
        const empty = document.createElement("span");
        empty.className = "empty-portrait";
        portrait.append(empty);
    }

    const copy = document.createElement("span");
    copy.className = "job-option-copy";
    const title = document.createElement("strong");
    title.textContent = name || "보조 없음";
    const detail = document.createElement("span");
    detail.className = "job-option-detail";
    detail.textContent = !name ? "L 보조기 없이 출격"
        : isAid ? jobs[name][1] : jobs[name][0].split(" · ")[1];
    copy.append(title, detail);
    if (active || occupiedLabel) {
        const state = document.createElement("span");
        state.className = "job-option-state";
        state.textContent = active ? "선택됨" : occupiedLabel;
        copy.append(state);
    }
    option.append(portrait, copy);
    return option;
}

let jobPickerSlot;
let jobPickerTrigger;

function openJobPicker(slot, trigger) {
    jobPickerSlot = slot;
    jobPickerTrigger = trigger;
    const isAid = slot === aid;
    const alternate = isAid ? lead.value : aid.value;
    const occupiedLabel = isAid ? "주 직업 장착 중" : "보조 직업 장착 중";
    byId("jobPickerTitle").textContent = isAid ? "보조 직업 선택" : "주 직업 선택";
    const names = isAid ? ["", ...jobNames] : jobNames;
    const options = names.map((name) => makeJobOption(name, name === slot.value,
        name && name === alternate ? occupiedLabel : "", isAid));
    jobRoster.replaceChildren(...options);
    const current = options.find((option) => option.tabIndex === 0) ?? options[0];
    jobPicker.showModal();
    paintJobPickerPortraits();
    focusJobOption(current);
}

function closeJobPicker() {
    jobPicker.close();
    jobPickerTrigger.focus({ preventScroll: true });
}

function focusJobOption(option) {
    const tabStop = jobRoster.querySelector('[tabindex="0"]');
    if (tabStop) tabStop.tabIndex = -1;
    option.tabIndex = 0;
    option.focus({ preventScroll: true });
    option.scrollIntoView({ block: "nearest" });
}

function refreshDifficulty() {
    for (const option of difficultyOptions) option.checked = option.value === difficulty.value;
}

const techniqueList = byId("techniqueList");
const techniquePreviews = new Map();
const techniqueControls = byId("techniqueControls");
const techniqueButtons = new Map();
for (const [input, hotkey] of techniqueKeys) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.input = input;
    button.setAttribute("aria-keyshortcuts", input === "special" ? "Q K" : hotkey);
    const key = document.createElement("kbd");
    key.textContent = hotkey;
    if (input === "r") key.setAttribute("aria-label", "R 궁극기");
    const name = document.createElement("span");
    name.className = "control-name";
    const icon = document.createElement("canvas");
    icon.className = "control-icon";
    icon.width = 44;
    icon.height = 44;
    icon.setAttribute("aria-hidden", "true");
    const command = document.createElement("span");
    command.className = "control-command";
    const remaining = document.createElement("span");
    remaining.className = "control-recovery";
    remaining.id = "recovery-" + input;
    button.setAttribute("aria-describedby", remaining.id);
    const meter = document.createElement("small");
    meter.setAttribute("aria-hidden", "true");
    command.append(key, remaining);
    button.append(icon, command, name, meter);
    techniqueButtons.set(input, { button, name, icon: icon.getContext("2d") });
    techniqueControls.append(button);
}

function refreshLoadout() {
    for (const option of aid.options) option.disabled = option.value === lead.value;
    for (const option of lead.options) option.disabled = option.value === aid.value;
    byId("leadName").textContent = lead.value;
    byId("aidName").textContent = aid.value || "보조 없음";
    byId("leadNote").textContent = jobs[lead.value][0];
    byId("aidNote").textContent = aid.value
        ? jobs[aid.value][1] + " · " + jobs[aid.value][0].split(" · ")[0]
        : "L 보조기 없이 출격";
    aidPicker.dataset.empty = String(!aid.value);
    byId("noAid").hidden = Boolean(aid.value);
    swap.disabled = !aid.value;
    refreshPortraits();
    const job = lead.value;
    if (techniqueList.dataset.job === job) return;
    techniqueList.dataset.job = job;
    techniqueList.replaceChildren();
    techniquePreviews.clear();
    const skills = globalThis.MoltGame?.skills?.[job];
    if (!skills) return;
    for (const [input, hotkey] of techniqueKeys) {
        const { name, description, cooldown } = skills[input];
        const item = document.createElement("li");
        const icon = document.createElement("canvas");
        icon.className = "technique-icon";
        icon.width = 44;
        icon.height = 44;
        icon.setAttribute("aria-hidden", "true");
        const context = icon.getContext("2d");
        const ready = context && globalThis.MoltFX?.loadTechniqueIcon(job, input).then((paint) => {
            paint?.(context);
        });
        techniquePreviews.set(input, { icon, ready });
        const key = document.createElement("kbd");
        key.className = "technique-key";
        key.textContent = hotkey;
        if (input === "r") key.setAttribute("aria-label", "R 궁극기");
        const title = document.createElement("strong");
        title.textContent = name;
        const time = document.createElement("span");
        time.className = "technique-timer";
        time.textContent = cooldown + "초";
        time.setAttribute("aria-label", "재사용 대기 " + cooldown + "초");
        const detail = document.createElement("span");
        detail.className = "technique-description";
        detail.textContent = description;
        item.append(icon, key, title, time, detail);
        techniqueList.append(item);
    }
}

hunterSheet.addEventListener("load", refreshPortraits);
hunterSheet.addEventListener("load", paintJobPickerPortraits);
lead.addEventListener("change", refreshLoadout);
aid.addEventListener("change", refreshLoadout);
leadPicker.addEventListener("click", () => openJobPicker(lead, leadPicker));
aidPicker.addEventListener("click", () => openJobPicker(aid, aidPicker));
byId("jobPickerCancel").addEventListener("click", closeJobPicker);
jobPicker.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeJobPicker();
});
jobRoster.addEventListener("click", (event) => {
    const option = event.target.closest('[role="option"]');
    if (!option || option.getAttribute("aria-disabled") === "true") return;
    jobPickerSlot.value = option.dataset.job;
    jobPickerSlot.dispatchEvent(new Event("change", { bubbles: true }));
    closeJobPicker();
});
jobRoster.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const options = Array.from(jobRoster.children);
    const current = options.indexOf(event.target);
    if (current < 0) return;
    const columns = getComputedStyle(jobRoster).gridTemplateColumns.split(" ").length;
    const movement = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const target = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
        : current + movement[event.key];
    if (!Number.isFinite(target)) return;
    event.preventDefault();
    if (options[target]) focusJobOption(options[target]);
});
for (const option of difficultyOptions) {
    option.addEventListener("change", () => {
        difficulty.value = option.value;
        difficulty.dispatchEvent(new Event("change", { bubbles: true }));
    });
}
difficulty.addEventListener("change", refreshDifficulty);
swap.addEventListener("click", () => {
    [lead.value, aid.value] = [aid.value, lead.value];
    refreshLoadout();
});

const inputs = {
    ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    KeyF: "attack", KeyJ: "attack", KeyL: "aid", Space: "dodge",
    KeyQ: "special", KeyK: "special", KeyW: "w", KeyE: "e", KeyR: "r",
};
const heldInputs = new Set(["left", "right", "up", "down", "attack"]);
const keyboard = new Set();
const pointers = new Map();
const queued = new Set();
const controls = Array.from(document.querySelectorAll("[data-input]"));
const abilityControls = controls.filter((button) => button.querySelector("small")).map((button) => ({
    button,
    remaining: button.querySelector(".control-recovery"),
}));
const aidButton = controls.find((button) => button.dataset.input === "aid");

let game;
let modal;
let lastPendingAugments = 0;
let displayedOffer;
let previousTime;
let actorMotion = new WeakMap();
let hunterAttack = -1;
let hunterAngle = 0;
let hunterChannel;
let hunterCast;
let previousCooldowns = {};
let terminalAt;
let shake = { serial: 0, trauma: 0, angle: 0, at: 0 };
let shakeX = 0;
let shakeY = 0;
const sound = globalThis.MoltAudio;
let muted = false;

function enableSound() {
    if (sound?.unlock()) soundButton.hidden = false;
}

function syncSound() {
    if (muted || !game || modal === "pause" || document.hidden) {
        sound?.setScene("quiet");
    } else {
        sound?.setScene(modal ? "dialog" : "combat");
    }
}

function resetInput() {
    keyboard.clear();
    pointers.clear();
    queued.clear();
    controls.forEach((button) => button.removeAttribute("data-active"));
}

function pressed() {
    const held = new Set([...Array.from(keyboard, (key) => inputs[key]), ...pointers.values()]);
    const active = new Set([...Array.from(held).filter((input) => heldInputs.has(input)), ...queued]);
    for (const button of controls) {
        const input = button.dataset.input;
        button.toggleAttribute("data-active", !button.disabled && (held.has(input) || active.has(input)));
    }
    return {
        x: Number(active.has("right")) - Number(active.has("left")),
        y: Number(active.has("down")) - Number(active.has("up")),
        attack: active.has("attack"),
        special: active.has("special"),
        w: active.has("w"),
        e: active.has("e"),
        r: active.has("r"),
        aid: active.has("aid"),
        dodge: active.has("dodge"),
    };
}

function setText(id, value) {
    const element = byId(id);
    if (element.textContent !== String(value)) element.textContent = value;
}

function setProgress(id, value, maximum) {
    const bar = byId(id);
    if (bar.max !== maximum) bar.max = maximum;
    if (bar.value !== value) bar.value = value;
}

function expeditionSeed() {
    if (typeof crypto === "undefined" || !crypto.getRandomValues) return null;
    return crypto.getRandomValues(new Uint32Array(1))[0];
}

function start() {
    const error = byId("error");
    if (!globalThis.MoltGame?.skills?.[lead.value] || !ctx || !hunterSheet.naturalWidth) {
        error.textContent = "원정 파일을 불러올 수 없습니다. 홈에서 다시 열어 주세요.";
        error.hidden = false;
        return;
    }
    error.hidden = true;
    const recovering = game?.phase === "lost";
    sound?.reset();
    game = new MoltGame(lead.value, aid.value || null, difficulty.value, expeditionSeed());
    shake = { serial: 0, trauma: 0, angle: 0, at: 0 };
    shakeX = shakeY = 0;
    setText("runMode", game.difficultyName);
    globalThis.MoltFX?.warm(game.lead, game.aid);
    if (recovering) game.effect("revive", game.player, 0, .65);
    actorMotion = new WeakMap();
    hunterAttack = -1;
    hunterAngle = 0;
    hunterCast = undefined;
    previousCooldowns = {};
    terminalAt = undefined;
    aidButton.disabled = !aid.value;
    setText("aidControl", aid.value ? jobs[aid.value][1] : "보조기 없음");
    const job = game.lead;
    for (const [input, { button, name, icon }] of techniqueButtons) {
        const skill = MoltGame.skills[job][input];
        name.textContent = skill.name;
        button.title = skill.description;
        if (!icon) continue;
        icon.clearRect(0, 0, icon.canvas.width, icon.canvas.height);
        const preview = techniquePreviews.get(input);
        preview?.ready?.then(() => {
            if (game?.lead === job) icon.drawImage(preview.icon, 0, 0);
        });
    }
    setup.hidden = true;
    expedition.hidden = false;
    headsUp.hidden = pauseButton.hidden = false;
    window.scrollTo(0, 0);
    dismiss();
    sound?.observe(game);
    resizeArena();
    render();
}

function dismiss() {
    modal = undefined;
    if (game && !muted) enableSound();
    syncSound();
    previousTime = undefined;
    resetInput();
    if (overlay.open) overlay.close();
    arena.focus({ preventScroll: true });
}

function showSetup() {
    game = undefined;
    syncAugments();
    dismiss();
    setText("runMode", "둥지 추적");
    headsUp.hidden = pauseButton.hidden = true;
    expedition.hidden = true;
    setup.hidden = false;
    refreshLoadout();
    refreshDifficulty();
    leadPicker.focus();
}

function syncAugments() {
    const count = game?.phase === "playing" ? game.pendingAugments : 0;
    if (lastPendingAugments === count) return;
    if (count > lastPendingAugments) sound?.play("upgrade");
    lastPendingAugments = count;
    augmentToggle.hidden = !count;
    if (!count) closeAugments(false);
    setText("pendingAugmentCount", count);
    setText("augmentStatus", count ? "증강 선택권 " + count + "개. G 키로 열기." : "");
}

function closeAugments(restoreFocus = true) {
    if (augmentPanel.hidden) return;
    const wasFocused = augmentPanel.contains(document.activeElement);
    augmentPanel.hidden = true;
    augmentToggle.setAttribute("aria-expanded", "false");
    if (restoreFocus && wasFocused) augmentToggle.focus({ preventScroll: true });
}

function toggleAugments() {
    if (modal || game?.phase !== "playing" || !game.pendingAugments) return;
    if (!augmentPanel.hidden) {
        closeAugments();
        return;
    }
    const offer = game.cards;
    augmentPanel.hidden = false;
    if (displayedOffer !== offer) {
        displayedOffer = offer;
        const applied = MoltEvolution.appliedRanks(game.augments);
        const stage = MoltEvolution.stage(applied);
        const threshold = MoltEvolution.thresholds[stage];
        let preview = "최종 진화 완료";
        if (threshold !== undefined) {
            const remaining = threshold - applied;
            preview = remaining === 1
                ? "이번 선택으로 " + (stage + 1) + "단계 진화"
                : "다음 진화까지 증강 " + remaining + "회";
        }
        setText("evolutionPreview", preview);
        cards.replaceChildren(...offer.map((name, index) => {
            const button = document.createElement("button");
            const key = document.createElement("kbd");
            key.textContent = index + 1;
            key.setAttribute("aria-hidden", "true");
            button.type = "button";
            button.setAttribute("aria-keyshortcuts", String(index + 1));
            button.setAttribute("aria-describedby", "evolutionPreview");
            const title = document.createElement("span");
            title.className = "card-title";
            const label = document.createElement("strong");
            label.textContent = name;
            const currentRank = game.augments.get(name) ?? 0;
            const rank = document.createElement("span");
            rank.className = "card-rank";
            rank.textContent = currentRank
                ? "강화 · " + currentRank + " → " + (currentRank + 1) + "단계"
                : "신규 · 1단계";
            title.append(label, rank);
            const benefit = document.createElement("span");
            benefit.className = "card-benefit";
            benefit.textContent = game.cardDescriptions[index];
            button.append(key, title, benefit);
            const link = game.resonanceFor(name);
            if (link.active || game.augments.has(link.partner)) {
                const resonance = document.createElement("span");
                resonance.className = "card-benefit";
                resonance.textContent = link.active
                    ? "공명 발동 · " + link.name + " — " + link.effect
                    : "공명 · " + link.name + " — " + link.partner + "와 함께 3단계 이상: " +
                        link.effect;
                button.append(resonance);
            }
            button.addEventListener("click", (event) => {
                choose(index, offer, event.detail > 0);
            });
            return button;
        }));
        augmentPanel.scrollTop = 0;
    }
    augmentToggle.setAttribute("aria-expanded", "true");
}

function choose(index, offer, pointer = false) {
    if (modal || augmentPanel.hidden || game?.phase !== "playing" ||
        game.cards !== offer) return;
    const previousResonances = game.resonances;
    if (!game.choose(index)) return;
    const resonance = game.resonances.find(name => !previousResonances.includes(name));
    const returnToArena = pointer ||
        (!game.pendingAugments && augmentDock.contains(document.activeElement));
    closeAugments(!returnToArena);
    syncAugments();
    if (resonance) setText("augmentStatus", "공명 발동 · " + resonance);
    if (returnToArena) arena.focus({ preventScroll: true });
    sound?.play("confirm");
}

function showOverlay(type) {
    if (!game || modal) return;
    modal = type;
    shakeX = shakeY = 0;
    closeAugments(false);
    syncSound();
    if (type !== "pause") sound?.play(type);
    resetInput();
    overlay.dataset.state = type;
    const augmentRanks = byId("augmentRanks");
    augmentRanks.replaceChildren();
    byId("acquiredAugments").hidden = game.augments.size === 0;
    for (const [name, rank] of game.augments) {
        const item = document.createElement("li");
        const rankLabel = document.createElement("span");
        rankLabel.className = "overlay-rank";
        rankLabel.textContent = rank + "단계";
        item.append(name + " ", rankLabel);
        augmentRanks.append(item);
    }
    for (const name of game.resonances) {
        const item = document.createElement("li");
        item.textContent = "공명 · " + name;
        augmentRanks.append(item);
    }
    const rewards = game.regionRewards;
    const rewardList = byId("rewardList");
    rewardList.replaceChildren();
    byId("acquiredRewards").hidden = rewards.length === 0;
    for (const reward of rewards) {
        const item = document.createElement("li");
        item.textContent = reward;
        rewardList.append(item);
    }
    byId("home").hidden = !closeHandler;
    setText("overlayTime", elapsedTime(game.time));
    setText("overlayKills", game.kills);
    setText("overlayDifficulty", game.difficultyName);
    byId("overlaySeedRow").hidden = game.seed === null;
    if (game.seed !== null) {
        setText("overlaySeed", game.seed.toString(16).toUpperCase().padStart(8, "0"));
    }
    const streakRow = byId("overlayStreakRow");
    const best = game.streak?.best ?? 0;
    streakRow.hidden = !(best >= 3);
    if (best >= 3) setText("overlayStreak", "\u00d7" + best);
    if (type === "pause") {
        setText("overlayTitle", "원정 일시정지");
        setText("overlayText", game.zoneName + " · " + game.objective);
        proceed.textContent = "원정 계속";
    } else {
        const won = type === "won";
        setText("overlayTitle", won ? "허물숲 사냥 완료" : "원정 실패");
        setText("overlayText", won ? "유리날개사마귀를 쓰러뜨렸습니다." : "체력을 모두 잃었습니다.");
        proceed.textContent = won ? "다시 출격" : "재도전";
    }
    overlay.showModal();
    byId("overlayTitle").focus();
}

function pause() {
    if (game?.phase === "playing") showOverlay("pause");
}

byId("loadout").addEventListener("submit", (event) => {
    event.preventDefault();
    start();
});

pauseButton.addEventListener("click", pause);
augmentToggle.addEventListener("click", (event) => {
    toggleAugments();
    if (event.detail > 0) arena.focus({ preventScroll: true });
});
soundButton.addEventListener("click", (event) => {
    muted = !muted;
    soundButton.setAttribute("aria-pressed", String(!muted));
    soundButton.title = muted ? "음향 켜기" : "음향 끄기";
    if (!muted) enableSound();
    syncSound();
    if (game && event.detail > 0) arena.focus({ preventScroll: true });
});
byId("return").addEventListener("click", showSetup);
for (const button of [byId("home"), mastheadHome]) {
    button.addEventListener("click", () => closeHandler?.postMessage(null));
}
proceed.addEventListener("click", () => {
    if (modal === "pause") dismiss();
    else start();
});
overlay.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (modal === "pause") dismiss();
});

for (const button of [...controls, arena]) {
    const input = button === arena ? "attack" : button.dataset.input;
    button.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || button.disabled || modal || game?.phase !== "playing") return;
        event.preventDefault();
        arena.focus({ preventScroll: true });
        button.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, input);
        queued.add(input);
    });
    for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
        button.addEventListener(eventName, (event) => pointers.delete(event.pointerId));
    }
    button.addEventListener("click", (event) => {
        if (event.detail === 0 && !modal) queued.add(input);
    });
}

window.addEventListener("keydown", (event) => {
    if (!game || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    if (!modal && !augmentPanel.hidden && /^[1-3]$/.test(event.key)) {
        event.preventDefault();
        if (!event.repeat) choose(Number(event.key) - 1, displayedOffer);
    } else if (!modal && event.code === "KeyG" && game.pendingAugments) {
        event.preventDefault();
        if (!event.repeat) toggleAugments();
    } else if (event.code === "Escape") {
        event.preventDefault();
        if (event.repeat) return;
        if (modal === "pause") dismiss();
        else if (!augmentPanel.hidden) closeAugments();
        else if (!modal) pause();
    } else if (!modal && inputs[event.code]) {
        if (event.code === "Space" && event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        keyboard.add(event.code);
        if (!event.repeat) queued.add(inputs[event.code]);
    }
});
window.addEventListener("keyup", (event) => keyboard.delete(event.code));
window.addEventListener("blur", pause);
window.addEventListener("molt:pause", pause);
document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
    syncSound();
});
window.addEventListener("pagehide", () => sound?.reset());

function rectangle(context, color, x, y, width, height) {
    context.fillStyle = color;
    context.fillRect(Math.round(x), Math.round(y), width, height);
}

function shape(context, color, points) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
    context.closePath();
    context.fill();
}

function line(context, color, width, points) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
    context.stroke();
}

function ellipse(context, color, x, y, width, height) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
    context.fill();
}

function makeForest() {
    const forest = document.createElement("canvas");
    forest.width = baseViewportWidth;
    forest.height = baseViewportHeight;
    const ground = forest.getContext("2d");
    const light = ground.createRadialGradient(260, 134, 14, 243, 130, 284);
    light.addColorStop(0, "#53613c");
    light.addColorStop(.62, "#344931");
    light.addColorStop(1, "#17271c");
    ground.fillStyle = light;
    ground.fillRect(0, 0, forest.width, forest.height);
    shape(ground, "#695f3d45", [0, 217, 93, 185, 164, 173, 226, 169, 336, 116, 479, 104,
        479, 145, 375, 148, 263, 201, 141, 209, 62, 236, 0, 243]);
    shape(ground, "#83915b32", [78, 103, 150, 99, 212, 70, 281, 78, 314, 96,
        288, 139, 236, 154, 167, 149, 103, 158, 68, 135]);

    let seed = 520;
    function random() {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 2 ** 32;
    }

    const moss = ["#28392a", "#3b5132", "#6e7a4c", "#808557", "#56673e", "#263627"];
    for (let i = 0; i < 1500; i++) {
        const x = random() * 480;
        const y = random() * 270;
        rectangle(ground, moss[Math.floor(random() * moss.length)], x, y,
            1 + Math.floor(random() * 4), 1 + Math.floor(random() * 2));
    }

    for (let i = 0; i < 105; i++) {
        const x = Math.round(random() * 480);
        const y = Math.round(random() * 270);
        const blade = y > 48 && y < 225 ? "#778657" : "#2d5231";
        line(ground, blade, 1, [x - 3, y - 2, x, y + 1, x + 1, y - 4]);
        rectangle(ground, "#374a32", x + 1, y + 1, 4, 1);
    }

    for (const [x, y, size] of [[43, 72, 7], [108, 116, 5], [152, 220, 6], [399, 106, 6],
        [366, 208, 5], [423, 177, 8], [318, 51, 7], [185, 57, 4], [91, 233, 5]]) {
        ellipse(ground, "#263328", x, y + 1, size + 2, size / 2);
        shape(ground, "#8b8b69", [x - size, y, x - size + 3, y - 5, x + size - 3, y - 5,
            x + size, y - 1, x + 1, y + 1]);
        line(ground, "#b2aa79", 1, [x - size + 3, y - 5, x + 1, y - 5, x + 4, y - 3]);
    }

    for (const [x, y, scale] of [[12, 42, 1.2], [52, 29, 1], [106, 25, .8], [160, 26, 1.2],
        [213, 18, .9], [267, 27, 1], [327, 26, 1.2], [383, 20, .9], [444, 26, 1],
        [478, 47, 1.3], [5, 108, 1], [478, 105, 1.3], [8, 178, 1.1],
        [473, 228, 1.2], [19, 267, 1], [100, 285, .8], [405, 281, .9], [462, 269, 1.3]]) {
        ground.save();
        ground.translate(x, y);
        ground.scale(scale, scale);
        shape(ground, "#18271f", [-30, 9, -12, 1, -10, -18, -16, -49, -1, -50,
            2, -19, 4, -7, 13, -27, 25, -35, 27, -28, 15, -13, 13, -3, 31, 8,
            15, 8, 6, 4, -2, 8, -11, 7]);
        shape(ground, "#384534", [-22, 6, -7, 1, -6, -17, -10, -48, -5, -44,
            -2, -21, 1, -4, 11, -13, 15, -23, 21, -27, 16, -16, 10, -6, 7, 0, -10, 5]);
        line(ground, "#68704a", 1, [-6, -38, -2, -16, -3, -3, -10, 2]);
        shape(ground, "#14231b", [-32, -17, -31, -30, -23, -32, -23, -41, 15, -43,
            30, -34, 35, -26, 30, -23, 20, -21, 11, -27, -5, -20]);
        for (let trail = 0; trail < 9; trail++) {
            rectangle(ground, trail % 3 ? "#2c4730" : "#3e5536",
                Math.floor(random() * 58) - 30, Math.floor(random() * 10) - 27,
                6 + Math.floor(random() * 9), 3);
        }
        ground.restore();
    }

    for (const [x, y] of [[18, 61], [36, 69], [44, 252], [54, 255], [452, 239], [460, 233],
        [412, 35], [423, 39], [26, 201], [14, 218], [459, 85], [120, 41], [414, 256]]) {
        rectangle(ground, "#b6b992", x - 1, y - 3, 2, 4);
        rectangle(ground, "#b77952", x - 3, y - 6, 6, 3);
        rectangle(ground, "#e9ad65", x - 2, y - 6, 2, 1);
    }

    return forest;
}

const forest = ctx && makeForest();
function stride(actor, time) {
    const last = actorMotion.get(actor);
    const { x, y } = actor;
    if (last?.time === time && last.x === x && last.y === y) {
        return reducedMotion.matches ? 0 : last.step;
    }
    const step = last && Math.hypot(x - last.x, y - last.y) >= .28
        ? Math.round(Math.sin(time * 29 + x / 12) * 2) : 0;
    actorMotion.set(actor, { x, y, time, step });
    return reducedMotion.matches ? 0 : step;
}

function drawHeldShield(color) {
    shape(ctx, "#242522", [1, -3, 10, -4, 13, 3, 11, 9, 5, 12, 1, 7]);
    shape(ctx, color, [2, -2, 9, -3, 11, 3, 9, 8, 5, 10, 2, 6]);
    line(ctx, "#fff1b4", 1, [8, -2, 8, 6, 5, 9]);
}

function hunterStage() {
    return MoltEvolution.stage(MoltEvolution.appliedRanks(game.augments));
}

function drawHunter(player, time, collapse) {
    const step = stride(player, time);
    const age = time - hunterAttack;
    const swing = age < .19 ? 1 - age / .19 : 0;
    const winding = hunterCast && time - hunterCast.time < .36;
    const dodge = player.dodgeTime > 0;
    const attacking = swing > 0 && !dodge && !winding;
    const facing = winding ? Math.cos(hunterCast.angle)
        : attacking ? Math.cos(hunterAngle) : player.facingX;
    const direction = facing < 0 ? -1 : 1;
    const hurt = player.invulnerable > 0 && !dodge;
    const still = reducedMotion.matches;
    ellipse(ctx, "#101619bc", player.x, player.y + 6, 11, 3);
    ctx.save();
    const bounce = still ? 0 : Math.abs(step);
    const lift = still || !attacking ? 0 : Math.round(swing * 3);
    ctx.translate(Math.round(player.x) + direction * lift, Math.round(player.y) - bounce);
    ctx.scale(direction * (dodge && !still ? 1.18 : 1), dodge && !still ? .72 : 1);
    if (!still) {
        const lean = dodge ? .24 : winding ? -.16 : hurt ? -.13 : swing * .19;
        ctx.rotate(lean + collapse * 1.36);
    }
    if (hurt && !still) ctx.filter = "brightness(1.24)";
    const pose = still ? 0 : dodge || attacking || winding ? 2 : step > 0 ? 1 : 0;
    const stage = hunterStage();
    if (stage) MoltEvolution.drawGear(ctx, game.lead, stage, true);
    drawJobSprite(ctx, game.lead, pose, -20, -28, 44, 41);
    if (stage) MoltEvolution.drawGear(ctx, game.lead, stage, false);
    if (player.shield > 0) {
        ctx.translate(8, -6);
        ctx.scale(.72, .72);
        drawHeldShield("#edba72");
    }
    ctx.restore();
    if (attacking && hunterChannel !== "attack") {
        const aidCast = hunterChannel === "aid";
        ctx.save();
        ctx.globalAlpha = still ? .75 : Math.min(1, swing * 2);
        const color = aidCast ? tones.aid : tones.gold;
        drawGlint(player.x - direction * 10, player.y - 13, color, 3);
        drawGlint(player.x + direction * (aidCast ? 9 : 4), player.y - 19, color, 2);
        ctx.restore();
    }
}

function drawMantis(enemy, time, collapse = 0) {
    const boss = enemy.kind === "boss";
    const attack = enemy.attack;
    const windup = attack ? 1 - attack.remaining / attack.duration : 0;
    const charging = attack?.kind === "charge";
    const volley = attack?.kind === "volley";
    const lunging = charging && attack.sequence === 2;
    const striking = lunging || enemy.recovery > .92 || attack?.sequence > 1 && windup < .27;
    const echo = attack?.kind === "echo";
    const scale = boss ? 1 : .61;
    const step = stride(enemy, time);
    const direction = Math.cos(attack?.angle ?? enemy.facing ??
        Math.atan2(game.player.y - enemy.y, game.player.x - enemy.x)) < 0 ? -1 : 1;
    const bob = volley ? -Math.round(windup * 3)
        : attack ? -Math.round(windup * (charging ? -5 : 4)) : -Math.abs(step);
    const foreleg = () => {
        if (!volley) return;
        const tone = attack.remaining <= .3 ? "#fff4d6" : tones.frost;
        drawGlint(enemy.x + direction * 14, enemy.y - 10, tone,
            reducedMotion.matches ? 3 : 2 + windup * 3);
    };
    ellipse(ctx, "#10161ab8", enemy.x, enemy.y + 8 * scale, 23 * scale, 5 * scale);
    ctx.save();
    ctx.translate(Math.round(enemy.x), Math.round(enemy.y) + bob);
    const crouch = charging && !lunging ? windup * .18 : 0;
    ctx.scale(direction * scale * (lunging ? 1.1 : 1), scale * (1 - collapse * .55 - crouch));
    if (!reducedMotion.matches) {
        const tilt = attack ? Math.sin(attack.angle) * (striking ? .24 : windup * .2) : 0;
        ctx.rotate(collapse * .9 + (striking ? .10 : -windup * .12) + tilt);
    }

    if (boss && mantisSheet.naturalWidth === 384 && mantisSheet.naturalHeight === 96) {
        const pose = volley ? 1 : striking ? 2 : attack ? 1 : 0;
        if (enemy.molt > 0) ctx.filter = "brightness(1.5) saturate(0.7)";
        else if (enemy.flash > .07) ctx.filter = "brightness(1.34)";
        else if (echo) ctx.filter = "saturate(1.25) hue-rotate(28deg)";
        else if (enemy.exposed > 0) ctx.filter = "brightness(1.24) saturate(1.2)";
        ctx.scale(-1, 1);
        ctx.drawImage(mantisSheet, pose * 128, 0, 128, 96, -58, -67, 98, 74);
        ctx.restore();
        foreleg();
        return;
    }

    const twitch = attack ? -Math.round(windup * 11) : -Math.abs(step);
    line(ctx, "#15231b", 4, [-9, -7, -8, 4, -19, 14, -24, 14]);
    line(ctx, "#83976a", 2, [-11, -6, -9, 4, -19, 14]);
    line(ctx, "#253b28", 4, [0, -7, 6, 5, 2, 16, -2, 16]);
    line(ctx, "#a2ad76", 2, [0, -7, 6, 5, 2, 16]);
    shape(ctx, "#1b2931", [-9, -6, -36, -17 + twitch, -39, -24 + twitch, -24, -24 + twitch,
        -13, -20, -2, -21, 4, -15]);
    shape(ctx, echo ? "#c6b5e5" : "#88bbbe", [-8, -8, -34, -20 + twitch, -36, -22 + twitch,
        -25, -21 + twitch, -14, -17, 1, -19]);
    shape(ctx, "#172722", [-18, -22 + twitch, -26, -18, -30, -8, -19, -7, -15, -2,
        -2, -8, 4, -18, 0, -24]);
    shape(ctx, "#82ad83", [-26, -15, -28, -9, -19, -8, -9, -13, 0, -22, -8, -21,
        -17, -22 + twitch]);
    shape(ctx, "#bed4a0", [-25, -13, -17, -18 + twitch, -6, -19, -14, -14]);
    line(ctx, "#4e795e", 1, [-21, -11, -14, -11, -10, -15, -6, -16]);
    shape(ctx, "#17271d", [-7, -8, -6, -15, 3, -20, 5, -28, 14, -32,
        23, -29, 23, -22, 18, -16, 9, -17, 2, -8]);
    shape(ctx, enemy.flash > 0 ? "#fff4bd" : "#b1b974",
        [-4, -10, -4, -14, 4, -18, 7, -27, 14, -30, 21, -28, 20, -21, 15, -18, 8, -19, 1, -10]);
    shape(ctx, "#697e50", [8, -26, 14, -29, 18, -27, 15, -25, 12, -20, 8, -21]);
    rectangle(ctx, attack ? "#ffad92" : "#f9de8a", 17, -26, 4, 3);
    rectangle(ctx, "#212e1f", 19, -25, 1, 2);
    line(ctx, "#b1ba82", 1, [12, -29, 9, -36, 4, -39]);
    line(ctx, "#b1ba82", 1, [19, -29, 21, -37, 26, -40]);
    const high = striking ? 8 : attack ? -11 - Math.round(windup * 7) : 1;
    line(ctx, "#394c32", 4, [5, -20, 18, -17 + high, 25, -20 + high]);
    line(ctx, echo ? "#b1a4c6" : "#adbe88", 2, [9, -20, 18, -16 + high, 25, -20 + high]);
    line(ctx, "#243923", 4, [8, -19, 15, -12 + high, 24, -12 + high]);
    shape(ctx, "#14251c", [21, -14 + high, 27, -21 + high, 33, -20 + high,
        36, -15 + high, 34, -6 + high, 27, 3 + high, 28, -7 + high, 28, -14 + high]);
    shape(ctx, attack ? "#ffd190" : "#d5d798", [22, -14 + high, 28, -19 + high,
        32, -18 + high, 34, -14 + high, 31, -7 + high, 28, -1 + high, 30, -10 + high, 28, -16 + high]);
    line(ctx, "#8da069", 2, [10, -19, 19, -9 + high, 21, -11 + high]);
    ctx.restore();
    foreleg();
}

function drawCreeper(enemy, time, collapse = 0) {
    const kind = enemy.kind;
    const armored = kind === "beetle" || kind === "warder";
    const scale = enemy.elite ? 1.48 : kind === "spitter" ? 1 : kind === "burster" ? .78
        : kind === "warder" ? 1.1 : kind === "hopper" ? .95 : kind === "lasher" ? 1.12
        : armored ? 1.24 : .9;
    const step = stride(enemy, time);
    const attack = enemy.attack;
    const flinch = enemy.flash > 0 && !attack;
    const windup = attack ? 1 - attack.remaining / attack.duration : 0;
    const still = reducedMotion.matches;
    const fuse = Boolean(attack) && kind === "burster";
    const swell = fuse ? (still ? 1.2 : 1 + windup * .35) : 1 + windup * .2;
    const flare = fuse && (still || Math.floor(windup * attack.duration * 16) % 2 === 0);
    const direction = Math.cos(attack?.angle ?? enemy.facing ??
        Math.atan2(game.player.y - enemy.y, game.player.x - enemy.x)) < 0 ? -1 : 1;
    const leaping = kind === "hopper" && attack?.kind === "leap" &&
        (attack.sequence ?? 1) >= 2;
    const arc = leaping ? Math.sin(Math.PI * windup) : 0;
    const lift = leaping ? (still ? 8 : 14 * arc) : 0;
    ellipse(ctx, "#14221abe", enemy.x, enemy.y + 3,
        11 * scale * (still ? 1 : 1 - .3 * arc), 4 * scale);
    ctx.save();
    ctx.translate(Math.round(enemy.x), Math.round(enemy.y) - Math.round(lift));
    ctx.scale(direction * scale * swell,
        scale * (fuse ? swell : 1 - windup * .22 - collapse * .4));
    if (!reducedMotion.matches) {
        const lean = attack ? -.25 + .19 * Math.sin(attack.angle) : enemy.exposed > 0 ? .19 : 0;
        ctx.rotate(collapse + (flinch ? -.13 : lean));
    }
    if (broodSheet.naturalWidth === 128 && broodSheet.naturalHeight === 96) {
        ctx.save();
        ctx.scale(-1, 1);
        if (flinch || enemy.exposed > 0) ctx.filter = "brightness(1.45)";
        else if (kind === "spitter") ctx.filter = "hue-rotate(96deg) saturate(1.3)";
        else if (kind === "burster") ctx.filter = "hue-rotate(-38deg) saturate(1.6)" +
            (flare ? (still ? " brightness(1.4)" : " brightness(1.6)") : "");
        else if (kind === "warder") ctx.filter = "hue-rotate(168deg) saturate(1.2)";
        else if (kind === "hopper") ctx.filter = "hue-rotate(228deg) saturate(1.3)";
        else if (kind === "lasher") ctx.filter =
            "sepia(.72) hue-rotate(292deg) saturate(2.4)";
        else if (enemy.elite) ctx.filter = "hue-rotate(32deg) saturate(1.4)";
        const pose = attack || enemy.exposed > 0 ? 1 : 0;
        ctx.drawImage(broodSheet, pose * 64,
            armored || kind === "lasher" ? 48 : 0, 64, 48,
            -15, -19 - Math.abs(step), 31, 24);
        ctx.restore();
    } else {
        const shell = flinch ? "#fff1b8" : enemy.elite ? "#b97b8a"
            : kind === "spitter" ? "#8fc46a" : kind === "burster" ? "#e0624a"
            : kind === "warder" ? "#7fb8c9" : kind === "hopper" ? "#7d83e6"
            : kind === "lasher" ? "#c264c9" : armored ? "#779ba2" : "#d98a5d";
        const rim = attack ? "#ffd09f" : armored ? "#d7e4bd" : "#ffd0a1";
        for (const joint of [-8, -3, 3, 8]) {
            const foot = joint + (joint % 2 ? step : -step);
            line(ctx, "#1b2021", 3, [joint, -2, foot, 1, foot - 1, 5]);
            line(ctx, shell, 1, [joint, -1, foot, 1, foot - 1, 4]);
        }
        shape(ctx, "#192a21", [-11, -3, -9, -8, -4, -11, 4, -10, 9, -7, 12, -6, 13, -2,
            9, 2, -7, 2]);
        shape(ctx, shell, [-9, -4, -7, -8, -3, -9, 3, -8, 7, -5, 6, -2, -4, 0]);
        line(ctx, rim, 1, [-8, -6, -4, -8, 0, -8, 4, -6]);
        line(ctx, "#302e33", 1, [-4, -7, -1, -4, -1, -1]);
        rectangle(ctx, attack ? "#ffad7e" : "#ffdf91", 9, -5, 2, 2);
        if (armored || attack) {
            shape(ctx, "#19252b", [8, -8, 12, -10, 15, -8, 15, -4, 12, -1, 13, -5]);
            line(ctx, rim, 1, [8, -7, 12, -9, 14, -7, 13, -3]);
        }
    }
    broodParts(enemy, time, step, flinch, flare);
    ctx.restore();
    if (collapse > 0) return;
    if (attack && kind === "spitter") {
        drawGlint(enemy.x + direction * 8, enemy.y - 10,
            attack.remaining <= .3 ? "#fff4d6" : tones.green, still ? 3 : 2 + windup * 3);
    }
    if (enemy.warded > 0) drawGlint(enemy.x, enemy.y - 18, tones.frost, 2);
    if (enemy.elite) {
        shape(ctx, "#e0c68e", [enemy.x - 2, enemy.y - 20, enemy.x, enemy.y - 22,
            enemy.x + 2, enemy.y - 20, enemy.x, enemy.y - 18]);
    }
    if (enemy.stun > 0) {
        rectangle(ctx, "#c7efd0", enemy.x - 4, enemy.y - 14, 2, 2);
        rectangle(ctx, "#c7efd0", enemy.x + 3, enemy.y - 15, 2, 2);
    }
    if (enemy.hp < enemy.maxHP) {
        rectangle(ctx, "#152317", enemy.x - 9, enemy.y - 15, 18, 2);
        rectangle(ctx, "#f1ae7a", enemy.x - 9, enemy.y - 15, 18 * enemy.hp / enemy.maxHP, 2);
    }
}

const broodTones = {
    mite: ["#3a2418", "#d98a5d", "#ffd0a1"],
    beetle: ["#19252b", "#779ba2", "#d7e4bd"],
    spitter: ["#24331f", "#7fae5a", "#d9f2a0"],
    burster: ["#3d1a16", "#d9553f", "#ffc39a"],
    warder: ["#16303a", "#5fc4cf", "#d6fbff"],
    pod: ["#2c2a1c", "#a9a56b", "#f1ecc0"],
    hopper: ["#1f2247", "#7d83e6", "#d9dcff"],
    lasher: ["#3d1640", "#c264c9", "#f7cfff"],
};
const hotEdge = "#fff4d6";

// Drawn inside the body transform: head at +x, back near y -10, feet y 2.
function broodParts(enemy, time, step, flinch, flare) {
    const palette = broodTones[enemy.kind];
    if (!palette) return;
    const still = reducedMotion.matches;
    const bright = flinch || enemy.exposed > 0;
    const light = palette[2];
    const dark = bright ? light : palette[0];
    const base = bright ? light : palette[1];
    const attack = enemy.attack;
    const cue = attack?.kind;
    const beat = attack?.sequence ?? 1;
    const windup = attack ? 1 - attack.remaining / attack.duration : 0;
    const wob = still ? 0 : step / 2;
    switch (enemy.kind) {
    case "mite": {
        const bite = cue === "bite";
        line(ctx, light, 1, bite ? [10, -8, 15, -8] : [10, -8, 13, -12 + wob]);
        line(ctx, light, 1, bite ? [11, -7, 16, -6] : [11, -7, 15, -10 + wob]);
        for (const tick of [-6, -1, 4]) rectangle(ctx, dark, tick, 1, 1, 2);
        break;
    }
    case "beetle": {
        const gore = cue === "gore";
        const charge = cue === "charge";
        shape(ctx, dark, gore ? [9, -6, 19, -7, 19, -5, 12, -2]
            : charge ? [9, -6, 20, -6, 20, -4, 12, -2]
            : [9, -8 + wob, 16, -13 + wob, 17, -11 + wob, 12, -5 + wob]);
        const hot = (gore || charge) && attack.remaining <= .2;
        line(ctx, hot ? hotEdge : light, 1, gore || charge ? [10, -7, 18, -6]
            : [10, -8 + wob, 16, -12 + wob]);
        const blink = charge && (still || Math.floor(time * 8) % 2 === 0);
        for (const stripe of [-6, -1, 4]) {
            line(ctx, blink ? light : dark, 1, [stripe, -9, stripe, -3]);
        }
        if (enemy.carapace && enemy.exposed > 0) {
            shape(ctx, base, [4, -11, 7, -12, 6, -8, 3, -8]);
        } else if (enemy.carapace) {
            shape(ctx, light, [8, -9, 11, -7, 11, -1, 8, 1]);
        }
        break;
    }
    case "spitter": {
        const spit = cue === "spit";
        const sacY = -7 + (spit ? 0 : wob);
        const wide = spit && !still ? 4 + 2 * windup : 5;
        const tall = spit && !still ? 3 + 2 * windup : 4;
        line(ctx, dark, 1, [-11, -5, -14, -9, -12, -12]);
        ellipse(ctx, spit && attack.remaining <= .3 ? hotEdge : dark, -7, sacY, wide, tall);
        ellipse(ctx, base, -7, sacY, wide - 1, tall - 1);
        rectangle(ctx, light, -8, sacY - 2, 1, 1);
        break;
    }
    case "burster": {
        const burst = cue === "burst";
        const radius = burst ? (still ? 3 : 2 + 2 * windup) : 2;
        for (const sac of [-5, 0, 5]) {
            ellipse(ctx, burst && flare ? hotEdge : base, sac, -10, radius, radius);
            rectangle(ctx, light, sac, -11, 1, 1);
        }
        break;
    }
    case "warder": {
        const guard = game.enemies.some(other => other.warded > 0);
        const wide = guard && (still || Math.floor(time * 4) % 2 === 0) ? 2 : 1;
        line(ctx, dark, 1, [7, -9, 9 + wob, -17]);
        line(ctx, dark, 1, [4, -10, 4 + wob, -18]);
        rectangle(ctx, light, 9, -18, wide, wide);
        rectangle(ctx, light, 4, -19, wide, wide);
        break;
    }
    case "hopper": {
        const leap = cue === "leap";
        line(ctx, dark, 2, leap && beat <= 1 ? [-6, -2, -13, -7, -11, 1]
            : leap ? [-6, -2, -13, -1, -18, 2] : [-6, -2, -11, -12, -13, 1]);
        const hot = leap && beat <= 1 && attack.remaining <= .2;
        line(ctx, hot ? hotEdge : base, 1, leap ? [-6, -3, -12, -5] : [-6, -3, -11, -11]);
        line(ctx, dark, 1, [-2, -2, -6, -11, -8, 1]);
        rectangle(ctx, light, -12, -13 + wob, 2, 2);
        break;
    }
    case "lasher": {
        const whip = cue === "whip";
        line(ctx, whip && attack.remaining <= .25 ? hotEdge : dark, 2,
            whip ? [-9, -4, -14, -11, -8, -16, -1, -14]
                : [-9, -4, -15, -8, -19, -5 + wob, -22, -9 + wob]);
        if (!whip) rectangle(ctx, light, -23, -10 + wob, 2, 2);
        else if (still || Math.floor(time * 6) % 2 === 0) rectangle(ctx, light, -1, -15, 2, 2);
        rectangle(ctx, base, -10, -6, 2, 2);
        break;
    }
    }
}

function drawPod(enemy, time, collapse = 0) {
    const still = reducedMotion.matches;
    const [dark, base, light] = broodTones.pod;
    const hatching = enemy.hatching;
    const swell = hatching > 0 && hatching <= 1
        ? (still ? 1.08 : 1 + (1 - hatching) * .12) : 1;
    const glow = swell > 1 && (still || Math.floor(time * 8) % 2 === 0);
    const ratio = enemy.maxHP ? enemy.hp / enemy.maxHP : 1;
    ellipse(ctx, "#14221abe", enemy.x, enemy.y + 4, 13, 4);
    ctx.save();
    ctx.translate(Math.round(enemy.x), Math.round(enemy.y));
    ctx.scale(swell, swell * (1 - collapse * .4));
    for (const root of [[-9, 3, -13, 6], [9, 3, 13, 6], [0, 4, 0, 7]]) {
        line(ctx, dark, 2, root);
    }
    ellipse(ctx, dark, 0, -5, 10, 13);
    ellipse(ctx, glow ? light : base, 0, -5, 8, 11);
    ellipse(ctx, light, -3, -9, 3, 4);
    line(ctx, "#6f7f3d", 1, [-5, -12, -2, -5, -5, 2]);
    line(ctx, "#6f7f3d", 1, [4, -13, 2, -4, 5, 3]);
    if (ratio < .66) line(ctx, dark, 1, [1, -13, -1, -9, 2, -6]);
    if (ratio < .33) line(ctx, dark, 1, [-6, -4, -3, -1, -6, 2]);
    ctx.restore();
    if (collapse > 0) return;
    if (enemy.hp < enemy.maxHP) {
        rectangle(ctx, "#152317", enemy.x - 9, enemy.y - 21, 18, 2);
        rectangle(ctx, "#f1ae7a", enemy.x - 9, enemy.y - 21, 18 * ratio, 2);
    }
}

const tones = {
    gold: "#f5dfa0", red: "#f6a57b", green: "#c2f292",
    frost: "#b8ebf3", arcane: "#dab3f7", steel: "#e4ead0", aid: "#a8ffdb",
};

const bladeJobs = new Set(["검사", "암살자", "창술사", "낫술사", "채찍술사", "변신술사"]);
const weaponTips = { 검사: 25, 암살자: 18, 창술사: 30, 격투가: 17,
    "해머 전사": 28, 성기사: 23, 낫술사: 32, 변신술사: 21 };

function drawGlint(x, y, color, size) {
    x = Math.round(x);
    y = Math.round(y);
    shape(ctx, color, [x - size, y, x, y - size, x + size, y, x, y + size]);
    rectangle(ctx, "#fff4d6", x, y, 1, 1);
}

function drawEffectFrame(sheet, row, phase, size, x = 0, y = 0) {
    if (row < 0 || sheet.naturalWidth !== 512 || row * 64 >= sheet.naturalHeight) {
        return false;
    }
    const frame = Math.min(7, Math.floor(phase * 8));
    ctx.drawImage(sheet, frame * 64, row * 64, 64, 64,
        Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    return true;
}

function drawCombatFx(effect, phase, size, x, y, kind, angle = 0) {
    const still = reducedMotion.matches;
    const drawn = globalThis.MoltFX?.combat(ctx, effect, phase, {
        run: game, still, size, x, y, kind, angle,
    });
    if ((kind === undefined || kind === effect.kind) && effect.slot) {
        const stage = hunterStage();
        if (stage) MoltEvolution.drawTechnique(ctx, game.lead, effect, x, y, angle, stage, still);
    }
    return drawn;
}

function drawStormCrest(effect, phase) {
    if (effect.tone === "frost") {
        for (const [x, y, height] of [[-25, 3, 14], [-15, -5, 24], [-3, 3, 31],
            [10, -1, 19], [23, 6, 12]]) {
            const top = y - height * Math.min(1, .5 + phase * 4);
            shape(ctx, "#16465d", [x - 6, y, x - 3, top + 5, x + 2, top - 2, x + 6, y + 2]);
            shape(ctx, "#76cfe5", [x - 4, y - 2, x + 1, top, x + 4, y, x, y + 1]);
            line(ctx, "#e7fbff", 2, [x - 3, y - 4, x + 1, top + 2]);
        }
        return;
    }

    const shift = phase < .19 ? 0 : phase < .32 ? 3 : -2;
    const bolt = [11 + shift, -62, 3 + shift, -48, 13, -40, -3 + shift, -24,
        4, -17, -2, -3];
    for (const [width, color] of [[9, "#234b8b"], [5, "#65b5ff"], [2, "#e5fbff"]]) {
        line(ctx, color, width, bolt);
    }
    line(ctx, "#90d6ff", 2, [3 + shift, -48, -10, -41, -14, -28, -25, -22]);
    line(ctx, "#97e7ff", 2, [-3 + shift, -24, -15, -16, -21, -4]);
    line(ctx, "#e3fbff", 2, [-2, -3, 11, -2, 19, 4]);
    if (phase < .32) drawGlint(-2, -3, "#88d8ff", 7);
}

function drawArrowRain(phase) {
    for (const [index, x] of [-23, 14, -9, 25, 4].entries()) {
        const fall = Math.max(0, Math.min(1, (phase - index * .075) * 3.4));
        if (fall === 0) continue;
        const y = -56 + fall * (60 + index % 3 * 4);
        const tipX = x + fall * 12;
        const shaft = [tipX - 5, y - 19, tipX, y];
        line(ctx, "#393628", 3, shaft);
        line(ctx, "#ffe5ae", 1, shaft);
        shape(ctx, "#fff4d6", [tipX, y, tipX - 4, y - 5, tipX + 1, y - 6]);
    }
}

function drawUltimateFinish(effect, phase, x, y, color, size, angle = 0) {
    const still = reducedMotion.matches;
    const emphasis = Math.min(1, Math.max(0, ((effect.beat ?? .30) - .30) / .32));
    const scale = Math.round(size * (.9 + emphasis * .10));
    drawCombatFx(effect, .14 + phase * .78, still ? 32 : scale, x, y, "crescendo", angle);
    if (still) return;

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.globalAlpha *= Math.min(1, (1 - phase) * 1.6);
    if (effect.job === "원소술사" && effect.kind === "zone") {
        drawStormCrest(effect, phase);
        ctx.restore();
        return;
    }
    ctx.rotate(angle);
    if (effect.kind === "swing" && phase < .72) {
        const lift = phase * 11;
        shape(ctx, "#263432", [-18, 6 + lift, 7, -13 + lift, 28, -11 + lift,
            38, -2 + lift, 27, 9 + lift, 29, 1 + lift, 11, -6 + lift]);
        shape(ctx, color, [-16, 6 + lift, 7, -11 + lift, 26, -9 + lift,
            36, -2 + lift, 26, 7 + lift, 28, 1 + lift, 10, -6 + lift]);
        line(ctx, "#fff4d6", 2, [4, -8 + lift, 10, -9 + lift, 25, -8 + lift, 34, -2 + lift]);
    } else if (effect.kind === "zone" && effect.job === "궁수") {
        drawArrowRain(phase);
    } else if (effect.kind === "zone" && phase < .75) {
        for (const [side, height] of [[-19, 12], [-11, 22], [2, 28], [11, 18], [23, 10]]) {
            const top = -height * Math.min(1, .5 + phase * 4);
            const base = 5 + side % 6;
            if (effect.job === "연금술사") {
                const lift = Math.round(phase * (12 + height));
                drawGlint(side + Math.sign(side) * lift * .25, base - lift, color, 3 + height % 3);
            } else {
                shape(ctx, color,
                    [side - 3, base, side + 1, top, side + 4, base - 2, side, base + 2]);
                if (phase < .43) rectangle(ctx, "#fff4d6", side, top + 6, 2, 4);
            }
        }
    }
    if (phase < .32) drawGlint(0, 0, color, 4 + emphasis * 2);
    const drift = phase * 16;
    for (const [along, up] of [[-10, 4], [-6, -5], [8, -9], [12, 5]]) {
        const px = along + Math.sign(along) * drift;
        const py = up - 3 - drift;
        line(ctx, color, 1, [px, py, px + Math.sign(along) * 3, py - 2]);
    }
    ctx.restore();
}

function drawArtilleryFlame(x, y, phase, still) {
    const rise = still ? 0 : Math.round(phase * 14);
    const plume = still ? 3 : 2 + phase * 4.7;
    globalThis.MoltFX?.draw(ctx, "fire/flame-pillar", plume / 12,
        x, y - 23 - rise / 2, still ? 41 : 69, { alpha: .94 });
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y) - 5);
    ctx.globalAlpha *= Math.max(.1, 1 - phase * 1.2);
    shape(ctx, "#e3682d", [-18, 4, -10, -6, -4, -6, 0, -20 + rise / 2,
        5, -9, 13, -12, 10, -4, 20, 3, 9, 7, -7, 6]);
    shape(ctx, "#ffd36b", [-12, 3, -6, -3, -2, -2, 1, -10, 4, -4, 11, 1, 6, 5, -5, 5]);
    if (phase < .36) rectangle(ctx, "#fff4d6", -3, -2, 7, 4);
    if (!still) {
        for (const [side, height] of [[-1, 4], [1, 11], [-1, 18], [1, 25]]) {
            const spread = side * (9 + height * .31 + phase * 16);
            rectangle(ctx, height % 2 ? "#f5a449" : "#ffe69e", spread, -height - rise, 2, 2);
        }
    }
    ctx.restore();
}

function drawTechniqueContact(effect, phase, release) {
    if (effect.job === "원소술사" || effect.job === "엔지니어") {
        const frost = effect.tone === "frost" && effect.job === "원소술사";
        const id = frost ? "ice/ice-shatter" : "lightning/zap-hit";
        const first = frost ? 3 : 1;
        globalThis.MoltFX?.draw(ctx, id, (first + phase * 3.7) / 12, -5, -1, 66, { alpha: .9 });
        const spread = 3 + phase * 8;
        line(ctx, frost ? "#68cadf" : "#529ffa", 3, [-19, 5, -11, -2, -6, 2, 0, 0, 8, -spread]);
        line(ctx, "#d4fafa", 1, [-19, 5, -11, -2, -6, 2, 0, 0, 8, -spread]);
        line(ctx, release, 1, [-6, 2, -2, 6, 6, 6 + spread]);
    } else if (bladeJobs.has(effect.job)) {
        const drift = phase * 6;
        const cut = [-17, 9 + drift, -10, 7 + drift, 4, -3 + drift, 15, -12 + drift];
        line(ctx, release, 3, cut);
        line(ctx, "#fff4d6", 1, cut);
    } else if (effect.job !== "포격수") {
        const drift = phase * 10;
        line(ctx, release, 2, [-19 - drift, 6, -10 - drift, 2]);
        line(ctx, release, 2, [11 + drift, -3, 18 + drift, -8]);
    }
}

function drawShot(effect, color, life, size) {
    const { x, y, toX, toY, job, connected, piercing, kind, slot } = effect;
    const still = reducedMotion.matches;
    const lob = kind === "launch";
    const caught = connected && !piercing;
    const travel = caught ? 1 : still ? .18 : 1 - life;
    const distance = Math.hypot(toX - x, toY - y);
    const lift = lob && !still ? Math.sin(travel * Math.PI) * 22 : 0;
    const angle = Math.atan2(toY - y, toX - x);
    if (life > .55) {
        drawCombatFx(effect, 1 - life, size + 8,
            x + Math.cos(angle) * 13, y + Math.sin(angle) * 13 - 6, "release", angle);
    }
    ctx.translate(
        Math.round(x + (toX - x) * travel),
        Math.round(y + (toY - y) * travel - 5 - lift)
    );
    ctx.rotate(angle);

    const shaft = Math.min(distance * travel, still ? 5 : lob ? 16 : 10 + size / 3);
    line(ctx, "#25302c", slot === "attack" ? 5 : 4, [-shaft, 0, 2, 0]);
    line(ctx, color, lob || slot === "attack" ? 2 : 1, [-shaft, 0, 2, 0]);
    if (job === "궁수" || job === "창술사" || job === "원소술사") {
        shape(ctx, "#fff4d6", [-3, -2, 4, 0, -3, 2, -1, 0]);
    } else if (job === "원반 사냥꾼" || job === "사령술사" || job === "엔지니어") {
        drawGlint(0, 0, color, 4);
    } else {
        rectangle(ctx, "#fff4d6", -2, -1, 4, 2);
    }
    if (!drawCombatFx(effect, 1 - life, size, -3, 0) &&
        job !== "비전술사" && job !== "사령술사" && job !== "엔지니어") {
        drawEffectFrame(skillSheet, jobNames.indexOf(job), still ? .125 : (1 - life) * .42, size);
    }
    if (effect.slot === "r" && !lob) {
        const trail = still ? 6 : job === "비전술사" ? 42 : 20;
        line(ctx, "#253b3c", 6, [-trail, 1, 4, 1]);
        line(ctx, color, 3, [-trail, 1, 5, 0]);
        line(ctx, "#fff4d6", 1, [-trail * .65, 1, 6, 0]);
        if (!connected) drawUltimateFinish(effect, 1 - life, -2, -4, color, 76);
    }
}

function drawMoltShell(stage, phase, still) {
    if (!still && phase >= .78) return;
    const { x, y } = game.player;
    const glow = ["#a5d3bb", "#eed09b", "#c5aee1"][stage - 1];
    const drift = still ? 0 : Math.round(phase * 18);
    ctx.save();
    ctx.globalAlpha *= still ? .72 : 1 - phase / .78;
    for (const direction of [-1, 1]) {
        ctx.save();
        ctx.translate(Math.round(x) + direction * (15 + drift), Math.round(y) - 13 - drift / 2);
        ctx.scale(direction, 1);
        if (!still) ctx.rotate(phase * .7);
        shape(ctx, "#252932", [-8, -7, -4, -13, 5, -16, 2, -9, 5, -4, 1, 4, -4, 7, -8, 1]);
        shape(ctx, glow, [-6, -7, -3, -12, 3, -14, 0, -8, 3, -4, 0, 2, -4, 5, -6, 0]);
        line(ctx, "#fff4d6", 1, [-5, -6, -2, -11, 1, -13]);
        ctx.restore();
    }
    ctx.restore();
}

function drawAugment(effect, phase, x, y, still) {
    const label = effect.name ? effect.name + " · " + effect.rank + "단계" : "";
    const size = still ? 37 : effect.rank >= 3 ? 88 : 76;
    const stage = MoltEvolution.thresholds.indexOf(effect.appliedRanks) + 1;
    if (stage) drawMoltShell(stage, phase, still);
    drawCombatFx(effect, phase, size, x, y - 13);
    const rise = still ? 0 : Math.round(Math.min(.65, phase) * 14);
    const bannerY = y - 39 - rise;
    const glow = ["#a5d3bb", "#eed09b", "#c5aee1"][Math.min(2, (effect.rank || 1) - 1)];
    drawGlint(x - 22 - rise / 2, y - 12 - rise, glow, still ? 2 : 4);
    drawGlint(x + 19 + rise / 2, y - 17 - rise, glow, 3);
    if (!label) return;
    ctx.font = "600 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = Math.ceil(ctx.measureText(label).width) + 14;
    rectangle(ctx, "#171d22f2", x - width / 2, bannerY, width, 16);
    rectangle(ctx, glow, x - width / 2, bannerY, 2, 16);
    ctx.fillStyle = glow;
    ctx.fillText(label, Math.round(x), bannerY + 8);
}

function drawEffect(effect, terminalAge = 0, depth = false) {
    const { kind, x, y, angle, job, channel, slot } = effect;
    const still = reducedMotion.matches;
    const life = Math.max(0, Math.min(1, (effect.remaining - terminalAge) / effect.duration));
    const phase = still ? .25 : 1 - life;
    const color = tones[effect.tone] || (kind === "hurt" ? tones.red : tones.gold);
    const row = jobNames.indexOf(job);
    const technique = channel === "special" || channel === "aid";
    const ultimate = slot === "r";
    const basic = slot === "attack";
    const size = still ? 29 : ultimate ? 55 : technique ? 48 : basic ? 54 : 39;
    const release = channel === "aid" ? tones.aid : color;
    ctx.save();
    ctx.globalAlpha = still ? .75 : Math.min(1, life * 2.5);
    if (depth) ctx.globalAlpha *= kind === "hit" ? .75 : .52;

    switch (kind) {
    case "cast": {
        if (ultimate && phase > .62) break;
        const length = ultimate ? 10 : 13;
        const handX = x + Math.cos(angle) * length;
        const handY = y + Math.sin(angle) * length - 10;
        const charge = ultimate ? Math.min(1, phase / .62) : phase;
        if (ultimate && !still) ctx.globalAlpha *= .75 + charge * .25;
        drawCombatFx(effect, charge, still ? 27 : ultimate ? 67 : 40,
            handX, handY, kind, still ? 0 : angle);
        if (!still || !ultimate) drawGlint(handX, handY, release, ultimate ? 3 + charge * 5 : 2);
        if (ultimate && !still) {
            const drift = Math.round(14 - charge * 9);
            rectangle(ctx, release, handX - drift, handY - 5, 2, 3);
            rectangle(ctx, release, handX + drift, handY + 2, 3, 2);
            rectangle(ctx, "#fff4d6", handX + 1, handY - drift, 2, 2);
        }
        break;
    }
    case "hit":
    case "hurt":
    case "block": {
        ctx.translate(Math.round(x), Math.round(y) - 6);
        if (!still && kind === "hit") ctx.rotate(angle);
        const contact = still ? 22 : kind !== "hit" ? 36 : ultimate ? 76 : technique ? 68 : 45;
        if (!drawCombatFx(effect, phase, contact, 0, 0)) {
            drawGlint(0, 0, release, technique ? 4 : 3);
        }
        if (ultimate && kind === "hit") {
            if (!still) ctx.rotate(-angle);
            drawUltimateFinish(effect, phase, 0, -6, release, 80, still ? 0 : angle);
        } else if (technique && kind === "hit" && !still) {
            drawTechniqueContact(effect, phase, release);
            if (life > .73) drawGlint(0, 0, release, 5);
        } else if (basic && kind === "hit" && life > .69) {
            drawGlint(0, 0, release, still ? 2 : 4);
        }
        break;
    }
    case "dodge":
        if (still) break;
        ctx.translate(x, y + 3);
        ctx.rotate(angle);
        drawCombatFx(effect, phase, 36, -8, -6);
        for (const [offset, side] of [[-7, -4], [-5, 2], [-12, 1]]) {
            rectangle(ctx, "#bbd0a9", offset - phase * 5, side, 5, 1);
        }
        break;
    case "spit": {
        const reach = 168 * phase;
        for (let pellet = 0; pellet < 3; pellet += 1) {
            const travel = reach * (1 - pellet * .12);
            rectangle(ctx, color, Math.round(x + Math.cos(angle) * travel) - 1,
                Math.round(y + Math.sin(angle) * travel) - 1, 3, 2);
        }
        break;
    }
    case "shard": {
        const reach = 250 * phase;
        for (let piece = 0; piece < 4; piece += 1) {
            const travel = reach * (1 - piece * .1);
            const drift = (piece - 1.5) * 3;
            rectangle(ctx, color,
                Math.round(x + Math.cos(angle) * travel - Math.sin(angle) * drift) - 2,
                Math.round(y + Math.sin(angle) * travel + Math.cos(angle) * drift) - 1, 4, 2);
        }
        break;
    }
    case "burst": {
        const reach = 40 * phase;
        for (let spark = 0; spark < 8; spark += 1) {
            const spread = spark * Math.PI / 4;
            rectangle(ctx, color, Math.round(x + Math.cos(spread) * reach) - 1,
                Math.round(y + Math.sin(spread) * reach) - 1, 3, 3);
        }
        if (phase < .5) drawGlint(x, y, tones.gold, 4);
        break;
    }
    case "leap": {
        const reach = 22 * (still ? .5 : phase);
        for (let dust = 0; dust < 6; dust += 1) {
            const spread = dust * Math.PI / 3;
            rectangle(ctx, color, Math.round(x + Math.cos(spread) * reach) - 1,
                Math.round(y + Math.sin(spread) * reach * .5) - 1, 3, 2);
        }
        if (phase < .4) drawGlint(x, y, tones.gold, 4);
        break;
    }
    case "whip": {
        const faded = ctx.globalAlpha;
        for (let tail = 0; tail < 10; tail += 1) {
            const spread = angle + (still ? .5 : phase) * Math.PI * 2 - tail * .16;
            ctx.globalAlpha = tail >= 6 ? faded * .5 : faded;
            rectangle(ctx, color, Math.round(x + Math.cos(spread) * 58) - 1,
                Math.round(y + Math.sin(spread) * 58) - 1, 3, 2);
        }
        break;
    }
    case "molt": {
        const reach = 42 * phase;
        for (let flake = 0; flake < 10; flake += 1) {
            const spread = flake * Math.PI / 5;
            rectangle(ctx, color, Math.round(x + Math.cos(spread) * reach) - 1,
                Math.round(y + Math.sin(spread) * reach * .6 + 6 * phase) - 1, 2, 3);
        }
        drawGlint(x, y - 20, tones.frost, 5);
        break;
    }
    case "launch":
    case "shot":
        drawShot(effect, release, life, kind === "launch" ? still ? 20 : ultimate ? 43 : 27 : size);
        break;
    case "swing":
    case "echo": {
        ctx.translate(Math.round(x), Math.round(y) - 4);
        ctx.rotate(angle);
        const tip = job ? (weaponTips[job] || 22) + (ultimate ? 7 : basic || technique ? 3 : 0)
            : 24;
        const lift = still ? 1 : phase * 10;
        if (bladeJobs.has(job) || job === "성기사" || !basic) {
            const edge = 7 + (ultimate ? 3 : 0);
            const sweep = [5, -edge + lift, tip - 6, -edge + lift, tip, lift,
                tip - 5, edge + lift, tip - 4, lift, tip - 10, -4 + lift];
            shape(ctx, "#20272a", sweep);
            line(ctx, release, 3, [5, -edge + lift, tip - 6, -edge + lift, tip, lift]);
            line(ctx, "#fff4d6", 1, [tip - 8, -edge + lift, tip - 1, -1 + lift]);
        } else if (phase < .72) {
            const drift = Math.round(phase * 12);
            line(ctx, release, 2, [8 + drift, -8, 15 + drift, -10]);
            line(ctx, release, 2, [8 + drift, 3, 17 + drift, 7]);
        }
        const hand = Math.round(tip * .52);
        if (!drawCombatFx(effect, phase, size, hand, -3)) {
            drawEffectFrame(skillSheet, row, .125 + phase * .8, size, hand, -3);
        }
        if (ultimate) drawUltimateFinish(effect, phase, hand + 4, -4, release, 102);
        break;
    }
    case "focus": {
        const handX = x + Math.cos(angle) * 12;
        const handY = y + Math.sin(angle) * 12 - 7;
        drawGlint(handX, handY, release, still ? 2 : 2 + Math.floor(phase * 3));
        drawCombatFx(effect, phase, still ? 24 : basic ? 44 : 37, handX, handY);
        break;
    }
    case "shield": {
        const { player } = game;
        ctx.globalAlpha *= .8;
        if (!drawEffectFrame(skillSheet, jobNames.indexOf("성기사"), phase, 40,
            player.x, player.y - 7)) {
            drawGlint(player.x, player.y - 16, release, 3);
        }
        drawCombatFx(effect, phase, still ? 28 : 43, player.x, player.y - 8);
        break;
    }
    case "portal":
    case "summon":
    case "install":
        if (kind !== "portal" || !drawCombatFx(effect, phase, still ? 41 : 76,
            x, y - 15, "portalCore")) {
            drawEffectFrame(skillSheet, row, phase, effect.variant === "entry" ? 34 : 46, x, y - 8);
        }
        const sigil = kind === "summon" && job === "사령술사";
        drawCombatFx(effect, phase, still ? 30 : sigil ? 76 : 53,
            x, y - (kind === "install" ? 5 : 14));
        break;
    case "zone":
        if (slot === "attack" && effect.fromX !== undefined) {
            const handX = effect.fromX + Math.cos(angle) * 12;
            const handY = effect.fromY + Math.sin(angle) * 12 - 8;
            drawCombatFx(effect, phase, still ? 20 : 29, handX, handY, "release", angle);
        }
        if (job === "포격수") {
            drawCombatFx(effect, phase, still ? 32 : technique ? 76 : 56, x, y - 23);
            if (ultimate) drawUltimateFinish(effect, phase, x, y - 14, release, 124);
            if (slot !== "w" && slot !== "e") drawArtilleryFlame(x, y, phase, still);
            break;
        }
        if (ultimate) drawUltimateFinish(effect, phase, x, y - 9, release, 120);
        const wideVortex = slot === "w" && job === "변신술사" ||
            slot === "e" && job === "비전술사";
        const burst = wideVortex ? 126 : technique ? 76 : 57;
        if (drawCombatFx(effect, phase, still ? size : burst, x, y - (wideVortex ? 19 : 7))) {
            break;
        }
        if (!technique || job === "드루이드" || job === "포격수") {
            drawEffectFrame(skillSheet, row, .125 + phase * .8, size, x, y - 7);
        } else if (job !== "연금술사" && job !== "엔지니어" && job !== "비전술사") {
            drawGlint(x, y - 4, release, 4);
        }
        break;
    case "augment":
        drawAugment(effect, phase, x, y, still);
        break;
    case "heal":
    case "revive":
        drawCombatFx(effect, phase, still ? 32 : kind === "revive" ? 75 : 53, x, y - 12);
        break;
    case "death":
        if (effect.actor?.kind === "boss") {
            drawCombatFx(effect, phase, still ? 36 : 98, x, y - 15, "finisher");
            if (!still) {
                globalThis.MoltFX?.draw(ctx, "impacts/crit-hit", phase, x, y - 13, 63, { alpha: .72 });
            }
        }
        // falls through
    case "spawn":
        for (let index = 0; index < (still ? 2 : 5); index++) {
            rectangle(ctx, color, x - 10 + index * 5, y - (index % 3) * 3 - phase * 15, 1, 2);
        }
        break;
    }
    ctx.restore();
}

const forestMotes = ["#c4d086", "#b0c6bd", "#cead82", "#d8b4d4"];
const trailTones = ["#ad8a57", "#a2896d", "#b18a55", "#aa8173"];
const bossPhases = ["", "앞발과 파편", "도약 돌진", "광폭"];
let forestMap;
let mapWorld;
let entranceArt;
let depthArt;

// [life, color, font, rise] per damage-number kind.
const numberStyles = {
    damage: [.6, "#fff4d6", "600 8px sans-serif", 14],
    crit: [.8, "#ffd35a", "700 11px sans-serif", 18],
    hurt: [.7, "#ff8f7a", "600 9px sans-serif", 14],
    heal: [.8, "#b8f0a0", "600 8px sans-serif", 14],
};
const telegraphRanks = { burst: 0, leap: 1, charge: 2, whip: 3, spit: 4, gore: 5, slash: 6 };
const statusMarks = [["stun", "stun"], ["exposed", "exposed"], ["mark", "mark"],
    ["poison", "poison"], ["slow", "slow"]];
let streakCount = 0;
let streakPopAt = -1;
let streakBurstAt = -1;

function drawNumbers() {
    const entries = game.numbers;
    if (!Array.isArray(entries) || entries.length === 0) return;
    const still = reducedMotion.matches;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#1b2021";
    for (const entry of entries.slice(-(still ? 6 : 12))) {
        const [span, color, font, climb] = numberStyles[entry.kind] || numberStyles.damage;
        const age = entry.age || 0;
        const ratio = Math.max(0, Math.min(1, age / (entry.life || span)));
        const x = Math.round(entry.x);
        const y = Math.round(entry.y - (1 - (1 - ratio) ** 2) * climb);
        ctx.globalAlpha = ratio > .7 ? Math.max(0, (1 - ratio) / .3) : 1;
        if (entry.kind === "crit") drawCombatFx(entry, ratio, 22, x, y, "crit");
        const pop = entry.kind === "crit" ? 1.3 - Math.min(1, age / .1) * .3 : 1;
        const label = String(Math.max(1, Math.round(entry.amount || 0)));
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(pop, pop);
        ctx.font = font;
        ctx.strokeText(label, 0, 0);
        ctx.fillStyle = color;
        ctx.fillText(label, 0, 0);
        ctx.restore();
    }
    ctx.restore();
}

// One symbol per enemy: the telegraph outranks every status, order over distance.
function drawOverhead(camera, time) {
    const still = reducedMotion.matches;
    const loop = still ? .36 : time * 1.4 % 1;
    const { player } = game;
    const cues = [];
    const marks = [];
    for (const enemy of game.enemies) {
        if (enemy.hp <= 0 || !inView(camera, enemy, 65)) continue;
        const attack = enemy.attack;
        const rank = attack ? telegraphRanks[attack.kind] : undefined;
        const far = (enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2;
        if (rank !== undefined && enemy.kind !== "boss" && (attack.sequence ?? 1) <= 1) {
            cues.push({ enemy, rank, far, windup: 1 - attack.remaining / attack.duration });
            continue;
        }
        const status = statusMarks.find(([timer]) => enemy[timer] > 0);
        if (status) marks.push({ enemy, key: status[1], far });
    }
    cues.sort((a, b) => a.rank - b.rank || a.far - b.far);
    marks.sort((a, b) => a.far - b.far);
    for (const mark of marks.slice(0, still ? 4 : 6)) {
        const { enemy } = mark;
        drawCombatFx(enemy, loop, 16, enemy.x, enemy.y - (enemy.radius || 8) - 18, mark.key);
    }
    for (const cue of cues.slice(0, 3)) {
        const { enemy } = cue;
        drawCombatFx(enemy, still ? .36 : cue.windup, 18,
            enemy.x, enemy.y - (enemy.radius || 8) - 18, "telegraph");
    }
}

function drawLevelUp() {
    const still = reducedMotion.matches;
    const rise = game.effects.find(effect => effect.kind === "levelup" && effect.remaining > 0);
    if (!rise) return;
    const life = Math.max(0, Math.min(1, rise.remaining / rise.duration));
    ctx.save();
    ctx.globalAlpha = Math.min(1, life / .3);
    drawCombatFx(rise, still ? .3 : 1 - life, still ? 30 : 44, rise.x, rise.y, "levelup");
    ctx.restore();
}

function drawStreak(time) {
    const streak = game.streak;
    const count = streak?.count || 0;
    const still = reducedMotion.matches;
    if (count !== streakCount) {
        if (count > streakCount) {
            if (!still) streakPopAt = time;
            if (count >= 5 && count % 5 === 0) streakBurstAt = time;
        }
        streakCount = count;
    }
    const { player } = game;
    const burst = time - streakBurstAt;
    if (streakBurstAt >= 0 && burst >= 0 && burst < .5) {
        drawCombatFx(streak, burst / .5, 36, player.x, player.y - 30, "streak");
    }
    if (count < 3) return;
    const pop = time - streakPopAt;
    const grow = streakPopAt >= 0 && pop >= 0 && pop < .12 ? 1.25 - pop / .12 * .25 : 1;
    ctx.save();
    ctx.translate(Math.round(player.x), Math.round(player.y) - 30);
    ctx.scale(grow, grow);
    ctx.font = "600 9px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = count >= 10 ? "#ff8a4a" : count >= 6 ? "#ffc45a" : "#f3e2a0";
    ctx.fillText("\u00d7" + count, 0, 0);
    ctx.restore();
    const left = Math.max(0, 14 * (1 - (streak.idle || 0) / 2.5));
    rectangle(ctx, "#f3e2a0", Math.round(player.x) - 7, Math.round(player.y) - 24, left, 1);
}

function followCamera(world, player) {
    const width = viewportWidth;
    const height = viewportHeight;
    return {
        x: Math.round(Math.max(0, Math.min(world.width - width, player.x - width / 2))),
        y: Math.round(Math.max(0, Math.min(world.height - height, player.y - height / 2))),
        width,
        height
    };
}

function inView(camera, { x, y }, margin = 0) {
    return x >= camera.x - margin && x <= camera.x + camera.width + margin &&
        y >= camera.y - margin && y <= camera.y + camera.height + margin;
}

function buildForestMap(world) {
    const band = world.width / trailTones.length;
    const seam = 76;
    const regionWidth = band + seam * 2;
    const depthHeight = (depthArt?.naturalHeight ?? 0) / (trailTones.length - 1);
    const sourceWidth = Math.max(entranceArt?.naturalWidth ?? 0, depthArt?.naturalWidth ?? 0);
    const sourceHeight = Math.max(entranceArt?.naturalHeight ?? 0, depthHeight);
    // Cache at the detail supplied by the art, with at most twice the world density.
    const map = document.createElement("canvas");
    const density = Math.min(2, Math.max(1, sourceWidth * 5 / 6 / regionWidth));
    map.width = Math.min(8192, Math.ceil(world.width * density));
    map.height = Math.min(world.height * 2, Math.max(world.height, Math.ceil(sourceHeight)));
    const scaleX = map.width / world.width;
    const scaleY = map.height / world.height;
    const ground = map.getContext("2d");
    ground.scale(scaleX, scaleY);
    const region = document.createElement("canvas");
    region.width = Math.ceil(regionWidth * scaleX);
    region.height = map.height;
    const brush = region.getContext("2d");
    brush.imageSmoothingQuality = "high";
    for (let index = 0; index < trailTones.length; index++) {
        brush.clearRect(0, 0, region.width, region.height);
        const hasDepth = index > 0 && depthArt && Number.isInteger(depthHeight);
        const art = hasDepth ? depthArt : entranceArt;
        if (art) {
            const inset = Math.floor(art.naturalWidth / 12);
            brush.drawImage(art, inset, hasDepth ? (index - 1) * depthHeight : 0,
                art.naturalWidth - 2 * inset, hasDepth ? depthHeight : art.naturalHeight,
                0, 0, region.width, region.height);
        } else {
            brush.drawImage(forest, 0, 0, region.width, region.height);
        }
        if (index) {
            brush.save();
            brush.globalCompositeOperation = "destination-in";
            const fade = brush.createLinearGradient(0, 0, seam * 2 * scaleX, 0);
            fade.addColorStop(0, "transparent");
            fade.addColorStop(1, "black");
            brush.fillStyle = fade;
            brush.fillRect(0, 0, region.width, region.height);
            brush.restore();
        }
        ground.drawImage(region, index * band - seam, 0, regionWidth, world.height);
    }

    const route = [{ x: 0, y: 305 }, { x: 205, y: 270 }, ...world.sites, world.nest,
        { x: world.width, y: world.nest.y - 4 }];
    for (const [index, site] of route.slice(1).entries()) {
        const last = route[index];
        const tone = trailTones[(site.zone || last.zone || 4) - 1];
        const span = site.x - last.x;
        const bend = index % 2 ? 11 : -11;
        for (let offset = 9; offset < span; offset += 7) {
            const progress = offset / span;
            const x = last.x + offset;
            const y = last.y + (site.y - last.y) * (progress ** 2 * (3 - 2 * progress)) +
                bend * Math.sin(progress * Math.PI);
            const spread = 8 + 6 * Math.sin((x + site.x) * .036);
            for (const strand of [-2, -1, 0, 1, 2]) {
                const grain = (offset * 13 + (strand + 2) * 43 + index * 59) % 31;
                if (grain < 6) continue;
                const dirtX = Math.round(x + grain % 7 - 3);
                const dirtY = Math.round(y + strand * spread * .7 + grain % 8 - 5);
                const alpha = strand === 0 ? "53" : Math.abs(strand) === 1 ? "39" : "25";
                shape(ground, tone + alpha, [dirtX - 5, dirtY + 2, dirtX - 3, dirtY - 1,
                    dirtX + grain % 9, dirtY - 2, dirtX + 5, dirtY + 1,
                    dirtX + 2, dirtY + 3, dirtX - 3, dirtY + 3]);
                if (grain % 5 === 0) rectangle(ground, tone + "80", dirtX + 1, dirtY, 3, 1);
            }
            if (offset % 4 === 0) {
                const side = offset % 3 === 0 ? 1 : -1;
                const stoneY = Math.round(y + side * (12 + offset % 15));
                rectangle(ground, "#1d25238f", x, stoneY + 1, 5, 2);
                rectangle(ground, tone + "70", x, stoneY, 4, 1);
            }
        }
    }
    return map;
}

function drawForest(world, camera, time) {
    if (mapWorld !== world) {
        forestMap = buildForestMap(world);
        mapWorld = world;
    }
    const scaleX = forestMap.width / world.width;
    const scaleY = forestMap.height / world.height;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    // Bilinear sampling keeps the moving viewport affordable at 5K.
    ctx.imageSmoothingQuality = "low";
    ctx.drawImage(forestMap, camera.x * scaleX, camera.y * scaleY,
        camera.width * scaleX, camera.height * scaleY,
        camera.x, camera.y, camera.width, camera.height);
    ctx.restore();
    ctx.globalAlpha = .66;
    for (let index = Math.floor(camera.x / 28); index <= (camera.x + camera.width) / 28; index++) {
        const x = index * 28 + index * 19 % 25;
        const y = 32 + index * 47 % (world.height - 64);
        const drift = reducedMotion.matches ? 0 : Math.sin(time * .8 + index) * 7;
        const color = forestMotes[Math.min(3, Math.floor(4 * x / world.width))];
        rectangle(ctx, color, x + drift, y - drift / 2, 1, index % 5 ? 1 : 2);
    }
    ctx.globalAlpha = 1;
}

function drawDen(site, active, cleared) {
    const { x, y, index, zone } = site;
    const accent = cleared ? "#779e89" : active ? "#e1bd77" : "#666957";
    ctx.save();
    ctx.translate(x, y - 13);
    if (index % 2) ctx.scale(-1, 1);
    ctx.scale(1 + index % 3 * .12, 1 + index % 3 * .15);
    ellipse(ctx, "#101a18a5", 0, 3, 27, 8);
    if (zone === 1) {
        shape(ctx, "#31302a", [-26, 5, -19, -1, -13, -1, -11, -5, 9, -6,
            18, -2, 25, 2, 22, 7, 12, 9, -17, 8]);
        for (const [left, width, height] of [[-13, 5, 13], [1, 8, 20], [14, 5, 12]]) {
            ellipse(ctx, "#313b30", left, -height / 2, width + 1, height / 2 + 1);
            ellipse(ctx, "#746c4f", left - 1, -height / 2, width - 1, height / 2);
            line(ctx, "#b2a07c", 1, [left - 3, -height + 4, left - 4, -height + 9]);
            line(ctx, "#414a39", 1, [left, -height + 7, left + 2, -height + 10,
                left + 1, -height + 13]);
        }
        line(ctx, accent, 1, [-19, 2, -16, 0, -13, 1, -11, 0]);
    } else if (zone === 2) {
        for (const [left, width, height] of [[15, 8, 12], [-9, 15, 25], [8, 11, 17]]) {
            shape(ctx, "#3d4352", [left - 2, 4, left - 2, -height, left + 4, -height,
                left + 3, -3, left + 6, 3]);
            line(ctx, "#777688", 1, [left, -height + 6, left, -1, left + 2, 2]);
            shape(ctx, "#463554", [left - width, -height + 5, left - width + 6, -height - 2,
                left - 1, -height - 5, left + width - 3, -height - 3, left + width, -height,
                left + width - 4, -height + 4, left, -height + 6]);
            line(ctx, "#8d7495", 2, [left - width + 3, -height + 1, left - 1, -height - 3,
                left + width - 4, -height - 2]);
            line(ctx, "#6d6681", 1, [left - width + 5, -height + 4, left, -height + 5,
                left + width - 4, -height + 2]);
            rectangle(ctx, accent, left - 3, -height - 1, 2, 1);
        }
    } else if (zone === 3) {
        shape(ctx, "#302520", [-27, 6, -19, 0, -12, -17, -13, -27, -2, -24, 5, -20,
            16, -24, 20, -17, 18, -6, 26, 3, 29, 8, 14, 5, -14, 6]);
        shape(ctx, "#1a1c1b", [-11, 4, -8, -10, -3, -17, 6, -17, 12, -9, 13, 4]);
        line(ctx, "#74553c", 3, [-22, 4, -17, -3, -11, -15, -10, -24, -3, -22,
            5, -18, 14, -22, 18, -17, 16, -5, 24, 4]);
        line(ctx, "#9c7650", 1, [-20, 3, -16, -2, -11, -15, -10, -23, -4, -20]);
        line(ctx, "#5b483a", 2, [-18, 4, -10, 2, -12, -1, -6, -11]);
        line(ctx, accent, 1, [10, -19, 14, -20, 16, -17]);
    } else {
        for (const [left, height, wing] of [[-15, 18, -6], [13, 19, 7], [1, 32, -2]]) {
            shape(ctx, "#28333e", [left - 7, 2, left - 6, -height + 10, left + wing, -height,
                left + 8, -height + 12, left + 7, 3, left + 2, 6]);
            shape(ctx, "#486267", [left - 5, 2, left - 4, -height + 11, left + wing, -height + 3,
                left + 1, -height + 14, left + 2, 3]);
            line(ctx, "#879789", 1, [left - 4, -height + 11, left + wing, -height + 3]);
            line(ctx, accent, 1, [left + 1, -height + 15, left + 1, -height + 7]);
        }
    }
    ctx.restore();
}

function drawSites(world, camera) {
    const { siteIndex, destination } = game;
    for (const site of world.sites) {
        if (!inView(camera, site, 42)) continue;
        drawDen(site, site.index === siteIndex, site.index < siteIndex);
    }
    if (!inView(camera, world.nest, 70)) return;
    const { x, y } = world.nest;
    const open = siteIndex >= world.sites.length;
    ctx.save();
    ctx.translate(x, y - 24);
    ellipse(ctx, "#1b202799", 0, 16, 65, 12);
    shape(ctx, "#211d2a", [-63, 17, -51, -17, -42, -49, -23, -74, -6, -66,
        9, -81, 32, -68, 55, -29, 64, 17, 35, 20, -34, 21]);
    for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        shape(ctx, "#3a3e48", [61, 14, 51, -23, 40, -46, 22, -72, 11, -67,
            23, -52, 33, -31, 35, -2, 43, 15]);
        shape(ctx, side < 0 ? "#6b6670" : "#554f60", [48, 10, 47, -17, 37, -44,
            21, -70, 28, -63, 44, -49, 52, -28, 53, -9, 56, 10]);
        line(ctx, "#96907c", 1, [25, -63, 35, -48, 45, -32, 47, -18]);
        line(ctx, "#525261", 2, [38, -33, 48, -25, 55, -10, 52, 1, 60, 12]);
        line(ctx, "#9a967f", 1, [40, -27, 46, -23, 49, -10]);
        line(ctx, "#333e42", 2, [30, 15, 41, 9, 55, 11, 62, 17]);
        ctx.restore();
    }
    if (open) {
        const phase = reducedMotion.matches ? .36 : game.time / 2.4 % 1;
        MoltFX.draw(ctx, "arcane/portal", phase, 0, -31, 88, { alpha: .94 });
    } else {
        for (const [x, y, offset] of [[-31, -55, 25], [26, -55, -23], [-37, -26, 35]]) {
            line(ctx, "#4f4057", 7, [x, y, offset / 2, -21, offset, 12]);
            line(ctx, "#8c6886", 2, [x, y, offset / 2, -21, offset, 12]);
        }
    }
    ctx.restore();
    const shell = { x, y: y + 16, index: world.sites.length, zone: 4 };
    drawDen(shell, destination.status === "open", false);
}

function drawDestination(camera, destination) {
    if (!destination || destination.status === "boss" || game.phase === "won") return;
    const x = destination.x - camera.x;
    const y = destination.y - camera.y;
    const centerX = camera.width / 2;
    const centerY = camera.height / 2;
    const targetVisible = x >= 22 && x <= camera.width - 22 && y >= 30 && y <= camera.height - 19;
    const fighting = destination.status === "fighting";
    const trace = destination.kind === "trace" && destination.status === "tracking";
    const hunted = destination.kind === "hunt" && fighting;
    const color = trace ? "#abf1c2" : fighting ? "#f4ac81" : "#ffe2a5";
    if (trace && inView(camera, destination)) {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ellipse(ctx, "#16251b", 0, 3, 12, 5);
        shape(ctx, "#16251b", [0, -11, 9, -4, 0, 4, -9, -4]);
        shape(ctx, color, [0, -8, 6, -4, 0, 1, -6, -4]);
        rectangle(ctx, "#284c39", -1, -6, 2, 5);
        ctx.restore();
    }
    const angle = Math.atan2(y - centerY, x - centerX);
    let label = destination.name;
    let markerX = x;
    let markerY = y - 45;
    if (!targetVisible) {
        const dx = x - centerX;
        const dy = y - centerY;
        const ratio = Math.min((centerX - 15) / Math.abs(dx), (centerY - 16) / Math.abs(dy));
        markerX = centerX + dx * ratio;
        markerY = centerY + dy * ratio;
        const remaining = Math.ceil(Math.hypot(destination.x - game.player.x,
            destination.y - game.player.y) / 10);
        label += " · " + remaining + "m";
    }
    const objectiveMarker = targetVisible && (trace || hunted);
    markerY = Math.max(objectiveMarker ? 26 : 21, markerY);
    ctx.save();
    ctx.translate(Math.round(markerX), Math.round(markerY));
    if (targetVisible && hunted) {
        shape(ctx, "#171916", [-10, -8, -4, -5, 4, -5, 10, -8, 7, 4, 0, 9, -7, 4]);
        shape(ctx, color, [-7, -4, -3, -2, 3, -2, 7, -4, 5, 2, 0, 6, -5, 2]);
    } else if (targetVisible && trace) {
        shape(ctx, "#171916", [0, -9, 9, 0, 0, 9, -9, 0]);
        shape(ctx, color, [0, -5, 5, 0, 0, 5, -5, 0]);
    } else {
        ctx.rotate(targetVisible ? Math.PI / 2 : angle);
        shape(ctx, "#171916", [-8, -6, 8, 0, -8, 6, -5, 0]);
        shape(ctx, color, [-5, -4, 5, 0, -5, 4, -2, 0]);
    }
    ctx.restore();

    ctx.font = "600 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = Math.ceil(ctx.measureText(label).width) + 12;
    const labelX = Math.max(width / 2 + 6, Math.min(camera.width - width / 2 - 6, markerX));
    const labelY = objectiveMarker ? markerY - 24 : markerY < 28 ? markerY + 10 : markerY - 20;
    rectangle(ctx, "#151a16ed", labelX - width / 2, labelY, width, 14);
    rectangle(ctx, color, labelX - width / 2, labelY, 2, 14);
    ctx.fillStyle = color;
    ctx.fillText(label, Math.round(labelX), labelY + 7);
}

function elapsedTime(time) {
    const seconds = Math.floor(time);
    return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, "0")).join(":");
}

function augmentCount() {
    return "보유 증강 " + game.augments.size + " / " + game.maxAugmentTypes + "종";
}

const actionSlots = ["attack", "special", "w", "e", "aid", "r"];
const releaseEffects = new Set(["swing", "shot", "launch", "zone", "portal", "heal",
    "install", "summon", "shield", "dodge"]);

function recordHunterMotion() {
    const { player, cooldowns, time, effects } = game;
    for (const slot of actionSlots) {
        if (cooldowns[slot] > (previousCooldowns[slot] || 0) + .03) {
            const action = effects.findLast(effect =>
                effect.slot === slot && effect.duration - effect.remaining < .07);
            hunterAngle = action?.angle ?? Math.atan2(player.facingY, player.facingX);
            hunterChannel = slot;
            if (slot === "r") hunterCast = { time, angle: hunterAngle };
            else hunterAttack = time;
        }
        previousCooldowns[slot] = cooldowns[slot];
    }
    if (!hunterCast) return;
    const release = effects.findLast(effect => effect.slot === "r" &&
        releaseEffects.has(effect.kind) && effect.duration - effect.remaining < .07);
    if (release) {
        hunterAngle = release.angle ?? hunterAngle;
        hunterChannel = "r";
        hunterAttack = time;
        hunterCast = undefined;
    } else if (time - hunterCast.time > .85) {
        hunterCast = undefined;
    }
}

function render(terminalAge = 0) {
    const { player, boss, xp, nextXP, kills, cooldowns, cooldownMax, time, zone } = game;
    syncAugments();
    recordHunterMotion();
    const { world } = game;
    const camera = followCamera(world, player);
    const evolutionStage = hunterStage();
    const ultimate = MoltFX.prepareUltimate(game, camera, evolutionStage,
        reducedMotion.matches, terminalAge);
    const skills = MoltSkillFX.prepare(game, camera, evolutionStage,
        reducedMotion.matches, terminalAge);
    ctx.setTransform(arena.width / camera.width, 0, 0, arena.height / camera.height, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
    drawForest(world, camera, time);
    MoltFX.arenaUltimate(ctx, ultimate, false);
    drawSites(world, camera);
    MoltAtmosphere.background(ctx, game, reducedMotion.matches, camera);
    MoltSkillFX.drawGround(ctx, skills);

    for (const effect of game.effects) {
        if (effect.kind === "death" && effect.actor && effect.remaining > terminalAge &&
            inView(camera, effect.actor, 65)) {
            const { actor } = effect;
            const life = (effect.remaining - terminalAge) / effect.duration;
            const draw = actor.kind === "boss" || actor.kind === "nymph" ? drawMantis
                : actor.kind === "pod" ? drawPod : drawCreeper;
            ctx.save();
            ctx.globalAlpha = life;
            draw(actor, time, .2 + (1 - life) * .8);
            ctx.restore();
        }
    }

    const actors = [player, ...game.enemies.filter(actor => inView(camera, actor, 65))]
        .sort((a, b) => a.y - b.y);
    let nextSolid = 0;
    function drawSkillParts(depth) {
        if (skills.solids[nextSolid]?.depth > depth || nextSolid >= skills.solids.length) return;
        ctx.save();
        while (skills.solids[nextSolid]?.depth <= depth) {
            MoltSkillFX.drawSolid(ctx, skills.solids[nextSolid++]);
        }
        ctx.restore();
    }
    for (const actor of actors) {
        drawSkillParts(actor.y);
        const collapse = game.phase === "lost" ? Math.min(1, terminalAge / .33) : 0;
        if (actor === player) drawHunter(actor, time, collapse);
        else if (actor.kind === "boss" || actor.kind === "nymph") drawMantis(actor, time);
        else if (actor.kind === "pod") drawPod(actor, time);
        else drawCreeper(actor, time);
    }
    drawSkillParts(Infinity);
    MoltFX.arenaUltimate(ctx, ultimate, true);
    const shield = player.shield > 0 && game.effects.findLast(effect => effect.kind === "shield");
    let basicHits = reducedMotion.matches ? 2 : 5;
    let skillHits = reducedMotion.matches ? 2 : 3;
    let ultimateHits = reducedMotion.matches ? 1 : 2;
    for (const effect of game.effects) {
        if (effect.remaining <= terminalAge || effect.kind === "shield" && effect !== shield) continue;
        if (!inView(camera, effect, 90) && !inView(camera, { x: effect.toX, y: effect.toY }, 90)) {
            continue;
        }
        if (effect.kind === "hit") {
            const skill = effect.channel === "special" || effect.channel === "aid";
            if (effect.slot === "r" ? ultimateHits-- <= 0 :
                skill ? skillHits-- <= 0 : basicHits-- <= 0) continue;
        }
        drawEffect(effect, terminalAge, skills.effects.has(effect));
    }

    MoltAtmosphere.foreground(ctx, game, reducedMotion.matches, terminalAge, camera);
    drawOverhead(camera, time);
    drawLevelUp();
    drawStreak(time);
    drawNumbers();
    ctx.restore();
    drawDestination(camera, game.destination);
    if (routeMotif) {
        routeMotif.imageSmoothingEnabled = false;
        MoltAtmosphere.route(routeMotif, game, reducedMotion.matches, terminalAge);
    }

    setText("clock", elapsedTime(time));
    setText("healthText", Math.ceil(player.hp) + " / " + player.maxHP);
    setProgress("health", player.hp, player.maxHP);
    const level = game.level + " / " + game.maxLevel;
    setText("experienceLabel", nextXP ? "성장 " + level : "최대 성장");
    setText("experienceText", nextXP ? xp + " / " + nextXP + " XP" : level + "단계");
    setText("augmentCount", augmentCount());
    setText("evolutionStage", evolutionStage ? "진화 " + evolutionStage + "단계" : "진화 전");
    byId("experience").hidden = !nextXP;
    if (nextXP) setProgress("experience", Math.min(xp, nextXP), nextXP);
    setText("kills", kills);
    byId("bossHealth").hidden = !boss || boss.hp <= 0;
    if (boss) {
        const phase = boss.phase || 1;
        setText("bossPhase", boss.molt > 0 ? "탈피 중 · 약점 노출"
            : phase + "단계 · " + bossPhases[phase]);
        setProgress("bossProgress", boss.hp, boss.maxHP);
    }
    const rewards = game.regionRewards;
    const rewardLine = byId("routeReward");
    rewardLine.hidden = !rewards.length;
    if (rewards.length) setText("routeReward", "탐색 보상 · " + rewards.join(" / "));
    setText("zoneName", game.zoneName);
    setText("routeStage", zone + " / " + routeMarks.length + " 구역");
    setText("objective", game.objective);
    route.toggleAttribute("data-boss", Boolean(boss));
    routeMarks.forEach((mark, index) => {
        const current = index === zone - 1;
        mark.toggleAttribute("data-current", current);
        mark.toggleAttribute("data-complete", index < zone - 1);
        if (current) {
            const clearance = boss ? 1 - boss.hp / boss.maxHP : game.zoneProgress ?? 0;
            mark.style.setProperty("--clearance", Math.round(clearance * 100) + "%");
        }
    });
    for (const { button, remaining } of abilityControls) {
        const { input } = button.dataset;
        const cooldown = cooldowns[input] ?? 0;
        const readiness = button.disabled ? 0 : 1 - cooldown / (cooldownMax[input] || 1);
        button.style.setProperty("--readiness", Math.max(0, readiness).toFixed(3));
        button.toggleAttribute("data-cooling", cooldown > 0);
        const label = cooldown > 0 ? Math.ceil(cooldown) + "초" : "";
        if (remaining && remaining.textContent !== label) remaining.textContent = label;
    }
}

function updateShake(now) {
    const { jolt } = game;
    let trauma = Math.max(0, shake.trauma - 3 * (now - shake.at) / 1000);
    if (jolt.serial !== shake.serial) {
        trauma = Math.max(trauma, jolt.strength);
        shake = { serial: jolt.serial, trauma, angle: jolt.angle, at: now };
    }
    // The augment panel keeps the fight running; the page behind it must stay still.
    const swing = reducedMotion.matches || !augmentPanel.hidden ? 0
        : 4 * trauma * Math.cos((now - shake.at) / 1000 * Math.PI * 60);
    shakeX = Math.round(Math.cos(shake.angle) * swing);
    shakeY = Math.round(Math.sin(shake.angle) * swing);
}

function tick(now) {
    if (game && (arenaNeedsResize || arenaPixelRatio !== (window.devicePixelRatio || 1))) {
        resizeArena();
    }
    if (game && !modal) {
        const delta = previousTime === undefined ? 0 : Math.min(.05, (now - previousTime) / 1000);
        previousTime = now;
        if (delta > 0 && game.phase === "playing") {
            const gameTime = game.time;
            game.update(delta, pressed());
            if (game.time !== gameTime) queued.clear();
            sound?.observe(game);
        }
        if (game.phase === "playing") {
            updateShake(now);
            render();
        } else {
            shakeX = shakeY = 0;
            if (terminalAt === undefined) {
                terminalAt = now;
                resetInput();
            }
            const age = reducedMotion.matches ? .46 : (now - terminalAt) / 1000;
            render(age);
            if (age >= .46) showOverlay(game.phase);
        }
    }
    requestAnimationFrame(tick);
}

function resizeArena() {
    const width = arenaDisplayWidth;
    const height = arenaDisplayHeight;
    arenaPixelRatio = window.devicePixelRatio || 1;
    arenaNeedsResize = false;
    if (!game || !width || !height) return;
    const { world } = game;
    // Keep the original sight area, then reveal more forest along the longer edge.
    const scale = Math.max(Math.min(width / baseViewportWidth, height / baseViewportHeight),
        width / world.width, height / world.height);
    const logicalWidth = Math.max(1, Math.round(width / scale));
    const logicalHeight = Math.max(1, Math.round(height / scale));
    // Fit a 5K battle window while keeping a single RGBA backing store within 50 MiB.
    const rasterScale = Math.min(arenaPixelRatio, 5120 / Math.max(width, height),
        Math.sqrt(13_107_200 / (width * height)));
    const pixelWidth = Math.max(1, Math.floor(width * rasterScale));
    const pixelHeight = Math.max(1, Math.floor(height * rasterScale));
    if (logicalWidth === viewportWidth && logicalHeight === viewportHeight &&
        pixelWidth === arena.width && pixelHeight === arena.height) return;
    viewportWidth = logicalWidth;
    viewportHeight = logicalHeight;
    if (pixelWidth !== arena.width) arena.width = pixelWidth;
    if (pixelHeight !== arena.height) arena.height = pixelHeight;
    redrawPausedArena();
}

function redrawPausedArena() {
    if (game && modal) render(modal === "pause" ? 0 : .46);
}

reducedMotion.addEventListener("change", redrawPausedArena);

Promise.all([forestArt, forestDepths].map(image => image.decode().then(
    () => image, () => undefined
))).then(([entrance, depths]) => {
    entranceArt = entrance;
    depthArt = depths;
    mapWorld = undefined;
    redrawPausedArena();
});

refreshLoadout();
new ResizeObserver(([{ contentRect: { width, height } }]) => {
    arenaDisplayWidth = width;
    arenaDisplayHeight = height;
    arenaNeedsResize = true;
}).observe(arena);
requestAnimationFrame(tick);
