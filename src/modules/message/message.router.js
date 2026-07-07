import { Router } from 'express'
import { getMessages, createMessages, streamMessage, reactToMessage } from './message.controller.js'
import { validate } from '../../middleware/validate.middleware.js'
import { sendMessageSchema, streamMessageSchema } from './message.scheme.js'

const router = Router()

// GET  /api/message/:chatId            — load messages for a chat
router.get('/:chatId', getMessages)

// POST /api/message/:chatId            — create user+ai message placeholders (non-guest)
router.post('/:chatId', validate(sendMessageSchema), createMessages)

// POST /api/message/:chatId/stream     — SSE stream AI response
router.post('/:chatId/stream', validate(streamMessageSchema), streamMessage)

// PATCH /api/message/:chatId/:messageId/react — like / dislike
router.patch('/:chatId/:messageId/react', reactToMessage)

export default router
