import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import fr from '../locales/fr.json'
import it from '../locales/it.json'
import kr from '../locales/kr.json'
import pl from '../locales/pl.json'

export const supportedLanguages = ['fr', 'en', 'it', 'kr', 'pl']
export const browserLanguage = navigator.language.slice(0, 2) || 'fr'

i18n
  .use(initReactI18next)
  .init({
    lng: supportedLanguages.includes(browserLanguage) ? browserLanguage : 'fr',
    fallbackLng: 'fr',
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    resources: {
      fr: {
        translation: fr,
      },
      en: {
        translation: en,
      },
      it: {
        translation: it,
      },
      kr: {
        translation: kr,
      },
      pl: {
        translation: pl,
      },
    },
  })
