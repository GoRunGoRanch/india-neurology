"use client";

import Link from "next/link";
import { useState } from "react";
import type { Readiness } from "@/lib/attestation";
import { haversineKm } from "@/lib/data/search";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { VaHospital } from "@/lib/world";
import { Icon } from "./Icon";
import { ReadinessStrip } from "./ReadinessStrip";

export type VaCentre = VaHospital & { readiness: Readiness };
type Located = { state: "idle" | "locating" | "denied" } | { state: "ok"; lat: number; lng: number };

const KM_PER_MILE = 1.609344;

function navigateHref(h: VaCentre) {
  const destination = h.pin ? `${h.pin.lat},${h.pin.lng}` : `${h.name}, ${h.address}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

/** Every VA hospital, nearest first once location is on; hospitals without an emergency department last. */
export function VaFinder({ hospitals, t, lang }: { hospitals: VaCentre[]; t: Dictionary; lang: Locale }) {
  const w = t.world;
  const [loc, setLoc] = useState<Located>({ state: "idle" });
  const [state, setState] = useState("");
  const states = [...new Set(hospitals.map((h) => h.state))].sort();

  function locate() {
    if (!navigator.geolocation) return setLoc({ state: "denied" });
    setLoc({ state: "locating" });
    // Used only in this browser tab to sort the list; never sent anywhere.
    navigator.geolocation.getCurrentPosition(
      (p) => setLoc({ state: "ok", lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setLoc({ state: "denied" }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }

  const miles = (h: VaCentre) => (loc.state === "ok" && h.pin ? haversineKm(loc, h.pin) / KM_PER_MILE : null);
  const list = hospitals
    .filter((h) => !state || h.state === state)
    .sort((a, b) => {
      if (a.emergencyDepartment !== b.emergencyDepartment) return a.emergencyDepartment ? -1 : 1;
      const da = miles(a), db = miles(b);
      if (da !== null && db !== null) return da - db;
      if (da !== null) return -1;
      if (db !== null) return 1;
      return a.state.localeCompare(b.state) || a.name.localeCompare(b.name);
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          {w.stateLabel}
          <select value={state} onChange={(e) => setState(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2">
            <option value="">{lang !== "en" ? `${w.allStates} (All states)` : w.allStates}</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="button" onClick={locate} disabled={loc.state === "locating"} className="btn-secondary">
          <Icon name="pin" className="h-4 w-4" /> {loc.state === "locating" ? t.finder.locating : t.finder.useLocation}
        </button>
        <p className="text-xs text-ink-muted">{loc.state === "denied" ? t.finder.locationDenied : t.finder.locationPrivacy}</p>
      </div>
      <p className="text-xs text-ink-muted">{w.legend}</p>

      <ul className="grid gap-4 md:grid-cols-2">
        {list.map((h) => {
          const d = miles(h);
          return (
            <li key={h.id} className={`card flex flex-col gap-3 ${h.emergencyDepartment ? "" : "opacity-80"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg">{h.name}</h3>
                  <p className="text-sm text-ink-soft">{h.address}</p>
                </div>
                <span className="rounded-full bg-go-600 px-2 py-0.5 text-xs font-bold text-white">VA</span>
              </div>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {d !== null && <span className="font-semibold text-ink">{d.toFixed(1)} {w.milesAway}</span>}
                {h.emergencyDepartment ? (
                  <span className="font-semibold text-run-700">✓ {w.edYes}</span>
                ) : (
                  <span className="font-semibold text-alert-700">✗ {w.edNo}</span>
                )}
                {!h.pin && <span className="text-ink-muted">{t.finder.noPin}</span>}
              </p>
              <ReadinessStrip r={h.readiness} t={t} />
              {!h.readiness.confirmedOn && <p className="text-xs text-ink-muted">{w.notConfirmedYet}</p>}
              <div className="flex flex-wrap gap-2">
                <a href={navigateHref(h)} target="_blank" rel="noopener noreferrer" className="btn-primary">
                  <Icon name="pin" className="h-4 w-4" /> {t.finder.navigate}
                </a>
                {h.phone && (
                  <a href={`tel:+1${h.phone.replace(/\D/g, "")}`} className="btn-secondary">
                    <Icon name="phone" className="h-4 w-4" /> {t.finder.callAhead}
                  </a>
                )}
                <Link href={`/${lang}/hospitals/${h.id}/verify`} className="self-center text-xs text-ink-muted underline hover:text-go-700">{t.verify.button}</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
