// Created by euijjang97 on 11/29/26.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const engine = new URL(
    '../../UMCDesk/Features/Home/Presentation/Resources/Molt/molt-engine.js',
    import.meta.url
);
const context = vm.createContext({});
if (existsSync(engine)) vm.runInContext(readFileSync(engine, 'utf8'), context);

const jobs = [
    '검사', '암살자', '창술사', '격투가', '해머 전사', '거너', '궁수', '포격수',
    '원소술사', '비전술사', '성기사', '사령술사', '드루이드', '연금술사', '엔지니어',
    '낫술사', '채찍술사', '원반 사냥꾼', '변신술사'
];

function run(lead = '검사', aid = null, difficulty) {
    assert.equal(typeof context.MoltGame, 'function', 'The local game exposes its constructor');
    return new context.MoltGame(lead, aid, difficulty);
}

function advance(game, seconds, input = {}, rate = 60) {
    for (let frame = 0; frame < Math.round(seconds * rate); frame++) {
        game.update(1 / rate, input);
    }
}

test('difficulty changes actual enemy health and damage and defaults to normal', () => {
    const [easy, normal, hard] = ['easy', undefined, 'hard'].map(difficulty =>
        run('검사', null, difficulty)
    );
    assert.equal(normal.difficulty, 'normal');
    assert.equal(easy.difficultyName, '쉬움');
    assert.equal(hard.difficultyName, '어려움');
    for (const key of ['hp', 'damage']) {
        assert.ok(easy.enemies[0][key] < normal.enemies[0][key]);
        assert.ok(normal.enemies[0][key] < hard.enemies[0][key]);
    }
    assert.throws(() => run('검사', null, 'unknown'), { name: 'RangeError' });
});

test('the nest stays closed after sprinting past uncleared fixed sites', () => {
    const game = run('거너', null, 'easy');
    assert.ok(game.world.width > 480 * 4, 'the forest is wider than the viewport');
    assert.equal(game.destination.index, 0);
    assert.equal(new Set(game.world.sites.map(site => site.zone)).size, 4);
    advance(game, 40, { x: 1, dodge: true });
    assert.ok(game.player.x > game.world.nest.x);
    assert.ok(game.player.x < game.world.width);
    assert.equal(game.siteIndex, 0);
    assert.equal(game.boss, null);
    assert.equal(game.zone, 1);
    assert.equal(game.kills, 0);
});

test('a new site spawns inhabitants from its own clearing at a fixed world position', () => {
    const [near, far] = [0, 60].map(offset => {
        const game = run('거너');
        game.siteIndex = 1;
        game.packIndex = 0;
        game.enemies = [];
        game.player.x = game.destination.x - offset;
        game.player.y = game.destination.y;
        game.update(1 / 120);
        return game.enemies.map(enemy => [enemy.x, enemy.y]);
    });
    assert.ok(near.length > 0);
    assert.deepEqual(near, far, 'habitat positions do not depend on the player');
});

