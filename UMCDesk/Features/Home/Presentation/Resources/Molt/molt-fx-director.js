"use strict";

globalThis.MoltFX = (() => {
    const tile = 96;
    const columns = 12;
    const rows = new Map();
    const sheets = new Map();
    const runs = new WeakMap();
    const ultimateCues = new WeakMap();
    for (const [category, names] of Object.entries(globalThis.MoltFXRows)) {
        names.forEach((name, row) => rows.set(category + "/" + name, { category, row }));
    }

    const jobs = {
        "검사": {
            swing: "melee/sword-slash",
            "echo:swing": "melee/double-slash melee/sword-slash",
            "special:swing": "moves/sword-combo",
            "aid:swing": "moves/sword-combo",
            "w:swing": "melee/double-slash",
            "e:swing": "melee/heavy-cleave",
            shield: "holy/divine-shield impacts/parry",
            block: "impacts/parry impacts/shield-block",
            "finish:swing": "melee/double-slash",
        },
        "암살자": {
            swing: "melee/dagger-flurry",
            zone: "moves/dash-strike explosions/smoke-bomb shadow/shadow-tendrils",
            hit: "shadow/hex-sigil shadow/curse",
            "special:hit": "shadow/dark-explosion shadow/grasping-hands",
            "aid:hit": "shadow/dark-explosion shadow/grasping-hands",
            "w:dodge": "explosions/smoke-bomb",
            "e:shot": "shadow/shadow-tendrils",
            "finish:swing": "melee/thrust",
        },
        "창술사": {
            shot: "melee/thrust",
            swing: "melee/spear-sweep",
            "e:shot": "ice/ice-lance",
            "follow:shot": "melee/dagger-flurry",
            "finish:shot": "melee/dagger-flurry",
        },
        "격투가": {
            swing: "melee/uppercut",
            hit: "impacts/blunt-hit impacts/heavy-landing",
            "special:hit": "moves/ground-pound explosions/cartoon-pow impacts/impact-frame",
            "aid:hit": "moves/ground-pound explosions/cartoon-pow impacts/impact-frame",
            "w:shot": "moves/dash-strike",
            "e:zone": "moves/ground-pound",
            "finish:swing": "melee/heavy-cleave",
        },
        "해머 전사": {
            focus: "lightning/charge-up",
            swing: "melee/hammer-smash",
            zone: "moves/earth-stomp nature/earth-spike nature/boulder nature/quake",
            hit: "impacts/ground-slam explosions/dirt-explosion impacts/blunt-hit",
            "r:shot": "nature/earth-spike",
            "finish:swing": "melee/spin-slash",
        },
        "거너": {
            shot: "projectiles/bullet-tracer",
            release: "projectiles/muzzle-pistol projectiles/muzzle-smg projectiles/muzzle-shotgun",
            "special:release": "moves/pistol-shots projectiles/muzzle-smg",
            "aid:release": "moves/pistol-shots projectiles/muzzle-smg",
            "w:release": "projectiles/muzzle-shotgun",
            "e:shot": "projectiles/laser-bolt",
            hit: "impacts/bullet-impact impacts/ricochet impacts/hit-spark",
            "finish:release": "projectiles/muzzle-shotgun",
        },
        "궁수": {
            focus: "moves/arrow-shot",
            shot: "projectiles/arrow",
            hit: "impacts/hit-spark impacts/ricochet",
            launch: "projectiles/arrow",
            "e:zone": "nature/root-snare",
            "finish:hit": "impacts/crit-hit",
        },
        "포격수": {
            launch: "projectiles/rocket projectiles/cannonball projectiles/homing-missile " +
                "projectiles/flare explosions/firework-rocket fire/meteor fire/fireball",
            release: "moves/rocket-launcher moves/fireball-throw",
            zone: "explosions/small-explosion explosions/barrel-explosion explosions/grenade " +
                "fire/flame-pillar fire/fire-ring",
            "special:zone": "explosions/big-explosion moves/meteor-call explosions/nuke " +
                "fire/fire-tornado explosions/firework-burst",
            "aid:zone": "explosions/big-explosion moves/meteor-call explosions/nuke " +
                "fire/fire-tornado explosions/firework-burst",
            "w:zone": "explosions/smoke-bomb",
            "e:zone": "explosions/grenade",
            hit: "impacts/crit-hit",
            "finish:zone": "explosions/grenade",
        },
        "원소술사": {
            shot: "ice/ice-lance ice/frost-breath ice/ice-crystal",
            "special:shot": "lightning/chain-lightning lightning/ball-lightning lightning/spark-arc",
            "aid:shot": "ice/ice-lance moves/ice-lance-throw ice/frost-breath",
            hit: "ice/ice-shatter ice/freeze ice/snowflake-burst ice/ice-spikes",
            "special:hit": "lightning/zap-hit lightning/lightning-strike moves/lightning-call " +
                "lightning/thunderclap lightning/storm-cloud lightning/electrified",
            "aid:hit": "ice/frost-nova ice/blizzard-vortex ice/icicle-fall",
            "w:zone": "ice/frost-nova",
            "e:launch": "fire/fireball",
            "e:zone": "fire/fire-ring",
            "e:hit": "fire/flame-pillar",
            "finish:shot": "ice/ice-lance",
            "finish:hit": "ice/ice-spikes",
        },
        "비전술사": {
            shot: "arcane/arcane-beam arcane/arcane-orb arcane/arcane-missiles " +
                "projectiles/magic-missile",
            portalCore: "arcane/portal",
            "entry:portal": "arcane/blink-out scifi/warp-out arcane/spell-charge",
            "exit:portal": "arcane/blink-in scifi/warp-in arcane/time-stop",
            zone: "arcane/magic-circle-cast arcane/mana-burst arcane/rune-circle",
            hit: "arcane/star-fall explosions/implosion",
            "w:shot": "arcane/arcane-beam",
            "w:release": "arcane/spell-charge",
            "e:zone": "shadow/void-orb",
            "r:shot": "arcane/arcane-beam",
            "finish:shot": "arcane/arcane-missiles",
        },
        "성기사": {
            swing: "melee/sword-slash",
            "attack:swing": "holy/feather-burst melee/sword-slash",
            shield: "holy/divine-shield holy/halo holy/blessing scifi/force-field",
            block: "impacts/shield-block impacts/parry holy/feather-burst",
            hit: "holy/smite moves/holy-smite holy/sunburst holy/holy-pillar",
            "w:zone": "nature/healing-bloom",
            "finish:hit": "holy/holy-pillar",
        },
        "사령술사": {
            shot: "shadow/void-orb fire/spirit-flame shadow/shadow-flames",
            summon: "shadow/necro-skulls shadow/hex-sigil",
            "r:summon": "shadow/necro-skulls",
            hit: "shadow/life-steal shadow/soul-drain shadow/black-hole shadow/eclipse",
            "finish:shot": "fire/spirit-flame",
        },
        "드루이드": {
            zone: "nature/root-snare nature/thorns nature/leaf-storm nature/tornado",
            hit: "nature/vine-whip",
            "attack:release": "nature/leaf-storm",
            "w:install": "nature/thorns",
            "w:zone": "nature/thorns",
            "e:zone": "nature/vine-whip",
            "finish:zone": "nature/thorns",
        },
        "연금술사": {
            install: "nature/toxic-puddle nature/poison-cloud",
            zone: "nature/acid-splash nature/spore-burst",
            "attack:release": "pickups/potion",
            "w:zone": "nature/poison-cloud",
            "e:launch": "pickups/potion",
            "e:zone": "nature/acid-splash",
            "finish:zone": "nature/spore-burst",
        },
        "엔지니어": {
            shot: "projectiles/laser-bolt projectiles/plasma-shot lightning/plasma-ball",
            install: "lightning/tesla-coil scifi/teleporter-pad scifi/energy-core " +
                "scifi/scanner scifi/hologram",
            hit: "scifi/emp-blast explosions/plasma-explosion scifi/laser-grid scifi/glitch",
            dodge: "scifi/jetpack",
            "w:swing": "scifi/force-field",
            "e:zone": "scifi/emp-blast",
            "r:shot": "lightning/plasma-ball",
            "r:hit": "lightning/zap-hit",
            "finish:shot": "projectiles/plasma-shot",
        },
        "낫술사": {
            swing: "melee/scythe-reap melee/heavy-cleave",
            zone: "melee/spin-slash shadow/shadow-tendrils",
            "finish:swing": "melee/heavy-cleave",
        },
        "채찍술사": {
            shot: "melee/whip-crack nature/vine-whip",
            hit: "scifi/tractor-beam impacts/hit-spark",
            swing: "melee/whip-crack",
            "finish:shot": "nature/vine-whip",
        },
        "원반 사냥꾼": {
            shot: "projectiles/energy-disc",
            hit: "impacts/ricochet arcane/mana-burst",
            "e:install": "projectiles/energy-disc",
            "e:zone": "melee/spin-slash",
            "finish:hit": "arcane/mana-burst",
        },
        "변신술사": {
            swing: "melee/claw-swipe",
            shot: "fire/fire-breath fire/flamethrower",
            hit: "impacts/blunt-hit",
            "w:zone": "nature/tornado",
            "r:zone": "fire/fire-ring",
            "finish:hit": "impacts/hit-spark",
        },
    };

    // Q / W / E / R anticipation / R release. Each stamp stays near its caster or action.
    const skillCasts = {
        "검사": ["impacts/parry", "melee/double-slash", "melee/heavy-cleave",
            "holy/blessing", "moves/sword-combo"],
        "암살자": ["moves/dash-strike", "explosions/smoke-bomb", "shadow/hex-sigil",
            "shadow/eclipse", "shadow/dark-explosion"],
        "창술사": ["melee/spear-sweep", "melee/thrust", "ice/ice-lance",
            "arcane/spell-charge", "melee/thrust"],
        "격투가": ["melee/uppercut", "moves/dash-strike", "moves/ground-pound",
            "fire/spirit-flame", "melee/uppercut"],
        "해머 전사": ["lightning/charge-up", "holy/divine-shield", "melee/hammer-smash",
            "nature/quake", "moves/earth-stomp"],
        "거너": ["moves/pistol-shots", "projectiles/muzzle-shotgun", "projectiles/muzzle-smg",
            "projectiles/muzzle-pistol", "moves/pistol-shots"],
        "궁수": ["moves/arrow-shot", "projectiles/arrow", "nature/vine-whip",
            "nature/leaf-storm", "arcane/star-fall"],
        "포격수": ["moves/rocket-launcher", "explosions/smoke-bomb", "explosions/grenade",
            "fire/fire-tornado", "fire/meteor"],
        "원소술사": ["lightning/chain-lightning", "ice/ice-crystal", "fire/fireball",
            "lightning/charge-up", "lightning/lightning-strike"],
        "비전술사": ["arcane/blink-in", "arcane/arcane-orb", "arcane/portal",
            "arcane/rune-circle", "arcane/arcane-beam"],
        "성기사": ["holy/divine-shield", "holy/heal", "holy/smite",
            "holy/halo", "holy/holy-pillar"],
        "사령술사": ["shadow/hex-sigil", "shadow/shadow-tendrils", "shadow/life-steal",
            "shadow/necro-skulls", "shadow/soul-drain"],
        "드루이드": ["nature/root-snare", "nature/thorns", "nature/vine-whip",
            "nature/healing-bloom", "nature/leaf-storm"],
        "연금술사": ["nature/toxic-puddle", "nature/poison-cloud", "pickups/potion",
            "nature/spore-burst", "nature/acid-splash"],
        "엔지니어": ["lightning/tesla-coil", "scifi/scanner", "lightning/zap-hit",
            "scifi/energy-core", "explosions/plasma-explosion"],
        "낫술사": ["melee/scythe-reap", "melee/heavy-cleave", "shadow/curse",
            "shadow/grasping-hands", "melee/heavy-cleave"],
        "채찍술사": ["scifi/tractor-beam", "melee/whip-crack", "nature/vine-whip",
            "lightning/spark-arc", "lightning/thunderclap"],
        "원반 사냥꾼": ["melee/spin-slash", "projectiles/energy-disc", "scifi/tractor-beam",
            "lightning/plasma-ball", "melee/spin-slash"],
        "변신술사": ["fire/fire-breath", "nature/tornado", "melee/claw-swipe",
            "fire/fire-ring", "melee/claw-swipe"],
    };
    const castIndex = { special: 0, w: 1, e: 2, r: 3 };
    const directional = /^(melee\/|projectiles\/|arcane\/arcane-beam$|moves\/(sword-combo|pistol-shots)$)/;

    const ultimateDuration = .78;
    // Shape, light, atlas row, bend, and number of trails at the first evolution stage.
    const ultimateStyles = {
        "검사": ["cut", "#ffcf86", "melee/sword-slash", .88, 3],
        "암살자": ["cut", "#b78bf2", "shadow/hex-sigil", -.66, 3],
        "창술사": ["rays", "#f2e6af", "melee/thrust", .05, 3],
        "격투가": ["cracks", "#ffb692", "melee/uppercut", .68, 4],
        "해머 전사": ["cracks", "#dbc5a1", "nature/earth-spike", 1.8, 5],
        "거너": ["rays", "#fdb26d", "projectiles/bullet-tracer", .32, 6],
        "궁수": ["rain", "#f4e59d", "projectiles/arrow", .14, 7],
        "포격수": ["meteor", "#ff9055", "fire/fireball"],
        "원소술사": ["rain", "#8addff", "ice/ice-crystal", -.31, 6],
        "비전술사": ["rays", "#d29dff", "arcane/portal", 1.18, 4],
        "성기사": ["rain", "#ffdf91", "holy/feather-burst", 0, 5],
        "사령술사": ["orbit", "#bd9afb", "shadow/necro-skulls", -.46, 4],
        "드루이드": ["cracks", "#9ddb81", "nature/leaf-storm", 1.4, 6],
        "연금술사": ["cracks", "#d6ec75", "nature/spore-burst", 2.5, 7],
        "엔지니어": ["rays", "#89e7fe", "lightning/spark-arc", .57, 5],
        "낫술사": ["orbit", "#b6edb2", "melee/scythe-reap", .66, 3],
        "채찍술사": ["orbit", "#93daff", "lightning/thunderclap", 1.1, 4],
        "원반 사냥꾼": ["orbit", "#f2d688", "projectiles/energy-disc", -.82, 2],
        "변신술사": ["cut", "#ff9c72", "melee/claw-swipe", .23, 5],
    };

    const ultimateFinishes = {
        "검사": ["impacts/crit-hit"],
        "암살자": ["shadow/grasping-hands", .19, 1, 230],
        "창술사": ["melee/spear-sweep", .21, 3, 225],
        "격투가": ["explosions/cartoon-pow", .16, 1, 225],
        "해머 전사": ["explosions/dirt-explosion", .17, 3, 220],
        "거너": ["projectiles/muzzle-shotgun", .20, 5, 202],
        "궁수": ["nature/thorns", .31, 5, 195],
        "포격수": ["fire/flame-pillar"],
        "원소술사": ["lightning/lightning-strike"],
        "비전술사": ["arcane/arcane-beam", .20, 1, 300],
        "성기사": ["holy/resurrection", .21, 3, 245],
        "사령술사": ["shadow/soul-drain", .18, 5, 210],
        "드루이드": ["nature/root-snare", .22, 5, 225],
        "연금술사": ["nature/acid-splash", .25, 5, 216],
        "엔지니어": ["scifi/emp-blast", .22, 3, 225],
        "낫술사": ["shadow/eclipse", .28, 1, 220],
        "채찍술사": ["water/geyser", .26, 3, 235],
        "원반 사냥꾼": ["scifi/laser-grid", .25, 3, 205],
        "변신술사": ["shadow/dark-explosion", .24, 1, 255],
    };

    const swordBeats = [[0, -.46, .82, 1], [.16, .43, .9, -1], [.36, 0, 1.16, 1]];
    const meteorLandings = [[1, -26, .40, .67], [-58, -16, .12, .78], [65, 12, .30, .95],
        [-1, 28, .23, .62], [2, 35, .45, 1.25]];
    const frostFormations = [[45, -42, .69], [-91, -17, .54], [-58, -6, .95],
        [87, 15, .61], [-17, 32, 1.12], [36, 42, .82]];
    const stormBranches = [
        [-45, -181, -37, -151, -63, -125, -39, -117, -48, -95, 2, -77, -11, -59,
            28, -44, 7, -21, 14, 16],
        [-63, -125, -105, -113, -96, -95, -127, -78, -118, -63, -158, -41],
        [-105, -113, -126, -120, -152, -95, -183, -100, -204, -75],
        [2, -77, 42, -91, 31, -108, 64, -119, 63, -133, 104, -147],
        [31, -108, 19, -134, 43, -156, 84, -166, 107, -191],
        [28, -44, 60, -54, 59, -39, 98, -26, 89, -10, 142, 8],
        [98, -26, 125, -44, 151, -38, 178, -58, 208, -51],
        [7, -21, -22, -16, -16, -1, -61, 4, -84, 31, -122, 20, -159, 47, -203, 42],
    ];

    // HUD stills use the frame and crop bounds in atlas-cell pixels.
    const techniqueStills = {
        "arcane/arcane-beam": [4, 3, 29, 90, 35],
        "arcane/arcane-orb": [6, 17, 13, 63, 79],
        "arcane/blink-in": [4, 17, 18, 62, 67],
        "arcane/portal": [1, 16, 18, 70, 69],
        "arcane/spell-charge": [8, 9, 16, 71, 66],
        "arcane/star-fall": [6, 2, 9, 79, 77],
        "explosions/grenade": [5, 33, 26, 52, 43],
        "explosions/plasma-explosion": [5, 1, 4, 91, 88],
        "explosions/smoke-bomb": [6, 10, 32, 81, 45],
        "fire/fire-breath": [4, 0, 29, 94, 41],
        "fire/fire-ring": [2, 7, 39, 82, 29],
        "fire/fireball": [5, 6, 33, 80, 26],
        "fire/meteor": [2, 6, 17, 89, 73],
        "fire/spirit-flame": [2, 31, 15, 35, 60],
        "holy/divine-shield": [4, 13, 16, 68, 67],
        "holy/heal": [5, 29, 19, 38, 61],
        "holy/holy-pillar": [3, 9, 0, 77, 95],
        "holy/smite": [3, 5, 2, 85, 92],
        "ice/ice-crystal": [1, 34, 24, 35, 56],
        "ice/ice-lance": [3, 16, 35, 76, 21],
        "impacts/parry": [1, 29, 33, 29, 29],
        "lightning/chain-lightning": [2, 2, 31, 88, 32],
        "lightning/charge-up": [7, 26, 44, 50, 46],
        "lightning/lightning-strike": [3, 28, 0, 40, 90],
        "lightning/plasma-ball": [0, 19, 4, 57, 86],
        "lightning/tesla-coil": [8, 12, 28, 72, 50],
        "lightning/thunderclap": [1, 24, 31, 48, 38],
        "lightning/zap-hit": [2, 6, 27, 76, 45],
        "melee/claw-swipe": [1, 27, 23, 42, 48],
        "melee/double-slash": [3, 4, 18, 52, 57],
        "melee/hammer-smash": [1, 33, 40, 28, 30],
        "melee/heavy-cleave": [2, 19, 30, 38, 39],
        "melee/scythe-reap": [4, 3, 28, 90, 42],
        "melee/spear-sweep": [1, 11, 37, 72, 25],
        "melee/spin-slash": [3, 8, 36, 75, 32],
        "melee/thrust": [2, 12, 35, 60, 25],
        "melee/uppercut": [2, 32, 13, 58, 82],
        "melee/whip-crack": [3, 5, 38, 69, 30],
        "moves/arrow-shot": [5, 54, 32, 30, 21],
        "moves/dash-strike": [1, 4, 30, 60, 45],
        "moves/earth-stomp": [2, 29, 43, 44, 32],
        "moves/ground-pound": [2, 16, 48, 68, 33],
        "moves/pistol-shots": [1, 36, 41, 48, 16],
        "moves/rocket-launcher": [1, 2, 50, 52, 14],
        "moves/sword-combo": [3, 27, 23, 40, 44],
        "nature/acid-splash": [4, 1, 48, 95, 34],
        "nature/leaf-storm": [4, 5, 18, 72, 75],
        "nature/poison-cloud": [9, 1, 39, 94, 20],
        "nature/root-snare": [3, 18, 36, 56, 30],
        "nature/thorns": [3, 3, 32, 81, 29],
        "nature/tornado": [2, 8, 2, 63, 90],
        "nature/toxic-puddle": [4, 2, 31, 92, 34],
        "nature/vine-whip": [5, 14, 45, 73, 29],
        "pickups/potion": [10, 37, 17, 21, 60],
        "projectiles/arrow": [2, 29, 41, 59, 15],
        "projectiles/energy-disc": [9, 20, 30, 70, 40],
        "projectiles/muzzle-pistol": [0, 35, 40, 30, 17],
        "projectiles/muzzle-shotgun": [0, 23, 33, 43, 35],
        "projectiles/muzzle-smg": [4, 18, 26, 64, 48],
        "scifi/scanner": [2, 6, 10, 85, 75],
        "scifi/tractor-beam": [7, 20, 4, 55, 84],
        "shadow/curse": [2, 22, 13, 53, 72],
        "shadow/dark-explosion": [2, 13, 22, 70, 63],
        "shadow/grasping-hands": [3, 0, 12, 91, 72],
        "shadow/hex-sigil": [8, 11, 8, 73, 74],
        "shadow/life-steal": [0, 54, 32, 36, 36],
        "shadow/shadow-tendrils": [2, 10, 17, 77, 67],
        "shadow/soul-drain": [10, 5, 30, 90, 37],
    };

    const augmentMotifs = {
        "사냥 감각": "status/haste",
        "가벼운 발": "nature/leaf-storm",
        "응급 회복": "holy/heal",
        "곧은 칼날": "melee/sword-slash",
        "전투 준비": "arcane/spell-charge",
        "유리날개": "ice/snowflake-burst",
        "새벽 걸음": "holy/feather-burst",
        "갑각 외투": "holy/divine-shield",
        "상처 봉합": "nature/healing-bloom",
        "긴 손잡이": "pickups/loot-beam",
        "균열 추적": "nature/earth-spike",
        "별빛 잔재": "arcane/star-fall",
    };

    const common = {
        swing: "melee/double-slash melee/heavy-cleave melee/spin-slash",
        echo: "melee/double-slash ice/snowflake-burst",
        hit: "impacts/hit-spark impacts/hit-flash impacts/crit-hit",
        hurt: "impacts/hit-flash impacts/blunt-hit",
        heal: "holy/heal holy/heal-aoe nature/healing-bloom",
        augment: "holy/blessing holy/feather-burst holy/sunburst",
        revive: "holy/resurrection",
        finisher: "holy/sunburst",
        crit: "ui/crit-number",
        telegraph: "ui/exclamation",
        exposed: "status/confused",
        mark: "status/cursed",
        stun: "status/stunned",
        poison: "status/poisoned",
        slow: "status/slowed",
        levelup: "ui/level-up",
        streak: "ui/confetti",
    };

    // Whole-move sprites include anticipation or impact outside the event they accompany.
    const windows = {
        "explosions/nuke": [1, 8],
        "fire/meteor": [0, 1],
        "holy/smite": [3, 9],
        "lightning/lightning-strike": [3, 8],
        "moves/arrow-shot": [4, 6],
        "moves/fireball-throw": [1, 2],
        "moves/ground-pound": [2, 8],
        "moves/holy-smite": [2, 8],
        "moves/ice-lance-throw": [1, 2],
        "moves/lightning-call": [3, 8],
        "moves/meteor-call": [4, 9],
        "moves/pistol-shots": [1, 1],
        "moves/rocket-launcher": [1, 1],
        "ui/crit-number": [9, 11],
        "ui/level-up": [0, 2],
    };

    function sheetFor(category) {
        if (!sheets.has(category)) {
            const image = new Image();
            image.src = "molt-fx-" + category + ".webp";
            sheets.set(category, image);
        }
        return sheets.get(category);
    }

    async function loadTechniqueIcon(job, slot) {
        const casts = skillCasts[job];
        if (!casts) return undefined;
        const release = casts[4];
        const id = slot === "r" && !casts.slice(0, 3).includes(release)
            ? release : casts[castIndex[slot]];
        const still = techniqueStills[id];
        if (!still) return undefined;

        const { category, row } = rows.get(id);
        const [frame, x, y, width, height] = still;
        const image = sheetFor(category);
        try {
            await image.decode();
        } catch {
            return undefined;
        }
        return (ctx) => {
            const { width: iconWidth, height: iconHeight } = ctx.canvas;
            const scale = Math.min(2, (iconWidth - 4) / width, (iconHeight - 4) / height);
            const w = Math.round(width * scale);
            const h = Math.round(height * scale);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(image, frame * tile + x, row * tile + y, width, height,
                Math.floor((iconWidth - w) / 2), Math.floor((iconHeight - h) / 2), w, h);
        };
    }

    function draw(ctx, id, phase, x, y, size, { angle = 0, flip = false, alpha = 1 } = {}) {
        const location = rows.get(id);
        if (!location) return false;
        const image = sheetFor(location.category);
        if (image.naturalWidth !== tile * columns) return false;
        const frame = Math.max(0, Math.min(columns - 1, Math.floor(phase * columns)));
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        if (angle) ctx.rotate(angle);
        if (flip) ctx.scale(-1, 1);
        ctx.globalAlpha *= alpha;
        ctx.drawImage(image, tile * frame, tile * location.row, tile, tile,
            -size / 2, -size / 2, size, size);
        ctx.restore();
        return true;
    }

    function warm(lead, aid) {
        for (const group of [common, augmentMotifs, jobs[lead] || {}, skillCasts[lead] || [],
            jobs[aid] || {}]) {
            for (const names of Object.values(group)) {
                for (const id of names.split(" ")) sheetFor(rows.get(id).category);
            }
        }
        const style = ultimateStyles[lead];
        if (style) {
            for (const id of [style[2], ultimateFinishes[lead][0]]) {
                sheetFor(rows.get(id).category);
            }
        }
    }

    function arenaPath(ctx, color, alpha, points, width = 0) {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        for (let index = 2; index < points.length; index += 2) {
            ctx.lineTo(points[index], points[index + 1]);
        }
        if (width) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.stroke();
        } else {
            ctx.fillStyle = color;
            ctx.fill();
        }
    }

    function arenaEdge(camera, x, y, angle) {
        const horizontal = Math.cos(angle);
        const vertical = Math.sin(angle);
        const edgeX = camera.x + (horizontal > 0 ? camera.width : 0);
        const edgeY = camera.y + (vertical > 0 ? camera.height : 0);
        return Math.min(
            Math.abs(horizontal) > 1e-6 ? (edgeX - x) / horizontal : Infinity,
            Math.abs(vertical) > 1e-6 ? (edgeY - y) / vertical : Infinity
        );
    }

    const clamp = value => Math.max(0, Math.min(1, value));

    function envelope(age, duration, attack = .04) {
        return clamp(age / attack) * clamp((duration - age) / (duration - attack));
    }

    function glow(ctx, x, y, radius, color, alpha) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
        light.addColorStop(0, color + "90");
        light.addColorStop(.42, color + "37");
        light.addColorStop(1, color + "00");
        ctx.globalAlpha = alpha;
        ctx.fillStyle = light;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    const perspective = (depth, distance = 240) =>
        1 / (1 - Math.max(-.75, Math.min(.36, depth / distance)));

    function groundGlow(ctx, x, y, radius, color, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, .32);
        glow(ctx, 0, 0, radius, color, alpha);
        ctx.restore();
    }

    const ribbonSteps = 22;
    const ribbon = new Float32Array((ribbonSteps + 1) * 9);
    const bladeFaces = ["#efb96d", "#ffd78d", "#ffe7ac", "#fff2d2"];
    const bladeBacks = ["#885044", "#b06b42", "#df9261", "#f5b37a"];

    function ribbonPoint(offset, radius, x, y, tilt, altitude, focalLength) {
        const depth = radius * y;
        const zoom = perspective(depth, focalLength);
        ribbon[offset] = radius * x * zoom;
        ribbon[offset + 1] = (depth * .55 - altitude - radius * tilt) * zoom;
    }

    function bladeStrip(ctx, from, to, inner, outer, color, alpha) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(ribbon[from + inner], ribbon[from + inner + 1]);
        ctx.lineTo(ribbon[from + outer], ribbon[from + outer + 1]);
        ctx.lineTo(ribbon[to + outer], ribbon[to + outer + 1]);
        ctx.lineTo(ribbon[to + inner], ribbon[to + inner + 1]);
        ctx.fill();
    }

    function swordFinale(ctx, age, angle, stage, span, fade, foreground, split) {
        const radius = Math.min(292, Math.max(82, span * .49)) * (1 + stage * .07);
        for (const [delay, rotation, scale, flip] of swordBeats) {
            const beat = age - delay;
            if (beat < 0 || beat >= .3) continue;
            const life = (.13 + .87 * envelope(beat, .3, .035)) * fade;
            const reach = radius * scale * (.66 + .34 * (1 - (1 - clamp(beat / .15)) ** 3));
            const heading = angle + rotation;
            const travel = clamp(beat / .26);
            const focalLength = radius * 2.2;
            const pitch = (.15 - Math.sin(travel * 3.5 + .4 + delay * 9) * .64) * flip;
            const roll = Math.cos(travel * 3.3 + delay * 5) * .3;
            const altitude = reach * .19 + 17;
            for (let index = 0; index <= ribbonSteps; index++) {
                const fraction = index / ribbonSteps;
                const offset = index * 9;
                const swept = -2.78 + fraction * 3.76 + travel * 1.36;
                const theta = heading + flip * swept;
                const x = Math.cos(theta);
                const y = Math.sin(theta);
                const tilt = Math.sin(swept) * pitch + Math.cos(swept) * roll;
                const taper = Math.sin(fraction * Math.PI) ** .84;
                const tip = reach * (.76 + fraction * .24);
                ribbonPoint(offset, tip * (1 - taper * .38), x, y, tilt, altitude, focalLength);
                ribbonPoint(offset + 2, tip * (1 - taper * .11), x, y, tilt, altitude, focalLength);
                ribbonPoint(offset + 4, tip, x, y, tilt, altitude, focalLength);
                ribbonPoint(offset + 6, tip, x, y, tilt,
                    altitude - (3 + reach * .055) * taper, focalLength);
                ribbon[offset + 8] = tip * y;
            }
            if (!foreground) {
                glow(ctx, 0, -altitude * .83, reach * .89, "#ed7b39", life * .49);
                ctx.globalAlpha = life * .76;
                draw(ctx, "melee/sword-slash", .11 + beat * 2,
                    Math.cos(heading) * reach * .57, Math.sin(heading) * reach * .32 - altitude,
                    reach * 1.14, { angle: heading - .3 });
            }

            for (let index = 1; index <= ribbonSteps; index++) {
                const from = (index - 1) * 9;
                const to = index * 9;
                const depth = (ribbon[from + 8] + ribbon[to + 8]) / 2;
                if ((depth > split) !== foreground) continue;
                const light = clamp(.42 + Math.cos(index * .21 + heading) * .38 - pitch * .34);
                const shade = Math.round(light * 3);
                const alpha = life * (foreground ? .76 : .92);
                bladeStrip(ctx, from, to, 4, 6, bladeBacks[shade], alpha);
                bladeStrip(ctx, from, to, 0, 2,
                    light < .21 ? bladeBacks[shade] : bladeFaces[Math.max(0, shade - 1)], alpha);
                bladeStrip(ctx, from, to, 2, 4, bladeFaces[shade], alpha);
                const edge = [ribbon[from + 4], ribbon[from + 5], ribbon[to + 4], ribbon[to + 5]];
                const zoom = perspective(depth, focalLength);
                arenaPath(ctx, "#ffba64", alpha * .84, edge, zoom * 4.7);
                arenaPath(ctx, "#fff5d7", life * .93, edge, zoom * 1.9);
                if (index % 2 === 0) {
                    const x = ribbon[to + 4];
                    const y = ribbon[to + 5] - 6 - index % 5 * 6;
                    ctx.fillStyle = index % 4 ? "#ffaf54" : "#fff4ca";
                    ctx.fillRect(Math.round(x), Math.round(y), 3 + index % 4, 2);
                }
            }
        }

        if (foreground) return;
        const burst = age - .39;
        if (burst < 0 || burst >= .39) return;
        const brightness = envelope(burst, .39, .025) * fade;
        ctx.rotate(angle);
        ctx.translate(radius * .98, -radius * .24);
        glow(ctx, 0, 0, radius * .76, "#ffb353", brightness);
        const core = radius * (.38 + burst * .42);
        const points = [-core, 0, -core * .17, -core * .12, 0, -core * .78,
            core * .12, -core * .15, core * .88, 0, core * .12, core * .12, 0, core * .65,
            -core * .15, core * .15];
        arenaPath(ctx, "#ffac53", brightness * .89, points);
        ctx.save();
        ctx.scale(.61, .61);
        arenaPath(ctx, "#fff5d6", brightness, points);
        ctx.restore();
        ctx.globalAlpha = brightness;
        draw(ctx, ultimateFinishes["검사"][0], .14 + burst * 1.8, 0, 0, radius * 1.4);
        for (let index = 0; index < stage; index++) {
            draw(ctx, "melee/double-slash", .12 + burst * 1.4,
                -radius * (.38 + index * .3), -radius * (.3 + index % 2 * .4),
                radius * .77, { angle: index * .63, alpha: .51 });
        }
        for (let index = 0; index < 21 + stage * 3; index++) {
            const direction = index * 2.4;
            const distance = radius * (index % 5 + 3) * (.024 + burst * .54);
            const length = (index % 4 + 1) * (10 - burst * 7);
            ctx.save();
            ctx.rotate(direction);
            arenaPath(ctx, index % 3 ? "#ffb14d" : "#fff4cb", brightness,
                [distance, -2, distance + length, 0, distance + 3, 3, distance - 3, 1]);
            if (index % 3 === 0) {
                arenaPath(ctx, "#ff9e59", brightness * .44,
                    [distance, 0, distance - length * 1.6, -2], 2);
            }
            ctx.restore();
        }
    }

    function meteorFinale(ctx, age, stage, fade, flank, foreground, split) {
        for (const [anchor, y, landing, weight] of meteorLandings) {
            const x = Math.abs(anchor) === 1 ? anchor * flank : anchor;
            const impact = age - landing;
            const fall = clamp(-impact / .34);
            const energy = envelope(impact, .4, .035) * fade;
            const approach = (1 - fall ** 2) * fade;
            if (!foreground && impact > -.34 && impact < .4) {
                const foot = perspective(y);
                const shadow = (18 + 31 * fall) * weight * foot;
                groundGlow(ctx, x, y, shadow, "#21121d", approach * .91);
                groundGlow(ctx, x, y, (45 + 33 * energy) * foot, "#ff7b36",
                    (approach * .53 + energy * .94) * weight);
            }
            const depth = y - fall * 115;
            if ((depth > split) !== foreground) continue;
            const zoom = perspective(depth);
            ctx.save();
            ctx.translate(x, y);
            if (impact < 0 && impact > -.34) {
                const direction = x > 52 ? -1 : 1;
                const drift = 110 * direction;
                const altitude = (208 + weight * 59) * fall;
                ctx.translate(-fall * drift * zoom, (depth - y) * .35 - altitude * zoom);
                ctx.rotate(Math.atan2(altitude * zoom + 42, drift * zoom));
                const rock = weight * (20 + stage * 2) * zoom;
                const length = rock * (5 + fall * 7);
                const opacity = fade * (foreground ? .75 : .94) * (.53 + zoom * .36);
                glow(ctx, 0, 0, rock * 3.7, "#ff6c38", opacity);
                arenaPath(ctx, "#a93425", opacity * .77, [-length, -2, -length * .62, -rock * .9,
                    -rock * 1.5, -rock, rock * .67, -rock * .54, rock, 0, rock * .3, rock,
                    -rock * 2.7, rock * .84, -length * .6, rock * .44]);
                arenaPath(ctx, "#ff9c40", opacity, [-length * .85, 1, -rock * 3, -rock * .56,
                    rock * .48, -rock * .53, rock * .78, -.12, rock * .2, rock * .59,
                    -rock * 2.9, rock * .37]);
                ctx.globalAlpha = opacity;
                draw(ctx, "fire/fireball", .2 + age * .3, -rock * 2.1, 0, rock * 8.1,
                    { alpha: .84 });
                ctx.scale(rock, rock);
                arenaPath(ctx, "#6e211d", opacity, [-.94, -.29, -.44, -.87, .39, -.81, .93, -.42,
                    1.18, .26, .41, .78, -.52, .7, -1.03, .25]);
                arenaPath(ctx, "#f58042", opacity, [-.94, -.29, -.44, -.87, .39, -.81, .93, -.42,
                    .31, -.17, -.34, -.32]);
                arenaPath(ctx, "#ad4528", opacity, [-.34, -.32, .31, -.17, 1.18, .26,
                    .41, .78, -.32, .35]);
                arenaPath(ctx, "#ffe5a4", opacity, [.39, -.81, .93, -.42, 1.18, .26,
                    .68, .03, .52, -.44, .1, -.42]);
            } else if (impact >= 0 && impact < .4) {
                ctx.scale(zoom, zoom);
                const brightness = energy * (foreground ? .73 : .97);
                const height = weight * (108 + stage * 10) * (.36 + .64 * clamp(impact / .065));
                glow(ctx, 0, -height * .2, height, "#f66032", brightness);
                ctx.globalAlpha = brightness;
                draw(ctx, "explosions/big-explosion", .16 + impact * 1.5, 0, -height * .18,
                    height * 1.55, { alpha: .83 });
                for (let tongue = -2; tongue <= 2; tongue++) {
                    const lean = tongue * 18;
                    const tip = height * (.95 - Math.abs(tongue) * .17);
                    const base = tongue * height * .09;
                    const sway = Math.sin(impact * 46 + tongue * 1.7) * height * .12;
                    ctx.globalAlpha = brightness * .89;
                    ctx.fillStyle = tongue % 2 ? "#ffac48" : "#ed5730";
                    ctx.beginPath();
                    ctx.moveTo(base - 13, 1);
                    ctx.quadraticCurveTo(base - lean * .31 - 25, -tip * .5, base + lean + sway, -tip);
                    ctx.quadraticCurveTo(base + lean * .19, -tip * .37, base + 16, -3);
                    ctx.fill();
                    arenaPath(ctx, "#ffdd88", brightness * .57, [base - 8, -4,
                        base - 13, -tip * .3, base + lean + sway, -tip * .68, base + 11,
                        -tip * .13, base + 9, -1]);
                }
                ctx.globalAlpha = brightness;
                draw(ctx, ultimateFinishes["포격수"][0], .16 + impact * 1.57,
                    0, -height * .45, height * 2.04);
                const embers = Math.round(20 * weight) + stage * 3;
                for (let ember = 0; ember < embers; ember++) {
                    const spread = (ember % 7 - 3) * (3 + impact * 59);
                    const lift = impact * (139 + ember % 5 * 40) + (ember % 4) * height * .09;
                    ctx.globalAlpha = brightness * (.49 + ember % 3 * .23);
                    ctx.fillStyle = ember % 3 ? "#ff772a" : "#ffe49b";
                    ctx.fillRect(Math.round(spread), Math.round(-lift), 2 + ember % 3,
                        3 + ember % 5);
                }
            }
            ctx.restore();
        }
    }

    const crystalSides = 6;
    const crystalAngles = Array.from({ length: crystalSides }, (_, side) =>
        (side + .5) * Math.PI * 2 / crystalSides);
    const crystalFaces = ["#72c1e9", "#3e80ba", "#184b83", "#427fba", "#a6ddf3", "#e9fcff"];
    const crystalMesh = new Float32Array(crystalSides * 4);

    function crystal(ctx, x, y, height, width, tilt, alpha) {
        const shoulderX = tilt * .64;
        const shoulderHeight = height * .69;
        for (let side = 0; side < crystalSides; side++) {
            const theta = crystalAngles[side];
            const across = Math.cos(theta);
            const depth = Math.sin(theta) * width * .72;
            const zoom = perspective(y + depth);
            const offset = side * 4;
            crystalMesh[offset] = x + across * width * .74 * zoom;
            crystalMesh[offset + 1] = y + depth * .6 * zoom;
            crystalMesh[offset + 2] = x + (shoulderX + across * width) * zoom;
            crystalMesh[offset + 3] = y + (depth * .6 - shoulderHeight) * zoom;
        }
        const tipZoom = perspective(y);
        const tipX = x + tilt * tipZoom;
        const tipY = y - height * tipZoom;
        // The four walls that face the camera go over the two visible rear facets of the cap.
        for (const side of [3, 4, 0, 2, 5, 1]) {
            const left = side * 4;
            const right = ((side + 1) % crystalSides) * 4;
            const lx = crystalMesh[left + 2];
            const ly = crystalMesh[left + 3];
            const rx = crystalMesh[right + 2];
            const ry = crystalMesh[right + 3];
            arenaPath(ctx, crystalFaces[side], alpha,
                [lx, ly, rx, ry, tipX, tipY]);
            if (side === 3 || side === 4) continue;
            arenaPath(ctx, crystalFaces[side], alpha * .93, [crystalMesh[left], crystalMesh[left + 1],
                crystalMesh[right], crystalMesh[right + 1], rx, ry, lx, ly]);
            arenaPath(ctx, side % 2 ? "#a7e6ff" : "#e2fbff", alpha * .74,
                [crystalMesh[left], crystalMesh[left + 1], lx, ly, tipX, tipY], 1.1);
            if (side === 0 || side === 1) {
                const glintX = (lx + rx) / 2;
                const glintY = (ly + ry) / 2;
                arenaPath(ctx, "#bbf5ff", alpha * .81, [glintX - width * .16, glintY + height * .43,
                    glintX - width * .1, glintY + height * .13, glintX + width * .2, glintY - 2,
                    glintX + width * .12, glintY + height * .22]);
            }
        }
    }

    function stormFinale(ctx, age, stage, fade, flank, foreground, split) {
        for (let index = 0; index < frostFormations.length; index++) {
            const [x, y, weight] = frostFormations[index];
            const rise = clamp((age - index * .015) / .12);
            if (rise === 0 && index > 0) continue;
            const height = (1 - (1 - rise) ** 3) * (108 + stage * 13) * weight;
            const alpha = (1 - clamp((age - .35) / .39)) * fade;
            const tilt = (index % 3 - 1) * height * .31;
            const width = 12 + height * .18;
            if (!foreground) {
                groundGlow(ctx, x, y, width * 1.48, "#152342", alpha * rise);
                groundGlow(ctx, x, y, width * 2.45, "#73cbf5", alpha * rise * .85);
            }
            if ((y > split) !== foreground) continue;
            const opacity = alpha * (foreground ? .75 : .94);
            if (rise > 0) {
                if (!foreground) glow(ctx, x, y - height * .54, height * .76, "#49b7f9", opacity * .66);
                crystal(ctx, x, y, height, width, tilt, opacity);
            }
            ctx.globalAlpha = opacity;
            const zoom = perspective(y);
            draw(ctx, "ice/ice-crystal", .15 + age * .61, x, y - height * .21 * zoom,
                (86 + height * .48) * zoom, { alpha: .42 });
        }

        const strike = age - .31;
        if (strike < 0 || strike >= .42) return;
        const flash = (.27 + .73 * (1 - clamp(strike / .29))) *
            (1 - clamp((strike - .27) / .15)) * fade;
        const spread = 1 + stage * .07;
        ctx.scale(Math.max(1, flank / 140) * spread, spread);
        if (!foreground) glow(ctx, 5, -55, 139, "#746cfe", flash * .8);
        ctx.lineJoin = "bevel";
        for (const [index, path] of stormBranches.entries()) {
            if (foreground !== (index === 7)) continue;
            const thickness = index === 0 ? 7 : path.length > 8 ? 3.6 : 2;
            const charge = flash * (foreground ? .58 : 1) *
                (.79 + .21 * Math.cos(index * 1.9 + strike * 38));
            arenaPath(ctx, "#7763fa", charge * .35, path, thickness * 3.2);
            arenaPath(ctx, "#55b9ff", charge * .94, path, thickness * 1.38);
            arenaPath(ctx, "#eafbff", charge, path, thickness * .52);
        }
        ctx.globalAlpha = flash * .83;
        if (!foreground) {
            draw(ctx, ultimateFinishes["원소술사"][0], .25 + strike * 1.4, 10, -70, 239);
            draw(ctx, "ice/ice-shatter", .13 + strike * 1.55, 8, 12, 203);
        }
        for (let shard = 0; shard < 18 + stage * 3; shard++) {
            const direction = shard * 2.4;
            const distance = 22 + strike * (110 + shard % 6 * 72);
            const depth = Math.sin(direction) * distance * .54;
            if ((depth > split) !== foreground) continue;
            const zoom = perspective(depth);
            const x = Math.cos(direction) * distance * zoom;
            const y = depth + 18 - strike * 38 * zoom;
            arenaPath(ctx, shard % 3 ? "#7bddff" : "#f3fcff", flash * (foreground ? .63 : .91),
                [x, y + 3 * zoom, x + 2 * zoom, y - 4 * zoom,
                    x + (7 + shard % 4) * zoom, y, x + 3 * zoom, y + 6 * zoom]);
        }
    }

    function prepareUltimate(game, camera, stage, reduced, terminalAge) {
        const cast = game.effects.findLast(effect => effect.kind === "cast" && effect.slot === "r");
        let cue = ultimateCues.get(game);
        if (cast && cast !== cue?.cast) {
            cue = { cast };
            ultimateCues.set(game, cue);
        }
        if (!cue) return;
        if (cue.start === undefined) {
            // The first resolved attack exists even on a miss, including delayed projectiles.
            const release = game.effects.find(effect => effect.slot === "r" &&
                ["swing", "shot", "zone"].includes(effect.kind));
            if (!release) return;
            cue.start = game.time - (release.duration - release.remaining);
            cue.stage = stage;
            cue.origin = release.kind === "zone" ? release : cue.cast;
        }

        const age = Math.max(0, game.time - cue.start + terminalAge);
        const life = 1 - age / ultimateDuration;
        const terminalFade = 1 - terminalAge / .4;
        if (reduced || life <= 0 || terminalFade <= 0) return;
        const { width, height, x: left, y: top } = camera;
        const { x, y } = cue.origin;
        const centerX = Math.max(left + width * .22, Math.min(left + width * .78, x));
        const centerY = Math.max(top + height * .22, Math.min(top + height * .78, y));
        const unit = Math.min(1.8, Math.max(.65, Math.min(width, height) / 270));
        const split = (clamp((game.player.y - centerY) / (unit * 76) + .5) - .5) * unit * 76;
        return { cue, camera, age, life, terminalFade, centerX, centerY, unit, split };
    }

    function arenaUltimate(ctx, frame, foreground) {
        if (!frame) return;
        const { cue, camera, age, life, terminalFade, centerX, centerY, unit, split } = frame;
        const { width, height, x: left, y: top } = camera;
        ctx.save();
        ctx.translate(Math.round(centerX), Math.round(centerY));
        if (cue.cast.job === "검사") {
            const span = width * .42 + Math.min(width, height) * .86;
            swordFinale(ctx, age, cue.cast.angle, cue.stage, span, terminalFade, foreground, split);
            ctx.restore();
            return;
        }
        if (cue.cast.job === "포격수" || cue.cast.job === "원소술사") {
            const scale = unit * .88;
            ctx.scale(scale, scale);
            const drawFinale = cue.cast.job === "포격수" ? meteorFinale : stormFinale;
            drawFinale(ctx, age, cue.stage, terminalFade, width * .29 / scale,
                foreground, split / scale);
            ctx.restore();
            return;
        }

        const [pattern, color, sprite, bend, trails] = ultimateStyles[cue.cast.job];
        const length = Math.hypot(width, height);
        const progress = 1 - life ** 3;
        const opacity = Math.min(1, .29 + age / .08) * life ** 2 * terminalFade;
        const count = trails + cue.stage;
        ctx.save();
        if (pattern === "rays" || pattern === "cracks") ctx.rotate(cue.cast.angle);
        for (let index = 0; index < count; index++) {
            const lane = index - (count - 1) / 2;
            const phase = Math.max(0, progress - (index % 3) * .085);
            const distance = length * (.26 + phase * .58);
            const spread = lane * unit;
            const depth = (index % 2 ? .70 : -.79) * (36 + index % 3 * 17) * unit;
            if ((depth > split) !== foreground) continue;
            const zoom = perspective(depth, 175 * unit);
            const alpha = opacity * (foreground ? .66 : .79) * (.73 + zoom * .22);
            const thickness = unit * (2.4 + cue.stage * .48);
            let tipX;
            let tipY;
            let angle = 0;
            let size = unit * (92 + cue.stage * 8);
            let frame = .19 + phase * .45;

            ctx.save();
            ctx.scale(zoom, zoom);
            switch (pattern) {
            case "cut": {
                const sweep = cue.cast.angle + lane * bend * 2 / (count - 1);
                ctx.rotate(sweep);
                const head = arenaEdge(camera, centerX, centerY, sweep) * (.73 + phase * .39);
                const tail = -arenaEdge(camera, centerX, centerY, sweep + Math.PI) * 1.08;
                const arc = (index % 2 ? -1 : 1) * (.11 + phase * .1) *
                    Math.min(width, height);
                const bevel = thickness * (5.5 - index % 3);
                const middle = spread * 12 + arc;
                const finish = spread * 14;
                const spine = [tail, arc * -.55, tail * .55, middle * .55,
                    tail * .13, middle, head * .36, middle * .75, head * .76, finish * .63,
                    head, finish];
                arenaPath(ctx, color, alpha * .42, [...spine,
                    head * .68, finish * .66 + bevel * .75, head * .28, middle * .7 + bevel,
                    tail * .13, middle + bevel, tail * .58, middle * .44 + bevel * .6]);
                arenaPath(ctx, color, alpha * .69, spine, thickness * 2.2);
                arenaPath(ctx, "#fff2cd", alpha * .9, spine, thickness * .48);
                tipX = head * .57;
                tipY = middle * .7;
                frame = .09 + phase * .23;
                break;
            }
            case "rays": {
                const cross = cue.cast.job === "비전술사";
                const side = cross && index % 2 ? -1 : 1;
                tipX = distance * side;
                tipY = spread * 24 + lane * distance * bend * .24;
                const tail = spread * (cross ? -48 : 19 + (1 - phase) * 20);
                const points = [-tipX * (cross ? .94 : .4), tail, tipX * .35, tipY * .66, tipX, tipY];
                arenaPath(ctx, color, alpha * .27, points, thickness * (cross ? 9 : 5));
                arenaPath(ctx, color, alpha * .71, points, thickness * (cross ? 3.2 : 1.9));
                arenaPath(ctx, "#fff0d8", alpha * .88, points, thickness * .67);
                tipX *= .78;
                tipY *= .82;
                angle = Math.atan2(tipY - tail, tipX);
                break;
            }
            case "rain": {
                const raise = cue.cast.job === "성기사";
                const travel = phase * 1.16 + (index * 3 % count) / count * .42;
                const path = raise ? 1 - travel : travel;
                const shift = (path - .55) * height * bend;
                const head = height * (-.24 + path * 1.48);
                tipX = left - centerX + width * ((index + .55) / count) + shift;
                tipY = top - centerY + head;
                const tailY = tipY + (raise ? 1 : -1) * height * (.56 + (index % 3) * .08);
                const tailX = tipX - (tipY - tailY) * bend;
                const flare = thickness * (raise ? 7 : 3.9);
                arenaPath(ctx, color, alpha * .32, [tailX - flare, tailY, tailX + flare, tailY,
                    tipX + flare * .6, tipY - 18 * unit, tipX, tipY,
                    tipX - flare * .7, tipY - 16 * unit]);
                const streak = [tailX, tailY, tailX + (tipX - tailX) * .42 + spread * 5,
                    tailY + (tipY - tailY) * .42, tipX, tipY];
                arenaPath(ctx, color, alpha * .81, streak, thickness * (raise ? 2.4 : 1.6));
                arenaPath(ctx, "#eaf6ef", alpha * .78, streak, thickness * .55);
                angle = Math.atan2(tipY - tailY, tipX - tailX);
                size *= 1.25 + (index % 3) * .16;
                break;
            }
            case "cracks": {
                angle = lane * bend / Math.max(1, trails - 2) + .12 * (index % 2);
                const reach = distance * (.78 + .18 * (index % 3));
                tipX = Math.cos(angle) * reach;
                tipY = Math.sin(angle) * reach;
                const jointX = tipX * .43;
                const jointY = tipY * .38 + (index % 2 ? 19 : -21) * unit;
                const fissure = [-spread * 3, spread * 5, jointX, jointY,
                    tipX * .61, tipY * .5 - spread * 3, tipX, tipY];
                arenaPath(ctx, color, alpha * .25, fissure, thickness * 5);
                arenaPath(ctx, color, alpha * .84, fissure, thickness * 1.4);
                arenaPath(ctx, color, alpha * .46, [jointX, jointY,
                    tipX * .58, jointY * .7 - spread * 15,
                    tipX * .81, tipY * .66 - spread * 12], thickness * .73);
                tipX *= .60;
                tipY *= .58;
                break;
            }
            case "orbit": {
                const heading = cue.cast.angle + lane * (Math.PI * 2 / count) + phase * bend;
                const points = [];
                for (let step = 0; step <= 7; step++) {
                    const sweep = heading + bend * (step - 7) / 3.5;
                    const radius = (.29 + phase * .48) * (.56 + .44 * step / 7);
                    points.push(Math.cos(sweep) * width * radius,
                        Math.sin(sweep) * height * radius);
                }
                arenaPath(ctx, color, alpha * .28, points, thickness * 8);
                arenaPath(ctx, color, alpha * .89, points, thickness * 1.7);
                arenaPath(ctx, "#fff0d8", alpha * .74, points, thickness * .58);
                [tipX, tipY] = points.slice(-2);
                angle = heading + Math.sign(bend) * Math.PI / 2;
                break;
            }
            }

            ctx.globalAlpha = alpha * .91;
            draw(ctx, sprite, frame, tipX, tipY, size, { angle: directional.test(sprite) ? angle : 0 });
            ctx.fillStyle = color;
            ctx.globalAlpha = alpha * .7;
            for (const fraction of [.42, .72, .91]) {
                const drift = (index % 2 ? 1 : -1) * unit * (7 + fraction * phase * 18);
                ctx.fillRect(Math.round(tipX * fraction - drift / 2),
                    Math.round(tipY * fraction + drift), Math.ceil(unit * 3), Math.ceil(unit * 2));
            }
            ctx.restore();
        }
        ctx.restore();

        const [finish, delay, copies, diameter] = ultimateFinishes[cue.cast.job];
        for (let index = 0; index < copies; index++) {
            const beat = age - delay - index * .026;
            if (beat <= 0 || beat >= .49) continue;
            const scale = unit * (1 + cue.stage * .08);
            const direction = index * 2.4 + cue.cast.angle;
            const spread = Math.sqrt(index) * (24 + diameter * .12) * unit;
            const x = Math.cos(direction) * spread;
            const depth = Math.sin(direction) * spread * .7;
            if ((index > 0 && depth > split) !== foreground) continue;
            const zoom = perspective(depth, 175 * unit);
            const y = depth - (14 + beat * 32) * unit * zoom;
            const brightness = envelope(beat, .49, .065) * terminalFade;
            if (!index) glow(ctx, x, y, diameter * scale * .52, color, brightness * .64);
            ctx.globalAlpha = brightness * (foreground ? .58 : .94);
            draw(ctx, finish, .11 + beat * 1.53, x, y, diameter * scale * zoom * (index ? .71 : 1),
                { angle: directional.test(finish) ? cue.cast.angle : 0 });
        }
        ctx.restore();
    }

    function select(run, event, kind) {
        const casts = skillCasts[event.job];
        const coldUltimate = event.slot === "r" && event.job === "원소술사" && event.tone === "frost";
        if (kind === "augment" && augmentMotifs[event.name]) return augmentMotifs[event.name];
        if (kind === "cast") return casts?.[castIndex[event.slot]];
        if (kind === "crescendo") return coldUltimate ? "ice/blizzard-vortex" : casts?.[4];
        if (kind === "hit" && coldUltimate) return "ice/ice-shatter";
        if (!runs.has(run)) runs.set(run, { effects: new WeakMap(), next: new Map() });
        const { effects, next } = runs.get(run);
        if (!effects.has(event)) effects.set(event, new Map());
        const selected = effects.get(event);
        if (selected.has(kind)) return selected.get(kind);

        const group = jobs[event.job || (kind === "dodge" ? run.lead : undefined)];
        const recipe = group?.[event.variant + ":" + kind] || group?.[event.slot + ":" + kind] ||
            group?.[event.channel + ":" + kind] || group?.[kind] || common[kind];
        if (!recipe) return undefined;
        const variations = recipe.split(" ");
        const cursor = next.get(recipe) || 0;
        const id = variations[cursor % variations.length];
        next.set(recipe, cursor + 1);
        selected.set(kind, id);
        return id;
    }

    function combat(ctx, event, phase, { run, still, size, x, y, angle = 0, kind = event.kind }) {
        const id = select(run, event, kind);
        if (!id) return false;
        const leadIn = kind === "focus" || kind === "release";
        const basic = event.slot === "attack";
        const cast = kind === "cast" || kind === "crescendo";
        const contact = kind === "hit" || kind === "block" || kind === "hurt";
        const frames = kind === "crescendo" && id === "fire/meteor" ? [2, 7] : windows[id];
        const progress = still ? .3 : phase;
        const frame = frames ? (frames[0] + progress * (frames[1] - frames[0] + .9)) / columns :
            cast ? .16 + progress * .55 : leadIn ? .08 + progress * .24 :
                contact ? .10 + progress * .67 : basic ? .26 + progress * .58 :
                    .13 + progress * .77;
        const burst = id === "impacts/impact-frame";
        const alpha = burst ? .5 : kind === "focus" ? .64 : contact ? .85 : .92;
        const rotation = cast && !directional.test(id) ? 0 : angle;
        return draw(ctx, id, frame, x, y, burst ? Math.min(size, 24) : size,
            { angle: rotation, alpha });
    }

    return { draw, warm, combat, loadTechniqueIcon, prepareUltimate, arenaUltimate };
})();
