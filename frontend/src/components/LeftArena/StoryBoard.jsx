import React from 'react'
import { BookOpen } from 'lucide-react'

const LEVEL_STORIES = {
  1: {
    title: 'Level 1: Riding the Wave',
    emoji: '🌊',
    story:
      "Stocks move in trends, like ocean waves. The Yellow line (SMA20) is the short-term wave. The Blue line (SMA50) is the deep ocean current. When Yellow crosses ABOVE Blue, a massive wave is forming. That's your signal to BUY!",
    tips: [
      { icon: '🟡', text: 'Yellow Line = SMA20 — the fast, short-term wave' },
      { icon: '🔵', text: 'Blue Line = SMA50 — the slow, deep ocean current' },
      { icon: '⚡', text: 'Yellow crosses ABOVE Blue → Golden Cross → BUY!' },
    ],
  },
  2: {
    title: 'Level 2: Reading the Squeeze',
    emoji: '📊',
    story:
      "Bollinger Bands are like pressure bands on a coiled spring. When the bands narrow into a squeeze, a big explosive move is building up. Watch for the price to break out with force — that's your entry signal!",
    tips: [
      { icon: '↑', text: 'Upper Band = price resistance zone' },
      { icon: '↓', text: 'Lower Band = price support / potential bounce' },
      { icon: '⚡', text: 'Bands narrow then expand = breakout incoming!' },
    ],
  },
  3: {
    title: 'Level 3: Follow the Volume',
    emoji: '📣',
    story:
      "Price without volume is just noise. A price surge on high volume confirms real buying power behind the move. A rally on low volume? That's often a trap. Volume is the lie detector of the market.",
    tips: [
      { icon: '🟢', text: 'High volume + rising price = strong, confirmed trend' },
      { icon: '🔴', text: 'Low volume rally = weak signal, possible reversal ahead' },
      { icon: '🚀', text: 'Volume spike + price breakout = ride the momentum!' },
    ],
  },
}

export default function StoryBoard({ level, onStart }) {
  const content = LEVEL_STORIES[level.id] ?? LEVEL_STORIES[1]

  return (
    <div className="flex flex-col h-full justify-center items-center p-10 gap-8 overflow-y-auto">
      {/* Header badge */}
      <div className="flex items-center gap-2 text-accent">
        <BookOpen size={16} />
        <span className="text-xs font-medium uppercase tracking-widest">Mission Briefing</span>
      </div>

      {/* Hero: emoji + title */}
      <div className="text-center">
        <div className="text-7xl mb-4 drop-shadow-lg">{content.emoji}</div>
        <h1 className="text-3xl font-bold text-white tracking-tight">{content.title}</h1>
      </div>

      {/* Story card */}
      <div className="bg-panel border border-accent/30 rounded-2xl p-6 max-w-lg w-full shadow-xl">
        <p className="text-gray-200 text-base leading-relaxed text-center">{content.story}</p>
      </div>

      {/* Tip chips */}
      <div className="flex flex-col gap-3 w-full max-w-lg">
        {content.tips.map((tip, i) => (
          <div
            key={i}
            className="flex items-center gap-3 bg-panel/60 border border-border rounded-xl px-4 py-3"
          >
            <span className="text-xl w-8 text-center shrink-0">{tip.icon}</span>
            <span className="text-sm text-gray-300">{tip.text}</span>
          </div>
        ))}
      </div>

      {/* Giant CTA button */}
      <button
        onClick={onStart}
        className="bg-accent text-black font-bold text-xl px-12 py-4 rounded-2xl
                   hover:brightness-110 hover:scale-105 active:scale-100
                   transition-all duration-150 flex items-center gap-3
                   shadow-2xl shadow-accent/30 mt-2"
      >
        🚀 Start Live Mission
      </button>
    </div>
  )
}
