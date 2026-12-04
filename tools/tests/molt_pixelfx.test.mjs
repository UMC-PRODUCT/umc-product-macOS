// Created by euijjang97 on 11/29/26.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const resources = new URL(
    '../../UMCDesk/Features/Home/Presentation/Resources/Molt/', import.meta.url
);
const source = (file, encoding) => readFileSync(new URL(file, resources), encoding);
const script = file => source(file, 'utf8');
const fileFor = category => `molt-fx-${category}.webp`;
const tile = 96;
const columns = 12;
const expectedGroups = {
    arcane: 12, critters: 12, explosions: 12, fire: 12, holy: 10, ice: 10, impacts: 11,
    lightning: 11, melee: 12, moves: 12, nature: 13, pickups: 11, projectiles: 13,
    scifi: 12, shadow: 12, spawn: 10, status: 13, transitions: 10, ui: 12, water: 12, weather: 12
};
const atmosphereGroups = ['critters', 'pickups', 'spawn', 'status', 'transitions', 'ui',
    'water', 'weather'];
const { MoltFXRows: rows } = vm.runInNewContext(script('molt-fx-rows.js') + '\nglobalThis;');
const manifestIDs = Object.entries(rows).flatMap(([group, names]) => (
    names.map(name => `${group}/${name}`)
));

function dimensions(file) {
    const header = source(file);
    assert.equal(header.toString('ascii', 0, 4), 'RIFF', file);
    assert.equal(header.toString('ascii', 8, 16), 'WEBPVP8X', file);
    assert.equal(header.readUInt32LE(4) + 8, header.length, file);
    assert.equal(header.readUInt32LE(16), 10, file);
    assert.equal(header[20] & 0x02, 0, `${file} is a static sprite sheet`);
    return { width: header.readUIntLE(24, 3) + 1, height: header.readUIntLE(27, 3) + 1 };
}

test('the offline atlas includes the pinned 244 PixelFX rows and complete sprite cells', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(rows).map(([group, ids]) => (
        [group, ids.length]
    ))), expectedGroups);
    assert.equal(manifestIDs.length, 244);
    assert.equal(new Set(manifestIDs).size, 244);
    // SHA-256 of sorted category/file IDs from upstream 5294518ce7c72e48b6100a744596e0acf57f2826.
    const fingerprint = createHash('sha256').update(manifestIDs.join('\n')).digest('hex');
    assert.equal(fingerprint, 'de06ee6ee46c419bf42d53d516561e527846ce46713875e8643c9129cbe32dbf');
    for (const [group, count] of Object.entries(expectedGroups)) {
        assert.deepEqual(dimensions(fileFor(group)), { width: columns * tile, height: count * tile });
    }
});

test('each job has four distinct HUD illustrations with crops inside their atlas cells', async () => {
    const { MoltFX, MoltGame } = vm.runInNewContext([
        script('molt-engine.js'), script('molt-fx-rows.js'), script('molt-fx-director.js'),
        'globalThis'
    ].join('\n'), {
        Image: class {
            async decode() { dimensions(this.src); }
        }
    });
    for (const [job, skills] of Object.entries(MoltGame.skills)) {
        const art = new Set();
        for (const slot of Object.keys(skills)) {
            const paint = await MoltFX.loadTechniqueIcon(job, slot);
            assert.equal(typeof paint, 'function', `${job} ${slot}`);
            paint({
                canvas: { width: 44, height: 44 },
                drawImage(image, x, y, width, height, left, top, drawnWidth, drawnHeight) {
                    const group = image.src.match(/^molt-fx-(.+)\.webp$/)[1];
                    const frame = Math.floor(x / tile);
                    const row = Math.floor(y / tile);
                    assert.ok(frame >= 0 && frame < columns && rows[group][row]);
                    assert.ok(width > 0 && x % tile + width <= tile);
                    assert.ok(height > 0 && y % tile + height <= tile);
                    assert.ok(left >= 2 && top >= 2);
                    assert.ok(left + drawnWidth <= 42 && top + drawnHeight <= 42);
                    art.add(`${group}/${row}`);
                }
            });
        }
        assert.equal(art.size, 4, job);
    }
});

function makeHarness({ trace = false, loadTerrain = async () => false } = {}) {
    const frames = [];
    const primitives = [];
    const imageSizes = new Map();
    const elements = new Map();
    const input = new Map();
    let resizeArena;
    const preference = {
        matches: false,
        addEventListener(type, listener) { this[type] = listener; }
    };
    const draw = {
        canvas: { width: 480, height: 270 },
        globalAlpha: 1,
        createRadialGradient(...bounds) {
            if (trace) primitives.push(['radialGradient', ...bounds]);
            return { addColorStop() {} };
        },
        createLinearGradient: () => ({ addColorStop() {} }),
        measureText: label => ({ width: label.length * 7 }),
        fill() {
            if (trace) primitives.push(['fill', this.fillStyle, this.globalAlpha]);
        },
        stroke() {
            if (trace) primitives.push(['stroke', this.strokeStyle, this.lineWidth]);
        },
        drawImage(image, left, top, width, height, x, y, size, drawnHeight) {
            if (trace && (image.src === 'molt-forest.webp' || image.src === 'molt-depths.webp')) {
                primitives.push(['drawTerrain', image.src, left, top, width, height]);
            }
            const group = image.src?.match(/^molt-fx-(.+)\.webp$/)?.[1];
            if (!group) return;
            const name = rows[group]?.[top / tile];
            const frame = left / tile;
            assert.ok(name, `${image.src} row ${top / tile} exists`);
            assert.ok(Number.isInteger(frame) && frame >= 0 && frame < columns, group);
            assert.equal(width, tile);
            assert.equal(height, tile);
            assert.equal(drawnHeight, size);
            assert.ok(Number.isFinite(x) && Number.isFinite(y) && size > 0, group);
            frames.push({ id: `${group}/${name}`, frame, size });
        }
    };
    const canvas = new Proxy(draw, {
        get(target, method) {
            if (method in target) return target[method];
            return (...args) => { if (trace) primitives.push([method, ...args]); };
        }
    });
    function element() {
        return {
            value: '', options: [], dataset: {}, width: 480, height: 270,
            style: { setProperty() {} },
            add(option) {
                if (!this.options.length) this.value = option.value;
                this.options.push(option);
            },
            getContext: () => canvas,
            addEventListener() {}, setAttribute() {}, removeAttribute() {}, toggleAttribute() {},
            append() {}, replaceChildren() {}, focus() {},
            showModal() { this.open = true; },
            close() { this.open = false; },
            querySelector() { return null; }
        };
    }
    const aid = element();
    aid.dataset.input = 'aid';
    const context = vm.createContext({
        Image: class {
            naturalWidth = 0;
            naturalHeight = 0;
            addEventListener() {}
            set src(file) {
                this.file = file;
                if (file === 'molt-forest.webp' || file === 'molt-depths.webp') {
                    const entrance = file === 'molt-forest.webp';
                    this.naturalWidth = entrance ? 1672 : 941;
                    this.naturalHeight = entrance ? 941 : 1587;
                    this.decode = async () => {
                        if (!await loadTerrain(file)) throw new Error('Terrain unavailable');
                    };
                }
                if (file === 'molt-hunter.png') {
                    const header = source(file);
                    this.naturalWidth = header.readUInt32BE(16);
                    this.naturalHeight = header.readUInt32BE(20);
                }
                if (!file.startsWith('molt-fx-')) return;
                if (!imageSizes.has(file)) imageSizes.set(file, dimensions(file));
                const { width, height } = imageSizes.get(file);
                this.naturalWidth = width;
                this.naturalHeight = height;
            }
            get src() { return this.file; }
        },
        Option: class { constructor(text, value) { this.value = value; } },
        ResizeObserver: class {
            constructor(callback) { resizeArena = callback; }
            observe() {}
        },
        document: {
            getElementById(id) {
                if (!elements.has(id)) elements.set(id, element());
                if (id === 'difficulty') elements.get(id).value = 'normal';
                return elements.get(id);
            },
            querySelectorAll: selector => selector === '[data-input]' ? [aid] : [],
            createElement: element,
            addEventListener() {}
        },
        window: {
            devicePixelRatio: 1,
            addEventListener: (kind, listener) => input.set(kind, listener),
            scrollTo() {}
        },
        matchMedia: () => preference,
        requestAnimationFrame() {}
    });
    const evaluate = (code, filename) => vm.runInContext(code, context, { filename });
    const scripts = [...script('molt.html').matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)];
    for (const [, file] of scripts) evaluate(script(file), file);
    const resize = (width, height) => {
        resizeArena([{ contentRect: { width, height } }]);
        evaluate('tick(0);');
    };
    return { frames, primitives, preference, evaluate, context, input, resize };
}

test('the combat viewport preserves the minimum sight area without stretching the forest', () => {
    const { evaluate, resize } = makeHarness();
    evaluate('start();');
    for (const [width, height, logicalWidth, logicalHeight] of [
        [1600, 600, 720, 270], [320, 240, 480, 360], [320, 600, 288, 540]
    ]) {
        resize(width, height);
        assert.deepEqual(JSON.parse(evaluate(`JSON.stringify({
            size: [arena.width, arena.height],
            camera: followCamera(game.world, game.player)
        })`)), { size: [width, height], camera: {
            x: Math.max(0, Math.round(240 - logicalWidth / 2)),
            y: Math.max(0, Math.round(270 - logicalHeight / 2)),
            width: logicalWidth, height: logicalHeight
        } });
    }
});

