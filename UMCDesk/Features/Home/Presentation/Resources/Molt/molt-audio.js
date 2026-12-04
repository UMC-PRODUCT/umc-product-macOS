"use strict";

(() => {
    const castSlots = { special: "q", w: "w", e: "e", r: "r-windup" };
    const releaseEffects = new Set([
        "swing", "shot", "launch", "zone", "focus", "portal", "heal", "install",
        "summon", "shield", "dodge",
    ]);
    const cues = {
        dodge: ["move", 2, .62, .12],
        hit: ["contact", 1, .52, .105],
        hurt: ["defense", 4, .91, .14],
        block: ["defense", 4, .84, .14],
        wing: ["boss", 4, .91, .15],
        cleave: ["boss", 4, .91, .15],
        bossArrival: ["boss", 5, .93, .15],
        upgrade: ["dialog", 6, .82, .12],
        confirm: ["dialog", 6, .72, .12],
        won: ["dialog", 6, .93, .12],
        lost: ["dialog", 6, .87, .12],
    };
    const telegraphs = {
        spit: .42, burst: .6, gore: .36, charge: .5, leap: .46, whip: .4,
    };
    const attackMix = ["attack", 2, .74, .12];
    const attackStageMix = ["attack-stage", 2, .74, .12];
    const abilities = {
        q: ["q", 3, .77, .08],
        w: ["w", 3, .77, .08],
        e: ["e", 3, .77, .08],
        aid: ["aid", 3, .73, .08],
        "r-windup": ["r-windup", 5, .86, .08],
        r: ["r", 5, .96, .08],
    };
    const rates = [1, .96, 1.045, .982];
    const capacity = 6;
    const buffers = new Map();
    const loading = new Set();
    const pending = new Map();
    const voices = new Set();
    const cuesPlayedAt = new Map();
    let selectedCues = new Set();
    let warmedLead;
    let warmedAid;
    let context;
    let master;
    let scene = "quiet";
    let ambience;
    let ambienceOffset = 0;
    let variation = 0;
    let heard = new WeakSet();
    let previousBoss;
    let previousBossAttack;
    let previousAid = 0;
    let ultimatePending;
    let bedLevel = 1;
    let heardAttacks = new WeakSet();

    const jobCue = (job, slot) => "job:" + job + ":" + slot;
    const aidCue = job => jobCue(job, job === "원소술사" ? "aid" : "q");

    function unlock() {
        if (!context) {
            if (!globalThis.AudioContext || !globalThis.MoltAudioSamples) return false;
            try {
                context = new AudioContext();
                master = context.createGain();
                master.gain.value = .62;
                master.connect(context.destination);
            } catch {
                context = undefined;
                return false;
            }
            for (const name of ["forest", "hit", "hurt", "block", "dodge"]) prepare(name);
        }
        if (context.state !== "running") context.resume().then(flush).catch(() => {});
        return true;
    }

    function prepare(name) {
        if (buffers.has(name) || loading.has(name)) return;
        const data = MoltAudioSamples[name];
        if (!data) return;
        const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
        loading.add(name);
        context.decodeAudioData(bytes.buffer).then(buffer => {
            loading.delete(name);
            if (!name.startsWith("job:") || selectedCues.has(name)) buffers.set(name, buffer);
            flush();
        }).catch(() => {
            loading.delete(name);
            pending.delete(name);
        });
    }

    function warm(lead, aid) {
        if (!context || (lead === warmedLead && aid === warmedAid)) return;
        warmedLead = lead;
        warmedAid = aid;
        selectedCues = new Set([
            "attack", "q", "w", "e", "r", "r-windup", "attack-windup", "attack-impact",
        ].map(slot => jobCue(lead, slot)));
        if (aid) selectedCues.add(aidCue(aid));
        for (const name of buffers.keys()) {
            if (name.startsWith("job:") && !selectedCues.has(name)) buffers.delete(name);
        }
        for (const name of selectedCues) prepare(name);
    }

    function flush() {
        if (context.state !== "running") return;
        startAmbience();
        // A short decode delay is less distracting than playing a stale attack.
        const now = performance.now();
        for (const [name, request] of pending) {
            if (now - request.at > 180) pending.delete(name);
            else if (buffers.has(name)) {
                pending.delete(name);
                play(name, request.pan, request.mix);
            }
        }
    }

    function connectVoice(buffer, level, pan = 0) {
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        gain.gain.value = level;
        source.connect(gain);
        const panner = pan && context.createStereoPanner();
        if (panner) {
            panner.pan.value = pan;
            gain.connect(panner);
            panner.connect(master);
        } else {
            gain.connect(master);
        }
        const voice = { source, gain };
        source.onended = () => {
            voices.delete(voice);
            source.disconnect();
            gain.disconnect();
            if (panner) panner.disconnect();
        };
        return voice;
    }

    function stop(voice, fade = .025) {
        const now = context.currentTime;
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setTargetAtTime(0, now, .005);
        voice.source.stop(now + fade);
    }

    function startAmbience() {
        const buffer = buffers.get("forest");
        if (scene !== "combat" || context?.state !== "running" || !buffer || ambience) return;
        ambience = connectVoice(buffer, .56);
        bedLevel = 1;
        ambience.beganAt = context.currentTime;
        ambience.source.loop = true;
        ambience.gain.gain.value = 0;
        ambience.gain.gain.setTargetAtTime(.56, context.currentTime, .13);
        ambience.source.start(0, ambienceOffset);
    }

    function setScene(next) {
        if (next === scene) return;
        scene = next;
        for (const voice of voices) stop(voice);
        voices.clear();
        cuesPlayedAt.clear();
        pending.clear();
        if (ambience) {
            const elapsed = context.currentTime - ambience.beganAt;
            ambienceOffset = (ambienceOffset + elapsed) % ambience.source.buffer.duration;
            stop(ambience);
            ambience = undefined;
        }
        startAmbience();
    }

    function play(name, pan = 0, mix = cues[name]) {
        if (!context || !mix || scene === "quiet") return;
        const [group, priority, gain, interval] = mix;
        if (scene === "dialog" && group !== "dialog") return;
        const buffer = buffers.get(name);
        if (!buffer || context.state !== "running") {
            if (!MoltAudioSamples[name]) return;
            pending.set(name, { pan, mix, at: performance.now() });
            prepare(name);
            return;
        }
        const now = context.currentTime;
        const cooldownGroup = group === "dialog" ? name : group;
        if (now - (cuesPlayedAt.get(cooldownGroup) ?? -Infinity) < interval) return;
        let start = now;
        if (voices.size >= capacity) {
            const lowest = [...voices].reduce((first, voice) =>
                voice.priority < first.priority ? voice : first);
            if (lowest.priority >= priority) return;
            const fade = .012;
            stop(lowest, fade);
            voices.delete(lowest);
            start += fade;
        }
        const voice = connectVoice(buffer, gain, pan);
        voice.priority = priority;
        if (group === "attack" || group === "contact") {
            voice.source.playbackRate.value = rates[variation++ % rates.length];
        }
        cuesPlayedAt.set(cooldownGroup, now);
        voices.add(voice);
        voice.source.start(start);
    }

    function reset() {
        setScene("quiet");
        ambienceOffset = 0;
        variation = 0;
        heard = new WeakSet();
        previousBoss = undefined;
        previousBossAttack = undefined;
        previousAid = 0;
        ultimatePending = undefined;
        heardAttacks = new WeakSet();
    }

    function observe({ lead, aid, player, effects, boss, cooldowns, enemies = [] }) {
        if (scene === "combat") warm(lead, aid);
        const pan = x => Math.max(-.5, Math.min(.5, (x - player.x) / 360));
        const attack = boss?.attack;
        if (boss && boss !== previousBoss) {
            play("bossArrival", pan(boss.x));
        } else if (boss?.hp > 0 && attack !== previousBossAttack) {
            if (!previousBossAttack && attack) play("wing", pan(boss.x));
            else if (previousBossAttack?.kind !== "charge" || attack?.sequence === 2) {
                play("cleave", pan(boss.x));
            }
        }
        previousBoss = boss;
        previousBossAttack = attack;

        for (const effect of effects) {
            if (heard.has(effect)) continue;
            heard.add(effect);
            const { kind, x, slot, job, channel, returning } = effect;
            if (kind === "cast" && castSlots[slot]) {
                const ability = castSlots[slot];
                play(jobCue(job, ability), pan(x), abilities[ability]);
                if (slot === "r") ultimatePending = job;
            } else if (ultimatePending === job && slot === "r" && releaseEffects.has(kind)) {
                // The release sample carries the remaining beats of this cast.
                ultimatePending = undefined;
                play(jobCue(job, "r"), pan(x), abilities.r);
            } else if (kind === "molt") {
                play("bossArrival", pan(x));
            } else if (kind === "hurt" || kind === "block" || kind === "hit") {
                play(kind, pan(x));
            } else if (kind === "dodge" && slot === "dodge") {
                play("dodge");
            } else if (channel === "attack" && !returning && releaseEffects.has(kind)) {
                if (kind === "focus") {
                    play(jobCue(job, "attack-windup"), pan(x), attackStageMix);
                } else if (kind === "zone" && job === "포격수") {
                    play(jobCue(job, "attack-impact"), pan(x), attackStageMix);
                } else {
                    play(jobCue(job, "attack"), pan(x), attackMix);
                }
            }
        }
        for (const enemy of enemies) {
            const telegraph = enemy.attack;
            if (!telegraph || heardAttacks.has(telegraph)) continue;
            heardAttacks.add(telegraph);
            if (telegraph.sequence >= 2) continue;
            const loudness = telegraphs[telegraph.kind];
            if (!loudness) continue;
            // The boss charge keeps its own cleave cue, so the brood voice stays out.
            if (telegraph.kind === "charge" && enemy.kind === "boss") continue;
            // Priority 3 keeps a telegraph from pushing out damage or boss cues.
            play("wing", pan(enemy.x), ["brood", 3, loudness, .25]);
        }
        if (aid && cooldowns.aid > previousAid + .03) play(aidCue(aid), 0, abilities.aid);
        previousAid = cooldowns.aid;

        const bed = boss?.hp > 0 ? (boss.phase === 3 || boss.molt > 0 ? 3 : 2)
            : enemies.some(enemy => enemy.hp > 0) ? 1 : 0;
        if (ambience && bed !== bedLevel) {
            bedLevel = bed;
            const volume = [.46, .56, .62, .66][bed];
            ambience.gain.gain.setTargetAtTime(volume, context.currentTime, .4);
        }
    }

    globalThis.MoltAudio = { unlock, setScene, play, reset, observe };
})();
