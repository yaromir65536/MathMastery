// =====================================================================
// MathsMastery — the app
//
// The site is a "single page app": index.html never reloads. Instead the
// part after the # in the address (e.g. #/learn or #/quiz/algebra/2)
// decides which page to draw inside <main id="app">.
//
// Topics, exercises, answers, accounts and progress all come from the
// Python server through api() in api.js.
// =====================================================================

const app = document.getElementById("app");

// Things we load once when the site opens.
let currentUser = null;   // null = not logged in
let topics = [];
let serverOffline = false; // true = the Python server didn't answer

// Used when the server can't be reached, so the home page can still show
// a few topics. (The full list is in backend/seed.json.)
const BUILT_IN_TOPICS = [
    { id: "arithmetic", name: "Arithmetic", icon: "+", category: "Number", minGrade: 1, maxGrade: 5,
      description: "Adding, subtracting, multiplying and dividing." },
    { id: "algebra", name: "Algebra", icon: "x", category: "Algebra", minGrade: 6, maxGrade: 10,
      description: "Letters that stand for numbers: substitute, simplify and expand." },
    { id: "equations", name: "Equations", icon: "=", category: "Algebra", minGrade: 6, maxGrade: 10,
      description: "Find the missing number that makes both sides equal." },
    { id: "trigonometry", name: "Trigonometry", icon: "△", category: "Geometry", minGrade: 8, maxGrade: 12,
      description: "Angles, right-angled triangles, Pythagoras and SOHCAHTOA." }
];


// ---------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------

