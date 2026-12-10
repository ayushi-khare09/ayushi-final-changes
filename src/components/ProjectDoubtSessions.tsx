import { useEffect, useState } from 'react'
import { Bell, CalendarDays, Check, Clock3 } from 'lucide-react'
import { api } from '../services/api'
import { errorMessage } from './ui'
import type { DoubtSession, DoubtSessionNotification } from '../types/models'

const localDateTime = (value?: string) => {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function ProjectDoubtSessions({ projectId }: { projectId: string }) {
  const [sessions, setSessions] = useState<DoubtSession[]>([])
  const [history, setHistory] = useState<DoubtSessionNotification[]>([])
  const [timeChoices, setTimeChoices] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let cancelled = false
    const loadSessions = async () => {
      try {
        const [sessionResult, eventResult] = await Promise.allSettled([api.listDoubtSessions(), api.listDoubtSessionNotifications()])
        if (cancelled) return
        if (sessionResult.status === 'rejected') {
          setError(errorMessage(sessionResult.reason))
          return
        }
        const projectSessions = sessionResult.value.filter(item => item.projectId === projectId)
        setSessions(projectSessions)
        setError('')
        if (eventResult.status === 'fulfilled') {
          const sessionIds = new Set(projectSessions.map(item => item.id))
          setHistory(eventResult.value.filter(item => sessionIds.has(item.sessionId)).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)))
        } else setHistory([])
      } finally { if (!cancelled) setLoading(false) }
    }
    void loadSessions()
    const timer = window.setInterval(() => void loadSessions(), 15000)
    const onFocus = () => void loadSessions()
    window.addEventListener('focus', onFocus)
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener('focus', onFocus) }
  }, [projectId])

  const respond = async (session: DoubtSession, decision: 'accepted' | 'rejected') => {
    setBusy(session.id); setError(''); setNotice('')
    try { const updated = await api.decideDoubtSession(session.id, decision); setSessions(current => current.map(item => item.id === session.id ? updated : item)); setNotice(decision === 'accepted' ? 'You accepted this doubt session.' : 'You rejected this doubt session.') }
    catch (caught) { setError(errorMessage(caught)) }
    finally { setBusy(null) }
  }

  const requestTime = async (session: DoubtSession) => {
    const value = timeChoices[session.id]
    if (!value) return
    setBusy(session.id); setError(''); setNotice('')
    try {
      const updated = await api.requestDoubtSessionTimeChange(session.id, new Date(value).toISOString())
      setSessions(current => current.map(item => item.id === session.id ? updated : item))
      setNotice('Your new time request was sent to your faculty member.')
    } catch (caught) { setError(errorMessage(caught)) }
    finally { setBusy(null) }
  }

  return <section className="panel project-doubt-sessions" aria-labelledby="project-doubt-sessions-title">
    <div className="panel-head"><h2 id="project-doubt-sessions-title"><CalendarDays size={18} /> Doubt sessions</h2></div>
    {loading ? <p className="panel-empty">Loading scheduled sessions…</p> : sessions.length ? <div className="project-doubt-session-list">
      {sessions.map(session => <article className="project-doubt-session" key={session.id}>
        <div className="project-doubt-session-heading"><div><strong>{session.topic}</strong><span>With {session.facultyName}</span></div><b className={`session-status session-${session.status}`}>{session.status}</b></div>
        <p><Clock3 size={15} /> {session.scheduledAt ? new Date(session.scheduledAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Time pending'}</p>
        <small>Your response: {session.studentDecision} · Faculty response: {session.facultyDecision}</small>
        {session.changeRequestStatus === 'pending' && session.requestedScheduledAt && <div className="session-change-pending"><Bell size={15} /> You requested {new Date(session.requestedScheduledAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}. Waiting for faculty response.</div>}
        {(session.changeRequestStatus === 'none' || !session.changeRequestStatus) && session.studentDecision !== 'rejected' && session.status !== 'completed' && <div className="project-doubt-change-form"><label>Request a different date and time<input type="datetime-local" min={localDateTime(new Date().toISOString())} value={timeChoices[session.id] ?? ''} onChange={event => setTimeChoices(current => ({ ...current, [session.id]: event.target.value }))} /></label><button type="button" className="button button-ghost button-small" disabled={!timeChoices[session.id] || busy === session.id} onClick={() => void requestTime(session)}>{busy === session.id ? 'Sending…' : 'Request new time'}</button></div>}
        {session.studentDecision === 'pending' && session.status !== 'rejected' && session.changeRequestStatus !== 'pending' && <div className="session-actions"><button type="button" className="button button-primary button-small" disabled={busy === session.id} onClick={() => void respond(session, 'accepted')}><Check size={14} /> Accept</button><button type="button" className="button button-ghost button-small" disabled={busy === session.id} onClick={() => void respond(session, 'rejected')}>Reject</button></div>}
        {history.some(event => event.sessionId === session.id) && <details className="doubt-session-history"><summary>Session history ({history.filter(event => event.sessionId === session.id).length})</summary><ol>{history.filter(event => event.sessionId === session.id).map(event => <li key={event.id}><span><strong>{event.actorName}</strong> · {event.message}</span><time>{new Date(event.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></li>)}</ol></details>}
      </article>)}
    </div> : <p className="panel-empty">No doubt session is scheduled for this project yet.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="student-session-notice" role="status">{notice}</p>}
  </section>
}
