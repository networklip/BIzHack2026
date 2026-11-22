/**
 * GridPulse — Page 2: City Dashboard
 * 3D building per smart meter; height = consumption at the timeline hour. Click a building to inspect it.
 */
import { lazy, Suspense, useMemo, useState } from 'react'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { useAdaptiveQuality } from './hooks/useAdaptiveQuality'
import { HOUSEHOLDS as HH } from './data/households'
import { CITY_BLUEPRINTS } from './data/globeWorldData'
import { getHourly, effColor, typeColor, FLEET_STRESS } from './utils/gridMath'
import { normalizeGridPulse, normalizeVisualSettings } from './utils/normalize'
import { Panel } from './components/ui/Panel'
import { Stat } from './components/ui/Stat'
import { SectionTitle } from './components/ui/SectionTitle'
import { Chip, ghostButtonStyle } from './components/ui/Chip'
import { ErrorBoundary, Skeleton, ThreeDFallback } from './components/ErrorBoundary'

const CityCanvas3D = lazy(() => import('./CityCanvas3D'))

const ZONES = ['all', 'North', 'South', 'East', 'West']
const TYPES = ['all', 'Residential', 'Commercial', 'Industrial']

export default function PageCity() {
  const { isTablet } = useViewport()
  const quality = useAdaptiveQuality()
  const filters = useGridStore(s => s.filters)
  const setFilter = useGridStore(s => s.setFilter)
  const timelineMode = useGridStore(s => s.timelineMode)
  const dataSource = useGridStore(s => s.dataSource)
  const gridPulse = useGridStore(s => s.gridPulse)
  const liveReadings = useGridStore(s => s.liveReadings)
  const focusedCityId = useGridStore(s => (s.filters.city && s.filters.city !== 'all' ? s.filters.city : null))
  const settings = useGridStore(s => s.settings)
  const openHousehold = useGridStore(s => s.openHousehold)
  const [selectedIdx, setSelectedIdx] = useState(null)
  const safeGridPulse = normalizeGridPulse(gridPulse)
  const visual = normalizeVisualSettings(settings)
  const isLive = timelineMode === 'live'
  const typeFilter = TYPES.find(t => t.toLowerCase() === String(filters.type).toLowerCase()) || 'all'

  const cityName = focusedCityId ? (CITY_BLUEPRINTS.find(c => c.id === focusedCityId)?.name || 'CITY').toUpperCase() : 'CITY'

  // Live mode prefers the latest meter reading; replay mode always uses the modelled hour.
  const kwhAt = useMemo(() => HH.map((hh, i) => {
    const live = liveReadings[i + 1]
    const latest = live?.length ? live[live.length - 1].kwh : null
    return isLive && latest !== null ? latest : getHourly(i, filters.hour)
  }), [filters.hour, isLive, liveReadings])

  const visible = HH.map((hh, i) => ({ hh, i, kwh: kwhAt[i] }))
    .filter(({ hh }) => (filters.zone === 'all' || hh.zone === filters.zone) && (typeFilter === 'all' || hh.type === typeFilter))

  const hot = visible.reduce((best, item) => (!best || item.kwh > best.kwh ? item : best), null)
  const eff = visible.reduce((best, item) => (!best || item.hh.effScore > best.hh.effScore ? item : best), null)
  const zoneBreakdown = ZONES.slice(1).map((z) => [z, Math.round(visible.filter(v => v.hh.zone === z).reduce((s, v) => s + v.kwh, 0) * 10) / 10])
  const maxZoneValue = Math.max(1, ...zoneBreakdown.map(([, v]) => v))
  const visibleTotal = visible.reduce((s, v) => s + v.kwh, 0)

  const selected = selectedIdx !== null ? { hh: HH[selectedIdx], kwh: kwhAt[selectedIdx] } : null
  const stressNow = isLive && safeGridPulse ? Math.round(safeGridPulse.grid_stress_pct) : FLEET_STRESS[filters.hour]

  return (
    <div style={{ padding: 16 }}>
      <SectionTitle>{cityName} Dashboard — Smart Meter Network</SectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: isTablet ? '1fr' : 'minmax(0,1fr) 280px', gap: 12 }}>
        <Panel style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.6)' }}>
                {visible.length} meters · <span style={{ color: '#00ffcc', fontFamily: 'Orbitron,monospace' }}>{String(filters.hour).padStart(2, '0')}:00 IST</span>
              </div>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9, fontWeight: 700, letterSpacing: 1, padding: '2px 7px', borderRadius: 3, background: isLive ? 'rgba(0,255,136,0.12)' : 'rgba(0,212,255,0.12)', border: `1px solid ${isLive ? '#00ff88' : '#00d4ff'}`, color: isLive ? '#00ff88' : '#00d4ff' }}>
                <span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: '50%', background: 'currentColor', animation: isLive ? 'wsLivePulse 1.5s ease-in-out infinite' : undefined, display: 'inline-block' }} />
                {isLive ? (dataSource === 'live' ? 'LIVE' : 'LIVE · SIM') : 'REPLAY'}
              </span>
            </div>
            <div role="group" aria-label="Zone filter" style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {ZONES.map(z => <Chip key={z} active={filters.zone === z} onClick={() => setFilter('zone', z)}>{z === 'all' ? 'ALL ZONES' : z}</Chip>)}
            </div>
          </div>
          <div role="group" aria-label="Customer type filter" style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 8 }}>
            {TYPES.map(t => <Chip key={t} active={typeFilter === t} color={t === 'all' ? '#00d4ff' : typeColor(t)} onClick={() => setFilter('type', t)}>{t === 'all' ? 'ALL TYPES' : t}</Chip>)}
          </div>

          <ErrorBoundary fallback={<ThreeDFallback label="City view" />}>
            <Suspense fallback={<Skeleton h={300} />}>
              <CityCanvas3D
                buildings={visible.map(({ hh, i, kwh }) => ({ id: hh.id, idx: i, type: hh.type, kwh }))}
                selectedIdx={selectedIdx}
                onSelect={setSelectedIdx}
                hour={filters.hour}
                autoRotate={visual.reducedMotion ? false : settings?.autoRotateCity !== false}
                bloomIntensity={visual.bloomIntensity * (quality.bloomIntensity / 1.1)}
                dpr={quality.dpr}
              />
            </Suspense>
          </ErrorBoundary>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8, fontSize: 10, color: 'rgba(224,244,255,0.55)' }}>
            {['Residential', 'Commercial', 'Industrial'].map(t => (
              <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: typeColor(t) }} />{t}
              </span>
            ))}
            <span style={{ marginLeft: 'auto' }}>Height = kWh this hour · drag to orbit · click a building</span>
          </div>
          {visible.length === 0 && (
            <div role="status" style={{ marginTop: 10, fontSize: 11, color: '#ffaa00' }}>
              No meters match this zone + type. <button onClick={() => { setFilter('zone', 'all'); setFilter('type', 'all') }} style={{ ...ghostButtonStyle('#ffaa00'), marginLeft: 6 }}>Clear filters</button>
            </div>
          )}
        </Panel>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {selected ? (
            <Panel style={{ padding: 12, borderColor: typeColor(selected.hh.type) }} aria-live="polite">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ fontSize: 10, letterSpacing: 1, color: 'rgba(224,244,255,0.5)' }}>SELECTED METER</div>
                <button onClick={() => setSelectedIdx(null)} aria-label="Clear selection" style={{ background: 'none', border: 'none', color: 'rgba(224,244,255,0.5)', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>×</button>
              </div>
              <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 12, color: typeColor(selected.hh.type), marginTop: 4 }}>{selected.hh.id}</div>
              <div style={{ fontSize: 12, color: 'rgba(224,244,255,0.85)', marginTop: 2 }}>{selected.hh.name}</div>
              <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginTop: 2 }}>{selected.hh.type} · {selected.hh.zone} · {selected.hh.city}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 10 }}>
                <div><div style={{ fontSize: 9, color: 'rgba(224,244,255,0.45)' }}>THIS HOUR</div><div style={{ fontFamily: 'Orbitron,monospace', fontSize: 14, color: '#00d4ff' }}>{selected.kwh.toFixed(2)} kWh</div></div>
                <div><div style={{ fontSize: 9, color: 'rgba(224,244,255,0.45)' }}>EFFICIENCY</div><div style={{ fontFamily: 'Orbitron,monospace', fontSize: 14, color: effColor(selected.hh.effScore) }}>{selected.hh.effScore}</div></div>
              </div>
              <button onClick={() => openHousehold(selectedIdx)} style={{ ...ghostButtonStyle('#00d4ff'), width: '100%', justifyContent: 'center', marginTop: 10 }}>Open household detail →</button>
            </Panel>
          ) : (
            <>
              <Stat label={isLive ? 'Consumed Today' : 'Fleet Load This Hour'} value={`${isLive && safeGridPulse ? safeGridPulse.total_kwh_now.toFixed(0) : visibleTotal.toFixed(1)} kWh`} unit={isLive ? 'Live aggregate' : 'Modelled, filtered meters'} live={isLive} />
              <Stat label="Grid Stress" value={`${stressNow}%`} unit={isLive ? 'Real-time' : `Modelled at ${String(filters.hour).padStart(2, '0')}:00`} color="#ffaa00" live={isLive} />
            </>
          )}

          {hot && (
            <button className="gp-card-btn" onClick={() => setSelectedIdx(hot.i)} aria-label={`Hottest meter ${hot.hh.id}, ${hot.kwh.toFixed(2)} kWh. Select it`}>
              <Panel style={{ padding: 12 }}>
                <div style={{ fontSize: 10, letterSpacing: 1, color: 'rgba(224,244,255,0.5)', marginBottom: 6 }}>🔥 HOTTEST {isLive ? 'RIGHT NOW' : 'THIS HOUR'}</div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, color: '#ff4444' }}>{hot.hh.id}</div>
                <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.75)', marginTop: 2 }}>{hot.hh.name}</div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 16, color: '#ff4444', marginTop: 4 }}>{hot.kwh.toFixed(2)} kWh</div>
              </Panel>
            </button>
          )}

          {eff && (
            <button className="gp-card-btn" onClick={() => setSelectedIdx(eff.i)} aria-label={`Most efficient meter ${eff.hh.id}, score ${eff.hh.effScore}. Select it`}>
              <Panel style={{ padding: 12 }}>
                <div style={{ fontSize: 10, letterSpacing: 1, color: 'rgba(224,244,255,0.5)', marginBottom: 6 }}>✅ MOST EFFICIENT</div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, color: '#00ff88' }}>{eff.hh.id}</div>
                <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.75)', marginTop: 2 }}>{eff.hh.name}</div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 16, color: '#00ff88', marginTop: 4 }}>Score: {eff.hh.effScore}</div>
              </Panel>
            </button>
          )}

          <Panel style={{ padding: 12 }}>
            <div style={{ fontSize: 10, letterSpacing: 1, color: 'rgba(224,244,255,0.5)', marginBottom: 8 }}>ZONE BREAKDOWN</div>
            {zoneBreakdown.map(([z, v]) => (
              <button key={z} onClick={() => setFilter('zone', filters.zone === z ? 'all' : z)} aria-pressed={filters.zone === z} style={{ display: 'block', width: '100%', background: 'none', border: 'none', padding: '2px 0', marginBottom: 6, cursor: 'pointer', textAlign: 'left' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                  <span style={{ color: filters.zone === z ? '#00d4ff' : 'rgba(224,244,255,0.65)' }}>{z}</span>
                  <span style={{ color: '#00d4ff', fontFamily: 'Orbitron,monospace', fontSize: 10 }}>{v} kWh</span>
                </div>
                <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2 }}>
                  <div style={{ height: '100%', width: `${v / maxZoneValue * 100}%`, background: '#00d4ff', borderRadius: 2, transition: 'width 0.6s ease' }} />
                </div>
              </button>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  )
}
