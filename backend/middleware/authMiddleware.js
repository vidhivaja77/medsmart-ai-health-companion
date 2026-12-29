import process from 'node:process'
import jwt from 'jsonwebtoken'

export function authMiddleware(request, response, next) {
  const authorization = request.get('Authorization') || ''
  const bearerToken = authorization.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!bearerToken) {
    return response.status(401).json({ message: 'Authentication token is required.' })
  }

  if (!process.env.JWT_SECRET) {
    console.error('Authentication failed: JWT_SECRET is not configured.')
    return response.status(500).json({ message: 'Authentication is temporarily unavailable.' })
  }

  try {
    const payload = jwt.verify(bearerToken, process.env.JWT_SECRET)
    if (typeof payload.sub !== 'string' || !payload.sub) {
      return response.status(401).json({ message: 'Invalid or expired authentication token.' })
    }

    request.userId = payload.sub
    return next()
  } catch {
    return response.status(401).json({ message: 'Invalid or expired authentication token.' })
  }
}
