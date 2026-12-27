"""
MathsMastery — the database

Everything is stored in one SQLite file: data/mathsmastery.db
SQLite is built into Python, so nothing needs to be installed.

Every other part of the server talks to the database only through the
functions in this file.
"""

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = PROJECT_DIR / "data" / "mathsmastery.db"
SEED_PATH = Path(__file__).resolve().parent / "seed.json"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    age           INTEGER,         -- asked when signing up (NULL for older accounts)
    grade         TEXT             -- 'K', '1' ... '12', or 'none' (not in school)
);

-- Who is logged in. We store a hash of each session token, not the token
-- itself, so a copy of the database can't be used to log in as someone.
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS topics (
    id          TEXT PRIMARY KEY,          -- e.g. 'algebra' (used in web addresses)
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    icon        TEXT NOT NULL DEFAULT '',
    position    INTEGER NOT NULL DEFAULT 0, -- order on the page
    category    TEXT NOT NULL DEFAULT '',   -- 'Number', 'Algebra', 'Geometry' or 'Statistics'
    min_grade   INTEGER,                    -- the school grades (US) it suits best
    max_grade   INTEGER
);

CREATE TABLE IF NOT EXISTS exercises (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    topic_id   TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    difficulty INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 3),
    question   TEXT NOT NULL,
    answer     TEXT NOT NULL,
    options    TEXT            -- JSON list of choices, or NULL if the answer is typed
);

-- One row per answered question. topic_id and difficulty are copied here
-- so a student's history survives if an admin later deletes an exercise.
CREATE TABLE IF NOT EXISTS attempts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id INTEGER REFERENCES exercises(id) ON DELETE SET NULL,
    topic_id    TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    difficulty  INTEGER NOT NULL,
    correct     INTEGER NOT NULL,   -- 1 = correct, 0 = wrong
    created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Placement quizzes: a student whose grade is above a topic's level can
-- take a quiz on a harder level straight away. Passing "places" them
-- there: the levels below count as complete.
CREATE TABLE IF NOT EXISTS placements (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id   TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    difficulty INTEGER NOT NULL,        -- the level they were placed into (2 or 3)
    placed_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, topic_id)
);

