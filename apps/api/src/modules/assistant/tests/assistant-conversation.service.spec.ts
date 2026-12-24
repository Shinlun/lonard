import { AssistantConversation, AssistantMessage, AssistantMessageRole } from '../assistant-conversation.entity'
import { AssistantConversationService, toDisplayableMessages } from '../assistant-conversation.service'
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
