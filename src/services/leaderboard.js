const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

const STORAGE_PLAYER_ID = 'arcadeGlobalPlayerId'
const STORAGE_PLAYER_NAME = 'arcadeGlobalPlayerName'
const REQUEST_TIMEOUT_MS = 4500

function readStorage(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function isLeaderboardConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

export function getPlayerId() {
  let id = readStorage(STORAGE_PLAYER_ID)
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    id = generateUuid()
    writeStorage(STORAGE_PLAYER_ID, id)
  }
  return id
}

export function getPlayerName() {
  return (readStorage(STORAGE_PLAYER_NAME) || '').trim()
}

export function setPlayerName(name) {
  const cleaned = String(name || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)
  if (cleaned.length >= 2) {
    writeStorage(STORAGE_PLAYER_NAME, cleaned)
    return cleaned
  }
  return null
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        ...(options.headers || {}),
      },
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`)
    }
    return data
  } finally {
    clearTimeout(timer)
  }
}

export class LeaderboardClient {
  constructor(gameSlug) {
    this.gameSlug = gameSlug
    this.activeSession = null
    this.sessionPromise = null
  }

  startSession() {
    if (!isLeaderboardConfigured()) return Promise.resolve(null)

    const playerId = getPlayerId()
    const displayName = getPlayerName() || 'Player'

    this.activeSession = null
    this.sessionPromise = fetchWithTimeout(`${SUPABASE_URL}/functions/v1/session-start`, {
      method: 'POST',
      body: JSON.stringify({
        playerId,
        gameSlug: this.gameSlug,
        displayName,
      }),
    })
      .then((data) => {
        this.activeSession = data
        return data
      })
      .catch(() => {
        this.activeSession = null
        return null
      })

    return this.sessionPromise
  }

  async submitScore({ score, metadata = {}, displayName }) {
    if (!isLeaderboardConfigured()) {
      return { ok: false, reason: 'unconfigured' }
    }

    const validName = setPlayerName(displayName || getPlayerName())
    if (!validName) {
      return { ok: false, reason: 'name_required' }
    }

    if (!this.activeSession && this.sessionPromise) {
      await this.sessionPromise
    }
    if (!this.activeSession?.sessionId || !this.activeSession?.token) {
      return { ok: false, reason: 'no_session' }
    }

    const session = this.activeSession
    this.activeSession = null // Prevent duplicate submissions for the same run

    try {
      const result = await fetchWithTimeout(`${SUPABASE_URL}/functions/v1/leaderboard-submit`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: session.sessionId,
          token: session.token,
          playerId: getPlayerId(),
          gameSlug: this.gameSlug,
          displayName: validName,
          score,
          metadata,
        }),
      })
      return { ok: true, ...result }
    } catch (err) {
      return { ok: false, reason: 'network_error', message: err.message }
    }
  }

  async fetchRankings(period = 'all', limit = 10) {
    if (!isLeaderboardConfigured()) {
      return { configured: false, offline: false, period, top: [], playerBest: null }
    }

    const params = new URLSearchParams({
      game: this.gameSlug,
      period,
      playerId: getPlayerId(),
      limit: String(limit),
    })

    try {
      const data = await fetchWithTimeout(
        `${SUPABASE_URL}/functions/v1/leaderboard-top?${params.toString()}`,
        { method: 'GET' }
      )
      return {
        configured: true,
        offline: false,
        period,
        top: Array.isArray(data.top) ? data.top : [],
        playerBest: data.playerBest || null,
      }
    } catch {
      return { configured: true, offline: true, period, top: [], playerBest: null }
    }
  }
}
