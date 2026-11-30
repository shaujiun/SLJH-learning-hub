import { requireSupabase } from '../lib/supabase.js'

const supportedGames = new Set(['word-grid', 'number-grid', 'news-crossword', 'idiom-word-grid'])

function normalizeIdentity(gameCode, puzzleId) {
  const normalizedGameCode = String(gameCode || '').trim()
  const normalizedPuzzleId = String(puzzleId || '').trim()
  if (!supportedGames.has(normalizedGameCode)) throw new Error('不支援的益智遊戲代碼。')
  if (!normalizedPuzzleId) throw new Error('缺少題目識別碼。')
  return { gameCode: normalizedGameCode, puzzleId: normalizedPuzzleId }
}

async function currentUserId(client) {
  const { data, error } = await client.auth.getSession()
  if (error) throw new Error(`無法確認登入狀態：${error.message}`)
  return data.session?.user?.id || ''
}

export async function loadCompletedPuzzleState({ gameCode, puzzleId }, client = requireSupabase()) {
  const identity = normalizeIdentity(gameCode, puzzleId)
  const userId = await currentUserId(client)
  if (!userId) return null
  const { data, error } = await client
    .from('student_puzzle_answer_states')
    .select('state,completed_at,updated_at')
    .eq('user_id', userId)
    .eq('game_code', identity.gameCode)
    .eq('puzzle_id', identity.puzzleId)
    .maybeSingle()
  if (error) throw new Error(`無法讀取已完成答案：${error.message}`)
  if (!data) return null
  return {
    state: data.state && typeof data.state === 'object' ? data.state : {},
    completedAt: data.completed_at || '',
    updatedAt: data.updated_at || '',
  }
}

export async function saveCompletedPuzzleState({ gameCode, puzzleId, state, completedAt }, client = requireSupabase()) {
  const identity = normalizeIdentity(gameCode, puzzleId)
  const userId = await currentUserId(client)
  if (!userId) return null
  const timestamp = completedAt || new Date().toISOString()
  const { data, error } = await client
    .from('student_puzzle_answer_states')
    .upsert({
      user_id: userId,
      game_code: identity.gameCode,
      puzzle_id: identity.puzzleId,
      state: state && typeof state === 'object' ? state : {},
      completed_at: timestamp,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,game_code,puzzle_id' })
    .select('state,completed_at,updated_at')
    .single()
  if (error) throw new Error(`無法同步已完成答案：${error.message}`)
  return {
    state: data.state || {},
    completedAt: data.completed_at || timestamp,
    updatedAt: data.updated_at || '',
  }
}
