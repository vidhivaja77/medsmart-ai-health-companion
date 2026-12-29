import test from 'node:test'
import assert from 'node:assert/strict'
import { scrollChatToLatest } from './chatScroll.js'

test('scrolls the chat message container to its latest content', () => {
  const container = { scrollTop: 0, scrollHeight: 1480 }
  assert.equal(scrollChatToLatest(container), true)
  assert.equal(container.scrollTop, 1480)
})

test('does nothing until the chat message container is mounted', () => {
  assert.equal(scrollChatToLatest(null), false)
})
