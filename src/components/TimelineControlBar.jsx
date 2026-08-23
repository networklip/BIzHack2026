import { useGridStore } from '../store'
import { useViewport } from '../hooks/useViewport'

export function TimelineControlBar() {
  const filters = useGridStore(s => s.filters)
  const timelineMode = useGridStore(s => s.timelineMode)
  const timelinePlaying = useGridStore(s => s.timelinePlaying)
  const setTimelineMode = useGridStore(s => s.setTimelineMode)
  const toggleTimelinePlaying = useGridStore(s => s.toggleTimelinePlaying)
  const setTimelineHour = useGridStore(s => s.setTimelineHour)
  const { isTablet } = useViewport()

  return (
    <div
      style={{
        position: 'relative',
        zIndex: 3,
        margin: '10px 12px 0',
        padding: isTablet ? '10px 12px' : '12px 16px',
        borderRadius: 12,
        border: '1px solid rgba(0,212,255,0.16)',
        background: 'rgba(0,0,0,0.28)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 9, letterSpacing: 1.5, color: '#00ffcc', marginBottom: 4 }}>
          GLOBAL TIMELINE
        </div>
        <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.68)' }}>
          Scrub the operator story across the dashboard and use replay mode for walkthroughs.
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', flex: 1, justifyContent: 'flex-end', minWidth: isTablet ? '100%' : 420 }}>
        <button
          onClick={() => setTimelineMode('live')}
          style={{
            padding: '7px 12px',
            borderRadius: 999,
            border: `1px solid ${timelineMode === 'live' ? '#00ff99' : 'rgba(0,212,255,0.16)'}`,
            background: timelineMode === 'live' ? 'rgba(0,255,153,0.14)' : 'rgba(0,0,0,0.18)',
            color: timelineMode === 'live' ? '#00ff99' : 'rgba(224,244,255,0.7)',
            cursor: 'pointer',
            fontSize: 10,
            fontWeight: 700,
          }}
        >
          LIVE
        </button>
        <button
          onClick={() => setTimelineMode('replay')}
          style={{
            padding: '7px 12px',
            borderRadius: 999,
            border: `1px solid ${timelineMode === 'replay' ? '#00d4ff' : 'rgba(0,212,255,0.16)'}`,
            background: timelineMode === 'replay' ? 'rgba(0,212,255,0.14)' : 'rgba(0,0,0,0.18)',
            color: timelineMode === 'replay' ? '#00d4ff' : 'rgba(224,244,255,0.7)',
            cursor: 'pointer',
            fontSize: 10,
            fontWeight: 700,
          }}
        >
          REPLAY
        </button>
        <button
          onClick={() => toggleTimelinePlaying()}
          style={{
            padding: '7px 12px',
            borderRadius: 999,
            border: '1px solid rgba(255,170,0,0.32)',
            background: timelinePlaying ? 'rgba(255,170,0,0.18)' : 'rgba(0,0,0,0.18)',
            color: '#ffaa00',
            cursor: 'pointer',
            fontSize: 10,
            fontWeight: 700,
          }}
        >
          {timelinePlaying ? 'PAUSE' : 'PLAY'}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: isTablet ? '100%' : 260 }}>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 12, color: '#00d4ff', minWidth: 64 }}>
            {String(filters.hour).padStart(2, '0')}:00
          </div>
          <input
            type="range"
            min={0}
            max={23}
            value={filters.hour}
            onChange={(event) => {
              setTimelineMode('replay')
              setTimelineHour(event.target.value)
            }}
            style={{ width: '100%', accentColor: '#00d4ff' }}
          />
        </div>
      </div>
    </div>
  )
}
