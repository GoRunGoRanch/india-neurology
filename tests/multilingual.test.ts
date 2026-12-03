import { describe, expect, it } from "vitest";
import { toEnglish } from "@/lib/i18n/bilingual";
import { COUNTRY_LANGUAGES, SCRIPT_PATTERN, getDictionary, isCaptioned, locales, type Captioned, type Locale } from "@/lib/i18n";
import en from "@/lib/i18n/en";
import source from "@/lib/i18n/labels/_source.json";
import { site } from "@/lib/site";
import { CONDITIONS, SERVICES, STATES } from "@/lib/taxonomy";

function shape(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shape);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]));
  return typeof v;
}
function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

const others = locales.filter((l): l is Exclude<Locale, "en"> => l !== "en");
const captioned = locales.filter(isCaptioned);

describe.each(others)("%s", (l) => {
  const dict = getDictionary(l);

  it("has the English key structure and no empty strings", () => {
    expect(shape(dict)).toEqual(shape(en));
    expect(strings(dict).filter((s) => !s.trim())).toEqual([]);
  });
  it("keeps the emergency numbers wherever English has them", () => {
    const e = strings(en), t = strings(dict);
    e.forEach((s, i) => {
      for (const n of ["108", "112", "911"]) if (s.includes(n)) expect(t[i], s).toContain(n);
    });
  });
  it("is translated, not copied from English", () => {
    const e = strings(en), t = strings(dict);
    const same = t.filter((s, i) => s === e[i] && /[a-z]{4,} [a-z]{4,}/.test(s));
    expect(same.length, same.slice(0, 5).join(" | ")).toBeLessThan(e.length * 0.03);
  });
  it("labels every condition and service in this language, and names the site", () => {
    for (const x of [...CONDITIONS, ...SERVICES]) expect(x.name[l].trim()).not.toBe("");
    expect(site.name[l]).toContain("KneeTie");
  });
});

it("every language belongs to a mapped country", () => {
  const offered = new Set<string>(Object.values(COUNTRY_LANGUAGES).flat());
  for (const l of locales) expect(offered.has(l), l).toBe(true);
});

describe.each(captioned)("%s captions", (l: Captioned) => {
  const dict = getDictionary(l);
  const script = new RegExp(SCRIPT_PATTERN[l]);
  const pairs = new Map(toEnglish(l));

  it("has English for every translated UI string", () => {
    expect(strings(dict).filter((s) => script.test(s) && !pairs.has(s.trim()))).toEqual([]);
  });
  it("translates every state, city, condition and service, and the site name", () => {
    for (const x of [...CONDITIONS, ...SERVICES, ...STATES, ...STATES.flatMap((s) => s.cities)]) {
      // Pure acronyms (MRI, EEG) may stay in Latin letters; everything else is translated.
      if (!/^[A-Z]{2,}\b/.test(x.name.en)) expect(script.test(x.name[l]), `${x.name.en} in ${l}`).toBe(true);
    }
  });
  it("English captions contain none of the script", () => {
    for (const e of pairs.values()) expect(script.test(e)).toBe(false);
  });
});

it("label source lists every taxonomy label", () => {
  const keys = new Set(Object.keys(source));
  for (const x of [...CONDITIONS, ...SERVICES, ...STATES, ...STATES.flatMap((s) => s.cities)]) expect(keys.has(x.name.en)).toBe(true);
});
