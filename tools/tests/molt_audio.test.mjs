import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const directory = new URL('../../UMCDesk/Features/Home/Presentation/Resources/Molt/',
    import.meta.url);
const read = name => readFileSync(new URL(name, directory), 'utf8');
const samples = read('molt-audio-samples.js');
const mixer = read('molt-audio.js');

test('the offline cue bank matches its Lumina render manifest', () => {
    const manifest = JSON.parse(read('molt-lumina-audio.json'));
    const world = {};
    runInNewContext(samples, world);
    assert.deepEqual(Object.keys(world.MoltAudioSamples), Object.keys(manifest.samples));
    for (const [name, encoded] of Object.entries(world.MoltAudioSamples)) {
        const data = Buffer.from(encoded, 'base64');
        const signature = data.toString('latin1', 0, 4);
        assert.ok(signature === 'fLaC' || signature === 'RIFF', name);
        const digest = createHash('sha256').update(data).digest('hex');
        assert.equal(digest, manifest.samples[name].sampleSHA256, name);
        assert.ok(manifest.samples[name].qaVariants > 0, name);
    }
});

const globalCues = [
    'forest', 'dodge', 'hit', 'hurt', 'block', 'wing', 'cleave', 'bossArrival',
    'upgrade', 'confirm', 'won', 'lost',
];
const attackStages = [
    'job:해머 전사:attack-windup', 'job:궁수:attack-windup', 'job:포격수:attack-impact',
];
const jobs = [
    '검사', '암살자', '창술사', '격투가', '해머 전사', '거너', '궁수', '포격수',
    '원소술사', '비전술사', '성기사', '사령술사', '드루이드', '연금술사', '엔지니어',
    '낫술사', '채찍술사', '원반 사냥꾼', '변신술사',
];
const slots = ['attack', 'q', 'w', 'e', 'r'];
const cue = (job, slot) => `job:${job}:${slot}`;
const requiredCues = [
    ...globalCues,
    ...jobs.flatMap(job => [...slots, 'r-windup'].map(slot => cue(job, slot))),
    ...attackStages,
    'job:원소술사:aid',
];

test('the authored bank covers every playable cue', () => {
    const world = {};
    runInNewContext(samples, world);
    for (const name of requiredCues) assert.ok(world.MoltAudioSamples[name], name);
});

const engine = read('molt-engine.js');
const decodeTurn = () => new Promise(resolve => setImmediate(resolve));

function setup({ waitToDecode = false, suspended = false } = {}) {
    const starts = [];
    const decodes = [];
    const inFlight = [];
    let audioContext;
    let resumeContext;
    class AudioContext {
        constructor() {
            audioContext = this;
            this.state = suspended ? 'suspended' : 'running';
            this.currentTime = 0;
        }
        async decodeAudioData(bytes) {
            const name = requiredCues[new Uint8Array(bytes)[0]];
            decodes.push(name);
            if (waitToDecode) await new Promise(resolve => inFlight.push(resolve));
            return { name, duration: 10 };
        }
        resume() {
            return new Promise(resolve => {
                resumeContext = () => {
                    this.state = 'running';
                    resolve();
                };
            });
        }
        createGain() {
            return {
                gain: { cancelScheduledValues() {}, setTargetAtTime() {} },
                connect() {}, disconnect() {},
            };
        }
        createStereoPanner() {
            return { pan: {}, connect() {}, disconnect() {} };
        }
        createBufferSource() {
            let record;
            return {
                playbackRate: {},
                connect() {}, disconnect() {},
                start(when, offset) {
                    record = {
                        name: this.buffer.name,
                        time: Math.max(when ?? 0, audioContext.currentTime),
                        offset,
                        end: Infinity,
                    };
                    starts.push(record);
                },
                stop(when) { record.end = when ?? audioContext.currentTime; },
            };
        }
    }

    const bank = Object.fromEntries(requiredCues.map((name, index) =>
        [name, Buffer.from([index]).toString('base64')]));
    const world = {
        AudioContext, atob, MoltAudioSamples: bank,
        performance: { now: () => audioContext.currentTime * 1000 },
    };
    runInNewContext(engine, world);
    runInNewContext(mixer, world);
    const sound = world.MoltAudio;
    assert.equal(audioContext, undefined);
    assert.equal(sound.unlock(), true);
    const game = (job, aid = null, empty = true) => {
        sound.reset();
        sound.setScene('combat');
        const expedition = new world.MoltGame(job, aid);
        if (empty) expedition.enemies = [];
        sound.observe(expedition);
        return expedition;
    };
    const advance = (expedition, frames, input = {}) => {
        for (let frame = 0; frame < frames; frame++) {
            audioContext.currentTime += 1 / 60;
            expedition.update(1 / 60, input);
            sound.observe(expedition);
        }
    };
    return {
        sound, game, advance, starts, decodes, resume: () => resumeContext(),
        finishDecoding: async () => {
            waitToDecode = false;
            inFlight.splice(0).forEach(resolve => resolve());
            await decodeTurn();
        },
    };
}

