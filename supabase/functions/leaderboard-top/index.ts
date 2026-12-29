import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, isValidUuid, jsonResponse } from '../_shared/security.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const url = new URL(req.url)
  const gameSlug = url.searchParams.get('game') || ''
  const period = url.searchParams.get('period') || 'all'
  const playerId = url.searchParams.get('playerId')
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 10)))

  if (gameSlug !== 'fruit-merge' && gameSlug !== 'block-puzzle') {
    return jsonResponse({ error: 'Invalid game parameter' }, 400)
  }
  if (!['daily', 'weekly', 'all'].includes(period)) {
    return jsonResponse({ error: 'Invalid period parameter' }, 400)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const supabase = createClient(supabaseUrl, serviceKey)

  const { data, error } = await supabase.rpc('get_leaderboard_rankings', {
    p_game_slug: gameSlug,
    p_period: period,
    p_player_id: isValidUuid(playerId) ? playerId : null,
    p_limit: limit,
  })

  if (error) {
    return jsonResponse({ error: 'Failed to load rankings' }, 500)
  }

  return jsonResponse(data)
})
