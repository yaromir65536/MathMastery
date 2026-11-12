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

function errorHtml(error) {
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

function topicCardsHtml(progress) {
    return topics.map(topic => {
        let statText = "Log in to track your progress";
        if (progress) {
            const stats = progress.topics.find(t => t.id === topic.id);
            statText = stats && stats.accuracy !== null
                ? `${stats.accuracy}% correct`
                : "Not started yet";
        }

        const levelButtons = Object.entries(DIFFICULTIES).map(([level, label]) => `
            <a class="level-button level-${level}" href="#/quiz/${encodeURIComponent(topic.id)}/${level}">${label}</a>
        `).join("");

        return `
            <article class="topic-card">
                <div class="topic-icon" aria-hidden="true">${escapeHtml(topic.icon)}</div>
                <h3>${escapeHtml(topic.name)}</h3>
                <p>${escapeHtml(topic.description)}</p>
                <p class="topic-stat">${statText}</p>
                <div class="level-buttons" aria-label="Choose a difficulty for ${escapeHtml(topic.name)}">
                    ${levelButtons}
                </div>
            </article>
        `;
    }).join("");
}

async function renderHome(myPage) {
    const progress = await loadProgress();

    draw(myPage, `
        <section class="hero">
            <div class="hero-text">
                <h1>Learn maths.<br><span>Master maths.</span></h1>
                <p class="tagline">Small steps. Big progress.</p>
                <a class="button button-big" href="#/learn">Start Learning <span aria-hidden="true">›</span></a>
            </div>
            <div class="hero-picture">
                <img src="assets/hedgehog.png" alt="A happy hedgehog holding a red apple">
            </div>
        </section>

        <section class="section">
            <h2>Pick a topic</h2>
            <div class="topic-grid">${topicCardsHtml(progress)}</div>
        </section>
    `);
}

async function renderLearn(myPage) {
    const progress = await loadProgress();

    draw(myPage, `
        <section class="section">
            <h1>Choose a topic</h1>
            <p class="lead">Pick a topic and a level. Each quiz has 5 questions.</p>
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

    draw(myPage, `
        <section class="section">
            <h1>Login / Sign Up</h1>
            <p class="lead">Log in to save your progress and see it on any device.</p>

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
            location.hash = "#/learn";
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

async function startQuiz(myPage, topicId, difficulty) {
    const data = await api("GET", `/api/exercises?topic=${encodeURIComponent(topicId)}&difficulty=${difficulty}`);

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
        saved: false
    };

    renderQuestion();
}

function renderQuestion() {
    const exercise = quiz.questions[quiz.index];
    const number = quiz.index + 1;
    const total = quiz.questions.length;
    const percent = Math.round((quiz.index / total) * 100);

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
        <section class="section narrow">
            <div class="card quiz">
                <div class="quiz-top">
                    <a class="back-link" href="#/learn">‹ Topics</a>
                    <span>${escapeHtml(quiz.topic.name)} · ${DIFFICULTIES[quiz.difficulty]}</span>
                </div>

                <div class="bar" aria-hidden="true"><div class="bar-fill" style="width: ${percent}%"></div></div>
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

    const canGoHarder = score >= total * 0.8 && quiz.difficulty < 3;
    const harderButton = canGoHarder
        ? `<a class="button" href="#/quiz/${encodeURIComponent(quiz.topic.id)}/${quiz.difficulty + 1}">Try ${DIFFICULTIES[quiz.difficulty + 1]} ›</a>`
        : "";

    const savedNote = quiz.saved
        ? ""
        : `<p class="advice">This score wasn't saved. <a href="#/login">Log in or sign up</a> to keep track of your progress.</p>`;

    draw(quiz.page, `
        <section class="section narrow">
            <div class="card center results">
                <img class="results-picture" src="assets/hedgehog.png" alt="">
                <h1>${message}</h1>
                <p class="score">${score} / ${total}</p>
                <p>You earned <strong>${quiz.xp} XP</strong> in ${escapeHtml(quiz.topic.name)} (${DIFFICULTIES[quiz.difficulty]}).</p>
                ${savedNote}
                <div class="button-row">
                    <button class="button button-quiet" id="again-button" type="button">Try again</button>
                    ${harderButton}
                    <a class="button button-quiet" href="#/learn">Choose a topic</a>
                    <a class="button button-quiet" href="#/progress">My progress</a>
                </div>
            </div>
        </section>
    `);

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
        app.innerHTML = errorHtml(error);
        return;
    }

    updateHeader();
    window.addEventListener("hashchange", route);
    route();
}

start();
