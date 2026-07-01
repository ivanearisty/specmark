import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'

const BUBBLE_WIDTH = 300
const GAP = 14
const MARGIN = 16
const CLOSE_DELAY = 160

// Every saved highlight carries a comment. Instead of persistent margin notes
// (which fight the resizable content for horizontal space and end up shadowing
// the text), we show ONE bubble for the highlight the pointer is over, anchored
// beside it and placed in whatever space is free: the right gutter if it fits,
// otherwise the left gutter, otherwise floated just past the highlight. The
// bubble only exists while hovering the highlight or the bubble itself, so it
// never persistently covers text.
export default function InlineComments({
  annotations,
  contentRef,
  wrapperRef,
  onEditAnnotation,
  onDeleteAnnotation,
  refreshKey,
  hidden = false,
}) {
  const [active, setActive] = useState(null) // { annotation, pos }
  const activeIdRef = useRef(null)
  const closeTimer = useRef(null)

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }, [])

  const close = useCallback(() => {
    cancelClose()
    activeIdRef.current = null
    setActive(null)
  }, [cancelClose])

  const scheduleClose = useCallback(() => {
    cancelClose()
    closeTimer.current = setTimeout(() => {
      activeIdRef.current = null
      setActive(null)
    }, CLOSE_DELAY)
  }, [cancelClose])

  // Compute where the bubble should sit for a given annotation, as offsets
  // relative to the (position: relative) wrapper. Because both the highlight and
  // the wrapper are measured together, the offsets are scroll-independent.
  const positionFor = useCallback(
    (annotation) => {
      if (!contentRef.current || !wrapperRef.current || typeof window === 'undefined') {
        return null
      }
      const nodes = contentRef.current.querySelectorAll(
        `sm-highlight[data-annotation-id="${annotation.id}"]`,
      )
      if (!nodes.length) return null

      let top = Infinity
      let right = -Infinity
      nodes.forEach((node) => {
        const rect = node.getBoundingClientRect()
        top = Math.min(top, rect.top)
        right = Math.max(right, rect.right)
      })
      if (!Number.isFinite(top)) return null

      const wrapperRect = wrapperRef.current.getBoundingClientRect()
      const contentRect = contentRef.current.getBoundingClientRect()
      const width = Math.min(BUBBLE_WIDTH, window.innerWidth - 2 * MARGIN)

      const spaceRight = window.innerWidth - contentRect.right - MARGIN
      const spaceLeft = contentRect.left - MARGIN

      let leftVp
      if (spaceRight >= width + GAP) {
        leftVp = contentRect.right + GAP // right gutter (preferred)
      } else if (spaceLeft >= width + GAP) {
        leftVp = contentRect.left - GAP - width // left gutter
      } else {
        leftVp = right + GAP // no gutter: float just past the highlight
      }
      leftVp = Math.max(MARGIN, Math.min(leftVp, window.innerWidth - width - MARGIN))

      return {
        width,
        left: leftVp - wrapperRect.left,
        top: top - wrapperRect.top,
      }
    },
    [contentRef, wrapperRef],
  )

  const openFor = useCallback(
    (id) => {
      if (activeIdRef.current === id) {
        cancelClose()
        return
      }
      const annotation = annotations.find((item) => item.id === id)
      if (!annotation || !annotation.comment?.trim()) return
      const pos = positionFor(annotation)
      if (!pos) return
      cancelClose()
      activeIdRef.current = id
      setActive({ annotation, pos })
    },
    [annotations, positionFor, cancelClose],
  )

  // Delegated hover detection on the content container (highlights are created
  // imperatively, so we listen on the stable container and match by target).
  useEffect(() => {
    if (hidden) return undefined
    const el = contentRef.current
    if (!el) return undefined

    const handleOver = (event) => {
      const highlight = event.target?.closest?.('sm-highlight[data-annotation-id]')
      if (!highlight) return
      openFor(highlight.getAttribute('data-annotation-id'))
    }
    const handleOut = (event) => {
      const highlight = event.target?.closest?.('sm-highlight[data-annotation-id]')
      if (!highlight) return
      const to = event.relatedTarget
      if (to && highlight.contains?.(to)) return // still within the same highlight
      scheduleClose()
    }

    el.addEventListener('pointerover', handleOver)
    el.addEventListener('pointerout', handleOut)
    return () => {
      el.removeEventListener('pointerover', handleOver)
      el.removeEventListener('pointerout', handleOut)
    }
  }, [hidden, contentRef, openFor, scheduleClose])

  // Recompute the open bubble's position when the viewport or content resizes.
  useEffect(() => {
    if (!active) return undefined
    const reposition = () => {
      const pos = positionFor(active.annotation)
      if (pos) setActive((current) => (current ? { ...current, pos } : current))
    }
    window.addEventListener('resize', reposition)
    let observer
    if (typeof ResizeObserver !== 'undefined' && contentRef.current) {
      observer = new ResizeObserver(reposition)
      observer.observe(contentRef.current)
    }
    return () => {
      window.removeEventListener('resize', reposition)
      if (observer) observer.disconnect()
    }
  }, [active, positionFor, contentRef])

  // Close when hidden, when the annotation is deleted, or when content changes
  // out from under us.
  useEffect(() => {
    if (hidden) close()
  }, [hidden, close])

  useEffect(() => {
    if (active && !annotations.some((item) => item.id === active.annotation.id)) {
      close()
    }
  }, [annotations, active, close])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => close(), [refreshKey])

  useEffect(() => () => cancelClose(), [cancelClose])

  if (hidden || !active) return null

  const { annotation, pos } = active

  return (
    <div
      className="animate-inline-comment-in absolute z-40 rounded-xl border border-border bg-card shadow-lg px-3 py-2 text-sm text-foreground"
      style={{ left: `${pos.left}px`, top: `${pos.top}px`, width: `${pos.width}px` }}
      onMouseEnter={cancelClose}
      onMouseLeave={scheduleClose}
      role="group"
      aria-label="Comment"
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="flex-1 min-w-0 break-words text-left leading-relaxed"
          onClick={(event) => {
            if (!onEditAnnotation) return
            const rect = event.currentTarget.getBoundingClientRect()
            onEditAnnotation(annotation, rect, event.currentTarget)
            close()
          }}
          title="Edit comment"
        >
          {annotation.comment}
        </button>
        <Button
          variant="ghost"
          size="icon"
          onClick={(event) => {
            event.stopPropagation()
            onDeleteAnnotation(annotation.id)
            close()
          }}
          className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
          title="Delete"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </Button>
      </div>
    </div>
  )
}
