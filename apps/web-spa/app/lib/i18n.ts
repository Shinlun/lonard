import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import fr from '../locales/fr.json'

// const supportedLanguages = ['fr', 'en']
// const browserLanguage = navigator.language.slice(0, 2) || 'fr'

i18n
  .use(initReactI18next)
  .init({
    // lng: supportedLanguages.includes(browserLanguage) ? browserLanguage : 'fr',
    lng: 'fr',
    fallbackLng: 'fr',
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
    },
  })
