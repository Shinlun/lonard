---
Description: This document contains guidelines for the front-end of the Lonestone project.
Globs: apps/web-spa/*
---

# Front-end Guidelines

## Stack

- React
- TypeScript
- Tailwind CSS
- Shadcn UI
- React Router v7
- Tanstack Query
- React Hook Form
- Zod

## General Instructions
- Use kebab-case for file names.
- Use features folder to add route components or scoped components. Look at other features in the repo. It shoud look like this:
    - features/
        - common/ for common files, hooks, etc.
            - hooks/
            - utils/
            - atoms/
        - featureName/
            - components/
                - feature-component.tsx
                - another-component.tsx
            - hooks/ for hooks scoped to this feature
            - utils/ for utils scoped to this feature
- Use app folder to had global components that are used in multiple features.
- Use utils folder to had utility functions.
- Use components from @lonestone/ui in ./packages/ui.
- Check types, schemas and sdk from @lonestone/openapi-generator in ./packages/openapi-generator.
    - ./packages/openapi-generator/client/sdk.gen.ts
    - ./packages/openapi-generator/client/schemas.gen.ts
    - ./packages/openapi-generator/client/zod.gen.ts
    - ./packages/openapi-generator/client/types.gen.ts
- Use shadcn/ui for components.
- Use react-router for routing.
    - routes are usually defined in a `routes.ts` file
- Use tanstack-query for data fetching
    - structure queries by features, put the queries options in /features/featureName/utils/featureName-queries.ts
```
export function fetchOrganizationQueryOptions(options: { pageSize: number, page: number, search?: string }) {
  return {
    queryKey: ['organizations', options.page, options.pageSize, options.search],
    queryFn: () =>
      apiClient.organizationsControllerFindAll({
        query: {
          offset: (options.page - 1) * options.pageSize,
          pageSize: options.pageSize,
          filter: options.search ? `name:like:${options.search}` : undefined,
        },
      }),
  }
}

// in component
  const { data: organizations } = useQuery({
    ...fetchOrganizationQueryOptions({ page: pageValue, search: searchValue, pageSize: PAGE_SIZE }),
  })
```
- Use react-hook-form for form handling.
- Each form calls `useUnsavedChanges(form.formState.isDirty)` (`app/hooks/use-unsaved-changes.ts`), so that the assistant asks before opening another page over unsaved changes.
- Use zod for form validation.
- Log out with `useLogout()` (`app/hooks/use-logout.ts`), not `authClient.signOut()` alone: `/login` sends a user whose session is still loaded back to the home page.
- Read the session with `useSession()` (`app/hooks/use-session.ts`), not `authClient.useSession()`: Better Auth clears the session when a refresh fails, which would close the forms that depend on the user.

## Translations

- Korean uses the code `kr`, which is not a standard one (`ko`), so `Intl.PluralRules` applies the plural rules of the browser's language. In `kr.json`, write texts that take a `count` under the key without a plural suffix: i18next falls back to it whatever the browser.

## Guided tours

- Tours use driver.js through `useTour(tourId, steps)` (`app/features/onboarding`). Step definitions live in `utils/tours.ts`, texts under `onboarding.<tourId>.steps.<key>` in the 5 locale files.
- Target elements with `data-tour="<name>"` (never a CSS class or a third-party internal element: wrap it). Steps whose target is missing when the tour starts are skipped: if it depends on a request, pass `isReady` once that request has settled.
- During a tour, the body has `data-tour-step="<key>"`: use it to reveal an element that is hidden while tours run (`driver-active`).
- A new tour needs its ID in the API `tourIdSchema` (no migration), then `pnpm generate`.
