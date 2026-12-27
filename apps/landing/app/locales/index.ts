import type { Language } from '../lib/languages'
import type { Texts } from './fr'
import { en } from './en'
import { fr } from './fr'
import { ko } from './ko'

export const texts: Record<Language, Texts> = { fr, en, ko }
