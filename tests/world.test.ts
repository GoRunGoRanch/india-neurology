import { describe, expect, it } from "vitest";
import { readiness, type PublicAttestation } from "@/lib/attestation";
import { VA_HOSPITALS, countryFromHeader, findWorldHospital } from "@/lib/world";

describe("VA medical centres", () => {
  it("lists every VA hospital once, with an address and emergency-department flag", () => {
    expect(VA_HOSPITALS.length).toBeGreaterThanOrEqual(120);
    expect(new Set(VA_HOSPITALS.map((h) => h.id)).size).toBe(VA_HOSPITALS.length);
    for (const h of VA_HOSPITALS) {
      expect(h.id).toMatch(/^us-va-[0-9a-z]+$/);
      expect(h.address).toContain(h.state);
      expect(typeof h.emergencyDepartment).toBe("boolean");
    }
  });
  it("only pins inside the US and its territories", () => {
    for (const h of VA_HOSPITALS.filter((x) => x.pin)) {
      const { lat, lng } = h.pin!;
      const pr = h.state === "PR" && lat > 17 && lat < 19 && lng > -68 && lng < -65;
      const usa = lat > 18 && lat < 72 && lng > -170 && lng < -65;
      expect(pr || usa, h.name).toBe(true);
    }
  });
  it("is found by the Verify flow", () => {
    const h = VA_HOSPITALS[0];
    expect(findWorldHospital(h.id)?.name).toBe(h.name);
    expect(findWorldHospital("dl-not-a-va")).toBeNull();
  });
});

describe("readiness strip", () => {
  const att = (caps: PublicAttestation["answers"]["capabilities"], agents: ("tenecteplase" | "alteplase")[] = []): PublicAttestation => ({
    id: "1", hospital_id: "x", submitter_designation: "Medical Director", reviewed_at: "2026-12-01T00:00:00Z",
    answers: { capabilities: caps, agents, transferModes: ["air"], referralCentre: null },
  });

  it("shows unknown, never 'no', when nobody has said", () => {
    expect(Object.values(readiness(undefined).marks).every((m) => m === null)).toBe(true);
  });
  it("uses public evidence only for treatments, and a hospital answer overrides it", () => {
    expect(readiness(undefined, { thrombectomy: true }).marks.thrombectomy).toBe("evidence");
    expect(readiness(att({ thrombectomy: "no" }), { thrombectomy: true }).marks.thrombectomy).toBe("no");
  });
  it("leaves MRI wake-up unknown on confirmations sent before the question existed", () => {
    const r = readiness(att({ ct_noncontrast: "yes_24x7", thrombolysis: "yes_limited" }, ["tenecteplase"]));
    expect(r.marks.mri_wakeup).toBeNull();
    expect(r.marks.ct_noncontrast).toBe("yes");
    expect(r.marks.clotBusting).toBe("limited");
    expect(r.agents).toEqual(["tenecteplase"]);
    expect(r.referral).toBeNull();
  });
});

it("maps visitor countries to a map", () => {
  expect(countryFromHeader("IN")).toBe("in");
  expect(countryFromHeader("us")).toBe("us");
  expect(countryFromHeader("PR")).toBe("us");
  expect(countryFromHeader("GB")).toBe("gb");
  expect(countryFromHeader("CA")).toBe("other");
  expect(countryFromHeader("FR")).toBe("other");
  expect(countryFromHeader(null)).toBeNull();
});