// Make text safe to put inside HTML, so a question or a name typed by a
// user can never run code on someone else's screen.
function escapeHtml(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function findTopic(topicId) {
    return topics.find(topic => topic.id === topicId);
}

// Pages load data from the server, which takes a moment. If the user
// clicks somewhere else meanwhile, the old page must not draw itself.
// Each page gets a number; only the newest one may draw.
let pageNumber = 0;

function draw(myPage, html) {
    if (myPage !== pageNumber) {
        return false;
    }
    app.innerHTML = html;
    return true;
}

// How to start the server, shown when it can't be reached.
const START_SERVER_HTML = `
    <p>In VS Code choose <strong>Terminal › Run Task… › Start MathsMastery server</strong>,
       or in Terminal, from the MathsMastery folder, run:</p>
    <p><code>python3 backend/server.py</code></p>
    <p>Then reload this page.</p>
`;

function errorHtml(error) {
    if (error.offline) {
        return `
            <section class="section narrow">
                <div class="card center">
                    <h1>The server isn't running</h1>
                    <p>Quizzes, accounts and progress need the MathsMastery server.</p>
                    ${START_SERVER_HTML}
                    <a class="button" href="#/">Back to home</a>
                </div>
            </section>
        `;
    }
    return `
        <section class="section narrow">
            <div class="card center">
                <h1>Oops!</h1>
                <p>${escapeHtml(error.message)}</p>
                <a class="button" href="#/">Back to home</a>
            </div>
        </section>
    `;
}

function updateHeader() {
    const link = document.getElementById("account-link");
    if (currentUser) {
        link.textContent = currentUser.name;
        link.href = "#/profile";
        link.dataset.nav = "profile";
    } else {
        link.textContent = "Login / Sign Up";
        link.href = "#/login";
        link.dataset.nav = "login";
    }
}


// ---------------------------------------------------------------------
// Home and Learn
// ---------------------------------------------------------------------

async function loadProgress() {
    return currentUser ? api("GET", "/api/progress") : null;
}

// Quizzes need an account (that's where XP and unlocked levels live).
// Returns true if someone is logged in. If not, remembers where they
// were going and sends them to the login page.
function requireLogin(myPage) {
    if (currentUser) {
        return true;
    }
    if (serverOffline) {
        // Logging in can't work without the server, so explain that instead.
        const error = new Error("Can't reach the MathsMastery server. Is it running?");
        error.offline = true;
        draw(myPage, errorHtml(error));
        return false;
    }
    sessionStorage.setItem("afterLogin", location.hash);
    location.hash = "#/login";
    return false;
}

// The levels of one topic from /api/progress, or null if logged out.
function levelsFor(progress, topicId) {
    if (!progress) {
        return null;
    }
    const stats = progress.topics.find(t => t.id === topicId);
    return stats ? stats.levels : null;
}

// The level someone is working on: the first unlocked one that isn't
// complete yet. null means every level is complete.
function currentLevel(levels) {
    return levels.find(level => level.unlocked && !level.complete) || null;
}

// A topic's path: Easy -> Medium -> Hard, each with its XP, and (when
// logged in) a bar showing progress towards completing it.
function levelPathHtml(topic, levels) {
    const working = levels ? currentLevel(levels) : null;

    const steps = Object.entries(DIFFICULTIES).map(([difficulty, name]) => {
        const level = levels ? levels[difficulty - 1] : null;
        const xp = `<span class="level-xp">${XP_PER_CORRECT[difficulty]} XP</span>`;
        const href = `#/quiz/${encodeURIComponent(topic.id)}/${difficulty}`;

        // Logged out: plain buttons (they lead to the login page).
        if (!level) {
            return `
                <li class="level-step">
                    <a class="level-button level-${difficulty}" href="${href}">${name}${xp}</a>
                </li>
            `;
        }

        if (!level.unlocked) {
            const before = DIFFICULTIES[difficulty - 1];
            return `
                <li class="level-step is-locked">
                    <span class="level-button" aria-disabled="true" title="Complete ${before} to unlock">
                        <span aria-hidden="true">🔒</span> ${name}${xp}
                    </span>
                    <span class="level-count">Locked</span>
                </li>
            `;
        }

        const done = Math.min(level.correct, level.goal);
        const percent = Math.round((done / level.goal) * 100);
        const stateClass = level.complete ? "is-complete" : (level === working ? "is-current" : "");
        const label = level.complete
            ? `<span aria-hidden="true">✓</span> ${name}`
            : name;

        return `
            <li class="level-step ${stateClass}">
                <a class="level-button level-${difficulty}" href="${href}">${label}${xp}</a>
                <div class="level-bar" role="img" aria-label="${name}: ${done} of ${level.goal} correct">
                    <div class="level-bar-fill" style="width: ${percent}%"></div>
                </div>
                <span class="level-count">${level.complete ? "Complete" : `${done} / ${level.goal}`}</span>
            </li>
        `;
    }).join("");

    return `<ol class="level-path" aria-label="Levels in ${escapeHtml(topic.name)}">${steps}</ol>`;
}

// Each topic has its own colours and floating maths symbols. Topics in
// the same subject share a family of colours (Number blue, Algebra
// purple, Geometry orange, Statistics green), so they're easy to spot.
//   c1, c2  the gradient on the card's top
//   ink     a darker shade for text on white (easy to read)
//   soft    a pale shade for backgrounds
const TOPIC_THEMES = {
    // Number
    arithmetic:            { c1: "#2878ef", c2: "#5ab0ff", ink: "#155fce", soft: "#e3eeff", glyphs: ["+", "−", "×", "÷", "7", "="] },
    fractions:             { c1: "#3b5bdb", c2: "#748ffc", ink: "#2f44b0", soft: "#e5eaff", glyphs: ["½", "¾", "⅓", "/", "¼", "⅔"] },
    decimals:              { c1: "#0b8fd6", c2: "#4cc3ff", ink: "#076a9e", soft: "#def3ff", glyphs: ["0.5", ".", "3.14", "0.1", "2.7", ".25"] },
    percentages:           { c1: "#1c7ed6", c2: "#5fd3e6", ink: "#1561a8", soft: "#e0f2fb", glyphs: ["%", "50%", "10%", "%", "25%", "%"] },
    negatives:             { c1: "#4263eb", c2: "#91a7ff", ink: "#3448b8", soft: "#e7ebff", glyphs: ["−3", "−", "−1", "<0", "−7", "±"] },
    "order-of-operations": { c1: "#1971c2", c2: "#4dabf7", ink: "#145a9c", soft: "#e1efff", glyphs: ["( )", "×", "÷", "+", "²", "[ ]"] },
    "powers-roots":        { c1: "#3d5afe", c2: "#8c9eff", ink: "#2b3fc2", soft: "#e6e9ff", glyphs: ["x²", "√", "2³", "∛", "10⁴", "n²"] },
    // Algebra
    algebra:               { c1: "#7c4dff", c2: "#b48cff", ink: "#5b2fd6", soft: "#efe8ff", glyphs: ["x", "y", "x²", "a+b", "n", "2x"] },
    equations:             { c1: "#9c36b5", c2: "#da77f2", ink: "#7b2591", soft: "#f6e6fa", glyphs: ["=", "?", "x=3", "≠", "±", "≈"] },
    sequences:             { c1: "#6741d9", c2: "#9775fa", ink: "#5032b3", soft: "#ece6ff", glyphs: ["1", "3", "5", "…", "2n", "+2"] },
    inequalities:          { c1: "#c2255c", c2: "#f783ac", ink: "#a01d4c", soft: "#fde6ee", glyphs: ["<", ">", "≤", "≥", "x>2", "<"] },
    ratio:                 { c1: "#ae3ec9", c2: "#e599f7", ink: "#8a2fa0", soft: "#f8e7fc", glyphs: [":", "2:3", "1:4", "∝", ":", "3:1"] },
    // Geometry
    angles:                { c1: "#e8590c", c2: "#ffa94d", ink: "#b84609", soft: "#fff0e3", glyphs: ["∠", "90°", "180°", "45°", "∟", "360°"] },
    "area-perimeter":      { c1: "#f2761c", c2: "#ffbf3f", ink: "#b5530a", soft: "#fff0de", glyphs: ["▭", "cm²", "△", "○", "▱", "m²"] },
    volume:                { c1: "#d9480f", c2: "#ff8f6b", ink: "#b03a0c", soft: "#ffebe3", glyphs: ["▣", "cm³", "⬡", "◫", "m³", "▤"] },
    coordinates:           { c1: "#f08c00", c2: "#ffd43b", ink: "#a86200", soft: "#fff5d6", glyphs: ["(x,y)", "↗", "(2,3)", "x", "y", "·"] },
    trigonometry:          { c1: "#e03131", c2: "#ff922b", ink: "#b52626", soft: "#ffe8e3", glyphs: ["θ", "sin", "cos", "△", "tan", "π"] },
    // Statistics
    averages:              { c1: "#0aa39a", c2: "#3fd7b8", ink: "#067a73", soft: "#dff7f3", glyphs: ["x̄", "Σ", "mean", "mode", "med", "÷n"] },
    probability:           { c1: "#2b8a3e", c2: "#69db7c", ink: "#217032", soft: "#e3f8e6", glyphs: ["½", "P(A)", "1/6", "%", "0.5", "?"] }
};
const DEFAULT_THEME = TOPIC_THEMES.arithmetic;

// The subjects topics are grouped into, in order.
const CATEGORIES = [
    { id: "Number",     icon: "7",  blurb: "Working with numbers: fractions, decimals, percentages and more.",
      c1: "#2878ef", c2: "#5ab0ff" },
    { id: "Algebra",    icon: "x",  blurb: "Letters, patterns and equations.",
      c1: "#7c4dff", c2: "#b48cff" },
    { id: "Geometry",   icon: "△",  blurb: "Shapes, angles, space and measuring.",
      c1: "#f2761c", c2: "#ffbf3f" },
    { id: "Statistics", icon: "x̄", blurb: "Data, averages and chance.",
      c1: "#0aa39a", c2: "#3fd7b8" }
];

// Where the floating symbols sit on a card's top: [left %, top %, size rem]
const GLYPH_SPOTS = [[6, 14, 1.5], [24, 58, 1.1], [44, 8, 1.3], [60, 54, 1.7], [78, 16, 1.1], [90, 60, 1.4]];

function themeStyle(topicId) {
    const t = TOPIC_THEMES[topicId] || DEFAULT_THEME;
    return `--c1: ${t.c1}; --c2: ${t.c2}; --ink: ${t.ink}; --soft: ${t.soft};`;
}

// How much of a topic is done, 0-100 (all three levels together).
function topicPercent(levels) {
    const done = levels.reduce((sum, level) => sum + Math.min(level.correct, level.goal), 0);
    const goal = levels.reduce((sum, level) => sum + level.goal, 0);
    return Math.round((done / goal) * 100);
}

// A topic's levels as stepping stones: Easy -> Medium -> Hard.
function levelTrailHtml(topic, levels) {
    const working = levels ? currentLevel(levels) : null;

    const steps = Object.entries(DIFFICULTIES).map(([difficulty, name]) => {
        const level = levels ? levels[difficulty - 1] : null;
        const href = `#/quiz/${encodeURIComponent(topic.id)}/${difficulty}`;
        const xp = `${XP_PER_CORRECT[difficulty]} XP`;

        // Logged out: every stone is open (they lead to the login page).
        if (!level) {
            return `
                <li class="trail-step is-open is-reached">
                    <a class="trail-node" href="${href}" aria-label="${name}, ${xp} per answer">
                        <span class="trail-face">${difficulty}</span>
                    </a>
                    <span class="trail-name">${name}</span>
                    <span class="trail-meta">${xp}</span>
                </li>
            `;
        }

        if (!level.unlocked) {
            const before = DIFFICULTIES[difficulty - 1];
            return `
                <li class="trail-step is-locked">
                    <span class="trail-node" role="img" aria-label="${name}: locked. Complete ${before} to unlock"
                          title="Complete ${before} to unlock">
                        <span class="trail-face">${icon("lock")}</span>
                    </span>
                    <span class="trail-name">${name}</span>
                    <span class="trail-meta">${xp}</span>
                </li>
            `;
        }

        const done = Math.min(level.correct, level.goal);
        const percent = Math.round((done / level.goal) * 100);
        const state = level.complete ? "is-complete" : (level === working ? "is-current" : "is-open");
        const face = level.complete ? icon("check") : difficulty;
        const status = level.complete ? "complete" : `${done} of ${level.goal} correct`;

        return `
            <li class="trail-step ${state} is-reached" style="--p: ${percent}">
                <a class="trail-node" href="${href}" aria-label="${name}: ${status}">
                    <span class="trail-face">${face}</span>
                </a>
                <span class="trail-name">${name}</span>
                <span class="trail-meta">${level.skipped ? "Skipped" : level.complete ? "Done!" : `${done} / ${level.goal}`}</span>
            </li>
        `;
    }).join("");

    return `<ol class="trail" aria-label="Levels in ${escapeHtml(topic.name)}">${steps}</ol>`;
}

// The big button at the bottom of a card: what to do next.
function topicActionHtml(topic, levels) {
    const base = `#/quiz/${encodeURIComponent(topic.id)}/`;

    if (!levels) {
        return `<a class="tcard-cta" href="${base}1">${icon("play")} Start with Easy</a>`;
    }
    const working = currentLevel(levels);
    if (!working) {
        return `<a class="tcard-cta" href="${base}3">${icon("rotate-ccw")} Mastered! Practise Hard</a>`;
    }
    const name = DIFFICULTIES[working.difficulty];
    if (working.answered === 0) {
        return `<a class="tcard-cta" href="${base}${working.difficulty}">${icon("play")} Start ${name}</a>`;
    }
    const left = working.goal - Math.min(working.correct, working.goal);
    return `
        <a class="tcard-cta" href="${base}${working.difficulty}">
            ${icon("play")} Continue ${name}
            <span class="tcard-cta-note">${left} to go</span>
        </a>
    `;
}

// "Grades 3–7" for a topic, or "" if it has no grade range.
function gradeRangeText(topic) {
    if (!topic.minGrade) {
        return "";
    }
    return topic.minGrade === topic.maxGrade
        ? `Grade ${topic.minGrade}`
        : `Grades ${topic.minGrade}–${topic.maxGrade}`;
}

// The logged-in user's grade as a number (Kindergarten = 0), or null.
function userGradeNumber() {
    if (!currentUser || !currentUser.grade || currentUser.grade === "none") {
        return null;
    }
    return currentUser.grade === "K" ? 0 : Number(currentUser.grade);
}

function topicCardHtml(topic, progress, index) {
    const levels = levelsFor(progress, topic.id);
    const theme = TOPIC_THEMES[topic.id] || DEFAULT_THEME;
    const mastered = levels && !currentLevel(levels);

    const glyphs = theme.glyphs.map((glyph, i) => {
        const [left, top, size] = GLYPH_SPOTS[i % GLYPH_SPOTS.length];
        return `<span style="left: ${left}%; top: ${top}%; font-size: ${size}rem; --i: ${i}">${escapeHtml(glyph)}</span>`;
    }).join("");

    let ring = "";
    if (levels) {
        const percent = topicPercent(levels);
        ring = `
            <div class="tcard-ring" style="--p: ${percent}" role="img" aria-label="${percent}% of ${escapeHtml(topic.name)} done">
                <span>${percent}<small>%</small></span>
            </div>
        `;
    }

    const badge = mastered
        ? `<span class="tcard-badge">${icon("trophy")} Mastered</span>`
        : "";
    const grades = gradeRangeText(topic);

    // data-search is what the search box looks through.
    const searchText = [topic.name, topic.description, topic.category].join(" ").toLowerCase();

    return `
        <article class="tcard ${mastered ? "is-mastered" : ""}" style="${themeStyle(topic.id)} --n: ${index}"
                 data-topic="${escapeHtml(topic.id)}" data-search="${escapeHtml(searchText)}">
            <div class="tcard-head">
                <div class="tcard-glyphs" aria-hidden="true">${glyphs}</div>
                ${badge}
                ${ring}
                <div class="tcard-icon" aria-hidden="true">${escapeHtml(topic.icon)}</div>
            </div>
            <div class="tcard-body">
                ${grades ? `<span class="tcard-grades">${icon("graduation-cap")} ${grades}</span>` : ""}
                <h3>${escapeHtml(topic.name)}</h3>
                <p class="tcard-text">${escapeHtml(topic.description)}</p>
                ${levelTrailHtml(topic, levels)}
                ${topicActionHtml(topic, levels)}
                ${placementButtonHtml(topic, progress)}
            </div>
        </article>
    `;
}

// "Skip ahead" button, when the server offers a placement quiz for this
// topic (your grade is above the topic's level).
function placementButtonHtml(topic, progress) {
    const stats = progress && progress.topics.find(t => t.id === topic.id);
    const difficulty = stats && stats.placement;
    if (!difficulty) {
        return "";
    }
    const name = DIFFICULTIES[difficulty];
    return `
        <a class="tcard-skip" href="#/placement/${encodeURIComponent(topic.id)}/${difficulty}"
           title="Get ${progress.placementPass} of ${progress.placementLength} right to skip straight to ${name}">
            ${icon("zap")} Too easy? Skip to ${name}
        </a>
    `;
}

function topicCardsHtml(progress, list = topics) {
    return list.map((topic, index) => topicCardHtml(topic, progress, index)).join("");
}

// Topics for the user's grade that aren't mastered yet: ones they've
// started first, then the rest in the usual order. At most four.
function recommendedTopics(progress) {
    const grade = userGradeNumber();
    if (grade === null) {
        return [];
    }
    const g = Math.max(grade, 1);   // Kindergarten: the Grade 1 topics
    return topics
        .filter(topic => topic.minGrade && topic.minGrade <= g && g <= topic.maxGrade)
        .filter(topic => {
            const levels = levelsFor(progress, topic.id);
            return !levels || currentLevel(levels);
        })
        .map(topic => {
            const levels = levelsFor(progress, topic.id) || [];
            const started = levels.some(level => level.answered > 0);
            return { topic, started };
        })
        .sort((a, b) => (b.started - a.started) || (a.topic.position - b.topic.position))
        .slice(0, 4)
        .map(item => item.topic);
}

// The Learn page's topic list: search, subject filters, a "for your
// grade" row, then every topic grouped by subject.
function topicBrowserHtml(progress) {
    const counts = {};
    topics.forEach(topic => {
        counts[topic.category] = (counts[topic.category] || 0) + 1;
    });
    const categories = CATEGORIES.filter(c => counts[c.id]);
    // Topics without a known subject still show, at the end.
    const others = topics.filter(topic => !CATEGORIES.some(c => c.id === topic.category));

    const chips = [`<button class="filter-chip" type="button" data-filter="all" aria-pressed="true">All <b>${topics.length}</b></button>`]
        .concat(categories.map(c => `
            <button class="filter-chip" type="button" data-filter="${c.id}" aria-pressed="false"
                    style="--c1: ${c.c1}; --c2: ${c.c2}">
                <span class="filter-dot" aria-hidden="true"></span>${c.id} <b>${counts[c.id]}</b>
            </button>
        `)).join("");

    const recommended = recommendedTopics(progress);
    const gradeLabel = gradeName(currentUser && currentUser.grade);
    const recommendedHtml = recommended.length
        ? `
            <section class="topic-group is-recommended" data-group="recommended">
                <header class="group-head">
                    <span class="group-icon" aria-hidden="true">${icon("sparkles")}</span>
                    <div>
                        <h2>Recommended for ${escapeHtml(gradeLabel)}</h2>
                        <p>Topics that suit your grade. You can still try any topic below.</p>
                    </div>
                </header>
                <div class="topic-grid">${topicCardsHtml(progress, recommended)}</div>
            </section>
        `
        : "";

    const groupHtml = (id, label, iconText, blurb, list, style = "") => `
        <section class="topic-group" data-group="${escapeHtml(id)}" style="${style}">
            <header class="group-head">
                <span class="group-icon" aria-hidden="true">${escapeHtml(iconText)}</span>
                <div>
                    <h2>${escapeHtml(label)} <span class="group-count">${list.length} ${list.length === 1 ? "topic" : "topics"}</span></h2>
                    <p>${escapeHtml(blurb)}</p>
                </div>
            </header>
            <div class="topic-grid">${topicCardsHtml(progress, list)}</div>
        </section>
    `;

    const groups = categories.map(c =>
        groupHtml(c.id, c.id, c.icon, c.blurb, topics.filter(t => t.category === c.id), `--c1: ${c.c1}; --c2: ${c.c2}`)
    ).join("") + (others.length ? groupHtml("other", "More topics", "★", "Everything else.", others) : "");

    return `
        <div class="topic-toolbar">
            <label class="topic-search">
                ${icon("search", "topic-search-icon")}
                <span class="visually-hidden">Search topics</span>
                <input type="search" id="topic-search" placeholder="Search topics, e.g. fractions" autocomplete="off">
                <kbd aria-hidden="true">/</kbd>
            </label>
            <div class="topic-filters" role="group" aria-label="Show topics from">${chips}</div>
        </div>
        <p class="topic-results" id="topic-results" aria-live="polite"></p>
        ${recommendedHtml}
        ${groups}
        <div class="topic-empty" id="topic-empty" hidden>
            <img src="assets/hedgehog-cutout.png" alt="">
            <h2>No topics found</h2>
            <p>Hedgy looked everywhere! Try another word, or show every subject.</p>
            <button class="button button-quiet" type="button" id="topic-reset">Show all topics</button>
        </div>
    `;
}

// Search and filters on the Learn page.
function setUpTopicBrowser() {
    const search = document.getElementById("topic-search");
    const chips = [...app.querySelectorAll(".filter-chip")];
    const groups = [...app.querySelectorAll(".topic-group")];
    const results = document.getElementById("topic-results");
    const empty = document.getElementById("topic-empty");
    if (!search) {
        return;
    }

    // Remember the chosen subject while the browser tab is open.
    let filter = "all";
    try {
        filter = sessionStorage.getItem("topicFilter") || "all";
    } catch (error) {
        // Storage blocked: just start with "all".
    }
    if (!chips.some(chip => chip.dataset.filter === filter)) {
        filter = "all";
    }

    function update() {
        const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const searching = words.length > 0;
        let shown = 0;

        chips.forEach(chip => chip.setAttribute("aria-pressed", chip.dataset.filter === filter));

        groups.forEach(group => {
            const isRecommended = group.dataset.group === "recommended";
            // While searching or filtering, the recommended row would only repeat cards.
            if (isRecommended) {
                group.hidden = searching || filter !== "all";
                return;
            }
            const groupOn = filter === "all" || group.dataset.group === filter;
            let visible = 0;
            group.querySelectorAll(".tcard").forEach(card => {
                const match = groupOn && words.every(word => card.dataset.search.includes(word));
                card.hidden = !match;
                if (match) {
                    visible++;
                }
            });
            group.hidden = visible === 0;
            shown += visible;
        });

        empty.hidden = shown > 0;
        results.textContent = searching
            ? `${shown} ${shown === 1 ? "topic matches" : "topics match"} “${search.value.trim()}”`
            : "";
    }

    chips.forEach(chip => chip.addEventListener("click", () => {
        filter = chip.dataset.filter;
        try {
            sessionStorage.setItem("topicFilter", filter);
        } catch (error) {
            // Not saved; that's fine.
        }
        update();
    }));
    search.addEventListener("input", update);
    search.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            search.value = "";
            update();
        }
    });
    document.getElementById("topic-reset").addEventListener("click", () => {
        search.value = "";
        filter = "all";
        try {
            sessionStorage.removeItem("topicFilter");
        } catch (error) {
            // Nothing to remove.
        }
        update();
        search.focus();
    });

    update();
}

