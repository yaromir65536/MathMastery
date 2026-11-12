// =====================================================================
// MathsMastery — the app
//
// The site is a "single page app": index.html never reloads. Instead the
// part after the # in the address (e.g. #/learn or #/quiz/algebra/2)
// decides which page to draw inside <main id="app">.
// =====================================================================

const app = document.getElementById("app");


// ---------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------

// Make text safe to put inside HTML. This matters once questions come
// from the database (step 2): a question must never be able to run code.
function escapeHtml(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function findTopic(topicId) {
    return TOPICS.find(topic => topic.id === topicId);
}

// Return a shuffled copy of a list (Fisher–Yates shuffle).
function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

// Tidy an answer so small differences don't count as wrong:
// "  X² + 5x " and "x²+5x" match, "−4" (maths minus) and "-4" match,
// "45°" and "45" match.
function normaliseAnswer(text) {
    return String(text)
        .toLowerCase()
        .replace(/−/g, "-")
        .replace(/°/g, "")
        .replace(/\s+/g, "");
}

function isCorrect(given, expected) {
    const a = normaliseAnswer(given);
    const b = normaliseAnswer(expected);

    if (a === "") {
        return false;
    }

    // If both are numbers, compare them as numbers so "0.50" = "0.5".
    const numberA = Number(a);
    const numberB = Number(b);
    if (!Number.isNaN(numberA) && !Number.isNaN(numberB)) {
        return Math.abs(numberA - numberB) < 1e-9;
    }

    return a === b;
}


// ---------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------

function topicCardsHtml() {
    const stats = getStats();

    return TOPICS.map(topic => {
        const topicStats = stats.topics.find(s => s.topic.id === topic.id);
        const accuracyText = topicStats.accuracy === null
            ? "Not started yet"
            : `${topicStats.accuracy}% correct`;

        const levelButtons = Object.entries(DIFFICULTIES).map(([level, label]) => `
            <a class="level-button level-${level}" href="#/quiz/${topic.id}/${level}">${label}</a>
        `).join("");

        return `
            <article class="topic-card">
                <div class="topic-icon" aria-hidden="true">${escapeHtml(topic.icon)}</div>
                <h3>${escapeHtml(topic.name)}</h3>
                <p>${escapeHtml(topic.description)}</p>
                <p class="topic-stat">${accuracyText}</p>
                <div class="level-buttons" aria-label="Choose a difficulty for ${escapeHtml(topic.name)}">
                    ${levelButtons}
                </div>
            </article>
        `;
    }).join("");
}

function renderHome() {
    app.innerHTML = `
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
            <div class="topic-grid">${topicCardsHtml()}</div>
        </section>
    `;
}

function renderLearn() {
    app.innerHTML = `
        <section class="section">
            <h1>Choose a topic</h1>
            <p class="lead">Pick a topic and a level. Each quiz has ${QUIZ_LENGTH} questions.</p>
            <div class="topic-grid">${topicCardsHtml()}</div>
        </section>
    `;
}

function renderProgress() {
    const stats = getStats();
    const overallAccuracy = stats.answered
        ? Math.round((stats.correct / stats.answered) * 100) + "%"
        : "–";

    const topicRows = stats.topics.map(s => {
        const width = s.accuracy === null ? 0 : s.accuracy;
        const label = s.accuracy === null
            ? "Not started"
            : `${s.accuracy}% · ${s.correct} of ${s.answered} correct`;

        return `
            <li class="topic-row">
                <div class="topic-row-head">
                    <span class="topic-row-name">${escapeHtml(s.topic.name)}</span>
                    <span class="topic-row-label">${label}</span>
                </div>
                <div class="bar" role="img" aria-label="${escapeHtml(s.topic.name)}: ${label}">
                    <div class="bar-fill" style="width: ${width}%"></div>
                </div>
            </li>
        `;
    }).join("");

    app.innerHTML = `
        <section class="section">
            <h1>My Progress</h1>

            <div class="stat-grid">
                <div class="stat"><span class="stat-value">${stats.xp}</span><span class="stat-label">XP</span></div>
                <div class="stat"><span class="stat-value">${stats.quizzesCompleted}</span><span class="stat-label">Quizzes completed</span></div>
                <div class="stat"><span class="stat-value">${stats.answered}</span><span class="stat-label">Questions answered</span></div>
                <div class="stat"><span class="stat-value">${overallAccuracy}</span><span class="stat-label">Correct overall</span></div>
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
    `;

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
    document.getElementById("reset-yes").addEventListener("click", () => {
        clearProgress();
        renderProgress();
    });
}

// Tell the learner what to practise next.
function adviceHtml(stats) {
    // Only judge a topic once it has at least 3 answers.
    const tried = stats.topics.filter(s => s.answered >= 3);
    const notStarted = stats.topics.filter(s => s.answered === 0);

    if (stats.answered === 0) {
        return `<p class="advice">Do your first quiz and your results will appear here. <a href="#/learn">Start learning ›</a></p>`;
    }

    if (tried.length > 0) {
        const weakest = tried.reduce((a, b) => (b.accuracy < a.accuracy ? b : a));
        if (weakest.accuracy < 80) {
            return `<p class="advice"><strong>Work on this next:</strong> ${escapeHtml(weakest.topic.name)} (${weakest.accuracy}% correct).
                <a href="#/quiz/${weakest.topic.id}/1">Practise ${escapeHtml(weakest.topic.name)} ›</a></p>`;
        }
    }

    if (notStarted.length > 0) {
        const next = notStarted[0].topic;
        return `<p class="advice"><strong>Great work!</strong> Why not try ${escapeHtml(next.name)} next?
            <a href="#/quiz/${next.id}/1">Start ${escapeHtml(next.name)} ›</a></p>`;
    }

    return `<p class="advice"><strong>Great work!</strong> You're doing well in every topic. Try a harder level!</p>`;
}

function renderProfile() {
    app.innerHTML = `
        <section class="section narrow">
            <div class="card center">
                <h1>My Profile</h1>
                <p>Profiles arrive with accounts in the next version. Until then, your progress is saved on this device.</p>
                <a class="button" href="#/progress">See my progress</a>
            </div>
        </section>
    `;
}

function renderLogin() {
    app.innerHTML = `
        <section class="section narrow">
            <div class="card center">
                <h1>Login / Sign Up</h1>
                <p>Accounts are coming soon! You can already practise — your progress is saved on this device.</p>
                <a class="button" href="#/learn">Start learning</a>
            </div>
        </section>
    `;
}


// ---------------------------------------------------------------------
// Quiz
// ---------------------------------------------------------------------

// Everything about the quiz being played right now.
let quiz = null;

function startQuiz(topicId, difficulty) {
    const pool = EXERCISES.filter(e => e.topicId === topicId && e.difficulty === difficulty);

    quiz = {
        topic: findTopic(topicId),
        difficulty: difficulty,
        questions: shuffle(pool).slice(0, QUIZ_LENGTH),
        index: 0,
        score: 0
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
               ${shuffle(exercise.options).map(option => `
                   <button class="option" type="button" data-option="${escapeHtml(option)}">${escapeHtml(option)}</button>
               `).join("")}
           </div>`
        : `<form class="answer-form" id="answer-form">
               <label class="visually-hidden" for="answer-input">Your answer</label>
               <input id="answer-input" class="answer-input" type="text" inputmode="decimal"
                      autocomplete="off" placeholder="Type your answer" required>
               <button class="button" type="submit">Check</button>
           </form>`;

    app.innerHTML = `
        <section class="section narrow">
            <div class="card quiz">
                <div class="quiz-top">
                    <a class="back-link" href="#/learn">‹ Topics</a>
                    <span>${escapeHtml(quiz.topic.name)} · ${DIFFICULTIES[quiz.difficulty]}</span>
                </div>

                <div class="bar" aria-hidden="true"><div class="bar-fill" style="width: ${percent}%"></div></div>
                <p class="question-count">Question ${number} of ${total}</p>

                <h1 class="question" tabindex="-1">${escapeHtml(exercise.question)}</h1>

                ${answerArea}

                <p class="feedback" id="feedback" aria-live="polite"></p>
                <button class="button" id="next-button" type="button" hidden>
                    ${number < total ? "Next question ›" : "See my score ›"}
                </button>
            </div>
        </section>
    `;

    if (exercise.options) {
        app.querySelectorAll(".option").forEach(button => {
            button.addEventListener("click", () => answer(button.dataset.option));
        });
    } else {
        const form = document.getElementById("answer-form");
        const input = document.getElementById("answer-input");
        form.addEventListener("submit", event => {
            event.preventDefault(); // stop the page reloading
            answer(input.value);
        });
        input.focus();
    }

    document.getElementById("next-button").addEventListener("click", nextQuestion);
}

function answer(given) {
    const exercise = quiz.questions[quiz.index];
    const correct = isCorrect(given, exercise.answer);

    if (correct) {
        quiz.score++;
    }
    saveAttempt(exercise, correct);

    // Lock the answer area and colour the choices.
    app.querySelectorAll(".option").forEach(button => {
        button.disabled = true;
        if (isCorrect(button.dataset.option, exercise.answer)) {
            button.classList.add("is-correct");
        } else if (button.dataset.option === given) {
            button.classList.add("is-wrong");
        }
    });

    const form = document.getElementById("answer-form");
    if (form) {
        form.querySelectorAll("input, button").forEach(el => (el.disabled = true));
        form.classList.add(correct ? "is-correct" : "is-wrong");
    }

    const feedback = document.getElementById("feedback");
    if (correct) {
        feedback.textContent = "Correct! Great job! +" + XP_PER_CORRECT + " XP";
        feedback.className = "feedback good";
    } else {
        feedback.textContent = "Not quite. The answer is " + exercise.answer.replace(/^-/, "−") + ".";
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
        saveQuiz(quiz.topic.id, quiz.difficulty, quiz.score, quiz.questions.length);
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
        ? `<a class="button" href="#/quiz/${quiz.topic.id}/${quiz.difficulty + 1}">Try ${DIFFICULTIES[quiz.difficulty + 1]} ›</a>`
        : "";

    app.innerHTML = `
        <section class="section narrow">
            <div class="card center results">
                <img class="results-picture" src="assets/hedgehog.png" alt="">
                <h1 tabindex="-1">${message}</h1>
                <p class="score">${score} / ${total}</p>
                <p>You earned <strong>${score * XP_PER_CORRECT} XP</strong> in ${escapeHtml(quiz.topic.name)} (${DIFFICULTIES[quiz.difficulty]}).</p>
                <div class="button-row">
                    <button class="button button-quiet" id="again-button" type="button">Try again</button>
                    ${harderButton}
                    <a class="button button-quiet" href="#/learn">Choose a topic</a>
                    <a class="button button-quiet" href="#/progress">My progress</a>
                </div>
            </div>
        </section>
    `;

    const topicId = quiz.topic.id;
    const difficulty = quiz.difficulty;
    document.getElementById("again-button").addEventListener("click", () => startQuiz(topicId, difficulty));
}


// ---------------------------------------------------------------------
// Router: read the address and draw the right page
// ---------------------------------------------------------------------

function route() {
    // "#/quiz/algebra/2" -> ["quiz", "algebra", "2"]
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const page = parts[0] || "home";

    if (page === "quiz") {
        const topic = findTopic(parts[1]);
        const difficulty = Number(parts[2]);
        if (topic && DIFFICULTIES[difficulty]) {
            startQuiz(topic.id, difficulty);
        } else {
            renderLearn();
        }
    } else if (page === "learn") {
        renderLearn();
    } else if (page === "progress") {
        renderProgress();
    } else if (page === "profile") {
        renderProfile();
    } else if (page === "login") {
        renderLogin();
    } else {
        renderHome();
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
}

window.addEventListener("hashchange", route);
route();
