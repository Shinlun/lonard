import { ConflictException, Injectable } from '@nestjs/common'

/**
 * One assistant operation at a time per account: an answer, a confirmation or a key change.
 * In memory: this holds as long as the API runs as a single process. It also keeps
 * `appendMessages` from running concurrently for one account.
 */
@Injectable()
export class AssistantAccountLock {
  private readonly lockedAccounts = new Set<string>()

  /** Taken before any await, so that two requests of one account cannot both pass. 409 `ASSISTANT_BUSY` otherwise. */
  async run<T>(userId: string, operation: () => Promise<T>): Promise<T> {
    if (this.lockedAccounts.has(userId)) {
      throw new ConflictException('ASSISTANT_BUSY')
    }
    this.lockedAccounts.add(userId)

    try {
      return await operation()
    }
    finally {
      this.lockedAccounts.delete(userId)
    }
  }
}
