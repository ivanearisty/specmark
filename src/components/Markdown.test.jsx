import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown from './Markdown'

// Render the real Markdown component (full remark/rehype pipeline) to HTML and
// return a queryable container. This exercises exactly what ships to users.
function renderMd(md) {
  const html = renderToStaticMarkup(<Markdown content={md} />)
  const container = document.createElement('div')
  container.innerHTML = html
  return container
}

describe('headings', () => {
  it.each([
    ['# H1', 'h1', 'H1'],
    ['## H2', 'h2', 'H2'],
    ['### H3', 'h3', 'H3'],
    ['#### H4', 'h4', 'H4'],
    ['##### H5', 'h5', 'H5'],
    ['###### H6', 'h6', 'H6'],
  ])('renders %s as <%s>', (md, tag, text) => {
    const el = renderMd(md).querySelector(tag)
    expect(el).not.toBeNull()
    expect(el.textContent).toBe(text)
  })

  it('does not leak the literal # markers into text', () => {
    expect(renderMd('## Heading').textContent).toBe('Heading')
  })
})

describe('inline emphasis', () => {
  it('bold -> <strong>', () => {
    const c = renderMd('**bold**')
    expect(c.querySelector('strong')?.textContent).toBe('bold')
  })

  it('italic -> <em>', () => {
    const c = renderMd('*italic*')
    expect(c.querySelector('em')?.textContent).toBe('italic')
  })

  it('underscore italic -> <em>', () => {
    expect(renderMd('_italic_').querySelector('em')?.textContent).toBe('italic')
  })

  it('bold italic -> nested strong/em', () => {
    const c = renderMd('***both***')
    const strong = c.querySelector('strong')
    expect(strong).not.toBeNull()
    expect(c.querySelector('em')).not.toBeNull()
    expect(c.textContent).toBe('both')
  })

  it('strikethrough (GFM) -> <del>', () => {
    expect(renderMd('~~gone~~').querySelector('del')?.textContent).toBe('gone')
  })
})

describe('raw HTML inline formatting (rehype-raw)', () => {
  it('underline <u> renders', () => {
    expect(renderMd('<u>under</u>').querySelector('u')?.textContent).toBe('under')
  })

  it('insert <ins> renders (semantic underline)', () => {
    expect(renderMd('<ins>added</ins>').querySelector('ins')?.textContent).toBe('added')
  })

  it('subscript <sub> renders', () => {
    const c = renderMd('H<sub>2</sub>O')
    expect(c.querySelector('sub')?.textContent).toBe('2')
    expect(c.textContent).toBe('H2O')
  })

  it('superscript <sup> renders', () => {
    expect(renderMd('x<sup>2</sup>').querySelector('sup')?.textContent).toBe('2')
  })

  it('keyboard <kbd> renders', () => {
    expect(renderMd('Press <kbd>Ctrl</kbd>').querySelector('kbd')?.textContent).toBe('Ctrl')
  })

  it('hard line break -> <br>', () => {
    expect(renderMd('a\\\nb').querySelector('br')).not.toBeNull()
  })
})

describe('highlight (==text== and <mark>)', () => {
  it('==text== -> <mark>', () => {
    const c = renderMd('a ==highlighted== b')
    expect(c.querySelector('mark')?.textContent).toBe('highlighted')
    expect(c.textContent).toBe('a highlighted b')
  })

  it('literal <mark> also renders', () => {
    expect(renderMd('<mark>lit</mark>').querySelector('mark')?.textContent).toBe('lit')
  })

  it('highlight works inside bold', () => {
    const c = renderMd('**==hot==**')
    expect(c.querySelector('strong mark')?.textContent).toBe('hot')
  })

  it('multiple highlights in one line', () => {
    expect(renderMd('==one== and ==two==').querySelectorAll('mark')).toHaveLength(2)
  })

  it('does NOT highlight == inside inline code', () => {
    const c = renderMd('`a == b`')
    expect(c.querySelector('mark')).toBeNull()
    expect(c.querySelector('code')?.textContent).toBe('a == b')
  })

  it('does NOT highlight spaced == (equality-style) prose', () => {
    expect(renderMd('if a == b == c then').querySelector('mark')).toBeNull()
  })
})

