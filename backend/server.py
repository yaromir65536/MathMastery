"""
MathsMastery — the web server

Start it with:
    python3 backend/server.py
then open http://localhost:8000 in your browser.

Make someone an admin (they must sign up first):
    python3 backend/server.py make-admin their@email.com

The server does two jobs:
  1. Sends the website files from the public/ folder to the browser.
  2. Answers requests to /api/... with JSON, e.g. logging in, getting
     exercises, checking answers and reading progress.

It uses only Python's built-in modules, so nothing needs installing.
"""

import argparse
import json
import os
import random
import re
import sys
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import answers
import database
import security

PUBLIC_DIR = Path(__file__).resolve().parent.parent / "public"

QUIZ_LENGTH = 15

# Placement quizzes: a short quiz on a harder level. Get PLACEMENT_PASS
# right out of PLACEMENT_LENGTH and the levels below count as complete.
PLACEMENT_LENGTH = 10
PLACEMENT_PASS = 8

# Harder levels are worth more. Keep in step with LEVELS in public/js/api.js.
XP_PER_CORRECT = {1: 10, 2: 20, 3: 30}   # Easy, Medium, Hard

# Like Duolingo: each topic is a path Easy -> Medium -> Hard. A level is
# complete after this many correct answers, which unlocks the next one.
LEVEL_GOAL = 10
SESSION_DAYS = 30
MAX_BODY_BYTES = 10_000
COOKIE_NAME = "session"

# Turn this on when the site runs on HTTPS (on the rented server), so the
# browser only ever sends the login cookie over an encrypted connection.
SECURE_COOKIES = os.environ.get("MM_SECURE_COOKIES") == "1"

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# Sign-up asks for age and school grade (US grades). Keep GRADES in step
# with GRADES in public/js/app.js.
MIN_AGE, MAX_AGE = 4, 120
GRADES = ["K"] + [str(n) for n in range(1, 13)] + ["none"]


class ApiError(Exception):
    """Raise this to send an error message back to the browser."""

    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


def topic_levels(user_id):
    """Each topic's path for one user: {topic_id: [Easy, Medium, Hard]}.

    Each level says how many questions are right so far, whether it's
    complete, and whether it's unlocked (Easy always is; the others
    unlock when the level before them is complete).
    """
    counts = {}
    for row in database.progress_by_level(user_id):
        counts[(row["topic_id"], row["difficulty"])] = row
    placed = database.placements_for(user_id)

    paths = {}
    for topic in database.list_topics():
        levels = []
        previous_complete = True
        placed_into = placed.get(topic["id"], 0)
        for difficulty in (1, 2, 3):
            row = counts.get((topic["id"], difficulty))
            correct = row["correct"] if row else 0
            answered = row["answered"] if row else 0
            # Levels below a placement count as complete ("skipped").
            skipped = difficulty < placed_into
            complete = correct >= LEVEL_GOAL or skipped
            levels.append({
                "difficulty": difficulty,
                "xpPerCorrect": XP_PER_CORRECT[difficulty],
                "answered": answered,
                "correct": correct,
                "goal": LEVEL_GOAL,
                "complete": complete,
                "skipped": skipped and correct < LEVEL_GOAL,
                "unlocked": previous_complete or difficulty <= placed_into,
            })
            previous_complete = complete
        paths[topic["id"]] = levels
    return paths


def placement_offer(user, topic, levels):
    """The level a user may take a placement quiz on for a topic, or None.

    Grade above the topic's whole range: Hard. In the top half of the
    range: Medium. "Not in school": Hard. Only offered while that level is
    still locked.
    """
    grade = user["grade"]
    low, high = topic.get("minGrade"), topic.get("maxGrade")
    if not grade or not low or not high:
        return None
    if grade == "none":
        target = 3
    else:
        g = 0 if grade == "K" else int(grade)
        middle = (low + high + 1) // 2
        target = 3 if g > high else 2 if g >= middle else None
    if target is None or levels[target - 1]["unlocked"]:
        return None
    return target


def public_user(user):
    """The parts of a user that are safe to send to the browser (no password hash!)."""
    if user is None:
        return None
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "age": user["age"],
        "grade": user["grade"],
    }


