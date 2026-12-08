import { Fragment, type ReactNode } from 'react'

/** Bold and inline code only; everything else stays plain text, so no HTML is ever injected. */
const inline = (text: string): ReactNode[] =>
  text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((part, i) =>
    part.length > 4 && part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part.length > 2 && part.startsWith('`') && part.endsWith('`') ? <code key={i}>{part.slice(1, -1)}</code>
        : <Fragment key={i}>{part}</Fragment>)

/**
 * Renders the small Markdown subset used by generated reports and mentor replies:
 * headings, bullet and numbered lists, bold, inline code, code blocks and paragraphs.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks: ReactNode[] = []
  let paragraph: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  let codeLines: string[] | null = null
  const pushCode = () => { blocks.push(<pre key={blocks.length}><code>{(codeLines ?? []).join('\n')}</code></pre>); codeLines = null }

  const flush = () => {
    const key = blocks.length
    if (paragraph.length) {
      blocks.push(<p key={key}>{paragraph.map((line, i) => <Fragment key={i}>{i > 0 && <br />}{inline(line)}</Fragment>)}</p>)
      paragraph = []
    }
    if (list) {
      const items = list.items.map((item, i) => <li key={i}>{inline(item)}</li>)
      blocks.push(list.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>)
      list = null
    }
  }

  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    // Lines between ``` fences are shown exactly as written, as a code example.
    if (line.trimStart().startsWith('```')) {
      if (codeLines) pushCode()
      else { flush(); codeLines = [] }
      continue
    }
    if (codeLines) { codeLines.push(raw); continue }
    const heading =line.match(/^(#{1,4})\s+(.*)$/)
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (heading) {
      flush()
      const level = heading[1].length
      const content = inline(heading[2])
      const key = blocks.length
      blocks.push(level === 1 ? <h1 key={key}>{content}</h1> : level === 2 ? <h2 key={key}>{content}</h2> : level === 3 ? <h3 key={key}>{content}</h3> : <h4 key={key}>{content}</h4>)
    } else if (bullet || numbered) {
      const ordered = !bullet
      if (paragraph.length || (list && list.ordered !== ordered)) flush()
      list ??= { ordered, items: [] }
      list.items.push((bullet ?? numbered)![1])
    } else if (!line.trim()) {
      flush()
    } else {
      if (list) flush()
      paragraph.push(line)
    }
  }
  flush()
  // A reply still being typed out can end inside a code block.
  if (codeLines) pushCode()

  return <div className={className ? `md ${className}` : 'md'}>{blocks}</div>
}
