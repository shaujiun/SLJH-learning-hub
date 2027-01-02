import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import StudentLoginLinks from './components/StudentLoginLinks.jsx'
import { contactBookUrl, studentLoginHref } from './lib/studentLogin.js'
import {
  ArrowLeft,
  Atom,
  BookOpenCheck,
  Brain,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  ExternalLink,
  GraduationCap,
  Headphones,
  LogOut,
  Map,
  Mic2,
  Pencil,
  Play,
  Plus,
  Puzzle,
  RefreshCw,
  Save,
  Sparkles,
  Target,
  X,
} from 'lucide-react'
import PeriodicTableGame from './components/PeriodicTableGame.jsx'
import MeasurementLabGame from './components/MeasurementLabGame.jsx'
import ScienceLevelManager from './components/ScienceLevelManager.jsx'
import LearningProgressPanel from './components/LearningProgressPanel.jsx'
import LearningSystemOrderButtons from './components/LearningSystemOrderButtons.jsx'
import { isSupabaseConfigured } from './lib/supabase.js'
import {
  buildTaskLaunchUrl,
  canPreviewMeasurementLab,
  loadLearningDashboard,
  signOutEverywhere,
} from './services/learningService.js'
import {
  loadAdminLearningSystems,
  reorderLearningSystems,
  saveLearningSystem,
  setLearningSystemActive,
} from './services/learningAdminService.js'
import { learningAudienceOptions } from './lib/learningAudiences.js'
import { learningSystemLaunchUrl, subjectSectionsFor } from './lib/subjectGames.js'
import { rememberFocusTaskLaunch } from './lib/focusTaskLaunch.js'
import { resolveSelectedFocusTask } from './lib/focusTaskSelection.js'
import { describePendingTask, summarizeWeeklyProgress } from './lib/weeklyProgress.js'
import { getEyeCareReminder } from './lib/eyeCareReminder.js'
import { guestLaunchUrl, guestLearningSystems } from './lib/guestPractice.js'

const HistoryAtlas = lazy(() => import('./components/HistoryAtlas.jsx'))
const FocusTrainingHub = lazy(() => import('./components/FocusTrainingHub.jsx'))
const SchulteStaticGame = lazy(() => import('./components/SchulteStaticGame.jsx'))
const SchulteDynamicGame = lazy(() => import('./components/SchulteDynamicGame.jsx'))
const SchulteShapeGame = lazy(() => import('./components/SchulteShapeGame.jsx'))
const SchultePhraseGame = lazy(() => import('./components/SchultePhraseGame.jsx'))
const SchulteMemorizationGame = lazy(() => import('./components/SchulteMemorizationGame.jsx'))
const GeographyFillMap = lazy(() => import('./components/GeographyFillMap.jsx'))
const GeographyDetective = lazy(() => import('./components/GeographyDetective.jsx'))
const ChemicalFormulaOutpost = lazy(() => import('./components/ChemicalFormulaOutpost.jsx'))
const ChemicalBalanceStation = lazy(() => import('./components/ChemicalBalanceStation.jsx'))
const AnimalEquationExperience = lazy(() => import('./components/AnimalEquationExperience.jsx'))
const WordGridPuzzle = lazy(() => import('./components/WordGridPuzzle.jsx'))
const IdiomWordGrid = lazy(() => import('./components/IdiomWordGrid.jsx'))
const NewsCrossword = lazy(() => import('./components/NewsCrossword.jsx'))
const NumberGridChallenge = lazy(() => import('./components/NumberGridChallenge.jsx'))
const EnglishReadingWorkshop = lazy(() => import('./components/EnglishReadingWorkshop.jsx'))
const EnglishReadingPractice = lazy(() => import('./components/EnglishReadingPractice.jsx'))
const LearningMapLibrary = lazy(() => import('./components/LearningMapLibrary.jsx'))
const PythagorasChallenge = lazy(() => import('./components/PythagorasChallenge.jsx'))
const FactorClash = lazy(() => import('./components/FactorClash.jsx'))
const YiziQianjinHub = lazy(() => import('./components/YiziQianjinHub.jsx'))
const AdminProjectTracker = lazy(() => import('./components/AdminProjectTracker.jsx'))

const englishVocabUrl = import.meta.env.VITE_ENGLISH_VOCAB_URL?.trim()
  || 'https://shaujiun.github.io/englishvocabking/'

const activityIcons = {
  listening: Headphones,
  spelling: BookOpenCheck,
  sentence: Sparkles,
  matching: Brain,
  pronunciation: Mic2,
}

function LoadingScreen() {
  return (
    <main className="center-screen">
      <div className="loading-orb"><RefreshCw aria-hidden="true" /></div>
      <h1>正在準備今天的學習任務</h1>
      <p>系統正在讀取登入身分、學生分組與個人學習進度。</p>
    </main>
  )
}

function LoginRequired() {
  return (
    <main className="center-screen">
      <div className="mascot-orb"><BookOpenCheck aria-hidden="true" /></div>
      <p className="eyebrow">LEARNING PASSPORT</p>
      <h1>選擇這次的練習方式</h1>
      <p>聯絡簿學生登入後可保存任務與個人進度；其他班學生可直接使用訪客模式，不需要註冊帳號。</p>
      <div className="button-row">
        <a className="primary-button" href="?guest=1">
          <Play aria-hidden="true" />
          訪客自由練習
        </a>
        <StudentLoginLinks className="secondary-button" label="聯絡簿學生登入">
          <ArrowLeft aria-hidden="true" />
        </StudentLoginLinks>
      </div>
      <small className="guest-login-note">訪客成績不會寫入每日任務，也不會出現在教師進度報表。</small>
    </main>
  )
}

