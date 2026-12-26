import type { BetaTool, BetaToolResultBlockParam, BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { MemberDto } from '../members/contracts/members.contract'
import { ApiGet, AssistantToolSession } from './assistant-tools'
import { AssistantDestination, assistantNavigationInputSchema, AssistantPage } from './contracts/assistant.contract'

export const NAVIGATE_TOOL_NAME = 'navigate'

/**
 * Opens a page of Lonard for the user. Only a typed destination, never a URL or a path: the front
 * maps it to a route. The API checks it (and that the member exists for the user) before the
 * `navigate` event is sent.
 */
export const NAVIGATE_TOOL: BetaTool = {
  name: NAVIGATE_TOOL_NAME,
  description: 'Opens a page of Lonard for the user. Use it only when the user asks to see, open or go to something, never to answer a question. Pages: home, timeline (news feed), calendar, members (directory), member (a member\'s profile, needs memberId), genealogy (family tree, centered on memberId when given, else null) and settings. memberId comes from search_members; it is null for the other pages.',
  strict: true,
  input_schema: {
    type: 'object',
    properties: {
      page: { type: 'string', enum: Object.values(AssistantPage) },
      memberId: { type: ['string', 'null'], description: 'Id of the member, from search_members: required for member, optional for genealogy, null otherwise' },
    },
    required: ['page', 'memberId'],
    additionalProperties: false,
  },
}

export interface NavigationResult {
  result: BetaToolResultBlockParam
  /** Set when the destination is valid: sent to the front as a `navigate` event */
  destination?: AssistantDestination
}

function error(toolUse: BetaToolUseBlock, content: string): NavigationResult {
  return { result: { type: 'tool_result', tool_use_id: toolUse.id, content, is_error: true } }
}

/** Checks a `navigate` call. Never throws: an invalid destination gives an `is_error` result the assistant can explain. */
export async function resolveNavigation(apiGet: ApiGet, toolUse: BetaToolUseBlock, session: AssistantToolSession): Promise<NavigationResult> {
  const parsed = assistantNavigationInputSchema.safeParse(toolUse.input)
  if (!parsed.success) {
    return error(toolUse, `Invalid destination, the page was not opened: ${parsed.error.issues.map(issue => `${issue.path.join('.')} ${issue.message}`).join('; ')}`)
  }
  const destination = parsed.data

  let opened = `The ${destination.page} page is now open for the user.`
  if ('memberId' in destination && destination.memberId) {
    // Through the API with the user's session: a member the user cannot read does not exist for them
    const { status, body } = await apiGet(`/members/${encodeURIComponent(destination.memberId)}`, session)
    if (status === 404) {
      return error(toolUse, 'This member does not exist: the page was not opened.')
    }
    if (status === 401 || status === 403) {
      return error(toolUse, 'The user is not allowed to see this member: the page was not opened.')
    }
    if (status < 200 || status >= 300) {
      return error(toolUse, 'Lonard could not check this member: the page was not opened. Try again later.')
    }
    const member = body as Pick<MemberDto, 'firstName' | 'lastName'>
    opened = `The ${destination.page} page of ${member.firstName} ${member.lastName} is now open for the user.`
  }
  return { result: { type: 'tool_result', tool_use_id: toolUse.id, content: opened }, destination }
}