// "/" jumps to the topic search box (when you're not typing somewhere).
document.addEventListener("keydown", event => {
    const search = document.getElementById("topic-search");
    if (event.key !== "/" || !search || event.target.closest("input, textarea, select")) {
        return;
    }
    event.preventDefault();
    search.focus();
});

// The home page shows only a few topics: ones for your grade, or else
// the first topic of each subject.
function homeTopics(progress) {
    const recommended = recommendedTopics(progress);
    if (recommended.length >= 2) {
        return recommended;
    }
    const firsts = CATEGORIES.map(c => topics.find(t => t.category === c.id)).filter(Boolean);
    return firsts.length ? firsts : topics.slice(0, 4);
}

// The top of the Learn page: a hello, your totals, and a shortcut back
// to the level you were last part-way through.
function learnHeroHtml(progress) {
    let levelsDone = 0;
    let levelsTotal = 0;
    let mastered = 0;
    let resume = null;     // the part-done level closest to finishing

    progress.topics.forEach(topic => {
        levelsTotal += topic.levels.length;
        levelsDone += topic.levels.filter(level => level.complete).length;
        const working = currentLevel(topic.levels);
        if (!working) {
            mastered++;
        } else if (working.answered > 0 && (!resume || working.correct > resume.level.correct)) {
            resume = { topic, level: working };
        }
    });

    const firstName = currentUser.name.split(" ")[0];
    const resumeHtml = resume
        ? `
            <a class="learn-resume" href="#/quiz/${encodeURIComponent(resume.topic.id)}/${resume.level.difficulty}"
               style="${themeStyle(resume.topic.id)}">
                <span class="learn-resume-icon" aria-hidden="true">${icon("play")}</span>
                <span>
                    <small>Jump back in</small>
                    ${escapeHtml(findTopic(resume.topic.id)?.name || resume.topic.name)} · ${DIFFICULTIES[resume.level.difficulty]}
                </span>
                ${icon("chevron-right", "learn-resume-arrow")}
            </a>
        `
        : "";

    return `
        <section class="learn-hero">
            <div class="learn-hero-text">
                <p class="eyebrow">${icon("sparkles")} Practice time, ${escapeHtml(firstName)}</p>
                <h1>Choose your next challenge</h1>
                <p class="learn-hero-lead">
                    Every topic starts on Easy. Get ${progress.levelGoal} answers right to unlock the next level.
                    Harder levels earn more XP.
                </p>
                ${resumeHtml}
            </div>
            <ul class="learn-stats">
                <li class="stat-xp">
                    <span class="stat-icon">${icon("zap")}</span>
                    <strong>${progress.xp.toLocaleString()}</strong>
                    <span>Total XP</span>
                </li>
                <li class="stat-levels">
                    <span class="stat-icon">${icon("star")}</span>
                    <strong>${levelsDone}<small> / ${levelsTotal}</small></strong>
                    <span>Levels done</span>
                </li>
                <li class="stat-mastered">
                    <span class="stat-icon">${icon("trophy")}</span>
                    <strong>${mastered}<small> / ${progress.topics.length}</small></strong>
                    <span>Topics mastered</span>
                </li>
            </ul>
            <img class="learn-hedgy" src="assets/hedgehog-cutout.png" alt="" draggable="false">
        </section>
    `;
}

