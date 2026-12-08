import { describe, expect, it } from 'vitest'
import { MAX_QUIZ_SKILLS, QUESTION_BANK, buildQuiz, canonicalSkillName, experienceQuestions, hasKnowledgeQuestions, quizSelection } from './questionBank'
import { SKILL_CATALOG, quizLevel } from './skills'

describe('question bank', () => {
  it('has one easy, one medium and one hard question for every skill, each with a valid answer', () => {
    const skills = [...new Set(QUESTION_BANK.map(question => question.skill))]
    for (const skill of skills) {
      const questions = QUESTION_BANK.filter(question => question.skill === skill)
      expect(questions.map(question => question.difficulty).sort(), skill).toEqual([1, 2, 3])
      for (const question of questions) {
        expect(question.answer, question.id).toBeGreaterThanOrEqual(0)
        expect(question.answer, question.id).toBeLessThan(question.options.length)
        expect(new Set(question.options).size, question.id).toBe(question.options.length)
      }
    }
    expect(new Set(QUESTION_BANK.map(question => question.id)).size).toBe(QUESTION_BANK.length)
    // Every skill offered as a chip can be quizzed.
    for (const { skill } of SKILL_CATALOG) expect(hasKnowledgeQuestions(skill), skill).toBe(true)
  })

  it('recognises other names for skills it has questions for', () => {
    expect(canonicalSkillName('mongo')).toBe('MongoDB')
    expect(canonicalSkillName('  Dart ')).toBe('Flutter')
    expect(canonicalSkillName('TS')).toBe('TypeScript')
    expect(hasKnowledgeQuestions(canonicalSkillName('firestore'))).toBe(true)
    expect(hasKnowledgeQuestions(canonicalSkillName('blender'))).toBe(true)
    expect(canonicalSkillName('k8s')).toBe('Kubernetes')
    expect(canonicalSkillName('golang')).toBe('Go')
    // An unknown skill keeps the name the student typed.
    expect(canonicalSkillName('Quantum Knitting')).toBe('Quantum Knitting')
    expect(hasKnowledgeQuestions('Quantum Knitting')).toBe(false)
  })
})

describe('quiz for skills a student adds', () => {
  it('asks real questions when the bank has them', () => {
    const quiz = buildQuiz(['MongoDB'])
    expect(quiz).toHaveLength(3)
    expect(quiz.every(question => question.kind === undefined)).toBe(true)
    expect(quiz.map(question => question.difficulty)).toEqual([1, 2, 3])
  })

  it('asks three experience questions for a skill with none, matching the three levels', () => {
    const quiz = buildQuiz(['Quantum Knitting'])
    expect(quiz).toHaveLength(3)
    expect(quiz.every(question => question.kind === 'experience' && question.prompt.includes('Quantum Knitting'))).toBe(true)
    // "Yes" to the first is beginner, to the first two intermediate, to all three advanced.
    const [easy, medium, hard] = experienceQuestions('Quantum Knitting').map(question => question.difficulty)
    expect(quizLevel([easy])).toBe(1)
    expect(quizLevel([easy, medium])).toBe(2)
    expect(quizLevel([easy, medium, hard])).toBe(3)
  })

  it('never skips an added skill, even beyond the usual limit', () => {
    const listed = SKILL_CATALOG.slice(0, MAX_QUIZ_SKILLS + 2).map(entry => entry.skill)
    const selection = quizSelection([...listed, 'Quantum Knitting'])
    expect(selection.slice(0, MAX_QUIZ_SKILLS)).toEqual(listed.slice(0, MAX_QUIZ_SKILLS))
    expect(selection).toContain('Quantum Knitting')
    // Listed skills past the limit still keep their self-rating.
    expect(selection).not.toContain(listed[MAX_QUIZ_SKILLS])
  })
})
