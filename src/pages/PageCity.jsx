/**
 * City — one building per smart meter, height = draw at the shared clock's time. A list
 * view gives keyboard and no-WebGL users the same data; selecting a meter opens a side panel
 * with its live sparkline.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Box, List, X, ArrowRight, Flame, Leaf } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewTime, useScenarios } from '../sim/useSim'
import { useAdaptiveQuality } from '../hooks/useAdaptiveQuality'
import { useViewport } from '../hooks/useViewport'
import { HOUSEHOLDS as HH } from '../data/households'
import { rateAt } from '../sim/fleet'
import { dailyKwh, stressAt, consumedToday } from '../sim/selectors'
import { efficiencyBand, typeTone } from '../sim/status'
import { normalizeVisualSettings } from '../utils/normalize'
import { ErrorBoundary, ThreeDFallback } from '../components/ErrorBoundary'
import { hasWebGL } from '../components/SceneFrame'
import { PageHeader, Panel, PanelHeader, Stat, ChipGroup, Select, Badge, Button, IconButton, DataTable, EmptyState, Skeleton, ProgressBar, cx } from '../components/ui'
import { Sparkline } from '../components/viz'
import { num } from '../utils/format'

const CityCanvas3D = lazy(() => import('../CityCanvas3D'))
const ZONES = ['all', 'North', 'South', 'East', 'West']
const TYPES = ['all', 'Residential', 'Commercial', 'Industrial']
const CITIES = [...new Set(HH.map((h) => h.city))].sort()
const EMPTY = []

function useFilteredMeters(T, isLive, scenarios) {
  const filters = useGridStore((s) => s.filters)
  const readings = useGridStore((s) => s.liveReadings)
  return useMemo(() => HH.map((hh, idx) => {
    const latest = readings[idx + 1]?.at(-1)
    const kw = isLive && latest ? latest.kw : rateAt(idx, T, scenarios)
    return { ...hh, idx, kw, flagged: Boolean(isLive && latest?.flagged), expected: latest?.expected }
  }).filter((m) => (filters.zone === 'all' || m.zone === filters.zone) && (filters.type === 'all' || m.type === filters.type) && (!filters.city || filters.city === 'all' || m.city === filters.city)),
  [filters.zone, filters.type, filters.city, readings, isLive, T, scenarios])
}

function MeterPanel({ m, onClose }) {
  const readings = useGridStore((s) => s.liveReadings[m.idx + 1]) || EMPTY
  const openHousehold = useGridStore((s) => s.openHousehold)
  const eff = efficiencyBand(m.effScore)
  const ref = useRef(null)
  // On narrow screens the panel sits below the scene or the list: bring it into view.
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }) }, [m.id])
  return (
    <div ref={ref} className="gp-target">
    <Panel tone={typeTone(m.type)}>
      <span className="sr-only" role="status">{m.id} {m.name} selected</span>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="gp-h2">{m.name}</h2>
          <div className="gp-caption">{m.id} · {m.type} · {m.zone} zone · {m.city}</div>
        </div>
        <IconButton icon={X} label="Clear selection" onClick={onClose} />
      </div>
      {m.flagged && <Badge tone="critical" dot live className="mt-2">Anomaly flagged</Badge>}
      <div className="grid grid-cols-2 gap-3 mt-3">
        <div><div className="gp-label">Draw now</div><div className="gp-num text-md text-ink">{m.kw.toFixed(1)} kW</div></div>
        <div><div className="gp-label">Typical day</div><div className="gp-num text-md text-ink">{num(dailyKwh(m.idx))} kWh</div></div>
        <div><div className="gp-label">Efficiency</div><div className={cx('gp-num text-md', `tone-${eff.tone}`, 'text-tone')}>{m.effScore}</div></div>
        <div><div className="gp-label">Expected now</div><div className="gp-num text-md text-ink">{m.expected ? `${m.expected.toFixed(1)} kW` : '—'}</div></div>
      </div>
      <div className="mt-3">
        <div className="gp-caption mb-1">Last {readings.length} readings (2 s apart)</div>
        {readings.length > 1 ? <Sparkline values={readings.map((r) => r.kw)} tone={m.flagged ? 'critical' : 'cyan'} height={44} label={`Live draw for ${m.id}`} /> : <div className="gp-caption">Collecting readings…</div>}
      </div>
      <Button className="mt-3" block iconRight={ArrowRight} onClick={() => openHousehold(m.id)}>Open household</Button>
    </Panel>
    </div>
  )
}

export default function PageCity() {
  const { T, isLive, label } = useViewTime()
  const scenarios = useScenarios()
  const quality = useAdaptiveQuality()
  const settings = useGridStore((s) => s.settings)
  const filters = useGridStore((s) => s.filters)
  const setFilter = useGridStore((s) => s.setFilter)
  const resetFilters = useGridStore((s) => s.resetFilters)
  const { width } = useViewport()
  const sceneH = width < 720 ? 320 : 'max(460px, calc(100vh - 270px))' // fill the screen beside the side column
  const visual = normalizeVisualSettings(settings)
  const [view, setView] = useState(() => (hasWebGL() ? '3d' : 'list'))
  const [selectedId, setSelectedId] = useState(null)
  const meters = useFilteredMeters(T, isLive, scenarios)
  const selected = meters.find((m) => m.id === selectedId)
  const hot = meters.reduce((b, m) => (!b || m.kw > b.kw ? m : b), null)
  const best = meters.reduce((b, m) => (!b || m.effScore > b.effScore ? m : b), null)
  const zones = ZONES.slice(1).map((z) => [z, meters.filter((m) => m.zone === z).reduce((s, m) => s + m.kw, 0)])
  const zoneMax = Math.max(1, ...zones.map(([, v]) => v))
  const totalKw = meters.reduce((s, m) => s + m.kw, 0)
  const stress = stressAt(T, scenarios)

  return (
    <div>
      <PageHeader
        title="City"
        description={`${meters.length} of ${HH.length} meters · building height is each meter’s draw ${isLive ? 'right now' : `at ${label}`}.`}
        actions={
          <div role="group" aria-label="View" className="flex gap-2">
            <Button variant={view === '3d' ? 'primary' : 'ghost'} icon={Box} aria-pressed={view === '3d'} onClick={() => setView('3d')}>3D</Button>
            <Button variant={view === 'list' ? 'primary' : 'ghost'} icon={List} aria-pressed={view === 'list'} onClick={() => setView('list')}>List</Button>
          </div>
        }
      />
      <div className="flex flex-wrap gap-3 items-center mb-4">
        <ChipGroup label="Zone" value={filters.zone} onChange={(v) => setFilter('zone', v)} options={ZONES.map((z) => ({ value: z, label: z === 'all' ? 'All zones' : z }))} />
        <ChipGroup label="Meter type" value={filters.type} onChange={(v) => setFilter('type', v)} options={TYPES.map((t) => ({ value: t, label: t === 'all' ? 'All types' : t, tone: t === 'all' ? 'cyan' : typeTone(t) }))} />
        <label htmlFor="city-filter" className="sr-only">City</label>
        <Select id="city-filter" value={filters.city || 'all'} onChange={(v) => setFilter('city', v)} options={[{ value: 'all', label: 'All cities' }, ...CITIES]} />
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-4">
        <Panel padded={false} className="overflow-hidden self-start">
          {meters.length === 0 ? (
            <EmptyState title="No meters match" message="This zone, type and city combination has no meters." action={<Button onClick={resetFilters}>Clear filters</Button>} />
          ) : view === '3d' ? (
            <>
              <ErrorBoundary label="3D city" fallback={<ThreeDFallback label="3D city" onUseList={() => setView('list')} />}>
                <Suspense fallback={<Skeleton height={sceneH} label="Loading the 3D city" />}>
                  <CityCanvas3D
                    buildings={meters.map((m) => ({ id: m.id, idx: m.idx, name: m.name, type: m.type, kw: m.kw, flagged: m.flagged }))}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    autoRotate={!visual.reducedMotion && !quality.reducedMotion && settings?.autoRotateCity !== false}
                    bloomIntensity={visual.bloomIntensity * (quality.bloomIntensity / 1.1)}
                    dpr={quality.dpr}
                    height={sceneH}
                    label={`3D city: ${meters.length} meters; building height is draw. Use the list view for the same data as a table.`}
                  />
                </Suspense>
              </ErrorBoundary>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 border-t border-line gp-caption">
                {['Residential', 'Commercial', 'Industrial'].map((t) => (
                  <span key={t} className={cx('inline-flex items-center gap-1.5', `tone-${typeTone(t)}`)}><span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm bg-tone-soft border border-tone" />{t}</span>
                ))}
                <span className="inline-flex items-center gap-1.5 tone-critical"><span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm bg-tone-soft border border-tone" />Anomaly</span>
                <span className="sm:ml-auto">Height = kW (tallest ≈ {Math.max(...meters.map((m) => m.kw)).toFixed(0)} kW) · {width < 720 ? 'drag sideways to turn, pinch to zoom, tap a building' : 'drag to turn · click, then scroll to zoom · select a building'}</span>
              </div>
            </>
          ) : (
            <div className="p-3">
              <DataTable
                caption="Meters in the current filter"
                rows={meters}
                initialSort={{ key: 'kw', dir: -1 }}
                selectedKey={selectedId}
                onRowClick={(m) => setSelectedId(m.id === selectedId ? null : m.id)}
                rowLabel={(m) => `Select ${m.id} ${m.name}`}
                columns={[
                  { key: 'id', label: 'Meter', primary: true, render: (m) => <span className="flex items-center gap-2"><span className={cx('gp-num', `tone-${typeTone(m.type)}`, 'text-tone')}>{m.id}</span><span className="text-ink">{m.name}</span>{m.flagged && <Badge tone="critical">Anomaly</Badge>}</span> },
                  { key: 'type', label: 'Type' },
                  { key: 'zone', label: 'Zone' },
                  { key: 'city', label: 'City' },
                  { key: 'kw', label: 'Draw', align: 'right', render: (m) => <span className="gp-num">{m.kw.toFixed(1)} kW</span> },
                  { key: 'effScore', label: 'Efficiency', align: 'right', render: (m) => <span className={cx('gp-num text-tone', `tone-${efficiencyBand(m.effScore).tone}`)}>{m.effScore}</span> },
                ]}
              />
            </div>
          )}
        </Panel>

        <div className="grid gap-4 content-start">
          {selected ? <MeterPanel m={selected} onClose={() => setSelectedId(null)} /> : (
            <div className="grid grid-cols-2 xl:grid-cols-1 gap-3">
              <Stat label={isLive ? 'Consumed today' : 'Consumed by then'} value={`${num(consumedToday(null, T, scenarios))} kWh`} unit="whole fleet" live={isLive} />
              <Stat label="Draw (filtered)" value={`${totalKw.toFixed(0)} kW`} unit={`grid stress ${Math.round(Math.min(100, stress))}%`} live={isLive} />
            </div>
          )}
          {hot && (
            <button type="button" className="gp-card-btn" onClick={() => setSelectedId(hot.id)} aria-label={`Highest draw: ${hot.id}, ${hot.kw.toFixed(1)} kW. Select it`}>
              <Panel className="tone-critical"><div className="gp-label flex items-center gap-2"><Flame size={14} aria-hidden="true" className="text-tone" />Highest draw</div><div className="text-ink mt-1">{hot.id} · {hot.name}</div><div className="gp-num text-tone text-md">{hot.kw.toFixed(1)} kW</div></Panel>
            </button>
          )}
          {best && (
            <button type="button" className="gp-card-btn" onClick={() => setSelectedId(best.id)} aria-label={`Most efficient: ${best.id}, score ${best.effScore}. Select it`}>
              <Panel className="tone-good"><div className="gp-label flex items-center gap-2"><Leaf size={14} aria-hidden="true" className="text-tone" />Most efficient</div><div className="text-ink mt-1">{best.id} · {best.name}</div><div className="gp-num text-tone text-md">Score {best.effScore}</div></Panel>
            </button>
          )}
          <Panel>
            <PanelHeader title="Draw by zone" description="Select a zone to filter" />
            <ul className="grid gap-2">
              {zones.map(([z, v]) => (
                <li key={z}>
                  <button type="button" aria-pressed={filters.zone === z} onClick={() => setFilter('zone', filters.zone === z ? 'all' : z)} className="w-full text-left min-h-[44px]">
                    <div className="flex justify-between text-sm mb-1"><span className={filters.zone === z ? 'text-cyan' : 'text-muted'}>{z}</span><span className="gp-num text-ink">{v.toFixed(0)} kW</span></div>
                    <ProgressBar value={v} max={zoneMax} label={`${z} zone draw`} />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}
