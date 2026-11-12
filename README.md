# MathsMastery

A maths learning website: four topics, three levels each, accounts and progress tracking.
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
| `backend/` | The Python server: `server.py` (web server and API), `database.py` (SQLite), `security.py` (passwords and logins), `answers.py` (checking answers), `seed.json` (starter exercises) |
| `data/` | The database file. Not saved in git |
| `docs/` | The design document |

## API

| Method and address | What it does |
|---|---|
| `GET /api/me` | Who is logged in |
| `POST /api/signup` | Create an account `{name, email, password}` |
| `POST /api/login` | Log in `{email, password}` |
| `POST /api/logout` | Log out |
| `GET /api/topics` | List the topics |
| `GET /api/exercises?topic=algebra&difficulty=2` | 5 random exercises, without their answers |
| `POST /api/answer` | Check an answer `{exerciseId, answer}`, and save it if logged in |
| `GET /api/progress` | The logged-in user's results per topic |
| `DELETE /api/progress` | Delete the logged-in user's results |
