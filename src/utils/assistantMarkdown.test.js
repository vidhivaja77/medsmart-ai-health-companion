import test from 'node:test'
import assert from 'node:assert/strict'
import { decodeAssistantEntities, parseAssistantMarkdown } from './assistantMarkdown.js'

test('renders Markdown headings, bold text, paragraphs, and bullet lists as blocks', () => {
  const blocks = parseAssistantMarkdown('## **Key points**\n\nRead the label.\nAsk a pharmacist.\n\n- **Dose** as prescribed\n- Check expiry')
  assert.deepEqual(blocks.map(({ type }) => type), ['heading', 'paragraph', 'list'])
  assert.equal(blocks[0].level, 2)
  assert.deepEqual(blocks[0].tokens, [{ type: 'strong', value: 'Key points' }])
  assert.deepEqual(blocks[1].tokens, [
    { type: 'text', value: 'Read the label.' },
    { type: 'lineBreak' },
    { type: 'text', value: 'Ask a pharmacist.' },
  ])
  assert.deepEqual(blocks[2].items[0], [
    { type: 'strong', value: 'Dose' },
    { type: 'text', value: ' as prescribed' },
  ])
})

test('renders numbered lists, inline emphasis, and source line breaks', () => {
  const blocks = parseAssistantMarkdown('Use _gentle_ pressure.\nDo not rub.\n\n1. **First** step\n2) Second step')
  assert.deepEqual(blocks.map(({ type }) => type), ['paragraph', 'list'])
  assert.deepEqual(blocks[0].tokens, [
    { type: 'text', value: 'Use ' },
    { type: 'emphasis', value: 'gentle' },
    { type: 'text', value: ' pressure.' },
    { type: 'lineBreak' },
    { type: 'text', value: 'Do not rub.' },
  ])
  assert.equal(blocks[1].ordered, true)
  assert.equal(blocks[1].items.length, 2)
  assert.deepEqual(blocks[1].items[0], [{ type: 'strong', value: 'First' }, { type: 'text', value: ' step' }])
})

test('normalizes backslash-escaped Markdown delimiters and decodes common entities once', () => {
  const blocks = parseAssistantMarkdown(String.raw`\*\*Important\*\* &amp; safe&nbsp;text`)
  assert.deepEqual(blocks[0].tokens, [
    { type: 'strong', value: 'Important' },
    { type: 'text', value: ' & safe\u00a0text' },
  ])
  assert.equal(decodeAssistantEntities('&amp;nbsp; &amp;lt;script&amp;gt;'), '\u00a0 <script>')
  assert.equal(decodeAssistantEntities('&#x1F48A; &#169;'), '💊 ©')
})

test('keeps decoded HTML as plain text and leaves unknown entities untouched', () => {
  const blocks = parseAssistantMarkdown('&lt;img src=x onerror=alert(1)&gt; &madeup;')
  assert.deepEqual(blocks[0].tokens, [{ type: 'text', value: '<img src=x onerror=alert(1)> &madeup;' }])
})
