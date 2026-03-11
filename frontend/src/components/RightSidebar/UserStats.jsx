import React from 'react'
import { Zap, Flame, TrendingUp, TrendingDown, Star, Shield, Award } from 'lucide-react'

const BADGE_META = {
  first_green:     { icon: '🌱', label: 'First Green Trade' },
  three_brilliant: { icon: '⭐', label: 'Hat Trick !! (3× Brilliant)' },
  no_blunders:     { icon: '🛡️', label: 'Clean Sheet (no blunders)' },
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

/**
 * Compute which XP player-level the user is at and how far through the
 * current threshold they are (0-1).
 */
function xpProgress(xp, thresholds) {
  let level = 0
  for (let i = 1; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) level = i
    else break
  }
  const floor = thresholds[level] ?? 0
  const ceil  = thresholds[level + 1] ?? floor + 1
  const pct   = Math.min(((xp - floor) / (ceil - floor)) * 100, 100)
  return { level, pct: Math.round(pct), next: ceil }
}

/**
 * Find the level with the lowest mastery so we can surface a hint.
 */
function lowestMastery(userProgress) {
  if (!userProgress?.length) return null
  return userProgress.reduce((a, b) => (a.mastery_score < b.mastery_score ? a : b))
}

export default function UserStats({
  xp,
  streak,
  badges,
  portfolio,
  pnl,
  pnlPct,
  isBrilliant,
  ticker,
  userProgress,
  xpThresholds,
}) {
  const isProfit = pnl >= 0
  const { level: playerLevel, pct: xpPct, next: xpNext } = xpProgress(
    xp,
    xpThresholds ?? [0, 100, 250, 500, 1000, 2000],
  )

  const weakLevel = lowestMastery(userProgress)

  return (
    <div className={`bg-panel border-b border-border p-4 ${isBrilliant ? 'brilliant-pulse' : ''}`}>
      {/* Row 1: ticker + streak */}
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-orange-500/10 text-orange-400 px-2.5 py-1 rounded-full text-sm font-semibold">
            <Flame size={13} />
            <span>Day {streak}</span>
          </div>
          {streak >= 3 && (
            <span className="text-xs text-orange-400">🔥 don't break the chain</span>
          )}
        </div>
        {ticker && (
          <span className="text-xs font-mono bg-panel border border-border px-2 py-1 rounded text-gray-400">
            {ticker}
          </span>
        )}
      </div>

      {/* Row 2: XP bar */}
      <div className="mb-3">
        <div className="flex justify-between items-baseline mb-1">
          <div className="flex items-center gap-1.5 text-accent text-sm font-semibold">
            <Zap size={13} />
            <span>Lv.{playerLevel}</span>
            <span className="text-gray-500 font-normal text-xs">{xp.toLocaleString()} XP</span>
          </div>
          <span className="text-xs text-gray-500">â†’ {xpNext.toLocaleString()} XP</span>
        </div>
        <div className="w-full bg-gray-800 rounded-full h-2 overflow-hidden">
          <div
            className="h-full bg-accent rounded-full transition-all duration-700"
            style={{ width: `${xpPct}%` }}
          />
        </div>
      </div>

      {/* Row 3: portfolio stats */}
      <div className="flex gap-5 mb-3">
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-wider mb-0.5">Portfolio</div>
          <div className="text-xl font-bold font-mono">
            {inr.format(portfolio.value)}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-wider mb-0.5">P&amp;L</div>
          <div className={`text-xl font-bold font-mono flex items-center gap-1 ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
            {isProfit ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
            {isProfit ? '+' : ''}{pnlPct}%
          </div>
        </div>
        {portfolio.shares > 0 && (
          <div>
            <div className="text-xs text-gray-500 uppercase tracking-wider mb-0.5">Shares</div>
            <div className="text-xl font-bold font-mono">{portfolio.shares}</div>
          </div>
        )}
      </div>

      {/* Row 4: badges */}
      {badges?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {badges.map(id => {
            const meta = BADGE_META[id]
            if (!meta) return null
            return (
              <span
                key={id}
                title={meta.label}
                className="text-base cursor-default"
                role="img"
                aria-label={meta.label}
              >
                {meta.icon}
              </span>
            )
          })}
        </div>
      )}

      {/* Row 5: mastery hint */}
      {weakLevel && weakLevel.mastery_score < 60 && (
        <div className="border border-yellow-500/30 bg-yellow-500/5 rounded-lg px-3 py-2 text-xs text-yellow-400">
          💡 Focus on <strong>Lv.{weakLevel.level_id}</strong> — mastery is{' '}
          {Math.round(weakLevel.mastery_score)}%. Keep practising to unlock the next tier.
        </div>
      )}
    </div>
  )
}
