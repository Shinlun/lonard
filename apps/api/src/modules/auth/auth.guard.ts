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

/** A member is managed by its own user or, as long as it has no account, by the user who created it. */
function isMemberManager(member: Member, userId: string): boolean {
  return member.authUser ? member.authUser.id === userId : member.createdBy?.id === userId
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

      // Current user is the target member, or created it and it has no account
      const isManager = this.reflector.get<{ source: ManagerSource, key: string }>('MANAGER', context.getHandler())

      if (isManager) {
        if (!session)
          throw new UnauthorizedException()

        const keys = Array.isArray(isManager.key) ? isManager.key : [isManager.key]
        const targetMembersIds = keys.map(key => request[isManager.source][key])
        const targetMembers = await this.em.find(Member, { id: { $in: targetMembersIds } }, { populate: ['authUser'] })

        if (!targetMembers || !targetMembers.length)
          throw new UnauthorizedException()

        if (!targetMembers.some(member => isMemberManager(member, session.user.id)))
          throw new UnauthorizedException()
      }

      // Current user is one of the relation's members or manager of one of the relation's members
      const isRelationManager = this.reflector.get<{ source: RelationManagerSource, key: string }>('RELATION_MANAGER', context.getHandler())

      if (isRelationManager) {
        if (!session)
          throw new UnauthorizedException()

        const targetRelationId = request[isRelationManager.source][isRelationManager.key]
        const targetRelation = await this.em.findOne(Relation, { id: targetRelationId }, { populate: ['member1.authUser', 'member2.authUser'] })

        if (!targetRelation)
          throw new UnauthorizedException()

        if (![targetRelation.member1, targetRelation.member2].some(member => isMemberManager(member, session.user.id)))
          throw new UnauthorizedException()
      }

      // Current user is author of post / comment / reaction / event
      const isAuthor = this.reflector.get<{ source: AuthorSource, target: AuthorTarget, key: string }>('AUTHOR', context.getHandler())

      if (isAuthor) {
        if (!session)
          throw new UnauthorizedException()

        const targetId = request[isAuthor.source][isAuthor.key]
        let author: Member | null | undefined

        switch (isAuthor.target) {
          case 'post':
            author = (await this.em.findOne(Post, { id: targetId }, { populate: ['author'] }))?.author
            break
          case 'comment':
            author = (await this.em.findOne(Comment, { id: targetId }, { populate: ['author'] }))?.author
            break
          case 'reaction':
            author = (await this.em.findOne(Reaction, { id: targetId }, { populate: ['member'] }))?.member
            break
          case 'event':
            author = (await this.em.findOne(Event, { id: targetId }, { populate: ['createdBy'] }))?.createdBy
            break
          default:
            throw new UnauthorizedException()
        }

        // An unknown target or a deleted author must not match a user without a member
        if (!author || author.id !== session.user.member?.id)
          throw new UnauthorizedException()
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
