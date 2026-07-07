import { MessageService } from './message.service.js'
import { ChatService } from '../chats/chats.service.js'
import { catchAsync } from '../../utils/catchAsync.js'
import { initSSE, sendSSEEvent } from '../../utils/sse.js'
import db from '../../utils/DataBase.js'

export const getMessages = catchAsync(async (req, res) => {
  const { chatId } = req.params
  const userId = req._user_.id

  const chat = await ChatService.getChatById(chatId, userId)
  if (!chat) {
    res.status(404).json({ status: 'error', error: 'Chat not found' })
    return
  }

  const messages = await MessageService.getMessages(chatId)
  res.success(messages)
})

export const createMessages = catchAsync(async (req, res) => {
  const { chatId } = req.params
  const userId = req._user_.id
  const { message } = req.body

  const chat = await ChatService.getChatById(chatId, userId)
  if (!chat) {
    res.status(404).json({ status: 'error', error: 'Chat not found' })
    return
  }
  const messages = await MessageService.createMessages(chatId, message)
  res.success(messages, 201)
})

export const streamMessage = catchAsync(async (req, res) => {
  const { chatId } = req.params
  const userId = req._user_?.id
  const { message, isDemo, aiMsgId } = req.body

  if (!isDemo) {
    const chat = await ChatService.getChatById(chatId, userId)
    if (!chat) {
      res.status(404).json({ status: 'error', error: 'Chat not found' })
      return
    }
    if (!aiMsgId || !(await MessageService.hasPendingAiMessage(chatId, aiMsgId))) {
      res.status(404).json({ status: 'error', error: 'AI message not found' })
      return
    }
  }

  initSSE(res)

  for await (const { chunk } of MessageService.sendMes(chatId, message, isDemo, aiMsgId)) {
    if (chunk) sendSSEEvent({ res, data: chunk })
  }

  // Generate title after first exchange (user + ai = 2 messages)
  const { rows } = await db.query('SELECT COUNT(*) as count FROM messages WHERE chat_id = $1', [chatId])
  const messageCount = Number(rows[0]?.count ?? 0)
  if (messageCount <= 2 && !isDemo && userId) {
    try {
      const result = await ChatService.createTitle(chatId, userId)
      if (result) sendSSEEvent({ res, data: JSON.stringify({ __type: 'title', title: result.title }) })
    } catch (_) {
      // title generation is best-effort
    }
  }

  res.end()
})

export const reactToMessage = catchAsync(async (req, res) => {
  const { chatId, messageId } = req.params
  const userId = req._user_.id
  const { like, dislike } = req.body

  const chat = await ChatService.getChatById(chatId, userId)
  if (!chat) {
    res.status(404).json({ status: 'error', error: 'Chat not found' })
    return
  }

  const result = await MessageService.react(chatId, messageId, like, dislike)
  res.success(result)
})
