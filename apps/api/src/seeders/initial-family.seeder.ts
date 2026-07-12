import { EntityManager } from '@mikro-orm/core'
import { Seeder } from '@mikro-orm/seeder'
import { hashPassword } from 'better-auth/crypto'
import { Member, MemberGender } from 'src/modules/members/members.entity'
import { Relation, RelationType } from 'src/modules/relations/relations.entity'
import { Account, Role, User } from '../modules/auth/auth.entity'

/**
 * InitialFamilySeeder creates a generic sample family tree spanning four
 * generations, plus a single admin user attached to one of the members.
 */
export class InitialFamilySeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    // Create members
    const greatGrandmother = new Member()
    greatGrandmother.firstName = 'Margaret'
    greatGrandmother.lastName = 'Doe'
    greatGrandmother.birthName = 'Anderson'
    greatGrandmother.nickname = 'Nana'
    greatGrandmother.birthDate = new Date('1925-01-15')
    greatGrandmother.deathDate = new Date('2015-06-20')
    greatGrandmother.gender = MemberGender.FEMALE
    await em.persistAndFlush(greatGrandmother)

    const greatGrandfather = new Member()
    greatGrandfather.firstName = 'George'
    greatGrandfather.lastName = 'Doe'
    greatGrandfather.nickname = 'Papa'
    greatGrandfather.birthDate = new Date('1920-03-10')
    greatGrandfather.deathDate = new Date('1998-11-05')
    greatGrandfather.gender = MemberGender.MALE
    await em.persistAndFlush(greatGrandfather)

    const grandfather = new Member()
    grandfather.firstName = 'Richard'
    grandfather.lastName = 'Doe'
    grandfather.nickname = 'Rick'
    grandfather.birthDate = new Date('1950-05-01')
    grandfather.gender = MemberGender.MALE
    await em.persistAndFlush(grandfather)

    const grandmother = new Member()
    grandmother.firstName = 'Barbara'
    grandmother.lastName = 'Doe'
    grandmother.birthName = 'Clark'
    grandmother.nickname = 'Barb'
    grandmother.birthDate = new Date('1952-08-12')
    grandmother.gender = MemberGender.FEMALE
    await em.persistAndFlush(grandmother)

    const aunt = new Member()
    aunt.firstName = 'Emily'
    aunt.lastName = 'Miller'
    aunt.birthName = 'Doe'
    aunt.birthDate = new Date('1980-02-20')
    aunt.gender = MemberGender.FEMALE
    await em.persistAndFlush(aunt)

    const secondAunt = new Member()
    secondAunt.firstName = 'Laura'
    secondAunt.lastName = 'Wilson'
    secondAunt.birthName = 'Doe'
    secondAunt.birthDate = new Date('1983-07-08')
    secondAunt.gender = MemberGender.FEMALE
    await em.persistAndFlush(secondAunt)

    const father = new Member()
    father.firstName = 'James'
    father.lastName = 'Doe'
    father.birthDate = new Date('1985-10-01')
    father.gender = MemberGender.MALE
    await em.persistAndFlush(father)

    const thirdAunt = new Member()
    thirdAunt.firstName = 'Sophie'
    thirdAunt.lastName = 'Doe'
    thirdAunt.nickname = 'Soph'
    thirdAunt.birthDate = new Date('1988-04-22')
    thirdAunt.gender = MemberGender.FEMALE
    await em.persistAndFlush(thirdAunt)

    const uncle = new Member()
    uncle.firstName = 'Michael'
    uncle.lastName = 'Miller'
    uncle.birthDate = new Date('1978-09-15')
    uncle.gender = MemberGender.MALE
    await em.persistAndFlush(uncle)

    const secondUncle = new Member()
    secondUncle.firstName = 'David'
    secondUncle.lastName = 'Wilson'
    secondUncle.birthDate = new Date('1982-06-30')
    secondUncle.deathDate = new Date('2022-05-26')
    secondUncle.gender = MemberGender.MALE
    await em.persistAndFlush(secondUncle)

    const mother = new Member()
    mother.firstName = 'Anna'
    mother.lastName = 'Doe'
    mother.birthName = 'Taylor'
    mother.birthDate = new Date('1987-12-11')
    mother.gender = MemberGender.FEMALE
    await em.persistAndFlush(mother)

    const firstCousin = new Member()
    firstCousin.firstName = 'Chloe'
    firstCousin.lastName = 'Miller'
    firstCousin.birthDate = new Date('2010-03-14')
    firstCousin.gender = MemberGender.FEMALE
    await em.persistAndFlush(firstCousin)

    const secondCousin = new Member()
    secondCousin.firstName = 'Lucas'
    secondCousin.lastName = 'Miller'
    secondCousin.birthDate = new Date('2012-05-06')
    secondCousin.gender = MemberGender.MALE
    await em.persistAndFlush(secondCousin)

    const thirdCousin = new Member()
    thirdCousin.firstName = 'Zoe'
    thirdCousin.lastName = 'Miller'
    thirdCousin.birthDate = new Date('2015-11-27')
    thirdCousin.gender = MemberGender.FEMALE
    await em.persistAndFlush(thirdCousin)

    const fourthCousin = new Member()
    fourthCousin.firstName = 'Ella'
    fourthCousin.lastName = 'Wilson'
    fourthCousin.birthDate = new Date('2014-03-22')
    fourthCousin.gender = MemberGender.FEMALE
    await em.persistAndFlush(fourthCousin)

    const fifthCousin = new Member()
    fifthCousin.firstName = 'Grace'
    fifthCousin.lastName = 'Wilson'
    fifthCousin.birthDate = new Date('2018-07-21')
    fifthCousin.gender = MemberGender.FEMALE
    await em.persistAndFlush(fifthCousin)

    const firstChild = new Member()
    firstChild.firstName = 'Lily'
    firstChild.lastName = 'Doe'
    firstChild.birthDate = new Date('2019-04-15')
    firstChild.gender = MemberGender.FEMALE
    await em.persistAndFlush(firstChild)

    const secondChild = new Member()
    secondChild.firstName = 'Ava'
    secondChild.lastName = 'Doe'
    secondChild.birthDate = new Date('2021-08-06')
    secondChild.gender = MemberGender.FEMALE
    await em.persistAndFlush(secondChild)

    // Create relations

    // Spouses
    const greatGrandparentsRel = new Relation()
    greatGrandparentsRel.type = RelationType.SPOUSE
    greatGrandparentsRel.member1 = greatGrandmother
    greatGrandparentsRel.member2 = greatGrandfather
    await em.persistAndFlush(greatGrandparentsRel)

    const grandparentsRel = new Relation()
    grandparentsRel.type = RelationType.SPOUSE
    grandparentsRel.member1 = grandmother
    grandparentsRel.member2 = grandfather
    await em.persistAndFlush(grandparentsRel)

    const auntUncleRel = new Relation()
    auntUncleRel.type = RelationType.SPOUSE
    auntUncleRel.member1 = aunt
    auntUncleRel.member2 = uncle
    await em.persistAndFlush(auntUncleRel)

    const secondAuntUncleRel = new Relation()
    secondAuntUncleRel.type = RelationType.SPOUSE
    secondAuntUncleRel.member1 = secondAunt
    secondAuntUncleRel.member2 = secondUncle
    await em.persistAndFlush(secondAuntUncleRel)

    const parentsRel = new Relation()
    parentsRel.type = RelationType.SPOUSE
    parentsRel.member1 = mother
    parentsRel.member2 = father
    await em.persistAndFlush(parentsRel)

    // Parents
    await this.generateParentsRelations(em, grandfather, [greatGrandmother, greatGrandfather])

    await this.generateParentsRelations(em, aunt, [grandmother, grandfather])
    await this.generateParentsRelations(em, secondAunt, [grandmother, grandfather])
    await this.generateParentsRelations(em, father, [grandmother, grandfather])
    await this.generateParentsRelations(em, thirdAunt, [grandmother, grandfather])

    await this.generateParentsRelations(em, firstCousin, [aunt, uncle])
    await this.generateParentsRelations(em, secondCousin, [aunt, uncle])
    await this.generateParentsRelations(em, thirdCousin, [aunt, uncle])

    await this.generateParentsRelations(em, fourthCousin, [secondAunt, secondUncle])
    await this.generateParentsRelations(em, fifthCousin, [secondAunt, secondUncle])

    await this.generateParentsRelations(em, firstChild, [mother, father])
    await this.generateParentsRelations(em, secondChild, [mother, father])

    // Create user
    const user = new User()
    user.name = 'James Doe'
    user.email = 'admin@example.com'
    user.role = Role.ADMIN
    user.banned = false
    user.banReason = null
    user.banExpires = null
    user.emailVerified = true
    user.member = father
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