test('a Retina monitor move redraws the paused arena without advancing the fight', () => {
    const { evaluate, resize, context, primitives } = makeHarness({ trace: true });
    evaluate("start(); tick(16); tick(32); modal = 'pause';");
    resize(1600, 600);
    const snapshot = 'JSON.stringify([game.time, game.player, followCamera(game.world, game.player)])';
    const before = evaluate(snapshot);
    primitives.length = 0;
    context.window.devicePixelRatio = 2;
    evaluate('tick(48);');
    assert.equal(evaluate(snapshot), before);
    assert.equal(evaluate('JSON.stringify([arena.width, arena.height])'), '[3200,1200]');
    assert.ok(primitives.some(([name]) => name === 'fillText'), 'the paused arena is repainted');
    const transform = primitives.find(([name]) => name === 'setTransform');
    assert.deepEqual(transform, ['setTransform', 3200 / 720, 0, 0, 1200 / 270, 0, 0]);

    context.window.devicePixelRatio = 1;
    evaluate('tick(64);');
    assert.equal(evaluate(snapshot), before);
    assert.equal(evaluate('JSON.stringify([arena.width, arena.height])'), '[1600,600]');
});

test('the arena supports a 5K Retina window and caps oversized backing stores', () => {
    const { evaluate, resize, context } = makeHarness();
    evaluate('start();');
    context.window.devicePixelRatio = 2;
    resize(2560, 1252);
    assert.equal(evaluate('JSON.stringify([arena.width, arena.height])'), '[5120,2504]');
    context.window.devicePixelRatio = 4;
    resize(8000, 5000);
    const [width, height] = JSON.parse(evaluate('JSON.stringify([arena.width, arena.height])'));
    assert.ok(width <= 5120 && height <= 5120);
    assert.ok(width * height <= 13_107_200);
    assert.ok(Math.abs(width / height - 1.6) < .001);
});

test('the paused forest waits for decoding, then crops the three actual depth panels', async () => {
    const decodes = new Map();
    const { evaluate, primitives } = makeHarness({
        trace: true,
        loadTerrain: file => new Promise(resolve => decodes.set(file, resolve))
    });
    evaluate("start(); modal = 'pause';");
    assert.ok(!primitives.some(([name]) => name === 'drawTerrain'));
    for (const resolve of decodes.values()) resolve(true);
    await new Promise(setImmediate);
    assert.deepEqual(primitives.filter(([name]) => name === 'drawTerrain'), [
        ['drawTerrain', 'molt-forest.webp', 139, 0, 1394, 941],
        ['drawTerrain', 'molt-depths.webp', 78, 0, 785, 529],
        ['drawTerrain', 'molt-depths.webp', 78, 529, 785, 529],
        ['drawTerrain', 'molt-depths.webp', 78, 1058, 785, 529]
    ]);
});

test('real key handlers draw release, projectile, impact and support sprites', () => {
    const { frames, evaluate, input } = makeHarness();
    evaluate(`lead.value = '거너'; aid.value = '엔지니어'; start(); tick(0);`);
    frames.length = 0;
    const press = (code, now) => {
        input.get('keydown')({ code, preventDefault() {} });
        evaluate(`tick(${now});`);
        input.get('keyup')({ code });
    };
    press('KeyK', 16);
    assert.ok(frames.some(frame => frame.id === 'moves/pistol-shots'));
    assert.ok(frames.some(frame => frame.id === 'projectiles/bullet-tracer'));
    assert.ok(frames.some(frame => frame.id === 'impacts/bullet-impact' && frame.size >= 60));
    press('KeyL', 32);
    assert.ok(frames.some(frame => frame.id === 'lightning/tesla-coil'));
});

test('a deliberate miss draws no impact and reduce motion holds a smaller contact cell', () => {
    const { frames, preference, evaluate } = makeHarness();
    evaluate(`
        game = new MoltGame('거너');
        game.enemies = [];
        game.update(1/60, { special: true });
        game.effects.forEach(effect => drawEffect(effect));
    `);
    assert.ok(frames.some(frame => frame.id === 'projectiles/bullet-tracer'));
    assert.ok(!frames.some(frame => frame.id.startsWith('impacts/')));
    const paint = age => {
        frames.length = 0;
        evaluate(`drawEffect(contact, ${age})`);
        return frames[0];
    };
    evaluate(`const contact = {
        kind: 'hit', job: '거너', channel: 'special', x: 235, y: 154, angle: 0,
        remaining: .31, duration: .31
    };`);
    const moving = paint(0);
    assert.notEqual(paint(.21).frame, moving.frame);
    preference.matches = true;
    const still = paint(0);
    assert.deepEqual(paint(.21), still);
    assert.ok(still.size < moving.size);
});

test('every solo job shows a basic and four initial casts without showing damage on a miss', () => {
    const { frames, context, evaluate } = makeHarness();
    const names = evaluate('jobNames');
    const basicMotifs = new Set();
    const ultimateMotifs = new Set();
    for (const job of names) {
        context.job = job;
        const skillMotifs = new Set();
        for (const slot of ['attack', 'special', 'w', 'e', 'r']) {
            context.slot = slot;
            frames.length = 0;
            evaluate(`
                game = new MoltGame(job);
                game.enemies = [];
                game.update(1 / 60, { [slot]: true });
                if (game.effects.some(effect => effect.kind === 'hit')) {
                    throw new Error(job + ' ' + slot + ' painted damage into an empty arena');
                }
                game.effects.forEach(effect => drawEffect(effect));
            `);
            assert.ok(frames.length, `${job} ${slot} must draw on an empty arena`);
            if (slot === 'attack') basicMotifs.add(frames[0].id);
            else skillMotifs.add(frames[0].id);
            if (slot === 'r') ultimateMotifs.add(frames[0].id);
        }
        assert.equal(skillMotifs.size, 4, `${job} has four distinct technique openings`);
    }
    assert.equal(basicMotifs.size, names.length, 'every weapon has a recognizable opening');
    assert.equal(ultimateMotifs.size, names.length, 'every ultimate has a recognizable opening');
});

test('the storm ultimate draws its cold opening and larger lightning finale at the real beats', () => {
    const { frames, preference, evaluate } = makeHarness();
    evaluate(`
        game = new MoltGame('원소술사');
        game.enemies = [];
        game.update(1 / 60, { r: true });
        game.effects.forEach(effect => drawEffect(effect));
    `);
    assert.equal(frames[0].id, 'lightning/charge-up');
    assert.ok(!frames.some(frame => frame.id === 'lightning/lightning-strike'));
    const advance = steps => {
        frames.length = 0;
        evaluate(`
            for (let step = 0; step < ${steps}; step++) game.update(1 / 120, {});
            game.effects.filter(effect => effect.kind === 'zone').forEach(effect => drawEffect(effect));
        `);
    };
    advance(40);
    const frost = frames.find(frame => frame.id === 'ice/blizzard-vortex');
    assert.ok(frost);
    assert.ok(!frames.some(frame => frame.id === 'lightning/lightning-strike'));
    advance(35);
    const lightning = frames.find(frame => frame.id === 'lightning/lightning-strike');
    assert.ok(lightning.size > frost.size);
    preference.matches = true;
    advance(0);
    const still = frames.find(frame => frame.id === 'lightning/lightning-strike');
    assert.ok(still.size < lightning.size);
    advance(6);
    assert.deepEqual(frames.find(frame => frame.id === 'lightning/lightning-strike'), still);
});

function watchUltimate({ context, evaluate, frames, primitives }) {
    context.mark = (kind, foreground) => primitives.push([kind, frames.length, foreground]);
    evaluate(`
        const arenaEffects = MoltFX.arenaUltimate;
        MoltFX.arenaUltimate = (ctx, frame, foreground) => {
            mark('arena-start', foreground);
            arenaEffects(ctx, frame, foreground);
            mark('arena-end', foreground);
        };
        const hunterSprite = drawHunter;
        drawHunter = (...args) => {
            mark('hunter-draw');
            hunterSprite(...args);
        };
        const combatEffect = drawEffect;
        drawEffect = (...args) => {
            mark('effect-draw');
            combatEffect(...args);
        };
    `);
    return (foreground) => {
        const geometry = [];
        const sprites = [];
        for (const layer of foreground === undefined ? [false, true] : [foreground]) {
            const start = primitives.findLastIndex(([kind, , near]) =>
                kind === 'arena-start' && near === layer);
            if (start < 0) continue;
            const end = primitives.findIndex(([kind], index) => index > start && kind === 'arena-end');
            const [, first] = primitives[start];
            const [, last] = primitives[end];
            geometry.push(...primitives.slice(start + 1, end));
            sprites.push(...frames.slice(first, last));
        }
        return { geometry, sprites };
    };
}

function fireKey({ input }, code, repeat = false) {
    input.get('keydown')({ code, repeat, preventDefault() {} });
    input.get('keyup')({ code });
}

