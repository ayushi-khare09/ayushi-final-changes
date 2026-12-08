import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CircleAlert, ShieldAlert, Sparkles } from 'lucide-react'
import { runProjectAnalysis } from '../agents/engine'
import { DOMAIN_LABELS, SKILL_CATALOG, assessSkills, rating } from '../lib/skills'
import { save } from '../lib/storage'
import type { PipelineResults, ProjectDomain, StudentProfile } from '../types/models'

/** Where an idea tried on the landing page waits until the visitor has an account (read by the Create project page). */
export const PENDING_IDEA_KEY = 'pending-idea'

const EXAMPLES: { label: string; title: string; description: string; domain: ProjectDomain }[] = [
  { label: 'Library system', title: 'Library Management System', description: 'A system that manages books, users, and transactions such as issuing and returning books. It should keep records of book availability, due dates, and user activity.', domain: 'web' },
  { label: 'Face-recognition attendance', title: 'Smart Attendance with Face Recognition', description: 'A classroom attendance system that recognises student faces from a webcam and records attendance automatically, with a teacher dashboard for reports.', domain: 'ai_ml' },
  { label: 'Plant watering sensor', title: 'Smart Plant Watering Monitor', description: 'A device that reads soil moisture with a sensor and shows the readings on a dashboard, with an alert when a plant needs watering.', domain: 'iot' },
]
const DOMAINS = Object.keys(DOMAIN_LABELS) as ProjectDomain[]
const WEEKS = [4, 6, 8, 10, 12, 16]
const HOURS = [4, 6, 8, 10, 12, 15]
const MIN_IDEA = 30
const tone = (score: number) => score >= 70 ? 'ok' : score >= 45 ? 'warn' : 'risk'

/** A stand-in student with intermediate skills, since a visitor has no profile yet. */
function typicalStudent(weeklyHours: number): StudentProfile {
  const skills = SKILL_CATALOG.map(entry => rating(entry.skill, 2))
  const now = new Date().toISOString()
  return { id: 'preview', userId: 'preview', name: 'Visitor', course: 'Student', year: '', skills, priorProjects: 'one', weeklyHours, assessment: assessSkills(skills, 'one', weeklyHours), createdAt: now, updatedAt: now }
}

