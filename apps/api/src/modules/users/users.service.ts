import { randomUUID } from 'node:crypto'
import { EntityManager, FilterQuery } from '@mikro-orm/core'
import { Injectable, NotFoundException } from '@nestjs/common'
import { Account, Session, User } from '../auth/auth.entity'
import { AuthService } from '../auth/auth.service'
import { RelationsService } from '../relations/relations.service'
import { BanUserDto, CreateUserDto, PaginatedUserDTO, UpdateUserDto, UserDto, UserFiltering, UserPagination, UserSorting } from './contracts/users.contract'
import { userToDto } from './mappers/users.mapper'

const userPopulate = [
  'incomingRelations',
  'incomingRelations.user1',
  'incomingRelations.user2',
  'outgoingRelations',
  'outgoingRelations.user1',
  'outgoingRelations.user2',
] as const

@Injectable()
export class UsersService {
  constructor(
    private readonly em: EntityManager,
    private readonly authService: AuthService,
    private readonly relationsService: RelationsService,
  ) {}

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
        'name',
        'firstName',
        'lastName',
        'email',
        'username',
        'displayUsername',
        'emailVerified',
        'role',
        'banned',
        'banReason',
        'banExpires',
        'createdAt',
        'updatedAt',
        'relations',
      ],
      populate: userPopulate,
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

  async getById(id: string): Promise<UserDto> {
    const user = await this.em.findOne(User, { id }, {
      populate: userPopulate,
    })

    if (!user) {
      throw new NotFoundException('User not found')
    }

    return userToDto(user)
  }

  async create(data: CreateUserDto): Promise<User> {
    const { user } = await this.authService.api.createUser({
      body: {
        name: `${data.firstName} ${data.lastName}`,
        email: data.email ?? `${randomUUID()}@lonard.org`,
        password: data.password,
        role: data.role as 'admin' | 'user',
      },
    })

    return this.update(user.id, {
      firstName: data.firstName,
      lastName: data.lastName,
      username: data.username,
      relations: data.relations,
    })
  }

  async update(id: string, data: UpdateUserDto): Promise<User> {
    const user = await this.em.findOne(User, { id })

    if (!user) {
      throw new NotFoundException('User not found')
    }

    const { relations, ...payload } = data

    this.em.assign(user, payload)

    if (relations) {
      await Promise.all(relations.map(relation => this.relationsService.create({
        ...relation,
        user1Id: user.id,
        user2Id: relation.userId,
      })))
    }

    await this.em.flush()

    return user
  }

  async remove(id: string): Promise<void> {
    await this.em.transactional(async (em) => {
      const account = await em.findOne(Account, { user: { id } }, { populate: ['user'] })

      const user = account?.user

      const sessions = await em.find(Session, { user: { id } })

      if (sessions.length) {
        await Promise.all(sessions.map(async session => em.removeAndFlush(session)))
      }

      if (account) {
        await em.removeAndFlush(account)
      }

      if (user) {
        await em.removeAndFlush(user)
      }
    })
  }

  async ban(id: string, data: BanUserDto): Promise<void> {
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