test('all 19 arena ultimates follow the first real R release even when it misses', () => {
    const harness = makeHarness({ trace: true });
    const { context, evaluate, frames, primitives } = harness;
    const captured = watchUltimate(harness);
    const openingMotifs = new Set();
    const finales = new Set();
    for (const job of evaluate('jobNames')) {
        context.activeJob = job;
        evaluate("lead.value = activeJob; start(); game.enemies = []; tick(0);");
        fireKey(harness, 'KeyR');
        let appeared = false;
        let finished = false;
        let drewDepth = false;
        const opening = new Set();
        const aftermath = new Set();
        for (let now = 16; now <= 1800; now += 16) {
            // Held repeats and fresh taps during cooldown must not restart the presentation.
            if (now % 96 === 0) fireKey(harness, 'KeyR', now % 192 === 0);
            primitives.length = frames.length = 0;
            evaluate(`tick(${now});`);
            const { geometry, sprites } = captured();
            const released = evaluate(`game.effects.some(({ kind, slot }) =>
                slot === 'r' && ['swing', 'shot', 'zone'].includes(kind))`);
            assert.ok(!evaluate("game.effects.some(effect => effect.kind === 'hit')"), job);
            if (released && !appeared) assert.ok(geometry.length, `${job} starts on release`);
            if (geometry.length) {
                if (!appeared) assert.ok(released, `${job} starts on a real release`);
                assert.ok(!finished, `${job} must finish without restarting`);
                const far = captured(false).geometry;
                const near = captured(true).geometry;
                if (far.some(([kind]) => kind === 'fill' || kind === 'stroke') &&
                    near.some(([kind]) => kind === 'fill' || kind === 'stroke')) {
                    const starts = primitives.flatMap(([kind], index) =>
                        kind === 'arena-start' ? [index] : []);
                    const hunter = primitives.findIndex(([kind]) => kind === 'hunter-draw');
                    const effect = primitives.findIndex(([kind]) => kind === 'effect-draw');
                    assert.ok(starts[0] < hunter && hunter < starts[1], job);
                    assert.ok(effect < 0 || effect > starts[1], `${job} preserves local cues`);
                    drewDepth = true;
                }
                for (const { id } of sprites) {
                    if (!appeared) opening.add(id);
                    else if (!opening.has(id)) aftermath.add(id);
                }
                appeared = true;
            } else if (appeared) {
                finished = true;
            }
        }
        assert.ok(appeared && finished && drewDepth, job);
        assert.ok(opening.size && aftermath.size, `${job} has an opening and a new second motif`);
        openingMotifs.add([...opening].sort().join('/'));
        finales.add([...aftermath].sort().join('/'));
    }
    assert.equal(openingMotifs.size, 19);
    assert.equal(finales.size, 19);
});

test('the sword, meteor and storm have distinct opening, impact and fading beats', () => {
    const harness = makeHarness({ trace: true });
    const { context, evaluate, frames, primitives } = harness;
    const captured = watchUltimate(harness);
    const sample = (job, openingAge, peakAge, opening, impact) => {
        context.activeJob = job;
        evaluate("lead.value = activeJob; start(); game.enemies = []; tick(0);");
        fireKey(harness, 'KeyR');
        let release;
        let now = 0;
        while (release === undefined && now < 1000) {
            now += 8;
            evaluate(`tick(${now});`);
            if (captured().geometry.length) release = now;
        }
        assert.ok(release, job);
        const advance = (age) => {
            while (now < release + age) {
                now += 8;
                primitives.length = frames.length = 0;
                evaluate(`tick(${now});`);
            }
            return captured();
        };
        const before = advance(24);
        const early = advance(openingAge);
        const peak = advance(peakAge);
        assert.ok(early.sprites.some(({ id }) => id === opening), job);
        assert.ok(!early.sprites.some(({ id }) => id === impact), job);
        assert.ok(peak.sprites.some(({ id, size }) => id === impact && size >= 100), job);
        assert.deepEqual(advance(860), { geometry: [], sprites: [] }, job);
        return { before, early, peak };
    };
    const sword = sample('검사', 80, 430, 'melee/sword-slash', 'impacts/crit-hit');
    const strip = ({ geometry }, color) => geometry.filter(([kind, style]) =>
        kind === 'stroke' && style === color);
    const swordEdge = strip(sword.early, '#fff5d7');
    assert.ok(swordEdge.length > 14, 'the sword has a segmented edge across two depth passes');
    assert.ok(new Set(swordEdge.map(([, , width]) => width.toFixed(1))).size >= 5,
        'near sword sections foreshorten differently from distant sections');
    const artillery = sample('포격수', 72, 512, 'fire/fireball', 'fire/flame-pillar');
    assert.ok(artillery.peak.sprites.filter(({ id }) => id === 'fire/flame-pillar').length >= 3);
    assert.ok(artillery.early.geometry.some(([kind, x, y]) =>
        kind === 'scale' && x === 1 && y === .32), 'meteors cast flat contact light');
    const flankMeteor = ({ sprites }) => sprites.findLast(({ id }) => id === 'fire/fireball').size;
    assert.ok(flankMeteor(artillery.early) > flankMeteor(artillery.before),
        'the flank meteor grows on its approach to the same landing point');
    const storm = sample('원소술사', 128, 368, 'ice/ice-crystal', 'lightning/lightning-strike');
    const iceFaces = new Set(storm.early.geometry.flatMap(([kind, color]) =>
        kind === 'fill' && typeof color === 'string' ? [color] : []));
    assert.ok(iceFaces.size >= 5, 'the frozen columns have lit caps and several shaded planes');
    const upperFacet = ({ geometry }) => Math.min(...geometry.flatMap(([kind, , y]) =>
        kind === 'lineTo' ? [y] : []));
    assert.ok(upperFacet(storm.early) < upperFacet(storm.before),
        'the crystal tips gain height above the grounded bases');
    const strikes = ({ geometry }) => geometry.filter(([kind]) => kind === 'stroke').length;
    assert.ok(strikes(storm.peak) >= strikes(storm.early) + 12);
});

test('several hits share one arena ultimate and a new cast works after cooldown', () => {
    const harness = makeHarness({ trace: true });
    const { evaluate, frames, primitives } = harness;
    const captured = watchUltimate(harness);
    evaluate(`
        start();
        game.enemies = [-9, 0, 9].map(offset => {
            const enemy = game.makeEnemy('mite', game.player.x + 32, game.player.y + offset);
            return Object.assign(enemy, { hp: 999, stun: 5 });
        });
        tick(0);
    `);
    fireKey(harness, 'KeyR');
    let starts = 0;
    let active = false;
    let hits = 0;
    const record = (now) => {
        primitives.length = frames.length = 0;
        evaluate(`tick(${now});`);
        const drawn = captured().geometry.length > 0;
        if (drawn && !active) starts++;
        active = drawn;
        hits = Math.max(hits, evaluate("game.effects.filter(effect => effect.kind === 'hit').length"));
    };
    for (let now = 16; now <= 1440; now += 16) record(now);
    assert.ok(hits >= 3);
    assert.equal(starts, 1);
    assert.equal(active, false);

    evaluate(`
        game.enemies = [];
        const cooldownSteps = Math.ceil(game.cooldowns.r * 4) + 1;
        for (let step = 0; step < cooldownSteps; step++) game.update(.25);
    `);
    fireKey(harness, 'KeyR');
    for (let now = 1456; now <= 1920; now += 16) record(now);
    assert.equal(starts, 2);
});

test('arena ultimates scale with camera and evolution, pause, and clear on retry or reduced motion', () => {
    const harness = makeHarness({ trace: true });
    const { evaluate, frames, preference, primitives, resize } = harness;
    const captured = watchUltimate(harness);
    const clean = () => { primitives.length = frames.length = 0; };
    const run = (rank, code) => {
        evaluate(`start(); game.enemies = []; game.augments.set('사냥 감각', ${rank}); tick(0);`);
        fireKey(harness, code);
        evaluate('for (let now = 16; now < 432; now += 16) tick(now);');
        clean();
        evaluate('tick(432);');
        return captured();
    };
    assert.deepEqual(run(0, 'KeyQ').geometry, []);
    const normal = run(0, 'KeyR');
    const evolved = run(8, 'KeyR');
    assert.ok(normal.sprites.length && evolved.sprites[0].size > normal.sprites[0].size);

    evaluate("modal = 'pause';");
    const pausedTime = evaluate('game.time');
    clean();
    evaluate('redrawPausedArena();');
    assert.deepEqual(captured(), evolved);
    clean();
    resize(1600, 600);
    const wide = captured();
    assert.notDeepEqual(wide.geometry, evolved.geometry);
    const furthest = ({ geometry }) => Math.max(...geometry.flatMap(([kind, x]) => (
        kind === 'lineTo' ? [Math.abs(x)] : []
    )));
    assert.ok(furthest(wide) > furthest(evolved));
    clean();
    resize(320, 600);
    assert.notDeepEqual(captured().geometry, wide.geometry);
    assert.equal(evaluate('game.time'), pausedTime);

    preference.matches = true;
    clean();
    preference.change();
    assert.deepEqual(captured(), { geometry: [], sprites: [] });
    assert.ok(frames.some(frame => frame.id === 'moves/sword-combo' && frame.size <= 32));
    preference.matches = false;
    clean();
    evaluate('render(.46);');
    assert.deepEqual(captured(), { geometry: [], sprites: [] }, 'terminal frame clears the arena');
    clean();
    evaluate('start();');
    assert.deepEqual(captured(), { geometry: [], sprites: [] });
});

test('cast and impact sprites never expose a collision radius or arc width', () => {
    const { frames, primitives, context, evaluate } = makeHarness({ trace: true });
    evaluate(`game = new MoltGame('해머 전사', '드루이드');`);
    const examples = [['focus', '해머 전사'], ['zone', '드루이드'], ['swing', null],
        ['cast', '해머 전사', 'r'], ['zone', '해머 전사', 'r']];
    for (const [kind, job, slot] of examples) {
        context.castFixture = {
            kind, job, slot, channel: 'special', x: 240, y: 158, angle: .25,
            duration: .3, remaining: .22
        };
        const render = (radius, width) => {
            primitives.length = frames.length = 0;
            Object.assign(context.castFixture, { radius, width });
            evaluate(`drawEffect(castFixture)`);
            return [...primitives, ...frames];
        };
        assert.deepEqual(render(180, 2.7), render(30, .5), kind);
    }
});

