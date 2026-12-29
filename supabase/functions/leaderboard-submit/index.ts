import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, isValidUuid, jsonResponse, sanitizeDisplayName, verifySessionToken } from '../_shared/security.ts'

// Fruit Merge evolution points table (levels 1..10)
const FRUIT_POINTS: Record<number, number> = {
  1: 4,
  2: 8,
  3: 12,
  4: 18,
  5: 26,
  6: 36,
  7: 48,
  8: 62,
  9: 80,
  10: 120,
}

function validateFruitMergeRun(score: number, durationMs: number, metadata: Record<string, unknown>): string | null {
  const dropsCount = Number(metadata?.dropsCount ?? 0)
  const mergesByLevel = (metadata?.mergesByLevel ?? {}) as Record<string, unknown>

  if (!Number.isFinite(dropsCount) || dropsCount < 0) return 'Invalid dropsCount'
  if (score > 0 && dropsCount < 2) return 'Implausible dropsCount'
  if (score > 0 && durationMs < Math.max(1500, dropsCount * 350)) return 'Implausible run duration'

  let expectedScore = 0
  for (const [lvlStr, countRaw] of Object.entries(mergesByLevel)) {
    const lvl = Number(lvlStr)
    const count = Number(countRaw)
    if (!Number.isInteger(lvl) || lvl < 1 || lvl > 10 || !Number.isInteger(count) || count < 0) {
      return 'Invalid merge telemetry'
    }
    expectedScore += (FRUIT_POINTS[lvl] ?? 0) * count
  }

  if (expectedScore !== score) {
    return 'Score mismatch with merge telemetry'
  }
  return null
}

function validateBlockPuzzleRun(score: number, durationMs: number, metadata: Record<string, unknown>): string | null {
  const placementsCount = Number(metadata?.placementsCount ?? 0)
  const linesCleared = Number(metadata?.linesCleared ?? 0)

  if (!Number.isFinite(placementsCount) || placementsCount < 0) return 'Invalid placementsCount'
  if (!Number.isFinite(linesCleared) || linesCleared < 0) return 'Invalid linesCleared'
  if (score > 0 && placementsCount < 1) return 'Implausible placementsCount'
  if (score > 0 && durationMs < 1500) return 'Implausible run duration'

  // Upper bound sanity check: max ~6 cells per placement + ~300 pts per cleared line
  const maxPlausible = placementsCount * 6 + linesCleared * 120 + 500
  if (score > maxPlausible) {
    return 'Score exceeds plausible telemetry bounds'
  }
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    const body = await req.json()
    const { sessionId, token, playerId, gameSlug, displayName, score, metadata } = body ?? {}

    if (!isValidUuid(sessionId) || !isValidUuid(playerId)) {
      return jsonResponse({ error: 'Invalid identifiers' }, 400)
    }
    if (gameSlug !== 'fruit-merge' && gameSlug !== 'block-puzzle') {
      return jsonResponse({ error: 'Invalid gameSlug' }, 400)
    }

    const safeName = sanitizeDisplayName(displayName)
    if (!safeName) {
      return jsonResponse({ error: 'Display name must be 2–16 valid characters' }, 400)
    }

    const numericScore = Number(score)
    if (!Number.isInteger(numericScore) || numericScore < 0 || numericScore > 500000) {
      return jsonResponse({ error: 'Invalid score' }, 400)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const hmacSecret = Deno.env.get('LEADERBOARD_HMAC_SECRET') || serviceKey
    const supabase = createClient(supabaseUrl, serviceKey)

    const { data: session, error: sessErr } = await supabase
      .from('game_sessions')
      .select('id, player_id, game_slug, nonce, started_at, status')
      .eq('id', sessionId)
      .single()

    if (sessErr || !session) {
      return jsonResponse({ error: 'Session not found' }, 404)
    }
    if (session.player_id !== playerId || session.game_slug !== gameSlug) {
      return jsonResponse({ error: 'Session mismatch' }, 403)
    }
    if (session.status !== 'active') {
      return jsonResponse({ error: 'Score already submitted for this session' }, 409)
    }

    const validToken = await verifySessionToken(
      `${session.id}:${playerId}:${gameSlug}:${session.nonce}`,
      token,
      hmacSecret
    )
    if (!validToken) {
      return jsonResponse({ error: 'Invalid session token' }, 403)
    }

    const durationMs = Math.max(0, Date.now() - new Date(session.started_at).getTime())
    const metaObj = (metadata && typeof metadata === 'object' ? metadata : {}) as Record<string, unknown>

    const validationError =
      gameSlug === 'fruit-merge'
        ? validateFruitMergeRun(numericScore, durationMs, metaObj)
        : validateBlockPuzzleRun(numericScore, durationMs, metaObj)

    if (validationError) {
      await supabase
        .from('game_sessions')
        .update({ status: 'rejected', submitted_at: new Date().toISOString() })
        .eq('id', sessionId)
      return jsonResponse({ error: validationError }, 422)
    }

    // Update player display name
    await supabase
      .from('players')
      .update({ display_name: safeName, updated_at: new Date().toISOString() })
      .eq('id', playerId)

    // Mark session submitted atomically
    const { data: updatedSession, error: lockErr } = await supabase
      .from('game_sessions')
      .update({ status: 'submitted', submitted_at: new Date().toISOString() })
      .eq('id', sessionId)
      .eq('status', 'active')
      .select('id')
      .single()

    if (lockErr || !updatedSession) {
      return jsonResponse({ error: 'Duplicate submission blocked' }, 409)
    }

    const { error: insertErr } = await supabase.from('leaderboard_scores').insert({
      game_slug: gameSlug,
      player_id: playerId,
      session_id: sessionId,
      display_name: safeName,
      score: numericScore,
      metadata: { ...metaObj, durationMs },
    })

    if (insertErr) {
      return jsonResponse({ error: 'Failed to save score' }, 500)
    }

    return jsonResponse({ ok: true, score: numericScore, displayName: safeName })
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400)
  }
})
