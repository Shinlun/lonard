import Anthropic from '@anthropic-ai/sdk'
import { EntityManager } from '@mikro-orm/postgresql'
import { BadGatewayException, BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common'
import { config } from '../../config/env.config'
import { AssistantAccountLock } from './assistant-account-lock'
import { AssistantCredential, AssistantKeySource, decryptApiKey, encryptApiKey, getApiKeyFormat, getAssistantApiKey, getKeyEncryptionSecret } from './assistant-api-key'
import { AssistantApiKey } from './assistant-api-key.entity'
import { AssistantClaudeClient } from './assistant-claude.client'
import { AssistantConversation } from './assistant-conversation.entity'

/**
 * The personal Anthropic key of each account. The key is never returned, logged or sent
 * anywhere but to Anthropic, for the account that added it.
 */
@Injectable()
export class AssistantApiKeyService {
  private readonly logger = new Logger(AssistantApiKeyService.name)

  constructor(
    private readonly em: EntityManager,
    private readonly claude: AssistantClaudeClient,
    private readonly lock: AssistantAccountLock,
  ) {}

  /**
   * The key the account's calls use: its personal key when it has one, else the common key.
   * A stored key that cannot be decrypted (no secret, or the secret changed) is ignored.
   * In demo, only the common key is used.
   */
  async getCredential(userId: string): Promise<AssistantCredential> {
    if (config.env === 'demo') {
      return { source: AssistantKeySource.COMMON, apiKey: getAssistantApiKey() }
    }

    const row = await this.em.findOne(AssistantApiKey, { user: userId })
    const secret = getKeyEncryptionSecret()
    if (row && secret) {
      try {
        return { source: AssistantKeySource.PERSONAL, apiKey: decryptApiKey(row.encryptedKey, secret, userId), lastFour: row.lastFour }
      }
      catch {
        this.logger.warn('A personal assistant key could not be decrypted (ASSISTANT_KEY_ENCRYPTION_SECRET changed?): the common key applies')
      }
    }
    else if (row) {
      this.logger.warn('ASSISTANT_KEY_ENCRYPTION_SECRET is not set: a stored personal assistant key is ignored')
    }
    return { source: AssistantKeySource.COMMON, apiKey: getAssistantApiKey() }
  }

  /**
   * Adds or replaces the account's key, after checking it with Anthropic, and deletes the
   * account's conversation: part of its history is tied to the Anthropic account that produced it.
   */
  async setKey(userId: string, apiKey: string): Promise<void> {
    await this.lock.run(userId, async () => {
      if (!config.assistant.enabled || config.env === 'demo') {
        throw new ForbiddenException('ASSISTANT_UNAVAILABLE')
      }
      const secret = getKeyEncryptionSecret()
      if (!secret) {
        throw new ForbiddenException('ASSISTANT_PERSONAL_KEY_UNAVAILABLE')
      }

      const format = getApiKeyFormat(apiKey)
      if (format === 'subscription_token') {
        throw new BadRequestException('ASSISTANT_API_KEY_SUBSCRIPTION_TOKEN')
      }
      if (format !== 'console') {
        throw new BadRequestException('ASSISTANT_API_KEY_INVALID_FORMAT')
      }

      if (!await this.isAccepted(apiKey)) {
        throw new BadRequestException('ASSISTANT_API_KEY_INVALID')
      }

      await this.em.transactional(async (em) => {
        await em.nativeDelete(AssistantApiKey, { user: userId })
        await em.insert(AssistantApiKey, { user: userId, encryptedKey: encryptApiKey(apiKey, secret, userId), lastFour: apiKey.slice(-4), createdAt: new Date() })
        await em.nativeDelete(AssistantConversation, { user: userId })
      })
    })
  }

  /** Deletes the account's key, if any, and then its conversation. The common key and limits apply again. */
  async deleteKey(userId: string): Promise<void> {
    await this.lock.run(userId, async () => {
      await this.em.transactional(async (em) => {
        const deleted = await em.nativeDelete(AssistantApiKey, { user: userId })
        if (deleted > 0) {
          await em.nativeDelete(AssistantConversation, { user: userId })
        }
      })
    })
  }

  private async isAccepted(apiKey: string): Promise<boolean> {
    try {
      return await this.claude.isApiKeyAccepted(apiKey)
    }
    catch (error) {
      // Only the status: the error could quote the request
      const status = error instanceof Anthropic.APIError ? error.status ?? 'none' : 'none'
      this.logger.error(`Could not check a personal assistant key with Anthropic (status ${status})`)
      throw new BadGatewayException('ASSISTANT_API_KEY_CHECK_FAILED')
    }
  }
}
