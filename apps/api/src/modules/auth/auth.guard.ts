import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { EntityManager } from '@mikro-orm/postgresql'
import { HttpException, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import * as Sentry from '@sentry/node'
import { fromNodeHeaders } from 'better-auth/node'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { AuthService } from 'src/modules/auth/auth.service'
import { Event } from '../events/events.entity'
import { Member } from '../members/members.entity'
import { Comment } from '../posts/entities/comments.entity'
import { Post } from '../posts/entities/posts.entity'
import { Reaction } from '../reactions/entities/reactions.entity'
import { Relation } from '../relations/relations.entity'
import { AuthorSource, AuthorTarget, CurrentUserSource, ManagerSource, RelationManagerSource } from './auth.decorator'

export interface AuthenticatedRequest extends Request {
  session: LoggedInBetterAuthSession
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    private readonly em: EntityManager,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const request = context.switchToHttp().getRequest()
      const session = await this.authService.api.getSession({
        headers: fromNodeHeaders(request.headers),
      })

      request.session = session
      request.user = session?.user ?? null // useful for observability tools like Sentry

      // If user is admin, skip all guards
      const isAdmin = session?.user?.role === 'admin'

      if (isAdmin)
        return true

      // Admin guard
      const adminGuard = this.reflector.get('ADMIN', context.getHandler())
      if (adminGuard) {
        if (!session)
          throw new UnauthorizedException()

        if (!isAdmin)
          throw new UnauthorizedException()
      }

      const isPublic = this.reflector.get('PUBLIC', context.getHandler())

      if (isPublic)
        return true

      const isOptional = this.reflector.get('OPTIONAL', context.getHandler())

      if (isOptional && !session)
        return true

      const isCurrentUser = this.reflector.get<{ source: CurrentUserSource, key: string }>('CURRENT_USER', context.getHandler())

      if (isCurrentUser) {
        if (!session)
          throw new UnauthorizedException()

        if (session.user.id !== request[isCurrentUser.source][isCurrentUser.key])
          throw new UnauthorizedException()
      }

      // Current user is admin or created an accountless target member
      const isManager = this.reflector.get<{ source: ManagerSource, key: string }>('MANAGER', context.getHandler())

      if (isManager) {
        if (!session)
          throw new UnauthorizedException()

        const keys = Array.isArray(isManager.key) ? isManager.key : [isManager.key]
        const targetMembersIds = keys.map(key => request[isManager.source][key])
        const targetMembers = await this.em.find(Member, { id: { $in: targetMembersIds } })

        if (!targetMembers || !targetMembers.length)
          throw new UnauthorizedException()

        const isMe = targetMembers.some(member => member.authUser?.id === session.user.id)
        const isCreatedBy = targetMembers.some(member => member.createdBy?.id === session.user.id)

        if (!isMe && !isCreatedBy)
          throw new UnauthorizedException()
      }

      // Current user is one of the relation's members or manager of one of the relation's members
      const isRelationManager = this.reflector.get<{ source: RelationManagerSource, key: string }>('RELATION_MANAGER', context.getHandler())

      if (isRelationManager) {
        if (!session)
          throw new UnauthorizedException()

        const targetRelationId = request[isRelationManager.source][isRelationManager.key]
        const targetRelation = await this.em.findOne(Relation, { id: targetRelationId }, { populate: ['member1', 'member2'] })

        if (!targetRelation)
          throw new UnauthorizedException()

        const isInRelation = [targetRelation.member1.authUser?.id, targetRelation.member2.authUser?.id].includes(session.user.id)
        const isManagerOfRelationMember = [targetRelation.member1.createdBy?.id, targetRelation.member2.createdBy?.id].includes(session.user.id)

        if (!isInRelation && !isManagerOfRelationMember)
          throw new UnauthorizedException()
      }

      // Current user is author of post / comment / reaction
      const isAuthor = this.reflector.get<{ source: AuthorSource, target: AuthorTarget, key: string }>('AUTHOR', context.getHandler())

      if (isAuthor) {
        if (!session)
          throw new UnauthorizedException()

        const targetId = request[isAuthor.source][isAuthor.key]
        const targetEntity = isAuthor.target
        let target: Post | Comment | Reaction | Event | null = null

        switch (targetEntity) {
          case 'post':
            target = await this.em.findOne(Post, { id: targetId }, { populate: ['author'] })
            break
          case 'comment':
            target = await this.em.findOne(Comment, { id: targetId }, { populate: ['author'] })
            break
          case 'reaction':
            target = await this.em.findOne(Reaction, { id: targetId }, { populate: ['member'] })
            break
          case 'event':
            target = await this.em.findOne(Event, { id: targetId }, { populate: ['createdBy'] })
            break
          default:
            throw new UnauthorizedException()
        }

        if (!target)
          throw new UnauthorizedException()

        if (
          (target instanceof Post && target.author?.id !== session.user.member?.id)
          || (target instanceof Comment && target.author?.id !== session.user.member?.id)
          || (target instanceof Reaction && target.member?.id !== session.user.member?.id)
        ) {
          throw new UnauthorizedException()
        }
      }

      if (!session)
        throw new UnauthorizedException()

      return true
    }
    catch (error) {
      // Intentional auth rejections (thrown above) are expected; anything else
      // is a real failure (DB down, better-auth bug, ...) that would otherwise
      // be masked as a generic 401, so report it before flattening.
      if (!(error instanceof HttpException)) {
        console.error(error)
        Sentry.captureException(error)
      }
      throw new UnauthorizedException()
    }
  }
}
