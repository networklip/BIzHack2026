/**
 * GridPulse — Page 3: Analytics
 * Forecast with confidence band, residual-based anomaly detection, behaviour clustering, model scorecard.
 */
import { lazy, Suspense, useMemo } from 'react'
import { Line, Bar, Bubble } from 'react-chartjs-2'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { HOUSEHOLDS as HH } from './data/households'
import { CLUSTER_NAMES } from './constants'
import { CHART_DEFAULTS } from './utils/chartConfig'
import { FLEET_HOURLY, FLEET_FORECAST, FLEET_PEAK_HOUR, getIstHour } from './utils/gridMath'
import { Panel } from './components/ui/Panel'
import { Stat } from './components/ui/Stat'
import { SectionTitle } from './components/ui/SectionTitle'
import { Skeleton } from './components/ErrorBoundary'

const AIInsightFeed = lazy(() => import('./AIInsightFeed'))

const HOURS = Array.from({ length: 24 }, (_, i) => `${i}h`)
const SEGMENTS = Object.values(CLUSTER_NAMES)
const SEG_COLORS = ['#00d4ff', '#00ffcc', '#ffaa00', '#00ff88', '#ff4444']
const LEGEND = { labels: { color: '#8899aa', font: { size: 10 }, boxWidth: 8, padding: 6 } }

// Illustrative scorecard on the synthetic validation set — not real-world results (PRODUCT.md).
const MODELS = [
  ['🔮', 'Demand Forecasting', 'Predicts the next 24h of usage', `MAPE ${FLEET_FORECAST.mape}%`, Math.max(0, 100 - FLEET_FORECAST.mape)],
  ['🚨', 'Anomaly Detection', 'Residual > 2σ against forecast', 'F1 0.94', 94],
  ['👥', 'Usage Profiling', 'k-means over 24h load shape', 'Silhouette 0.71', 89],
  ['⚡', 'Peak Load Prediction', 'Warns before feeder overload', 'Recall 0.97', 97],
  ['💸', 'Bill Estimation', 'Tariff + ToD aware monthly bill', 'MAE ₹38', 95],
]