async function renderHome(myPage) {
    // The home page must always show, so a progress error just means
    // "no progress to show" here.
    const progress = await loadProgress().catch(() => null);

    const offlineNotice = serverOffline ? `
        <section class="section">
            <div class="notice">
                <strong>Heads up: the MathsMastery server isn't running.</strong>
                You can look around, but quizzes, accounts and progress won't work until it starts.
                ${START_SERVER_HTML}
            </div>
        </section>
    ` : "";

    const greeting = currentUser
        ? `<p class="hero-intro">Welcome back, <strong>${escapeHtml(currentUser.name)}</strong>! Ready for today's practice?</p>`
        : "";

    const secondButton = currentUser
        ? `<a class="button button-big button-quiet" href="#/progress">My Progress</a>`
        : `<a class="button button-big button-quiet" href="#/signup">Create a free account</a>`;

    const drawn = draw(myPage, `
        ${offlineNotice}

        <section class="hero">
            <div class="hero-text">
                <h1>Learn maths.<br><span>Master maths.</span></h1>
                <p class="tagline">Small steps. Big progress.</p>
                ${greeting}
                <p class="hero-intro">
                    MathsMastery is a free place to practise maths, one short quiz at a time.
                    Choose a topic, pick a level that suits you, and get instant feedback on every answer.
                </p>
                <div class="hero-buttons">
                    <a class="button button-big" href="#/learn">Start Learning <span aria-hidden="true">›</span></a>
                    ${secondButton}
                </div>
            </div>
            <div class="hero-picture">
                <!-- js/mascot.js draws Hedgy in here and makes him move (click him for tricks) -->
                <div class="hero-hedgy" id="hero-hedgy"></div>
            </div>
        </section>

        <section class="section">
            <h2>What is MathsMastery?</h2>
            <div class="feature-grid">
                <article class="feature">
                    <div class="feature-icon" aria-hidden="true">4</div>
                    <h3>Four core topics</h3>
                    <p>Arithmetic, algebra, equations and trigonometry: the building blocks of school maths.</p>
                </article>
                <article class="feature">
                    <div class="feature-icon" aria-hidden="true">3</div>
                    <h3>Three levels each</h3>
                    <p>Start on Easy, move up to Medium, then take on Hard when you're ready.</p>
                </article>
                <article class="feature">
                    <div class="feature-icon" aria-hidden="true">✓</div>
                    <h3>Instant feedback</h3>
                    <p>Find out straight away if you're right, and see the correct answer if you're not.</p>
                </article>
                <article class="feature">
                    <div class="feature-icon" aria-hidden="true">★</div>
                    <h3>Track your progress</h3>
                    <p>With a free account you earn XP and see which topics you've mastered and which need practice.</p>
                </article>
            </div>
        </section>

        <section class="section">
            <h2>How it works</h2>
            <ol class="steps">
                <li>
                    <h3>Pick a topic</h3>
                    <p>Choose what you want to practise today.</p>
                </li>
                <li>
                    <h3>Answer 15 questions</h3>
                    <p>Each quiz is short, so it fits into any day.</p>
                </li>
                <li>
                    <h3>Watch yourself improve</h3>
                    <p>Your results show where you're strong and what to try next.</p>
                </li>
            </ol>
        </section>

        <section class="section">
            <div class="section-head">
                <h2>Pick a topic</h2>
                <a class="see-all" href="#/learn">See all ${topics.length} topics ${icon("arrow-right")}</a>
            </div>
            <div class="topic-grid">${topicCardsHtml(progress, homeTopics(progress))}</div>
        </section>
    `);
    if (!drawn) {
        return;
    }

    // Hedgy waves hello once and says hi.
    Hedgy.greet(document.getElementById("hero-hedgy"), currentUser ? currentUser.name : null);
}

async function renderLearn(myPage) {
    if (!requireLogin(myPage)) {
        return;
    }
    const progress = await loadProgress();

    const drawn = draw(myPage, `
        ${learnHeroHtml(progress)}
        <section class="section topic-browser">${topicBrowserHtml(progress)}</section>
    `);
    if (drawn) {
        setUpTopicBrowser();
    }
}


// ---------------------------------------------------------------------
// Login and Sign Up
// ---------------------------------------------------------------------

// One text box with an icon in front: <label> Name [icon| input ] </label>
function fieldHtml({ label, iconName, hint = "", input, extra = "" }) {
    return `
        <label class="field">
            <span class="field-label">${label}${hint ? ` <span class="hint">${hint}</span>` : ""}</span>
            <span class="field-box">
                ${icon(iconName, "field-icon")}
                ${input}
                ${extra}
            </span>
        </label>
    `;
}

// The eye button that shows or hides a password.
const PEEK_BUTTON = `
    <button class="field-peek" type="button" aria-label="Show password" aria-pressed="false">
        ${icon("eye")}
    </button>
`;

// What the left-hand side says for each tab.
const AUTH_SIDE = {
    login:  { title: "Welcome back!", text: "Log in to carry on where you left off.", hedgy: "Welcome back! 👋" },
    signup: { title: "Join MathsMastery", text: "Free, and it takes less than a minute.", hedgy: "Yay, a new friend! 🎉" }
};

function renderLogin(myPage, mode = "login") {
    if (currentUser) {
        location.hash = "#/profile";
        return;
    }

    const notice = sessionStorage.getItem("afterLogin")
        ? `<p class="auth-notice">${icon("lock")} Log in or sign up to start learning. Your XP and unlocked levels are saved to your account.</p>`
        : "";

    const glyphs = ["+", "÷", "x²", "π", "=", "√", "θ", "%", "∑"].map((glyph, i) => {
        const left = [8, 72, 30, 86, 14, 58, 44, 90, 22][i];
        const top = [10, 8, 30, 38, 62, 70, 86, 82, 44][i];
        return `<span style="left: ${left}%; top: ${top}%; --i: ${i}">${glyph}</span>`;
    }).join("");

    draw(myPage, `
        <section class="auth-page" data-mode="${mode}">
            <div class="auth-side">
                <div class="auth-glyphs" aria-hidden="true">${glyphs}</div>
                <div class="auth-side-text">
                    <h1 id="auth-title">${AUTH_SIDE[mode].title}</h1>
                    <p id="auth-text">${AUTH_SIDE[mode].text}</p>
                    <ul class="auth-perks">
                        <li>${icon("zap")} Earn XP for every right answer</li>
                        <li>${icon("lock-open")} Unlock Medium and Hard levels</li>
                        <li>${icon("trending-up")} See your progress on any device</li>
                    </ul>
                </div>
                <div class="auth-hedgy" id="auth-hedgy" aria-hidden="true">
                    <div class="auth-hedgy-bubble" id="auth-bubble">${AUTH_SIDE[mode].hedgy}</div>
                    <div class="auth-hedgy-figure">
                        <img src="assets/hedgehog-cutout.png" alt="" draggable="false">
                        <span class="hh-lid"></span>
                    </div>
                </div>
            </div>

            <div class="auth-panel">
                ${notice}
                <div class="auth-tabs" role="tablist" aria-label="Log in or sign up">
                    <span class="auth-tabs-slider" aria-hidden="true"></span>
                    <button class="auth-tab" role="tab" type="button" data-mode="login" id="tab-login"
                            aria-controls="login-form">${icon("log-in")} Log in</button>
                    <button class="auth-tab" role="tab" type="button" data-mode="signup" id="tab-signup"
                            aria-controls="signup-form">${icon("user-plus")} Sign up</button>
                </div>

                <form class="auth-form" id="login-form" role="tabpanel" aria-labelledby="tab-login" novalidate>
                    ${fieldHtml({ label: "Email", iconName: "mail",
                        input: `<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required>` })}
                    ${fieldHtml({ label: "Password", iconName: "lock", extra: PEEK_BUTTON,
                        input: `<input name="password" type="password" autocomplete="current-password" placeholder="Your password" required>` })}
                    <p class="form-error" role="alert"></p>
                    <button class="auth-submit" type="submit">Log in ${icon("arrow-right")}</button>
                    <p class="auth-switch">New here? <button type="button" class="link-button" data-switch="signup">Create a free account</button></p>
                </form>

                <!-- Sign up has two steps: 1) name, email, password  2) age, then grade -->
                <form class="auth-form signup-form" id="signup-form" role="tabpanel" aria-labelledby="tab-signup" novalidate>
                    <div class="signup-steps" aria-hidden="true">
                        <span class="is-on"></span><span></span>
                    </div>

                    <div class="signup-step" data-step="1">
                        ${fieldHtml({ label: "Your name", iconName: "user",
                            input: `<input name="name" type="text" autocomplete="nickname" maxlength="40" placeholder="What should we call you?" required>` })}
                        ${fieldHtml({ label: "Email", iconName: "mail",
                            input: `<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required>` })}
                        ${fieldHtml({ label: "Password", iconName: "lock", hint: "(at least 8 characters)", extra: PEEK_BUTTON,
                            input: `<input name="password" type="password" autocomplete="new-password" minlength="8" placeholder="Make it a good one" required>` })}
                        <div class="strength" id="strength" data-level="0" aria-live="polite">
                            <span></span><span></span><span></span><span></span>
                            <b id="strength-text"></b>
                        </div>
                    </div>

                    <div class="signup-step" data-step="2" hidden>
                        <h2>A bit about you</h2>
                        <p class="hint">This helps us suggest the right level for you. Step 2 of 2.</p>
                        ${fieldHtml({ label: "How old are you?", iconName: "cake",
                            input: `<input name="age" type="number" inputmode="numeric" min="${MIN_AGE}" max="${MAX_AGE}" placeholder="e.g. 12" required>` })}
                        <fieldset class="grade-field" id="grade-field" hidden>
                            <legend>What grade are you in?</legend>
                            <div class="grade-grid">${gradeChipsHtml()}</div>
                        </fieldset>
                    </div>

                    <p class="form-error" role="alert"></p>
                    <div class="signup-buttons">
                        <button class="button button-quiet" id="signup-back" type="button" hidden>‹ Back</button>
                        <button class="auth-submit" id="signup-submit" type="submit">Next ›</button>
                    </div>
                    <p class="auth-switch">Already have an account? <button type="button" class="link-button" data-switch="login">Log in</button></p>
                </form>
            </div>
        </section>
    `);

    setUpAuthForm("login-form", "/api/login");
    setUpSignupForm();
    setUpAuthPage(mode);
}

