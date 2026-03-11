import React, { useState, useCallback, useRef, useEffect } from 'react'
import ReactConfetti from 'react-confetti'
import StoryBoard    from './components/LeftArena/StoryBoard.jsx'
import LiveChart     from './components/LeftArena/LiveChart.jsx'
import UserStats     from './components/RightSidebar/UserStats.jsx'
import RiskMeter     from './components/RightSidebar/RiskMeter.jsx'
import CopilotChat   from './components/RightSidebar/CopilotChat.jsx'
import TradingDesk   from './components/RightSidebar/TradingDesk.jsx'
import PostMatchPanel from './components/RightSidebar/PostMatchPanel.jsx'
import { startLevel, liveTrade, completeLevel, postMatchAnalysis, userStats } from './api/client.js'

const USERNAME      = 'player1'
const INITIAL_CASH  = 10_000

// XP thresholds per player level (index = level, value = xp needed to REACH it)
const XP_THRESHOLDS = [0, 100, 250, 500, 1_000, 2_000, 5_000]

const LEVELS = [
  { id: 1, name: 'Moving Averages',   description: 'Learn how moving averages signal trends.' },
  { id: 2, name: 'Bollinger Bands',   description: 'Understand volatility with Bollinger Bands.' },
  { id: 3, name: 'Volume & Momentum', description: 'Read the crowd with volume analysis.' },
]

const DIFFICULTY_INFO = {
  easy:   { label: 'Easy',   color: 'text-green-400', desc: 'Slower chart, all indicators visible.' },
  normal: { label: 'Normal', color: 'text-yellow-400', desc: 'Standard speed, full indicators.' },
  hard:   { label: 'Hard',   color: 'text-red-400',   desc: 'Fast chart, fewer visual hints.' },
}

