const htmlEntities = {
  amp: '&',
  apos: "'",
  bdquo: '„',
  bull: '•',
  copy: '©',
  deg: '°',
  divide: '÷',
  euro: '€',
  gt: '>',
  hellip: '…',
  laquo: '«',
  ldquo: '“',
  lsquo: '‘',
  lt: '<',
  mdash: '—',
  minus: '−',
  nbsp: '\u00a0',
  ndash: '–',
  para: '¶',
  plusmn: '±',
  quot: '"',
  raquo: '»',
  rdquo: '”',
  rsquo: '’',
  reg: '®',
  times: '×',
}

function decodeEntity(entity) {
  if (entity[1] === '#') {
    const hexadecimal = entity[2]?.toLowerCase() === 'x'
    const value = Number.parseInt(entity.slice(hexadecimal ? 3 : 2, -1), hexadecimal ? 16 : 10)
    if (!Number.isInteger(value) || value < 0 || value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) return entity
    return String.fromCodePoint(value)
  }
  return htmlEntities[entity.slice(1, -1).toLowerCase()] ?? entity
}

export function decodeAssistantEntities(value) {
  let decoded = String(value || '')
  for (let pass = 0; pass < 3; pass += 1) {
    const next = decoded.replace(/&(?:#\d+|#x[\da-f]+|[a-z]+);/gi, decodeEntity)
    if (next === decoded) break
    decoded = next
  }
  return decoded
}

function normalizeMarkdownEscapes(value) {
  return value.replace(/\\(\\|`|\*|_|{|}|\[|\]|\(|\)|#|\+|-|\.|!|>)/g, '$1')
}

function parseInlineLine(value) {
  const tokens = []
  const inlinePattern = /(\*\*[^*]+?\*\*|__[^_]+?__|(?<!\*)\*[^*\n]+\*(?!\*)|(?<!_)_[^_\n]+_(?!_)|`[^`\n]+`)/g
  let cursor = 0
  let match
  while ((match = inlinePattern.exec(value))) {
    if (match.index > cursor) tokens.push({ type: 'text', value: value.slice(cursor, match.index) })
    const markerLength = match[0].startsWith('**') || match[0].startsWith('__') ? 2 : 1
    const type = match[0].startsWith('`') ? 'code'
      : markerLength === 2 ? 'strong' : 'emphasis'
    tokens.push({ type, value: match[0].slice(markerLength, -markerLength) })
    cursor = match.index + match[0].length
  }
  if (cursor < value.length) tokens.push({ type: 'text', value: value.slice(cursor) })
  return tokens
}

function parseInlineLines(lines) {
  return lines.flatMap((line, index) => [
    ...(index ? [{ type: 'lineBreak' }] : []),
    ...parseInlineLine(line),
  ])
}

export function parseAssistantMarkdown(source) {
  const lines = normalizeMarkdownEscapes(decodeAssistantEntities(source)).replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let paragraphLines = []
  let currentList = null

  function flushParagraph() {
    if (paragraphLines.length) {
      blocks.push({ type: 'paragraph', tokens: parseInlineLines(paragraphLines) })
      paragraphLines = []
    }
  }

  function flushList() {
    if (currentList) blocks.push(currentList)
    currentList = null
  }

  for (const line of lines) {
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/)
    const unorderedItem = line.match(/^\s*[-*+•]\s+(.+)$/)
    const orderedItem = line.match(/^\s*\d+[.)]\s+(.+)$/)

    if (!line.trim()) {
      flushParagraph()
      flushList()
    } else if (heading) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'heading', level: heading[1].length, tokens: parseInlineLine(heading[2]) })
    } else if (unorderedItem || orderedItem) {
      flushParagraph()
      const ordered = Boolean(orderedItem)
      if (!currentList || currentList.ordered !== ordered) {
        flushList()
        currentList = { type: 'list', ordered, items: [] }
      }
      currentList.items.push(parseInlineLine((orderedItem || unorderedItem)[1]))
    } else {
      flushList()
      paragraphLines.push(line.trim())
    }
  }

  flushParagraph()
  flushList()
  return blocks
}
