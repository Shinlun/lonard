import z from 'zod'

export const restoreDemoResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
}).meta({
  title: 'RestoreDemoResponseSchema',
  description: 'Result of restoring the demo environment to its frozen dataset',
})

export type RestoreDemoResponseDto = z.infer<typeof restoreDemoResponseSchema>
