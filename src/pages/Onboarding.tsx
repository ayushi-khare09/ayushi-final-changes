import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, Briefcase, Check, CircleAlert, ClipboardCheck, ExternalLink, GraduationCap, Pencil, Plus, Rocket, Sparkles, TrendingUp, Trophy, X, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { SkillMix, errorMessage } from '../components/ui'
import { Avatar } from '../components/Avatar'
import { getDetails, linkLabel, useDetails } from '../lib/personalDetails'
import { SkillQuiz, type QuizResults } from '../components/SkillQuiz'
import { EXTRA_QUIZ_SKILLS, canonicalSkillName, hasKnowledgeQuestions } from '../lib/questionBank'
import { api } from '../services/api'
import { BRANCH_SUGGESTIONS, DEGREES, DOMAIN_LABELS, EXPERIENCE_LABELS, INTEREST_DOMAINS, PROFICIENCY_HINTS, PROFICIENCY_LABELS, PURPOSE_LABELS, PURPOSE_OPTIONS, SKILL_CATALOG, TEAM_LABELS, rating } from '../lib/skills'
import type { PriorExperience, Proficiency, ProjectDomain, ProjectPurpose, StudentProfile, TeamSize } from '../types/models'

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).').max(50, 'Please keep your name under 50 characters.'),
  rollNumber: z.string().trim().min(2, 'Please enter your roll or register number.').max(30, 'Please keep this under 30 characters.').regex(/^[\w\s./-]+$/, 'Use letters, numbers, spaces and - / . only.'),
  college: z.string().trim().min(2, 'Please enter your college or university.').max(120, 'Please keep this under 120 characters.'),
  degree: z.string().min(1, 'Please select your degree.'),
  branch: z.string().trim().min(2, 'Please enter your branch or specialisation.').max(80, 'Please keep this under 80 characters.'),
  year: z.string().min(1, 'Please select your current year.'),
  purpose: z.enum(['mini', 'major'], { error: 'Please choose what the project is for.' }),
  teamSize: z.enum(['solo', 'pair', 'small', 'large']),
  interests: z.array(z.enum(['ai_ml', 'web', 'mobile', 'iot', 'data'])),
  skills: z.array(z.object({ skill: z.string(), level: z.union([z.literal(1), z.literal(2), z.literal(3)]) })).min(1, 'Pick at least one skill — beginner level counts too.'),
  priorProjects: z.enum(['none', 'one', 'several']),
  weeklyHours: z.number({ error: 'Enter the number of hours you can spend each week.' }).int('Use a whole number.').min(1, 'Plan for at least 1 hour a week.').max(40, 'Up to 40 hours a week.'),
})
type ProfileForm = z.infer<typeof profileSchema>
type Step = 'about' | 'context' | 'skills' | 'quiz' | 'result' | 'edit'
type TextField = 'name' | 'rollNumber' | 'college' | 'degree' | 'branch' | 'year' | 'weeklyHours'

const YEARS = ['1st year', '2nd year', '3rd year', '4th year', '5th year', 'Postgraduate']
const PURPOSE_ICONS: Record<ProjectPurpose, LucideIcon> = { mini: BookOpen, major: GraduationCap, internship: Briefcase, hackathon: Trophy, learning: Rocket }
const SETUP_STEPS: Step[] = ['about', 'context', 'skills', 'quiz']
const HOUR_PRESETS = [4, 6, 8, 10, 15]
/** Skills offered as chips. Anything else was typed in by the student through "Other". */
const CATALOG_SKILLS = new Set(SKILL_CATALOG.map(entry => entry.skill))
const MAX_OWN_SKILLS = 8

