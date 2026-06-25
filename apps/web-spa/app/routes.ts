import type { RouteConfig } from '@react-router/dev/routes'
import { index, layout, route } from '@react-router/dev/routes'

export default [
  route('/', 'layouts/main-layout.tsx', [
    index('features/home/home-page.tsx'),
    route('posts', 'layouts/posts-layout.tsx', [
      index('features/timeline/timeline-page.tsx'),
      route(':id', 'features/timeline/post-page/post-page.tsx'),
    ]),
    route('calendar', 'features/calendar/calendar-page.tsx'),
    route('members', 'layouts/members-layout.tsx', [
      index('features/members/members-page.tsx'),
      route(':id', 'features/members/member-page/member-page.tsx'),
    ]),
    route('genealogy', 'features/genealogy/genealogy-page.tsx'),
    route('settings', 'features/settings/settings-page.tsx'),
  ]),
  layout('features/auth/components/auth-layout.tsx', [
    route('login', 'features/auth/pages/auth-login-page.tsx'),
    route('verify-email', 'features/auth/pages/auth-verify-email-page.tsx'),
    route('forgot-password', 'features/auth/pages/auth-forgot-password-page.tsx'),
    route('reset-password', 'features/auth/pages/auth-reset-password-page.tsx'),
  ]),
] satisfies RouteConfig
