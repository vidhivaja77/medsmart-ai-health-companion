import test from 'node:test'
import assert from 'node:assert/strict'
import process from 'node:process'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import authRoutes from './authRoutes.js'
import User from '../models/User.js'

test('password change requires JWT auth and updates only the token owner using a hash', async () => {
  const previousSecret = process.env.JWT_SECRET
  const originalFindById = User.findById
  const originalFindOneAndUpdate = User.findOneAndUpdate
  process.env.JWT_SECRET = 'password-route-test-secret'
  const storedHash = await bcrypt.hash('current-password', 4)
  const writes = []
  User.findById = async (userId) => {
    assert.equal(userId, 'owner-from-jwt')
    return { password: storedHash }
  }
  User.findOneAndUpdate = (...args) => {
    writes.push(args)
    return { select: () => Promise.resolve({ id: 'owner-from-jwt' }) }
  }

  try {
    const route = authRoutes.stack.find((layer) => layer.route?.path === '/change-password')?.route
    assert.ok(route)
    assert.equal(route.stack[0].handle.name, 'authMiddleware')
    const invoke = async (token, includeSpoofedUserId = false) => {
      const request = {
        body: { currentPassword: 'current-password', newPassword: 'new-password-value', ...(includeSpoofedUserId ? { userId: 'attacker-id' } : {}) },
        get(name) { return name.toLowerCase() === 'authorization' && token ? `Bearer ${token}` : '' },
      }
      const response = {
        statusCode: 200,
        status(code) { this.statusCode = code; return this },
        json(payload) { this.payload = payload; return this },
      }
      const [auth, handler] = route.stack.map((layer) => layer.handle)
      await new Promise((resolve, reject) => {
        const next = () => Promise.resolve(handler(request, response)).then(resolve, reject)
        const result = auth(request, response, next)
        if (response.payload) resolve()
        else if (result?.then) result.then(resolve, reject)
      })
      return response
    }

    const unauthorized = await invoke('')
    assert.equal(unauthorized.statusCode, 401)
    assert.equal(writes.length, 0)

    const token = jwt.sign({ sub: 'owner-from-jwt' }, process.env.JWT_SECRET)
    const spoofedOwner = await invoke(token, true)
    assert.equal(spoofedOwner.statusCode, 400)
    assert.equal(writes.length, 0)

    const response = await invoke(token)
    assert.equal(response.statusCode, 200)
    assert.equal(writes[0][0]._id, 'owner-from-jwt')
    assert.notEqual(writes[0][1].$set.password, 'new-password-value')
    assert.equal(await bcrypt.compare('new-password-value', writes[0][1].$set.password), true)
  } finally {
    User.findById = originalFindById
    User.findOneAndUpdate = originalFindOneAndUpdate
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})
