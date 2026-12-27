import { NotFoundException } from '@nestjs/common'
import { UsersService } from './users.service'

function createService(rows: unknown[]) {
  const execute = jest.fn().mockResolvedValue(rows)
  const em = { getConnection: () => ({ execute }) }
  // eslint-disable-next-line ts/no-explicit-any
  return { service: new UsersService(em as any), execute }
}

describe('usersService tours', () => {
  it('merges the tour key in the database instead of overwriting the object', async () => {
    const { service, execute } = createService([{ completed_tours: { home: '2026-01-01T00:00:00.000Z' } }])

    const result = await service.completeTour('user-id', 'home')

    expect(result).toEqual({ home: '2026-01-01T00:00:00.000Z' })
    const [sql, params] = execute.mock.calls[0]
    expect(sql).toContain('jsonb_build_object(?::text, ?::text) || completed_tours')
    expect(sql).toContain('where id = ?')
    expect(params[0]).toBe('home')
    expect(params[2]).toBe('user-id')
  })

  it('keeps an existing completion date (existing value is on the right of ||)', async () => {
    const { service, execute } = createService([{ completed_tours: {} }])
    await service.completeTour('user-id', 'home')
    expect(execute.mock.calls[0][0]).toMatch(/jsonb_build_object\([^)]*\) \|\| completed_tours/)
  })

  it('throws when the user does not exist', async () => {
    const { service } = createService([])
    await expect(service.completeTour('x', 'home')).rejects.toBeInstanceOf(NotFoundException)
    await expect(service.resetTours('x')).rejects.toBeInstanceOf(NotFoundException)
  })

  it('resets all completions', async () => {
    const { service, execute } = createService([{ completed_tours: {} }])
    await expect(service.resetTours('user-id')).resolves.toEqual({})
    expect(execute.mock.calls[0][0]).toContain(`'{}'::jsonb`)
  })
})
