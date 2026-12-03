import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { StrokeCentreFinder, type Centre } from "@/components/StrokeCentreFinder";
import { WorldFinder, type FinderItem } from "@/components/WorldFinder";
import { Icon } from "@/components/Icon";
import { CandidateNotice } from "@/components/Trust";
import { confirms, fetchApprovedAttestations, latestByHospital, readiness, type PublicAttestation } from "@/lib/attestation";
import { repository } from "@/lib/data/repository";
import type { Facility } from "@/lib/data/types";
import { COUNTRY_LANGUAGES, LANGUAGE_NAMES, getDictionary, isCaptioned, type Locale } from "@/lib/i18n";
import { site } from "@/lib/site";
import { findCity } from "@/lib/taxonomy";
import { COUNTRY_CONFIG, VA_EMERGENCY_GUIDANCE_URL, VA_HOSPITALS, VA_SOURCE, countryFromHeader, isCountry, type Country, type MappedCountry } from "@/lib/world";
import { CENTRES, bestLevel, centreReadiness, type WorldCentre } from "@/lib/world/centres";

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
type Dict = ReturnType<typeof getDictionary>;

/** ?country= wins; otherwise the visitor's country, then the site language (Indian languages → India, Spanish → US). */
function pickCountry(searchParam: string | undefined, lang: Locale): Country {
  if (isCountry(searchParam)) return searchParam;
  return countryFromHeader(headers().get("x-vercel-ip-country")) ?? (lang === "en" || lang === "es" ? "us" : "in");
}

/** The country's name in the page language; Indian-script pages add the English name, as everywhere else. */
function countryName(code: string, lang: Locale) {
  const name = (l: string) => new Intl.DisplayNames([l], { type: "region" }).of(code.toUpperCase()) ?? code.toUpperCase();
  return isCaptioned(lang) ? `${name(lang)} (${name("en")})` : name(lang);
}

function telFor(country: string, phone: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, "");
  if (country === "us") return digits.startsWith("+") ? digits : `+1${digits.replace(/^1(?=\d{10}$)/, "")}`;
  return digits || null;
}

function shortSource(source: string) {
  return source.split(/ [-–—] /)[0];
}

const round = (p: { lat: number; lng: number } | null) => p ? { lat: Math.round(p.lat * 1e5) / 1e5, lng: Math.round(p.lng * 1e5) / 1e5 } : undefined;

/** Finder cards for one country, with each source sent once. */
function finderData(centres: WorldCentre[], attestations: Map<string, PublicAttestation>, extra: FinderItem[] = []) {
  const sources: { name: string; url: string }[] = [];
  const index = new Map<string, number>();
  const items = centres.map((c): FinderItem => {
    const best = bestLevel(c);
    const cert = best && c.certs.find((x) => x.level === best.level && x.stale === best.stale);
    let src: number | undefined;
    if (cert) {
      const key = cert.evidence.url + "|" + cert.source;
      if (!index.has(key)) { index.set(key, sources.length); sources.push({ name: shortSource(cert.source), url: cert.evidence.url }); }
      src = index.get(key);
    }
    const a = attestations.get(c.id);
    const r = centreReadiness(c);
    const tel = telFor(c.country.toLowerCase(), c.phone);
    const pin = round(c.pin);
    return {
      id: c.id,
      name: c.name,
      place: c.address ?? [c.city, c.region].filter(Boolean).join(", "),
      region: c.region ?? "",
      ...(tel && { tel }),
      ...(pin && { pin }),
      ...(best && { level: best.level }),
      ...(best?.stale && { stale: true as const }),
      ...(src !== undefined && { src }),
      ...(c.emergencyDepartment !== null && { ed: c.emergencyDepartment }),
      ...(r.marks.clotBusting && { ivt: true as const }),
      ...(r.marks.thrombectomy && { evt: true as const }),
      ...(a && { readiness: centreReadiness(c, a) }),
    };
  });
  return { items: [...extra, ...items], sources };
}