describe('lists', () => {
  it('unordered list', () => {
    const c = renderMd('- one\n- two\n- three')
    expect(c.querySelector('ul')).not.toBeNull()
    expect(c.querySelectorAll('ul > li')).toHaveLength(3)
  })

  it('ordered list', () => {
    const c = renderMd('1. a\n2. b')
    expect(c.querySelector('ol')).not.toBeNull()
    expect(c.querySelectorAll('ol > li')).toHaveLength(2)
  })

  it('nested list', () => {
    const c = renderMd('- a\n  - a1\n  - a2\n- b')
    expect(c.querySelector('li ul')).not.toBeNull()
    expect(c.querySelectorAll('li ul > li')).toHaveLength(2)
  })

  it('task list with checked + unchecked', () => {
    const c = renderMd('- [ ] todo\n- [x] done')
    const boxes = c.querySelectorAll('input[type="checkbox"]')
    expect(boxes).toHaveLength(2)
    expect([...boxes].filter((b) => b.hasAttribute('checked'))).toHaveLength(1)
  })
})

describe('code', () => {
  it('inline code -> <code> not inside <pre>', () => {
    const c = renderMd('use `npm run build` here')
    const code = c.querySelector('code')
    expect(code?.textContent).toBe('npm run build')
    expect(code.closest('pre')).toBeNull()
  })

  it('fenced code block with language -> <pre><code> + hljs tokens', () => {
    const c = renderMd('```js\nconst x = 1\n```')
    const code = c.querySelector('pre code')
    expect(code).not.toBeNull()
    expect(code.className).toMatch(/language-js/)
    expect(code.className).toMatch(/hljs/)
    // token spans were produced by the highlighter
    expect(code.querySelector('span')).not.toBeNull()
  })

  it('fenced code preserves exact text (annotation offsets depend on this)', () => {
    const src = 'function f() {\n  return 1 == 1\n}'
    const c = renderMd('```js\n' + src + '\n```')
    expect(c.querySelector('pre code').textContent).toBe(src + '\n')
  })

  it('fenced code without language still renders', () => {
    const c = renderMd('```\nplain text\n```')
    expect(c.querySelector('pre code')?.textContent).toBe('plain text\n')
  })

  it('== inside a fenced block is NOT turned into a highlight', () => {
    const c = renderMd('```py\nx == y\n```')
    expect(c.querySelector('mark')).toBeNull()
    expect(c.querySelector('pre code').textContent).toContain('x == y')
  })
})

describe('tables (GFM)', () => {
  const table = [
    '| Feature | Status | Notes |',
    '| --- | :---: | ---: |',
    '| Tables | Done | works |',
    '| Code | WIP | soon |',
  ].join('\n')

  it('renders a table wrapped for horizontal scroll', () => {
    const c = renderMd(table)
    expect(c.querySelector('div.markdown-table')).not.toBeNull()
    expect(c.querySelector('div.markdown-table > table')).not.toBeNull()
  })

  it('has correct header and body cell counts', () => {
    const c = renderMd(table)
    expect(c.querySelectorAll('thead th')).toHaveLength(3)
    expect(c.querySelectorAll('tbody tr')).toHaveLength(2)
    expect(c.querySelectorAll('tbody td')).toHaveLength(6)
  })

  it('encodes column alignment', () => {
    const c = renderMd(table)
    const html = c.querySelector('table').innerHTML
    expect(html).toMatch(/text-align:\s*center/)
    expect(html).toMatch(/text-align:\s*right/)
  })
})

