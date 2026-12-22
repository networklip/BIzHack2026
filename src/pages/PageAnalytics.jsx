/**
 * Analytics — the five models with their evidence. Models tab: forecast with a "now"
 * divider, anomaly detection on observed hours only, k-means clusters (PCA projection), and
 * the backtested scorecard. Heatmap tab: a 2D day × hour grid of observed kWh by default,
 * with the 3D terrain as an option.
 */
import { lazy, memo, Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Line, Bar, Scatter } from 'react-chartjs-2'
import { Box, Grid3x3, Brain } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewTime, useScenarios } from '../sim/useSim'
import { useAdaptiveQuality } from '../hooks/useAdaptiveQuality'
import { HOUSEHOLDS as HH } from '../data/households'
import { actualsUpTo } from '../sim/selectors'
import { splitT, dayToDate, formatHourLabel, minuteT } from '../sim/clock'
import { forecastToday, hourlyAnomaliesToday, clustering, scorecard, historySeries, HISTORY_DAYS } from '../ai/models'
import { pca2 } from '../ai/cluster'
import { isOpen } from '../store/alertSlice'
import { normalizeVisualSettings } from '../utils/normalize'
import { chartOptions, HOUR_LABELS, TOKENS, SERIES, SERIES_SHAPES, alpha } from '../charts/theme'
import { heatCss } from '../charts/heat'
import { hasWebGL } from '../components/SceneFrame'
import { ErrorBoundary, ThreeDFallback } from '../components/ErrorBoundary'
import { PageHeader, Panel, PanelHeader, Tabs, TabPanel, Badge, Button, Select, Stat, ProgressBar, Skeleton } from '../components/ui'
import { Sparkline } from '../components/viz'
import { num } from '../utils/format'

const HeatmapTerrain = lazy(() => import('../HeatmapTerrain'))

const ForecastPanel = memo(function ForecastPanel({ T, scenarios, isLive }) {
  const f = forecastToday(T, scenarios)
  const { hour, frac } = splitT(T)
  const actual = f.actual.map((v, h) => (h < hour ? v : h === hour ? v / Math.max(frac, 0.05) : null))
  return (
    <Panel className="xl:col-span-2">
      <PanelHeader title="Demand forecast" description={`Fleet kWh per hour. Solid = observed up to ${isLive ? 'now' : 'the replay time'}; dashed = forecast made at midnight with its ±2σ band; violet = re-forecast for the hours still ahead. Model: ${f.model === 'holtWinters' ? 'Holt-Winters' : 'seasonal-naive'}, chosen by backtest (MAPE ${f.mape.toFixed(1)}%).`} />
      <div className="gp-chart" style={{ height: 280 }}>
        <Line
          data={{ labels: HOUR_LABELS, datasets: [
            { label: 'Band upper', data: f.upper, borderColor: 'transparent', backgroundColor: alpha(SERIES[2], 0.14), fill: '+1', pointRadius: 0 },
            { label: 'Band lower', data: f.lower, borderColor: 'transparent', fill: false, pointRadius: 0 },
            { label: 'Observed', data: actual, borderColor: SERIES[0], borderWidth: 2, pointRadius: 0, tension: 0.3 },
            { label: 'Day-ahead forecast', data: f.dayAhead, borderColor: TOKENS.textDim, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, tension: 0.3 },
            { label: 'Re-forecast', data: f.upcoming, borderColor: SERIES[2], borderWidth: 2, pointRadius: 0, tension: 0.3 },
          ] }}
          options={chartOptions({ legend: { filter: (i) => !i.text.startsWith('Band') }, y: { title: 'kWh per hour' }, plugins: { nowLine: { index: hour + frac, label: isLive ? 'Now' : 'Replay' } } })}
          role="img" aria-label={`Fleet demand forecast; observed up to ${formatHourLabel(hour)}`}
        />
      </div>
    </Panel>
  )
})