function EmergencyBanner({ numbers, title, body, t }: { numbers: string[]; title: string; body?: string; t: Dict }) {
  return (
    <section aria-labelledby="call-first" className="rounded-3xl bg-alert-600 p-5 text-white sm:p-6">
      <h2 id="call-first" className="flex items-center gap-2 text-xl sm:text-2xl"><Icon name="alert" className="h-6 w-6" />{title}</h2>
      {body && <p className="mt-1 text-white/90">{body}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        {numbers.map((n, i) => (
          <a key={n} href={`tel:${n}`} className={i === 0 ? "btn bg-white text-alert-700 hover:bg-alert-50" : "btn border border-white/60 text-white hover:bg-white/10"}>
            <Icon name="phone" className="h-4 w-4" /> {t.world.callN.replace("{n}", n)}
          </a>
        ))}
      </div>
    </section>
  );
}

export default async function StrokeCentresPage({ params, searchParams }: Props) {
  const lang = params.lang;
  const t = getDictionary(lang);
  const w = t.world;
  const country = pickCountry(searchParams.country, lang);
  const attestations = latestByHospital(await fetchApprovedAttestations());
  const more = (Object.keys(COUNTRY_CONFIG) as MappedCountry[]).filter((c) => c !== "in" && c !== "us");
  const main: { code: Country; name: string; body: string }[] = [
    { code: "in", name: w.india, body: w.indiaBody },
    { code: "us", name: w.us, body: w.usBody },
    { code: "other", name: w.other, body: w.otherBody },
  ];
  const tabClass = (on: boolean) => `rounded-2xl border p-4 transition ${on ? "border-go-600 bg-go-50 ring-2 ring-go-600" : "border-slate-200 bg-white hover:border-go-300"}`;
  const data = (c: MappedCountry, extra?: FinderItem[]) => finderData(CENTRES[c] ?? [], attestations, extra);

  return (
    <div className="container-page section max-w-5xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl">{w.title}</h1>
        <p className="text-ink-soft">{w.subtitle}</p>
      </header>

      <nav aria-label={w.countryLabel} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          {main.map((c) => (
            <Link key={c.code} href={`/${lang}/stroke-centres?country=${c.code}`} aria-current={c.code === country ? "page" : undefined} className={tabClass(c.code === country)}>
              <span className="block text-lg font-bold">{c.name}</span>
              <span className="mt-1 block text-sm text-ink-soft">{c.body}</span>
            </Link>
          ))}
        </div>
        {more.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">{w.moreCountries}</h2>
            <div className="flex flex-wrap gap-2">
              {more.map((c) => (
                <Link key={c} href={`/${lang}/stroke-centres?country=${c}`} aria-current={c === country ? "page" : undefined}
                  className={`rounded-full border px-3 py-1 text-sm font-semibold ${c === country ? "border-go-600 bg-go-600 text-white" : "border-slate-300 bg-white hover:border-go-400"}`}>
                  {countryName(c, lang)} <span className="font-normal opacity-80">({CENTRES[c]?.length ?? 0})</span>
                </Link>
              ))}
            </div>
          </div>
        )}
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

      {country === "in" && (
        <>
          <IndiaMap lang={lang} t={t} attestations={attestations} />
          {(CENTRES.in?.length ?? 0) > 0 && (
            <section className="space-y-3">
              <h2 className="text-2xl">{w.govListsTitle}</h2>
              <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{w.partial}</p>
              <WorldFinder {...data("in")} t={t} lang={lang} units="km" regionLabel={w.regionLabel} />
            </section>
          )}
        </>
      )}
      {country === "us" && (
        <>
          <EmergencyBanner numbers={COUNTRY_CONFIG.us.emergency} title={w.usEmergencyTitle} body={w.usEmergencyBody} t={t} />
          <section className="space-y-3">
            <div>
              <h2 className="text-2xl">{w.centresTitle}</h2>
            </div>
            <div className="rounded-2xl bg-go-50 p-4 text-sm text-go-700">
              <p className="font-semibold">{w.vaTitle}</p>
              <p>{w.vaBody}</p>
              <p className="mt-1">{w.vaAdvice} {w.vaNotify}</p>
              <a href={VA_EMERGENCY_GUIDANCE_URL} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold underline">{w.vaSource} →</a>
            </div>
            <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{w.partial}</p>
            <p className="text-xs text-ink-muted">
              {w.count} {VA_HOSPITALS.length}. {w.source} <time dateTime={VA_SOURCE.modified}>{VA_SOURCE.modified}</time>.{" "}
              <a href={VA_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline">data.cms.gov</a>
            </p>
            <WorldFinder
              {...data("us", VA_HOSPITALS.map((h): FinderItem => {
                const a = attestations.get(h.id);
                const tel = telFor("us", h.phone);
                const pin = round(h.pin);
                return {
                  id: h.id, name: h.name, place: h.address, region: h.state, va: true, ed: h.emergencyDepartment,
                  ...(tel && { tel }), ...(pin && { pin }), ...(a && { readiness: readiness(a) }),
                };
              }))}
              t={t} lang={lang} units="mi" regionLabel={w.stateLabel} showVaFilter
            />
          </section>
        </>
      )}
      {country !== "in" && country !== "us" && country !== "other" && (
        <>
          <EmergencyBanner numbers={COUNTRY_CONFIG[country].emergency} title={w.emergencyTitleN.replace("{n}", COUNTRY_CONFIG[country].emergency[0])} t={t} />
          <section className="space-y-3">
            <h2 className="text-2xl">{w.centresTitle}: {countryName(country, lang)}</h2>
            <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{w.partial}</p>
            <WorldFinder {...data(country)} t={t} lang={lang} units={COUNTRY_CONFIG[country].units} regionLabel={w.regionLabel} />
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

async function IndiaMap({ lang, t, attestations }: { lang: Locale; t: Dict; attestations: Map<string, PublicAttestation> }) {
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
