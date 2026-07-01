import { describe, it, expect, vi, afterEach } from 'vitest'
import { copyTextToClipboard } from './clipboard'

function setSecureContext(value) {
  Object.defineProperty(window, 'isSecureContext', { value, configurable: true })
}

// jsdom doesn't implement document.execCommand, so we install a mock we control.
function mockExecCommand(result) {
  const fn = vi.fn(() => result)
  document.execCommand = fn
  return fn
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete document.execCommand
})

describe('copyTextToClipboard', () => {
  it('uses the async Clipboard API in a secure context', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    setSecureContext(true)

    const ok = await copyTextToClipboard('hello')

    expect(ok).toBe(true)
    expect(writeText).toHaveBeenCalledWith('hello')
  })

  it('falls back to execCommand when the Clipboard API rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    setSecureContext(true)
    const exec = mockExecCommand(true)

    const ok = await copyTextToClipboard('hello')

    expect(exec).toHaveBeenCalledWith('copy')
    expect(ok).toBe(true)
  })

  it('uses execCommand in an insecure (http) context', async () => {
    setSecureContext(false)
    const exec = mockExecCommand(true)

    const ok = await copyTextToClipboard('over http')

    expect(exec).toHaveBeenCalledWith('copy')
    expect(ok).toBe(true)
  })

  it('reports failure when execCommand cannot copy', async () => {
    setSecureContext(false)
    mockExecCommand(false)

    const ok = await copyTextToClipboard('nope')

    expect(ok).toBe(false)
  })

  it('leaves no stray textarea in the DOM after a legacy copy', async () => {
    setSecureContext(false)
    mockExecCommand(true)

    await copyTextToClipboard('cleanup')

    expect(document.querySelector('textarea')).toBeNull()
  })
})
