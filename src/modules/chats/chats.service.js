import OpenAI from 'openai'
import db from '../../utils/DataBase.js'
import { v4 as uuidv4 } from 'uuid'

if (!process.env.GROQ_API_KEY) {
  throw new Error('GROQ_API_KEY is not set')
}

const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1"
})

function toChat(row) {
  if (!row) return null
  return {
    id: row.id,
    title: row.title,
    createdAt: new Date(row.created_at * 1000).toISOString(),
    updatedAt: new Date((row.updated_at ?? row.created_at) * 1000).toISOString(),
  }
}

export const ChatService = {
  async getAllChats(userId) {
    const { rows } = await db.query(
      'SELECT id, title, created_at, updated_at FROM chats WHERE user_id = $1 ORDER BY COALESCE(updated_at, created_at) DESC',
      [userId]
    )
    return rows.map(toChat)
  },

  async createChat(userId, title = 'New Chat') {
    const id = uuidv4()
    await db.query('INSERT INTO chats (id, user_id, title) VALUES ($1, $2, $3)', [id, userId, title])
    return toChat({ id, title, created_at: Math.floor(Date.now() / 1000), updated_at: Math.floor(Date.now() / 1000) })
  },

  async getChatById(chatId, userId) {
    const { rows } = await db.query('SELECT * FROM chats WHERE id = $1 AND user_id = $2', [chatId, userId])
    return rows[0]
  },

  async getChatWithMessages(chatId, userId) {
    const chat = await this.getChatById(chatId, userId)
    if (!chat) return null
    const { rows: messages } = await db.query('SELECT id, role, content, created_at FROM messages WHERE chat_id = $1 ORDER BY created_at ASC', [chatId])
    return { ...toChat(chat), messages }
  },

  async syncChats(userId, chats, messages) {
    const toUnixSeconds = (iso) => iso ? Math.floor(new Date(iso).getTime() / 1000) : Math.floor(Date.now() / 1000)
    const toDbRole = (role) => role === 'ai' ? 'assistant' : 'user'

    const pgClient = await db.connect()
    try {
      await pgClient.query('BEGIN')
      for (const chat of chats) {
        await pgClient.query(
          'INSERT INTO chats (id, user_id, title, created_at) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING',
          [chat.id, userId, chat.title ?? 'New Chat', toUnixSeconds(chat.createdAt)]
        )
      }
      for (const msg of messages) {
        await pgClient.query(
          'INSERT INTO messages (id, chat_id, role, content, "like", dislike, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING',
          [uuidv4(), msg.chatId, toDbRole(msg.role), msg.content, msg.like ? 1 : 0, msg.dislike ? 1 : 0, toUnixSeconds(msg.createdAt)]
        )
      }
      await pgClient.query('COMMIT')
    } catch (err) {
      await pgClient.query('ROLLBACK')
      throw err
    } finally {
      pgClient.release()
    }

    return { synced: { chats: chats.length, messages: messages.length } }
  },

  async updateChatTitle(chatId, userId, title) {
    const now = Math.floor(Date.now() / 1000)
    const result = await db.query('UPDATE chats SET title = $1, updated_at = $2 WHERE id = $3 AND user_id = $4', [title, now, chatId, userId])
    if (result.rowCount === 0) return { id: chatId, isActive: false }
    return { id: chatId, isActive: true }
  },

  async touchChat(chatId) {
    const now = Math.floor(Date.now() / 1000)
    await db.query('UPDATE chats SET updated_at = $1 WHERE id = $2', [now, chatId])
  },

  async deleteChat(chatId, userId) {
    await db.query('DELETE FROM chats WHERE id = $1 AND user_id = $2', [chatId, userId])
    return {}
  },

  async generateTitle(messages) {
    const conversation = messages.map(m => `${m.role}: ${m.content}`).join('\n')

    const response = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: "Generate a short chat title (3-6 words max) based on the conversation below. Reply with ONLY the title, no quotes, no punctuation at the end. Tittle should be Ukrainian language."
        },
        { role: "user", content: conversation }
      ],
      temperature: 0.7,
      max_completion_tokens: 20,
    })
    return response.choices[0]?.message?.content?.trim() || 'New Chat'
  },

  async createTitle(chatId, userId) {
    const { rows: messages } = await db.query(
      'SELECT role, content FROM messages WHERE chat_id = $1 ORDER BY created_at ASC LIMIT 2',
      [chatId]
    )
    if (messages.length === 0) return null

    const title = await this.generateTitle(messages)
    const now = Math.floor(Date.now() / 1000)
    const result = await db.query('UPDATE chats SET title = $1, updated_at = $2 WHERE id = $3 AND user_id = $4', [title, now, chatId, userId])
    if (result.rowCount === 0) return null
    return { id: chatId, title }
  },
}
