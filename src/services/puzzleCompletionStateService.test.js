import { describe, expect, it, vi } from 'vitest'
import { loadCompletedPuzzleState, saveCompletedPuzzleState } from './puzzleCompletionStateService.js'

function selectClient(result) {
  const chain = {
    select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(), single: vi.fn(), upsert: vi.fn(),
  }
  chain.select.mockReturnValue(chain)
  chain.eq.mockReturnValue(chain)
  chain.upsert.mockReturnValue(chain)
  chain.maybeSingle.mockResolvedValue(result)
  chain.single.mockResolvedValue(result)
  return {
    client: {
      auth: { getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'account-1' } } }, error: null }) },
      from: vi.fn().mockReturnValue(chain),
    },
    chain,
  }
}

describe('puzzleCompletionStateService', () => {
  it('讀取登入帳號已完成的答案狀態', async () => {
    const { client, chain } = selectClient({ data: { state: { entries: [1, 2] }, completed_at: '2026-11-30T01:00:00Z', updated_at: '2026-11-30T01:00:01Z' }, error: null })
    await expect(loadCompletedPuzzleState({ gameCode: 'number-grid', puzzleId: '2026-09-14' }, client)).resolves.toEqual(expect.objectContaining({ state: { entries: [1, 2] } }))
    expect(chain.eq).toHaveBeenCalledWith('user_id', 'account-1')
    expect(chain.eq).toHaveBeenCalledWith('puzzle_id', '2026-09-14')
  })

  it('訪客不讀寫遠端紀錄', async () => {
    const client = {
      auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }) },
      from: vi.fn(),
    }
    await expect(loadCompletedPuzzleState({ gameCode: 'word-grid', puzzleId: 'issue-1' }, client)).resolves.toBeNull()
    await expect(saveCompletedPuzzleState({ gameCode: 'word-grid', puzzleId: 'issue-1', state: {} }, client)).resolves.toBeNull()
    expect(client.from).not.toHaveBeenCalled()
  })

  it('通關時以帳號、遊戲及題目為唯一鍵儲存', async () => {
    const { client, chain } = selectClient({ data: { state: { answers: { 1: '字' } }, completed_at: '2026-11-30T02:00:00Z', updated_at: '2026-11-30T02:00:01Z' }, error: null })
    await saveCompletedPuzzleState({ gameCode: 'news-crossword', puzzleId: 'p1', state: { answers: { 1: '字' } }, completedAt: '2026-11-30T02:00:00Z' }, client)
    expect(chain.upsert).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'account-1', game_code: 'news-crossword', puzzle_id: 'p1' }), { onConflict: 'user_id,game_code,puzzle_id' })
  })
})
