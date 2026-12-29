#!/usr/bin/env bash
# Checks a running landing image: redirects, 404s, pages and metadata.
# Usage: check-server.sh <server address> <VITE_LANDING_URL of the build>
set -euo pipefail

server=$1
landing_url=$2
failures=0

check() { # <description> <expected> <actual>
  if [ "$2" = "$3" ]; then
    echo "ok: $1"
  else
    echo "FAILED: $1: expected '$2', got '$3'"
    failures=$((failures + 1))
  fi
}

status() { curl -s -o /dev/null -w '%{http_code}' "$server$1"; }

location() { # <path> [Accept-Language]
  curl -s -o /dev/null -D - -H "Accept-Language: ${2-}" "$server$1" \
    | tr -d '\r' | awk 'tolower($1) == "location:" { print $2 }'
}

contains() { # <description> <text> <content>
  if [[ "$3" == *"$2"* ]]; then check "$1" yes yes; else check "$1 ($2)" yes no; fi
}

check 'French browser' /fr "$(location / 'fr-FR,fr;q=0.9,en;q=0.8')"
check 'English browser' /en "$(location / 'en-GB,en;q=0.9,fr;q=0.8')"
check 'Korean browser' /ko "$(location / 'ko')"
check 'other language' /en "$(location / 'de-DE,de;q=0.9,fr;q=0.8')"
check 'language with a similar code' /en "$(location / 'fry')"
check 'no language' /en "$(location /)"
check 'redirect status' 302 "$(status /)"
check 'trailing slash' /fr "$(location /fr/)"

for path in /unknown /kr /fr/unknown /index.html /assets/unknown.js; do
  check "$path" 404 "$(status "$path")"
done

declare -A titles=(
  [fr]='Le réseau social privé de votre famille</h1>'
  [en]='private social network</h1>'
  [ko]='우리 가족만의 비공개 소셜 네트워크</h1>'
)
declare -A footers=(
  [fr]='Prêt à réunir votre famille sur Lonard ?'
  [en]='Ready to bring your family together on Lonard?'
  [ko]='Lonard에서 온 가족이 함께할 준비가 되셨나요?'
)
for language in fr en ko; do
  page=$(curl -s "$server/$language")
  check "/$language" 200 "$(status "/$language")"
  contains "/$language lang" "<html lang=\"$language\"" "$page"
  contains "/$language text" "${titles[$language]}" "$page"
  contains "/$language footer" "${footers[$language]}" "$page"
  contains "/$language canonical" "<link rel=\"canonical\" href=\"$landing_url/$language\"" "$page"
  contains "/$language preview image" "<meta property=\"og:image\" content=\"$landing_url/screenshots/home-$language-desktop.webp\"" "$page"
  contains "/$language installation guide" 'href="https://github.com/Shinlun/lonard/blob/main/docs/self-hosting.md"' "$page"
  contains "/$language contact" 'href="mailto:contact@lonard.fr"' "$page"
  # Only the analytics script, once
  check "/$language external resources" 'src="https://analytics.nomelie.fr/assets.js"' \
    "$(grep -oiE '(src|srcset)="(https?:)?//[^"]*"|<link rel="(stylesheet|preload|modulepreload|preconnect)" href="(https?:)?//[^"]*"' <<< "$page" || true)"

  images=$(grep -oE "/screenshots/[a-z-]+\.webp" <<< "$page" | sort -u || true)
  # Two sizes of the eight main screens, and the phone size of `post`
  check "/$language screenshots" 17 "$(grep -c . <<< "$images" || true)"
  for image in $images; do
    check "$image" 200 "$(status "$image")"
    # Opened in the dialog, so not in the page
    full="${image%.webp}-full.webp"
    check "$full" 200 "$(status "$full")"
  done
done

check '/sitemap.xml' 200 "$(status /sitemap.xml)"
contains 'sitemap pages' "<loc>$landing_url/ko</loc>" "$(curl -s "$server/sitemap.xml")"

if [ "$failures" -gt 0 ]; then
  echo "$failures check(s) failed"
  exit 1
fi
