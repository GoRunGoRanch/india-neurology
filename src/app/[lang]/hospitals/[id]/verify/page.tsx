import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HospitalVerifyForm } from "@/components/HospitalVerifyForm";
import { repository } from "@/lib/data/repository";
import { getDictionary, type Locale } from "@/lib/i18n";
import { findWorldHospital } from "@/lib/world";

/** A real directory hospital (never demo data), or a World Stroke Map hospital such as a VA medical centre. */
async function hospital(id: string, lang: Locale) {
  const f = await repository.facility(id);
  if (f && !f.isDemo) return { id: f.id, name: f.name, address: f.address, back: `/${lang}/hospitals/${f.id}` };
  const w = findWorldHospital(id);
  return w ? { ...w, back: `/${lang}/stroke-centres?country=us` } : null;
}

export async function generateMetadata({ params }: { params: { lang: Locale; id: string } }): Promise<Metadata> {
  const f = await hospital(params.id, params.lang);
  return f ? { title: `${getDictionary(params.lang).verify.title} · ${f.name}`, robots: { index: false } } : {};
}

export default async function VerifyHospitalPage({ params }: { params: { lang: Locale; id: string } }) {
  const lang = params.lang;
  const t = getDictionary(lang);
  const f = await hospital(params.id, lang);
  if (!f) notFound();

  return (
    <div className="container-page section max-w-3xl space-y-6">
      <header className="space-y-2">
        <Link href={f.back} className="text-sm font-semibold text-go-700 hover:underline">← {f.name}</Link>
        <h1 className="text-3xl sm:text-4xl">{t.verify.title}</h1>
        <p className="text-lg font-semibold text-ink">{f.name}</p>
        {f.address && <p className="text-sm text-ink-soft">{f.address}</p>}
        <p className="text-ink-soft">{t.verify.intro}</p>
        <p className="rounded-2xl bg-go-50 p-4 text-sm text-go-700">{t.verify.howReviewed}</p>
      </header>
      <HospitalVerifyForm hospitalId={f.id} t={t} />
    </div>
  );
}
