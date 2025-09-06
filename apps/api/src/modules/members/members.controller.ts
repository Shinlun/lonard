import { TypedBody, TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { z } from 'zod'
import { Admin, CurrentMember, Session } from '../auth/auth.decorator'
import { BanAuthUserDto, banAuthUserSchema } from '../auth/contracts/auth.contract'
import {
  CreateMemberDto,
  createMemberSchema,
  MemberDto,
  MemberFiltering,
  memberFilteringSchema,
  memberPaginatedSchema,
  MemberPagination,
  memberPaginationQuerySchema,
  memberSchema,
  MemberSorting,
  memberSortingSchema,
  PaginatedMemberDTO,
  UpdateMemberDto,
  updateMemberSchema,
  UpdateMemberUiPreferencesDto,
  updateMemberUiPreferencesSchema,
} from './contracts/members.contract'
import { MembersService } from './members.service'

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @TypedRoute.Get('', memberPaginatedSchema)
  async getUsers(
    @TypedQuery('pagination', memberPaginationQuerySchema) pagination: MemberPagination,
    @TypedQuery('sort', memberSortingSchema) sort: MemberSorting,
    @TypedQuery('filter', memberFilteringSchema) filter: MemberFiltering,
  ): Promise<PaginatedMemberDTO> {
    return this.membersService.find(pagination, sort, filter)
  }

  @TypedRoute.Get('me', memberSchema)
  @CurrentMember()
  async getMe(@Session() session: LoggedInBetterAuthSession): Promise<MemberDto> {
    return this.membersService.getById(session.user.member!.id)
  }

  @TypedRoute.Get(':id', memberSchema)
  async getById(@TypedParam('id', z.string()) id: string): Promise<MemberDto> {
    return this.membersService.getById(id)
  }

  @TypedRoute.Post('', memberSchema)
  async create(@TypedBody(createMemberSchema) body: CreateMemberDto): Promise<MemberDto> {
    const member = await this.membersService.create(body)

    return this.membersService.getById(member.id)
  }

  @TypedRoute.Patch(':id', memberSchema)
  async update(@TypedParam('id', z.string()) id: string, @TypedBody(updateMemberSchema) body: UpdateMemberDto): Promise<MemberDto> {
    const member = await this.membersService.update(id, body)

    return this.membersService.getById(member.id)
  }

  @TypedRoute.Patch('/me/ui-preferences', memberSchema)
  @CurrentMember()
  async updateUiPreferences(
    @TypedBody(updateMemberUiPreferencesSchema)
    body: UpdateMemberUiPreferencesDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<MemberDto> {
    const member = await this.membersService.updateUiPreferences(session.user.member!.id, body)

    return this.membersService.getById(member.id)
  }

  @TypedRoute.Delete(':id')
  @Admin()
  remove(@TypedParam('id', z.uuid()) id: string) {
    return this.membersService.remove(id)
  }

  @TypedRoute.Post(':id/ban', memberSchema)
  @Admin()
  async ban(@TypedParam('id', z.uuid()) id: string, @TypedBody(banAuthUserSchema) data: BanAuthUserDto) {
    await this.membersService.ban(id, data)

    return this.membersService.getById(id)
  }

  @TypedRoute.Post(':id/unban', memberSchema)
  @Admin()
  async unban(@TypedParam('id', z.uuid()) id: string) {
    await this.membersService.unban(id)

    return this.membersService.getById(id)
  }
}
