import { MikroORM, RequestContext } from '@mikro-orm/core'
import { forwardRef, Inject } from '@nestjs/common'
import { OnGatewayConnection, OnGatewayDisconnect, WebSocketGateway } from '@nestjs/websockets'
import * as Sentry from '@sentry/node'
import { fromNodeHeaders } from 'better-auth/node'
import { Socket } from 'socket.io'
import { config } from '../../config/env.config'
import { AuthService } from '../auth/auth.service'
import { Notification } from './notifications.entity'
import { NotificationsService } from './notifications.service'

export enum NotificationsWebsocketEvents {
  NEW_NOTIFICATION = 'newNotification',
  DELETE_NOTIFICATION = 'deleteNotification',
}

@WebSocketGateway({
  namespace: 'notifications',
  cors: {
    origin: config.betterAuth.trustedOrigins,
    credentials: true,
  },
})
export class NotificationsWebsocket implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly clientsByMemberId = new Map<string, Set<Socket>>()

  constructor(
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService: NotificationsService,
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
    private readonly orm: MikroORM,
  ) {}

  async handleConnection(client: Socket) {
    const memberId = await this.resolveMemberId(client)

    if (!memberId) {
      client.disconnect(true)
      return
    }

    client.data.memberId = memberId

    const sockets = this.clientsByMemberId.get(memberId) ?? new Set<Socket>()
    sockets.add(client)
    this.clientsByMemberId.set(memberId, sockets)
  }

  handleDisconnect(client: Socket) {
    const memberId: string | undefined = client.data.memberId

    if (!memberId) {
      return
    }

    const sockets = this.clientsByMemberId.get(memberId)

    if (!sockets) {
      return
    }

    sockets.delete(client)

    if (sockets.size === 0) {
      this.clientsByMemberId.delete(memberId)
    }
  }

  async sendNewNotification(notification: Notification) {
    const dto = await this.notificationsService.toDto(notification)
    const receiverId = notification.member.id

    if (!dto) {
      return
    }

    const sockets = this.clientsByMemberId.get(receiverId)

    if (!sockets) {
      return
    }

    for (const socket of sockets) {
      socket.emit(NotificationsWebsocketEvents.NEW_NOTIFICATION, dto)
    }
  }

  async sendDeleteNotification(notification: Notification) {
    const receiverId = notification.member.id

    const sockets = this.clientsByMemberId.get(receiverId)

    if (!sockets) {
      return
    }

    for (const socket of sockets) {
      socket.emit(NotificationsWebsocketEvents.DELETE_NOTIFICATION, notification.id)
    }
  }

  private async resolveMemberId(client: Socket): Promise<string | undefined> {
    // Websocket connections live outside the per-request EntityManager context that
    // @mikro-orm/nestjs middleware sets up for HTTP routes, so we wrap the better-auth
    // call (which transitively hits MembersService.getByAuthUserId) in an explicit
    // RequestContext to give it a forked EM.
    return RequestContext.create(this.orm.em, async () => {
      try {
        const session = await this.authService.api.getSession({
          headers: fromNodeHeaders(client.handshake.headers),
        })
        return session?.user?.member?.id
      }
      catch (error) {
        // Distinguish a genuine auth/DB failure from a legitimately absent
        // session: the latter simply returns undefined without reporting.
        Sentry.captureException(error)
        return undefined
      }
    })
  }
}
