# Landing page

Public page that presents Lonard, in French (`/fr`), English (`/en`) and Korean (`/ko`). The build outputs one static HTML page per language. It never calls the Lonard API and loads nothing from a third party.

## Run

```bash
# From the repo root
pnpm install
cp apps/landing/.env.example apps/landing/.env
pnpm --filter=@lonestone/landing dev
```

Open `http://localhost:5175/fr`. `/` is a 404 in development: nginx does the redirect to the browser's language, in the Docker image.

## Configure

This variable is required and written into the pages at build time: changing it needs a new build.

| Variable | Meaning |
| --- | --- |
| `VITE_LANDING_URL` | Public address of the landing page (canonical, `hreflang` and Open Graph links, sitemap) |

## Build

`pnpm --filter=@lonestone/landing build` writes the pages in `apps/landing/build/client`. With Docker, from the repo root:

```bash
docker build -t lonard/landing \
  --build-arg VITE_LANDING_URL=https://www.example.com \
  -f apps/landing/Dockerfile .

docker run -p 8080:80 lonard/landing
```

To check the redirects, the 404s and the pages of a running image, as CI does:

```bash
apps/landing/scripts/check-server.sh http://localhost:8080 https://www.example.com
```

## Screenshots

The page shows nine screens of the app, each in three languages and two sizes. The files are in `public/screenshots`, named `<screen>-<language>-<size>.webp`, for example `home-fr-desktop.webp`. A click on an image opens its full version, which shows the whole window of the app: `<screen>-<language>-<size>-full.webp`. It is only downloaded then. To change an image, replace its file and keep its name and dimensions. The `timeline` and `-full` files are placeholders until the script below is run. The `desktop` image of `home` is also the preview of shared links (`og:image`).

- Screens: `home`, `timeline`, `post`, `calendar`, `member`, `genealogy`, `assistant`, `notifications`, `settings`
- Languages: `fr`, `en`, `ko`
- Sizes: `phone` below 640 px wide, `desktop` from there. From 640 px, the `phone` images of `post` and `settings` are also shown over a corner of the `timeline` and `settings` desktop ones. The `desktop` image of `post` is not on the page, so it has no full version.

| Screen | `desktop` | `phone` |
| --- | --- | --- |
| `home` | 2480 × 1400 | 780 × 1200 |
| `assistant` (light theme) | 960 × 1040 | 780 × 1200 |
| The seven others | 1600 × 1200 | 780 × 1200 |
| Full versions | 2400 × 1600 | 780 × 1680 |

The first three are twice the size on the page, for high-density displays. The list and the dimensions are in `app/lib/screenshots.ts`, the descriptions in the text files. A test fails if a file is missing, has other dimensions or is not in the list.

### Take them

A script takes the 105 images in a demo of Lonard and replaces the files. It runs by hand, never in CI.

> **It erases the data of the demo it targets.** It restores the demo before each language, and once more in French at the end.

The demo must be deployed from the `demo` branch, with the assistant enabled and within its limits: the script asks it two things per language. The account must be an administrator. Its password must be the current `DEMO_SHARED_PASSWORD`, which every restored account gets.

```bash
# Once, to download the browser
pnpm --filter=@lonestone/landing exec playwright install chromium

export SCREENSHOTS_APP_URL=https://demo.example.com   # address of the app
export SCREENSHOTS_EMAIL=admin@example.com
read -rs SCREENSHOTS_PASSWORD && export SCREENSHOTS_PASSWORD

pnpm --filter=@lonestone/landing screenshots
```

- If a variable is missing, nothing is restored. The script never prints their values.
- The files are only written once all the images are taken. Look at them before committing: the answers of the assistant change from one run to the next.
- The restore creates no notification, so the script signs in with the other accounts of the demo to comment, react and invite.
- The member requested from the assistant is never confirmed: the script blocks that request, and fails if the member exists.
- The computer needs a Korean font and an emoji font.
- What each image shows is in `scripts/screenshots/take-screenshots.ts`, the messages in `scripts/screenshots/texts.ts`.

## Texts and languages

- Texts are in `app/locales/<language>.ts`. `fr.ts` is the reference: a missing or extra key in another file fails the typecheck.
- "Lonard" is the name of the product: never "un Lonard" or "a Lonard". Use the names of the app (`apps/web-spa/app/locales`).
- Korean is `ko` here, although the app uses `kr`.
- To add a language, update `app/lib/languages.ts`, `app/locales` and `nginx.conf`. The typecheck points to the other places.
