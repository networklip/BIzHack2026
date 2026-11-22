import { describe, it, expect } from 'vitest'
import { recommendationsFor } from './recommendations'
import { simulateBill } from '../sim/whatif'
import { bill } from '../sim/selectors'
import { HOUSEHOLDS } from '../data/households'

describe('recommendations', () => {
  it('are ranked by saving and every saving is positive', () => {
    HOUSEHOLDS.forEach((_h, i) => {
      const r = recommendationsFor(i)
      expect(r.length).toBeGreaterThan(0)
      r.forEach((x) => expect(x.saving).toBeGreaterThan(0))
      for (let k = 1; k < r.length; k++) expect(r[k - 1].saving).toBeGreaterThanOrEqual(r[k].saving)
    })
  })
  it('tariff saving equals the bill difference shown on the Bill tab', () => {
    const i = HOUSEHOLDS.findIndex((h) => h.id === 'HH-06')
    const tariff = recommendationsFor(i).find((r) => r.kind === 'tariff')
    expect(tariff.saving).toBe(bill(i) - bill(i, { tariff: 'Green' }))
  })
  it('what-if baseline is the shared bill', () => {
    HOUSEHOLDS.forEach((_h, i) => expect(simulateBill(i).baselineBill).toBe(bill(i)))
  })
})
