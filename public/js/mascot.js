// =====================================================================
// MathsMastery — Hedgy the hedgehog
//
// Hedgy is the hedgehog from assets/hedgehog-cutout.png. He appears in two places:
//
//   Home page   Hedgy.greet(element)  — the big Hedgy drops in, waves hello
//               and talks in a speech bubble. He breathes, blinks, turns
//               towards your mouse and does little moves by himself.
//               Click him for a different trick each time (click too fast
//               and he gets dizzy). Leave him alone and he falls asleep.
//
//   Quizzes     Mascot.show() etc.    — a cut-out copy of him
//               (assets/hedgehog-cutout.png) sits in the corner and
//               reacts to every answer.
//
// The corner Hedgy also:
//   - leans towards your mouse pointer
//   - reacts differently each time you poke (click) him, and gets dizzy
//     if you poke him fast
//   - thinks while you type an answer
//   - falls asleep if you leave him alone (any key or mouse wakes him)
//
// His animations are in style.css, under "Hedgy".
// =====================================================================

const Hedgy = (() => {

    const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const random = (min, max) => min + Math.random() * (max - min);
    const pick = list => list[Math.floor(Math.random() * list.length)];

    // -----------------------------------------------------------------
    // Speech bubble and effects (used by both Hedgys)
    // -----------------------------------------------------------------

    // Show text in a bubble. With { hand: true } a 👋 waves in front of it.
    function speak(bubble, text, { ms = 2400, hand = false } = {}) {
        clearTimeout(bubble.hideTimer);
        bubble.textContent = "";
        if (hand) {
            const wave = document.createElement("span");
            wave.className = "hedgy-hand";
            wave.textContent = "👋";
            bubble.append(wave, " ");
        }
        bubble.append(text);          // plain text, so a name can't add HTML
        bubble.classList.remove("is-showing");
        void bubble.offsetWidth;      // restart the pop-in animation
        bubble.classList.add("is-showing");
        bubble.hideTimer = setTimeout(() => bubble.classList.remove("is-showing"), ms);
    }

    // A burst of stars, confetti, hearts, music notes or dust from behind
    // him. They fly out mostly upwards unless angles (degrees) say otherwise.
    const SYMBOLS = { star: ["★"], heart: ["♥"], note: ["♪", "♫"] };

    function burst(effects, kind, count, { angles = [-165, -15], distance: far = [70, 140] } = {}) {
        if (reducedMotion()) {
            return;   // they wouldn't move or disappear, so leave them out
        }
        const colours = kind === "heart" ? ["#ff6b8b", "#e8453c", "#ff9bb0"]
                      : kind === "dust"  ? ["#c9d8ee", "#dbe5f3", "#b8c9e2"]
                      : ["#2878ef", "#f7c948", "#1f9d55", "#f4a6a0", "#e8453c"];
        for (let i = 0; i < count; i++) {
            const piece = document.createElement("span");
            piece.className = "hedgy-piece piece-" + kind;
            if (SYMBOLS[kind]) {
                piece.classList.add("piece-symbol");
                piece.textContent = pick(SYMBOLS[kind]);
            }
            const angle = random(angles[0], angles[1]) * Math.PI / 180;
            const distance = random(far[0], far[1]);
            piece.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
            piece.style.setProperty("--y", `${Math.sin(angle) * distance}px`);
            piece.style.setProperty("--spin", `${Math.round(random(-360, 360))}deg`);
            piece.style.setProperty("--colour", colours[i % colours.length]);
            piece.style.animationDelay = `${random(0, 0.15)}s`;
            effects.appendChild(piece);
            piece.addEventListener("animationend", () => piece.remove());
        }
    }

    // Restart a CSS animation class from the beginning.
    function replay(element, className, allClasses) {
        allClasses.forEach(c => element.classList.remove(c));
        void element.offsetWidth;
        element.classList.add(className);
    }


    // -----------------------------------------------------------------
    // Home page: the big Hedgy
    //
    // He's built from layers that move separately (see "Home page Hedgy"
    // in style.css):
    //   .hh-figure  tricks: drop in, jump, backflip, roll, spin, dance...
    //   .hh-body    always breathing; perks up when the mouse is over him
    //   .hh-tilt    turns in 3D towards the mouse pointer
    //   .hh-lid     an eyelid over his open eye, so he can blink and sleep
    //   .hh-shadow  stays on the floor and shrinks when he's in the air
    // -----------------------------------------------------------------

    const CHAT = [
        "Did you know? A hedgehog has about 5,000 spines!",
        "Maths is like an apple: one bite at a time. 🍎",
        "Every mistake helps your brain grow. 🧠",
        "Try Easy first, then work your way up!",
        "Three right in a row? I do a flip! 🤸",
        "You've got this! 💪",
        "Hee hee, that tickles!",
        "Fun fact: 1 + 2 + 3 + … + 100 = 5050!"
    ];

    // Click him and he does the next trick in this list.
    const TRICKS = [
        { move: "trick-jump",  effect: "star", text: "Boing! 🚀" },
        { move: "trick-roll",                 text: "Hedgehog ball! 🌀" },
        { move: "trick-flip",  effect: "star", text: "Backflip! 🤸" },
        { move: "trick-dance", effect: "note", text: "Maths party! 🎶" },
        { move: "trick-spin",                 text: "Wheeeee!" },
        { move: "trick-jelly",                text: "Boing-oing-oing!" }
    ];

    // Little things he does by himself when nobody's clicking him.
    const IDLE_MOVES = ["idle-look", "idle-hop", "idle-wiggle", "idle-stretch", "idle-peek"];

    const HERO_SLEEP_AFTER = 30000;   // ms with no mouse or keyboard use
    let hero = null;                  // the home page Hedgy on screen now

    function greet(spot, name) {
        if (hero) {
            hero.stop();          // the home page was drawn again: forget the old Hedgy
        }
        spot.innerHTML = `
            <div class="hh-stage" aria-hidden="true"></div>
            <div class="hh-shadow" aria-hidden="true"></div>
            <div class="hedgy-orbit" aria-hidden="true"><span>★</span><span>★</span><span>★</span></div>
            <div class="hedgy-zzz" aria-hidden="true"><span>z</span><span>z</span><span>Z</span></div>
            <div class="hh-figure">
                <div class="hh-body">
                    <div class="hh-tilt">
                        <img src="assets/hedgehog-cutout.png" alt="Hedgy, a happy hedgehog holding a red apple" draggable="false">
                        <span class="hh-lid" aria-hidden="true"></span>
                    </div>
                </div>
            </div>
            <div class="hedgy-effects hh-feet" aria-hidden="true"></div>
        `;
        spot.setAttribute("role", "button");
        spot.setAttribute("tabindex", "0");
        spot.setAttribute("aria-label", "Hedgy the hedgehog. Press for a trick!");

        const picture = spot.parentElement;
        const bubble = document.createElement("div");
        bubble.className = "hedgy-bubble hedgy-bubble-hero";
        bubble.setAttribute("role", "status");   // read out to screen readers too
        const effects = document.createElement("div");
        effects.className = "hedgy-effects";
        picture.append(bubble, effects);

        const figure = spot.querySelector(".hh-figure");
        const feet = spot.querySelector(".hh-feet");

        let move = "";            // the trick he's doing now ("" = none)
        let asleep = false;
        let trickCount = 0;
        let clickTimes = [];
        let lastChat = "";
        let lastIdle = "";
        let lastPoked = Date.now();
        const timers = new Set();

        // setTimeout that stops by itself once he's gone from the page.
        function later(ms, action) {
            const id = setTimeout(() => {
                timers.delete(id);
                if (spot.isConnected) {
                    action();
                }
            }, ms);
            timers.add(id);
        }

        // Start a move. The CSS animates whatever data-move says.
        function play(name) {
            if (reducedMotion()) {
                return;   // no moves at all (and no animationend to wait for)
            }
            delete spot.dataset.move;
            void spot.offsetWidth;    // so the same move can play twice in a row
            spot.dataset.move = name;
            move = name;
        }

        figure.addEventListener("animationend", event => {
            if (event.target === figure) {
                delete spot.dataset.move;
                move = "";
                spot.classList.remove("is-dizzy");
            }
        });

        // ----- Blinking -----
        function blink() {
            if (!asleep) {
                spot.classList.remove("is-blinking");
                void spot.offsetWidth;
                spot.classList.add("is-blinking");
                if (Math.random() < 0.2) {
                    later(260, blink);    // sometimes a double blink
                    return;
                }
            }
            later(random(2200, 5500), blink);
        }

        // ----- Clicks -----
        function trick() {
            lastPoked = Date.now();
            if (asleep) {
                wake();
                return;
            }
            if (move === "trick-dizzy") {
                return;   // still seeing stars: let him recover first
            }

            const now = Date.now();
            clickTimes = clickTimes.filter(time => now - time < 3000);
            clickTimes.push(now);
            if (clickTimes.length >= 6) {
                clickTimes = [];
                if (!reducedMotion()) {
                    spot.classList.add("is-dizzy");
                }
                play("trick-dizzy");
                speak(bubble, "Whoa… too many tricks! 😵‍💫", { ms: 2600 });
                return;
            }

            const next = TRICKS[trickCount % TRICKS.length];
            trickCount++;
            play(next.move);
            if (next.effect === "star") {
                later(250, () => burst(effects, "star", 8));
            } else if (next.effect === "note") {
                burst(effects, "note", 4);
                later(700, () => burst(effects, "note", 4));
                later(1400, () => burst(effects, "note", 4));
            }
            if (next.move === "trick-jump" || next.move === "trick-flip") {
                later(next.move === "trick-jump" ? 760 : 940, () => dust(6));
            }

            // Every few tricks he says a fun fact instead
            let line = next.text;
            if (trickCount % 3 === 0) {
                do {
                    line = pick(CHAT);
                } while (line === lastChat);
                lastChat = line;
            }
            speak(bubble, line, { ms: 2600 });
        }

        spot.addEventListener("click", trick);
        spot.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                trick();
            }
        });

        // Mouse over him: he perks up and a heart floats out.
        let lastHeart = 0;
        figure.addEventListener("pointerenter", () => {
            if (asleep || Date.now() - lastHeart < 2500) {
                return;
            }
            lastHeart = Date.now();
            burst(effects, "heart", 3);
        });

        // A puff of dust by his feet when he lands.
        function dust(count) {
            const half = Math.ceil(count / 2);
            burst(feet, "dust", half, { angles: [-178, -150], distance: [40, 95] });   // to the left
            burst(feet, "dust", half, { angles: [-30, -2], distance: [40, 95] });      // to the right
        }

        // ----- Doing things by himself -----
        function idle() {
            const quiet = !move && !asleep && Date.now() - lastPoked > 4000 && !document.hidden;
            if (quiet && !reducedMotion()) {
                let name;
                do {
                    name = pick(IDLE_MOVES);
                } while (name === lastIdle);
                lastIdle = name;
                play(name);
                if (name === "idle-hop") {
                    later(520, () => dust(4));
                }
            }
            later(random(6000, 11000), idle);
        }

        // ----- Sleeping -----
        function sleep() {
            asleep = true;
            spot.classList.add("is-asleep");
            speak(bubble, "Yawn… I'll just rest my eyes… 😴", { ms: 2600 });
        }

        function wake() {
            if (!asleep) {
                return;
            }
            asleep = false;
            spot.classList.remove("is-asleep");
            lastPoked = Date.now();
            play("trick-jump");
            later(250, () => burst(effects, "star", 6));
            speak(bubble, "Oh! I'm awake! Let's do maths! 😳", { ms: 2400 });
        }

        // ----- Hello! -----
        const hello = name ? `Hi, ${name}!` : "Hi there!";
        const lines = name
            ? [[hello, true], ["Ready for today's practice?", false], ["Click me for a trick! 👆", false]]
            : [[hello, true], ["I'm Hedgy, your maths buddy!", false], ["Click me for a trick! 👆", false]];

        play("intro-drop");           // he drops in from above...
        later(500, () => dust(8));    // ...lands with a puff of dust
        later(1100, () => {
            play("intro-wave");       // ...and waves hello
            let delay = 0;
            lines.forEach(([text, hand]) => {
                later(delay, () => speak(bubble, text, { ms: 2600, hand }));
                delay += 2700;
            });
        });
        later(1800, blink);
        later(9000, idle);

        hero = {
            spot,
            isAsleep: () => asleep,
            sleep,
            wake,
            stop() {
                timers.forEach(clearTimeout);
                timers.clear();
            }
        };
    }

    // The home page Hedgy turns towards the mouse...
    let tiltQueued = false;
    let pointer = null;

    function tilt() {
        tiltQueued = false;
        if (!hero || !hero.spot.isConnected || !pointer || reducedMotion()) {
            return;
        }
        const box = hero.spot.getBoundingClientRect();
        const x = (pointer.x - (box.left + box.width / 2)) / (box.width * 0.7);
        const y = (pointer.y - (box.top + box.height / 2)) / (box.height * 0.7);
        // Soft limit: turns quickly near him, then eases off towards ±1, so
        // even with the mouse in a far corner he never turns flat like a card.
        const soft = n => (n / (1 + Math.abs(n))).toFixed(3);
        hero.spot.style.setProperty("--tx", soft(x));
        hero.spot.style.setProperty("--ty", soft(y));
    }

    document.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse") {
            return;
        }
        pointer = { x: event.clientX, y: event.clientY };
        if (!tiltQueued) {
            tiltQueued = true;
            requestAnimationFrame(tilt);
        }
    });

    // ...wakes up when you do anything, and dozes off when you don't.
    let heroActivity = Date.now();
    ["pointermove", "keydown", "pointerdown", "scroll", "touchstart"].forEach(type => {
        document.addEventListener(type, event => {
            heroActivity = Date.now();
            // (Clicking Hedgy himself wakes him through his own click handler)
            const onHedgy = (type === "pointerdown" || type === "touchstart") && hero && hero.spot.contains(event.target);
            if (hero && hero.isAsleep() && !onHedgy) {
                hero.wake();
            }
        }, { passive: true });
    });

    setInterval(() => {
        if (!hero) {
            return;
        }
        if (!hero.spot.isConnected) {
            hero.stop();
            hero = null;
            return;
        }
        if (!hero.isAsleep() && Date.now() - heroActivity > HERO_SLEEP_AFTER) {
            hero.sleep();
        }
    }, 1000);


    // -----------------------------------------------------------------
    // Quiz corner: the cut-out Hedgy with moves and effects
    // -----------------------------------------------------------------

    const POKES = [
        { move: "move-giggle", mood: "happy", text: "Hee hee! That tickles!" },
        { move: "move-hop", mood: "happy", text: "Wheee!", stars: true },
        { move: "move-spin", mood: "happy", text: "Look, a spin!" },
        { move: "move-pop", mood: "surprised", text: "Hey! 😮" },
        { move: "move-squish", mood: "happy", text: "Squish! 😆" },
        { move: "move-hop", mood: "happy", text: "Want a bite of my apple? 🍎" }
    ];
    const MOODS = ["idle", "happy", "streak", "party", "sad", "think", "sleep", "dizzy", "surprised"];
    const MOVES = ["move-enter", "move-hop", "move-flip", "move-shake", "move-dance",
                   "move-giggle", "move-spin", "move-wobble", "move-pop", "move-squish"];
    const SLEEP_AFTER = 25000;   // ms without any mouse or keyboard use

    const everyHedgy = new Set();
    let lastActivity = Date.now();

    function create(container) {
        const root = document.createElement("div");
        root.className = "hedgy-wrap hedgy-corner mood-idle";
        // The feedback text under each question already says what
        // happened, so screen readers can skip Hedgy.
        root.setAttribute("aria-hidden", "true");
        root.innerHTML = `
            <div class="hedgy-bubble"></div>
            <div class="hedgy-effects"></div>
            <div class="hedgy-cloud"><span></span><span></span><span></span></div>
            <div class="hedgy-orbit"><span>★</span><span>★</span><span>★</span></div>
            <div class="hedgy-zzz"><span>z</span><span>z</span><span>Z</span></div>
            <div class="hedgy-figure">
                <div class="hedgy-body">
                    <img class="hedgy-img" src="assets/hedgehog-cutout.png" alt="" draggable="false">
                </div>
            </div>
            <div class="hedgy-shadow"></div>
        `;
        container.appendChild(root);

        const figure = root.querySelector(".hedgy-figure");
        const bubble = root.querySelector(".hedgy-bubble");
        const effects = root.querySelector(".hedgy-effects");
        const img = root.querySelector(".hedgy-img");

        let baseMood = "idle";     // how he feels about the quiz
        let shownMood = "idle";    // what he shows right now (a poke can change it for a moment)
        let tempTimer = null;
        let pokeTimes = [];
        let pokeCount = 0;

        function show(mood) {
            MOODS.forEach(m => root.classList.remove("mood-" + m));
            root.classList.add("mood-" + mood);
            shownMood = mood;
        }

        function setMood(mood) {
            clearTimeout(tempTimer);
            tempTimer = null;
            baseMood = mood;
            show(mood);
        }

        // Show a mood for a moment, then go back to the quiz mood.
        function briefly(mood, ms) {
            clearTimeout(tempTimer);
            show(mood);
            tempTimer = setTimeout(() => {
                tempTimer = null;
                show(baseMood);
            }, ms);
        }

        // One-off moves. The shadow copies the move (it shrinks when he jumps).
        function play(move) {
            replay(figure, move, MOVES);
            replay(root, "doing-" + move, MOVES.map(m => "doing-" + m));
        }

        const say = (text, ms) => speak(bubble, text, { ms });

        figure.addEventListener("click", () => {
            const now = Date.now();
            pokeTimes = pokeTimes.filter(time => now - time < 3000);
            pokeTimes.push(now);

            if (shownMood === "sleep") {
                wake();
                return;
            }
            if (shownMood === "dizzy") {
                return;   // still seeing stars: let him recover first
            }
            if (pokeTimes.length >= 5) {
                pokeTimes = [];
                briefly("dizzy", 2800);
                play("move-wobble");
                say("Whoa… so dizzy! 😵‍💫", 2600);
                return;
            }

            const poke = POKES[pokeCount % POKES.length];
            pokeCount++;
            briefly(poke.mood, 1500);
            play(poke.move);
            if (poke.stars) {
                burst(effects, "star", 6);
            }
            say(poke.text, 1800);
        });

        function wake() {
            if (shownMood !== "sleep") {
                return;
            }
            briefly("surprised", 1400);
            play("move-pop");
            say("Oh! I'm awake! 😳", 1800);
        }

        // He leans a little towards the mouse pointer.
        function lean(mouseX) {
            if (root.hidden) {
                return;
            }
            const box = img.getBoundingClientRect();
            if (box.width === 0) {
                return;
            }
            const offset = (mouseX - (box.left + box.width / 2)) / 500;
            const amount = Math.max(-1, Math.min(1, offset));
            img.style.setProperty("--lean", `${(amount * 7).toFixed(2)}deg`);
        }

        // Called every second: falls asleep if nobody has done anything.
        function tick(now) {
            if (root.hidden || tempTimer || shownMood !== "idle" || baseMood !== "idle") {
                return;
            }
            if (now - lastActivity > SLEEP_AFTER) {
                show("sleep");
            }
        }

        const hedgy = {
            root,
            wake,
            lean,
            tick,
            say,

            enter() {
                setMood("idle");
                play("move-enter");
            },

            react(mood, text) {
                setMood(mood);
                if (mood === "happy") {
                    play("move-hop");
                    burst(effects, "star", 8);
                } else if (mood === "streak") {
                    play("move-flip");
                    burst(effects, "confetti", 18);
                } else if (mood === "sad") {
                    play("move-shake");
                }
                if (text) {
                    say(text);
                }
            },

            // While someone types an answer he tilts his head and thinks.
            think() {
                if (baseMood !== "idle" || (shownMood !== "idle" && shownMood !== "think")) {
                    return;
                }
                if (shownMood !== "think") {
                    say("Hmm… 🤔", 1400);
                }
                briefly("think", 1500);
            },

            celebrate(score, total) {
                if (score >= total * 0.8) {
                    setMood("party");
                    play("move-dance");
                    burst(effects, "confetti", 24);
                    setTimeout(() => burst(effects, "star", 10), 700);
                    say(score === total ? "PERFECT! 🎉" : "Amazing work!", 3500);
                } else if (score >= total * 0.5) {
                    setMood("happy");
                    play("move-hop");
                    say("Good job! Keep it up!", 3500);
                } else {
                    setMood("idle");
                    play("move-giggle");
                    say("Practice makes perfect. Try again!", 3500);
                }
            },

            calmDown() {
                setMood("idle");
                figure.classList.remove("move-dance");   // the end-of-quiz dance never stops by itself
                root.classList.remove("doing-move-dance");
            }
        };

        everyHedgy.add(hedgy);
        return hedgy;
    }

    // Shared by every corner Hedgy: mouse, keyboard and the clock.
    function eachHedgy(action) {
        everyHedgy.forEach(hedgy => {
            if (!hedgy.root.isConnected) {
                everyHedgy.delete(hedgy);
                return;
            }
            action(hedgy);
        });
    }

    function activity() {
        lastActivity = Date.now();
        eachHedgy(hedgy => hedgy.wake());
    }

    let leanQueued = false;
    let mouseX = 0;
    document.addEventListener("mousemove", event => {
        mouseX = event.clientX;
        activity();
        if (!leanQueued) {
            leanQueued = true;
            requestAnimationFrame(() => {
                leanQueued = false;
                eachHedgy(hedgy => hedgy.lean(mouseX));
            });
        }
    });
    ["keydown", "pointerdown", "scroll", "touchstart"].forEach(type => {
        document.addEventListener(type, activity, { passive: true });
    });

    setInterval(() => {
        const now = Date.now();
        eachHedgy(hedgy => hedgy.tick(now));
    }, 1000);

    return { create, greet };
})();


// ---------------------------------------------------------------------
// The Hedgy in the corner during quizzes
// ---------------------------------------------------------------------

const Mascot = (() => {
    let hedgy = null;

    function ready() {
        if (!hedgy) {
            hedgy = Hedgy.create(document.body);
            hedgy.root.hidden = true;
        }
        return hedgy;
    }

    return {
        show() {
            const h = ready();
            if (h.root.hidden) {
                h.root.hidden = false;
                document.body.classList.add("has-mascot");
                h.enter();
            }
        },

        hide() {
            if (hedgy) {
                hedgy.root.hidden = true;
                document.body.classList.remove("has-mascot");
            }
        },

        idle()                   { if (hedgy) hedgy.calmDown(); },
        say(text)                { if (hedgy) hedgy.say(text); },
        think()                  { if (hedgy) hedgy.think(); },
        react(mood, text)        { if (hedgy) hedgy.react(mood, text); },
        celebrate(score, total)  { if (hedgy) hedgy.celebrate(score, total); }
    };
})();
