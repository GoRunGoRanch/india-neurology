import { readiness, type PublicAttestation, type Readiness } from "../attestation";
import type { MappedCountry } from "../i18n/config";
import ar from "./centres/ar.json";
import au from "./centres/au.json";
import cl from "./centres/cl.json";
import co from "./centres/co.json";
import es from "./centres/es.json";
import gb from "./centres/gb.json";
import ie from "./centres/ie.json";
import inGov from "./centres/in.json";
import nz from "./centres/nz.json";
import pe from "./centres/pe.json";
import us from "./centres/us.json";
import uy from "./centres/uy.json";

/** A level as an official list states it (state health department, accreditor, health ministry). */
export type Level = "comprehensive" | "thrombectomy_capable" | "primary" | "acute_stroke_ready" | "stroke_unit" | "other";

export interface Certification {
  level: Level;
  levelRaw: string;
  source: string;
  sourceKind: string | null;
  validUntil: string | null;
  /** Past its expiry or review date: shown, but not used as evidence. */
  stale: boolean;
  evidence: { url: string; excerpt: string; checkedAt: string };
}

export interface WorldCentre {
  id: string;
  name: string;
  country: string;
  region: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  /** From CMS (US only); null = unknown. */
  emergencyDepartment: boolean | null;
  cmsId: string | null;
  pin: { lat: number; lng: number; source: string } | null;
  certs: Certification[];
}

/**
 * Built by scripts/build_world_centres.py from official lists. Canada's file (ca.json) is built but not
 * loaded: it goes live with French alongside English, as every country goes live in its own languages.
 */
export const CENTRES: Partial<Record<MappedCountry, WorldCentre[]>> = {
  us: us.centres as WorldCentre[],
  in: inGov.centres as WorldCentre[],
  ie: ie.centres as WorldCentre[],
  gb: gb.centres as WorldCentre[],
  au: au.centres as WorldCentre[],
  nz: nz.centres as WorldCentre[],
  es: es.centres as WorldCentre[],
  ar: ar.centres as WorldCentre[],
  uy: uy.centres as WorldCentre[],
  pe: pe.centres as WorldCentre[],
  cl: cl.centres as WorldCentre[],
  co: co.centres as WorldCentre[],
};

export const LEVEL_ORDER: Level[] = ["comprehensive", "thrombectomy_capable", "primary", "acute_stroke_ready", "stroke_unit", "other"];
const EVT: Level[] = ["comprehensive", "thrombectomy_capable"];
// Every certified or designated level from comprehensive down to acute-stroke-ready requires IV
// thrombolysis. A "stroke unit" alone does not say so, and "other" says nothing.
const IVT: Level[] = [...EVT, "primary", "acute_stroke_ready"];

/** The highest current level, else the highest stale one (shown with "call to check"). */
export function bestLevel(c: Pick<WorldCentre, "certs">): { level: Level; stale: boolean } | null {
  for (const stale of [false, true]) {
    const lv = LEVEL_ORDER.find((l) => c.certs.some((x) => x.level === l && x.stale === stale));
    if (lv) return { level: lv, stale };
  }
  return null;
}

/** Official-list levels count as public evidence only; a hospital's own reviewed answers override them. */
export function centreReadiness(c: Pick<WorldCentre, "certs">, a?: PublicAttestation): Readiness {
  const current = c.certs.filter((x) => !x.stale).map((x) => x.level);
  return readiness(a, {
    thrombectomy: current.some((l) => EVT.includes(l)),
    thrombolysis: current.some((l) => IVT.includes(l)),
  });
}

export const findCentre = (id: string) => Object.values(CENTRES).flat().find((c) => c!.id === id) ?? null;
