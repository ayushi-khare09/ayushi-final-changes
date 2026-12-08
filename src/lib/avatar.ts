/**
 * The student's profile photo. It is kept in this browser only (never uploaded), as a small
 * square JPEG, so it works the same with or without a backend.
 */
import { useEffect, useState } from 'react'
import { load, remove } from './storage'

const AVATAR_EVENT = 'projectmentor:avatar'
const key = (userId: string) => `avatar:${userId}`

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const SIZE = 256

export const getAvatar = (userId: string) => load<string | null>(key(userId), null)

/** Saves the photo, or throws when the browser has no room for it. */
export function saveAvatar(userId: string, dataUrl: string) {
  try { localStorage.setItem(`projectmentor:${key(userId)}`, JSON.stringify(dataUrl)) }
  catch { throw new Error('This browser has no space left to save the photo.') }
  window.dispatchEvent(new Event(AVATAR_EVENT))
}

export function removeAvatar(userId: string) {
  remove(key(userId))
  window.dispatchEvent(new Event(AVATAR_EVENT))
}

/** The crop that fills a square from the middle of an image. */
export function centreCrop(width: number, height: number) {
  const side = Math.min(width, height)
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side }
}

/** Why a file cannot be used as a photo, or null when it is fine. */
export function photoProblem(file: { type: string; size: number }) {
  if (!PHOTO_TYPES.includes(file.type)) return 'Choose a JPG, PNG or WebP image.'
  if (file.size > MAX_PHOTO_BYTES) return 'That image is larger than 5 MB. Choose a smaller one.'
  return null
}

/** Crops the image to a square and shrinks it, so it is small enough to keep in the browser. */
export async function preparePhoto(file: File): Promise<string> {
  const problem = photoProblem(file)
  if (problem) throw new Error(problem)
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('That file could not be opened as an image.'))
      element.src = url
    })
    const { x, y, side } = centreCrop(image.naturalWidth, image.naturalHeight)
    if (!side) throw new Error('That file could not be opened as an image.')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser cannot resize images.')
    // A white base, so transparent PNGs do not turn black as JPEG.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, SIZE, SIZE)
    context.drawImage(image, x, y, side, side, 0, 0, SIZE, SIZE)
    return canvas.toDataURL('image/jpeg', .86)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** The signed-in student's photo, kept up to date when it changes here or in another tab. */
export function useAvatar(userId: string | undefined) {
  const [photo, setPhoto] = useState<string | null>(() => userId ? getAvatar(userId) : null)
  useEffect(() => {
    const sync = () => setPhoto(userId ? getAvatar(userId) : null)
    sync()
    window.addEventListener(AVATAR_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener(AVATAR_EVENT, sync); window.removeEventListener('storage', sync) }
  }, [userId])
  return photo
}
