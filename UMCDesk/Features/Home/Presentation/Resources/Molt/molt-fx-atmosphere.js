// Created by euijjang97 on 11/29/26.
"use strict";

globalThis.MoltAtmosphere = (() => {
    const biomes = [
        {
            critters: ["bird", "butterfly", "wisp"], water: ["drip", "ripples", "rain-splash"],
            weather: ["god-rays", "falling-leaves", "fireflies"],
        },
        {
            critters: ["frog", "fish-school", "jellyfish"],
            water: ["bubbles", "fountain", "splash"],
            weather: ["cherry-blossoms", "rain", "fog"],
        },
        {
            critters: ["snake", "bat", "slime"], water: ["waterfall", "water-jet", "wave-crash"],
            weather: ["clouds", "storm", "shooting-stars"],
        },
        {
            critters: ["ghost", "eyeball", "flying-skull"],
            water: ["water-orb", "geyser", "whirlpool"], weather: ["aurora", "snow", "blizzard"],
        },
    ];
    const remnants = ["bleeding", "burning", "charmed", "confused", "cursed",
        "frozen", "petrified", "sleep"];
    const death = ["poof", "disintegrate", "dissolve-burn", "shatter-death"];
    const experienceStamps = ["coin-collect", "combo-counter", "confetti", "crit-number",
        "damage-number"];
    const lights = ["campfire", "torch", "candle", "brazier"];
    const landmarks = [
        ["fire/campfire", 186, 295, 76, 3],
        ["water/waterfall", 1450, 220, 120, 2],
        ["critters/slime", 1648, 342, 60, 1.8],
        ["water/geyser", 1922, 176, 96, 5],
        ["lightning/plasma-ball", 2490, 228, 74, 3],
        ["scifi/energy-core", 2723, 306, 80, 2.4],
        ["scifi/hologram", 3290, 97, 88, 4],
        ["critters/flying-skull", 3870, 101, 70, 2.4],
    ];
    const stampCrops = {
        "achievement": [.37, 7, 38, 10, 23],
        "coin-collect": [.3, 24, 50, 30, 38],
        "combo-counter": [.92, 7, 36, 40, 25],
        "countdown": [.94, 23, 21, 50, 53],
        "crit-number": [.79, 32, 31, 33, 34],
        "damage-number": [.1, 34, 59, 28, 26],
        "health-bar-hit": [.3, 2, 40, 11, 17],
        "quest-complete": [.72, 76, 31, 17, 34],
        "level-up": [.15, 31, 29, 33, 51],
    };
    const runs = new WeakMap();

    const wrap = (list, index) => list[index % list.length];
    const draw = (ctx, id, phase, x, y, size, alpha) =>
        globalThis.MoltFX.draw(ctx, id, phase, x, y, size, { alpha });

    function pool(ctx, x, y, width) {
        for (const [widthScale, yOffset, color] of [
            [1, 0, "#12232b99"], [.86, 0, "#203847a6"], [.66, -2, "#254d5b91"],
        ]) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.ellipse(x, y + yOffset, width * widthScale, width * .2 * widthScale,
                0, 0, Math.PI * 2);
            ctx.fill();
        }
        for (const [offset, rise, span] of [[-.7, 2, 8], [-.41, -2, 12], [.36, 1, 10]]) {
            ctx.fillStyle = "#5d899480";
            ctx.fillRect(Math.round(x + width * offset), y + rise, span, 1);
        }
    }

    function background(ctx, game, reduced, camera) {
        const { zone, time, world } = game;
        const theme = biomes[zone - 1];
        const index = Math.floor(time / 7);
        const phase = reduced ? .36 : time * .68 % 1;
        const drift = reduced ? 0 : Math.sin(time * .45) * 7;
        const { width, height } = camera;
        const visible = (x, y, margin = 0) =>
            x >= camera.x - margin && x <= camera.x + width + margin &&
            y >= camera.y - margin && y <= camera.y + height + margin;
        for (const [id, x, y, size, period] of landmarks) {
            if (!visible(x, y, size / 2)) continue;
            if (id === "water/waterfall") pool(ctx, x, y + 40, 45);
            if (id === "water/geyser") pool(ctx, x, y + 30, 28);
            const beat = reduced ? .42 : (time / period + x / 361) % 1;
            draw(ctx, id, beat, x, y, size, .9);
        }

        const site = world.sites[Math.min(game.siteIndex, world.sites.length - 1)];
        const { x, y } = site;
        if (!visible(x, y, 88)) return;
        const side = zone % 2 ? -1 : 1;
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        draw(ctx, "weather/" + wrap(theme.weather, index), phase, x + side * 108, y - 91, 75, .34);
        draw(ctx, "water/" + wrap(theme.water, index), phase, x + side * 87, y + 43, 44, .57);
        ctx.restore();
        draw(ctx, "critters/" + wrap(theme.critters, index), phase,
            x - side * 111 + drift, y + 52, 39, .74);
        // The silhouettes belong to the overgrowth outside the encounter.
        draw(ctx, "status/" + wrap(remnants, Math.floor(time / 4)), phase,
            x - side * 115, y - 76, 22, .32);
        draw(ctx, "fire/" + lights[zone - 1], phase, x - side * 69, y - 41, 39, .66);
    }

    function foreground(ctx, game, reduced, terminalAge, camera) {
        const { player, boss, time, zone } = game;
        if (time < .46) {
            draw(ctx, "spawn/respawn-beam", reduced ? .31 : .13 + time / .6,
                player.x, player.y - 17, reduced ? 43 : 77, .82);
        }
        let appearances = 0;
        for (const effect of game.effects) {
            if (effect.remaining <= terminalAge || appearances >= 3) continue;
            if (effect.x < camera.x - 48 || effect.x > camera.x + camera.width + 48 ||
                effect.y < camera.y - 48 || effect.y > camera.y + camera.height + 48) {
                continue;
            }
            let name;
            if (effect.kind === "death") {
                name = effect.actor?.kind === "boss" ? "soul-rise" : death[zone - 1];
            } else if (effect.kind === "spawn") {
                name = effect.radius === 12 ? "egg-hatch" : "spawn-portal";
            } else if (effect.kind === "summon") {
                name = "summon-rise";
            } else continue;
            const phase = reduced ? .31 : 1 - (effect.remaining - terminalAge) / effect.duration;
            draw(ctx, "spawn/" + name, phase, effect.x, effect.y - 3, 32, .6);
            appearances++;
        }

        const phase = reduced ? .36 : time * 1.9 % 1;
        if (game.haste > 0) draw(ctx, "status/haste", phase, player.x, player.y - 16, 23, .58);
        if (boss?.phase === 3 && boss.hp > 0) {
            draw(ctx, "status/rage", phase, boss.x, boss.y - 10, 30, .47);
        }
        for (const [status, timer] of [
            ["stunned", "stun"], ["poisoned", "poison"], ["slowed", "slow"]
        ]) {
            const target = game.enemies.find(enemy => enemy[timer] > 0);
            if (target) draw(ctx, "status/" + status, phase, target.x, target.y - 18, 23, .62);
        }
    }

    function stamp(ctx, id, phase, x, [left, top, width, height]) {
        const scale = 20 / Math.max(width, height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - width * scale / 2, 13 - height * scale / 2, width * scale, height * scale);
        ctx.clip();
        draw(ctx, id, phase, x + (48 - left - width / 2) * scale,
            13 + (48 - top - height / 2) * scale, 96 * scale, .78);
        ctx.restore();
    }

    function route(ctx, game, reduced, terminalAge) {
        const { time, zone, level, maxLevel, kills, boss, phase, player: { hp } } = game;
        const now = time + terminalAge;
        if (!runs.has(game)) {
            runs.set(game, { zone: 1, level: 1, kills: 0, hp, phase: "playing", boss: null,
                hits: 0, transitionAt: 0, stampAt: 0, image: "countdown", pickupAt: -1 });
        }
        const run = runs.get(game);
        const rankedUp = run.level !== level;
        const moved = run.zone !== zone;
        const injured = run.hp > hp;
        if (run.kills !== kills) run.pickupAt = now;
        if (rankedUp || moved) run.transitionAt = now;
        let image;
        if (phase === "won" && run.phase !== "won") image = "quest-complete";
        else if (rankedUp) image = level === maxLevel ? "achievement" : "level-up";
        else if (moved || (boss && !run.boss)) image = "exclamation";
        else if (injured) image = run.hits++ % 2 ? "heart-lost" : "health-bar-hit";
        else if (run.kills !== kills) image = wrap(experienceStamps, kills - 1);
        if (image) {
            run.image = image;
            run.stampAt = now;
        }
        Object.assign(run, { zone, level, kills, hp, phase, boss });

        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        const rows = globalThis.MoltFXRows;
        const transitionAge = (now - run.transitionAt) / .48;
        if (transitionAge < 1) {
            const name = wrap(rows.transitions, level + zone - 2);
            stamp(ctx, "transitions/" + name, reduced ? .58 : transitionAge, 10, [28, 28, 40, 40]);
        }
        const pickupAge = (now - run.pickupAt) / .6;
        if (pickupAge < 1 && kills > 0) {
            const phase = reduced ? .29 : pickupAge;
            const index = (kills - 1) % (rows.pickups.length + 1);
            const id = index === rows.pickups.length ? "spawn/coin-drop" :
                "pickups/" + rows.pickups[index];
            stamp(ctx, id, phase, 29, [26, 23, 44, 50]);
        }
        const stampAge = (now - run.stampAt) / .64;
        if (stampAge < 1) {
            // Crop the embedded counters and progress artwork to their decorative fragments.
            const crop = stampCrops[run.image];
            stamp(ctx, "ui/" + run.image, crop?.[0] ?? (reduced ? .31 : stampAge),
                48, crop?.slice(1) ?? [24, 24, 48, 48]);
        }
    }

    return { background, foreground, route };
})();
