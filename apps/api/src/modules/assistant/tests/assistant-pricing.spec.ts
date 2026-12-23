import { ASSISTANT_MODEL, calculateUsageCost, getModelPricing, MODEL_PRICING } from '../assistant-pricing'

describe('calculateUsageCost', () => {
  const pricing = MODEL_PRICING[ASSISTANT_MODEL]

  it('prices input and output tokens', () => {
    const cost = calculateUsageCost({ input_tokens: 1_000_000, output_tokens: 100_000 }, ASSISTANT_MODEL)
    expect(cost.costUsd).toBeCloseTo(pricing.input + pricing.output / 10)
    expect(cost).toMatchObject({ inputTokens: 1_000_000, outputTokens: 100_000, cacheCreationInputTokens: 0, cacheReadInputTokens: 0 })
  })

  it('prices cache reads and writes, at the 5-minute rate without a TTL breakdown', () => {
    const cost = calculateUsageCost({
      input_tokens: 0,
      output_tokens: 0,
      cache_creation_input_tokens: 1_000_000,
      cache_read_input_tokens: 2_000_000,
    }, ASSISTANT_MODEL)
    expect(cost.costUsd).toBeCloseTo(pricing.cacheWrite5m + 2 * pricing.cacheRead)
    expect(cost).toMatchObject({ cacheCreationInputTokens: 1_000_000, cacheReadInputTokens: 2_000_000 })
  })

  it('prices cache writes by TTL when the breakdown is given', () => {
    const cost = calculateUsageCost({
      cache_creation_input_tokens: 3_000_000,
      cache_creation: { ephemeral_5m_input_tokens: 1_000_000, ephemeral_1h_input_tokens: 2_000_000 },
    }, ASSISTANT_MODEL)
    expect(cost.costUsd).toBeCloseTo(pricing.cacheWrite5m + 2 * pricing.cacheWrite1h)
  })

  it('sums the iterations with compaction instead of the top-level totals', () => {
    const cost = calculateUsageCost({
      // Top-level totals leave out the summary
      input_tokens: 10,
      output_tokens: 10,
      iterations: [
        { type: 'compaction', input_tokens: 1_000_000, output_tokens: 100_000 },
        { type: 'message', input_tokens: 500_000, output_tokens: 50_000, cache_read_input_tokens: 1_000_000 },
      ],
    }, ASSISTANT_MODEL)
    expect(cost.inputTokens).toBe(1_500_000)
    expect(cost.outputTokens).toBe(150_000)
    expect(cost.cacheReadInputTokens).toBe(1_000_000)
    expect(cost.costUsd).toBeCloseTo(1.5 * pricing.input + 0.15 * pricing.output + pricing.cacheRead)
  })

  it('prices an iteration with the model that ran it', () => {
    const cost = calculateUsageCost({
      iterations: [{ type: 'fallback_message', model: 'claude-opus-5-5', input_tokens: 1_000_000 }],
    }, ASSISTANT_MODEL)
    expect(cost.costUsd).toBeCloseTo(MODEL_PRICING['claude-opus-5-5'].input)
  })

  it('prices an unknown model as the most expensive known one', () => {
    const highest = Math.max(...Object.values(MODEL_PRICING).map(({ output }) => output))
    expect(getModelPricing('unknown-model').output).toBe(highest)
  })
})
