"use client";

import Link from "next/link";
import { useState } from "react";
import type { Readiness } from "@/lib/attestation";
import { haversineKm } from "@/lib/data/search";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Level } from "@/lib/world/centres";
import { Icon } from "./Icon";
import { ReadinessStrip } from "./ReadinessStrip";

/**
 * One hospital card, kept small: a country can have well over a thousand. Empty fields are left out,
 * sources are sent once (src = index into `sources`), and readiness is sent only when the hospital
 * has confirmed; otherwise it is built here from the official-list evidence (ivt/evt).
 */
export interface FinderItem {
  id: string;
  name: string;
  place: string;
  region: string;
  tel?: string;
  pin?: { lat: number; lng: number };
  level?: Level;
  /** Past its review date: shown, not used as evidence. */
  stale?: true;
  src?: number;
  /** From CMS (US only); absent = unknown. */
  ed?: boolean;
  va?: true;
  ivt?: true;
  evt?: true;
  readiness?: Readiness;
}

const evidenceOnly = (h: FinderItem): Readiness => ({
  marks: {
    clotBusting: h.ivt ? "evidence" : null, ct_noncontrast: null, cta_head_neck: null, ct_perfusion: null, mri_wakeup: null,
    thrombectomy: h.evt ? "evidence" : null,
  },
  agents: [], referral: null, confirmedOn: null,
});

type Located = { state: "idle" | "locating" | "denied" } | { state: "ok"; lat: number; lng: number };
type Filter = "all" | "evt" | "va";

const KM_PER_MILE = 1.609344;
const PAGE = 24;
const EVT_LEVELS: Level[] = ["comprehensive", "thrombectomy_capable"];

