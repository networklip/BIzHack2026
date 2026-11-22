/**
 * GridPulse V3 — Application shell
 * Routing, layout chrome, URL ⇄ store sync, global shortcuts. Every page is lazy-loaded
 * so the first paint ships without chart.js or three.js.
 */
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useGridStore } from './store'
import { useLiveData } from './hooks/useLiveData'
import { useAdaptiveQuality } from './hooks/useAdaptiveQuality'
import { useViewport } from './hooks/useViewport'
import { pathToPage } from './store/navigation'
import { DemoModeTour } from './DemoMode'
import { CommandPalette } from './components/CommandPalette'
import { ErrorBoundary, Skeleton } from './components/ErrorBoundary'
import { OnboardingOverlay } from './components/OnboardingOverlay'
import { OperatorBriefing } from './components/OperatorBriefing'
import { TimelineControlBar } from './components/TimelineControlBar'
import { ShortcutsOverlay } from './components/ShortcutsOverlay'
import { AmbientParticles } from './components/AmbientParticles'
import { AppNav, NAV_ITEMS } from './components/AppNav'
import { ToastContainer } from './hooks/useToast'
import { PAGE_LABELS } from './constants'
import { HOUSEHOLDS as HH } from './data/households'
import { getIstHour } from './utils/gridMath'
import { normalizeVisualSettings } from './utils/normalize'

const AIChatBubble = lazy(() => import('./AIChatBubble'))
const PageHero = lazy(() => import('./PageHero'))
const PageCity = lazy(() => import('./PageCity'))
const PageAnalytics = lazy(() => import('./PageAnalytics'))
const PageHeatmap = lazy(() => import('./PageHeatmap'))
const PageComparison = lazy(() => import('./PageComparison'))
const PageDetail = lazy(() => import('./PageDetail'))
const PageEfficiency = lazy(() => import('./PageEfficiency'))
const PageStress = lazy(() => import('./PageStress'))
const PageProfile = lazy(() => import('./PageProfile'))
const PageGlobe = lazy(() => import('./PageGlobe'))
const PageLeaderboard = lazy(() => import('./PageLeaderboard'))
const PageChallenges = lazy(() => import('./PageChallenges'))
const PageStyleguide = import.meta.env.DEV ? lazy(() => import('./PageStyleguide')) : null

const FILTER_ZONE_OPTIONS = new Set(['all', 'North', 'South', 'East', 'West'])
const FILTER_TYPE_OPTIONS = new Set(['all', 'Residential', 'Commercial', 'Industrial', 'residential', 'commercial', 'industrial'])
const SHORTCUT_PAGES = { ...Object.fromEntries(NAV_ITEMS.map(i => [i.key, i.page])), '=': 'profile' }

const NON_TEXT_INPUTS = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color'])

