// =====================================================================
// MathsMastery — topics and exercises
//
// For now the questions live in this file. In step 2 they will move to
// the Supabase database, so every exercise already has the same shape as
// a row of the future `exercises` table:
//
//   { id, topicId, difficulty, question, answer, options }
//
//   difficulty: 1 = Easy, 2 = Medium, 3 = Hard
//   options:    a list of choices (multiple choice), or null when the
//               learner should type the answer in.
// =====================================================================

const TOPICS = [
    {
        id: "arithmetic",
        name: "Arithmetic",
        description: "Adding, subtracting, multiplying, dividing, fractions and percentages.",
        icon: "+",
        order: 1
    },
    {
        id: "algebra",
        name: "Algebra",
        description: "Letters that stand for numbers: substitute, simplify and expand.",
        icon: "x",
        order: 2
    },
    {
        id: "equations",
        name: "Equations",
        description: "Find the missing number that makes both sides equal.",
        icon: "=",
        order: 3
    },
    {
        id: "trigonometry",
        name: "Trigonometry",
        description: "Angles, right-angled triangles, Pythagoras and SOHCAHTOA.",
        icon: "△",
        order: 4
    }
];

const DIFFICULTIES = {
    1: "Easy",
    2: "Medium",
    3: "Hard"
};

// How many questions one quiz has.
const QUIZ_LENGTH = 5;

// Questions are written as short lists so this file stays readable:
//   [question, answer]            -> learner types the answer
//   [question, answer, [options]] -> learner picks one option
// The buildExercises() function below turns them into full objects.

