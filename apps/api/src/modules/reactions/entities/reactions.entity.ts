import { BeforeCreate, BeforeUpdate, Entity, Enum, ManyToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { Member } from 'src/modules/members/members.entity'
import { Comment } from '../../posts/entities/comments.entity'
import { Post } from '../../posts/entities/posts.entity'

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

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date(), nullable: true })
  updatedAt: Date | null = null

  @ManyToOne(() => Post, { fieldName: 'postId', deleteRule: 'cascade', nullable: true })
  post: Post | null = null

  @ManyToOne(() => Comment, { fieldName: 'commentId', deleteRule: 'cascade', nullable: true })
  comment: Comment | null = null

  @ManyToOne(() => Member, { fieldName: 'memberId', deleteRule: 'cascade' })
  member!: Member

  @BeforeCreate()
  @BeforeUpdate()
  validateTarget() {
    if (!this.post && !this.comment) {
      throw new Error('A reaction must be either a post or a comment reaction')
    }
  }
}
