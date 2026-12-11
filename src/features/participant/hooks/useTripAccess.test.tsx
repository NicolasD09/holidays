import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useJoinTrip } from '@/features/participant/hooks/useTripAccess'
import { qk } from '@/lib/queryKeys'

vi.mock('@/features/participant/api/joinTrip', () => ({
  joinTrip: vi.fn().mockResolvedValue({ trip_id: 't1' }),
}))
vi.mock('@/features/participant/api/currentParticipant', () => ({}))
vi.mock('@/features/participant/api/tripPreview', () => ({}))
vi.mock('@/features/trip/api/listCategories', () => ({}))

describe('useJoinTrip', () => {
  it('périme « ma fiche » : un participant supprimé qui revient ne reste pas bloqué', async () => {
    const client = new QueryClient()
    client.setQueryData(qk.me('t1'), null)
    const { result } = renderHook(() => useJoinTrip('abc'), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })

    await result.current.mutateAsync('Tom')

    expect(client.getQueryState(qk.me('t1'))?.isInvalidated).toBe(true)
  })
})
