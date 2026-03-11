import React, { useEffect, useRef } from 'react'
import { Bot, User, AlertCircle, Loader2 } from 'lucide-react'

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

export default function CopilotChat({ messages }) {
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-panel border-b border-border">
      {/* Header */}
      <div className="px-4 py-2 border-b border-border flex items-center gap-2 shrink-0">
        <Bot size={14} className="text-accent" />
        <span className="text-xs uppercase tracking-widest text-gray-400">AI Copilot</span>
      </div>

      {/* Message feed */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 min-h-[120px] max-h-72">
        {messages.map((msg, i) => {
          // Spinner while waiting
          if (msg.role === 'loading') {
            return (
              <div key={i} className="flex items-center gap-2 text-sm text-gray-400">
                <Loader2 size={13} className="animate-spin shrink-0" />
                <span>{msg.text}</span>
              </div>
            )
          }

          // User trade action (right-aligned)
          if (msg.role === 'user') {
            return (
              <div key={i} className="flex items-center gap-2 self-end">
                <span className="bg-accent/20 text-accent text-sm px-3 py-1.5 rounded-xl font-mono">
                  {msg.text}
                </span>
                <User size={13} className="text-accent shrink-0" />
              </div>
            )
          }

          // Error
          if (msg.role === 'error') {
            return (
              <div key={i} className="flex items-start gap-2 text-red-400 text-sm">
                <AlertCircle size={13} className="shrink-0 mt-0.5" />
                <span>{msg.text}</span>
              </div>
            )
          }

          // Proactive hint (SMA crossover alert or backend contextual hint)
          if (msg.role === 'hint') {
            return (
              <div key={i} className="flex items-start gap-2 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3">
                <span className="text-yellow-400 shrink-0 mt-0.5 text-sm">💡</span>
                <span className="text-sm text-yellow-200 leading-relaxed">{msg.text}</span>
              </div>
            )
          }

          // AI / system messages
          return (
            <div key={i} className="flex items-start gap-2">
              <Bot size={13} className="text-accent mt-0.5 shrink-0" />
              <div className="flex flex-col gap-1">
                {msg.grade && (
                  <span className={`grade-badge text-xs font-bold px-2 py-0.5 rounded border w-fit ${GRADE_STYLE[msg.grade] ?? ''}`}>
                    {GRADE_LABEL[msg.grade] ?? msg.grade}
                  </span>
                )}
                <span className="text-sm text-gray-300 leading-relaxed">{msg.text}</span>
                {msg.hint && (
                  <span className="text-xs text-gray-500 italic border-l-2 border-gray-600 pl-2 mt-0.5">
                    💡 {msg.hint}
                  </span>
                )}
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
    </div>
  )
}