// Tabs, show-password buttons, the password strength meter and Hedgy.
function setUpAuthPage(startMode) {
    const page = app.querySelector(".auth-page");
    const hedgy = document.getElementById("auth-hedgy");
    const bubble = document.getElementById("auth-bubble");

    function say(text) {
        bubble.textContent = text;
        replayClass(bubble, "is-popping");
    }

    function switchTo(mode, { focus = true } = {}) {
        page.dataset.mode = mode;
        document.getElementById("auth-title").textContent = AUTH_SIDE[mode].title;
        document.getElementById("auth-text").textContent = AUTH_SIDE[mode].text;
        app.querySelectorAll(".auth-tab").forEach(tab => {
            const on = tab.dataset.mode === mode;
            tab.setAttribute("aria-selected", on);
            tab.tabIndex = on ? 0 : -1;
        });
        document.getElementById("login-form").hidden = mode !== "login";
        document.getElementById("signup-form").hidden = mode !== "signup";
        say(AUTH_SIDE[mode].hedgy);
        // Keep the address in step, without drawing the page again.
        history.replaceState(null, "", mode === "signup" ? "#/signup" : "#/login");
        if (focus) {
            const form = document.getElementById(mode === "signup" ? "signup-form" : "login-form");
            const first = [...form.querySelectorAll("input")].find(input => input.offsetParent);
            if (first) {
                first.focus();
            }
        }
    }

    app.querySelectorAll(".auth-tab").forEach(tab => {
        tab.addEventListener("click", () => switchTo(tab.dataset.mode));
        // Left/right arrows move between the tabs.
        tab.addEventListener("keydown", event => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                const other = tab.dataset.mode === "login" ? "signup" : "login";
                switchTo(other);
                document.getElementById("tab-" + other).focus();
            }
        });
    });
    app.querySelectorAll("[data-switch]").forEach(button => {
        button.addEventListener("click", () => switchTo(button.dataset.switch));
    });

    // Eye buttons: show or hide the password.
    app.querySelectorAll(".field-peek").forEach(button => {
        const input = button.parentElement.querySelector("input");
        button.addEventListener("click", () => {
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            button.setAttribute("aria-pressed", show);
            button.setAttribute("aria-label", show ? "Hide password" : "Show password");
            button.innerHTML = icon(show ? "eye-off" : "eye");
            updateShy(input);
            input.focus();
        });
    });

    // Hedgy shuts his eye while you type a password (unless it's shown).
    function updateShy(input) {
        const shy = document.activeElement === input && input.type === "password";
        if (shy && !hedgy.classList.contains("is-shy")) {
            say("I'm not looking! 🙈");
        }
        hedgy.classList.toggle("is-shy", shy);
    }
    app.querySelectorAll('input[name="password"]').forEach(input => {
        input.addEventListener("focus", () => updateShy(input));
        input.addEventListener("blur", () => {
            // The eye button takes focus for a moment: wait to see where it goes.
            setTimeout(() => updateShy(input), 0);
        });
    });

    // He leans in to read while you type your email or name.
    app.querySelectorAll('input[name="email"], input[name="name"], input[name="age"]').forEach(input => {
        input.addEventListener("focus", () => hedgy.classList.add("is-reading"));
        input.addEventListener("blur", () => hedgy.classList.remove("is-reading"));
    });

    // Password strength: length plus a mix of letters, numbers and symbols.
    const newPassword = document.querySelector('#signup-form input[name="password"]');
    const meter = document.getElementById("strength");
    const meterText = document.getElementById("strength-text");
    newPassword.addEventListener("input", () => {
        const p = newPassword.value;
        let level = 0;
        if (p.length > 0) {
            level = 1;
        }
        if (p.length >= 8) {
            const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(test => test.test(p)).length;
            level = 2 + (kinds >= 3 ? 1 : 0) + (p.length >= 12 && kinds >= 3 ? 1 : 0);
        }
        meter.dataset.level = level;
        meterText.textContent = ["", "Too short", "Okay", "Strong", "Super strong 💪"][level];
    });

    // Wrong password or another problem: Hedgy shakes his head.
    app.querySelectorAll(".form-error").forEach(box => {
        new MutationObserver(() => {
            if (box.textContent) {
                replayClass(hedgy, "is-worried");
                say("Hmm, something's not right 🤔");
            }
        }).observe(box, { childList: true, characterData: true, subtree: true });
    });

    switchTo(startMode, { focus: false });
}

// Logged in or signed up: go back to where they were heading before we
// asked them to log in.
function finishLogin(user) {
    currentUser = user;
    updateHeader();
    const next = sessionStorage.getItem("afterLogin") || "#/learn";
    sessionStorage.removeItem("afterLogin");
    location.hash = next;
}

function setUpAuthForm(formId, path) {
    const form = document.getElementById(formId);
    const errorBox = form.querySelector(".form-error");
    const button = form.querySelector('[type="submit"]');

    form.addEventListener("submit", async event => {
        event.preventDefault();   // stop the page reloading
        errorBox.textContent = "";
        button.disabled = true;

        // Collect the form fields into an object: { email: "...", password: "..." }
        const fields = Object.fromEntries(new FormData(form));

        try {
            const data = await api("POST", path, fields);
            finishLogin(data.user);
        } catch (error) {
            errorBox.textContent = error.message;
            button.disabled = false;
        }
    });
}

// ----- Sign up, in two steps -----

// School grades (US). Keep in step with GRADES in backend/server.py.
const MIN_AGE = 4;
const MAX_AGE = 120;
// A list, not an object, so they stay in this order (JavaScript would
// put the number keys "1"-"12" before "K").
const GRADES = [["K", "Kindergarten"]];
for (let n = 1; n <= 12; n++) {
    GRADES.push([String(n), `Grade ${n}`]);
}
GRADES.push(["none", "Not in school"]);

function gradeName(grade) {
    const found = GRADES.find(([value]) => value === grade);
    return found ? found[1] : "";
}

// The usual grade for an age in the US: 5 is Kindergarten, 6 is Grade 1 ... 17 is Grade 12.
function suggestedGrade(age) {
    if (age <= 5) {
        return "K";
    }
    return age - 5 <= 12 ? String(age - 5) : "none";
}

function gradeChipsHtml() {
    return GRADES.map(([value, name]) => `
        <label class="grade-chip ${value === "K" || value === "none" ? "is-wide" : ""}">
            <input type="radio" name="grade" value="${value}">
            <span>${value === "K" || value === "none" ? name : value}</span>
        </label>
    `).join("");
}

function setUpSignupForm() {
    const form = document.getElementById("signup-form");
    const errorBox = form.querySelector(".form-error");
    const stepOne = form.querySelector('[data-step="1"]');
    const stepTwo = form.querySelector('[data-step="2"]');
    const dots = form.querySelectorAll(".signup-steps span");
    const backButton = document.getElementById("signup-back");
    const submitButton = document.getElementById("signup-submit");
    const ageInput = form.elements.age;
    const gradeField = document.getElementById("grade-field");
    let step = 1;
    let gradeChosenByHand = false;

    function showStep(number) {
        step = number;
        stepOne.hidden = number !== 1;
        stepTwo.hidden = number !== 2;
        backButton.hidden = number !== 2;
        submitButton.textContent = number === 1 ? "Next ›" : "Create my account";
        dots[1].classList.toggle("is-on", number === 2);
        const first = (number === 1 ? stepOne : stepTwo).querySelector("input");
        first.focus();
    }

    // Step 1 is checked here; the server checks everything again at the end.
    function stepOneProblem() {
        const { name, email, password } = form.elements;
        if (!name.value.trim()) {
            return [name, "Please enter your name."];
        }
        if (!email.validity.valid || !email.value.trim()) {
            return [email, "Please enter a valid email address."];
        }
        if (password.value.length < 8) {
            return [password, "Your password needs at least 8 characters."];
        }
        return null;
    }

    function validAge() {
        const age = Number(ageInput.value);
        return Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE ? age : null;
    }

    // Once there's an age, ask for the grade, with the usual one picked.
    ageInput.addEventListener("input", () => {
        const age = validAge();
        if (age === null) {
            return;
        }
        const wasHidden = gradeField.hidden;
        gradeField.hidden = false;
        if (!gradeChosenByHand) {
            const chip = form.querySelector(`input[name="grade"][value="${suggestedGrade(age)}"]`);
            chip.checked = true;
        }
        if (wasHidden) {
            gradeField.classList.add("is-appearing");
        }
    });

    gradeField.addEventListener("change", () => {
        gradeChosenByHand = true;
    });

    backButton.addEventListener("click", () => {
        errorBox.textContent = "";
        showStep(1);
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();   // stop the page reloading
        errorBox.textContent = "";

        if (step === 1) {
            const problem = stepOneProblem();
            if (problem) {
                errorBox.textContent = problem[1];
                problem[0].focus();
                return;
            }
            showStep(2);
            return;
        }

        if (validAge() === null) {
            errorBox.textContent = `Please enter your age (a number from ${MIN_AGE} to ${MAX_AGE}).`;
            ageInput.focus();
            return;
        }
        if (!form.elements.grade.value) {
            errorBox.textContent = "Please choose your grade.";
            return;
        }

        submitButton.disabled = true;
        backButton.disabled = true;
        try {
            const data = await api("POST", "/api/signup", Object.fromEntries(new FormData(form)));
            finishLogin(data.user);
        } catch (error) {
            submitButton.disabled = false;
            backButton.disabled = false;
            // Email already used: that's on step 1, so go back there.
            if (error.status === 409) {
                showStep(1);
                form.elements.email.focus();
            }
            errorBox.textContent = error.message;
        }
    });
}

function renderProfile(myPage) {
    if (!currentUser) {
        location.hash = "#/login";
        return;
    }

    draw(myPage, `
        <section class="section narrow">
            <div class="card center">
                <h1>Hi, ${escapeHtml(currentUser.name)}!</h1>
                <p>${escapeHtml(currentUser.email)}${currentUser.role === "admin" ? " · Admin" : ""}</p>
                ${currentUser.age ? `<p>Age ${currentUser.age} · ${escapeHtml(gradeName(currentUser.grade))}</p>` : ""}
                <div class="button-row">
                    <a class="button" href="#/progress">See my progress</a>
                    <button class="button button-quiet" id="logout-button" type="button">Log out</button>
                </div>
            </div>
        </section>
    `);

    document.getElementById("logout-button").addEventListener("click", async () => {
        try {
            await api("POST", "/api/logout");
        } finally {
            currentUser = null;
            updateHeader();
            location.hash = "#/";
        }
    });
}


// ---------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------

