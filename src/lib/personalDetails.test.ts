import { describe, expect, it } from 'vitest'
import { cleanPhone, githubUrl, linkLabel, linkedinUrl } from './personalDetails'

describe('personal details', () => {
  it('turns a GitHub username or link into a profile link', () => {
    expect(githubUrl('priya-nair')).toBe('https://github.com/priya-nair')
    expect(githubUrl('@priya')).toBe('https://github.com/priya')
    expect(githubUrl('github.com/priya/')).toBe('https://github.com/priya')
    expect(githubUrl('https://www.github.com/priya?tab=repositories')).toBe('https://github.com/priya')
    expect(githubUrl('  ')).toBe('')
  })

  it('refuses anything that is not a GitHub profile', () => {
    expect(githubUrl('https://example.com/priya')).toBeNull()
    expect(githubUrl('https://github.com.evil.example/priya')).toBeNull()
    expect(githubUrl('javascript:alert(1)')).toBeNull()
    expect(githubUrl('two words')).toBeNull()
    expect(githubUrl('-bad-')).toBeNull()
  })

  it('accepts only LinkedIn profile links', () => {
    expect(linkedinUrl('https://www.linkedin.com/in/priya-nair-123/')).toBe('https://www.linkedin.com/in/priya-nair-123')
    expect(linkedinUrl('in.linkedin.com/in/priya')).toBe('https://www.linkedin.com/in/priya')
    expect(linkedinUrl('')).toBe('')
    expect(linkedinUrl('https://example.com/in/priya')).toBeNull()
    expect(linkedinUrl('https://linkedin.com.evil.example/in/priya')).toBeNull()
    expect(linkedinUrl('priya')).toBeNull()
  })

  it('accepts phone numbers with 7 to 15 digits', () => {
    expect(cleanPhone('+91 98765 43210')).toBe('+91 98765 43210')
    expect(cleanPhone('  044-2345   6789 ')).toBe('044-2345 6789')
    expect(cleanPhone('')).toBe('')
    expect(cleanPhone('12345')).toBeNull()
    expect(cleanPhone('1234567890123456')).toBeNull()
    expect(cleanPhone('98765 abcde')).toBeNull()
  })

  it('shows links without the https part', () => {
    expect(linkLabel('https://www.linkedin.com/in/priya')).toBe('linkedin.com/in/priya')
    expect(linkLabel('https://github.com/priya')).toBe('github.com/priya')
  })
})
