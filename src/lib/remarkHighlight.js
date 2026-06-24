// remark plugin: turn ==text== into <mark>text</mark>.
//
// Zero-dependency on purpose — it walks the mdast tree and only rewrites nodes
// of type `text`. mdast `code` (fenced) and `inlineCode` nodes carry their
// payload on `.value` with no `children`, so they are never visited and the
// `==` inside code can never be mangled. Emitted nodes are raw `html` nodes,
// which render because the pipeline also runs rehype-raw.
//
// Match rule: ==X== where X has no leading/trailing whitespace and no `=`.
// Requiring non-space edges avoids false positives on prose like "a == b == c"
// (equality comparisons), while still catching the conventional ==highlight==.
const HIGHLIGHT_RE = /==(\S(?:[^=]*\S)?)==/g

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function splitTextValue(value) {
  const out = []
  let lastIndex = 0
  let match
  HIGHLIGHT_RE.lastIndex = 0
  while ((match = HIGHLIGHT_RE.exec(value)) !== null) {
    if (match.index > lastIndex) {
      out.push({ type: 'text', value: value.slice(lastIndex, match.index) })
    }
    out.push({ type: 'html', value: `<mark>${escapeHtml(match[1])}</mark>` })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < value.length) {
    out.push({ type: 'text', value: value.slice(lastIndex) })
  }
  return out
}

function transform(node) {
  if (!node || !Array.isArray(node.children)) return
  const next = []
  for (const child of node.children) {
    if (child.type === 'text' && child.value.includes('==')) {
      const pieces = splitTextValue(child.value)
      // Only replace if at least one <mark> was produced; otherwise keep as-is.
      if (pieces.some((p) => p.type === 'html')) {
        next.push(...pieces)
        continue
      }
    }
    transform(child)
    next.push(child)
  }
  node.children = next
}

export default function remarkHighlight() {
  return (tree) => transform(tree)
}
