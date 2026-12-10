import { useCallback, useEffect, useState } from 'react'
import { Bell, CalendarDays, MessageSquareText, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { load, save } from '../lib/storage'
import { api } from '../services/api'
import type { DoubtSession, DoubtSessionNotification, FacultyNote } from '../types/models'

export type StudentNotice = FacultyNote & { projectTitle: string }
export type StudentNoticeInbox = {
  items: StudentNotice[]
  sessions: DoubtSession[]
  doubtNotifications: DoubtSessionNotification[]
  doubtError: string
  loading: boolean
  readIds: string[]
  unread: number
  markRead: (id: string) => void
  markAllRead: () => void
  markDoubtNotificationRead: (id: string) => void
  decideSession: (id: string, decision: 'accepted' | 'rejected') => Promise<void>
}

const readKey = (studentId: string) => `student-feedback-read:${studentId}`
const localSessionReadKey = (studentId: string) => `student-local-session-read:${studentId}`
const dateLabel = (value: string) => new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Loads saved faculty feedback for the student's own projects and keeps unread state per account. */
export function useStudentNotifications(studentId: string): StudentNoticeInbox {
  const [items, setItems] = useState<StudentNotice[]>([])
  const [sessions, setSessions] = useState<DoubtSession[]>([])
  const [doubtNotifications, setDoubtNotifications] = useState<DoubtSessionNotification[]>([])
  const [doubtError, setDoubtError] = useState('')
  const [readIds, setReadIds] = useState<string[]>(() => load<string[]>(readKey(studentId), []))
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async (cancelled?: () => boolean) => {
    try {
      const projects = await api.listProjects()
      const [notesByProject, sessionResult, eventResult] = await Promise.all([Promise.all(projects.map(async project => ({
        project,
        notes: await api.getProjectNotes(project.id).catch(() => [] as FacultyNote[]),
      }))), api.listDoubtSessions().then(value => ({ status: 'fulfilled' as const, value })).catch(reason => ({ status: 'rejected' as const, reason })), api.listDoubtSessionNotifications().then(value => ({ status: 'fulfilled' as const, value })).catch(reason => ({ status: 'rejected' as const, reason }))])
      if (cancelled?.()) return
      const doubtSessions = sessionResult.status === 'fulfilled' ? sessionResult.value : []
      const events = eventResult.status === 'fulfilled' ? eventResult.value : []
      const localReadIds = load<string[]>(localSessionReadKey(studentId), [])
      const representedSessions = new Set(events.filter(item => item.event === 'scheduled').map(item => item.sessionId))
      const fallbackScheduleEvents: DoubtSessionNotification[] = doubtSessions.filter(session => !representedSessions.has(session.id)).map(session => ({
        id: `local-scheduled-${session.id}`, recipientId: studentId, sessionId: session.id, projectId: session.projectId,
        projectTitle: session.projectTitle, studentId: session.studentId, studentName: session.studentName,
        scheduledAt: session.scheduledAt ?? session.requestedAt, topic: session.topic, studentDecision: session.studentDecision,
        facultyDecision: session.facultyDecision, actorName: session.facultyName, event: 'scheduled',
        message: `${session.facultyName} scheduled a doubt session for ${session.projectTitle}: ${session.topic}.`,
        createdAt: session.requestedAt, readAt: localReadIds.includes(`local-scheduled-${session.id}`) ? session.updatedAt : null,
      }))
      setItems(notesByProject.flatMap(({ project, notes }) => notes.map(note => ({ ...note, projectTitle: project.title })))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)))
      setSessions(doubtSessions.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)))
      setDoubtNotifications([...events, ...fallbackScheduleEvents].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)))
      setDoubtError(sessionResult.status === 'rejected' ? (sessionResult.reason instanceof Error ? sessionResult.reason.message : 'Could not load doubt sessions.') : eventResult.status === 'rejected' ? (eventResult.reason instanceof Error ? eventResult.reason.message : 'Could not load doubt-session notifications.') : '')
    } catch {
      if (!cancelled?.()) { setItems([]); setSessions([]); setDoubtNotifications([]) }
    } finally {
      if (!cancelled?.()) setLoading(false)
    }
  }, [studentId])

  useEffect(() => {
    let cancelled = false
    const isCancelled = () => cancelled
    void refresh(isCancelled)
    const timer = window.setInterval(() => void refresh(isCancelled), 20000)
    const onFocus = () => void refresh(isCancelled)
    window.addEventListener('focus', onFocus)
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener('focus', onFocus) }
  }, [refresh])

  useEffect(() => setReadIds(load<string[]>(readKey(studentId), [])), [studentId])

  const markRead = (id: string) => {
    const next = [...new Set([...readIds, id])]
    setReadIds(next)
    save(readKey(studentId), next)
  }
  const markDoubtNotificationRead = (id: string) => {
    setDoubtNotifications(current => current.map(item => item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item))
    if (id.startsWith('local-scheduled-')) {
      const ids = load<string[]>(localSessionReadKey(studentId), [])
      save(localSessionReadKey(studentId), [...new Set([...ids, id])])
    } else void api.markDoubtSessionNotificationRead(id).catch(() => undefined)
  }
  const decideSession = async (id: string, decision: 'accepted' | 'rejected') => {
    const updated = await api.decideDoubtSession(id, decision)
    setSessions(current => current.map(item => item.id === id ? updated : item))
    setDoubtNotifications(await api.listDoubtSessionNotifications())
  }
  const markAllRead = () => {
    const next = [...new Set([...readIds, ...items.map(item => item.id)])]
    setReadIds(next); save(readKey(studentId), next)
    const localEventIds = doubtNotifications.filter(item => item.id.startsWith('local-scheduled-')).map(item => item.id)
    save(localSessionReadKey(studentId), [...new Set([...load<string[]>(localSessionReadKey(studentId), []), ...localEventIds])])
    setDoubtNotifications(current => current.map(item => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })))
    void api.markAllDoubtSessionNotificationsRead().catch(() => undefined)
  }

  return { items, sessions, doubtNotifications, doubtError, loading, readIds, unread: items.filter(item => !readIds.includes(item.id)).length + doubtNotifications.filter(item => !item.readAt).length, markRead, markAllRead, markDoubtNotificationRead, decideSession }
}

