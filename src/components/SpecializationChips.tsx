import { Check } from 'lucide-react'
import { MAX_SPECIALIZATIONS, SPECIALIZATIONS } from '../lib/mentorAssignment'
import type { ProjectDomain } from '../types/models'

/** Pick 1–3 project areas. Once three are chosen, the others are disabled until one is removed. */
export function SpecializationChips({ value, onChange, describedBy }: { value: ProjectDomain[]; onChange: (next: ProjectDomain[]) => void; describedBy?: string }) {
  const full = value.length >= MAX_SPECIALIZATIONS
  return (
    <div className="spec-chips" role="group" aria-describedby={describedBy}>
      {SPECIALIZATIONS.map(item => {
        const checked = value.includes(item.id)
        return (
          <label key={item.id} className={checked ? 'active' : full ? 'disabled' : ''}>
            <input type="checkbox" checked={checked} disabled={!checked && full} onChange={() => onChange(checked ? value.filter(id => id !== item.id) : [...value, item.id])} />
            {checked && <Check size={14} aria-hidden="true" />}{item.label}
          </label>
        )
      })}
    </div>
  )
}
