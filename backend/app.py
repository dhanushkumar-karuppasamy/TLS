"""
app.py â€” Flask entry point & API routes for TradeQuest.

Endpoints
---------
POST /api/start-level          Start a new run; returns OHLCV + indicators + tick_ms.
POST /api/live-trade           Record a trade; returns instant AI grade + hint.
POST /api/complete-level       Finalise a run: persist PnL, update XP/streak/mastery/badges.
GET  /api/ask-tutor            Ask the AI tutor to explain current chart state.
GET  /api/post-match-analysis  Key moments + psychological breakdown of a run.
GET  /api/user-stats           Full user profile with per-level progress.
GET  /api/leaderboard          Top runs by final PnL.
"""

from flask import Flask, request, jsonify
from flask_cors import CORS

import db

# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# App setup
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

app = Flask(__name__)
CORS(app)
db.init_db()

# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Constants
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

INITIAL_PORTFOLIO = 10_000.0

LEVEL_CONFIG: dict[int, dict] = {
    1: {"ticker": "AAPL", "period": "3mo", "concept": "Moving Averages"},
    2: {"ticker": "TSLA", "period": "3mo", "concept": "Bollinger Bands"},
    3: {"ticker": "SPY",  "period": "6mo", "concept": "Volume & Momentum"},
}

# XP awarded per trade based on AI grade
XP_PER_GRADE: dict[str, int] = {"!!": 50, "!": 20, "?": 5, "??": 0}
XP_LEVEL_COMPLETE = 100

# Badge award conditions â€” functions receive (trades: list, final_pnl_pct: float)
BADGE_RULES: dict[str, callable] = {
    "first_green":     lambda trades, pnl: pnl > 0,
    "three_brilliant": lambda trades, pnl: sum(1 for t in trades if t.get("ai_grade") == "!!") >= 3,
    "no_blunders":     lambda trades, pnl: len(trades) > 0 and all(t.get("ai_grade") != "??" for t in trades),
}

# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Lazy imports (heavy libs loaded on first request to keep startup fast)
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def _me():
    import market_engine
    return market_engine


def _lu():
    import llm_utils
    return llm_utils


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Input parsing helpers
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def _safe_int(val, *, default=None, min_val=None, max_val=None):
    try:
        v = int(val)
        if min_val is not None and v < min_val:
            return default
        if max_val is not None and v > max_val:
            return default
        return v
    except (TypeError, ValueError):
        return default


def _safe_float(val, *, default=None, positive=False):
    try:
        v = float(val)
        if positive and v <= 0:
            return default
        return v
    except (TypeError, ValueError):
        return default


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Routes
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@app.route("/api/start-level", methods=["POST"])
def start_level():
    """
    Body: { "level_id": 1, "username": "player1", "difficulty": "normal" }
    Returns OHLCV candles, indicators, tick_ms, and a fresh run_id.
    """
    body       = request.get_json(force=True) or {}
    level_id   = _safe_int(body.get("level_id"), default=1, min_val=1, max_val=len(LEVEL_CONFIG))
    username   = str(body.get("username", "guest"))[:64].strip() or "guest"
    difficulty = body.get("difficulty", "normal")
    if difficulty not in ("easy", "normal", "hard"):
        difficulty = "normal"

    config = LEVEL_CONFIG.get(level_id)
    if config is None:
        return jsonify({"error": f"Unknown level_id: {level_id}"}), 400

    try:
        candles, indicators, tick_ms = _me().fetch_candles_with_indicators(
            config["ticker"], period=config["period"], difficulty=difficulty
        )
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500

    user   = db.get_or_create_user(username)
    run_id = db.create_run(
        level_id, config["ticker"], user_id=user["id"], difficulty=difficulty
    )

    return jsonify({
        "run_id":     run_id,
        "level_id":   level_id,
        "ticker":     config["ticker"],
        "concept":    config["concept"],
        "difficulty": difficulty,
        "tick_ms":    tick_ms,
        "candles":    candles,
        "indicators": indicators,
    })


@app.route("/api/live-trade", methods=["POST"])
def live_trade():
    """
    Body: {
        "run_id": 1, "action": "BUY", "step": 15, "price": 182.34,
        "portfolio_value": 10150.0, "market_state": { ... }
    }
    Returns the AI grade, feedback, and an actionable hint.
    """
    body = request.get_json(force=True) or {}

    run_id = _safe_int(body.get("run_id"))
    if run_id is None:
        return jsonify({"error": "run_id is required and must be an integer"}), 400

    action = str(body.get("action", "")).upper()
    if action not in ("BUY", "SELL"):
        return jsonify({"error": "action must be BUY or SELL"}), 400

    step            = _safe_int(body.get("step"),            default=0, min_val=0)
    price           = _safe_float(body.get("price"),          default=None, positive=True)
    portfolio_value = _safe_float(body.get("portfolio_value"), default=INITIAL_PORTFOLIO)
    market_state    = body.get("market_state") or {}

    if not isinstance(market_state, dict):
        market_state = {}
    if price is None:
        return jsonify({"error": "price must be a positive number"}), 400

    grade_result = _lu().rate_trade(action, market_state)
    ai_grade  = grade_result.get("grade",    "!")
    ai_reason = grade_result.get("feedback", "")
    hint      = grade_result.get("hint",     "")

    # Proactive context hint based on current market conditions
    sma20 = _safe_float(market_state.get("sma20"))
    sma50 = _safe_float(market_state.get("sma50"))
    proactive_hint = None
    if sma20 is not None and sma50 is not None:
        if sma20 > sma50:
            proactive_hint = (
                "Hint: The short-term wave (SMA20) just crossed above the long-term current (SMA50)! "
                "This might be a good time to look for a BUY entry."
            )
        else:
            proactive_hint = (
                "Hint: SMA20 is currently below SMA50 — the short-term momentum is bearish. "
                "Be cautious with BUY entries until the waves align."
            )

    db.record_trade(
        run_id=run_id, step=step, action=action, price=price,
        portfolio_value=portfolio_value, ai_grade=ai_grade, ai_reason=ai_reason,
    )

    return jsonify({
        "grade":           ai_grade,
        "feedback":        ai_reason,
        "hint":            hint,
        "proactive_hint":  proactive_hint,
        "portfolio_value": portfolio_value,
    })