/** Form values for a saved profile, or empty ones for a new student (their account name is filled in for them). */
const formValues = (profile: StudentProfile | null, accountName = '', userId = ''): ProfileForm => ({
  // The name belongs to the account (Settings → Account); the form only carries it along.
  name: accountName || (profile?.name ?? ''),
  // Older accounts kept the roll number in Settings, in this browser only; it moves into the profile.
  rollNumber: profile?.rollNumber ?? (userId ? getDetails(userId).rollNumber : undefined) ?? '',
  college: profile?.college ?? '',
  degree: profile?.degree ?? '',
  // Profiles made before these fields existed kept degree and branch together in `course`.
  branch: profile?.branch ?? profile?.course ?? '',
  year: profile?.year ?? '',
  // Older profiles may hold a purpose that is no longer offered; the closest academic one is pre-selected.
  purpose: (profile?.purpose ? PURPOSE_OPTIONS.includes(profile.purpose) ? profile.purpose : profile.purpose === 'internship' ? 'major' : 'mini' : undefined) as 'mini' | 'major',
  teamSize: profile?.teamSize ?? 'solo',
  interests: (profile?.interests ?? []).filter((d): d is Exclude<ProjectDomain, 'other'> => d !== 'other'),
  skills: profile?.skills.map(s => ({ skill: s.skill, level: s.selfLevel ?? s.level })) ?? [],
  priorProjects: profile?.priorProjects ?? 'none',
  weeklyHours: profile?.weeklyHours ?? 6,
})
/** Whether a saved profile has the academic and project details (older profiles may not). */
const hasDetails = (profile: StudentProfile | null) => Boolean(profile?.college && profile.degree && profile.purpose && profile.rollNumber)