function ReadingLoginRequired() {
  return <main className="center-screen">
    <div className="mascot-orb"><BookOpenCheck aria-hidden="true" /></div>
    <h1>英語閱讀需要學生登入</h1>
    <p>訪客不能查看文章或練習題。請先從線上聯絡簿登入學生帳號。</p>
    <div className="button-row"><StudentLoginLinks className="primary-button" /></div>
  </main>
}

function LearningMapLoginRequired() {
  return <main className="center-screen">
    <div className="mascot-orb"><Map aria-hidden="true" /></div>
    <h1>學習地圖需要學生登入</h1>
    <p>訪客不能查看教師分享的學習地圖。請先從線上聯絡簿登入學生帳號。</p>
    <div className="button-row"><StudentLoginLinks className="primary-button" /></div>
  </main>
}

function ErrorScreen({ message, onRetry }) {
  return (
    <main className="center-screen">
      <div className="error-orb"><CircleAlert aria-hidden="true" /></div>
      <h1>暫時無法載入學習任務</h1>
      <p>{message}</p>
      <div className="button-row">
        <button className="primary-button" type="button" onClick={onRetry}>
          <RefreshCw aria-hidden="true" />重新讀取
        </button>
        <a className="secondary-button" href="?guest=1"><Play aria-hidden="true" />訪客自由練習</a>
        <a className="secondary-button" href={contactBookUrl}>返回聯絡簿</a>
      </div>
    </main>
  )
}

function MeasurementLabArchivedNotice() {
  return (
    <main className="center-screen">
      <div className="error-orb"><CircleAlert aria-hidden="true" /></div>
      <h1>量測實驗室已封存</h1>
      <p>目前僅供已核准的管理者測試，學生與訪客暫不開放。</p>
      <a className="secondary-button" href="./"><ArrowLeft aria-hidden="true" />返回學習系統</a>
    </main>
  )
}

function MeasurementLabAdminPreview() {
  const [state, setState] = useState({ loading: true, allowed: false })

  useEffect(() => {
    let mounted = true
    if (!isSupabaseConfigured) {
      setState({ loading: false, allowed: false })
      return undefined
    }
    canPreviewMeasurementLab()
      .then((allowed) => {
        if (mounted) setState({ loading: false, allowed })
      })
      .catch((error) => {
        console.error(error)
        if (mounted) setState({ loading: false, allowed: false })
      })
    return () => { mounted = false }
  }, [])

  if (state.loading) return <LoadingScreen />
  return state.allowed ? <MeasurementLabGame /> : <MeasurementLabArchivedNotice />
}

function WeeklyProgress({ tasks }) {
  const summary = summarizeWeeklyProgress(tasks)

  return (
    <section className="weekly-card" aria-labelledby="weekly-title">
      <div className="section-heading compact-heading">
        <div>
          <p className="eyebrow">THIS WEEK</p>
          <h2 id="weekly-title">本週練習進度</h2>
        </div>
        <strong className="progress-number">{summary.completed}／{summary.total}</strong>
      </div>
      <div className="progress-track" aria-label={`本週已完成 ${summary.percentage}%`}>
        <span style={{ width: `${summary.percentage}%` }} />
      </div>
      <div className="subject-progress-list">
        {summary.subjects.map((subject) => (
          <span key={subject.code}>
            {subject.name} {subject.completed}／{subject.total}
          </span>
        ))}
      </div>
      {summary.pendingTasks.length > 0 ? (
        <div className="weekly-pending-panel">
          <strong><CircleAlert aria-hidden="true" />尚未完成的項目</strong>
          <ul>
            {summary.pendingTasks.map((task) => (
              <li key={task.id}>
                <span>{task.subjectName}・{task.activityName}</span>
                <small>
                  {task.assignedDate?.slice(5).replace('-', '/')}・{describePendingTask(task)}
                </small>
              </li>
            ))}
          </ul>
        </div>
      ) : summary.total > 0 ? (
        <p className="weekly-complete-note"><Check aria-hidden="true" />截至今天的任務已全部完成。</p>
      ) : null}
      {summary.futureCount > 0 && (
        <p className="weekly-future-note">另有 {summary.futureCount} 項尚未到指定日期，暫不列入完成率。</p>
      )}
      <p className="weekend-note">本週截至今天的未完成任務都會保留，可依自己的狀況安排補做順序。</p>
    </section>
  )
}

function EyeCareReminderDialog({ reminder, onContinue, onRest }) {
  if (!reminder) return null
  return (
    <div className="eye-care-backdrop" role="presentation">
      <section className="eye-care-dialog" role="dialog" aria-modal="true" aria-labelledby="eye-care-title">
        <div className="eye-care-icon"><Eye aria-hidden="true" /></div>
        <p className="eyebrow">EYE CARE BREAK</p>
        <h2 id="eye-care-title">先讓眼睛休息一下</h2>
        <p>
          目前還有 <strong>{reminder.pendingCount} 項</strong>任務。為避免長時間注視螢幕，建議距離最近一次完成任務後休息滿 1 小時。
        </p>
        <p className="eye-care-time">建議再休息約 {reminder.remainingMinutes} 分鐘</p>
        <div className="eye-care-actions">
          <button className="secondary-button" type="button" onClick={onRest}>先休息，返回聯絡簿</button>
          <button className="primary-button" type="button" onClick={onContinue}>我知道了，繼續練習</button>
        </div>
        <small>這只是護眼提醒，不會取消任務，也不會強制中止作答。</small>
      </section>
    </div>
  )
}

