import { UsersService } from '../users/users.service.js'
import { AppError } from '../../utils/AppError.js'
import { ChatService } from '../chats/chats.service.js'
import { PresetsService } from '../presets/presets.service.js'

export const GetStartService = {
  async getAllData(id) {
    const user = await UsersService.getById(id)
    if (!user) throw new AppError('User not found', 404)
    const chats = await ChatService.getAllChats(id)
    const presets = await PresetsService.getAllByUser(id)

    return { user, chats, presets }
  },
}
