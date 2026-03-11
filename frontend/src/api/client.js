import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const startLevel   = (levelId, username, difficulty = 'normal') =>
  api.post('/start-level', { level_id: levelId, username, difficulty })

export const liveTrade    = (payload) =>
  api.post('/live-trade', payload)

export const completeLevel = (runId, username, finalPortfolioValue) =>
  api.post('/complete-level', {
    run_id: runId,
    username,
    final_portfolio_value: finalPortfolioValue,
  })

export const askTutor     = (params) =>
  api.get('/ask-tutor', { params })

export const postMatchAnalysis = (runId) =>
  api.get('/post-match-analysis', { params: { run_id: runId } })

export const userStats    = (username) =>
  api.get('/user-stats', { params: { username } })

export const leaderboard  = (limit = 10) =>
  api.get('/leaderboard', { params: { limit } })
