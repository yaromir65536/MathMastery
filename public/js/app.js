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
// the topics. Keep in step with "topics" in backend/seed.json.
const BUILT_IN_TOPICS = [
    { id: "arithmetic", name: "Arithmetic", icon: "+",
      description: "Adding, subtracting, multiplying, dividing, fractions and percentages." },
    { id: "algebra", name: "Algebra", icon: "x",
      description: "Letters that stand for numbers: substitute, simplify and expand." },
    { id: "equations", name: "Equations", icon: "=",
      description: "Find the missing number that makes both sides equal." },
    { id: "trigonometry", name: "Trigonometry", icon: "△",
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

function topicCardsHtml(progress) {
    return topics.map(topic => {
        const levels = levelsFor(progress, topic.id);

        let statText = "Log in to unlock levels and earn XP";
        if (levels) {
            const working = currentLevel(levels);
            if (!working) {
                statText = "★ Topic mastered!";
            } else if (working.answered === 0 && working.difficulty === 1) {
                statText = "Start with Easy";
            } else {
                statText = `Working on ${DIFFICULTIES[working.difficulty]}`;
            }
        }

        return `
            <article class="topic-card">
                <div class="topic-icon" aria-hidden="true">${escapeHtml(topic.icon)}</div>
                <h3>${escapeHtml(topic.name)}</h3>
                <p>${escapeHtml(topic.description)}</p>
                <p class="topic-stat">${statText}</p>
                ${levelPathHtml(topic, levels)}
            </article>
        `;
    }).join("");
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
        : `<a class="button button-big button-quiet" href="#/login">Create a free account</a>`;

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
                <!-- js/mascot.js makes Hedgy wave and talk (click him for more) -->
                <div class="hero-hedgy" id="hero-hedgy">
                    <img src="assets/hedgehog.png" alt="Hedgy, a happy hedgehog holding a red apple">
                </div>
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
                    <h3>Answer 5 questions</h3>
                    <p>Each quiz is short, so it fits into any day.</p>
                </li>
                <li>
                    <h3>Watch yourself improve</h3>
                    <p>Your results show where you're strong and what to try next.</p>
                </li>
            </ol>
        </section>

        <section class="section">
            <h2>Pick a topic</h2>
            <div class="topic-grid">${topicCardsHtml(progress)}</div>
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

    draw(myPage, `
        <section class="section">
            <h1>Choose a topic</h1>
            <p class="lead">
                Every topic starts on Easy. Get ${progress.levelGoal} answers right on a level to unlock the next one.
                Harder levels earn more XP: Easy ${XP_PER_CORRECT[1]}, Medium ${XP_PER_CORRECT[2]}, Hard ${XP_PER_CORRECT[3]} for each correct answer.
            </p>
            <div class="topic-grid">${topicCardsHtml(progress)}</div>
        </section>
    `);
}


// ---------------------------------------------------------------------
// Login and Sign Up
// ---------------------------------------------------------------------

function renderLogin(myPage) {
    if (currentUser) {
        location.hash = "#/profile";
        return;
    }

    const lead = sessionStorage.getItem("afterLogin")
        ? "Log in or sign up to start learning. Your XP and unlocked levels are saved to your account."
        : "Log in to save your progress and see it on any device.";

    draw(myPage, `
        <section class="section">
            <h1>Login / Sign Up</h1>
            <p class="lead">${lead}</p>

            <div class="auth-grid">
                <form class="card auth-form" id="login-form" novalidate>
                    <h2>Log in</h2>
                    <label>Email
                        <input name="email" type="email" autocomplete="email" required>
                    </label>
                    <label>Password
                        <input name="password" type="password" autocomplete="current-password" required>
                    </label>
                    <p class="form-error" role="alert"></p>
                    <button class="button" type="submit">Log in</button>
                </form>

                <form class="card auth-form" id="signup-form" novalidate>
                    <h2>New here? Sign up</h2>
                    <label>Your name
                        <input name="name" type="text" autocomplete="nickname" maxlength="40" required>
                    </label>
                    <label>Email
                        <input name="email" type="email" autocomplete="email" required>
                    </label>
                    <label>Password <span class="hint">(at least 8 characters)</span>
                        <input name="password" type="password" autocomplete="new-password" minlength="8" required>
                    </label>
                    <p class="form-error" role="alert"></p>
                    <button class="button" type="submit">Create my account</button>
                </form>
            </div>
        </section>
    `);

    setUpAuthForm("login-form", "/api/login");
    setUpAuthForm("signup-form", "/api/signup");
}

function setUpAuthForm(formId, path) {
    const form = document.getElementById(formId);
    const errorBox = form.querySelector(".form-error");
    const button = form.querySelector("button");

    form.addEventListener("submit", async event => {
        event.preventDefault();   // stop the page reloading
        errorBox.textContent = "";
        button.disabled = true;

        // Collect the form fields into an object: { email: "...", password: "..." }
        const fields = Object.fromEntries(new FormData(form));

        try {
            const data = await api("POST", path, fields);
            currentUser = data.user;
            updateHeader();
            // Go back to where they were heading before we asked them to log in.
            const next = sessionStorage.getItem("afterLogin") || "#/learn";
            sessionStorage.removeItem("afterLogin");
            location.hash = next;
        } catch (error) {
            errorBox.textContent = error.message;
            button.disabled = false;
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

async function startQuiz(myPage, topicId, difficulty) {
    if (!requireLogin(myPage)) {
        return;
    }

    // Also get the level's progress now, so the results can say if this
    // quiz completed it.
    const [data, progress] = await Promise.all([
        api("GET", `/api/exercises?topic=${encodeURIComponent(topicId)}&difficulty=${difficulty}`),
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
        streak: 0          // correct answers in a row
    };

    renderQuestion();
    Mascot.show();
    Mascot.idle();
    Mascot.say("Let's go! 💪");
}

function renderQuestion() {
    const exercise = quiz.questions[quiz.index];
    const number = quiz.index + 1;
    const total = quiz.questions.length;
    const percent = Math.round((quiz.index / total) * 100);
    // The bar starts where the last question left it, then slides on.
    const previousPercent = Math.round((Math.max(quiz.index - 1, 0) / total) * 100);
    // After the first question, only the new question fades in, not the whole card.
    const sectionClass = quiz.index > 0 ? "section narrow is-next" : "section narrow";

    // Multiple choice -> buttons. Otherwise -> a box to type into.
    const answerArea = exercise.options
        ? `<div class="options">
               ${exercise.options.map(option => `
                   <button class="option" type="button" data-option="${escapeHtml(option)}">${escapeHtml(option)}</button>
               `).join("")}
           </div>`
        : `<form class="answer-form" id="answer-form">
               <label class="visually-hidden" for="answer-input">Your answer</label>
               <input id="answer-input" class="answer-input" type="text" inputmode="decimal"
                      autocomplete="off" placeholder="Type your answer" required>
               <button class="button" type="submit">Check</button>
           </form>`;

    draw(quiz.page, `
        <section class="${sectionClass}">
            <div class="card quiz">
                <div class="quiz-top">
                    <a class="back-link" href="#/learn">‹ Topics</a>
                    <span>${escapeHtml(quiz.topic.name)} · ${DIFFICULTIES[quiz.difficulty]} · ${XP_PER_CORRECT[quiz.difficulty]} XP each</span>
                </div>

                <div class="bar" aria-hidden="true"><div class="bar-fill" style="width: ${previousPercent}%"></div></div>
                <p class="question-count">Question ${number} of ${total}</p>

                <h1 class="question">${escapeHtml(exercise.question)}</h1>

                ${answerArea}

                <p class="feedback" id="feedback" aria-live="polite"></p>
                <button class="button" id="next-button" type="button" hidden>
                    ${number < total ? "Next question ›" : "See my score ›"}
                </button>
            </div>
        </section>
    `);

    // A new question: Hedgy calms down and watches.
    if (quiz.index > 0) {
        Mascot.idle();
    }

    // Wait one frame so the browser draws the old width first; then the
    // CSS transition slides the bar to the new width.
    const barFill = app.querySelector(".bar-fill");
    if (barFill) {
        requestAnimationFrame(() => requestAnimationFrame(() => {
            barFill.style.width = percent + "%";
        }));
    }

    if (exercise.options) {
        app.querySelectorAll(".option").forEach(button => {
            button.addEventListener("click", () => answer(button.dataset.option));
        });
    } else {
        const form = document.getElementById("answer-form");
        const input = document.getElementById("answer-input");
        form.addEventListener("submit", event => {
            event.preventDefault();
            answer(input.value);
        });
        // Hedgy looks up and thinks while you type.
        input.addEventListener("input", () => Mascot.think());
        input.focus();
    }

    document.getElementById("next-button").addEventListener("click", nextQuestion);
}

// Lock or unlock the answer buttons / box.
function setAnswerAreaDisabled(disabled) {
    app.querySelectorAll(".option, #answer-form input, #answer-form button").forEach(el => {
        el.disabled = disabled;
    });
}

async function answer(given) {
    const exercise = quiz.questions[quiz.index];
    const feedback = document.getElementById("feedback");

    // Lock straight away so a double click can't answer twice.
    setAnswerAreaDisabled(true);

    let result;
    try {
        result = await api("POST", "/api/answer", { exerciseId: exercise.id, answer: given });
    } catch (error) {
        feedback.textContent = error.message;
        feedback.className = "feedback bad";
        setAnswerAreaDisabled(false);
        return;
    }

    // The user may have left the quiz while we were waiting.
    if (quiz.page !== pageNumber) {
        return;
    }

    if (result.correct) {
        quiz.score++;
    }
    quiz.xp += result.xp;
    quiz.saved = result.saved;

    // Colour the choices: the right one green, the wrong pick red.
    app.querySelectorAll(".option").forEach(button => {
        if (button.dataset.option === result.correctAnswer
            || (result.correct && button.dataset.option === given)) {
            button.classList.add("is-correct");
        } else if (button.dataset.option === given) {
            button.classList.add("is-wrong");
        }
    });

    const form = document.getElementById("answer-form");
    if (form) {
        form.classList.add(result.correct ? "is-correct" : "is-wrong");
    }

    if (result.correct) {
        feedback.textContent = `Correct! Great job! +${result.xp} XP`;
        feedback.className = "feedback good";
    } else {
        feedback.textContent = "Not quite. The answer is " + result.correctAnswer.replace(/^-/, "−") + ".";
        feedback.className = "feedback bad";
    }

    // Hedgy reacts. Three or more right in a row gets the big flip.
    if (result.correct) {
        quiz.streak++;
        if (quiz.streak >= 3) {
            Mascot.react("streak", `${quiz.streak} in a row! 🔥`);
        } else {
            Mascot.react("happy", pick(HAPPY_WORDS));
        }
    } else {
        quiz.streak = 0;
        Mascot.react("sad", pick(SAD_WORDS));
    }

    const nextButton = document.getElementById("next-button");
    nextButton.hidden = false;
    nextButton.focus();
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
    const total = quiz.questions.length;
    const score = quiz.score;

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
                <span class="level-up-badge" aria-hidden="true">${nextName ? "🔓" : "★"}</span>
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
        ? `<a class="button" href="#/quiz/${encodeURIComponent(quiz.topic.id)}/${quiz.difficulty + 1}">Try ${nextName} ›</a>`
        : "";

    draw(quiz.page, `
        <section class="section narrow">
            <div class="card center results">
                <img class="results-picture" src="assets/hedgehog.png" alt="">
                <h1>${message}</h1>
                <p class="score">${score} / ${total}</p>
                <p>You earned <strong>${quiz.xp} XP</strong> in ${escapeHtml(quiz.topic.name)} (${levelName}).</p>
                ${levelHtml}
                <div class="button-row">
                    <button class="button button-quiet" id="again-button" type="button">Try again</button>
                    ${harderButton}
                    <a class="button button-quiet" href="#/learn">Choose a topic</a>
                    <a class="button button-quiet" href="#/progress">My progress</a>
                </div>
            </div>
        </section>
    `);

    Mascot.celebrate(score, total);

    // Slide the level bar from where it was to where it is now.
    const levelBar = app.querySelector(".level-progress .bar-fill");
    if (levelBar) {
        setTimeout(() => { levelBar.style.width = levelBar.dataset.width; }, 400);
    }

    const topicId = quiz.topic.id;
    const difficulty = quiz.difficulty;
    document.getElementById("again-button").addEventListener("click", () => {
        pageNumber++;
        startQuiz(pageNumber, topicId, difficulty).catch(error => draw(pageNumber, errorHtml(error)));
    });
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
    if (page !== "login") {
        sessionStorage.removeItem("afterLogin");
    }
    if (page !== "quiz") {
        Mascot.hide();   // Hedgy only joins you for quizzes
    }

    // Highlight the current page in the menu.
    const navPage = page === "quiz" ? "learn" : page;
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
        if (page === "quiz") {
            const topic = findTopic(parts[1]);
            const difficulty = Number(parts[2]);
            if (topic && DIFFICULTIES[difficulty]) {
                await startQuiz(myPage, topic.id, difficulty);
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