-- A placement quiz in progress: which questions it asked, so the server
-- can mark it itself (the browser can't just say "I passed").
CREATE TABLE IF NOT EXISTS placement_tests (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id     TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    difficulty   INTEGER NOT NULL,
    exercise_ids TEXT NOT NULL,        -- JSON list
    started_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished     INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_exercises_topic ON exercises(topic_id, difficulty);
CREATE INDEX IF NOT EXISTS idx_attempts_user   ON attempts(user_id);
"""


@contextmanager
def open_db():
    """Open the database, and save (commit) and close it afterwards.

    Usage:
        with open_db() as db:
            db.execute(...)
    """
    DB_PATH.parent.mkdir(exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row          # rows behave like dictionaries
    db.execute("PRAGMA foreign_keys = ON")
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def init_db():
    """Create the tables, and add the starter topics and exercises the first time."""
    with open_db() as db:
        db.executescript(SCHEMA)

        # Databases made before sign-up asked for age and grade don't have
        # those columns yet: add them. Existing accounts get NULL.
        # The same for topics, which later got a category and grade range.
        new_columns = {
            "users": (("age", "INTEGER"), ("grade", "TEXT")),
            "topics": (("category", "TEXT NOT NULL DEFAULT ''"), ("min_grade", "INTEGER"), ("max_grade", "INTEGER")),
        }
        for table, wanted in new_columns.items():
            columns = {row["name"] for row in db.execute(f"PRAGMA table_info({table})")}
            for column, column_type in wanted:
                if column not in columns:
                    db.execute(f"ALTER TABLE {table} ADD COLUMN {column} {column_type}")

        seed = json.loads(SEED_PATH.read_text(encoding="utf-8"))

        # Add new topics from seed.json, and update the ones already there
        # (so a changed name, category or order shows up after a restart).
        for t in seed["topics"]:
            db.execute(
                """
                INSERT INTO topics (id, name, description, icon, position, category, min_grade, max_grade)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                    name = excluded.name, description = excluded.description, icon = excluded.icon,
                    position = excluded.position, category = excluded.category,
                    min_grade = excluded.min_grade, max_grade = excluded.max_grade
                """,
                (t["id"], t["name"], t["description"], t["icon"], t["position"],
                 t.get("category", ""), t.get("minGrade"), t.get("maxGrade")),
            )

        # Add any exercises from seed.json that aren't in the database yet,
        # so new questions added to seed.json appear without starting over.
        added = 0
        for e in seed["exercises"]:
            already_there = db.execute(
                "SELECT 1 FROM exercises WHERE topic_id = ? AND difficulty = ? AND question = ?",
                (e["topic"], e["difficulty"], e["question"]),
            ).fetchone()
            if already_there:
                continue
            db.execute(
                "INSERT INTO exercises (topic_id, difficulty, question, answer, options) VALUES (?, ?, ?, ?, ?)",
                (e["topic"], e["difficulty"], e["question"], e["answer"],
                 json.dumps(e["options"], ensure_ascii=False) if e["options"] else None),
            )
            added += 1
        if added:
            print(f"Added {added} new exercises from seed.json.")


# ---------------------------------------------------------------------
# Users and sessions
# ---------------------------------------------------------------------

def create_user(name, email, password_hash, age, grade):
    with open_db() as db:
        cursor = db.execute(
            "INSERT INTO users (name, email, password_hash, age, grade) VALUES (?, ?, ?, ?, ?)",
            (name, email, password_hash, age, grade),
        )
        return cursor.lastrowid


def find_user_by_email(email):
    with open_db() as db:
        return db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()


def set_role(email, role):
    with open_db() as db:
        cursor = db.execute("UPDATE users SET role = ? WHERE email = ?", (role, email))
        return cursor.rowcount == 1


def create_session(token_hash, user_id, days):
    with open_db() as db:
        # Tidy up old sessions while we're here.
        db.execute("DELETE FROM sessions WHERE expires_at <= datetime('now')")
        db.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) "
            "VALUES (?, ?, datetime('now', ?))",
            (token_hash, user_id, f"+{days} days"),
        )


def find_user_by_session(token_hash):
    with open_db() as db:
        return db.execute(
            "SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id "
            "WHERE sessions.token_hash = ? AND sessions.expires_at > datetime('now')",
            (token_hash,),
        ).fetchone()


def delete_session(token_hash):
    with open_db() as db:
        db.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))


# ---------------------------------------------------------------------
# Topics and exercises
# ---------------------------------------------------------------------

def list_topics():
    with open_db() as db:
        rows = db.execute("SELECT * FROM topics ORDER BY position, name").fetchall()
        return [
            {
                "id": row["id"],
                "name": row["name"],
                "description": row["description"],
                "icon": row["icon"],
                "position": row["position"],
                "category": row["category"],
                "minGrade": row["min_grade"],
                "maxGrade": row["max_grade"],
            }
            for row in rows
        ]


def random_exercises(topic_id, difficulty, how_many):
    with open_db() as db:
        return db.execute(
            "SELECT * FROM exercises WHERE topic_id = ? AND difficulty = ? "
            "ORDER BY RANDOM() LIMIT ?",
            (topic_id, difficulty, how_many),
        ).fetchall()


def get_exercise(exercise_id):
    with open_db() as db:
        return db.execute("SELECT * FROM exercises WHERE id = ?", (exercise_id,)).fetchone()


# ---------------------------------------------------------------------
# Attempts and progress
# ---------------------------------------------------------------------

def save_attempt(user_id, exercise, correct):
    with open_db() as db:
        db.execute(
            "INSERT INTO attempts (user_id, exercise_id, topic_id, difficulty, correct) "
            "VALUES (?, ?, ?, ?, ?)",
            (user_id, exercise["id"], exercise["topic_id"], exercise["difficulty"], 1 if correct else 0),
        )


def progress_by_topic(user_id):
    """How many questions the user answered (and got right) in each topic."""
    with open_db() as db:
        rows = db.execute(
            """
            SELECT topics.id, topics.name,
                   COUNT(attempts.id)                  AS answered,
                   COALESCE(SUM(attempts.correct), 0)  AS correct
            FROM topics
            LEFT JOIN attempts
                   ON attempts.topic_id = topics.id AND attempts.user_id = ?
            GROUP BY topics.id
            ORDER BY topics.position, topics.name
            """,
            (user_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def progress_by_level(user_id):
    """Answers and correct answers for each topic and difficulty the user has tried."""
    with open_db() as db:
        rows = db.execute(
            """
            SELECT topic_id, difficulty,
                   COUNT(*)     AS answered,
                   SUM(correct) AS correct
            FROM attempts
            WHERE user_id = ?
            GROUP BY topic_id, difficulty
            """,
            (user_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def clear_attempts(user_id):
    """Start again: forget the user's answers and placements."""
    with open_db() as db:
        db.execute("DELETE FROM attempts WHERE user_id = ?", (user_id,))
        db.execute("DELETE FROM placements WHERE user_id = ?", (user_id,))
        db.execute("DELETE FROM placement_tests WHERE user_id = ?", (user_id,))


# ---------------------------------------------------------------------
# Placement quizzes
# ---------------------------------------------------------------------

def placements_for(user_id):
    """{topic_id: the level the user was placed into}."""
    with open_db() as db:
        rows = db.execute("SELECT topic_id, difficulty FROM placements WHERE user_id = ?", (user_id,)).fetchall()
        return {row["topic_id"]: row["difficulty"] for row in rows}


def start_placement_test(user_id, topic_id, difficulty, exercise_ids):
    with open_db() as db:
        cursor = db.execute(
            "INSERT INTO placement_tests (user_id, topic_id, difficulty, exercise_ids) VALUES (?, ?, ?, ?)",
            (user_id, topic_id, difficulty, json.dumps(exercise_ids)),
        )
        return cursor.lastrowid


def get_placement_test(test_id, user_id):
    with open_db() as db:
        return db.execute(
            "SELECT * FROM placement_tests WHERE id = ? AND user_id = ?", (test_id, user_id)
        ).fetchone()


def open_placement_has(user_id, exercise_id, hours=3):
    """Is this exercise part of a placement quiz the user started recently and hasn't finished?"""
    with open_db() as db:
        rows = db.execute(
            "SELECT exercise_ids FROM placement_tests "
            "WHERE user_id = ? AND finished = 0 AND started_at >= datetime('now', ?)",
            (user_id, f"-{hours} hours"),
        ).fetchall()
        return any(exercise_id in json.loads(row["exercise_ids"]) for row in rows)


def finish_placement_test(test):
    """Mark a placement quiz. Only the first answer to each of its questions
    (after it started) counts. Returns the number right, and records the
    placement if it passed."""
    ids = json.loads(test["exercise_ids"])
    with open_db() as db:
        rows = db.execute(
            f"SELECT exercise_id, correct FROM attempts "
            f"WHERE user_id = ? AND created_at >= ? AND exercise_id IN ({','.join('?' * len(ids))}) "
            f"ORDER BY id",
            (test["user_id"], test["started_at"], *ids),
        ).fetchall()
        first = {}
        for row in rows:
            first.setdefault(row["exercise_id"], row["correct"])
        db.execute("UPDATE placement_tests SET finished = 1 WHERE id = ?", (test["id"],))
        return sum(first.values())


def save_placement(user_id, topic_id, difficulty):
    """Remember the placement (keeping the higher one if there already is one)."""
    with open_db() as db:
        db.execute(
            """
            INSERT INTO placements (user_id, topic_id, difficulty) VALUES (?, ?, ?)
            ON CONFLICT (user_id, topic_id) DO UPDATE SET
                difficulty = MAX(difficulty, excluded.difficulty),
                placed_at = CURRENT_TIMESTAMP
            """,
            (user_id, topic_id, difficulty),
        )
