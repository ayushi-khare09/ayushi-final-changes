import { describe, expect, it } from 'vitest'
import { MAX_PHOTO_BYTES, centreCrop, photoProblem } from './avatar'

describe('profile photo', () => {
  it('crops a square from the middle of the image', () => {
    expect(centreCrop(400, 400)).toEqual({ x: 0, y: 0, side: 400 })
    expect(centreCrop(800, 400)).toEqual({ x: 200, y: 0, side: 400 })
    expect(centreCrop(300, 900)).toEqual({ x: 0, y: 300, side: 300 })
  })

  it('accepts common image types up to 5 MB', () => {
    expect(photoProblem({ type: 'image/jpeg', size: 1000 })).toBeNull()
    expect(photoProblem({ type: 'image/png', size: MAX_PHOTO_BYTES })).toBeNull()
    expect(photoProblem({ type: 'image/webp', size: 1000 })).toBeNull()
  })

  it('explains why a file is refused', () => {
    expect(photoProblem({ type: 'application/pdf', size: 1000 })).toMatch(/JPG, PNG or WebP/)
    expect(photoProblem({ type: 'image/svg+xml', size: 1000 })).toMatch(/JPG, PNG or WebP/)
    expect(photoProblem({ type: 'image/jpeg', size: MAX_PHOTO_BYTES + 1 })).toMatch(/5 MB/)
  })
})