test('every catalog ID reaches drawImage through combat or the expedition scene', () => {
    const { frames, evaluate } = makeHarness();
    // Make geometry and lifetimes deterministic while exercising the actual skill and caster.
    evaluate(`
        for (const name of jobNames) {
            for (const channel of ['attack', 'special', 'aid']) {
                const helper = name === '검사' ? '거너' : '검사';
                game = channel === 'aid' ? new MoltGame(helper, name) : new MoltGame(name);
                game.enemies = game.enemies.slice(0, 2);
                for (const [index, enemy] of game.enemies.entries()) {
                    enemy.x = game.player.x + 19;
                    enemy.y = game.player.y + index * 24;
                    enemy.recovery = index * .5;
                    enemy.hp = 200;
                    enemy.slow = 2;
                }
                game.augments.set('유리날개', 1);
                const observed = new Set();
                for (let step = 0; step < 110; step++) {
                    game.update(1 / 120, step === 0 ? { [channel]: true } : {});
                    for (const effect of game.effects) {
                        if (observed.has(effect)) continue;
                        observed.add(effect);
                        // Fresh copies emulate repeated occurrences of the same recipe.
                        for (let occurrence = 0; occurrence < 8; occurrence++) {
                            drawEffect({ ...effect });
                        }
                    }
                }
            }
        }
        game = new MoltGame('엔지니어');
        game.update(1/60, { dodge: true });
        game.effects.forEach(effect => drawEffect(effect));

        lead.value = '검사';
        game.phase = 'lost';
        start();
        game.player.hp = 25;
        game.xp = game.nextXP;
        game.update(1/60, {});
        game.choose(game.cards.indexOf('응급 회복'));
        for (const effect of game.effects) {
            for (let occurrence = 0; occurrence < 4; occurrence++) drawEffect({ ...effect });
        }
    `);
    evaluate(`
        // Deliberate route, visual clock, and combat-state fixture for long-lived ambient motifs.
        game = new MoltGame('드루이드');
        game.haste = 2;
        ['stun', 'poison', 'slow'].forEach((timer, index) => {
            const enemy = game.enemies[index];
            Object.assign(enemy, { x: game.player.x + 14 + index * 7, y: game.player.y, hp: 40 });
            enemy[timer] = 2;
        });
        render();
        game.boss = { phase: 3, hp: 300, maxHP: 300, x: 150, y: 60 };
        for (let frame = 1; frame <= 365; frame++) {
            game.time = .25 * frame;
            game.siteIndex = Math.min(3, Math.floor(frame / 76)) * 4;
            const site = game.world.sites[game.siteIndex];
            Object.assign(game.player, { x: site.x, y: site.y });
            Object.assign(game.boss, { x: site.x + 50, y: site.y - 35 });
            if (frame % 4 === 0) game.kills++;
            if (frame % 9 === 0) game.player.hp--;
            if (frame % 30 === 0 && game.level < game.maxLevel) game.level++;
            game.effects = [];
            const point = { x: site.x - 45, y: site.y - 35 };
            const actors = ['mite', 'beetle', 'nymph', 'boss'];
            game.effect('spawn', point, [7, 11, 12][frame % 3], .34);
            game.effect('summon', point, 14, .38);
            game.effect('death', point, 7, .45, {
                actor: { ...game.enemies[0], kind: actors[frame % 4] }
            });
            render();
        }
        game.phase = 'won';
        render(.4);
    `);
    const drawn = new Set(frames.map(frame => frame.id));
    const expectedAmbient = manifestIDs.filter(id => atmosphereGroups.includes(id.split('/')[0]));
    assert.equal(expectedAmbient.length, 92);
    assert.deepEqual(expectedAmbient.filter(id => !drawn.has(id)), [], 'unseen atmosphere IDs');
    assert.deepEqual(manifestIDs.filter(id => !drawn.has(id)), [], 'unseen catalog IDs');
});

test('the camera follows the hunter and clamps to the continuous forest bounds', () => {
    const { evaluate } = makeHarness();
    evaluate(`
        const forestBounds = { width: 4320, height: 540 };
        const samples = [[240, 270], [500, 310], [4300, 535]];
        globalThis.cameraSamples = samples.map(([x, y]) => (
            followCamera(forestBounds, { x, y })
        ));
    `);
    assert.equal(evaluate('JSON.stringify(cameraSamples)'), JSON.stringify([
        { x: 0, y: 135, width: 480, height: 270 },
        { x: 260, y: 175, width: 480, height: 270 },
        { x: 3840, y: 270, width: 480, height: 270 }
    ]));
});


test('choosing each named augment draws a distinct sprite and its confirmed rank', () => {
    const { frames, primitives, evaluate, context } = makeHarness({ trace: true });
    const names = ['사냥 감각', '가벼운 발', '응급 회복', '곧은 칼날', '전투 준비', '유리날개',
        '새벽 걸음', '갑각 외투', '상처 봉합', '긴 손잡이', '균열 추적', '별빛 잔재'];
    const motifs = new Set();
    for (const name of names) {
        context.chosen = name;
        frames.length = primitives.length = 0;
        evaluate(`
            game = new MoltGame('검사');
            game.glasswingHunted = true;
            game.xp = game.nextXP;
            game.update(1 / 120);
            game.cards = [chosen];
            if (!game.choose(0)) throw new Error('Unselectable augment ' + chosen);
            drawEffect(game.effects.find(effect => effect.kind === 'augment'), 0);
        `);
        assert.equal(frames.length, 1, name);
        assert.ok(primitives.some(([method, label]) =>
            method === 'fillText' && label === `${name} · 1단계`
        ), name);
        if (name === '긴 손잡이') assert.equal(frames[0].id, 'pickups/loot-beam');
        motifs.add(frames[0].id);
    }
    assert.equal(motifs.size, names.length);
});

test('world landmarks stay in their zones and the nest shows a portal after clearing sites', () => {
    const { frames, primitives, context, evaluate } = makeHarness({ trace: true });
    evaluate(`game = new MoltGame('검사');`);
    const samples = [
        [186, 295, 'fire/campfire'], [1450, 220, 'water/waterfall'],
        [1648, 342, 'critters/slime'], [1922, 176, 'water/geyser'],
        [2490, 228, 'lightning/plasma-ball'], [2723, 306, 'scifi/energy-core'],
        [3290, 97, 'scifi/hologram'], [3870, 101, 'critters/flying-skull']
    ];
    for (const [x, y, id] of samples) {
        frames.length = 0;
        Object.assign(context, { sceneX: x, sceneY: y });
        evaluate(`
            Object.assign(game.player, { x: sceneX, y: sceneY });
            render();
        `);
        assert.ok(frames.some(frame => frame.id === id && frame.size >= 60), id);
        if (id !== 'fire/campfire') {
            assert.ok(!frames.some(frame => frame.id === 'fire/campfire' && frame.size >= 60));
        }
    }
    primitives.length = frames.length = 0;
    evaluate(`
        Object.assign(game.player, { x: game.world.nest.x, y: game.world.nest.y });
        render();
    `);
    assert.ok(!frames.some(frame => frame.id === 'arcane/portal'));
    assert.ok(primitives.some(([method, label]) =>
        method === 'fillText' && label.startsWith('버섯 그늘 · ')
    ));
    evaluate(`game.siteIndex = game.world.sites.length; render();`);
    assert.ok(frames.some(frame => frame.id === 'arcane/portal' && frame.size >= 80));
});


test('reference summons, tornadoes, void orb and spell charge follow live technique events', () => {
    const { frames, evaluate, context } = makeHarness();
    const samples = [
        ['포격수', 'r', 'fire/fire-tornado'],
        ['변신술사', 'w', 'nature/tornado'],
        ['비전술사', 'w', 'arcane/spell-charge'],
        ['비전술사', 'e', 'shadow/void-orb'],
        ['사령술사', 'special', 'shadow/necro-skulls']
    ];
    for (const [job, slot, id] of samples) {
        Object.assign(context, { job, slot });
        frames.length = 0;
        evaluate(`
            game = new MoltGame(job);
            game.enemies = [];
            game.update(1 / 60, { [slot]: true });
            for (let frame = 0; frame < 44; frame++) {
                game.effects.forEach(effect => drawEffect(effect));
                game.update(1 / 120, {});
            }
        `);
        assert.ok(frames.some(frame => frame.id === id && frame.size >= 40), id);
        assert.ok(!frames.some(frame => frame.id.startsWith('impacts/')), id);
    }
});

test('confirmed augment ranks evolve the hunter at 1, 4 and 8, and a new run resets it', () => {
    const { evaluate, preference, primitives } = makeHarness({ trace: true });
    evaluate(`
        start();
        function confirmRank() {
            game.pendingAugments++;
            game.cards = ['사냥 감각'];
            if (!game.choose(0)) throw new Error('Expected a confirmed augment');
        }
    `);
    const stage = () => evaluate('MoltEvolution.stage(MoltEvolution.appliedRanks(game.augments))');
    assert.equal(stage(), 0);
    evaluate('game.pendingAugments = 8;');
    assert.equal(stage(), 0, 'pending choices do not change the silhouette');
    const paintShell = age => {
        primitives.length = 0;
        evaluate(`drawEffect(game.effects.findLast(effect => effect.kind === 'augment'), ${age});`);
        return primitives.filter(([method, width]) => method === 'scale' && Math.abs(width) === 1);
    };
    for (const [index, expected] of [1, 1, 1, 2, 2, 2, 2, 3].entries()) {
        evaluate('confirmRank();');
        assert.equal(stage(), expected, `after ${index + 1} confirmed ranks`);
        const threshold = [0, 3, 7].includes(index);
        assert.equal(paintShell(0).length, threshold ? 2 : 0, 'shell peels only on a threshold');
        if (!threshold) continue;
        assert.equal(paintShell(.52).length, 0, 'the shell effect clears before its label');
        preference.matches = true;
        assert.deepEqual(paintShell(0), paintShell(.3), 'reduced motion keeps a static shell cue');
        preference.matches = false;
    }
    evaluate('start();');
    assert.equal(stage(), 0);
    evaluate(`game.augments.set('긴 손잡이', 2); game.augments.set('사냥 감각', 2);`);
    assert.equal(stage(), 2, 'sums ranks across different augments');
});