export default function Onboarding({ profile, onSaved }: { profile: StudentProfile | null; onSaved: (p: StudentProfile) => void }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  // `?edit=1` opens the edit form directly; afterwards we return to the page the link was on (if any).
  const [params] = useSearchParams()
  const returnTo = (useLocation().state as { from?: string } | null)?.from
  const editParam = params.get('edit')
  // `?edit=skills` (from the dashboard) shows only what the plan depends on: skills, past projects, hours.
  // A profile that is missing its details gets the full form instead, so nothing required stays hidden.
  const skillsOnly = editParam === 'skills' && hasDetails(profile)
  const [step, setStep] = useState<Step>(!profile ? 'about' : editParam ? 'edit' : 'result')
  // True while re-testing skills that were changed in Edit profile (as opposed to first-time setup).
  const [retesting, setRetesting] = useState(false)
  // "Other": the box for adding a skill that is not in the list.
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherText, setOtherText] = useState('')
  const [otherError, setOtherError] = useState('')
  const { register, handleSubmit, watch, setValue, trigger, reset, formState: { errors, isSubmitting }, setError } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    // No errors just for leaving a field. Steps validate on "Next" via trigger(), and fields
    // already showing an error are re-checked as the student types (see `recheck`).
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: formValues(profile, user?.name, user?.id),
  })
  const editing = step === 'edit'
  useEffect(() => { window.scrollTo({ top: 0 }) }, [step])
  // The menu's "Edit profile" can be clicked while already on this page, which doesn't remount it.
  useEffect(() => { if (editParam && profile) setStep('edit') }, [editParam]) // eslint-disable-line react-hooks/exhaustive-deps
  const skills = watch('skills')
  const priorProjects = watch('priorProjects')
  const purpose = watch('purpose')
  const teamSize = watch('teamSize')
  const interests = watch('interests')
  const weeklyHours = watch('weeklyHours')

  const setSkills = (next: ProfileForm['skills']) => setValue('skills', next, { shouldValidate: Boolean(errors.skills), shouldDirty: true })
  const recheck = (field: TextField) => ({ onChange: () => { if (errors[field]) trigger(field) } })
  const toggleSkill = (skill: string) => setSkills(skills.some(s => s.skill === skill) ? skills.filter(s => s.skill !== skill) : [...skills, { skill, level: 1 }])
  const ownSkills = skills.filter(s => !CATALOG_SKILLS.has(s.skill))
  /** Adds the typed skill. A name that matches the list selects that one instead of making a duplicate. */
  const addOther = () => {
    const name = otherText.trim().replace(/\s+/g, ' ')
    if (name.length < 2) { setOtherError('Type the name of the skill (at least 2 characters).'); return }
    if (name.length > 30) { setOtherError('Please keep the skill name under 30 characters.'); return }
    const listed = SKILL_CATALOG.find(entry => entry.skill.toLowerCase() === name.toLowerCase())?.skill
    // "mongo" becomes "MongoDB", so it gets that skill's test questions.
    const finalName = listed ?? canonicalSkillName(name)
    if (skills.some(s => s.skill.toLowerCase() === finalName.toLowerCase())) { setOtherError(`${finalName} is already selected.`); return }
    if (!listed && ownSkills.length >= MAX_OWN_SKILLS) { setOtherError(`You can add up to ${MAX_OWN_SKILLS} of your own skills.`); return }
    setSkills([...skills, { skill: finalName, level: 1 }])
    setOtherText('')
    setOtherError('')
  }
  const setLevel = (skill: string, level: Proficiency) => setSkills(skills.map(s => s.skill === skill ? { ...s, level } : s))
  const toggleInterest = (domain: ProfileForm['interests'][number]) => setValue('interests', interests.includes(domain) ? interests.filter(d => d !== domain) : [...interests, domain], { shouldDirty: true })

  const goToContext = async () => { if (await trigger(['rollNumber', 'college', 'degree', 'branch', 'year'])) setStep('context') }
  const goToSkills = async () => { if (await trigger(['purpose', 'teamSize', 'priorProjects', 'weeklyHours'])) setStep('skills') }
  const goToQuiz = async () => { if (await trigger(['skills'])) setStep('quiz') }
  const finishEdit = () => {
    setRetesting(false)
    if (returnTo && returnTo !== '/onboarding') { navigate(returnTo); return }
    setStep('result')
    if (editParam) navigate('/onboarding', { replace: true })
  }
  const cancelEdit = () => { reset(formValues(profile, user?.name, user?.id)); finishEdit() }
  /** Skills added in Edit profile, or whose self-rating changed: only these need re-testing. */
  const changedSkills = profile ? skills.filter(s => {
    const saved = profile.skills.find(o => o.skill === s.skill)
    return !saved || (saved.selfLevel ?? saved.level) !== s.level
  }).map(s => s.skill) : []
  /** Every added or re-rated skill is checked again, including ones the student typed in. */
  const quizChanges = changedSkills
  // Quiz the skills the student rated highest first: that's where an over-estimate would hurt the plan most.
  const quizSkills = [...skills].filter(s => !retesting || changedSkills.includes(s.skill)).sort((a, b) => b.level - a.level).map(s => s.skill)
  // A changed skill's old quiz result no longer matches its rating, so it isn't carried over.
  const previousQuiz = (skill: string) => changedSkills.includes(skill) ? undefined : profile?.skills.find(s => s.skill === skill)?.quiz

  /** Edit profile save: quiz only the changed skills, or save straight away if none changed. */
  const saveEdit = async () => {
    if (!(await trigger())) return
    if (!quizChanges.length) { save({}); return }
    setRetesting(true)
    setStep('quiz')
  }

  /** Saves the profile; skills not covered by this quiz keep any earlier quiz result. */
  const save = (quiz: QuizResults) => handleSubmit(async data => {
    try {
      const saved = await api.saveProfile({
        name: user?.name ?? data.name,
        rollNumber: data.rollNumber,
        college: data.college,
        degree: data.degree,
        branch: data.branch,
        // One line for places that show the course, and for the backend contract.
        course: data.degree === 'Other' ? data.branch : `${data.degree} · ${data.branch}`,
        year: data.year,
        purpose: data.purpose,
        teamSize: data.teamSize,
        interests: data.interests,
        skills: data.skills.map(s => rating(s.skill, s.level, quiz[s.skill] ?? previousQuiz(s.skill))),
        priorProjects: data.priorProjects,
        weeklyHours: data.weeklyHours,
      })
      onSaved(saved)
      if (editing || retesting) finishEdit()
      else setStep('result')
    } catch (e) {
      setError('root', { message: errorMessage(e) })
    }
  })()

  const intro = {
    about: { title: 'About you', text: 'Start with where you study. This appears on your profile.' },
    context: { title: 'Your project', text: 'A few details about how you will work, so the plan is realistic for you.' },
    skills: { title: 'Your skills', text: "Pick the skills you've used and rate each one honestly. A short quiz checks them next." },
    quiz: retesting
      ? { title: 'Check your updated skills', text: `A few quick questions on the skill${quizChanges.length === 1 ? '' : 's'} you changed. Your other quiz results are kept.` }
      : { title: 'Skill quiz', text: "A few quick questions verify your ratings. It's a check-up, not an exam." },
    result: { title: 'Your profile', text: 'Your plan and mentor guidance are built around this.' },
    edit: skillsOnly
      ? { title: 'Update your skills', text: 'Change your skills, past projects or weekly hours so your plan stays accurate.' }
      : { title: 'Edit profile', text: 'Update your details and skills, then save. Your quiz results are kept.' },
  }[step]
  const setupIndex = SETUP_STEPS.indexOf(step)
  const showAbout = step === 'about' || (editing && !skillsOnly)
  const showContext = step === 'context' || (editing && !skillsOnly)
  const showWork = step === 'context' || editing
  const showSkills = step === 'skills' || editing

  return (
    <>
      {step === 'context' && <button type="button" className="back-link" onClick={() => setStep('about')}><ArrowLeft size={15} /> Back</button>}
      {step === 'skills' && <button type="button" className="back-link" onClick={() => setStep('context')}><ArrowLeft size={15} /> Back</button>}
      {step === 'quiz' && (retesting
        ? <button type="button" className="back-link" onClick={() => { setRetesting(false); setStep('edit') }}><ArrowLeft size={15} /> Back to editing</button>
        : <button type="button" className="back-link" onClick={() => setStep('skills')}><ArrowLeft size={15} /> Back to your skills</button>)}
      {editing && <button type="button" className="back-link" onClick={cancelEdit}><ArrowLeft size={15} /> {returnTo && returnTo !== '/onboarding' ? 'Back' : 'Back to your profile'}</button>}
      <div className="form-shell onboarding-shell">
        <div className="form-intro">
          {setupIndex >= 0 && !retesting && (
            <div className="setup-progress" role="group" aria-label={`Profile setup, step ${setupIndex + 1} of ${SETUP_STEPS.length}`}>
              <span>Step {setupIndex + 1} of {SETUP_STEPS.length}</span>
              <ol aria-hidden="true">{SETUP_STEPS.map((name, index) => <li key={name} className={index < setupIndex ? 'done' : index === setupIndex ? 'current' : undefined} />)}</ol>
            </div>
          )}
          <h1>{intro.title}</h1>
          <p>{intro.text}</p>
        </div>

        {step === 'result' && profile ? <ProfileSummary profile={profile} email={user?.email} onEdit={() => setStep('edit')} onNext={() => navigate('/create')} />
          : step === 'quiz' ? <SkillQuiz skills={quizSkills} onComplete={results => save(results)} saving={isSubmitting} error={errors.root?.message} />
          : (
          <form className="form-card profile-form" onSubmit={e => { e.preventDefault(); if (editing) saveEdit(); else if (step === 'about') goToContext(); else if (step === 'context') goToSkills(); else goToQuiz() }} noValidate>
            {showAbout && <section className="form-section">
              {editing && <h2 className="form-section-title">About you</h2>}
              <div className="form-row">
                <label>College or university <span className="required-mark" aria-hidden="true">*</span>
                  <input {...register('college', recheck('college'))} placeholder="e.g. Anna University" autoComplete="organization" autoFocus={!editing} aria-invalid={!!errors.college} aria-describedby={errors.college ? 'college-error' : undefined} />
                  {errors.college && <span className="field-error" id="college-error"><CircleAlert size={13} /> {errors.college.message}</span>}
                </label>
                <label>Roll / register number <span className="required-mark" aria-hidden="true">*</span>
                  <input {...register('rollNumber', recheck('rollNumber'))} placeholder="e.g. 21MCA045" autoComplete="off" aria-invalid={!!errors.rollNumber} aria-describedby={errors.rollNumber ? 'roll-error' : 'roll-hint'} />
                  {errors.rollNumber ? <span className="field-error" id="roll-error"><CircleAlert size={13} /> {errors.rollNumber.message}</span> : <span className="field-hint" id="roll-hint">Your faculty mentor sees this.</span>}
                </label>
              </div>
              <div className="form-row">
                <label>Degree <span className="required-mark" aria-hidden="true">*</span>
                  <select {...register('degree', recheck('degree'))} aria-invalid={!!errors.degree} aria-describedby={errors.degree ? 'degree-error' : undefined}><option value="" disabled>Select your degree</option>{DEGREES.map(d => <option key={d}>{d}</option>)}</select>
                  {errors.degree && <span className="field-error" id="degree-error"><CircleAlert size={13} /> {errors.degree.message}</span>}
                </label>
                <label>Current year <span className="required-mark" aria-hidden="true">*</span>
                  <select {...register('year', recheck('year'))} aria-invalid={!!errors.year} aria-describedby={errors.year ? 'year-error' : undefined}><option value="" disabled>Select your year</option>{YEARS.map(y => <option key={y}>{y}</option>)}</select>
                  {errors.year && <span className="field-error" id="year-error"><CircleAlert size={13} /> {errors.year.message}</span>}
                </label>
              </div>
              <label>Branch or specialisation <span className="required-mark" aria-hidden="true">*</span>
                <input {...register('branch', recheck('branch'))} list="branch-suggestions" placeholder="e.g. Computer Science and Engineering" aria-invalid={!!errors.branch} aria-describedby={errors.branch ? 'branch-error' : undefined} />
                <datalist id="branch-suggestions">{BRANCH_SUGGESTIONS.map(b => <option key={b} value={b} />)}</datalist>
                {errors.branch && <span className="field-error" id="branch-error"><CircleAlert size={13} /> {errors.branch.message}</span>}
              </label>
              {!editing && <button className="button button-primary form-submit" type="submit">Continue <ArrowRight size={16} /></button>}
            </section>}

            {showContext && <section className="form-section">
              {editing && <h2 className="form-section-title">Your project</h2>}
              <fieldset className="choice-group">
                <legend className="field-label">What is this project for? <span className="required-mark" aria-hidden="true">*</span></legend>
                <p className="field-hint">It shapes the advice in your plan.</p>
                <div className="option-cards">
                  {PURPOSE_OPTIONS.map(value => {
                    const Icon = PURPOSE_ICONS[value]
                    return (
                      <label key={value} className={purpose === value ? 'option-card on' : 'option-card'}>
                        <input type="radio" value={value} {...register('purpose', { onChange: () => { if (errors.purpose) trigger('purpose') } })} />
                        <span className="option-card-icon"><Icon size={18} /></span>
                        <span className="option-card-text"><strong>{PURPOSE_LABELS[value].title}</strong><span>{PURPOSE_LABELS[value].hint}</span></span>
                        {purpose === value && <Check size={16} className="option-card-check" />}
                      </label>
                    )
                  })}
                </div>
                {errors.purpose && <p className="field-error standalone"><CircleAlert size={13} /> {errors.purpose.message}</p>}
              </fieldset>

              <fieldset className="choice-group">
                <legend className="field-label">Who are you building with?</legend>
                <p className="field-hint">Teammates add to the hours available for the project.</p>
                <div className="segmented wide">
                  {(Object.keys(TEAM_LABELS) as TeamSize[]).map(v => <label key={v} className={teamSize === v ? 'on' : undefined}><input type="radio" value={v} {...register('teamSize')} />{TEAM_LABELS[v]}</label>)}
                </div>
              </fieldset>

              <div className="choice-group">
                <div className="field-label" id="interests-label">What kinds of project interest you? <span className="optional-mark">Optional</span></div>
                <p className="field-hint" id="interests-hint">Your first choice is pre-selected when you share an idea.</p>
                <div className="skill-options" role="group" aria-labelledby="interests-label" aria-describedby="interests-hint">
                  {INTEREST_DOMAINS.map(domain => { const on = interests.includes(domain as ProfileForm['interests'][number]); return <button type="button" key={domain} aria-pressed={on} className={on ? 'skill-option selected' : 'skill-option'} onClick={() => toggleInterest(domain as ProfileForm['interests'][number])}>{on && <Check size={13} />} {DOMAIN_LABELS[domain]}</button> })}
                </div>
              </div>
            </section>}

            {showSkills && <section className="form-section">
              {editing && <h2 className="form-section-title">Your skills</h2>}
              <div className="field-label" id="skills-label">Which skills have you used? <span className="required-mark" aria-hidden="true">*</span></div>
              <p className="field-hint" id="skills-hint">Choose all that apply{skills.length > 0 && ` · ${skills.length} selected`}, then rate each one below.</p>
              <div className="skill-options" role="group" aria-labelledby="skills-label" aria-describedby="skills-hint">
                {SKILL_CATALOG.map(({ skill }) => { const on = skills.some(s => s.skill === skill); return <button type="button" key={skill} aria-pressed={on} className={on ? 'skill-option selected' : 'skill-option'} onClick={() => toggleSkill(skill)}>{on && <Check size={13} />} {skill}</button> })}
                {ownSkills.map(({ skill }) => <button type="button" key={skill} aria-pressed className="skill-option selected own" onClick={() => toggleSkill(skill)} title="Remove this skill" aria-label={`${skill}, added by you. Remove.`}><Check size={13} /> {skill} <X size={13} /></button>)}
                <button type="button" className={otherOpen ? 'skill-option other on' : 'skill-option other'} aria-expanded={otherOpen} aria-controls="other-skill" onClick={() => { setOtherOpen(value => !value); setOtherError('') }}><Plus size={13} /> Other</button>
              </div>
              {otherOpen && (
                <div className="other-skill" id="other-skill">
                  <label htmlFor="other-skill-input" className="field-label">Which skill?</label>
                  <div className="other-skill-row">
                    <input id="other-skill-input" value={otherText} maxLength={30} list="other-skill-suggestions" placeholder="e.g. Flutter, Figma, MongoDB" autoFocus aria-invalid={!!otherError} aria-describedby="other-skill-help"
                      onChange={event => { setOtherText(event.target.value); if (otherError) setOtherError('') }}
                      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addOther() } }} />
                    <datalist id="other-skill-suggestions">{EXTRA_QUIZ_SKILLS.filter(skill => !skills.some(item => item.skill === skill)).map(skill => <option key={skill} value={skill} />)}</datalist>
                    <button type="button" className="button button-ghost" onClick={addOther}>Add skill</button>
                  </div>
                  <p className={otherError ? 'field-error' : 'field-hint'} id="other-skill-help">{otherError ? <><CircleAlert size={13} /> {otherError}</> : otherText.trim().length >= 2 && !hasKnowledgeQuestions(canonicalSkillName(otherText)) && !SKILL_CATALOG.some(entry => entry.skill.toLowerCase() === otherText.trim().toLowerCase())
                    ? 'Add one skill at a time. We do not have test questions for this one yet, so you will be asked about your experience with it instead.'
                    : 'Add one skill at a time. Start typing to see skills we have test questions for; you will get three questions on the one you add.'}</p>
                </div>
              )}
              {errors.skills && <p className="field-error standalone"><CircleAlert size={13} /> {errors.skills.message ?? errors.skills.root?.message}</p>}

              {skills.length > 0 && <div className="rating-list">
                <div className="rating-key">{([1, 2, 3] as Proficiency[]).map(l => <span key={l}><strong>{PROFICIENCY_LABELS[l]}</strong> — {PROFICIENCY_HINTS[l]}</span>)}</div>
                {skills.map(s => (
                  <fieldset className="rating-row" key={s.skill}>
                    <legend>{s.skill}</legend>
                    <div className="segmented">
                      {([1, 2, 3] as Proficiency[]).map(l => <label key={l} className={s.level === l ? 'on' : undefined} title={PROFICIENCY_HINTS[l]}><input type="radio" name={`level-${s.skill}`} checked={s.level === l} onChange={() => setLevel(s.skill, l)} />{PROFICIENCY_LABELS[l]}</label>)}
                    </div>
                  </fieldset>
                ))}
              </div>}
              {step === 'skills' && <button className="button button-primary form-submit" type="submit">Continue to the skill quiz <ArrowRight size={16} /></button>}
            </section>}

            {showWork && <section className="form-section">
              {editing && <h2 className="form-section-title">Experience and time</h2>}
              <fieldset className="choice-group">
                <legend className="field-label">Have you built a project outside class before?</legend>
                <div className="segmented wide">
                  {(Object.keys(EXPERIENCE_LABELS) as PriorExperience[]).map(v => <label key={v} className={priorProjects === v ? 'on' : undefined}><input type="radio" value={v} {...register('priorProjects')} />{EXPERIENCE_LABELS[v]}</label>)}
                </div>
              </fieldset>

              <div className="choice-group">
                <label htmlFor="weekly-hours" className="field-label">Hours a week you can give the project <span className="required-mark" aria-hidden="true">*</span></label>
                <p className="field-hint">Be realistic: the timeline is planned around this number.</p>
                <div className="hours-row">
                  <span className="input-suffix"><input id="weekly-hours" type="number" min={1} max={40} inputMode="numeric" {...register('weeklyHours', { valueAsNumber: true, ...recheck('weeklyHours') })} aria-invalid={!!errors.weeklyHours} /><span>hrs</span></span>
                  <div className="hours-presets" role="group" aria-label="Common choices">
                    {HOUR_PRESETS.map(h => <button type="button" key={h} className={weeklyHours === h ? 'on' : undefined} onClick={() => setValue('weeklyHours', h, { shouldValidate: Boolean(errors.weeklyHours), shouldDirty: true })}>{h}</button>)}
                  </div>
                </div>
                {errors.weeklyHours && <p className="field-error standalone"><CircleAlert size={13} /> {errors.weeklyHours.message}</p>}
              </div>
              {step === 'context' && <button className="button button-primary form-submit" type="submit">Continue <ArrowRight size={16} /></button>}
            </section>}

            {editing && <>
              {errors.root && <p className="form-error" role="alert"><CircleAlert size={15} /> {errors.root.message}</p>}
              <div className="summary-actions">
                <button type="button" className="button button-ghost" onClick={cancelEdit} disabled={isSubmitting}>Cancel</button>
                <button type="submit" className="button button-primary" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : quizChanges.length ? <>Save & check skills <ArrowRight size={16} /></> : <><Check size={16} /> Save changes</>}</button>
              </div>
              <p className="submit-hint" aria-live="polite">{quizChanges.length
                ? `You changed ${quizChanges.join(', ')} — a quick quiz will check ${quizChanges.length === 1 ? 'it' : 'them'} before saving.`
                : 'No skill changes, so no quiz is needed.'}</p>
            </>}
          </form>
        )}
      </div>
    </>
  )
}

