import { z } from 'zod'

export const sendMessageSchema = z.object({
  message: z.string().min(1, 'Message is required'),
})

export const streamMessageSchema = z.object({
  message: z.string().min(1, 'Message is required'),
  aiMsgId: z.string().optional(),
  isDemo: z.boolean().optional(),
})