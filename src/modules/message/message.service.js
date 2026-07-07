import OpenAI from 'openai'
import db from "../../utils/DataBase.js"
import { v4 as uuidv4 } from 'uuid'

const MAX_HISTORY_TOKENS = 3000

function estimateTokens(messages) {
  return messages.reduce((acc, m) => acc + Math.ceil(m.content.length / 4), 0)
}

function trimHistory(history) {
  while (history.length > 1 && estimateTokens(history) > MAX_HISTORY_TOKENS) {
    history.splice(0, 2)
  }
  return history
}

if (!process.env.GROQ_API_KEY) {
  throw new Error('GROQ_API_KEY is not set')
}

const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1"
})

function toFrontendRole(role) {
  return role === 'assistant' ? 'ai' : role
}

export const MessageService = {
  async getMessages(chatId) {
    const { rows } = await db.query(
      'SELECT id, role, content, created_at as timestamp, "like", dislike FROM messages WHERE chat_id = $1 ORDER BY created_at ASC',
      [chatId]
    )
    return rows.map(m => ({
      ...m,
      role: toFrontendRole(m.role),
      timestamp: new Date(m.timestamp * 1000).toISOString(),
      like: !!m.like,
      dislike: !!m.dislike,
    }))
  },

  async react(chatId, messageId, like, dislike) {
    await db.query('UPDATE messages SET "like" = $1, dislike = $2 WHERE id = $3 AND chat_id = $4', [like ? 1 : 0, dislike ? 1 : 0, messageId, chatId])
    return { ok: true }
  },

  async hasPendingAiMessage(chatId, aiMsgId) {
    const { rows } = await db.query('SELECT id FROM messages WHERE id = $1 AND chat_id = $2 AND role = $3', [aiMsgId, chatId, 'assistant'])
    return !!rows[0]
  },

  async *sendMes(chatId, message, isDemo = false, aiMsgId = null) {
    const history = isDemo
      ? []
      : (await db.query('SELECT role, content FROM messages WHERE chat_id = $1 AND id != $2 ORDER BY created_at ASC', [chatId, aiMsgId])).rows
    const trimmedHistory = trimHistory([...history])

    const messages = [
      ...trimmedHistory,
      { role: "user", content: message },
    ]

    aiMsgId = aiMsgId || uuidv4()

    const stream = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages,
      stream: true,
      temperature: 0.5,
      top_p: 1,
      max_completion_tokens: 1024,
    })

    const UPDATE_EVERY_N_CHUNKS = 15
    let fullResponse = ""
    let chunkCount = 0
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content || ""
      fullResponse += text
      chunkCount++
      yield { chunk: text, aiMsgId }

      if (!isDemo && text && chunkCount % UPDATE_EVERY_N_CHUNKS === 0) {
        await db.query('UPDATE messages SET content = $1 WHERE id = $2', [fullResponse, aiMsgId])
      }
    }

    if (!isDemo) {
      await db.query('UPDATE messages SET content = $1 WHERE id = $2', [fullResponse, aiMsgId])
      await db.query('UPDATE chats SET updated_at = extract(epoch FROM now()) WHERE id = $1', [chatId])
    }
  },

  async createMessages(chatId, message) {
    const userMsgId = uuidv4()
    const aiMsgId = uuidv4()
    const now = Math.floor(Date.now() / 1000)

    await db.query('INSERT INTO messages (id, chat_id, role, content, created_at) VALUES ($1, $2, $3, $4, $5)', [userMsgId, chatId, 'user', message, now])
    await db.query('INSERT INTO messages (id, chat_id, role, content, created_at) VALUES ($1, $2, $3, $4, $5)', [aiMsgId, chatId, 'assistant', '', now])

    const isoNow = new Date(now * 1000).toISOString()
    return [
      { id: userMsgId, role: 'user', content: message, timestamp: isoNow, like: false, dislike: false },
      { id: aiMsgId, role: 'ai', content: '', timestamp: isoNow, like: false, dislike: false, isTyping: true },
    ]
  },
}
