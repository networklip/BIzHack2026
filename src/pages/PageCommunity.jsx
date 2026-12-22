/**
 * Community — the leaderboard and this week's challenges as tabs of one page. Rankings,
 * weekly change, kWh saved, badges and challenge progress are all computed from the
 * simulated history; your household is highlighted and joining a challenge is saved.
 */
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Trophy, Target, Medal, Moon, TrendingDown, Activity, Sun, Clock, Check, Plus, Users } from 'lucide-react'
import { useGridStore } from '../store'
import { HOUSEHOLDS as HH } from '../data/households'
import { msToT } from '../sim/clock'
import { weeklyStats, badgesFor, BADGES, CHALLENGES, challengeStandings, challengeEndsAt } from '../sim/community'
import { efficiencyBand, typeTone } from '../sim/status'
import { normalizeJoined } from '../store/uiSlice'
import { PageHeader, Panel, PanelHeader, Tabs, TabPanel, ChipGroup, Button, Badge, DataTable, ProgressBar, Stat, toast, cx } from '../components/ui'
import { num, signedPct } from '../utils/format'

const BADGE_ICONS = { trophy: Trophy, moon: Moon, 'trending-down': TrendingDown, activity: Activity, sun: Sun }
const METRICS = [
  { value: 'score', label: 'Efficiency score' },
  { value: 'saved', label: 'kWh saved, last 7 days' },
  { value: 'peak', label: 'Lowest peak share' },
]

function useCommunityData() {
  const clockMs = useGridStore((s) => Math.floor(s.clockMs / 60000) * 60000) // to the minute is enough here
  const scenarios = useGridStore((s) => s.scenarios)
  const T = msToT(clockMs)
  const hourKey = Math.floor(T)
  const weekly = useMemo(() => weeklyStats(T, scenarios), [hourKey, scenarios]) // eslint-disable-line react-hooks/exhaustive-deps
  return { T, weekly, scenarios, hourKey, clockMs }
}

