import { EntityManager } from '@mikro-orm/postgresql'
import { Injectable, NotFoundException } from '@nestjs/common'
import { User } from '../auth/auth.entity'
import { BanAuthUserDto, UpdateUserEmailPreferencesDto, UpdateUserUiPreferencesDto } from '../auth/contracts/auth.contract'

@Injectable()
export class UsersService {
  constructor(private readonly em: EntityManager) {}

  async getUiPreferences(userId: string) {
    const user = await this.em.findOne(User, userId)

    return user?.uiPreferences
  }

  async updateUiPreferences(userId: string, data: UpdateUserUiPreferencesDto) {
    const user = await this.em.findOne(User, userId)

    if (!user) {
      throw new NotFoundException('User not found')
    }

    this.em.assign(user, {
      uiPreferences: {
        theme: data.theme || user.uiPreferences.theme,
        language: data.language || user.uiPreferences.language,
        primaryColor: data.primaryColor || user.uiPreferences.primaryColor,
      },
    })

    await this.em.flush()

    return user
  }

  async getEmailPreferences(userId: string) {
    const user = await this.em.findOne(User, userId)

    return user?.emailPreferences
  }

  async updateEmailPreferences(userId: string, data: UpdateUserEmailPreferencesDto) {
    const user = await this.em.findOne(User, userId)

    if (!user) {
      throw new NotFoundException('User not found')
    }

    this.em.assign(user, {
      emailPreferences: {
        newContent: data.newContent ?? user.emailPreferences.newContent,
        eventsReminders: data.eventsReminders ?? user.emailPreferences.eventsReminders,
        recaps: data.recaps ?? user.emailPreferences.recaps,
      },
    })

    await this.em.flush()

    return user
  }

  async ban(id: string, data: BanAuthUserDto): Promise<void> {
    const user = await this.em.findOne(User, { id })

    if (!user) {
      throw new NotFoundException('User not found')
    }

    this.em.assign(user, {
      banned: true,
      banReason: data.banReason,
      banExpires: data.banExpires,
    })

    await this.em.flush()
  }

  async unban(id: string): Promise<void> {
    const user = await this.em.findOne(User, { id })

    if (!user) {
      throw new NotFoundException('User not found')
    }

    this.em.assign(user, {
      banned: false,
      banReason: null,
      banExpires: null,
    })

    await this.em.flush()
  }
}
