# TradeQuest 📈

An educational stock market game for beginners — **Duolingo meets Chess.com post-match analysis**, powered by real market data and an AI tutor.

## Overview

TradeQuest teaches stock trading fundamentals through **gamified, story-driven missions**. Users progress through levels, read bite-sized concepts (Moving Averages, Bollinger Bands, etc.), then apply them in a live candlestick sandbox — with an AI copilot grading every trade in real time.

### Key Features

- **Auto-Playing Candlestick Chart** — Real `yfinance` data streams 1 candle per second via `lightweight-charts`
- **AI Live Rater** — Every BUY/SELL is instantly graded (`!!`, `!`, `?`, `??`) by a local Ollama LLM (`qwen2.5:3b`), with a 3-second fallback so demos never stall
- **60/40 Split Layout** — Left Arena (story + chart) / Right Copilot & Command Center
- **Real-Time Risk Meter** — Rolling volatility gauge that pulses red when risk > 85%
- **Gamification** — XP, streaks, confetti on profitable level completion, and portfolio animations on brilliant trades
- **Post-Match Analysis** — AI-generated psychological insights after each session (e.g., "You held losers too long.")

---

## Tech Stack

| Layer      | Technology                                              |
|------------|---------------------------------------------------------|
| Frontend   | React 18, Vite, Tailwind CSS, `lightweight-charts`      |
| Backend    | Python 3.10+, Flask, Flask-CORS                         |
| Market Data| `yfinance`, Pandas                                      |
| Database   | SQLite3                                                 |
| AI / LLM   | Local Ollama (`qwen2.5:3b`) via `http://localhost:11434`|

---

## Project Structure

```
TLS/
├── backend/
│   ├── app.py              # Flask entry point & REST API routes
│   ├── db.py               # SQLite setup & queries
│   ├── llm_utils.py        # Ollama integration with fallback/demo mode
│   ├── market_engine.py    # yfinance data, indicators (SMA, BB), risk score
│   └── requirements.txt
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx                         # Main 60/40 split layout
        ├── main.jsx
        ├── index.css                       # Tailwind + animations
        ├── api/client.js                   # Axios API calls
        └── components/
            ├── LeftArena/
            │   ├── StoryBoard.jsx          # Intro lessons & concept cards
            │   └── LiveChart.jsx           # Auto-playing candlestick chart
            └── RightSidebar/
                ├── UserStats.jsx           # Streak, XP, portfolio value
                ├── RiskMeter.jsx           # Animated 0–100 risk gauge
                ├── CopilotChat.jsx         # AI tutor feed & live ratings
                ├── TradingDesk.jsx         # BUY/SELL buttons & quantity slider
                └── PostMatchPanel.jsx      # End-of-run AI analysis
```

---

## Getting Started

### Prerequisites

- **Node.js** v18+
- **Python** 3.10+
- **Ollama** running locally with `qwen2.5:3b` pulled

```bash
ollama pull qwen2.5:3b
ollama serve
```

### Backend Setup

```bash
cd backend
pip install -r requirements.txt
python app.py
```

The Flask server starts on `http://localhost:5000`.

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server starts on `http://localhost:5173`.

---

## API Endpoints

| Method | Endpoint                  | Description                                           |
|--------|---------------------------|-------------------------------------------------------|
| POST   | `/api/start-level`        | Fetches historical data + indicators for a level      |
| POST   | `/api/live-trade`         | Records a trade, calls LLM rater, returns AI feedback |
| GET    | `/api/ask-tutor`          | Explains current chart state in beginner-friendly language |
| GET    | `/api/post-match-analysis`| Full psychological analysis of the completed run      |

### Database Schema

**`users`** — `id`, `username`, `xp`, `streak`, `highest_level_unlocked`  
**`runs`** — `run_id`, `level_id`, `ticker`, `started_at`, `final_pnl`  
**`trades`** — `trade_id`, `run_id`, `step`, `action`, `price`, `portfolio_value`, `ai_grade`, `ai_reason`

---

## Game Flow

1. **Select a Level** — Each level focuses on one concept (e.g., *Moving Average Crossovers*)
2. **Read the Story** — 2-screen illustrated explainer in the Left Arena
3. **Enter the Mission** — Chart auto-plays at 1 candle/second
4. **Trade** — Hit BUY or SELL; chart pauses and AI grades your move instantly
5. **Resume** — Click "Resume Trading" to continue
6. **Post-Match** — View your P&L, XP earned, and AI behavioral analysis

---

## LLM Fallback (Demo Safety)

If Ollama is unavailable or exceeds the 3-second timeout, the backend automatically returns:

```json
{ "grade": "!", "feedback": "Good move. Remember to watch your risk." }
```

This ensures the app is always demo-ready even without a running LLM.

---

## License

MIT