test('each job draws a distinct silhouette and evolving weapon geometry with reduced motion', () => {
    const { primitives, frames, preference, context, evaluate } = makeHarness({ trace: true });
    preference.matches = true;
    evaluate('start();');
    const silhouettes = new Set();
    const takeGeometry = code => {
        primitives.length = frames.length = 0;
        evaluate(code);
        return JSON.stringify(primitives.filter(([method]) =>
            ['fillRect', 'moveTo', 'lineTo'].includes(method)
        ));
    };
    for (const job of evaluate('jobNames')) {
        context.job = job;
        for (const [index, ranks] of [0, 1, 4, 8].entries()) {
            context.ranks = ranks;
            evaluate(`
                game = new MoltGame(job);
                if (ranks) game.augments.set('사냥 감각', ranks);
            `);
            const geometry = takeGeometry('drawHunter(game.player, game.time, 0);');
            if (index) silhouettes.add(geometry);
        }
        for (const slot of ['attack', 'special', 'w', 'e', 'r']) {
            context.slot = slot;
            const stages = new Set();
            for (const ranks of [0, 1, 4, 8]) {
                context.ranks = ranks;
                const geometry = takeGeometry(`
                    game = new MoltGame(job);
                    if (ranks) game.augments.set('사냥 감각', ranks);
                    game.enemies = [];
                    game.update(1 / 60, { [slot]: true });
                    if (slot === 'r') for (let step = 0; step < 60; step++) game.update(1 / 120);
                    if (game.effects.some(effect => effect.kind === 'hit')) {
                        throw new Error(job + ' ' + slot + ' painted damage into an empty arena');
                    }
                    game.effects.forEach(effect => drawEffect(effect));
                `);
                assert.ok(frames.length, `${job} ${slot} keeps its PixelFX artwork`);
                stages.add(geometry);
            }
            assert.equal(stages.size, 4, `${job} ${slot} geometry changes at each evolution`);
        }
    }
    assert.equal(silhouettes.size, 19 * 3, 'every evolved silhouette has unique geometry');
});

test('all 57 QWE keys produce distinct local depth cues in an empty fight', () => {
    const harness = makeHarness({ trace: true });
    const { context, evaluate, primitives } = harness;
    const keys = [['KeyQ', 'special'], ['KeyW', 'w'], ['KeyE', 'e']];
    const signatures = new Set();
    for (const job of evaluate('jobNames')) {
        for (const [key, slot] of keys) {
            context.activeJob = job;
            context.activeSlot = slot;
            evaluate('lead.value = activeJob; start(); game.enemies = []; tick(0);');
            fireKey(harness, key);
            primitives.length = 0;
            evaluate('tick(16);');
            assert.ok(evaluate('globalThis.MoltSkillFX'), 'the bundle loads the QWE renderer');
            const signature = evaluate(`JSON.stringify(MoltSkillFX.prepare(game,
                followCamera(game.world, game.player), 0, false, 0).solids.map(({ points }) =>
                points.map(point => point.map(Math.round))))`);
            assert.notEqual(signature, '[]', `${job} ${slot}`);
            assert.ok(!signature.includes('null'), `${job} ${slot} has finite geometry`);
            assert.ok(evaluate(`game.effects.some(effect => effect.slot === activeSlot &&
                effect.kind !== 'cast' && effect.kind !== 'hit')`), `${job} ${slot} release`);
            assert.ok(!evaluate("game.effects.some(effect => effect.kind === 'hit')"),
                `${job} ${slot} must not invent a hit`);
            assert.ok(primitives.some(([method]) => method === 'closePath'), `${job} ${slot}`);
            signatures.add(signature);
        }
    }
    assert.equal(signatures.size, 57);
});

function watchSkills({ context, evaluate, primitives }) {
    context.markSkill = (type, depth) => primitives.push([type, depth]);
    evaluate(`
        const originalDrawSolid = MoltSkillFX.drawSolid;
        MoltSkillFX.drawSolid = (ctx, part) => {
            markSkill('skill-solid', part.depth);
            originalDrawSolid(ctx, part);
        };
        const originalDrawGround = MoltSkillFX.drawGround;
        MoltSkillFX.drawGround = (ctx, frame) => {
            if (frame.ground.length) markSkill('skill-ground', frame.ground.length);
            originalDrawGround(ctx, frame);
        };
        const originalHunter = drawHunter;
        drawHunter = (...args) => {
            markSkill('skill-hunter', args[0].y);
            originalHunter(...args);
        };
        const currentSkills = (still = reducedMotion.matches, age = 0) => MoltSkillFX.prepare(
            game, followCamera(game.world, game.player), hunterStage(), still, age
        );
    `);
    return (expression) => JSON.parse(evaluate(`JSON.stringify(${expression})`));
}

test('QWE shadows and solids bracket the hunter and respect pause, evolution and reduced motion', () => {
    const harness = makeHarness({ trace: true });
    const { evaluate, primitives, preference } = harness;
    const snapshot = watchSkills(harness);
    evaluate("lead.value = '검사'; start(); game.enemies = []; tick(0);");
    fireKey(harness, 'KeyW');
    primitives.length = 0;
    evaluate('tick(16);');
    const behind = primitives.findIndex(([method]) => method === 'skill-solid');
    const hunter = primitives.findIndex(([method]) => method === 'skill-hunter');
    const inFront = primitives.findLastIndex(([method]) => method === 'skill-solid');
    const ground = primitives.findIndex(([method]) => method === 'skill-ground');
    assert.ok(ground >= 0 && ground < behind && behind < hunter && hunter < inFront);
    assert.ok(primitives[behind][1] < primitives[hunter][1]);
    assert.ok(primitives[inFront][1] > primitives[hunter][1]);
    const original = snapshot('currentSkills().solids');
    evaluate("game.augments.set('사냥 감각', 8);");
    const evolved = snapshot('currentSkills().solids');
    assert.notDeepEqual(evolved, original);
    const motionTime = evaluate('game.time');
    evaluate('augmentPanel.hidden = true;');
    fireKey(harness, 'Escape');
    evaluate('tick(240); redrawPausedArena();');
    assert.equal(evaluate('game.time'), motionTime);
    assert.deepEqual(snapshot('currentSkills().solids'), evolved);

    preference.matches = true;
    const reduced = snapshot('currentSkills().solids');
    assert.ok(reduced.length && reduced.length < evolved.length);
    assert.deepEqual(
        snapshot('currentSkills(true, .037).solids.map(part => part.points)'),
        reduced.map(part => part.points)
    );
    assert.deepEqual(snapshot('currentSkills(true, .46).solids'), []);
    evaluate('start();');
    assert.deepEqual(snapshot('currentSkills().ground'), []);
    assert.deepEqual(snapshot('currentSkills().solids'), []);
});

test('QWE retains concurrent guard, healing, attack and teleport event anchors', () => {
    const harness = makeHarness();
    const { evaluate } = harness;
    const snapshot = watchSkills(harness);
    evaluate(`lead.value = '성기사'; start(); game.enemies = []; game.player.hp -= 20;
        tick(0);`);
    for (const code of ['KeyQ', 'KeyW', 'KeyE']) fireKey(harness, code);
    evaluate('tick(16);');
    const supports = '[...currentSkills().effects].map(({ slot, kind }) => [slot, kind])';
    assert.deepEqual(snapshot(supports), [
        ['special', 'shield'], ['w', 'heal'], ['w', 'zone'], ['e', 'dodge'], ['e', 'swing']
    ]);
    assert.equal(evaluate('game.player.maxHP - game.player.hp'), 7);
    assert.ok(evaluate('game.player.shield > 0'));

    evaluate("lead.value = '검사'; start(); game.enemies = []; tick(0);");
    fireKey(harness, 'KeyQ');
    evaluate('tick(16);');
    assert.deepEqual(snapshot(supports), [['special', 'shield']]);
    evaluate('game.hurtPlayer(15, { x: game.player.x + 25, y: game.player.y });');
    assert.deepEqual(snapshot(supports), [['special', 'block'], ['special', 'swing']]);
    assert.equal(evaluate('game.player.hp'), evaluate('game.player.maxHP'));

    evaluate(`lead.value = '비전술사'; start(); game.enemies = [];
        game.portal = { x: game.player.x + 65, y: game.player.y - 45 }; tick(0);`);
    fireKey(harness, 'KeyQ');
    evaluate('tick(16);');
    const doors = snapshot(`[...currentSkills().effects].filter(effect => effect.kind === 'portal')
        .map(({ variant, x, y }) => [variant, x, y])`);
    assert.deepEqual(doors.map(([variant]) => variant), ['entry', 'exit']);
    assert.deepEqual(doors[1].slice(1), snapshot('[game.player.x, game.player.y]'));
    const ground = snapshot('currentSkills().ground');
    for (const [, x, y] of doors) assert.ok(ground.some(shadow => shadow.x === x && shadow.y === y));
});