/** Yellow bell matching the faculty control, with a working student feedback dropdown. */
export function StudentNotificationBell({ inbox }: { inbox: StudentNoticeInbox }) {
  const { items, sessions, doubtNotifications, loading, readIds, unread, markRead, markAllRead, markDoubtNotificationRead, decideSession } = inbox
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    if (!open || hovered) return
    const timer = window.setTimeout(() => setOpen(false), 5000)
    return () => window.clearTimeout(timer)
  }, [open, hovered])

  return <div className="student-notification-bell" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
    <button type="button" className="faculty-notification-button" aria-label="Notifications" aria-expanded={open} onClick={() => { setHovered(false); setOpen(value => !value) }}>
      <Bell size={19} />{unread > 0 && <b>{unread}</b>}
    </button>
    {open && <div className="student-notification-dropdown" role="region" aria-label="Student notifications">
      <div className="student-notification-dropdown-head"><strong>Notifications</strong>{unread > 0 && <button type="button" className="link-button" onClick={markAllRead}>Mark all read</button>}</div>
      {loading ? <p className="panel-empty">Checking for updates…</p> : items.length || doubtNotifications.length ? <ul className="student-notification-dropdown-list">
        {items.slice(0, 8).map(item => {
          const isUnread = !readIds.includes(item.id)
          return <li key={item.id} className={isUnread ? 'unread' : undefined}>
            <span className="student-notification-icon"><MessageSquareText size={15} /></span>
            <div><strong>{item.authorName}</strong><Link to={`/projects/${item.projectId}`} onClick={() => { markRead(item.id); setOpen(false) }}>{item.projectTitle}</Link><p>{item.text}</p><time>{dateLabel(item.createdAt)}</time></div>
            {isUnread && <span className="student-notification-new" aria-label="Unread" />}
          </li>
        })}
        {doubtNotifications.map(notice => {
          const currentSession = sessions.find(session => session.id === notice.sessionId)
          const newestForSession = !doubtNotifications.some(other => other.sessionId === notice.sessionId && Date.parse(other.createdAt) > Date.parse(notice.createdAt))
          const proposedTime = notice.event === 'change_requested' ? notice.requestedScheduledAt : undefined
          return <li key={notice.id} className={!notice.readAt ? 'unread' : undefined}><span className="student-notification-icon"><Bell size={15} /></span><div><strong>{notice.actorName}</strong><Link to={`/projects/${notice.projectId}`} onClick={() => { markDoubtNotificationRead(notice.id); setOpen(false) }}>{notice.projectTitle}</Link><p>{notice.message}{proposedTime ? ` Proposed time: ${new Date(proposedTime).toLocaleString()}.` : ` Scheduled for ${new Date(notice.scheduledAt).toLocaleString()}.`}</p><time>{dateLabel(notice.createdAt)}</time>{newestForSession && currentSession?.studentDecision === 'pending' && <SessionDecision session={currentSession} onDecide={decideSession} />}</div>{!notice.readAt && <span className="student-notification-new" aria-label="Unread" />}</li>
        })}
      </ul> : <p className="panel-empty">No faculty feedback yet.</p>}
    </div>}
  </div>
}

