import { TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { z } from 'zod'
import { PaginatedUserDTO, UserDTO, UserFiltering, userFilteringSchema, userPaginatedSchema, UserPagination, userPaginationQuerySchema, userSchema, UserSorting, userSortingSchema } from './contracts/users.contract'
import { UserService } from './users.service'

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @TypedRoute.Get('', userPaginatedSchema)
  async getUsers(
    @TypedQuery('pagination', userPaginationQuerySchema) pagination: UserPagination,
    @TypedQuery('sort', userSortingSchema) sort: UserSorting,
    @TypedQuery('filter', userFilteringSchema) filter: UserFiltering,
  ): Promise<PaginatedUserDTO> {
    return this.userService.find(pagination, sort, filter)
  }

  @TypedRoute.Get(':id', userSchema)
  async getById(@TypedParam('id', z.string()) id: string): Promise<UserDTO> {
    return this.userService.getById(id)
  }
}
