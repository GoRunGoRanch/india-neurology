import { describe, expect, it } from "vitest";
import { COUNTRY_LANGUAGES } from "@/lib/i18n";
import { COUNTRY_CONFIG, VA_HOSPITALS, findWorldHospital } from "@/lib/world";
import { CENTRES, bestLevel, centreReadiness } from "@/lib/world/centres";

const all = Object.values(CENTRES).flat();

describe("official-list stroke centres", () => {
  it("has unique ids, also against VA hospitals", () => {
    const ids = [...all.map((c) => c.id), ...VA_HOSPITALS.map((h) => h.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every centre cites an official source with a quote", () => {
    for (const c of all) {
      expect(c.certs.length, c.id).toBeGreaterThan(0);
      for (const x of c.certs) {
        expect(x.evidence.url, c.id).toMatch(/^https?:\/\//);
        expect(x.evidence.excerpt.length, c.id).toBeGreaterThan(0);
      }
    }
  });

  it("every country file matches its country and has an emergency number and languages", () => {
    for (const [cc, list] of Object.entries(CENTRES)) {
      list!.forEach((c) => expect(c.country.toLowerCase()).toBe(cc));
      expect(COUNTRY_CONFIG[cc as keyof typeof COUNTRY_CONFIG].emergency.length).toBeGreaterThan(0);
      expect(COUNTRY_LANGUAGES[cc as keyof typeof COUNTRY_LANGUAGES].length).toBeGreaterThan(0);
    }
  });

  it("Canada is not live until French is on the site", () => {
    expect("ca" in CENTRES).toBe(false);
    expect("ca" in COUNTRY_LANGUAGES).toBe(false);
  });

  it("only current designations count as evidence, and never as hospital confirmation", () => {
    const evt = { certs: [{ level: "comprehensive", stale: false }] } as never;
    const r = centreReadiness(evt);
    expect(r.marks.thrombectomy).toBe("evidence");
    expect(r.marks.clotBusting).toBe("evidence");
    expect(r.confirmedOn).toBeNull();
    const stale = centreReadiness({ certs: [{ level: "comprehensive", stale: true }] } as never);
    expect(stale.marks.thrombectomy).toBeNull();
    const unit = centreReadiness({ certs: [{ level: "stroke_unit", stale: false }] } as never);
    expect(unit.marks.clotBusting).toBeNull();
    expect(bestLevel({ certs: [{ level: "comprehensive", stale: true }, { level: "primary", stale: false }] } as never)).toEqual({ level: "primary", stale: false });
  });

  it("official-list centres can be verified by their hospitals", () => {
    const c = all[0];
    expect(findWorldHospital(c.id)?.name).toBe(c.name);
  });
});
