import { Outlet } from 'react-router'

export const handle = {
  breadcrumb: () => ({
    i18nKey: 'timeline',
    href: '/posts',
  }),
}

export default function PostsLayout() {
  return (
    <Outlet />
  )
}
