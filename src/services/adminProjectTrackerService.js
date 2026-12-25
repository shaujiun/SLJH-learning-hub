import { requireSupabase } from '../lib/supabase.js'

const table = 'admin_project_tracker_items'
const fields = 'id,project,kind,title,details,item_date,stage,done,evidence_url,created_at,milestone_id'

export async function loadTrackerItems() {
  const client = requireSupabase()
  const { error: seedError } = await client.rpc('seed_my_admin_project_tracker_v2')
  if (seedError) throw seedError
  // Fetch all pages so older check marks do not disappear when the list grows.
  const items = []
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client.from(table).select(fields)
      .order('created_at', { ascending: true }).order('id').range(offset, offset + 99)
    if (error) throw error
    items.push(...data)
    if (data.length < 100) return items
  }
}

export async function saveTrackerItem(draft, id = null) {
  const payload = {
    project: draft.project,
    kind: draft.kind,
    title: draft.title.trim(),
    details: draft.details.trim(),
    item_date: draft.item_date || null,
    stage: draft.kind === 'milestone' ? draft.stage : null,
  }
  if (!id && draft.kind !== 'milestone' && draft.milestone_id) payload.milestone_id = draft.milestone_id
  const rows = requireSupabase().from(table)
  const operation = id ? rows.update(payload).eq('id', id) : rows.insert(payload)
  const { data, error } = await operation.select(fields).single()
  if (error) throw error
  return data
}

export async function setTrackerItemDone(id, done) {
  const { data, error } = await requireSupabase().from(table).update({ done })
    .eq('id', id).neq('kind', 'milestone').select(fields).single()
  if (error) throw error
  return data
}
