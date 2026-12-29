import process from 'node:process'

function isLoopbackDevelopmentOrigin(origin) {
  try {
    const url = new URL(origin)
    return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  } catch {
    return false
  }
}

export function createCorsOptions(env = process.env) {
  const allowedOrigins = (env.FRONTEND_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)
        || (env.NODE_ENV !== 'production' && isLoopbackDevelopmentOrigin(origin))) {
        callback(null, true)
        return
      }
      callback(new Error('Origin is not allowed by the MedSmart CORS policy.'))
    },
  }
}