test('95 basic and QWER inputs play their own sounds on an empty battlefield', async () => {
    const { game, advance, starts } = setup();
    for (const job of jobs) {
        for (const slot of slots) {
            const run = game(job);
            await decodeTurn();
            const first = starts.length;
            advance(run, 1, { [slot === 'q' ? 'special' : slot]: true });
            if (slot === 'r') {
                assert.deepEqual(starts.slice(first).map(record => record.name), [cue(job, 'r-windup')]);
                advance(run, 17);
                assert.equal(starts.length, first + 1, job);
            }
            advance(run, 50);
            const names = starts.slice(first).map(record => record.name);
            const expected = slot === 'r' ? [cue(job, 'r-windup'), cue(job, 'r')] :
                [cue(job, slot)];
            if (slot === 'attack') {
                if (job === '해머 전사' || job === '궁수') expected.unshift(cue(job, 'attack-windup'));
                if (job === '포격수') expected.push(cue(job, 'attack-impact'));
            }
            assert.deepEqual(names, expected, `${job} ${slot}`);
            if (slot === 'r') {
                assert.ok(Math.abs(starts[first + 1].time - starts[first].time - .3) < .00001, job);
            }
            if (slot === 'attack' && expected.length === 2) {
                const delay = { '해머 전사': .21, '궁수': .14, '포격수': .32 }[job];
                const elapsed = starts[first + 1].time - starts[first].time;
                assert.ok(Math.abs(elapsed - delay) < 1 / 60, job);
            }
        }
    }
});

test('the mixer decodes the selected job and donor without dropping the first attack', async () => {
    const { game, advance, starts, decodes, finishDecoding, resume } =
        setup({ suspended: true, waitToDecode: true });
    const run = game('거너', '원소술사');
    advance(run, 1, { attack: true, aid: true });
    assert.deepEqual(starts, []);
    assert.deepEqual(decodes.filter(name => name.startsWith('job:')).sort(),
        [...slots, 'r-windup'].map(slot => cue('거너', slot)).concat('job:원소술사:aid').sort());
    await finishDecoding();
    assert.deepEqual(starts, []);
    resume();
    await decodeTurn();
    assert.deepEqual(starts.map(record => record.name), [
        'forest', 'job:거너:attack', 'job:원소술사:aid',
    ]);
});

test('every support input uses its donor and never the lead', async () => {
    const { game, advance, starts } = setup();
    for (const aid of jobs) {
        const run = game(aid === '검사' ? '거너' : '검사', aid);
        await decodeTurn();
        const first = starts.length;
        advance(run, 1, { aid: true });
        advance(run, 50);
        assert.deepEqual(starts.slice(first).map(record => record.name), [
            cue(aid, aid === '원소술사' ? 'aid' : 'q'),
        ]);
    }
});

test('support casting, contact and block reflect what actually happened', async () => {
    const { game, advance, sound, starts } = setup();
    const run = game('거너', '성기사');
    await decodeTurn();
    const first = starts.length;
    advance(run, 1, { attack: true, aid: true });
    const threat = { x: run.player.x + 30, y: run.player.y, radius: 6, hp: 500 };
    run.hurtPlayer(18, threat);
    sound.observe(run);
    assert.equal(run.player.hp, 100);
    assert.deepEqual(starts.slice(first).map(record => record.name), [
        'job:거너:attack', 'job:성기사:q', 'block',
    ]);
    advance(run, 31);
    run.enemies = [run.makeEnemy('mite', threat.x, threat.y)];
    advance(run, 1, { attack: true });
    assert.deepEqual(starts.slice(-2).map(record => record.name), ['job:거너:attack', 'hit']);
});

