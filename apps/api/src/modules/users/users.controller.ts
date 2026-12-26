import { TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, NotFoundException, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { z } from 'zod'
import { Admin, CurrentUser } from '../auth/auth.decorator'
import { UiPreferences } from '../auth/auth.entity'
import { BanAuthUserDto, banAuthUserSchema, completedToursSchema, TourId, tourIdSchema, uiPreferencesSchema, UpdateUserEmailPreferencesDto, updateUserEmailPreferencesSchema, UpdateUserUiPreferencesDto, updateUserUiPreferencesSchema, userPreferencesSchema } from '../auth/contracts/auth.contract'
import { UsersService } from './users.service'

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @TypedRoute.Get('me/preferences', userPreferencesSchema)
  getPreferences(@Session() session: LoggedInBetterAuthSession) {
    return this.usersService.getPreferences(session.user.id)
  }

  @TypedRoute.Get('me/ui-preferences', uiPreferencesSchema)
  getUiPreferences(@Session() session: LoggedInBetterAuthSession): UiPreferences {
    if (!session.user.uiPreferences) {
      throw new NotFoundException('NO_UI_PREFERENCES')
    }

    return session.user.uiPreferences
  }

  @TypedRoute.Post('me/tours/:tourId/complete', completedToursSchema)
  completeTour(
    @Session() session: LoggedInBetterAuthSession,
    @TypedParam('tourId', tourIdSchema) tourId: TourId,
  ) {
    return this.usersService.completeTour(session.user.id, tourId)
  }

  @TypedRoute.Delete('me/tours', completedToursSchema)
  resetTours(@Session() session: LoggedInBetterAuthSession) {
    return this.usersService.resetTours(session.user.id)
  }

  @TypedRoute.Post(':id/ban')
  @Admin()
  async ban(@TypedParam('id', z.uuid()) id: string, @TypedBody(banAuthUserSchema) data: BanAuthUserDto) {
    return this.usersService.ban(id, data)
  }

  @TypedRoute.Post(':id/unban')
  @Admin()
  async unban(@TypedParam('id', z.uuid()) id: string) {
    return this.usersService.unban(id)
  }

  @TypedRoute.Patch(':id/ui-preferences')
  @CurrentUser({ source: 'params', key: 'id' })
  async updateUiPreferences(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updateUserUiPreferencesSchema) data: UpdateUserUiPreferencesDto,
  ) {
    return this.usersService.updateUiPreferences(id, data)
  }

  @TypedRoute.Patch(':id/email-preferences')
  @CurrentUser({ source: 'params', key: 'id' })
  async updateEmailPreferences(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updateUserEmailPreferencesSchema) data: UpdateUserEmailPreferencesDto,
  ) {
    return this.usersService.updateEmailPreferences(id, data)
  }
}
