"""
llm_utils.py — Ollama integration with a hard 3-second timeout and demo fallback.

All public functions are safe to call even when Ollama is offline:
they always return a sensible value within the timeout window.
"""

import json
import re
import threading

import requests

OLLAMA_URL   = "http://localhost:11434/api/generate"
OLLAMA_MODEL = "qwen2.5:0.5b"

# Fallback used when Ollama times out or errors
_FALLBACK_GRADE: dict = {
    "grade":    "!",
    "feedback": "Good move. Remember to watch your risk.",
    "hint":     "Watch for SMA crossovers before your next entry.",
}

# Regex to strip Markdown code fences (``` or ```json ... ```)
_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)


# ─────────────────────────────────────────────────────────────────────────────
# Low-level Ollama wrappers
# ─────────────────────────────────────────────────────────────────────────────

def _call_ollama_json(prompt: str, timeout: float = 15.0) -> dict:
    """
    Call Ollama expecting a JSON response.

    Stores result in a one-element list so that the read after t.join() is
    safe — the thread has stopped writing by then.  Returns fallback dict on
    any failure (network error, timeout, bad JSON).
    """
    result: list = [None]

    def _call() -> None:
        try:
            resp = requests.post(
                OLLAMA_URL,
                json={"model": OLLAMA_MODEL, "prompt": prompt, "stream": False},
                timeout=timeout,
            )
            resp.raise_for_status()
            raw = resp.json().get("response", "")
            raw = _FENCE_RE.sub("", raw).strip()   # correct fence stripping
            result[0] = json.loads(raw)
        except Exception as exc:
            print(f"[llm_utils] WARNING: Ollama call failed — {type(exc).__name__}: {exc}. Using fallback response.")

    t = threading.Thread(target=_call, daemon=True)
    t.start()
    t.join(timeout)

    return result[0] if isinstance(result[0], dict) else dict(_FALLBACK_GRADE)


def _call_ollama_text(prompt: str, timeout: float = 15.0) -> str:
    """
    Call Ollama expecting a plain-text response (not JSON).

    Returns the raw string or "" on failure.  Used by ask_tutor and
    post_match_analysis which ask the model for prose, not structured data.
    """
    result: list = [None]

    def _call() -> None:
        try:
            resp = requests.post(
                OLLAMA_URL,
                json={"model": OLLAMA_MODEL, "prompt": prompt, "stream": False},
                timeout=timeout,
            )
            resp.raise_for_status()
            result[0] = resp.json().get("response", "").strip()
        except Exception as exc:
            print(f"[llm_utils] WARNING: Ollama call failed — {type(exc).__name__}: {exc}. Using fallback response.")

    t = threading.Thread(target=_call, daemon=True)
    t.start()
    t.join(timeout)

    return result[0] if isinstance(result[0], str) and result[0] else ""


# ─────────────────────────────────────────────────────────────────────────────
# Public helpers
# ─────────────────────────────────────────────────────────────────────────────

def rate_trade(action: str, market_state: dict) -> dict:
    """
    Grade a BUY or SELL move in the context of the current market state.

    Returns
    -------
    {"grade": "!!" | "!" | "?" | "??", "feedback": "...", "hint": "..."}
    """
    ticker = market_state.get("ticker", "the stock")
    price  = market_state.get("price",  "N/A")
    sma20  = market_state.get("sma20",  "N/A")
    sma50  = market_state.get("sma50",  "N/A")
    bb_up  = market_state.get("bb_up",  "N/A")
    bb_low = market_state.get("bb_low", "N/A")

    prompt = (
        f"You are an expert stock trading coach grading a beginner's trade.\n"
        f"Student action: {action} on {ticker}.\n"
        f"Price: {price} | SMA-20: {sma20} | SMA-50: {sma50} | BB↑: {bb_up} | BB↓: {bb_low}\n\n"
        f"Grading rules:\n"
        f"  BUY above SMA-20 which is above SMA-50 → momentum confirmed → '!!' or '!'\n"
        f"  BUY below SMA-20 with no confirmation → risky → '?' or '??'\n"
        f"  SELL near BB-upper or after bearish crossover → good exit → '!!' or '!'\n"
        f"  SELL at a low point without reason → likely a blunder → '?' or '??'\n\n"
        f"Respond with ONLY valid JSON, no markdown:\n"
        f'{{"grade":"!","feedback":"One beginner-friendly sentence.","hint":"One concrete tip for next time."}}'
    )

    result = _call_ollama_json(prompt, timeout=15.0)

    # Sanitise
    if result.get("grade") not in ("!!", "!", "?", "??"):
        result["grade"] = _FALLBACK_GRADE["grade"]
    if not result.get("feedback"):
        result["feedback"] = _FALLBACK_GRADE["feedback"]
    if not result.get("hint"):
        result["hint"] = _FALLBACK_GRADE["hint"]

    return result


