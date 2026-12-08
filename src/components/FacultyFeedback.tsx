import { useEffect, useState, type FormEvent } from 'react'
import { MessageSquareText, Send, Trash2 } from 'lucide-react'
import { errorMessage } from './ui'
import { api } from '../services/api'
import { useAuth } from '../auth/AuthContext'
import type { FacultyNote } from '../types/models'

export const MAX_NOTE = 1000
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

function NoteList({ notes, ownerId, onDelete, deleting }: { notes: FacultyNote[]; ownerId?: string; onDelete?: (note: FacultyNote) => void; deleting?: string | null }) {
  return <ul className="note-list">{notes.map(note => (
    <li key={note.id}>
      <div className="note-head">
        <strong>{note.authorName}</strong>
        <span>{when(note.createdAt)}</span>
        {onDelete && note.authorId === ownerId && <button type="button" className="note-delete" onClick={() => onDelete(note)} disabled={deleting === note.id} aria-label="Delete this feedback"><Trash2 size={14} /></button>}
      </div>
      <p>{note.text}</p>
    </li>
  ))}</ul>
}

/** Faculty side: write feedback on a project and see what was sent before. */
export function FeedbackPanel({ projectId, studentName, initial }: { projectId: string; studentName: string; initial: FacultyNote[] }) {
  const { user } = useAuth()
  const [notes, setNotes] = useState(initial)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const firstName = studentName.split(' ')[0] || 'the student'

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (!draft.trim() || sending) return
    setSending(true)
    setError(null)
    try {
      const note = await api.addFacultyNote(projectId, draft)
      setNotes(current => [note, ...current])
      setDraft('')
    } catch (e) { setError(errorMessage(e)) } finally { setSending(false) }
  }

  const remove = async (note: FacultyNote) => {
    if (!window.confirm('Delete this feedback? The student will no longer see it.')) return
    setDeleting(note.id)
    setError(null)
    try {
      await api.deleteFacultyNote(projectId, note.id)
      setNotes(current => current.filter(item => item.id !== note.id))
    } catch (e) { setError(errorMessage(e)) } finally { setDeleting(null) }
  }

  return (
    <section className="panel" aria-labelledby="fp-feedback">
      <div className="panel-head"><h2 id="fp-feedback"><MessageSquareText size={17} /> Feedback to student</h2></div>
      <form className="note-form" onSubmit={send}>
        <label className="visually-hidden" htmlFor="note-text">Feedback for {studentName}</label>
        <textarea id="note-text" rows={3} maxLength={MAX_NOTE} value={draft} onChange={event => setDraft(event.target.value)} placeholder={`Write a short note to ${firstName}. They see it on their project page.`} />
        <div className="note-form-foot">
          <span className={draft.length > MAX_NOTE * .9 ? 'warn' : ''}>{draft.length}/{MAX_NOTE}</span>
          <button className="button button-primary button-small" type="submit" disabled={!draft.trim() || sending}><Send size={14} /> {sending ? 'Sending…' : 'Send'}</button>
        </div>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notes.length ? <NoteList notes={notes} ownerId={user?.id} onDelete={remove} deleting={deleting} /> : <p className="panel-empty">No feedback sent yet.</p>}
    </section>
  )
}

/** Student side: feedback from faculty on this project. Hidden when there is none. */
export function StudentFeedbackCard({ projectId }: { projectId: string }) {
  const [notes, setNotes] = useState<FacultyNote[]>([])
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.getProjectNotes(projectId).then(list => { if (!cancelled) setNotes(list) }).catch(() => { if (!cancelled) setNotes([]) })
    return () => { cancelled = true }
  }, [projectId])

  if (!notes.length) return null
  const shown = showAll ? notes : notes.slice(0, 2)
  return (
    <section className="panel feedback-card" aria-labelledby="student-feedback">
      <div className="panel-head">
        <h2 id="student-feedback"><MessageSquareText size={17} /> Feedback from your faculty</h2>
        {notes.length > 2 && <button type="button" className="link-button" onClick={() => setShowAll(value => !value)}>{showAll ? 'Show less' : `Show all (${notes.length})`}</button>}
      </div>
      <NoteList notes={shown} />
    </section>
  )
}