function FocusTask({ task, position, total, freelySelectable = false }) {
  const isSchulte = task.activityCode?.startsWith('schulte_')
  const isMemorization = task.activityCode === 'schulte_memorization'
  const ActivityIcon = isSchulte
    ? Brain
    : task.activityCode?.startsWith('periodic_')
    ? Atom
    : activityIcons[task.activityCode] || Target
  const completed = task.status === 'completed'
  const groupLabel = isSchulte
    ? '專注力訓練'
    : task.groupCode === 'COMMON'
    ? '共同任務'
    : `${task.subjectName} ${task.groupCode} 組`

  return (
    <article className={`focus-task ${completed ? 'task-completed' : ''}`}>
      <div className="task-topline">
        <span className="task-position">
          {freelySelectable ? `待完成任務 ${position}／${total}・可自由選擇` : `待完成任務 ${position}／${total}`}
        </span>
        <span className="group-badge">{groupLabel}</span>
      </div>
      <div className="task-main">
        <div className="task-icon"><ActivityIcon aria-hidden="true" /></div>
        <div>
          <p className="task-subject">{task.subjectName}</p>
          <h2>{task.activityName}</h2>
          <div className="task-rules">
            {task.curriculumScopeLabel && (
              <span><BookOpenCheck aria-hidden="true" />範圍 {task.curriculumScopeLabel}</span>
            )}
            {isSchulte ? (
              <span><Target aria-hidden="true" />{isMemorization ? '連續完成 5 句' : '完成 1 回合'}</span>
            ) : <>
              <span><Target aria-hidden="true" />{task.questionCount} 題</span>
              <span><Sparkles aria-hidden="true" />目標 {task.targetScore} 分</span>
            </>}
          </div>
        </div>
      </div>
      {completed ? (
        <div className="completed-message">
          <Check aria-hidden="true" />
          {isSchulte ? '已完成本次專注力訓練' : `已完成，最高 ${task.bestScore ?? task.targetScore} 分`}
        </div>
      ) : (
        <a
          className="task-start-button"
          href={buildTaskLaunchUrl(task)}
          onClick={() => rememberFocusTaskLaunch(task)}
        >
          <Play aria-hidden="true" />開始這項任務
        </a>
      )}
    </article>
  )
}

function FocusTrainingEntrance({ guestMode = false }) {
  return (
    <section className="focus-training-entrance" aria-labelledby="focus-training-title">
      <div className="focus-training-entrance-icon"><Brain aria-hidden="true" /></div>
      <div>
        <p className="eyebrow">FOCUS TRAINING</p>
        <h2 id="focus-training-title">專注力訓練</h2>
        <p>不分科目與分組，用舒爾特學習法練習視覺搜尋、注意力與穩定度。</p>
      </div>
      <a href={guestMode ? guestLaunchUrl('./?focus=training') : './?focus=training'}><Play aria-hidden="true" />選擇訓練</a>
    </section>
  )
}

