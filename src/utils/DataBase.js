import pg from 'pg'
import { config } from '../config/app.config.js'

const { Pool } = pg

const pool = new Pool({
  connectionString: config.db.url,
  ssl: config.nodeEnv === 'production' ? { rejectUnauthorized: false } : false,
})

export const initDB = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      created_at BIGINT NOT NULL DEFAULT extract(epoch FROM now())
    );

    CREATE TABLE IF NOT EXISTS auth_data (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT 'New Chat',
      created_at BIGINT NOT NULL DEFAULT extract(epoch FROM now()),
      updated_at BIGINT
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'user',
      content TEXT NOT NULL,
      "like" INTEGER NOT NULL DEFAULT 0,
      dislike INTEGER NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL DEFAULT extract(epoch FROM now())
    );

    CREATE TABLE IF NOT EXISTS presets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      created_at BIGINT NOT NULL DEFAULT extract(epoch FROM now())
    );
  `)
}

export default pool
