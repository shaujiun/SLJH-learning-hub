import { useEffect, useState } from 'react'
import { canManageLearningContent } from '../services/learningService.js'
import { supabase } from '../lib/supabase.js'
import { indexTrackerFollowups, selectTrackerItems } from '../lib/adminTrackerFollowups.js'
import {
  loadTrackerItems,
  saveTrackerItem,
  setTrackerItemDone,
} from '../services/adminProjectTrackerService.js'
import './adminProjectTracker.css'

const projects = { shared: '跨系統', contact: '線上聯絡簿', learning: '各科學習系統' }
const kinds = { add: '待新增', change: '待修改', verify: '待驗收', reminder: '提醒', milestone: '建置紀錄' }
const stages = { local: '本機建置', main: '已納入主分支', deployed: '有部署紀錄', accepted: '已實測驗收', archived: '已封存' }
const createDraft = (project) => ({
  project: project === 'all' ? 'shared' : project,
  kind: 'add',
  title: '',
  details: '',
  item_date: '',
  stage: 'local',
})

const evidenceLink = (url) => /^https:\/\/github\.com\/shaujiun\/(SLJH-learning-hub|SLJH114-06OCB)\/commit\/[0-9a-f]{7,40}$/i.test(url || '')

function Options({ values }) {
  return Object.entries(values).map(([value, label]) => <option key={value} value={value}>{label}</option>)
}

function TrackerForm({ editor, onChange, onSave, onCancel, busy, sourceTitle }) {
  const { id, draft } = editor
  const milestone = draft.kind === 'milestone'
  const bind = (field) => ({ value: draft[field] ?? '', onChange: (event) => onChange(field, event.target.value) })
  const editableKinds = id || sourceTitle
    ? Object.fromEntries(Object.entries(kinds).filter(([kind]) => kind !== 'milestone' || milestone))
    : kinds
  return (
    <form className="tracker-form" onSubmit={(event) => { event.preventDefault(); onSave() }}>
      <h2>{id ? '編輯項目' : '新增項目'}</h2>
      {sourceTitle && <p className="tracker-help">關聯建置紀錄：{sourceTitle}</p>}
      <fieldset disabled={busy}>
        <label>系統<select {...bind('project')}><Options values={projects} /></select></label>
        <label>類型<select {...bind('kind')} disabled={Boolean(id) && milestone}>
          <Options values={editableKinds} />
        </select></label>
        <label className="tracker-wide">項目名稱<input {...bind('title')} autoFocus required maxLength={120} /></label>
        <label>{milestone ? '紀錄日期' : '期限（選填）'}<input type="date" {...bind('item_date')} required={milestone} /></label>
        {milestone && <label>階段<select {...bind('stage')}><Options values={stages} /></select></label>}
        <label className="tracker-wide">備註<textarea {...bind('details')} maxLength={2000} rows={3} /></label>
        <div className="tracker-wide tracker-actions">
          <button type="submit" className="primary-button">{busy ? '儲存中…' : '儲存'}</button>
          <button type="button" className="secondary-button" onClick={onCancel}>取消</button>
        </div>
      </fieldset>
    </form>
  )
}

function TrackerRow({ item, onEdit, onToggle, onAddFollowup, onViewPending, sourceTitle, counts, disabled }) {
  return (
    <li className="tracker-row">
      <div className="tracker-row-content">
        {item.kind === 'milestone'
          ? <h3>{item.title}</h3>
          : <label className={item.done ? 'tracker-checked' : ''}>
            <input type="checkbox" checked={item.done} disabled={disabled} onChange={(event) => onToggle(item, event.target.checked)} />
            <strong>{item.title}</strong>
          </label>}
        <div className="tracker-meta">
          <span>{projects[item.project]}</span>
          <span>{item.stage ? stages[item.stage] : kinds[item.kind]}</span>
          {item.item_date && <time dateTime={item.item_date}>{item.stage ? '' : '期限 '}{item.item_date}</time>}
          {evidenceLink(item.evidence_url) && <a href={item.evidence_url} target="_blank" rel="noreferrer">版本佐證</a>}
        </div>
        {sourceTitle && <p className="tracker-source">關聯建置紀錄：{sourceTitle}</p>}
        {item.details && <p>{item.details}</p>}
        {counts?.pending > 0 && <button type="button" className="tracker-followup-link"
          aria-label={`查看 ${item.title} 的 ${counts.pending} 筆待處理`} onClick={() => onViewPending(item)}>
          查看待處理（{counts.pending}）
        </button>}
        {!counts?.pending && counts?.done > 0 && <small className="tracker-source">已勾選 {counts.done} 筆關聯待辦</small>}
      </div>
      <div className="tracker-row-actions">
        {item.kind === 'milestone' && <button type="button" className="secondary-button"
          aria-label={`新增待辦：${item.title}`} disabled={disabled} onClick={() => onAddFollowup(item)}>新增待辦</button>}
        <button type="button" className="secondary-button" aria-label={`編輯：${item.title}`} disabled={disabled} onClick={() => onEdit(item)}>編輯</button>
      </div>
    </li>
  )
}

