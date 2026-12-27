# Stage 1: build the static pages
FROM node:22.14-alpine AS builder

# Same pnpm version as package.json
RUN corepack enable && corepack prepare pnpm@10.5.0 --activate
WORKDIR /app

COPY . .
RUN pnpm install --frozen-lockfile --filter "@lonestone/landing..."

# Written into the pages at build time. The build fails if one is missing.
ARG VITE_LANDING_URL
ARG VITE_APP_URL
RUN VITE_LANDING_URL="$VITE_LANDING_URL" VITE_APP_URL="$VITE_APP_URL" pnpm --filter @lonestone/landing build

# Stage 2: serve them
FROM nginx:alpine

COPY apps/landing/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/landing/build/client /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
