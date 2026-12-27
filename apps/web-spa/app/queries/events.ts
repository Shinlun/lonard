import type { CreateEventSchema, EventSchema, UpdateEventSchema } from '@lonestone/openapi-generator'
import type { ApiError } from '@/types/errors'
import {
  eventsControllerCreate,
  eventsControllerGetAll,
  eventsControllerGetById,
  eventsControllerRemove,
  eventsControllerUpdate,
} from '@lonestone/openapi-generator'
import { useMutation, useQuery } from '@tanstack/react-query'
import { addDays } from 'date-fns'
import { queryClient } from '@/lib/query-client'

const eventsQueryKey = ['events'] as const

interface UpdateEventByIdParams {
  id: string
  body: UpdateEventSchema
}

function sortEvents(events: EventSchema[]): EventSchema[] {
  return [...events].sort((eventA, eventB) => {
    const startA = new Date(eventA.startDate).getTime()
    const startB = new Date(eventB.startDate).getTime()

    if (startA !== startB) {
      return startA - startB
    }

    return new Date(eventB.createdAt).getTime() - new Date(eventA.createdAt).getTime()
  })
}

function applyEventPatch(event: EventSchema, patch: UpdateEventSchema): EventSchema {
  return {
    ...event,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
    ...(patch.endDate !== undefined ? { endDate: patch.endDate } : {}),
    ...(patch.allDay !== undefined ? { allDay: patch.allDay } : {}),
    ...(patch.type !== undefined ? { type: patch.type } : {}),
    ...(patch.recurrence !== undefined ? { recurrence: patch.recurrence } : {}),
    ...(patch.public !== undefined ? { public: patch.public } : {}),
  }
}

export function useGetEvents(date?: Date) {
  return useQuery({
    queryKey: eventsQueryKey,
    queryFn: async () => {
      const { data: events, error } = await eventsControllerGetAll({ query: { date: date?.toISOString() } })

      if (error) {
        throw error
      }

      return events
    },
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

/**
 * Events from `from` over the next `days` days. The API answers by month, so the
 * range can need more than one request.
 */
export function useGetUpcomingEvents(from: Date, days: number) {
  return useQuery({
    queryKey: [...eventsQueryKey, 'upcoming', from.toISOString(), days],
    queryFn: async () => {
      // The API reads the month in UTC, so the months are compared in UTC too
      const dates = Array.from({ length: days + 1 }, (_, index) => addDays(from, index).toISOString())
      const firstDateByMonth = new Map([...dates].reverse().map(date => [date.slice(0, 7), date]))

      const responses = await Promise.all([...firstDateByMonth.values()].map(date => eventsControllerGetAll({ query: { date } })))
      const eventsById = new Map<string, EventSchema>()
      for (const { data, error } of responses) {
        if (error) {
          throw error
        }
        data?.forEach(event => eventsById.set(event.id, event))
      }

      return [...eventsById.values()]
    },
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useGetEventById(id: string) {
  return useQuery({
    queryKey: ['events', 'id', id],
    queryFn: async () => {
      const { data: event, error } = await eventsControllerGetById({ path: { id } })

      if (error && (error as ApiError).statusCode === 404) {
        return null
      }

      if (error) {
        throw error
      }

      return event
    },
    enabled: !!id,
  })
}

export function useCreateEvent() {
  return useMutation({
    mutationFn: async (body: CreateEventSchema) => {
      const { data: event, error } = await eventsControllerCreate({ body })

      if (error) {
        throw error
      }
      if (!event) {
        throw new Error('Failed to create event')
      }

      return event
    },
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: eventsQueryKey })

      const prevData = queryClient.getQueryData<EventSchema[]>(eventsQueryKey)
      const optimisticId = `optimistic-${Date.now()}`
      const now = new Date().toISOString()

      const optimisticEvent: EventSchema = {
        id: optimisticId,
        title: body.title,
        description: body.description ?? null,
        startDate: body.startDate,
        endDate: body.endDate,
        createdAt: now,
        allDay: body.allDay ?? false,
        type: body.type ?? 'EVENT',
        recurrence: body.recurrence ?? null,
        public: body.public ?? true,
        createdBy: {
          id: '',
          firstName: '',
          lastName: '',
          nickname: null,
          avatar: undefined,
        },
        guests: [],
        post: null,
      }

      queryClient.setQueryData<EventSchema[]>(
        eventsQueryKey,
        old => sortEvents([...(old || []), optimisticEvent]),
      )

      return { prevData, optimisticId }
    },
    onSuccess: (createdEvent, _body, context) => {
      queryClient.setQueryData<EventSchema[]>(
        eventsQueryKey,
        (old) => {
          const currentEvents = old || []
          const withoutOptimistic = context?.optimisticId
            ? currentEvents.filter(event => event.id !== context.optimisticId)
            : currentEvents

          return sortEvents([...withoutOptimistic, createdEvent])
        },
      )
      queryClient.setQueryData(['events', 'id', createdEvent.id], createdEvent)
      queryClient.invalidateQueries({ queryKey: ['members', 'stats'] })
    },
    onError: (_error, _body, context) => {
      if (context && context.prevData !== undefined) {
        queryClient.setQueryData(eventsQueryKey, context.prevData)
      }
    },
  })
}

export function useUpdateEvent(id: string) {
  return useMutation({
    mutationFn: async (body: UpdateEventSchema) => {
      const { data: event, error } = await eventsControllerUpdate({ path: { id }, body })

      if (error) {
        throw error
      }
      if (!event) {
        throw new Error('Failed to update event')
      }

      return event
    },
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: eventsQueryKey })
      await queryClient.cancelQueries({ queryKey: ['events', 'id', id] })

      const prevEventsData = queryClient.getQueryData<EventSchema[]>(eventsQueryKey)
      const prevEventData = queryClient.getQueryData<EventSchema>(['events', 'id', id])

      queryClient.setQueryData<EventSchema[]>(
        eventsQueryKey,
        old => old
          ? sortEvents(old.map(event => event.id === id ? applyEventPatch(event, body) : event))
          : old,
      )
      queryClient.setQueryData<EventSchema>(
        ['events', 'id', id],
        old => old ? applyEventPatch(old, body) : old,
      )

      return { prevEventsData, prevEventData }
    },
    onSuccess: (updatedEvent) => {
      queryClient.setQueryData<EventSchema[]>(
        eventsQueryKey,
        old => old
          ? sortEvents(old.map(event => event.id === updatedEvent.id ? updatedEvent : event))
          : [updatedEvent],
      )
      queryClient.setQueryData(['events', 'id', id], updatedEvent)
      queryClient.invalidateQueries({ queryKey: ['members', 'stats'] })
    },
    onError: (_error, _body, context) => {
      if (context && context.prevEventsData !== undefined) {
        queryClient.setQueryData(eventsQueryKey, context.prevEventsData)
      }
      if (context && context.prevEventData !== undefined) {
        queryClient.setQueryData(['events', 'id', id], context.prevEventData)
      }
    },
  })
}

