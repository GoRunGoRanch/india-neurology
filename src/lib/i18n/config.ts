/**
 * The World Stroke Map speaks each country's own languages. A country is added together with the
 * languages its people use: India in English and six Indian languages, the United States in English
 * and Spanish. Add a language here, then its dictionary (<code>.ts) and labels (labels/<code>.json).
 */
export const locales = ["en", "hi", "mr", "bn", "ta", "te", "kn", "es"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Each language's name in its own script, and in English for captions and the language menu. */
export const LANGUAGE_NAMES: Record<Locale, { native: string; en: string }> = {
  en: { native: "English", en: "English" },
  hi: { native: "हिन्दी", en: "Hindi" },
  mr: { native: "मराठी", en: "Marathi" },
  bn: { native: "বাংলা", en: "Bengali" },
  ta: { native: "தமிழ்", en: "Tamil" },
  te: { native: "తెలుగు", en: "Telugu" },
  kn: { native: "ಕನ್ನಡ", en: "Kannada" },
  es: { native: "Español", en: "Spanish" },
};

/** Languages offered for each mapped country, in menu order. English is shared. */
export const COUNTRY_LANGUAGES = {
  in: ["en", "hi", "mr", "bn", "ta", "te", "kn"],
  us: ["en", "es"],
  // English- and Spanish-speaking countries with official stroke-centre lists. Co-official and
  // Indigenous languages (Irish, Welsh, te reo Māori, Catalan, Basque, Galician, Quechua…) are still to add.
  gb: ["en"],
  ie: ["en"],
  au: ["en"],
  nz: ["en"],
  es: ["es", "en"],
  ar: ["es", "en"],
  uy: ["es", "en"],
  pe: ["es", "en"],
  cl: ["es", "en"],
  co: ["es", "en"],
} as const satisfies Record<string, readonly Locale[]>;
export type MappedCountry = keyof typeof COUNTRY_LANGUAGES;

/** The country a language belongs to (for hreflang and Open Graph); English is worldwide. */
export const LANGUAGE_REGION: Record<Locale, string | null> = {
  en: null, hi: "IN", mr: "IN", bn: "IN", ta: "IN", te: "IN", kn: "IN", es: "US",
};
export const hreflang = (l: Locale) => (LANGUAGE_REGION[l] ? `${l}-${LANGUAGE_REGION[l]}` : l);

/**
 * Languages written in a non-Latin script get an English caption under every line, so one screen
 * works for a family, an ambulance driver and a doctor. Latin-script languages (Spanish) don't.
 */
export const SCRIPT_PATTERN = {
  hi: "[\\u0900-\\u097F]",
  mr: "[\\u0900-\\u097F]",
  bn: "[\\u0980-\\u09FF]",
  ta: "[\\u0B80-\\u0BFF]",
  te: "[\\u0C00-\\u0C7F]",
  kn: "[\\u0C80-\\u0CFF]",
} as const;
export type Captioned = keyof typeof SCRIPT_PATTERN;
export const isCaptioned = (l: Locale): l is Captioned => l in SCRIPT_PATTERN;
