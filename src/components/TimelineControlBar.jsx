import { useGridStore } from '../store'
import { useViewport } from '../hooks/useViewport'
import { INDIA_PEAK_HOURS } from '../constants'
import { FLEET_STRESS, stressColor } from '../utils/gridMath'

export function TimelineControlBar() {
  const hour = useGridStore(s => s.filters.hour)
  const timelineMode = useGridStore(s => s.timelineMode)
  const timelinePlaying = useGridStore(s => s.timelinePlaying)
  const setTimelineMode = useGridStore(s => s.setTimelineMode)
  const toggleTimelinePlaying = useGridStore(s => s.toggleTimelinePlaying)
  const setTimelineHour = useGridStore(s => s.setTimelineHour)
  const { isTablet } = useViewport()

  const scrub = (h) => {
    setTimelineMode('replay')
    setTimelineHour(h)
  }

  const modeBtn = (active, color) => ({
    padding: '6px 12px', minHeight: 30, borderRadius: 4, cursor: 'pointer', fontSize: 10, fontWeight: 700,
    border: `1px solid ${active ? color : 'rgba(0,212,255,0.16)'}`,
    background: active ? `${color}24` : 'rgba(0,0,0,0.18)',
    color: active ? color : 'rgba(224,244,255,0.7)',
  })
  const peakStart = (INDIA_PEAK_HOURS.start / 23) * 100
  const peakWidth = ((INDIA_PEAK_HOURS.end - INDIA_PEAK_HOURS.start) / 23) * 100

  return (
    <section aria-label="Global timeline" style={{ position: 'relative', zIndex: 3, margin: '8px 12px 0', padding: isTablet ? '8px 12px' : '10px 16px', borderRadius: 8, border: '1px solid rgba(0,212,255,0.16)', background: 'rgba(0,0,0,0.28)', backdropFilter: 'blur(10px)', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
      <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, letterSpacing: 1.5, color: '#00ffcc', flexShrink: 0 }}>TIMELINE</div>

      <div role="group" aria-label="Timeline mode" style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
        <button onClick={() => setTimelineMode('live')} aria-pressed={timelineMode === 'live'} title="Follow the current IST hour [L]" style={modeBtn(timelineMode === 'live', '#00ff99')}>● LIVE</button>
        <button onClick={() => setTimelineMode('replay')} aria-pressed={timelineMode === 'replay'} style={modeBtn(timelineMode === 'replay', '#00d4ff')}>REPLAY</button>
        <button onClick={() => toggleTimelinePlaying()} aria-pressed={timelinePlaying} title="Play / pause replay [Space]" style={modeBtn(timelinePlaying, '#ffaa00')}>{timelinePlaying ? '❚❚ PAUSE' : '▶ PLAY'}</button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 280px', minWidth: 0 }}>
        <button onClick={() => scrub(hour - 1)} aria-label="Previous hour" style={{ ...modeBtn(false, '#00d4ff'), padding: '4px 8px' }}>◀</button>
        <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 12, color: stressColor(FLEET_STRESS[hour]), minWidth: 52, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
          {String(hour).padStart(2, '0')}:00
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 80 }}>
          <div aria-hidden="true" title="IST peak window" style={{ position: 'absolute', left: `${peakStart}%`, width: `${peakWidth}%`, top: '50%', height: 14, transform: 'translateY(-50%)', background: 'rgba(255,170,0,0.14)', borderRadius: 3, pointerEvents: 'none' }} />
          <input type="range" min={0} max={23} value={hour} aria-label="Timeline hour" aria-valuetext={`${hour}:00 IST`} onChange={(e) => scrub(parseInt(e.target.value, 10))} style={{ width: '100%', accentColor: '#00d4ff', position: 'relative' }} />
        </div>
        <button onClick={() => scrub(hour + 1)} aria-label="Next hour" style={{ ...modeBtn(false, '#00d4ff'), padding: '4px 8px' }}>▶</button>
      </div>
    </section>
  )
}
