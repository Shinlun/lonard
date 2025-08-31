import { EntityManager, FilterQuery } from '@mikro-orm/core'
import { Injectable, NotFoundException } from '@nestjs/common'
import { User } from '../auth/auth.entity'
import { PaginatedUserDTO, UserDTO, UserFiltering, UserPagination, UserSorting } from './contracts/users.contract'
import { userToDto } from './mappers/user.mapper'

@Injectable()
export class UserService {
  constructor(private readonly em: EntityManager) {}

  async find(pagination: UserPagination, sort?: UserSorting, filter?: UserFiltering): Promise<PaginatedUserDTO> {
    const where: FilterQuery<User> = {}
    const orderBy: Record<string, 'ASC' | 'DESC'> = { createdAt: 'DESC' }

    if (filter?.length) {
      filter.forEach((item) => {
        if (item.property === 'firstName') {
          where.firstName = { $like: `%${item.value}%` }
        }
        if (item.property === 'lastName') {
          where.lastName = { $like: `%${item.value}%` }
        }
        if (item.property === 'email') {
          where.email = { $like: `%${item.value}%` }
        }
      })
    }

    if (sort?.length) {
      sort.forEach((sortItem) => {
        if (sortItem.property !== 'firstName' && sortItem.property !== 'lastName' && sortItem.property !== 'email') {
          orderBy[sortItem.property] = sortItem.direction.toUpperCase() as
          | 'ASC'
          | 'DESC'
        }
      })
    }

    const [users, total] = await this.em.findAndCount(User, where, {
      orderBy,
      limit: pagination.pageSize,
      offset: pagination.offset,
      fields: [
        'id',
        'firstName',
        'lastName',
        'email',
        'username',
        'emailVerified',
        'role',
        'banned',
        'banReason',
        'banExpires',
        'createdAt',
        'updatedAt',
      ],
      populate: ['relations'],
    })

    return {
      data: users.map(userToDto),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: users.length === pagination.pageSize,
      },
    }
  }

  async getById(id: string): Promise<UserDTO> {
    const user = await this.em.findOne(User, { id }, { populate: ['relations'] })

    if (!user) {
      throw new NotFoundException('User not found')
    }

    return userToDto(user)
  }
}