function Leaderboard() {
  const { weekly } = useCommunityData()
  const me = useGridStore((s) => s.myHousehold)
  const openHousehold = useGridStore((s) => s.openHousehold)
  const [metric, setMetric] = useState('score')
  const rows = HH.map((hh, i) => ({ ...hh, idx: i, ...weekly[i], badges: badgesFor(i, weekly) }))
  const value = (r) => (metric === 'score' ? r.effScore : metric === 'saved' ? r.kwhSaved : -r.peakShare)
  const ranked = [...rows].sort((a, b) => value(b) - value(a)).map((r, k) => ({ ...r, rank: k + 1 }))
  const fmt = (r) => (metric === 'score' ? `${r.effScore}` : metric === 'saved' ? `${num(r.kwhSaved)} kWh` : `${Math.round(r.peakShare * 100)}% in peak`)
  const mine = ranked.find((r) => r.id === me)
  const podium = ranked.slice(0, 3)

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted">Rank by</span>
        <ChipGroup label="Ranking metric" value={metric} onChange={setMetric} tone="gold" options={METRICS} />
      </div>
      <div className="grid md:grid-cols-[minmax(0,1fr)_320px] gap-4">
        <Panel>
          <PanelHeader title="Podium" description={METRICS.find((m) => m.value === metric).label} />
          <ol className="grid grid-cols-3 gap-3 items-end">
            {[podium[1], podium[0], podium[2]].filter(Boolean).map((r) => {
              const h = r.rank === 1 ? 'h-32' : r.rank === 2 ? 'h-24' : 'h-20'
              return (
                <li key={r.id} className="text-center">
                  <button type="button" onClick={() => openHousehold(r.id)} className="w-full" aria-label={`Rank ${r.rank}: ${r.id} ${r.name}, ${fmt(r)}`}>
                    <Medal size={r.rank === 1 ? 28 : 22} aria-hidden="true" className={cx('mx-auto', r.rank === 1 ? 'text-gold' : 'text-muted')} />
                    <div className="gp-num text-sm text-ink mt-1">{r.id}</div>
                    <div className="gp-caption break-words">{r.name}</div>
                    <div className={cx('mt-2 rounded-t-md border border-b-0 flex items-start justify-center pt-2', h, r.rank === 1 ? 'tone-gold bg-tone-soft border-tone' : 'border-line bg-surface')}>
                      <span className={cx('gp-num', r.rank === 1 ? 'text-gold' : 'text-ink')}>#{r.rank}</span>
                    </div>
                    <div className="gp-num text-sm text-gold mt-1">{fmt(r)}</div>
                  </button>
                </li>
              )
            })}
          </ol>
        </Panel>
        {mine && (
          <Panel tone="cyan">
            <PanelHeader title="Your household" />
            <div className="gp-num text-xl text-gold">#{mine.rank} <span className="text-base text-muted">of {HH.length}</span></div>
            <div className="text-sm text-ink mt-1">{mine.id} · {mine.name}</div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div><div className="gp-label">Last 7 days</div><div className={cx('gp-num text-tone', mine.change <= 0 ? 'tone-good' : 'tone-warn')}>{signedPct(mine.change)}</div></div>
              <div><div className="gp-label">{mine.kwhSaved >= 0 ? 'Saved' : 'Extra used'}</div><div className="gp-num text-ink">{num(Math.abs(mine.kwhSaved))} kWh</div></div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {mine.badges.length ? mine.badges.map((b) => <Badge key={b.key} tone="gold" icon={BADGE_ICONS[b.icon]}>{b.label}</Badge>) : <span className="gp-caption">No badges yet — see the rules below.</span>}
            </div>
            {mine.rank > 1 && <p className="gp-caption mt-3">{ranked[mine.rank - 2].id} is one place ahead at {fmt(ranked[mine.rank - 2])}.</p>}
          </Panel>
        )}
      </div>
      <Panel>
        <DataTable caption="Leaderboard" rows={ranked} rowKey="id" selectedKey={me} onRowClick={(r) => openHousehold(r.id)} rowLabel={(r) => `Open ${r.id} ${r.name}`}
          columns={[
            { key: 'rank', label: 'Rank', render: (r) => <span className={cx('gp-num', r.rank <= 3 ? 'text-gold' : 'text-muted')}>#{r.rank}</span> },
            { key: 'id', label: 'Household', primary: true, render: (r) => <span className="flex items-center gap-2"><span className={cx('gp-num text-tone', `tone-${typeTone(r.type)}`)}>{r.id}</span><span className="text-ink">{r.name}</span>{r.id === me && <Badge tone="cyan">Me</Badge>}</span> },
            { key: 'effScore', label: 'Score', align: 'right', render: (r) => <span className={cx('gp-num text-tone', `tone-${efficiencyBand(r.effScore).tone}`)}>{r.effScore}</span> },
            { key: 'change', label: 'Week', align: 'right', render: (r) => <span className={cx('gp-num text-tone', r.change <= 0 ? 'tone-good' : 'tone-warn')}>{signedPct(r.change)}</span> },
            { key: 'kwhSaved', label: 'kWh saved', align: 'right', render: (r) => <span className="gp-num">{num(r.kwhSaved)}</span> },
            { key: 'peakShare', label: 'Peak share', align: 'right', render: (r) => <span className="gp-num text-muted">{Math.round(r.peakShare * 100)}%</span> },
            { key: 'badges', label: 'Badges', sortable: false, render: (r) => (
              <span className="flex gap-1">
                {r.badges.map((b) => { const Icon = BADGE_ICONS[b.icon]; return <span key={b.key} role="img" aria-label={b.label} title={`${b.label}: ${b.rule}`} className="text-gold"><Icon size={16} aria-hidden="true" /></span> })}
              </span>
            ) },
          ]} />
      </Panel>
      <Panel>
        <PanelHeader title="Badges" description="Earned automatically from the last 7 days of simulated readings." />
        <ul className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {BADGES.map((b) => {
            const Icon = BADGE_ICONS[b.icon]
            const holders = rows.filter((r) => r.badges.some((x) => x.key === b.key))
            return (
              <li key={b.key} className="gp-panel p-3 tone-gold">
                <Icon size={20} aria-hidden="true" className="text-gold" />
                <div className="text-sm text-ink font-semibold mt-1">{b.label}</div>
                <div className="gp-caption">{b.rule}</div>
                <div className="text-xs text-muted mt-1">{holders.length ? holders.map((h) => h.id).join(', ') : 'Nobody yet'}</div>
              </li>
            )
          })}
        </ul>
      </Panel>
    </div>
  )
}

function countdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  return d ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`
}

function Challenges() {
  const { T, scenarios, hourKey, clockMs } = useCommunityData()
  const me = useGridStore((s) => s.myHousehold)
  const joined = normalizeJoined(useGridStore((s) => s.joinedChallenges))
  const toggle = useGridStore((s) => s.toggleChallenge)
  const standings = useMemo(() => Object.fromEntries(CHALLENGES.map((c) => [c.id, challengeStandings(c, T, scenarios)])), [hourKey, scenarios]) // eslint-disable-line react-hooks/exhaustive-deps
  const endsIn = challengeEndsAt(T) - clockMs

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Stat label="Week ends in" value={countdown(endsIn)} unit="challenges run Monday to Sunday, IST" tone="gold" icon={Clock} />
        <Stat label="You’ve joined" value={`${Object.keys(joined).length} of ${CHALLENGES.length}`} unit="saved in this browser" tone="cyan" icon={Target} />
        <Stat className="col-span-2 lg:col-span-1" label="Targets met" value={CHALLENGES.reduce((s, c) => s + standings[c.id].filter((r) => r.met).length, 0)} unit="across all meters this week" tone="good" icon={Users} />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        {CHALLENGES.map((c) => {
          const rows = standings[c.id]
          const mine = rows.find((r) => r.id === me)
          const pos = rows.findIndex((r) => r.id === me) + 1
          const isIn = Boolean(joined[c.id])
          return (
            <Panel key={c.id} tone={isIn ? 'gold' : undefined} className="flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="gp-h2 gp-section-title">{c.title}</h2>
                  <p className="text-sm text-ink mt-2">{c.goal}</p>
                </div>
                <Badge tone="gold" icon={Trophy}>{c.reward} pts</Badge>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-sm mb-1"><span className="text-muted">{me} so far</span><span className={cx('gp-num', mine.met ? 'text-good' : 'text-ink')}>{mine.value.toFixed(1)} / {c.target} {c.unit.split(' ')[0]}</span></div>
                <ProgressBar value={mine.progress * 100} tone={mine.met ? 'good' : 'gold'} label={`${c.title} progress`} />
                <p className="gp-caption mt-1">{c.unit} · you are #{pos} of {rows.length}{isIn ? ` · joined ${new Date(joined[c.id]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}</p>
              </div>
              <ol className="grid gap-1 mt-3 flex-1">
                {rows.slice(0, 5).map((r, k) => (
                  <li key={r.id} className={cx('flex items-center gap-2 text-sm px-2 py-1 rounded', r.id === me && 'bg-cyan/10')}>
                    <span className={cx('gp-num w-6', k === 0 ? 'text-gold' : 'text-dim')}>{k + 1}</span>
                    <span className="gp-num text-ink">{r.id}</span>
                    <span className="flex-1"><ProgressBar value={r.progress * 100} tone={r.met ? 'good' : 'cyan'} label={`${r.id} progress`} /></span>
                    <span className="gp-num text-muted w-14 text-right">{r.value.toFixed(1)}</span>
                  </li>
                ))}
              </ol>
              <Button className="mt-4" block variant={isIn ? 'ghost' : 'primary'} tone="gold" icon={isIn ? Check : Plus} aria-pressed={isIn}
                onClick={() => { toggle(c.id); toast.success(isIn ? `Left ${c.title}` : `Joined ${c.title} — progress counts from Monday`) }}>
                {isIn ? 'Joined · leave' : 'Join challenge'}
              </Button>
            </Panel>
          )
        })}
      </div>
    </div>
  )
}

export default function PageCommunity() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'challenges' ? 'challenges' : 'leaderboard'
  const setTab = (t) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', t); return n }, { replace: true })
  return (
    <div>
      <PageHeader title="Community" description="How your household compares, and this week’s challenges. Everything is computed from the simulated meter history." />
      <Tabs label="Community sections" idPrefix="cm" value={tab} onChange={setTab} className="mb-4" tabs={[{ id: 'leaderboard', label: 'Leaderboard', icon: Trophy }, { id: 'challenges', label: 'Challenges', icon: Target }]} />
      <TabPanel id="leaderboard" value={tab} idPrefix="cm"><Leaderboard /></TabPanel>
      <TabPanel id="challenges" value={tab} idPrefix="cm"><Challenges /></TabPanel>
    </div>
  )
}