export default function PageAnalytics() {
  const { isMobile, isTablet } = useViewport()
  const alerts = useGridStore(s => s.alerts)
  const openHousehold = useGridStore(s => s.openHousehold)
  const nowHour = getIstHour()

  const openAnomalies = alerts.filter(a => a.type === 'ANOMALY' && a.status !== 'resolved').length
  const avgDaily = FLEET_HOURLY.reduce((a, b) => a + b, 0) / HH.length

  const bubbleData = useMemo(() => ({
    datasets: SEGMENTS.map((seg, si) => {
      const members = HH.map((h, idx) => ({ h, idx })).filter(({ h }) => h.segment === seg)
      return {
        label: `${seg} (${members.length})`,
        data: members.map(({ h, idx }) => ({ x: h.avgKwh, y: h.effScore, r: 5 + Math.sqrt(h.avgKwh) * 3, idx, name: `${h.id} ${h.name}` })),
        backgroundColor: SEG_COLORS[si] + '44',
        borderColor: SEG_COLORS[si],
        borderWidth: 1.5,
      }
    }),
  }), [])

  const bubbleOptions = useMemo(() => ({
    ...CHART_DEFAULTS,
    onClick: (_evt, elements, chart) => {
      const el = elements[0]
      if (!el) return
      const point = chart.data.datasets[el.datasetIndex].data[el.index]
      if (point) openHousehold(point.idx)
    },
    onHover: (evt, elements) => { if (evt.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default' },
    plugins: {
      legend: LEGEND,
      tooltip: { callbacks: { label: (ctx) => `${ctx.raw.name}: ${ctx.raw.x} kWh/h · score ${ctx.raw.y}` } },
    },
    scales: {
      x: { ...CHART_DEFAULTS.scales.x, title: { display: true, text: 'Avg kWh/hour', color: '#667788', font: { size: 10 } } },
      y: { ...CHART_DEFAULTS.scales.y, title: { display: true, text: 'Efficiency score', color: '#667788', font: { size: 10 } } },
    },
  }), [openHousehold])

  return (
    <div style={{ padding: 16 }}>
      <SectionTitle>Analytics — AI-Powered Energy Intelligence</SectionTitle>

      <div style={{ background: 'linear-gradient(135deg,rgba(0,212,255,0.08),rgba(0,255,204,0.05))', border: '1px solid rgba(0,212,255,0.25)', borderRadius: 8, padding: '14px 18px', marginBottom: 12, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 10, fontWeight: 700, color: '#00ffcc', marginBottom: 8, letterSpacing: 1 }}>🤖 HOW AI WORKS HERE</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              ['🔮', 'Predicts tomorrow\'s demand 24 hours ahead — so the grid never gets surprised'],
              ['🚨', 'Spots readings that break from the forecast — like a security camera for your meter'],
              ['👥', 'Groups households by behaviour — night owls, morning users, steady factories'],
              ['⚡', 'Flags hours likely to overload the grid before they happen'],
              ['💸', 'Estimates your monthly bill and finds the cheapest tariff plan'],
            ].map(([icon, text]) => (
              <div key={icon} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <span aria-hidden="true" style={{ fontSize: 13, flexShrink: 0 }}>{icon}</span>
                <span style={{ fontSize: 11, color: 'rgba(224,244,255,0.75)', lineHeight: 1.45 }}>{text}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr', gap: 8, alignSelf: 'center', width: isTablet ? '100%' : 'auto' }}>
          {[
            [`${FLEET_FORECAST.mape}%`, 'Forecast error (MAPE)', '#ffaa00'],
            [String(FLEET_FORECAST.anomalyCount), 'Anomalous hours today', '#ff4444'],
            [`${String(FLEET_PEAK_HOUR).padStart(2, '0')}:00`, 'Predicted fleet peak', '#00d4ff'],
            [`${SEGMENTS.length}`, 'Behaviour clusters', '#8855ff'],
          ].map(([v, l, c]) => (
            <div key={l} style={{ textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: '8px 12px' }}>
              <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 18, fontWeight: 700, color: c }}>{v}</div>
              <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginTop: 2, lineHeight: 1.3 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : isTablet ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap: 8, marginBottom: 12 }}>
        <Stat label="Avg Daily Usage" value={avgDaily.toFixed(1)} unit="kWh per meter (modelled)" />
        <Stat label="Open Anomalies" value={String(openAnomalies)} unit="Live flags awaiting triage" color="#ff4444" live />
        <Stat label="Peak Demand Hour" value={`${String(FLEET_PEAK_HOUR).padStart(2, '0')}:00`} unit={`${FLEET_HOURLY[FLEET_PEAK_HOUR].toFixed(0)} kWh fleet load`} color="#ffaa00" />
        <Stat label="Forecast Band" value={`±${(2 * FLEET_FORECAST.sigma).toFixed(1)}`} unit="kWh (2σ confidence)" color="#00ff88" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isTablet ? '1fr' : '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3">24-Hour Demand Forecast</SectionTitle>
          <p style={{ fontSize: 11, color: 'rgba(224,244,255,0.5)', margin: '0 0 8px' }}>Solid = modelled load, dashed = AI forecast, shaded = 2σ confidence band. Now: {String(nowHour).padStart(2, '0')}:00 IST.</p>
          <div style={{ height: 170 }}>
            <Line data={{
              labels: HOURS, datasets: [
                { label: 'Actual (observed)', data: FLEET_FORECAST.observed, borderColor: '#00d4ff', borderWidth: 2, fill: false, pointRadius: HOURS.map((_, i) => (i === nowHour ? 4 : 0)), pointBackgroundColor: '#fff', tension: 0.4 },
                { label: 'AI Forecast', data: FLEET_FORECAST.forecast, borderColor: '#00ffcc', borderWidth: 1.5, fill: false, pointRadius: 0, tension: 0.4, borderDash: [4, 3] },
                { label: 'Upper', data: FLEET_FORECAST.upper, borderColor: 'transparent', fill: '+1', backgroundColor: 'rgba(0,255,204,0.08)', pointRadius: 0 },
                { label: 'Lower', data: FLEET_FORECAST.lower, borderColor: 'transparent', fill: false, pointRadius: 0 },
              ],
            }} options={{ ...CHART_DEFAULTS, plugins: { legend: { ...LEGEND, labels: { ...LEGEND.labels, filter: (item) => item.text !== 'Upper' && item.text !== 'Lower' } } } }} />
          </div>
        </Panel>

        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3">Anomaly Detection</SectionTitle>
          <p style={{ fontSize: 11, color: 'rgba(224,244,255,0.5)', margin: '0 0 8px' }}>
            Red = observed reading more than 2σ from forecast ({FLEET_FORECAST.anomalyCount} hour{FLEET_FORECAST.anomalyCount === 1 ? '' : 's'} today). Could be an equipment fault, theft, or a surge.
          </p>
          <div style={{ height: 170 }}>
            <Bar data={{
              labels: HOURS, datasets: [{
                label: 'Observed',
                data: FLEET_FORECAST.observed,
                backgroundColor: FLEET_FORECAST.anomalies.map(a => (a ? '#ff444499' : 'rgba(0,212,255,0.3)')),
                borderColor: FLEET_FORECAST.anomalies.map(a => (a ? '#ff4444' : '#00d4ff')),
                borderWidth: 1,
              }],
            }} options={{
              ...CHART_DEFAULTS,
              plugins: {
                legend: { display: false },
                tooltip: { callbacks: { afterLabel: (ctx) => `Residual ${FLEET_FORECAST.residuals[ctx.dataIndex] >= 0 ? '+' : ''}${FLEET_FORECAST.residuals[ctx.dataIndex].toFixed(1)} kWh${FLEET_FORECAST.anomalies[ctx.dataIndex] ? ' — ANOMALY' : ''}` } },
              },
            }} />
          </div>
        </Panel>

        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3">Household Behaviour Groups</SectionTitle>
          <p style={{ fontSize: 11, color: 'rgba(224,244,255,0.5)', margin: '0 0 8px' }}>Each bubble is one household (size = usage). Click a bubble to open it.</p>
          <div style={{ height: 190 }}>
            <Bubble data={bubbleData} options={bubbleOptions} />
          </div>
        </Panel>

        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3" action={<span style={{ fontSize: 9, color: 'rgba(224,244,255,0.4)', letterSpacing: 1 }}>SYNTHETIC VALIDATION SET</span>}>AI Model Scorecard</SectionTitle>
          {MODELS.map(([icon, name, desc, metric, score]) => {
            const c = score >= 90 ? '#00ff88' : score >= 80 ? '#ffaa00' : '#ff4444'
            return (
              <div key={name} style={{ marginBottom: 6, background: 'rgba(0,212,255,0.04)', border: '1px solid rgba(0,212,255,0.1)', borderRadius: 6, padding: '7px 10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#e0f4ff', marginBottom: 1 }}>{icon} {name}</div>
                    <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)' }}>{desc}</div>
                  </div>
                  <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, color: c, whiteSpace: 'nowrap' }}>{metric}</div>
                </div>
                <div style={{ height: 3, background: 'rgba(255,255,255,0.06)', borderRadius: 2, marginTop: 5 }}>
                  <div style={{ height: '100%', width: `${score}%`, background: c, borderRadius: 2 }} />
                </div>
              </div>
            )
          })}
        </Panel>
      </div>

      <Panel style={{ padding: 14, minHeight: 200 }}>
        <Suspense fallback={<Skeleton h={140} />}>
          <AIInsightFeed />
        </Suspense>
      </Panel>
    </div>
  )
}
