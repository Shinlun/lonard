import type { ExecutionContext } from '@nestjs/common'
import { createParamDecorator, SetMetadata } from '@nestjs/common'

export const BEFORE_HOOK_KEY = Symbol('BEFORE_HOOK')
export const AFTER_HOOK_KEY = Symbol('AFTER_HOOK')
export const HOOK_KEY = Symbol('HOOK')

export const Public = () => SetMetadata('PUBLIC', true)
export const Optional = () => SetMetadata('OPTIONAL', true)
export const Admin = () => SetMetadata('ADMIN', true)

export type CurrentUserSource = 'headers' | 'params' | 'body'
export const CurrentUser = ({ source, key }: { source: CurrentUserSource, key: string }) => SetMetadata('CURRENT_USER', { source, key })

export type ManagerSource = 'headers' | 'params' | 'body'
export const Manager = ({ source, key }: { source: ManagerSource, key: string | string[] }) => SetMetadata('MANAGER', { source, key })

export type RelationManagerSource = 'headers' | 'params' | 'body'
export const RelationManager = ({ source, key }: { source: RelationManagerSource, key: string }) => SetMetadata('RELATION_MANAGER', { source, key })

export type AuthorSource = 'headers' | 'params' | 'body' | 'query'
export type AuthorTarget = 'post' | 'comment' | 'reaction' | 'event'
export const Author = ({ source, target, key }: { source: AuthorSource, target: AuthorTarget, key: string }) => SetMetadata('AUTHOR', { source, target, key })
export const PostAuthor = ({ source, key }: { source: AuthorSource, key: string }) => SetMetadata('AUTHOR', { source, target: 'post', key })
export const CommentAuthor = ({ source, key }: { source: AuthorSource, key: string }) => SetMetadata('AUTHOR', { source, target: 'comment', key })
export const ReactionAuthor = ({ source, key }: { source: AuthorSource, key: string }) => SetMetadata('AUTHOR', { source, target: 'reaction', key })
export const EventAuthor = ({ source, key }: { source: AuthorSource, key: string }) => SetMetadata('AUTHOR', { source, target: 'event', key })

export const Session = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest()
    return request.session
  },
)

export function BeforeHook(path: `/${string}`) {
  return SetMetadata(BEFORE_HOOK_KEY, path)
}

export function AfterHook(path: `/${string}`) {
  return SetMetadata(AFTER_HOOK_KEY, path)
}

export const Hook = () => SetMetadata(HOOK_KEY, true)
