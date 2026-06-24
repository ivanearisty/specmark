import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import rehypeHighlight from 'rehype-highlight'
import remarkHighlight from '../lib/remarkHighlight'
import 'highlight.js/styles/github.css'

// remark runs on the markdown AST: GFM (tables, strikethrough, task lists,
// autolinks, footnotes) + our ==highlight== sugar.
const REMARK_PLUGINS = [remarkGfm, remarkHighlight]

// rehype runs on the resulting HTML AST. rehype-raw MUST run first so raw HTML
// (our <mark> nodes, plus author-written <u>/<sub>/<sup>/<kbd>/<ins>/<del>/<br>)
// is parsed into real elements; rehype-highlight then colorizes code blocks.
// detect: auto-highlight fenced blocks with no language; ignoreMissing: never
// throw on an unknown language hint.
const REHYPE_PLUGINS = [
  rehypeRaw,
  [rehypeHighlight, { detect: true, ignoreMissing: true }],
]

const COMPONENTS = {
  // Open links in a new tab and harden against tab-nabbing.
  // `node` is destructured out so react-markdown doesn't pass it onto the DOM.
  // eslint-disable-next-line no-unused-vars
  a: ({ node, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer" />
  ),
  // Wrap tables so wide ones scroll horizontally instead of breaking layout.
  // eslint-disable-next-line no-unused-vars
  table: ({ node, ...props }) => (
    <div className="markdown-table">
      <table {...props} />
    </div>
  ),
}

function MarkdownImpl({ content }) {
  return (
    <ReactMarkdown
      remarkPlugins={REMARK_PLUGINS}
      rehypePlugins={REHYPE_PLUGINS}
      components={COMPONENTS}
    >
      {content}
    </ReactMarkdown>
  )
}

// Memoized: re-render only when the markdown string actually changes. This
// matters because AnnotationView mutates the rendered DOM (highlight wrapping)
// and we don't want React re-rendering to fight those manual edits.
const Markdown = memo(MarkdownImpl)

export default Markdown
