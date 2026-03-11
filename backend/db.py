import sqlite3
import os
import json
from datetime import date as _date

DB_PATH = os.path.join(os.path.dirname(__file__), "tradequest.db")


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Connection
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")   # better read/write concurrency
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db() -> None:
    """Create all tables if they don't already exist."""
    stmts = [
        """CREATE TABLE IF NOT EXISTS users (
            id                     INTEGER PRIMARY KEY AUTOINCREMENT,
            username               TEXT    NOT NULL UNIQUE,
            xp                     INTEGER NOT NULL DEFAULT 0,
            streak                 INTEGER NOT NULL DEFAULT 0,
            streak_last_date       TEXT,
            badges                 TEXT    NOT NULL DEFAULT '[]',
            highest_level_unlocked INTEGER NOT NULL DEFAULT 1
        )""",
        """CREATE TABLE IF NOT EXISTS user_progress (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id        INTEGER NOT NULL REFERENCES users(id),
            level_id       INTEGER NOT NULL,
            runs_completed INTEGER NOT NULL DEFAULT 0,
            best_pnl       REAL    NOT NULL DEFAULT 0,
            mastery_score  REAL    NOT NULL DEFAULT 0,
            UNIQUE(user_id, level_id)
        )""",
        """CREATE TABLE IF NOT EXISTS runs (
            run_id     INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER REFERENCES users(id),
            level_id   INTEGER NOT NULL,
            ticker     TEXT    NOT NULL,
            difficulty TEXT    NOT NULL DEFAULT 'normal',
            started_at TEXT    NOT NULL DEFAULT (datetime('now')),
            final_pnl  REAL
        )""",
        """CREATE TABLE IF NOT EXISTS trades (
            trade_id        INTEGER PRIMARY KEY AUTOINCREMENT,
            run_id          INTEGER NOT NULL REFERENCES runs(run_id),
            step            INTEGER NOT NULL,
            action          TEXT    NOT NULL CHECK(action IN ('BUY', 'SELL')),
            price           REAL    NOT NULL,
            portfolio_value REAL    NOT NULL,
            ai_grade        TEXT    CHECK(ai_grade IN ('!!', '!', '?', '??')),
            ai_reason       TEXT
        )""",
    ]
    with get_connection() as conn:
        for stmt in stmts:
            conn.execute(stmt)


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# User helpers
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def get_or_create_user(username: str) -> dict:
    """
    Atomically get or create a user.

    Uses INSERT OR IGNORE + SELECT so two concurrent requests for the same
    username never both INSERT (which would cause a UNIQUE violation).
    """
    with get_connection() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO users (username) VALUES (?)", (username,)
        )
        row = conn.execute(
            "SELECT * FROM users WHERE username = ?", (username,)
        ).fetchone()
        return dict(row)


def add_xp(username: str, amount: int) -> int:
    """Add XP to a user and return the new total."""
    with get_connection() as conn:
        conn.execute(
            "UPDATE users SET xp = xp + ? WHERE username = ?", (amount, username)
        )
        row = conn.execute(
            "SELECT xp FROM users WHERE username = ?", (username,)
        ).fetchone()
        return row["xp"] if row else 0


def update_streak(username: str) -> int:
    """
    Bump the streak if today is a new activity day; reset to 1 if a day was
    missed; return the updated streak count.
    """
    today = str(_date.today())
    with get_connection() as conn:
        row = conn.execute(
            "SELECT streak, streak_last_date FROM users WHERE username = ?",
            (username,),
        ).fetchone()
        if row is None:
            return 0

        last   = row["streak_last_date"]
        streak = row["streak"]

        if last == today:
            return streak   # already updated today

        if last:
            from datetime import date, timedelta
            diff = (_date.fromisoformat(today) - _date.fromisoformat(last)).days
            streak = streak + 1 if diff == 1 else 1   # missed days â†’ reset
        else:
            streak = 1   # first ever activity

        conn.execute(
            "UPDATE users SET streak = ?, streak_last_date = ? WHERE username = ?",
            (streak, today, username),
        )
        return streak


