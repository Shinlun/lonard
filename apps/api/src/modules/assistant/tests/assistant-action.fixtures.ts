import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { AssistantAction } from '../assistant-action.entity'
import { AssistantActionDefinition, defineAssistantAction } from '../assistant-actions'
import { AssistantConversation } from '../assistant-conversation.entity'

export const MEMBER_ID = '00000000-0000-4000-8000-0000000000a1'

type Condition = unknown
type Row = AssistantAction & { user: string }

function matches(row: Row, where: Record<string, Condition>): boolean {
  return Object.entries(where).every(([key, condition]) => {
    const value = (row as unknown as Record<string, unknown>)[key]
    if (condition === null) {
      return value == null
    }
    if (condition && typeof condition === 'object' && !(condition instanceof Date)) {
      const operators = condition as { $in?: unknown[], $gt?: Date, $lte?: Date }
      return (!operators.$in || operators.$in.includes(value))
        && (!operators.$gt || (value as Date) > operators.$gt)
        && (!operators.$lte || (value as Date) <= operators.$lte)
    }
    return value === condition
  })
}

/**
 * The `assistant_action` table in memory. Each `nativeUpdate` checks its conditions and writes
 * in one step, like an SQL `UPDATE ... WHERE`: of two concurrent claims, only one matches.
 */
export function createActionStore() {
  const rows: Row[] = []
  const find = (where: Record<string, Condition>) => rows.filter(row => matches(row, where)).map(row => structuredClone(row))
  const em = {
    create: (_entity: unknown, data: object) => ({ ...data }),
    persistAndFlush: async (row: Row) => {
      row.id ??= randomUUID()
      rows.push(structuredClone(row))
    },
    find: jest.fn(async (_entity: unknown, where: Record<string, Condition>) => find(where)),
    findOne: jest.fn(async (_entity: unknown, where: Record<string, Condition>) => find(where)[0] ?? null),
    findOneOrFail: jest.fn(async (entity: unknown, where: Record<string, Condition>) => {
      if (entity === AssistantConversation) {
        return { id: 'conversation-1' }
      }
      const [row] = find(where)
      if (!row) {
        throw new Error('Not found')
      }
      return row
    }),
    nativeUpdate: jest.fn(async (_entity: unknown, where: Record<string, Condition>, data: object) => {
      await Promise.resolve()
      const matched = rows.filter(row => matches(row, where))
      matched.forEach(row => Object.assign(row, structuredClone(data)))
      return matched.length
    }),
  }
  return { rows, em }
}

const renamePayloadSchema = z.strictObject({ memberId: z.uuid(), firstName: z.string().trim().min(1) })

/** A test action: renames a member, then adds a note to it. */
export const renameMemberAction = defineAssistantAction<z.infer<typeof renamePayloadSchema>>({
  tool: {
    name: 'rename_member',
    description: 'Test action',
    strict: true,
    input_schema: { type: 'object', properties: { memberId: { type: 'string' }, firstName: { type: 'string' } }, required: ['memberId', 'firstName'], additionalProperties: false },
  },
  payloadSchema: renamePayloadSchema,
  async prepare(payload, api) {
    const member = await api.call('GET', `/members/${payload.memberId}`) as { firstName: string }
    return {
      card: { isDestructive: false, fields: [{ name: 'firstName', oldValue: member.firstName, newValue: payload.firstName }], alsoDeleted: [] },
      snapshot: { firstName: member.firstName },
    }
  },
  steps: [
    { name: 'rename', run: (payload, api) => api.call('PATCH', `/members/${payload.memberId}`, { firstName: payload.firstName }) },
    { name: 'add_note', run: (payload, api, outputs) => api.call('POST', `/members/${payload.memberId}/notes`, { renamedTo: (outputs.rename as { firstName: string }).firstName }) },
  ],
})

/** A test action with a loose schema: forbidden fields must be refused anyway. */
export const looseAction: AssistantActionDefinition = {
  tool: { name: 'loose_action', description: 'Test action', strict: true, input_schema: { type: 'object', properties: {}, additionalProperties: true } },
  payloadSchema: z.looseObject({}),
  prepare: async () => ({ card: { isDestructive: false, fields: [], alsoDeleted: [] }, snapshot: null }),
  steps: [],
}
