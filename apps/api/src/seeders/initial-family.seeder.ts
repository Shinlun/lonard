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
    const mamita = new Member()
    mamita.firstName = 'Claude'
    mamita.lastName = 'Letellier'
    mamita.maidenName = 'Carrelet'
    mamita.nickname = 'Mamita'
    mamita.birthDate = new Date('1922-01-18')
    mamita.deathDate = new Date('2016-03-24')
    mamita.gender = MemberGender.FEMALE
    await em.persistAndFlush(mamita)

    const papito = new Member()
    papito.firstName = 'Jacques'
    papito.lastName = 'Letellier'
    papito.nickname = 'Papito'
    papito.birthDate = new Date('1916-11-17')
    papito.deathDate = new Date('1993-07-11')
    papito.gender = MemberGender.MALE
    await em.persistAndFlush(papito)

    const gerard = new Member()
    gerard.firstName = 'Gerard'
    gerard.lastName = 'Letellier'
    gerard.nickname = 'Paddy'
    gerard.birthDate = new Date('1953-01-06')
    gerard.gender = MemberGender.MALE
    await em.persistAndFlush(gerard)

    const patricia = new Member()
    patricia.firstName = 'Patricia'
    patricia.lastName = 'Letellier'
    patricia.maidenName = 'd\'Augustin de Bourguisson'
    patricia.nickname = 'Machat'
    patricia.birthDate = new Date('1955-06-10')
    patricia.gender = MemberGender.FEMALE
    await em.persistAndFlush(patricia)

    const noemie = new Member()
    noemie.firstName = 'Noémie'
    noemie.lastName = 'Morvan'
    noemie.maidenName = 'Letellier'
    noemie.birthDate = new Date('1983-12-25')
    noemie.gender = MemberGender.FEMALE
    await em.persistAndFlush(noemie)

    const brune = new Member()
    brune.firstName = 'Brune'
    brune.lastName = 'Schwab'
    brune.maidenName = 'Letellier'
    brune.birthDate = new Date('1986-04-08')
    brune.gender = MemberGender.FEMALE
    await em.persistAndFlush(brune)

    const ronan = new Member()
    ronan.firstName = 'Ronan'
    ronan.lastName = 'Letellier'
    ronan.birthDate = new Date('1988-10-01')
    ronan.gender = MemberGender.MALE
    await em.persistAndFlush(ronan)

    const celeste = new Member()
    celeste.firstName = 'Céleste'
    celeste.lastName = 'Letellier'
    celeste.nickname = 'Célo'
    celeste.birthDate = new Date('1990-04-22')
    celeste.gender = MemberGender.FEMALE
    await em.persistAndFlush(celeste)

    const lionel = new Member()
    lionel.firstName = 'Lionel'
    lionel.lastName = 'Morvan'
    lionel.birthDate = new Date('1981-10-08')
    lionel.gender = MemberGender.MALE
    await em.persistAndFlush(lionel)

    const stan = new Member()
    stan.firstName = 'Stan'
    stan.lastName = 'Schwab'
    stan.birthDate = new Date('1986-10-08')
    stan.deathDate = new Date('2024-05-26')
    stan.gender = MemberGender.MALE
    await em.persistAndFlush(stan)

    const baekin = new Member()
    baekin.firstName = 'Baekin'
    baekin.lastName = 'Letellier'
    baekin.maidenName = 'Hong'
    baekin.birthDate = new Date('1991-10-09')
    baekin.gender = MemberGender.FEMALE
    await em.persistAndFlush(baekin)

    const mathilde = new Member()
    mathilde.firstName = 'Mathilde'
    mathilde.lastName = 'Morvan'
    mathilde.birthDate = new Date('2012-12-10')
    mathilde.gender = MemberGender.FEMALE
    await em.persistAndFlush(mathilde)

    const gaetan = new Member()
    gaetan.firstName = 'Gaétan'
    gaetan.lastName = 'Morvan'
    gaetan.birthDate = new Date('2014-04-06')
    gaetan.gender = MemberGender.MALE
    await em.persistAndFlush(gaetan)

    const elise = new Member()
    elise.firstName = 'Elise'
    elise.lastName = 'Morvan'
    elise.birthDate = new Date('2016-11-27')
    elise.gender = MemberGender.FEMALE
    await em.persistAndFlush(elise)

    const mia = new Member()
    mia.firstName = 'Mia'
    mia.lastName = 'Schwab'
    mia.birthDate = new Date('2016-03-22')
    mia.gender = MemberGender.FEMALE
    await em.persistAndFlush(mia)

    const alma = new Member()
    alma.firstName = 'Alma'
    alma.lastName = 'Schwab'
    alma.birthDate = new Date('2019-07-21')
    alma.gender = MemberGender.FEMALE
    await em.persistAndFlush(alma)

    const nola = new Member()
    nola.firstName = 'Nola'
    nola.lastName = 'Letellier'
    nola.birthDate = new Date('2021-04-15')
    nola.gender = MemberGender.FEMALE
    await em.persistAndFlush(nola)

    const amelie = new Member()
    amelie.firstName = 'Amélie'
    amelie.lastName = 'Letellier'
    amelie.birthDate = new Date('2023-04-06')
    amelie.gender = MemberGender.FEMALE
    await em.persistAndFlush(amelie)

    // Create relations

    // Spouses
    const mprel = new Relation()
    mprel.type = RelationType.SPOUSE
    mprel.member1 = mamita
    mprel.member2 = papito
    await em.persistAndFlush(mprel)

    const pgrel = new Relation()
    pgrel.type = RelationType.SPOUSE
    pgrel.member1 = patricia
    pgrel.member2 = gerard
    await em.persistAndFlush(pgrel)

    const nlrel = new Relation()
    nlrel.type = RelationType.SPOUSE
    nlrel.member1 = noemie
    nlrel.member2 = lionel
    await em.persistAndFlush(nlrel)

    const bsrel = new Relation()
    bsrel.type = RelationType.SPOUSE
    bsrel.member1 = brune
    bsrel.member2 = stan
    await em.persistAndFlush(bsrel)

    const brrel = new Relation()
    brrel.type = RelationType.SPOUSE
    brrel.member1 = baekin
    brrel.member2 = ronan
    await em.persistAndFlush(brrel)

    // Parents
    await this.generateParentsRelations(em, gerard, [mamita, papito])

    await this.generateParentsRelations(em, noemie, [patricia, gerard])
    await this.generateParentsRelations(em, brune, [patricia, gerard])
    await this.generateParentsRelations(em, ronan, [patricia, gerard])
    await this.generateParentsRelations(em, celeste, [patricia, gerard])

    await this.generateParentsRelations(em, mathilde, [noemie, lionel])
    await this.generateParentsRelations(em, gaetan, [noemie, lionel])
    await this.generateParentsRelations(em, elise, [noemie, lionel])

    await this.generateParentsRelations(em, mia, [brune, stan])
    await this.generateParentsRelations(em, alma, [brune, stan])

    await this.generateParentsRelations(em, nola, [baekin, ronan])
    await this.generateParentsRelations(em, amelie, [baekin, ronan])

    // Create user
    const user = new User()
    user.name = 'Ronan Letellier'
    user.email = 'ronanlet@gmail.com'
    user.role = Role.ADMIN
    user.banned = false
    user.banReason = null
    user.banExpires = null
    user.emailVerified = true
    user.member = ronan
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
