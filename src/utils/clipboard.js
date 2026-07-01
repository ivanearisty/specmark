// Copy text to the clipboard in BOTH secure and insecure contexts.
//
// The async Clipboard API (navigator.clipboard.writeText) only exists in a
// "secure context" — HTTPS or localhost. This app is served over plain HTTP on
// a tailnet IP/hostname, which is NOT a secure context, so navigator.clipboard
// is unavailable (or rejects). We fall back to the legacy execCommand('copy')
// path, which works over http:// as long as it runs inside a user gesture
// (here: the "Copy All" button click).
export async function copyTextToClipboard(text) {
  if (typeof text !== 'string') return false

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof window !== 'undefined' &&
    window.isSecureContext
  ) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // fall through to the legacy path
    }
  }

  return legacyCopy(text)
}

function legacyCopy(text) {
  if (typeof document === 'undefined') return false

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  // Off-screen but focusable; avoid layout shift / iOS zoom.
  textarea.style.position = 'fixed'
  textarea.style.top = '0'
  textarea.style.left = '0'
  textarea.style.width = '1px'
  textarea.style.height = '1px'
  textarea.style.padding = '0'
  textarea.style.border = 'none'
  textarea.style.outline = 'none'
  textarea.style.boxShadow = 'none'
  textarea.style.background = 'transparent'
  textarea.style.opacity = '0'

  document.body.appendChild(textarea)
  textarea.focus()
  textarea.select()
  try {
    textarea.setSelectionRange(0, text.length)
  } catch {
    // ignore
  }

  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }

  document.body.removeChild(textarea)
  return ok
}
