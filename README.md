# MathsMastery

A maths learning website: 19 topics, three levels each, accounts and progress tracking.
Built with plain HTML, CSS and JavaScript, plus a small Python server and an SQLite database.
Nothing needs to be installed — Python 3 and SQLite come with macOS and Linux.

## Run it on your computer

In Terminal, from the MathsMastery folder:

```sh
python3 backend/server.py
```

Then open **http://localhost:8000**. Press `Ctrl+C` in Terminal to stop the server.

The first start creates the database at `data/mathsmastery.db` and fills it with the starter
exercises from `backend/seed.json`. To start again from scratch, stop the server and delete the `data/` folder.

## Make someone an admin

They sign up on the website first, then run:

```sh
python3 backend/server.py make-admin their@email.com
```

## Folders

| Folder | What's in it |
|---|---|
| `public/` | The website the browser downloads: `index.html`, `style.css`, `js/`, `assets/` |
| `backend/` | The Python server: `server.py` (web server and API), `database.py` (SQLite), `security.py` (passwords and logins), `answers.py` (checking answers), `seed.json` (starter exercises), `make_questions.py` (generates most of the exercises in `seed.json`) |
| `data/` | The database file. Not saved in git |
| `docs/` | The design document |

## Levels and XP

Each topic is a path: **Easy → Medium → Hard**. Easy is always open. Getting
10 answers right on a level completes it and unlocks the next one (`LEVEL_GOAL`
in `backend/server.py`). Each correct answer earns 10 XP on Easy, 20 on Medium
and 30 on Hard (`XP_PER_CORRECT` in `backend/server.py`, and the same numbers
in `public/js/api.js`).

## API

| Method and address | What it does |
|---|---|
| `GET /api/me` | Who is logged in |
| `POST /api/signup` | Create an account `{name, email, password, age, grade}` |
| `POST /api/login` | Log in `{email, password}` |
| `POST /api/logout` | Log out |
| `GET /api/topics` | List the topics |
| `GET /api/exercises?topic=algebra&difficulty=2` | 15 random exercises (`QUIZ_LENGTH` in `backend/server.py`), without their answers. Needs a login, and the level must be unlocked |
| `POST /api/answer` | Check and save an answer `{exerciseId, answer}`. Needs a login |
| `POST /api/placement/start` | Start a placement quiz to skip ahead `{topic, difficulty}`. Needs a login, and a grade above the topic's level |
| `POST /api/placement/finish` | Mark a placement quiz `{testId}`. 8 out of 10 passes (`PLACEMENT_PASS` in `backend/server.py`) |
| `GET /api/progress` | The logged-in user's XP, and results and levels per topic |
| `DELETE /api/progress` | Delete the logged-in user's results |