const AnomalyPanel = memo(function AnomalyPanel({ T, scenarios }) {
  const alerts = useGridStore((s) => s.alerts)
  const { hour } = splitT(T)
  const rows = hourlyAnomaliesToday(null, T, scenarios)
  const flags = rows.filter((r) => r.anomaly)
  const perMeter = useMemo(() => HH.flatMap((hh, i) => hourlyAnomaliesToday(i, T, scenarios).filter((r) => r.anomaly).map((r) => ({ ...r, id: hh.id }))), [Math.floor(T), scenarios]) // eslint-disable-line react-hooks/exhaustive-deps
  const live = alerts.filter((a) => isOpen(a) && a.type !== 'GRID')
  const observed = Array.from({ length: 24 }, (_, h) => rows.find((r) => r.hour === h)?.value ?? null)
  return (
    <Panel>
      <PanelHeader title="Anomaly detection" description={`${hour} completed hours scored against the same hour on recent days of the same kind (robust z-score). Hours after now are never scored.`} />
      <div className="gp-chart" style={{ height: 200 }}>
        <Bar
          data={{ labels: HOUR_LABELS, datasets: [{ label: 'Observed fleet kWh', data: observed, backgroundColor: rows.map((r) => (r.anomaly ? TOKENS.critical : SERIES[0])), borderRadius: 4 }] }}
          options={chartOptions({ y: { title: 'kWh' }, tooltip: { callbacks: { afterLabel: (c) => { const r = rows.find((x) => x.hour === c.dataIndex); return r ? `expected ${r.expected.toFixed(0)} · z ${r.z.toFixed(1)}${r.anomaly ? ' — anomaly' : ''}` : '' } } } })}
          role="img" aria-label={`Observed fleet consumption per hour; ${flags.length} anomalous hours`}
        />
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3">
        <Stat label="Fleet hours flagged" value={flags.length} unit="today, completed hours" tone={flags.length ? 'critical' : 'good'} />
        <Stat label="Meter-hours flagged" value={perMeter.length} unit={perMeter.slice(0, 2).map((r) => `${r.id} ${formatHourLabel(r.hour)}`).join(', ') || 'none today'} tone={perMeter.length ? 'warn' : 'good'} />
        <Stat label="Live flags" value={live.length} unit="streaming detector" tone={live.length ? 'critical' : 'good'} live />
      </div>
    </Panel>
  )
})

const ClusterPanel = memo(function ClusterPanel({ day }) {
  const openHousehold = useGridStore((s) => s.openHousehold)
  const c = clustering(day)
  const { coords, explained } = useMemo(() => pca2(c.points), [c])
  const data = {
    datasets: c.names.map((name, k) => ({
      label: `${name} (${c.sizes[k]})`,
      data: coords.map((p, i) => ({ x: p[0], y: p[1], i })).filter((p) => c.labels[p.i] === k),
      backgroundColor: SERIES[k % SERIES.length],
      pointStyle: SERIES_SHAPES[k % SERIES_SHAPES.length],
      borderColor: k === 4 ? SERIES[k] : TOKENS.surface, // the cross has no fill, so its line is its colour
      borderWidth: 2,
      pointRadius: 7,
      pointHoverRadius: 9,
    })),
  }
  return (
    <Panel id="clusters">
      <PanelHeader title="Behaviour clusters" description={`k-means (k = 5) on each meter’s 14-day load shape and weekend ratio, projected onto two principal components (${Math.round((explained[0] + explained[1]) * 100)}% of variance). Silhouette ${c.silhouette.toFixed(2)}. Select a point to open the meter.`} />
      <div className="gp-chart" style={{ height: 240 }}>
        <Scatter data={data}
          options={chartOptions({ legend: true, x: { type: 'linear', title: 'PC 1' }, y: { title: 'PC 2', beginAtZero: false }, interaction: { mode: 'nearest', intersect: true }, tooltip: { callbacks: { label: (ctx) => `${HH[ctx.raw.i].id} ${HH[ctx.raw.i].name}` } },
            onClick: (_e, els, chart) => { const el = els[0]; if (el) openHousehold(chart.data.datasets[el.datasetIndex].data[el.index].i) },
            onHover: (e, els) => { if (e.native?.target) e.native.target.style.cursor = els.length ? 'pointer' : 'default' } })}
          role="img" aria-label={`Five behaviour clusters: ${c.names.map((n, k) => `${n} (${c.sizes[k]})`).join(', ')}`}
        />
      </div>
      <ul className="grid sm:grid-cols-2 gap-2 mt-3">
        {c.names.map((name, k) => (
          <li key={name} className="gp-panel p-2 flex items-center gap-3">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: SERIES[k % SERIES.length] }} />
            <span className="flex-1 min-w-0">
              <span className="block text-sm text-ink truncate">{name}</span>
              <span className="block gp-caption truncate">{HH.filter((_h, i) => c.labels[i] === k).map((h) => h.id).join(', ')}</span>
            </span>
            <span className="w-20"><Sparkline values={c.centroids[k].slice(0, 24)} tone="cyan" height={24} label={`${name} average day`} /></span>
          </li>
        ))}
      </ul>
    </Panel>
  )
})

