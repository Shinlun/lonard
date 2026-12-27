import type { AssistantActionDefinition } from '../assistant-actions'
import { AssistantActionService } from '../assistant-action.service'
import { createActionStore } from './assistant-action.fixtures'
import { mockFamilyApi, NOW, SESSION, toolUse, USER_ID } from './family-api.fixtures'

/** An action service with the in-memory action store and the family API. */
export function createActionHarness(definitions: AssistantActionDefinition[]) {
  const store = createActionStore()
  const api = mockFamilyApi()
  const service = new AssistantActionService(store.em as never, definitions, api.request)

  async function propose(name: string, input: object) {
    const { results, action } = await service.propose(USER_ID, [toolUse(name, input)], SESSION, NOW)
    if (!action) {
      throw new Error(`Not proposed: ${JSON.stringify(results)}`)
    }
    // Proposing never writes Lonard data
    expect(api.writes()).toEqual([])
    return action
  }

  return {
    store,
    api,
    propose,
    confirm: async (actionId: string) => service.execute(await service.claim(USER_ID, actionId, NOW), SESSION),
    proposeAndConfirm: async (name: string, input: object) => {
      const action = await propose(name, input)
      return service.execute(await service.claim(USER_ID, action.id, NOW), SESSION)
    },
    /** Proposes a refused call and returns the message for the model. */
    refused: async (name: string, input: object) => {
      const { results, action } = await service.propose(USER_ID, [toolUse(name, input)], SESSION, NOW)
      expect(action).toBeUndefined()
      expect(results[0].is_error).toBe(true)
      expect(store.rows).toEqual([])
      expect(api.writes()).toEqual([])
      return String(results[0].content)
    },
  }
}
