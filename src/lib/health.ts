/**
 * Project health for the faculty dashboard: one 0–100 score and a status, built from the
 * blueprint, the saved weekly progress, the risks and how recently the student was active.
 * Pure, so the same numbers appear in demo mode and with the server backend.
 */
import { summarizeProject, type ProjectSummary } from './projectSummary'
import type { MilestoneProgress, PipelineRun, ProjectIdea } from '../types/models'
import { weekDeadline } from './weekTasks'

const DAY = 24 * 60 * 60 * 1000

export type HealthStatus = 'on-track' | 'needs-attention' | 'at-risk'

export interface HealthFactor {
  key: 'feasibility' | 'schedule' | 'risks' | 'activity'
  label: string
  /** 0–100, higher is healthier. */
  score: number
  detail: string
}

export interface ProjectHealth {
  score: number
  status: HealthStatus
  /** The plan week the calendar is in now, 1 to the project length. */
  currentWeek: number
  /** Weeks whose deadline has passed and are not done (a half-done week counts as half). */
  overdueWeeks: number
  /** Days since the last progress update or mentor message; null when there was none. */
  daysSinceActivity: number | null
  factors: HealthFactor[]
  /** Short plain reasons, most important first, for the status badge and the summary. */
  reasons: string[]
  summary: ProjectSummary
}

export interface HealthInput {
  project: ProjectIdea
  run: PipelineRun | null
  progress: MilestoneProgress[]
  /** Latest student message to the mentor (check-ins included). */
  lastMessageAt?: string | null
  now?: number
}

const WEIGHTS = { feasibility: 0.25, schedule: 0.35, risks: 0.15, activity: 0.25 }
const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)))
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

export const HEALTH_LABEL: Record<HealthStatus, string> = { 'on-track': 'On track', 'needs-attention': 'Needs attention', 'at-risk': 'At risk' }

export function projectHealth({ project, run, progress, lastMessageAt, now = Date.now() }: HealthInput): ProjectHealth {
  const summary = summarizeProject(project, run, progress)
  const results = run?.results
  const currentWeek = Math.min(project.durationWeeks, Math.max(1, Math.floor((now - Date.parse(project.createdAt)) / (7 * DAY)) + 1))
  const reasons: string[] = []

  // Feasibility: the agents' score, or a neutral value while there is no blueprint yet.
  const feasibilityScore = results ? results.feasibility.score : 50
  const feasibility: HealthFactor = {
    key: 'feasibility',
    label: 'Feasibility',
    score: clamp(feasibilityScore),
    detail: results ? `${results.feasibility.score}/100, ${results.feasibility.verdict}` : 'No blueprint yet',
  }
  if (!results) reasons.push(run?.status === 'failed' ? 'The analysis failed and has not been run again' : 'No blueprint yet')
  else if (results.feasibility.score < 50) reasons.push(`Low feasibility (${results.feasibility.score}/100)`)

  // Schedule: weeks whose seven days are over but are not done.
  const overdue = summary.milestones.filter(item => item.status !== 'done' && weekDeadline(project.createdAt, item.week, now).state === 'late')
  const overdueWeeks = overdue.reduce((sum, item) => sum + (item.status === 'half-done' ? 0.5 : 1), 0)
  const schedule: HealthFactor = {
    key: 'schedule',
    label: 'Schedule',
    score: results ? clamp(100 - overdueWeeks * 30) : 50,
    detail: !results ? 'No plan to compare against' : overdue.length ? `${plural(overdue.length, 'week')} overdue (week ${overdue.map(item => item.week).join(', ')})` : `Week ${currentWeek} of ${project.durationWeeks}, nothing overdue`,
  }
  if (overdue.length) reasons.unshift(`${plural(overdue.length, 'week')} overdue`)

  // Risks: how many high and medium risks the risk agent found.
  const risks = results?.risk.risks ?? []
  const high = risks.filter(risk => risk.severity === 'high').length
  const medium = risks.filter(risk => risk.severity === 'medium').length
  const riskFactor: HealthFactor = {
    key: 'risks',
    label: 'Risks',
    score: results ? clamp(100 - high * 25 - medium * 8) : 50,
    detail: results ? `${plural(high, 'high risk')}, ${medium} medium` : 'Not assessed yet',
  }
  if (high >= 2) reasons.push(`${high} high risks`)

  // Activity: the latest milestone update or mentor message.
  const times = [...progress.map(item => item.updatedAt), lastMessageAt].filter((value): value is string => Boolean(value)).map(value => Date.parse(value))
  const lastActivity = times.length ? Math.max(...times) : null
  const daysSinceActivity = lastActivity === null ? null : Math.max(0, Math.floor((now - lastActivity) / DAY))
  const projectAge = Math.floor((now - Date.parse(project.createdAt)) / DAY)
  const quietDays = daysSinceActivity ?? projectAge
  const activityScore = quietDays <= 7 ? 100 : quietDays <= 14 ? 60 : quietDays <= 21 ? 30 : 0
  const activity: HealthFactor = {
    key: 'activity',
    label: 'Activity',
    score: activityScore,
    detail: daysSinceActivity === null ? (projectAge <= 7 ? 'New project, no updates yet' : `No updates in ${plural(projectAge, 'day')}`) : daysSinceActivity === 0 ? 'Updated today' : `Last update ${plural(daysSinceActivity, 'day')} ago`,
  }
  if (quietDays > 14) reasons.push(`No updates for ${plural(quietDays, 'day')}`)

  const factors = [feasibility, schedule, riskFactor, activity]
  const score = clamp(factors.reduce((sum, factor) => sum + factor.score * WEIGHTS[factor.key], 0))
  const status: HealthStatus = overdueWeeks >= 2 || score < 50 || quietDays > 21
    ? 'at-risk'
    : overdueWeeks > 0 || score < 70 || quietDays > 14 || !results
      ? 'needs-attention'
      : 'on-track'
  if (status !== 'on-track' && !reasons.length) reasons.push(`Health score ${score}/100`)

  return { score, status, currentWeek, overdueWeeks, daysSinceActivity, factors, reasons, summary }
}
