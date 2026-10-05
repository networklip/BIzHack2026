import { useEffect, useMemo, useState } from 'react'
import { useViewport } from './useViewport'

export function useAdaptiveQuality() {
  const { width, isMobile } = useViewport()
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  return useMemo(() => {
    const deviceMemory = typeof navigator !== 'undefined' && navigator.deviceMemory ? navigator.deviceMemory : 8
    const cpuThreads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 8
    const lowPower = reducedMotion || isMobile || width < 900 || deviceMemory <= 4 || cpuThreads <= 4
    const balanced = !lowPower && (width < 1320 || deviceMemory <= 8 || cpuThreads <= 8)

    if (lowPower) {
      return {
        tier: 'low',
        reducedMotion,
        dpr: [1, 1.15],
        starCount: 320,
        ambientParticles: 22,
        bloomIntensity: 0.55,
        chromaticOffset: [0.00035, 0.00025],
      }
    }

    if (balanced) {
      return {
        tier: 'balanced',
        reducedMotion,
        dpr: [1, 1.45],
        starCount: 520,
        ambientParticles: 34,
        bloomIntensity: 0.85,
        chromaticOffset: [0.00055, 0.00045],
      }
    }

    return {
      tier: 'high',
      reducedMotion,
      dpr: [1, 1.8],
      starCount: 780,
      ambientParticles: 50,
      bloomIntensity: 1.1,
      chromaticOffset: [0.0007, 0.00055],
    }
  }, [isMobile, reducedMotion, width])
}
