import { useAuth } from '../auth/AuthContext'
import { useAvatar } from '../lib/avatar'

/** The signed-in student's photo, or their initials when they have not added one. */
export function Avatar({ className = 'avatar', name, letters = 1 }: { className?: string; name?: string; letters?: 1 | 2 }) {
  const { user } = useAuth()
  const photo = useAvatar(user?.id)
  const initials = (name ?? user?.name ?? '').trim().split(/\s+/).slice(0, letters).map(part => part[0]?.toUpperCase()).join('')
  return <span className={`${className}${photo ? ' has-photo' : ''}`} aria-hidden="true">{photo ? <img src={photo} alt="" /> : initials}</span>
}
