import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { StrokeCentreFinder, type Centre } from "@/components/StrokeCentreFinder";
import { VaFinder } from "@/components/VaFinder";
import { Icon } from "@/components/Icon";
import { CandidateNotice } from "@/components/Trust";
import { confirms, fetchApprovedAttestations, latestByHospital, readiness, type PublicAttestation } from "@/lib/attestation";
import { repository } from "@/lib/data/repository";
import type { Facility } from "@/lib/data/types";
import { COUNTRY_LANGUAGES, LANGUAGE_NAMES, getDictionary, type Locale } from "@/lib/i18n";
import { site } from "@/lib/site";
import { findCity } from "@/lib/taxonomy";
import { COUNTRIES, VA_EMERGENCY_GUIDANCE_URL, VA_HOSPITALS, VA_SOURCE, countryFromHeader, isCountry, type Country } from "@/lib/world";

export async function generateMetadata({ params }: { params: { lang: Locale } }): Promise<Metadata> {
  const t = getDictionary(params.lang);
  return { title: t.world.title, description: t.world.subtitle };
}

/** Dropdown options cannot carry the English caption line, so non-English options include the English name. */
function cityLabel(stateCode: string, slug: string, lang: Locale) {
  const name = findCity(stateCode, slug)?.name;
  if (!name) return slug;
  return lang === "en" ? name.en : `${name[lang]} (${name.en})`;
}

function toCentre(f: Facility, a: PublicAttestation | undefined): Centre {
  const researched = (code: string) => f.claims?.find((c) => c.field === `service:${code}`)?.status ?? null;
  // A reviewed hospital attestation overrides the research: "yes" is verified, "no" removes it.
  const status = (code: "thrombolysis" | "thrombectomy") => {
    const said = confirms(a, code);
    return said === null ? researched(code) : said ? ("verified" as const) : null;
  };
  const caps = a?.answers.capabilities;
  return {
    readiness: readiness(a, {
      thrombolysis: Boolean(researched("thrombolysis")) && researched("thrombolysis") !== "disputed",
      thrombectomy: Boolean(researched("thrombectomy")) && researched("thrombectomy") !== "disputed",
    }),
    id: f.id,
    stateCode: f.stateCode,
    citySlug: f.citySlug,
    name: f.name,
    address: f.address,
    phone: f.phone,
    pin: f.geo,
    thrombolysis: status("thrombolysis"),
    thrombectomy: status("thrombectomy"),
    team24x7: caps ? caps.thrombolysis === "yes_24x7" || caps.thrombectomy === "yes_24x7" : Boolean(researched("stroke_24x7")) && researched("stroke_24x7") !== "disputed",
  };
}

type Props = { params: { lang: Locale }; searchParams: { country?: string } };

/** ?country= wins; otherwise the visitor's country, then the site language (Indian languages → India). */
function pickCountry(searchParam: string | undefined, lang: Locale): Country {
  if (isCountry(searchParam)) return searchParam;
  return countryFromHeader(headers().get("x-vercel-ip-country")) ?? (lang === "en" ? "us" : "in");
}

