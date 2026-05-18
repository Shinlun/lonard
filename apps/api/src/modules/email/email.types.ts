import { UiPreferences } from '../auth/auth.entity'

export interface MailjetTemplate {
  id: number
  name: string
  data?: {
    [key: string]: string
  }
}
export interface Recipient {
  email: string
  language: UiPreferences['language']
  name?: string
  id?: string
}

export interface OptionalEmailRecipient extends Recipient {
  id: string
}

export interface BaseEmailVariables {
  url: string
}

export interface RegistrationEmailVariables extends BaseEmailVariables {
  name: string
  password: string
  url: string
}

export interface ResetPasswordEmailVariables extends BaseEmailVariables {
  url: string
}

export interface NewPostEmailVariables extends BaseEmailVariables {
  author: string
  title?: string
  content?: string
}

export interface EventReminderEmailVariables extends BaseEmailVariables {
  title: string
  content: string
  description?: string
}

export interface RecapEmailVariables extends BaseEmailVariables {
  postsCount?: number
  eventsCount?: number
  birthdaysCount?: number
  notificationsCount?: number
  postsUrl?: string
  calendarUrl?: string
  notificationsUrl?: string
}

export type EmailVariables = RegistrationEmailVariables | ResetPasswordEmailVariables | NewPostEmailVariables | EventReminderEmailVariables | RecapEmailVariables

export type EmailTemplates = 'registration' | 'reset-password' | 'new-post-with-title' | 'new-post-without-title' | 'new-album' | 'event-reminder' | 'recap'

export interface BaseEmailOpts {
  template: EmailTemplates
  variables: EmailVariables
  recipient: Recipient
}

export interface RegistrationEmailOpts extends BaseEmailOpts {
  template: 'registration'
  variables: RegistrationEmailVariables
}

export interface ResetPasswordEmailOpts extends BaseEmailOpts {
  template: 'reset-password'
  variables: ResetPasswordEmailVariables
}

export interface NewPostEmailOpts extends BaseEmailOpts {
  template: 'new-post-with-title' | 'new-post-without-title' | 'new-album'
  variables: NewPostEmailVariables
  recipient: OptionalEmailRecipient
}

export interface EventReminderEmailOpts extends BaseEmailOpts {
  template: 'event-reminder'
  variables: EventReminderEmailVariables
  recipient: OptionalEmailRecipient
}

export interface RecapEmailOpts extends BaseEmailOpts {
  template: 'recap'
  variables: RecapEmailVariables
  recipient: OptionalEmailRecipient
}

export type EmailOpts = RegistrationEmailOpts | ResetPasswordEmailOpts | NewPostEmailOpts | EventReminderEmailOpts | RecapEmailOpts
