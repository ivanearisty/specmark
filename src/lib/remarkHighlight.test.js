import { describe, it, expect } from 'vitest'
import remarkHighlight from './remarkHighlight'

// Apply the transformer to a minimal mdast tree and return the paragraph's
// children, which is what the renderer consumes.
function run(children) {
  const tree = { type: 'root', children: [{ type: 'paragraph', children }] }
  remarkHighlight()(tree)
  return tree.children[0].children
}

const text = (value) => ({ type: 'text', value })

describe('remarkHighlight', () => {
  it('splits ==x== into text / <mark> / text nodes', () => {
    const out = run([text('a ==b== c')])
    expect(out).toEqual([
      { type: 'text', value: 'a ' },
      { type: 'html', value: '<mark>b</mark>' },
      { type: 'text', value: ' c' },
    ])
  })

  it('handles multiple highlights', () => {
    const out = run([text('==x== y ==z==')])
    expect(out.filter((n) => n.type === 'html')).toHaveLength(2)
  })

  it('requires non-space edges (ignores spaced ==)', () => {
    const out = run([text('a == b == c')])
    expect(out).toEqual([text('a == b == c')])
  })

  it('escapes HTML inside the highlight', () => {
    const out = run([text('==a<b & c>d==')])
    expect(out[0]).toEqual({ type: 'html', value: '<mark>a&lt;b &amp; c&gt;d</mark>' })
  })

  it('never touches inlineCode nodes', () => {
    const inlineCode = { type: 'inlineCode', value: 'x == y' }
    const out = run([inlineCode])
    expect(out).toEqual([inlineCode])
  })

  it('never touches fenced code nodes', () => {
    const tree = {
      type: 'root',
      children: [{ type: 'code', lang: 'js', value: 'a == b == c' }],
    }
    remarkHighlight()(tree)
    expect(tree.children[0]).toEqual({ type: 'code', lang: 'js', value: 'a == b == c' })
  })

  it('recurses into nested nodes (highlight inside strong)', () => {
    const out = run([{ type: 'strong', children: [text('==hot==')] }])
    expect(out[0].children).toEqual([{ type: 'html', value: '<mark>hot</mark>' }])
  })

  it('leaves text without == untouched', () => {
    const out = run([text('nothing to see')])
    expect(out).toEqual([text('nothing to see')])
  })
})