test('pending cues and active voices are cleared on silence and fresh expeditions', async () => {
    const { game, advance, sound, starts, finishDecoding } = setup({ waitToDecode: true });
    let run = game('검사');
    advance(run, 1, { attack: true, r: true });
    sound.setScene('quiet');
    await finishDecoding();
    assert.deepEqual(starts, []);
    sound.setScene('combat');
    assert.equal(starts.at(-1).name, 'forest');

    run = game('거너');
    await decodeTurn();
    advance(run, 1, { attack: true });
    advance(run, 20);
    assert.equal(starts.at(-1).name, 'job:거너:attack');
    assert.equal(starts.at(-2).offset, 0);
    assert.equal(starts.some(record => record.name.startsWith('job:검사')), false);

    sound.setScene('quiet');
    assert.ok(starts.every(record => Number.isFinite(record.end)));
    advance(run, 15, { attack: true });
    sound.setScene('combat');
    sound.observe(run);
    assert.equal(starts.at(-1).name, 'forest');
    assert.ok(starts.at(-1).offset > 0);

    sound.setScene('dialog');
    sound.play('upgrade');
    await decodeTurn();
    assert.equal(starts.at(-1).name, 'upgrade');
});

test('earning and redeeming an augment can both sound in the same combat frame', async () => {
    const { game, sound, starts } = setup();
    game('검사');
    await decodeTurn();
    sound.play('upgrade');
    sound.play('confirm');
    await decodeTurn();
    assert.deepEqual(starts.slice(-2).map(record => record.name), ['upgrade', 'confirm']);

    sound.play('upgrade');
    sound.play('confirm');
    assert.equal(starts.filter(record => record.name === 'upgrade').length, 1);
    assert.equal(starts.filter(record => record.name === 'confirm').length, 1);
});

test('rapid repeat stays audible and concurrent foreground voices stay bounded', async () => {
    const { game, advance, starts } = setup();
    let run = game('거너');
    await decodeTurn();
    advance(run, 48, { attack: true });
    assert.equal(starts.filter(record => record.name === 'job:거너:attack').length, 4);

    run = game('거너', '드루이드', false);
    await decodeTurn();
    const first = starts.length;
    advance(run, 1, { attack: true, special: true, w: true, e: true, r: true, aid: true });
    advance(run, 28);
    const voices = starts.slice(first).filter(record => record.name !== 'forest');
    assert.ok(voices.some(record => record.name === 'job:거너:r'));
    for (const { time } of voices) {
        assert.ok(voices.filter(voice => voice.time <= time && time < voice.end).length <= 6);
    }
});

// MARK: - Brood telegraphs, boss molt, bed levels and voice priority

// The shared setup() mock drops gain values, so these tests record them locally.
function recordingMixer() {
    const starts = [];
    const clock = { time: 0 };
    class AudioContext {
        constructor() {
            this.state = 'running';
        }
        get currentTime() { return clock.time; }
        async decodeAudioData(bytes) {
            return { name: requiredCues[new Uint8Array(bytes)[0]], duration: 10 };
        }
        resume() { return Promise.resolve(); }
        createGain() {
            const targets = [];
            return {
                gain: {
                    value: 0, targets,
                    cancelScheduledValues() {},
                    setTargetAtTime(target) { targets.push(target); },
                },
                connect() {}, disconnect() {},
            };
        }
        createStereoPanner() {
            return { pan: {}, connect() {}, disconnect() {} };
        }
        createBufferSource() {
            let record;
            let level;
            return {
                playbackRate: {},
                connect(node) { level ??= node; },
                disconnect() {},
                start(when, offset) {
                    record = {
                        name: this.buffer.name, offset, level, end: Infinity,
                        volume: level.gain.value,
                    };
                    starts.push(record);
                },
                stop(when) { record.end = when ?? clock.time; },
            };
        }
    }
    const bank = Object.fromEntries(requiredCues.map((name, index) =>
        [name, Buffer.from([index]).toString('base64')]));
    const world = { AudioContext, atob, MoltAudioSamples: bank, performance: {
        now: () => clock.time * 1000 } };
    runInNewContext(mixer, world);
    const sound = world.MoltAudio;
    assert.equal(sound.unlock(), true);
    sound.setScene('combat');
    const state = (patch = {}) => ({
        lead: '검사', aid: null, player: { x: 0, y: 0 }, effects: [], boss: null,
        cooldowns: { aid: 0 }, enemies: [], ...patch,
    });
    // A cue whose sample is not decoded yet waits for it, so warm it before counting.
    const warm = async (...names) => {
        for (const name of names) sound.play(name);
        await decodeTurn();
        clock.time += 1;
    };
    return { sound, starts, clock, state, warm };
}

