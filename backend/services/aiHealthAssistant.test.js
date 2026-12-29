import test from 'node:test'
import assert from 'node:assert/strict'
import { generateHealthResponse } from './aiHealthAssistant.js'

test('Gemini response uses only chat messages and includes medical safety instructions', async () => {
  let request
  const reply = await generateHealthResponse('What is a prescription label?', [
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: 'How can I help?' },
  ], {
    apiKey: 'test-key',
    model: 'test-model',
    healthContext: { medicines: [{ name: 'Aspirin', strength: '81 mg' }] },
    fetchImpl: async (url, options) => {
      request = { url, ...options, body: JSON.parse(options.body) }
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Read the directions and ask a pharmacist if unclear.' }] } }] }) }
    },
  })

  assert.equal(reply, 'Read the directions and ask a pharmacist if unclear.')
  assert.match(request.url, /models\/test-model:generateContent$/)
  assert.equal(request.headers['x-goog-api-key'], 'test-key')
  assert.deepEqual(request.body.contents.map((item) => item.role), ['user', 'model', 'user'])
  assert.match(request.body.systemInstruction.parts[0].text, /never diagnose/i)
  assert.match(request.body.systemInstruction.parts[0].text, /never.*changing.*dosage/i)
  assert.match(request.body.systemInstruction.parts[0].text, /emergency services/i)
  assert.match(request.body.systemInstruction.parts[0].text, /Authenticated saved health context/i)
  assert.match(request.body.systemInstruction.parts[0].text, /Aspirin/)
})

test('missing Gemini key fails without returning a canned response', async () => {
  await assert.rejects(
    generateHealthResponse('Hello', [], { apiKey: '', fetchImpl: async () => { throw new Error('should not call provider') } }),
    { code: 'AI_NOT_CONFIGURED' },
  )
})

test('Gemini provider errors are reported instead of converted to a fake reply', async () => {
  await assert.rejects(
    generateHealthResponse('Hello', [], {
      apiKey: 'test-key',
      fetchImpl: async () => ({ ok: false, status: 429 }),
    }),
    { code: 'AI_PROVIDER_ERROR', status: 429, message: 'The AI service is busy. Please wait a moment and try again.' },
  )
})
