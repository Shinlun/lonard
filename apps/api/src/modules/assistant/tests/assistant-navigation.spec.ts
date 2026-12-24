import type { BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { NAVIGATE_TOOL, resolveNavigation } from '../assistant-navigation'
import { ApiGet } from '../assistant-tools'
import { AssistantPage, assistantStreamEventSchema } from '../contracts/assistant.contract'

const MEMBER_ID = '00000000-0000-4000-8000-00000000000b'
const SESSION = { cookie: 'session' }
const navigate = (input: object): BetaToolUseBlock => ({ type: 'tool_use', id: 'call-navigate', name: 'navigate', input } as BetaToolUseBlock)

describe('assistant navigation', () => {
  const apiGet = jest.fn<ReturnType<ApiGet>, Parameters<ApiGet>>()

  beforeEach(() => {
    jest.clearAllMocks()
    apiGet.mockResolvedValue({ status: 200, body: { id: MEMBER_ID, firstName: 'Johnny', lastName: 'Lafrite' } })
  })

  it('is a strict tool with a typed destination, no URL or path', () => {
    expect(NAVIGATE_TOOL.strict).toBe(true)
    expect(NAVIGATE_TOOL.input_schema.additionalProperties).toBe(false)
    expect(Object.keys(NAVIGATE_TOOL.input_schema.properties as object)).toEqual(['page', 'memberId'])
    expect((NAVIGATE_TOOL.input_schema.properties as { page: { enum: string[] } }).page.enum)
      .toEqual(['home', 'timeline', 'calendar', 'members', 'member', 'genealogy', 'settings'])
  })

  it.each([AssistantPage.HOME, AssistantPage.TIMELINE, AssistantPage.CALENDAR, AssistantPage.MEMBERS, AssistantPage.GENEALOGY, AssistantPage.SETTINGS])('opens the %s page', async (page) => {
    const { result, destination } = await resolveNavigation(apiGet, navigate({ page, memberId: null }), SESSION)
    expect(destination).toEqual({ page })
    expect(result.is_error).toBeUndefined()
    expect(apiGet).not.toHaveBeenCalled()
  })

  it('opens a member\'s profile after checking the member with the user\'s session', async () => {
    const { result, destination } = await resolveNavigation(apiGet, navigate({ page: 'member', memberId: MEMBER_ID }), SESSION)
    expect(destination).toEqual({ page: 'member', memberId: MEMBER_ID })
    expect(apiGet).toHaveBeenCalledWith(`/members/${MEMBER_ID}`, SESSION)
    expect(result.content).toContain('Johnny Lafrite')
  })

  it('opens the family tree centered on a member', async () => {
    const { destination } = await resolveNavigation(apiGet, navigate({ page: 'genealogy', memberId: MEMBER_ID }), SESSION)
    expect(destination).toEqual({ page: 'genealogy', memberId: MEMBER_ID })
    expect(apiGet).toHaveBeenCalledWith(`/members/${MEMBER_ID}`, SESSION)
  })

  it.each([
    ['an unknown page', { page: 'admin', memberId: null }],
    ['a URL', { page: 'https://example.com', memberId: null }],
    ['a path', { url: '/members' }],
    ['a profile without member', { page: 'member', memberId: null }],
    ['a member id that is not a uuid', { page: 'member', memberId: '../users' }],
    ['a member on a page without member', { page: 'calendar', memberId: MEMBER_ID }],
    ['extra properties', { page: 'home', memberId: null, path: '/settings' }],
  ])('rejects %s without calling the API', async (_label, input) => {
    const { result, destination } = await resolveNavigation(apiGet, navigate(input), SESSION)
    expect(destination).toBeUndefined()
    expect(result).toEqual(expect.objectContaining({ is_error: true, content: expect.stringMatching(/^Invalid destination/) }))
    expect(apiGet).not.toHaveBeenCalled()
  })

  it.each([
    [404, 'This member does not exist: the page was not opened.'],
    [403, 'The user is not allowed to see this member: the page was not opened.'],
    [500, 'Lonard could not check this member: the page was not opened. Try again later.'],
  ])('does not open the profile when the API answers %i', async (status, message) => {
    apiGet.mockResolvedValue({ status, body: { message: 'Not found' } })
    const { result, destination } = await resolveNavigation(apiGet, navigate({ page: 'member', memberId: MEMBER_ID }), SESSION)
    expect(destination).toBeUndefined()
    expect(result).toEqual({ type: 'tool_result', tool_use_id: 'call-navigate', content: message, is_error: true })
  })

  it('sends destinations the stream contract accepts', () => {
    expect(assistantStreamEventSchema.safeParse({ type: 'navigate', destination: { page: 'member', memberId: MEMBER_ID } }).success).toBe(true)
    expect(assistantStreamEventSchema.safeParse({ type: 'navigate', destination: { page: 'member' } }).success).toBe(false)
  })
})
