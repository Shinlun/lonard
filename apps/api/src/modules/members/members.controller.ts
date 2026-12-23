import { FilteringParams, PaginationParams, SortingParams, TypedBody, TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, ForbiddenException, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { z } from 'zod'
import { Manager } from '../auth/auth.decorator'
import { Role } from '../auth/auth.entity'
import { PaginatedPostDto, postPaginatedSchema, PostPagination, postPaginationQuerySchema } from '../posts/contracts/posts.contracts'
import {
  CreateMemberDto,
  createMemberSchema,
  GenealogyTreeDto,
  genealogyTreeItemSchema,
  MemberDto,
  MemberFiltering,
  memberFilteringSchema,
  memberPaginatedSchema,
  MemberPagination,
  memberPaginationQuerySchema,
  memberSchema,
  MemberSorting,
  memberSortingSchema,
  MembersStatsDto,
  membersStatsSchema,
  PaginatedMemberDto,
  UpdateMemberDto,
  updateMemberSchema,
} from './contracts/members.contract'
import { MembersService } from './members.service'

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @TypedRoute.Get('stats', membersStatsSchema)
  async getStats(): Promise<MembersStatsDto> {
    return this.membersService.getStats()
  }

  @TypedRoute.Get('', memberPaginatedSchema)
  async getUsers(
    @PaginationParams(memberPaginationQuerySchema) pagination: MemberPagination,
    @SortingParams(memberSortingSchema) sort: MemberSorting,
    @FilteringParams(memberFilteringSchema) filter: MemberFiltering,
  ): Promise<PaginatedMemberDto> {
    return this.membersService.find(pagination, sort, filter)
  }

  @TypedRoute.Get('search', memberPaginatedSchema)
  async search(
    @PaginationParams(memberPaginationQuerySchema) pagination: MemberPagination,
    @SortingParams(memberSortingSchema) sort: MemberSorting,
    @TypedQuery('search', z.string()) search: string,
    @TypedQuery('hasAccount', z.coerce.boolean().optional()) hasAccount?: boolean,
  ): Promise<PaginatedMemberDto> {
    return this.membersService.search(pagination, sort, search, hasAccount)
  }

  @TypedRoute.Get(':id', memberSchema)
  async getById(@TypedParam('id', z.string()) id: string): Promise<MemberDto> {
    return this.membersService.getById(id, true)
  }

  @TypedRoute.Get(':id/posts', postPaginatedSchema)
  async getPosts(
    @TypedParam('id', z.uuid()) id: string,
    @PaginationParams(postPaginationQuerySchema) pagination: PostPagination,
  ): Promise<PaginatedPostDto> {
    return this.membersService.getPosts(id, pagination)
  }

  @TypedRoute.Get(':id/genealogy-tree', z.array(genealogyTreeItemSchema))
  async getGenealogyTree(@TypedParam('id', z.string()) id: string): Promise<GenealogyTreeDto> {
    return this.membersService.getGenealogyTree(id)
  }

  @TypedRoute.Post('', memberSchema)
  async create(
    @TypedBody(createMemberSchema) body: CreateMemberDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<MemberDto> {
    this.checkAccountRole(body, session)

    const member = await this.membersService.create({
      ...body,
      createdBy: session.user.id,
    })

    return this.membersService.getById(member.id)
  }

  @TypedRoute.Patch(':id', memberSchema)
  @Manager({ source: 'params', key: 'id' })
  async update(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updateMemberSchema) body: UpdateMemberDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<MemberDto> {
    this.checkAccountRole(body, session)

    const member = await this.membersService.update(id, body)

    return this.membersService.getById(member.id)
  }

  @TypedRoute.Delete(':id')
  @Manager({ source: 'params', key: 'id' })
  remove(@TypedParam('id', z.uuid()) id: string) {
    return this.membersService.remove(id)
  }

  /** Only admins can give an account a role other than the default one. */
  private checkAccountRole({ authUser }: UpdateMemberDto, session: LoggedInBetterAuthSession): void {
    const role = authUser?.role ?? Role.USER

    if (role !== Role.USER && session.user.role !== Role.ADMIN) {
      throw new ForbiddenException('ADMIN_ROLE_REQUIRED')
    }
  }
}