def award_badge(username: str, badge_id: str) -> list[str]:
    """Add badge_id if not already present. Returns full badge list."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT badges FROM users WHERE username = ?", (username,)
        ).fetchone()
        if row is None:
            return []
        badges: list = json.loads(row["badges"] or "[]")
        if badge_id not in badges:
            badges.append(badge_id)
            conn.execute(
                "UPDATE users SET badges = ? WHERE username = ?",
                (json.dumps(badges), username),
            )
        return badges


def get_user_badges(username: str) -> list[str]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT badges FROM users WHERE username = ?", (username,)
        ).fetchone()
        return json.loads(row["badges"] or "[]") if row else []


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Run helpers
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def create_run(
    level_id: int,
    ticker: str,
    user_id: int | None = None,
    difficulty: str = "normal",
) -> int:
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO runs (level_id, ticker, user_id, difficulty) VALUES (?, ?, ?, ?)",
            (level_id, ticker, user_id, difficulty),
        )
        return cur.lastrowid


def update_run_pnl(run_id: int, final_pnl: float) -> None:
    with get_connection() as conn:
        conn.execute(
            "UPDATE runs SET final_pnl = ? WHERE run_id = ?", (final_pnl, run_id)
        )


def run_exists(run_id: int) -> bool:
    with get_connection() as conn:
        return conn.execute(
            "SELECT 1 FROM runs WHERE run_id = ?", (run_id,)
        ).fetchone() is not None


def get_run_trades(run_id: int) -> list[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM trades WHERE run_id = ? ORDER BY step ASC", (run_id,)
        ).fetchall()
        return [dict(r) for r in rows]


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Trade helpers
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def record_trade(
    run_id: int,
    step: int,
    action: str,
    price: float,
    portfolio_value: float,
    ai_grade: str,
    ai_reason: str,
) -> int:
    with get_connection() as conn:
        cur = conn.execute(
            """INSERT INTO trades
               (run_id, step, action, price, portfolio_value, ai_grade, ai_reason)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (run_id, step, action, price, portfolio_value, ai_grade, ai_reason),
        )
        return cur.lastrowid


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Mastery / progress helpers
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def get_user_progress(user_id: int) -> list[dict]:
    """Return per-level progress rows for a user."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM user_progress WHERE user_id = ? ORDER BY level_id ASC",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def update_user_progress(
    user_id: int, level_id: int, final_pnl_pct: float, trades: list
) -> float:
    """
    Recalculate mastery and upsert into user_progress.

    Mastery formula (0-100):
      50 pts from grade quality  â€” % of "good" (! or !!) trades Ã— 50
      50 pts from PnL            â€” capped at Â±10%; mapped linearly to 0-50

    Returns the new mastery score.
    """
    good = {"!!", "!"}
    total = len(trades)
    if total == 0:
        mastery = 0.0
    else:
        good_pct   = sum(1 for t in trades if t.get("ai_grade") in good) / total
        grade_pts  = good_pct * 50
        # Normalise PnL: +10% â†’ 50 pts, -10% â†’ 0 pts
        pnl_norm   = min(max(final_pnl_pct / 10.0, -1.0), 1.0)   # -1 â€¦ +1
        pnl_pts    = (pnl_norm + 1.0) / 2.0 * 50                  # 0 â€¦ 50
        mastery    = round(grade_pts + pnl_pts, 1)

    with get_connection() as conn:
        conn.execute(
            """INSERT INTO user_progress (user_id, level_id, runs_completed, best_pnl, mastery_score)
               VALUES (?, ?, 1, ?, ?)
               ON CONFLICT(user_id, level_id) DO UPDATE SET
                   runs_completed = runs_completed + 1,
                   best_pnl       = MAX(best_pnl,      excluded.best_pnl),
                   mastery_score  = MAX(mastery_score,  excluded.mastery_score)""",
            (user_id, level_id, final_pnl_pct, mastery),
        )
    return mastery


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Leaderboard
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def get_leaderboard(limit: int = 10) -> list[dict]:
    """Return top runs by final_pnl."""
    with get_connection() as conn:
        rows = conn.execute(
            """SELECT r.run_id, r.level_id, r.ticker, r.final_pnl, r.difficulty,
                      r.started_at, u.username, u.xp
               FROM runs r LEFT JOIN users u ON r.user_id = u.id
               WHERE r.final_pnl IS NOT NULL
               ORDER BY r.final_pnl DESC
               LIMIT ?""",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]


if __name__ == "__main__":
    init_db()
    print(f"Database initialised at {DB_PATH}")
