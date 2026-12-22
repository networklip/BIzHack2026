import { vi } from 'vitest'
import { create } from 'zustand'
import { createUISlice } from '../../src/store/uiSlice'
import { createDataSlice } from '../../src/store/dataSlice'
import { createAlertSlice } from '../../src/store/alertSlice'
import { msToT } from '../../src/sim/clock'

/** Saturday 14 November 2026, 14:30 IST. */
export const NOW = Date.UTC(2026, 10, 14, 9, 0, 0)
export const T = msToT(NOW)

/** The real slices without the persistence layer, so each test starts clean. */
export const makeStore = () => create((set, get) => ({ ...createUISlice(set, get), ...createDataSlice(set, get), ...createAlertSlice(set, get) }))

/** Repeatable meter noise. */
export function seedRandom(seed = 1) {
  let s = seed
  return vi.spyOn(Math, 'random').mockImplementation(() => {
    s = (s * 48271) % 2147483647
    return s / 2147483647
  })
}
