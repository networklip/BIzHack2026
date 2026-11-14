import { describe, it, expect } from 'vitest'
import { pageToPath, pathToPage } from './navigation'

describe('navigation', () => {
  it('round-trips every page through its path', () => {
    for (const page of ['hero', 'city', 'analytics', 'stress', 'profile']) {
      expect(pathToPage(pageToPath(page))).toBe(page)
    }
  })
  it('falls back to home for unknown paths', () => {
    expect(pathToPage('/nope')).toBe('hero')
  })
})