@app.route("/api/complete-level", methods=["POST"])
def complete_level():
    """
    Body: { "run_id": 1, "username": "player1", "final_portfolio_value": 10450.0 }
    Persists final PnL; recalculates mastery, XP, streak, and badge awards.
    """
    body     = request.get_json(force=True) or {}
    run_id   = _safe_int(body.get("run_id"))
    username = str(body.get("username", "guest"))[:64].strip() or "guest"
    final_pv = _safe_float(body.get("final_portfolio_value"), default=INITIAL_PORTFOLIO)

    if run_id is None:
        return jsonify({"error": "run_id is required"}), 400

    # PnL as a percentage of starting capital
    final_pnl_pct = (final_pv - INITIAL_PORTFOLIO) / INITIAL_PORTFOLIO * 100
    db.update_run_pnl(run_id, round(final_pnl_pct, 4))

    trades = db.get_run_trades(run_id)
    user   = db.get_or_create_user(username)

    # Determine which level this run belongs to
    with db.get_connection() as conn:
        run_row = conn.execute(
            "SELECT level_id FROM runs WHERE run_id = ?", (run_id,)
        ).fetchone()
    level_id = run_row["level_id"] if run_row else 1

    mastery  = db.update_user_progress(user["id"], level_id, final_pnl_pct, trades)
    trade_xp = sum(XP_PER_GRADE.get(t.get("ai_grade", ""), 0) for t in trades)
    total_xp = trade_xp + XP_LEVEL_COMPLETE
    new_xp   = db.add_xp(username, total_xp)
    streak   = db.update_streak(username)

    earned_badges: list[str] = []
    for badge_id, condition in BADGE_RULES.items():
        try:
            if condition(trades, final_pnl_pct):
                db.award_badge(username, badge_id)
                earned_badges.append(badge_id)
        except Exception:
            pass

    all_badges = db.get_user_badges(username)

    return jsonify({
        "final_pnl_pct": round(final_pnl_pct, 2),
        "mastery":        mastery,
        "xp_earned":      total_xp,
        "total_xp":       new_xp,
        "streak":         streak,
        "badges_earned":  earned_badges,
        "all_badges":     all_badges,
    })


@app.route("/api/ask-tutor", methods=["GET"])
def ask_tutor():
    """
    Query params: ticker, step, price, sma20, sma50 (all optional).
    Returns 2 beginner-friendly sentences about the current chart state.
    """
    market_state = {
        "ticker": request.args.get("ticker", ""),
        "step":   _safe_int(request.args.get("step"),  default=0),
        "price":  _safe_float(request.args.get("price")),
        "sma20":  _safe_float(request.args.get("sma20")),
        "sma50":  _safe_float(request.args.get("sma50")),
    }
    explanation = _lu().ask_tutor(market_state)
    return jsonify({"explanation": explanation})


@app.route("/api/post-match-analysis", methods=["GET"])
def post_match_analysis():
    """
    Query param: run_id
    Returns AI analysis, 3â€“5 key-moment trades, and the full trade log.
    """
    run_id = _safe_int(request.args.get("run_id"))
    if run_id is None:
        return jsonify({"error": "run_id must be a valid integer"}), 400

    trades   = db.get_run_trades(run_id)
    analysis = _lu().post_match_analysis(trades)

    # Key moments: best (!!) + worst (??) + last 3 unique trades (max 5)
    def _rank(t):
        return {"!!": 0, "!": 1, "?": 2, "??": 3}.get(t.get("ai_grade", "?"), 2)

    key_moments: list[dict] = []
    if trades:
        best  = min(trades, key=_rank)
        worst = max(trades, key=_rank)
        seen: set = set()
        for t in [best, worst] + list(reversed(trades))[:3]:
            if t["trade_id"] not in seen:
                key_moments.append(t)
                seen.add(t["trade_id"])
        key_moments = key_moments[:5]

    return jsonify({
        "analysis":    analysis,
        "key_moments": key_moments,
        "trades":      trades,
    })


@app.route("/api/user-stats", methods=["GET"])
def user_stats():
    """Query param: username.  Returns user profile + per-level progress."""
    username = str(request.args.get("username", "guest"))[:64].strip() or "guest"
    user     = db.get_or_create_user(username)
    progress = db.get_user_progress(user["id"])
    return jsonify({"user": dict(user), "progress": progress})


@app.route("/api/leaderboard", methods=["GET"])
def leaderboard():
    """Query param: limit (default 10, max 50).  Returns top runs by PnL."""
    limit = _safe_int(request.args.get("limit"), default=10, min_val=1, max_val=50)
    return jsonify({"leaderboard": db.get_leaderboard(limit)})


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Dev server entry-point
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

if __name__ == "__main__":
    app.run(debug=True, port=5000)
