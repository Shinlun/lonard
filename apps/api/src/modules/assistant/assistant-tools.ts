import type { BetaTool, BetaToolResultBlockParam, BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { UserPreferencesDto } from '../auth/contracts/auth.contract'
import type { EventDto, EventMemberDto } from '../events/contracts/events.contract'
import type { GenealogyTreeDto, MemberDto, MemberRelationDto, PaginatedMemberDto } from '../members/contracts/members.contract'
import { z } from 'zod'
import { config } from '../../config/env.config'
import { API_PREFIX } from '../../openapi'
import { uiPreferencesSchema } from '../auth/contracts/auth.contract'

/**
 * Read tools of the assistant. They call the existing HTTP routes of the API with the session
 * cookie of the user, so `AuthGuard` and the controllers apply the user's access rights.
 * Never call the services from here: it would bypass those checks.
 * The user's identity comes from the forwarded session only, never from a tool argument.
 *
 * The definitions are a constant, in a fixed order, so that the prompt cache stays valid.
 */
export const ASSISTANT_TOOLS: BetaTool[] = [
  {
    name: 'search_members',
    description: 'Searches the family members by first name, last name, birth name or nickname. Returns at most 10 members with their id. Use it to find the id of a person mentioned by name.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Part of a name, for example "Bob" or "Martin"' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_member',
    description: 'Gets the details of one member: names, birth and death dates, contact details, whether they have an account, parents, spouse, partners, children and siblings. Parents, spouse, partners and children come with the relationId of their link and its dates.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        memberId: { type: 'string', description: 'Id of the member, from search_members' },
      },
      required: ['memberId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_genealogy_tree',
    description: 'Gets the family tree around a member: every member of the tree with the ids of their parents, partners, past partners, children and siblings. Use it for questions about family links (cousins, grandparents...).',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        memberId: { type: 'string', description: 'Id of the member the tree is centered on' },
      },
      required: ['memberId'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_events',
    description: 'Lists the calendar events the user can see in a month (birthdays, anniversaries and other events). Recurring events, such as birthdays, are always listed with their first date and recurrence rule.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        month: { type: 'string', description: 'Month in the format YYYY-MM, for example "2026-03"' },
      },
      required: ['month'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_event',
    description: 'Gets the details of one calendar event the user can see.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        eventId: { type: 'string', description: 'Id of the event, from list_events' },
      },
      required: ['eventId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_my_preferences',
    description: 'Gets the current preferences of the user you are talking to: theme color (and the available colors), which emails they receive (newContent: new posts and albums, eventsReminders: event reminders, recaps: periodic recaps) and the guided tours they completed. Only their own: the preferences of another member cannot be read.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
    },
  },
]

const SEARCH_LIMIT = 10

const toolInputSchemas = {
  search_members: z.object({ query: z.string().trim().min(1) }),
  get_member: z.object({ memberId: z.uuid() }),
  get_genealogy_tree: z.object({ memberId: z.uuid() }),
  list_events: z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }),
  get_event: z.object({ eventId: z.uuid() }),
  get_my_preferences: z.object({}),
}

type ToolName = keyof typeof toolInputSchemas

function isToolName(name: string): name is ToolName {
  return Object.hasOwn(toolInputSchemas, name)
}

/** A tool failure the assistant can explain to the user. */
export class AssistantToolError extends Error {}

/** What the tools need from the incoming request: the headers that carry the session. */
export interface AssistantToolSession {
  cookie?: string
}

/** Sends one GET request to the API. Replaced in tests. */
export type ApiGet = (path: string, session: AssistantToolSession) => Promise<{ status: number, body: unknown }>

export type ApiMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

/** Sends one request to the API, with a JSON body. Replaced in tests. */
export type ApiRequest = (method: ApiMethod, path: string, session: AssistantToolSession, body?: unknown) => Promise<{ status: number, body: unknown }>

