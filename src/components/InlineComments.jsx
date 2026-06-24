import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

const COMMENT_BOX_WIDTH = 320
const COMMENT_GAP = 14
const COMMENT_VERTICAL_GAP = 12

// Estimate comment box height based on text length and width
function estimateBoxHeight(comment, boxWidth = COMMENT_BOX_WIDTH) {
  const charsPerLine = Math.floor(boxWidth / 7.5)
  const lines = Math.ceil((comment?.length || 0) / charsPerLine)
  const lineHeight = 24
  const padding = 28 // py-2 + button row
  return Math.max(52, lines * lineHeight + padding)
}

function buildPositions({ annotations, contentRef, wrapperRef }) {
  if (!contentRef.current || !wrapperRef.current || typeof window === 'undefined') {
    return []
  }

  const wrapperRect = wrapperRef.current.getBoundingClientRect()
  const viewportRight = window.innerWidth - wrapperRect.left - 16
  const columnLeft = Math.max(
    16,
    Math.min(wrapperRect.width + COMMENT_GAP, viewportRight - COMMENT_BOX_WIDTH),
  )
  const positions = []

  annotations.forEach((annotation) => {
    if (!annotation.comment?.trim()) return

    const highlights = contentRef.current.querySelectorAll(
      `sm-highlight[data-annotation-id="${annotation.id}"]`,
    )
    if (!highlights.length) return

    let minTop = Infinity

    highlights.forEach((node) => {
      const rect = node.getBoundingClientRect()
      minTop = Math.min(minTop, rect.top)
    })

    if (!Number.isFinite(minTop)) return

    positions.push({
      id: annotation.id,
      annotation,
      left: columnLeft,
      top: Math.max(8, minTop - wrapperRect.top - 6),
    })
  })

  const sorted = positions.sort((a, b) => a.top - b.top)
  let nextTop = 8
  sorted.forEach((item) => {
    const alignedTop = Math.max(item.top, nextTop)
    item.top = alignedTop
    const boxWidth = columnLeft > 320 ? 320 : columnLeft > 260 ? 288 : 240
    const boxHeight = estimateBoxHeight(item.annotation.comment, boxWidth)
    nextTop = alignedTop + boxHeight + COMMENT_VERTICAL_GAP
  })
  return sorted
}

export default function InlineComments({
  annotations,
  contentRef,
  wrapperRef,
  onEditAnnotation,
  onDeleteAnnotation,
  refreshKey,
  hidden = false,
}) {
  const [positions, setPositions] = useState([])

  const updatePositions = useCallback(() => {
    if (hidden) {
      setPositions([])
      return
    }
    setPositions(buildPositions({ annotations, contentRef, wrapperRef }))
  }, [annotations, contentRef, wrapperRef, hidden])

  useLayoutEffect(() => {
    if (hidden) return
    if (typeof window === 'undefined') return
    const frame = window.requestAnimationFrame(() => updatePositions())
    return () => window.cancelAnimationFrame(frame)
  }, [updatePositions, refreshKey, hidden])

  useEffect(() => {
    if (hidden) return
    if (typeof window === 'undefined') return
    const handleResize = () => updatePositions()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [updatePositions, hidden])

  // Recompute positions when the rendered content box is resized (the user can
  // drag the content card's width handle) — a window resize event isn't fired
  // for that, so observe the element directly.
  useEffect(() => {
    if (hidden) return
    if (typeof ResizeObserver === 'undefined') return
    const el = contentRef.current
    if (!el) return
    const observer = new ResizeObserver(() => updatePositions())
    observer.observe(el)
    return () => observer.disconnect()
  }, [updatePositions, hidden, contentRef])

  if (hidden || positions.length === 0) return null

  return (
    <div className="pointer-events-none absolute inset-0">
      {positions.map(({ id, annotation, left, top }) => (
        <div
          key={id}
          className="animate-inline-comment-in pointer-events-auto absolute w-60 xl:w-72 2xl:w-80 overflow-hidden rounded-xl border border-border bg-card/95 shadow-sm px-3 py-2 text-sm text-foreground backdrop-blur-sm transition-shadow duration-150 hover:shadow-md hover:border-brown-100"
          style={{ left: `${left}px`, top: `${top}px` }}
          role="button"
          tabIndex={0}
          onClick={(event) => {
            if (!onEditAnnotation) return
            if (event.target.closest('button')) return
            const rect = event.currentTarget.getBoundingClientRect()
            onEditAnnotation(annotation, rect, event.currentTarget)
          }}
          onKeyDown={(event) => {
            if (!onEditAnnotation) return
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              const rect = event.currentTarget.getBoundingClientRect()
              onEditAnnotation(annotation, rect, event.currentTarget)
            }
          }}
        >
          <div className="flex items-start gap-2">
            <p className="flex-1 break-words leading-relaxed">{annotation.comment}</p>
            <Button
              variant="ghost"
              size="icon"
              onClick={(event) => {
                event.stopPropagation()
                onDeleteAnnotation(annotation.id)
              }}
              className="h-6 w-6 text-muted-foreground hover:text-destructive"
              title="Delete"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
