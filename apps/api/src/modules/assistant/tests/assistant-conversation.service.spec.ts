import { AssistantAction, AssistantActionStatus } from '../assistant-action.entity'
import { AssistantConversation, AssistantMessage, AssistantMessageRole } from '../assistant-conversation.entity'
import { AssistantConversationService, toDisplayableActions, toDisplayableMessages } from '../assistant-conversation.service'
import { AssistantUsage } from '../assistant-usage.entity'

const NOW = new Date('2026-03-31T03:00:00Z')

describe('assistantConversationService', () => {
  const tx = {
    findOne: jest.fn(),
    count: jest.fn(),
    create: jest.fn((_entity: unknown, data: object) => data),
  }
  const em = {
    find: jest.fn(),
    nativeDelete: jest.fn().mockResolvedValue(2),
    transactional: jest.fn((callback: (em: typeof tx) => Promise<void>) => callback(tx)),
  }
  const service = new AssistantConversationService(em as never, {} as never)

  beforeEach(() => jest.clearAllMocks())

  it('deletes only the conversation of the given account, never usage rows', async () => {
    await service.deleteConversation('user-1')
    expect(em.nativeDelete).toHaveBeenCalledTimes(1)
    expect(em.nativeDelete).toHaveBeenCalledWith(AssistantConversation, { user: 'user-1' })
    expect(em.nativeDelete).not.toHaveBeenCalledWith(AssistantUsage, expect.anything())
  })

  it('deletes conversations whose last message is more than 30 days old, never usage rows', async () => {
    expect(await service.deleteExpiredConversations(NOW)).toBe(2)
    expect(em.nativeDelete).toHaveBeenCalledTimes(1)
    expect(em.nativeDelete).toHaveBeenCalledWith(AssistantConversation, { lastMessageAt: { $lt: new Date('2026-03-01T03:00:00Z') } })
  })

  it('reads only the conversation of the given account', async () => {
    em.find.mockResolvedValue([])
    await service.getDisplayableConversation('user-1')
    expect(em.find).toHaveBeenCalledWith(AssistantMessage, { conversation: { user: 'user-1' } }, { orderBy: { position: 'asc' } })
    expect(em.find).toHaveBeenCalledWith(AssistantAction, { user: 'user-1' }, { orderBy: { createdAt: 'asc' } })
    await service.getHistory('user-1')
    expect(em.find).toHaveBeenLastCalledWith(AssistantMessage, { conversation: { user: 'user-1' } }, expect.objectContaining({ orderBy: { position: 'asc' } }))
  })

  it('returns the history unchanged, for the model', async () => {
    const content = [{ type: 'thinking', thinking: '...', signature: 'sig' }, { type: 'text', text: 'Hi' }]
    em.find.mockResolvedValue([{ role: AssistantMessageRole.ASSISTANT, content }])
    expect(await service.getHistory('user-1')).toEqual([{ role: AssistantMessageRole.ASSISTANT, content }])
  })

  it('creates the conversation on the first message', async () => {
    tx.findOne.mockResolvedValue(null)
    const content = [{ type: 'text', text: 'When is Bob\'s birthday?' }]
    await service.appendMessages('user-1', [{ role: AssistantMessageRole.USER, content }], NOW)

    expect(tx.findOne).toHaveBeenCalledWith(AssistantConversation, { user: 'user-1' })
    expect(tx.create).toHaveBeenCalledWith(AssistantConversation, { user: 'user-1', createdAt: NOW, lastMessageAt: NOW })
    expect(tx.count).not.toHaveBeenCalled()
    expect(tx.create).toHaveBeenCalledWith(AssistantMessage, expect.objectContaining({ role: AssistantMessageRole.USER, content, position: 0 }))
  })

  it('appends after the existing messages, stores content unchanged and moves the expiry', async () => {
    const conversation = { id: 'conversation-1', lastMessageAt: new Date('2026-03-01T00:00:00Z') }
    tx.findOne.mockResolvedValue(conversation)
    tx.count.mockResolvedValue(3)
    const toolUse = [{ type: 'tool_use', id: 'toolu_1', name: 'search_members', input: { query: 'Bob' }, caller: { type: 'direct' } }]
    const toolResult = [{ type: 'tool_result', tool_use_id: 'toolu_1', content: '[]' }]

    await service.appendMessages('user-1', [
      { role: AssistantMessageRole.ASSISTANT, content: toolUse },
      { role: AssistantMessageRole.USER, content: toolResult },
    ], NOW)

    expect(tx.create).toHaveBeenCalledTimes(2)
    expect(tx.create).toHaveBeenNthCalledWith(1, AssistantMessage, { conversation, role: AssistantMessageRole.ASSISTANT, content: toolUse, position: 3, createdAt: NOW })
    expect(tx.create).toHaveBeenNthCalledWith(2, AssistantMessage, { conversation, role: AssistantMessageRole.USER, content: toolResult, position: 4, createdAt: NOW })
    expect(conversation.lastMessageAt).toEqual(NOW)
  })

  it('does nothing without messages', async () => {
    await service.appendMessages('user-1', [])
    expect(em.transactional).not.toHaveBeenCalled()
  })
})

