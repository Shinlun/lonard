/** Prices in USD per million tokens. Cache writes depend on the cache TTL. */
export interface ModelPricing {
  input: number
  output: number
  cacheWrite5m: number
  cacheWrite1h: number
  cacheRead: number
}

/** The model the assistant uses. */
export const ASSISTANT_MODEL = 'claude-sonnet-5-6'

function listPricing(input: number, output: number, cacheRead: number): ModelPricing {
  return { input, output, cacheWrite5m: input * 1.25, cacheWrite1h: input * 2, cacheRead }
}

/**
 * Anthropic list prices (https://platform.claude.com/docs/en/about-claude/pricing).
 * Update this table when the model or its price changes. Server-side fallbacks can answer
 * with another model: each model call is priced with the model that ran it.
 */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  'claude-sonnet-5-6': listPricing(2, 10, 0.1),
  'claude-sonnet-5-5': listPricing(2, 10, 0.1),
  'claude-sonnet-5': listPricing(2, 10, 0.2),
  'claude-opus-5-5': listPricing(4, 20, 0.2),
  'claude-opus-5': listPricing(5, 25, 0.5),
  'claude-opus-4-8': listPricing(5, 25, 0.5),
}

/** An unknown model is priced as the most expensive known one, so that the budget is never underestimated. */
const FALLBACK_PRICING: ModelPricing = Object.values(MODEL_PRICING).reduce((max, pricing) =>
  pricing.output > max.output ? pricing : max,
)

export function getModelPricing(model: string): ModelPricing {
  return MODEL_PRICING[model] ?? FALLBACK_PRICING
}

/** Token counts of one model call, as in the Messages API `usage` (or one entry of `usage.iterations`). */
export interface TokenUsage {
  input_tokens?: number | null
  output_tokens?: number | null
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
  cache_creation?: {
    ephemeral_5m_input_tokens?: number | null
    ephemeral_1h_input_tokens?: number | null
  } | null
}

export interface UsageIteration extends TokenUsage {
  type?: string
  /** Set when another model ran this iteration (server-side fallback) */
  model?: string | null
}

export interface MessageUsage extends TokenUsage {
  /** With compaction (or fallbacks), the per-step usage. The top-level totals leave out the summary. */
  iterations?: UsageIteration[] | null
}

export interface UsageCost {
  inputTokens: number
  outputTokens: number
  cacheCreationInputTokens: number
  cacheReadInputTokens: number
  costUsd: number
}

function priceTokens(usage: TokenUsage, pricing: ModelPricing): UsageCost {
  const inputTokens = usage.input_tokens ?? 0
  const outputTokens = usage.output_tokens ?? 0
  const cacheCreationInputTokens = usage.cache_creation_input_tokens ?? 0
  const cacheReadInputTokens = usage.cache_read_input_tokens ?? 0

  // Without the TTL breakdown, cache writes are counted at the 5-minute rate (the default TTL)
  const cacheWrite1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0
  const cacheWrite5m = usage.cache_creation
    ? (usage.cache_creation.ephemeral_5m_input_tokens ?? 0)
    : cacheCreationInputTokens

  const costUsd = (
    inputTokens * pricing.input
    + outputTokens * pricing.output
    + cacheWrite5m * pricing.cacheWrite5m
    + cacheWrite1h * pricing.cacheWrite1h
    + cacheReadInputTokens * pricing.cacheRead
  ) / 1_000_000

  return { inputTokens, outputTokens, cacheCreationInputTokens, cacheReadInputTokens, costUsd }
}

/** Cost of one model call from the response `usage`. With `iterations`, their sum is the total. */
export function calculateUsageCost(usage: MessageUsage, model: string): UsageCost {
  const parts = usage.iterations?.length
    ? usage.iterations.map(iteration => priceTokens(iteration, getModelPricing(iteration.model ?? model)))
    : [priceTokens(usage, getModelPricing(model))]

  return parts.reduce((total, part) => ({
    inputTokens: total.inputTokens + part.inputTokens,
    outputTokens: total.outputTokens + part.outputTokens,
    cacheCreationInputTokens: total.cacheCreationInputTokens + part.cacheCreationInputTokens,
    cacheReadInputTokens: total.cacheReadInputTokens + part.cacheReadInputTokens,
    costUsd: total.costUsd + part.costUsd,
  }))
}
