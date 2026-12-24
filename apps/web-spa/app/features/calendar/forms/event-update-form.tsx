import type { EventSchema, MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import type { EventFormValues } from '../utils/event-form-mappers'
import { DatePicker } from '@lonestone/ui/components/layout/inputs/DatePicker'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@lonestone/ui/components/primitives/select'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Switch } from '@lonestone/ui/components/primitives/switch'
import { Loader2, Trash2, X } from '@lonestone/ui/icons'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useDeleteEvent, useUpdateEvent } from '@/queries/events'
import MemberAutocomplete from '../../members/components/member-autocomplete'
import MemberMentionTextarea from '../../timeline/components/member-mention-textarea'
import { eventSchemaToCalendarEvent, getDefaultEventFormValues, updateEventSchemaFromForm } from '../utils/event-form-mappers'

function toDateInputPart(date: Date): string {
  const year: string = String(date.getFullYear())
  const month: string = String(date.getMonth() + 1).padStart(2, '0')
  const day: string = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function toTimeInputPart(date: Date): string {
  const hours: string = String(date.getHours()).padStart(2, '0')
  const minutes: string = String(date.getMinutes()).padStart(2, '0')

  return `${hours}:${minutes}`
}

function parseFormDateValue(value: string | undefined): Date | undefined {
  if (!value)
    return undefined

  const [datePart, timePart] = value.includes('T')
    ? value.split('T')
    : [value, '00:00']

  const [yearPart, monthPart, dayPart] = datePart.split('-')
  const [hourPart, minutePart] = (timePart ?? '00:00').split(':')

  const year: number = Number.parseInt(yearPart ?? '', 10)
  const month: number = Number.parseInt(monthPart ?? '', 10)
  const day: number = Number.parseInt(dayPart ?? '', 10)
  const hour: number = Number.parseInt(hourPart ?? '0', 10)
  const minute: number = Number.parseInt(minutePart ?? '0', 10)

  if ([year, month, day, hour, minute].some(Number.isNaN))
    return undefined

  return new Date(year, month - 1, day, hour, minute, 0, 0)
}

function toFormDateValue(date: Date | undefined, isAllDay: boolean): string {
  if (!date)
    return ''

  const datePart: string = toDateInputPart(date)
  if (isAllDay)
    return datePart

  return `${datePart}T${toTimeInputPart(date)}`
}

interface EventUpdateFormProps extends DialogProps {
  event: EventSchema
  onOpenChange: (open: boolean) => void
  onEventUpdate?: (event: EventSchema) => void
  onEventDelete?: (eventId: string) => void
  calendars: {
    id: string
    label: string
    color: string
    active: boolean
  }[]
}

export default function EventUpdateForm({
  event,
  onOpenChange,
  onEventUpdate,
  onEventDelete,
  calendars,
  ...props
}: EventUpdateFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'event-update-form' })

  const initialCalendarEvent = useMemo(() => eventSchemaToCalendarEvent(event, calendars), [event, calendars])
  const defaultValues = useMemo(() => getDefaultEventFormValues(initialCalendarEvent), [initialCalendarEvent])
  const form = useForm<EventFormValues>({ defaultValues })
  useUnsavedChanges(form.formState.isDirty)
  const [selectedGuests, setSelectedGuests] = useState<EventSchema['guests']>(event.guests)

  const {
    mutate: updateEvent,
    isPending: isUpdating,
    isSuccess: isUpdateSuccess,
    isError: isUpdateError,
    error: updateError,
    data: updatedEvent,
    reset: resetUpdateMutation,
  } = useUpdateEvent(event.id)

  const {
    mutate: deleteEvent,
    isPending: isDeleting,
    isSuccess: isDeleteSuccess,
    isError: isDeleteError,
    error: deleteError,
    reset: resetDeleteMutation,
  } = useDeleteEvent(event.id)

  useEffect(() => {
    form.reset(defaultValues)
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setSelectedGuests(event.guests)
  }, [defaultValues, event.guests, form])

  useEffect(() => {
    if (isUpdateSuccess && updatedEvent) {
      toast.success(t('update-success'))
      onEventUpdate?.(updatedEvent)
      onOpenChange(false)
      resetUpdateMutation()
    }

    if (isUpdateError) {
      toast.error(t('error', { error: updateError instanceof Error ? updateError.message : 'Unknown error' }))
    }
  }, [isUpdateError, isUpdateSuccess, onEventUpdate, onOpenChange, resetUpdateMutation, t, updateError, updatedEvent])

  useEffect(() => {
    if (isDeleteSuccess) {
      toast.success(t('delete-success'))
      onEventDelete?.(event.id)
      onOpenChange(false)
      resetDeleteMutation()
    }

    if (isDeleteError) {
      toast.error(t('error', { error: deleteError instanceof Error ? deleteError.message : 'Unknown error' }))
    }
  }, [deleteError, event.id, isDeleteError, isDeleteSuccess, onEventDelete, onOpenChange, resetDeleteMutation, t])

  function handleSubmit(values: EventFormValues): void {
    updateEvent(updateEventSchemaFromForm(values))
  }

  function handleDelete(): void {
    deleteEvent()
  }

  function handleGuestSelect(member: MemberSchema | undefined): void {
    if (!member) {
      return
    }

    if (selectedGuests.some(guest => guest.id === member.id)) {
      return
    }

    const nextGuests = [
      ...selectedGuests,
      {
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        nickname: member.nickname,
        avatar: member.avatar,
      },
    ]

    setSelectedGuests(nextGuests)
    form.setValue('guestIds', nextGuests.map(guest => guest.id), { shouldDirty: true })
  }

  function handleGuestRemove(memberId: string): void {
    const nextGuests = selectedGuests.filter(guest => guest.id !== memberId)
    setSelectedGuests(nextGuests)
    form.setValue('guestIds', nextGuests.map(guest => guest.id), { shouldDirty: true })
  }

  const hasRecurrence = form.watch('hasRecurrence')
  const isAllDay = form.watch('allDay')
  const isPublicEvent = form.watch('public')
  const isPending = isUpdating || isDeleting

  useEffect(() => {
    const currentStartDate = form.getValues('startDate')
    const currentEndDate = form.getValues('endDate')

    if (isAllDay) {
      if (currentStartDate.includes('T')) {
        form.setValue('startDate', currentStartDate.slice(0, 10), { shouldDirty: true })
      }
      if (currentEndDate.includes('T')) {
        form.setValue('endDate', currentEndDate.slice(0, 10), { shouldDirty: true })
      }
      return
    }

    if (currentStartDate && !currentStartDate.includes('T')) {
      form.setValue('startDate', `${currentStartDate}T00:00`, { shouldDirty: true })
    }
    if (currentEndDate && !currentEndDate.includes('T')) {
      form.setValue('endDate', `${currentEndDate}T00:00`, { shouldDirty: true })
    }
  }, [form, isAllDay])

  useEffect(() => {
    if (!isPublicEvent) {
      return
    }

    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setSelectedGuests([])
    form.setValue('guestIds', [], { shouldDirty: true })
  }, [form, isPublicEvent])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t('event-title')}</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={t('event-title-placeholder')} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required={false} optionalText={t('optional')}>{t('event-description')}</FormLabel>
                  <FormControl>
                    <MemberMentionTextarea
                      {...field}
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      placeholder={t('event-description-placeholder')}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('start-date')}</FormLabel>
                    <FormControl>
                      <DatePicker
                        value={parseFormDateValue(field.value)}
                        pickerMode={isAllDay ? 'date' : 'datetime'}
                        onChange={(date: Date | undefined) => {
                          field.onChange(toFormDateValue(date, isAllDay))
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('end-date')}</FormLabel>
                    <FormControl>
                      <DatePicker
                        value={parseFormDateValue(field.value)}
                        pickerMode={isAllDay ? 'date' : 'datetime'}
                        onChange={(date: Date | undefined) => {
                          field.onChange(toFormDateValue(date, isAllDay))
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="allDay"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-md border p-3">
                    <FormLabel required={false}>{t('all-day')}</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="public"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-md border p-3">
                    <FormLabel required={false}>{t('private')}</FormLabel>
                    <FormControl>
                      <Switch checked={!field.value} onCheckedChange={() => form.setValue('public', !field.value)} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="hasRecurrence"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-md border p-3">
                  <FormLabel required={false}>{t('repeat-event')}</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            {hasRecurrence && (
              <div className="space-y-4 rounded-md border p-3">
                <FormField
                  control={form.control}
                  name="recurrenceFreq"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required={false}>{t('recurrence-frequency')}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('recurrence-frequency-placeholder')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="DAILY">{t('daily')}</SelectItem>
                          <SelectItem value="WEEKLY">{t('weekly')}</SelectItem>
                          <SelectItem value="MONTHLY">{t('monthly')}</SelectItem>
                          <SelectItem value="YEARLY">{t('yearly')}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="recurrenceUntil"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required={false} optionalText={t('optional')}>{t('recurrence-until')}</FormLabel>
                      <FormControl>
                        <DatePicker
                          value={parseFormDateValue(field.value)}
                          pickerMode="datetime"
                          clearable
                          onChange={(date: Date | undefined) => {
                            field.onChange(toFormDateValue(date, false))
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {!isPublicEvent && (
              <div className="space-y-2">
                <FormLabel required={false} optionalText={t('optional')}>{t('guests')}</FormLabel>
                <MemberAutocomplete
                  excludedIds={selectedGuests.map(guest => guest.id)}
                  onSelect={handleGuestSelect}
                />

                {selectedGuests.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {selectedGuests.map(guest => (
                      <div key={guest.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Avatar className="size-8">
                            <AvatarImage src={guest.avatar} />
                            <AvatarFallback>
                              {guest.firstName.charAt(0)}
                              {guest.lastName.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm">
                            {guest.firstName}
                            {' '}
                            {guest.lastName}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleGuestRemove(guest.id)}
                          aria-label={t('remove-guest')}
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2">
              <Button type="button" variant="destructive" onClick={handleDelete} disabled={isPending}>
                {isDeleting && <Loader2 className="size-4 animate-spin" />}
                {!isDeleting && <Trash2 className="size-4" />}
                {t('delete')}
              </Button>

              <div className="flex gap-2">
                <Button variant="ghost" type="button" onClick={() => onOpenChange(false)} disabled={isPending}>
                  {t('cancel')}
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isUpdating && <Loader2 className="size-4 animate-spin" />}
                  {t('save')}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