describe('toDisplayableMessages', () => {
  const createdAt = new Date('2026-03-15T12:00:00Z')

  it('keeps text only: no tool calls, tool results, thinking or summaries', () => {
    const messages = [
      // The date block added for the model is not displayed
      { id: 'm1', role: AssistantMessageRole.USER, content: [{ type: 'text', text: 'When is Bob\'s birthday?' }, { type: 'text', text: 'Today\'s date is 2026-03-15 (UTC).' }], createdAt },
      { id: 'm2', role: AssistantMessageRole.ASSISTANT, content: [
        { type: 'thinking', thinking: 'Search Bob', signature: 'sig' },
        { type: 'redacted_thinking', data: '...' },
        { type: 'tool_use', id: 'toolu_1', name: 'search_members', input: {} },
      ], createdAt },
      { id: 'm3', role: AssistantMessageRole.USER, content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: 'Bob, born 1950-04-02' }], createdAt },
      { id: 'm4', role: AssistantMessageRole.ASSISTANT, content: [
        { type: 'compaction', content: 'Summary of earlier messages' },
        { type: 'text', text: 'Bob was born ' },
        { type: 'text', text: 'on April 2.' },
      ], createdAt },
    ]

    expect(toDisplayableMessages(messages)).toEqual([
      { id: 'm1', role: AssistantMessageRole.USER, text: 'When is Bob\'s birthday?', createdAt },
      { id: 'm4', role: AssistantMessageRole.ASSISTANT, text: 'Bob was born on April 2.', createdAt },
    ])
  })

  it('hides the notes Lonard adds for the model, and the messages made only of them', () => {
    const messages = [
      { id: 'm1', role: AssistantMessageRole.USER, content: [{ type: 'text', text: 'Hello' }, { type: 'text', text: '[Lonard] The change you proposed was cancelled.' }, { type: 'text', text: 'Today\'s date is 2026-03-15 (UTC).' }], createdAt },
      { id: 'm2', role: AssistantMessageRole.USER, content: [{ type: 'text', text: '[Lonard] The change you proposed was done.' }, { type: 'text', text: 'Today\'s date is 2026-03-15 (UTC).' }], createdAt },
    ]
    expect(toDisplayableMessages(messages)).toEqual([{ id: 'm1', role: AssistantMessageRole.USER, text: 'Hello', createdAt }])
  })
})

describe('toDisplayableActions', () => {
  const createdAt = new Date('2026-03-15T12:00:00Z')
  const card = { isDestructive: false, fields: [{ name: 'firstName', newValue: 'Lucia' }], alsoDeleted: [] }
  const action = (id: string, toolUseId: string, status = AssistantActionStatus.PENDING, expiresAt = new Date('2026-03-15T12:15:00Z')) =>
    ({ id, toolUseId, type: 'create_member', status, reason: null, card, steps: [], expiresAt, createdAt })
  const messages = [
    { id: 'm1', position: 0, role: AssistantMessageRole.USER, content: [{ type: 'text', text: 'Create the baby' }], createdAt },
    // A proposal without text: the card goes after the question
    { id: 'm2', position: 1, role: AssistantMessageRole.ASSISTANT, content: [{ type: 'tool_use', id: 'toolu_1', name: 'create_member', input: {} }], createdAt },
    { id: 'm3', position: 2, role: AssistantMessageRole.USER, content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: 'Saved.' }], createdAt },
    { id: 'm4', position: 3, role: AssistantMessageRole.USER, content: [{ type: 'text', text: 'Her name is Lucia' }], createdAt },
    // A proposal with text: the card goes after it
    { id: 'm5', position: 4, role: AssistantMessageRole.ASSISTANT, content: [{ type: 'text', text: 'Here is the profile:' }, { type: 'tool_use', id: 'toolu_2', name: 'create_member', input: {} }], createdAt },
    { id: 'm6', position: 5, role: AssistantMessageRole.USER, content: [{ type: 'tool_result', tool_use_id: 'toolu_2', content: 'Saved.' }], createdAt },
  ]

  it('places each card after the last displayed message up to its proposal', () => {
    const actions = [action('a1', 'toolu_1', AssistantActionStatus.CANCELLED), action('a2', 'toolu_2')]
    expect(toDisplayableActions(messages, actions, createdAt).map(({ id, afterMessageId }) => [id, afterMessageId])).toEqual([['a1', 'm1'], ['a2', 'm5']])
  })

  it('shows a pending card past its expiry as expired, and keeps final states', () => {
    const later = new Date('2026-03-15T12:20:00Z')
    const actions = [action('a1', 'toolu_1', AssistantActionStatus.DONE), action('a2', 'toolu_2')]
    expect(toDisplayableActions(messages, actions, later).map(({ status }) => status)).toEqual([AssistantActionStatus.DONE, AssistantActionStatus.EXPIRED])
    expect(toDisplayableActions(messages, actions, createdAt)[1].status).toBe(AssistantActionStatus.PENDING)
  })

  it('returns the card without the internal fields', () => {
    const [displayed] = toDisplayableActions(messages, [action('a1', 'toolu_1')], createdAt)
    expect(displayed).not.toHaveProperty('toolUseId')
    expect(displayed).toEqual(expect.objectContaining({ id: 'a1', card, steps: [], afterMessageId: 'm1' }))
  })

  it('places a card whose proposal is not found by date, or first', () => {
    const before = new Date('2026-03-15T11:00:00Z')
    const actions = [{ ...action('a1', 'toolu_x'), createdAt: before }, action('a2', 'toolu_y')]
    expect(toDisplayableActions(messages, actions, createdAt).map(({ afterMessageId }) => afterMessageId)).toEqual([null, 'm5'])
  })
})
