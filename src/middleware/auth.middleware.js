import jwt from 'jsonwebtoken'
import { config } from '../config/app.config.js'
import { AppError } from '../utils/AppError.js'

const PUBLIC_ROUTES = [
  { method: 'POST', path: '/api/auth/register' },
  { method: 'POST', path: '/api/auth/login' },
]

export const authMiddleware = (req, res, next) => {
  const isPublic = PUBLIC_ROUTES.some(
    route => route.method === req.method && route.path === req.path
  )
  if (isPublic) return next()

  // Stream route allows guests (isDemo flag in body) — try to attach the user when a token is present
  if (req.method === 'POST' && req.path.endsWith('/stream')) {
    const token = req.headers.authorization
    if (!token) return next()
    try {
      req._user_ = jwt.verify(token, config.jwtSecret)
    } catch {
      // ignore invalid token on stream route, treated as guest
    }
    return next()
  }

  const token = req.headers.authorization
  const userId = req.query?.userId
  if (!token || !userId) {
    return next(new AppError('no auth', 401))
  }

  try {
    const decodedUser = jwt.verify(token, config.jwtSecret)
    if (decodedUser.id !== userId) return next(new AppError('no auth', 401))
    req._user_ = decodedUser
    next()
  } catch {
    next(new AppError('no auth', 401))
  }
}
