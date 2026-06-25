import { EventDto } from '../contracts/events.contract'
import { Event } from '../events.entity'

interface EventMemberAvatarUrls {
  createdByAvatarUrl?: string
  guestAvatarUrlsById?: Record<string, string | undefined>
}

export function eventToDto(event: Event, avatars?: EventMemberAvatarUrls): EventDto {
  const guestAvatarUrlsById = avatars?.guestAvatarUrlsById || {}

  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startDate: event.startDate,
    endDate: event.endDate,
    createdAt: event.createdAt,
    allDay: event.allDay,
    type: event.type,
    recurrence: event.recurrence,
    public: event.public,
    createdBy: {
      id: event.createdBy.id,
      firstName: event.createdBy.firstName,
      lastName: event.createdBy.lastName,
      nickname: event.createdBy.nickname,
      avatar: avatars?.createdByAvatarUrl,
    },
    guests: event.guests.getItems().map(guest => ({
      id: guest.id,
      firstName: guest.firstName,
      lastName: guest.lastName,
      nickname: guest.nickname,
      avatar: guestAvatarUrlsById[guest.id],
    })),
    post: event.post
      ? {
          id: event.post.id,
          title: event.post.title,
        }
      : null,
  }
}
