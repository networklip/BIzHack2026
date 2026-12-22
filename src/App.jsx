/**
 * GridPulse — application shell.
 * Grouped navigation (rail / bottom bar), a 44px status strip with the shared clock, a docked
 * assistant, URL ⇄ store sync, legacy redirects and global shortcuts. Pages are lazy-loaded,
 * so first paint ships without chart.js or three.js.
 */
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, useNavigationType, useParams } from 'react-router-dom'
import { useGridStore } from './store'
import { useLiveData } from './hooks/useLiveData'
import { useAdaptiveQuality } from './hooks/useAdaptiveQuality'
import { useViewport } from './hooks/useViewport'
import { pathToPage, isKnownPath, LEGACY_REDIRECTS, householdPath, householdFromPath } from './store/navigation'
import { HOUSEHOLDS } from './data/households'
import { CITIES } from './store/persisted'
import PageNotFound from './pages/PageNotFound'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ToastContainer } from './hooks/useToast'
import { Skeleton } from './components/ui'
import { normalizeVisualSettings } from './utils/normalize'
import { Rail, BottomNav } from './shell/Navigation'
import { StatusStrip, AttentionBanner } from './shell/StatusStrip'
import { CommandPalette } from './shell/CommandPalette'
import { ShortcutsDialog, NotificationsDrawer } from './shell/Overlays'
import { GuidedTour } from './shell/GuidedTour'
import { NAV_ITEMS, PAGE_META } from './shell/nav'

const ChatPanel = lazy(() => import('./chat/ChatPanel'))
const PageHome = lazy(() => import('./pages/PageHome'))
const PageCity = lazy(() => import('./pages/PageCity'))
const PageStress = lazy(() => import('./pages/PageStress'))
const PageMap = lazy(() => import('./pages/PageMap'))
const PageAnalytics = lazy(() => import('./pages/PageAnalytics'))
const PageHouseholds = lazy(() => import('./pages/PageHouseholds'))
const PageHousehold = lazy(() => import('./pages/PageHousehold'))
const PageCommunity = lazy(() => import('./pages/PageCommunity'))
const PageProfile = lazy(() => import('./pages/PageProfile'))
const PageStyleguide = import.meta.env.DEV ? lazy(() => import('./PageStyleguide')) : null

const ZONES = new Set(['all', 'North', 'South', 'East', 'West'])
const TYPES = new Set(['all', 'Residential', 'Commercial', 'Industrial'])
const CITY_NAMES = new Set(['all', ...CITIES])
const CITY_PAGES = new Set(['city', 'map'])
const NON_TEXT_INPUTS = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color'])
const SHORTCUT_PAGES = { ...Object.fromEntries(NAV_ITEMS.map((i) => [i.key, i.page])), '=': 'profile' }

function isEditableTarget(t) {
  if (!t) return false
  if (t.tagName === 'INPUT') return !NON_TEXT_INPUTS.has(String(t.type).toLowerCase())
  return t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable
}

/** Shareable deep links: zone/type/city filters and the replay hour live in the query string. */
function useUrlStateSync() {
  const navigate = useNavigate()
  const location = useLocation()
  const filters = useGridStore((s) => s.filters)
  const timelineMode = useGridStore((s) => s.timelineMode)
  const settings = useGridStore((s) => s.settings)
  const booted = useRef(false)
  const page = pathToPage(location.pathname)

  useEffect(() => {
    const s = useGridStore.getState()
    const p = new URLSearchParams(location.search)
    if (!booted.current) {
      booted.current = true
      if (!p.get('zone') && ZONES.has(settings?.defaultZone)) s.setFilter('zone', settings.defaultZone)
      if (location.pathname === '/' && !location.search && settings?.defaultPage && settings.defaultPage !== 'home') s.setPage(settings.defaultPage, { replace: true })
    }
    const zone = p.get('zone')
    const type = p.get('type')
    const city = p.get('city')
    if (zone && ZONES.has(zone) && zone !== s.filters.zone) s.setFilter('zone', zone)
    const typeNorm = type && type.charAt(0).toUpperCase() + type.slice(1).toLowerCase()
    if (typeNorm && TYPES.has(typeNorm) && typeNorm !== s.filters.type) s.setFilter('type', typeNorm)
    if (city && CITY_NAMES.has(city) && city !== s.filters.city) s.setFilter('city', city)
    if (p.get('mode') === 'replay' && s.timelineMode !== 'replay') s.setTimelineMode('replay')
    const hour = parseInt(p.get('hour'), 10)
    if (p.get('mode') === 'replay' && hour >= 0 && hour <= 23 && hour !== s.filters.hour) s.setTimelineHour(hour)
  }, [location.search]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // A page change made together with a filter change is already in the address bar but not
    // rendered yet; writing the old path now would cancel it. This runs again once it lands.
    if (window.location.pathname !== location.pathname) return
    const p = new URLSearchParams(location.search)
    const set = (k, v, keep) => (keep ? p.set(k, v) : p.delete(k))
    set('zone', filters.zone, filters.zone !== 'all')
    set('type', filters.type, filters.type !== 'all')
    set('city', filters.city, CITY_PAGES.has(page) && filters.city && filters.city !== 'all')
    set('mode', 'replay', timelineMode === 'replay')
    set('hour', String(filters.hour), timelineMode === 'replay')
    const next = p.toString()
    if (next !== location.search.replace(/^\?/, '')) navigate({ pathname: location.pathname, search: next ? `?${next}` : '', hash: location.hash }, { replace: true })
  }, [filters.zone, filters.type, filters.city, filters.hour, timelineMode, page, location.pathname, location.search, location.hash, navigate])
}

