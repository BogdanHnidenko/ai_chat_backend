import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import db from "../../utils/DataBase.js"
import { config } from '../../config/app.config.js'
import { AppError } from '../../utils/AppError.js'
import { UsersService } from "../users/users.service.js"

const signToken = (payload) =>
  jwt.sign(payload, config.jwtSecret, { expiresIn: '7d' })

export const authService = {
  async register({ name, email, password }) {
    const existingId = await UsersService.findByEmail(email)
    if (existingId) throw new AppError('Email already in use', 409)

    const user = await UsersService.create({ name, email })
    const passwordHash = await bcrypt.hash(password, 10)

    await db.query('INSERT INTO auth_data (user_id, email, password_hash) VALUES ($1, $2, $3)', [user.id, email, passwordHash])

    const token = signToken({ id: user.id, email: user.email })
    return { token, userId: user.id }
  },

  async login({ email, password }) {
    const userId = await UsersService.findByEmail(email)
    if (!userId) throw new AppError('user_not_found', 401)

    const { rows } = await db.query('SELECT password_hash FROM auth_data WHERE user_id = $1', [userId])
    const authRow = rows[0]
    if (!authRow) throw new AppError('user_not_found', 401)

    const isMatch = await bcrypt.compare(password, authRow.password_hash)
    if (!isMatch) throw new AppError('invalid_credentials', 401)

    const user = await UsersService.getById(userId)
    const token = signToken({ id: user.id, email: user.email })
    return { token, userId: user.id }
  },
}