function TrackerBoard() {
  const [items, setItems] = useState([])
  const [loadVersion, setLoadVersion] = useState(0)
  const [loadState, setLoadState] = useState('loading')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [project, setProject] = useState('all')
  const [kind, setKind] = useState('all')
  const [tab, setTab] = useState('pending')
  const [milestoneId, setMilestoneId] = useState(null)
  const [editor, setEditor] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    loadTrackerItems().then((rows) => {
      if (!current) return
      setItems(rows)
      setLoadState('ready')
    }).catch(() => {
      if (current) setLoadState('error')
    })
    return () => { current = false }
  }, [loadVersion])

  const { milestones, progress } = indexTrackerFollowups(items)
  const filters = { project, kind, milestoneId }
  const pending = selectTrackerItems(items, { ...filters, tab: 'pending' })
  const done = selectTrackerItems(items, { ...filters, tab: 'done' })
  const records = selectTrackerItems(items, { ...filters, tab: 'milestone' })
  const visible = (tab === 'milestone' ? records : tab === 'done' ? done : pending)
    .sort((a, b) => (tab === 'milestone' ? b.item_date.localeCompare(a.item_date)
      : (a.item_date || '9999').localeCompare(b.item_date || '9999')) || a.title.localeCompare(b.title, 'zh-TW'))

  function showPendingFor(item) {
    setProject('all')
    setKind('all')
    setMilestoneId(item.id)
    setTab('pending')
  }

  async function mutate(operation, success, onSuccess) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const saved = await operation()
      setItems((previous) => previous.some((item) => item.id === saved.id)
        ? previous.map((item) => item.id === saved.id ? saved : item) : [...previous, saved])
      onSuccess?.(saved)
      setNotice(success)
    } catch {
      setError('未能確認儲存，畫面未更動。請確認連線與登入權限後再試。')
    } finally {
      setBusy(false)
    }
  }

  function submit() {
    if (!editor.draft.title.trim()) {
      setError('請輸入項目名稱。')
      return
    }
    void mutate(() => saveTrackerItem(editor.draft, editor.id), '已儲存。', (saved) => {
      setEditor(null)
      setKind('all')
      if (saved.milestone_id) {
        setProject('all')
        setMilestoneId(saved.milestone_id)
      } else {
        if (project !== 'all') setProject(saved.project)
        setMilestoneId(null)
      }
      setTab(saved.kind === 'milestone' ? 'milestone' : saved.done ? 'done' : 'pending')
    })
  }

  if (loadState === 'loading') return <p role="status">正在讀取管理清單…</p>
  if (loadState === 'error') return <div>
    <p role="alert">無法讀取管理清單。請確認資料庫已套用本頁遷移、帳號仍有管理權限，或稍後重試。</p>
    <button type="button" className="secondary-button" onClick={() => { setLoadState('loading'); setLoadVersion((n) => n + 1) }}>重新讀取</button>
  </div>

  return (
    <>
      <div className="tracker-toolbar">
        <label>篩選系統<select value={project} onChange={(event) => setProject(event.target.value)}>
          <option value="all">全部系統</option><Options values={projects} />
        </select></label>
        {tab !== 'milestone' && <label>篩選類型<select value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="all">全部類型</option>
          <Options values={Object.fromEntries(Object.entries(kinds).filter(([value]) => value !== 'milestone'))} />
        </select></label>}
        <button type="button" className="primary-button" disabled={busy || Boolean(editor)} onClick={() => {
          const draft = createDraft(project)
          if (tab === 'milestone') draft.kind = 'milestone'
          else if (milestones.has(milestoneId)) {
            draft.project = milestones.get(milestoneId).project
            draft.milestone_id = milestoneId
          }
          setEditor({ id: null, draft })
        }}>新增項目</button>
      </div>
      {editor && <TrackerForm editor={editor} busy={busy} onSave={submit} onCancel={() => { setEditor(null); setError('') }}
        sourceTitle={milestones.get(editor.draft.milestone_id)?.title}
        onChange={(field, value) => setEditor((previous) => ({ ...previous, draft: { ...previous.draft, [field]: value } }))} />}
      {error && <p className="tracker-error" role="alert">{error}</p>}
      <p className="tracker-notice" role="status">{notice}</p>
      <nav className="tracker-tabs" aria-label="追蹤清單">
        {[
          ['pending', `待處理 ${pending.length}`],
          ['done', `已勾選 ${done.length}`],
          ['milestone', `建置紀錄 ${records.length}`],
        ].map(([key, label]) => <button type="button" key={key} aria-pressed={tab === key} onClick={() => {
          if (key === 'milestone') setMilestoneId(null)
          setTab(key)
        }}>{label}</button>)}
      </nav>
      {tab !== 'milestone' && milestones.has(milestoneId) && <div className="tracker-actions tracker-scope">
        <span>只顯示「{milestones.get(milestoneId).title}」的關聯待辦</span>
        <button type="button" className="secondary-button" onClick={() => setMilestoneId(null)}>顯示全部</button>
      </div>}
      {tab === 'milestone' && <p className="tracker-help">日期是可查證的里程碑。還要新增、修改或驗收的工作，請按該筆的「新增待辦」，讓它出現在「待處理」。</p>}
      {visible.length ? <ul className="tracker-list">{visible.map((item) => (
        <TrackerRow key={item.id} item={item} disabled={busy || Boolean(editor)}
          sourceTitle={milestones.get(item.milestone_id)?.title}
          counts={item.kind === 'milestone' ? progress.get(item.id) : null}
          onViewPending={showPendingFor}
          onAddFollowup={(row) => setEditor({
            id: null, draft: { ...createDraft(row.project), milestone_id: row.id },
          })}
          onEdit={(row) => setEditor({ id: row.id, draft: row })}
          onToggle={(row, done) => void mutate(() => setTrackerItemDone(row.id, done), done ? '已勾選完成。' : '已移回待處理。')} />
      ))}</ul> : <p className="tracker-help">目前沒有符合條件的項目。</p>}
    </>
  )
}

