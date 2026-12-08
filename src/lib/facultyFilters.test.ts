import { describe, expect, it } from 'vitest'
import { filterFacultyRows, filterOptions, hasFilters, NO_FILTERS } from './facultyFilters'
import type { HealthStatus } from './health'
import type { FacultyProjectView } from '../types/models'

const row = (title: string, name: string, email: string, course: string | undefined, year: string | undefined, status: HealthStatus) => ({
  project: { title } as FacultyProjectView['project'],
  student: { id: email, name, email, course, year, rollNumber: `R-${name.split(' ')[0].toUpperCase()}` },
  health: { status },
})

const rows = [
  row('Library Management System', 'Maya Sharma', 'maya@college.edu', 'B.Tech Computer Science', '3rd year', 'on-track'),
  row('Campus Event Booking', 'Arjun Nair', 'arjun@college.edu', 'B.Tech Computer Science', '2nd year', 'at-risk'),
  row('Hostel Complaint Tracker', 'Priya Menon', 'priya@college.edu', ' BCA ', '3rd year', 'needs-attention'),
  row('Attendance App', 'Ravi Kumar', 'ravi@college.edu', undefined, undefined, 'at-risk'),
]
const titles = (list: typeof rows) => list.map(item => item.project.title)

describe('faculty dashboard filters', () => {
  it('shows everything with no filters', () => {
    expect(filterFacultyRows(rows, NO_FILTERS)).toHaveLength(4)
    expect(hasFilters(NO_FILTERS)).toBe(false)
    expect(hasFilters({ ...NO_FILTERS, query: '   ' })).toBe(false)
  })

  it('searches project title, student name and email, ignoring case and word order', () => {
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, query: 'LIBRARY' }))).toEqual(['Library Management System'])
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, query: 'nair' }))).toEqual(['Campus Event Booking'])
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, query: 'priya@college' }))).toEqual(['Hostel Complaint Tracker'])
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, query: 'tracker priya' }))).toEqual(['Hostel Complaint Tracker'])
    expect(filterFacultyRows(rows, { ...NO_FILTERS, query: 'blockchain' })).toEqual([])
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, query: 'r-arjun' }))).toEqual(['Campus Event Booking'])
  })

  it('combines course, year and health status', () => {
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, course: 'B.Tech Computer Science', year: '3rd year' }))).toEqual(['Library Management System'])
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, course: 'BCA' }))).toEqual(['Hostel Complaint Tracker'])
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, status: 'at-risk' }))).toEqual(['Campus Event Booking', 'Attendance App'])
    expect(titles(filterFacultyRows(rows, { ...NO_FILTERS, status: 'at-risk', course: 'B.Tech Computer Science' }))).toEqual(['Campus Event Booking'])
    // The chip counts ignore the status filter but keep the others.
    expect(filterFacultyRows(rows, { ...NO_FILTERS, status: 'at-risk', year: '3rd year' }, true)).toHaveLength(2)
  })

  it('lists each course and year once, sorted, without blanks', () => {
    expect(filterOptions(rows)).toEqual({ courses: ['B.Tech Computer Science', 'BCA'], years: ['2nd year', '3rd year'] })
  })
})
