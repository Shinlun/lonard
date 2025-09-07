import { randomUUID } from 'node:crypto'
import { EntityManager, FilterQuery } from '@mikro-orm/core'
import { Injectable, NotFoundException } from '@nestjs/common'
import { Account, Session, User } from '../auth/auth.entity'
import { AuthService } from '../auth/auth.service'
import { MediaService } from '../media/media.service'
import { Relation, RelationType } from '../relations/relations.entity'
import { RelationsService } from '../relations/relations.service'
import { UsersService } from '../users/users.service'
import { CreateMemberDto, MemberDto, MemberFiltering, MemberPagination, MemberSorting, MemberStatsDto, PaginatedMemberDTO, UpdateMemberDto } from './contracts/members.contract'
import { memberToDto } from './mappers/users.mapper'
import { Member } from './members.entity'

const memberPopulate = [
  'authUser',
  'incomingRelations',
  'incomingRelations.member1',
  'incomingRelations.member2',
  'outgoingRelations',
  'outgoingRelations.member1',
  'outgoingRelations.member2',
  'avatar',
] as const

@Injectable()
export class MembersService {
  constructor(
    private readonly em: EntityManager,
    private readonly authService: AuthService,
    private readonly relationsService: RelationsService,
    private readonly mediaService: MediaService,
    private readonly usersService: UsersService,
  ) {}

  async find(pagination: MemberPagination, sort?: MemberSorting, filter?: MemberFiltering): Promise<PaginatedMemberDTO> {
    const where: FilterQuery<Member> = {}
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
          where.authUser = {
            email: { $like: `%${item.value}%` },
          }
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

    const [members, total] = await this.em.findAndCount(Member, where, {
      orderBy,
      limit: pagination.pageSize,
      offset: pagination.offset,
      fields: [
        'id',
        'firstName',
        'lastName',
        'maidenName',
        'nickname',
        'gender',
        'birthDate',
        'deathDate',
        'authUser',
        'relations',
        'avatar',
        'media',
        'createdAt',
        'updatedAt',
      ],
      populate: memberPopulate,
    })

    return {
      data: await Promise.all(members.map(async member => memberToDto(member, member.avatar ? await this.mediaService.getFileUrl(member.avatar.id) : undefined))),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: members.length === pagination.pageSize,
      },
    }
  }

  async getById(id: string): Promise<MemberDto> {
    const member = await this.em.findOne(Member, { id }, {
      populate: memberPopulate,
    })

    if (!member) {
      throw new NotFoundException('Member not found')
    }

    return memberToDto(member, member.avatar ? await this.mediaService.getFileUrl(member.avatar.id) : undefined)
  }

  async create(data: CreateMemberDto): Promise<Member> {
    const member = this.em.create(Member, {
      firstName: data.firstName,
      lastName: data.lastName,
      gender: data.gender,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await this.em.persistAndFlush(member)

    if (data.authUser) {
      const { user } = await this.authService.api.createUser({
        body: {
          name: `${data.firstName} ${data.lastName}`,
          email: data.authUser.email ?? `${randomUUID()}@lonard.org`,
          password: data.authUser.password,
          role: data.authUser.role as 'admin' | 'user',
        },
      })

      this.usersService.updateUiPreferences(user.id, {
        theme: 'dark',
        language: 'fr',
      })

      this.em.assign(member, {
        authUser: user.id,
      })
    }

    if (data.relations) {
      const newRelations = await Promise.all(data.relations.map(relation => this.relationsService.create({
        ...relation,
        member1Id: relation.memberId,
        member2Id: member.id,
      })))

      this.em.assign(member, {
        relations: newRelations,
      })
    }

    await this.em.flush()

    return member
  }

  async update(id: string, data: UpdateMemberDto): Promise<Member> {
    const member = await this.em.findOne(Member, { id })

    if (!member) {
      throw new NotFoundException('Member not found')
    }

    const { relations, authUser, ...payload } = data

    this.em.assign(member, payload)

    if (relations) {
      const newRelations = await Promise.all(relations.map(relation => this.relationsService.create({
        ...relation,
        member1Id: member.id,
        member2Id: relation.memberId,
      })))

      this.em.assign(member, {
        relations: newRelations,
      })
    }

    if (authUser) {
      await this.authService.api.updateUser({
        body: {
          ...authUser,
        },
      })
    }

    await this.em.flush()

    return member
  }

  async remove(id: string): Promise<void> {
    await this.em.transactional(async (em) => {
      const member = await em.findOne(Member, { id }, { populate: ['authUser'] })

      if (!member) {
        throw new NotFoundException('Member not found')
      }

      if (!member.authUser) {
        return this.em.removeAndFlush(member)
      }

      const account = await em.findOne(Account, { user: { id: member.authUser.id } })

      const sessions = await em.find(Session, { user: { id: member.authUser.id } })

      if (sessions.length) {
        await Promise.all(sessions.map(async session => em.removeAndFlush(session)))
      }

      if (account) {
        await em.removeAndFlush(account)
      }

      await em.removeAndFlush(member)
    })
  }

  async getStats(): Promise<MemberStatsDto> {
    return {
      membersCount: await this.em.count(Member),
      generationsCount: await this.countGenerations(),
    }
  }

  private async countGenerations(): Promise<number> {
    const parentRelations = await this.em.find(Relation, { type: RelationType.PARENT }, { populate: ['member1', 'member2'] })

    if (!parentRelations.length) {
      return 1
    }

    const checkedRelations = new Set<string>()

    const recursiveCount = (relation: Relation, generationCount: number = 1): number => {
      checkedRelations.add(relation.id)

      const nextGenerationRelations = parentRelations.filter(r => r.member1.id === relation.member2.id && !checkedRelations.has(r.id))

      if (nextGenerationRelations.length) {
        return nextGenerationRelations.reduce(
          (max, relation) =>
            Math.max(max, recursiveCount(relation, generationCount + 1)),
          generationCount + 1,
        )
      }

      return generationCount + 1
    }

    return parentRelations.reduce((max, relation) => Math.max(max, recursiveCount(relation)), 1)
  }
}
