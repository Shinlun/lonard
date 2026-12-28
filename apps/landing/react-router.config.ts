import type { Config } from '@react-router/dev/config'
import { languages } from './app/lib/languages'

export default {
  ssr: false,
  prerender: [...languages.map(language => `/${language}`), '/sitemap.xml'],
} satisfies Config
