import type { CreateAuthUserDto } from '../auth/contracts/auth.contract'
import { FilterQuery, wrap } from '@mikro-orm/core'
import { EntityManager } from '@mikro-orm/postgresql'
import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { isSameDay } from 'date-fns'
import { Account, Role, Session } from '../auth/auth.entity'
import { AuthService } from '../auth/auth.service'
import { EventType } from '../events/events.entity'
import { EventsService } from '../events/events.service'
import { MediaService } from '../media/media.service'
import { PaginatedPostDto, PostPagination } from '../posts/contracts/posts.contracts'
import { PostsService } from '../posts/posts.service'
import { Relation, RelationType } from '../relations/relations.entity'
import { RelationsService } from '../relations/relations.service'
import {
  CreateMemberDto,
  GenealogyTreeDto,
  GenealogyTreeItemDto,
  MemberDto,
  MemberFiltering,
  MemberPagination,
  MemberRelationDto,
  MemberSorting,
  MembersStatsDto,
  PaginatedMemberDto,
  UpdateMemberDto,
} from './contracts/members.contract'
import { memberToDto, memberToLightDto } from './mappers/members.mapper'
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
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
    private readonly em: EntityManager,
    private readonly relationsService: RelationsService,
    private readonly mediaService: MediaService,
    private readonly postsService: PostsService,
    private readonly eventsService: EventsService,
  ) {}

  async find(pagination: MemberPagination, sort?: MemberSorting, filter?: MemberFiltering): Promise<PaginatedMemberDto> {
    const where: FilterQuery<Member> = {}
    const orderBy: Record<string, 'ASC' | 'DESC'> = { createdAt: 'DESC' }

    if (filter?.length) {
      filter.forEach((item) => {
        if (item.property === 'firstName') {
          where.firstName = { $ilike: `%${item.value}%` }
        }
        if (item.property === 'lastName') {
          where.lastName = { $ilike: `%${item.value}%` }
        }
        if (item.property === 'email') {
          where.authUser = {
            email: { $ilike: `%${item.value}%` },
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
      populate: memberPopulate,
    })

    return {
      data: await Promise.all(members.map(async member => memberToDto(
        member,
        await this.getGeneration(member),
        member.avatar ? await this.mediaService.getFileUrl(member.avatar.id) : undefined,
      ))),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: members.length === pagination.pageSize,
      },
    }
  }

  async search(pagination: MemberPagination, sort: MemberSorting, search: string, hasAccount?: boolean): Promise<PaginatedMemberDto> {
    const where: FilterQuery<Member> = {}
    const orderBy: Record<string, 'ASC' | 'DESC'> = {}

    if (search) {
      where.$or = [
        { fullName1: { $ilike: `%${search}%` } },
        { fullName2: { $ilike: `%${search}%` } },
        { nicknameFull1: { $ilike: `%${search}%` } },
        { nicknameFull2: { $ilike: `%${search}%` } },
        { authUser: { email: { $ilike: `%${search}%` } } },
      ]
    }

    if (hasAccount) {
      where.authUser = { $ne: null }
    }

    if (sort?.length) {
      sort.forEach((sortItem) => {
        orderBy[sortItem.property] = sortItem.direction.toUpperCase() as
        | 'ASC'
        | 'DESC'
      })
    }
    if (!orderBy.createdAt) {
      orderBy.createdAt = 'DESC'
    }

    const [members, total] = await this.em.findAndCount(Member, where, {
      orderBy,
      limit: pagination.pageSize,
      offset: pagination.offset,
      populate: memberPopulate,
    })

    return {
      data: await Promise.all(members.map(async member => memberToDto(
        member,
        await this.getGeneration(member),
        member.avatar ? await this.mediaService.getFileUrl(member.avatar.id) : undefined,
      ))),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: members.length === pagination.pageSize,
      },
    }
  }

  async getById(id: string, loadExtendedRelations: boolean = false): Promise<MemberDto> {
    const member = await this.em.findOne(Member, { id }, { populate: memberPopulate })

    if (!member) {
      throw new NotFoundException('Member not found')
    }

    const { parents, spouse, partner, partners, children, siblings } = loadExtendedRelations
      ? await this.getExtendedRelations(member)
      : { parents: undefined, spouse: undefined, partner: undefined, partners: undefined, children: undefined, siblings: undefined }

    return memberToDto(
      member,
      await this.getGeneration(member),
      member.avatar ? await this.mediaService.getFileUrl(member.avatar.id) : undefined,
      { parents, spouse, partner, partners, children, siblings },
    )
  }

  async getByAuthUserId(authUserId: string): Promise<MemberDto | null> {
    const member = await this.em.findOne(Member, { authUser: authUserId }, { populate: memberPopulate })

    if (!member) {
      return null
    }

    return memberToDto(
      member,
      await this.getGeneration(member),
      member.avatar ? await this.mediaService.getFileUrl(member.avatar.id) : undefined,
    )
  }

  async getPosts(id: string, pagination: PostPagination): Promise<PaginatedPostDto> {
    const member = await this.em.findOne(Member, { id }, { populate: memberPopulate })

    if (!member) {
      throw new NotFoundException('Member not found')
    }

    return this.postsService.getByAuthorId(id, pagination)
  }

  async getGenealogyTree(rootId: string, tree: GenealogyTreeDto = [], inspectedMemberIds: string[] = []): Promise<GenealogyTreeDto> {
    inspectedMemberIds.push(rootId)

    const rootMemberTree = await this.getMemberGenealogyTree(rootId)
    tree.push(rootMemberTree)

    for (const member of [...rootMemberTree.partners, ...rootMemberTree.pastPartners, ...rootMemberTree.children]) {
      if (inspectedMemberIds.includes(member)) {
        continue
      }

      await this.getGenealogyTree(member, tree, inspectedMemberIds)
    }

    return tree
  }

  async create(data: CreateMemberDto & { createdBy: string | undefined }): Promise<Member> {
    const member = new Member()

    wrap(member).assign({
      firstName: data.firstName,
      lastName: data.lastName,
      gender: data.gender,
      birthName: data.birthName,
      nickname: data.nickname,
      birthDate: data.birthDate,
      deathDate: data.deathDate,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: data.createdBy,
    }, { em: this.em })

    await this.em.persistAndFlush(member)

    if (data.birthDate) {
      await this.eventsService.create({
        createdById: member.id,
        title: `${data.firstName} ${data.lastName}`,
        startDate: data.birthDate,
        endDate: data.birthDate,
        allDay: true,
        type: EventType.BIRTHDAY,
        recurrence: {
          freq: 'YEARLY',
        },
        public: true,
      })
    }

    if (data.authUser) {
      const user = await this.authService.createUser({
        name: `${data.firstName} ${data.lastName}`,
        email: data.authUser.email,
        role: data.authUser.role as Role,
        language: data.authUser.language,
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
    const member = await this.em.findOne(Member, { id }, { populate: memberPopulate })

    if (!member) {
      throw new NotFoundException('Member not found')
    }

    const { relations, authUser, ...payload } = data

    this.em.assign(member, payload)

    const birthday = await this.eventsService.findMemberBirthday(member.id)
    if (payload.birthDate) {
      if (!birthday || !isSameDay(payload.birthDate, birthday.startDate)) {
        if (birthday) {
          await this.eventsService.update(birthday.id, {
            startDate: payload.birthDate,
            endDate: payload.birthDate,
            allDay: true,
          })
        }
        else {
          await this.eventsService.create({
            createdById: member.id,
            title: `${member.firstName} ${member.lastName}`,
            startDate: payload.birthDate,
            endDate: payload.birthDate,
            allDay: true,
            type: EventType.BIRTHDAY,
            recurrence: {
              freq: 'YEARLY',
            },
            public: true,
          })
        }
      }
    }
    else if (payload.birthDate === null && birthday) {
      const birthday = await this.eventsService.findMemberBirthday(member.id)

      if (birthday) {
        await this.eventsService.remove(birthday.id)
      }
    }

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

    if (authUser && member.authUser) {
      await this.authService.api.updateUser({
        body: {
          ...authUser,
        },
      })
    }
    if (authUser && !member.authUser) {
      const payload = authUser as CreateAuthUserDto

      const user = await this.authService.createUser({
        name: `${member.firstName} ${member.lastName}`,
        email: payload.email,
        role: payload.role as Role,
        language: payload.language,
      })

      this.em.assign(member, {
        authUser: user.id,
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

      const birthday = await this.eventsService.findMemberBirthday(member.id)

      if (birthday) {
        await this.eventsService.remove(birthday.id)
      }

      if (sessions.length) {
        em.remove(sessions)
      }

      if (account) {
        em.remove(account)
      }

      em.remove(member)

      await em.flush()
    })
  }

  async getStats(): Promise<MembersStatsDto> {
    const [oldestMember, youngestMember] = await Promise.all([
      this.em.findOne(Member, { birthDate: { $ne: null } }, { orderBy: { birthDate: 'ASC' } }),
      this.em.findOne(Member, { birthDate: { $ne: null } }, { orderBy: { birthDate: 'DESC' } }),
    ])
    return {
      membersCount: await this.em.count(Member),
      generationsCount: await this.countGenerations(),
      oldestMember: oldestMember
        ? {
            id: oldestMember.id,
            birthDate: oldestMember.birthDate!,
            name: oldestMember.nickname || oldestMember.firstName,
            gender: oldestMember.gender,
          }
        : undefined,
      youngestMember: youngestMember
        ? {
            id: youngestMember.id,
            birthDate: youngestMember.birthDate!,
            name: youngestMember.nickname || youngestMember.firstName,
            gender: youngestMember.gender,
          }
        : undefined,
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

  private async getGeneration(member: Member, inspectedMemberIds: string[] = []): Promise<number | undefined> {
    inspectedMemberIds.push(member.id)

    const relations = await this.em.find(Relation, {
      $or: [
        { member1: { id: member.id }, member2: { id: { $nin: inspectedMemberIds } } },
        { member2: { id: member.id }, member1: { id: { $nin: inspectedMemberIds } } },
      ],
    })

    const parentRelation = relations.find(r => r.type === RelationType.PARENT && r.member2.id === member.id)
    const partnerRelation = relations.find(r => (r.type === RelationType.SPOUSE || r.type === RelationType.PARTNER) && r.endedAt === null)
    const childRelation = relations.find(r => r.type === RelationType.PARENT && r.member1.id === member.id)

    // We need to fetch partner's parents to avoid infinite loop at generation 1
    const partnerId = partnerRelation?.member2.id === member.id ? partnerRelation?.member1.id : partnerRelation?.member2.id
    const partner = await this.em.findOne(Member, { id: partnerId })
    const partnerParents = partner
      ? await this.em.find(Relation, {
          member2: { id: partner.id },
          type: RelationType.PARENT,
        })
      : []

    // Unknown
    if (relations.length === 0) {
      return undefined
    }
    else if (!parentRelation && partnerRelation && partnerParents.length === 0) {
      return 1
    }
    // Calculate generation from parent
    else if (parentRelation) {
      const parent = await this.em.findOne(Member, { id: parentRelation.member1.id })

      if (!parent) {
        throw new Error('No member corresponding to the parent relation found')
      }

      return ((await this.getGeneration(parent, inspectedMemberIds)) || 0) + 1
    }
    // If no parent, calculate generation from partner
    else if (partnerRelation) {
      if (!partner) {
        throw new Error('No member corresponding to the partner relation found')
      }

      return (await this.getGeneration(partner, inspectedMemberIds)) || 1
    }
    // If no parent or partner, calculate generation from child
    else if (childRelation) {
      const child = await this.em.findOne(Member, { id: childRelation.member2.id })

      if (!child) {
        throw new Error('No member corresponding to the child relation found')
      }

      return ((await this.getGeneration(child, inspectedMemberIds)) || 0) - 1
    }

    return 1
  }

  private async getExtendedRelations(member: Member): Promise<{
    parents?: MemberRelationDto[]
    spouse?: MemberRelationDto
    partner?: MemberRelationDto
    partners?: MemberRelationDto[]
    children?: MemberRelationDto[]
    siblings?: MemberRelationDto[]
  }> {
    const baseRelations = await this.em.find(Relation, {
      $or: [
        { member1: { id: member.id } },
        { member2: { id: member.id } },
      ],
    }, { populate: ['member1', 'member1.avatar', 'member2', 'member2.avatar'] })

    const parents = baseRelations
      .filter(relation => relation.type === RelationType.PARENT && relation.member2.id === member.id)
      .map(relation => ({
        id: relation.id,
        startedAt: relation.startedAt,
        endedAt: relation.endedAt,
        member: relation.member1,
      }))
      .sort((relation1, relation2) => (relation1.member.birthDate?.getTime() || 0) - (relation2.member.birthDate?.getTime() || 0))

    const spouseRelation = baseRelations.find(relation => relation.type === RelationType.SPOUSE && relation.endedAt === null)
    const spouse = spouseRelation?.member1.id === member.id
      ? {
          id: spouseRelation.id,
          startedAt: spouseRelation.startedAt,
          endedAt: spouseRelation.endedAt,
          member: spouseRelation.member2,
        }
      : spouseRelation
        ? {
            id: spouseRelation.id,
            startedAt: spouseRelation.startedAt,
            endedAt: spouseRelation.endedAt,
            member: spouseRelation.member1,
          }
        : undefined
    const partnerRelation = baseRelations.find(relation => relation.type === RelationType.PARTNER && relation.endedAt === null)
    const partner = partnerRelation?.member1.id === member.id
      ? {
          id: partnerRelation.id,
          startedAt: partnerRelation.startedAt,
          endedAt: partnerRelation.endedAt,
          member: partnerRelation.member2,
        }
      : partnerRelation
        ? {
            id: partnerRelation.id,
            startedAt: partnerRelation.startedAt,
            endedAt: partnerRelation.endedAt,
            member: partnerRelation.member1,
          }
        : undefined

    const allPartnersRelations = baseRelations.filter(relation => relation.type === RelationType.PARTNER || relation.type === RelationType.SPOUSE)
    const partners = allPartnersRelations.map(relation => ({
      id: relation.id,
      startedAt: relation.startedAt,
      endedAt: relation.endedAt,
      member: relation.member1.id === member.id ? relation.member2 : relation.member1,
    }))
      .sort((relation1, relation2) => (relation1.startedAt?.getTime() || 0) - (relation2.startedAt?.getTime() || 0))

    const children = baseRelations
      .filter(relation => relation.type === RelationType.PARENT && relation.member1.id === member.id)
      .map(relation => ({
        id: relation.id,
        startedAt: relation.startedAt,
        endedAt: relation.endedAt,
        member: relation.member2,
      }))
      .sort((relation1, relation2) => (relation1.member.birthDate?.getTime() || 0) - (relation2.member.birthDate?.getTime() || 0))

    const siblingsRelations = await this.em.find(Relation, {
      member1: { id: { $in: parents.map(parent => parent.member.id) } },
      member2: { id: { $ne: member.id } },
      type: RelationType.PARENT,
    }, { populate: ['member2', 'member2.avatar'] })

    const siblings = siblingsRelations
      .map(relation => ({
        id: relation.id,
        startedAt: relation.startedAt,
        endedAt: relation.endedAt,
        member: relation.member2,
      }))
      .reduce((acc, siblingRelation) => {
        if (!acc.some(s => s.member.id === siblingRelation.member.id)) {
          acc.push(siblingRelation)
        }
        return acc
      }, [] as {
        id: string
        startedAt: Date | null
        endedAt: Date | null
        member: Member
      }[])
      .sort((relation1, relation2) => (relation1.member.birthDate?.getTime() || 0) - (relation2.member.birthDate?.getTime() || 0))

    return {
      parents: parents.length
        ? await Promise.all(
            parents.map(async parentRelation => ({
              id: parentRelation.id,
              startedAt: parentRelation.startedAt,
              endedAt: parentRelation.endedAt,
              member: memberToLightDto(
                parentRelation.member,
                parentRelation.member.avatar ? await this.mediaService.getFileUrl(parentRelation.member.avatar.id) : undefined,
              ),
            })),
          )
        : undefined,
      spouse: spouse
        ? {
            id: spouse.id,
            startedAt: spouse.startedAt,
            endedAt: spouse.endedAt,
            member: memberToLightDto(
              spouse.member,
              spouse.member.avatar ? await this.mediaService.getFileUrl(spouse.member.avatar.id) : undefined,
            ),
          }
        : undefined,
      partner: partner
        ? {
            id: partner.id,
            startedAt: partner.startedAt,
            endedAt: partner.endedAt,
            member: memberToLightDto(
              partner.member,
              partner.member.avatar ? await this.mediaService.getFileUrl(partner.member.avatar.id) : undefined,
            ),
          }
        : undefined,
      partners: partners.length
        ? await Promise.all(
            partners.map(async partner => ({
              id: partner.id,
              startedAt: partner.startedAt,
              endedAt: partner.endedAt,
              member: memberToLightDto(
                partner.member,
                partner.member.avatar ? await this.mediaService.getFileUrl(partner.member.avatar.id) : undefined,
              ),
            })),
          )
        : undefined,
      children: children.length
        ? await Promise.all(
            children.map(async child => ({
              id: child.id,
              startedAt: child.startedAt,
              endedAt: child.endedAt,
              member: memberToLightDto(
                child.member,
                child.member.avatar ? await this.mediaService.getFileUrl(child.member.avatar.id) : undefined,
              ),
            })),
          )
        : undefined,
      siblings: siblings.length
        ? await Promise.all(
            siblings.map(async sibling => ({
              id: sibling.id,
              startedAt: sibling.startedAt,
              endedAt: sibling.endedAt,
              member: memberToLightDto(
                sibling.member,
                sibling.member.avatar ? await this.mediaService.getFileUrl(sibling.member.avatar.id) : undefined,
              ),
            })),
          )
        : undefined,
    }
  }

  private async getExtendedRelationsLight(member: Member): Promise<{
    parents: string[]
    partners: string[]
    pastPartners: string[]
    children: string[]
    siblings: string[]
  }> {
    const baseRelations = await this.em.find(Relation, {
      $or: [
        { member1: { id: member.id } },
        { member2: { id: member.id } },
      ],
    })

    const parents = baseRelations.filter(relation => relation.type === RelationType.PARENT && relation.member2.id === member.id)
      .map(relation => relation.member1.id) || []

    const partners = baseRelations.filter(relation => relation.type === RelationType.PARTNER || relation.type === RelationType.SPOUSE)
      .filter(relation => relation.endedAt === null)
      .map(relation => relation.member1.id === member.id ? relation.member2.id : relation.member1.id) || []

    const pastPartners = baseRelations.filter(relation => relation.type === RelationType.PARTNER || relation.type === RelationType.SPOUSE)
      .filter(relation => relation.endedAt !== null)
      .map(relation => relation.member1.id === member.id ? relation.member2.id : relation.member1.id) || []

    const children = baseRelations.filter(relation => relation.type === RelationType.PARENT && relation.member1.id === member.id)
      .map(relation => relation.member2.id) || []

    const siblingsRelations = await this.em.find(Relation, {
      member1: { id: { $in: parents } },
      member2: { id: { $ne: member.id } },
      type: RelationType.PARENT,
    })

    const siblings = [...new Set(siblingsRelations.map(relation => relation.member2.id) || [])]

    return {
      parents,
      partners,
      pastPartners,
      children,
      siblings,
    }
  }

  private async getMemberGenealogyTree(id: string): Promise<GenealogyTreeItemDto> {
    const member = await this.em.findOne(Member, { id }, { populate: memberPopulate })

    if (!member) {
      throw new NotFoundException(`Member not found: ${id}`)
    }

    const { parents, partners, pastPartners, children, siblings } = await this.getExtendedRelationsLight(member)

    return {
      id: member.id,
      parents,
      partners,
      pastPartners,
      children,
      siblings,
      member: memberToLightDto(member, member.avatar ? await this.mediaService.getFileUrl(member.avatar.id) : undefined),
    }
  }
}
