import { EntityManager } from '@mikro-orm/postgresql'
import { Injectable, NotFoundException } from '@nestjs/common'
import { CompletedTours, User } from '../auth/auth.entity'
import { BanAuthUserDto, TourId, UpdateUserEmailPreferencesDto, UpdateUserUiPreferencesDto, UserPreferencesDto } from '../auth/contracts/auth.contract'

@Injectable()
export class UsersService {
  constructor(private readonly em: EntityManager) {}

  async getPreferences(userId: string): Promise<UserPreferencesDto> {
    const user = await this.em.findOne(User, userId)

    if (!user) {
      throw new NotFoundException('User not found')
    }

    return {
      userId: user.id,
      uiPreferences: user.uiPreferences,
      emailPreferences: user.emailPreferences,
      completedTours: user.completedTours,
    }
  }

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

  /**
   * Marks a tour as completed. The key is merged in the database (jsonb `||`),
   * never read-modify-write, so concurrent completions do not erase each other.
   * Idempotent: an existing completion date is kept.
   */
  async completeTour(userId: string, tourId: TourId): Promise<CompletedTours> {
    const rows = await this.em.getConnection().execute<{ completed_tours: CompletedTours }[]>(
      `update auth_user set completed_tours = jsonb_build_object(?::text, ?::text) || completed_tours where id = ? returning completed_tours`,
      [tourId, new Date().toISOString(), userId],
    )

    if (!rows[0]) {
      throw new NotFoundException('User not found')
    }

    return rows[0].completed_tours
  }

  async resetTours(userId: string): Promise<CompletedTours> {
    const rows = await this.em.getConnection().execute<{ completed_tours: CompletedTours }[]>(
      `update auth_user set completed_tours = '{}'::jsonb where id = ? returning completed_tours`,
      [userId],
    )

    if (!rows[0]) {
      throw new NotFoundException('User not found')
    }

    return rows[0].completed_tours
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