const Scorecard = memo(function Scorecard({ day }) {
  const rows = scorecard(day)
  return (
    <Panel>
      <PanelHeader title="Model scorecard" description="Every figure is a backtest on the simulated history, computed in your browser just now." action={<Badge tone="teal" icon={Brain}>Computed</Badge>} />
      <ul className="grid gap-3">
        {rows.map((r) => {
          return (
            <li key={r.key}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0"><div className="text-sm text-ink font-semibold">{r.name}</div><div className="gp-caption">{r.method}</div></div>
                <div className="gp-num text-sm text-ink">{r.metric}</div>
              </div>
              <ProgressBar className="mt-1.5" value={r.score} label={`${r.name} score`} />
              <div className="text-xs text-muted mt-1">{r.detail}</div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
})

const Heatmap = memo(function Heatmap({ T, scenarios }) {
  const quality = useAdaptiveQuality()
  const settings = useGridStore((s) => s.settings)
  const visual = normalizeVisualSettings(settings)
  const [scope, setScope] = useState('fleet')
  const [mode, setMode] = useState('2d')
  const { day, hour } = splitT(T)
  const idx = scope === 'fleet' ? null : HH.findIndex((h) => h.id === scope)
  const grid = useMemo(() => {
    const hist = historySeries(idx, day, 7)
    const rows = Array.from({ length: 7 }, (_, d) => hist.slice(d * 24, d * 24 + 24))
    const today = actualsUpTo(idx, T, scenarios).map((v, h) => (h < hour ? v : null))
    return [...rows, today]
  }, [idx, day, hour, scenarios]) // eslint-disable-line react-hooks/exhaustive-deps
  const labels = Array.from({ length: 8 }, (_, d) => (d === 7 ? 'Today' : dayToDate(day - 7 + d).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', timeZone: 'UTC' })))
  const max = Math.max(0.001, ...grid.flat().filter((v) => v != null))
  const flat = grid.flatMap((r, d) => r.map((v, h) => ({ v, d, h }))).filter((c) => c.v != null)
  const hottest = flat.reduce((a, b) => (b.v > a.v ? b : a))
  const coolest = flat.reduce((a, b) => (b.v < a.v ? b : a))
  const peakShareWeek = flat.filter((c) => c.h >= 17 && c.h < 22).reduce((s, c) => s + c.v, 0) / flat.reduce((s, c) => s + c.v, 0)
  const webgl = hasWebGL()

  return (
    <div className="grid grid-cols-1 gap-4 min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="heat-scope" className="text-sm text-muted">Show</label>
        <Select id="heat-scope" value={scope} onChange={setScope} options={[{ value: 'fleet', label: 'Whole fleet' }, ...HH.map((h) => ({ value: h.id, label: `${h.id} · ${h.name}` }))]} />
        <div role="group" aria-label="Heatmap view" className="flex gap-2 sm:ml-auto">
          <Button variant={mode === '2d' ? 'primary' : 'ghost'} icon={Grid3x3} aria-pressed={mode === '2d'} onClick={() => setMode('2d')}>Grid</Button>
          <Button variant={mode === '3d' ? 'primary' : 'ghost'} icon={Box} aria-pressed={mode === '3d'} disabled={!webgl} title={webgl ? undefined : 'WebGL is not available on this device'} onClick={() => setMode('3d')}>3D terrain</Button>
        </div>
      </div>
      <Panel>
        <PanelHeader title={mode === '3d' && webgl ? 'Last 7 days, by hour' : 'Last 7 days and today, by hour'} description={`Observed kWh per hour from the meter history. ${mode === '3d' && webgl ? 'Complete days only; today is in the grid view.' : 'Today’s hours after now are blank.'}`} />
        {mode === '3d' && webgl ? (
          <ErrorBoundary label="3D terrain" fallback={<ThreeDFallback label="3D terrain" onUseList={() => setMode('2d')} />}>
            <Suspense fallback={<Skeleton height={360} label="Loading the 3D terrain" />}>
              <HeatmapTerrain grid={grid} rowLabels={labels} reducedMotion={visual.reducedMotion || quality.reducedMotion} bloomIntensity={visual.bloomIntensity * (quality.bloomIntensity / 1.1) * 0.5} dpr={quality.dpr} label={`3D terrain of hourly kWh for ${scope === 'fleet' ? 'the fleet' : scope}, last 7 complete days`} />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <div className="relative overflow-x-auto" role="region" aria-label="Hourly heatmap grid (scrolls sideways on small screens)" tabIndex={0} /* eslint-disable-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must be keyboard-focusable */>
            <table className="w-full border-separate table-fixed" style={{ borderSpacing: 2, minWidth: 560 }}>
              <caption className="sr-only">Hourly kWh by day</caption>
              <thead><tr><th scope="col" className="w-14"><span className="sr-only">Day</span></th>{HOUR_LABELS.map((l, h) => <th key={l} scope="col" className="gp-caption font-normal relative">{h % 3 === 0 ? l.slice(0, 2) : <span className="sr-only">{l}</span>}</th>)}</tr></thead>
              <tbody>
                {grid.map((row, d) => (
                  <tr key={labels[d]}>
                    <th scope="row" className="gp-caption font-normal text-left pr-2 whitespace-nowrap">{labels[d]}</th>
                    {row.map((v, h) => (
                      <td key={h} title={v == null ? `${labels[d]} ${HOUR_LABELS[h]}: not yet observed` : `${labels[d]} ${HOUR_LABELS[h]}: ${v.toFixed(1)} kWh`}
                        className="h-7 rounded-sm relative"
                        style={v == null ? { outline: `1px dashed ${TOKENS.border}` } : { background: heatCss(v / max), }}>
                        <span className="sr-only">{v == null ? 'not yet observed' : `${v.toFixed(1)} kWh`}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center gap-2 mt-3 gp-caption">
              <span>0</span>
              <span aria-hidden="true" className="h-2 w-40 rounded" style={{ background: `linear-gradient(90deg, ${heatCss(0)}, ${heatCss(0.35)}, ${heatCss(0.7)}, ${heatCss(1)})` }} />
              <span>{num(max)} kWh</span>
            </div>
          </div>
        )}
      </Panel>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Hottest hour" value={formatHourLabel(hottest.h)} unit={`${labels[hottest.d]} · ${hottest.v.toFixed(1)} kWh`} />
        <Stat label="Coolest hour" value={formatHourLabel(coolest.h)} unit={`${labels[coolest.d]} · ${coolest.v.toFixed(1)} kWh`} tone="cyan" />
        <Stat label="Evening peak share" value={`${Math.round(peakShareWeek * 100)}%`} unit="of kWh in 17–22 h" />
        <Stat label="Observed hours" value={flat.length} unit={`${HISTORY_DAYS > 7 ? 7 : HISTORY_DAYS} days + today`} />
      </div>
    </div>
  )
})

export default function PageAnalytics() {
  const { T, isLive } = useViewTime()
  const scenarios = useScenarios()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'heatmap' ? 'heatmap' : 'models'
  const setTab = (t) => setParams((p) => { const n = new URLSearchParams(p); if (t === 'models') n.delete('tab'); else n.set('tab', t); return n }, { replace: true })
  const { day } = splitT(T)
  const tm = minuteT(T)
  return (
    <div>
      <PageHeader title="Analytics" description="The forecasting, anomaly, clustering, peak and bill models, with the evidence behind every number." />
      <Tabs label="Analytics sections" idPrefix="an" value={tab} onChange={setTab} className="mb-4" tabs={[{ id: 'models', label: 'Models', icon: Brain }, { id: 'heatmap', label: 'Heatmap', icon: Grid3x3 }]} />
      <TabPanel id="models" value={tab} idPrefix="an">
        <div className="grid xl:grid-cols-2 gap-4">
          <ForecastPanel T={tm} scenarios={scenarios} isLive={isLive} />
          <AnomalyPanel T={tm} scenarios={scenarios} />
          <Scorecard day={day} />
          <div className="xl:col-span-2"><ClusterPanel day={day} /></div>
        </div>
      </TabPanel>
      <TabPanel id="heatmap" value={tab} idPrefix="an">
        <Heatmap T={tm} scenarios={scenarios} />
      </TabPanel>
    </div>
  )
}
