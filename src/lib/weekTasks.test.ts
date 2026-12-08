import { describe, expect, it } from 'vitest'
import { statusFromTicks, weekDeadline } from './weekTasks'

describe('week status from ticked tasks', () => {
  it('starts the week on the first tick and completes it on the last', () => {
    expect(statusFromTicks(0, 3, 'planned')).toBe('planned')
    expect(statusFromTicks(1, 3, 'planned')).toBe('in-progress')
    expect(statusFromTicks(2, 3, 'in-progress')).toBe('in-progress')
    expect(statusFromTicks(3, 3, 'in-progress')).toBe('done')
  })

  it('reopens a finished week when a task is unticked', () => {
    expect(statusFromTicks(2, 3, 'done')).toBe('in-progress')
    expect(statusFromTicks(0, 3, 'done')).toBe('in-progress')
  })

  it('keeps a status the student set by hand', () => {
    expect(statusFromTicks(1, 3, 'half-done')).toBe('half-done')
    expect(statusFromTicks(0, 3, 'in-progress')).toBe('in-progress')
    // A week with no tasks cannot be changed by ticks.
    expect(statusFromTicks(0, 0, 'planned')).toBe('planned')
  })
})

describe('week deadline', () => {
  const DAY = 24 * 60 * 60 * 1000
  const created = '2026-01-05T09:00:00.000Z'
  const at = (daysAfter: number) => Date.parse(created) + daysAfter * DAY

  it('counts the days left in the current week', () => {
    expect(weekDeadline(created, 1, at(0))).toEqual({ state: 'open', label: '7 days left' })
    expect(weekDeadline(created, 1, at(4.5))).toEqual({ state: 'open', label: '3 days left' })
    expect(weekDeadline(created, 1, at(6.5))).toEqual({ state: 'today', label: 'Due today' })
  })

  it('counts the days late once the week has passed', () => {
    expect(weekDeadline(created, 1, at(7))).toEqual({ state: 'late', label: '1 day late' })
    expect(weekDeadline(created, 1, at(9.5))).toEqual({ state: 'late', label: '3 days late' })
  })

  it('says when a later week starts', () => {
    expect(weekDeadline(created, 3, at(12.5))).toEqual({ state: 'upcoming', label: 'Starts in 2 days' })
    expect(weekDeadline(created, 2, at(6))).toEqual({ state: 'upcoming', label: 'Starts in 1 day' })
  })
})
