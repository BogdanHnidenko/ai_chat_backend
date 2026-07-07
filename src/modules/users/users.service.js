import db from "../../utils/DataBase.js"
import { v4 as uuidv4 } from 'uuid'

export const UsersService = {
  async getAll() {
    const { rows } = await db.query('SELECT id, name, email, created_at FROM users')
    return rows
  },

  async getById(id) {
    const { rows } = await db.query('SELECT id, name, email FROM users WHERE id = $1', [id])
    return rows[0]
  },

  async create({ name, email }) {
    const id = uuidv4()
    await db.query('INSERT INTO users (id, name, email) VALUES ($1, $2, $3)', [id, name, email])
    return { id, name, email }
  },

  async findByEmail(email) {
    const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [email])
    return rows[0]?.id ?? null
  },
}