test('brood windups reuse the wing sample below defense priority', async () => {
    const { sound, starts, clock, state, warm } = recordingMixer();
    await decodeTurn();
    await warm('wing');
    const wings = () => starts.filter(record => record.name === 'wing').slice(1);
    const spit = { kind: 'spit', remaining: .5, duration: .5 };
    const spitter = { x: 40, y: 0, hp: 10, attack: spit };
    sound.observe(state({ enemies: [spitter] }));
    assert.deepEqual(wings().map(record => record.volume), [.42]);
    sound.observe(state({ enemies: [spitter] }));
    assert.equal(wings().length, 1, 'the same windup sounds once');
    const second = { x: 60, y: 0, hp: 10, attack: { kind: 'spit', remaining: .5, duration: .5 } };
    clock.time += .1;
    sound.observe(state({ enemies: [spitter, second] }));
    assert.equal(wings().length, 1, 'a second windup inside 0.25 s stays silent');
    clock.time += .3;
    const burst = { kind: 'burst', remaining: .6, duration: .6 };
    const burster = { x: 80, y: 0, hp: 10, attack: burst };
    sound.observe(state({ enemies: [burster] }));
    assert.deepEqual(wings().map(record => record.volume), [.42, .6]);
});

test('the molt replays the boss arrival cue', async () => {
    const { sound, starts, state, warm } = recordingMixer();
    await decodeTurn();
    await warm('bossArrival');
    const before = starts.filter(record => record.name === 'bossArrival').length;
    const effect = { kind: 'molt', x: 0, y: 0 };
    sound.observe(state({ effects: [effect] }));
    sound.observe(state({ effects: [effect] }));
    assert.equal(starts.filter(record => record.name === 'bossArrival').length, before + 1);
});

test('the forest bed follows travel, combat, boss and climax', async () => {
    const { sound, starts, state } = recordingMixer();
    await decodeTurn();
    const bed = starts.find(record => record.name === 'forest');
    assert.ok(bed, 'the forest bed started');
    const mite = { x: 40, y: 0, hp: 10, attack: null };
    const boss = (phase, molt = 0) => ({ x: 90, y: 0, hp: 500, phase, molt, attack: null });
    const stages = [
        state(), state({ enemies: [mite] }), state({ boss: boss(1), enemies: [mite] }),
        state({ boss: boss(3), enemies: [mite] }),
    ];
    for (const stage of stages) {
        sound.observe(stage);
        sound.observe(stage);
    }
    assert.deepEqual(bed.level.gain.targets.slice(1), [.46, .56, .62, .66]);
    assert.equal(starts.filter(record => record.name === 'forest').length, 1);
});

test('brood cues never evict defense or boss voices at six voices', async () => {
    const { sound, starts, clock, state, warm } = recordingMixer();
    await decodeTurn();
    sound.observe(state());
    await decodeTurn();
    await warm('hurt', 'block', 'cleave', 'wing');
    sound.setScene('quiet');
    sound.setScene('combat');
    const first = starts.length;
    const cast = slot => ({ kind: 'cast', slot, job: '검사', x: 0, y: 0 });
    sound.play('hurt');
    clock.time += .2;
    sound.play('block');
    sound.play('cleave');
    sound.observe(state({ effects: [cast('special'), cast('w'), cast('e')] }));
    await decodeTurn();
    const foreground = () => starts.slice(first).filter(record => record.name !== 'forest');
    const playing = () => foreground().filter(record => record.end === Infinity);
    assert.equal(playing().length, 6, 'six voices are playing');
    clock.time += .3;
    const spitter = { x: 40, y: 0, hp: 10, attack: { kind: 'spit', remaining: .5, duration: .5 } };
    sound.observe(state({ enemies: [spitter] }));
    await decodeTurn();
    assert.equal(foreground().length, 6, 'the telegraph never started');
    assert.deepEqual(playing().map(record => record.name).sort(), [
        'block', 'cleave', 'hurt', 'job:검사:e', 'job:검사:q', 'job:검사:w',
    ]);
});

test('volley shots sound without new cues', async () => {
    const { sound, starts, clock, state, warm } = recordingMixer();
    await decodeTurn();
    await warm('wing', 'cleave', 'bossArrival');
    const boss = attack => ({ x: 90, y: 0, hp: 500, phase: 2, molt: 0, attack });
    const volley = sequence => ({ kind: 'volley', sequence });
    const body = boss(null);
    sound.observe(state({ boss: body }));
    const first = starts.length;
    for (const attack of [volley(1), volley(2), null]) {
        clock.time += .3;
        body.attack = attack;
        sound.observe(state({ boss: body }));
    }
    const names = starts.slice(first).map(record => record.name);
    assert.deepEqual(names, ['wing', 'cleave', 'cleave']);
});

