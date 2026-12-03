import va from "./va-hospitals.json";

/**
 * The World Stroke Map's country layer. India's hospitals come from the pilot research datasets
 * (src/lib/data/pilot); the United States starts with every Veterans Health Administration hospital
 * in the CMS Hospital General Information file (scripts/build_va.py). Every other country shows
 * emergency guidance until its hospitals are checked.
 */
export const COUNTRIES = ["in", "us", "other"] as const;
export type Country = (typeof COUNTRIES)[number];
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
  const c = code.toUpperCase();
  if (c === "IN") return "in";
  // US territories with VA hospitals (Puerto Rico) are served by the US map.
  if (c === "US" || c === "PR" || c === "GU" || c === "VI") return "us";
  return "other";
}

/** A hospital outside the India directory that can be verified, by listing id. */
export function findWorldHospital(id: string): { id: string; name: string; address: string } | null {
  const h = VA_HOSPITALS.find((x) => x.id === id);
  return h ? { id: h.id, name: h.name, address: h.address } : null;
}
