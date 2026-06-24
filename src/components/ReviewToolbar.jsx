import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { Sparkles, Copy, Check, SlidersHorizontal } from 'lucide-react'
import CoachMark from './CoachMark'
import { hasSeenMark } from '@/lib/coachMarks'

export default function ReviewToolbar({
  currentView,
  canReview,
  annotationsLength,
  onNavigate,
  onClearMarkdown,
  onCopyComments,
  copyPulse,
  exportSettings,
  onExportSettingsChange,
}) {
  const [showExportSettings, setShowExportSettings] = useState(false)
  const [animateCopy, setAnimateCopy] = useState(false)
  const [copied, setCopied] = useState(false)
  const exportPanelRef = useRef(null)

  useEffect(() => {
    if (!showExportSettings) return
    const handleClick = (event) => {
      if (!exportPanelRef.current?.contains(event.target)) {
        setShowExportSettings(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [showExportSettings])

  useEffect(() => {
    if (currentView !== 'annotate') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing panel visibility to an external (URL-driven) view change
      setShowExportSettings(false)
    }
  }, [currentView])

  useEffect(() => {
    if (!copyPulse) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot copy-confirmation feedback keyed off an external pulse signal
    setAnimateCopy(false)
    setCopied(true)
    const frame = window.requestAnimationFrame(() => setAnimateCopy(true))
    const timeout = window.setTimeout(() => {
      setCopied(false)
      setAnimateCopy(false)
    }, 1200)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [copyPulse])

  return (
    <div className="border-b border-border px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between">
      <div className="inline-flex rounded-full border border-border p-0.5 bg-muted/40">
        <button
          onClick={() => onNavigate('input')}
          className={cn(
            'px-4 py-1.5 text-sm font-medium rounded-full transition-all duration-200',
            currentView === 'input'
              ? 'bg-primary text-primary-foreground shadow-[var(--button-shadow)]'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Edit
        </button>
        <button
          onClick={() => canReview && onNavigate('annotate')}
          disabled={!canReview}
          className={cn(
            'px-4 py-1.5 text-sm font-medium rounded-full transition-all duration-200',
            currentView === 'annotate'
              ? 'bg-primary text-primary-foreground shadow-[var(--button-shadow)]'
              : 'text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed'
          )}
        >
          Review
        </button>
      </div>

      <div className="flex items-center gap-2">
        {currentView === 'input' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onClearMarkdown}
            disabled={!canReview}
            className="gap-2"
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">Clear markdown</span>
            <span className="sm:hidden">Clear</span>
          </Button>
        ) : (
          <>
            <div className="relative" ref={exportPanelRef}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowExportSettings((prev) => !prev)}
                aria-label="Export settings"
                className="px-2.5 sm:px-3"
              >
                <SlidersHorizontal className="h-4 w-4 sm:hidden" />
                <span className="hidden sm:inline">Export settings</span>
              </Button>
              {showExportSettings && (
                <div className="animate-dialog-pop-in absolute right-0 mt-2 w-72 rounded-xl border border-border bg-card shadow-lg p-3 z-40 origin-top-right">
                  <label className="block text-xs font-medium text-muted-foreground">
                    Header / prefix
                    <Textarea
                      rows={3}
                      value={exportSettings.header}
                      onChange={(event) => onExportSettingsChange({
                        ...exportSettings,
                        header: event.target.value,
                      })}
                      className="mt-1 w-full text-[16px] sm:text-xs font-mono"
                      placeholder="Add a header or context for your feedback"
                    />
                  </label>
                  <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      checked={exportSettings.includeLineNumbers}
                      onCheckedChange={(checked) => onExportSettingsChange({
                        ...exportSettings,
                        includeLineNumbers: Boolean(checked),
                      })}
                    />
                    Include line numbers in quoted selections
                  </label>
                </div>
              )}
            </div>
            <div className="relative">
              <CoachMark
                id="export-hint"
                position="bottom"
                show={annotationsLength >= 2 && !hasSeenMark('export-hint')}
                className="right-0 whitespace-nowrap"
                autoDismissMs={8000}
              >
                Copy to export your feedback
              </CoachMark>
              <Button
                variant="outline"
                size="sm"
                onClick={onCopyComments}
                disabled={annotationsLength === 0}
                className={cn(
                  'gap-2 w-32 sm:w-44 justify-center shrink-0 transition-colors duration-200',
                  copied && 'copy-success',
                  animateCopy && 'copy-pop',
                )}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy comments'}</span>
                <span className="sm:hidden">{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
