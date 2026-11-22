/**
 * Minimal, safe markdown for chat answers: paragraphs, **bold**, *italic*, `code`,
 * bullet and numbered lists, and ### headings. Builds React elements — never innerHTML —
 * so model output can't inject markup.
 */
import { Fragment } from 'react'

function inline(text, keyBase) {
  const out = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g
  let last = 0
  let m
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) out.push(<strong key={`${keyBase}-${k++}`} className="text-ink font-semibold">{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('`')) out.push(<code key={`${keyBase}-${k++}`} className="px-1 rounded bg-cyan/10 text-cyan text-xs">{tok.slice(1, -1)}</code>)
    else out.push(<em key={`${keyBase}-${k++}`}>{tok.slice(1, -1)}</em>)
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ text }) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let list = null
  const flush = () => { if (list) { blocks.push(list); list = null } }
  lines.forEach((line) => {
    const bullet = /^\s*[-*•]\s+(.*)/.exec(line)
    const num = /^\s*\d+[.)]\s+(.*)/.exec(line)
    if (bullet || num) {
      const type = bullet ? 'ul' : 'ol'
      if (!list || list.type !== type) { flush(); list = { type, items: [] } }
      list.items.push((bullet || num)[1])
      return
    }
    flush()
    if (/^#{1,4}\s+/.test(line)) blocks.push({ type: 'h', text: line.replace(/^#{1,4}\s+/, '') })
    else if (line.trim()) blocks.push({ type: 'p', text: line })
  })
  flush()
  return (
    <div className="grid gap-2">
      {blocks.map((b, i) => {
        if (b.type === 'h') return <div key={i} className="gp-label text-teal">{inline(b.text, i)}</div>
        if (b.type === 'p') return <p key={i}>{inline(b.text, i)}</p>
        const Tag = b.type
        return (
          <Tag key={i} className={`${Tag === 'ul' ? 'list-disc' : 'list-decimal'} pl-5 grid gap-1`}>
            {b.items.map((it, j) => <li key={j}><Fragment>{inline(it, `${i}-${j}`)}</Fragment></li>)}
          </Tag>
        )
      })}
    </div>
  )
}
