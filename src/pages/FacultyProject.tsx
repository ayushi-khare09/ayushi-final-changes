import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bot, CalendarCheck, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react'
import { PageLoading, errorMessage } from '../components/ui'
import { api } from '../services/api'
import { projectHealth } from '../lib/health'
import { parseCheckIn } from '../lib/mentorSummary'
import { weekDeadline } from '../lib/weekTasks'
import type { FacultyProjectView, MentorSummary, MilestoneStatus } from '../types/models'
import { HealthBadge, domainLabel, lastUpdateText } from './FacultyDashboard'
import { FeedbackPanel } from '../components/FacultyFeedback'
import { MentorAssignment } from '../components/MentorAssignment'

const STATUS_TEXT: Record<MilestoneStatus, string> = { planned: 'Not started', 'in-progress': 'In progress', 'half-done': 'Half done', done: 'Completed' }
const ATTENTION_TEXT: Record<MentorSummary['attention'], string> = { none: 'No action needed', watch: 'Keep an eye on it', act: 'Talk to the student' }
const meterTone = (score: number) => score >= 70 ? 'ok' : score >= 45 ? 'warn' : 'risk'
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** One student project in detail: health factors, weekly plan, risks, check-ins and the mentor summary. */
export default function FacultyProject() {
  const { projectId = '' } = useParams()
  const [view, setView] = useState<FacultyProjectView | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api.getFacultyProject(projectId)
      .then(found => { if (!cancelled) setView(found) })
      .catch(e => { if (!cancelled) { setView(null); setError(errorMessage(e)) } })
    return () => { cancelled = true }
  }, [projectId])

  const health = useMemo(() => view ? projectHealth({ project: view.project, run: view.run, progress: view.progress, lastMessageAt: view.lastMessageAt }) : null, [view])

  if (view === undefined) return <PageLoading message="Loading project…" />
  if (!view || !health) return (
    <div className="empty-state">
      <h1>Project not found</h1>
      <p>{error ?? 'This project may have been deleted by the student.'}</p>
      <Link className="button button-primary" to="/faculty">Back to student projects</Link>
    </div>
  )

  const results = view.run?.results
  const summary = view.summary
  const now = Date.now()

  const refreshSummary = async () => {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const next = await api.generateMentorSummary(view)
      if (next.unchanged) setInfo('No new activity since this summary, so it stays the same.')
      setView({ ...view, summary: next })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Link className="back-link" to="/faculty"><ArrowLeft size={15} /> Student projects</Link>
      <header className="page-header faculty-head">
        <div>
          <h1>{view.project.title}</h1>
          <p>{view.student.name}{view.student.rollNumber && ` (${view.student.rollNumber})`}{view.student.course && ` · ${view.student.course}`}{view.student.year && ` · ${view.student.year}`}{view.student.weeklyHours && ` · ${view.student.weeklyHours} h/week`}</p>
          <p className="faculty-meta">{domainLabel(view)} · week {health.currentWeek} of {view.project.durationWeeks} · last update: {lastUpdateText(health).toLowerCase()}</p>
          <MentorAssignment projectId={view.project.id} mentor={view.mentor ?? null} onChange={mentor => setView({ ...view, mentor })} />
        </div>
        <HealthBadge health={health} />
      </header>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="panel" aria-labelledby="fp-summary">
            <div className="panel-head">
              <h2 id="fp-summary"><Sparkles size={17} /> Mentor summary</h2>
              <button className="button button-small" type="button" onClick={refreshSummary} disabled={busy}><RefreshCw size={14} className={busy ? 'spin' : undefined} /> {busy ? 'Writing…' : summary ? 'Refresh' : 'Generate'}</button>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            {info && <p className="summary-info" role="status">{info}</p>}
            {summary ? <div className="mentor-summary">
              <p className={`summary-attention attention-${summary.attention}`}><strong>{ATTENTION_TEXT[summary.attention]}</strong> {summary.attentionReason}</p>
              <p>{summary.summary}</p>
              <div className="summary-lists">
                <SummaryList title="Completed" items={summary.completed} empty="Nothing reported yet" />
                <SummaryList title="Blockers" items={summary.blockers} empty="None reported" />
                <SummaryList title="Next steps" items={summary.nextSteps} empty="Not set" />
              </div>
              <p className="summary-source"><Bot size={13} /> {summary.source === 'ai' ? 'Written by the AI summary agent' : 'Built from check-ins and progress (no AI)'} · updated {new Date(summary.createdAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
            </div> : <p className="panel-empty">No summary yet. Generate one to see what the student finished, what blocks them and what comes next.</p>}
          </section>

          <FeedbackPanel projectId={view.project.id} studentName={view.student.name} initial={view.notes ?? []} />

          <section className="panel" aria-labelledby="fp-plan">
            <div className="panel-head"><h2 id="fp-plan">Weekly plan</h2><span className="panel-sub">{health.summary.milestonesDone} of {health.summary.milestonesTotal} done · {health.summary.milestonePercent}%</span></div>
            {health.summary.milestones.length ? <ol className="faculty-weeks">{health.summary.milestones.map(item => {
              const deadline = weekDeadline(view.project.createdAt, item.week, now)
              const late = item.status !== 'done' && deadline.state === 'late'
              return <li key={item.week} className={late ? 'late' : undefined}>
                <span className="week-no">W{item.week}</span>
                <span className="week-title">{item.title}</span>
                <span className={`week-status status-${item.status}`}>{STATUS_TEXT[item.status]}</span>
                <span className="week-due">{item.status === 'done' ? '' : deadline.label}</span>
              </li>
            })}</ol> : <p className="panel-empty">No plan yet: the student has not finished an analysis.</p>}
          </section>
        </div>

        <div className="dash-col">
          <section className="panel" aria-labelledby="fp-health">
            <div className="panel-head"><h2 id="fp-health">Project health</h2></div>
            <div className="health-score">
              <strong>{health.score}<small> / 100</small></strong>
              <span><i className={`dot dot-${meterTone(health.score)}`} /> {health.reasons[0] ?? 'Progress matches the plan'}</span>
            </div>
            <ul className="meter-list" aria-label="Health by factor">{health.factors.map(factor => (
              <li key={factor.key} title={factor.detail}>
                <span>{factor.label}</span>
                <span className={`meter meter-${meterTone(factor.score)}`} role="meter" aria-label={factor.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={factor.score}><span style={{ width: `${factor.score}%` }} /></span>
                <b>{factor.score}</b>
              </li>
            ))}</ul>
            <ul className="factor-notes">{health.factors.map(factor => <li key={factor.key}><b>{factor.label}:</b> {factor.detail}</li>)}</ul>
            {results && <>
              <h3 className="panel-subhead">Top risks</h3>
              <ul className="risk-mini">{results.risk.risks.slice(0, 3).map(item => (
                <li key={item.title}><ShieldAlert size={16} className={`sev-${item.severity}`} /><span>{item.title}</span><b className={`sev-label sev-${item.severity}`}>{item.severity}</b></li>
              ))}</ul>
            </>}
          </section>

          <section className="panel" aria-labelledby="fp-checkins">
            <div className="panel-head"><h2 id="fp-checkins"><CalendarCheck size={17} /> Weekly check-ins</h2></div>
            {view.checkIns?.length ? <ul className="checkin-list">{view.checkIns.slice(0, 4).map(message => {
              const item = parseCheckIn(message)
              return <li key={message.id}>
                <span className="checkin-date">{item?.week ? `Week ${item.week} · ` : ''}{date(message.createdAt)}</span>
                {item?.completed && <span><b>Done:</b> {item.completed}</span>}
                {item?.blockers && <span><b>Blockers:</b> {item.blockers}</span>}
                {item?.next && <span><b>Next:</b> {item.next}</span>}
              </li>
            })}</ul> : <p className="panel-empty">The student has not sent a weekly check-in yet.</p>}
          </section>
        </div>
      </div>
    </>
  )
}

function SummaryList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return <div>
    <h3>{title}</h3>
    {items.length ? <ul>{items.map(item => <li key={item}>{item}</li>)}</ul> : <p className="muted">{empty}</p>}
  </div>
}
