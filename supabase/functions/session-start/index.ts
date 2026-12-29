import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, isValidUuid, jsonResponse, sanitizeDisplayName, signSessionToken } from '../_shared/security.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    const body = await req.json()
    const { playerId, gameSlug, displayName } = body ?? {}

    if (!isValidUuid(playerId)) {
      return jsonResponse({ error: 'Invalid playerId' }, 400)
    }
    if (gameSlug !== 'fruit-merge' && gameSlug !== 'block-puzzle') {
      return jsonResponse({ error: 'Invalid gameSlug' }, 400)
    }

    const safeName = sanitizeDisplayName(displayName) || 'Player'
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const hmacSecret = Deno.env.get('LEADERBOARD_HMAC_SECRET') || serviceKey

    const supabase = createClient(supabaseUrl, serviceKey)

    // Ensure player profile exists
    const { error: playerErr } = await supabase.from('players').upsert(
      {
        id: playerId,
        display_name: safeName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    if (playerErr) {
      return jsonResponse({ error: 'Failed to register player' }, 500)
    }

    const nonce = crypto.randomUUID()
    const { data: session, error: sessErr } = await supabase
      .from('game_sessions')
      .insert({
        player_id: playerId,
        game_slug: gameSlug,
        nonce,
        status: 'active',
      })
      .select('id, started_at')
      .single()

    if (sessErr || !session) {
      return jsonResponse({ error: 'Failed to create session' }, 500)
    }

    const token = await signSessionToken(`${session.id}:${playerId}:${gameSlug}:${nonce}`, hmacSecret)
    return jsonResponse({
      sessionId: session.id,
      token,
      startedAt: session.started_at,
    })
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400)
  }
})