/** Calls the API itself on the loopback interface, forwarding the session cookie. */
export const loopbackApiRequest: ApiRequest = async (method, path, session, body) => {
  const response = await fetch(`http://127.0.0.1:${config.apiPort}${API_PREFIX}${path}`, {
    method,
    headers: {
      accept: 'application/json',
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(session.cookie ? { cookie: session.cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const responseBody = response.headers.get('content-type')?.includes('application/json') ? await response.json() : undefined
  return { status: response.status, body: responseBody }
}

export const loopbackApiGet: ApiGet = (path, session) => loopbackApiRequest('GET', path, session)

const date = (value: Date | string | null | undefined) => value ? new Date(value).toISOString().slice(0, 10) : null
function name(member: { firstName: string, lastName: string, nickname?: string | null }) {
  return [member.firstName, member.lastName].join(' ') + (member.nickname ? ` (${member.nickname})` : '')
}

function toMemberSummary(member: Pick<MemberDto, 'id' | 'firstName' | 'lastName' | 'birthName' | 'nickname' | 'birthDate' | 'deathDate' | 'city'>) {
  return {
    id: member.id,
    name: name(member),
    birthName: member.birthName ?? null,
    birthDate: date(member.birthDate),
    deathDate: date(member.deathDate),
    city: member.city ?? null,
  }
}

function toRelative(relation: { member: { id: string, firstName: string, lastName: string, nickname?: string | null } }) {
  return { id: relation.member.id, name: name(relation.member) }
}

/** A parent, child, spouse or partner, with the id of the relation (for the write tools) and its dates. */
function toLinkedRelative(relation: MemberRelationDto) {
  return { ...toRelative(relation), relationId: relation.id, startedAt: date(relation.startedAt), endedAt: date(relation.endedAt) }
}

function toMemberDetails(member: MemberDto) {
  return {
    ...toMemberSummary(member),
    gender: member.gender,
    address: [member.address, member.zip, member.city, member.country].filter(Boolean).join(', ') || null,
    phoneNumber: member.phoneNumber ?? null,
    email: member.email || null,
    hasAccount: !!member.authUser,
    parents: member.parents?.map(toLinkedRelative) ?? [],
    spouse: member.spouse ? toLinkedRelative(member.spouse) : null,
    partners: member.partners?.map(toLinkedRelative) ?? [],
    children: member.children?.map(toLinkedRelative) ?? [],
    // Their relation is with a parent, not with the member
    siblings: member.siblings?.map(toRelative) ?? [],
  }
}

function toEvent(event: EventDto) {
  const person = (member: EventMemberDto) => ({ id: member.id, name: name(member) })
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    type: event.type,
    startDate: event.allDay ? date(event.startDate) : new Date(event.startDate).toISOString(),
    endDate: event.allDay ? date(event.endDate) : new Date(event.endDate).toISOString(),
    allDay: event.allDay,
    recurrence: event.recurrence,
    createdBy: person(event.createdBy),
    guests: event.guests.map(person),
  }
}

/** Turns an HTTP error of the API into a message for the assistant. */
function toToolError(status: number, body: unknown, notFound: string): AssistantToolError {
  const message = typeof body === 'object' && body && 'message' in body ? String(body.message) : ''
  if (message === 'MEMBER_NOT_FOUND') {
    return new AssistantToolError('The user\'s account is not linked to a family member, so the calendar is not available to them. An administrator can link their account to their member profile.')
  }
  if (status === 404) {
    return new AssistantToolError(notFound)
  }
  if (status === 401 || status === 403) {
    return new AssistantToolError('The user is not allowed to read this.')
  }
  return new AssistantToolError('Lonard could not answer this request. Try again later.')
}

async function getJson(apiGet: ApiGet, path: string, session: AssistantToolSession, notFound: string): Promise<unknown> {
  const { status, body } = await apiGet(path, session)
  if (status < 200 || status >= 300) {
    throw toToolError(status, body, notFound)
  }
  return body
}

async function runTool(apiGet: ApiGet, toolName: ToolName, rawInput: unknown, session: AssistantToolSession): Promise<unknown> {
  const parsed = toolInputSchemas[toolName].safeParse(rawInput)
  if (!parsed.success) {
    throw new AssistantToolError(`Invalid input: ${parsed.error.issues.map(issue => `${issue.path.join('.')} ${issue.message}`).join('; ')}`)
  }
  const input = parsed.data as Record<string, string>

  switch (toolName) {
    case 'search_members': {
      const query = new URLSearchParams({ search: input.query, pageSize: String(SEARCH_LIMIT), offset: '0' })
      const page = await getJson(apiGet, `/members/search?${query}`, session, 'No member found.') as PaginatedMemberDto
      return { members: page.data.map(toMemberSummary), hasMore: page.meta.hasMore }
    }
    case 'get_member': {
      const member = await getJson(apiGet, `/members/${encodeURIComponent(input.memberId)}`, session, 'This member does not exist.') as MemberDto
      return toMemberDetails(member)
    }
    case 'get_genealogy_tree': {
      const tree = await getJson(apiGet, `/members/${encodeURIComponent(input.memberId)}/genealogy-tree`, session, 'This member does not exist.') as GenealogyTreeDto
      return tree.map(item => ({
        id: item.id,
        name: name(item.member),
        gender: item.member.gender,
        birthDate: date(item.member.birthDate),
        deathDate: date(item.member.deathDate),
        parents: item.parents,
        partners: item.partners,
        pastPartners: item.pastPartners,
        children: item.children,
        siblings: item.siblings,
      }))
    }
    case 'list_events': {
      const events = await getJson(apiGet, `/events?date=${input.month}-01`, session, 'No event found.') as EventDto[]
      return events.map(toEvent)
    }
    case 'get_event': {
      // The route only returns events the user can see: a hidden event is reported as not found
      const event = await getJson(apiGet, `/events/${encodeURIComponent(input.eventId)}`, session, 'This event does not exist or the user cannot see it.') as EventDto
      return toEvent(event)
    }
    case 'get_my_preferences': {
      const preferences = await getJson(apiGet, '/users/me/preferences', session, 'The preferences of the user were not found.') as UserPreferencesDto
      return {
        themeColor: preferences.uiPreferences.primaryColor,
        availableThemeColors: uiPreferencesSchema.shape.primaryColor.options,
        emails: preferences.emailPreferences,
        completedTours: Object.keys(preferences.completedTours),
      }
    }
  }
}

/**
 * Runs the tool calls of one response and returns their results, in the same order.
 * A failing tool gives an `is_error` result the assistant can explain; it never throws.
 */
export async function runToolCalls(apiGet: ApiGet, toolUses: BetaToolUseBlock[], session: AssistantToolSession): Promise<BetaToolResultBlockParam[]> {
  return Promise.all(toolUses.map(async (toolUse): Promise<BetaToolResultBlockParam> => {
    try {
      if (!isToolName(toolUse.name)) {
        throw new AssistantToolError(`Unknown tool ${toolUse.name}.`)
      }
      const result = await runTool(apiGet, toolUse.name, toolUse.input, session)
      return { type: 'tool_result', tool_use_id: toolUse.id, content: JSON.stringify(result) }
    }
    catch (error) {
      const message = error instanceof AssistantToolError ? error.message : 'Lonard could not answer this request. Try again later.'
      return { type: 'tool_result', tool_use_id: toolUse.id, content: message, is_error: true }
    }
  }))
}
