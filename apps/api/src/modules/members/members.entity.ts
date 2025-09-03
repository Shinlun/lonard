import { Collection, Entity, OneToMany, OneToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'
import { Media } from '../media/media.entity'
import { Relation } from '../relations/relations.entity'

@Entity({ tableName: 'member' })
export class Member {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property()
  firstName!: string

  @Property()
  lastName!: string

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @OneToMany(() => Relation, relation => relation.member1)
  incomingRelations = new Collection<Relation>(this)

  @OneToMany(() => Relation, relation => relation.member2)
  outgoingRelations = new Collection<Relation>(this)

  @OneToOne(() => User, user => user.member, { nullable: true, deleteRule: 'set null' })
  authUser?: User

  @OneToOne(() => Media, { nullable: true, deleteRule: 'set null' })
  avatar?: Media

  @OneToMany(() => Media, media => media.uploadedBy)
  media = new Collection<Media>(this)

  get relations() {
    return new Collection<Relation>(this, [...this.incomingRelations.getItems(), ...this.outgoingRelations.getItems()])
  }
}