async function renderProgress(myPage) {
    if (!currentUser) {
        draw(myPage, `
            <section class="section narrow">
                <div class="card center">
                    <h1>My Progress</h1>
                    <p>Log in or sign up to save your answers and see how you're doing in each topic.</p>
                    <a class="button" href="#/login">Login / Sign Up</a>
                </div>
            </section>
        `);
        return;
    }

    const stats = await api("GET", "/api/progress");
    const overallAccuracy = stats.answered
        ? Math.round((stats.correct / stats.answered) * 100) + "%"
        : "–";

    const topicRows = stats.topics.map(t => {
        const width = t.accuracy === null ? 0 : t.accuracy;
        const label = t.accuracy === null
            ? "Not started"
            : `${t.accuracy}% · ${t.correct} of ${t.answered} correct`;

        return `
            <li class="topic-row">
                <div class="topic-row-head">
                    <span class="topic-row-name">${escapeHtml(t.name)}</span>
                    <span class="topic-row-label">${label}</span>
                </div>
                <div class="bar" role="img" aria-label="${escapeHtml(t.name)}: ${label}">
                    <div class="bar-fill" style="width: ${width}%"></div>
                </div>
                ${levelPathHtml(t, t.levels)}
            </li>
        `;
    }).join("");

    const drawn = draw(myPage, `
        <section class="section">
            <h1>My Progress</h1>

            <div class="stat-grid">
                <div class="stat"><span class="stat-value">${stats.xp}</span><span class="stat-label">XP</span></div>
                <div class="stat"><span class="stat-value">${stats.answered}</span><span class="stat-label">Questions answered</span></div>
                <div class="stat"><span class="stat-value">${overallAccuracy}</span><span class="stat-label">Correct overall</span></div>
                <div class="stat"><span class="stat-value">${stats.topicsStarted} / ${stats.topics.length}</span><span class="stat-label">Topics started</span></div>
            </div>

            <div class="card">
                <h2>By topic</h2>
                <ul class="topic-rows">${topicRows}</ul>
                ${adviceHtml(stats)}
            </div>

            <div class="reset-area">
                <button class="button button-quiet" id="reset-button" type="button">Reset my progress</button>
                <div class="reset-confirm" id="reset-confirm" hidden>
                    <span>Delete all your progress?</span>
                    <button class="button button-danger" id="reset-yes" type="button">Yes, delete</button>
                    <button class="button button-quiet" id="reset-no" type="button">Cancel</button>
                </div>
            </div>
        </section>
    `);
    if (!drawn) {
        return;
    }

    // The "are you sure?" step is built into the page.
    const resetButton = document.getElementById("reset-button");
    const resetConfirm = document.getElementById("reset-confirm");

    resetButton.addEventListener("click", () => {
        resetButton.hidden = true;
        resetConfirm.hidden = false;
    });
    document.getElementById("reset-no").addEventListener("click", () => {
        resetButton.hidden = false;
        resetConfirm.hidden = true;
    });
    document.getElementById("reset-yes").addEventListener("click", async () => {
        await api("DELETE", "/api/progress");
        route();
    });
}

// Tell the learner what to practise next.
function adviceHtml(stats) {
    if (stats.answered === 0) {
        return `<p class="advice">Do your first quiz and your results will appear here. <a href="#/learn">Start learning ›</a></p>`;
    }

    // Only judge a topic once it has at least 3 answers.
    const tried = stats.topics.filter(t => t.answered >= 3);
    if (tried.length > 0) {
        const weakest = tried.reduce((a, b) => (b.accuracy < a.accuracy ? b : a));
        if (weakest.accuracy < 80) {
            return `<p class="advice"><strong>Work on this next:</strong> ${escapeHtml(weakest.name)} (${weakest.accuracy}% correct).
                <a href="#/quiz/${encodeURIComponent(weakest.id)}/1">Practise ${escapeHtml(weakest.name)} ›</a></p>`;
        }
    }

    const notStarted = stats.topics.filter(t => t.answered === 0);
    if (notStarted.length > 0) {
        const next = notStarted[0];
        return `<p class="advice"><strong>Great work!</strong> Why not try ${escapeHtml(next.name)} next?
            <a href="#/quiz/${encodeURIComponent(next.id)}/1">Start ${escapeHtml(next.name)} ›</a></p>`;
    }

    return `<p class="advice"><strong>Great work!</strong> You're doing well in every topic. Try a harder level!</p>`;
}


// ---------------------------------------------------------------------
// Quiz
// ---------------------------------------------------------------------

// Everything about the quiz being played right now.
let quiz = null;

// What Hedgy the hedgehog says (one is picked at random each time).
const HAPPY_WORDS = ["Nice!", "Great job!", "You got it!", "Awesome!", "Correct!", "Brilliant!"];
const SAD_WORDS = ["Oops!", "Not quite…", "You'll get the next one!", "Keep going!", "So close!"];

function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
}

async function startQuiz(myPage, topicId, difficulty, isPlacement = false) {
    if (!requireLogin(myPage)) {
        return;
    }

    // Also get the level's progress now, so the results can say if this
    // quiz completed it. A placement quiz is started with a POST, so the
    // server can remember which questions it asked.
    const [data, progress] = await Promise.all([
        isPlacement
            ? api("POST", "/api/placement/start", { topic: topicId, difficulty: difficulty })
            : api("GET", `/api/exercises?topic=${encodeURIComponent(topicId)}&difficulty=${difficulty}`),
        loadProgress()
    ]);

    if (myPage !== pageNumber) {
        return;
    }

    if (data.exercises.length === 0) {
        draw(myPage, errorHtml(new Error("There are no exercises for this level yet.")));
        return;
    }

    quiz = {
        page: myPage,
        topic: findTopic(topicId),
        difficulty: difficulty,
        questions: data.exercises,
        index: 0,
        score: 0,
        xp: 0,
        saved: false,
        levelBefore: levelsFor(progress, topicId)[difficulty - 1],
        streak: 0,         // correct answers in a row
        bestStreak: 0,
        results: [],       // one {question, given, correct, correctAnswer} per answer
        placement: isPlacement ? { testId: data.testId, passMark: data.passMark } : null
    };

    renderQuestion();
    Mascot.show();
    Mascot.idle();
    Mascot.say(isPlacement ? `Get ${data.passMark} right to skip ahead! 🚀` : "Let's go! 💪");
}

function renderQuestion() {
    const exercise = quiz.questions[quiz.index];
    const number = quiz.index + 1;
    const total = quiz.questions.length;
    const theme = TOPIC_THEMES[quiz.topic.id] || DEFAULT_THEME;
    // After the first question, only the new question animates in, not the whole page.
    const arenaClass = quiz.index > 0 ? "quiz-arena is-next" : "quiz-arena";

    // One step per question: right, wrong, this one, or still to come.
    const steps = quiz.questions.map((question, i) => {
        let state = "";
        if (i < quiz.index) {
            state = quiz.results[i].correct ? "is-right" : "is-wrong";
        } else if (i === quiz.index) {
            state = "is-now";
        }
        return `<li class="${state}"></li>`;
    }).join("");

    // Faint maths symbols behind the question.
    const glyphs = theme.glyphs.map((glyph, i) => {
        const [left, top, size] = GLYPH_SPOTS[i % GLYPH_SPOTS.length];
        return `<span style="left: ${left}%; top: ${top * 0.9 + 8}%; font-size: ${size * 2.2}rem; --i: ${i}">${escapeHtml(glyph)}</span>`;
    }).join("");

    // Multiple choice -> big buttons with A B C D (keys 1-4 or A-D work too).
    // Otherwise -> a box to type into.
    const answerArea = exercise.options
        ? `<div class="options">
               ${exercise.options.map((option, i) => `
                   <button class="option" type="button" data-option="${escapeHtml(option)}" style="--o: ${i}">
                       <span class="option-key" aria-hidden="true">${"ABCDEF"[i]}</span>
                       <span class="option-text">${escapeHtml(option)}</span>
                   </button>
               `).join("")}
           </div>`
        : `<form class="answer-form" id="answer-form">
               <label class="visually-hidden" for="answer-input">Your answer</label>
               <div class="answer-box">
                   <input id="answer-input" class="answer-input" type="text" inputmode="decimal"
                          autocomplete="off" placeholder="Your answer" required>
                   <span class="answer-hint" aria-hidden="true">${icon("corner-down-left")} Enter</span>
               </div>
               <button class="arena-button" type="submit">Check ${icon("check")}</button>
           </form>`;

    draw(quiz.page, `
        <section class="${arenaClass}" style="${themeStyle(quiz.topic.id)}">
            <div class="arena-top">
                <a class="arena-close" href="#/learn" aria-label="Leave the quiz">${icon("x")}</a>
                <ol class="arena-steps" aria-label="Question ${number} of ${total}">${steps}</ol>
                <div class="arena-chips">
                    <span class="chip chip-streak ${quiz.streak >= 2 ? "is-hot" : ""}" id="streak-chip"
                          title="Correct answers in a row">
                        ${icon("flame")}<b id="streak-count">${quiz.streak}</b>
                    </span>
                    <span class="chip chip-xp" title="XP earned in this quiz">
                        ${icon("zap")}<b id="xp-count">${quiz.xp}</b>&nbsp;XP
                    </span>
                </div>
            </div>

            <div class="arena-card" id="arena-card">
                <div class="arena-glyphs" aria-hidden="true">${glyphs}</div>
                <div class="arena-meta">
                    <span class="arena-pill">
                        <span class="arena-pill-icon" aria-hidden="true">${escapeHtml(quiz.topic.icon)}</span>
                        ${escapeHtml(quiz.topic.name)} · ${DIFFICULTIES[quiz.difficulty]}
                    </span>
                    ${quiz.placement ? `<span class="arena-placement">${icon("zap")} Placement quiz: ${quiz.placement.passMark} of ${total} to pass</span>` : ""}
                    <span class="arena-count">Question <b>${number}</b> of ${total}</span>
                </div>

                <h1 class="question">${escapeHtml(exercise.question)}</h1>

                ${answerArea}

                <div class="arena-result" id="result-panel" hidden>
                    <span class="arena-result-icon" id="result-icon" aria-hidden="true"></span>
                    <p class="feedback" id="feedback" aria-live="polite"></p>
                    <button class="arena-button" id="next-button" type="button">
                        ${number < total ? "Next question" : "See my score"} ${icon("arrow-right")}
                    </button>
                </div>
            </div>
        </section>
    `);

    // A new question: Hedgy calms down and watches.
    if (quiz.index > 0) {
        Mascot.idle();
    }

    if (exercise.options) {
        app.querySelectorAll(".option").forEach(button => {
            button.addEventListener("click", () => answer(button.dataset.option, button));
        });
    } else {
        const form = document.getElementById("answer-form");
        const input = document.getElementById("answer-input");
        form.addEventListener("submit", event => {
            event.preventDefault();
            answer(input.value, form);
        });
        // Hedgy looks up and thinks while you type.
        input.addEventListener("input", () => Mascot.think());
        input.focus();
    }

    document.getElementById("next-button").addEventListener("click", nextQuestion);
}

