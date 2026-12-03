import { supabaseAnonKey, supabaseConfigured, supabaseUrl } from "./supabase/config";

/**
 * Stroke readiness a hospital director can confirm for their own campus. A submission is only a
 * request: it is published after a KneeTie reviewer confirms it with the hospital (see
 * supabase/migrations/0003_hospital_attestations.sql).
 */
export const CAPABILITIES = ["ct_noncontrast", "cta_head_neck", "ct_perfusion", "mri_wakeup", "thrombolysis", "thrombectomy", "evt_referral"] as const;
export type Capability = (typeof CAPABILITIES)[number];

export const ANSWERS = ["yes_24x7", "yes_limited", "no"] as const;
export type Answer = (typeof ANSWERS)[number];

export const AGENTS = ["tenecteplase", "alteplase"] as const;
export const TRANSFER_MODES = ["road", "air"] as const;

export interface AttestationAnswers {
  /** New submissions answer every capability; ones sent before a question was added lack it. */
  capabilities: Partial<Record<Capability, Answer>>;
  /** Clot-busting medicines used, when thrombolysis is offered. */
  agents: (typeof AGENTS)[number][];
  /** How patients needing thrombectomy are transferred out, when referral is offered. */
  transferModes: (typeof TRANSFER_MODES)[number][];
  /** Usual receiving thrombectomy centre, free text. */
  referralCentre: string | null;
}

/** What the public site sees: approved attestations only, no submitter contact details. */
export interface PublicAttestation {
  id: string;
  hospital_id: string;
  answers: AttestationAnswers;
  submitter_designation: string;
  reviewed_at: string;
}

export const ATTESTATIONS_TAG = "hospital-attestations";

export function parseAnswers(form: FormData): AttestationAnswers | null {
  const capabilities = {} as Record<Capability, Answer>;
  for (const c of CAPABILITIES) {
    const v = String(form.get(`cap_${c}`) ?? "");
    if (!(ANSWERS as readonly string[]).includes(v)) return null;
    capabilities[c] = v as Answer;
  }
  const pick = <T extends string>(name: string, allowed: readonly T[]) =>
    form.getAll(name).map(String).filter((v): v is T => (allowed as readonly string[]).includes(v));
  const offers = (c: Capability) => capabilities[c] !== "no";
  return {
    capabilities,
    agents: offers("thrombolysis") ? pick("agent", AGENTS) : [],
    transferModes: offers("evt_referral") ? pick("transfer", TRANSFER_MODES) : [],
    referralCentre: offers("evt_referral") ? String(form.get("referralCentre") ?? "").trim().slice(0, 200) || null : null,
  };
}

/** Approved attestations, newest first. Fails closed: on error nothing is shown as hospital-confirmed. */
export async function fetchApprovedAttestations(): Promise<PublicAttestation[]> {
  if (!supabaseConfigured) return [];
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/public_hospital_attestations?select=*&order=reviewed_at.desc`, {
      headers: { apikey: supabaseAnonKey, authorization: `Bearer ${supabaseAnonKey}` },
      next: { revalidate: 60, tags: [ATTESTATIONS_TAG] },
    });
    if (!res.ok) throw new Error(`public_hospital_attestations ${res.status}`);
    return (await res.json()) as PublicAttestation[];
  } catch (err) {
    console.error("Could not load hospital attestations", err);
    return [];
  }
}

/** The latest approved attestation per hospital id. */
export function latestByHospital(list: PublicAttestation[]): Map<string, PublicAttestation> {
  const out = new Map<string, PublicAttestation>();
  for (const a of [...list].sort((x, y) => y.reviewed_at.localeCompare(x.reviewed_at))) {
    if (!out.has(a.hospital_id)) out.set(a.hospital_id, a);
  }
  return out;
}

/** Hospital-confirmed status of a treatment: true/false when the hospital answered, null if not. */
export function confirms(a: PublicAttestation | undefined, c: Capability): boolean | null {
  const ans = a?.answers.capabilities[c];
  return ans ? ans !== "no" : null;
}

/**
 * One mark per stroke service for the at-a-glance strip on every hospital card:
 * "yes" / "limited" / "no" come only from a reviewed hospital confirmation; "evidence" means public
 * sources suggest it but nobody has confirmed it; null means unknown (never shown as "no").
 */
export type Mark = "yes" | "limited" | "no" | "evidence" | null;
export const STRIP = ["clotBusting", "ct_noncontrast", "cta_head_neck", "ct_perfusion", "mri_wakeup", "thrombectomy"] as const;
export type StripItem = (typeof STRIP)[number];
export interface Readiness {
  marks: Record<StripItem, Mark>;
  /** Clot-busting medicines the hospital confirmed (empty when unknown or none). */
  agents: (typeof AGENTS)[number][];
  /** Confirmed transfer modes for thrombectomy elsewhere; null when not confirmed. */
  referral: (typeof TRANSFER_MODES)[number][] | null;
  confirmedOn: string | null;
}

const mark = (ans: Answer | undefined): Mark => (ans === "yes_24x7" ? "yes" : ans === "yes_limited" ? "limited" : ans === "no" ? "no" : null);

export function readiness(a: PublicAttestation | undefined, research: Partial<Record<"thrombolysis" | "thrombectomy", boolean>> = {}): Readiness {
  const caps = a?.answers.capabilities ?? {};
  const fromResearch = (c: "thrombolysis" | "thrombectomy"): Mark => mark(caps[c]) ?? (research[c] ? "evidence" : null);
  return {
    marks: {
      clotBusting: fromResearch("thrombolysis"),
      ct_noncontrast: mark(caps.ct_noncontrast),
      cta_head_neck: mark(caps.cta_head_neck),
      ct_perfusion: mark(caps.ct_perfusion),
      mri_wakeup: mark(caps.mri_wakeup),
      thrombectomy: fromResearch("thrombectomy"),
    },
    agents: caps.thrombolysis && caps.thrombolysis !== "no" ? a?.answers.agents ?? [] : [],
    referral: caps.evt_referral && caps.evt_referral !== "no" ? a?.answers.transferModes ?? [] : null,
    confirmedOn: a?.reviewed_at ?? null,
  };
}
