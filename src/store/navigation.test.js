import { describe, it, expect } from 'vitest'
import { pageToPath, pathToPage, LEGACY_REDIRECTS, householdFromPath, normalizePage } from './navigation'

describe('navigation', () => {
  it('round-trips every page through its path', () => {
    for (const page of ['home', 'city', 'stress', 'map', 'analytics', 'households', 'community', 'profile']) {
      expect(pathToPage(pageToPath(page))).toBe(page)
    }
  })
  it('household pages carry the id', () => {
    expect(pageToPath('household', { household: 'HH-03' })).toBe('/household/HH-03')
    expect(pathToPage('/household/HH-03')).toBe('household')
    expect(householdFromPath('/household/hh-03')).toBe('HH-03')
  })
  it('old page keys resolve to their new homes', () => {
    expect(normalizePage('hero')).toBe('home')
    expect(pageToPath('globe')).toBe('/grid/map')
    expect(pageToPath('leaderboard')).toBe('/community')
  })
  it('every legacy path redirects to a real page', () => {
    for (const [from, to] of Object.entries(LEGACY_REDIRECTS)) {
      expect(pathToPage(to.split('?')[0]), from).not.toBe(undefined)
      expect(pageToPath(pathToPage(to.split('?')[0]))).toBe(to.split('?')[0])
    }
  })
  it('falls back to home for unknown paths', () => {
    expect(pathToPage('/nope')).toBe('home')
  })
})
