export function indexTrackerFollowups(items) {
  const milestones = new Map()
  const progress = new Map()
  for (const item of items) {
    if (item.kind === 'milestone') {
      milestones.set(item.id, item)
      continue
    }
    if (!item.milestone_id) continue
    const counts = progress.get(item.milestone_id) || { pending: 0, done: 0 }
    if (item.done) counts.done += 1
    else counts.pending += 1
    progress.set(item.milestone_id, counts)
  }
  return { milestones, progress }
}

export function selectTrackerItems(items, { project, kind, tab, milestoneId }) {
  // A linked, cross-system task stays reachable from its source regardless of the project filter.
  return items.filter((item) => (project === 'all' || item.project === project)
    && (tab === 'milestone'
      ? item.kind === 'milestone'
      : item.kind !== 'milestone' && item.done === (tab === 'done')
        && (kind === 'all' || kind === item.kind)
        && (!milestoneId || item.milestone_id === milestoneId)))
}