function ProfileSummary({ profile, email, onEdit, onNext }: { profile: StudentProfile; email?: string; onEdit: () => void; onNext: () => void }) {
  // The "Share a project idea" step is only for new students; the sidebar's New idea button covers the rest.
  const [hasProjects, setHasProjects] = useState(true)
  useEffect(() => {
    let cancelled = false
    api.listProjects().then(list => { if (!cancelled) setHasProjects(list.length > 0) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [])
  const { assessment } = profile
  const verified = profile.skills.filter(s => s.quiz && !s.quiz.selfCheck).length
  // Optional extras the student added in Settings.
  const details = useDetails(profile.userId)
  const links = [['GitHub', details.github], ['LinkedIn', details.linkedin]].filter((link): link is [string, string] => Boolean(link[1]))
  const facts: [string, string | undefined][] = [
    ['College', profile.college],
    ['Degree', profile.degree && profile.branch ? `${profile.degree === 'Other' ? '' : `${profile.degree} · `}${profile.branch}` : profile.course],
    ['Year', profile.year],
    ['Project', profile.purpose && PURPOSE_LABELS[profile.purpose].title],
    ['Team', profile.teamSize && TEAM_LABELS[profile.teamSize]],
    ['Time', `${profile.weeklyHours} hours a week`],
    ['Experience', EXPERIENCE_LABELS[profile.priorProjects]],
    ['Interests', profile.interests?.length ? profile.interests.map(d => DOMAIN_LABELS[d]).join(', ') : undefined],
    ['Roll number', profile.rollNumber ?? details.rollNumber],
    ['Phone', details.phone],
  ]
  return (
    <div className="profile-summary" role="status" aria-live="polite">
      <section className="form-card profile-card">
        <div className="profile-card-head">
          <Avatar className="profile-avatar" name={profile.name} letters={2} />
          <div>
            <h2>{profile.name}</h2>
            {email && <p>{email}</p>}
          </div>
          <button type="button" className="button button-ghost button-small" onClick={onEdit}><Pencil size={14} /> Edit profile</button>
        </div>
        {(details.bio || links.length > 0) && (
          <div className="profile-about">
            {details.bio && <p>{details.bio}</p>}
            {links.length > 0 && <ul>{links.map(([label, url]) => <li key={label}><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} aria-hidden="true" /> <span className="visually-hidden">{label}: </span>{linkLabel(url)}</a></li>)}</ul>}
          </div>
        )}
        <dl className="profile-facts">{facts.filter((fact): fact is [string, string] => Boolean(fact[1])).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {!hasDetails(profile) && <p className="profile-incomplete"><CircleAlert size={15} /> <span>Your profile is missing a few details. <button type="button" className="link-button" onClick={onEdit}>Complete it</button> so your plan can use them.</span></p>}
      </section>

      <section className="form-card">
        <div className="skills-head">
          <h2>Your skills</h2>
          <p>{verified} of {profile.skills.length} checked by the quiz. Your plan is built around these levels.</p>
          <SkillMix levels={profile.skills.map(s => s.level)} />
        </div>
        <div className="assessment-block">
          <span className="muted-label"><ClipboardCheck size={13} /> SKILL LEVELS</span>
          <ul className="skill-results">
            {profile.skills.map(s => (
              <li key={s.skill}>
                <span className="skill-results-name">{s.skill}</span>
                <span className={`level-pill l${s.level}`}>{PROFICIENCY_LABELS[s.level]}</span>
                <span className="skill-results-source">
                  {s.quiz
                    ? <><Check size={12} /> {s.quiz.selfCheck ? 'Experience check' : 'Quiz'} {s.quiz.correct}/{s.quiz.total}{s.quiz.level !== (s.selfLevel ?? s.level) && <> · you said {PROFICIENCY_LABELS[s.selfLevel].toLowerCase()}</>}</>
                    : 'Self-rated'}
                </span>
              </li>
            ))}
          </ul>
          {verified < profile.skills.length && <p className="field-hint">Self-rated skills count at the level you chose.</p>}
        </div>
        {assessment.strengths.length > 0 && <div className="assessment-block"><span className="muted-label"><Sparkles size={13} /> YOUR STRENGTHS</span><div className="tag-list">{assessment.strengths.map(s => <span className="tag" key={s}>{s}</span>)}</div></div>}
        {assessment.growthAreas.length > 0 && <div className="assessment-block"><span className="muted-label"><TrendingUp size={13} /> WORTH GROWING</span><ul className="plain-list">{assessment.growthAreas.map(g => <li key={g}>{g}</li>)}</ul></div>}
        {!hasProjects && <button type="button" className="button button-primary form-submit" onClick={onNext}>Share an idea <ArrowRight size={16} /></button>}
      </section>
    </div>
  )
}
