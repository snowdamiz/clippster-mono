export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!
  )
}

/** A deliberately small, escaped formatting vocabulary for campaign copy. */
export function renderInline(value: string): string {
  return escapeHtml(value)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
}

export function renderMessage(value: string): string {
  return value.replace(/\r\n?/g, '\n').split(/\n\s*\n/).filter(Boolean).map(block => {
    const lines = block.split('\n')
    const groups: string[] = []
    let items: string[] = []
    let text: string[] = []
    const flushText = () => {
      if (text.length) groups.push(`<p style="margin:0 0 16px">${text.map(renderInline).join('<br>')}</p>`)
      text = []
    }
    const flushList = () => {
      if (items.length) groups.push(`<ul style="margin:0 0 18px;padding-left:22px">${items.map(item => `<li style="margin:0 0 10px">${renderInline(item)}</li>`).join('')}</ul>`)
      items = []
    }
    for (const line of lines) {
      const bullet = line.match(/^\s*[-*•]\s+(.+)$/)
      if (bullet) { flushText(); items.push(bullet[1]) }
      else { flushList(); text.push(line) }
    }
    flushText()
    flushList()
    return groups.join('')
  }).join('')
}

/** Read only text and supported formatting from the clipboard's detached document. */
export function clipboardText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  function read(node: Node): string {
    if (node.nodeType === 3) return node.textContent ?? ''
    if (node.nodeType !== 1) return ''
    const element = node as HTMLElement
    if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'TEMPLATE'].includes(element.tagName)) return ''
    const text = Array.from(element.childNodes, read).join('')
    if (element.tagName === 'BR') return '\n'
    if (['STRONG', 'B'].includes(element.tagName)) return text.trim() ? `**${text}**` : text
    if (element.tagName === 'LI') return `- ${text.trim()}\n`
    if (element.tagName === 'A') {
      const url = element.getAttribute('href') ?? ''
      if (/^https?:\/\//i.test(url) && text.trim() !== url) return `[${text}](${url})`
    }
    if (['P', 'DIV', 'H1', 'H2', 'H3', 'UL', 'OL'].includes(element.tagName)) return `${text}\n\n`
    return text
  }
  return Array.from(doc.body.childNodes, read).join('').replace(/\n{3,}/g, '\n\n').trim()
}
