import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useAvailability } from '@/features/voting/hooks/useAvailability'
import { qk } from '@/lib/queryKeys'
import type { AvailabilityEntry } from '@/lib/scoring'

vi.mock('@/features/voting/api/availabilities', () => ({
  setAvailability: vi.fn().mockResolvedValue(undefined),
}))

function setup() {
  const client = new QueryClient()
  client.setQueryData<AvailabilityEntry[]>(qk.availabilities('c1'), [])
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  const { result } = renderHook(() => useAvailability('c1', 't1', 'moi'), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  const paint = (day: string) =>
    act(async () => {
      await result.current.mutateAsync([{ day, status: 'yes' }])
    })
  const refetches = () =>
    invalidate.mock.calls.filter(
      ([filters]) =>
        JSON.stringify(filters?.queryKey) === JSON.stringify(qk.availabilities('c1')),
    ).length
  return { paint, refetches }
}

describe('useAvailability', () => {
  it('relit les disponibilités au premier jour peint, pas aux suivants', async () => {
    // En mode aveugle, ce premier jour ouvre la lecture de ceux des autres.
    const { paint, refetches } = setup()

    await paint('2027-07-01')
    expect(refetches()).toBe(1)

    await paint('2027-07-02')
    expect(refetches()).toBe(1)
  })
})
