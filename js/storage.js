// =====================================================================
// MathsMastery — saving progress
//
// For now progress is saved in the browser with localStorage, so it only
// lives on this computer. In step 2 these same functions will save to
// the Supabase `attempts` table instead, and the rest of the app won't
// need to change.
// =====================================================================

const STORAGE_KEYS = {
    attempts: "mathsmastery.attempts",
    quizzes: "mathsmastery.quizzes"
};

// XP for each correct answer.
const XP_PER_CORRECT = 10;

function readList(key) {
    try {
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : [];
    } catch (error) {
        // localStorage can be blocked (e.g. private browsing) — just start empty.
        return [];
    }
}

function writeList(key, list) {
    try {
        localStorage.setItem(key, JSON.stringify(list));
    } catch (error) {
        console.warn("Could not save progress:", error);
    }
}

// One attempt = one answered question.
// Same shape as a row of the future `attempts` table.
function saveAttempt(exercise, correct) {
    const attempts = readList(STORAGE_KEYS.attempts);
    attempts.push({
        exerciseId: exercise.id,
        topicId: exercise.topicId,
        difficulty: exercise.difficulty,
        correct: correct,
        createdAt: new Date().toISOString()
    });
    writeList(STORAGE_KEYS.attempts, attempts);
}

// One quiz = a finished set of questions.
function saveQuiz(topicId, difficulty, score, total) {
    const quizzes = readList(STORAGE_KEYS.quizzes);
    quizzes.push({
        topicId: topicId,
        difficulty: difficulty,
        score: score,
        total: total,
        createdAt: new Date().toISOString()
    });
    writeList(STORAGE_KEYS.quizzes, quizzes);
}

function clearProgress() {
    writeList(STORAGE_KEYS.attempts, []);
    writeList(STORAGE_KEYS.quizzes, []);
}

// Work out everything the "My Progress" page needs.
function getStats() {
    const attempts = readList(STORAGE_KEYS.attempts);
    const quizzes = readList(STORAGE_KEYS.quizzes);

    const totalCorrect = attempts.filter(a => a.correct).length;

    const topics = TOPICS.map(topic => {
        const topicAttempts = attempts.filter(a => a.topicId === topic.id);
        const correct = topicAttempts.filter(a => a.correct).length;

        return {
            topic: topic,
            answered: topicAttempts.length,
            correct: correct,
            // accuracy is a number 0–100, or null if nothing answered yet
            accuracy: topicAttempts.length
                ? Math.round((correct / topicAttempts.length) * 100)
                : null
        };
    });

    return {
        xp: totalCorrect * XP_PER_CORRECT,
        answered: attempts.length,
        correct: totalCorrect,
        quizzesCompleted: quizzes.length,
        topics: topics
    };
}
