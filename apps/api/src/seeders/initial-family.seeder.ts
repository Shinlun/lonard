import { EntityManager } from '@mikro-orm/core'
import { Seeder } from '@mikro-orm/seeder'
import { hashPassword } from 'better-auth/crypto'
import { Member, MemberGender } from 'src/modules/members/members.entity'
import { Relation, RelationType } from 'src/modules/relations/relations.entity'
import { Account, Role, User } from '../modules/auth/auth.entity'

/**
 * InitialSeeder creates a single admin user
 */
export class InitialFamilySeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    // Create members
    const Nana = new Member()
    Nana.firstName = 'Margaret'
    Nana.lastName = 'Doe'
    Nana.maidenName = 'Anderson'
    Nana.nickname = 'Nana'
    Nana.birthDate = new Date('1925-01-15')
    Nana.deathDate = new Date('2015-06-20')
    Nana.gender = MemberGender.FEMALE
    await em.persistAndFlush(Nana)

    const Papa = new Member()
    Papa.firstName = 'George'
    Papa.lastName = 'Doe'
    Papa.nickname = 'Papa'
    Papa.birthDate = new Date('1920-03-10')
    Papa.deathDate = new Date('1998-11-05')
    Papa.gender = MemberGender.MALE
    await em.persistAndFlush(Papa)

    const Richard = new Member()
    Richard.firstName = 'Richard'
    Richard.lastName = 'Doe'
    Richard.nickname = 'Rick'
    Richard.birthDate = new Date('1950-05-01')
    Richard.gender = MemberGender.MALE
    await em.persistAndFlush(Richard)

    const Barbara = new Member()
    Barbara.firstName = 'Barbara'
    Barbara.lastName = 'Doe'
    Barbara.maidenName = 'Clark'
    Barbara.nickname = 'Barb'
    Barbara.birthDate = new Date('1952-08-12')
    Barbara.gender = MemberGender.FEMALE
    await em.persistAndFlush(Barbara)

    const Emily = new Member()
    Emily.firstName = 'Emily'
    Emily.lastName = 'Miller'
    Emily.maidenName = 'Doe'
    Emily.birthDate = new Date('1980-02-20')
    Emily.gender = MemberGender.FEMALE
    await em.persistAndFlush(Emily)

    const Laura = new Member()
    Laura.firstName = 'Laura'
    Laura.lastName = 'Wilson'
    Laura.maidenName = 'Doe'
    Laura.birthDate = new Date('1983-07-08')
    Laura.gender = MemberGender.FEMALE
    await em.persistAndFlush(Laura)

    const James = new Member()
    James.firstName = 'James'
    James.lastName = 'Doe'
    James.birthDate = new Date('1985-10-01')
    James.gender = MemberGender.MALE
    await em.persistAndFlush(James)

    const Sophie = new Member()
    Sophie.firstName = 'Sophie'
    Sophie.lastName = 'Doe'
    Sophie.nickname = 'Celo'
    Sophie.birthDate = new Date('1988-04-22')
    Sophie.gender = MemberGender.FEMALE
    await em.persistAndFlush(Sophie)

    const Michael = new Member()
    Michael.firstName = 'Michael'
    Michael.lastName = 'Miller'
    Michael.birthDate = new Date('1978-09-15')
    Michael.gender = MemberGender.MALE
    await em.persistAndFlush(Michael)

    const David = new Member()
    David.firstName = 'David'
    David.lastName = 'Wilson'
    David.birthDate = new Date('1982-06-30')
    David.deathDate = new Date('2022-05-26')
    David.gender = MemberGender.MALE
    await em.persistAndFlush(David)

    const Anna = new Member()
    Anna.firstName = 'Anna'
    Anna.lastName = 'Doe'
    Anna.maidenName = 'Taylor'
    Anna.birthDate = new Date('1987-12-11')
    Anna.gender = MemberGender.FEMALE
    await em.persistAndFlush(Anna)

    const Chloe = new Member()
    Chloe.firstName = 'Chloe'
    Chloe.lastName = 'Miller'
    Chloe.birthDate = new Date('2010-03-14')
    Chloe.gender = MemberGender.FEMALE
    await em.persistAndFlush(Chloe)

    const Lucas = new Member()
    Lucas.firstName = 'Lucas'
    Lucas.lastName = 'Miller'
    Lucas.birthDate = new Date('2012-05-06')
    Lucas.gender = MemberGender.MALE
    await em.persistAndFlush(Lucas)

    const Zoe = new Member()
    Zoe.firstName = 'Zoe'
    Zoe.lastName = 'Miller'
    Zoe.birthDate = new Date('2015-11-27')
    Zoe.gender = MemberGender.FEMALE
    await em.persistAndFlush(Zoe)

    const Ella = new Member()
    Ella.firstName = 'Ella'
    Ella.lastName = 'Wilson'
    Ella.birthDate = new Date('2014-03-22')
    Ella.gender = MemberGender.FEMALE
    await em.persistAndFlush(Ella)

    const Grace = new Member()
    Grace.firstName = 'Grace'
    Grace.lastName = 'Wilson'
    Grace.birthDate = new Date('2018-07-21')
    Grace.gender = MemberGender.FEMALE
    await em.persistAndFlush(Grace)

    const Lily = new Member()
    Lily.firstName = 'Lily'
    Lily.lastName = 'Doe'
    Lily.birthDate = new Date('2019-04-15')
    Lily.gender = MemberGender.FEMALE
    await em.persistAndFlush(Lily)

    const Ava = new Member()
    Ava.firstName = 'Ava'
    Ava.lastName = 'Doe'
    Ava.birthDate = new Date('2021-08-06')
    Ava.gender = MemberGender.FEMALE
    await em.persistAndFlush(Ava)

    // Create relations

    // Spouses
    const mprel = new Relation()
    mprel.type = RelationType.SPOUSE
    mprel.member1 = Nana
    mprel.member2 = Papa
    await em.persistAndFlush(mprel)

    const pgrel = new Relation()
    pgrel.type = RelationType.SPOUSE
    pgrel.member1 = Barbara
    pgrel.member2 = Richard
    await em.persistAndFlush(pgrel)

    const nlrel = new Relation()
    nlrel.type = RelationType.SPOUSE
    nlrel.member1 = Emily
    nlrel.member2 = Michael
    await em.persistAndFlush(nlrel)

    const bsrel = new Relation()
    bsrel.type = RelationType.SPOUSE
    bsrel.member1 = Laura
    bsrel.member2 = David
    await em.persistAndFlush(bsrel)

    const brrel = new Relation()
    brrel.type = RelationType.SPOUSE
    brrel.member1 = Anna
    brrel.member2 = James
    await em.persistAndFlush(brrel)

    // Parents
    await this.generateParentsRelations(em, Richard, [Nana, Papa])

    await this.generateParentsRelations(em, Emily, [Barbara, Richard])
    await this.generateParentsRelations(em, Laura, [Barbara, Richard])
    await this.generateParentsRelations(em, James, [Barbara, Richard])
    await this.generateParentsRelations(em, Sophie, [Barbara, Richard])

    await this.generateParentsRelations(em, Chloe, [Emily, Michael])
    await this.generateParentsRelations(em, Lucas, [Emily, Michael])
    await this.generateParentsRelations(em, Zoe, [Emily, Michael])

    await this.generateParentsRelations(em, Ella, [Laura, David])
    await this.generateParentsRelations(em, Grace, [Laura, David])

    await this.generateParentsRelations(em, Lily, [Anna, James])
    await this.generateParentsRelations(em, Ava, [Anna, James])

    // Create user
    const user = new User()
    user.name = 'James Doe'
    user.email = 'admin@example.com'
    user.role = Role.ADMIN
    user.banned = false
    user.banReason = null
    user.banExpires = null
    user.emailVerified = true
    user.member = James
    await em.persistAndFlush(user)

    // Create account with password
    const account = new Account()
    account.user = user
    account.providerId = 'credential'
    account.accountId = crypto.randomUUID()
    account.password = await hashPassword('Password123!')
    await em.persistAndFlush(account)
  }

  private async generateParentsRelations(em: EntityManager, child: Member, parents: Member[]): Promise<void> {
    for (const parent of parents) {
      const parentRelation = new Relation()
      parentRelation.type = RelationType.PARENT
      parentRelation.member1 = parent
      parentRelation.member2 = child
      await em.persistAndFlush(parentRelation)
    }
  }
}