test('lob shadows follow flight, then depth effects land and deploy at engine positions', () => {
    const harness = makeHarness();
    const { evaluate } = harness;
    const snapshot = watchSkills(harness);
    evaluate("lead.value = '포격수'; start(); game.enemies = []; tick(0);");
    fireKey(harness, 'KeyQ');
    evaluate('tick(16);');
    const launch = snapshot("[...currentSkills().effects].find(effect => effect.kind === 'launch')");
    assert.ok(launch.x !== launch.toX || launch.y !== launch.toY);
    assert.deepEqual(snapshot('currentSkills().ground.map(({ x, y }) => [x, y])'),
        [[launch.x, launch.y]]);

    evaluate('for (let now = 32; now <= 272; now += 16) tick(now);');
    const [airborne] = snapshot('currentSkills().ground');
    assert.ok(airborne.x > launch.x && airborne.x < launch.toX);
    assert.ok(airborne.alpha < .7, 'the high projectile has a weaker contact shadow');
    assert.ok(evaluate("!game.effects.some(effect => effect.kind === 'zone')"));
    evaluate('for (let now = 288; now <= 576; now += 16) tick(now);');
    const zone = snapshot("[...currentSkills().effects].find(effect => effect.kind === 'zone')");
    assert.deepEqual([zone.x, zone.y], [launch.toX, launch.toY]);
    assert.ok(snapshot('currentSkills().ground').some(({ x, y }) => x === zone.x && y === zone.y));

    fireKey(harness, 'KeyE');
    evaluate('tick(592);');
    const mine = snapshot("[...currentSkills().effects].find(effect => effect.kind === 'install')");
    assert.notDeepEqual([mine.x, mine.y], snapshot('[game.player.x, game.player.y]'));
    evaluate('for (let now = 608; now <= 1072; now += 16) tick(now);');
    assert.ok(evaluate("[...currentSkills().effects].some(effect => effect.kind === 'install')"));
    evaluate('for (let now = 1088; now <= 1120; now += 16) tick(now);');
    const detonation = snapshot(`[...currentSkills().effects].find(effect =>
        effect.slot === 'e' && effect.kind === 'zone')`);
    assert.deepEqual([detonation.x, detonation.y], [mine.x, mine.y]);
    assert.ok(evaluate("!game.effects.some(effect => effect.kind === 'install')"));
});

// MARK: - Brood enemies, boss molt, camera shake, seed and resonance text

const broodHarness = options => {
    const harness = makeHarness(options);
    harness.evaluate(`
        game = new MoltGame('해머 전사');
        broodSheet.naturalWidth = 128;
        broodSheet.naturalHeight = 96;
        var broodDraws = [];
        const sheetDraw = ctx.drawImage;
        ctx.drawImage = function (image, ...args) {
            if (image === broodSheet) broodDraws.push({ args, filter: ctx.filter });
            return sheetDraw.call(this, image, ...args);
        };
    `);
    return harness;
};

const broodEnemy = (kind, attack = null, extra = {}) => JSON.stringify({
    kind, x: 200, y: 140, hp: 20, maxHP: 20, elite: false, flash: 0, stun: 0, slow: 0,
    attack, exposed: 0, warded: 0, facing: 0, ...extra
});

const cameraOf = evaluate => JSON.parse(
    evaluate('JSON.stringify(followCamera(game.world, game.player))'));

const drawBrood = (evaluate, enemy) => {
    evaluate(`broodDraws.length = 0; drawCreeper(${enemy}, 1);`);
    return evaluate('broodDraws.map(({ args, filter }) => ({ row: args[1], filter }))');
};

const cameraTranslate = primitives => {
    const start = primitives.findIndex(([method]) => method === 'setTransform');
    return primitives.slice(start).find(([method]) => method === 'translate').slice(1);
};

test('new enemy effects ignore their hit shape', () => {
    const { frames, primitives, context, evaluate } = makeHarness({ trace: true });
    evaluate(`game = new MoltGame('해머 전사');`);
    for (const kind of ['spit', 'shard', 'burst', 'molt', 'leap', 'whip']) {
        context.effectFixture = {
            kind, x: 240, y: 158, angle: .4, color: '#c2f292', duration: .4, remaining: .25
        };
        const render = (radius, width) => {
            primitives.length = frames.length = 0;
            Object.assign(context.effectFixture, { radius, width });
            evaluate('drawEffect(effectFixture)');
            return [...primitives, ...frames];
        };
        const wide = render(180, 2.7);
        assert.ok(wide.length > 0, `${kind} draws something`);
        assert.deepEqual(wide, render(30, .5), kind);
    }
});

test('new brood kinds draw from the existing sheet with their own tint', () => {
    const { evaluate } = broodHarness();
    const filters = {};
    for (const kind of ['mite', 'spitter', 'burster', 'warder', 'hopper', 'lasher']) {
        const draws = drawBrood(evaluate, broodEnemy(kind));
        assert.equal(draws.length, 1, `${kind} draws the sheet once`);
        assert.equal(draws[0].row, ['warder', 'lasher'].includes(kind) ? 48 : 0, kind);
        filters[kind] = draws[0].filter;
    }
    const elite = drawBrood(evaluate, broodEnemy('mite', null, { elite: true }))[0].filter;
    const tints = [filters.spitter, filters.burster, filters.warder,
        filters.hopper, filters.lasher];
    assert.equal(new Set([...tints, elite]).size, 6, 'five kinds and the elite differ');
    assert.ok(tints.every(tint => tint && tint !== filters.mite));
    evaluate(`broodDraws.length = 0; drawPod(${broodEnemy('pod', null, { hatching: 0 })}, 1);`);
    assert.equal(evaluate('broodDraws.length'), 0, 'the pod never touches the brood sheet');
});

test('reduced motion removes shake and brood flicker but keeps the cue', () => {
    const { primitives, preference, evaluate } = broodHarness({ trace: true });
    preference.matches = true;
    evaluate('start(); game.enemies = []; tick(0);');
    for (const [steps, strength] of [[7, .3], [9, .5], [19, .8]]) {
        evaluate(`game.impact(${steps}, ${strength}, 0); tick(16);`);
        primitives.length = 0;
        evaluate('render();');
        const camera = cameraOf(evaluate);
        const [x, y] = cameraTranslate(primitives);
        assert.ok(x === -camera.x && y === -camera.y, `strength ${strength}`);
    }
    const fuse = remaining => ({ remaining, duration: .6, angle: 0, kind: 'burst' });
    const filters = [.5, .2].map(remaining => {
        return drawBrood(evaluate, broodEnemy('burster', fuse(remaining)))[0].filter;
    });
    assert.equal(filters[0], filters[1], 'the fuse holds one tint');
    assert.ok(filters[0].includes('brightness'), 'the fuse stays lit');
    primitives.length = 0;
    const spit = { remaining: .2, duration: .6, angle: 0, kind: 'spit' };
    evaluate(`drawCreeper(${broodEnemy('spitter', spit)}, 1);`);
    assert.ok(primitives.some(([method, ...args]) => method === 'fillRect' &&
        args[0] === 208 && args[1] === 130 && args[2] === 1 && args[3] === 1), 'glint pixel');
});

test('camera shake stays within four pixels and settles', () => {
    const { primitives, evaluate } = broodHarness({ trace: true });
    evaluate('start(); augmentPanel.hidden = true; game.enemies = []; tick(0);');
    const offset = () => {
        primitives.length = 0;
        evaluate('render();');
        const camera = cameraOf(evaluate);
        const [x, y] = cameraTranslate(primitives);
        return [x + camera.x, y + camera.y];
    };
    const before = evaluate(`JSON.stringify(followCamera(game.world, game.player))`);
    evaluate('game.impact(19, .8, 0); tick(16);');
    const [shakeX, shakeY] = offset();
    assert.ok(Number.isInteger(shakeX) && Number.isInteger(shakeY));
    assert.ok(Math.abs(shakeX) <= 4 && Math.abs(shakeY) <= 4);
    assert.ok(Math.abs(shakeX) + Math.abs(shakeY) > 0, 'the molt frame moves the view');
    assert.equal(evaluate(`JSON.stringify(followCamera(game.world, game.player))`), before);
    evaluate('tick(316);');
    const [settledX, settledY] = offset();
    assert.ok(settledX === 0 && settledY === 0, 'settled after 0.3 s');
    evaluate('game.impact(19, .8, 0); tick(332); pause();');
    const [pausedX, pausedY] = offset();
    assert.ok(pausedX === 0 && pausedY === 0, 'paused redraw');
    assert.equal(evaluate(`JSON.stringify(followCamera(game.world, game.player))`), before);
});

test('the elementalist aid label stays 얼음창 while its special is 연쇄 번개', () => {
    const { evaluate } = makeHarness();
    evaluate(`lead.value = '해머 전사'; aid.value = '원소술사'; start();`);
    assert.equal(evaluate(`byId('aidControl').textContent`), '얼음창');
    evaluate(`lead.value = '원소술사'; aid.value = ''; start();`);
    assert.equal(evaluate(`techniqueButtons.get('special').name.textContent`), '연쇄 번개');
});

test('the result shows the seed only for seeded expeditions', () => {
    const { evaluate } = makeHarness();
    evaluate(`start(); augmentPanel.contains = () => false;`);
    evaluate(`game.phase = 'won'; showOverlay('won');`);
    assert.equal(evaluate('game.seed'), null);
    assert.equal(evaluate(`byId('overlaySeedRow').hidden`), true);
    evaluate(`modal = null; game.seed = 0x7EA; showOverlay('won');`);
    assert.equal(evaluate(`byId('overlaySeedRow').hidden`), false);
    assert.equal(evaluate(`byId('overlaySeed').textContent`), '000007EA');
});

