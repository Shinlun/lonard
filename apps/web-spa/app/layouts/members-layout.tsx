import { Outlet } from 'react-router'

export const handle = {
  breadcrumb: () => ({
    i18nKey: 'members',
    href: '/members',
  }),
}

export default function MembersLayout() {
  return (
    <Outlet />
  )
}
