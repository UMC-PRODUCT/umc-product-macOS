// Created by euijjang97 on 11/29/26.
(() => {
    'use strict';

    const step = 1 / 120;
    const primarySlots = ['special', 'w', 'e', 'r'];
    const cooldowns = ['attack', ...primarySlots, 'aid', 'dodge'];
    const defaultCooldowns = { aid: 5.6, dodge: 1.05 };
    const difficulties = {
        easy: { name: '쉬움', health: 0.8, damage: 0.67, speed: 0.88, packInterval: 5.5 },
        normal: { name: '보통', health: 1, damage: 1, speed: 1, packInterval: 5.5 },
        hard: { name: '어려움', health: 1.12, damage: 1.34, speed: 1.08, packInterval: 3.6 }
    };
    const zones = [
        {
            name: '허물숲 입구',
            sites: [[335, 270, '버섯 그늘'], [552, 160, '살무사 굴', 'hunt'],
                [785, 350, '껍질 무덤', 'trace'], [975, 240, '부러진 나무']],
            packs: [['mite', 'mite', 'beetle'], ['mite', 'beetle', 'mite'],
                ['nymph', 'mite', 'mite']],
            traces: [[-82, -92], [38, 81], [-35, 111], [82, -8]],
            quarry: { name: '껍질 괴수', species: 'beetle', guards: ['mite', 'mite'] }
        },
        {
            name: '포자 골짜기',
            sites: [[1215, 150, '포자 군락', 'trace'], [1460, 300, '버섯 개울'],
                [1715, 385, '이끼턱', 'hunt'], [1955, 250, '포자 기둥']],
            packs: [['mite', 'mite', 'spitter'], ['mite', 'beetle', 'mite'],
                ['nymph', 'spitter', 'mite']],
            traces: [[-78, 42], [14, -105], [63, 90], [-27, 170], [89, 136]],
            quarry: { name: '포자날개', species: 'nymph', guards: ['mite', 'spitter'] }
        },
        {
            name: '얽힌 뿌리길',
            sites: [[2265, 160, '검은 뿌리', 'hunt'], [2500, 300, '갑충 구덩이'],
                [2765, 375, '뿌리 매듭', 'trace'], [3070, 245, '속 빈 고목']],
            packs: [['beetle', 'burster', 'beetle'], ['nymph', 'mite', 'burster'],
                ['beetle', 'hopper', 'burster']],
            traces: [[-85, -40], [42, 72], [-33, -105], [94, -50]],
            quarry: { name: '뿌리 갑충', species: 'beetle', guards: ['burster', 'nymph'] }
        },
        {
            name: '유리날개 둥지',
            sites: [[3345, 165, '버려진 고치', 'trace'], [3550, 320, '유리 조각길'],
                [3755, 375, '사마귀 산란터', 'hunt'], [3940, 181, '둥지 문지기']],
            packs: [['nymph', 'warder', 'nymph'], ['beetle', 'spitter', 'warder'],
                ['nymph', 'burster', 'lasher']],
            traces: [[-82, 99], [25, -102], [91, 22], [-35, 164], [90, 125]],
            quarry: { name: '유리날개 파수꾼', species: 'nymph', guards: ['warder', 'beetle'] }
        }
    ];
    const sitesPerZone = 4;
    const sitePlans = { 7: 'nest', 11: 'ambush', 13: 'ambush', 15: 'nest' };
    const world = Object.freeze({
        width: 4320, height: 540,
        sites: Object.freeze(zones.flatMap(({ sites }, region) =>
            sites.map(([x, y, name, kind = 'clear'], count) => {
                const index = region * sitesPerZone + count;
                const plan = kind === 'clear' ? sitePlans[index] ?? 'sweep' : undefined;
                return Object.freeze({ x, y, name, kind, zone: region + 1, index, plan });
            })
        )),
        nest: Object.freeze({ x: 4100, y: 270, name: '유리날개 둥지' })
    });
    const arena = { left: 24, right: world.width - 24, top: 32, bottom: world.height - 20 };
    const denOffsets = [[-47, -43], [101, -104], [-76, 110], [108, 89]];
    const formation = [[-18, 11], [6, -15], [26, 14], [-4, 26]];
    const debuts = {
        hopper: { site: 9, stands: 'spitter' },
        lasher: { site: 13, stands: 'beetle' }
    };
    const ambushRadius = 92;
    const siteApproach = 136;
    const denApproach = 56;
    const traceRadius = 28;
    const sporeTonic = { zone: 2, recovery: 1 };
    const rootCarapace = { zone: 4, protection: 6 };
    const upgradeThresholds = [3, 9, 17, 27, 39, 53, 69, 84, 99, 114, 129, 146];
    const augmentTypeLimit = 4;
    const augments = {
        '사냥 감각': {
            values: [20, 25, 29, 32, 34, 36, 38, 39, 40, 41, 42, 43],
            label: '기본 공격 재사용 대기 시간', change: '감소'
        },
        '가벼운 발': {
            values: [30, 34, 37, 39, 41, 42, 43, 44, 45, 46, 47, 48],
            label: '회피 재사용 대기 시간', change: '감소'
        },
        '응급 회복': { values: [15, 12, 9, 6, 4, 3, 3, 2, 2, 2, 1, 1] },
        '곧은 칼날': {
            values: [8.5, 15, 21, 26, 30, 34, 38, 41, 44, 47, 50, 53],
            label: '기본 공격과 기술 피해', change: '증가'
        },
        '전투 준비': {
            values: [15, 20, 24, 27, 30, 32, 34, 36, 37, 38, 39, 40],
            label: '주·보조 기술 재사용 대기 시간', change: '감소'
        },
        유리날개: { values: [52, 59, 65, 70, 74, 78, 81, 84, 87, 89, 91, 93] },
        '새벽 걸음': {
            values: [8, 11, 14, 17, 20, 22, 24, 26, 28, 30, 32, 34],
            label: '이동 속도', change: '증가'
        },
        '갑각 외투': {
            values: [12, 17, 21, 25, 28, 31, 34, 37, 39, 41, 43, 45],
            label: '받는 피해', change: '감소'
        },
        '상처 봉합': {
            values: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
            label: '적을 처치할 때 회복하는 체력', change: '추가', unit: ''
        },
        '긴 손잡이': {
            values: [12, 17, 22, 27, 31, 34, 37, 40, 43, 46, 49, 52],
            label: '기본 공격 사거리', change: '증가'
        },
        '균열 추적': {
            values: [22, 30, 37, 43, 48, 52, 56, 60, 63, 66, 69, 72],
            label: '적의 갑각이 막아내는 피해', change: '무시'
        },
        '별빛 잔재': {
            values: [22, 31, 40, 49, 58, 67, 76, 85, 94, 103, 112, 121],
            label: '궁극기 피해', change: '증가'
        }
    };
    const resonances = [
        ['겹날개', '사냥 감각', '유리날개', '반복 피해 +12%p'],
        ['파고들기', '곧은 칼날', '균열 추적', '빈틈·기절 상태의 적에게 주는 피해 +15%'],
        ['별빛 순환', '전투 준비', '별빛 잔재', '궁극기 첫 적중 시 Q 재사용 대기 종료'],
        ['구르는 갑각', '가벼운 발', '갑각 외투', '회피 무적 0.26초 → 0.34초'],
        ['깊은 숨', '응급 회복', '상처 봉합', '구역 전환·보스 탈피 회복 18 → 28'],
        ['치고 빠지기', '긴 손잡이', '새벽 걸음', '기본 공격 적중 시 0.4초 가속']
    ];

    const arc = (damage, range, width) => ({ shape: 'arc', damage, range, width });
    const line = (damage, range, width, pierce = false) => (
        { shape: 'line', damage, range, width, pierce }
    );
    const area = (damage, range) => ({ shape: 'area', damage, range });

    const jobs = new Map([
        ['검사', { tone: 'steel', rate: 0.38, basic: arc(17, 61, 1.8) }],
        ['암살자', { tone: 'arcane', rate: 0.3, basic: { ...arc(13, 53, 1.35), mark: true } }],
        ['창술사', { tone: 'steel', rate: 0.47, basic: line(22, 94, 8, true) }],
        ['격투가', { tone: 'gold', rate: 0.28, basic: arc(14, 47, 1.3) }],
        ['해머 전사', {
            tone: 'gold', rate: 0.73, basic: { ...arc(35, 66, 2.1), delay: 0.21, armor: true }
        }],
        ['거너', { tone: 'gold', rate: 0.21, basic: line(9, 166, 5) }],
        ['궁수', {
            tone: 'gold', rate: 0.62, basic: { ...line(25, 187, 6, true), delay: 0.14 }
        }],
        ['포격수', {
            tone: 'red', rate: 0.77, basic: { ...area(30, 33), reach: 142, delay: 0.32 }
        }],
        ['원소술사', {
            tone: 'frost', rate: 0.45, basic: { ...line(19, 132, 9), slow: 0.8 }
        }],
        ['비전술사', { tone: 'arcane', rate: 0.49, basic: line(22, 144, 8, true) }],
        ['성기사', { tone: 'gold', rate: 0.48, basic: arc(23, 59, 1.55) }],
        ['사령술사', { tone: 'arcane', rate: 0.47, basic: line(20, 132, 8) }],
        ['드루이드', {
            tone: 'green', rate: 0.49, basic: { ...area(20, 30), reach: 110, pull: 10 }
        }],
        ['연금술사', {
            tone: 'green', rate: 0.57, basic: { ...area(17, 30), reach: 115, poison: true }
        }],
        ['엔지니어', { tone: 'frost', rate: 0.4, basic: line(17, 124, 12, true) }],
        ['낫술사', { tone: 'steel', rate: 0.54, basic: { ...arc(21, 67, 2.55), pull: 9 } }],
        ['채찍술사', { tone: 'gold', rate: 0.42, basic: line(18, 108, 9) }],
        ['원반 사냥꾼', { tone: 'arcane', rate: 0.62, basic: line(16, 130, 10, true) }],
        ['변신술사', { tone: 'red', rate: 0.32, basic: arc(15, 56, 1.55) }]
    ]);

    const beat = (pace, variant, overrides) => ({ pace, variant, ...overrides });
    const combos = new Map([
        ['검사', [beat(1, 'open'), beat(1, 'finish', { damage: 25, width: 2.2 })]],
        ['암살자', [beat(0.7, 'open'),
            beat(1.35, 'finish', { damage: 14, range: 58, width: 1.1 })]],
        ['창술사', [beat(1, 'open'), beat(0.62, 'follow', { damage: 14, width: 6 }),
            beat(0.62, 'finish', { damage: 14, width: 6 })]],
        ['격투가', [beat(0.8, 'open'), beat(0.8, 'follow', { damage: 14 }),
            beat(1.5, 'finish', { damage: 16, range: 50, width: 1.7 })]],
        ['해머 전사', [beat(1, 'open'),
            beat(0.8, 'finish', { damage: 30, delay: 0.12, width: 2.6 })]],
        ['거너', [beat(0.85, 'open'), beat(0.85, 'follow', { damage: 9 }),
            beat(1.33, 'finish', { damage: 9 })]],
        ['궁수', [beat(0.8, 'open'),
            beat(1.2, 'finish', { damage: 27, delay: 0.2, range: 197, width: 5 })]],
        ['포격수', [beat(1, 'open'),
            beat(0.7, 'finish', { damage: 22, delay: 0.2, range: 27 })]],
        ['원소술사', [beat(0.9, 'open'), beat(0.9, 'follow', { damage: 19 }),
            beat(1.3, 'finish', { damage: 23, width: 12, slow: 1.2 })]],
        ['비전술사', [beat(1, 'open', { side: 1 }),
            beat(1, 'finish', { damage: 23, side: -1, width: 10 })]],
        ['성기사', [beat(1, 'open'), beat(1, 'follow', { damage: 23 }),
            beat(1.2, 'finish', { damage: 28, range: 62, width: 1.9 })]],
        ['사령술사', [beat(1, 'open'), beat(0.72, 'finish', { damage: 15, width: 6 })]],
        ['드루이드', [beat(0.85, 'open'),
            beat(1.2, 'finish', { damage: 22, range: 36, pull: 14 })]],
        ['연금술사', [beat(0.8, 'open'), beat(0.8, 'follow', { damage: 17 }),
            beat(1.4, 'finish', { damage: 17, range: 38 })]],
        ['엔지니어', [beat(1, 'open'), beat(1, 'follow', { damage: 17 }),
            beat(1, 'finish', { damage: 17, width: 18 })]],
        ['낫술사', [beat(1, 'open'), beat(0.85, 'finish', { damage: 19, pull: 0 })]],
        ['채찍술사', [beat(0.8, 'open'),
            beat(1.25, 'finish', { damage: 19, range: 118, width: 7 })]],
        ['원반 사냥꾼', [beat(1, 'open'),
            beat(0.75, 'finish', { damage: 13, range: 100, width: 14 })]],
        ['변신술사', [beat(1, 'open'), beat(0.65, 'follow', { damage: 10 }),
            beat(0.65, 'finish', { damage: 10 })]]
    ]);

    const ability = (name, description, cooldown, use) =>
        Object.freeze({ name, description, cooldown, use });

    const kits = {
        '검사': {
            special: ability('받아치기', '짧게 막고, 막아낸 방향으로 반격한다.', 3.0),
            w: ability('선봉 베기', '앞으로 짧게 딛고 넓게 벤다.', 6.2,
                ({ game, angle, style, cast }) => {
                    game.shift(angle, 14, style);
                    cast(arc(37, 73, 2.2));
                }),
            e: ability('무장 해제', '한 박자 뒤 칼등으로 쳐 갑각의 약점을 드러낸다.', 9.1,
                ({ cast }) => cast({ ...arc(28, 75, 1.55), delay: 0.18, expose: 1.12 })),
            r: ability('삼연검', '좌우를 두 번 베고 더 멀리 닿는 일격으로 끝낸다.', 28,
                ({ game, cast, angle }) => {
                    cast(arc(29, 83, 2.3), { angle: angle - 0.4 });
                    game.after(0.16, () => cast(arc(31, 86, 2.3), { angle: angle + 0.4 }));
                    game.after(0.36, () => cast(arc(78, 115, 1.9)));
                })
        },
        '암살자': {
            special: ability('그림자 넘기', '그림자로 파고들어 주위를 베고 표식을 터뜨린다.', 3.2),
            w: ability('밤안개', '공격을 잠시 흘리며 적 반대 방향으로 빠져나간다.', 7.4,
                ({ game, angle, style }) => game.shift(angle + Math.PI, 47, style, 0.54)),
            e: ability('그림자 인장', '칼을 일직선으로 던져 여러 적에게 오래가는 표식을 새긴다.', 7.6,
                ({ cast }) => cast({ ...line(26, 118, 12, true), mark: 5 })),
            r: ability('사형 집행', '대상 뒤로 뛰어들어 주위의 표식을 큰 피해로 바꾼다.', 32,
                ({ game, player, target, angle, style, cast }) => {
                    const reach = target ? Math.min(94, distance(player, target) + 14) : 65;
                    game.shift(angle, reach, style, 0.48);
                    cast({ ...area(112, 62), harvest: 62 });
                })
        },
        '창술사': {
            special: ability('밀쳐내기', '창을 넓게 휘둘러 작은 적을 밀쳐낸다.', 3.4),
            w: ability('후퇴 찌르기', '창끝으로 찌르는 동시에 뒤로 물러난다.', 6.4,
                ({ game, cast, angle, style }) => {
                    cast(line(37, 112, 9, true));
                    game.shift(angle + Math.PI, 40, style);
                }),
            e: ability('고정창', '직선상의 첫 적을 꿰어 잠시 이동을 막는다.', 8.1,
                ({ cast }) => cast({ ...line(42, 138, 10), stun: 1.2 })),
            r: ability('관통 행렬', '양옆에 창을 밀어 넣고 중앙의 긴 찌르기로 마무리한다.', 29,
                ({ game, cast, origin, angle }) => {
                    for (const side of [-1, 1]) {
                        const lane = offset(origin, angle + side * Math.PI / 2, 18);
                        cast(line(41, 150, 15, true), { origin: lane });
                    }
                    game.after(0.23, () => cast(line(83, 172, 17, true), { origin }));
                })
        },
        '격투가': {
            special: ability('띄우기', '짧게 파고들어 올려치고 앞의 적을 주춤하게 한다.', 3.6),
            w: ability('어깨 밀치기', '어깨로 앞을 밀어붙여 작은 적을 멀리 튕긴다.', 6.1,
                ({ game, cast, angle, style }) => {
                    game.shift(angle, 10, style);
                    cast({ ...line(29, 54, 17, true), push: 42 });
                }),
            e: ability('발목 걸기', '몸 가까이의 여러 적을 쓸어 오랫동안 느리게 한다.', 7.4,
                ({ cast }) => cast({ ...area(25, 48), slow: 2.6 })),
            r: ability('연환권', '두 번 빠르게 때리고 적에게 다가가 마지막 주먹을 꽂는다.', 26,
                ({ game, cast, angle, style, target, player }) => {
                    if (target) {
                        const reach = clamp(distance(player, target) - 18, 0, 58);
                        game.shift(angle, reach, style);
                    }
                    cast(arc(38, 58, 1.85));
                    game.after(0.16, () => cast(arc(43, 62, 1.85)));
                    game.after(0.36, () => cast({ ...line(76, 82, 17), stun: 1.1 }));
                })
        },
        '해머 전사': {
            special: ability('갑각 파쇄', '망치를 감아 내리쳐 무리를 밀고 다음 피해를 키운다.', 4.4),
            w: ability('철벽 자세', '망치를 세워 1.3초 동안 받는 다음 공격을 막는다.', 9.4,
                ({ game, style }) => game.ward(1.3, style)),
            e: ability('철륜 휩쓸기', '망치를 옆으로 크게 돌려 작은 적을 밀어낸다.', 7.1,
                ({ cast }) => cast({ ...arc(44, 83, 2.8), push: 39 })),
            r: ability('대지 파열', '내려찍어 주위를 흔들고 앞쪽으로 갑각을 깨는 균열을 낸다.', 33,
                ({ game, cast, origin }) => {
                    cast({ ...area(68, 72), slow: 1.8 }, { origin });
                    game.after(0.24, () => cast(
                        { ...line(91, 142, 21, true), armor: true, expose: 1.25 }, { origin }
                    ));
                })
        },
        '거너': {
            special: ability('속사', '가까운 적을 다시 조준하며 세 번 연속 사격한다.', 3.6),
            w: ability('반동 도주', '한 발을 쏘고 반동으로 빠르게 뒤로 빠진다.', 6.3,
                ({ game, cast, angle, style }) => {
                    cast(line(24, 146, 10));
                    game.shift(angle + Math.PI, 49, style, 0.18);
                }),
            e: ability('철갑탄', '긴 관통탄을 쏴 맞은 적의 갑각을 잠시 연다.', 8.8,
                ({ cast }) => cast({ ...line(29, 190, 9, true), expose: 1.15 })),
            r: ability('섬광 탄막', '앞쪽에 여섯 발을 뿌린다. 가운데 탄은 더 깊게 관통한다.', 30,
                ({ game, cast, angle }) => {
                    const spread = [0, -0.19, 0.19, -0.11, 0.11, 0];
                    for (const [index, shift] of spread.entries()) {
                        const fire = () => cast(
                            line(index === 5 ? 42 : 26, 213, 12, !shift), { angle: angle + shift }
                        );
                        if (index === 0) fire();
                        else game.after(index * 0.09, fire);
                    }
                })
        },
        '궁수': {
            special: ability('관통시', '짧게 시위를 당긴 뒤 일렬의 적들을 꿰뚫는다.', 3.6),
            w: ability('산개 화살', '부채꼴로 세 화살을 쏘아 흩어진 적을 겨눈다.', 6.5,
                ({ cast, angle }) => {
                    for (const spread of [-0.28, 0, 0.28]) {
                        cast(line(17, 152, 7), { angle: angle + spread });
                    }
                }),
            e: ability('올가미 화살', '화살이 떨어지는 곳의 적들을 잠시 붙잡는다.', 8.2,
                ({ cast }) => cast({ ...area(27, 29), reach: 155, delay: 0.2, stun: 1.2 })),
            r: ability('천궁 낙하', '목표 앞뒤에 두 차례 화살을 쏟아 무리를 덮는다.', 31,
                ({ game, cast, origin, angle }) => {
                    const point = game.impactPoint(origin, angle, 174);
                    cast({ ...area(66, 47), reach: 174, delay: 0.15 }, { origin });
                    const farther = inArena(offset(point, angle, 22));
                    game.after(0.36, () => cast(area(91, 52), { origin: farther }));
                })
        },
        '포격수': {
            special: ability('지연 포격', '착탄점을 조준한 뒤 한 박자 늦게 강하게 터뜨린다.', 4.6),
            w: ability('연막탄', '가까운 곳에 연막탄을 쏴 범위 내 적을 느리게 한다.', 7.1,
                ({ cast }) => cast({ ...area(21, 45), reach: 82, delay: 0.12, slow: 2.5 })),
            e: ability('충격 지뢰', '발밑에 압축탄을 남기고 물러난다. 탄은 잠시 뒤 폭발한다.', 9.6,
                ({ game, cast, angle, style, origin }) => {
                    game.effect('install', origin, 18, 0.5, style);
                    cast({ ...area(54, 52), delay: 0.5, push: 28 }, { origin });
                    game.shift(angle + Math.PI, 37, style);
                }),
            r: ability('유성 포격', '착탄점을 잡고 크기가 다른 포탄을 세 차례 떨어뜨린다.', 36,
                ({ game, cast, origin, angle }) => {
                    const point = game.impactPoint(origin, angle, 164);
                    const left = inArena(offset(point, angle - Math.PI / 2, 12));
                    const right = inArena(offset(point, angle + Math.PI / 2, 12));
                    cast({ ...area(46, 48), destination: left, delay: 0.15 }, { origin });
                    game.after(0.18, () => cast(
                        { ...area(47, 53), destination: right, delay: 0.16 }, { origin }
                    ));
                    game.after(0.38, () => cast(
                        { ...area(67, 66), destination: point, delay: 0.18 }, { origin }
                    ));
                })
        },
        '원소술사': {
            special: ability('연쇄 번개', '번개를 쏘고 첫 적이 느려져 있으면 곁의 적에게 잇는다.', 4.0),
            w: ability('성에 발자국', '뒤로 이동하고 출발점에 적을 느리게 하는 성에를 남긴다.', 7.2,
                ({ game, cast, angle, style, origin }) => {
                    cast({ ...area(23, 47), slow: 2.8 }, { origin, tone: 'frost' });
                    game.shift(angle + Math.PI, 32, style);
                }),
            e: ability('불씨 점화', '불씨를 던져 폭발시키고 냉기로 느려진 적에게 더 큰 피해를 준다.', 8.3,
                ({ cast }) => cast(
                    { ...area(32, 38), reach: 133, delay: 0.2, thermal: 26 }, { tone: 'red' }
                )),
            r: ability('폭풍 눈', '냉기로 넓은 곳을 늦춘 뒤 같은 자리에 번개를 내리친다.', 32,
                ({ game, cast, origin, angle }) => {
                    const point = game.impactPoint(origin, angle, 142);
                    cast({ ...area(59, 64), slow: 2.4 }, { origin: point, tone: 'frost' });
                    game.after(0.31, () => cast(
                        { ...area(71, 57), chain: true }, { origin: point, tone: 'gold' }
                    ));
                })
        },
        '비전술사': {
            special: ability('귀환문', '마지막 기본 공격 자리로 돌아가 주변을 터뜨린다.', 4.2),
            w: ability('곡사 균열', '비스듬히 열린 문에서 목표를 관통하는 광선을 쏜다.', 6.8,
                ({ game, cast, angle, style, origin, target }) => {
                    const flank = inArena(offset(origin, angle + Math.PI / 2, 39));
                    const beam = target ? angleTo(flank, target) : angle;
                    game.effect('portal', flank, 18, 0.35, { ...style, angle: beam });
                    cast(line(38, 145, 12, true), { origin: flank, angle: beam });
                }),
            e: ability('문지기 매듭', '앞에 균열을 열고 주변의 작은 적을 균열 쪽으로 끌어당긴다.', 8.4,
                ({ cast }) => cast({
                    ...area(27, 43), reach: 104, pull: 26, pullTowardOrigin: true, slow: 1.4
                })),
            r: ability('균열 교차', '대상의 양쪽에 문을 열어 두 관통 광선을 교차시킨다.', 31,
                ({ game, cast, angle, style, origin }) => {
                    const center = game.impactPoint(origin, angle, 132);
                    for (const [index, side] of [-1, 1].entries()) {
                        const flank = inArena(offset(center, angle + side * Math.PI / 2, 47));
                        const beam = angleTo(flank, center);
                        game.effect('portal', flank, 24, 0.58, { ...style, angle: beam });
                        const fire = () => cast(line(78, 105, 15, true), {
                            origin: flank, angle: beam
                        });
                        if (index === 0) fire();
                        else game.after(0.2, fire);
                    }
                })
        },
        '성기사': {
            special: ability('수호 방패', '한 번 막고 충격을 다음 기본 공격에 실어 돌려준다.', 5.0),
            w: ability('순례자의 빛', '체력을 최대 13 회복하고 가까운 적의 이동을 늦춘다.', 10.2,
                ({ game, cast, style }) => {
                    game.heal(13, true, style);
                    cast({ ...area(18, 43), slow: 1.6 });
                }),
            e: ability('서약 강타', '방패를 들어 짧게 전진하며 앞에 있는 적들을 밀친다.', 8.3,
                ({ game, cast, angle, style }) => {
                    game.shift(angle, 12, style, 0.24);
                    cast({ ...arc(48, 67, 1.8), push: 27 });
                }),
            r: ability('심판의 종', '한 번 막는 방패를 세우고 주위와 앞쪽을 차례로 심판한다.', 34,
                ({ game, cast, style, origin }) => {
                    game.ward(1.6, style);
                    cast({ ...area(76, 79), slow: 2 }, { origin });
                    game.after(0.29, () => cast(arc(81, 104, 2.5)));
                })
        },
        '사령술사': {
            special: ability('혼 소환', '혼을 불러 싸운다. 모은 혼을 쓰면 공격 횟수가 늘어난다.', 3.8),
            w: ability('망령 밧줄', '망령을 뻗어 무리를 끌고 다음 공격에 더 취약하게 한다.', 7.2,
                ({ cast }) => cast({ ...line(29, 123, 12, true), pull: 24, armor: true })),
            e: ability('혼의 대가', '혼을 최대 둘 소모해 체력을 회복하고 망령파를 강화한다.', 10,
                ({ game, cast, style }) => {
                    const charges = Math.min(game.souls, 2);
                    game.souls -= charges;
                    game.heal(charges * 7, true, style);
                    cast(line(24 + charges * 11, 134, 14, true));
                }),
            r: ability('망자 행렬', '차례로 일어나는 망령 네 기가 서로 다른 방향에서 달려든다.', 33,
                ({ game, cast, origin, angle, style }) => {
                    for (const [index, spread] of [-0.85, 0.85, -0.4, 0.4].entries()) {
                        const source = inArena(offset(origin, angle + spread + Math.PI, 22));
                        const direction = game.aim(source).angle;
                        const spirit = () => {
                            const aiming = { ...style, angle: direction };
                            game.effect('summon', source, 18, 0.38, aiming);
                            cast(line(36 + index * 4, 153, 13, true), {
                                origin: source, angle: direction
                            });
                        };
                        if (index === 0) spirit();
                        else game.after(index * 0.14, spirit);
                    }
                })
        },
        '드루이드': {
            special: ability('뿌리 속박', '목표에 뿌리를 뻗어 작은 적을 끌고 잠시 붙잡는다.', 5.0),
            w: ability('가시씨앗', '가시를 심어 세 번 돋게 하고 밟은 적을 느리게 한다.', 7.5,
                ({ game, style }) => game.field(
                    { ...area(13, 35), reach: 100, slow: 1.1 }, style, 0.45
                )),
            e: ability('덩굴 걸음', '덩굴을 남겨 적을 붙잡고 옆으로 피한다.', 8.5,
                ({ game, cast, angle, style, origin }) => {
                    cast({ ...area(22, 46), stun: 1.3 }, { origin });
                    game.shift(angle - Math.PI / 2, 38, style, 0.2);
                }),
            r: ability('숲의 심장', '넓게 뿌리를 내린 뒤 생긴 틈을 따라 더 굵은 줄기가 솟는다.', 32,
                ({ game, cast, origin, angle }) => {
                    const point = game.impactPoint(origin, angle, 114);
                    cast({ ...area(58, 75), stun: 1.5 }, { origin: point });
                    game.after(0.38, () => cast(
                        { ...area(96, 59), pull: 23 }, { origin: point }
                    ));
                })
        },
        '연금술사': {
            special: ability('독 웅덩이', '독을 세 차례 뿌린다. 독 묻은 적은 기본 공격에 더 약하다.', 4.4),
            w: ability('중화 연무', '체력을 최대 9 회복하고 뒤에 적을 느리게 하는 연무를 남긴다.', 10.5,
                ({ game, cast, origin, angle, style }) => {
                    game.heal(9, true, style);
                    cast({ ...area(20, 44), slow: 1.75 }, { origin });
                    game.shift(angle + Math.PI, 28, style);
                }),
            e: ability('촉매병', '약병을 깨뜨려 독을 추가 피해로 바꾼다.', 7.8,
                ({ cast }) => cast(
                    { ...area(34, 38), reach: 128, delay: 0.2, react: 29 }
                )),
            r: ability('왕수 분출', '첫 약병을 뿌리고 같은 자리에 왕수를 부어 독을 폭발시킨다.', 32,
                ({ game, cast, origin, angle }) => {
                    const point = game.impactPoint(origin, angle, 132);
                    cast({ ...area(54, 62), poison: true }, { origin: point });
                    game.after(0.32, () => cast(
                        { ...area(76, 69), react: 42, armor: true }, { origin: point }
                    ));
                })
        },
        '엔지니어': {
            special: ability('방전 코일', '코일을 놓아 세 번 방전시킨다. 잠시 수동 방전할 수 있다.', 4.6),
            w: ability('밀침 장치', '작은 적을 밀치는 압력파를 쏘고 뒤로 물러난다.', 7.4,
                ({ game, cast, angle, style }) => {
                    cast({ ...arc(33, 63, 2.1), push: 36 });
                    game.shift(angle + Math.PI, 29, style);
                }),
            e: ability('수동 방전', '최근에 둔 코일을 터뜨린다. 코일이 없으면 무기에서 방전한다.', 8.6,
                ({ game, cast, origin }) => {
                    const active = game.coil?.remaining > 0;
                    cast(area(active ? 62 : 33, active ? 58 : 44), {
                        origin: active ? game.coil : origin
                    });
                    if (active) game.coil.remaining = 0;
                    game.coil = null;
                }),
            r: ability('뇌전 과부하', '전류가 목표 지점까지 뻗고 큰 폭발로 갑각을 연다.', 34,
                ({ game, cast, origin, angle }) => {
                    const point = game.impactPoint(origin, angle, 130);
                    cast(line(63, 147, 17, true), { origin });
                    game.after(0.3, () => cast(
                        { ...area(98, 69), expose: 1.3 }, { origin: point }
                    ));
                })
        },
        '낫술사': {
            special: ability('회수 베기', '낫으로 작은 적을 끌어모은 다음 돌아오며 넓게 벤다.', 3.8),
            w: ability('낫 등받이', '뒤로 물러나면서 낫 안쪽으로 작은 적을 끌어당긴다.', 6.6,
                ({ game, cast, angle, style }) => {
                    game.shift(angle + Math.PI, 25, style);
                    cast({ ...arc(29, 83, 2.7), pull: 27 });
                }),
            e: ability('달무리 낫', '바깥쪽을 훑어 상처 표식을 남긴다.', 8.3,
                ({ cast }) => cast({ ...arc(37, 93, 2.8), mark: 4 })),
            r: ability('마지막 수확', '주위에 표식을 새긴 뒤 넓게 돌아 베며 표식을 터뜨린다.', 30,
                ({ game, cast }) => {
                    cast({ ...area(50, 73), pull: 17, mark: 3 });
                    game.after(0.27, () => cast({ ...area(77, 82), harvest: 47 }));
                })
        },
        '채찍술사': {
            special: ability('갈고리 채찍', '작은 적은 당기고 큰 적에게는 채찍을 걸고 다가간다.', 3.6),
            w: ability('발목 사슬', '채찍을 길게 뻗어 여러 적의 발을 느리게 한다.', 6.7,
                ({ cast }) => cast({ ...line(31, 140, 15, true), slow: 2.6 })),
            e: ability('채찍 튕기기', '넓게 둘러친 채찍 끝으로 작은 적을 밀어 거리를 벌린다.', 7.3,
                ({ cast }) => cast({ ...arc(39, 85, 2.9), push: 34 })),
            r: ability('폭풍 고리', '방향을 바꿔 두 번 휘감은 뒤 중심에서 주위를 강하게 친다.', 29,
                ({ game, cast, origin, angle }) => {
                    cast({ ...arc(53, 114, 3.5), pull: 28 }, { origin, angle: angle - 0.69 });
                    game.after(0.17, () => cast(
                        { ...arc(57, 114, 3.5), pull: 23 }, { origin, angle: angle + 0.69 }
                    ));
                    game.after(0.33, () => cast(area(75, 89), { origin }));
                })
        },
        '원반 사냥꾼': {
            special: ability('귀환 원반', '관통 원반을 던져 돌아오는 길의 적까지 다시 맞힌다.', 3.8),
            w: ability('엇회전', '원반을 던지며 옆으로 움직여 돌아오는 궤도를 비튼다.', 6.9,
                ({ game, angle, style }) => {
                    game.disc(line(24, 148, 13, true), style);
                    game.shift(angle + Math.PI / 2, 29, style);
                }),
            e: ability('맴도는 날', '앞에 원반을 남겨 제자리에서 세 차례 회전시킨다.', 8.9,
                ({ game, style }) => game.field({ ...area(20, 39), reach: 126 }, style, 0.26)),
            r: ability('쌍월 회전', '두 원반을 좌우로 던진다. 둘 다 움직이는 사냥꾼에게 돌아온다.', 31,
                ({ game, angle, style }) => {
                    for (const spread of [-0.29, 0.29]) {
                        game.disc(line(53, 163, 17, true), { ...style, angle: angle + spread });
                    }
                })
        },
        '변신술사': {
            special: ability('야수 돌진', '앞을 긁고 돌진한다. 발톱이 세 번 맞았으면 강해지고 빨라진다.', 3.0),
            w: ability('갈기 털기', '갈기를 털어 가까운 적을 밀쳐내고 잠시 빨라진다.', 7.4,
                ({ game, cast }) => {
                    game.haste = Math.max(game.haste, 1.8);
                    cast({ ...area(25, 53), push: 27 });
                }),
            e: ability('사냥 발톱', '넓게 할퀴어 적을 늦춘다. 적중할 때마다 돌진을 위한 발톱을 모은다.', 7.8,
                ({ cast }) => cast({ ...arc(36, 71, 2.1), slow: 1.35, claw: true })),
            r: ability('원시 포효', '포효한 뒤 날카로운 발톱으로 다시 베고 잠시 빨라진다.', 30,
                ({ game, cast }) => {
                    game.haste = Math.max(game.haste, 3.6);
                    cast({ ...area(65, 68), slow: 1.95 }, { tone: 'red' });
                    game.after(0.24, () => cast({ ...arc(91, 103, 2.5), claw: true }));
                })
        }
    };

    function distance(from, to) {
        return Math.hypot(to.x - from.x, to.y - from.y);
    }

    function angleTo(from, to) {
        return Math.atan2(to.y - from.y, to.x - from.x);
    }

    function offset(from, angle, length) {
        return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
    }

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function inArena(point) {
        return {
            x: clamp(point.x, arena.left, arena.right),
            y: clamp(point.y, arena.top, arena.bottom)
        };
    }

    function move(entity, angle, length) {
        const point = offset(entity, angle, length);
        entity.x = clamp(point.x, arena.left, arena.right);
        entity.y = clamp(point.y, arena.top, arena.bottom);
    }

    function inArc(origin, target, angle, range, width) {
        const separation = distance(origin, target);
        if (separation > range + target.radius) return false;
        if (separation < target.radius) return true;
        const difference = angleTo(origin, target) - angle;
        return Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference))) <= width / 2;
    }

    function inLine(origin, target, angle, range, width) {
        const x = target.x - origin.x;
        const y = target.y - origin.y;
        const forward = x * Math.cos(angle) + y * Math.sin(angle);
        const sideways = x * Math.sin(angle) - y * Math.cos(angle);
        return forward >= -target.radius && forward <= range + target.radius &&
            Math.abs(sideways) <= width + target.radius;
    }

    function mulberry32(seed) {
        let state = seed >>> 0;
        return () => {
            state = (state + 0x6D2B79F5) >>> 0;
            let mixed = Math.imul(state ^ (state >>> 15), state | 1);
            mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
            return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
        };
    }

    function enemy(kind, x, y, elite = false) {
        const stats = {
            mite: { maxHP: 26, radius: 7, speed: 57, damage: 9 },
            beetle: { maxHP: 51, radius: 11, speed: 43, damage: 14 },
            nymph: { maxHP: 76, radius: 12, speed: 75, damage: 10 },
            spitter: { maxHP: 30, radius: 8, speed: 50, damage: 11 },
            burster: { maxHP: 18, radius: 8, speed: 92, damage: 26 },
            warder: { maxHP: 44, radius: 9, speed: 62, damage: 0 },
            pod: { maxHP: 50, radius: 12, speed: 0, damage: 0 },
            hopper: { maxHP: 30, radius: 8, speed: 60, damage: 12 },
            lasher: { maxHP: 56, radius: 10, speed: 60, damage: 13 },
            boss: { maxHP: 3200, radius: 21, speed: 128, damage: 24 }
        };
        const attributes = stats[kind];
        const maxHP = attributes.maxHP * (elite ? 1.35 : 1);
        return {
            kind, x, y, ...attributes, hp: maxHP, maxHP, elite, flash: 0, stun: 0, slow: 0,
            attack: null, recovery: 0, mark: 0, armor: 0, poison: 0, facing: 0
        };
    }

    class MoltGame {
        constructor(lead, aid = null, difficulty = 'normal', seed = null) {
            if (!jobs.has(lead) || (aid !== null && (!jobs.has(aid) || aid === lead))) {
                throw new RangeError('Choose a main job and an optional different aid job.');
            }
            if (typeof difficulty !== 'string' || !Object.hasOwn(difficulties, difficulty)) {
                throw new RangeError('Choose an expedition difficulty.');
            }
            if (seed !== null && !Number.isInteger(seed)) {
                throw new RangeError('Choose an integer expedition seed.');
            }
            this.seed = seed === null ? null : seed >>> 0;
            this.cardRandom = seed === null ? null : mulberry32(this.seed ^ 0x9E3779B9);
            this.bossRandom = seed === null ? null : mulberry32(this.seed ^ 0x85EBCA6B);
            this.routeRandom = seed === null ? null : mulberry32(this.seed ^ 0xC2B2AE35);
            this.lastPattern = -1;
            this.lead = lead;
            this.aid = aid;
            this.difficulty = difficulty;
            this.world = world;
            this.siteIndex = 0;
            this.packIndex = 1;
            this.nextPackAt = difficulties[difficulty].packInterval;
            this.traceIndex = 0;
            this.quarry = null;
            this.player = {
                kind: lead, x: 240, y: 270, hp: 100, maxHP: 100, radius: 8,
                facingX: 1, facingY: 0, dodgeTime: 0, invulnerable: 0, shield: 0
            };
            this.enemies = [
                this.makeEnemy('mite', 171, 231), this.makeEnemy('nymph', 309, 286),
                this.makeEnemy('beetle', 363, 201), this.makeEnemy('mite', 115, 320),
                this.makeEnemy('beetle', 243, 174)
            ];
            this.effects = [];
            this.delayed = [];
            this.phase = 'playing';
            this.time = 0;
            this.accumulator = 0;
            this.hitstop = 0;
            this.armed = {};
            this.hitstopReadyAt = 0;
            this.jolt = { strength: 0, angle: 0, serial: 0 };
            this.wave = 1;
            this.boss = null;
            this.kills = 0;
            this.xp = 0;
            this.level = 1;
            this.pendingAugments = 0;
            this.glasswingHunted = false;
            this.glasswingOffered = false;
            this.augmentCursor = 0;
            this.cards = [];
            this.cardDescriptions = [];
            this.upgrade = '';
            this.augments = new Map();
            this.power = 1;
            this.cooldowns = Object.fromEntries(cooldowns.map(key => [key, 0]));
            const kit = kits[lead];
            this.cooldownMax = {
                attack: jobs.get(lead).rate,
                ...Object.fromEntries(primarySlots.map(slot => [slot, kit[slot].cooldown])),
                ...defaultCooldowns
            };
            this.baseCooldown = { ...this.cooldownMax };
            this.dodgeAngle = 0;
            this.guard = null;
            this.guardEffect = null;
            this.storedImpact = 0;
            this.claws = 0;
            this.haste = 0;
            this.souls = 0;
            this.portal = null;
            this.coil = null;
            this.combo = { index: 0, idle: 0 };
            this.numbers = [];
            this.numberCount = 0;
            this.streak = { count: 0, best: 0, idle: 0 };
        }

        get difficultyName() {
            return difficulties[this.difficulty].name;
        }

        get regionRewards() {
            const rewards = [];
            if (this.zone >= sporeTonic.zone) {
                rewards.push(`포자 약초 · 처치 회복 +${sporeTonic.recovery}`);
            }
            if (this.zone >= rootCarapace.zone) {
                rewards.push(`뿌리 갑각 · 받는 피해 ${rootCarapace.protection}% 감소`);
            }
            return rewards;
        }

        get zone() {
            return world.sites[this.siteIndex]?.zone ?? zones.length;
        }

        get zoneName() {
            return zones[this.zone - 1].name;
        }

        get zoneProgress() {
            const site = world.sites[this.siteIndex];
            const traces = zones[this.zone - 1].traces;
            const progress = site?.kind === 'trace' ? this.traceIndex / traces.length : 0;
            return (this.siteIndex - (this.zone - 1) * sitesPerZone + progress) / sitesPerZone;
        }

        get destination() {
            const site = world.sites[this.siteIndex];
            if (site) {
                const region = zones[this.zone - 1];
                if (site.kind === 'trace') {
                    const [x, y] = region.traces[this.traceIndex];
                    return {
                        ...site, x: site.x + x, y: site.y + y, status: 'tracking',
                        name: `흔적 ${this.traceIndex + 1}/${region.traces.length}`,
                        radius: traceRadius
                    };
                }
                if (this.quarry) {
                    const { x, y } = this.quarry;
                    return { ...site, x, y, name: region.quarry.name, status: 'fighting' };
                }
                if (!this.packIndex) return { ...site, status: 'tracking' };
                if (this.waitingForDen) {
                    return {
                        ...site, ...this.denPosition(site), name: '다음 서식 굴',
                        status: 'tracking'
                    };
                }
                const pod = this.livingPod();
                if (pod) return { ...site, x: pod.x, y: pod.y, status: 'fighting' };
                return { ...site, status: 'fighting' };
            }
            const { x, y } = this.boss ?? world.nest;
            return {
                ...world.nest, x, y, zone: this.zone, index: this.siteIndex,
                status: this.boss ? 'boss' : 'open'
            };
        }

        get objective() {
            if (this.boss) return '유리날개사마귀 격파';
            const site = world.sites[this.siteIndex];
            if (!site) return '열린 유리날개 둥지로 이동';
            const region = zones[this.zone - 1];
            if (site.kind === 'trace') {
                return `${site.name} · 흔적 수집 ${this.traceIndex}/${region.traces.length}`;
            }
            if (site.kind === 'hunt') {
                return this.quarry ? `${region.quarry.name} 사냥` : `${site.name} · 사냥터로 이동`;
            }
            if (!this.packIndex || this.waitingForDen) return `${site.name} · 서식 굴로 이동`;
            if (this.livingPod()) return `${site.name} · 산란낭 파괴`;
            const beats = `${this.packIndex}/${denOffsets.length}`;
            if (site.plan === 'ambush') return `${site.name} · 포위 돌파 ${beats}`;
            return `${site.name} · 무리 소탕 ${beats}`;
        }

        get waitingForDen() {
            const site = world.sites[this.siteIndex];
            if (site?.plan === 'ambush' && this.packIndex === 1) return false;
            return site?.kind === 'clear' && this.packIndex > 0 &&
                this.packIndex < denOffsets.length && this.enemies.length === 0;
        }

        livingPod() {
            return this.enemies.find(target => target.kind === 'pod' && target.hp > 0) ?? null;
        }

        denPosition(site) {
            const [x, y] = denOffsets[this.packIndex];
            return { x: site.x + x, y: site.y + y };
        }

        get nextXP() {
            return upgradeThresholds[this.level - 1] || 0;
        }

        get maxLevel() {
            return upgradeThresholds.length + 1;
        }

        get maxAugmentTypes() {
            return augmentTypeLimit;
        }

        update(dt, input = {}) {
            if (this.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
            this.accumulator += Math.min(dt, 0.25);
            while (this.accumulator + 1e-9 >= step && this.phase === 'playing') {
                this.accumulator -= step;
                if (this.hitstop > 0) {
                    const cancel = this.castReady(input);
                    this.hitstop = cancel ? 0 : this.hitstop - 1;
                    if (this.hitstop === 0) this.hitstopReadyAt = this.time + 0.12;
                    if (!cancel) continue;
                }
                this.tick(input);
            }
            if (this.phase !== 'playing') this.accumulator = 0;
        }

        choose(index) {
            if (this.phase !== 'playing' || !this.pendingAugments ||
                !Number.isInteger(index) || index < 0 || index >= this.cards.length) return false;
            const name = this.cards[index];
            if (!this.canChooseAugment(name)) return false;
            const rank = (this.augments.get(name) ?? 0) + 1;
            const value = augments[name].values[rank - 1];
            this.upgrade = name;
            this.augments.set(name, rank);
            switch (name) {
            case '사냥 감각':
                this.reduceCooldown('attack', value);
                break;
            case '가벼운 발':
                this.reduceCooldown('dodge', value);
                break;
            case '응급 회복':
                this.player.maxHP += value;
                this.heal(55, true);
                break;
            case '곧은 칼날':
                this.power = 1 + value / 100;
                break;
            case '전투 준비':
                for (const key of [...primarySlots, 'aid']) this.reduceCooldown(key, value);
                break;
            }
            this.pendingAugments--;
            if (this.pendingAugments) {
                this.offerAugments();
            } else {
                this.cards = [];
                this.cardDescriptions = [];
            }
            let appliedRanks = 0;
            for (const confirmedRank of this.augments.values()) appliedRanks += confirmedRank;
            this.effect('augment', this.player, 22, 0.62, {
                name, rank, appliedRanks, tone: 'gold'
            });
            return true;
        }

        canChooseAugment(name) {
            return Object.hasOwn(augments, name) &&
                (name !== '유리날개' || this.glasswingHunted) &&
                (this.augments.size < augmentTypeLimit || this.augments.has(name));
        }

        offerAugments() {
            const available = Object.keys(augments).filter(name => this.canChooseAugment(name));
            const hasSlot = this.augments.size < augmentTypeLimit;
            const choices = new Set();
            if (hasSlot && this.glasswingHunted && !this.glasswingOffered) {
                choices.add('유리날개');
                this.glasswingOffered = true;
            }
            if (hasSlot && this.upgrade) choices.add(this.upgrade);
            const spent = this.level - 1 - this.pendingAugments;
            const start = hasSlot ? this.augmentCursor : spent;
            if (hasSlot && this.cardRandom) {
                const pool = available.filter(name => !choices.has(name));
                while (choices.size < 3 && pool.length) {
                    const pick = Math.floor(this.cardRandom() * pool.length);
                    choices.add(pool.splice(pick, 1)[0]);
                }
            }
            for (let offset = 0; offset < available.length && choices.size < 3; offset++) {
                const index = (start + offset) % available.length;
                choices.add(available[index]);
                if (hasSlot) this.augmentCursor = index + 1;
            }
            this.cards = Array.from(choices);
            this.cardDescriptions = this.cards.map(name => this.describeAugment(name));
        }

        get resonances() {
            return resonances.filter(([, first, second]) => this.resonant(first, second))
                .map(([name]) => name);
        }

        resonanceFor(name) {
            const [title, first, second, effect] =
                resonances.find(([, first, second]) => first === name || second === name);
            return { name: title, partner: first === name ? second : first, effect,
                active: this.resonant(first, second) };
        }

        describeAugment(name) {
            const { values, label, change, unit = '%' } = augments[name];
            const rank = this.augments.get(name) ?? 0;
            const value = values[rank];
            if (name === '응급 회복') {
                const current = this.player.maxHP;
                return `최대 체력 ${current} → ${current + value}. 체력 최대 55 회복.`;
            }
            const amount = rank ? `${values[rank - 1]}${unit} → ${value}${unit}` :
                `${value}${unit}`;
            if (name === '유리날개') {
                return `한 박자 뒤 기본 공격 반복. 반복 피해 ${amount}.`;
            }
            return `${label} ${amount} ${change}.`;
        }

        augmentValue(name) {
            return augments[name].values[(this.augments.get(name) ?? 0) - 1] ?? 0;
        }

        reduceCooldown(key, percent) {
            const base = this.baseCooldown[key];
            this.cooldownMax[key] = base * ((100 - percent) / 100);
            this.cooldowns[key] = Math.min(this.cooldowns[key], this.cooldownMax[key]);
        }

        heal(amount, showEffect = false, style = {}) {
            const player = this.player;
            const previous = player.hp;
            player.hp = Math.min(player.maxHP, previous + amount);
            if (showEffect && player.hp > previous) {
                this.effect('heal', player, 20, 0.55, { tone: 'gold', ...style });
            }
            if (showEffect && amount >= 1) this.pushNumber(player, amount, 'heal', 0.8);
        }

        pushNumber(target, amount, kind, life) {
            const lane = (this.numberCount++ % 3 - 1) * 4;
            this.numbers.push({
                x: target.x + lane, y: target.y - (target.radius ?? 0) - 6,
                amount: Math.round(amount), kind, age: 0, life
            });
            if (this.numbers.length > 48) this.numbers.shift();
        }

        tick(input) {
            const player = this.player;
            this.time += step;
            for (const key of cooldowns) {
                this.cooldowns[key] = Math.max(0, this.cooldowns[key] - step);
            }
            for (const key of ['dodgeTime', 'invulnerable', 'shield']) {
                player[key] = Math.max(0, player[key] - step);
            }
            this.haste = Math.max(0, this.haste - step);
            for (const effect of this.effects) effect.remaining -= step;
            for (const number of this.numbers) number.age += step;
            if (this.streak.count > 0) {
                this.streak.idle += step;
                if (this.streak.idle >= 2.5) {
                    this.streak.count = 0;
                    this.streak.idle = 0;
                }
            }
            if (this.cooldowns.attack === 0) {
                this.combo.idle += step;
                if (this.combo.idle > 0.55) this.combo.index = 0;
            }

            const x = clamp(input.x || 0, -1, 1);
            const y = clamp(input.y || 0, -1, 1);
            const moving = x !== 0 || y !== 0;
            const facing = Math.atan2(player.facingY, player.facingX);
            const movement = moving ? Math.atan2(y, x) : facing;
            if (moving) this.face(movement);
            if (input.dodge && !this.cooldowns.dodge) this.dodge(movement);
            if (player.dodgeTime > 0) {
                move(player, this.dodgeAngle, 322 * step);
            } else {
                if (moving) {
                    const speed = (this.haste > 0 ? 143 : 108) *
                        (1 + this.augmentValue('새벽 걸음') / 100);
                    move(player, movement, speed * step);
                }
                if (input.attack && !this.cooldowns.attack) this.basic();
                for (const slot of primarySlots) {
                    if (!input[slot] || this.cooldowns[slot]) continue;
                    this.cooldowns[slot] = this.cooldownMax[slot];
                    this.primary(slot);
                }
                if (this.aid && input.aid && !this.cooldowns.aid) {
                    this.cooldowns.aid = this.cooldownMax.aid;
                    this.technique(this.aid, true);
                }
            }

            const ready = this.delayed.filter(action => action.time <= this.time + 1e-9);
            this.delayed = this.delayed.filter(action => action.time > this.time + 1e-9);
            for (const action of ready) action.run();

            for (const target of this.enemies) {
                if (target.hp > 0 && player.hp > 0) this.advanceEnemy(target);
            }
            this.collectKills();
            this.effects = this.effects.filter(effect => effect.remaining > 0);
            this.numbers = this.numbers.filter(number => number.age < number.life);
            if (player.hp <= 0) this.phase = 'lost';
            else if (this.boss && this.boss.hp <= 0) this.phase = 'won';
            else {
                if (!this.boss) this.advanceCampaign();
                while (this.nextXP && this.xp >= this.nextXP) {
                    this.level++;
                    this.pendingAugments++;
                    this.effect('levelup', player, 24, 0.7, { tone: 'gold' });
                }
                if (this.pendingAugments && !this.cards.length) this.offerAugments();
            }
        }

        advanceCampaign() {
            const site = world.sites[this.siteIndex];
            if (!site) {
                if (distance(this.player, world.nest) > 94) return;
                this.boss = this.makeEnemy('boss', world.nest.x, world.nest.y);
                this.boss.phase = 1;
                this.boss.pattern = 0;
                this.boss.recovery = 0.9;
                this.enemies.push(this.boss);
                this.effect('spawn', this.boss, 42, 0.85, { tone: 'frost' });
                return;
            }

            const region = zones[this.zone - 1];
            if (site.kind === 'trace') {
                this.collectTrace(site, region);
                return;
            }
            if (site.kind === 'hunt') {
                this.advanceHunt(site, region);
                return;
            }
            if (this.packIndex >= denOffsets.length) {
                if (this.enemies.length === 0) this.completeSite(site);
                return;
            }
            if (this.packIndex === 0 && distance(this.player, site) > siteApproach) return;
            const pod = this.livingPod();
            const onTheClock = Boolean(pod) ||
                (site.plan === 'ambush' && this.packIndex === 1);
            if (this.packIndex > 0 && (this.time + 1e-9 < this.nextPackAt || (!onTheClock &&
                distance(this.player, this.denPosition(site)) > denApproach))) return;

            const pattern = this.packPattern(site, region);
            const pack = region.packs[pattern];
            if (site.plan === 'nest' && this.packIndex === 0) {
                const den = this.denPosition(site);
                const sac = this.makeEnemy('pod', den.x, den.y);
                this.enemies.push(sac);
                this.effect('spawn', sac, 12, 0.34, { tone: 'green' });
                this.spawnPack(pack, den);
            } else if (pod) {
                this.spawnPack([...pack, 'mite'], pod);
            } else {
                this.spawnPack(pack, this.denPosition(site));
            }
            this.packIndex++;
            this.nextPackAt = this.time + difficulties[this.difficulty].packInterval;
        }

        collectTrace(site, region) {
            const [x, y] = region.traces[this.traceIndex];
            const mark = { x: site.x + x, y: site.y + y };
            if (distance(this.player, mark) > traceRadius) return;

            this.xp += 3;
            this.heal(2, true);
            this.effect('spawn', mark, traceRadius, 0.36, { tone: 'gold' });
            const pack = region.packs[this.traceIndex % region.packs.length];
            this.spawnPack(pack.slice(0, site.zone < 3 ? 2 : 3), { x: mark.x + 70, y: mark.y });
            this.traceIndex++;
            if (this.traceIndex === region.traces.length) this.completeSite(site);
        }

        advanceHunt(site, region) {
            if (this.quarry) {
                if (this.quarry.hp <= 0) {
                    this.xp += 5;
                    this.completeSite(site);
                } else if (this.packIndex < 4 && this.time + 1e-9 >= this.nextPackAt) {
                    const pattern = this.packPattern(site, region);
                    this.spawnPack(region.packs[pattern], this.denPosition(site));
                    this.packIndex++;
                    this.nextPackAt = this.time + difficulties[this.difficulty].packInterval;
                }
                return;
            }
            if (distance(this.player, site) > siteApproach) return;
            const { species, guards } = region.quarry;
            const quarryIndex = this.enemies.length;
            this.spawnPack([species, ...guards], this.denPosition(site), true);
            this.quarry = this.enemies[quarryIndex];
            this.quarry.maxHP *= 4;
            this.quarry.hp = this.quarry.maxHP;
            this.quarry.recovery = 0.7;
            this.packIndex = 1;
            this.nextPackAt = this.time + difficulties[this.difficulty].packInterval;
        }

        packPattern(site, region) {
            if (!this.routeRandom) return (site.index + this.packIndex) % region.packs.length;
            const count = region.packs.length;
            let pattern = Math.floor(this.routeRandom() * count);
            if (pattern === this.lastPattern) pattern = (pattern + 1) % count;
            this.lastPattern = pattern;
            return pattern;
        }

        spawnPack(pack, den, elite = false) {
            const site = world.sites[this.siteIndex];
            const plan = site?.kind === 'clear' ? site.plan : 'sweep';
            const hatch = plan === 'nest' && Boolean(this.livingPod());
            const ambush = plan === 'ambush' && this.packIndex <= 1;
            const roll = this.routeRandom ? this.routeRandom() : 0;
            const mirror = Math.floor(roll * 4);
            const opening = (this.routeRandom ? roll * Math.PI * 2 : -Math.PI / 2) +
                this.packIndex * Math.PI / 3;
            for (const [index, kind] of pack.entries()) {
                let [x, y] = formation[index];
                if (mirror & 1) x = -x;
                if (mirror & 2) y = -y;
                const spot = ambush
                    ? inArena(offset(this.player, opening + index * Math.PI * 2 / 3,
                        ambushRadius))
                    : { x: den.x + x, y: den.y + y };
                const debut = debuts[kind];
                const spawned = debut && this.siteIndex < debut.site ? debut.stands : kind;
                const flank = index === 1 ? 1 : -1;
                const target = this.makeEnemy(spawned, spot.x, spot.y, elite && index === 0);
                target.recovery = ambush ? 0.6 + index * 0.2 : 0.4 + index * 0.38;
                target.facing = angleTo(target, this.player);
                target.flank = index === 0 || target.kind === 'beetle' ? 0 : flank;
                this.enemies.push(target);
                const radius = hatch ? 12 : target.radius;
                this.effect('spawn', target, radius, 0.34, { tone: 'green' });
            }
            this.wave++;
        }

        completeSite(site) {
            this.siteIndex++;
            this.packIndex = 0;
            this.traceIndex = 0;
            this.quarry = null;
            if (this.zone !== site.zone) {
                this.heal(this.resonant('응급 회복', '상처 봉합') ? 28 : 18, true);
            }
        }

        makeEnemy(kind, x, y, elite) {
            const target = enemy(kind, x, y, elite);
            const tuning = difficulties[this.difficulty];
            const health = kind === 'boss' ? 1 : 1 + (this.zone - 1) * 0.05;
            target.maxHP = target.hp = Math.round(target.maxHP * tuning.health * health);
            target.speed *= tuning.speed;
            target.damage *= tuning.damage;
            target.carapace = kind === 'beetle' && this.siteIndex > 0;
            target.chargeReady = target.carapace;
            return target;
        }

        face(angle) {
            this.player.facingX = Math.cos(angle);
            this.player.facingY = Math.sin(angle);
        }

        aim(origin = this.player) {
            let target = null;
            let nearest = Infinity;
            for (const candidate of this.enemies) {
                if (candidate.hp <= 0) continue;
                const separation = distance(origin, candidate);
                if (separation < nearest) {
                    target = candidate;
                    nearest = separation;
                }
            }
            const { facingX, facingY } = this.player;
            const angle = target ? angleTo(origin, target) : Math.atan2(facingY, facingX);
            return { target, angle };
        }

        effect(kind, point, radius, duration, style = {}) {
            const { castAt, ...visual } = style;
            if (castAt !== undefined) visual.beat = this.time - castAt;
            const effect = {
                kind, x: point.x, y: point.y, radius, duration, remaining: duration,
                angle: 0, ...visual
            };
            this.effects.push(effect);
            return effect;
        }

        after(delay, run) {
            this.delayed.push({ time: this.time + delay, run });
        }

        dodge(angle) {
            const player = this.player;
            this.cooldowns.dodge = this.cooldownMax.dodge;
            this.dodgeAngle = angle;
            player.dodgeTime = 0.2;
            player.invulnerable = this.resonant('가벼운 발', '갑각 외투') ? 0.34 : 0.26;
            const exit = offset(player, angle, 62);
            this.effect('dodge', player, 15, 0.24, {
                job: this.lead, slot: 'dodge', angle, toX: exit.x, toY: exit.y
            });
        }

        shift(angle, reach, style, invulnerable = 0) {
            const player = this.player;
            const origin = { x: player.x, y: player.y };
            move(player, angle, reach);
            player.invulnerable = Math.max(player.invulnerable, invulnerable);
            if (distance(player, origin) > 0) {
                this.effect('dodge', origin, 16, 0.31, {
                    ...style, angle, toX: player.x, toY: player.y
                });
            }
        }

        ward(duration, style, counter = null) {
            this.guard = { ...style, counter };
            this.player.shield = duration;
            if (this.guardEffect) this.guardEffect.remaining = 0;
            this.guardEffect = this.effect('shield', this.player, 23, duration, style);
        }

        basic() {
            const job = this.lead;
            const player = this.player;
            const chain = combos.get(job);
            const { pace, variant, ...overrides } = chain[this.combo.index % chain.length];
            this.combo.index = (this.combo.index + 1) % chain.length;
            this.combo.idle = 0;
            this.cooldowns.attack = this.cooldownMax.attack * pace;
            const { target, angle } = this.aim();
            this.face(angle);
            const attack = { ...jobs.get(job).basic, ...overrides };
            const reach = 1 + this.augmentValue('긴 손잡이') / 100;
            attack.range *= reach;
            if (attack.reach) attack.reach *= reach;
            const style = { job, angle, channel: 'attack', slot: 'attack', variant };
            switch (job) {
            case '비전술사':
                style.origin = offset(player, angle + attack.side * Math.PI / 2, 22);
                style.angle = target ? angleTo(style.origin, target) : angle;
                this.portal = { x: player.x, y: player.y };
                break;
            case '성기사':
                attack.damage += this.storedImpact;
                this.storedImpact = 0;
                break;
            case '연금술사':
                if (target?.poison > 0) {
                    attack.damage += 18;
                    attack.range += 9;
                }
                break;
            case '원반 사냥꾼':
                this.disc(attack, style);
                return;
            case '변신술사':
                attack.claw = true;
                break;
            }
            this.cast(attack, style);
        }

        primary(slot) {
            const job = this.lead;
            const tone = jobs.get(job).tone;
            const player = this.player;
            const { angle, target } = this.aim();
            const origin = { x: player.x, y: player.y };
            const style = { job, angle, tone, channel: 'special', slot };
            this.armed[slot] = true;
            if (slot === 'r') style.castAt = this.time;
            const cast = (attack, overrides) => this.cast(attack, { ...style, ...overrides });
            const duration = { special: 0.28, w: 0.32, e: 0.37, r: 0.55 }[slot];
            this.face(angle);
            this.effect('cast', origin, 18, duration, style);
            if (slot === 'special') {
                this.technique(job, false);
                return;
            }
            const action = () => kits[job][slot].use({
                game: this, player, target, origin, angle, style, cast
            });
            if (slot === 'r') this.after(0.3, action);
            else action();
        }

        technique(job, asAid) {
            const player = this.player;
            const { target, angle } = this.aim();
            this.face(angle);
            const slot = asAid ? 'aid' : 'special';
            const style = { job, angle, tone: jobs.get(job).tone, channel: slot, slot };
            this.armed[slot] = true;
            const cast = (attack, overrides) => this.cast(attack, { ...style, ...overrides });
            switch (job) {
            case '검사':
            case '성기사':
                this.ward(job === '검사' ? 0.64 : 1.4, { ...style, tone: 'gold' }, job);
                break;
            case '암살자':
                this.shift(angle, target ? Math.min(53, distance(player, target) + 8) : 48,
                    style, 0.19);
                cast({ ...area(36, 33), harvest: true });
                break;
            case '창술사':
                cast({ ...arc(34, 69, 2.1), push: 24 });
                break;
            case '격투가': {
                const approach = target ? clamp(distance(player, target) - 14, 0, 17) : 17;
                move(player, angle, approach);
                cast({ ...arc(37, 37, 2.2), stun: 0.75 });
                break;
            }
            case '해머 전사':
                cast({ ...area(49, 52), delay: 0.26, armor: true, push: 12 });
                break;
            case '거너':
                cast(line(17, 160, 8));
                for (const delay of [0.1, 0.2]) {
                    this.after(delay, () => cast(line(17, 160, 8), { angle: this.aim().angle }));
                }
                break;
            case '궁수':
                cast({ ...line(43, 193, 10, true), delay: 0.18 });
                break;
            case '포격수':
                cast({ ...area(57, 49), reach: 138, delay: 0.53 });
                break;
            case '원소술사':
                if (asAid) cast({ ...line(38, 136, 10, true), slow: 1.5 });
                else cast({ ...line(39, 133, 9), chain: true }, { tone: 'gold' });
                break;
            case '비전술사': {
                const origin = { x: player.x, y: player.y };
                const exit = this.portal ?? offset(player, angle + Math.PI, 55);
                Object.assign(player, {
                    x: clamp(exit.x, arena.left, arena.right),
                    y: clamp(exit.y, arena.top, arena.bottom)
                });
                player.invulnerable = Math.max(player.invulnerable, 0.36);
                const portal = { ...style, tone: 'arcane' };
                this.effect('portal', origin, 21, 0.33, { ...portal, variant: 'entry' });
                this.effect('portal', player, 21, 0.33, { ...portal, variant: 'exit' });
                cast(area(29, 32));
                break;
            }
            case '사령술사': {
                const charges = asAid ? 2 : 2 + Math.min(this.souls, 2);
                if (!asAid) this.souls = Math.max(0, this.souls - 2);
                const spiritStyle = { ...style, tone: 'arcane' };
                this.effect('summon', player, 14, 0.38, spiritStyle);
                cast(line(20, 133, 13));
                for (let charge = 1; charge < charges; charge++) {
                    this.after(charge * 0.22, () => {
                        const spirit = offset(player, this.time * 5, 20);
                        const angle = this.aim(spirit).angle;
                        this.effect('summon', spirit, 14, 0.38, {
                            ...spiritStyle, angle
                        });
                        cast(line(13, 133, 13), { origin: spirit, angle });
                    });
                }
                break;
            }
            case '드루이드':
                cast({ ...area(32, 42), reach: 103, stun: 1.2, pull: 14 });
                break;
            case '연금술사':
                this.field({ ...area(19, 39), reach: 100, poison: true }, style, 0.42);
                break;
            case '엔지니어': {
                const coil = this.field(
                    { ...area(22, 42), reach: 103 }, style, 0.32, asAid ? 0.96 : 3
                );
                if (!asAid) this.coil = coil;
                break;
            }
            case '낫술사':
                cast({ ...arc(23, 60, 2.9), pull: 16 });
                this.after(0.2, () => cast(area(26, 55)));
                break;
            case '채찍술사':
                cast({ ...line(35, 118, 11), hook: true });
                break;
            case '원반 사냥꾼':
                this.disc(line(28, 140, 12, true), style);
                break;
            case '변신술사': {
                const transformed = !asAid && this.claws >= 3;
                if (transformed) {
                    this.claws = 0;
                    this.haste = 2.3;
                }
                cast(line(transformed ? 59 : 36, 73, 15, true));
                this.shift(angle, transformed ? 67 : 40, style, 0.28);
                break;
            }
            }
        }

        field(attack, style, interval, duration = 3 * interval) {
            const origin = this.impactPoint(this.player, style.angle, attack.reach);
            const install = this.effect('install', origin, attack.range, duration, {
                ...style, tone: jobs.get(style.job).tone
            });
            const pulse = { ...attack, reach: 0 };
            for (let index = 0; index < 3; index++) {
                this.after(index * interval, () => {
                    if (install.remaining > 0) this.cast(pulse, { ...style, origin });
                });
            }
            return install;
        }

        disc(attack, style) {
            const endpoint = offset(this.player, style.angle, attack.range);
            this.cast(attack, style);
            this.after(0.28, () => this.cast({
                ...attack, damage: attack.damage * 0.8, range: distance(endpoint, this.player)
            }, {
                ...style, origin: endpoint, angle: angleTo(endpoint, this.player), returning: true
            }));
        }

        impactPoint(origin, angle, reach) {
            const target = this.aim(origin).target;
            const length = target ? Math.min(reach, distance(origin, target)) : reach;
            return inArena(offset(origin, angle, length));
        }

        cast(attack, style) {
            const start = style.origin ?? this.player;
            const projection = attack.destination ?? (attack.reach
                ? this.impactPoint(start, style.angle, attack.reach) : null);
            const origin = projection ??
                { x: start.x, y: start.y };
            const aim = { ...style, origin, tone: style.tone ?? jobs.get(style.job).tone };
            if (projection && !attack.delay) {
                aim.fromX = start.x;
                aim.fromY = start.y;
            }
            if (attack.delay) {
                const visual = { ...style, tone: aim.tone };
                if (projection) {
                    this.effect('launch', start, attack.range, attack.delay, {
                        ...visual, toX: origin.x, toY: origin.y
                    });
                } else {
                    this.effect('focus', origin, attack.range, attack.delay, visual);
                }
                this.after(attack.delay, () => this.resolve(attack, aim));
            } else {
                this.resolve(attack, aim);
            }
        }

        resolve(attack, style) {
            const { origin, angle, job, tone, channel, slot, fromX, fromY, castAt, returning,
                variant } = style;
            const { shape, range, width } = attack;
            const hits = this.enemies.filter(target => {
                if (target.hp <= 0) return false;
                if (shape === 'line') return inLine(origin, target, angle, range, width);
                if (shape === 'arc') return inArc(origin, target, angle, range, width);
                return distance(origin, target) <= range + target.radius;
            });
            if (shape === 'line' && !attack.pierce) {
                hits.sort((first, second) => distance(origin, first) - distance(origin, second));
                hits.splice(1);
            }
            const visual = {
                angle, width: shape === 'arc' ? width : undefined, tone, job, channel, slot,
                fromX, fromY, castAt, returning, variant
            };
            if (shape === 'line') {
                const end = hits.length && !attack.pierce ? hits[0] : offset(origin, angle, range);
                visual.toX = end.x;
                visual.toY = end.y;
                visual.connected = hits.length > 0;
                visual.piercing = Boolean(attack.pierce);
            }
            const kind = shape === 'line' ? 'shot' : shape === 'area' ? 'zone' : 'swing';
            const technique = channel === 'special' || channel === 'aid';
            const duration = kind === 'zone' && job === '포격수' && technique ? 0.60 :
                slot === 'r' ? 0.48 : 0.22;
            this.effect(kind, origin, range, duration, visual);
            for (const target of hits) this.hit(target, attack, style);
            const echo = this.augmentValue('유리날개') +
                (this.resonant('사냥 감각', '유리날개') ? 12 : 0);
            if (channel === 'attack' && echo) {
                const damage = attack.damage * echo / 100;
                this.after(0.36, () => this.resolve(
                    { shape, range, width, pierce: attack.pierce, damage },
                    { ...style, channel: 'echo', tone: 'frost' }
                ));
            }
        }

        hit(target, attack, { origin = this.player, tone, job, channel, slot, castAt,
            angle, variant }) {
            const exposedHit = target.exposed > 0;
            const harvest = attack.harvest && target.mark > 0
                ? (attack.harvest === true ? 22 : attack.harvest) : 0;
            const reaction = target.poison > 0 ? (attack.react || 0) : 0;
            const thermal = target.slow > 0 ? (attack.thermal || 0) : 0;
            const vulnerable = target.armor > 0 ? 1.2 : 1;
            const bearing = angleTo(target, origin) - target.facing;
            const headOn = Math.cos(bearing) > 0.25;
            const armor = target.kind === 'boss' && !target.exposed ? (headOn ? 0.34 : 0.58) :
                target.carapace && !target.exposed && headOn ? 0.32 : 1;
            const pierce = 1 - (1 - armor) * (1 - this.augmentValue('균열 추적') / 100);
            const ultimate = slot === 'r' ? 1 + this.augmentValue('별빛 잔재') / 100 : 1;
            const warded = target.kind !== 'boss' && target.kind !== 'warder' &&
                this.enemies.some(ally => ally.kind === 'warder' && ally.hp > 0 &&
                    distance(ally, target) <= 84) ? 0.55 : 1;
            target.warded = warded < 1 ? 0.3 : 0;
            const damage = (attack.damage + harvest + reaction + thermal) *
                vulnerable * this.power * pierce * ultimate * warded *
                (this.resonant('곧은 칼날', '균열 추적') &&
                    (target.exposed > 0 || target.stun > 0) ? 1.15 : 1);
            if (slot === 'attack' && this.resonant('긴 손잡이', '새벽 걸음')) {
                this.haste = Math.max(this.haste, 0.4);
            }
            if (this.armed[slot]) {
                this.armed[slot] = false;
                if (slot === 'r' && this.resonant('전투 준비', '별빛 잔재')) {
                    this.cooldowns.special = 0;
                }
                this.impact(slot === 'r' ? 11 : 7, slot === 'r' ? 0.6 : 0.3,
                    angle ?? angleTo(this.player, target));
            }
            target.hp = Math.max(0, target.hp - damage);
            if (damage >= 1) {
                this.pushNumber(target, damage, exposedHit ? 'crit' : 'damage',
                    exposedHit ? 0.8 : 0.6);
            }
            target.flash = 0.14;
            let duration = 0.17;
            if (channel === 'special' || channel === 'aid') {
                duration = damage > 40 || target.kind === 'boss' ? 0.55 : 0.48;
            }
            this.effect('hit', target, target.radius + 3, duration, {
                tone, job, channel, slot, castAt, angle, variant
            });
            if (attack.mark) {
                target.mark = Math.max(target.mark, attack.mark === true ? 3 : attack.mark);
            }
            if (attack.harvest) target.mark = 0;
            if (attack.armor) target.armor = 3;
            if (attack.poison) target.poison = 2;
            if (reaction) target.poison = 0;
            if (attack.expose) target.exposed = Math.max(target.exposed || 0, attack.expose);
            if (attack.claw) this.claws = Math.min(this.claws + 1, 3);
            if (attack.slow) target.slow = Math.max(target.slow, attack.slow);
            if (attack.stun) target.stun = Math.max(
                target.stun, target.kind === 'boss' ? attack.stun / 3 : attack.stun
            );
            const immovable = target.kind === 'boss' || target.kind === 'pod';
            if (!immovable && attack.push) {
                move(target, angleTo(this.player, target), attack.push);
            }
            const pull = attack.pull || (attack.hook && target.kind === 'mite' ? 29 : 0);
            if (!immovable && pull) {
                const center = attack.pullTowardOrigin ? origin : this.player;
                const gap = distance(target, center) - target.radius -
                    (attack.pullTowardOrigin ? 0 : this.player.radius);
                move(target, angleTo(target, center), clamp(gap, 0, pull));
            }
            if (attack.hook && target.kind !== 'mite') {
                move(this.player, angleTo(this.player, target), 26);
            }
            if (attack.chain && target.slow > 0) {
                const neighbor = this.enemies.find(candidate =>
                    candidate !== target && candidate.hp > 0 && distance(target, candidate) < 64
                );
                if (neighbor) {
                    const chain = {
                        tone, job, channel, slot, castAt, angle: angleTo(target, neighbor)
                    };
                    this.effect('shot', target, distance(target, neighbor), 0.22, {
                        ...chain, toX: neighbor.x, toY: neighbor.y,
                        connected: true, piercing: false
                    });
                    this.hit(neighbor, { damage: 22, slow: 0.7 }, chain);
                }
            }
        }

        advanceEnemy(target) {
            for (const key of ['flash', 'stun', 'slow', 'mark', 'armor', 'poison', 'recovery']) {
                target[key] = Math.max(0, target[key] - step);
            }
            if (target.exposed > 0) target.exposed = Math.max(0, target.exposed - step);
            if (target.molt > 0) target.molt = Math.max(0, target.molt - step);
            if (target.warded > 0) target.warded = Math.max(0, target.warded - step);
            if (target.kind === 'pod') {
                target.hatching = this.packIndex < denOffsets.length
                    ? clamp(this.nextPackAt - this.time, 0, 1) : 0;
                return;
            }
            const attack = target.attack;
            if (attack) {
                if (attack.kind === 'charge' && attack.sequence === 2) {
                    const start = { x: target.x, y: target.y };
                    move(target, attack.angle, attack.range / attack.duration * step);
                    const player = this.player;
                    const moved = distance(start, target);
                    if (distance(target, player) <= attack.width + player.radius &&
                        inLine(start, player, attack.angle, moved, attack.width)) {
                        const damage = target.damage + (target.kind === 'boss' ?
                            (target.phase - 1) * 4 : 0);
                        this.hurtPlayer(damage, target);
                    }
                }
                if ((attack.kind === 'spit' || attack.kind === 'volley') &&
                    attack.remaining > 0.3) {
                    attack.angle = target.facing = angleTo(target, this.player);
                }
                if (attack.kind === 'whip') {
                    attack.angle = target.facing = angleTo(target, this.player);
                }
                if (attack.kind === 'leap' && attack.sequence === 2) {
                    const flown = 1 - attack.remaining / attack.duration;
                    target.x = attack.x + (attack.landing.x - attack.x) * flown;
                    target.y = attack.y + (attack.landing.y - attack.y) * flown;
                }
                attack.remaining -= step;
                if (attack.remaining <= 0) this.enemyStrike(target, attack);
                return;
            }
            if (target.recovery > 0 || target.stun > 0) return;

            const player = this.player;
            const direction = angleTo(target, player);
            const boss = target.kind === 'boss';
            target.facing = direction;
            if (boss) {
                const ratio = target.hp / target.maxHP;
                const phase = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
                if (phase > target.phase) {
                    target.phase = phase;
                    target.pattern = 0;
                    target.deck = null;
                    target.recovery = target.exposed = target.molt = 1.5;
                    this.effect('molt', target, 42, 0.6, { tone: 'frost' });
                    this.heal(this.resonant('응급 회복', '상처 봉합') ? 28 : 18, true);
                    this.hitstopReadyAt = 0;
                    this.impact(19, 0.8, Math.PI / 2);
                    return;
                }
            }
            if (target.kind === 'warder') {
                const gap = distance(target, player);
                const slowdown = target.slow > 0 ? 0.55 : 1;
                if (gap < 96) move(target, direction + Math.PI, target.speed * slowdown * step);
                else if (gap > 140) move(target, direction, target.speed * slowdown * step);
                return;
            }
            if (target.kind === 'spitter') {
                const gap = distance(target, player);
                const slowdown = target.slow > 0 ? 0.55 : 1;
                if (gap > 150) {
                    move(target, direction, target.speed * slowdown * step);
                } else if (gap < 84 && !target.cornered) {
                    const before = { x: target.x, y: target.y };
                    move(target, direction + Math.PI, target.speed * 0.8 * slowdown * step);
                    if (distance(before, target) < target.speed * 0.4 * step) {
                        target.cornered = true;
                    }
                } else {
                    const duration = 0.72;
                    target.attack = {
                        kind: 'spit', x: target.x, y: target.y, angle: direction,
                        range: 168, width: 0.24, sequence: 1, remaining: duration, duration
                    };
                }
                return;
            }
            if (target.kind === 'hopper') {
                const gap = distance(target, player);
                if (gap > 132) {
                    const slowdown = target.slow > 0 ? 0.55 : 1;
                    const flank = gap > 55 ? (target.flank || 0) * 0.55 : 0;
                    move(target, direction + flank, target.speed * slowdown * step);
                    return;
                }
                const duration = 0.5;
                const span = 2 * Math.asin(Math.min(1, (22 + player.radius) /
                    Math.max(gap, 1)));
                target.attack = {
                    kind: 'leap', x: target.x, y: target.y,
                    landing: { x: player.x, y: player.y }, angle: direction,
                    range: gap + 22, width: span,
                    sequence: 1, remaining: duration, duration
                };
                return;
            }
            if (target.kind === 'lasher') {
                const gap = distance(target, player);
                if (gap > 50) {
                    const slowdown = target.slow > 0 ? 0.55 : 1;
                    const flank = gap > 55 ? (target.flank || 0) * 0.55 : 0;
                    move(target, direction + flank, target.speed * slowdown * step);
                    return;
                }
                const duration = 0.8;
                target.attack = {
                    kind: 'whip', x: target.x, y: target.y, angle: direction,
                    range: 58, width: Math.PI * 2,
                    inner: target.radius + player.radius + 12,
                    sequence: 1, remaining: duration, duration
                };
                return;
            }
            if (target.kind === 'burster') {
                const gap = distance(target, player);
                if (gap <= 30) {
                    const duration = 0.6;
                    target.attack = {
                        kind: 'burst', x: target.x, y: target.y, angle: direction,
                        range: 40, width: Math.PI * 2, sequence: 1, remaining: duration, duration
                    };
                } else {
                    const slowdown = target.slow > 0 ? 0.55 : 1;
                    move(target, direction, target.speed * slowdown * step);
                }
                return;
            }
            const glasswing = boss || target.kind === 'nymph';
            const reach = boss ? 46 : glasswing ? 37 : target.radius + player.radius + 7;
            const gap = distance(target, player);
            let next = boss ? this.bossMove(target) : null;
            if (next === 'volley') {
                if (gap <= 240) {
                    const duration = [0, 0.8, 0.75, 0.6][target.phase];
                    target.attack = {
                        kind: 'volley', x: target.x, y: target.y, angle: direction,
                        range: 250, width: 0.2, shots: target.phase,
                        sequence: 1, remaining: duration, duration
                    };
                    target.pattern++;
                    return;
                }
                next = 'combo';
            }
            const charge = (boss && next === 'charge') || target.chargeReady;
            if (charge && gap <= (boss ? 162 : target.elite ? 135 : 116)) {
                const duration = boss ? (target.phase === 3 ? 0.53 : 0.7) :
                    target.kind === 'nymph' ? 0.48 : 0.62;
                target.attack = {
                    kind: 'charge', x: target.x, y: target.y, angle: direction,
                    range: Math.min(boss ? 143 : 118, gap + 10), width: boss ? 19 : 12,
                    sequence: 1, remaining: duration, duration
                };
                if (boss) target.pattern++;
                else target.chargeReady = false;
                return;
            }
            if (!charge && gap <= reach) {
                const gore = target.kind === 'beetle';
                const duration = boss && target.phase === 3 ? 0.51 :
                    glasswing ? 0.66 : gore ? 0.57 : 0.33;
                target.attack = {
                    kind: gore ? 'gore' : glasswing ? 'slash' : 'bite',
                    x: target.x, y: target.y, angle: direction, initialAngle: direction,
                    range: boss ? 103 : glasswing ? 62 : gore ? reach + 14 : reach + 5,
                    width: gore ? 0.8 : boss ? 1.82 : 1.65,
                    sequence: 1, remaining: duration, duration
                };
                if (boss) target.pattern++;
                return;
            }
            const slowdown = target.slow > 0 ? (boss ? 0.82 : 0.55) : 1;
            const flank = gap > 55 ? (target.flank || 0) * 0.55 : 0;
            move(target, direction + flank, target.speed * slowdown * step);
        }

        bossMove(target) {
            const decks = [null, ['volley', 'combo'], ['charge', 'volley', 'combo'],
                ['charge', 'volley', 'combo', 'charge']];
            const base = decks[target.phase];
            const slot = target.pattern % base.length;
            if (!this.bossRandom) return base[slot];
            if (slot === 0 || !target.deck) {
                target.deck = [...base];
                for (let index = target.deck.length - 1; index > 0; index--) {
                    const swap = Math.floor(this.bossRandom() * (index + 1));
                    [target.deck[index], target.deck[swap]] =
                        [target.deck[swap], target.deck[index]];
                }
            }
            return target.deck[slot];
        }

        enemyStrike(target, attack) {
            const boss = target.kind === 'boss';
            const damage = target.damage + (boss ? (target.phase - 1) * 4 : 0);
            const { angle, range, width } = attack;
            if (attack.kind === 'spit') {
                this.effect('spit', attack, attack.range, 0.22, {
                    angle: attack.angle, tone: 'green'
                });
                if (inArc(attack, this.player, attack.angle, attack.range, attack.width)) {
                    this.hurtPlayer(target.damage, target);
                }
                target.attack = null;
                target.recovery = 1.6;
                target.exposed = 1.6;
                target.cornered = false;
                return;
            }
            if (attack.kind === 'burst') {
                this.effect('burst', target, attack.range, 0.4, { tone: 'red' });
                this.impact(0, 0.45, angleTo(target, this.player));
                if (distance(target, this.player) <= attack.range + this.player.radius) {
                    this.hurtPlayer(target.damage, target);
                }
                for (const other of this.enemies) {
                    if (other !== target && other.kind !== 'boss' && other.hp > 0 &&
                        distance(target, other) <= attack.range + other.radius) {
                        other.hp = Math.max(0, other.hp - 30);
                        other.flash = 0.14;
                    }
                }
                target.attack = null;
                target.hp = 0;
                return;
            }
            if (attack.kind === 'volley') {
                this.effect('shard', attack, attack.range, 0.25, {
                    angle: attack.angle, tone: 'frost'
                });
                if (inArc(attack, this.player, attack.angle, attack.range, attack.width)) {
                    this.hurtPlayer(target.damage * 0.6 + (target.phase - 1) * 2, target);
                }
                if (attack.sequence < attack.shots) {
                    const duration = target.phase === 3 ? 0.42 : 0.5;
                    target.attack = {
                        ...attack, sequence: attack.sequence + 1, remaining: duration, duration
                    };
                    return;
                }
                target.attack = null;
                target.recovery = 1.0;
                target.exposed = 1.0;
                return;
            }
            if (attack.kind === 'leap') {
                if (attack.sequence === 1) {
                    const duration = 0.28;
                    target.attack = { ...attack, sequence: 2, remaining: duration, duration };
                    return;
                }
                target.x = attack.landing.x;
                target.y = attack.landing.y;
                this.effect('leap', attack.landing, 22, 0.3, { tone: 'green' });
                if (distance(attack.landing, this.player) <= 22 + this.player.radius) {
                    this.hurtPlayer(target.damage, target);
                }
                target.attack = null;
                target.recovery = target.exposed = 0.9;
                return;
            }
            if (attack.kind === 'whip') {
                this.effect('whip', target, 58, 0.3, { angle, tone: 'red' });
                const gap = distance(target, this.player);
                if (gap > attack.inner && gap <= 58 + this.player.radius) {
                    this.hurtPlayer(target.damage, target);
                }
                target.attack = null;
                target.recovery = target.exposed = 1.1;
                return;
            }
            if (attack.kind === 'charge') {
                if (attack.sequence === 1) {
                    const duration = 0.23;
                    target.attack = { ...attack, sequence: 2, remaining: duration, duration };
                    return;
                }
                const duration = 0.47;
                target.attack = boss && target.phase === 3 ? {
                    kind: 'slash', x: target.x, y: target.y, angle,
                    initialAngle: angle, range: 81, width: 1.96, sequence: 2,
                    remaining: duration, duration
                } : null;
                target.recovery = boss ? 1.13 : 0.83;
                target.exposed = target.recovery;
                return;
            }
            const isSlash = attack.kind === 'slash';
            const isEcho = attack.kind === 'echo';
            this.effect(isEcho ? 'echo' : 'swing', attack, range, 0.25, {
                angle, width, tone: isEcho ? 'frost' : 'red'
            });
            if (inArc(attack, this.player, angle, range, width)) {
                this.hurtPlayer(isEcho ? Math.round(damage * 0.75) : damage, target);
            }
            if (isSlash && attack.sequence === 1) {
                const duration = 0.25;
                target.attack = {
                    ...attack, angle: angle + 0.4, sequence: 2, remaining: duration, duration
                };
            } else if (isSlash) {
                const duration = 0.46;
                target.attack = {
                    ...attack, kind: 'echo', angle: attack.initialAngle,
                    remaining: duration, duration
                };
            } else {
                target.attack = null;
                target.recovery = boss ? 1.27 : isEcho ? 0.95 : 0.52;
                target.exposed = target.recovery;
                if (target.carapace) target.chargeReady = true;
            }
        }

        resonant(first, second) {
            return (this.augments.get(first) ?? 0) >= 3 && (this.augments.get(second) ?? 0) >= 3;
        }

        castReady(input) {
            if (input.dodge && !this.cooldowns.dodge) return true;
            if (this.player.dodgeTime > 0) return false;
            if (primarySlots.some(slot => input[slot] && !this.cooldowns[slot])) return true;
            return Boolean(this.aid && input.aid && !this.cooldowns.aid);
        }

        impact(steps, strength, angle) {
            this.jolt = { strength, angle, serial: this.jolt.serial + 1 };
            if (this.time + 1e-9 < this.hitstopReadyAt) return;
            this.hitstop = Math.max(this.hitstop, steps);
        }

        hurtPlayer(damage, source) {
            const player = this.player;
            if (player.invulnerable > 0) return;
            if (player.shield > 0) {
                player.shield = 0;
                if (this.guardEffect) this.guardEffect.remaining = 0;
                const impact = { ...this.guard, angle: angleTo(player, source) };
                this.effect('block', player, 29, 0.28, impact);
                this.impact(11, 0.35, angleTo(source, player));
                if (impact.counter === '검사') {
                    this.cast(arc(38, 113, 1.8), { ...impact, tone: 'steel' });
                } else if (impact.counter === '성기사' && this.lead === '성기사') {
                    this.storedImpact = damage + 12;
                }
                player.invulnerable = 0.35;
                return;
            }
            const carapace = this.zone >= rootCarapace.zone ? rootCarapace.protection : 0;
            const protection = 1 - (this.augmentValue('갑각 외투') + carapace) / 100;
            player.hp = Math.max(0, player.hp - damage * protection);
            this.pushNumber(player, damage * protection, 'hurt', 0.7);
            player.invulnerable = 0.47;
            move(player, angleTo(source, player), 11);
            this.effect('hurt', player, 16, 0.34, { tone: 'red' });
            this.impact(9, 0.5, angleTo(source, player));
        }

        collectKills() {
            this.enemies = this.enemies.filter(target => {
                if (target.hp > 0) return true;
                this.kills++;
                this.xp++;
                this.streak.count++;
                this.streak.best = Math.max(this.streak.best, this.streak.count);
                this.streak.idle = 0;
                if (target.kind === 'nymph') this.glasswingHunted = true;
                if (this.lead === '사령술사') this.souls++;
                if (this.player.hp > 0 && target.kind !== 'boss') {
                    const tonic = this.zone >= sporeTonic.zone ? sporeTonic.recovery : 0;
                    this.heal((target.elite ? 7 : 3) + this.augmentValue('상처 봉합') + tonic);
                }
                this.effect('death', target, target.radius, 0.44, { actor: target });
                return false;
            });
        }
    }

    MoltGame.difficulties = Object.freeze(Object.fromEntries(
        Object.entries(difficulties).map(([id, { name }]) => [id, name])
    ));
    MoltGame.skills = Object.freeze(Object.fromEntries(Object.entries(kits).map(([job, kit]) => [
        job, Object.freeze(Object.fromEntries(Object.entries(kit).map(([slot, data]) => {
            const { name, description, cooldown } = data;
            return [slot, Object.freeze({ name, description, cooldown })];
        })))
    ])));
    globalThis.MoltGame = MoltGame;
})();
