/**
 * GridPulse — Page 4: Heatmap Explorer
 * 7-day × 24-hour consumption terrain; summary stats are computed from the same weekly model.
 */
import { lazy, Suspense, useMemo, useState } from 'react'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { useAdaptiveQuality } from './hooks/useAdaptiveQuality'
import { getWeeklyKwh, typeColor } from './utils/gridMath'
import { normalizeVisualSettings } from './utils/normalize'
import { Panel } from './components/ui/Panel'
import { Stat } from './components/ui/Stat'
import { SectionTitle } from './components/ui/SectionTitle'
import { Chip } from './components/ui/Chip'
import { ErrorBoundary, Skeleton, ThreeDFallback } from './components/ErrorBoundary'

const HeatmapTerrain = lazy(() => import('./HeatmapTerrain'))
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const TYPES = ['Residential', 'Commercial', 'Industrial']

function weeklyStats(hhType, hasSolar) {
  let hottest = { kwh: -Infinity }
  let coolest = { kwh: Infinity }
  let weekday = 0
  let weekend = 0
  const hourTotals = Array(24).fill(0)
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      const kwh = getWeeklyKwh(hhType, h, d, hasSolar)
      hourTotals[h] += kwh
      if (kwh > hottest.kwh) hottest = { d, h, kwh }
      if (kwh < coolest.kwh) coolest = { d, h, kwh }
      if (d >= 5) weekend += kwh
      else weekday += kwh
    }
  }
  const weekdayAvg = weekday / 5
  const weekendAvg = weekend / 2
  const weekTotal = weekday + weekend
  const peakWindow = hourTotals.slice(17, 22).reduce((a, b) => a + b, 0) / weekTotal
  return { hottest, coolest, weekendDelta: ((weekendAvg - weekdayAvg) / weekdayAvg) * 100, weekTotal, peakWindow }
}

export default function PageHeatmap() {
  const { isMobile } = useViewport()
  const quality = useAdaptiveQuality()
  const settings = useGridStore(s => s.settings)
  const visual = normalizeVisualSettings(settings)
  const [hhType, setHhType] = useState('Residential')
  const [hasSolar, setHasSolar] = useState(false)

  const stats = useMemo(() => weeklyStats(hhType, hasSolar), [hhType, hasSolar])
  const noSolar = useMemo(() => (hasSolar ? weeklyStats(hhType, false) : null), [hhType, hasSolar])
  const solarSaving = noSolar ? ((noSolar.weekTotal - stats.weekTotal) / noSolar.weekTotal) * 100 : null
  const solarApplies = hhType === 'Residential'

  return (
    <div style={{ padding: 16 }}>
      <SectionTitle>Heatmap Explorer — 3D Terrain</SectionTitle>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div role="group" aria-label="Customer type" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TYPES.map(t => <Chip key={t} size="md" active={hhType === t} color={typeColor(t)} onClick={() => setHhType(t)}>{t}</Chip>)}
        </div>
        <label title={solarApplies ? 'Model rooftop solar offsetting 9:00–17:00 draw' : 'Solar modelling applies to residential profiles'} style={{ fontSize: 11, color: solarApplies ? 'rgba(224,244,255,0.75)' : 'rgba(224,244,255,0.35)', display: 'flex', alignItems: 'center', gap: 6, cursor: solarApplies ? 'pointer' : 'not-allowed' }}>
          <input type="checkbox" checked={hasSolar && solarApplies} disabled={!solarApplies} onChange={e => setHasSolar(e.target.checked)} style={{ accentColor: '#00ff88', width: 15, height: 15 }} />
          ☀ Rooftop solar
        </label>
      </div>
      <Panel style={{ padding: 14 }}>
        <ErrorBoundary fallback={<ThreeDFallback label="Heatmap terrain" />}>
          <Suspense fallback={<Skeleton h={360} />}>
            <HeatmapTerrain hhType={hhType} hasSolar={hasSolar && solarApplies} bloomIntensity={visual.bloomIntensity * (quality.bloomIntensity / 1.1)} dpr={quality.dpr} />
          </Suspense>
        </ErrorBoundary>
      </Panel>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4,1fr)', gap: 10, marginTop: 12 }}>
        <Stat label="Hottest Hour" value={`${String(stats.hottest.h).padStart(2, '0')}:00`} unit={`${DAYS[stats.hottest.d]} · ${stats.hottest.kwh.toFixed(1)} kWh`} color="#ff4444" />
        <Stat label="Coolest Hour" value={`${String(stats.coolest.h).padStart(2, '0')}:00`} unit={`${DAYS[stats.coolest.d]} · ${stats.coolest.kwh.toFixed(1)} kWh`} color="#00d4ff" />
        <Stat label="Weekend vs Weekday" value={`${stats.weekendDelta >= 0 ? '+' : ''}${stats.weekendDelta.toFixed(0)}%`} unit="Avg daily consumption" color="#ffaa00" />
        {solarSaving !== null && solarApplies
          ? <Stat label="Solar Saving" value={`-${solarSaving.toFixed(0)}%`} unit="Weekly grid draw" color="#00ff88" />
          : <Stat label="Evening Peak Share" value={`${(stats.peakWindow * 100).toFixed(0)}%`} unit="Of weekly kWh in 17–22h" color="#8855ff" />}
      </div>
    </div>
  )
}
