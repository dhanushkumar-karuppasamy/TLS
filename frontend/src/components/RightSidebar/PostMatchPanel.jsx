import React from 'react'
import { TrendingUp, TrendingDown, RotateCcw } from 'lucide-react'

const GRADE_STYLE = {
  '!!': 'bg-yellow-500/20 border-yellow-500 text-yellow-300',
  '!':  'bg-green-500/20  border-green-500  text-green-300',
  '?':  'bg-orange-500/20 border-orange-500 text-orange-300',
  '??': 'bg-red-500/20    border-red-500    text-red-300',
}

const GRADE_LABEL = {
  '!!': '!! Brilliant',
  '!':  '! Good',
  '?':  '? Questionable',
  '??': '?? Blunder',
}

/**
 * PostMatchPanel
 *
 * Renders a "Key Moments" review card for each important trade and a
 * "Play Again" CTA.  Displayed in the left panel below the frozen chart
 * once the level is complete.
 */
export default function PostMatchPanel({ keyMoments, onPlayAgain }) {
  if (!keyMoments?.length) return null

  return (
    <div className="border-t border-border bg-panel p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-widest text-gray-400">
          Key Moments
        </h3>
        <button
          onClick={onPlayAgain}
          className="flex items-center gap-1.5 text-xs text-accent border border-accent/50
                     px-3 py-1.5 rounded-lg hover:bg-accent/10 transition-colors"
        >
          <RotateCcw size={12} /> Play Again
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {keyMoments.map((trade, i) => (
          <div
            key={trade.trade_id ?? i}
            className="bg-arena border border-border rounded-xl p-3 flex flex-col gap-1.5"
          >
            {/* Header row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {trade.action === 'BUY'
                  ? <TrendingUp  size={14} className="text-green-400" />
                  : <TrendingDown size={14} className="text-red-400" />}
                <span className={`font-bold text-sm ${trade.action === 'BUY' ? 'text-green-400' : 'text-red-400'}`}>
                  {trade.action}
                </span>
                <span className="text-gray-400 text-xs font-mono">
                  @ ${Number(trade.price).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Step {trade.step}</span>
                {trade.ai_grade && (
                  <span className={`text-xs font-bold px-2 py-0.5 rounded border ${GRADE_STYLE[trade.ai_grade] ?? ''}`}>
                    {GRADE_LABEL[trade.ai_grade] ?? trade.ai_grade}
                  </span>
                )}
              </div>
            </div>

            {/* AI reasoning */}
            {trade.ai_reason && (
              <p className="text-xs text-gray-400 leading-relaxed">{trade.ai_reason}</p>
            )}

            {/* Portfolio value at this point */}
            <div className="text-xs text-gray-600 font-mono">
              Portfolio at trade: ${Number(trade.portfolio_value).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
