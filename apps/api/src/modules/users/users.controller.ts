import { TypedBody, TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { z } from 'zod'
import { Admin } from '../auth/auth.decorator'
import {
  BanUserDto,
  banUserSchema,
  CreateUserDto,
  createUserSchema,
  PaginatedUserDTO,
  UpdateUserDto,
  updateUserSchema,
  UserDto,
  UserFiltering,
  userFilteringSchema,
  userPaginatedSchema,
  UserPagination,
  userPaginationQuerySchema,
  userSchema,
  UserSorting,
  userSortingSchema,
} from './contracts/users.contract'
import { UsersService } from './users.service'

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @TypedRoute.Get('', userPaginatedSchema)
  async getUsers(
    @TypedQuery('pagination', userPaginationQuerySchema) pagination: UserPagination,
    @TypedQuery('sort', userSortingSchema) sort: UserSorting,
    @TypedQuery('filter', userFilteringSchema) filter: UserFiltering,
  ): Promise<PaginatedUserDTO> {
    return this.usersService.find(pagination, sort, filter)
  }

  @TypedRoute.Get(':id', userSchema)
  async getById(@TypedParam('id', z.string()) id: string): Promise<UserDto> {
    return this.usersService.getById(id)
  }

  @TypedRoute.Post('', userSchema)
  async create(@TypedBody(createUserSchema) body: CreateUserDto): Promise<UserDto> {
    const user = await this.usersService.create(body)

    return this.usersService.getById(user.id)
  }

  @TypedRoute.Patch(':id', userSchema)
  async update(@TypedParam('id', z.string()) id: string, @TypedBody(updateUserSchema) body: UpdateUserDto): Promise<UserDto> {
    const user = await this.usersService.update(id, body)

    return this.usersService.getById(user.id)
  }

  @TypedRoute.Delete(':id')
  @Admin()
  remove(@TypedParam('id', z.uuid()) id: string) {
    return this.usersService.remove(id)
  }

  @TypedRoute.Post(':id/ban', userSchema)
  @Admin()
  async ban(@TypedParam('id', z.uuid()) id: string, @TypedBody(banUserSchema) data: BanUserDto) {
    await this.usersService.ban(id, data)

    return this.usersService.getById(id)
  }

  @TypedRoute.Post(':id/unban', userSchema)
  @Admin()
  async unban(@TypedParam('id', z.uuid()) id: string) {
    await this.usersService.unban(id)

    return this.usersService.getById(id)
  }
}
