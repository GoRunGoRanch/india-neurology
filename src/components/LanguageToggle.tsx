"use client";

import { usePathname, useRouter } from "next/navigation";
import { COUNTRY_LANGUAGES, LANGUAGE_NAMES, type Locale, type MappedCountry } from "@/lib/i18n/config";

/**
 * Language menu: English first, then languages spoken across several mapped countries (Spanish), then
 * languages of a single country grouped under it (India's). Each option shows the language in its own script plus its English name, because
 * dropdown options can't carry the English caption line other text gets.
 */
export function LanguageToggle({ lang, label, countries }: { lang: Locale; label: string; countries: Partial<Record<MappedCountry, string>> }) {
  const router = useRouter();
  const pathname = usePathname() ?? `/${lang}`;
  const rest = pathname.split("/").slice(2).join("/");
  const mapped = Object.keys(COUNTRY_LANGUAGES) as MappedCountry[];
  const homeOf = (l: Locale) => mapped.filter((c) => (COUNTRY_LANGUAGES[c] as readonly Locale[]).includes(l));
  const others = [...new Set(mapped.flatMap((c) => COUNTRY_LANGUAGES[c] as readonly Locale[]))].filter((l) => l !== "en");
  const shared = others.filter((l) => homeOf(l).length !== 1 || !countries[homeOf(l)[0]]);
  const grouped = mapped.filter((c) => countries[c] && others.some((l) => !shared.includes(l) && homeOf(l)[0] === c));
  const option = (l: Locale) => <option key={l} value={l} lang={l}>{`${LANGUAGE_NAMES[l].native} · ${LANGUAGE_NAMES[l].en}`}</option>;

  return (
    <label className="inline-flex items-center gap-1.5 text-sm">
      <span className="sr-only">{label}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" />
      </svg>
      <select
        value={lang}
        aria-label={label}
        onChange={(e) => {
          const l = e.target.value as Locale;
          document.cookie = `locale=${l}; path=/; max-age=31536000; samesite=lax`;
          router.push(`/${l}${rest ? `/${rest}` : ""}`);
        }}
        className="rounded-xl border border-slate-300 bg-white px-2 py-1.5 font-medium"
      >
        <option value="en" lang="en">English</option>
        {shared.map(option)}
        {grouped.map((c) => (
          <optgroup key={c} label={countries[c]}>
            {others.filter((l) => !shared.includes(l) && homeOf(l)[0] === c).map(option)}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
