"""
market_engine.py â€” yfinance data fetcher + technical indicator calculator.

fetch_candles_with_indicators() is the single public entry-point used by app.py.
Returns three values:
  candles    â€“ OHLCV dicts for lightweight-charts
  indicators â€“ per-bar indicator values + pre-computed risk_score (0-100, ATR-based)
  tick_ms    â€“ recommended playback speed in ms (varies by difficulty)
"""

import pandas as pd
import yfinance as yf

# Difficulty settings: controls playback speed and which indicators are sent
# to the frontend.  "hard" hides Bollinger bands and SMA-50 to reduce visual hints.
DIFFICULTY_CONFIG: dict[str, dict] = {
    "easy":   {"tick_ms": 2000, "show_bb": True,  "show_sma50": True},
    "normal": {"tick_ms": 1000, "show_bb": True,  "show_sma50": True},
    "hard":   {"tick_ms":  700, "show_bb": False, "show_sma50": False},
}


def fetch_candles_with_indicators(
    ticker: str,
    period: str = "3mo",
    difficulty: str = "normal",
) -> tuple[list, list, int]:
    """
    Download daily OHLCV data and compute SMA-20, SMA-50, Bollinger Bands,
    ATR-14, and a blended risk_score (0-100).

    Parameters
    ----------
    ticker     : Yahoo Finance ticker symbol (e.g. "AAPL").
    period     : yfinance period string (e.g. "3mo", "6mo").
    difficulty : "easy" | "normal" | "hard" â€” controls tick speed and indicator visibility.

    Returns
    -------
    candles    : list[dict] â€” [{time, open, high, low, close, volume}, ...]
    indicators : list[dict] â€” [{sma20, sma50, bb_up, bb_low, atr14, risk_score}, ...]
    tick_ms    : int â€” milliseconds per candle for this difficulty level
    """
    diff_cfg = DIFFICULTY_CONFIG.get(difficulty, DIFFICULTY_CONFIG["normal"])

    raw = yf.download(
        ticker,
        period=period,
        interval="1d",
        auto_adjust=True,
        progress=False,
    )

    if raw.empty:
        raise ValueError(
            f"No data returned for ticker '{ticker}'. Check the symbol and try again."
        )

    # Flatten MultiIndex columns produced by newer yfinance versions
    if isinstance(raw.columns, pd.MultiIndex):
        raw.columns = [col[0].lower() for col in raw.columns]
    else:
        raw.columns = [c.lower() for c in raw.columns]

    df = raw[["open", "high", "low", "close", "volume"]].copy()
    df.dropna(subset=["open", "high", "low", "close"], inplace=True)

    # â”€â”€ Trend indicators â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    df["sma20"] = df["close"].rolling(20).mean()
    df["sma50"] = df["close"].rolling(50).mean()

    rolling       = df["close"].rolling(20)
    df["bb_mid"]  = rolling.mean()
    df["bb_std"]  = rolling.std()
    df["bb_up"]   = df["bb_mid"] + 2 * df["bb_std"]
    df["bb_low_b"] = df["bb_mid"] - 2 * df["bb_std"]   # avoid shadowing Python built-in

    # â”€â”€ ATR-14 for volatility-aware risk score â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    df["prev_close"] = df["close"].shift(1)
    df["tr"] = (
        df[["high", "prev_close"]].max(axis=1) -
        df[["low",  "prev_close"]].min(axis=1)
    )
    df["atr14"] = df["tr"].rolling(14).mean()

    # risk_score: 60% ATR as % of price  +  40% distance from SMA-20, scaled 0-100
    atr_pct       = (df["atr14"] / df["close"] * 100).fillna(2.0)
    dist_from_sma = (
        (df["close"] - df["sma20"]).abs() / df["sma20"].replace(0, float("nan")) * 100
    ).fillna(0.0)
    raw_risk  = atr_pct * 0.6 + dist_from_sma * 0.4

    q95 = float(raw_risk.quantile(0.95)) or 1.0
    df["risk_score"] = (raw_risk / q95 * 100).clip(0, 100).fillna(30.0)

    # â”€â”€ Serialise to plain lists â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    candles:    list[dict] = []
    indicators: list[dict] = []

    for ts, row in df.iterrows():
        unix_time = int(pd.Timestamp(ts).timestamp())

        # Guard NaN volume â€” some tickers/ETFs have missing volume on certain days
        vol = int(row["volume"]) if pd.notna(row["volume"]) else 0

        candles.append({
            "time":   unix_time,
            "open":   _f(row["open"]),
            "high":   _f(row["high"]),
            "low":    _f(row["low"]),
            "close":  _f(row["close"]),
            "volume": vol,
        })

        indicators.append({
            "sma20":      _f(row.get("sma20")),
            "sma50":      _f(row.get("sma50"))     if diff_cfg["show_sma50"] else None,
            "bb_up":      _f(row.get("bb_up"))     if diff_cfg["show_bb"]    else None,
            "bb_low":     _f(row.get("bb_low_b"))  if diff_cfg["show_bb"]    else None,
            "atr14":      _f(row.get("atr14")),
            "risk_score": _f(row.get("risk_score", 30.0)),
        })

    return candles, indicators, diff_cfg["tick_ms"]


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Internal helper
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def _f(val) -> float | None:
    """Convert to a JSON-safe float; return None for NaN / non-numeric values."""
    try:
        f = float(val)
        return None if f != f else round(f, 4)   # NaN check: NaN != NaN
    except (TypeError, ValueError):
        return None