describe('blockquotes, rules, links, images', () => {
  it('blockquote', () => {
    expect(renderMd('> quoted').querySelector('blockquote')?.textContent.trim()).toBe('quoted')
  })

  it('nested blockquote', () => {
    expect(renderMd('> a\n>\n> > b').querySelector('blockquote blockquote')).not.toBeNull()
  })

  it('horizontal rule', () => {
    expect(renderMd('a\n\n---\n\nb').querySelector('hr')).not.toBeNull()
  })

  it('link opens in new tab, hardened', () => {
    const a = renderMd('[site](https://example.com)').querySelector('a')
    expect(a?.getAttribute('href')).toBe('https://example.com')
    expect(a?.getAttribute('target')).toBe('_blank')
    expect(a?.getAttribute('rel')).toMatch(/noopener/)
  })

  it('bare URL autolinks (GFM)', () => {
    expect(renderMd('see https://example.com now').querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com',
    )
  })

  it('image renders with alt + src', () => {
    const img = renderMd('![a cat](https://example.com/cat.png)').querySelector('img')
    expect(img?.getAttribute('src')).toBe('https://example.com/cat.png')
    expect(img?.getAttribute('alt')).toBe('a cat')
  })
})

describe('symbols, entities, and special characters', () => {
  it('passes through unicode symbols and arrows', () => {
    expect(renderMd('A → B ⇒ C ∴ D µ ©').textContent).toContain('→')
    expect(renderMd('A → B ⇒ C ∴ D µ ©').textContent).toContain('©')
  })

  it('decodes HTML entities', () => {
    expect(renderMd('&copy; 2026 &mdash; &rarr;').textContent).toContain('©')
    expect(renderMd('&copy; 2026 &mdash; &rarr;').textContent).toContain('—')
  })

  it('renders emoji literally', () => {
    expect(renderMd('ship it 🚀').textContent).toContain('🚀')
  })

  it('escaped markdown shows the literal characters', () => {
    const c = renderMd('\\*not italic\\*')
    expect(c.querySelector('em')).toBeNull()
    expect(c.textContent).toBe('*not italic*')
  })
})

describe('footnotes (GFM)', () => {
  it('renders a footnote reference and a footnotes section', () => {
    const c = renderMd('Claim.[^1]\n\n[^1]: The evidence.')
    expect(c.querySelector('sup a')).not.toBeNull()
    expect(c.querySelector('.footnotes')).not.toBeNull()
    expect(c.querySelector('.footnotes').textContent).toContain('The evidence.')
  })
})

describe('Claude-style integration document', () => {
  const doc = [
    '# Project Report',
    '',
    'Here is a **bold** claim with *emphasis*, `inline code`, and a ==highlight==.',
    '',
    '## Findings',
    '',
    '1. First, with ~~a struck idea~~.',
    '2. Second.',
    '',
    '- [x] shipped',
    '- [ ] pending',
    '',
    '| Metric | Value |',
    '| --- | ---: |',
    '| Recall | 0.91 |',
    '',
    '> Note: H<sub>2</sub>O and E = mc<sup>2</sup>.',
    '',
    '```python',
    'def f(x):',
    '    return x == 1',
    '```',
    '',
    'See [docs](https://example.com).',
  ].join('\n')

  it('renders every construct without leaking markup', () => {
    const c = renderMd(doc)
    expect(c.querySelector('h1')?.textContent).toBe('Project Report')
    expect(c.querySelector('h2')?.textContent).toBe('Findings')
    expect(c.querySelector('strong')).not.toBeNull()
    expect(c.querySelector('em')).not.toBeNull()
    expect(c.querySelector('del')).not.toBeNull()
    expect(c.querySelector('mark')?.textContent).toBe('highlight')
    expect(c.querySelector('ol')).not.toBeNull()
    expect(c.querySelectorAll('input[type="checkbox"]')).toHaveLength(2)
    expect(c.querySelector('div.markdown-table table')).not.toBeNull()
    expect(c.querySelector('sub')?.textContent).toBe('2')
    expect(c.querySelector('sup')?.textContent).toBe('2')
    expect(c.querySelector('pre code')?.className).toMatch(/language-python/)
    expect(c.querySelector('a')?.getAttribute('target')).toBe('_blank')
  })

  it('does not leak raw markdown tokens into rendered text', () => {
    const text = renderMd(doc).textContent
    expect(text).not.toMatch(/\*\*/)
    expect(text).not.toMatch(/^#/m)
    expect(text).not.toContain('==highlight==')
  })
})