// Keys 1-4 or A-D pick an answer on multiple-choice questions.
document.addEventListener("keydown", event => {
    if (!quiz || quiz.page !== pageNumber || event.ctrlKey || event.metaKey || event.altKey) {
        return;
    }
    if (event.target.closest && event.target.closest("input, textarea")) {
        return;
    }
    const options = [...app.querySelectorAll(".option")];
    if (options.length === 0 || options[0].disabled) {
        return;
    }
    let index = "1234".indexOf(event.key);
    if (index === -1) {
        index = "abcd".indexOf(event.key.toLowerCase());
    }
    if (index !== -1 && options[index]) {
        event.preventDefault();
        options[index].click();
    }
});

// Lock or unlock the answer buttons / box.
function setAnswerAreaDisabled(disabled) {
    app.querySelectorAll(".option, #answer-form input, #answer-form button").forEach(el => {
        el.disabled = disabled;
    });
}

// Counts a number up (or down) in an element, e.g. the XP chip.
function countUp(element, from, to, ms = 600) {
    if (!element || from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        if (element) {
            element.textContent = to.toLocaleString();
        }
        return;
    }
    const startTime = performance.now();
    function step(now) {
        const t = Math.min(1, (now - startTime) / ms);
        const eased = 1 - Math.pow(1 - t, 3);
        element.textContent = Math.round(from + (to - from) * eased).toLocaleString();
        if (t < 1) {
            requestAnimationFrame(step);
        }
    }
    requestAnimationFrame(step);
}

// Restart a CSS animation class on an element.
function replayClass(element, className) {
    if (!element) {
        return;
    }
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
}

// A little "+10 XP" that floats up from what you clicked, with confetti.
function celebrateAnswer(target, xp) {
    const card = document.getElementById("arena-card");
    if (!card || !target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }
    const cardBox = card.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const spot = document.createElement("div");
    spot.className = "arena-burst";
    spot.style.left = `${box.left - cardBox.left + box.width / 2}px`;
    spot.style.top = `${box.top - cardBox.top + box.height / 2}px`;

    const label = document.createElement("span");
    label.className = "arena-xp-float";
    label.textContent = `+${xp} XP`;
    spot.appendChild(label);

    const colours = ["#2878ef", "#f7c948", "#1f9d55", "#ff6b8b", "#7c4dff"];
    for (let i = 0; i < 16; i++) {
        const piece = document.createElement("span");
        piece.className = "hedgy-piece piece-confetti";
        const angle = (Math.random() * 360) * Math.PI / 180;
        const distance = 60 + Math.random() * 70;
        piece.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
        piece.style.setProperty("--y", `${Math.sin(angle) * distance - 30}px`);
        piece.style.setProperty("--spin", `${Math.round(Math.random() * 720 - 360)}deg`);
        piece.style.setProperty("--colour", colours[i % colours.length]);
        spot.appendChild(piece);
    }
    card.appendChild(spot);
    setTimeout(() => spot.remove(), 1600);
}

async function answer(given, target) {
    const exercise = quiz.questions[quiz.index];
    const feedback = document.getElementById("feedback");
    const panel = document.getElementById("result-panel");

    // Lock straight away so a double click can't answer twice.
    setAnswerAreaDisabled(true);

    let result;
    try {
        result = await api("POST", "/api/answer", { exerciseId: exercise.id, answer: given });
    } catch (error) {
        feedback.textContent = error.message;
        panel.className = "arena-result is-bad";
        panel.hidden = false;
        document.getElementById("next-button").hidden = true;
        setAnswerAreaDisabled(false);
        return;
    }

    // The user may have left the quiz while we were waiting.
    if (quiz.page !== pageNumber) {
        return;
    }

    const xpBefore = quiz.xp;
    if (result.correct) {
        quiz.score++;
    }
    quiz.xp += result.xp;
    quiz.saved = result.saved;
    quiz.results.push({
        question: exercise.question,
        given: String(given).trim(),
        correct: result.correct,
        correctAnswer: result.correctAnswer
    });

    // Colour the choices: the right one green, the wrong pick red.
    // (Compared loosely, like the server does, so "−4" on a button matches "-4".)
    const same = (x, y) => String(x).replace(/−/g, "-").replace(/\s+/g, "").toLowerCase()
                        === String(y).replace(/−/g, "-").replace(/\s+/g, "").toLowerCase();
    app.querySelectorAll(".option").forEach(button => {
        if (same(button.dataset.option, result.correctAnswer)
            || (result.correct && button.dataset.option === given)) {
            button.classList.add("is-correct");
        } else if (button.dataset.option === given) {
            button.classList.add("is-wrong");
        } else {
            button.classList.add("is-faded");
        }
    });

    const form = document.getElementById("answer-form");
    if (form) {
        form.classList.add(result.correct ? "is-correct" : "is-wrong");
    }

    // This question's step at the top turns green or red.
    const step = app.querySelector(".arena-steps .is-now");
    if (step) {
        step.className = result.correct ? "is-right" : "is-wrong";
    }

    const card = document.getElementById("arena-card");
    const resultIcon = document.getElementById("result-icon");
    if (result.correct) {
        feedback.innerHTML = `<strong>${escapeHtml(pick(HAPPY_WORDS))}</strong> <span>+${result.xp} XP</span>`;
        resultIcon.innerHTML = icon("circle-check");
        panel.className = "arena-result is-good";
        replayClass(card, "is-glad");
        celebrateAnswer(target, result.xp);
    } else {
        const shown = escapeHtml(result.correctAnswer.replace(/^-/, "−"));
        feedback.innerHTML = `<strong>Not quite.</strong> <span>The answer is <b>${shown}</b>.</span>`;
        resultIcon.innerHTML = icon("circle-x");
        panel.className = "arena-result is-bad";
        replayClass(card, "is-shaking");
    }
    panel.hidden = false;
    document.getElementById("next-button").hidden = false;   // hidden if an earlier try failed

    countUp(document.getElementById("xp-count"), xpBefore, quiz.xp);

    // Hedgy reacts. Three or more right in a row gets the big flip.
    const chip = document.getElementById("streak-chip");
    if (result.correct) {
        quiz.streak++;
        quiz.bestStreak = Math.max(quiz.bestStreak, quiz.streak);
        if (quiz.streak >= 3) {
            Mascot.react("streak", `${quiz.streak} in a row! 🔥`);
        } else {
            Mascot.react("happy", pick(HAPPY_WORDS));
        }
    } else {
        quiz.streak = 0;
        Mascot.react("sad", pick(SAD_WORDS));
    }
    document.getElementById("streak-count").textContent = quiz.streak;
    chip.classList.toggle("is-hot", quiz.streak >= 2);
    replayClass(chip, result.correct ? "is-bumped" : "is-dropped");

    document.getElementById("next-button").focus();
}

function nextQuestion() {
    quiz.index++;

    if (quiz.index < quiz.questions.length) {
        renderQuestion();
    } else {
        renderResults();
    }
}

