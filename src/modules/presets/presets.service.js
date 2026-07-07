import db from "../../utils/DataBase.js"
import { v4 as uuidv4 } from 'uuid'

export const PresetsService = {
  async getAllByUser(userId) {
    const { rows } = await db.query('SELECT id, name, description FROM presets WHERE user_id = $1 ORDER BY name ASC', [userId])
    return rows
  },

  async create(userId, name, description = null) {
    const id = uuidv4()
    await db.query('INSERT INTO presets (id, user_id, name, description) VALUES ($1, $2, $3, $4)', [id, userId, name, description])
    return { id, name, description }
  },

  async update(id, userId, { name, description }) {
    const result = await db.query('UPDATE presets SET name = COALESCE($1, name), description = COALESCE($2, description) WHERE id = $3 AND user_id = $4', [name ?? null, description ?? null, id, userId])
    return result.rowCount > 0
  },

  async delete(id, userId) {
    const result = await db.query('DELETE FROM presets WHERE id = $1 AND user_id = $2', [id, userId])
    return result.rowCount > 0
  },
}
