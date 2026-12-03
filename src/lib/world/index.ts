import va from "./va-hospitals.json";
import { findCentre } from "./centres";

import { COUNTRY_LANGUAGES, type MappedCountry } from "../i18n/config";

export type { MappedCountry };

/**
 * The World Stroke Map's country layer. India's hospitals come from the pilot research datasets
 * (src/lib/data/pilot); the United States has every Veterans Health Administration hospital from the
 * CMS Hospital General Information file (scripts/build_va.py) plus state-designated and certified
 * stroke centres; other countries have hospitals from official lists (scripts/build_world_centres.py).
 *
 * A country goes live only with its own languages (see COUNTRY_LANGUAGES). Its emergency numbers
 * must come from an official source (research/emergency-numbers.json at build time).
 */
export interface CountryConfig {
  /** Numbers for the stroke call button, most important first, each checked on an official page
   * (research/emergency-numbers.json). */
  emergency: string[];
  units: "mi" | "km";
}

export const COUNTRY_CONFIG: Record<MappedCountry, CountryConfig> = {
  in: { emergency: ["108", "112"], units: "km" },
  us: { emergency: ["911"], units: "mi" },
  gb: { emergency: ["999", "112"], units: "mi" },
  ie: { emergency: ["112", "999"], units: "km" },
  au: { emergency: ["000"], units: "km" },
  nz: { emergency: ["111"], units: "km" },
  es: { emergency: ["112"], units: "km" },
  // argentina.gob.ar: 911 for an ambulance nationwide; 107 (SAME) in Buenos Aires city and province.
  ar: { emergency: ["911", "107"], units: "km" },
  uy: { emergency: ["911"], units: "km" },
  // SAMU 106; Peru's 911 is not live yet.
  pe: { emergency: ["106"], units: "km" },
  cl: { emergency: ["131"], units: "km" },
  co: { emergency: ["123"], units: "km" },
};

export const COUNTRIES = [...(Object.keys(COUNTRY_LANGUAGES) as MappedCountry[]), "other"] as const;
export type Country = MappedCountry | "other";
export const isCountry = (v: unknown): v is Country => typeof v === "string" && (COUNTRIES as readonly string[]).includes(v);

export interface VaHospital {
  id: string;
  cmsId: string;
  name: string;
  address: string;
  city: string;
  state: string;
  phone: string | null;
  /** Per CMS. A VA hospital without an emergency department is not a destination for a stroke. */
  emergencyDepartment: boolean;
  /** Census-geocoded or OpenStreetMap-confirmed; null = navigate by address. */
  pin: { lat: number; lng: number; source: string } | null;
}

export const VA_SOURCE = va.source;
export const VA_HOSPITALS = va.hospitals as VaHospital[];
export const VA_EMERGENCY_GUIDANCE_URL = "https://www.va.gov/resources/getting-emergency-care-at-non-va-facilities/";

/** Maps a visitor's country (Vercel's x-vercel-ip-country header) to the map that serves it. */
export function countryFromHeader(code: string | null | undefined): Country | null {
  if (!code) return null;
  const c = code.toLowerCase();
  // US territories with VA hospitals (Puerto Rico) are served by the US map.
  if (c === "pr" || c === "gu" || c === "vi") return "us";
  return isCountry(c) && c !== "other" ? c : "other";
}

/** A hospital outside the India directory that can be verified, by listing id (VA or an official-list centre). */
export function findWorldHospital(id: string): { id: string; name: string; address: string } | null {
  const h = VA_HOSPITALS.find((x) => x.id === id);
  if (h) return { id: h.id, name: h.name, address: h.address };
  const c = findCentre(id);
  return c ? { id: c.id, name: c.name, address: c.address ?? [c.city, c.region].filter(Boolean).join(", ") } : null;
}