function renderResults() {
    if (quiz.placement) {
        renderPlacementResults().catch(error => draw(quiz.page, errorHtml(error)));
        return;
    }
    const total = quiz.questions.length;
    const score = quiz.score;
    const accuracy = Math.round((score / total) * 100);
    const stars = score === total ? 3 : score >= total * 0.6 ? 2 : score > 0 ? 1 : 0;

    let message = "Keep practising — every try makes you stronger!";
    if (score === total) {
        message = "Perfect score! You're a maths master!";
    } else if (score >= total * 0.8) {
        message = "Brilliant work!";
    } else if (score >= total * 0.5) {
        message = "Good effort — you're getting there!";
    }

    // Where this level stands now. Every answer was saved, so it's the
    // count from before the quiz plus this quiz's score.
    const before = quiz.levelBefore;
    const correctNow = before.correct + score;
    const levelName = DIFFICULTIES[quiz.difficulty];
    const nextName = DIFFICULTIES[quiz.difficulty + 1];
    const justCompleted = !before.complete && correctNow >= before.goal;
    const nextUnlocked = quiz.difficulty < 3 && correctNow >= before.goal;

    let levelHtml;
    if (justCompleted) {
        const unlockText = nextName
            ? `<strong>${nextName}</strong> is now unlocked, and every correct answer there is worth ${XP_PER_CORRECT[quiz.difficulty + 1]} XP.`
            : `You've mastered every level of ${escapeHtml(quiz.topic.name)}!`;
        levelHtml = `
            <div class="level-up">
                <span class="level-up-badge" aria-hidden="true">${icon(nextName ? "sparkles" : "trophy")}</span>
                <div>
                    <strong>${levelName} complete!</strong>
                    <p>${unlockText}</p>
                </div>
            </div>
        `;
    } else if (!before.complete) {
        const percent = Math.round((correctNow / before.goal) * 100);
        const percentBefore = Math.round((before.correct / before.goal) * 100);
        const left = before.goal - correctNow;
        const unlocks = nextName ? `to unlock ${nextName}` : `to master ${escapeHtml(quiz.topic.name)}`;
        levelHtml = `
            <div class="level-progress">
                <p><strong>${levelName}: ${correctNow} / ${before.goal}</strong> · ${left} more correct ${left === 1 ? "answer" : "answers"} ${unlocks}</p>
                <div class="bar"><div class="bar-fill" style="width: ${percentBefore}%" data-width="${percent}%"></div></div>
            </div>
        `;
    } else {
        levelHtml = "";
    }

    const harderButton = nextUnlocked
        ? `<a class="arena-button" href="#/quiz/${encodeURIComponent(quiz.topic.id)}/${quiz.difficulty + 1}">Try ${nextName} ${icon("arrow-right")}</a>`
        : "";

    const starsHtml = [1, 2, 3].map(n => `
        <span class="results-star ${n <= stars ? "is-won" : ""}" style="--s: ${n}">${icon("star")}</span>
    `).join("");

    const recap = quiz.results.map((r, i) => {
        const right = escapeHtml(r.correctAnswer.replace(/^-/, "−"));
        const answerText = r.correct
            ? right
            : `<s>${escapeHtml(r.given || "—")}</s> ${right}`;
        return `
            <li class="${r.correct ? "is-right" : "is-wrong"}" style="--r: ${i}">
                <span class="recap-mark" aria-label="${r.correct ? "Right" : "Wrong"}">${icon(r.correct ? "check" : "x")}</span>
                <span class="recap-question">${escapeHtml(r.question)}</span>
                <span class="recap-answer">${answerText}</span>
            </li>
        `;
    }).join("");

    draw(quiz.page, `
        <section class="quiz-arena is-results" style="${themeStyle(quiz.topic.id)}">
            <div class="arena-card results">
                <div class="results-stars" role="img" aria-label="${stars} of 3 stars">${starsHtml}</div>
                <div class="results-ring" style="--p: ${accuracy}">
                    <span><b>${score}</b>/${total}</span>
                </div>
                <h1>${message}</h1>
                <p class="results-sub">${escapeHtml(quiz.topic.name)} · ${levelName}</p>

                <ul class="results-tiles">
                    <li class="tile-xp">${icon("zap")}<strong id="results-xp">0</strong><span>XP earned</span></li>
                    <li class="tile-streak">${icon("flame")}<strong>${quiz.bestStreak}</strong><span>Best streak</span></li>
                    <li class="tile-accuracy">${icon("target")}<strong>${accuracy}%</strong><span>Accuracy</span></li>
                </ul>

                ${levelHtml}

                <ol class="results-recap" aria-label="Your answers">${recap}</ol>

                <div class="button-row">
                    <button class="arena-button" id="again-button" type="button">${icon("rotate-ccw")} Try again</button>
                    ${harderButton}
                    <a class="button button-quiet" href="#/learn">Choose a topic</a>
                    <a class="button button-quiet" href="#/progress">My progress</a>
                </div>
            </div>
        </section>
    `);

    Mascot.celebrate(score, total);

    // The XP counts up once the stars have landed.
    setTimeout(() => countUp(document.getElementById("results-xp"), 0, quiz.xp, 900), 700);

    // Slide the level bar from where it was to where it is now.
    const levelBar = app.querySelector(".level-progress .bar-fill");
    if (levelBar) {
        setTimeout(() => { levelBar.style.width = levelBar.dataset.width; }, 900);
    }

    const topicId = quiz.topic.id;
    const difficulty = quiz.difficulty;
    document.getElementById("again-button").addEventListener("click", () => {
        pageNumber++;
        startQuiz(pageNumber, topicId, difficulty).catch(error => draw(pageNumber, errorHtml(error)));
    });
}


// After a placement quiz: the server marks it and says if you passed.
async function renderPlacementResults() {
    const myQuiz = quiz;
    const result = await api("POST", "/api/placement/finish", { testId: myQuiz.placement.testId });
    if (myQuiz !== quiz || myQuiz.page !== pageNumber) {
        return;   // they left while it was being marked
    }

    const topic = myQuiz.topic;
    const levelName = DIFFICULTIES[result.difficulty];
    const below = Object.entries(DIFFICULTIES)
        .filter(([d]) => Number(d) < result.difficulty)
        .map(([, name]) => name)
        .join(" and ");
    const base = `#/quiz/${encodeURIComponent(topic.id)}/`;
    const accuracy = Math.round((result.score / result.total) * 100);

    const passedHtml = `
        <div class="placement-badge is-passed" aria-hidden="true">${icon("zap")}</div>
        <h1>You skipped ahead to ${levelName}!</h1>
        <p class="results-sub">${escapeHtml(topic.name)} · ${below} now count as complete</p>
        <div class="level-up">
            <span class="level-up-badge" aria-hidden="true">${icon("lock-open")}</span>
            <div>
                <strong>${levelName} unlocked</strong>
                <p>You got ${result.score} of ${result.total} right (you needed ${result.passMark}). Every correct answer on ${levelName} is worth ${XP_PER_CORRECT[result.difficulty]} XP.</p>
            </div>
        </div>
        <div class="button-row">
            <a class="arena-button" href="${base}${result.difficulty}">${icon("play")} Start ${levelName}</a>
            <a class="button button-quiet" href="#/learn">Choose a topic</a>
        </div>
    `;

    const failedHtml = `
        <div class="placement-badge" aria-hidden="true">${icon("target")}</div>
        <h1>Not quite this time</h1>
        <p class="results-sub">${escapeHtml(topic.name)} · placement quiz for ${levelName}</p>
        <div class="level-progress">
            <p><strong>${result.score} / ${result.total} right</strong> · you needed ${result.passMark} to skip ahead.
               The questions you got right still count towards ${levelName}.</p>
            <div class="bar"><div class="bar-fill" style="width: 0%" data-width="${accuracy}%"></div></div>
        </div>
        <div class="button-row">
            <button class="arena-button" id="placement-again" type="button">${icon("rotate-ccw")} Try the placement again</button>
            <a class="button button-quiet" href="${base}1">Start on Easy</a>
            <a class="button button-quiet" href="#/learn">Choose a topic</a>
        </div>
    `;

    const recap = myQuiz.results.map((r, i) => {
        const right = escapeHtml(r.correctAnswer.replace(/^-/, "−"));
        return `
            <li class="${r.correct ? "is-right" : "is-wrong"}" style="--r: ${i}">
                <span class="recap-mark" aria-label="${r.correct ? "Right" : "Wrong"}">${icon(r.correct ? "check" : "x")}</span>
                <span class="recap-question">${escapeHtml(r.question)}</span>
                <span class="recap-answer">${r.correct ? right : `<s>${escapeHtml(r.given || "—")}</s> ${right}`}</span>
            </li>
        `;
    }).join("");

    draw(myQuiz.page, `
        <section class="quiz-arena is-results" style="${themeStyle(topic.id)}">
            <div class="arena-card results">
                <div class="results-ring" style="--p: ${accuracy}">
                    <span><b>${result.score}</b>/${result.total}</span>
                </div>
                ${result.passed ? passedHtml : failedHtml}
                <ol class="results-recap" aria-label="Your answers">${recap}</ol>
            </div>
        </section>
    `);

    if (result.passed) {
        Mascot.celebrate(result.total, result.total);
    } else {
        Mascot.celebrate(result.score, result.total);
    }

    const bar = app.querySelector(".level-progress .bar-fill");
    if (bar) {
        setTimeout(() => { bar.style.width = bar.dataset.width; }, 500);
    }
    const again = document.getElementById("placement-again");
    if (again) {
        again.addEventListener("click", () => {
            pageNumber++;
            startQuiz(pageNumber, topic.id, result.difficulty, true).catch(error => draw(pageNumber, errorHtml(error)));
        });
    }
}


// ---------------------------------------------------------------------
// Router: read the address and draw the right page
// ---------------------------------------------------------------------

async function route() {
    pageNumber++;
    const myPage = pageNumber;

    // "#/quiz/algebra/2" -> ["quiz", "algebra", "2"]
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
    const page = parts[0] || "home";
    if (page !== "login" && page !== "signup") {
        sessionStorage.removeItem("afterLogin");
    }
    if (page !== "quiz" && page !== "placement") {
        Mascot.hide();   // Hedgy only joins you for quizzes
    }

    // Highlight the current page in the menu.
    const navPage = page === "quiz" || page === "placement" ? "learn" : page === "signup" ? "login" : page;
    document.querySelectorAll("[data-nav]").forEach(link => {
        const isCurrent = link.dataset.nav === navPage;
        link.classList.toggle("active", isCurrent);
        if (isCurrent) {
            link.setAttribute("aria-current", "page");
        } else {
            link.removeAttribute("aria-current");
        }
    });
    window.scrollTo(0, 0);

    try {
        if (page === "quiz" || page === "placement") {
            const topic = findTopic(parts[1]);
            const difficulty = Number(parts[2]);
            if (topic && DIFFICULTIES[difficulty]) {
                await startQuiz(myPage, topic.id, difficulty, page === "placement");
            } else {
                await renderLearn(myPage);
            }
        } else if (page === "learn") {
            await renderLearn(myPage);
        } else if (page === "progress") {
            await renderProgress(myPage);
        } else if (page === "profile") {
            renderProfile(myPage);
        } else if (page === "login") {
            renderLogin(myPage);
        } else if (page === "signup") {
            renderLogin(myPage, "signup");
        } else {
            await renderHome(myPage);
        }
    } catch (error) {
        // e.g. the login ran out: forget the user and show the message.
        if (error.status === 401) {
            currentUser = null;
            updateHeader();
        }
        draw(myPage, errorHtml(error));
    }
}


// ---------------------------------------------------------------------
// Start the app
// ---------------------------------------------------------------------

async function start() {
    if (location.protocol === "file:") {
        app.innerHTML = `
            <section class="section narrow">
                <div class="card center">
                    <h1>Start the server first</h1>
                    <p>In Terminal, go to the MathsMastery folder and run:</p>
                    <p><code>python3 backend/server.py</code></p>
                    <p>Then open <strong>http://localhost:8000</strong></p>
                </div>
            </section>
        `;
        return;
    }

    try {
        const [me, topicData] = await Promise.all([
            api("GET", "/api/me"),
            api("GET", "/api/topics")
        ]);
        currentUser = me.user;
        topics = topicData.topics;
    } catch (error) {
        if (!error.offline) {
            app.innerHTML = errorHtml(error);
            return;
        }
        // No server: still show the site, using the built-in topic list.
        serverOffline = true;
        topics = BUILT_IN_TOPICS;
    }

    updateHeader();
    window.addEventListener("hashchange", route);
    route();
}

start();
