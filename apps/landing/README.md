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

Both variables are required and written into the pages at build time: changing one needs a new build.

| Variable | Meaning |
| --- | --- |
| `VITE_LANDING_URL` | Public address of the landing page (canonical, `hreflang` and Open Graph links, sitemap) |
| `VITE_APP_URL` | Address of the Lonard app ("Se connecter" links) |

## Build

`pnpm --filter=@lonestone/landing build` writes the pages in `apps/landing/build/client`. With Docker, from the repo root:

```bash
docker build -t lonard/landing \
  --build-arg VITE_LANDING_URL=https://www.example.com \
  --build-arg VITE_APP_URL=https://app.example.com \
  -f apps/landing/Dockerfile .

docker run -p 8080:80 lonard/landing
```

To check the redirects, the 404s and the pages of a running image, as CI does:

```bash
apps/landing/scripts/check-server.sh http://localhost:8080 https://www.example.com https://app.example.com
```

## Screenshots

The page shows eight screens of the app, each in three languages and two sizes. The files are in `public/screenshots`, named `<screen>-<language>-<size>.webp`, for example `home-fr-desktop.webp`. To change an image, replace its file and keep its name and dimensions. The current files are placeholders.

- Screens: `home`, `post`, `calendar`, `member`, `genealogy`, `assistant`, `notifications`, `settings`
- Languages: `fr`, `en`, `ko`
- Sizes: `phone` below 640 px wide, `desktop` from there

| Screen | `desktop` | `phone` |
| --- | --- | --- |
| `home` | 2480 × 1400 | 780 × 1200 |
| `assistant` (light theme) | 960 × 1040 | 780 × 1200 |
| The six others | 1600 × 1200 | 780 × 1200 |

These are twice the size on the page, for high-density displays. The list and the dimensions are in `app/lib/screenshots.ts`, the descriptions in the text files. A test fails if a file is missing or has other dimensions.

## Texts and languages

- Texts are in `app/locales/<language>.ts`. `fr.ts` is the reference: a missing or extra key in another file fails the typecheck.
- Korean is `ko` here, although the app uses `kr`.
- To add a language, update `app/lib/languages.ts`, `app/locales` and `nginx.conf`. The typecheck points to the other places.