class Handler(SimpleHTTPRequestHandler):
    """Handles one request from a browser."""

    def __init__(self, *args, **kwargs):
        # Only files inside public/ can ever be downloaded.
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    # ----- Which method handles which address -------------------------

    ROUTES = {
        ("GET", "/api/me"): "api_me",
        ("POST", "/api/signup"): "api_signup",
        ("POST", "/api/login"): "api_login",
        ("POST", "/api/logout"): "api_logout",
        ("GET", "/api/topics"): "api_topics",
        ("GET", "/api/exercises"): "api_exercises",
        ("POST", "/api/answer"): "api_answer",
        ("POST", "/api/placement/start"): "api_placement_start",
        ("POST", "/api/placement/finish"): "api_placement_finish",
        ("GET", "/api/progress"): "api_progress",
        ("DELETE", "/api/progress"): "api_reset_progress",
    }

    def do_GET(self):
        if self.path.startswith("/api/"):
            self.handle_api("GET")
        else:
            super().do_GET()   # send a file from public/

    def do_POST(self):
        self.handle_api("POST")

    def do_DELETE(self):
        self.handle_api("DELETE")

    def end_headers(self):
        # Stop the browser guessing file types, and always fetch fresh
        # files while we are developing.
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store" if self.path.startswith("/api/") else "no-cache")
        super().end_headers()

    def handle_api(self, method):
        url = urlparse(self.path)
        self.query = parse_qs(url.query)
        self.cookie_to_set = None

        method_name = self.ROUTES.get((method, url.path))
        try:
            if method_name is None:
                raise ApiError(404, "Not found.")
            status, data = getattr(self, method_name)()
        except ApiError as error:
            status, data = error.status, {"error": error.message}
        except Exception:
            self.log_error("Unexpected error:\n%s", _traceback())
            status, data = 500, {"error": "Something went wrong on the server."}

        self.send_json(status, data)

    # ----- Helpers ------------------------------------------------------

    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if self.cookie_to_set:
            self.send_header("Set-Cookie", self.cookie_to_set)
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        # Only accept JSON. Other websites can't send JSON to us from a
        # visitor's browser, which protects against fake form submissions.
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            raise ApiError(415, "Please send JSON.")

        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY_BYTES:
            raise ApiError(413, "Request is too big.")

        try:
            data = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            raise ApiError(400, "That isn't valid JSON.")
        if not isinstance(data, dict):
            raise ApiError(400, "Expected a JSON object.")
        return data

    def session_token(self):
        cookie = SimpleCookie(self.headers.get("Cookie", ""))
        morsel = cookie.get(COOKIE_NAME)
        return morsel.value if morsel else None

    def current_user(self):
        token = self.session_token()
        if not token:
            return None
        return database.find_user_by_session(security.hash_token(token))

    def require_user(self):
        user = self.current_user()
        if user is None:
            raise ApiError(401, "Please log in first.")
        return user

    def start_session(self, user_id):
        token = security.new_session_token()
        database.create_session(security.hash_token(token), user_id, SESSION_DAYS)
        self.cookie_to_set = self.make_cookie(token, SESSION_DAYS * 24 * 60 * 60)

    def make_cookie(self, value, max_age):
        # HttpOnly: JavaScript can't read the cookie (protects against stolen logins).
        # SameSite=Lax: other websites can't make the browser send it with their requests.
        cookie = f"{COOKIE_NAME}={value}; Max-Age={max_age}; Path=/; HttpOnly; SameSite=Lax"
        if SECURE_COOKIES:
            cookie += "; Secure"
        return cookie

    # ----- Accounts -----------------------------------------------------

    def api_me(self):
        return 200, {"user": public_user(self.current_user())}

    def api_signup(self):
        data = self.read_json()
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        grade = str(data.get("grade", "")).strip()
        try:
            age = int(str(data.get("age", "")).strip())
        except ValueError:
            age = None

        if not 1 <= len(name) <= 40:
            raise ApiError(400, "Please enter a name (up to 40 characters).")
        if len(email) > 254 or not EMAIL_PATTERN.match(email):
            raise ApiError(400, "Please enter a valid email address.")
        if not 8 <= len(password) <= 200:
            raise ApiError(400, "Your password needs at least 8 characters.")
        if age is None or not MIN_AGE <= age <= MAX_AGE:
            raise ApiError(400, f"Please enter your age (a number from {MIN_AGE} to {MAX_AGE}).")
        if grade not in GRADES:
            raise ApiError(400, "Please choose your grade.")
        if database.find_user_by_email(email):
            raise ApiError(409, "There is already an account with this email. Try logging in.")

        user_id = database.create_user(name, email, security.hash_password(password), age, grade)
        self.start_session(user_id)
        return 201, {"user": public_user(database.find_user_by_email(email))}

    def api_login(self):
        data = self.read_json()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))

        user = database.find_user_by_email(email)
        stored_hash = user["password_hash"] if user else security.DUMMY_HASH

        # Same message for "no such email" and "wrong password", so nobody
        # can use this form to find out who has an account.
        if not security.verify_password(password, stored_hash) or user is None:
            raise ApiError(401, "Wrong email or password.")

        self.start_session(user["id"])
        return 200, {"user": public_user(user)}

    def api_logout(self):
        token = self.session_token()
        if token:
            database.delete_session(security.hash_token(token))
        self.cookie_to_set = self.make_cookie("", 0)   # tell the browser to forget it
        return 200, {"ok": True}

    # ----- Topics, exercises and answers --------------------------------

    def api_topics(self):
        return 200, {"topics": database.list_topics()}

    def api_exercises(self):
        topic_id = self.query.get("topic", [""])[0]
        try:
            difficulty = int(self.query.get("difficulty", ["0"])[0])
        except ValueError:
            difficulty = 0
        if difficulty not in (1, 2, 3):
            raise ApiError(400, "Difficulty must be 1, 2 or 3.")

        # Quizzes are for logged-in learners, and only on unlocked levels.
        user = self.require_user()
        levels = topic_levels(user["id"]).get(topic_id)
        if levels is None:
            raise ApiError(404, "That topic doesn't exist.")
        if not levels[difficulty - 1]["unlocked"]:
            raise ApiError(403, "This level is locked. Complete the level before it first.")

        rows = database.random_exercises(topic_id, difficulty, QUIZ_LENGTH)

        exercises = []
        for row in rows:
            options = json.loads(row["options"]) if row["options"] else None
            if options:
                random.shuffle(options)
            # Note: the answer is NOT sent. The server checks it in api_answer.
            exercises.append({
                "id": row["id"],
                "topicId": row["topic_id"],
                "difficulty": row["difficulty"],
                "question": row["question"],
                "options": options,
            })
        return 200, {"exercises": exercises}

    def api_answer(self):
        user = self.require_user()
        data = self.read_json()
        given = str(data.get("answer", ""))[:100]
        try:
            exercise_id = int(data.get("exerciseId"))
        except (TypeError, ValueError):
            raise ApiError(400, "Missing exerciseId.")

        exercise = database.get_exercise(exercise_id)
        if exercise is None:
            raise ApiError(404, "That exercise doesn't exist.")

        # Only answers on unlocked levels count, or on a placement quiz the
        # user has started. (Otherwise anyone could skip levels by sending
        # answers straight to the server.)
        levels = topic_levels(user["id"]).get(exercise["topic_id"])
        if not levels[exercise["difficulty"] - 1]["unlocked"] and not database.open_placement_has(user["id"], exercise_id):
            raise ApiError(403, "This level is locked.")

        correct = answers.is_correct(given, exercise["answer"])

        # For multiple choice, send back the option exactly as it is
        # written (e.g. "−4" rather than "-4") so the page can colour it.
        correct_answer = exercise["answer"]
        if exercise["options"]:
            for option in json.loads(exercise["options"]):
                if answers.is_correct(option, exercise["answer"]):
                    correct_answer = option
                    break

        database.save_attempt(user["id"], exercise, correct)

        return 200, {
            "correct": correct,
            "correctAnswer": correct_answer,
            "xp": XP_PER_CORRECT[exercise["difficulty"]] if correct else 0,
            "saved": True,
        }

    # ----- Placement quizzes ---------------------------------------------

    def api_placement_start(self):
        user = self.require_user()
        data = self.read_json()
        topic_id = str(data.get("topic", ""))
        try:
            difficulty = int(data.get("difficulty"))
        except (TypeError, ValueError):
            difficulty = 0

        topic = next((t for t in database.list_topics() if t["id"] == topic_id), None)
        if topic is None:
            raise ApiError(404, "That topic doesn't exist.")
        levels = topic_levels(user["id"])[topic_id]
        if placement_offer(user, topic, levels) != difficulty:
            raise ApiError(403, "There's no placement quiz for you on this level.")

        rows = database.random_exercises(topic_id, difficulty, PLACEMENT_LENGTH)
        test_id = database.start_placement_test(user["id"], topic_id, difficulty, [row["id"] for row in rows])

        exercises = []
        for row in rows:
            options = json.loads(row["options"]) if row["options"] else None
            if options:
                random.shuffle(options)
            exercises.append({
                "id": row["id"],
                "topicId": row["topic_id"],
                "difficulty": row["difficulty"],
                "question": row["question"],
                "options": options,
            })
        return 200, {"testId": test_id, "passMark": PLACEMENT_PASS, "exercises": exercises}

    def api_placement_finish(self):
        user = self.require_user()
        data = self.read_json()
        try:
            test_id = int(data.get("testId"))
        except (TypeError, ValueError):
            raise ApiError(400, "Missing testId.")

        test = database.get_placement_test(test_id, user["id"])
        if test is None:
            raise ApiError(404, "That placement quiz doesn't exist.")
        if test["finished"]:
            raise ApiError(409, "That placement quiz is already finished.")

        score = database.finish_placement_test(test)
        total = len(json.loads(test["exercise_ids"]))
        passed = score >= PLACEMENT_PASS
        if passed:
            database.save_placement(user["id"], test["topic_id"], test["difficulty"])
        return 200, {"passed": passed, "score": score, "total": total,
                     "passMark": PLACEMENT_PASS, "difficulty": test["difficulty"]}

    # ----- Progress -----------------------------------------------------

    def api_progress(self):
        user = self.require_user()
        topics = database.progress_by_topic(user["id"])
        paths = topic_levels(user["id"])
        topics_by_id = {t["id"]: t for t in database.list_topics()}

        xp = 0
        for topic in topics:
            topic["accuracy"] = (
                round(topic["correct"] * 100 / topic["answered"]) if topic["answered"] else None
            )
            topic["levels"] = paths[topic["id"]]
            topic["placement"] = placement_offer(user, topics_by_id[topic["id"]], topic["levels"])
            xp += sum(level["correct"] * level["xpPerCorrect"] for level in topic["levels"])

        answered = sum(t["answered"] for t in topics)
        correct = sum(t["correct"] for t in topics)
        return 200, {
            "xp": xp,
            "levelGoal": LEVEL_GOAL,
            "placementLength": PLACEMENT_LENGTH,
            "placementPass": PLACEMENT_PASS,
            "answered": answered,
            "correct": correct,
            "topicsStarted": sum(1 for t in topics if t["answered"] > 0),
            "topics": topics,
        }

    def api_reset_progress(self):
        user = self.require_user()
        database.clear_attempts(user["id"])
        return 200, {"ok": True}


def _traceback():
    import traceback
    return traceback.format_exc()


def main():
    parser = argparse.ArgumentParser(description="MathsMastery server")
    parser.add_argument("--host", default="127.0.0.1",
                        help="127.0.0.1 = only this computer (default). Use 0.0.0.0 on the real server.")
    parser.add_argument("--port", type=int, default=8000)
    commands = parser.add_subparsers(dest="command")
    make_admin = commands.add_parser("make-admin", help="give a user the admin role")
    make_admin.add_argument("email")
    args = parser.parse_args()

    database.init_db()

    if args.command == "make-admin":
        if database.set_role(args.email.strip().lower(), "admin"):
            print(f"{args.email} is now an admin.")
        else:
            print(f"No user with email {args.email}. They need to sign up first.")
            sys.exit(1)
        return

    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"MathsMastery is running at http://localhost:{args.port}  (press Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