test('trace markers advance once per visit while nearby enemies are still alive', () => {
    const game = run('거너', null, 'easy');
    game.siteIndex = 2;
    game.packIndex = 0;
    game.enemies = [];
    const initial = game.destination;
    assert.equal(initial.kind, 'trace');
    assert.match(game.objective, /0\s*\//);
    assert.equal(game.xp, 0);
    for (let checkpoint = 0; game.siteIndex === 2 && checkpoint < 5; checkpoint++) {
        const { x, y, radius } = game.destination;
        Object.assign(game.player, { x, y: y + radius + 2 });
        game.update(1 / 120);
        assert.equal(game.destination.y, y);
        const xp = game.xp;
        advance(game, 0.05, { y: -1 });
        assert.ok(game.xp > xp);
        assert.ok(game.enemies.length > 0);
        const collected = game.xp;
        advance(game, 0.25);
        assert.equal(game.xp, collected);
    }
    assert.equal(game.siteIndex, 3);
    assert.equal(game.kills, 0);
    assert.equal(game.destination.kind, 'clear');
});

test('the hunt marker follows the designated elite and only its defeat clears the site', () => {
    const game = run('거너');
    game.siteIndex = 1;
    game.packIndex = 0;
    game.enemies = [];
    const { x, y } = game.destination;
    Object.assign(game.player, { x, y });
    game.update(1 / 120);
    assert.equal(game.destination.kind, 'hunt');
    assert.equal(game.destination.status, 'fighting');
    const quarry = game.enemies.find(enemy => enemy.elite);
    assert.ok(quarry);
    const spawn = [quarry.x, quarry.y];
    const guard = game.enemies.find(enemy => enemy !== quarry);
    assert.ok(guard);
    guard.hp = 0;
    advance(game, 1, { x: 1, y: 1 });
    assert.equal(game.siteIndex, 1);
    assert.notDeepEqual([quarry.x, quarry.y], spawn);
    assert.deepEqual([game.destination.x, game.destination.y], [quarry.x, quarry.y]);
    quarry.hp = 0;
    game.update(1 / 120);
    assert.equal(game.siteIndex, 2);
    assert.ok(game.enemies.length > 0, 'surviving guards do not block the next objective');
    assert.ok(game.xp > game.kills, 'the hunt awards additional growth');
});

test('clearing a pack reveals the next den before it releases enemies', () => {
    const game = run('거너');
    game.enemies.forEach(enemy => { enemy.hp = 0; });
    advance(game, 7);
    assert.equal(game.enemies.length, 0);
    assert.equal(game.destination.status, 'tracking');
    assert.ok(game.waitingForDen);
    const { x, y } = game.destination;
    Object.assign(game.player, { x, y });
    game.update(1 / 120);
    assert.ok(game.enemies.length > 0);
    assert.equal(game.destination.status, 'fighting');
});

test('clearing regions grants recovery and protection separately from augment slots', () => {
    const game = run('거너');
    game.packIndex = 4;
    game.siteIndex = 3;
    game.player.hp = 70;
    game.enemies = [];
    game.update(1 / 120);
    assert.deepEqual(Array.from(game.regionRewards), ['포자 약초 · 처치 회복 +1']);
    game.enemies = [run().enemies[0]];
    game.enemies[0].hp = 0;
    const hp = game.player.hp;
    game.update(1 / 120);
    assert.equal(game.player.hp, hp + 4);
    game.update(1 / 120);
    assert.equal(game.player.hp, hp + 4, 'recovery is granted once per enemy');

    game.packIndex = 4;
    game.siteIndex = 11;
    game.update(1 / 120);
    assert.equal(game.regionRewards[1], '뿌리 갑각 · 받는 피해 6% 감소');
    const protectedHP = game.player.hp;
    game.hurtPlayer(25, { x: game.player.x - 10, y: game.player.y });
    assert.equal(game.player.hp, protectedHP - 23.5);
    assert.equal(game.augments.size, 0);
});

test('the boss emerges at the open nest only after the player approaches it', () => {
    const game = run();
    game.siteIndex = game.world.sites.length;
    game.enemies = [];
    assert.equal(game.destination.status, 'open');
    advance(game, 10);
    assert.equal(game.boss, null);
    const { x, y } = game.world.nest;
    game.player.x = x - 91;
    game.player.y = y;
    game.update(1 / 120);
    assert.equal(game.destination.status, 'boss');
    assert.deepEqual([game.boss.x, game.boss.y], [x, y]);
});

test('movement and continuous fire produce the same state at 30, 60, and 120 fps', () => {
    const games = [30, 60, 120].map(rate => {
        const game = run('거너', '드루이드');
        advance(game, 2, { x: 1, y: -1, attack: true, aid: true }, rate);
        return {
            player: [game.player.x, game.player.y, game.player.hp],
            enemies: game.enemies.map(({ x, y, hp }) => [x, y, hp]),
            kills: game.kills,
            xp: game.xp
        };
    });
    assert.deepEqual(games[0], games[1]);
    assert.deepEqual(games[1], games[2]);
});

test('each job has its own working attack, special, and aid effects', () => {
    for (const [index, job] of jobs.entries()) {
        const other = jobs[(index + 1) % jobs.length];
        for (const action of ['attack', 'special', 'aid']) {
            const game = action === 'aid' ? run(other, job) : run(job, other);
            const target = game.enemies[0];
            target.x = game.player.x + 18;
            target.y = game.player.y;
            game.update(1 / 60, { [action]: true });
            assert.ok(game.cooldowns[action] > 0, `${job} ${action} started a cooldown`);
            assert.ok(game.effects.some(effect => effect.job === job && effect.channel === action),
                `${job} ${action} created a visual from its own job`);
            advance(game, 0.9);
            const guardsOrEscapes = ['검사', '성기사', '비전술사'];
            const utility = action !== 'attack' && guardsOrEscapes.includes(job);
            if (!utility) {
                assert.ok(target.hp < target.maxHP, `${job} ${action} hit a nearby enemy`);
            }
        }
    }
});

test('all 76 named skills change combat state through their normal input', () => {
    const names = new Set();
    for (const job of jobs) {
        const kit = context.MoltGame.skills?.[job];
        assert.ok(kit, `${job} has a published kit`);
        for (const slot of ['special', 'w', 'e', 'r']) {
            const { name, description, cooldown } = kit[slot];
            assert.ok(name && description && cooldown > 0, `${job} ${slot} has UI data`);
            assert.ok(!names.has(name), `${name} is unique to its job and slot`);
            names.add(name);
            const game = run(job);
            const idle = run(job);
            for (const round of [game, idle]) {
                const foe = round.enemies[0];
                foe.x = round.player.x + 18;
                foe.y = round.player.y;
                foe.hp = foe.maxHP = 1000;
                foe.recovery = 2;
                round.enemies = [foe];
                round.player.hp = 60;
            }
            const channel = effect => effect.job === job && effect.slot === slot;
            const combatState = round => [
                round.player.x, round.player.y, round.player.hp, round.player.shield,
                round.player.invulnerable, round.haste, round.enemies[0].x,
                round.enemies[0].hp, round.enemies[0].stun, round.enemies[0].mark
            ];
            game.update(1 / 60, { [slot]: true });
            idle.update(1 / 60);
            assert.equal(game.cooldownMax[slot], cooldown);
            assert.ok(game.cooldowns[slot] > cooldown - 0.02);
            assert.ok(game.effects.some(channel), `${job} ${slot} produces its own stage`);
            const earlyState = combatState(game);
            const idleEarlyState = combatState(idle);
            if (slot === 'r') {
                assert.ok(cooldown >= 24 && cooldown >= 3 * kit.special.cooldown);
                assert.ok(game.effects.some(effect =>
                    channel(effect) && effect.kind === 'cast' && effect.beat === 0
                ));
                assert.equal(game.enemies[0].hp, 1000, `${job} R has a windup before impact`);
            }
            advance(game, 0.95);
            advance(idle, 0.95);
            assert.notDeepEqual(
                [earlyState, combatState(game)], [idleEarlyState, combatState(idle)],
                `${job} ${slot} changes combat state`
            );
            if (slot === 'r') assert.ok(game.enemies[0].hp < 950, `${job} R deals heavy damage`);
            const remaining = game.cooldowns[slot];
            game.update(1 / 60, { [slot]: true });
            assert.ok(game.cooldowns[slot] < remaining, `${job} ${slot} cannot be recast early`);
        }
    }
    assert.equal(names.size, 76);
});

test('each basic attack hits at a distance beyond its previous maximum', () => {
    const previousReach = [46, 40, 75, 34, 51, 146, 165, 153, 115, 125,
        43, 115, 120, 125, 108, 51, 91, 113, 41];
    for (const [index, job] of jobs.entries()) {
        const game = run(job);
        const foe = game.enemies[0];
        foe.x = game.player.x + previousReach[index] + foe.radius + 3;
        foe.y = game.player.y;
        foe.recovery = 1;
        game.enemies = [foe];
        game.update(1 / 60, { attack: true });
        for (let frame = 0; frame < 24 && foe.hp === foe.maxHP; frame++) {
            game.update(1 / 60);
        }
        assert.ok(foe.hp < foe.maxHP, `${job} hits beyond its previous range`);
        assert.ok(game.effects.some(effect => effect.slot === 'attack' && effect.kind === 'hit'));
    }
});

test('skill cooldowns stay independent through activation, augment reductions and retry', () => {
    const game = run('거너', '드루이드');
    game.enemies = [];
    game.update(1 / 60, { attack: true, special: true, w: true, e: true, r: true, aid: true });
    for (const slot of ['attack', 'special', 'w', 'e', 'r', 'aid']) {
        assert.ok(game.cooldowns[slot] > 0, `${slot} can be activated simultaneously`);
    }
    const base = { ...game.cooldownMax };
    game.xp = game.nextXP;
    game.update(1 / 60);
    game.cards = ['전투 준비'];
    assert.ok(game.choose(0));
    for (const slot of ['special', 'w', 'e', 'r', 'aid']) {
        assert.ok(Math.abs(game.cooldownMax[slot] - base[slot] * 0.85) < 1e-9, slot);
    }
    assert.equal(game.cooldownMax.attack, base.attack);
    assert.equal(game.cooldownMax.dodge, base.dodge);
    assert.equal(run('거너', '드루이드').cooldowns.r, 0);
});

test('a solo ultimate can visibly miss and can fire again after its full cooldown', () => {
    const game = run('해머 전사');
    game.enemies = [];
    game.nextPackAt = Infinity;
    game.update(1 / 60, { r: true, aid: true });
    advance(game, 0.65);
    const stages = game.effects.filter(effect => effect.slot === 'r');
    assert.ok(stages.some(effect => effect.kind === 'zone' && effect.beat >= 0.29));
    assert.ok(stages.some(effect => effect.kind === 'shot' && effect.beat >= 0.53));
    assert.ok(!stages.some(effect => effect.kind === 'hit'));
    assert.equal(game.cooldowns.aid, 0);
    advance(game, game.cooldownMax.r);
    assert.equal(game.cooldowns.r, 0);
    game.update(1 / 60, { r: true });
    assert.ok(game.effects.some(effect => effect.kind === 'cast' && effect.slot === 'r'));
});

test('manual discharge uses the actual coil location and consumes the installation', () => {
    const game = run('엔지니어');
    game.enemies = [];
    game.update(1 / 60, { special: true });
    const installer = game.effects.find(effect => effect.kind === 'install');
    assert.ok(installer);
    game.update(1 / 60, { e: true });
    const burst = game.effects.find(effect => effect.kind === 'zone' && effect.slot === 'e');
    assert.deepEqual([burst.x, burst.y], [installer.x, installer.y]);
    assert.ok(!game.effects.some(effect => effect.kind === 'install'));
    advance(game, 0.5);
    assert.ok(!game.effects.some(effect => effect.kind === 'zone' && effect.slot === 'special'));
});

test('ranged feedback distinguishes shots that connect from misses', () => {
    for (const connected of [true, false]) {
        const game = run('거너');
        const target = game.enemies[0];
        game.enemies = connected ? [target] : [];
        target.x = game.player.x + 60;
        target.y = game.player.y;
        target.recovery = 1;
        game.update(1 / 60, { special: true });
        const shot = game.effects.find(effect => effect.kind === 'shot');
        const hit = game.effects.find(effect => effect.kind === 'hit');
        assert.equal(shot.connected, connected);
        assert.equal(shot.piercing, false);
        assert.equal(shot.toX, connected ? target.x : game.player.x + 160);
        assert.equal(shot.toY, game.player.y);
        if (connected) {
            assert.equal(hit.job, '거너');
            assert.equal(hit.channel, 'special');
            assert.equal(hit.x, shot.toX);
            assert.equal(hit.y, shot.toY);
        } else {
            assert.equal(hit, undefined);
        }
    }
});

test('support effects identify the actual shield, portal, and installation positions', () => {
    const shield = run('거너', '검사');
    shield.enemies = shield.enemies.slice(0, 1);
    const source = shield.enemies[0];
    source.x = shield.player.x + 18;
    source.y = shield.player.y;
    shield.update(1 / 60, { aid: true });
    const ward = shield.effects.find(effect => effect.kind === 'shield');
    assert.equal(ward.channel, 'aid');
    assert.equal(ward.job, '검사');
    advance(shield, 0.4);
    const block = shield.effects.find(effect => effect.kind === 'block');
    assert.equal(block.channel, 'aid');
    assert.equal(block.x, shield.player.x);
    assert.equal(block.y, shield.player.y);
    assert.ok(shield.effects.some(effect => effect.kind === 'hit' && effect.channel === 'aid'));

    const portal = run('거너', '비전술사');
    portal.enemies = [];
    const startX = portal.player.x;
    portal.update(1 / 60, { aid: true });
    const portals = portal.effects.filter(effect => effect.kind === 'portal');
    assert.deepEqual(Array.from(portals, effect => [effect.variant, effect.x, effect.channel]), [
        ['entry', startX, 'aid'], ['exit', portal.player.x, 'aid']
    ]);

    const install = run('엔지니어');
    install.enemies = [];
    install.update(1 / 60, { special: true });
    const turret = install.effects.find(effect => effect.kind === 'install');
    const pulse = install.effects.find(effect => effect.kind === 'zone');
    assert.equal(turret.channel, 'special');
    assert.equal(turret.x, install.player.x + 103);
    assert.equal(turret.x, pulse.x);
    assert.equal(turret.y, pulse.y);
});

test('artillery and spirits show their cast source before the result', () => {
    const artillery = run('포격수');
    artillery.enemies = [];
    artillery.update(1 / 60, { special: true });
    const launch = artillery.effects.find(effect => effect.kind === 'launch');
    assert.equal(launch.channel, 'special');
    assert.equal(launch.x, artillery.player.x);
    assert.equal(launch.toX, artillery.player.x + 138);
    assert.ok(!artillery.effects.some(effect => effect.kind === 'zone'));
    advance(artillery, 0.54);
    assert.ok(artillery.effects.some(effect => effect.kind === 'zone' && effect.x === launch.toX));

    const spirits = run('거너', '사령술사');
    spirits.enemies = [];
    spirits.update(1 / 60, { aid: true });
    advance(spirits, 0.23);
    const summons = spirits.effects.filter(effect => effect.kind === 'summon');
    const secondShot = spirits.effects.find(effect => effect.kind === 'shot');
    assert.equal(summons.length, 2);
    assert.equal(summons[0].x, spirits.player.x);
    assert.equal(summons[1].x, secondShot.x);
    assert.equal(summons[1].y, secondShot.y);
    assert.equal(summons[1].channel, 'aid');
});

test('solo and distinct job pairs expose the correct aid action', () => {
    const solo = run();
    solo.update(1 / 60, { aid: true });
    assert.equal(solo.cooldowns.aid, 0);
    assert.throws(() => run('검사', '검사'), { name: 'RangeError' });
    assert.throws(() => run('unknown'), { name: 'RangeError' });
});

test('swapping sword and druid changes which input roots or parries enemies', () => {
    const sword = run('검사', '드루이드');
    const druid = run('드루이드', '검사');
    for (const game of [sword, druid]) {
        game.enemies = game.enemies.filter(enemy => enemy.kind === 'beetle').slice(0, 1);
        const foe = game.enemies[0];
        foe.x = game.player.x + 82;
        foe.y = game.player.y;
    }
    const swordFoe = sword.enemies[0];
    const druidFoe = druid.enemies[0];
    sword.update(1 / 60, { attack: true });
    druid.update(1 / 60, { attack: true });
    assert.equal(swordFoe.hp, swordFoe.maxHP, 'the sword needs to close the gap');
    assert.ok(druidFoe.hp < druidFoe.maxHP, 'druid attacks reach the gap');
    sword.update(1 / 60, { aid: true });
    assert.ok(swordFoe.stun > 0 && swordFoe.hp < swordFoe.maxHP, 'druid aid binds the target');
    druidFoe.x = druid.player.x + 18;
    druid.update(1 / 60, { aid: true });
    advance(druid, 0.61);
    assert.equal(druid.player.hp, druid.player.maxHP, 'sword aid parries the bite');
    assert.ok(druidFoe.hp <= 0, 'the counterattack finishes the attacker');
});

test('each dead enemy awards XP once and the first three cards leave combat running', () => {
    const game = run('포격수');
    const player = game.player;
    game.enemies.filter(enemy => enemy.kind !== 'nymph').slice(0, 3).forEach(enemy => {
        enemy.x = player.x + 20;
        enemy.y = player.y;
        enemy.hp = 1;
    });
    game.update(1 / 60, { special: true });
    advance(game, 1);
    assert.equal(game.phase, 'playing');
    assert.equal(game.level, 2);
    assert.equal(game.pendingAugments, 1);
    assert.equal(game.cards.length, 3);
    assert.equal(new Set(game.cards).size, 3);
    assert.ok(!game.cards.includes('유리날개'), 'an unclaimed ability cannot be learned');
    assert.equal(game.kills, 3);
    assert.equal(game.xp, 3);
    const { time } = game;
    const { x } = player;
    const baseCooldown = game.cooldownMax.attack;
    advance(game, 0.2, { x: -1, dodge: true });
    assert.ok(game.time > time);
    assert.ok(player.x < x);
    assert.ok(game.cooldowns.dodge > 0);
    assert.equal(game.choose(-1), false);
    assert.equal(game.choose(1.5), false);
    assert.equal(game.choose('0'), false);
    assert.equal(game.choose(3), false);
    assert.equal(game.pendingAugments, 1);
    assert.equal(game.choose(0), true);
    assert.equal(game.phase, 'playing');
    assert.equal(game.level, 2);
    assert.equal(game.pendingAugments, 0);
    assert.equal(game.choose(1), false);
    assert.equal(game.cooldownMax.attack, baseCooldown * 0.8);
    advance(game, 0.3);
    game.update(1 / 60, { attack: true });
    assert.ok(game.cooldowns.attack > 0 && game.cooldowns.attack <= baseCooldown * 0.8,
        'the augmented cooldown applies immediately');
    assert.equal(game.xp, 3);
});

test('an ultimate winds up and resolves through an earned choice', () => {
    const game = run('해머 전사');
    const target = game.enemies[0];
    Object.assign(target, { x: game.player.x + 42, y: game.player.y, recovery: 2 });
    game.enemies = [target];
    game.xp = 3;

    game.update(1 / 60, { r: true });
    assert.equal(game.pendingAugments, 1);
    assert.equal(target.hp, target.maxHP);
    advance(game, 0.65);

    assert.ok(target.hp < target.maxHP);
    assert.ok(game.effects.some(effect => effect.kind === 'shot' && effect.slot === 'r'),
        'the queued follow-up resolves before a card is chosen');
    assert.ok(game.cooldowns.r > 0 && game.cooldowns.r < game.cooldownMax.r);
    assert.equal(game.pendingAugments, 1);
});

test('clearing a site advances the route on the same tick that awards an augment', () => {
    const game = run();
    game.packIndex = 4;
    game.xp = 2;
    game.enemies = [game.enemies[0]];
    game.enemies[0].hp = 0;
    game.update(1 / 120);
    assert.equal(game.pendingAugments, 1);
    assert.equal(game.siteIndex, 1);
});

test('banking through the level cap preserves the offer until a choice refreshes it', () => {
    const game = run();
    game.xp = 3;
    game.update(1 / 120);
    const { cards, cardDescriptions } = game;
    const offeredNames = [...cards];
    const offeredDescriptions = [...cardDescriptions];
    assert.equal(cards.length, 3);
    assert.equal(game.pendingAugments, 1);
    assert.equal(game.nextXP, 9);

    game.enemies.find(enemy => enemy.kind === 'nymph').hp = 0;
    game.xp = 200;
    advance(game, 0.1);
    assert.equal(game.level, 13);
    assert.equal(game.pendingAugments, 12);
    assert.equal(game.nextXP, 0);
    assert.equal(game.cards, cards);
    assert.equal(game.cardDescriptions, cardDescriptions);
    assert.deepEqual([...game.cards], offeredNames);
    assert.deepEqual([...game.cardDescriptions], offeredDescriptions);
    assert.equal(game.augments.size, 0);

    const recovery = cards.indexOf('응급 회복');
    assert.ok(game.choose(recovery));
    assert.equal(game.pendingAugments, 11);
    assert.equal(game.level, 13);
    assert.equal(game.player.maxHP, 115);
    assert.notEqual(game.cards, cards);
    assert.notEqual(game.cardDescriptions, cardDescriptions);
    assert.ok(game.cards.includes('유리날개'), 'the next offer includes the newly hunted nymph');
    const nextRecovery = game.cards.indexOf('응급 회복');
    assert.ok(nextRecovery >= 0);
    assert.match(game.cardDescriptions[nextRecovery], /115 → 127/);

    for (let remaining = 11; remaining > 0; remaining--) {
        assert.ok(game.choose(game.cards.indexOf('응급 회복')));
        assert.equal(game.pendingAugments, remaining - 1);
    }
    assert.equal(game.augments.get('응급 회복'), 12);
    assert.equal(game.choose(0), false);
    assert.equal(game.cards.length, 0);
    assert.equal(game.cardDescriptions.length, 0);
    game.xp++;
    game.update(0.1);
    assert.equal(game.pendingAugments, 0);
});

test('victory and defeat reject unspent choices and each new expedition starts empty', () => {
    for (const outcome of ['won', 'lost']) {
        const game = run();
        game.xp = 3;
        game.update(1 / 120);
        assert.equal(game.pendingAugments, 1);

        if (outcome === 'won') {
            game.siteIndex = game.world.sites.length;
            game.enemies = [];
            ({ x: game.player.x, y: game.player.y } = game.world.nest);
            game.update(1 / 120);
            game.boss.hp = 0;
        } else {
            game.player.hp = 0;
        }
        game.update(1 / 120);
        assert.equal(game.phase, outcome);
        assert.equal(game.choose(0), false);
        assert.equal(game.augments.size, 0);

        const retry = run();
        assert.equal(retry.level, 1);
        assert.equal(retry.pendingAugments, 0);
        assert.equal(retry.cards.length, 0);
        assert.equal(retry.cardDescriptions.length, 0);
        assert.equal(retry.choose(0), false);
    }
});

test('a nymph defeated before its first slash still grants a repeat of the main attack', () => {
    const game = run('거너');
    const nymph = game.enemies.find(enemy => enemy.kind === 'nymph');
    assert.ok(nymph, 'a glasswing nymph can be encountered before leveling up');
    nymph.x = game.player.x + 20;
    nymph.y = game.player.y;
    const others = game.enemies.filter(enemy => enemy !== nymph);
    others.forEach(enemy => { enemy.recovery = 8; });
    nymph.hp = 1;
    advance(game, 0.3, { attack: true });
    for (const enemy of others.slice(0, 2)) {
        enemy.x = game.player.x + 20;
        enemy.y = game.player.y;
        enemy.hp = 1;
        advance(game, 0.35, { attack: true });
    }
    assert.equal(game.pendingAugments, 1);
    const card = game.cards.indexOf('유리날개');
    assert.ok(card >= 0, 'defeating the species supplies the card');
    assert.ok(game.choose(card));
    advance(game, 0.3);
    game.xp = game.nextXP;
    game.update(1 / 60);
    assert.ok(game.choose(game.cards.findIndex(name => name !== '유리날개')));

    const enemy = others[2];
    enemy.x = game.player.x + 20;
    enemy.y = game.player.y;
    game.update(1 / 60, { attack: true });
    const healthAfterShot = enemy.hp;
    assert.ok(healthAfterShot < enemy.maxHP);
    advance(game, 0.4);
    assert.ok(enemy.hp < healthAfterShot, 'one trigger causes a delayed second hit');
    const healthAfterEcho = enemy.hp;
    advance(game, 0.5);
    assert.equal(enemy.hp, healthAfterEcho, 'the echo does not create recursively more echoes');
});

test('every augment can be strengthened past rank four up to the expedition level cap', () => {
    const augments = [
        '사냥 감각', '가벼운 발', '응급 회복', '곧은 칼날', '전투 준비', '유리날개',
        '새벽 걸음', '갑각 외투', '상처 봉합', '긴 손잡이', '균열 추적', '별빛 잔재'
    ];
    for (const wanted of augments) {
        const game = run('거너', '드루이드');
        game.glasswingHunted = true;
        const seen = new Set();
        const healthGains = [];
        for (let level = 1; level < 13; level++) {
            game.xp = game.nextXP;
            game.update(1 / 60);
            assert.equal(game.pendingAugments, 1);
            assert.equal(game.cards.length, 3);
            assert.equal(new Set(game.cards).size, 3);
            game.cards.forEach((name, index) => {
                assert.ok(game.cardDescriptions[index]);
                seen.add(name);
            });
            const wantedIndex = game.cards.indexOf(wanted);
            const pick = wantedIndex >= 0 ? wantedIndex : 0;
            const chosen = game.cards[pick];
            const previousRank = game.augments.get(chosen) ?? 0;
            const { maxHP } = game.player;
            assert.ok(game.choose(pick));
            assert.equal(game.augments.get(chosen), previousRank + 1);
            if (chosen === '응급 회복') healthGains.push(game.player.maxHP - maxHP);
            assert.equal(game.choose(pick), false);
        }
        assert.ok(game.augments.get(wanted) >= 5, `${wanted} can be strengthened beyond rank 4`);
        assert.equal(game.nextXP, 0);
        assert.equal(game.level, game.maxLevel);
        assert.equal(seen.size, augments.length);
        game.xp += 50;
        game.update(1 / 60);
        assert.equal(game.phase, 'playing');
        assert.equal(game.cards.length, 0);

        if (wanted === '사냥 감각') assert.ok(game.cooldownMax.attack < 0.21 * 0.65);
        if (wanted === '가벼운 발') assert.ok(game.cooldownMax.dodge < 1.05 * 0.58);
        if (wanted === '응급 회복') {
            assert.equal(healthGains.length, game.augments.get(wanted));
            assert.ok(healthGains.every(gain => gain > 0));
            assert.ok(game.player.maxHP >= 150);
        }
        if (wanted === '곧은 칼날') assert.ok(game.power > 1.26);
        if (wanted === '전투 준비') assert.ok(game.cooldownMax.special < 3.6 * 0.74);
        if (wanted === '유리날개') {
            const target = game.enemies[0];
            game.enemies = [target];
            target.x = game.player.x + 30;
            target.y = game.player.y;
            target.recovery = 1;
            target.hp = 100;
            game.update(1 / 60, { attack: true });
            const healthAfterShot = target.hp;
            advance(game, 0.4);
            assert.ok(Math.abs(healthAfterShot - target.hp - 9 * game.power * 0.93) < 1e-6);
        }
    }
});

test('owning four distinct augments restricts further choices to an even rotation', () => {
    const game = run('거너', '드루이드');
    const offered = new Map();
    game.xp = 146;
    game.update(1 / 60);
    assert.ok(!game.effects.some(effect => effect.kind === 'augment'));
    for (let level = 1; level < 13; level++) {
        assert.equal(game.cards.length, 3);
        assert.equal(new Set(game.cards).size, 3);
        if (level <= 4) {
            assert.ok(game.choose(game.cards.findIndex(name => !game.augments.has(name))));
        } else {
            assert.equal(game.augments.size, game.maxAugmentTypes);
            assert.equal(game.maxAugmentTypes, 4);
            for (const name of game.cards) {
                assert.ok(game.augments.has(name));
                offered.set(name, (offered.get(name) ?? 0) + 1);
            }
            const original = game.cards[0];
            assert.ok(!game.augments.has('유리날개'), 'the defeated species is required');
            game.glasswingHunted = true;
            game.cards[0] = '유리날개';
            assert.equal(game.choose(0), false, 'a stale choice cannot add a fifth augment');
            assert.equal(game.pendingAugments, 13 - level);
            game.cards[0] = original;
            assert.ok(game.choose(0));
        }
    }
    assert.equal(offered.size, 4);
    assert.ok([...offered.values()].every(count => count === 6));
    assert.equal([...game.augments.values()].reduce((total, rank) => total + rank, 0), 12);
    const feedback = Array.from(game.effects.filter(effect => effect.kind === 'augment'));
    assert.deepEqual(feedback.map(effect => effect.appliedRanks),
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('augment feedback reports the committed rank and recovery at the player', () => {
    const game = run();
    game.xp = game.nextXP;
    game.update(1 / 60);
    game.player.hp = 35;
    assert.ok(game.choose(game.cards.indexOf('응급 회복')));
    assert.equal(game.player.hp, 90);
    const heal = game.effects.find(effect => effect.kind === 'heal');
    const augment = game.effects.find(effect => effect.kind === 'augment');
    assert.equal(heal.x, game.player.x);
    assert.equal(heal.y, game.player.y);
    assert.equal(augment.x, game.player.x);
    assert.equal(augment.y, game.player.y);
    assert.equal(augment.name, '응급 회복');
    assert.equal(augment.rank, 1);
    assert.equal(game.choose(0), false);
    assert.equal(game.effects.filter(effect => effect.kind === 'augment').length, 1);
});

test('each new augment strengthens its own combat effect on repeat selection', () => {
    const cases = {
        '새벽 걸음': game => {
            const start = game.player.x;
            advance(game, 0.5, { x: 1 });
            return game.player.x - start;
        },
        '갑각 외투': game => {
            game.hurtPlayer(30, { x: game.player.x - 20, y: game.player.y });
            return game.player.hp;
        },
        '상처 봉합': game => {
            game.player.hp = 40;
            game.enemies[0].hp = 0;
            game.update(1 / 120);
            return game.player.hp;
        },
        '긴 손잡이': game => {
            game.enemies = [];
            game.update(1 / 120, { attack: true });
            const shot = game.effects.find(effect => effect.kind === 'shot');
            return Math.hypot(shot.toX - shot.x, shot.toY - shot.y);
        },
        '균열 추적': game => {
            const target = game.enemies[0];
            target.carapace = true;
            target.facing = Math.PI;
            game.update(1 / 120, { attack: true });
            return target.maxHP - target.hp;
        },
        '별빛 잔재': game => {
            const target = game.enemies[0];
            game.update(1 / 120, { r: true });
            advance(game, 0.95);
            return target.maxHP - target.hp;
        }
    };
    for (const [name, effect] of Object.entries(cases)) {
        const values = [0, 1, 2].map(rank => {
            const game = run('거너');
            const target = game.enemies[0];
            Object.assign(target, { x: 280, y: 270, hp: 1000, maxHP: 1000, recovery: 2 });
            game.enemies = [target];
            for (let selection = 0; selection < rank; selection++) {
                game.xp = game.nextXP;
                game.update(1 / 120);
                game.cards = [name];
                assert.ok(game.choose(0));
            }
            return effect(game);
        });
        assert.ok(values[0] < values[1] && values[1] < values[2], name);
    }
});

const movements = [
    [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [0, 0]
];

function dodgeThreat(point, attack) {
    const x = point.x - attack.x;
    const y = point.y - attack.y;
    const along = x * Math.cos(attack.angle) + y * Math.sin(attack.angle);
    const across = x * Math.sin(attack.angle) - y * Math.cos(attack.angle);
    if (attack.kind === 'charge') {
        return along >= -8 && along <= attack.range + 8 && Math.abs(across) < attack.width + 9;
    }
    return Math.hypot(x, y) < attack.range + 9 && along >= 0 &&
        Math.abs(Math.atan2(across, along)) < attack.width / 2 + 0.1;
}

function approach(game, range) {
    const { player, enemies, cooldowns } = game;
    const gap = (point, target) => Math.hypot(point.x - target.x, point.y - target.y);
    const target = enemies.reduce((nearest, foe) => (
        !nearest || gap(player, foe) < gap(player, nearest) ? foe : nearest
    ), null);
    if (!target) {
        const destination = game.destination;
        if (destination.status === 'fighting' || gap(player, destination) < 20) return {};
        return { x: Math.sign(destination.x - player.x), y: Math.sign(destination.y - player.y) };
    }
    const strikes = enemies.flatMap(foe => foe.attack ? [foe.attack] : []);
    const threatened = time => strikes.some(attack =>
        attack.remaining < time && dodgeThreat(player, attack)
    );
    const dodge = threatened(0.34) && player.shield <= 0 && cooldowns.dodge < 0.02;
    const length = dodge ? 60 : 24;
    const attackRange = game.boss && !game.boss.attack && !game.boss.exposed
        ? Math.min(range, 43)
        : range;
    let movement = [0, 0];
    let bestScore = Infinity;
    for (const [x, y] of movements) {
        const scale = length / (Math.hypot(x, y) || 1);
        const point = {
            x: Math.max(24, Math.min(game.world.width - 24, player.x + x * scale)),
            y: Math.max(32, Math.min(game.world.height - 20, player.y + y * scale))
        };
        let score = Math.abs(gap(point, target) - attackRange) * 0.8 + (x || y ? 2 : 0);
        if (!game.boss) score += Math.max(0, gap(point, game.destination) - 125) * 0.25;
        for (const strike of strikes) {
            if (strike.remaining < (dodge ? 0.25 : 0.4) && dodgeThreat(point, strike)) {
                score += (dodge ? 90 : 75) * (strike.kind === 'bite' ? 0.45 : 1);
            }
        }
        if (score < bestScore) {
            bestScore = score;
            movement = [x, y];
        }
    }
    const guards = ['검사', '성기사'];
    const guard = dodge || threatened(0.28);
    return {
        x: movement[0], y: movement[1], attack: true, dodge,
        special: !guards.includes(game.lead) || guard,
        aid: !guards.includes(game.aid) || guard
    };
}

function chooseBuildAugment(game, focus) {
    if (focus && game.cards.includes('유리날개')) {
        return game.choose(game.cards.indexOf('유리날개'));
    }
    const healing = game.cards.indexOf('응급 회복');
    if (game.player.hp < game.player.maxHP * 0.7 && healing >= 0) return game.choose(healing);
    const priorities = [
        '유리날개', '가벼운 발', '응급 회복', '균열 추적', '곧은 칼날', '사냥 감각',
        '전투 준비', '갑각 외투', '상처 봉합', '새벽 걸음', '긴 손잡이', '별빛 잔재'
    ];
    const candidates = priorities.map(name => game.cards.indexOf(name))
        .filter(index => index >= 0);
    const newAugment = candidates.find(index => !game.augments.has(game.cards[index]));
    return game.choose(newAugment ?? candidates[0]);
}

for (const [difficulty, lead, aid, range, focus] of [
    ['easy', '거너', '드루이드', 108, false],
    ['normal', '검사', '드루이드', 40, true],
    ['hard', '궁수', null, 104, false]
]) {
    test(`${difficulty} · ${lead} can finish a four-to-five-minute route with ordinary inputs`, t => {
        const game = run(lead, aid, difficulty);
        const zoneTimes = new Map();
        const objectivesByZone = new Map();
        const phases = new Set();
        const attacks = new Set();
        let changes = 0;
        let quietSeconds = 0;
        let encounteredElite = false;
        let maxLevelAt;
        let bossArrival;
        let bossArrivalHP;
        let firstSlash;
        let followUp;
        let echo;
        const castCounts = { w: 0, e: 0, r: 0 };
        for (let frame = 0; frame < 330 * 30; frame++) {
            if (game.phase !== 'playing') break;
            if (game.pendingAugments) {
                assert.ok(chooseBuildAugment(game, focus));
                changes++;
                if (game.level === game.maxLevel) maxLevelAt = game.time;
            }
            if (!zoneTimes.has(game.zone)) zoneTimes.set(game.zone, Math.round(game.time));
            if (!objectivesByZone.has(game.zone)) objectivesByZone.set(game.zone, new Set());
            assert.ok(game.zoneProgress >= 0 && game.zoneProgress <= 1);
            if (game.enemies.some(foe => foe.elite)) encounteredElite = true;
            const destination = game.destination;
            if (destination.kind) objectivesByZone.get(game.zone).add(destination.kind);
            const distanceToDestination = Math.hypot(
                game.player.x - destination.x, game.player.y - destination.y
            );
            if (game.waitingForDen && distanceToDestination < 22) {
                quietSeconds += 1 / 30;
            }
            if (game.boss) {
                if (bossArrival === undefined) {
                    bossArrival = game.time;
                    bossArrivalHP = game.player.hp;
                    assert.equal(game.enemies.length, 1, 'the boss opens after the last clear');
                }
                phases.add(game.boss.phase);
                const attack = game.boss.attack;
                if (attack) attacks.add(attack.kind);
                if (attack?.kind === 'slash' && attack.sequence === 1) firstSlash ??= attack;
                if (attack?.kind === 'slash' && attack.sequence === 2) followUp ??= attack;
                if (attack?.kind === 'echo') echo ??= attack;
            }
            const input = approach(game, range);
            const previous = { ...game.cooldowns };
            if (input.attack) {
                const nearest = game.enemies.reduce((gap, foe) => Math.min(
                    gap, Math.hypot(foe.x - game.player.x, foe.y - game.player.y)
                ), Infinity);
                input.w = nearest < (lead === '궁수' ? 145 : 63);
                input.e = nearest < 160;
                input.r = nearest < 150 && (game.enemies.length >= 2 || game.boss?.exposed > 0);
            }
            game.update(1 / 30, input);
            for (const slot of Object.keys(castCounts)) {
                if (game.cooldowns[slot] > previous[slot]) castCounts[slot]++;
            }
        }
        t.diagnostic(
            `${game.time.toFixed(2)}s, ${game.kills} kills, ${changes} upgrades, ` +
            `boss at ${bossArrival?.toFixed(2)}s with ${Math.ceil(bossArrivalHP)} HP, ` +
            `final HP ${Math.ceil(game.player.hp)}, ` +
            `regrouping ${quietSeconds.toFixed(1)}s`
        );
        assert.equal(game.phase, 'won', `the run ended at ${game.time.toFixed(1)} seconds`);
        assert.deepEqual([...zoneTimes.keys()], [1, 2, 3, 4]);
        for (const objectives of objectivesByZone.values()) {
            assert.deepEqual([...objectives].sort(), ['clear', 'hunt', 'trace']);
        }
        assert.ok(game.time >= 240 && game.time <= 300, 'play lasts four to five minutes');
        assert.ok(quietSeconds < game.time * 0.4, 'paths between enemy groups keep moving');
        assert.ok(encounteredElite && changes === 12, 'elite threats and all 12 choices occur');
        assert.ok(maxLevelAt > 0 && maxLevelAt < bossArrival, 'growth caps before the boss');
        assert.ok(game.augments.size > 0 && game.augments.size <= 4);
        if (focus) assert.ok(game.augments.get('유리날개') >= 10);
        assert.deepEqual([...phases], [1, 2, 3]);
        assert.ok(attacks.has('charge') && attacks.has('slash') && attacks.has('echo'));
        assert.ok(game.time - bossArrival >= 14, 'the boss has time to use its patterns');
        assert.ok(firstSlash && followUp && echo);
        assert.equal(firstSlash.x, echo.x);
        assert.equal(firstSlash.y, echo.y);
        assert.equal(firstSlash.angle, echo.angle, 'the echo repeats the original aim');
        assert.ok(game.player.hp > 0);
        assert.ok(Object.values(castCounts).every(count => count > 0));
        t.diagnostic(`W/E/R casts: ${Object.values(castCounts).join('/')}`);
    });
}

test('idling loses the expedition and a new run resets all combat progress', t => {
    const game = run();
    advance(game, 30);
    assert.equal(game.phase, 'lost');
    assert.equal(game.player.hp, 0);
    t.diagnostic(`Idle defeat at ${game.time.toFixed(2)}s`);
    const retry = run('검사', '드루이드');
    assert.equal(retry.phase, 'playing');
    assert.equal(retry.player.hp, retry.player.maxHP);
    assert.equal(retry.xp, 0);
    assert.equal(retry.kills, 0);
    assert.equal(retry.cooldowns.dodge, 0);
    assert.equal(retry.zone, 1);
    assert.equal(retry.level, 1);
    assert.equal(retry.zoneProgress, 0);
    assert.equal(retry.boss, null);
    assert.equal(retry.siteIndex, 0);
    assert.equal(retry.traceIndex, 0);
    assert.equal(retry.quarry, null);
    assert.equal(retry.destination.kind, 'clear');
    assert.equal(retry.augments.size, 0);
    assert.equal(retry.regionRewards.length, 0);
    assert.equal(retry.cards.length, 0);
});

test('stationary fire cannot finish the expedition even with both skills and recovery', () => {
    for (const skills of [false, true]) {
        const game = run('거너', '드루이드');
        for (let frame = 0; frame < 300 * 30; frame++) {
            if (game.phase !== 'playing') break;
            if (game.pendingAugments) {
                const healing = game.cards.indexOf('응급 회복');
                assert.ok(game.choose(Math.max(healing, 0)));
            }
            game.update(1 / 30, { attack: true, special: skills, aid: skills });
        }
        assert.notEqual(game.phase, 'won');
        assert.equal(game.boss, null);
        assert.ok(game.siteIndex <= 1);
    }
});

// MARK: - Seeded expeditions, brood enemies, boss molt, hit stop and resonances

function seeded(seed, lead = '검사', aid = null, difficulty) {
    assert.equal(typeof context.MoltGame, 'function', 'The local game exposes its constructor');
    return new context.MoltGame(lead, aid, difficulty, seed);
}

function packRun(game) {
    return Array.from({ length: 12 }, (_, index) => {
        game.packIndex = index & 1;
        return game.packPattern({ index: index >> 1 }, { packs: [0, 0, 0] });
    }).join('');
}

function bossRun(game, phase, count = 8) {
    const boss = { phase, pattern: 0 };
    return Array.from({ length: count }, (_, pattern) => {
        boss.pattern = pattern;
        return game.bossMove(boss);
    });
}

function offers(game) {
    return Array.from({ length: 3 }, () => {
        game.offerAugments();
        return [...game.cards];
    });
}

test('the same seed reproduces offers, packs and boss order', () => {
    const [first, second] = [seeded(2026), seeded(2026)];
    assert.deepEqual(offers(first), offers(second));
    const packs = packRun(first);
    assert.equal(packs, packRun(second));
    assert.equal(packs, '212012102012');
    assert.deepEqual(bossRun(first, 3), bossRun(second, 3));
    assert.equal(first.seed, 2026);
});

test('different seeds change the expedition', () => {
    const [first, second] = [seeded(2026), seeded(2027)];
    assert.equal(packRun(first), '212012102012');
    assert.equal(packRun(second), '020121202012');
    assert.notDeepEqual(offers(seeded(2026))[0], offers(seeded(2027))[0]);
});

test('an expedition without a seed keeps the reference order', () => {
    const game = run();
    assert.equal(game.seed, null);
    assert.equal(packRun(game), '011220011220');
    game.offerAugments();
    assert.deepEqual([...game.cards], ['사냥 감각', '가벼운 발', '응급 회복']);
    assert.deepEqual(bossRun(game, 3), [
        'charge', 'volley', 'combo', 'charge', 'charge', 'volley', 'combo', 'charge'
    ]);
});

test('a non-integer seed is rejected', () => {
    for (const seed of [1.5, 'x', NaN]) {
        assert.throws(() => seeded(seed),
            { name: 'RangeError', message: /integer expedition seed/ });
    }
    assert.equal(seeded(-1).seed, 4294967295);
});

test('card choices do not disturb pack and boss streams', () => {
    const [quiet, busy] = [seeded(2026), seeded(2026)];
    for (let draw = 0; draw < 5; draw++) busy.cardRandom();
    assert.equal(packRun(quiet), packRun(busy));
    assert.deepEqual(bossRun(quiet, 3), bossRun(busy, 3));
});

test('seeded packs never repeat the previous pattern', () => {
    for (const seed of [1, 7, 42, 2026]) {
        const game = seeded(seed);
        let previous = -1;
        for (let draw = 0; draw < 40; draw++) {
            const pattern = game.packPattern({ index: draw }, { packs: [0, 0, 0] });
            assert.notEqual(pattern, previous, `seed ${seed} draw ${draw}`);
            previous = pattern;
        }
    }
});

test('seeded expeditions 2026 and 42 finish in four to five minutes', t => {
    for (const seed of [2026, 42]) {
        for (const [difficulty, lead, aid, range, focus] of [
            ['easy', '거너', '드루이드', 108, false],
            ['normal', '검사', '드루이드', 40, true],
            ['hard', '궁수', null, 104, false]
        ]) {
            const game = seeded(seed, lead, aid, difficulty);
            for (let frame = 0; frame < 330 * 30 && game.phase === 'playing'; frame++) {
                if (game.pendingAugments) assert.ok(chooseBuildAugment(game, focus));
                const input = approach(game, range);
                if (input.attack) {
                    const nearest = game.enemies.reduce((gap, foe) => Math.min(
                        gap, Math.hypot(foe.x - game.player.x, foe.y - game.player.y)
                    ), Infinity);
                    input.w = nearest < (lead === '궁수' ? 145 : 63);
                    input.e = nearest < 160;
                    input.r = nearest < 150 &&
                        (game.enemies.length >= 2 || game.boss?.exposed > 0);
                }
                game.update(1 / 30, input);
            }
            t.diagnostic(`${seed} ${difficulty}: ${game.time.toFixed(2)}s`);
            assert.equal(game.phase, 'won', `${seed} ${difficulty} ended at ${game.time}`);
            assert.ok(game.time >= 240 && game.time <= 300, `${seed} ${difficulty} ${game.time}`);
        }
    }
});

function arena(lead = '검사', aid = null, difficulty, seed = null) {
    const game = seeded(seed, lead, aid, difficulty);
    game.enemies = [];
    game.nextPackAt = Infinity;
    return game;
}

function place(game, kind, x, y, extra = { recovery: 0 }) {
    const foe = game.makeEnemy(kind, x, y);
    Object.assign(foe, extra);
    game.enemies.push(foe);
    return foe;
}

function tick(game, input = {}, count = 1) {
    for (let index = 0; index < count; index++) game.update(1 / 120, input);
}

function until(game, condition, input = {}, limit = 1200) {
    let count = 0;
    while (!condition() && count++ < limit) tick(game, input);
    assert.ok(count <= limit, 'the condition was reached');
    return count;
}

test('a spitter locks its aim before firing and leaves an opening', () => {
    const game = arena();
    const { player } = game;
    const spitter = place(game, 'spitter', player.x + 120, player.y);
    tick(game);
    assert.equal(spitter.attack.kind, 'spit');
    const attack = spitter.attack;
    const home = player.y;
    player.y = home + 20;
    tick(game);
    const tracked = Math.atan2(player.y - spitter.y, player.x - spitter.x);
    assert.ok(attack.remaining > 0.3);
    assert.ok(Math.abs(attack.angle - tracked) < 1e-9, 'the aim follows while remaining > 0.3');
    until(game, () => attack.remaining <= 0.3);
    const locked = attack.angle;
    player.y = home;
    tick(game);
    assert.equal(attack.angle, locked, 'the aim stays put at 0.3 seconds or less');
    until(game, () => spitter.attack === null);
    assert.equal(player.hp, 100, 'a 20 px sidestep avoids the shot');
    assert.equal(spitter.recovery, 1.6);
    assert.equal(spitter.exposed, 1.6);

    const standing = arena();
    const target = place(standing, 'spitter', standing.player.x + 120, standing.player.y);
    until(standing, () => target.attack?.kind === 'spit');
    until(standing, () => target.attack === null);
    assert.equal(standing.player.hp, 100 - target.damage, 'a player who stays is hit');
});

test('a spitter retreats inside 84 and stops when cornered', () => {
    const open = arena();
    const free = place(open, 'spitter', open.player.x + 60, open.player.y);
    advance(open, 0.5);
    assert.ok(Math.hypot(free.x - open.player.x, free.y - open.player.y) > 60);
    assert.equal(free.attack, null);

    const game = arena();
    game.player.x = 90;
    game.player.y = 270;
    const wall = place(game, 'spitter', 30, 270);
    assert.equal(Boolean(wall.cornered), false);
    until(game, () => wall.cornered === true);
    assert.equal(wall.x, 24, 'the spitter ended against the left wall');
    tick(game);
    assert.equal(wall.attack?.kind, 'spit', 'a cornered spitter starts its windup');
});

test('a burster hurts nearby enemies and counts as a kill', () => {
    const game = arena();
    const { player } = game;
    const burster = place(game, 'burster', player.x + 25, player.y);
    const beetle = place(game, 'beetle', player.x + 50, player.y, { recovery: 99 });
    const boss = place(game, 'boss', player.x + 25, player.y + 20, { recovery: 99 });
    Object.assign(boss, { phase: 1, pattern: 0 });
    const bossHP = boss.hp;
    const beetleHP = beetle.hp;
    until(game, () => game.kills > 0);
    assert.equal(beetle.hp, beetleHP - 30);
    assert.equal(boss.hp, bossHP);
    assert.equal(game.kills, 1);
    assert.equal(game.xp, 1);
    assert.equal(player.hp, 100 - burster.damage + 3, 'the blast damage, then the kill heal of 3');
    tick(game, {}, 20);
    assert.equal(game.xp, 1, 'the experience is paid once');

    const away = arena();
    const fuse = place(away, 'burster', away.player.x + 25, away.player.y);
    until(away, () => fuse.attack?.kind === 'burst');
    away.player.x -= 41;
    until(away, () => away.kills > 0);
    assert.equal(away.player.hp, 100);
    assert.equal(away.kills, 1);
});

test('a burster fuse can be outrun or dodged', () => {
    const outrun = arena();
    const fuse = place(outrun, 'burster', outrun.player.x + 25, outrun.player.y);
    tick(outrun);
    assert.equal(fuse.attack.kind, 'burst');
    assert.equal(fuse.attack.remaining, 0.6);
    const [x, y] = [fuse.x, fuse.y];
    while (fuse.attack) {
        tick(outrun);
        assert.deepEqual([fuse.x, fuse.y], [x, y], 'the fuse holds the burster in place');
        if (outrun.player.x === 240) outrun.player.x -= 41;
    }
    assert.equal(outrun.player.hp, 100);

    const rolled = arena();
    const mine = place(rolled, 'burster', rolled.player.x + 25, rolled.player.y);
    until(rolled, () => mine.attack?.kind === 'burst');
    tick(rolled, {}, 60);
    tick(rolled, { x: 1, dodge: true });
    assert.ok(rolled.player.invulnerable > 0);
    until(rolled, () => mine.attack === null, { x: 0 });
    assert.ok(Math.hypot(mine.x - rolled.player.x, mine.y - rolled.player.y) <= 48,
        'the roll ends inside the blast radius');
    assert.equal(rolled.player.hp, 100);
});

test('a warder shields allies within 84 until it dies', () => {
    const struck = (build) => {
        const game = arena();
        const target = place(game, 'mite', 300, 270, { recovery: 99 });
        build(game, target);
        const before = target.hp;
        game.hit(target, { damage: 20 }, { slot: 'attack' });
        return { lost: before - target.hp, target };
    };
    const alone = struck(() => {});
    assert.equal(alone.lost, 20);
    assert.equal(alone.target.warded, 0);
    const near = struck((game, target) => place(game, 'warder', target.x + 80, target.y,
        { recovery: 99 }));
    assert.ok(Math.abs(near.lost - 20 * 0.55) < 0.01);
    assert.equal(near.target.warded, 0.3);
    const far = struck((game, target) => place(game, 'warder', target.x + 85, target.y,
        { recovery: 99 }));
    assert.equal(far.lost, 20);
    const dead = struck((game, target) => {
        place(game, 'warder', target.x + 40, target.y, { recovery: 99 }).hp = 0;
    });
    assert.equal(dead.lost, 20);

    const game = arena();
    const pair = place(game, 'warder', 300, 270, { recovery: 99 });
    const partner = place(game, 'warder', 330, 270, { recovery: 99 });
    const boss = place(game, 'boss', 320, 300, { recovery: 99, exposed: 9 });
    const [pairHP, bossHP] = [pair.hp, boss.hp];
    game.hit(pair, { damage: 20 }, { slot: 'attack' });
    game.hit(boss, { damage: 20 }, { slot: 'attack' });
    assert.equal(pairHP - pair.hp, 20, 'a warder never shields a warder');
    assert.equal(bossHP - boss.hp, 20, 'the boss is never shielded');
    assert.ok(partner.hp > 0);
});

test('zones introduce one new threat at a time', () => {
    const common = new Set(['mite', 'beetle', 'nymph']);
    const kinds = zone => {
        const found = new Set();
        const game = arena('거너');
        for (const site of game.world.sites.filter(candidate => candidate.zone === zone)) {
            const sweep = (setup) => {
                game.siteIndex = site.index;
                game.enemies = [];
                game.nextPackAt = 0;
                setup();
                tick(game);
                for (const foe of game.enemies) found.add(foe.kind);
                if (game.quarry) found.add(`quarry:${game.quarry.kind}`);
            };
            if (site.kind === 'trace') {
                for (const traceIndex of [0, 1, 2]) {
                    sweep(() => {
                        game.siteIndex = site.index;
                        game.traceIndex = traceIndex;
                        Object.assign(game.player, game.destination);
                    });
                }
            } else if (site.kind === 'hunt') {
                sweep(() => {
                    game.quarry = null;
                    game.packIndex = 0;
                    Object.assign(game.player, { x: site.x, y: site.y });
                });
            } else {
                for (const packIndex of [0, 1, 2, 3]) {
                    sweep(() => {
                        game.packIndex = packIndex;
                        Object.assign(game.player, packIndex ? game.denPosition(site) : site);
                    });
                }
            }
        }
        return found;
    };
    const [first, second, third, fourth] = [1, 2, 3, 4].map(kinds);
    const quarry = new Set([first, second, third, fourth].flatMap(found =>
        [...found].filter(kind => kind.startsWith('quarry:')).map(kind => kind.slice(7))));
    for (const species of quarry) assert.ok(common.has(species), species);
    assert.ok(quarry.size > 0);
    const fresh = (found, ...earlier) => [...found].filter(kind =>
        !kind.startsWith('quarry:') && !common.has(kind) && !earlier.some(set => set.has(kind)));
    assert.deepEqual(fresh(first), []);
    assert.deepEqual(fresh(second, first), ['spitter']);
    assert.deepEqual(fresh(third, first, second), ['burster']);
    assert.deepEqual(fresh(fourth, first, second, third), ['warder']);
    assert.ok(!first.has('spitter') && !first.has('burster') && !first.has('warder'));
    assert.ok(!second.has('burster') && !second.has('warder'));
    assert.ok(!third.has('warder'));
});

function recorder(game) {
    const seen = new Map();
    const step = (input = {}) => {
        tick(game, input);
        for (const effect of game.effects) if (!seen.has(effect)) seen.set(effect, game.time);
    };
    return {
        step,
        count: kind => [...seen.keys()].filter(effect => effect.kind === kind).length,
        channels: kind => [...seen.keys()].filter(effect => effect.kind === kind)
            .map(effect => effect.channel),
        times: kind => [...seen].filter(([effect]) => effect.kind === kind).map(([, at]) => at),
    };
}

function bossArena({ difficulty, seed = null, gap = 300, phase = 1, pattern = 0 } = {}) {
    const game = arena('검사', null, difficulty, seed);
    const boss = game.makeEnemy('boss', game.player.x + gap, game.player.y);
    Object.assign(boss, { phase, pattern, recovery: 0 });
    game.boss = boss;
    game.enemies.push(boss);
    return { game, boss };
}

test('the boss sheds its shell at each phase and opens a weak point', () => {
    const { game, boss } = bossArena();
    assert.equal(boss.maxHP, 3200);
    game.player.hp = 50;
    boss.hp = boss.maxHP * 0.65;
    boss.recovery = 0.05;
    const molts = recorder(game);
    for (let index = 0; index < 3; index++) molts.step();
    assert.equal(boss.phase, 1, 'a boss still recovering does not shed yet');
    while (boss.phase === 1) molts.step();
    assert.equal(boss.phase, 2);
    assert.equal(boss.molt, 1.5);
    assert.equal(boss.exposed, 1.5);
    assert.equal(boss.pattern, 0);
    assert.equal(game.hitstop, 19);
    assert.equal(molts.count('molt'), 1);
    assert.equal(game.player.hp, 68);

    boss.hp = boss.maxHP * 0.3;
    while (boss.phase === 2) molts.step();
    assert.equal(boss.phase, 3);
    assert.equal(molts.count('molt'), 2);

    const skipped = bossArena();
    skipped.boss.hp = skipped.boss.maxHP * 0.3;
    const once = recorder(skipped.game);
    once.step();
    assert.equal(skipped.boss.phase, 3, 'one stagger window can skip phase 2');
    assert.equal(once.count('molt'), 1);
});

test('a molting boss takes unarmored damage and does not act', () => {
    const struck = (molting) => {
        const { game, boss } = bossArena({ gap: 60 });
        boss.facing = Math.PI;
        if (molting) {
            boss.hp = boss.maxHP * 0.65;
            tick(game);
            assert.ok(boss.molt > 0);
            boss.hp = boss.maxHP;
        }
        const before = boss.hp;
        game.hit(boss, { damage: 20 }, { slot: 'attack' });
        return before - boss.hp;
    };
    const plain = struck(false);
    const molted = struck(true);
    assert.ok(plain < 20 && molted > plain, `${molted} > ${plain}`);
    assert.equal(molted, 20);

    const { game, boss } = bossArena({ gap: 30 });
    boss.hp = boss.maxHP * 0.65;
    tick(game);
    while (boss.molt > 0) {
        assert.equal(boss.attack, null);
        tick(game, {}, 1);
    }
});

test('each phase follows its deck without a seed', () => {
    const game = arena();
    assert.deepEqual(bossRun(game, 1, 4), ['volley', 'combo', 'volley', 'combo']);
    assert.deepEqual(bossRun(game, 2, 3), ['charge', 'volley', 'combo']);
    assert.deepEqual(bossRun(game, 3, 4), ['charge', 'volley', 'combo', 'charge']);

    const far = bossArena({ gap: 260, phase: 1, pattern: 0 });
    tick(far.game);
    assert.notEqual(far.boss.attack?.kind, 'volley', 'no volley beyond 240');
    assert.equal(far.boss.pattern, 0);
    const near = bossArena({ gap: 200, phase: 1, pattern: 0 });
    tick(near.game);
    assert.equal(near.boss.attack.kind, 'volley');
    assert.equal(near.boss.pattern, 1);
});

test('glass shards fire one, two and three aimed shots', () => {
    const expected = {
        1: { windup: 0.8, gap: 0.5, damage: 14.4 },
        2: { windup: 0.75, gap: 0.5, damage: 16.4 },
        3: { windup: 0.6, gap: 0.42, damage: 18.4 },
    };
    for (const phase of [1, 2, 3]) {
        const { game, boss } = bossArena({
            gap: 200, phase, pattern: phase === 1 ? 0 : 1
        });
        const hits = [];
        const real = game.hurtPlayer.bind(game);
        game.hurtPlayer = (damage, source) => {
            hits.push(damage);
            real(damage, source);
        };
        const shards = recorder(game);
        shards.step();
        assert.equal(boss.attack.kind, 'volley');
        assert.equal(boss.attack.shots, phase);
        assert.equal(boss.attack.duration, expected[phase].windup);
        const startedAt = game.time;
        while (boss.attack) shards.step();
        const times = shards.times('shard');
        assert.equal(times.length, phase, `phase ${phase}`);
        assert.ok(Math.abs(times[0] - startedAt - expected[phase].windup) < 0.02);
        for (let index = 1; index < times.length; index++) {
            assert.ok(Math.abs(times[index] - times[index - 1] - expected[phase].gap) < 0.02);
        }
        assert.equal(hits.length, phase);
        for (const damage of hits) assert.ok(Math.abs(damage - expected[phase].damage) < 1e-9);
        assert.equal(boss.recovery, 1);
        assert.equal(boss.exposed, 1);
    }
});

test('a seeded boss shuffles each deck cycle', () => {
    const order = bossRun(seeded(2026), 3);
    assert.deepEqual(order,
        ['charge', 'combo', 'charge', 'volley', 'volley', 'charge', 'combo', 'charge']);
    for (const cycle of [order.slice(0, 4), order.slice(4)]) {
        const count = kind => cycle.filter(move => move === kind).length;
        assert.deepEqual([count('charge'), count('volley'), count('combo')], [2, 1, 1]);
    }
});

function spearArena(foes = 1) {
    const game = arena('창술사');
    const { player } = game;
    const found = Array.from({ length: foes }, (_, index) => {
        const angle = (index - (foes - 1) / 2) * 0.5;
        const foe = place(game, 'beetle', player.x + 45 * Math.cos(angle),
            player.y + 45 * Math.sin(angle), { recovery: 99 });
        return foe;
    });
    return { game, found };
}

test('a skill hit freezes the fight for seven steps and a ready input cancels it', () => {
    const { game, found: [beetle] } = spearArena();
    tick(game, { special: true });
    assert.ok(beetle.hp < beetle.maxHP, 'the Q struck the beetle');
    assert.equal(game.hitstop, 7);
    const frozen = {
        time: game.time, x: beetle.x, y: beetle.y, cooldowns: { ...game.cooldowns },
    };
    for (let index = 0; index < 7; index++) game.update(1 / 120);
    assert.equal(game.hitstop, 0);
    assert.equal(game.time, frozen.time);
    assert.deepEqual([beetle.x, beetle.y], [frozen.x, frozen.y]);
    assert.deepEqual({ ...game.cooldowns }, frozen.cooldowns);
    game.update(1 / 120);
    assert.ok(Math.abs(game.time - frozen.time - 1 / 120) < 1e-9);

    const { game: cancelled } = spearArena();
    tick(cancelled, { special: true });
    assert.equal(cancelled.hitstop, 7);
    tick(cancelled, { w: true });
    assert.equal(cancelled.hitstop, 0);
    assert.ok(cancelled.effects.some(effect => effect.kind === 'cast' && effect.slot === 'w'));
});

test('one cast stops the fight once', () => {
    const { game, found } = spearArena(3);
    const serial = game.jolt.serial;
    tick(game, { special: true });
    assert.ok(found.every(foe => foe.hp < foe.maxHP), 'the Q struck all three');
    assert.equal(game.jolt.serial, serial + 1);
    tick(game, {}, 7);
    assert.equal(game.hitstop, 0);
    tick(game, { w: true });
    assert.equal(game.jolt.serial, serial + 2, 'the second skill did land');
    assert.equal(game.hitstop, 0, 'but it fell inside the 0.12 second lockout');
});

test('basic attacks and repeat hits never stop the fight', () => {
    const game = arena();
    const beetle = place(game, 'beetle', game.player.x + 40, game.player.y, { recovery: 99 });
    beetle.hp = beetle.maxHP = 1e6;
    game.augments.set('유리날개', 1);
    const hits = recorder(game);
    while (hits.channels('hit').filter(channel => channel === 'attack').length < 20) {
        hits.step({ attack: true });
        assert.equal(game.hitstop, 0);
    }
    assert.ok(hits.channels('hit').includes('echo'), 'repeat hits happened');
    assert.equal(game.jolt.serial, 0);
});

test('ultimate, hurt, block and molt use their own lengths', () => {
    const struck = (build) => {
        const game = arena();
        const beetle = place(game, 'beetle', game.player.x + 40, game.player.y, { recovery: 99 });
        build(game, beetle);
        return game;
    };
    const ultimate = struck((game, beetle) => {
        game.armed.r = true;
        game.hit(beetle, { damage: 5 }, { slot: 'r' });
    });
    assert.deepEqual([ultimate.hitstop, ultimate.jolt.strength], [11, 0.6]);
    const hurt = struck((game, beetle) => game.hurtPlayer(10, beetle));
    assert.deepEqual([hurt.hitstop, hurt.jolt.strength], [9, 0.5]);
    const block = struck((game, beetle) => {
        tick(game, { special: true });
        assert.equal(game.hitstop, 0);
        beetle.x += 500;
        game.hurtPlayer(10, beetle);
    });
    assert.deepEqual([block.hitstop, block.jolt.strength], [11, 0.35]);
    assert.equal(block.player.hp, 100);
    const { game, boss } = bossArena();
    boss.hp = boss.maxHP * 0.65;
    tick(game);
    assert.deepEqual([game.hitstop, game.jolt.strength], [19, 0.8]);
});

test('hit stop gives the same result at 30, 60 and 120 fps', () => {
    const play = (rate) => {
        const { game, found: [beetle] } = spearArena();
        place(game, 'mite', game.player.x - 60, game.player.y);
        for (let frame = 0; frame < rate * 4; frame++) {
            const second = frame / rate;
            const input = {};
            if (second >= 1) input.x = -1;
            if (second >= 0.1 && second < 0.1 + 1 / 30) input.special = true;
            game.update(1 / rate, input);
        }
        return {
            time: game.time, x: game.player.x, y: game.player.y, hp: game.player.hp,
            foes: game.enemies.map(foe => foe.hp), beetle: beetle.hp, start: beetle.maxHP,
        };
    };
    const [slow, medium, fast] = [30, 60, 120].map(play);
    assert.ok(fast.beetle < fast.start, 'the Q struck the beetle');
    assert.ok(fast.hp < 100, 'the mite landed a hit');
    for (const other of [slow, medium]) {
        assert.ok(Math.abs(other.time - fast.time) < 1e-9);
        assert.ok(Math.abs(other.x - fast.x) < 1e-9);
        assert.ok(Math.abs(other.y - fast.y) < 1e-9);
        assert.ok(Math.abs(other.hp - fast.hp) < 1e-9);
        assert.deepEqual(other.foes.map(hp => Math.round(hp * 1e6)),
            fast.foes.map(hp => Math.round(hp * 1e6)));
        assert.ok(Math.abs(other.beetle - fast.beetle) < 1e-9);
    }
});

test('a held basic attack does not cancel hit stop', () => {
    const { game } = spearArena();
    tick(game, { special: true });
    assert.equal(game.hitstop, 7);
    for (let remaining = 6; remaining >= 0; remaining--) {
        tick(game, { attack: true });
        assert.equal(game.hitstop, remaining);
    }
});

const specialCooldowns = {
    '검사': 3.0, '암살자': 3.2, '창술사': 3.4, '격투가': 3.6, '해머 전사': 4.4,
    '거너': 3.6, '궁수': 3.6, '포격수': 4.6, '원소술사': 4.0, '비전술사': 4.2,
    '성기사': 5.0, '사령술사': 3.8, '드루이드': 5.0, '연금술사': 4.4, '엔지니어': 4.6,
    '낫술사': 3.8, '채찍술사': 3.6, '원반 사냥꾼': 3.8, '변신술사': 3.0,
};

const resonancePairs = [
    ['겹날개', '사냥 감각', '유리날개'], ['파고들기', '곧은 칼날', '균열 추적'],
    ['별빛 순환', '전투 준비', '별빛 잔재'], ['구르는 갑각', '가벼운 발', '갑각 외투'],
    ['깊은 숨', '응급 회복', '상처 봉합'], ['치고 빠지기', '긴 손잡이', '새벽 걸음'],
];

function rankAugments(game, ...names) {
    for (const name of names) game.augments.set(name, 3);
    return game;
}

test('every job has its own special cooldown', () => {
    const skills = context.MoltGame.skills;
    assert.deepEqual(
        Object.fromEntries(jobs.map(job => [job, skills[job].special.cooldown])),
        specialCooldowns
    );
    for (const job of jobs) {
        const { special, w, r } = skills[job];
        assert.ok(special.cooldown < w.cooldown, `${job} Q is shorter than W`);
        assert.ok(r.cooldown >= 3 * special.cooldown, `${job} R is at least three Qs`);
    }
});

test('each resonance needs both augments at rank three', () => {
    for (const [name, first, second] of resonancePairs) {
        for (const [firstRank, secondRank] of [[3, 2], [2, 3]]) {
            const game = arena();
            game.augments.set(first, firstRank);
            game.augments.set(second, secondRank);
            assert.deepEqual([...game.resonances], [], `${name} at ${firstRank}/${secondRank}`);
        }
        const game = rankAugments(arena(), first, second);
        assert.deepEqual([...game.resonances], [name]);
        const info = game.resonanceFor(first);
        assert.deepEqual([info.name, info.partner, info.active], [name, second, true]);
        assert.equal(typeof info.effect, 'string');
        assert.ok(info.effect.length > 0);
        assert.equal(game.resonanceFor(second).partner, first);
        assert.equal(game.resonanceFor(second).effect, info.effect);
    }
});

test('resonances change their own combat number', () => {
    const echoRatio = (...names) => {
        const game = rankAugments(arena(), ...names);
        game.augments.set('유리날개', 3);
        const attacks = [];
        const resolve = game.resolve.bind(game);
        game.resolve = (attack, style) => {
            attacks.push({ damage: attack.damage, channel: style.channel });
            return resolve(attack, style);
        };
        tick(game, { attack: true }, 1);
        tick(game, {}, 60);
        const basic = attacks.find(entry => entry.channel === 'attack');
        const echo = attacks.find(entry => entry.channel === 'echo');
        return echo.damage / basic.damage;
    };
    assert.ok(Math.abs(echoRatio('사냥 감각') - 0.77) < 1e-9, 'resonant echo');
    const plain = arena();
    plain.augments.set('사냥 감각', 2);
    plain.augments.set('유리날개', 3);
    assert.equal(plain.resonances.length, 0);

    const strike = (...names) => {
        const game = rankAugments(arena(), ...names);
        const mite = place(game, 'mite', game.player.x + 30, game.player.y, { recovery: 99 });
        mite.hp = mite.maxHP = 1e6;
        const exposed = place(game, 'mite', game.player.x + 30, game.player.y, { recovery: 99 });
        exposed.hp = exposed.maxHP = 1e6;
        exposed.exposed = 1;
        const stunned = place(game, 'mite', game.player.x + 30, game.player.y, { recovery: 99 });
        stunned.hp = stunned.maxHP = 1e6;
        stunned.stun = 1;
        const loss = foe => {
            const before = foe.hp;
            game.hit(foe, { damage: 20 }, { slot: 'attack' });
            return before - foe.hp;
        };
        return [loss(mite), loss(exposed), loss(stunned)];
    };
    const [plainLoss, exposedLoss, stunLoss] = strike('곧은 칼날', '균열 추적');
    assert.ok(Math.abs(plainLoss - 20) < 1e-9);
    assert.ok(Math.abs(exposedLoss - 23) < 1e-9);
    assert.ok(Math.abs(stunLoss - 23) < 1e-9);
    assert.ok(Math.abs(strike('곧은 칼날')[1] - 20) < 1e-9, 'one half is not enough');

    const dodge = (...names) => {
        const game = rankAugments(arena(), ...names);
        tick(game, { dodge: true });
        return game.player.invulnerable;
    };
    assert.ok(Math.abs(dodge('가벼운 발', '갑각 외투') - 0.34) < 1e-9);
    assert.ok(Math.abs(dodge('가벼운 발') - 0.26) < 1e-9);

    const rest = (...names) => {
        const game = rankAugments(arena(), ...names);
        const index = game.world.sites.findIndex((site, at, sites) =>
            sites[at + 1] && sites[at + 1].zone !== site.zone);
        game.siteIndex = index;
        game.player.hp = 50;
        game.completeSite(game.world.sites[index]);
        return game.player.hp - 50;
    };
    assert.equal(rest('응급 회복', '상처 봉합'), 28);
    assert.equal(rest('응급 회복'), 18);

    const hurry = (...names) => {
        const game = rankAugments(arena(), ...names);
        const mite = place(game, 'mite', game.player.x + 30, game.player.y, { recovery: 99 });
        mite.hp = mite.maxHP = 1e6;
        game.hit(mite, { damage: 5 }, { slot: 'attack' });
        return game.haste;
    };
    assert.equal(hurry('긴 손잡이', '새벽 걸음'), 0.4);
    assert.equal(hurry('긴 손잡이'), 0);

    const cast = (names, foes) => {
        const game = rankAugments(arena(), ...names);
        for (const [dx, dy] of foes) {
            const foe = place(game, 'beetle', game.player.x + dx, game.player.y + dy,
                { recovery: 99 });
            foe.hp = foe.maxHP = 1e6;
        }
        game.cooldowns.special = 3;
        tick(game, { r: true }, 1);
        tick(game, {}, 90);
        return game.cooldowns.special;
    };
    assert.equal(cast(['전투 준비', '별빛 잔재'], [[40, 0]]), 0);
    assert.ok(cast(['전투 준비', '별빛 잔재'], []) > 0, 'a missed ultimate keeps it');
    assert.ok(cast(['전투 준비'], [[40, 0]]) > 0, 'one half alone does not');
});

test('four augment kinds allow at most two resonances', () => {
    const game = rankAugments(arena(), '사냥 감각', '유리날개', '곧은 칼날', '균열 추적');
    assert.deepEqual([...game.resonances].sort(), ['겹날개', '파고들기'].sort());
    const strangers = rankAugments(arena(), '사냥 감각', '곧은 칼날', '전투 준비', '가벼운 발');
    assert.equal(strangers.resonances.length, 0);
    for (const [, first, second] of resonancePairs) {
        const paired = rankAugments(arena(), first, second);
        const alone = rankAugments(arena(), first);
        assert.equal(paired.describeAugment(first), alone.describeAugment(first));
        assert.equal(paired.describeAugment(second), rankAugments(arena(), second)
            .describeAugment(second));
    }
});

test('the elementalist names its aid and special separately', () => {
    assert.equal(context.MoltGame.skills['원소술사'].special.name, '연쇄 번개');
});

test('emergency recovery keeps its diminishing table', () => {
    const game = arena();
    const maxima = [];
    for (let pick = 0; pick < 12; pick++) {
        game.cards = ['응급 회복'];
        game.pendingAugments = 1;
        assert.equal(game.choose(0), true);
        maxima.push(game.player.maxHP);
    }
    assert.deepEqual(maxima.slice(0, 3), [115, 127, 136]);
    assert.equal(game.player.maxHP, 160);
});