// â”€â”€â”€ Level selector â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function LevelSelect({ onSelect, userProgress }) {
  const [diff, setDiff] = useState('normal')

  const getMastery = (levelId) => {
    const p = userProgress?.find(r => r.level_id === levelId)
    return p?.mastery_score ?? null
  }

  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 p-8 overflow-y-auto">
      <h1 className="text-4xl font-bold text-accent tracking-tight">TradeQuest</h1>

      {/* Difficulty selector */}
      <div className="flex gap-2">
        {Object.entries(DIFFICULTY_INFO).map(([key, info]) => (
          <button
            key={key}
            onClick={() => setDiff(key)}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold border transition-colors
              ${diff === key
                ? 'bg-accent/20 border-accent text-accent'
                : 'border-border text-gray-500 hover:border-gray-400'}`}
          >
            {info.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500 -mt-3">{DIFFICULTY_INFO[diff].desc}</p>

      {/* Level cards */}
      <div className="flex flex-col gap-4 w-full max-w-md">
        {LEVELS.map(level => {
          const mastery = getMastery(level.id)
          return (
            <button
              key={level.id}
              onClick={() => onSelect(level, diff)}
              className="bg-panel border border-border rounded-xl p-5 text-left hover:border-accent transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-accent font-bold text-xl">Lv.{level.id}</span>
                  <span className="font-semibold">{level.name}</span>
                </div>
                {mastery !== null && (
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full
                    ${mastery >= 70 ? 'bg-green-500/20 text-green-400' : mastery >= 40 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'}`}>
                    {Math.round(mastery)}% mastery
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-400 mt-1">{level.description}</p>
              {mastery !== null && mastery < 50 && (
                <p className="text-xs text-yellow-500 mt-2">⚠ Focus here — mastery still low</p>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// â”€â”€â”€ Root component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function App() {
  // Game phase: 'select' | 'story' | 'live' | 'postmatch'
  const [phase, setPhase]                 = useState('select')
  const [selectedLevel, setSelectedLevel] = useState(null)
  const [selectedDiff, setSelectedDiff]   = useState('normal')
  const [runData, setRunData]             = useState(null)
  const [postMatchData, setPostMatchData] = useState(null)   // key_moments + analysis

  // Portfolio state — mirrored in ref for synchronous reads in callbacks
  const [portfolio, _setPortfolio] = useState({ cash: INITIAL_CASH, shares: 0, value: INITIAL_CASH })
  const portfolioRef = useRef(portfolio)
  const setPortfolio = useCallback((updater) => {
    _setPortfolio(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      portfolioRef.current = next
      return next
    })
  }, [])

  // runData mirrored in ref so handleCandle doesn't need it in deps
  const runDataRef = useRef(null)
  useEffect(() => { runDataRef.current = runData }, [runData])

  // AI Copilot feed
  const [aiMessages, setAiMessages] = useState([
    { role: 'system', text: 'Welcome to TradeQuest! Select a level to begin.' },
  ])

  const [riskScore, setRiskScore]           = useState(30)
  const [isChartPaused, setIsChartPaused]   = useState(false)
  const [currentStep, setCurrentStep]       = useState(0)
  const [currentPrice, setCurrentPrice]     = useState(null)
  const [isTradeLoading, setIsTradeLoading] = useState(false)
  const [showConfetti, setShowConfetti]     = useState(false)
  const [isBrilliant, setIsBrilliant]       = useState(false)

  // Progression state (loaded from backend after complete-level)
  const [xp, setXp]         = useState(0)
  const [streak, setStreak] = useState(0)
  const [badges, setBadges] = useState([])
  const [userProgress, setUserProgress] = useState([])

  // Tracks "!!" trades in the current run for confetti gate
  const brilliantInRunRef = useRef(0)

  // Tracks previous SMA values to detect crossovers
  const prevSmaRef = useRef({ sma20: null, sma50: null })

  // Refs wired to LiveChart
  const pauseChartRef  = useRef(null)
  const resumeChartRef = useRef(null)

  // â”€â”€ Bootstrap: load user stats on mount â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    userStats(USERNAME).then(res => {
      const { user, progress } = res.data
      setXp(user.xp)
      setStreak(user.streak)
      setBadges(JSON.parse(user.badges || '[]'))
      setUserProgress(progress)
    }).catch(() => {/* offline OK */})
  }, [])

  // â”€â”€ Level selection â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleSelectLevel = useCallback((level, difficulty) => {
    setSelectedLevel(level)
    setSelectedDiff(difficulty)
    setPhase('story')
  }, [])

  // â”€â”€ Start live mission â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleStartMission = useCallback(async () => {
    setAiMessages([{ role: 'system', text: `Loading ${selectedLevel.name} data…` }])
    brilliantInRunRef.current = 0
    prevSmaRef.current = { sma20: null, sma50: null }
    try {
      const res = await startLevel(selectedLevel.id, USERNAME, selectedDiff)
      setRunData(res.data)
      setPortfolio({ cash: INITIAL_CASH, shares: 0, value: INITIAL_CASH })
      setCurrentStep(0)
      setCurrentPrice(null)
      setRiskScore(30)
      setIsChartPaused(false)
      setPostMatchData(null)
      setPhase('live')
      setAiMessages([{
        role: 'ai',
        text: `Mission live! Ticker: ${res.data.ticker} — ${res.data.concept}. Watch the chart and trade when ready.`,
      }])
    } catch (err) {
      const msg = err?.response?.data?.error ?? 'Network error — is the backend running on port 5000?'
      setAiMessages([{ role: 'error', text: msg }])
    }
  }, [selectedLevel, selectedDiff, setPortfolio])

  // â”€â”€ Per-candle tick from LiveChart â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // IMPORTANT: do NOT call setRiskScore inside a setRunData updater because
  // React 18 StrictMode double-invokes state updaters. Read runData via ref.
  const handleCandle = useCallback((candle, step) => {
    setCurrentStep(step)
    setCurrentPrice(candle.close)
    setPortfolio(prev => ({ ...prev, value: prev.cash + prev.shares * candle.close }))
    const ind = runDataRef.current?.indicators?.[step]
    if (ind?.risk_score != null) setRiskScore(Math.round(ind.risk_score))

    // Proactive SMA crossover hints — inject a message before the user trades
    if (ind?.sma20 != null && ind?.sma50 != null) {
      const prev = prevSmaRef.current
      if (prev.sma20 !== null && prev.sma50 !== null) {
        const wasAbove = prev.sma20 > prev.sma50
        const isAbove  = ind.sma20  > ind.sma50
        if (!wasAbove && isAbove) {
          setAiMessages(msgs => [...msgs, {
            role: 'hint',
            text: 'Hint: The short-term wave (SMA20) just crossed ABOVE the long-term current (SMA50)! A Golden Cross is forming — this might be a great time to look for a BUY entry.',
          }])
        } else if (wasAbove && !isAbove) {
          setAiMessages(msgs => [...msgs, {
            role: 'hint',
            text: 'Hint: The short-term wave (SMA20) just crossed BELOW the long-term current (SMA50). A Death Cross signal — consider looking for an exit.',
          }])
        }
      }
      prevSmaRef.current = { sma20: ind.sma20, sma50: ind.sma50 }
    }
  }, [setPortfolio, setAiMessages])

  // â”€â”€ BUY / SELL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleTrade = useCallback(async (action) => {
    if (isTradeLoading || isChartPaused || !runDataRef.current) return

    // Pause the chart immediately
    pauseChartRef.current?.()
    setIsChartPaused(true)
    setIsTradeLoading(true)

    const price = currentPrice

    // Compute new portfolio synchronously (no async state reads needed)
    const prev = portfolioRef.current
    let nextPortfolio = prev
    if (action === 'BUY') {
      const qty = Math.floor(prev.cash / price)
      if (qty > 0) {
        nextPortfolio = { cash: prev.cash - qty * price, shares: prev.shares + qty, value: prev.value }
      }
    } else {
      if (prev.shares > 0) {
        nextPortfolio = { cash: prev.cash + prev.shares * price, shares: 0, value: prev.value }
      }
    }
    setPortfolio(nextPortfolio)

    setAiMessages(prev => [
      ...prev,
      { role: 'user', text: `${action} @ ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(price)}` },
      { role: 'loading', text: 'AI is grading your move…' },
    ])

    const rd = runDataRef.current
    try {
      const res = await liveTrade({
        run_id:          rd.run_id,
        action,
        step:            currentStep,
        price,
        portfolio_value: nextPortfolio.value,
        market_state: {
          ticker:  rd.ticker,
          step:    currentStep,
          price,
          ...(rd.indicators?.[currentStep] ?? {}),
        },
      })

      const { grade, feedback, hint, proactive_hint } = res.data

      setAiMessages(prev => [
        ...prev.filter(m => m.role !== 'loading'),
        { role: 'ai', grade, text: feedback, hint },
        ...(proactive_hint ? [{ role: 'hint', text: proactive_hint }] : []),
      ])

      if (grade === '!!') {
        brilliantInRunRef.current += 1
        setIsBrilliant(true)
        setTimeout(() => setIsBrilliant(false), 2_400)
      }
    } catch {
      setAiMessages(prev => [
        ...prev.filter(m => m.role !== 'loading'),
        { role: 'ai', grade: '!', text: 'Good move. Remember to watch your risk.' },
      ])
    } finally {
      setIsTradeLoading(false)
    }
  }, [currentPrice, currentStep, isTradeLoading, isChartPaused, setPortfolio])

  // â”€â”€ Resume trading after AI grade â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleResume = useCallback(() => {
    setIsChartPaused(false)
    resumeChartRef.current?.()
  }, [])

  // â”€â”€ Level complete â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleLevelComplete = useCallback(async () => {
    setPhase('postmatch')
    // Read latest portfolio value from ref — not from stale closure
    const finalValue = portfolioRef.current.value
    const pnl = finalValue - INITIAL_CASH

    // Confetti gate: positive PnL AND at least 1 brilliant trade
    if (pnl > 0 && brilliantInRunRef.current > 0) {
      setShowConfetti(true)
      setTimeout(() => setShowConfetti(false), 6_000)
    }

    const rd = runDataRef.current
    if (!rd) return

    setAiMessages(prev => [...prev, { role: 'system', text: 'Run complete! Fetching analysis…' }])

    // Fire both API calls in parallel
    const [completionRes, analysisRes] = await Promise.allSettled([
      completeLevel(rd.run_id, USERNAME, finalValue),
      postMatchAnalysis(rd.run_id),
    ])

    // Update progression state from completion result
    if (completionRes.status === 'fulfilled') {
      const d = completionRes.value.data
      setXp(d.total_xp)
      setStreak(d.streak)
      setBadges(d.all_badges)
      if (d.badges_earned?.length > 0) {
        setAiMessages(prev => [
          ...prev,
          { role: 'system', text: `🏅 Badge earned: ${d.badges_earned.join(', ')}` },
        ])
      }
      // Refresh mastery in level select
      userStats(USERNAME).then(r => setUserProgress(r.data.progress)).catch(() => {})
    }

    // Set post-match data for the review panel
    if (analysisRes.status === 'fulfilled') {
      const d = analysisRes.value.data
      setPostMatchData(d)
      setAiMessages(prev => [...prev, { role: 'ai', text: d.analysis }])
    } else {
      setAiMessages(prev => [...prev, { role: 'ai', text: 'Great run! Review your key trades above.' }])
    }
  }, [])   // portfolioRef and runDataRef are stable — no stale closure

  const pnl    = portfolio.value - INITIAL_CASH
  const pnlPct = ((pnl / INITIAL_CASH) * 100).toFixed(2)

  return (
    <div className={`flex h-screen bg-arena text-white overflow-hidden ${riskScore > 85 ? 'danger-pulse' : ''}`}>
      {showConfetti && <ReactConfetti recycle={false} numberOfPieces={400} />}

      {/* â•â• Left panel — 60% â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <div className="flex flex-col w-[60%] border-r border-border overflow-hidden">
        {phase === 'select' && (
          <LevelSelect onSelect={handleSelectLevel} userProgress={userProgress} />
        )}
        {phase === 'story' && selectedLevel && (
          <StoryBoard level={selectedLevel} difficulty={selectedDiff} onStart={handleStartMission} />
        )}
        {phase === 'live' && runData && (
          <LiveChart
            candles={runData.candles}
            indicators={runData.indicators}
            isPlaying={!isChartPaused}
            tickMs={runData.tick_ms ?? 1000}
            onCandle={handleCandle}
            onComplete={handleLevelComplete}
            pauseRef={pauseChartRef}
            resumeRef={resumeChartRef}
          />
        )}
        {phase === 'postmatch' && runData && (
          <div className="flex flex-col h-full overflow-y-auto">
            {/* Keep frozen chart visible on top so user can review it */}
            <div className="h-[55%] shrink-0">
              <LiveChart
                candles={runData.candles}
                indicators={runData.indicators}
                isPlaying={false}
                tickMs={runData.tick_ms ?? 1000}
                onCandle={() => {}}
                onComplete={() => {}}
                pauseRef={{ current: null }}
                resumeRef={{ current: null }}
              />
            </div>
            {/* Key moments review panel below */}
            {postMatchData && (
              <PostMatchPanel
                keyMoments={postMatchData.key_moments}
                onPlayAgain={() => setPhase('select')}
              />
            )}
            {!postMatchData && (
              <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
                Loading analysis…
              </div>
            )}
          </div>
        )}
      </div>

      {/* â•â• Right sidebar — 40% â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <div className="flex flex-col w-[40%] overflow-y-auto">
        <UserStats
          xp={xp}
          streak={streak}
          badges={badges}
          portfolio={portfolio}
          pnl={pnl}
          pnlPct={pnlPct}
          isBrilliant={isBrilliant}
          ticker={runData?.ticker}
          userProgress={userProgress}
          xpThresholds={XP_THRESHOLDS}
        />
        <RiskMeter score={riskScore} />
        <CopilotChat messages={aiMessages} />
        <TradingDesk
          onTrade={handleTrade}
          onResume={handleResume}
          isLoading={isTradeLoading}
          isPaused={isChartPaused}
          phase={phase}
          currentPrice={currentPrice}
          portfolio={portfolio}
        />
      </div>
    </div>
  )
}
