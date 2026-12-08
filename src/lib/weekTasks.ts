/**
 * The weekly task checklist on the dashboard: which tasks a student has ticked, what that means
 * for the week's status, and how long is left in the week.
 * Ticks are kept in this browser; the week's status is saved the usual way (and reaches the server).
 */
import { load, save } from './storage'
import type { MilestoneStatus } from '../types/models'

/** Ticked tasks per week, remembered by their text so a plan adjustment cannot mix them up. */
export type WeekTicks = Record<number, string[]>

const key = (userId: string, projectId: string) => `tasks:${userId}:${projectId}`

export const getTicks = (userId: string, projectId: string) => load<WeekTicks>(key(userId, projectId), {})
export const saveTicks = (userId: string, projectId: string, ticks: WeekTicks) => save(key(userId, projectId), ticks)

/** The status a week should have once `done` of its `total` tasks are ticked. */
export function statusFromTicks(done: number, total: number, current: MilestoneStatus): MilestoneStatus {
  if (total <= 0) return current
  if (done >= total) return 'done'
  // A finished week with a task unticked is open again.
  if (current === 'done') return 'in-progress'
  if (done === 0) return current
  return current === 'half-done' ? 'half-done' : 'in-progress'
}

const DAY = 24 * 60 * 60 * 1000
const days = (count: number) => `${count} day${count === 1 ? '' : 's'}`

export interface WeekDeadline {
  state: 'upcoming' | 'open' | 'today' | 'late'
  label: string
}

/** Where a week of the plan stands against the calendar. Week 1 starts the day the idea was submitted. */
export function weekDeadline(createdAt: string, week: number, now: number): WeekDeadline {
  const start = Date.parse(createdAt) + (week - 1) * 7 * DAY
  const end = start + 7 * DAY
  if (now < start) return { state: 'upcoming', label: `Starts in ${days(Math.ceil((start - now) / DAY))}` }
  if (now >= end) return { state: 'late', label: `${days(Math.floor((now - end) / DAY) + 1)} late` }
  const left = Math.ceil((end - now) / DAY)
  return left <= 1 ? { state: 'today', label: 'Due today' } : { state: 'open', label: `${days(left)} left` }
}
