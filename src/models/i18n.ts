export type Locale = 'en' | 'km'
/** A text in both languages. */
export type Translated = Record<Locale, string>
/** One text for every language, or one for each. */
export type LocalText = string | Translated
export interface LocaleOption {
  code: Locale
  label: string
  name: string
}
