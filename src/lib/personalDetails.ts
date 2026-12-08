/**
 * Optional personal details a student can add in Settings: a bio, roll number, phone and links.
 * Like the profile photo, they are kept in this browser only and never sent anywhere.
 */
import { useEffect, useState } from 'react'
import { load, remove, save } from './storage'

export interface PersonalDetails {
  bio?: string
  rollNumber?: string
  phone?: string
  /** Full https://github.com/… link. */
  github?: string
  /** Full https://www.linkedin.com/… link. */
  linkedin?: string
}

export const BIO_MAX = 160
export const ROLL_MAX = 30

const DETAILS_EVENT = 'projectmentor:details'
const key = (userId: string) => `details:${userId}`

export const getDetails = (userId: string) => load<PersonalDetails>(key(userId), {})

/** Saves the details, leaving out anything empty. */
export function saveDetails(userId: string, details: PersonalDetails) {
  const kept = Object.fromEntries(Object.entries(details).filter(([, value]) => typeof value === 'string' && value.trim()).map(([name, value]) => [name, (value as string).trim()]))
  if (Object.keys(kept).length) save(key(userId), kept)
  else remove(key(userId))
  window.dispatchEvent(new Event(DETAILS_EVENT))
}

/**
 * A GitHub profile link from a username or a link.
 * Returns '' for empty input and null when it is not a GitHub profile.
 */
export function githubUrl(input: string): string | null {
  const text = input.trim()
  if (!text) return ''
  const name = text.replace(/^@/, '')
  // GitHub usernames: letters, digits and single hyphens, up to 39 characters.
  const valid = (value: string) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(value)
  if (valid(name)) return `https://github.com/${name}`
  const match = text.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)\/?(?:[?#].*)?$/i)
  return match && valid(match[1]) ? `https://github.com/${match[1]}` : null
}

/** A LinkedIn profile link. Returns '' for empty input and null when it is not a LinkedIn profile. */
export function linkedinUrl(input: string): string | null {
  const text = input.trim()
  if (!text) return ''
  const match = text.match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([\w%-]{3,100})\/?(?:[?#].*)?$/i)
  return match ? `https://www.linkedin.com/in/${match[1]}` : null
}

/** A tidy phone number. Returns '' for empty input and null when it is not a phone number. */
export function cleanPhone(input: string): string | null {
  const text = input.trim().replace(/\s+/g, ' ')
  if (!text) return ''
  if (!/^\+?[\d\s()-]+$/.test(text)) return null
  const digits = text.replace(/\D/g, '').length
  return digits >= 7 && digits <= 15 ? text : null
}

/** The part of a profile link worth showing: "github.com/priya". */
export const linkLabel = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '')

/** The signed-in student's details, kept up to date when they change here or in another tab. */
export function useDetails(userId: string | undefined) {
  const [details, setDetails] = useState<PersonalDetails>(() => userId ? getDetails(userId) : {})
  useEffect(() => {
    const sync = () => setDetails(userId ? getDetails(userId) : {})
    sync()
    window.addEventListener(DETAILS_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener(DETAILS_EVENT, sync); window.removeEventListener('storage', sync) }
  }, [userId])
  return details
}