/** Lets a visitor try the planner on their own idea before signing up. Runs in the browser; nothing is sent anywhere. */
export function IdeaEstimator() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [domain, setDomain] = useState<ProjectDomain>('web')
  const [weeks, setWeeks] = useState(8)
  const [hours, setHours] = useState(8)
  const [error, setError] = useState('')
  const [results, setResults] = useState<PipelineResults | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  // Any change makes the shown estimate out of date, so it is cleared until the visitor runs it again.
  const change = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setResults(null); setError('') }

  const analyse = (event?: FormEvent) => {
    event?.preventDefault()
    if (title.trim().length < 3) { setError('Give your idea a short name (at least 3 characters).'); return }
    if (description.trim().length < MIN_IDEA) { setError(`Describe the idea in a little more detail (at least ${MIN_IDEA} characters).`); return }
    setError('')
    setResults(runProjectAnalysis({ id: 'preview', studentId: 'preview', title: title.trim(), description: description.trim(), domain, durationWeeks: weeks, createdAt: new Date().toISOString() }, typicalStudent(hours)))
    // On small screens the result is below the form, so bring it into view.
    window.setTimeout(() => { if (window.innerWidth < 900) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, 60)
  }

  const useExample = (example: typeof EXAMPLES[number]) => {
    setTitle(example.title); setDescription(example.description); setDomain(example.domain); setResults(null); setError('')
  }

  const keepIdea = () => {
    save(PENDING_IDEA_KEY, { title: title.trim(), description: description.trim(), domain, customDomain: '', durationWeeks: weeks })
    navigate('/register')
  }

  const factors = results && [
    { label: 'Technical viability', value: results.feasibility.technicalFeasibility },
    { label: 'Skills match', value: results.feasibility.skillFeasibility },
    { label: 'Time fit', value: results.feasibility.timeFeasibility },
    { label: 'Resources', value: results.feasibility.resourceFeasibility },
  ]
  const milestones = results?.plan.milestones ?? []

  return (
    <div className="estimator">
      <form className="estimator-form" onSubmit={analyse} noValidate>
        <div className="estimator-examples"><span>Try an example</span>{EXAMPLES.map(example => <button type="button" key={example.label} onClick={() => useExample(example)}>{example.label}</button>)}</div>
        <label>Project name
          <input value={title} onChange={event => change(setTitle)(event.target.value)} placeholder="e.g. Campus Event Portal" maxLength={80} />
        </label>
        <label>Your idea
          <textarea value={description} onChange={event => change(setDescription)(event.target.value)} placeholder="What problem does it solve, who uses it, and what should it do?" rows={4} maxLength={1000} />
        </label>
        <div className="estimator-row">
          <label>Type
            <select value={domain} onChange={event => change(setDomain)(event.target.value as ProjectDomain)}>{DOMAINS.map(value => <option key={value} value={value}>{DOMAIN_LABELS[value]}</option>)}</select>
          </label>
          <label>Duration
            <select value={weeks} onChange={event => change(setWeeks)(Number(event.target.value))}>{WEEKS.map(value => <option key={value} value={value}>{value} weeks</option>)}</select>
          </label>
          <label>Time
            <select value={hours} onChange={event => change(setHours)(Number(event.target.value))}>{HOURS.map(value => <option key={value} value={value}>{value} h/week</option>)}</select>
          </label>
        </div>
        {error && <p className="form-error" role="alert"><CircleAlert size={15} /> {error}</p>}
        <button type="submit" className="button button-primary button-large"><Sparkles size={17} /> Estimate my project</button>
        <p className="estimator-privacy">Runs in your browser. Nothing is saved or sent until you create an account.</p>
      </form>

      <div className="estimator-result" ref={resultRef} aria-live="polite">
        {!results || !factors ? (
          <div className="estimator-empty">
            <span><Sparkles size={22} /></span>
            <strong>Your estimate appears here</strong>
            <p>A feasibility score, what to build first, a suggested tech stack, a week-by-week outline and the top risk.</p>
          </div>
        ) : <>
          <div className="estimator-score">
            <div className="health-score"><strong>{results.feasibility.score}<small> / 100</small></strong><span><i className={`dot dot-${tone(results.feasibility.score)}`} /> {results.feasibility.verdict}</span></div>
            <p>{results.feasibility.timeFeasibility.summary}</p>
          </div>
          <ul className="meter-list" aria-label="Feasibility by factor">{factors.map(factor => (
            <li key={factor.label}>
              <span>{factor.label}</span>
              <span className={`meter meter-${tone(factor.value.score)}`} role="meter" aria-label={factor.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={factor.value.score}><span style={{ width: `${factor.value.score}%` }} /></span>
              <b>{factor.value.score}%</b>
            </li>
          ))}</ul>

          <div className="estimator-columns">
            <div>
              <h4>Build first</h4>
              <ul className="check-points good compact">{results.scopeAndStack.inScope.slice(0, 4).map(text => <li key={text}>{text}</li>)}</ul>
            </div>
            <div>
              <h4>Week by week</h4>
              <ol className="estimator-weeks">{milestones.slice(0, 5).map(item => <li key={item.week}><span>{item.week}</span>{item.title}</li>)}</ol>
              {milestones.length > 5 && <p className="estimator-more">and {milestones.length - 5} more week{milestones.length - 5 === 1 ? '' : 's'}</p>}
            </div>
          </div>

          <div>
            <h4>Suggested stack</h4>
            <p className="estimator-chips">{results.scopeAndStack.techStack.slice(0, 5).map(entry => <i key={entry.layer}>{entry.choice}</i>)}</p>
          </div>
          {results.risk.risks[0] && <p className="estimator-risk"><ShieldAlert size={16} /> <span><b>Top risk: {results.risk.risks[0].title}.</b> {results.risk.risks[0].mitigation}</span></p>}

          <div className="estimator-cta">
            <button type="button" className="button button-primary" onClick={keepIdea}>Save this idea and get the full plan <ArrowRight size={16} /></button>
            <p>This estimate assumes intermediate skills. With an account, the plan uses your own skills and adds scope, milestones you can track, a mentor and reports.</p>
          </div>
        </>}
      </div>
    </div>
  )
}