function PuzzleGames({ guestMode = false }) {
  const games = [
    {
      name: '填字圖',
      detail: '包含報紙填字圖、新聞縱橫填字與教育部《成語典》成語填字圖',
      url: guestMode ? '?puzzle=word-grid&guest=1' : '?puzzle=word-grid',
      external: false,
    },
    {
      name: '十拿九穩之變形挑戰',
      detail: '來源：聯合報好讀周報・設計者：狄運來老師',
      url: guestMode ? '?puzzle=number-grid&guest=1' : '?puzzle=number-grid',
      external: false,
    },
    {
      name: '一字千金文字挑戰',
      detail: '四說新語、去無成字、成雙成對與隻字片語；目前不列入每日任務',
      url: guestMode ? '?puzzle=yizi&guest=1' : '?puzzle=yizi',
      external: false,
    },
    { name: '神機妙算', detail: '本校楊志宏老師、郭安澤老師協同製作', url: 'https://andrewkotw.github.io/card-puzzle/#4CLUE', external: true },
    { name: '數字神算', detail: '本校楊志宏老師、郭安澤老師協同製作', url: 'https://andrewkotw.github.io/120_card_math/', external: true },
  ]

  return (
    <section className="external-puzzle-section" aria-labelledby="external-puzzle-title">
      <div className="external-puzzle-heading">
        <div className="external-puzzle-icon"><Puzzle aria-hidden="true" /></div>
        <div>
          <p className="eyebrow">PUZZLE GAMES</p>
          <h2 id="external-puzzle-title">益智遊戲</h2>
          <p>自由選擇文字或數字挑戰；成語填字圖每週至少安排一題登入任務</p>
        </div>
      </div>
      <div className="external-puzzle-links">
        {games.map((game, index) => (
          <a key={game.name} href={game.url} {...(game.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
            <span className="external-puzzle-number">{index + 1}</span>
            <span className="external-puzzle-copy"><strong>{game.name}</strong><small>{game.detail}</small></span>
            {game.external ? <ExternalLink aria-hidden="true" /> : <Play aria-hidden="true" />}
          </a>
        ))}
      </div>
    </section>
  )
}

function SystemCard({ system, guestMode = false }) {
  const isEnglish = system.code === 'english'
  const defaultLaunchUrl = learningSystemLaunchUrl(system, englishVocabUrl)
  const launchUrl = guestMode ? guestLaunchUrl(defaultLaunchUrl) : defaultLaunchUrl
  const isReady = Boolean(launchUrl)
  return (
    <article className={`system-card ${isReady ? 'system-ready' : ''}`}>
      <div className="system-card-icon">{isEnglish ? 'Aa' : system.name.slice(0, 1)}</div>
      <div className="system-copy">
        <div className="system-title-row">
          <h3>{system.name}</h3>
          <span>{guestMode && isReady ? system.audienceLabel : `${isReady ? '已開放' : '準備中'}・${system.audienceLabel}`}</span>
        </div>
        <p>{system.description}</p>
        <small>
          {guestMode
            ? '免登入使用，不會建立每日任務'
            : system.activities.length > 0
            ? `每週隨機安排 ${system.weeklyMinimum}～${system.weeklyMaximum} 次`
            : '目前提供自由練習，尚未安排專注任務'}
        </small>
      </div>
      {isReady ? (
        <a href={launchUrl} aria-label={`前往${system.name}學習系統`}>
          前往練習
        </a>
      ) : <span className="system-unavailable">尚未開放</span>}
    </article>
  )
}

function SubjectGameIcon({ system }) {
  if (system?.code === 'science') return <Atom aria-hidden="true" />
  if (system?.code === 'english') return <span aria-hidden="true">Aa</span>
  return <span aria-hidden="true">{system?.name?.slice(0, 1) || '學'}</span>
}

const subjectSectionIcons = {
  map: Map,
  basic: Pencil,
  guided: Sparkles,
  board: Puzzle,
}

function SubjectLearningSection({ section, system, guestMode, returnUrl, showBackLink = false }) {
  const SectionIcon = subjectSectionIcons[section.code]
  const actionLabel = section.code === 'map'
    ? '查看地圖'
    : section.code === 'board' ? '進入桌遊' : '開始學習'

  return (
    <section
      className={`subject-games-section subject-learning-section is-${section.code}`}
      data-learning-section={section.code}
      aria-labelledby={`subject-${section.code}-title`}
    >
      <div className="section-heading subject-learning-section-heading">
        <div>
          <div className="subject-learning-title-row">
            <span className="subject-learning-section-icon"><SectionIcon aria-hidden="true" /></span>
            <h2 id={`subject-${section.code}-title`}>{section.title}</h2>
          </div>
          <p>{section.description}</p>
        </div>
        {showBackLink && <a className="back-link" href={returnUrl}><ArrowLeft aria-hidden="true" />返回各科選擇</a>}
      </div>

      {section.games.length > 0 ? <div className="subject-game-grid">
        {section.games.map((game) => (
          <article className="subject-game-card" key={game.code}>
            <div className="subject-game-icon"><SubjectGameIcon system={system} /></div>
            <div className="subject-game-copy">
              <div className="subject-game-title-row">
                <h3>{game.name}</h3>
                {game.availability && <span>{game.availability}</span>}
              </div>
              <p>{game.description}</p>
            </div>
            <a href={guestMode ? guestLaunchUrl(game.launchUrl) : game.launchUrl} aria-label={`進入${game.name}`}>
              <Play aria-hidden="true" />{actionLabel}
            </a>
          </article>
        ))}
      </div> : <p className="subject-learning-empty">
        {section.code === 'map'
          ? '這科的冊別與章節地圖尚在規劃中，可先從下方練習開始。'
          : '目前尚未開放這一類的學習活動。'}
      </p>}
    </section>
  )
}

function SubjectGameMenu({ system, guestMode = false, adminPreview = false }) {
  const sections = subjectSectionsFor(system, englishVocabUrl, { adminPreview: !guestMode && adminPreview, guestMode })
  const returnUrl = guestMode ? '?guest=1' : './'
  if (!system) {
    return (
      <section className="subject-games-section subject-menu-empty">
        <CircleAlert aria-hidden="true" />
        <h1>找不到這個科目的學習系統</h1>
        <p>這個科目可能尚未開放，或不符合目前學生的分組設定。</p>
        <a className="primary-button" href={returnUrl}><ArrowLeft aria-hidden="true" />返回各科選擇</a>
      </section>
    )
  }

  return (
    <>
      <section className="subject-menu-hero">
        <div>
          <p className="eyebrow">{system.code.toUpperCase()} LEARNING</p>
          <h1>{system.name}學習選擇</h1>
          <p>依冊別與章節探索內容，或從下方選擇適合的練習方式。</p>
        </div>
        <div className={`subject-menu-hero-icon is-${system.code}`}><SubjectGameIcon system={system} /></div>
      </section>

      <div className="subject-learning-sections">
        {sections.map((section, index) => <SubjectLearningSection
          key={section.code}
          section={section}
          system={system}
          guestMode={guestMode}
          returnUrl={returnUrl}
          showBackLink={index === 0}
        />)}
      </div>
    </>
  )
}

function GuestPracticeHub({ requestedSubject = '' }) {
  const selectedSystem = requestedSubject
    ? guestLearningSystems.find((system) => system.code === requestedSubject)
    : null

  return (
    <div className="app-shell guest-app-shell">
      <header className="site-header">
        <a className="brand" href="?guest=1">
          <span><BookOpenCheck aria-hidden="true" /></span>
          <div>
            <p>SLJH LEARNING HUB</p>
            <strong>訪客自由練習</strong>
          </div>
        </a>
        <div className="header-actions">
          <div className="identity">
            <strong>訪客模式</strong>
            <span>不保存雲端進度</span>
          </div>
          <a className="icon-button guest-login-button" href={studentLoginHref('password')}>
            <GraduationCap aria-hidden="true" />
            <span>學生登入</span>
          </a>
        </div>
      </header>

      <main className="page-content">
        {requestedSubject ? (
          <SubjectGameMenu system={selectedSystem} guestMode />
        ) : <>
          <section className="welcome-panel guest-welcome">
            <div>
              <p className="eyebrow">GUEST PRACTICE</p>
              <h1>不用註冊，選一項開始練習</h1>
              <p>訪客不會加入班級，也不會產生每日任務。部分遊戲會把本機最佳紀錄留在這一台裝置。</p>
            </div>
            <div className="welcome-figure"><GraduationCap aria-hidden="true" /></div>
          </section>

          <aside className="guest-mode-notice" aria-label="訪客模式說明">
            <strong>訪客模式</strong>
            <span>不記名</span>
            <span>不寫入學生資料</span>
            <span>不列入教師報表</span>
          </aside>

          <FocusTrainingEntrance guestMode />

          <PuzzleGames guestMode />

          <section className="systems-section" aria-labelledby="guest-systems-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">SUBJECTS</p>
                <h2 id="guest-systems-title">選擇科目自由練習</h2>
              </div>
              <div className="button-row"><StudentLoginLinks className="back-link" label="聯絡簿學生登入"><ArrowLeft aria-hidden="true" /></StudentLoginLinks></div>
            </div>
            <div className="system-grid">
              {guestLearningSystems.map((system) => <SystemCard key={system.id} system={system} guestMode />)}
            </div>
            <p className="guest-system-note">英文單字系統目前仍依原有登入方式使用，未列入訪客練習。</p>
          </section>
        </>}
      </main>
    </div>
  )
}

const emptySystemForm = {
  id: '',
  subjectCode: '',
  subjectName: '',
  description: '',
  launchUrl: '',
  displayOrder: 10,
  weeklyMinimum: 1,
  weeklyMaximum: 3,
  audienceScope: 'common',
  isActive: true,
}

function LearningSystemManager({ onSystemsChanged }) {
  const [systems, setSystems] = useState([])
  const [form, setForm] = useState(null)
  const [status, setStatus] = useState({ loading: true, saving: false, message: '', error: '' })

  const loadSystems = async () => {
    setStatus((current) => ({ ...current, loading: true, error: '' }))
    try {
      const rows = await loadAdminLearningSystems()
      setSystems(rows)
      setStatus((current) => ({ ...current, loading: false }))
    } catch (error) {
      setStatus((current) => ({ ...current, loading: false, error: error.message }))
    }
  }

  useEffect(() => {
    loadSystems()
  }, [])

  const startCreate = () => {
    const nextOrder = systems.length === 0
      ? 10
      : Math.max(...systems.map((system) => system.displayOrder || 0)) + 10
    setForm({ ...emptySystemForm, displayOrder: nextOrder })
    setStatus((current) => ({ ...current, message: '', error: '' }))
  }

  const startEdit = (system) => {
    setForm({ ...system })
    setStatus((current) => ({ ...current, message: '', error: '' }))
  }

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setStatus((current) => ({ ...current, saving: true, message: '', error: '' }))
    try {
      await saveLearningSystem(form)
      setForm(null)
      setStatus((current) => ({ ...current, saving: false, message: '學習系統連結已儲存。' }))
      await loadSystems()
      await onSystemsChanged()
    } catch (error) {
      setStatus((current) => ({ ...current, saving: false, error: error.message }))
    }
  }

  const handleVisibility = async (system) => {
    setStatus((current) => ({ ...current, saving: true, message: '', error: '' }))
    try {
      await setLearningSystemActive(system.id, !system.isActive)
      setStatus((current) => ({
        ...current,
        saving: false,
        message: system.isActive ? '已隱藏學習系統。' : '已恢復顯示學習系統。',
      }))
      await loadSystems()
      await onSystemsChanged()
    } catch (error) {
      setStatus((current) => ({ ...current, saving: false, error: error.message }))
    }
  }

  const moveSystem = async (index, direction) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= systems.length) return
    const reordered = [...systems]
    ;[reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]]
    setSystems(reordered)
    setStatus((current) => ({ ...current, saving: true, message: '', error: '' }))
    try {
      await reorderLearningSystems(reordered.map((system) => system.id))
      setStatus((current) => ({ ...current, saving: false, message: '顯示順序已更新。' }))
      await loadSystems()
      await onSystemsChanged()
    } catch (error) {
      setStatus((current) => ({ ...current, saving: false, error: error.message }))
      await loadSystems()
    }
  }

  return (
    <section className="system-manager" aria-labelledby="system-manager-title">
      <div className="section-heading manager-heading">
        <div>
          <p className="eyebrow">ADMIN SETTINGS</p>
          <h2 id="system-manager-title">學習系統連結管理</h2>
          <p>新增科目入口、設定學生分組對象、調整順序，或暫時隱藏尚未開放的系統。</p>
        </div>
        <button className="manager-add-button" type="button" onClick={startCreate} disabled={status.saving}>
          <Plus aria-hidden="true" />新增學習系統
        </button>
      </div>

      {status.message && <p className="manager-notice success-notice">{status.message}</p>}
      {status.error && <p className="manager-notice error-notice">{status.error}</p>}

      {form && (
        <form className="system-editor" onSubmit={handleSave}>
          <div className="editor-title-row">
            <div>
              <p className="eyebrow">{form.id ? 'EDIT SYSTEM' : 'NEW SYSTEM'}</p>
              <h3>{form.id ? `編輯${form.subjectName}` : '新增科目學習系統'}</h3>
            </div>
            <button className="editor-close" type="button" onClick={() => setForm(null)} aria-label="關閉編輯表單">
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="editor-grid">
            <label>
              <span>科目代碼</span>
              <input value={form.subjectCode} onChange={(event) => updateField('subjectCode', event.target.value)} disabled={Boolean(form.id)} placeholder="例如 math" required />
              <small>{form.id ? '建立後不可更改，避免既有任務失去對應。' : '使用小寫英文，例如 science、math_game。'}</small>
            </label>
            <label>
              <span>科目名稱</span>
              <input value={form.subjectName} onChange={(event) => updateField('subjectName', event.target.value)} placeholder="例如數學" required />
            </label>
            <label className="editor-url-field">
              <span>學習系統網址</span>
              <input type="url" value={form.launchUrl} onChange={(event) => updateField('launchUrl', event.target.value)} placeholder="https://..." required />
            </label>
            <label className="editor-description-field">
              <span>簡短說明</span>
              <textarea value={form.description} onChange={(event) => updateField('description', event.target.value)} rows="2" maxLength="180" placeholder="說明這個系統可以練習什麼內容" />
            </label>
            <label>
              <span>每週最少次數</span>
              <select value={form.weeklyMinimum} onChange={(event) => updateField('weeklyMinimum', event.target.value)}>
                <option value="1">1 次</option><option value="2">2 次</option><option value="3">3 次</option>
              </select>
            </label>
            <label>
              <span>每週最多次數</span>
              <select value={form.weeklyMaximum} onChange={(event) => updateField('weeklyMaximum', event.target.value)}>
                <option value="1">1 次</option><option value="2">2 次</option><option value="3">3 次</option>
              </select>
            </label>
            <label>
              <span>顯示順序</span>
              <input type="number" min="0" max="9999" value={form.displayOrder} onChange={(event) => updateField('displayOrder', event.target.value)} required />
            </label>
            <label>
              <span>顯示對象</span>
              <select value={form.audienceScope} onChange={(event) => updateField('audienceScope', event.target.value)}>
                {learningAudienceOptions.map((option) => (
                  <option value={option.value} key={option.value}>{option.label}</option>
                ))}
              </select>
              <small>學生只會看到共同項目及符合本人分組的項目。</small>
            </label>
            <label className="editor-checkbox">
              <input type="checkbox" checked={form.isActive} onChange={(event) => updateField('isActive', event.target.checked)} />
              <span>儲存後立即顯示</span>
            </label>
          </div>
          <div className="editor-actions">
            <button className="secondary-button" type="button" onClick={() => setForm(null)}>取消</button>
            <button className="primary-button" type="submit" disabled={status.saving}>
              {status.saving ? <RefreshCw className="spin-icon" aria-hidden="true" /> : <Save aria-hidden="true" />}
              儲存設定
            </button>
          </div>
        </form>
      )}

      {status.loading ? (
        <p className="manager-empty"><RefreshCw className="spin-icon" aria-hidden="true" />正在讀取設定……</p>
      ) : systems.length === 0 ? (
        <p className="manager-empty">尚未建立任何學習系統。</p>
      ) : (
        <div className="manager-system-list">
          {systems.map((system, index) => (
            <article className={`manager-system-row ${system.isActive ? '' : 'manager-system-hidden'}`} key={system.id}>
              <LearningSystemOrderButtons
                subjectName={system.subjectName}
                index={index}
                total={systems.length}
                saving={status.saving}
                onMove={(direction) => moveSystem(index, direction)}
              />
              <div className="manager-system-copy">
                <div><strong>{system.subjectName}</strong><code>{system.subjectCode}</code><span>{system.audienceLabel}</span><span>{system.isActive ? '顯示中' : '已隱藏'}</span></div>
                <p>{system.description || '尚未填寫說明'}</p>
                <small>{system.launchUrl}・每週 {system.weeklyMinimum}～{system.weeklyMaximum} 次・{system.activities.length} 項任務</small>
              </div>
              <div className="manager-row-actions">
                <button type="button" onClick={() => startEdit(system)} disabled={status.saving}><Pencil aria-hidden="true" />編輯</button>
                <button type="button" onClick={() => handleVisibility(system)} disabled={status.saving}>
                  {system.isActive ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  {system.isActive ? '隱藏' : '恢復'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export function StaffWelcome({ displayName, adminPreview }) {
  return <section className="welcome-panel staff-welcome">
    <div>
      <p className="eyebrow">STAFF PREVIEW</p>
      <h1>{displayName}，歡迎查看各科學習入口</h1>
      <p>學生登入後，只會看到共同內容及符合本人數學、英語 A／B 分組的學習系統。</p>
      <div className="button-row">
        {adminPreview && <a className="secondary-button" href="?admin=project-tracker">系統建置與待辦</a>}
        <a className="secondary-button" href={contactBookUrl}><ArrowLeft aria-hidden="true" />返回聯絡簿</a>
      </div>
    </div>
    <div className="welcome-figure"><Brain aria-hidden="true" /></div>
  </section>
}

function LearningHub({ requestedSubject = '' }) {
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  const [selectedTaskId, setSelectedTaskId] = useState('')
  const [dismissedEyeCareKey, setDismissedEyeCareKey] = useState('')

  const load = async () => {
    if (!isSupabaseConfigured) {
      setState({ loading: false, data: null, error: '本機環境尚未設定 Supabase 連線資料。' })
      return
    }
    setState((current) => ({ ...current, loading: true, error: '' }))
    try {
      const data = await loadLearningDashboard()
      setState({ loading: false, data, error: '' })
    } catch (error) {
      console.error(error)
      setState({ loading: false, data: null, error: error.message || '讀取失敗，請稍後再試。' })
    }
  }

  useEffect(() => {
    load()
  }, [])

  const pendingTasks = useMemo(
    () => state.data?.tasks?.filter((task) => task.status !== 'completed') || [],
    [state.data],
  )
  const completedTasks = useMemo(
    () => state.data?.tasks?.filter((task) => task.status === 'completed') || [],
    [state.data],
  )
  const currentTask = resolveSelectedFocusTask(pendingTasks, selectedTaskId)
  const currentTaskPosition = currentTask
    ? completedTasks.length + pendingTasks.findIndex((task) => task.id === currentTask.id) + 1
    : 0

  const eyeCareReminder = useMemo(
    () => getEyeCareReminder(state.data?.weeklyTasks || []),
    [state.data],
  )
  const visibleEyeCareReminder = eyeCareReminder
    && dismissedEyeCareKey !== eyeCareReminder.key
    && window.sessionStorage.getItem('sljh-eye-care-dismissed') !== eyeCareReminder.key
    ? eyeCareReminder
    : null

  if (state.loading) return <LoadingScreen />
  if (state.error) return <ErrorScreen message={state.error} onRetry={load} />
  if (!state.data?.authenticated) return <LoginRequired />

  const { profile, student, systems, weeklyTasks, role, adminPreview = false, groupBySubject = {} } = state.data
  const academicSystems = systems.filter((system) => system.code !== 'focus_training')
  const visibleTotal = pendingTasks.length + completedTasks.length
  const selectedSystem = requestedSubject
    ? systems.find((system) => system.code === requestedSubject)
    : null

  const handleLogout = async () => {
    await signOutEverywhere()
    window.location.assign(contactBookUrl)
  }

  const dismissEyeCareReminder = () => {
    if (!visibleEyeCareReminder) return
    window.sessionStorage.setItem('sljh-eye-care-dismissed', visibleEyeCareReminder.key)
    setDismissedEyeCareKey(visibleEyeCareReminder.key)
  }

  const handleEyeCareRest = () => {
    dismissEyeCareReminder()
    window.location.assign(contactBookUrl)
  }

  return (
    <div className="app-shell">
      <EyeCareReminderDialog
        reminder={visibleEyeCareReminder}
        onContinue={dismissEyeCareReminder}
        onRest={handleEyeCareRest}
      />
      <header className="site-header">
        <a className="brand" href={contactBookUrl}>
          <span><BookOpenCheck aria-hidden="true" /></span>
          <div>
            <p>SLJH LEARNING HUB</p>
            <strong>各科學習系統</strong>
          </div>
        </a>
        <div className="header-actions">
          <div className="identity">
            <strong>{profile.displayName}</strong>
            <span>{student ? `${student.className}・${student.seatNumber} 號` : '教師／管理者'}</span>
          </div>
          <button type="button" className="icon-button" onClick={handleLogout} title="登出所有共用系統">
            <LogOut aria-hidden="true" />
            <span>登出</span>
          </button>
        </div>
      </header>

      <main className="page-content">
        {requestedSubject ? (
          <SubjectGameMenu system={selectedSystem} adminPreview={adminPreview} />
        ) : <>{role === 'student' ? (
          <>
            <section className="welcome-panel">
              <div>
                <p className="eyebrow">FOCUS PRACTICE</p>
                <h1>{profile.displayName}，一次完成一項就好</h1>
                <div className="welcome-identity" aria-label="學生身分與分組">
                  <span><b>姓名</b>{profile.displayName}</span>
                  <span><b>學號</b>{profile.username}</span>
                  <span><b>數學</b>{groupBySubject.math || 'B'} 組</span>
                  <span><b>英語</b>{groupBySubject.english || 'B'} 組</span>
                </div>
                <p>每天會有 1～3 項任務；一次專注一項，遊戲內也一次只呈現一題。</p>
              </div>
              <div className="welcome-figure"><Brain aria-hidden="true" /></div>
            </section>

            <div className="dashboard-grid">
              <section className="today-section" aria-labelledby="today-title">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">TODAY</p>
                    <h2 id="today-title">待完成的專注任務</h2>
                  </div>
                  <span className="daily-count">剩餘 {pendingTasks.length} 項</span>
                </div>

                {currentTask ? (
                  <>
                    {pendingTasks.length > 1 && (
                      <div className="task-choice-box" aria-label="選擇優先完成的任務">
                        <div>
                          <strong>你想先完成哪一項？</strong>
                          <span>截至今天的任務可自由選擇順序</span>
                        </div>
                        <div className="task-choice-list">
                          {pendingTasks.map((task, index) => (
                            <button
                              className={task.id === currentTask.id ? 'is-selected' : ''}
                              key={task.id}
                              type="button"
                              aria-pressed={task.id === currentTask.id}
                              onClick={() => setSelectedTaskId(task.id)}
                            >
                              <span>{index + 1}</span>
                              <span><b>{task.subjectName}</b><small>{task.activityName}</small></span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <FocusTask
                      task={currentTask}
                      position={currentTaskPosition}
                      total={visibleTotal}
                      freelySelectable={pendingTasks.length > 1}
                    />
                  </>
                ) : (
                  <div className="empty-task">
                    <div><Check aria-hidden="true" /></div>
                    <h3>{visibleTotal > 0 ? '今天的任務完成了' : '今天沒有安排必要任務'}</h3>
                    <p>可以休息一下，也可以到下方選擇自由練習。</p>
                  </div>
                )}
              </section>
              <WeeklyProgress tasks={weeklyTasks} />
            </div>
          </>
        ) : (
          <StaffWelcome displayName={profile.displayName} adminPreview={adminPreview} />
        )}

        {role === 'admin' && <LearningSystemManager onSystemsChanged={load} />}
        {role === 'admin' && <ScienceLevelManager />}

        {(role === 'student' || role === 'admin') && <LearningProgressPanel role={role} />}

        <FocusTrainingEntrance />

        <PuzzleGames />

        <section className="systems-section" aria-labelledby="systems-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SUBJECTS</p>
              <h2 id="systems-title">各科自由練習</h2>
            </div>
            <a className="back-link" href={contactBookUrl}><ArrowLeft aria-hidden="true" />返回聯絡簿</a>
          </div>
          <div className="system-grid">
            {academicSystems.map((system) => <SystemCard key={system.id} system={system} />)}
          </div>
        </section>
        </>}
      </main>
    </div>
  )
}

export default function App() {
  const searchParams = new URLSearchParams(window.location.search)
  const requestedGame = searchParams.get('game')
  const guestMode = searchParams.get('guest') === '1'
  if (searchParams.get('admin') === 'project-tracker') {
    if (guestMode) return <GuestPracticeHub />
    return <Suspense fallback={<LoadingScreen />}><AdminProjectTracker contactBookUrl={contactBookUrl} /></Suspense>
  }
  if (requestedGame === 'animal-equation') {
    return <Suspense fallback={<LoadingScreen />}><AnimalEquationExperience /></Suspense>
  }
  if (requestedGame === 'measurement-lab') {
    return guestMode ? <MeasurementLabArchivedNotice /> : <MeasurementLabAdminPreview />
  }
  if (requestedGame === 'periodic-table') return <PeriodicTableGame />
  if (requestedGame === 'chemical-formula') {
    return <Suspense fallback={<LoadingScreen />}><ChemicalFormulaOutpost /></Suspense>
  }
  if (requestedGame === 'chemical-balance') {
    return <Suspense fallback={<LoadingScreen />}><ChemicalBalanceStation /></Suspense>
  }
  if (requestedGame === 'pythagoras-challenge') {
    return <Suspense fallback={<LoadingScreen />}><PythagorasChallenge /></Suspense>
  }
  if (requestedGame === 'factor-clash') {
    return <Suspense fallback={<LoadingScreen />}><FactorClash /></Suspense>
  }
  if (requestedGame === 'schulte-static') {
    return <Suspense fallback={<LoadingScreen />}><SchulteStaticGame /></Suspense>
  }
  if (requestedGame === 'schulte-dynamic') {
    return <Suspense fallback={<LoadingScreen />}><SchulteDynamicGame /></Suspense>
  }
  if (requestedGame === 'schulte-shape') {
    return <Suspense fallback={<LoadingScreen />}><SchulteShapeGame /></Suspense>
  }
  if (requestedGame === 'schulte-phrase') {
    return <Suspense fallback={<LoadingScreen />}><SchultePhraseGame /></Suspense>
  }
  if (requestedGame === 'schulte-memorization') {
    if (guestMode) return <GuestPracticeHub />
    return <Suspense fallback={<LoadingScreen />}><SchulteMemorizationGame /></Suspense>
  }
  if (searchParams.get('focus') === 'training') {
    return <Suspense fallback={<LoadingScreen />}><FocusTrainingHub /></Suspense>
  }
  if (searchParams.get('history') === 'atlas') {
    return <Suspense fallback={<LoadingScreen />}><HistoryAtlas /></Suspense>
  }
  if (searchParams.get('geography') === 'maps') {
    return <Suspense fallback={<LoadingScreen />}><GeographyFillMap /></Suspense>
  }
  if (searchParams.get('geography') === 'detective') {
    return <Suspense fallback={<LoadingScreen />}><GeographyDetective /></Suspense>
  }
  if (searchParams.get('puzzle') === 'word-grid') {
    if (searchParams.get('mode') === 'idiom') {
      return <Suspense fallback={<LoadingScreen />}><IdiomWordGrid guestMode={guestMode} /></Suspense>
    }
    if (searchParams.get('mode') === 'news') {
      return <Suspense fallback={<LoadingScreen />}><NewsCrossword guestMode={guestMode} /></Suspense>
    }
    return <Suspense fallback={<LoadingScreen />}><WordGridPuzzle guestMode={guestMode} /></Suspense>
  }
  if (searchParams.get('puzzle') === 'number-grid') {
    return <Suspense fallback={<LoadingScreen />}><NumberGridChallenge guestMode={guestMode} /></Suspense>
  }
  if (searchParams.get('puzzle') === 'yizi') {
    return <Suspense fallback={<LoadingScreen />}><YiziQianjinHub guestMode={guestMode} /></Suspense>
  }
  if (searchParams.get('reading') === 'workshop') {
    if (guestMode) return <ReadingLoginRequired />
    return <Suspense fallback={<LoadingScreen />}><EnglishReadingWorkshop /></Suspense>
  }
  if (searchParams.get('reading') === 'practice') {
    if (guestMode) return <ReadingLoginRequired />
    return <Suspense fallback={<LoadingScreen />}><EnglishReadingPractice /></Suspense>
  }
  if (searchParams.get('learning-maps')) {
    if (guestMode) return <LearningMapLoginRequired />
    return <Suspense fallback={<LoadingScreen />}><LearningMapLibrary subjectCode={searchParams.get('learning-maps')} /></Suspense>
  }
  if (guestMode) {
    return <GuestPracticeHub requestedSubject={searchParams.get('subject') || ''} />
  }
  return <LearningHub requestedSubject={searchParams.get('subject') || ''} />
}
