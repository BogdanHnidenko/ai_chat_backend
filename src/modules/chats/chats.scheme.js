import { z } from 'zod'

export const createChatSchema = z.object({
  title: z.string().min(1).max(255).optional(),
})

export const updateChatSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
})

export const syncChatsSchema = z.object({
  chats: z.array(z.object({
    id: z.string(),
    title: z.string().max(255).optional(),
    createdAt: z.string().optional(),
  })),
  messages: z.array(z.object({
    chatId: z.string(),
    role: z.enum(['user', 'ai']),
    content: z.string(),
    createdAt: z.string().optional(),
    like: z.boolean().optional(),
    dislike: z.boolean().optional(),
  })),
})

