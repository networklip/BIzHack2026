/**
 * GridPulse — Page 7: Efficiency Scorecard
 * Gauge per household with a 7-day trend; filter by band, click to drill in.
 */
import { useMemo, useState } from 'react'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { HOUSEHOLDS as HH } from './data/households'
import { sr, effColor } from './utils/gridMath'
import { Panel } from './components/ui/Panel'
import { SectionTitle } from './components/ui/SectionTitle'
import { Chip } from './components/ui/Chip'

const BANDS = [
  { key: 'all', label: 'All', color: '#00d4ff', test: () => true },
  { key: 'green', label: 'Green 71–100', color: '#00ff88', test: (s) => s >= 71 },
  { key: 'amber', label: 'Amber 40–70', color: '#ffaa00', test: (s) => s >= 40 && s < 71 },
  { key: 'critical', label: 'Critical 0–39', color: '#ff4444', test: (s) => s < 40 },
]

const sparkline = (idx) => Array.from({ length: 7 }, (_, d) => HH[idx].effScore + Math.round((sr(idx, d) - 0.5) * 8))

export default function PageEfficiency() {
  const { isMobile, isTablet } = useViewport()
  const openHousehold = useGridStore(s => s.openHousehold)
  const [band, setBand] = useState('all')
  const [sortBy, setSortBy] = useState('score')

  const cards = useMemo(() => HH.map((hh, i) => {
    const spark = sparkline(i)
    return { hh, i, spark, change: spark[6] - spark[0] }
  }), [])

  const counts = Object.fromEntries(BANDS.map(b => [b.key, HH.filter(h => b.test(h.effScore)).length]))
  const networkAvg = (HH.reduce((sum, hh) => sum + hh.effScore, 0) / HH.length).toFixed(1)
  const mostImproved = cards.reduce((best, c) => (c.change > best.change ? c : best), cards[0])
  const activeBand = BANDS.find(b => b.key === band)

  const visible = cards
    .filter(c => activeBand.test(c.hh.effScore))
    .sort((a, b) => (sortBy === 'score' ? b.hh.effScore - a.hh.effScore : sortBy === 'trend' ? b.change - a.change : a.i - b.i))

  return (
    <div style={{ padding: 16 }}>
      <SectionTitle>Efficiency Scorecard — All Households</SectionTitle>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap: 8, marginBottom: 14 }}>
        {BANDS.slice(1).map(b => (
          <button key={b.key} onClick={() => setBand(band === b.key ? 'all' : b.key)} aria-pressed={band === b.key} className="gp-card-btn">
            <Panel style={{ padding: 14, textAlign: 'center', borderColor: band === b.key ? b.color : undefined, boxShadow: band === b.key ? `0 0 12px ${b.color}33` : 'none' }}>
              <div style={{ fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(224,244,255,0.5)', marginBottom: 6 }}>{b.label}</div>
              <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 22, fontWeight: 700, color: b.color }}>{counts[b.key]}</div>
              <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.55)' }}>{band === b.key ? 'Filtering ✓' : 'Households · tap to filter'}</div>
            </Panel>
          </button>
        ))}
        <Panel style={{ padding: 14, textAlign: 'center' }}>
          <div style={{ fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(224,244,255,0.5)', marginBottom: 6 }}>Network Avg</div>
          <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 22, fontWeight: 700, color: effColor(Number(networkAvg)) }}>{networkAvg}</div>
          <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.55)' }}>Efficiency score</div>
        </Panel>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', letterSpacing: 1 }}>SORT</span>
        {[['score', 'Score'], ['trend', '7-day trend'], ['id', 'Meter ID']].map(([k, l]) => <Chip key={k} active={sortBy === k} onClick={() => setSortBy(k)}>{l}</Chip>)}
        {band !== 'all' && <Chip active color={activeBand.color} onClick={() => setBand('all')}>{activeBand.label} ✕</Chip>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2,minmax(0,1fr))' : isTablet ? 'repeat(3,minmax(0,1fr))' : 'repeat(5,minmax(0,1fr))', gap: 10 }}>
        {visible.map(({ hh, i, spark, change }) => {
          const color = effColor(hh.effScore)
          // 270° arc: path length = r × θ
          const arcLen = 44 * (Math.PI * 1.5)
          const offset = arcLen * (1 - hh.effScore / 100)
          const sparkMax = Math.max(...spark)
          const sparkMin = Math.min(...spark)
          const isMostImproved = mostImproved.i === i
          return (
            <button
              key={hh.id}
              className="gp-card-btn gp-eff-card"
              onClick={() => openHousehold(i)}
              aria-label={`Open ${hh.id} ${hh.name}: efficiency ${hh.effScore}, ${change >= 0 ? 'up' : 'down'} ${Math.abs(change)} over 7 days`}
              style={{ '--c': color }}
            >
              <Panel style={{ padding: '14px 8px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, position: 'relative', height: '100%' }}>
                {isMostImproved && (
                  <div style={{ position: 'absolute', top: -8, left: '50%', transform: 'translateX(-50%)', fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 4, background: 'rgba(5,10,20,0.95)', color: '#00ff88', border: '1px solid rgba(0,255,136,0.5)', whiteSpace: 'nowrap', letterSpacing: 0.5 }}>🏆 TOP IMPROVED</div>
                )}
                <svg viewBox="0 0 100 84" style={{ width: 90, overflow: 'visible' }} aria-hidden="true">
                  <path d="M 18.9 77.1 A 44 44 0 1 1 81.1 77.1" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={9} strokeLinecap="round" />
                  <path d="M 18.9 77.1 A 44 44 0 1 1 81.1 77.1" fill="none" stroke={color} strokeWidth={9} strokeLinecap="round"
                    strokeDasharray={arcLen} strokeDashoffset={offset}
                    style={{ filter: `drop-shadow(0 0 5px ${color}88)`, transition: 'stroke-dashoffset 0.8s ease' }} />
                  <text x="50" y="52" textAnchor="middle" fontFamily="Orbitron,monospace" fontSize="18" fontWeight="700" fill={color}>{hh.effScore}</text>
                </svg>

                <svg viewBox="0 0 60 20" style={{ width: 60, height: 20 }} aria-hidden="true">
                  <polyline
                    fill="none" stroke={color} strokeWidth={1.4} opacity={0.8}
                    points={spark.map((v, si) => `${(si / 6) * 58 + 1},${18 - ((v - sparkMin) / (sparkMax - sparkMin + 1)) * 16}`).join(' ')}
                  />
                </svg>
                <div style={{ fontSize: 10, fontFamily: 'Orbitron,monospace', color: change > 0 ? '#00ff88' : change < 0 ? '#ff6666' : 'rgba(224,244,255,0.5)' }}>
                  {change > 0 ? '▲' : change < 0 ? '▼' : '■'} {Math.abs(change)} · 7d
                </div>
                <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.6)', textAlign: 'center' }}>{hh.id}</div>
                <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.45)', textAlign: 'center' }}>{hh.name}</div>
              </Panel>
            </button>
          )
        })}
      </div>

      <div style={{ marginTop: 10, padding: '8px 14px', background: 'rgba(0,212,255,0.05)', border: '1px solid rgba(0,212,255,0.1)', borderRadius: 6, fontSize: 11, color: 'rgba(224,244,255,0.65)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <div aria-hidden="true" style={{ width: 20, height: 2, background: '#00d4ff', borderRadius: 1 }} />
        Fleet benchmark: {networkAvg} average · Showing {visible.length} of {HH.length} · Click any gauge to open household detail
      </div>
    </div>
  )
}
