import { beforeEach, describe, expect, it, vi } from 'vitest'
import { requireSupabase } from '../lib/supabase.js'
import { loadTrackerItems, saveTrackerItem, setTrackerItemDone } from './adminProjectTrackerService.js'

vi.mock('../lib/supabase.js', () => ({ requireSupabase: vi.fn() }))

let client, query
beforeEach(() => {
  query = {
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    single: vi.fn(),
  }
  client = { from: vi.fn().mockReturnValue(query), rpc: vi.fn().mockResolvedValue({ error: null }) }
  vi.mocked(requireSupabase).mockReturnValue(client)
})

describe('project tracker storage', () => {
  it('loads the persisted list after idempotent seeding; paginates larger lists', async () => {
    query.range.mockResolvedValueOnce({ data: Array.from({ length: 100 }, (_, id) => ({ id })) })
      .mockResolvedValueOnce({ data: [{ id: 100 }] })
    const rows = await loadTrackerItems()
    expect(client.rpc).toHaveBeenCalledWith('seed_my_admin_project_tracker_v2')
    expect(rows).toHaveLength(101)
    expect(query.range.mock.calls).toEqual([[0, 99], [100, 199]])
  })

  it('does not proceed with reading if seeding was denied', async () => {
    const error = { code: '42501' }
    client.rpc.mockResolvedValueOnce({ error })
    await expect(loadTrackerItems()).rejects.toEqual(error)
    expect(client.from).not.toHaveBeenCalled()
  })

  it('inserts a new item without a client-supplied owner or completion state', async () => {
    query.single.mockResolvedValueOnce({ data: { id: 'item' } })
    await expect(saveTrackerItem({
      project: 'contact', kind: 'verify', title: '  驗收批次儲存  ', details: ' 複查 ',
      owner_id: 'different-owner', done: true, item_date: '', stage: 'local',
    })).resolves.toEqual({ id: 'item' })
    expect(query.insert).toHaveBeenCalledWith({
      project: 'contact', kind: 'verify', title: '驗收批次儲存', details: '複查', item_date: null, stage: null,
    })
  })

  it('checks and unchecks by the row id, without accepting a failed update', async () => {
    query.single.mockResolvedValueOnce({ data: { id: 'item', done: true } })
      .mockResolvedValueOnce({ error: { message: 'not saved' } })
    await expect(setTrackerItemDone('item', true)).resolves.toEqual({ id: 'item', done: true })
    expect(query.update).toHaveBeenCalledWith({ done: true })
    expect(query.eq).toHaveBeenCalledWith('id', 'item')
    expect(query.neq).toHaveBeenCalledWith('kind', 'milestone')
    await expect(setTrackerItemDone('item', false)).rejects.toEqual({ message: 'not saved' })
    expect(query.update).toHaveBeenLastCalledWith({ done: false })
  })

  it('persists the source milestone on creation and leaves the stored relation alone on edit', async () => {
    query.single.mockResolvedValue({ data: { id: 'item', milestone_id: 'history' } })
    const draft = { project: 'learning', kind: 'add', title: '新增入門題', details: '', milestone_id: 'history' }
    await saveTrackerItem(draft)
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ milestone_id: 'history' }))
    await saveTrackerItem(draft, 'item')
    expect(query.update.mock.calls[0][0]).not.toHaveProperty('milestone_id')
  })
})