function navigateHref(h: FinderItem) {
  const destination = h.pin ? `${h.pin.lat},${h.pin.lng}` : `${h.name}, ${h.place}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export function WorldFinder({
  items, sources, t, lang, units, regionLabel, showVaFilter = false,
}: { items: FinderItem[]; sources: { name: string; url: string }[]; t: Dictionary; lang: Locale; units: "mi" | "km"; regionLabel: string; showVaFilter?: boolean }) {
  const w = t.world;
  const [loc, setLoc] = useState<Located>({ state: "idle" });
  const [region, setRegion] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [shown, setShown] = useState(PAGE);
  const regions = [...new Set(items.map((h) => h.region).filter(Boolean))].sort();
  const levelName: Record<Level, string> = {
    comprehensive: w.levelComprehensive, thrombectomy_capable: w.levelThrombectomy, primary: w.levelPrimary,
    acute_stroke_ready: w.levelReady, stroke_unit: w.levelUnit, other: w.levelOther,
  };

  function locate() {
    if (!navigator.geolocation) return setLoc({ state: "denied" });
    setLoc({ state: "locating" });
    // Used only in this browser tab to sort the list; never sent anywhere.
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc({ state: "ok", lat: p.coords.latitude, lng: p.coords.longitude }); setShown(PAGE); },
      () => setLoc({ state: "denied" }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }

  const distance = (h: FinderItem) => {
    if (loc.state !== "ok" || !h.pin) return null;
    const km = haversineKm(loc, h.pin);
    return units === "mi" ? km / KM_PER_MILE : km;
  };
  const rank = (h: FinderItem) => (h.ed === false ? 2 : h.stale ? 1 : 0);
  const list = items
    .filter((h) => !region || h.region === region)
    .filter((h) => filter === "all" || (filter === "va" ? h.va : h.readiness ? h.readiness.marks.thrombectomy === "yes" : h.evt))
    .map((h) => ({ h, d: distance(h) }))
    .sort((a, b) => {
      if (rank(a.h) !== rank(b.h)) return rank(a.h) - rank(b.h);
      if (a.d !== null && b.d !== null) return a.d - b.d;
      if (a.d !== null) return -1;
      if (b.d !== null) return 1;
      return a.h.region.localeCompare(b.h.region) || a.h.name.localeCompare(b.h.name);
    });
  const filters: [Filter, string][] = [["all", w.filterAll], ["evt", w.filterEvt], ...(showVaFilter ? [["va", w.filterVa] as [Filter, string]] : [])];
  const away = units === "mi" ? w.milesAway : t.finder.kmAway;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" className="flex flex-wrap gap-1.5">
          {filters.map(([f, label]) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); setShown(PAGE); }}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${filter === f ? "border-go-600 bg-go-600 text-white" : "border-slate-300 bg-white hover:border-go-400"}`}>
              {label}
            </button>
          ))}
        </div>
        {regions.length > 1 && (
          <label className="flex items-center gap-2 text-sm font-medium">
            {regionLabel}
            <select value={region} onChange={(e) => { setRegion(e.target.value); setShown(PAGE); }} className="rounded-xl border border-slate-300 bg-white px-3 py-2">
              <option value="">{w.filterAll}</option>
              {regions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        )}
        <button type="button" onClick={locate} disabled={loc.state === "locating"} className="btn-secondary">
          <Icon name="pin" className="h-4 w-4" /> {loc.state === "locating" ? t.finder.locating : t.finder.useLocation}
        </button>
        <p className="text-xs text-ink-muted">{loc.state === "denied" ? t.finder.locationDenied : t.finder.locationPrivacy}</p>
      </div>
      <p className="text-xs text-ink-muted">{w.legend} {w.certNote}</p>
      <p className="text-sm font-semibold">{w.listedCount} {list.length}</p>

      <ul className="grid gap-4 md:grid-cols-2">
        {list.slice(0, shown).map(({ h, d }) => {
          const source = h.src === undefined ? null : sources[h.src];
          return (
          <li key={h.id} className={`card flex flex-col gap-3 ${rank(h) ? "opacity-80" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-lg">{h.name}</h3>
                <p className="text-sm text-ink-soft">{h.place}</p>
              </div>
              {h.va && <span className="rounded-full bg-go-600 px-2 py-0.5 text-xs font-bold text-white">VA</span>}
            </div>
            {h.level && (
              <p className="text-sm">
                <span className={`rounded-full px-2 py-0.5 font-semibold ${EVT_LEVELS.includes(h.level) && !h.stale ? "bg-run-100 text-run-700" : "bg-go-50 text-go-700"}`}>{levelName[h.level]}</span>
                {source && (
                  <span className="ml-2 text-xs text-ink-muted">
                    {w.listedBy} <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline">{source.name}</a>
                  </span>
                )}
              </p>
            )}
            {h.stale && <p className="text-xs font-semibold text-amber-800">{w.needsRecheck}</p>}
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {d !== null && <span className="font-semibold text-ink">{d.toFixed(1)} {away}</span>}
              {h.ed === true && <span className="font-semibold text-run-700">✓ {w.edYes}</span>}
              {h.ed === false && <span className="font-semibold text-alert-700">✗ {w.edNo}</span>}
              {!h.pin && <span className="text-ink-muted">{t.finder.noPin}</span>}
            </p>
            <ReadinessStrip r={h.readiness ?? evidenceOnly(h)} t={t} />
            <div className="flex flex-wrap gap-2">
              <a href={navigateHref(h)} target="_blank" rel="noopener noreferrer" className="btn-primary">
                <Icon name="pin" className="h-4 w-4" /> {t.finder.navigate}
              </a>
              {h.tel && (
                <a href={`tel:${h.tel}`} className="btn-secondary">
                  <Icon name="phone" className="h-4 w-4" /> {t.finder.callAhead}
                </a>
              )}
              <Link href={`/${lang}/hospitals/${h.id}/verify`} className="self-center text-xs text-ink-muted underline hover:text-go-700">{t.verify.button}</Link>
            </div>
          </li>
          );
        })}
      </ul>
      {list.length > shown && (
        <div className="text-center">
          <button type="button" className="btn-secondary" onClick={() => setShown((n) => n + PAGE * 2)}>
            {w.showMore} ({list.length - shown})
          </button>
        </div>
      )}
    </div>
  );
}
