import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import InputView from './components/InputView'
import AnnotationView from './components/AnnotationView'
import ReviewToolbar from './components/ReviewToolbar'
import { decodeMarkdownFromUrl } from './utils/markdownShare'
import { readSessionStorage, writeSessionStorage } from './utils/sessionStorage'
import { normalizeView, updateUrlParams, getViewFromUrl } from './utils/urlState'
import SAMPLE_MARKDOWN from './sampleMarkdown'
import { SAMPLE_ANNOTATIONS } from './sampleAnnotations'
import { hasVisitedBefore, setHasVisited } from './lib/coachMarks'

const FEEDBACK_SETTINGS_KEY = 'markdown_annotator_feedback_settings_v1'
const DEFAULT_FEEDBACK_SETTINGS = {
  header: '## Feedback\n\nGenerated with Specmark',
  includeLineNumbers: false,
}

// Generate a simple hash for the markdown content
function hashContent(content) {
  let hash = 0
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32bit integer
  }
  return hash.toString()
}

function createAnnotationId() {
  const cryptoObj = globalThis.crypto
  if (cryptoObj?.randomUUID) {
    return cryptoObj.randomUUID()
  }
  return `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function readFeedbackSettings() {
  if (typeof window === 'undefined') return DEFAULT_FEEDBACK_SETTINGS
  try {
    const stored = localStorage.getItem(FEEDBACK_SETTINGS_KEY)
    if (!stored) return DEFAULT_FEEDBACK_SETTINGS
    const parsed = JSON.parse(stored)
    return {
      header: typeof parsed?.header === 'string' ? parsed.header : DEFAULT_FEEDBACK_SETTINGS.header,
      includeLineNumbers: Boolean(parsed?.includeLineNumbers),
    }
  } catch (err) {
    console.warn('Failed to read feedback settings:', err)
    return DEFAULT_FEEDBACK_SETTINGS
  }
}

function getInitialState() {
  if (typeof window === 'undefined') {
    return {
      markdown: SAMPLE_MARKDOWN,
      annotations: [],
      view: 'input',
      fromSession: false,
      source: 'default',
    }
  }

  const params = new URLSearchParams(window.location.search)
  const view = normalizeView(params.get('view'))

  const base64Markdown = params.get('markdown')
  if (base64Markdown) {
    return {
      markdown: decodeMarkdownFromUrl(base64Markdown),
      annotations: [],
      view,
      fromSession: false,
      source: 'url',
    }
  }

  const urlMarkdown = params.get('md')
  if (urlMarkdown) {
    return {
      markdown: urlMarkdown,
      annotations: [],
      view,
      fromSession: false,
      source: 'url',
    }
  }

  const session = readSessionStorage()
  if (session) {
    return {
      markdown: session.markdown,
      annotations: Array.isArray(session.annotations) ? session.annotations : [],
      view: normalizeView(session.view),
      fromSession: true,
      source: 'session',
    }
  }

  // First-time visitor: show sample with annotations in Review mode
  const isFirstVisit = !hasVisitedBefore()
  if (isFirstVisit) {
    setHasVisited()
    return {
      markdown: SAMPLE_MARKDOWN,
      annotations: SAMPLE_ANNOTATIONS,
      view: 'annotate',
      fromSession: false,
      source: 'sample',
      isFirstVisit: true,
    }
  }

  return {
    markdown: SAMPLE_MARKDOWN,
    annotations: [],
    view,
    fromSession: false,
    source: 'default',
  }
}

function App() {
  const initialState = useMemo(() => getInitialState(), [])
  const [markdownContent, setMarkdownContent] = useState(initialState.markdown)
  const [annotations, setAnnotations] = useState(initialState.annotations)
  const [currentView, setCurrentView] = useState(initialState.view) // 'input' or 'annotate'
  const [exportSettings, setExportSettings] = useState(() => readFeedbackSettings())
  const [copyPulse, setCopyPulse] = useState(0)
  const sessionRestoredRef = useRef(initialState.fromSession)
  const annotationViewRef = useRef(null)
  const topbarRef = useRef(null)

  const navigateToView = useCallback((view, { replace = false } = {}) => {
    updateUrlParams({ view }, { replace })
    setCurrentView(view)
  }, [])

  // Storage key is derived purely from content (annotations live in localStorage)
  const getStorageKey = (content) => `annotations_${hashContent(content)}`

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (initialState.source === 'session') {
      updateUrlParams({ view: initialState.view }, { replace: true })
    } else if (!params.get('view')) {
      updateUrlParams({ view: 'input' }, { replace: true })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      const nextView = getViewFromUrl()
      setCurrentView(nextView)
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // Load annotations from localStorage when markdown content changes
  useEffect(() => {
    if (markdownContent.trim()) {
      const storageKey = getStorageKey(markdownContent)
      const stored = localStorage.getItem(storageKey)

      if (stored) {
        try {
          setAnnotations(JSON.parse(stored))
        } catch (e) {
          console.error('Failed to parse stored annotations:', e)
          setAnnotations([])
        }
      } else if (!sessionRestoredRef.current) {
        setAnnotations([])
      }
      if (sessionRestoredRef.current) {
        sessionRestoredRef.current = false
      }
    }
  }, [markdownContent])

  // Save annotations to localStorage whenever they change
  useEffect(() => {
    if (markdownContent.trim()) {
      const storageKey = getStorageKey(markdownContent)
      localStorage.setItem(storageKey, JSON.stringify(annotations))
    }
  }, [annotations, markdownContent])

  useEffect(() => {
    if (!markdownContent.trim()) {
      return
    }
    const timeoutId = window.setTimeout(() => {
      writeSessionStorage({
        markdown: markdownContent,
        annotations,
        view: currentView,
        updatedAt: Date.now()
      })
    }, 300)
    return () => window.clearTimeout(timeoutId)
  }, [markdownContent, annotations, currentView])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(FEEDBACK_SETTINGS_KEY, JSON.stringify(exportSettings))
    } catch (err) {
      console.warn('Failed to save feedback settings:', err)
    }
  }, [exportSettings])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const node = topbarRef.current
    if (!node) return

    const setHeight = () => {
      const height = node.getBoundingClientRect().height
      document.documentElement.style.setProperty('--app-topbar-height', `${height}px`)
    }

    setHeight()

    let observer
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => setHeight())
      observer.observe(node)
    } else {
      window.addEventListener('resize', setHeight)
    }

    return () => {
      if (observer) {
        observer.disconnect()
      } else {
        window.removeEventListener('resize', setHeight)
      }
    }
  }, [])

  const handleAddAnnotation = (annotation) => {
    setAnnotations((prev) => [...prev, { ...annotation, id: createAnnotationId() }])
  }

  const handleCopyComments = useCallback(async () => {
    const didCopy = await annotationViewRef.current?.copyAll()
    if (didCopy) {
      setCopyPulse(Date.now())
    }
  }, [])

  const handleDeleteAnnotation = (id) => {
    setAnnotations((prev) => prev.filter((annotation) => annotation.id !== id))
  }

  const handleClearAnnotations = () => {
    if (window.confirm('Are you sure you want to clear all annotations? This cannot be undone.')) {
      setAnnotations([])
      if (markdownContent.trim()) {
        const storageKey = getStorageKey(markdownContent)
        localStorage.removeItem(storageKey)
      }
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div ref={topbarRef} className="fixed top-0 left-0 right-0 z-50 bg-background">
        {/* Shared Header */}
        <header className="border-b border-border px-3 sm:px-6 py-3 sm:py-4">
          <div className="flex items-center justify-between gap-4">
            {/* Logo */}
            <h1 className="text-xl font-medium text-black">Specmark</h1>
          </div>
        </header>

        <ReviewToolbar
          currentView={currentView}
          canReview={Boolean(markdownContent.trim())}
          annotationsLength={annotations.length}
          onNavigate={navigateToView}
          onClearMarkdown={() => setMarkdownContent('')}
          onCopyComments={handleCopyComments}
          copyPulse={copyPulse}
          exportSettings={exportSettings}
          onExportSettingsChange={setExportSettings}
        />
      </div>

      {/* Main Content */}
      <div
        className="flex-1 flex flex-col overflow-hidden"
        style={{ paddingTop: 'var(--app-topbar-height, 0px)' }}
      >
        {currentView === 'input' ? (
          <InputView
            content={markdownContent}
            onChange={setMarkdownContent}
          />
        ) : (
          <AnnotationView
            ref={annotationViewRef}
            content={markdownContent}
            annotations={annotations}
            onAddAnnotation={handleAddAnnotation}
            onUpdateAnnotation={(id, updates) => {
              setAnnotations((prev) => prev.map((annotation) => (
                annotation.id === id ? { ...annotation, ...updates } : annotation
              )))
            }}
            onDeleteAnnotation={handleDeleteAnnotation}
            onClearAnnotations={handleClearAnnotations}
            exportSettings={exportSettings}
            onExportSettingsChange={setExportSettings}
            isSampleContent={markdownContent === SAMPLE_MARKDOWN}
          />
        )}
      </div>
    </div>
  )
}

export default App