/** Surfaces newly scheduled faculty sessions as soon as the student dashboard opens. */
export function StudentSessionLoginPopup({ inbox }: { inbox: StudentNoticeInbox }) {
  const [notice, setNotice] = useState<DoubtSessionNotification | null>(null)
  const [visible, setVisible] = useState(false)
  const [dismissedThisVisit, setDismissedThisVisit] = useState<string[]>([])
  const { doubtNotifications, sessions, loading, markDoubtNotificationRead } = inbox

  useEffect(() => {
    if (loading || visible) return
    const upcoming = doubtNotifications
      .filter(item => {
        if (item.event !== 'scheduled' || dismissedThisVisit.includes(item.id)) return false
        const session = sessions.find(candidate => candidate.id === item.sessionId)
        // Keep reminding at login until the student responds, even if they previously
        // dismissed the bell entry without accepting or rejecting the session.
        return session ? session.studentDecision === 'pending' : !item.readAt
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0]
    if (upcoming) { setNotice(upcoming); setVisible(true) }
  }, [doubtNotifications, dismissedThisVisit, loading, sessions, visible])

  const close = () => {
    if (notice) { markDoubtNotificationRead(notice.id); setDismissedThisVisit(current => [...new Set([...current, notice.id])]) }
    setVisible(false)
  }
  if (!visible || !notice) return null

  return <div className="faculty-popup-backdrop student-session-popup-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
    <section className="faculty-notification-popup student-session-login-popup" role="dialog" aria-modal="true" aria-labelledby="student-session-popup-title">
      <button type="button" className="faculty-popup-close" aria-label="Close notification" onClick={close}><X size={18} /></button>
      <span className="faculty-popup-icon"><CalendarDays size={20} /></span>
      <p className="faculty-eyebrow">DOUBT SESSION REQUEST</p>
      <h2 id="student-session-popup-title">Your faculty scheduled a session</h2>
      <article className="student-session-popup-detail">
        <strong>{notice.projectTitle}</strong>
        <span>{notice.topic}</span>
        <span>With {notice.actorName}</span>
        <time>{new Date(notice.scheduledAt).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })}</time>
      </article>
      <div className="faculty-popup-actions">
        <Link className="button button-primary" to={`/projects/${notice.projectId}`} onClick={close}>View session</Link>
        <button type="button" className="button button-ghost" onClick={close}>Review later</button>
      </div>
    </section>
  </div>
}

function SessionDecision({ session, onDecide }: { session: DoubtSession; onDecide: (id: string, decision: 'accepted' | 'rejected') => Promise<void> }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  if (session.studentDecision !== 'pending') return <small>Your response: {session.studentDecision}</small>
  const decide = async (decision: 'accepted' | 'rejected') => {
    setSaving(true); setError('')
    try { await onDecide(session.id, decision) } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not update the session.') } finally { setSaving(false) }
  }
  return <div className="session-actions"><button type="button" className="button button-primary button-small" disabled={saving} onClick={() => void decide('accepted')}>Accept</button><button type="button" className="button button-ghost button-small" disabled={saving} onClick={() => void decide('rejected')}>Reject</button>{error && <small role="alert">{error}</small>}</div>
}
