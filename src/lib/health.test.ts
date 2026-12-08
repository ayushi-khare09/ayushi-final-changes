import { describe, expect, it } from 'vitest'
import { projectHealth } from './health'
import { buildLocalMentorSummary, parseCheckIn } from './mentorSummary'
import type { MilestoneProgress, PipelineResults, PipelineRun, ProjectIdea } from '../types/models'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-12-01T10:00:00Z')

function project(daysAgo: number, weeks = 6): ProjectIdea {
  return { id: 'prj_1', studentId: 'stu_1', title: 'Attendance tracker', description: 'A web app for attendance.', domain: 'web', durationWeeks: weeks, createdAt: new Date(NOW - daysAgo * DAY).toISOString(), latestRunId: 'run_1' }
}

function run(score = 80, risks: PipelineResults['risk']['risks'] = [], weeks = 6): PipelineRun {
  const factor = { score, summary: 'ok' }
  const results = {
    feasibility: { score, verdict: 'Feasible with Modifications', technicalFeasibility: factor, skillFeasibility: factor, timeFeasibility: factor, resourceFeasibility: factor },
    plan: { projectDurationWeeks: weeks, totalWeeks: weeks, summary: 'plan', milestones: Array.from({ length: weeks }, (_, index) => ({ week: index + 1, title: `Week ${index + 1} work`, tasks: ['Build'], dependencies: [], estimatedHours: 4, deliverables: [], status: 'planned', requiredSkills: [] })) },
    risk: { risks, summary: 'risks' },
  } as unknown as PipelineResults
  return { id: 'run_1', projectId: 'prj_1', status: 'completed', steps: [], createdAt: new Date(NOW).toISOString(), results }
}

const progress = (...weeks: [number, MilestoneProgress['status'], number][]): MilestoneProgress[] =>
  weeks.map(([week, status, daysAgo]) => ({ week, status, updatedAt: new Date(NOW - daysAgo * DAY).toISOString() }))

describe('project health', () => {
  it('is on track when every finished week is done and the student was active this week', () => {
    // Day 10: week 1 is over and done, week 2 is open.
    const health = projectHealth({ project: project(10), run: run(), progress: progress([1, 'done', 2]), now: NOW })
    expect(health.status).toBe('on-track')
    expect(health.currentWeek).toBe(2)
    expect(health.overdueWeeks).toBe(0)
    expect(health.daysSinceActivity).toBe(2)
    expect(health.score).toBeGreaterThanOrEqual(70)
  })

  it('needs attention with one overdue week', () => {
    const health = projectHealth({ project: project(10), run: run(), progress: progress([1, 'in-progress', 3]), now: NOW })
    expect(health.status).toBe('needs-attention')
    expect(health.overdueWeeks).toBe(1)
    expect(health.reasons[0]).toBe('1 week overdue')
  })

  it('is at risk when two weeks are overdue and the student has gone quiet', () => {
    const health = projectHealth({ project: project(24), run: run(70, [{ title: 'Data loss', severity: 'high', mitigation: 'Back up' }]), progress: progress([1, 'done', 20]), now: NOW })
    expect(health.status).toBe('at-risk')
    expect(health.overdueWeeks).toBe(2)
    expect(health.reasons).toContain('2 weeks overdue')
    expect(health.reasons).toContain('No updates for 20 days')
  })

  it('counts a half-done overdue week as half', () => {
    const health = projectHealth({ project: project(10), run: run(), progress: progress([1, 'half-done', 1]), now: NOW })
    expect(health.overdueWeeks).toBe(0.5)
  })

  it('uses the latest mentor message as activity', () => {
    const health = projectHealth({ project: project(30), run: run(), progress: progress([1, 'done', 25]), lastMessageAt: new Date(NOW - DAY).toISOString(), now: NOW })
    expect(health.daysSinceActivity).toBe(1)
  })

  it('needs attention while there is no blueprint, but a new project is not called inactive', () => {
    const health = projectHealth({ project: project(2), run: null, progress: [], now: NOW })
    expect(health.status).toBe('needs-attention')
    expect(health.reasons[0]).toBe('No blueprint yet')
    expect(health.factors.find(factor => factor.key === 'activity')?.score).toBe(100)
  })
})

describe('local mentor summary', () => {
  const checkIn = (week: number, completed: string, blockers: string, next: string, daysAgo: number) => ({
    role: 'student' as const,
    text: `Weekly check-in (week ${week})\nCompleted: ${completed}\nBlockers: ${blockers}\nNext focus: ${next}`,
    createdAt: new Date(NOW - daysAgo * DAY).toISOString(),
  })

  it('reads the fields of a weekly check-in', () => {
    expect(parseCheckIn(checkIn(2, 'Login page', 'none', 'Database', 0))).toMatchObject({ week: 2, completed: 'Login page', blockers: 'none', next: 'Database' })
    expect(parseCheckIn({ text: 'How do I deploy?', createdAt: '' })).toBeNull()
  })

  it('summarises check-ins and progress without inventing work', () => {
    const health = projectHealth({ project: project(10), run: run(), progress: progress([1, 'in-progress', 1]), now: NOW })
    const messages = [
      checkIn(1, 'Attendance form', 'Date picker bug', 'Fix the date picker', 1),
      { role: 'mentor' as const, text: 'Nice work.', createdAt: new Date(NOW - DAY).toISOString() },
      { role: 'student' as const, text: 'How do I test it?', createdAt: new Date(NOW).toISOString() },
    ]
    const summary = buildLocalMentorSummary('prj_1', health, messages, NOW)
    expect(summary.source).toBe('rules')
    expect(summary.attention).toBe('watch')
    expect(summary.completed).toEqual(['Attendance form'])
    expect(summary.blockers).toEqual(['Date picker bug', 'Week 1 (Week 1 work) is not finished'])
    expect(summary.nextSteps).toEqual(['Fix the date picker', 'Finish week 1: Week 1 work'])
    expect(summary.summary).toContain('Week 2 of 6.')
    expect(summary.summary).toContain('Last check-in 1 day ago.')
  })

  it('asks for a check-in when there is none and skips empty answers', () => {
    const health = projectHealth({ project: project(3), run: run(), progress: [], now: NOW })
    const summary = buildLocalMentorSummary('prj_1', health, [checkIn(1, 'nothing yet', 'none', '', 0)], NOW)
    expect(summary.completed).toEqual([])
    expect(summary.blockers).toEqual([])
    const none = buildLocalMentorSummary('prj_1', health, [], NOW)
    expect(none.summary).toContain('No weekly check-in yet.')
    expect(none.nextSteps).toContain('Send a weekly check-in from the AI mentor page')
    expect(none.attention).toBe('none')
  })
})
