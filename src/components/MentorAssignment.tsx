import { useEffect, useState } from 'react'
import { CircleCheck, UserCheck } from 'lucide-react'
import { errorMessage } from './ui'
import { api } from '../services/api'
import { useAuth } from '../auth/AuthContext'
import { specializationLabel } from '../lib/mentorAssignment'
import type { FacultyMember } from '../types/models'

type Mentor = { id: string; name: string } | null

/** Shows the project's faculty mentor. The mentor can hand the student over; anyone can take an unassigned student. */
export function MentorAssignment({ projectId, mentor, onChange }: { projectId: string; mentor: Mentor; onChange: (mentor: Mentor) => void }) {
  const { user } = useAuth()
  const [members, setMembers] = useState<FacultyMember[]>([])
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const isMine = Boolean(user && mentor?.id === user.id)

  useEffect(() => {
    if (!isMine) return
    let cancelled = false
    api.listFacultyMembers().then(list => { if (!cancelled) setMembers(list.filter(member => member.id !== user?.id)) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [isMine, user?.id])

  const change = async (facultyId: string) => {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const next = await api.setProjectMentor(projectId, facultyId)
      onChange(next)
      setTarget('')
      setDone(next.id === user?.id ? 'Done. You are now the mentor of this student.' : `Done. ${next.name} is now the mentor of this student.`)
    } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  return (
    <div className="mentor-box">
      <div className="mentor-line">
        <span><UserCheck size={15} aria-hidden="true" /> <b>Mentor:</b> {mentor ? (isMine ? `You (${mentor.name})` : mentor.name) : 'Not assigned yet (no teacher from this department has room)'}</span>
        {!mentor && user && <button type="button" className="button button-primary button-small" disabled={busy} onClick={() => change(user.id)}>{busy ? 'Saving…' : 'Take this student'}</button>}
        {isMine && members.length > 0 && <span className="handover">
          <label htmlFor="handover-to">Hand over to</label>
          <select id="handover-to" value={target} onChange={event => { setTarget(event.target.value); setDone(null) }}>
            <option value="">Choose a teacher…</option>
            {members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.department || 'no department'} · {member.specializations.map(specializationLabel).join(', ') || 'no areas'} · {member.load}/{member.capacity}</option>)}
          </select>
          <button type="button" className="button button-primary button-small" disabled={!target || busy} onClick={() => change(target)}>{busy ? 'Handing over…' : 'Hand over'}</button>
        </span>}
      </div>
      {done && <p className="mentor-done" role="status"><CircleCheck size={16} /> {done}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}
