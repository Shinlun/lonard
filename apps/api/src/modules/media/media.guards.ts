import { EntityManager } from '@mikro-orm/core'
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { Role } from '../auth/auth.entity'
import { Member } from '../members/members.entity'

@Injectable()
export class MediaGuard {
  constructor(private readonly em: EntityManager) {}

  async isManager(user: LoggedInBetterAuthSession['user'], memberId: string) {
    // Check member's existence
    const member = await this.em.findOne(Member, { id: memberId })

    if (!member) {
      throw new NotFoundException('Member not found')
    }

    // Admin can change any member's avatar
    if (user.role === Role.ADMIN) {
      return
    }

    // Check if user is the member's manager
    if (member.authUser || member.createdBy?.id !== user.id) {
      throw new UnauthorizedException('UNAUTHORIZED_MEMBER_MANAGER')
    }
  }
}
