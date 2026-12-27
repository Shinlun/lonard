import z from 'zod'

export const demoLanguageSchema = z.enum(['fr', 'en', 'kr']).meta({
  description: 'Language of the demo content and of the interface of the demo accounts',
})

export type DemoLanguage = z.infer<typeof demoLanguageSchema>

export const restoreDemoResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
}).meta({
  title: 'RestoreDemoResponseSchema',
  description: 'Result of restoring the demo environment to its frozen dataset',
})

export type RestoreDemoResponseDto = z.infer<typeof restoreDemoResponseSchema>