function useReplayPlayback() {
  const mode = useGridStore((s) => s.timelineMode)
  const playing = useGridStore((s) => s.timelinePlaying)
  useEffect(() => {
    if (mode !== 'replay' || !playing) return undefined
    const t = setInterval(() => { const s = useGridStore.getState(); s.setTimelineHour(s.filters.hour + 1) }, 1500)
    return () => clearInterval(t)
  }, [mode, playing])
}

function useGlobalShortcuts() {
  useEffect(() => {
    function onKey(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isEditableTarget(e.target)) return
      const s = useGridStore.getState()
      if (s.commandPaletteOpen || s.shortcutsOpen || document.querySelector('[aria-modal="true"]')) return
      if (SHORTCUT_PAGES[e.key]) { s.setPage(SHORTCUT_PAGES[e.key]); return }
      // Clicking anywhere on the page focuses <main>, so it counts as "nothing in particular" too.
      const onBody = e.target === document.body || e.target === document.documentElement || e.target.id === 'main-content'
      switch (e.key) {
        case '?': e.preventDefault(); s.setShortcutsOpen(true); break
        case '/': e.preventDefault(); s.setCommandPaletteOpen(true); break
        case 'c': case 'C': s.setChatOpen(!s.chatOpen); break
        case 'd': case 'D': s.toggleDemoMode(); break
        case 'l': case 'L': s.setTimelineMode('live'); break
        case ' ': if (onBody) { e.preventDefault(); s.toggleTimelinePlaying() } break
        case 'ArrowLeft': case 'ArrowRight':
          if (onBody && !s.demoMode) { e.preventDefault(); s.setTimelineMode('replay'); s.setTimelineHour(s.filters.hour + (e.key === 'ArrowRight' ? 1 : -1)) }
          break
        default:
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/**
 * Start a new page at the top, or at the section its link names (`#planner`). Pages load on
 * demand, so wait for the section to exist.
 */
function useScrollToTarget() {
  const location = useLocation()
  const type = useNavigationType()
  const last = useRef(null)
  const saved = useRef(new Map())
  const key = useRef(location.key)
  useEffect(() => {
    const onScroll = () => { if (window.history.state?.key === key.current || !window.history.state?.key) saved.current.set(key.current, window.scrollY) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    key.current = location.key
    const where = location.pathname + location.hash
    // Filters and the replay hour rewrite the query in place; that must not move the page.
    if (type === 'REPLACE' && last.current === where) return undefined
    const samePage = last.current?.split('#')[0] === location.pathname
    last.current = where
    const id = location.hash.slice(1)
    const y = type === 'POP' && !samePage ? saved.current.get(location.key) : 0
    if (!id && !y) { if (!samePage) window.scrollTo({ top: 0 }); return undefined }
    let tries = 0
    const t = setInterval(() => {
      const el = y ? null : document.getElementById(id)
      const tall = y && document.documentElement.scrollHeight >= y + window.innerHeight
      if (el) el.scrollIntoView({ block: 'start' })
      if (tall) window.scrollTo({ top: y }) // Back and Forward return to where you were
      if (el || tall || ++tries > 60) clearInterval(t)
    }, 50)
    return () => clearInterval(t)
  }, [location.key]) // eslint-disable-line react-hooks/exhaustive-deps
}

function Shell({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const settings = useGridStore((s) => s.settings)
  const chatOpen = useGridStore((s) => s.chatOpen)
  const quality = useAdaptiveQuality()
  const [chatLoaded, setChatLoaded] = useState(chatOpen)
  if (chatOpen && !chatLoaded) setChatLoaded(true) // fetch the assistant the first time it opens
  const { width } = useViewport()
  const page = pathToPage(location.pathname)
  const title = isKnownPath(location.pathname) ? householdFromPath(location.pathname) || PAGE_META[page]?.title || 'Dashboard' : 'Page not found'
  const mainRef = useRef(null)
  const phone = width < 720
  // Wide screens dock the assistant beside the page; narrower ones open it as a sheet, so
  // it never squeezes a page below the width its layout expects.
  const docked = width >= 1440
  const chatW = chatOpen && docked ? 380 : 0
  const railCompact = width < 1280 || (chatW > 0 && width < 1600)
  const reduceMotion = normalizeVisualSettings(settings).reducedMotion || quality.reducedMotion

  useEffect(() => { useGridStore.getState().setNavigate(navigate) }, [navigate])
  useEffect(() => { useGridStore.getState().syncCurrentPage(location.pathname) }, [location.pathname])
  useEffect(() => { useGridStore.getState().sanitizeAlerts() }, [])
  useEffect(() => {
    document.title = `${title} · GridPulse`
  }, [title])

  useUrlStateSync()
  useScrollToTarget()
  useReplayPlayback()
  useGlobalShortcuts()

  const railW = phone ? 0 : railCompact ? 64 : 208
  const stripCompact = width - railW - chatW < 980
  return (
    <div className={reduceMotion ? 'gp-reduced-motion' : undefined}>
      <a href="#main-content" className="gp-skip-link" onClick={(e) => { e.preventDefault(); mainRef.current?.focus() }}>Skip to content</a>
      <div className="sr-only" aria-live="polite">{title}</div>
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgb(var(--gp-cyan-rgb) / 0.035) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--gp-cyan-rgb) / 0.035) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      {phone ? <BottomNav /> : <Rail compact={railCompact} />}
      <div className="relative min-h-screen flex flex-col" style={{ paddingLeft: railW, paddingRight: chatW, paddingBottom: phone ? 72 : 0 }}>
        <StatusStrip phone={phone} compact={stripCompact} />
        <AttentionBanner />
        <main id="main-content" ref={mainRef} tabIndex={-1} className="flex-1 outline-none p-3 sm:p-4 lg:p-6 min-w-0">
          <ErrorBoundary key={location.pathname} label={PAGE_META[page]?.title || page}>
            <Suspense fallback={<Skeleton height={420} label="Loading page" />}>{children}</Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <ErrorBoundary label="Assistant" fallback={null}>
        <Suspense fallback={null}>{chatLoaded && <ChatPanel docked={docked} />}</Suspense>
      </ErrorBoundary>
      <GuidedTour phone={phone} />
      <ToastContainer />
      <CommandPalette />
      <ShortcutsDialog />
      <NotificationsDrawer />
    </div>
  )
}

/** /household/:id — validates the id and keeps selectedHousehold in sync. */
function HouseholdRoute() {
  const { id } = useParams()
  const valid = HOUSEHOLDS.some((h) => h.id === String(id).toUpperCase())
  const idx = HOUSEHOLDS.findIndex((h) => h.id === String(id).toUpperCase())
  useEffect(() => { if (valid) useGridStore.getState().setSelectedHousehold(idx) }, [valid, idx])
  if (!valid) return <PageNotFound household={id} />
  if (id !== id.toUpperCase()) return <Navigate to={householdPath(id.toUpperCase())} replace />
  return <PageHousehold key={idx} idx={idx} />
}

/** Old URLs keep working: merge their query with the new location's. */
function LegacyRedirect({ to }) {
  const location = useLocation()
  const [path, query = ''] = to.split('?')
  const merged = new URLSearchParams(query)
  new URLSearchParams(location.search).forEach((v, k) => { if (k !== 'household') merged.set(k, v) })
  const search = merged.toString()
  return <Navigate to={{ pathname: path, search: search ? `?${search}` : '', hash: location.hash }} replace />
}

function DetailRedirect() {
  const location = useLocation()
  const n = parseInt(new URLSearchParams(location.search).get('household'), 10)
  const id = n >= 1 && n <= HOUSEHOLDS.length ? `HH-${String(n).padStart(2, '0')}` : useGridStore.getState().myHousehold
  return <Navigate to={householdPath(id)} replace />
}

export default function App() {
  useLiveData()
  return (
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<PageHome />} />
          <Route path="/grid/city" element={<PageCity />} />
          <Route path="/grid/stress" element={<PageStress />} />
          <Route path="/grid/map" element={<PageMap />} />
          <Route path="/insights/analytics" element={<PageAnalytics />} />
          <Route path="/insights/households" element={<PageHouseholds />} />
          <Route path="/household/:id" element={<HouseholdRoute />} />
          <Route path="/household" element={<DetailRedirect />} />
          <Route path="/community" element={<PageCommunity />} />
          <Route path="/profile" element={<PageProfile />} />
          {PageStyleguide && <Route path="/styleguide" element={<PageStyleguide />} />}
          <Route path="/detail" element={<DetailRedirect />} />
          {Object.entries(LEGACY_REDIRECTS).map(([from, to]) => <Route key={from} path={from} element={<LegacyRedirect to={to} />} />)}
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  )
}
