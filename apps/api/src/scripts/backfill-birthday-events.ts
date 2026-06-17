/* eslint-disable no-console */

/**
 * One-off, idempotent backfill for missing member BIRTHDAY events.
 *
 * Birthdays on the calendar are stored as recurring (yearly) `Event` rows of
 * type BIRTHDAY, created by MembersService when a member is added or edited.
 * Members imported from the legacy database (see import-legacy.ts) were created
 * directly via the ORM and never got those events, so their birthdays were
 * invisible on the calendar (and, after aligning the weekly recap to the same
 * source, in the recap email too).
 *
 * This script creates the missing BIRTHDAY event for every member that has a
 * `birthDate` but no BIRTHDAY event yet. It is safe to re-run: members that
 * already have an event are skipped.
 *
 * Run with: pnpm --filter @lonestone/api backfill:birthdays
 */

import process from 'node:process'
import { MikroORM } from '@mikro-orm/postgresql'
import createMikroOrmOptions from '../config/mikro-orm.config'
import { Event, EventType } from '../modules/events/events.entity'
import { Member } from '../modules/members/members.entity'

async function main(): Promise<void> {
  const orm = await MikroORM.init(createMikroOrmOptions())
  const em = orm.em.fork()

  const stats = {
    membersWithBirthDate: 0,
    eventsCreated: 0,
    alreadyPresent: 0,
  }

  try {
    const members = await em.find(Member, { birthDate: { $ne: null } })
    stats.membersWithBirthDate = members.length

    const existingBirthdays = await em.find(
      Event,
      { type: EventType.BIRTHDAY },
      { fields: ['createdBy'] },
    )
    const memberIdsWithBirthday = new Set(existingBirthdays.map(event => event.createdBy.id))

    for (const member of members) {
      if (!member.birthDate || memberIdsWithBirthday.has(member.id)) {
        stats.alreadyPresent++
        continue
      }

      em.create(Event, {
        title: `${member.firstName} ${member.lastName}`,
        startDate: member.birthDate,
        endDate: member.birthDate,
        allDay: true,
        type: EventType.BIRTHDAY,
        recurrence: { freq: 'YEARLY' },
        public: true,
        createdBy: member,
        createdAt: new Date(),
      })
      stats.eventsCreated++
    }

    await em.flush()

    console.info('\nBirthday events backfill complete:')
    console.table(stats)
  }
  finally {
    await orm.close()
  }
}

main().catch((error) => {
  console.error('Birthday events backfill failed:', error)
  process.exit(1)
})
