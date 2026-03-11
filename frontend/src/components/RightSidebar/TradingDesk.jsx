import React from 'react'
import { TrendingUp, TrendingDown, Play, Loader2 } from 'lucide-react'

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

/**
 * TradingDesk
 *
 * While the chart is playing: shows BUY / SELL buttons.
 * After a trade (isPaused=true): shows a loading spinner while the AI grades,
 * then switches to a "Resume Trading" button.
 *
 * The BUY button is disabled if the user has no cash left.
 * The SELL button is disabled if the user holds no shares.
 */
export default function TradingDesk({
  onTrade,
  onResume,
  isLoading,
  isPaused,
  phase,
  currentPrice,
  portfolio,
}) {
  const active   = phase === 'live' && currentPrice != null
  const canBuy   = active && !isPaused && portfolio.cash  >= (currentPrice ?? 0)
  const canSell  = active && !isPaused && portfolio.shares > 0

  return (
    <div className="bg-panel p-4 shrink-0">
      {/* Header row */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs uppercase tracking-widest text-gray-400">Trading Desk</span>
        {currentPrice != null && (
          <span className="font-mono text-sm text-gray-300">
            {inr.format(currentPrice)}
          </span>
        )}
      </div>

      {/* ── Paused state ─────────────────────────────────────────────────── */}
      {isPaused ? (
        isLoading ? (
          <div className="flex items-center justify-center gap-2 py-5 text-gray-400">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-sm">AI is rating your move…</span>
          </div>
        ) : (
          <button
            onClick={onResume}
            className="w-full bg-accent text-black font-bold py-3 rounded-xl hover:brightness-110
                       transition-all flex items-center justify-center gap-2"
          >
            <Play size={17} /> Resume Trading
          </button>
        )
      ) : (
        /* ── Playing state: BUY / SELL ──────────────────────────────────── */
        <div className="flex gap-3">
          <button
            onClick={() => onTrade('BUY')}
            disabled={!canBuy}
            className="flex-1 bg-green-600 hover:bg-green-500 disabled:opacity-30
                       disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl
                       transition-colors flex items-center justify-center gap-2 text-lg"
          >
            <TrendingUp size={20} /> BUY
          </button>
          <button
            onClick={() => onTrade('SELL')}
            disabled={!canSell}
            className="flex-1 bg-red-600 hover:bg-red-500 disabled:opacity-30
                       disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl
                       transition-colors flex items-center justify-center gap-2 text-lg"
          >
            <TrendingDown size={20} /> SELL
          </button>
        </div>
      )}

      {/* Mini portfolio summary */}
      <div className="mt-3 flex gap-4 text-xs text-gray-500">
        <span>Cash: <span className="text-white font-mono">{inr.format(portfolio.cash)}</span></span>
        <span>Shares: <span className="text-white font-mono">{portfolio.shares}</span></span>
      </div>
    </div>
  )
}
