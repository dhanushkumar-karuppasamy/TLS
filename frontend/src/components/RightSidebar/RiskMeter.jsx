import React from 'react'
import { AlertTriangle } from 'lucide-react'

export default function RiskMeter({ score }) {
  const pct   = Math.min(100, Math.max(0, Math.round(score)))
  const color = pct < 40 ? '#3fb950' : pct < 70 ? '#d29922' : '#f85149'
  const label = pct < 40 ? 'LOW' : pct < 70 ? 'MEDIUM' : 'HIGH'

  return (
    <div className="bg-panel border-b border-border px-4 py-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs text-gray-400 uppercase tracking-widest">
          <AlertTriangle size={13} />
          Risk Meter
        </div>
        <span className="text-xs font-bold tabular-nums" style={{ color }}>
          {label} ({pct})
        </span>
      </div>
      <div className="w-full bg-gray-800 rounded-full h-2.5 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  )
}