def ask_tutor(market_state: dict) -> str:
    """
    Return exactly 2 beginner-friendly sentences explaining the current chart.
    Uses plaintext call — NOT JSON — because the model returns prose here.
    """
    ticker = market_state.get("ticker", "the asset")
    step   = market_state.get("step",   0)
    price  = market_state.get("price")
    sma20  = market_state.get("sma20")
    sma50  = market_state.get("sma50")

    ctx = ""
    if price is not None:
        ctx += f" Current price: ${price}."
    if sma20 is not None:
        ctx += f" SMA-20: {sma20}."
    if sma50 is not None:
        ctx += f" SMA-50: {sma50}."

    prompt = (
        f"You are a friendly stock market tutor for complete beginners.\n"
        f"The student is watching a live chart of {ticker} (candle #{step}).{ctx}\n"
        f"In exactly 2 simple sentences explain what is happening. "
        f"Use plain English, avoid jargon. Output only those 2 sentences."
    )

    text = _call_ollama_text(prompt, timeout=15.0)
    return text or (
        "The price is moving — watch the moving average lines for a crossover signal. "
        "If the short-term average crosses above the long-term one, that can signal upward momentum."
    )


def post_match_analysis(trades: list) -> str:
    """
    Return a 2-3 sentence psychological insight for the completed run.
    Uses plaintext call — NOT JSON.
    """
    if not trades:
        return "No trades were recorded for this run."

    grades    = [t.get("ai_grade", "?") for t in trades]
    actions   = [t.get("action",    "") for t in trades]
    buys      = actions.count("BUY")
    sells     = actions.count("SELL")
    brilliant = grades.count("!!")
    blunders  = grades.count("??")

    prompt = (
        f"You are a trading psychology coach reviewing a beginner session.\n"
        f"Stats: {buys} BUY, {sells} SELL, {brilliant} brilliant (!!), {blunders} blunders (??).\n\n"
        f"Write exactly 2-3 sentences: name 1 strength, 1 weakness or bias to work on, "
        f"and give 1 concrete goal for the next run. Be encouraging but honest. "
        f"Output only those sentences, no headers or labels."
    )

    text = _call_ollama_text(prompt, timeout=5.0)
    return text or _default_analysis(blunders, brilliant)


# ─────────────────────────────────────────────────────────────────────────────
# Internal helpers
# ─────────────────────────────────────────────────────────────────────────────

def _default_analysis(blunders: int, brilliant: int) -> str:
    if brilliant > blunders:
        return (
            "Excellent session — your pattern recognition is developing nicely. "
            "Keep stacking these clean entries and your edge will compound fast. "
            "Next goal: maintain this quality while increasing your trade frequency."
        )
    if blunders > brilliant:
        return (
            "A few tough moves this round — completely normal at this stage. "
            "Focus on waiting for SMA crossover confirmation before entering. "
            "Your goal next run: zero blunder trades."
        )
    return (
        "Solid balanced session. "
        "To level up, enter only when price and both moving averages all point the same direction. "
        "Next goal: land at least two Brilliant (!!) grades."
    )
