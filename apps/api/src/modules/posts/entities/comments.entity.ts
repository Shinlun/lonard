import { Collection, Entity, ManyToOne, OneToMany, PrimaryKey, Property } from '@mikro-orm/core'
import { Member } from 'src/modules/members/members.entity'
import { Reaction } from '../../reactions/entities/reactions.entity'
import { Post } from './posts.entity'

@Entity({ tableName: 'comment' })
export class Comment {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ type: 'text' })
  content!: string

  @ManyToOne(() => Post, { fieldName: 'postId' })
  post!: Post

  @ManyToOne(() => Member, { fieldName: 'authorId', nullable: true })
  author: Member | null = null

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date(), nullable: true })
  updatedAt: Date | null = null

  @OneToMany(() => Reaction, reaction => reaction.comment)
  reactions = new Collection<Reaction>(this)
}
