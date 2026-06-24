import { Collection, Entity, Index, ManyToMany, ManyToOne, OneToMany, OneToOne, PrimaryKey, Property, Unique } from '@mikro-orm/core'
import { Event } from '../../events/events.entity'
import { Media } from '../../media/media.entity'
import { Member } from '../../members/members.entity'
import { Reaction } from '../../reactions/entities/reactions.entity'
import { Comment } from './comments.entity'

@Entity({ tableName: 'post' })
export class Post {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ type: 'uuid', fieldName: 'legacy_id', nullable: true })
  @Unique()
  @Index()
  legacyId: string | null = null

  @Property({ nullable: true })
  title: string | null = null

  @Property({ type: 'text', nullable: true })
  content: string | null = null

  @Property({ fieldName: 'publishedAt', nullable: true })
  publishedAt: Date | null = null

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', nullable: true })
  updatedAt: Date | null = null

  @ManyToOne(() => Member, { fieldName: 'authorId', deleteRule: 'set null', nullable: true })
  author: Member | null = null

  @ManyToMany(() => Media)
  medias = new Collection<Media>(this)

  @OneToMany(() => Comment, comment => comment.post)
  comments = new Collection<Comment>(this)

  @OneToMany(() => Reaction, reaction => reaction.post)
  reactions = new Collection<Reaction>(this)

  @OneToOne(() => Event, event => event.post, { nullable: true })
  event: Event | null = null
}
