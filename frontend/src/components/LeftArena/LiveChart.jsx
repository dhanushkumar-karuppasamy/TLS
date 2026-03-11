import React, { useEffect, useRef, useCallback } from 'react'
import { createChart, CrosshairMode } from 'lightweight-charts'

/**
 * LiveChart
 *
 * Props
 * â”€â”€â”€â”€â”€
 * candles     â€“ array of { time (unix), open, high, low, close, volume }
 * indicators  â€“ parallel array of { sma20, sma50, bb_up, bb_low, risk_score }
 * isPlaying   â€“ boolean; toggled by App on BUY/SELL intercept
 * tickMs      â€“ milliseconds per candle (from difficulty setting; default 1000)
 * onCandle    â€“ (candle, stepIndex) called after each candle is revealed
 * onComplete  â€“ () called when every candle has been revealed
 * pauseRef    â€“ mutable ref; App writes stopTimer here for imperative pause
 * resumeRef   â€“ mutable ref; App writes startTimer here for imperative resume
 */
export default function LiveChart({
  candles,
  indicators,
  isPlaying,
  tickMs = 1000,
  onCandle,
  onComplete,
  pauseRef,
  resumeRef,
}) {
  const containerRef = useRef(null)
  const chartRef     = useRef(null)
  const candleRef    = useRef(null)
  const sma20Ref     = useRef(null)
  const sma50Ref     = useRef(null)
  const bbUpRef      = useRef(null)
  const bbLowRef     = useRef(null)

  const stepRef      = useRef(0)
  const timerRef     = useRef(null)

  // â”€â”€ Stable refs for all values read inside the interval callback â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // This prevents the interval from closing over stale values â€” the key fix
  // for the onComplete bug (handleLevelComplete was stale because portfolio
  // was in its useCallback deps, changing every render).
  const isPlayingRef  = useRef(isPlaying)
  const onCandleRef   = useRef(onCandle)
  const onCompleteRef = useRef(onComplete)
  const candlesRef    = useRef(candles)
  const indicatorsRef = useRef(indicators)
  const tickMsRef     = useRef(tickMs)

  useEffect(() => { isPlayingRef.current  = isPlaying  }, [isPlaying])
  useEffect(() => { onCandleRef.current   = onCandle   }, [onCandle])
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])
  useEffect(() => { candlesRef.current    = candles    }, [candles])
  useEffect(() => { indicatorsRef.current = indicators }, [indicators])
  useEffect(() => { tickMsRef.current     = tickMs     }, [tickMs])

  // â”€â”€ Timer controls â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const startTimer = useCallback(() => {
    stopTimer()
    timerRef.current = setInterval(() => {
      if (!isPlayingRef.current) return   // paused â€” skip tick, keep interval alive

      const step = stepRef.current
      const cs   = candlesRef.current
      if (!cs || step >= cs.length) {
        stopTimer()
        onCompleteRef.current?.()
        return
      }

      const raw = cs[step]
      candleRef.current?.update({
        time: raw.time, open: raw.open, high: raw.high, low: raw.low, close: raw.close,
      })

      const ind = indicatorsRef.current?.[step]
      if (ind) {
        if (ind.sma20  != null) sma20Ref.current?.update({ time: raw.time, value: ind.sma20  })
        if (ind.sma50  != null) sma50Ref.current?.update({ time: raw.time, value: ind.sma50  })
        if (ind.bb_up  != null) bbUpRef.current?.update({  time: raw.time, value: ind.bb_up  })
        if (ind.bb_low != null) bbLowRef.current?.update({ time: raw.time, value: ind.bb_low })
      }

      onCandleRef.current?.(raw, step)
      stepRef.current += 1
    }, tickMsRef.current)
  }, [stopTimer])  // no candles/indicators/callbacks in deps â€” all read via refs

  // Expose imperative controls to parent
  useEffect(() => {
    if (pauseRef)  pauseRef.current  = stopTimer
    if (resumeRef) resumeRef.current = startTimer
  }, [pauseRef, resumeRef, stopTimer, startTimer])

  // â”€â”€ Chart initialisation (runs once) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  useEffect(() => {
    if (!containerRef.current || chartRef.current) return

    const chart = createChart(containerRef.current, {
      layout:          { background: { color: '#0d1117' }, textColor: '#e6edf3' },
      grid:            { vertLines: { color: '#21262d' }, horzLines: { color: '#21262d' } },
      crosshair:       { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#30363d' },
      timeScale:       { borderColor: '#30363d', timeVisible: true },
      width:  containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
    })

    candleRef.current = chart.addCandlestickSeries({
      upColor: '#3fb950', downColor: '#f85149',
      borderVisible: false,
      wickUpColor: '#3fb950', wickDownColor: '#f85149',
    })
    sma20Ref.current = chart.addLineSeries({ color: '#f59e0b', lineWidth: 2, title: 'SMA20' })
    sma50Ref.current = chart.addLineSeries({ color: '#818cf8', lineWidth: 2, title: 'SMA50' })
    bbUpRef.current  = chart.addLineSeries({ color: '#6e7681', lineWidth: 1, lineStyle: 2, title: 'BB↑' })
    bbLowRef.current = chart.addLineSeries({ color: '#6e7681', lineWidth: 1, lineStyle: 2, title: 'BB↓' })
    chartRef.current = chart

    const ro = new ResizeObserver(() => {
      if (!containerRef.current) return
      chart.applyOptions({
        width:  containerRef.current.clientWidth,
        height: containerRef.current.clientHeight,
      })
    })
    ro.observe(containerRef.current)

    return () => {
      ro.disconnect()
      stopTimer()
      chart.remove()
      // Null all series refs so any lingering interval tick doesn't call
      // .update() on a removed series (which throws).
      chartRef.current  = null
      candleRef.current = null
      sma20Ref.current  = null
      sma50Ref.current  = null
      bbUpRef.current   = null
      bbLowRef.current  = null
    }
  }, [stopTimer])

  // â”€â”€ Start auto-play when a fresh candle dataset arrives â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  useEffect(() => {
    if (!candles?.length || !chartRef.current) return
    stepRef.current = 0
    startTimer()
    return () => stopTimer()
  }, [candles, startTimer, stopTimer])

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2 flex items-center gap-3 bg-panel border-b border-border shrink-0">
        <span className="text-xs text-gray-400 uppercase tracking-widest">Live Chart</span>
        <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-green-500 animate-pulse' : 'bg-yellow-400'}`} />
        <span className="text-xs text-gray-500">
          {isPlaying ? `Playing (${tickMs}ms/candle)` : 'Paused — waiting for you'}
        </span>
      </div>
      <div ref={containerRef} className="flex-1" />
    </div>
  )
}
