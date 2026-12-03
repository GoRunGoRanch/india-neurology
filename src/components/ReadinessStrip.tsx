import { STRIP, type Mark, type Readiness } from "@/lib/attestation";
import type { Dictionary } from "@/lib/i18n";

const STYLE: Record<Exclude<Mark, null> | "unknown", string> = {
  yes: "bg-run-100 text-run-700",
  limited: "bg-amber-100 text-amber-800",
  no: "bg-slate-200 text-ink-soft line-through decoration-1",
  evidence: "bg-go-50 text-go-700",
  unknown: "bg-white text-ink-muted border border-dashed border-slate-300",
};
const SYMBOL: Record<Exclude<Mark, null> | "unknown", string> = { yes: "✓", limited: "✓", no: "✗", evidence: "?", unknown: "?" };

/**
 * The six things every hospital on the World Stroke Map should answer, at a glance:
 * clot-busting medicine (which one), CT, CTA head/neck, CT perfusion, MRI wake-up protocol, thrombectomy.
 */
export function ReadinessStrip({ r, t }: { r: Readiness; t: Dictionary }) {
  const v = t.verify;
  return (
    <div className="space-y-1">
      <ul className="flex flex-wrap gap-1.5 text-xs font-semibold" aria-label={v.readinessTitle}>
        {STRIP.map((item) => {
          const m = r.marks[item];
          const key = m ?? "unknown";
          const agents = item === "clotBusting" && (m === "yes" || m === "limited") && r.agents.length ? r.agents.map((a) => v.agents[a]).join(" / ") : null;
          const detail = [agents, m === "limited" ? v.answers.yes_limited : null, m === "evidence" ? t.finder.unverified : null].filter(Boolean).join(" · ") || null;
          const said = { yes: v.answers.yes_24x7, limited: v.answers.yes_limited, no: v.answers.no, evidence: t.finder.unverified, unknown: v.notConfirmed }[key];
          return (
            <li key={item} className={`rounded-full px-2 py-0.5 ${STYLE[key]}`} title={said}>
              <span aria-hidden="true">{SYMBOL[key]} </span>
              {v.chips[item]}
              {detail && <span className="font-normal">: {detail}</span>}
              <span className="sr-only"> ({said})</span>
            </li>
          );
        })}
        {r.marks.thrombectomy !== "yes" && r.referral && r.referral.length > 0 && (
          <li className="rounded-full bg-go-50 px-2 py-0.5 text-go-700">{v.transferLabel}{r.referral.map((m) => v.transfer[m]).join(", ")}</li>
        )}
      </ul>
    </div>
  );
}
