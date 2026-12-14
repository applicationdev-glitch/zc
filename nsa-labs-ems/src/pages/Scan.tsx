import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Banner, ButtonLink, Footer, Logo, toneFor } from "../components/ui";
import { api } from "../lib/api";
import { formatWhen } from "../lib/format";
import { useSession, type Person } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type PublicDevice = {
  device: {
    id: string;
    nameEn: string;
    nameAr: string;
    model: string;
    serialNumber: string;
    manufacturer: string;
    status: string;
    criticality: string;
    functionality: string;
    location: string;
    unitId: string;
    unit: { nameEn: string; nameAr: string };
    agent: string;
    agentPhone: string;
    manuals: { id: string; titleEn: string; titleAr: string; kind: string }[];
    ppmPlans: { id: string; frequency: string; nextDue: string; lastDone: string | null }[];
    calibrations: { nextDue: string; lastDone: string | null }[];
    openFailures: { id: string; number: string; priority: string; status: string; description: string }[];
  };
};

export function ScanPage() {
  const { id = "" } = useParams();
  const { t, locale, label, me, can, refresh, setLocale } = useSession();
  const { data, error } = useLoad<PublicDevice>(`/api/public/devices/${id}`);
  const directory = useLoad<{ people: Person[] }>(me ? null : "/api/directory");
  const [busy, setBusy] = useState("");
  if (!data) return <p className="p-6 text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  const device = data.device;
  const outside = Boolean(me?.person.unitId && ["CHEMIST", "DOCTOR", "UNIT_MANAGER"].includes(me.person.role) && me.person.unitId !== device.unitId);
  const canReport = can("failure.report") && !outside;
  const ppm = [...device.ppmPlans].sort((a, b) => a.nextDue.localeCompare(b.nextDue))[0];
  const cal = [...device.calibrations].sort((a, b) => a.nextDue.localeCompare(b.nextDue))[0];
  const chemists = (directory.data?.people ?? []).filter((person) => person.role === "CHEMIST" && person.unitId === device.unitId);
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white px-4 py-4">
        <div className="flex items-center justify-between">
          <Logo compact />
          <button type="button" className="min-h-11 px-2 text-sm font-semibold text-brand" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}>{locale === "ar" ? "EN" : "ع"}</button>
        </div>
      </div>
      <div className="mx-auto max-w-lg space-y-4 px-4 py-4">
        <div>
          <div className="text-sm font-semibold text-brand">{device.id}</div>
          <h1 className="text-2xl font-bold">{label(device)}</h1>
          <p className="text-sm text-slate-600">{label(device.unit)} · {device.model} · {device.serialNumber}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={toneFor(device.status)}>{t(`status.${device.status}`)}</Badge>
            <Badge tone={toneFor(device.functionality)}>{t(`functionality.${device.functionality}`)}</Badge>
            <Badge tone={toneFor(device.criticality)}>{t(`criticality.${device.criticality}`)}</Badge>
          </div>
        </div>
        {outside ? <Banner tone="bad">{t("eq.outside")}</Banner> : null}
        <div className="grid grid-cols-2 gap-3">
          <Info label={t("scan.lastPpm")} value={formatWhen(ppm?.lastDone, locale, false)} />
          <Info label={t("scan.nextPpm")} value={formatWhen(ppm?.nextDue, locale, false)} />
          <Info label={t("scan.lastCal")} value={formatWhen(cal?.lastDone, locale, false)} />
          <Info label={t("scan.nextCal")} value={formatWhen(cal?.nextDue, locale, false)} />
        </div>
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">{t("scan.failures")}</h2>
          {device.openFailures.length === 0 ? <p className="mt-2 text-sm text-slate-500">{t("common.empty")}</p> : null}
          {device.openFailures.map((failure) => (
            <Link key={failure.id} to={`/failures/${failure.id}`} className="mt-2 block rounded-xl bg-slate-50 p-3">
              <div className="font-semibold">{failure.number}</div>
              <div className="text-sm">{failure.description}</div>
            </Link>
          ))}
        </section>
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">{t("scan.manuals")}</h2>
          {device.manuals.map((manual) => (
            <Link key={manual.id} to={`/manuals/${manual.id}`} className="mt-2 block min-h-11 rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold">
              {label(manual)}
            </Link>
          ))}
        </section>
        {canReport ? <ButtonLink to={`/failures/new?device=${device.id}`} tone="danger" className="w-full text-base">{t("scan.report")}</ButtonLink> : null}
        {!me ? (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="font-bold">{t("scan.signin")}</h2>
            <div className="mt-3 space-y-2">
              {chemists.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  disabled={busy === person.id}
                  className="min-h-14 w-full rounded-xl bg-brand px-3 text-start font-semibold text-white"
                  onClick={() => {
                    setBusy(person.id);
                    void api.post("/api/session", { personId: person.id }).then(() => refresh()).finally(() => setBusy(""));
                  }}
                >
                  {label(person)} · {t("role.CHEMIST")}
                </button>
              ))}
            </div>
          </section>
        ) : null}
        {me && can("equipment.view") && !outside ? <Link className="block text-center text-sm font-semibold text-brand" to={`/equipment/${device.id}`}>{t("eq.identity")}</Link> : null}
        <Footer />
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}
