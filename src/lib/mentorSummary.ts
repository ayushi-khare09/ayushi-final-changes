/**
 * A rule-based mentor summary for faculty, used in demo mode and when the AI service is not set up.
 * It reads the student's weekly check-ins and saved progress; it never invents work.
 */
import type { MentorMessage, MentorSummary } from '../types/models'
import type { ProjectHealth } from './health'

export interface CheckIn { at: string; week?: number; completed?: string; blockers?: string; next?: string }

const empty = (value?: string) => !value || /^(none|nothing( yet)?|no|n\/a|-)$/i.test(value.trim())

/** Reads one "Weekly check-in" message written by the mentor page's check-in form. */
export function parseCheckIn(message: Pick<MentorMessage, 'text' | 'createdAt'>): CheckIn | null {
  if (!/weekly check-in/i.test(message.text)) return null
  const field = (pattern: RegExp) => message.text.match(pattern)?.[1]?.trim() || undefined
  const week = Number(message.text.match(/week\s+(\d+)/i)?.[1])
  return {
    at: message.createdAt,
    week: Number.isFinite(week) ? week : undefined,
    completed: field(/completed:\s*([^\n]*)/i),
    blockers: field(/blockers?:\s*([^\n]*)/i),
    next: field(/next(?: week)?(?:'s)? focus:\s*([^\n]*)/i),
  }
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

export function buildLocalMentorSummary(projectId: string, health: ProjectHealth, messages: Pick<MentorMessage, 'role' | 'text' | 'createdAt'>[], now = Date.now()): MentorSummary {
  const checkIns = messages
    .filter(message => message.role === 'student')
    .map(parseCheckIn)
    .filter((item): item is CheckIn => item !== null)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  const latest = checkIns[0]
  const { summary: project } = health

  const completed = [
    ...checkIns.slice(0, 3).filter(item => !empty(item.completed)).map(item => item.completed!),
    ...project.milestones.filter(item => item.status === 'done').slice(-2).map(item => `Week ${item.week}: ${item.title}`),
  ]
  const overdue = project.milestones.filter(item => item.status !== 'done' && item.week < health.currentWeek)
  const blockers = [
    ...checkIns.slice(0, 2).filter(item => !empty(item.blockers)).map(item => item.blockers!),
    ...overdue.slice(0, 3).map(item => `Week ${item.week} (${item.title}) is not finished`),
  ]
  const nextSteps = [
    ...(latest && !empty(latest.next) ? [latest.next!] : []),
    ...(project.nextMilestone ? [`Finish week ${project.nextMilestone.week}: ${project.nextMilestone.title}`] : []),
    ...(!latest ? ['Send a weekly check-in from the AI mentor page'] : []),
  ]

  const days = latest ? Math.floor((now - Date.parse(latest.at)) / (24 * 60 * 60 * 1000)) : null
  const parts = [
    project.milestonesTotal
      ? `Week ${health.currentWeek} of ${project.durationWeeks}. ${project.milestonesDone} of ${plural(project.milestonesTotal, 'milestone')} done (${project.milestonePercent}% of the plan).`
      : 'The project has no blueprint yet, so there is no plan to track.',
    latest ? `Last check-in ${days === 0 ? 'today' : `${plural(days!, 'day')} ago`}.` : 'No weekly check-in yet.',
    health.reasons.length ? `Watch: ${health.reasons.slice(0, 2).join('; ').toLowerCase()}.` : 'Nothing needs attention right now.',
  ]

  return {
    projectId,
    summary: parts.join(' '),
    completed: [...new Set(completed)].slice(0, 6),
    blockers: [...new Set(blockers)].slice(0, 6),
    nextSteps: [...new Set(nextSteps)].slice(0, 5),
    attention: health.status === 'at-risk' ? 'act' : health.status === 'needs-attention' ? 'watch' : 'none',
    attentionReason: health.reasons[0] ? `${health.reasons[0]}.` : 'Progress matches the plan.',
    source: 'rules',
    createdAt: new Date(now).toISOString(),
  }
}