/** True when keystrokes belong to a text field — checkboxes and sliders don't swallow page shortcuts. */
function isEditableTarget(target) {
  if (!target) return false
  const tag = target.tagName
  if (tag === 'INPUT') return !NON_TEXT_INPUTS.has(String(target.type).toLowerCase())
  return tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

/** Keep the URL (shareable deep links) and the store in sync both ways. */
function useUrlStateSync() {
  const navigate = useNavigate()
  const location = useLocation()
  const filters = useGridStore(s => s.filters)
  const setFilter = useGridStore(s => s.setFilter)
  const selectedHousehold = useGridStore(s => s.selectedHousehold)
  const setSelectedHousehold = useGridStore(s => s.setSelectedHousehold)
  const timelineMode = useGridStore(s => s.timelineMode)
  const setTimelineMode = useGridStore(s => s.setTimelineMode)
  const setTimelineHour = useGridStore(s => s.setTimelineHour)
  const focusedCityId = useGridStore(s => s.focusedCityId)
  const setFocusedCityId = useGridStore(s => s.setFocusedCityId)
  const settings = useGridStore(s => s.settings)
  const setPage = useGridStore(s => s.setPage)
  const booted = useRef(false)
  const currentPage = pathToPage(location.pathname)

  // URL → store (also handles the one-time "default page / default zone" settings on first load)
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const zone = params.get('zone')
    const type = params.get('type')
    const mode = params.get('mode')
    const hour = params.get('hour')
    const household = params.get('household')
    const city = params.get('city')

    if (!booted.current) {
      booted.current = true
      if (!zone && settings?.defaultZone && FILTER_ZONE_OPTIONS.has(settings.defaultZone)) setFilter('zone', settings.defaultZone)
      if (location.pathname === '/' && !location.search && settings?.defaultPage && settings.defaultPage !== 'hero') {
        setPage(settings.defaultPage, { replace: true, transition: false })
      }
    }

    if (zone && FILTER_ZONE_OPTIONS.has(zone) && zone !== filters.zone) setFilter('zone', zone)
    if (type && FILTER_TYPE_OPTIONS.has(type) && type !== filters.type) setFilter('type', type)
    if (mode && ['live', 'replay'].includes(mode) && mode !== timelineMode) setTimelineMode(mode)
    if (mode === 'replay' && hour !== null) {
      const parsedHour = parseInt(hour, 10)
      if (Number.isFinite(parsedHour) && parsedHour !== filters.hour) setTimelineHour(parsedHour)
    }
    if (household !== null) {
      const parsed = parseInt(household, 10) - 1
      if (Number.isFinite(parsed) && parsed >= 0 && parsed < HH.length && parsed !== selectedHousehold) setSelectedHousehold(parsed)
    }
    if (city && city !== focusedCityId) setFocusedCityId(city)
    // Only react to URL changes — store → URL is handled below.
  }, [location.search]) // eslint-disable-line react-hooks/exhaustive-deps

  // store → URL. Only non-default state is written, so plain page links stay clean.
  useEffect(() => {
    const params = new URLSearchParams()
    if (filters.zone !== 'all') params.set('zone', filters.zone)
    if (filters.type !== 'all') params.set('type', filters.type)
    if (timelineMode === 'replay') {
      params.set('mode', 'replay')
      params.set('hour', String(filters.hour))
    }
    if (currentPage === 'detail' && selectedHousehold !== null) params.set('household', String(selectedHousehold + 1))
    if (focusedCityId) params.set('city', focusedCityId)

    const nextSearch = params.toString()
    const currentSearch = location.search.startsWith('?') ? location.search.slice(1) : location.search
    if (nextSearch !== currentSearch) {
      navigate({ pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' }, { replace: true })
    }
  }, [filters.hour, filters.type, filters.zone, focusedCityId, location.pathname, location.search, navigate, selectedHousehold, timelineMode, currentPage])
}

function useTimelineClock() {
  const timelineMode = useGridStore(s => s.timelineMode)
  const timelinePlaying = useGridStore(s => s.timelinePlaying)
  const setTimelineHour = useGridStore(s => s.setTimelineHour)

  useEffect(() => {
    if (timelineMode !== 'live') return
    const syncHour = () => {
      const liveHour = getIstHour()
      if (useGridStore.getState().filters.hour !== liveHour) setTimelineHour(liveHour)
    }
    syncHour()
    const timer = window.setInterval(syncHour, 60000)
    return () => window.clearInterval(timer)
  }, [setTimelineHour, timelineMode])

  useEffect(() => {
    if (timelineMode !== 'replay' || !timelinePlaying) return
    const timer = window.setInterval(() => setTimelineHour(useGridStore.getState().filters.hour + 1), 1400)
    return () => window.clearInterval(timer)
  }, [setTimelineHour, timelineMode, timelinePlaying])
}

function useGlobalShortcuts() {
  useEffect(() => {
    function onKey(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isEditableTarget(e.target)) return
      const s = useGridStore.getState()
      // Modal overlays own the keyboard while open (onboarding isn't shown during the demo tour).
      if (s.commandPaletteOpen || s.shortcutsOpen || (!s.onboardingSeen && !s.demoMode)) return

      if (SHORTCUT_PAGES[e.key]) {
        s.setPage(SHORTCUT_PAGES[e.key])
        return
      }
      switch (e.key) {
        case '?':
          e.preventDefault(); s.setShortcutsOpen(true); break
        case '/':
          e.preventDefault(); s.setCommandPaletteOpen(true); break
        case 'd': case 'D':
          s.toggleDemoMode(); break
        case 'l': case 'L':
          s.setTimelineMode('live'); break
        case ' ':
          if (e.target === document.body) { e.preventDefault(); s.toggleTimelinePlaying() }
          break
        case 'ArrowLeft': case 'ArrowRight':
          if (e.target === document.body && !e.shiftKey) {
            e.preventDefault()
            s.setTimelineMode('replay')
            s.setTimelineHour(s.filters.hour + (e.key === 'ArrowRight' ? 1 : -1))
          }
          break
        default:
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

function Layout({ children }) {
  const pageTransition = useGridStore(s => s.pageTransition)
  const demoMode = useGridStore(s => s.demoMode)
  const settings = useGridStore(s => s.settings)
  const setNavigate = useGridStore(s => s.setNavigate)
  const syncCurrentPage = useGridStore(s => s.syncCurrentPage)
  const sanitizeAlerts = useGridStore(s => s.sanitizeAlerts)
  const navigate = useNavigate()
  const location = useLocation()
  const quality = useAdaptiveQuality()
  const { isMobile } = useViewport()
  const updateSettings = useGridStore(s => s.updateSettings)
  // Phones start with the ops chrome compact so page content is above the fold;
  // expanding there is per-session and doesn't overwrite the desktop preference.
  const [mobileChromeOpen, setMobileChromeOpen] = useState(false)
  const chromeCollapsed = isMobile ? !mobileChromeOpen : !!settings?.layout?.briefingCollapsed
  const toggleChrome = isMobile ? () => setMobileChromeOpen(o => !o) : () => updateSettings('layout.briefingCollapsed', !chromeCollapsed)
  const visualSettings = normalizeVisualSettings(settings)
  const currentPage = pathToPage(location.pathname)
  const showOpsChrome = currentPage !== 'profile'
  const mainRef = useRef(null)

  useEffect(() => { setNavigate(navigate) }, [navigate, setNavigate])
  useEffect(() => { syncCurrentPage(location.pathname) }, [location.pathname, syncCurrentPage])
  useEffect(() => { sanitizeAlerts() }, [sanitizeAlerts])
  useEffect(() => {
    document.title = `${PAGE_LABELS[currentPage] || 'Dashboard'} · GridPulse`
    window.scrollTo({ top: 0 })
  }, [currentPage])

  useUrlStateSync()
  useTimelineClock()
  useGlobalShortcuts()

  const reduceMotion = visualSettings.reducedMotion || quality.reducedMotion

  return (
    <div className={reduceMotion ? 'gp-reduced-motion' : undefined} style={{ background: '#050a14', minHeight: '100vh', color: '#e0f4ff', fontFamily: 'Inter,sans-serif', position: 'relative' }}>
      <a href="#main-content" className="gp-skip-link" onClick={(e) => { e.preventDefault(); mainRef.current?.focus() }}>Skip to content</a>

      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, backgroundImage: 'linear-gradient(rgba(0,212,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,255,0.04) 1px,transparent 1px)', backgroundSize: '40px 40px', pointerEvents: 'none', zIndex: 0 }} />

      {visualSettings.scanlines && (
        <div aria-hidden="true" style={{ position: 'fixed', inset: 0, background: 'repeating-linear-gradient(0deg,rgba(0,0,0,0.03) 0px,rgba(0,0,0,0.03) 1px,transparent 1px,transparent 2px)', pointerEvents: 'none', zIndex: 9996 }} />
      )}

      {!reduceMotion && <AmbientParticles speed={visualSettings.particleSpeed} count={quality.ambientParticles} />}

      {pageTransition && !reduceMotion && (
        <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 9995, pointerEvents: 'none', background: 'linear-gradient(90deg,transparent,rgba(0,212,255,0.12),transparent)', animation: 'electricWipe 0.45s ease forwards' }} />
      )}

      <AppNav currentPage={currentPage} />
      <DemoModeTour />

      {showOpsChrome && (
        <div style={{ position: 'relative', zIndex: 3, paddingTop: demoMode ? 32 : 0 }}>
          <OperatorBriefing collapsed={chromeCollapsed} onToggle={toggleChrome} />
          {!chromeCollapsed && <TimelineControlBar />}
        </div>
      )}

      <main id="main-content" ref={mainRef} tabIndex={-1} style={{ position: 'relative', zIndex: 2, paddingTop: showOpsChrome ? 8 : (demoMode ? 32 : 0), paddingBottom: 96, outline: 'none' }}>
        <ErrorBoundary key={currentPage} label={PAGE_LABELS[currentPage] || currentPage}>
          <Suspense fallback={<div style={{ padding: 16 }}><Skeleton h={400} /></div>}>
            {children}
          </Suspense>
        </ErrorBoundary>
      </main>

      <ErrorBoundary label="AI Chat" fallback={null}>
        <Suspense fallback={null}>
          <AIChatBubble />
        </Suspense>
      </ErrorBoundary>

      <ToastContainer />
      <CommandPalette />
      <ShortcutsOverlay />
      {!demoMode && <OnboardingOverlay />}
    </div>
  )
}

export default function App() {
  useLiveData()

  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<PageHero />} />
          <Route path="/hero" element={<Navigate to="/" replace />} />
          <Route path="/city" element={<PageCity />} />
          <Route path="/analytics" element={<PageAnalytics />} />
          <Route path="/heatmap" element={<PageHeatmap />} />
          <Route path="/comparison" element={<PageComparison />} />
          <Route path="/detail" element={<PageDetail />} />
          <Route path="/efficiency" element={<PageEfficiency />} />
          <Route path="/stress" element={<PageStress />} />
          <Route path="/globe" element={<PageGlobe />} />
          <Route path="/leaderboard" element={<PageLeaderboard />} />
          <Route path="/challenges" element={<PageChallenges />} />
          <Route path="/profile" element={<PageProfile />} />
          {PageStyleguide && <Route path="/styleguide" element={<PageStyleguide />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}
