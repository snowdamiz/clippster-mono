import { defaultContent, type EmailContent } from './template'

export interface ImportedCopy {
  subject?: string
  preheader?: string
  content: EmailContent
}

const plain = (value: string) => value.replace(/\*\*|__/g, '').trim()

/** Extract explicit metadata and a final call to action; never invent or rewrite copy. */
export function importEmailCopy(value: string, currentSubject: string): ImportedCopy {
  const lines = value.replace(/\r\n?/g, '\n').split('\n')
  let subject: string | undefined
  let preheader: string | undefined
  const body: string[] = []
  let readingMetadata = true
  for (const line of lines) {
    const metadata = readingMetadata && plain(line).match(/^(subject|preheader):\s*(.*)$/i)
    if (metadata) {
      if (metadata[1].toLowerCase() === 'subject') subject = metadata[2]
      else preheader = metadata[2]
    } else {
      body.push(line)
      if (line.trim()) readingMetadata = false
    }
  }
  const blocks = body.join('\n').trim().split(/\n\s*\n/)
  const last = blocks[blocks.length - 1] ?? ''
  const callToAction = plain(last).match(/^(.+?)\s*→\s*(.+)$/s)
  let button = ''
  let url = ''
  if (callToAction) {
    const destination = callToAction[2].trim()
    if (/^\[website link\]$/i.test(destination) || /^https?:\/\//i.test(destination) || /^\[.*\]\(https?:\/\//i.test(destination)) {
      button = callToAction[1].trim()
      url = destination.match(/^\[[^\]]*\]\((https?:\/\/[^\s]+)\)$/i)?.[1] ?? (/^https?:\/\//i.test(destination) ? destination : '')
      blocks.pop()
    }
  } else {
    const link = plain(last).match(/^\[([^\]]+)\]\((https?:\/\/[^\s]+)\)$/i)
    if (link) { button = link[1]; url = link[2]; blocks.pop() }
  }
  return {
    subject,
    preheader,
    content: {
      ...defaultContent,
      heading: subject || currentSubject,
      message: blocks.join('\n\n'),
      button,
      url,
      includeButton: !!button,
      signoff: '',
    },
  }
}
