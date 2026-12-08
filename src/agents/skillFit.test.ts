import { describe, expect, it } from 'vitest'
import { skillFit } from './engine'
import type { ProjectIdea, StudentProfile } from '../types/models'

describe('skills for a project', () => {
  const idea = { title: 'Library Management System', description: 'A web app to manage books, members and returns.', domain: 'web', durationWeeks: 8 } as unknown as ProjectIdea
  const profile = (skills: [string, number][]) => ({ skills: skills.map(([skill, level]) => ({ skill, level })) }) as unknown as StudentProfile

  it('marks each needed skill as ready, basic or to learn', () => {
    const fit = skillFit(idea, profile([['JavaScript', 3], ['HTML / CSS', 2], ['SQL', 1]]))
    expect(fit.skills.map(item => [item.skill, item.status])).toEqual([['JavaScript', 'ready'], ['HTML / CSS', 'ready'], ['SQL', 'basic'], ['Git', 'missing']])
    expect(fit.ready).toBe(2)
    // A skill the student does not have at all comes before one they know a little.
    expect(fit.learnFirst).toBe('Git')
  })

  it('counts React or Node.js as JavaScript', () => {
    const fit = skillFit(idea, profile([['React', 2]]))
    expect(fit.skills.find(item => item.skill === 'JavaScript')?.status).toBe('ready')
  })

  it('has nothing to learn first when every skill is ready', () => {
    const fit = skillFit(idea, profile([['JavaScript', 2], ['HTML / CSS', 2], ['SQL', 3], ['Git', 2]]))
    expect(fit.ready).toBe(4)
    expect(fit.learnFirst).toBeUndefined()
  })
})
