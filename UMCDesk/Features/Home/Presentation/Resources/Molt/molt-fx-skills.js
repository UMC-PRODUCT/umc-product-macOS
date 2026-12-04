// Created by euijjang97 on 12/01/26.
"use strict";

globalThis.MoltSkillFX = (() => {
    // Each entry describes the silhouette, shadow/midtone/edge colors, reach, girth and lift.
    const styles = {
        "검사": [
            ["parry", "#80564b", "#edac61", "#fff8ca", 22, 7, 26],
            ["blade", "#663e32", "#ffa456", "#fff0ab", 46, 10, 13],
            ["pommel", "#704d43", "#d1af8a", "#fff6de", 32, 14, 14],
            ["cut", "#6f4a3f", "#d99a5c", "#ffeec0", 36, 6, 9],
            ["crescent", "#8a4a2c", "#ffb24a", "#fffbe0", 58, 14, 28]
        ],
        "암살자": [
            ["shade", "#41244e", "#9f61d6", "#f2c8ff", 25, 10, 11],
            ["veil", "#353047", "#827798", "#d2c8ef", 21, 12, 16],
            ["dagger", "#442547", "#ad4c9e", "#ffc1ee", 20, 5, 15],
            ["stab", "#3b2848", "#8f62b8", "#e4c6f5", 28, 4, 8],
            ["eclipse", "#2f1d42", "#a55ce6", "#f8d6ff", 40, 13, 30]
        ],
        "창술사": [
            ["spearSweep", "#37484f", "#68c9d1", "#deffec", 47, 6, 22],
            ["spear", "#295863", "#5bb8bd", "#cdfbee", 29, 5, 13],
            ["pin", "#274657", "#4a9cab", "#b8fffc", 31, 7, 10],
            ["lance", "#2f4f58", "#5fb4bb", "#d2f7ea", 26, 4, 9],
            ["skewer", "#235a66", "#5fdde0", "#e8fff6", 62, 9, 24]
        ],
        "격투가": [
            ["uppercut", "#71362c", "#f27552", "#ffddad", 23, 15, 28],
            ["shoulder", "#792f21", "#e35e37", "#ffb77b", 23, 14, 16],
            ["trip", "#6f4735", "#d98b4d", "#ffdcb4", 31, 8, 5],
            ["jab", "#6c3a2f", "#dd7450", "#ffd9b0", 24, 7, 10],
            ["flurry", "#7e2f20", "#ff7a4a", "#ffe6bd", 38, 16, 30]
        ],
        "해머 전사": [
            ["slam", "#66422c", "#cf7843", "#ffcf80", 29, 16, 33],
            ["bastion", "#4e4640", "#a79b80", "#f9e3a6", 20, 14, 30],
            ["hammer", "#563b34", "#d89662", "#ffe0ac", 46, 17, 13],
            ["maul", "#5c3f30", "#c9824e", "#ffd699", 40, 11, 12],
            ["quake", "#6e4526", "#e58a3c", "#ffe08e", 52, 18, 36]
        ],
        "거너": [
            ["round", "#7c4729", "#ffb644", "#fff4ac", 17, 5, 13],
            ["recoil", "#744123", "#ed9735", "#ffeab3", 25, 10, 14],
            ["slug", "#453b54", "#d9a7fa", "#faf1ff", 28, 6, 15],
            ["pellet", "#70452b", "#eeaa48", "#fff0b4", 12, 3, 11],
            ["barrage", "#84491f", "#ffc23a", "#fffbd0", 34, 11, 18]
        ],
        "궁수": [
            ["needle", "#355b38", "#9ad266", "#ecffa8", 28, 6, 14],
            ["fletch", "#375236", "#d3b568", "#fff1b0", 22, 5, 16],
            ["snare", "#405739", "#8bc975", "#daf5a1", 23, 7, 26],
            ["shaft", "#365538", "#8fc463", "#e6f9a8", 24, 4, 12],
            ["rain", "#2f6034", "#a6e25e", "#f6ffb8", 40, 9, 34]
        ],
        "포격수": [
            ["shell", "#762f23", "#f37832", "#ffe099", 33, 14, 61],
            ["chaff", "#43414b", "#938190", "#e8cfc4", 25, 14, 24],
            ["mine", "#5d3f32", "#e59139", "#fff4a7", 24, 11, 16],
            ["lob", "#6a3326", "#e07a38", "#ffdc9c", 22, 8, 14],
            ["salvo", "#7e2c1c", "#ff7a28", "#fff0a8", 46, 18, 68]
        ],
        "원소술사": [
            ["lightning", "#4a4f98", "#8aa4ff", "#f2edff", 19, 7, 19],
            ["ice", "#2e5576", "#68cbed", "#e5fdff", 28, 8, 30],
            ["ember", "#872c20", "#f97037", "#ffe1a2", 22, 11, 37],
            ["frostBolt", "#2f5270", "#6cbfe2", "#e2f9ff", 18, 5, 12],
            ["tempest", "#3f4aa0", "#8fb2ff", "#f8f4ff", 48, 12, 40]
        ],
        "비전술사": [
            ["portal", "#44275d", "#a775ef", "#f1d6ff", 18, 8, 34],
            ["beam", "#333064", "#8c8bfd", "#d7ddff", 23, 6, 21],
            ["void", "#4c2155", "#bd62d8", "#f3cff5", 24, 10, 24],
            ["mote", "#3d2c5c", "#9a78e6", "#e6d6ff", 16, 5, 13],
            ["rift", "#3f1f66", "#b47aff", "#f8e2ff", 36, 12, 38]
        ],
        "성기사": [
            ["sanctuary", "#76633c", "#d8b75a", "#fff4ac", 23, 11, 31],
            ["blessing", "#486332", "#b6dc75", "#fcffd9", 24, 8, 30],
            ["shieldRam", "#746237", "#d7c265", "#ffefb3", 30, 12, 24],
            ["mace", "#6c5b3a", "#cdb05c", "#fff1b0", 34, 8, 11],
            ["judgment", "#7e6a34", "#ecc855", "#fffbd0", 44, 15, 36]
        ],
        "사령술사": [
            ["spirit", "#433252", "#ac80d3", "#edcdfa", 25, 7, 30],
            ["tether", "#3e415f", "#878bc5", "#dddbf7", 22, 6, 16],
            ["soul", "#2c504c", "#6dbaa2", "#caffe6", 23, 10, 23],
            ["wisp", "#3d3350", "#9c7fc4", "#e6d0f5", 20, 4, 13],
            ["legion", "#3b2a56", "#b98ae6", "#f5dcff", 38, 11, 34]
        ],
        "드루이드": [
            ["roots", "#504327", "#85ac51", "#edfcb0", 31, 10, 24],
            ["thorns", "#4d4830", "#87b55a", "#d9f6a0", 26, 8, 29],
            ["vines", "#385738", "#75ba6a", "#e1ffb7", 28, 7, 23],
            ["sprout", "#4a4529", "#7fa851", "#e2f5ab", 20, 6, 14],
            ["grove", "#4f4a22", "#93c24f", "#f4ffb8", 48, 13, 36]
        ],
        "연금술사": [
            ["venom", "#46482c", "#93ad4c", "#ebff9c", 26, 8, 17],
            ["mist", "#32554b", "#73b6a5", "#ddffdf", 26, 11, 22],
            ["flask", "#54334f", "#bf68a6", "#ffd8f0", 22, 9, 34],
            ["dram", "#3f4a30", "#88a857", "#e6f7a6", 20, 7, 12],
            ["miasma", "#3f5226", "#a4c645", "#f4ffa6", 46, 14, 36]
        ],
        "엔지니어": [
            ["coil", "#3d5365", "#6bd4d6", "#d7ffff", 22, 10, 29],
            ["pressure", "#444c67", "#7fa9d8", "#e3edff", 36, 6, 14],
            ["discharge", "#313c78", "#6aaaff", "#f1f7ff", 32, 7, 26],
            ["rivet", "#3c4e62", "#6fc3cf", "#d6f8fb", 16, 5, 11],
            ["overload", "#2f4478", "#62b8ff", "#f4fbff", 44, 10, 32]
        ],
        "낫술사": [
            ["reap", "#54433f", "#b9a1a3", "#fff0e8", 36, 11, 16],
            ["scytheBack", "#343e52", "#879cc2", "#ecebff", 41, 12, 20],
            ["moon", "#50466c", "#b0a3ea", "#fff1ff", 52, 9, 28],
            ["sickle", "#4d4040", "#ac989c", "#f7ebe6", 42, 7, 11],
            ["harvest", "#4a4266", "#b8a8f2", "#fff6ff", 60, 14, 30]
        ],
        "채찍술사": [
            ["hook", "#643d2c", "#dc8b4e", "#ffd6a9", 22, 7, 16],
            ["chain", "#4a4038", "#b5a584", "#f6e7be", 29, 5, 6],
            ["lash", "#6b3b36", "#d97455", "#ffe0b4", 43, 5, 14],
            ["crack", "#5e3b2e", "#cf8450", "#ffd9ae", 22, 4, 9],
            ["maelstrom", "#703a2a", "#f08a4a", "#ffe8be", 54, 9, 22]
        ],
        "원반 사냥꾼": [
            ["disc", "#55366c", "#b185ef", "#f4dfff", 17, 10, 18],
            ["crossDisc", "#42426c", "#9cafff", "#e8dfff", 15, 12, 25],
            ["orbit", "#59346b", "#be80d8", "#ffcff6", 25, 10, 19],
            ["chakram", "#4d3566", "#a482e2", "#eedcff", 13, 7, 11],
            ["cyclone", "#553074", "#c088ff", "#fbe6ff", 30, 16, 26]
        ],
        "변신술사": [
            ["pounce", "#753732", "#ed734d", "#ffd7a1", 26, 12, 17],
            ["mane", "#62452c", "#e49645", "#ffe3a4", 26, 13, 18],
            ["claws", "#682b30", "#ec5d52", "#ffd4b2", 36, 6, 16],
            ["rake", "#6a3330", "#de6a4e", "#ffd2a8", 32, 5, 10],
            ["savage", "#7a2a2c", "#ff664c", "#ffe0b8", 46, 12, 28]
        ]
    };
    const slots = new Map([["special", 0], ["w", 1], ["e", 2], ["attack", 3],
        ["r", 4], ["aid", 0], ["dodge", 3]]);

    const clamp = value => Math.max(0, Math.min(1, value));
    const mix = (from, to, phase) => from + (to - from) * phase;
    const circle = Math.PI * 2;
    const facet = [[-1, .23], [-.48, -.36], [-.14, -1], [.58, -.7], [1, .05],
        [.52, .53], [-.44, .68]];
    const stone = [[-1, 0], [-.75, -.63], [.1, -1], [.64, -.72], [1, 0]];
    const gem = [[0, -1], [.62, -.38], [.56, .25], [0, .58], [-.56, .25], [-.62, -.38]];
    const crystal = [[-1, 0], [-.53, -.63], [.16, -1], [.65, -.62], [.85, 0]];
    const spike = [[-1, 0], [-.74, -.32], [.64, -1], [.09, -.34], [.86, 0]];
    const spikeBent = [[-1, 0], [-.3, -.47], [.76, -.89], [.31, -.37], [1, -.17], [.81, 0]];
    const shield = [[-1, -.78], [0, -1], [1, -.78], [.79, -.26], [0, 0], [-.8, -.24]];
    const block = [[-.95, -.85], [.75, -1], [1, -.25], [.4, 0], [-.84, -.22]];
    const skull = [[-1, -.64], [-.68, -.92], [0, -1], [.68, -.92], [1, -.64],
        [.5, -.38], [.4, -.14], [0, 0], [-.42, -.15], [-.5, -.38]];
    const arrow = [[-.82, -.25], [.29, -.2], [.33, -.7], [1, 0], [.33, .7],
        [.29, .2], [-.82, .25], [-1, .53], [-.9, 0], [-1, -.53]];
    const bullet = [[-.83, -.6], [.45, -.6], [1, -.1], [.52, .61], [-.87, .49], [-1, 0]];
    const knife = [[-1, -.34], [-.45, -.47], [.81, -.35], [1, -.08], [.28, .5],
        [-.42, .59], [-.43, .25], [-1, .28]];
    const canister = [[-1, -.44], [-.72, -.8], [.64, -.8], [1, -.45],
        [1, .44], [.61, .75], [-.7, .75], [-1, .44]];
    const vial = [[-1, -.53], [.18, -.56], [.46, -.27], [.86, -.27], [.94, .28],
        [.46, .32], [.18, .61], [-1, .54]];
    const wheel = [[-1, -.16], [-.58, -.65], [.26, -.75], [.86, -.53], [1, .12],
        [.62, .64], [-.22, .78], [-.84, .51]];
    const link = [[-.9, -.32], [-.42, -.68], [.54, -.56], [.99, -.13], [.57, .35],
        [-.42, .59]];
    const arcSegment = [[-1, -.25], [.3, -.72], [1, -.23], [.78, .5], [-.88, .39]];
    const streak = [[-1, -.4], [.59, -.32], [1, 0], [.45, .29], [-1, .4]];

    function anchor(x, y, angle, along = 0, across = 0) {
        const ahead = Math.cos(angle);
        const side = Math.sin(angle);
        return { x: x + along * ahead - across * side, y: y + along * side + across * ahead };
    }

    function at(point, angle, along, across = 0) {
        return anchor(point.x, point.y, angle, along, across);
    }

    function zoom(frame, y) {
        return 1 + Math.max(-.22, Math.min(.26, (y - frame.playerY) / 280));
    }

    function face(frame, depth, color, alpha, points) {
        frame.solids.push({ depth, color, alpha, points });
    }

    function shadow(frame, point, width, height, alpha) {
        const perspective = zoom(frame, point.y);
        frame.ground.push({ x: point.x, y: point.y, width: width * perspective,
            height: height * perspective, alpha });
    }

    function bevel(frame, base, angle, outline, length, width, height, roll, ink, alpha) {
        const { dark, color, light, thickness } = ink;
        const top = [];
        const bottom = [];
        for (const [along, side] of outline) {
            const point = at(base, angle, along * length, side * width);
            const perspective = zoom(frame, point.y);
            const y = point.y - (height + side * roll) * perspective;
            top.push([point.x, y]);
            bottom.push([point.x + thickness * .36 * perspective, y + thickness * perspective]);
        }
        face(frame, base.y, dark, alpha, bottom);
        for (let index = 0; index < outline.length; index++) {
            const next = (index + 1) % outline.length;
            face(frame, base.y, index % 2 ? dark : color, alpha,
                [top[index], top[next], bottom[next], bottom[index]]);
        }
        face(frame, base.y, color, alpha, top);
        face(frame, base.y, light, alpha * .94,
            [top[0], top[1], top[2], [mix(top[1][0], base.x, .4), top[1][1] + 2]]);
    }

    function upright(frame, base, outline, width, height, float, lean, ink, alpha) {
        const perspective = zoom(frame, base.y);
        let tip = [0, Infinity];
        const top = outline.map(([x, y]) => [
            base.x + (x * width - y * lean) * perspective,
            base.y + (y * height - float) * perspective
        ]);
        const sideX = ink.thickness * perspective;
        const sideY = sideX * .55;
        const back = top.map(([x, y]) => [x + sideX, y + sideY]);
        face(frame, base.y, ink.dark, alpha, back);
        for (let index = 0; index < top.length; index++) {
            const next = (index + 1) % top.length;
            if (top[index][1] < tip[1]) tip = top[index];
            if (top[index][0] > base.x || top[next][0] > base.x) {
                face(frame, base.y, ink.dark, alpha,
                    [top[index], top[next], back[next], back[index]]);
            }
        }
        face(frame, base.y, ink.color, alpha, top);
        const center = [base.x + lean * .14, base.y - (height * .37 + float) * perspective];
        face(frame, base.y, ink.light, alpha * .86, [top[0], tip, center]);
    }

    function chip(frame, point, width, height, ink, alpha) {
        upright(frame, point, gem, width, height, 0, 0, ink, alpha);
    }

    function liftHalo(frame, point, ink, alpha, radius, elevation, rotation, count) {
        for (let index = 0; index < count; index++) {
            const angle = rotation + circle * index / count;
            const foot = at(point, angle, radius);
            const lift = elevation + Math.cos(angle) * 4;
            bevel(frame, foot, angle + Math.PI / 2, streak, 5, 1.9, lift, 2, ink, alpha);
        }
    }

    function guard(frame, point, angle, ink, alpha, progress, still, impact) {
        const { form, reach, width, height } = ink;
        const offset = impact ? 24 : 17;
        const base = at(point, angle, offset);
        const outline = form === "bastion" ? block : shield;
        const yaw = Math.cos(angle);
        const faceWidth = width + (form === "parry" ? 4 : 2);
        shadow(frame, base, width + 4, 4, alpha * .6);
        liftHalo(frame, point, ink, alpha * .7, reach, height * .43,
            still ? .3 : progress * 1.8 + .3, still ? 3 : 6);
        upright(frame, base, outline, faceWidth * (.68 + .32 * Math.abs(yaw)),
            height, impact ? 3 : 5, yaw * (impact ? 8 : 4), ink, alpha);
        if (form === "sanctuary" || form === "judgment" || impact) {
            chip(frame, at(base, angle + Math.PI / 2, faceWidth + 4), 4, 12, ink, alpha);
        }
    }

    const tripleBlades = new Set(["claws", "flurry", "savage"]);
    const doubleBlades = new Set(["jab", "rake"]);
    const narrowSweeps = new Set(["pommel", "stab", "jab", "mace"]);
    const wideSweeps = new Set(["moon", "lash", "sickle", "crescent", "maelstrom", "judgment"]);
    const edgedForms = new Set(["spearSweep", "lash", "claws", "stab", "sickle", "rake",
        "maelstrom", "savage"]);
    const bluntForms = new Set(["hammer", "pommel", "jab", "maul", "mace"]);

    function swing(frame, point, angle, ink, alpha, progress, still) {
        const { form, width, height, reach, variant } = ink;
        const fists = form === "uppercut" || form === "flurry";
        if (form === "shieldRam") {
            guard(frame, point, angle, ink, alpha, progress, still, true);
            return;
        }
        const blades = tripleBlades.has(form) ? 3 : doubleBlades.has(form) ? 2 : 1;
        const span = narrowSweeps.has(form) ? 1.55 : wideSweeps.has(form) ? 2.65 : 2.16;
        const count = still ? 3 : 6;
        const back = form === "scytheBack" || (form === "sickle" && variant === "finish");
        const sweep = still ? 0 : (progress - .32) * (back ? -1.8 : 1.7);
        for (let blade = 0; blade < blades; blade++) {
            const lane = blade - (blades - 1) / 2;
            for (let index = 0; index < count; index++) {
                const fraction = (index + .5) / count;
                const bell = Math.sin(fraction * Math.PI);
                const yaw = angle + (fraction - .5) * span + sweep + lane * .17;
                const radius = reach * (.72 + bell * .28) + lane * 7;
                const foot = at(point, yaw, radius);
                const roll = Math.cos(yaw + progress * 2) * width * .48;
                const elevation = fists ? 8 + height * (.39 + progress) * bell :
                    height * (.7 + .39 * Math.sin(yaw + .9)) + bell * 5 + lane * 4;
                const edge = edgedForms.has(form);
                const blunt = bluntForms.has(form) || fists;
                const outline = blunt ? arcSegment : knife;
                if (blade === 0 && index % 2 === 0) {
                    shadow(frame, foot, 7 + width * .49, 2.7 + width * .1, alpha * .64);
                }
                bevel(frame, foot, yaw + Math.PI * .5, outline,
                    3 + radius * span / count * .54, width * (edge ? .54 : .77) * bell + 1,
                    elevation, roll, ink, alpha * (.55 + bell * .45));
            }
        }
    }

    function trail(frame, effect, ink, alpha, progress, still) {
        if (still) return;
        const { x, y, toX, toY, angle } = effect;
        const { form } = ink;
        const shade = form === "shade" || form === "veil" || form === "eclipse";
        const reverse = form === "recoil" || form === "pressure";
        for (let index = 1; index <= 3; index++) {
            const fraction = index / 4;
            const base = { x: mix(x, toX, fraction), y: mix(y, toY, fraction) };
            const lift = (shade ? 25 : 10) * (1 - fraction * .3);
            shadow(frame, base, shade ? 11 : 7, 3, alpha * .36);
            if (shade) {
                upright(frame, base, facet, 5 + index, lift, 2, 4, ink, alpha * .66);
            } else {
                bevel(frame, base, angle, reverse ? arcSegment : streak, 8 - index,
                    form === "pounce" ? 5 : 3, lift, progress * 6, ink, alpha * .62);
            }
        }
    }

    const projectileOutlines = {
        spear: arrow, pin: arrow, needle: arrow, fletch: arrow, snare: arrow,
        dagger: knife, slug: knife, shell: canister, chaff: canister, ember: gem, flask: vial,
        disc: wheel, crossDisc: wheel, hook: link, chain: link, shoulder: block, pounce: knife,
        spirit: skull, soul: gem,
        lance: knife, shaft: arrow, lob: canister, frostBolt: facet, mote: gem, wisp: streak,
        rivet: canister, chakram: wheel, skewer: arrow, flurry: block, quake: block, rain: arrow,
        salvo: canister, legion: skull, cyclone: wheel
    };
    const discs = new Set(["disc", "crossDisc", "chakram", "cyclone"]);
    const lines = new Set(["beam", "lightning", "chain", "tether", "hook",
        "crack", "barrage", "rift", "overload"]);

    function projectile(frame, effect, ink, alpha, progress, still) {
        const { form, reach, width, height } = ink;
        const { x, y, toX, toY, returning, kind } = effect;
        const launch = kind === "launch";
        const angle = Math.atan2(toY - y, toX - x);
        const distance = Math.hypot(toX - x, toY - y);
        const fraction = still ? .38 : launch ? progress : clamp(.08 + progress * 1.35);
        const formLine = lines.has(form);
        const thrownDisc = discs.has(form);
        const front = formLine && !still ? Math.min(1, fraction + .2) : fraction;
        const base = { x: mix(x, toX, front), y: mix(y, toY, front) };
        const arc = launch ? Math.sin(Math.PI * fraction) * height : 0;
        const lift = launch ? 5 + 9 * (1 - fraction) + arc :
            height + (thrownDisc ? 8 * Math.sin(progress * Math.PI) : 0);
        const outline = projectileOutlines[form] ?? bullet;
        const length = Math.max(3, Math.min(reach * .56, distance * .23 + 3));
        shadow(frame, base, length * (1 - arc / 110) + 2, 2.4 + width * .16,
            alpha * (1 - arc / 95) * .74);

        const segments = still ? 1 : formLine ? 7 : launch ? 3 : 4;
        const trailingLength = formLine ? Math.min(distance * .65, reach * 2.6) : reach * 1.09;
        for (let index = segments; index > 0; index--) {
            if (distance * front < 4) break;
            const past = Math.min(distance * front, index * trailingLength / segments);
            const wave = Math.sin(index * 1.7 - progress * 8);
            const tail = at(base, angle, -past, formLine ? width * wave * .53 : 0);
            const opacity = alpha * (1 - index / (segments + 1)) * (formLine ? 1 : .71);
            const profile = form === "chain" || form === "hook" ? link : streak;
            const segmentLength = 2 + trailingLength / segments * .53;
            bevel(frame, tail, angle, profile, segmentLength, width * (formLine ? .57 : .3),
                launch ? lift - index * 3 : lift + wave * 3, wave * 2, ink, opacity);
        }
        if (form === "shoulder") {
            upright(frame, base, block, width, height * 1.25, 1, 7, ink, alpha);
        } else if (form === "spirit") {
            upright(frame, base, skull, width * .8, 16, lift - 11, 3, ink, alpha);
        } else {
            const spin = still ? .4 : (returning ? -1 : 1) * progress * 9;
            bevel(frame, base, angle + (thrownDisc ? spin : 0), outline, length, width,
                lift, thrownDisc ? Math.sin(spin) * width * .94 : launch ? 3 : 2, ink, alpha);
        }
    }

    function portal(frame, point, angle, ink, alpha, progress, still, variant) {
        const { width, height, form } = ink;
        const radius = width + (form === "beam" ? 3 : 7);
        const facing = .65 + Math.abs(Math.cos(angle)) * .35;
        const spin = still ? .2 : progress * (variant === "entry" ? -1.6 : 1.6);
        const count = still ? 6 : 10;
        shadow(frame, point, radius + 3, 5, alpha * .8);
        for (let index = 0; index < count; index++) {
            const theta = index * circle / count + spin;
            const base = { x: point.x + Math.cos(theta) * radius * facing,
                y: point.y + Math.cos(theta + .84) * 7 };
            const lift = 2 + height * (.53 + .39 * Math.sin(theta));
            bevel(frame, base, theta + Math.PI / 2, gem, 5.7, 4.3,
                lift, 3 * Math.sin(theta), ink, alpha);
        }
    }

    const uprightForms = {
        ice: crystal, roots: spikeBent, thorns: spike, vines: spikeBent, snare: spike,
        slam: stone, shell: stone, ember: spike, flask: crystal, mine: gem, spirit: skull,
        lob: stone, sprout: spike, rain: spike, salvo: stone, judgment: shield, grove: spikeBent
    };
    const softForms = new Set(["shade", "chaff", "mist", "venom", "void", "mane",
        "dram", "eclipse", "miasma", "savage"]);
    const electricForms = new Set(["coil", "discharge", "tempest", "overload"]);

    const radialForms = new Set(["trip", "reap", "pressure", "quake", "harvest", "maelstrom"]);
    const lowForms = new Set(["chaff", "venom", "dram"]);

    function area(frame, point, angle, ink, alpha, progress, still) {
        const { form, dark, reach, width, height } = ink;
        if (form === "blessing") {
            shadow(frame, point, 14, 5, alpha * .65);
            liftHalo(frame, point, ink, alpha, 17, height * .46, progress, still ? 4 : 8);
            return;
        }
        const soft = softForms.has(form);
        const electric = electricForms.has(form);
        const radial = radialForms.has(form);
        const elevation = lowForms.has(form) ? height * .6 : height;
        const size = reach * (still ? .7 : .6 + progress * .36);
        const spread = !still && soft ? progress * .8 : 0;
        const count = still ? 3 : soft || radial ? 6 : 5;
        shadow(frame, point, size * .7, 5, alpha * .6);
        for (let index = 0; index < count; index++) {
            const theta = angle + index * circle / count + spread;
            const base = at(point, theta, size * (index % 2 ? .55 : .89));
            const scale = .61 + index % 3 * .2;
            const peak = elevation * (still ? .79 : Math.min(1, .52 + progress * 1.7)) * scale;
            const outline = uprightForms[form] ?? (soft ? facet : crystal);
            shadow(frame, base, 4 + width * .32, 2.7, alpha * .52);
            if (electric || radial) {
                const section = electric ? knife : arcSegment;
                const streakInk = { ...ink, thickness: electric ? 2.6 : ink.thickness };
                bevel(frame, base, theta + (radial ? Math.PI / 2 : 0),
                    section, 6 + width * .45, radial ? 4 : 2.4, peak * .54,
                    electric ? 4 + index % 2 * 3 : 2, streakInk, alpha);
            } else {
                upright(frame, base, outline, width * scale * (soft ? .79 : .54), peak,
                    soft ? 4 + index % 3 * 3 : 0, Math.sin(theta) * 6,
                    index % 3 === 0 && soft ? { ...ink, color: dark } : ink,
                    alpha * (soft ? .78 : .96));
            }
        }
        if (form === "void" || form === "portal" || form === "eclipse") {
            portal(frame, point, angle, ink, alpha * .84, progress, still);
        }
    }

    function deploy(frame, point, angle, ink, alpha, progress, still) {
        const { form, reach, height, width } = ink;
        shadow(frame, point, width + 9, 5, alpha * .87);
        if (form === "orbit") {
            const turn = still ? .4 : progress * circle * 2;
            bevel(frame, point, angle + turn, wheel, width * 1.4, width, height * .72,
                Math.cos(turn) * 7, ink, alpha);
            liftHalo(frame, point, ink, alpha * .6, reach * .68, height * .52, turn, 4);
            return;
        }
        const mechanical = form === "coil" || form === "mine";
        bevel(frame, point, angle, mechanical ? canister : wheel, width * 1.2, width * .68,
            2, 0, ink, alpha * (mechanical ? 1 : .73));
        if (form === "coil") {
            upright(frame, point, block, width * .55, height, 1, 2, ink, alpha);
            for (const level of [height * .46, height * .7, height * .94]) {
                bevel(frame, point, angle, wheel, width * .73, width * .5, level, 1, ink, alpha);
            }
            return;
        }
        if (form === "mine") {
            const charge = still ? .8 : .62 + .37 * Math.sin(progress * 16) ** 2;
            upright(frame, point, gem, width * .62, height * .58, 3, 0, ink, alpha * charge);
            return;
        }
        for (const side of [-1, 0, 1]) {
            const base = at(point, angle + Math.PI / 2, side * width * .7);
            upright(frame, base, form === "thorns" ? spike : facet, width * .63,
                height * (side ? .66 : .94), 1, side * 4, ink, alpha);
        }
    }

    function mend(frame, point, ink, alpha, progress, still) {
        const lift = still ? 12 : 8 + progress * 18;
        const jade = { ...ink, dark: "#2f6254", color: "#8cdb9b", light: "#e8ffd6" };
        shadow(frame, point, 11, 4, alpha * .58);
        liftHalo(frame, point, jade, alpha, 12 + lift * .2, lift, progress * 1.6, still ? 3 : 6);
        const front = { x: point.x + 10, y: point.y + 8 };
        const cross = [[-1, -.57], [-.34, -.57], [-.34, -1], [.34, -1], [.34, -.57],
            [1, -.57], [1, -.39], [.34, -.39], [.34, .08], [-.34, .08], [-.34, -.39], [-1, -.39]];
        upright(frame, front, cross, 6, 12, lift, 0, jade, alpha * .97);
    }

    function charge(frame, point, angle, ink, alpha, progress, still) {
        const grip = at(point, angle, 14);
        const hammer = ink.form === "slam" || ink.form === "maul";
        shadow(frame, grip, 9, 3.6, alpha * .75);
        if (hammer) {
            upright(frame, grip, block, 8, 24 + progress * 7, 4, -5, ink, alpha);
            bevel(frame, grip, angle, block, 14, 8, 24 + progress * 7, 3, ink, alpha);
        } else {
            bevel(frame, grip, angle,
                ink.form === "needle" || ink.form === "shaft" ? arrow : knife,
                (still ? .7 : .55 + progress * .31) * ink.reach, ink.width * .62, 15,
                still ? 2 : 2 + progress * 3, ink, alpha);
        }
    }

    function contact(frame, point, angle, ink, alpha, progress, still) {
        const count = still ? 2 : 4;
        for (let index = 0; index < count; index++) {
            const yaw = angle - .96 + index * 1.37;
            const base = at(point, yaw, 4 + progress * (index % 2 ? 14 : 8));
            bevel(frame, base, yaw, gem, 3.8, 2.1, 3 + (index % 3) * 3 + progress * 6,
                2, ink, alpha * .83);
        }
    }

    const renderers = {
        swing: (frame, effect, ink, alpha, progress, still) =>
            swing(frame, effect, effect.angle, ink, alpha, progress, still),
        zone: (frame, effect, ink, alpha, progress, still) =>
            area(frame, effect, effect.angle, ink, alpha, progress, still),
        shield: (frame, effect, ink, alpha, progress, still, player) =>
            guard(frame, player, effect.angle, ink, alpha, progress, still, false),
        block: (frame, effect, ink, alpha, progress, still) =>
            guard(frame, effect, effect.angle, ink, alpha, progress, still, true),
        portal: (frame, effect, ink, alpha, progress, still) =>
            portal(frame, effect, effect.angle, ink, alpha, progress, still, effect.variant),
        install: (frame, effect, ink, alpha, progress, still) =>
            deploy(frame, effect, effect.angle, ink, alpha, progress, still),
        summon: (frame, effect, ink, alpha, progress, still) => {
            shadow(frame, effect, 11, 4, alpha * .75);
            upright(frame, effect, skull, 8, ink.height * .8,
                still ? 5 : 4 + progress * 10, 3, ink, alpha);
            liftHalo(frame, effect, ink, alpha * .62, 12, 6, progress, 4);
        },
        dodge: trail,
        launch: projectile,
        shot: projectile,
        focus: (frame, effect, ink, alpha, progress, still) =>
            charge(frame, effect, effect.angle, ink, alpha, progress, still),
        heal: (frame, effect, ink, alpha, progress, still) =>
            mend(frame, effect, ink, alpha, progress, still),
        hit: (frame, effect, ink, alpha, progress, still) =>
            contact(frame, effect, effect.angle, ink, alpha, progress, still)
    };

    function visible(camera, x, y) {
        const margin = 96;
        return x >= camera.x - margin && x <= camera.x + camera.width + margin &&
            y >= camera.y - margin && y <= camera.y + camera.height + margin;
    }

    function prepare(game, camera, stage, still, terminalAge) {
        const frame = { playerY: game.player.y, ground: [], solids: [], effects: new Set() };
        const terminalFade = clamp(1 - terminalAge / .46);
        if (!terminalFade) return frame;
        const impacts = new Set();
        for (const effect of game.effects) {
            const { slot, kind, duration, remaining, channel } = effect;
            const job = effect.job || (slot === "dodge" ? game.lead : undefined);
            const index = slots.get(slot);
            const paint = renderers[kind];
            const owned = job === game.lead || job === game.aid;
            if (index === undefined || !owned || !styles[job] || !paint ||
                channel === "echo" || remaining <= terminalAge) {
                continue;
            }
            const point = kind === "shield" ? game.player : effect;
            if (!visible(camera, point.x, point.y) && !visible(camera, effect.toX, effect.toY)) {
                continue;
            }
            const age = duration - remaining + terminalAge;
            if (kind === "hit") {
                if (age > .14 || impacts.has(slot)) continue;
                impacts.add(slot);
            }
            const [form, dark, color, light, span, width, height] = styles[job][index];
            const variant = effect.variant;
            const finish = variant === "finish";
            const reach = finish ? span * 1.15 : span;
            const lift = finish ? height + 3 : height;
            const basic = index === 3;
            const progress = still ? .3 : clamp(age / duration);
            const life = kind === "hit" ? 1 - age / .14 :
                clamp((remaining - terminalAge) / duration * 2.3);
            const alpha = life * terminalFade * (still ? .76 : .9) * (basic ? .8 : 1);
            const ink = { form, dark, color, light, reach, variant,
                width: width + stage * .6, height: lift + stage * 1.6,
                thickness: (still ? 2.5 : 3.4) + stage * .74 };
            const before = frame.solids.length;
            paint(frame, effect, ink, alpha, progress, still, game.player);
            if (stage && !still && !basic &&
                (kind === "swing" || kind === "zone") && progress > .24) {
                const spark = at(effect, effect.angle, reach * .74, -width - stage * 2);
                chip(frame, spark, 2 + stage, 5 + progress * 8, ink, alpha * .72);
            }
            if (frame.solids.length > before) frame.effects.add(effect);
        }
        frame.solids.sort((first, second) => first.depth - second.depth);
        return frame;
    }

    function drawGround(ctx, frame) {
        if (!frame.ground.length) return;
        ctx.save();
        ctx.fillStyle = "#14151c";
        for (const { x, y, width, height, alpha } of frame.ground) {
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.ellipse(x, y + 1, width, height, 0, 0, circle);
            ctx.fill();
        }
        ctx.restore();
    }

    function drawSolid(ctx, { color, alpha, points }) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        const first = points[0];
        ctx.moveTo(Math.round(first[0]), Math.round(first[1]));
        for (let index = 1; index < points.length; index++) {
            const [x, y] = points[index];
            ctx.lineTo(Math.round(x), Math.round(y));
        }
        ctx.closePath();
        ctx.fill();
    }

    return { prepare, drawGround, drawSolid };
})();
