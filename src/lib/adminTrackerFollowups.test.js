import { describe, expect, it } from 'vitest'
import { indexTrackerFollowups, selectTrackerItems } from './adminTrackerFollowups.js'

const source = { id: 'record', project: 'contact', kind: 'milestone' }
const tasks = [
  { id: 'linked', project: 'shared', kind: 'add', milestone_id: 'record', done: false },
  { id: 'checked', project: 'contact', kind: 'verify', milestone_id: 'record', done: true },
  { id: 'separate', project: 'contact', kind: 'change', done: false },
]
const items = [source, ...tasks]
const filters = { kind: 'all', project: 'all', milestoneId: null }

describe('linked admin tracker work', () => {
  it('includes linked work in the normal pending list; the milestone itself is not a task', () => {
    expect(selectTrackerItems(items, { ...filters, tab: 'pending' }).map((item) => item.id)).toEqual(['linked', 'separate'])
    expect(selectTrackerItems(items, { ...filters, tab: 'milestone' })).toEqual([source])
  })

  it('counts open work by milestone and shows only its tasks under the linked filter', () => {
    const { milestones, progress } = indexTrackerFollowups(items)
    expect(milestones.get('record')).toBe(source)
    expect(progress.get('record')).toEqual({ pending: 1, done: 1 })
    expect(selectTrackerItems(items, { ...filters, tab: 'pending', milestoneId: 'record' })).toEqual([tasks[0]])
    expect(selectTrackerItems(items, { ...filters, tab: 'done', milestoneId: 'record' })).toEqual([tasks[1]])
  })
})
