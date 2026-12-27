import { createBetterAuth } from '../../config/better-auth.config'

describe('better auth config', () => {
  it('refuses public sign-up: accounts are created from a member', async () => {
    const auth = createBetterAuth({
      secret: 'test-secret',
      trustedOrigins: ['http://localhost:5173'],
      // Never reached: the request is refused before any query
      connectionStringUrl: 'postgresql://unused:unused@localhost:1/unused',
    })

    const response = await auth.handler(new Request('http://localhost:3000/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'origin': 'http://localhost:5173' },
      body: JSON.stringify({ email: 'stranger@example.com', password: 'Password123!', name: 'Stranger' }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'EMAIL_AND_PASSWORD_SIGN_UP_IS_NOT_ENABLED' })
  })
})