const QUESTION_BANK = {
    arithmetic: {
        1: [
            ["7 + 5 = ?", "12", ["10", "11", "12", "13"]],
            ["15 − 8 = ?", "7"],
            ["6 × 4 = ?", "24", ["20", "24", "28", "18"]],
            ["36 ÷ 6 = ?", "6"],
            ["9 + 8 = ?", "17", ["16", "17", "18", "19"]],
            ["20 − 13 = ?", "7"],
            ["3 × 7 = ?", "21", ["21", "24", "18", "37"]],
            ["45 ÷ 5 = ?", "9"]
        ],
        2: [
            ["125 + 68 = ?", "193"],
            ["402 − 157 = ?", "245", ["245", "255", "355", "345"]],
            ["12 × 15 = ?", "180"],
            ["144 ÷ 12 = ?", "12", ["11", "12", "13", "14"]],
            ["What is 25% of 80?", "20"],
            ["What is 3/4 of 20?", "15", ["12", "15", "16", "18"]],
            ["0.5 × 18 = ?", "9"],
            ["What is 7² (7 squared)?", "49", ["14", "49", "77", "42"]]
        ],
        3: [
            ["(6 + 4) × 3 − 5 = ?", "25"],
            ["48 ÷ (2 + 6) × 3 = ?", "18", ["2", "18", "24", "6"]],
            ["−7 + 12 = ?", "5"],
            ["(−4) × (−6) = ?", "24", ["−24", "24", "−10", "10"]],
            ["2³ + 3² = ?", "17"],
            ["√81 + √16 = ?", "13", ["13", "97", "12", "11"]],
            ["What is 15% of 240?", "36"],
            ["1/2 + 1/4 = ? (write it as a decimal)", "0.75"]
        ]
    },

    algebra: {
        1: [
            ["If x = 3, what is x + 4?", "7"],
            ["If a = 5, what is 2a?", "10", ["7", "10", "25", "52"]],
            ["If y = 10, what is y − 6?", "4"],
            ["If n = 4, what is 3n + 1?", "13", ["8", "12", "13", "35"]],
            ["Simplify: x + x + x", "3x", ["3x", "x³", "3 + x", "x + 3"]],
            ["Simplify: 4a + 2a", "6a", ["6a", "8a", "6a²", "42a"]],
            ["If b = 2, what is b + b + b?", "6"],
            ["If m = 9, what is m ÷ 3?", "3"]
        ],
        2: [
            ["If x = 4, what is x² + 1?", "17"],
            ["If a = 3 and b = 5, what is 2a + b?", "11", ["11", "13", "16", "10"]],
            ["Simplify: 5x + 3 − 2x", "3x + 3", ["3x + 3", "7x + 3", "3x − 3", "6x"]],
            ["Expand: 3(x + 2)", "3x + 6", ["3x + 6", "3x + 2", "x + 6", "3x + 5"]],
            ["If p = −2, what is 4p?", "-8"],
            ["If x = 6, what is (x + 4) ÷ 2?", "5"],
            ["Simplify: 2a × 3b", "6ab", ["6ab", "5ab", "6a + b", "23ab"]],
            ["If y = 7, what is 10 − y?", "3"]
        ],
        3: [
            ["If x = −3, what is x² − 2x?", "15"],
            ["Expand: (x + 2)(x + 3)", "x² + 5x + 6", ["x² + 5x + 6", "x² + 6x + 5", "x² + 5x + 5", "2x + 5"]],
            ["Factorise: x² + 7x + 12", "(x + 3)(x + 4)", ["(x + 3)(x + 4)", "(x + 2)(x + 6)", "(x + 1)(x + 12)", "(x + 7)(x + 12)"]],
            ["Simplify: 6x² ÷ 2x", "3x", ["3x", "4x", "3x²", "12x"]],
            ["If a = 2 and b = −1, what is a² + 3b?", "1"],
            ["Expand: 4(2x − 5)", "8x − 20", ["8x − 20", "8x − 5", "6x − 20", "8x + 20"]],
            ["Simplify: x³ × x²", "x⁵", ["x⁵", "x⁶", "2x⁵", "x"]],
            ["If n = 5, what is 2n²?", "50"]
        ]
    },

    equations: {
        1: [
            ["Solve: x + 5 = 12", "7"],
            ["Solve: x − 3 = 9", "12", ["6", "12", "3", "27"]],
            ["Solve: 4x = 20", "5"],
            ["Solve: x ÷ 2 = 8", "16", ["4", "10", "16", "6"]],
            ["Solve: 10 + x = 17", "7"],
            ["Solve: x + 9 = 11", "2"],
            ["Solve: 3x = 27", "9", ["9", "24", "30", "81"]],
            ["Solve: x ÷ 5 = 4", "20"]
        ],
        2: [
            ["Solve: 2x + 3 = 11", "4"],
            ["Solve: 3x − 4 = 14", "6", ["6", "10", "18", "3"]],
            ["Solve: 5x + 2 = 37", "7"],
            ["Solve: x ÷ 3 + 1 = 5", "12", ["12", "6", "18", "4"]],
            ["Solve: 4x − 7 = 2x + 5", "6"],
            ["Solve: 2(x + 3) = 16", "5", ["5", "6.5", "8", "13"]],
            ["Solve: 9 − x = 2", "7"],
            ["Solve: 6x + 1 = 4x + 9", "4"]
        ],
        3: [
            ["Solve: 3(2x − 1) = 21", "4"],
            ["Solve: 5x − 4 = 3x + 10", "7", ["3", "7", "14", "−7"]],
            ["Solve: (x + 4) ÷ 3 = 5", "11"],
            ["Solve: 2x + 9 = 1", "-4", ["4", "−4", "5", "−5"]],
            ["Solve: x² = 49 (give the positive answer)", "7"],
            ["Solve: 4(x − 2) = 2(x + 5)", "9"],
            ["Solve: x/2 + x/4 = 9", "12", ["12", "18", "6", "36"]],
            ["Solve: 0.5x + 3 = 8", "10"]
        ]
    },

    trigonometry: {
        1: [
            ["The angles in a triangle add up to how many degrees?", "180", ["90", "180", "270", "360"]],
            ["Two angles of a triangle are 50° and 60°. What is the third angle (in degrees)?", "70"],
            ["In a right-angled triangle, which side is opposite the right angle?", "Hypotenuse", ["Hypotenuse", "Adjacent", "Opposite", "Radius"]],
            ["SOHCAHTOA: sin = opposite ÷ ?", "hypotenuse", ["hypotenuse", "adjacent", "opposite"]],
            ["SOHCAHTOA: tan = opposite ÷ ?", "adjacent", ["hypotenuse", "adjacent", "opposite"]],
            ["SOHCAHTOA: cos = ? ÷ hypotenuse", "adjacent", ["hypotenuse", "adjacent", "opposite"]],
            ["A right-angled triangle has an angle of 35°. What is the other small angle (in degrees)?", "55"],
            ["In a right-angled triangle, the two smaller angles add up to how many degrees?", "90"]
        ],
        2: [
            ["sin 30° = ?", "0.5", ["0.5", "1", "0", "0.866"]],
            ["cos 60° = ? (as a decimal)", "0.5"],
            ["tan 45° = ?", "1", ["0", "0.5", "1", "45"]],
            ["sin 90° = ?", "1"],
            ["cos 0° = ?", "1", ["0", "1", "0.5", "90"]],
            ["A right-angled triangle has shorter sides 3 and 4. How long is the hypotenuse?", "5"],
            ["A right-angled triangle has shorter sides 6 and 8. How long is the hypotenuse?", "10"],
            ["Opposite = 3 and hypotenuse = 5. What is sin θ? (as a decimal)", "0.6"]
        ],
        3: [
            ["Hypotenuse = 10 and the angle is 30°. How long is the opposite side?", "5"],
            ["Adjacent = 7 and the angle is 45°. How long is the opposite side?", "7", ["7", "3.5", "14", "4.9"]],
            ["sin θ = 0.5 and θ is less than 90°. What is θ (in degrees)?", "30"],
            ["tan θ = 1 and θ is less than 90°. What is θ (in degrees)?", "45", ["30", "45", "60", "90"]],
            ["The hypotenuse is 13 and one shorter side is 5. How long is the other shorter side?", "12"],
            ["Opposite = 9 and adjacent = 12. What is tan θ? (as a decimal)", "0.75"],
            ["Hypotenuse = 20 and the angle is 60°. How long is the adjacent side?", "10", ["10", "17.3", "20", "40"]],
            ["cos θ = 0.5 and θ is less than 90°. What is θ (in degrees)?", "60"]
        ]
    }
};

// Turn the short lists above into full exercise objects with ids,
// e.g. "algebra-2-03" = algebra, medium, question 3.
function buildExercises() {
    const exercises = [];

    for (const topicId in QUESTION_BANK) {
        for (const difficulty in QUESTION_BANK[topicId]) {
            QUESTION_BANK[topicId][difficulty].forEach((item, index) => {
                const [question, answer, options] = item;
                exercises.push({
                    id: `${topicId}-${difficulty}-${String(index + 1).padStart(2, "0")}`,
                    topicId: topicId,
                    difficulty: Number(difficulty),
                    question: question,
                    answer: answer,
                    options: options || null
                });
            });
        }
    }

    return exercises;
}

const EXERCISES = buildExercises();
