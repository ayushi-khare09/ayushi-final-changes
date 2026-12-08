import type { FacultyProjectView } from '../types/models'
import type { HealthStatus } from './health'

export type StatusFilter = 'all' | HealthStatus
export interface FacultyFilters { query: string; course: string; year: string; status: StatusFilter }
export const NO_FILTERS: FacultyFilters = { query: '', course: '', year: '', status: 'all' }

type FilterableRow = Pick<FacultyProjectView, 'project' | 'student'> & { health: { status: HealthStatus } }

const clean = (value?: string) => value?.trim() ?? ''
const normal = (value?: string) => clean(value).toLowerCase()

/** Text search (project title, student name, roll number or email), course, year and health status, all together. */
export function filterFacultyRows<T extends FilterableRow>(rows: T[], filters: FacultyFilters, ignoreStatus = false): T[] {
  const words = normal(filters.query).split(/\s+/).filter(Boolean)
  return rows.filter(row => {
    if (filters.course && clean(row.student.course) !== filters.course) return false
    if (filters.year && clean(row.student.year) !== filters.year) return false
    if (!ignoreStatus && filters.status !== 'all' && row.health.status !== filters.status) return false
    if (!words.length) return true
    const text = `${row.project.title} ${row.student.name} ${row.student.rollNumber ?? ''} ${row.student.email}`.toLowerCase()
    return words.every(word => text.includes(word))
  })
}

/** The courses and years that appear in the list, sorted, for the filter menus. */
export function filterOptions(rows: Pick<FacultyProjectView, 'student'>[]) {
  const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  return { courses: unique(rows.map(row => clean(row.student.course))), years: unique(rows.map(row => clean(row.student.year))) }
}

export const hasFilters = (filters: FacultyFilters) => Boolean(clean(filters.query) || filters.course || filters.year || filters.status !== 'all')