test('resonance text appears on a card and in the result list', () => {
    const { context, evaluate } = makeHarness();
    evaluate(`start(); augmentPanel.contains = () => false; augmentPanel.hidden = true;`);
    const { getContext } = context.document.createElement();
    const node = () => {
        const item = {
            children: [], textContent: '', className: '', dataset: {}, style: {}, getContext,
            width: 480, height: 270,
            setAttribute() {}, addEventListener() {}, focus() {},
            append(...children) { item.children.push(...children); },
            replaceChildren(...children) { item.children = children; }
        };
        return item;
    };
    const texts = item => [String(item.textContent), ...(item.children ?? []).flatMap(texts)];
    context.document.createElement = node;
    evaluate(`
        game.augments.set('사냥 감각', 3);
        game.augments.set('유리날개', 3);
        game.pendingAugments = 1;
        game.cards = ['유리날개', '응급 회복', '사냥 감각'];
        game.cardDescriptions = game.cards.map(name => game.describeAugment(name));
        for (const id of ['cards', 'augmentRanks']) {
            const holder = byId(id);
            holder.children = [];
            holder.append = (...children) => holder.children.push(...children);
            holder.replaceChildren = (...children) => { holder.children = children; };
        }
        toggleAugments();
    `);
    const cards = evaluate(`byId('cards')`).children.map(texts);
    assert.ok(cards[0].includes('공명 발동 · 겹날개 — 반복 피해 +12%p'));
    assert.ok(cards[2].includes('공명 발동 · 겹날개 — 반복 피해 +12%p'));
    assert.ok(!cards[1].some(text => text.includes('공명')), 'unrelated card');
    evaluate(`closeAugments(false); showOverlay('won');`);
    const list = evaluate(`byId('augmentRanks')`).children.map(texts).flat();
    assert.ok(list.includes('공명 · 겹날개'));
});

test('the boss banner names the molt', () => {
    const { evaluate } = makeHarness();
    evaluate(`
        start();
        game.boss = { phase: 2, hp: 300, maxHP: 300, x: 150, y: 60, molt: 1 };
        render();
    `);
    assert.equal(evaluate(`byId('bossPhase').textContent`), '탈피 중 · 약점 노출');
    evaluate('game.boss.molt = 0; render();');
    assert.equal(evaluate(`byId('bossPhase').textContent`), '2단계 · 도약 돌진');
});

// MARK: - Round 2 silhouette slots, immersion feedback and brood identity