export function useUpdateEventById() {
  return useMutation({
    mutationFn: async ({ id, body }: UpdateEventByIdParams) => {
      const { data: event, error } = await eventsControllerUpdate({ path: { id }, body })

      if (error) {
        throw error
      }
      if (!event) {
        throw new Error('Failed to update event')
      }

      return event
    },
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: eventsQueryKey })
      await queryClient.cancelQueries({ queryKey: ['events', 'id', id] })

      const prevEventsData = queryClient.getQueryData<EventSchema[]>(eventsQueryKey)
      const prevEventData = queryClient.getQueryData<EventSchema>(['events', 'id', id])

      queryClient.setQueryData<EventSchema[]>(
        eventsQueryKey,
        old => old
          ? sortEvents(old.map(event => event.id === id ? applyEventPatch(event, body) : event))
          : old,
      )
      queryClient.setQueryData<EventSchema>(
        ['events', 'id', id],
        old => old ? applyEventPatch(old, body) : old,
      )

      return { id, prevEventsData, prevEventData }
    },
    onSuccess: (updatedEvent) => {
      queryClient.setQueryData<EventSchema[]>(
        eventsQueryKey,
        old => old
          ? sortEvents(old.map(event => event.id === updatedEvent.id ? updatedEvent : event))
          : [updatedEvent],
      )
      queryClient.setQueryData(['events', 'id', updatedEvent.id], updatedEvent)
      queryClient.invalidateQueries({ queryKey: ['members', 'stats'] })
    },
    onError: (_error, _variables, context) => {
      if (context && context.prevEventsData !== undefined) {
        queryClient.setQueryData(eventsQueryKey, context.prevEventsData)
      }
      if (context && context.prevEventData !== undefined) {
        queryClient.setQueryData(['events', 'id', context.id], context.prevEventData)
      }
    },
  })
}

export function useDeleteEvent(id: string) {
  return useMutation({
    mutationFn: async () => {
      const { error } = await eventsControllerRemove({ path: { id } })

      if (error) {
        throw error
      }
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: [eventsQueryKey] })
      await queryClient.cancelQueries({ queryKey: ['events', 'id', id] })

      const prevEventsData = queryClient.getQueryData<EventSchema[]>(eventsQueryKey)
      const prevEventData = queryClient.getQueryData<EventSchema>(['events', 'id', id])

      queryClient.setQueryData<EventSchema[]>(
        eventsQueryKey,
        old => old ? old.filter(event => event.id !== id) : old,
      )
      queryClient.setQueryData(['events', 'id', id], null)

      return { prevEventsData, prevEventData }
    },
    onError: (_error, _body, context) => {
      if (context && context.prevEventsData !== undefined) {
        queryClient.setQueryData(eventsQueryKey, context.prevEventsData)
      }
      if (context && context.prevEventData !== undefined) {
        queryClient.setQueryData(['events', 'id', id], context.prevEventData)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', 'stats'] })
    },
  })
}
