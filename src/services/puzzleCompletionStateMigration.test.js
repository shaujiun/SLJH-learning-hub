import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const sql = readFileSync(new URL('../../supabase/migrations/20261130100000_add_student_puzzle_answer_states.sql', import.meta.url), 'utf8')

describe('student puzzle answer states migration', () => {
  it('只允許登入者讀寫自己的通關答案', () => {
    expect(sql).toContain('create table if not exists public.student_puzzle_answer_states')
    expect(sql).toContain('primary key (user_id, game_code, puzzle_id)')
    expect(sql.match(/user_id = auth\.uid\(\)/g)?.length).toBeGreaterThanOrEqual(4)
    expect(sql).toContain('revoke all on public.student_puzzle_answer_states from anon')
  })

  it('限定目前支援的四種益智題型', () => {
    expect(sql).toContain("'word-grid', 'number-grid', 'news-crossword', 'idiom-word-grid'")
  })
})