const styleForms = () => {
    const table = script('molt-fx-skills.js');
    const forms = new Map();
    let job = null;
    for (const row of table.slice(table.indexOf('const styles = {')).split('\n')) {
        if (row === '    };') break;
        const name = row.match(/^        "(.+)": \[$/);
        if (name) forms.set(job = name[1], []);
        const form = row.match(/^            \["(\w+)"/);
        if (form) forms.get(job).push(form[1]);
    }
    return forms;
};

const expectedForms = {
    '검사': ['parry', 'blade', 'pommel', 'cut', 'crescent'],
    '암살자': ['shade', 'veil', 'dagger', 'stab', 'eclipse'],
    '창술사': ['spearSweep', 'spear', 'pin', 'lance', 'skewer'],
    '격투가': ['uppercut', 'shoulder', 'trip', 'jab', 'flurry'],
    '해머 전사': ['slam', 'bastion', 'hammer', 'maul', 'quake'],
    '거너': ['round', 'recoil', 'slug', 'pellet', 'barrage'],
    '궁수': ['needle', 'fletch', 'snare', 'shaft', 'rain'],
    '포격수': ['shell', 'chaff', 'mine', 'lob', 'salvo'],
    '원소술사': ['lightning', 'ice', 'ember', 'frostBolt', 'tempest'],
    '비전술사': ['portal', 'beam', 'void', 'mote', 'rift'],
    '성기사': ['sanctuary', 'blessing', 'shieldRam', 'mace', 'judgment'],
    '사령술사': ['spirit', 'tether', 'soul', 'wisp', 'legion'],
    '드루이드': ['roots', 'thorns', 'vines', 'sprout', 'grove'],
    '연금술사': ['venom', 'mist', 'flask', 'dram', 'miasma'],
    '엔지니어': ['coil', 'pressure', 'discharge', 'rivet', 'overload'],
    '낫술사': ['reap', 'scytheBack', 'moon', 'sickle', 'harvest'],
    '채찍술사': ['hook', 'chain', 'lash', 'crack', 'maelstrom'],
    '원반 사냥꾼': ['disc', 'crossDisc', 'orbit', 'chakram', 'cyclone'],
    '변신술사': ['pounce', 'mane', 'claws', 'rake', 'savage']
};

const silhouette = ({ context, evaluate }, job, slot, patch = '') => {
    context.activeJob = job;
    context.activeSlot = slot;
    return evaluate(`JSON.stringify((() => {
        game = new MoltGame(activeJob);
        game.enemies = [];
        const shape = () => {
            ${patch}
            const frame = MoltSkillFX.prepare(game,
                followCamera(game.world, game.player), 0, false, 0);
            return [frame.solids, frame.ground].map(parts => parts.map(part => (
                [part.depth, part.x, part.y, part.alpha, part.points]
            )));
        };
        game.update(1 / 60, { [activeSlot]: true });
        let parts = shape();
        for (let step = 0; step < 48 && !parts[0].length && !parts[1].length; step++) {
            game.update(1 / 60, {});
            parts = shape();
        }
        return parts;
    })())`);
};

test('every job carries five silhouette forms and keeps its QWE trio', () => {
    const forms = styleForms();
    assert.equal(forms.size, 19);
    assert.deepEqual(Object.fromEntries(forms), expectedForms);
    const names = [...forms.values()].flat();
    assert.equal(names.length, 19 * 5);
    assert.equal(new Set(names).size, 95, 'every form name is its own');
});

test('the attack and ultimate slots add 38 silhouettes of their own', () => {
    const harness = makeHarness();
    const newcomers = new Set();
    for (const [job, forms] of styleForms()) {
        const shapes = ['special', 'w', 'e', 'attack', 'r'].map(slot => (
            silhouette(harness, job, slot)
        ));
        for (const [index, shape] of shapes.entries()) {
            assert.notEqual(shape, '[[],[]]', `${job} ${forms[index]} draws nothing`);
        }
        assert.equal(new Set(shapes).size, 5, `${job} draws each slot differently`);
        newcomers.add(shapes[3]).add(shapes[4]);
    }
    assert.equal(newcomers.size, 38);
});

test('a silhouette never follows an effect from an unequipped job', () => {
    const harness = makeHarness();
    assert.notEqual(silhouette(harness, '검사', 'attack'), '[[],[]]');
    assert.equal(silhouette(harness, '검사', 'attack',
        "for (const effect of game.effects) effect.job = '변신술사';"), '[[],[]]');
});

test('the immersion passes cap numbers, telegraphs and status marks', () => {
    const { evaluate, frames, primitives, preference } = makeHarness({ trace: true });
    evaluate(`
        start();
        game.enemies = [];
        const cues = ['burst', 'leap', 'charge', 'whip', 'spit', 'gore'];
        const timers = ['stun', 'poison', 'slow', 'exposed', 'mark'];
        cues.forEach((cue, index) => game.enemies.push({
            kind: 'mite', x: game.player.x + 10 + index, y: game.player.y, hp: 10, maxHP: 10,
            radius: 8, attack: { kind: cue, duration: .5, remaining: .3, sequence: 1 }
        }));
        for (let index = 0; index < 10; index++) {
            const enemy = { kind: 'mite', x: game.player.x - 10 - index, y: game.player.y,
                hp: 10, maxHP: 10, radius: 8 };
            enemy[timers[index % timers.length]] = 2;
            game.enemies.push(enemy);
        }
        game.numbers = Array.from({ length: 20 }, (ignored, index) => ({
            x: game.player.x, y: game.player.y - 10, amount: index + 1,
            kind: 'damage', age: .1, life: .6
        }));
    `);
    const counts = () => {
        frames.length = primitives.length = 0;
        evaluate('drawOverhead(followCamera(game.world, game.player), 1); drawNumbers();');
        const ids = frames.map(frame => frame.id);
        return [
            primitives.filter(([method]) => method === 'strokeText').length,
            ids.filter(id => id === 'ui/exclamation').length,
            ids.filter(id => id.startsWith('status/')).length
        ];
    };
    assert.deepEqual(counts(), [12, 3, 6]);
    preference.matches = true;
    assert.deepEqual(counts(), [6, 3, 4]);
});

const finishSheets = [
    ['검사', 'swing', 'melee/double-slash'],
    ['암살자', 'swing', 'melee/thrust'],
    ['창술사', 'shot', 'melee/dagger-flurry'],
    ['격투가', 'swing', 'melee/heavy-cleave'],
    ['해머 전사', 'swing', 'melee/spin-slash'],
    ['거너', 'release', 'projectiles/muzzle-shotgun'],
    ['궁수', 'hit', 'impacts/crit-hit'],
    ['포격수', 'zone', 'explosions/grenade'],
    ['원소술사', 'shot', 'ice/ice-lance'],
    ['원소술사', 'hit', 'ice/ice-spikes'],
    ['비전술사', 'shot', 'arcane/arcane-missiles'],
    ['성기사', 'hit', 'holy/holy-pillar'],
    ['사령술사', 'shot', 'fire/spirit-flame'],
    ['드루이드', 'zone', 'nature/thorns'],
    ['연금술사', 'zone', 'nature/spore-burst'],
    ['엔지니어', 'shot', 'projectiles/plasma-shot'],
    ['낫술사', 'swing', 'melee/heavy-cleave'],
    ['채찍술사', 'shot', 'nature/vine-whip'],
    ['원반 사냥꾼', 'hit', 'arcane/mana-burst'],
    ['변신술사', 'hit', 'impacts/hit-spark']
];

test('only the finishing blow of a chain paints its own sheet', () => {
    const { frames, evaluate, context } = makeHarness();
    evaluate(`game = new MoltGame('검사');`);
    const resolve = (job, kind, variant) => {
        frames.length = 0;
        context.chainFixture = {
            kind, job, channel: 'attack', variant, duration: .4, remaining: .2
        };
        evaluate(`MoltFX.combat(ctx, chainFixture, .5,
            { run: game, size: 20, x: 240, y: 158 })`);
        return frames.map(frame => frame.id).join();
    };
    for (const [job, kind, sheet] of finishSheets) {
        assert.equal(resolve(job, kind, 'finish'), sheet, `${job} ${kind} finish`);
        const opens = new Set([0, 1, 2].map(() => resolve(job, kind, 'open')));
        assert.ok(opens.size > 1 || !opens.has(sheet), `${job} ${kind} open`);
    }
});

const broodParts = (harness, enemy) => {
    const { evaluate, primitives } = harness;
    primitives.length = 0;
    evaluate(`broodParts(${enemy}, 1, 0, false, false);`);
    return primitives
        .filter(([method]) => ['moveTo', 'lineTo', 'fillRect', 'ellipse'].includes(method))
        .map(([method, ...args]) => [method, ...args.slice(0, 4)]);
};

const expectedParts = {
    mite: [['moveTo', 10, -8], ['lineTo', 13, -12], ['moveTo', 11, -7], ['lineTo', 15, -10],
        ['fillRect', -6, 1, 1, 2], ['fillRect', -1, 1, 1, 2], ['fillRect', 4, 1, 1, 2]],
    beetle: [['moveTo', 9, -8], ['lineTo', 16, -13], ['lineTo', 17, -11], ['lineTo', 12, -5],
        ['moveTo', 10, -8], ['lineTo', 16, -12], ['moveTo', -6, -9], ['lineTo', -6, -3],
        ['moveTo', -1, -9], ['lineTo', -1, -3], ['moveTo', 4, -9], ['lineTo', 4, -3]],
    spitter: [['moveTo', -11, -5], ['lineTo', -14, -9], ['lineTo', -12, -12],
        ['ellipse', -7, -7, 5, 4], ['ellipse', -7, -7, 4, 3], ['fillRect', -8, -9, 1, 1]],
    burster: [['ellipse', -5, -10, 2, 2], ['fillRect', -5, -11, 1, 1],
        ['ellipse', 0, -10, 2, 2], ['fillRect', 0, -11, 1, 1],
        ['ellipse', 5, -10, 2, 2], ['fillRect', 5, -11, 1, 1]],
    warder: [['moveTo', 7, -9], ['lineTo', 9, -17], ['moveTo', 4, -10], ['lineTo', 4, -18],
        ['fillRect', 9, -18, 1, 1], ['fillRect', 4, -19, 1, 1]],
    hopper: [['moveTo', -6, -2], ['lineTo', -11, -12], ['lineTo', -13, 1],
        ['moveTo', -6, -3], ['lineTo', -11, -11], ['moveTo', -2, -2], ['lineTo', -6, -11],
        ['lineTo', -8, 1], ['fillRect', -12, -13, 2, 2]],
    lasher: [['moveTo', -9, -4], ['lineTo', -15, -8], ['lineTo', -19, -5], ['lineTo', -22, -9],
        ['fillRect', -23, -10, 2, 2], ['fillRect', -10, -6, 2, 2]]
};

test('each brood species overpaints its own silhouette parts', () => {
    const harness = broodHarness({ trace: true });
    harness.preference.matches = true;
    const outlines = new Set();
    for (const [kind, expected] of Object.entries(expectedParts)) {
        const drawn = broodParts(harness, broodEnemy(kind));
        assert.deepEqual(drawn, expected, kind);
        outlines.add(JSON.stringify(drawn));
    }
    assert.equal(outlines.size, 7, 'no two species share an outline');
    assert.deepEqual(broodParts(harness, broodEnemy('swarmling')), [], 'unknown kinds fall back');
});

test('reduced motion freezes every new feedback pass in place', () => {
    const harness = broodHarness({ trace: true });
    const { evaluate, frames, primitives, preference } = harness;
    preference.matches = true;
    evaluate(`
        start();
        game.enemies = [{ kind: 'hopper', x: game.player.x + 14, y: game.player.y, hp: 10,
            maxHP: 10, radius: 8, stun: 2 }];
        game.numbers = [{ x: game.player.x, y: game.player.y - 8, amount: 12, kind: 'crit',
            age: .2, life: .8 }];
        game.streak = { count: 7, best: 7, idle: .4 };
        game.effects = [{ kind: 'levelup', x: game.player.x, y: game.player.y - 20,
            duration: .9, remaining: .6 }];
    `);
    const snapshot = time => {
        frames.length = primitives.length = 0;
        evaluate(`
            drawOverhead(followCamera(game.world, game.player), ${time});
            drawLevelUp();
            drawStreak(${time});
            drawNumbers();
            broodParts(game.enemies[0], ${time}, 2, false, false);
        `);
        return JSON.stringify([frames, primitives]);
    };
    assert.equal(snapshot(1), snapshot(7.3));
    assert.ok(snapshot(1).length > 200, 'the frozen pass still draws the cues');
});

test('an enemy telegraph never discloses its hit shape', () => {
    const { frames, primitives, context, evaluate } = makeHarness({ trace: true });
    evaluate(`game = new MoltGame('해머 전사');`);
    const forbidden = [180, 30, 2.7, .5, 118, 92];
    for (const kind of ['leap', 'whip']) {
        primitives.length = frames.length = 0;
        context.cueFixture = {
            kind, x: 240, y: 158, angle: .4, radius: 30, width: .5, inner: 2.7,
            duration: .4, remaining: .25, color: '#c2f292',
            landing: { x: 330, y: 158 }
        };
        evaluate('drawEffect(cueFixture)');
        const radii = primitives.flatMap(([method, ...args]) => (
            method === 'ellipse' ? [args[2], args[3]] : method === 'arc' ? [args[2]] : []
        ));
        assert.deepEqual(radii.filter(radius => forbidden.includes(radius)), [], kind);
        const near = primitives.filter(([method, ...args]) => (
            typeof args[0] === 'number' && Math.abs(args[0] - 330) <= 8 &&
            Math.abs(args[1] - 158) <= 8 && method !== 'translate'
        ));
        assert.deepEqual(near, [], `${kind} keeps away from the landing spot`);
    }
});

test('the result shows the best streak only from three kills up', () => {
    const { evaluate } = makeHarness();
    evaluate(`start(); augmentPanel.contains = () => false;`);
    const show = streak => {
        evaluate(`modal = null; game.streak = ${streak};
            game.phase = 'won'; showOverlay('won');`);
        return [evaluate(`byId('overlayStreakRow').hidden`),
            evaluate(`byId('overlayStreak').textContent`)];
    };
    const best = count => `{ count: 0, best: ${count}, idle: 0 }`;
    assert.equal(show(best(0))[0], true);
    assert.equal(show(best(2))[0], true);
    assert.deepEqual(show(best(3)), [false, '×3']);
    assert.deepEqual(show(best(12)), [false, '×12']);
    assert.equal(show('undefined')[0], true, 'a missing contract hides the row');
});

test('a status shows once, over its own enemy, and the stun outranks the rest', () => {
    const { frames, evaluate } = makeHarness();
    evaluate(`
        start();
        game.enemies = ['stun', 'poison', 'slow'].map((timer, index) => {
            const enemy = { kind: 'mite', x: game.player.x + 12 + index * 7, y: game.player.y,
                hp: 10, maxHP: 10, radius: 8 };
            enemy[timer] = 2;
            return enemy;
        });
    `);
    const sweep = pass => {
        frames.length = 0;
        evaluate(pass);
        return frames.map(frame => frame.id).filter(id => id.startsWith('status/'));
    };
    assert.deepEqual(sweep(`MoltAtmosphere.foreground(ctx, game, false, 0,
        followCamera(game.world, game.player));`), [], 'the atmosphere stopped marking brood');
    assert.deepEqual(sweep('drawOverhead(followCamera(game.world, game.player), 1);').sort(),
        ['status/poisoned', 'status/slowed', 'status/stunned']);
    evaluate(`game.enemies = [game.enemies[0]];
        Object.assign(game.enemies[0], { poison: 2, slow: 2 });`);
    assert.deepEqual(sweep('drawOverhead(followCamera(game.world, game.player), 1);'),
        ['status/stunned']);
});

test('a leaping hopper lifts its body and leaves the shadow on the ground', () => {
    const harness = broodHarness({ trace: true });
    const { evaluate, primitives, preference } = harness;
    preference.matches = true;
    const pose = attack => {
        primitives.length = 0;
        evaluate(`drawCreeper(${broodEnemy('hopper', attack)}, 1);`);
        const shadow = primitives.find(([method]) => method === 'ellipse');
        const body = primitives.find(([method]) => method === 'translate');
        return [shadow.slice(1, 3), body.slice(1, 3)];
    };
    const leap = { kind: 'leap', duration: .5, remaining: .25, sequence: 2 };
    assert.deepEqual(pose(leap), [[200, 143], [200, 132]]);
    assert.deepEqual(pose(null), [[200, 143], [200, 140]]);
});