export default function AdminProjectTracker({ contactBookUrl }) {
  const [access, setAccess] = useState('checking')
  useEffect(() => {
    let active = true
    let generation = 0
    const check = () => {
      const request = ++generation
      setAccess('checking')
      canManageLearningContent().then((allowed) => {
        if (active && generation === request) setAccess(allowed ? 'allowed' : 'denied')
      }).catch(() => {
        if (active && generation === request) setAccess('error')
      })
    }
    check()
    const authListener = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        generation += 1
        setAccess('denied')
      }
    })
    return () => {
      active = false
      authListener?.data.subscription.unsubscribe()
    }
  }, [])

  return (
    <main className="tracker-page">
      <header className="tracker-header">
        <nav className="tracker-actions" aria-label="返回網站">
          <a href="./">返回各科學習系統</a>
          <a href={contactBookUrl}>回線上聯絡簿</a>
        </nav>
        <h1>系統建置與待辦</h1>
        <p>兩套系統的建置日期、待新增／修改項目與提醒。清單只屬於目前的管理者帳號。</p>
      </header>
      {access === 'checking' && <p role="status">正在確認管理者權限…</p>}
      {access === 'denied' && <p role="alert">此頁僅供已核准且啟用的管理者使用。請從線上聯絡簿登入管理者帳號。</p>}
      {access === 'error' && <p role="alert">無法確認管理者權限。請檢查登入狀態與連線，重新整理後再試。</p>}
      {access === 'allowed' && <TrackerBoard />}
    </main>
  )
}