// MARK: - Round two telegraph whitelist

const broodVolumes = { spit: .42, burst: .6, gore: .36, charge: .5, leap: .46, whip: .4 };

test('every whitelisted windup plays once at brood volume', async () => {
    const { sound, starts, clock, state, warm } = recordingMixer();
    await decodeTurn();
    await warm('wing');
    const wings = () => starts.filter(record => record.name === 'wing').slice(1);
    const heard = [];
    for (const kind of ['gore', 'charge', 'leap', 'whip']) {
        clock.time += .3;
        const brood = { kind: 'mantis', x: 40, y: 0, hp: 10, attack: { kind, sequence: 1 } };
        const before = wings().length;
        sound.observe(state({ enemies: [brood] }));
        sound.observe(state({ enemies: [brood] }));
        assert.equal(wings().length, before + 1, `${kind} sounds once per windup`);
        heard.push(wings().at(-1).volume);
    }
    assert.deepEqual(heard, ['gore', 'charge', 'leap', 'whip'].map(kind => broodVolumes[kind]));
});

test('a boss charge keeps the brood voice out of its own cues', async () => {
    const { sound, starts, clock, state, warm } = recordingMixer();
    await decodeTurn();
    await warm('wing', 'cleave', 'bossArrival');
    const boss = attack => ({ kind: 'boss', x: 90, y: 0, hp: 500, phase: 2, molt: 0, attack });
    const body = boss({ kind: 'volley', sequence: 1 });
    sound.observe(state({ boss: body, enemies: [body] }));
    const wings = starts.filter(record => record.name === 'wing').length;
    for (const sequence of [1, 2]) {
        clock.time += .3;
        body.attack = { kind: 'charge', sequence };
        sound.observe(state({ boss: body, enemies: [body] }));
    }
    assert.equal(starts.filter(record => record.name === 'wing').length, wings,
        'the charge adds no brood windup');
    assert.ok(starts.filter(record => record.name === 'cleave').length > 0,
        'the boss keeps its own cleave cue');
});

test('eight windups and a level up stay inside six voices', async () => {
    const { sound, starts, clock, state, warm } = recordingMixer();
    await decodeTurn();
    await warm('wing', 'hurt', 'block', 'cleave');
    sound.setScene('quiet');
    sound.setScene('combat');
    const first = starts.length;
    const kinds = ['spit', 'burst', 'gore', 'charge', 'leap', 'whip', 'spit', 'gore'];
    const swarm = kinds.map((kind, index) => ({
        kind: 'mantis', x: index * 20, y: 0, hp: 10, attack: { kind, sequence: 1 },
    }));
    const cast = slot => ({ kind: 'cast', slot, job: '검사', x: 0, y: 0 });
    sound.play('hurt');
    sound.play('cleave');
    sound.observe(state({
        effects: [cast('special'), cast('w'), cast('e'), { kind: 'levelup', x: 0, y: 0 }],
        enemies: swarm,
    }));
    await decodeTurn();
    const foreground = starts.slice(first).filter(record => record.name !== 'forest');
    const playing = foreground.filter(record => record.end === Infinity);
    assert.ok(playing.length <= 6, `${playing.length} voices are playing`);
    assert.equal(foreground.filter(record => record.name === 'wing').length, 1,
        'the brood cooldown keeps the swarm to one windup');
});

test('a second beat adds no windup while an unmarked object still plays', async () => {
    const { sound, starts, clock, state, warm } = recordingMixer();
    await decodeTurn();
    await warm('wing');
    const wings = () => starts.filter(record => record.name === 'wing').slice(1);
    for (const kind of ['leap', 'charge']) {
        clock.time += .3;
        const brood = { kind: 'mantis', x: 40, y: 0, hp: 10, attack: { kind, sequence: 1 } };
        sound.observe(state({ enemies: [brood] }));
        const windups = wings().length;
        clock.time += .3;
        brood.attack = { ...brood.attack, sequence: 2 };
        sound.observe(state({ enemies: [brood] }));
        assert.equal(wings().length, windups, `the ${kind} follow-through stays silent`);
    }
    clock.time += .3;
    const unmarked = { kind: 'beetle', x: 40, y: 0, hp: 10, attack: { kind: 'gore' } };
    const before = wings().length;
    sound.observe(state({ enemies: [unmarked] }));
    assert.equal(wings().length, before + 1, 'an object without a beat still sounds');
});
