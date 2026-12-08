/**
 * Deterministic demo analysis. It reads the idea for recognisable features, compares the work
 * with the student's skills and available hours, and builds a blueprint specific to the project.
 * Live mode replaces this with the LLM pipeline; the output shape is the same.
 */
import type {
  FeasibilityResult,
  MilestonePlanResult,
  PipelineRun,
  ProjectIdea,
  RiskResult,
  ScopeAndStackResult,
  Severity,
  StudentProfile,
} from '../types/models'
import { TEAM_PEOPLE } from '../lib/skills'

type Complexity = FeasibilityResult['implementationComplexity']
type Kind = 'ml' | 'web' | 'mobile' | 'iot' | 'data' | 'general'
type StackItem = ScopeAndStackResult['techStack'][number]

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
const listText = (items: string[]) => items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

/**
 * Whole-word keyword test. A trailing * matches any word ending ("predict*" matches "prediction").
 * Matching whole words matters: "ai" must not match "maintain", nor "ml" match "html".
 */
const has = (text: string, ...terms: string[]) => terms.some(term => {
  const prefix = term.endsWith('*')
  const body = (prefix ? term.slice(0, -1) : term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b${body}${prefix ? '\\w*' : 's?'}\\b`, 'i').test(text)
})

const pickVerdict = (score: number): FeasibilityResult['verdict'] => {
  if (score >= 85) return 'Highly Feasible'
  if (score >= 70) return 'Feasible with Modifications'
  if (score >= 55) return 'Moderately Feasible'
  if (score >= 35) return 'Challenging'
  return 'Not Recommended in Current Form'
}

const ML_TERMS = ['ai', 'ml', 'machine learning', 'deep learning', 'neural*', 'predict*', 'forecast*', 'recommend*', 'computer vision', 'classif*', 'recogni*', 'nlp', 'chatbot*']

/** The kind of build. The domain the student chose wins; "other" is inferred from the wording. */
function projectKind(project: ProjectIdea, text: string): Kind {
  const byDomain: Partial<Record<ProjectIdea['domain'], Kind>> = { ai_ml: 'ml', web: 'web', mobile: 'mobile', iot: 'iot', data: 'data' }
  const declared = byDomain[project.domain]
  if (declared) return declared
  if (has(text, ...ML_TERMS)) return 'ml'
  if (has(text, 'arduino', 'raspberry', 'esp32', 'sensor*', 'hardware', 'iot', 'robot*')) return 'iot'
  if (has(text, 'android', 'ios', 'mobile app', 'flutter')) return 'mobile'
  if (has(text, 'dataset*', 'analytics', 'visuali*', 'data analysis')) return 'data'
  if (has(text, 'web', 'website', 'portal', 'dashboard', 'platform', 'online', 'management system', 'app')) return 'web'
  return 'general'
}

function complexityFromText(text: string, kind: Kind): Complexity {
  const high = ['ai', 'ml', 'machine learning', 'deep learning', 'computer vision', 'healthcare', 'traffic', 'diagnos*', 'recommend*', 'blockchain', 'iot', 'predict*', 'recogni*', 'detect*', 'real-time', 'realtime'].filter(term => has(text, term)).length
  const medium = ['dashboard', 'authentication', 'login', 'api', 'database', 'report*', 'analytics', 'payment*', 'notification*', 'management', 'record*', 'transaction*', 'booking*', 'search*', 'role*', 'track*'].filter(term => has(text, term)).length
  if (high >= 2 || has(text, 'healthcare', 'traffic')) return 'Very High'
  if (high >= 1 || medium >= 5 || kind === 'ml' || kind === 'iot') return 'High'
  if (medium >= 1 || kind === 'web' || kind === 'mobile' || kind === 'data') return 'Moderate'
  return 'Low'
}

const PURPOSE_ADVICE: Record<NonNullable<StudentProfile['purpose']>, string> = {
  mini: 'For a mini project, one feature done well beats several half finished.',
  major: 'A final-year project is judged on evidence: keep test notes and screenshots from week 1 for your report and viva.',
  internship: 'Agree the success criteria with your supervisor in week 1 and show them progress every week.',
  hackathon: 'For a hackathon, cut the plan to the one feature that demos best and rehearse the demo.',
  learning: 'Since this is for learning, favour the tools you most want to practise over the quickest option.',
}

/** Rough build effort for a student project of each size, in hours. */
const EFFORT_HOURS: Record<Complexity, number> = { Low: 40, Moderate: 70, High: 120, 'Very High': 200 }

/** Skills each kind of project leans on, most important first. Names match the skill catalog. */
const REQUIRED_SKILLS: Record<Kind, string[]> = {
  web: ['JavaScript', 'HTML / CSS', 'SQL', 'Git'],
  ml: ['Python', 'Machine Learning', 'Data analysis', 'SQL', 'Git'],
  mobile: ['JavaScript', 'UI / UX', 'SQL', 'Git'],
  iot: ['Arduino / IoT', 'C / C++', 'Python', 'Git'],
  data: ['Python', 'Data analysis', 'SQL', 'Git'],
  general: ['Python', 'SQL', 'Git'],
}
const LEVEL_WEIGHT: Record<number, number> = { 1: .45, 2: .8, 3: 1 }

/** The student's level in each skill, by lower-case name. */
function skillLevels(profile: StudentProfile) {
  const levels = new Map<string, number>(profile.skills.map(skill => [skill.skill.toLowerCase(), skill.level]))
  // Anyone who lists React or Node.js is already writing JavaScript, even if they did not tick it separately.
  const impliedJs = Math.max(levels.get('react') ?? 0, levels.get('node.js') ?? 0)
  if (impliedJs > (levels.get('javascript') ?? 0)) levels.set('javascript', impliedJs)
  return levels
}

export type SkillFitStatus = 'ready' | 'basic' | 'missing'
export interface SkillFit {
  /** Each skill this kind of project relies on, with the student's level (0 when it is not in their profile). */
  skills: { skill: string; level: number; status: SkillFitStatus }[]
  /** How many of them the student has at intermediate level or above. */
  ready: number
  /** 0–1, giving part credit for beginner level. */
  coverage: number
  /** The skill to pick up first: a missing one before a beginner-level one. */
  learnFirst?: string
}

/** How a student's skills match what a project needs. The feasibility score and the dashboard both use this. */
export function skillFit(project: ProjectIdea, profile: StudentProfile): SkillFit {
  const kind = projectKind(project, `${project.title}. ${project.description} ${project.customDomain ?? ''}`)
  const levels = skillLevels(profile)
  const skills = REQUIRED_SKILLS[kind].map(skill => {
    const level = levels.get(skill.toLowerCase()) ?? 0
    return { skill, level, status: (level >= 2 ? 'ready' : level === 1 ? 'basic' : 'missing') as SkillFitStatus }
  })
  return {
    skills,
    ready: skills.filter(item => item.status === 'ready').length,
    coverage: skills.reduce((sum, item) => sum + (LEVEL_WEIGHT[item.level] ?? 0), 0) / skills.length,
    learnFirst: (skills.find(item => item.status === 'missing') ?? skills.find(item => item.status === 'basic'))?.skill,
  }
}

/** A recognisable piece of functionality: how to spot it, and what it means for scope, plan and testing. */
interface Feature {
  key: string
  /** Keywords that reveal the feature in the idea text; empty for features only added as defaults. */
  terms: string[]
  /** Milestone title, after "Build:". */
  short: string
  /** Scope line. */
  scope: (subject: string) => string
  tasks: string[]
  deliverable: string
  /** How the student can tell it works. */
  criterion: string
}

// Ordered by build priority: what the project cannot work without comes first.
const FEATURES: Feature[] = [
  { key: 'data', terms: ['dataset*', 'training data'], short: 'data preparation', scope: () => 'Collect, clean and split a dataset', tasks: ['Collect or download a dataset and document its source', 'Clean the data and handle missing values', 'Split it into training and test sets'], deliverable: 'Clean dataset with a short data description', criterion: 'The dataset loads without errors and the train/test split is fixed and documented.' },
  { key: 'vision', terms: ['camera*', 'image*', 'photo*', 'face*', 'vision', 'recogni*', 'detect*', 'webcam*'], short: 'image recognition', scope: () => 'Capture images and run recognition on them', tasks: ['Capture or load images from the camera or files', 'Run detection or recognition with a pre-trained model', 'Measure accuracy on your own test images'], deliverable: 'Recognition pipeline with an accuracy figure', criterion: 'Recognition works on at least 20 of your own test images, with the accuracy reported.' },
  { key: 'prediction', terms: ['predict*', 'forecast*', 'classif*', 'recommend*', 'machine learning', 'model'], short: 'baseline model', scope: () => 'Train and evaluate a prediction model', tasks: ['Choose the evaluation metric and a simple baseline', 'Train a first model and compare it with the baseline', 'Record results so later changes can be compared'], deliverable: 'Trained model with an evaluation report', criterion: 'The model beats a simple baseline on held-out data, and the metric is reported.' },
  { key: 'sensors', terms: ['sensor*', 'arduino', 'esp32', 'raspberry', 'hardware', 'device*'], short: 'sensor readings', scope: () => 'Read sensor data and send it to the app', tasks: ['Wire the sensors and read stable values', 'Send readings to the app or a database', 'Handle disconnected or noisy sensors'], deliverable: 'Working sensor circuit sending live readings', criterion: 'Readings arrive within a few seconds and bad readings are handled without a crash.' },
  { key: 'records', terms: ['record*', 'manage*', 'catalog*', 'inventory', 'crud', 'list*', 'item*', 'book*', 'entr*'], short: 'record management', scope: subject => `Add, edit, view and delete ${subject} records`, tasks: ['Design the tables and their relationships', 'Build the screens to add, edit, view and delete records', 'Validate input and show clear error messages'], deliverable: 'Record management working end to end', criterion: 'A record can be added, edited, found and deleted without errors.' },
  { key: 'auth', terms: ['login', 'log in', 'sign in', 'authentication', 'account*', 'register*', 'role*', 'user*', 'admin*', 'member*'], short: 'user accounts', scope: () => 'User accounts with sign-in and roles', tasks: ['Build registration and sign-in with hashed passwords', 'Add roles and restrict what each role can do', 'Protect pages that need a signed-in user'], deliverable: 'Sign-in working with at least two roles', criterion: 'A new user can register and sign in, and only sees what their role allows.' },
  { key: 'transactions', terms: ['issu*', 'return*', 'borrow*', 'lend*', 'booking*', 'book a', 'reserv*', 'order*', 'transaction*', 'checkout', 'claim*', 'request*'], short: 'main workflow', scope: () => 'Issue, return or booking workflow with status tracking', tasks: ['Model each step of the workflow and its status', 'Build the screens to start and complete a transaction', 'Update availability or status automatically'], deliverable: 'Main transaction workflow working end to end', criterion: 'A transaction can be started and completed, and the status updates straight away.' },
  { key: 'search', terms: ['search*', 'filter*', 'find*', 'lookup', 'match*'], short: 'search', scope: () => 'Search and filter', tasks: ['Add search by the most used fields', 'Add filters for status or category', 'Show a clear message when nothing matches'], deliverable: 'Search and filtering on the main list', criterion: 'Searching returns the right records, including when there are no matches.' },
  { key: 'duedates', terms: ['due date*', 'deadline*', 'overdue', 'reminder*', 'schedul*', 'timetable*', 'calendar'], short: 'due-date tracking', scope: () => 'Due dates, schedules and overdue tracking', tasks: ['Store the due date or schedule for each item', 'Flag items that are overdue or coming up', 'Show them in a clear list'], deliverable: 'Overdue and upcoming items shown correctly', criterion: 'Overdue items are flagged correctly against the date.' },
  { key: 'reports', terms: ['report*', 'analytics', 'dashboard*', 'statistic*', 'chart*', 'visuali*', 'summary', 'insight*'], short: 'reports dashboard', scope: () => 'Dashboard with summary reports', tasks: ['Choose the three or four numbers that matter most', 'Build the queries behind them', 'Show them as totals and simple charts'], deliverable: 'Dashboard with summary figures', criterion: 'The dashboard totals match the underlying records.' },
  { key: 'activity', terms: ['activity', 'history', 'audit'], short: 'activity history', scope: () => 'Activity history for each user', tasks: ['Record who did what and when', 'Show the history on a per-user page', 'Check that every key action is recorded'], deliverable: 'Activity history page', criterion: 'Every key action appears in the history with the right user and time.' },
  { key: 'notifications', terms: ['notif*', 'alert*', 'email*', 'sms'], short: 'notifications', scope: () => 'Notifications and alerts', tasks: ['Decide which events trigger a notification', 'Send in-app notifications first', 'Add email only if time allows'], deliverable: 'In-app notifications for key events', criterion: 'The right user receives a notification for each trigger, once.' },
  { key: 'upload', terms: ['upload*', 'file*', 'document*', 'attachment*'], short: 'file uploads', scope: () => 'File upload and storage', tasks: ['Accept uploads with size and type limits', 'Store files and link them to records', 'Show or download a stored file'], deliverable: 'File upload linked to records', criterion: 'A file can be uploaded, opened again, and oversized files are rejected.' },
  { key: 'chat', terms: ['chat*', 'messag*', 'conversation*'], short: 'messaging', scope: () => 'Chat or messaging', tasks: ['Store and load messages between users', 'Build the conversation screen', 'Show new messages without a full reload'], deliverable: 'Messaging between two users', criterion: 'Two users can exchange messages and see them in the right order.' },
  { key: 'location', terms: ['map*', 'location*', 'gps', 'route*'], short: 'map view', scope: () => 'Map and location view', tasks: ['Store a location for each item', 'Show items on a map', 'Handle missing or denied location access'], deliverable: 'Map showing stored locations', criterion: 'Items appear at the right place on the map.' },
  { key: 'payments', terms: ['pay*', 'fee*', 'fine*', 'billing', 'invoice*'], short: 'payments', scope: () => 'Fees, fines or payments', tasks: ['Calculate the amount owed from the records', 'Record payments manually first', 'Use a payment provider sandbox only if time allows'], deliverable: 'Amounts calculated and payments recorded', criterion: 'The amount owed is calculated correctly for three worked examples.' },
  // Defaults, used when the idea names too few features to fill a plan.
  { key: 'evaluate', terms: [], short: 'model improvement', scope: () => 'Improve the model and analyse its errors', tasks: ['Look at where the model is wrong and why', 'Try one or two improvements, one at a time', 'Keep the version that scores best on held-out data'], deliverable: 'Improved model with an error analysis', criterion: 'Each change is compared with the previous result on the same test set.' },
  { key: 'demoApp', terms: [], short: 'demo interface', scope: () => 'A simple interface to try the model', tasks: ['Wrap the model in a small API or script', 'Build one screen to enter input and see the result', 'Handle invalid input clearly'], deliverable: 'Demo interface connected to the model', criterion: 'A new input can be entered in the interface and returns a sensible result.' },
  { key: 'screens', terms: [], short: 'main screens', scope: () => 'The main screens and navigation', tasks: ['Sketch the three or four main screens', 'Build them with real navigation between them', 'Check the layout on a small and a large screen'], deliverable: 'Main screens connected with navigation', criterion: 'A first-time user can reach every main screen without help.' },
  { key: 'analysis', terms: [], short: 'analysis', scope: () => 'Explore the data and answer the key questions', tasks: ['Write down the questions the analysis must answer', 'Explore the data with summaries and plots', 'Check each finding against the raw data'], deliverable: 'Notebook with findings and charts', criterion: 'Each finding can be reproduced from the notebook.' },
]
const FEATURE_BY_KEY = new Map(FEATURES.map(feature => [feature.key, feature]))

/** What a project of each kind needs even when the idea does not spell it out. */
const DEFAULT_FEATURES: Record<Kind, string[]> = {
  web: ['records', 'auth', 'search', 'reports'],
  ml: ['data', 'prediction', 'evaluate', 'demoApp'],
  mobile: ['screens', 'records', 'auth'],
  iot: ['sensors', 'records', 'reports'],
  data: ['data', 'analysis', 'reports'],
  general: ['records', 'search', 'reports'],
}
/** Features that are easy to add later, so they are the first to be deferred when time is short. */
const DEFERRABLE = new Set(['payments', 'notifications', 'chat', 'location', 'upload', 'activity'])

const FILLER = new Set(['a', 'an', 'the', 'smart', 'online', 'intelligent', 'automated', 'system', 'systems', 'management', 'app', 'application', 'platform', 'portal', 'tracker', 'tracking', 'project', 'tool', 'based', 'ai', 'powered', 'and', 'of', 'web', 'mobile', 'student'])
/** The thing the project is about, taken from the title: "Library Management System" gives "library". */
function projectSubject(title: string) {
  const head = title.split(/\b(?:with|using|for|via|through|based on)\b/i)[0]
  const words = head.toLowerCase().replace(/[^a-z0-9\s&-]/g, ' ').split(/\s+/).filter(word => word && !FILLER.has(word))
  return words.slice(0, 3).join(' ') || 'project'
}

const USER_GROUPS: [string[], string][] = [
  [['student*', 'classmate*', 'learner*'], 'students'], [['teacher*', 'faculty', 'lecturer*', 'professor*', 'instructor*'], 'teachers'],
  [['librar*'], 'librarians and library members'], [['admin*', 'staff', 'office'], 'administrators'], [['patient*'], 'patients'], [['doctor*', 'clinic*', 'nurse*'], 'clinic staff'],
  [['customer*', 'shopper*', 'buyer*'], 'customers'], [['shop*', 'store*', 'vendor*', 'seller*'], 'shop owners'], [['farmer*'], 'farmers'],
  [['employee*', 'worker*'], 'employees'], [['parent*'], 'parents'], [['driver*', 'commuter*'], 'drivers'], [['resident*', 'citizen*'], 'residents'],
]
function targetUsers(text: string, kind: Kind) {
  const found = USER_GROUPS.filter(([terms]) => has(text, ...terms)).map(([, label]) => label).slice(0, 3)
  if (found.length) return found
  return kind === 'ml' || kind === 'data' ? ['people who need the result to make a decision'] : ['the people who do this task by hand today']
}

export function runProjectAnalysis(project: ProjectIdea, profile: StudentProfile) {
  const text = `${project.title}. ${project.description} ${project.customDomain ?? ''}`
  const kind = projectKind(project, text)
  const usesML = kind === 'ml' || has(text, ...ML_TERMS)
  const complexity = complexityFromText(text, kind)
  const subject = projectSubject(project.title)
  const users = targetUsers(text, kind)
  const levels = skillLevels(profile)
  const weeks = clamp(project.durationWeeks || 6, 4, 24)

  // ── Feasibility: four ratings, each from something concrete ──
  const fit = skillFit(project, profile)
  const required = fit.skills.map(item => item.skill)
  const coverage = fit.coverage
  const skillScore = clamp(Math.round(35 + coverage * 60), 20, 96)
  const missingSkills = required.filter(skill => !levels.has(skill.toLowerCase()))
  const weakSkills = required.filter(skill => levels.get(skill.toLowerCase()) === 1)

  // Teammates add hours, though not one-for-one: coordination takes time, so each extra person counts for 60%.
  const people = TEAM_PEOPLE[profile.teamSize ?? 'solo']
  const availableHours = Math.round(profile.weeklyHours * weeks * (1 + (people - 1) * .6))
  const hoursBasis = `${profile.weeklyHours} h/week × ${weeks} weeks${people > 1 ? `, with a team of ${profile.teamSize === 'large' ? '5 or more' : profile.teamSize === 'small' ? '3–4' : '2'}` : ''}`
  const neededHours = EFFORT_HOURS[complexity]
  const timeScore = clamp(Math.round(availableHours / neededHours * 80), 15, 95)

  const complexityPenalty: Record<Complexity, number> = { Low: 0, Moderate: 6, High: 16, 'Very High': 30 }
  const technicalScore = clamp(88 - complexityPenalty[complexity] + (profile.priorProjects === 'several' ? 6 : profile.priorProjects === 'one' ? 3 : 0), 25, 95)

  const needsData = usesML || kind === 'data'
  // Boards and sensors have to be bought and wired; a camera is usually already to hand.
  const needsHardware = kind === 'iot' || has(text, 'sensor*', 'arduino', 'esp32', 'raspberry', 'hardware')
  const needsCamera = has(text, 'camera*', 'webcam*')
  const resourceScore = clamp(86 - (needsData ? 12 : 0) - (needsHardware ? 14 : needsCamera ? 4 : 0) + (profile.priorProjects === 'several' ? 6 : 0), 30, 92)

  const isHealthcare = has(text, 'healthcare', 'diagnos*', 'medical', 'clinical', 'patient*')
  const isBeginnerFriendly = has(text, 'attendance', 'management', 'portal', 'dashboard', 'learning', 'tracker')
  let score = clamp(Math.round(technicalScore * .3 + skillScore * .3 + timeScore * .25 + resourceScore * .15), 0, 100)
  if (isBeginnerFriendly && skillScore >= 58) score = Math.max(score, 72)
  // Clinical projects need data, validation and expertise a student project cannot supply without real preparation.
  if (isHealthcare && (skillScore < 70 || profile.weeklyHours < 8 || profile.priorProjects === 'none')) score = 28

  // ── Scope: what the idea asks for, cut to fit the time available ──
  const detected = FEATURES.filter(feature => feature.terms.length && has(text, ...feature.terms)).map(feature => feature.key)
  // A recognition project uses a pre-trained model, so it does not also need a model trained from scratch.
  const defaults = kind === 'ml' && detected.includes('vision') ? ['vision', 'records', 'reports'] : DEFAULT_FEATURES[kind]
  const wanted = [...new Set([...detected.filter(key => !(detected.includes('vision') && key === 'prediction')), ...defaults])]
    .sort((a, b) => FEATURES.findIndex(f => f.key === a) - FEATURES.findIndex(f => f.key === b))
  const capacity = timeScore >= 70 ? 6 : timeScore >= 40 ? 4 : 3
  const core = wanted.filter(key => !DEFERRABLE.has(key))
  const extras = wanted.filter(key => DEFERRABLE.has(key))
  const chosenKeys = [...core, ...extras].slice(0, Math.max(3, capacity))
  const chosen = chosenKeys.map(key => FEATURE_BY_KEY.get(key)!)
  const deferred = wanted.filter(key => !chosenKeys.includes(key)).map(key => FEATURE_BY_KEY.get(key)!)

  const firstSentence = (project.description.trim().split(/(?<=[.!?])\s+/)[0] ?? project.description).trim()
  const inScope = chosen.map(feature => feature.scope(subject))
  const laterByKind: Record<Kind, string[]> = {
    web: ['A mobile app version', 'Integrations with other systems', 'Support for more than one organisation'],
    ml: ['Deep-learning models that need a GPU', 'Real-time processing at scale', 'Automatic retraining on new data'],
    mobile: ['A second platform (start with one)', 'Offline sync', 'Publishing to an app store'],
    iot: ['A custom circuit board or enclosure', 'More than a handful of devices', 'Battery optimisation'],
    data: ['Live data pipelines', 'Predictive models', 'A public-facing web app'],
    general: ['Extra user roles', 'Integrations with other systems', 'Deployment beyond a demo'],
  }
  const outOfScope = [...deferred.map(feature => feature.scope(subject)), ...laterByKind[kind]].slice(0, 5)
  const moduleByKind: Record<Kind, string[]> = {
    web: ['User interface', 'API and business rules', 'Database'],
    ml: ['Data pipeline', 'Model training and evaluation', 'Demo interface'],
    mobile: ['App screens', 'Local or cloud storage', 'Backend service'],
    iot: ['Sensor hardware', 'Device firmware', 'Data store and dashboard'],
    data: ['Data cleaning', 'Analysis notebooks', 'Charts and report'],
    general: ['User interface', 'Core logic', 'Data storage'],
  }
  const projectModules = [...moduleByKind[kind], ...(chosenKeys.includes('auth') && kind !== 'web' ? ['Accounts and access'] : []), ...(chosenKeys.includes('auth') && kind === 'web' ? ['Authentication'] : [])]

  const tech = recommendTechnology(project, kind, usesML, levels, chosenKeys, needsCamera)

  const scope: ScopeAndStackResult = {
    projectTitle: project.title,
    problemStatement: `${firstSentence}${/[.!?]$/.test(firstSentence) ? '' : '.'} The first version concentrates on ${listText(inScope.slice(0, 3).map(lowerFirst))}.`,
    projectObjectives: [
      `Build a working ${subject} ${kind === 'ml' ? 'model and demo' : kind === 'data' ? 'analysis' : kind === 'iot' ? 'prototype' : 'application'} that ${listText(users)} can use.`,
      `Deliver ${listText(chosen.slice(0, 3).map(feature => feature.short))} in ${weeks} weeks at about ${profile.weeklyHours} hours a week.`,
      `Show that it works by meeting every success criterion in a live demo.`,
    ],
    targetUsers: listText(users).replace(/^./, c => c.toUpperCase()),
    proposedSolution: `A ${kind === 'ml' ? 'trained model with a small interface' : kind === 'iot' ? 'sensor prototype with a small dashboard' : kind === 'data' ? 'reproducible analysis with charts' : kind === 'mobile' ? 'mobile app' : 'web application'} built in weekly steps: ${listText(chosen.map(feature => feature.short))}.`,
    functionalRequirements: chosen.map(feature => feature.criterion),
    nonFunctionalRequirements: [
      'Usability: a first-time user completes the main task without instructions.',
      'Reliability: invalid input shows a clear message instead of an error page.',
      'Maintainability: the code is in version control with a README that explains how to run it.',
      ...(chosenKeys.includes('auth') || has(text, 'face*', 'patient*', 'personal', 'student*') ? ['Privacy: personal data is stored only when needed and passwords are never stored in plain text.'] : []),
    ],
    coreFeatures: inScope,
    optionalAdvancedFeatures: outOfScope,
    mvp: inScope.slice(0, 4),
    projectModules,
    projectBoundaries: [
      `Only ${listText(chosen.map(feature => feature.short))} are built in the first version.`,
      'Anything listed for later starts only after the demo works end to end.',
      'Demo data is acceptable; real users and real data are not required.',
    ],
    inScope,
    outOfScope,
    expectedDeliverables: ['Requirements summary and data model', ...chosen.slice(0, 3).map(feature => feature.deliverable), 'Test notes, final demo and project report'],
    successCriteria: [...chosen.slice(0, 4).map(feature => feature.criterion), 'A first-time user completes the main task in the demo without help.'],
    dependenciesAndAssumptions: [
      `About ${profile.weeklyHours} hours a week are available for all ${weeks} weeks.`,
      ...(needsData ? ['A suitable dataset is available, or a small one can be collected in week 1.'] : []),
      ...(needsHardware ? ['The hardware (board, sensors or camera) is in hand by the end of week 1.'] : []),
      'The plan is reviewed with a mentor or supervisor before building starts.',
    ],
    techStack: tech.techStack,
    summary: tech.summary,
  }

  // ── Feasibility wording ──
  const skillGap = [...missingSkills, ...weakSkills]
  const strengths = [
    ...(skillScore >= 70 ? [`Your skills cover most of what this needs: ${listText(required.filter(skill => (levels.get(skill.toLowerCase()) ?? 0) >= 2).slice(0, 3)) || 'the core tools'}.`] : []),
    ...(timeScore >= 70 ? [`About ${availableHours} hours are available, close to or above the roughly ${neededHours} this size of project needs.`] : []),
    ...(profile.priorProjects !== 'none' ? [`You have built ${profile.priorProjects === 'several' ? 'several projects' : 'a project'} before, so planning and debugging are not new.`] : []),
    ...(complexity === 'Low' || complexity === 'Moderate' ? ['The idea is a well-understood kind of project with plenty of examples and tutorials.'] : []),
    ...(detected.length >= 3 ? ['The idea is specific: it already names the features that matter.'] : []),
  ]
  if (!strengths.length) strengths.push('The idea gives a clear starting point that can be narrowed into a workable first version.')
  const weaknesses = [
    ...(timeScore < 60 ? [`Time is tight: about ${availableHours} hours available (${hoursBasis}) against roughly ${neededHours} needed.`] : []),
    ...(missingSkills.length ? [`Not yet in your profile: ${listText(missingSkills)}.`] : []),
    ...(weakSkills.length ? [`Still at beginner level: ${listText(weakSkills)}.`] : []),
    ...(complexity === 'High' || complexity === 'Very High' ? [`This is a ${complexity.toLowerCase()}-complexity build, so the first version must stay narrow.`] : []),
    ...(deferred.length ? [`${deferred.length} requested feature${deferred.length === 1 ? ' is' : 's are'} deferred to keep the plan realistic.`] : []),
  ]
  if (!weaknesses.length) weaknesses.push('No major gaps. The main danger is adding features before the core works.')

  const recommendations = [
    ...(timeScore < 60
      ? [`Limit the first version to ${listText(chosen.slice(0, 3).map(feature => feature.short))}${deferred.length ? `, and leave ${listText(deferred.slice(0, 2).map(feature => feature.short))} for later` : ''}.`]
      : [`Build ${chosen[0].short} first and get it working end to end before starting anything else.`]),
    ...(skillGap.length ? [`Spend the first week on a small practice task in ${listText(skillGap.slice(0, 2))} before it is needed in the build.`] : []),
    ...(usesML ? ['Fix the evaluation metric and a simple baseline before tuning any model.'] : []),
    ...(needsHardware ? ['Order or borrow the hardware now; delivery delays cost whole weeks.'] : []),
    ...(profile.purpose ? [PURPOSE_ADVICE[profile.purpose]] : []),
    ...(people > 1 ? ['Split the work by feature, give each one an owner, and merge to a shared repository every week.'] : []),
    'Show something working at the end of every week, even if it is small.',
    ...(score < 60 ? ['Consider a narrower problem or a longer timeline before committing to this plan.'] : []),
  ]

  const requiredPrerequisites = [
    'Write down who the user is and the one task they must be able to complete.',
    'Sketch the data model: what is stored and how the pieces relate.',
    ...(needsData ? ['Find a dataset, or collect a small sample, and check that it is usable.'] : []),
    ...(needsHardware ? ['Get the hardware and confirm that a basic test works on it.'] : []),
    ...(skillGap.length ? [`Complete a short tutorial in ${listText(skillGap.slice(0, 2))}.`] : []),
    'Set up the repository and make sure the project runs on your machine.',
  ]

  const technicalChallenges = [
    ...(usesML ? ['Model quality depends on the data; a small or biased dataset limits what any model can do.'] : []),
    ...(chosenKeys.includes('vision') ? ['Recognition accuracy drops with poor lighting, angles and image quality.'] : []),
    ...(chosenKeys.includes('transactions') ? ['Keeping status and availability consistent when two actions happen close together.'] : []),
    ...(chosenKeys.includes('auth') ? ['Getting access rules right so each role sees only what it should.'] : []),
    ...(needsHardware ? ['Hardware faults are slow to diagnose compared with software bugs.'] : []),
    'Connecting the parts usually takes longer than building each one.',
  ]

  const feasibility: FeasibilityResult = {
    score,
    verdict: pickVerdict(score),
    notes: [
      `${project.title} is a ${complexity.toLowerCase()}-complexity ${kind === 'general' ? 'student' : kind === 'ml' ? 'AI / ML' : kind} project.`,
      `About ${availableHours} hours are available against roughly ${neededHours} needed.`,
      `Skills cover ${Math.round(coverage * 100)}% of what this kind of project relies on.`,
    ],
    technicalFeasibility: { score: technicalScore, summary: complexity === 'Low' || complexity === 'Moderate' ? 'A well-understood kind of build with many examples to learn from.' : `A ${complexity.toLowerCase()}-complexity build; keep the first version narrow.` },
    skillFeasibility: { score: skillScore, summary: skillGap.length ? `Gaps to close: ${listText(skillGap.slice(0, 3))}.` : 'Your profile covers the skills this project relies on.' },
    timeFeasibility: { score: timeScore, summary: `About ${availableHours} hours available (${hoursBasis}) against roughly ${neededHours} needed.` },
    resourceFeasibility: { score: resourceScore, summary: needsHardware ? 'Needs hardware, so order or borrow it early.' : needsCamera ? 'Needs a camera; a laptop webcam is enough to start.' : needsData ? 'Needs a usable dataset; confirm one exists in week 1.' : 'Needs only a laptop and free tools.' },
    implementationComplexity: complexity,
    requiredPrerequisites,
    technicalChallenges,
    risks: technicalChallenges.slice(0, 3),
    recommendations,
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 4),
  }

  // ── Risks: ranked, each with a concrete way to reduce it ──
  const risks: RiskResult['risks'] = [
    { title: 'Time pressure', severity: timeScore < 40 ? 'high' : timeScore < 70 ? 'medium' : 'low', mitigation: `Plan for ${availableHours} hours in total. Finish ${chosen[0].short} first, and drop the last planned feature rather than the testing week if you fall behind.` },
    { title: skillGap.length ? `Skill gaps in ${listText(skillGap.slice(0, 2))}` : 'Skill gaps', severity: skillScore < 55 ? 'high' : skillScore < 75 ? 'medium' : 'low', mitigation: skillGap.length ? `Do a small practice task in ${listText(skillGap.slice(0, 2))} in week 1, and prefer the simplest approach that works.` : 'Your skills fit the plan. Time-box anything unfamiliar to half a day before asking for help.' },
    { title: 'Scope creep', severity: deferred.length >= 2 || detected.length > capacity ? 'high' : 'medium', mitigation: `Keep to ${listText(chosen.map(feature => feature.short))}. Write new ideas in a "later" list instead of building them.` },
    ...(usesML ? [{ title: 'Data availability and quality', severity: (isHealthcare || chosenKeys.includes('vision') ? 'high' : 'medium') as Severity, mitigation: 'Secure the dataset in week 1 and inspect it by hand. If it is too small, narrow the problem rather than hoping a better model will fix it.' }] : []),
    ...(chosenKeys.includes('vision') ? [{ title: 'Accuracy in real conditions', severity: 'medium' as Severity, mitigation: 'Test with your own photos in different lighting early, and state the conditions under which it works.' }] : []),
    ...(needsHardware ? [{ title: 'Hardware delays and faults', severity: 'high' as Severity, mitigation: 'Get the hardware in week 1, keep a spare of the cheapest parts, and build the software against recorded sample data meanwhile.' }] : []),
    ...(has(text, 'face*', 'patient*', 'medical', 'personal', 'biometric*') ? [{ title: 'Personal data and privacy', severity: 'high' as Severity, mitigation: 'Use test data or volunteers who have agreed, store as little as possible, and explain this in your report.' }] : []),
    ...(chosenKeys.includes('auth') ? [{ title: 'Access control mistakes', severity: 'low' as Severity, mitigation: 'Test each role with a separate account and try to open pages that role should not see.' }] : []),
    { title: 'Integration left too late', severity: 'medium', mitigation: 'Connect the parts as you build them and keep one end-to-end path working from week 2 onwards.' },
  ]
  const order: Record<Severity, number> = { high: 0, medium: 1, low: 2 }
  const ranked = [...risks].sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 5)
  const riskResult: RiskResult = {
    risks: ranked,
    summary: `${ranked.filter(item => item.severity === 'high').length} high and ${ranked.filter(item => item.severity === 'medium').length} medium risks. ${ranked[0].severity === 'high' ? `Start with "${ranked[0].title}".` : 'None should stop you starting.'}`,
  }

  const plan = buildTimeline(weeks, profile, chosen, usesML)

  return { feasibility, scopeAndStack: scope, plan, risk: riskResult }
}

const item = (layer: string, choice: string, reason: string, advantages: string[], limitations: string[], alternatives: string[], learningDifficulty: StackItem['learningDifficulty'], compatibility: string): StackItem =>
  ({ layer, choice, reason, advantages, limitations, alternatives, learningDifficulty, compatibility })

function recommendTechnology(project: ProjectIdea, kind: Kind, usesML: boolean, levels: Map<string, number>, features: string[], needsCamera: boolean) {
  const knows = (skill: string) => (levels.get(skill.toLowerCase()) ?? 0) >= 2
  const pythonFirst = knows('Python') && !knows('JavaScript') && !knows('Node.js')
  const stack: StackItem[] = []

  if (kind === 'ml' || kind === 'data') {
    stack.push(item('Programming language', 'Python', knows('Python') ? 'You already work in Python, and it has the strongest libraries for data and models.' : 'Python has the strongest libraries for data and models, and the most tutorials.', ['Largest data and ML ecosystem', 'Readable and quick to prototype in'], ['Environments and package versions need care'], ['R', 'Julia'], knows('Python') ? 'Low' : 'Moderate', 'Works with every tool recommended here'))
    stack.push(kind === 'ml'
      ? item('ML / AI tooling', features.includes('vision') ? 'OpenCV + a pre-trained model' : 'scikit-learn + pandas', features.includes('vision') ? 'A pre-trained model gives usable recognition without training from scratch, which a student timeline cannot afford.' : 'Covers data preparation, classic models and evaluation in a few lines, which suits a first model.', ['Well documented', 'Runs on a laptop without a GPU'], [features.includes('vision') ? 'Accuracy depends on lighting and image quality' : 'Not meant for deep learning'], features.includes('vision') ? ['MediaPipe', 'face_recognition', 'PyTorch'] : ['XGBoost', 'PyTorch', 'TensorFlow'], 'Moderate', 'Python')
      : item('Analysis tooling', 'pandas + Jupyter', 'Notebooks keep the code, charts and notes together, so the analysis is easy to follow and repeat.', ['Fast exploration', 'Results are reproducible'], ['Notebooks get messy without discipline'], ['R + RStudio', 'Excel for small data'], 'Low', 'Python'))
    stack.push(item('Demo interface', 'Streamlit', 'Turns a Python script into a web page in an afternoon, so time goes into the model and not the interface.', ['No front-end code needed', 'Good enough for a demo'], ['Limited layout control'], ['Gradio', 'Flask + HTML', 'React + FastAPI'], 'Low', 'Python'))
    stack.push(item('Data storage', 'CSV files or SQLite', 'A student-sized dataset fits in files or a single-file database; a database server adds setup without benefit.', ['Nothing to install or host'], ['Not suited to many simultaneous users'], ['PostgreSQL'], 'Low', 'pandas reads both directly'))
  } else if (kind === 'iot') {
    stack.push(item('Hardware', 'ESP32 or Arduino', 'Low-cost boards with large communities; the ESP32 has Wi-Fi built in, which avoids an extra module.', ['Cheap and widely available', 'Thousands of worked examples'], ['Limited memory and processing power'], ['Raspberry Pi', 'NodeMCU'], knows('Arduino / IoT') ? 'Low' : 'Moderate', 'Arduino IDE or PlatformIO'))
    stack.push(item('Device code', 'Arduino C++', 'The standard language for these boards, with ready-made libraries for most sensors.', ['Library for almost every sensor'], ['Debugging on a device is slower than on a laptop'], ['MicroPython'], knows('C / C++') ? 'Low' : 'Moderate', 'ESP32 and Arduino boards'))
    stack.push(item('Data and messaging', 'HTTP to a small API, or Firebase', 'Sending readings over HTTP is the simplest thing that works; Firebase removes the need to host a server.', ['Simple to debug', 'Free tier is enough'], ['HTTP is heavier than MQTT for many devices'], ['MQTT + Mosquitto', 'ThingSpeak'], 'Moderate', 'Works over Wi-Fi from the ESP32'))
    stack.push(item('Dashboard', 'A simple web page with Chart.js', 'One page showing live readings is enough to demonstrate the system.', ['Quick to build'], ['Not a full application'], ['Grafana', 'Blynk'], 'Low', 'Reads from the API or Firebase'))
  } else if (kind === 'mobile') {
    stack.push(item('App framework', knows('JavaScript') || knows('React') ? 'React Native (Expo)' : 'Flutter', knows('JavaScript') || knows('React') ? 'It builds on the JavaScript you already know, and Expo runs the app on your phone without native setup.' : 'One codebase for Android and iOS, with strong tooling and widgets for a polished look.', ['One codebase for both platforms', 'Fast reload while developing'], ['Some device features need extra setup'], knows('JavaScript') ? ['Flutter', 'Kotlin'] : ['React Native', 'Kotlin'], 'Moderate', 'Android and iOS'))
    stack.push(item('Backend and database', 'Firebase', 'Sign-in, a database and file storage without writing or hosting a server.', ['No server to maintain', 'Sign-in is built in'], ['Queries are less flexible than SQL'], ['Supabase', 'Node.js + PostgreSQL'], 'Low', 'Official SDKs for React Native and Flutter'))
  } else {
    stack.push(item('Frontend', knows('React') || knows('JavaScript') ? 'React + Vite' : 'HTML, CSS and JavaScript', knows('React') ? 'You already know React, which suits forms, lists and dashboards.' : knows('JavaScript') ? 'It builds on your JavaScript and suits forms, lists and dashboards.' : 'Plain pages keep the learning load low while you build the core features.', ['Fast to iterate', 'Plenty of examples'], ['State needs care as the app grows'], ['Next.js', 'Vue', 'Server-rendered templates'], knows('React') ? 'Low' : 'Moderate', 'Talks to the backend over a REST API'))
    stack.push(pythonFirst
      ? item('Backend', 'Flask', 'Your strongest language is Python, so Flask lets you build the API without learning a new one.', ['Small and easy to understand', 'Uses the Python you know'], ['You choose and wire up more pieces yourself'], ['Django', 'FastAPI', 'Node.js + Express'], 'Low', 'Works with SQLite and PostgreSQL')
      : item('Backend', 'Node.js + Express', 'One language on both sides of the application, and a small REST API is all this needs.', ['Same language as the frontend', 'Minimal setup'], ['Structure is up to you'], ['Flask', 'Django', 'Spring Boot'], knows('Node.js') ? 'Low' : 'Moderate', 'Works with React and SQL databases'))
  }

  if (kind === 'web' || kind === 'general') {
    stack.push(item('Database', features.includes('reports') || features.includes('transactions') ? 'PostgreSQL' : 'SQLite', features.includes('transactions') ? 'Records that reference each other, with status changes that must stay consistent, are what a relational database is for.' : 'A relational database fits structured records and keeps them consistent.', ['Enforces relationships between records', knows('SQL') ? 'Uses the SQL you already know' : 'SQL is a widely useful skill'], ['The schema needs planning up front'], ['MySQL', 'SQLite', 'MongoDB'], knows('SQL') ? 'Low' : 'Moderate', pythonFirst ? 'Flask with SQLAlchemy' : 'Node.js with Prisma or pg'))
    if (features.includes('auth')) stack.push(item('Authentication', 'Sessions with hashed passwords', 'Server sessions are the simplest secure option for one web application.', ['Simple to reason about', 'Easy to sign users out'], ['Passwords must be hashed with bcrypt or similar'], ['JWT', 'Sign in with Google'], 'Moderate', pythonFirst ? 'Flask-Login' : 'express-session or Passport'))
    if (usesML) stack.push(item('ML / AI tooling', 'scikit-learn behind a small Python service', 'Keeps the model separate from the application, so each part can be built and tested on its own.', ['Clear separation', 'Easy to swap the model'], ['One more service to run'], ['A hosted AI API'], 'Moderate', 'Called from the backend over HTTP'))
  }
  if (kind !== 'iot') stack.push(item('Deployment', kind === 'ml' || kind === 'data' ? 'Streamlit Community Cloud' : kind === 'mobile' ? 'Expo Go or an APK build' : 'Render or Railway', 'A free tier that deploys from a Git repository is enough for a demo.', ['Free for small projects', 'Deploys on every push'], ['Free tiers sleep when idle'], kind === 'mobile' ? ['TestFlight', 'Play Store internal testing'] : ['Vercel', 'Netlify', 'Run it locally for the demo'], 'Low', 'Deploys from GitHub'))
  if (needsCamera && kind !== 'iot') stack.push(item('Hardware', 'A laptop webcam or phone camera', 'Using a camera you already have avoids waiting for parts.', ['No cost'], ['Image quality varies'], ['USB webcam', 'Raspberry Pi camera'], 'Low', 'OpenCV reads it directly'))

  const summary = `${project.title} is best built with ${listText(stack.slice(0, 3).map(entry => entry.choice))}. The choices favour what you already know and keep the setup small enough to finish on time.`
  return { summary, techStack: stack }
}

function buildTimeline(weeks: number, profile: StudentProfile, chosen: Feature[], usesML: boolean): MilestonePlanResult {
  type Week = { title: string; tasks: string[]; deliverables: string[]; requiredSkills: string[]; testingCheckpoint: string; riskMitigation: string }
  const hasDesignWeek = weeks >= 6
  const hasTestWeek = weeks >= 6
  const buildWeeks = weeks - 1 - (hasDesignWeek ? 1 : 0) - (hasTestWeek ? 1 : 0) - 1

  const plan: Week[] = [{
    title: hasDesignWeek ? 'Requirements and setup' : 'Requirements, design and setup',
    tasks: ['Write down the users and the one task they must complete', 'List the features for the first version and what is left for later', 'Set up the repository, tools and a project that runs', ...(hasDesignWeek ? [] : ['Sketch the data model and the main screens'])],
    deliverables: ['Requirements summary', ...(hasDesignWeek ? [] : ['Data model sketch'])],
    requiredSkills: ['Requirements analysis', 'Git'],
    testingCheckpoint: 'A classmate can read the summary and explain what the project does.',
    riskMitigation: 'Agree the feature list now so it does not grow later.',
  }]
  if (hasDesignWeek) plan.push({
    title: usesML ? 'Design and data plan' : 'Design and data model',
    tasks: [usesML ? 'Decide what data is needed and where it comes from' : 'Design the tables and how they relate', 'Sketch the main screens or outputs', 'Choose the technology for each part and confirm it runs'],
    deliverables: [usesML ? 'Data plan and evaluation metric' : 'Data model diagram', 'Screen sketches'],
    requiredSkills: ['System design', 'Database design'],
    testingCheckpoint: 'Walk through the main task on paper and confirm no step is missing.',
    riskMitigation: 'Cheap to change now, expensive later: have the design reviewed before building.',
  })

  // Spread the chosen features over the build weeks.
  if (buildWeeks <= chosen.length) {
    // Short projects: some weeks cover two features.
    for (let index = 0; index < buildWeeks; index += 1) {
      const group = chosen.slice(Math.floor(index * chosen.length / buildWeeks), Math.floor((index + 1) * chosen.length / buildWeeks))
      plan.push({
        title: `Build: ${group.map(feature => feature.short).join(' and ')}`,
        tasks: group.length === 1 ? group[0].tasks : group.flatMap(feature => feature.tasks.slice(0, 2)),
        deliverables: group.map(feature => feature.deliverable),
        requiredSkills: ['Core development', 'Testing'],
        testingCheckpoint: group[0].criterion,
        riskMitigation: 'Finish and test this before starting the next feature.',
      })
    }
  } else {
    // Longer projects: one week is kept to connect everything, and the rest give each feature more than one week.
    const featureWeeks = buildWeeks - 1
    const base = Math.floor(featureWeeks / chosen.length)
    const extra = featureWeeks % chosen.length
    chosen.forEach((feature, position) => {
      const parts = Math.max(1, base + (position < extra ? 1 : 0))
      for (let part = 1; part <= parts; part += 1) {
        plan.push({
          title: `Build: ${feature.short}${parts > 1 ? ` (part ${part} of ${parts})` : ''}`,
          tasks: part === 1 ? feature.tasks : [`Complete the remaining cases for ${feature.short}`, 'Handle invalid input and edge cases', `Check it against the goal: ${lowerFirst(feature.criterion)}`],
          deliverables: [part === parts ? feature.deliverable : `First working version of ${feature.short}`],
          requiredSkills: ['Core development', 'Testing'],
          testingCheckpoint: feature.criterion,
          riskMitigation: 'Finish and test this before starting the next feature.',
        })
      }
    })
    plan.push({
      title: 'Integration and review',
      tasks: ['Connect the finished parts into one working flow', 'Run the whole flow with realistic data', 'Review progress with your mentor and adjust the remaining plan'],
      deliverables: ['End-to-end flow working'],
      requiredSkills: ['Integration', 'Testing'],
      testingCheckpoint: 'The main task can be completed from start to finish without a workaround.',
      riskMitigation: 'Use this week to catch up before adding anything new.',
    })
  }

  if (hasTestWeek) plan.push({
    title: 'Testing and fixes',
    tasks: ['Test every success criterion and record the result', 'Ask two people to try it and note where they get stuck', 'Fix the problems that block the main task'],
    deliverables: ['Test notes', 'Fixed build'],
    requiredSkills: ['Testing', 'Debugging'],
    testingCheckpoint: 'Every success criterion has a recorded pass or a known limitation.',
    riskMitigation: 'Fix what blocks the demo first; cosmetic issues can wait.',
  })
  plan.push({
    title: hasTestWeek ? 'Final demo and report' : 'Testing, demo and report',
    tasks: [...(hasTestWeek ? [] : ['Test every success criterion and fix what blocks the demo']), 'Prepare demo data and rehearse the demo', 'Write the report: problem, design, results and limitations', 'Tidy the repository and the README'],
    deliverables: ['Final demo', 'Project report'],
    requiredSkills: ['Documentation', 'Presentation'],
    testingCheckpoint: 'The demo runs start to finish twice in a row without a failure.',
    riskMitigation: 'Stop adding features; only fixes and documentation this week.',
  })

  const hours = clamp(Math.round(profile.weeklyHours), 2, 40)
  const milestones: MilestonePlanResult['milestones'] = plan.slice(0, weeks).map((week, index) => ({
    week: index + 1,
    title: week.title,
    tasks: week.tasks.slice(0, 5),
    dependencies: index === 0 ? ['Approved project idea'] : [`Week ${index} milestone`],
    estimatedHours: hours,
    deliverables: week.deliverables,
    status: 'planned',
    requiredSkills: week.requiredSkills,
    testingCheckpoint: week.testingCheckpoint,
    riskMitigation: week.riskMitigation,
  }))

  return {
    projectDurationWeeks: weeks,
    totalWeeks: weeks,
    summary: `A ${weeks}-week plan at about ${hours} hours a week: ${hasDesignWeek ? 'one week each for requirements and design' : 'one week for requirements and design'}, ${buildWeeks} to build, and ${hasTestWeek ? 'the last two for testing and the final report' : 'the last for testing and the final report'}.`,
    milestones,
  }
}

export function orchestrateProjectPipeline(project: ProjectIdea, profile: StudentProfile): PipelineRun {
  const startedAt = new Date().toISOString()
  const feasible = runProjectAnalysis(project, profile)
  const run: PipelineRun = {
    id: `run_${Math.random().toString(36).slice(2, 10)}`,
    projectId: project.id,
    status: 'completed',
    steps: [
      { agentId: 'feasibility', status: 'completed', startedAt, finishedAt: new Date().toISOString(), summary: `Feasibility: ${feasible.feasibility.score}/100 (${feasible.feasibility.verdict})` },
      { agentId: 'scope_tech', status: 'completed', startedAt, finishedAt: new Date().toISOString(), summary: `Scope set: ${feasible.scopeAndStack.mvp.length} MVP items and ${feasible.scopeAndStack.techStack.length} core technology recommendations.` },
      { agentId: 'planner', status: 'completed', startedAt, finishedAt: new Date().toISOString(), summary: `Timeline created for ${feasible.plan.totalWeeks} weeks with ${feasible.plan.milestones.length} milestones.` },
      { agentId: 'risk', status: 'completed', startedAt, finishedAt: new Date().toISOString(), summary: `Risk review completed with ${feasible.risk.risks.length} major risks and mitigations.` },
    ],
    createdAt: startedAt,
    finishedAt: new Date().toISOString(),
    results: feasible,
  }
  return run
}
