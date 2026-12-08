import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, CircleAlert, ClipboardCheck, X } from 'lucide-react'
import { MAX_QUIZ_SKILLS, buildQuiz, hasKnowledgeQuestions, quizSelection } from '../lib/questionBank'
import { quizLevel } from '../lib/skills'
import { api, isDemoMode } from '../services/api'
import type { SkillQuizResult } from '../types/models'

export type QuizResults = Record<string, SkillQuizResult>

interface Props {
  /** Skills to test, most important first. The first MAX_QUIZ_SKILLS are quizzed, plus any skill the student added themselves. */
  skills: string[]
  onComplete: (results: QuizResults) => void
  saving: boolean
  error?: string
}

export function SkillQuiz({ skills, onComplete, saving, error }: Props) {
  const quizzedSkills = useMemo(() => quizSelection(skills), []) // eslint-disable-line react-hooks/exhaustive-deps
  const uncovered = useMemo(() => quizzedSkills.filter(skill => !hasKnowledgeQuestions(skill)), [quizzedSkills])
  const [questions, setQuestions] = useState(() => buildQuiz(skills)) // built once so options don't reshuffle mid-quiz
  // With the backend on, skills the bank does not cover get questions written for that technology.
  const [preparing, setPreparing] = useState(!isDemoMode && uncovered.length > 0)
  useEffect(() => {
    if (!preparing) return
    let cancelled = false
    Promise.all(uncovered.map(skill => api.getQuizQuestions(skill))).then(sets => {
      if (cancelled) return
      setQuestions(current => quizzedSkills.flatMap(skill => {
        const written = sets[uncovered.indexOf(skill)]
        return written?.length ? written : current.filter(question => question.skill === skill)
      }))
      setPreparing(false)
    })
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [started, setStarted] = useState(false)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [correctIds, setCorrectIds] = useState<string[]>([])
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => { if (started) headingRef.current?.focus() }, [started, index])

  const question = questions[index]
  const isLast = index === questions.length - 1
  const minutes = Math.max(1, Math.round(questions.length * .35))
  // Skills that still only have the experience check (no bank questions, and none written for them).
  const ownSkills = quizzedSkills.filter(skill => questions.some(item => item.skill === skill && item.kind === 'experience'))
  const isExperience = question?.kind === 'experience'

  const check = () => {
    if (selected === null) return
    setChecked(true)
    if (selected === question.answer) setCorrectIds(ids => [...ids, question.id])
  }

  const next = () => {
    // An experience question is not "checked": answering Yes counts, and the quiz moves straight on.
    const counted = isExperience && selected === question.answer ? [...correctIds, question.id] : correctIds
    if (isExperience) setCorrectIds(counted)
    if (!isLast) { setIndex(i => i + 1); setSelected(null); setChecked(false); return }
    const takenAt = new Date().toISOString()
    const results: QuizResults = {}
    for (const skill of quizzedSkills) {
      const asked = questions.filter(q => q.skill === skill)
      const right = asked.filter(q => counted.includes(q.id))
      const selfCheck = asked.every(q => q.kind === 'experience')
      results[skill] = { correct: right.length, total: asked.length, level: quizLevel(right.map(q => q.difficulty)), takenAt, ...(selfCheck ? { selfCheck } : {}) }
    }
    onComplete(results)
  }

  if (!started) return (
    <div className="form-card quiz-intro">
      <span className="quiz-badge"><ClipboardCheck size={18} /></span>
      <h2>Quick skill quiz</h2>
      <p><strong>{questions.length} questions · about {minutes} minute{minutes === 1 ? '' : 's'}.</strong> Three short questions per skill, from easy to hard. This checks your self-ratings so the agents plan around what you can really do.</p>
      <div className="tag-list">{quizzedSkills.map(s => <span className="tag neutral" key={s}>{s}</span>)}</div>
      {skills.length > quizzedSkills.length && <p className="field-hint">We'll test your top {MAX_QUIZ_SKILLS} skills. The rest keep your self-rating.</p>}
      {!preparing && ownSkills.length > 0 && <p className="field-hint">We do not have test questions for {ownSkills.join(', ')} yet, so you get three quick questions about your experience with {ownSkills.length === 1 ? 'it' : 'them'} instead.</p>}
      <ul className="plain-list quiz-rules"><li>No time limit, and you'll see the answer after each question.</li><li>It isn't graded — it only helps the agents plan at the right level.</li></ul>
      {error && <p className="form-error" role="alert"><CircleAlert size={15} /> {error}</p>}
      <button type="button" className="button button-primary form-submit" onClick={() => setStarted(true)} disabled={saving || preparing}>{preparing ? 'Preparing your questions…' : <>Start quiz <ArrowRight size={16} /></>}</button>
    </div>
  )

  const correct = checked && selected === question.answer
  return (
    <div className="form-card quiz-card">
      <div className="quiz-progress">
        <span>Question {index + 1} of {questions.length}</span>
        <span className="tag neutral">{question.skill}{isExperience && ' · experience check'}</span>
      </div>
      <div className="progress-track" role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index + (checked ? 1 : 0)}><span style={{ width: `${((index + (checked ? 1 : 0)) / questions.length) * 100}%` }} /></div>
      {isExperience && <p className="field-hint quiz-experience-note">Answer honestly. There is no right or wrong here; it sets the level your plan is built for.</p>}

      <h2 className="quiz-question" ref={headingRef} tabIndex={-1} id="quiz-question">{question.prompt}</h2>
      {question.code && <pre className="quiz-code"><code>{question.code}</code></pre>}

      <div className="quiz-options" role="radiogroup" aria-labelledby="quiz-question">
        {question.options.map((option, i) => {
          const state = !checked ? (selected === i ? 'selected' : '') : i === question.answer ? 'right' : selected === i ? 'wrong' : 'dim'
          return (
            <label key={option} className={`quiz-option ${state}`}>
              <input type="radio" name={question.id} checked={selected === i} disabled={checked} onChange={() => setSelected(i)} />
              <span className="quiz-letter" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
              <span className="quiz-text">{option}</span>
              {checked && i === question.answer && <Check size={16} aria-label="Correct answer" />}
              {checked && selected === i && i !== question.answer && <X size={16} aria-label="Your answer" />}
            </label>
          )
        })}
      </div>

      <div aria-live="polite">
        {checked && <div className={`quiz-feedback ${correct ? 'right' : 'wrong'}`}><strong>{correct ? 'Correct!' : 'Not quite.'}</strong> {question.explanation}</div>}
      </div>
      {error && <p className="form-error" role="alert"><CircleAlert size={15} /> {error}</p>}

      {isExperience
        ? <button type="button" className="button button-primary form-submit" onClick={next} disabled={selected === null || saving}>{isLast ? (saving ? 'Saving your results…' : 'See my results') : 'Next question'} <ArrowRight size={16} /></button>
        : !checked
        ? <button type="button" className="button button-primary form-submit" onClick={check} disabled={selected === null}>Check answer</button>
        : <button type="button" className="button button-primary form-submit" onClick={next} disabled={saving}>{isLast ? (saving ? 'Saving your results…' : 'See my results') : 'Next question'} <ArrowRight size={16} /></button>}
    </div>
  )
}
