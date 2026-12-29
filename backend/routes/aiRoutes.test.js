import test from 'node:test'
import assert from 'node:assert/strict'
import process from 'node:process'
import jwt from 'jsonwebtoken'
import { createAiRouter } from './aiRoutes.js'

const validConversationId = '64b000000000000000000001'

async function invokeRoute(router, method, path, { token, body = {}, params = {} } = {}) {
  const authLayer = router.stack.find((layer) => !layer.route)
  const routeLayer = router.stack.find((layer) => layer.route?.path === path && layer.route.methods[method.toLowerCase()])
  assert.ok(authLayer, 'router must install authentication middleware')
  assert.ok(routeLayer, `route ${method} ${path} must exist`)
  const handler = routeLayer.route.stack[0].handle
  const request = {
    method: method.toUpperCase(),
    path,
    originalUrl: `/api/ai${path}`,
    baseUrl: '/api/ai',
    params,
    body,
    get(name) { return name.toLowerCase() === 'authorization' && token ? `Bearer ${token}` : '' },
  }
  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this },
    json(payload) { this.payload = payload; return this },
  }
  await new Promise((resolve, reject) => {
    const next = () => Promise.resolve(handler(request, response, (error) => error ? reject(error) : resolve(response))).then(resolve, reject)
    try {
      const result = authLayer.handle(request, response, next)
      if (response.payload) resolve(response)
      else if (result?.then) result.then(resolve, reject)
    } catch (error) { reject(error) }
  })
  return response
}

function savedConversation(input) {
  return { id: 'conversation-1', ...input, updatedAt: new Date(), messages: input.messages || [] }
}

test('AI chat requires verified authentication and uses JWT user ID instead of request-body user ID', async () => {
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'route-test-secret'
  const contextCalls = []
  const created = []
  let capturedContext
  const router = createAiRouter({
    conversationModel: {
      async create(input) { created.push(input); return savedConversation(input) },
    },
    async contextLoader(input) { contextCalls.push(input); return { medicines: [{ name: 'Aspirin', strength: '81 mg' }] } },
    async responseGenerator(_message, _previous, options) { capturedContext = options.healthContext; return 'Your saved medicine is Aspirin 81 mg.' },
  })

  try {
    const unauthorized = await invokeRoute(router, 'POST', '/chat', { body: { message: 'What medicines do I take?', userId: 'userB' } })
    assert.equal(unauthorized.statusCode, 401)
    assert.equal(contextCalls.length, 0)

    const token = jwt.sign({ sub: 'userA' }, process.env.JWT_SECRET)
    const response = await invokeRoute(router, 'POST', '/chat', {
      token,
      body: { message: 'What medicines do I take?', userId: 'userB', localDate: '2026-10-15' },
    })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(contextCalls, [{ userId: 'userA', message: 'What medicines do I take?', localDate: '2026-10-15' }])
    assert.equal(created[0].user, 'userA')
    assert.deepEqual(capturedContext, { medicines: [{ name: 'Aspirin', strength: '81 mg' }] })
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('AI conversation reads and chat requests are isolated to the JWT owner', async () => {
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'owner-test-secret'
  const lookups = []
  let contextCalls = 0
  const router = createAiRouter({
    conversationModel: {
      async findOne(filter) { lookups.push(filter); return null },
    },
    async contextLoader() { contextCalls += 1; return {} },
    async responseGenerator() { return 'Should not be called.' },
  })

  try {
    const token = jwt.sign({ sub: 'userA' }, process.env.JWT_SECRET)
    const history = await invokeRoute(router, 'GET', '/conversations/:id', { token, params: { id: validConversationId } })
    assert.equal(history.statusCode, 404)

    const chat = await invokeRoute(router, 'POST', '/chat', {
      token,
      body: { message: 'Tell me about my medicine', conversationId: validConversationId },
    })
    assert.equal(chat.statusCode, 404)
    assert.deepEqual(lookups, [
      { _id: validConversationId, user: 'userA' },
      { _id: validConversationId, user: 'userA' },
    ])
    assert.equal(contextCalls, 0)
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})
