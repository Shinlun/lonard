import { Entity, Enum, ManyToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { Member } from 'src/modules/members/members.entity'
import { Comment } from './comments.entity'
import { Post } from './posts.entity'

export enum ReactionType {
  LIKE = 'like',
  LOVE = 'love',
  SMILE = 'smile',
  FROWN = 'frown',
}

@Entity({ tableName: 'reaction' })
export class Reaction {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Enum(() => ReactionType)
  type!: ReactionType

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @ManyToOne(() => Post, { fieldName: 'postId', deleteRule: 'cascade' })
  post!: Post

  @ManyToOne(() => Comment, { fieldName: 'commentId', deleteRule: 'cascade' })
  comment!: Comment

  @ManyToOne(() => Member, { fieldName: 'memberId', deleteRule: 'cascade' })
  member!: Member
}
