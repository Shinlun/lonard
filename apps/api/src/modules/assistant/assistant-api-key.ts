import { config } from '../../config/env.config'

/**
 * The only place that reads the Anthropic API key. Every Claude client must get its key here,
 * so that a personal key per account can be added later. Never log the returned value.
 */
export function getAssistantApiKey(): string | undefined {
  return config.assistant.anthropicApiKey
}