export default async function StrokeCentresPage({ params, searchParams }: Props) {
  const lang = params.lang;
  const t = getDictionary(lang);
  const w = t.world;
  const country = pickCountry(searchParams.country, lang);
  const attestations = latestByHospital(await fetchApprovedAttestations());
  const tabs: Record<Country, { name: string; body: string }> = {
    in: { name: w.india, body: w.indiaBody },
    us: { name: w.us, body: w.usBody },
    other: { name: w.other, body: w.otherBody },
  };

  return (
    <div className="container-page section max-w-5xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl">{w.title}</h1>
        <p className="text-ink-soft">{w.subtitle}</p>
      </header>

      <nav aria-label={w.countryLabel} className="grid gap-3 sm:grid-cols-3">
        {COUNTRIES.map((c) => (
          <Link
            key={c}
            href={`/${lang}/stroke-centres?country=${c}`}
            aria-current={c === country ? "page" : undefined}
            className={`rounded-2xl border p-4 transition ${c === country ? "border-go-600 bg-go-50 ring-2 ring-go-600" : "border-slate-200 bg-white hover:border-go-300"}`}
          >
            <span className="block text-lg font-bold">{tabs[c].name}</span>
            <span className="mt-1 block text-sm text-ink-soft">{tabs[c].body}</span>
          </Link>
        ))}
      </nav>

      {country !== "other" && (
        <p className="flex flex-wrap items-center gap-2 text-sm" aria-label={t.nav.language} data-no-en>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" /></svg>
          {COUNTRY_LANGUAGES[country].map((l) => (
            <Link key={l} href={`/${l}/stroke-centres?country=${country}`} lang={l} aria-current={l === lang ? "true" : undefined}
              className={`rounded-full border px-3 py-1 ${l === lang ? "border-go-600 bg-go-600 text-white" : "border-slate-300 bg-white hover:border-go-400"}`}>
              {LANGUAGE_NAMES[l].native}
            </Link>
          ))}
        </p>
      )}

      {country === "in" && <IndiaMap lang={lang} t={t} attestations={attestations} />}
      {country === "us" && (
        <>
          <section aria-labelledby="call-first" className="rounded-3xl bg-alert-600 p-5 text-white sm:p-6">
            <h2 id="call-first" className="flex items-center gap-2 text-xl sm:text-2xl"><Icon name="alert" className="h-6 w-6" />{w.usEmergencyTitle}</h2>
            <p className="mt-1 text-white/90">{w.usEmergencyBody}</p>
            <div className="mt-4"><a href="tel:911" className="btn bg-white text-alert-700 hover:bg-alert-50"><Icon name="phone" className="h-4 w-4" /> {w.call911}</a></div>
          </section>
          <section className="space-y-3">
            <div>
              <h2 className="text-2xl">{w.vaTitle}</h2>
              <p className="text-sm text-ink-soft">{w.vaBody}</p>
            </div>
            <div className="rounded-2xl bg-go-50 p-4 text-sm text-go-700">
              <p>{w.vaAdvice} {w.vaNotify}</p>
              <a href={VA_EMERGENCY_GUIDANCE_URL} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold underline">{w.vaSource} →</a>
            </div>
            <p className="text-xs text-ink-muted">
              {w.count} {VA_HOSPITALS.length}. {w.source} <time dateTime={VA_SOURCE.modified}>{VA_SOURCE.modified}</time>.{" "}
              <a href={VA_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline">data.cms.gov</a>
            </p>
            <VaFinder hospitals={VA_HOSPITALS.map((h) => ({ ...h, readiness: readiness(attestations.get(h.id)) }))} t={t} lang={lang} />
          </section>
        </>
      )}
      {country === "other" && (
        <section aria-labelledby="call-first" className="rounded-3xl bg-alert-600 p-5 text-white sm:p-6">
          <h2 id="call-first" className="flex items-center gap-2 text-xl sm:text-2xl"><Icon name="alert" className="h-6 w-6" />{w.otherTitle}</h2>
          <p className="mt-2 text-white/90">{w.otherText}</p>
          <Link href={`/${lang}/for-providers`} className="btn mt-4 border border-white/60 text-white hover:bg-white/10">{t.providers.title} →</Link>
        </section>
      )}
    </div>
  );
}

async function IndiaMap({ lang, t, attestations }: { lang: Locale; t: ReturnType<typeof getDictionary>; attestations: Map<string, PublicAttestation> }) {
  const results = await repository.search({ type: "hospital" });
  const byHospital = attestations;
  // Demo listings are never offered as places to take a stroke patient.
  const centres = results
    .map((r) => r.listing)
    .filter((l): l is Facility => l.kind === "hospital" && !l.isDemo)
    .map((f) => toCentre(f, byHospital.get(f.id)))
    .filter((c) => c.thrombolysis || c.thrombectomy);
  const cityOptions = [...new Map(centres.map((c) => [c.citySlug, { slug: c.citySlug, name: cityLabel(c.stateCode, c.citySlug, lang) }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name));
  const cities = cityOptions.map((c) => c.name);

  return (
    <>
      <section aria-labelledby="call-first" className="rounded-3xl bg-alert-600 p-5 text-white sm:p-6">
        <h2 id="call-first" className="flex items-center gap-2 text-xl sm:text-2xl"><Icon name="alert" className="h-6 w-6" />{t.finder.emergencyTitle}</h2>
        <p className="mt-1 text-white/90">{t.finder.emergencyBody}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={`tel:${site.emergency.ambulanceCommon}`} className="btn bg-white text-alert-700 hover:bg-alert-50"><Icon name="phone" className="h-4 w-4" /> {t.finder.call108}</a>
          <a href={`tel:${site.emergency.national}`} className="btn border border-white/60 text-white hover:bg-white/10"><Icon name="phone" className="h-4 w-4" /> {t.finder.call112}</a>
        </div>
      </section>

      {repository.usingCandidateData && <CandidateNotice t={t} />}
      <p className="rounded-2xl bg-go-50 p-4 text-sm text-go-700">
        {t.finder.availability} {t.finder.liveStatus}{" "}
        {cities.length > 0 && <>{t.finder.coverage} {cities.join(", ")}. </>}
        {t.finder.moreCities}
      </p>

      <StrokeCentreFinder centres={centres} cities={cityOptions} t={t} lang={lang} />
    </>
  );
}
