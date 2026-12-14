import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Footer, Logo, PrintButton } from "../components/ui";
import { formatPct, formatWhen } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

function useAutoprint() {
  const [params] = useSearchParams();
  useEffect(() => {
    if (params.get("autoprint") !== "1") return;
    const timer = window.setTimeout(() => window.print(), 500);
    return () => window.clearTimeout(timer);
  }, [params]);
}

export function FailurePrint() {
  const { id = "" } = useParams();
  const { t, locale } = useSession();
  const { data } = useLoad<{ failure: Record<string, unknown> }>(`/api/failures/${id}`);
  useAutoprint();
  if (!data) return <p className="p-6">{t("common.loading")}</p>;
  const failure = data.failure as {
    number: string;
    description: string;
    startTime: string;
    operatorName: string;
    priority: string;
    immediateAction: string;
    backupAvailable: boolean;
    photoPath: string;
    reportedToManufacturer: boolean;
    reportedToManufacturerAt: string | null;
    effectOnPatientResults: string;
    patientResultsAction: string;
    operatorsTrained: boolean | null;
    ncrNeeded: boolean | null;
    staffInjured: boolean | null;
    correctiveAction: string;
    outOfServiceLabel: boolean;
    serviceReportPath: string;
    delayedResultsReport: string;
    confirmedWorkingAt: string | null;
    downtimeDays: number | null;
    chemistSignName: string | null;
    chemistSignAt: string | null;
    biomedSignName: string | null;
    biomedSignAt: string | null;
    doctorSignName: string | null;
    doctorSignAt: string | null;
    device: { id: string; nameEn: string; nameAr: string; serialNumber?: string; model?: string; unit?: { nameEn: string; nameAr: string } };
  };
  const yesNo = (value: boolean | null) => (value ? "Yes / نعم" : "No / لا");
  return (
    <article className="print-sheet mx-auto max-w-3xl bg-white p-6">
      <div className="no-print mb-4"><PrintButton label={t("common.print")} /></div>
      <header className="flex items-start justify-between gap-4 border-b-2 border-[#1B75BC] pb-3">
        <Logo />
        <div className="text-end text-xs">
          <div className="text-lg font-bold text-[#1B75BC]">EMS.06.PP.01.F01</div>
          <div>NSA Diagnostic Laboratories</div>
          <div>Dokki – Mosadak</div>
        </div>
      </header>
      <h1 className="mt-4 text-center text-lg font-bold">{t("print.failureTitle")}</h1>
      <p className="text-center text-sm">{failure.number}</p>
      <table className="paper-table mt-4">
        <tbody>
          <tr><th>Device / الجهاز</th><td>{failure.device.id} · {failure.device.nameEn} / {failure.device.nameAr}</td></tr>
          <tr><th>Unit / الوحدة</th><td>{failure.device.unit?.nameEn} / {failure.device.unit?.nameAr}</td></tr>
          <tr><th>Model / serial</th><td>{failure.device.model} · {failure.device.serialNumber}</td></tr>
          <tr><th>Description / الوصف</th><td>{failure.description}</td></tr>
          <tr><th>Start / البدء</th><td>{formatWhen(failure.startTime, locale)}</td></tr>
          <tr><th>Operator / المشغّل</th><td>{failure.operatorName}</td></tr>
          <tr><th>Priority / الأولوية</th><td>{failure.priority}</td></tr>
          <tr><th>Immediate action / الإجراء الفوري</th><td>{failure.immediateAction}</td></tr>
          <tr><th>Backup / بديل</th><td>{yesNo(failure.backupAvailable)}</td></tr>
          <tr><th>Reported to manufacturer</th><td>{yesNo(failure.reportedToManufacturer)} · {formatWhen(failure.reportedToManufacturerAt, locale)}</td></tr>
          <tr><th>Effect on patient results</th><td>{failure.effectOnPatientResults}</td></tr>
          <tr><th>Action</th><td>{failure.patientResultsAction}</td></tr>
          <tr><th>Operators trained</th><td>{yesNo(failure.operatorsTrained)}</td></tr>
          <tr><th>NCR</th><td>{yesNo(failure.ncrNeeded)}</td></tr>
          <tr><th>Staff injured</th><td>{yesNo(failure.staffInjured)}</td></tr>
          <tr><th>Corrective action</th><td>{failure.correctiveAction}</td></tr>
          <tr><th>Out-of-service label</th><td>{yesNo(failure.outOfServiceLabel)}</td></tr>
          <tr><th>Service report</th><td>{failure.serviceReportPath || "—"}</td></tr>
          <tr><th>Delayed results</th><td>{failure.delayedResultsReport || "—"}</td></tr>
          <tr><th>Confirmed working</th><td>{formatWhen(failure.confirmedWorkingAt, locale)}</td></tr>
          <tr><th>Downtime</th><td>{failure.downtimeDays === null ? "—" : `${failure.downtimeDays.toFixed(2)} days`}</td></tr>
          <tr><th>Chemist sign</th><td>{failure.chemistSignName || "—"} · {formatWhen(failure.chemistSignAt, locale)}</td></tr>
          <tr><th>Biomedical sign</th><td>{failure.biomedSignName || "—"} · {formatWhen(failure.biomedSignAt, locale)}</td></tr>
          <tr><th>Doctor sign</th><td>{failure.doctorSignName || "—"} · {formatWhen(failure.doctorSignAt, locale)}</td></tr>
        </tbody>
      </table>
      {failure.photoPath ? <img src={failure.photoPath} alt="" className="mt-4 max-h-48" /> : null}
      <Footer />
    </article>
  );
}

type Report = {
  period: { key: string; days: number };
  formula: string;
  ppm: { target: number; overall: number | null; units: { unitId: string; value: number | null; completed: number; total: number }[] };
  cm: { target: number; overall: number | null; units: { unitId: string; value: number | null; completed: number; total: number }[] };
  failure: { target: number; overall: number | null; units: { unitId: string; value: number | null; completed: number; total: number }[]; devices: { deviceId: string; value: number | null; downtimeDays: number }[] };
  units: { id: string; nameEn: string; nameAr: string }[];
  devices: { id: string; nameEn: string; nameAr: string; unitEn: string }[];
};

export function KpiPrint() {
  const { t, locale } = useSession();
  const [params] = useSearchParams();
  const period = params.get("period") || "2026-12";
  const { data } = useLoad<Report>(`/api/kpis?period=${period}`);
  useAutoprint();
  if (!data) return <p className="p-6">{t("common.loading")}</p>;
  return (
    <article className="print-sheet mx-auto max-w-3xl bg-white p-6">
      <div className="no-print mb-4"><PrintButton label={t("common.print")} /></div>
      <Logo />
      <h1 className="mt-3 text-xl font-bold">{t("print.kpiTitle")}</h1>
      <p className="text-sm">{data.period.key} · {data.period.days} days · {data.formula}</p>
      <section className="mt-4">
        <h2 className="font-bold">{t("kpi.ppm")}</h2>
        <p className="text-sm">{t("kpi.ppmFormula")}</p>
        <p>{t("kpi.overall")}: {formatPct(data.ppm.overall)} · {t("kpi.target")} ≥ {data.ppm.target}%</p>
        <UnitTable units={data.units} rows={data.ppm.units} locale={locale} />
      </section>
      <section className="mt-4">
        <h2 className="font-bold">{t("kpi.cm")}</h2>
        <p className="text-sm">{t("kpi.cmFormula")}</p>
        <p>{t("kpi.overall")}: {formatPct(data.cm.overall)} · {t("kpi.target")} ≥ {data.cm.target}%</p>
        <UnitTable units={data.units} rows={data.cm.units} locale={locale} />
      </section>
      <section className="mt-4">
        <h2 className="font-bold">{t("kpi.failure")}</h2>
        <p className="text-sm">{data.formula === "down_count" ? t("kpi.failCount") : t("kpi.failDays")}</p>
        <p>{t("kpi.overall")}: {formatPct(data.failure.overall)} · {t("kpi.target")} &lt; {data.failure.target}%</p>
        <table className="paper-table mt-2">
          <tbody>
            {data.failure.devices.map((row) => {
              const device = data.devices.find((item) => item.id === row.deviceId);
              return <tr key={row.deviceId}><td>{device?.unitEn}</td><td>{row.deviceId} {device?.nameEn}</td><td>{formatPct(row.value)}</td><td>{row.downtimeDays.toFixed(1)}</td></tr>;
            })}
          </tbody>
        </table>
      </section>
      <Footer />
    </article>
  );
}

function UnitTable({ units, rows, locale }: { units: { id: string; nameEn: string; nameAr: string }[]; rows: { unitId: string; value: number | null }[]; locale: string }) {
  return (
    <table className="paper-table mt-2">
      <tbody>
        {units.map((unit) => {
          const row = rows.find((item) => item.unitId === unit.id);
          return <tr key={unit.id}><td>{locale === "ar" ? unit.nameAr : unit.nameEn}</td><td>{formatPct(row?.value ?? null)}</td></tr>;
        })}
      </tbody>
    </table>
  );
}

type FullDevice = {
  device: {
    id: string;
    nameEn: string;
    nameAr: string;
    model: string;
    serialNumber: string;
    manufacturer: string;
    agent: string;
    status: string;
    criticality: string;
    functionality: string;
    location: string;
    receivingDate: string;
    inServiceDate: string;
    conditionOnReceipt: string;
    notes: string;
    warrantyEnd: string | null;
    retirementReason: string | null;
    retirementApprovedBy: string | null;
    replacementReason: string | null;
    replacedByDeviceId: string | null;
    unit: { nameEn: string; nameAr: string; code: string };
    branch: { nameEn: string };
    category: { nameEn: string; fields: { id: string; labelEn: string }[] };
    customValues: { fieldId: string; value: string }[];
    lifecycle: { kind: string; date: string; notes: string; recordedBy: string }[];
    calibrations: { lastDone: string | null; nextDue: string; certificatePath: string }[];
    ppmPlans: { frequency: string; responsible: string; lastDone: string | null; nextDue: string }[];
    failures: { number: string; status: string; priority: string; description: string; startTime: string; correctiveAction: string }[];
    trainings: { trainedAt: string; trainerName: string; evaluation: string; score: number; person: { nameEn: string } }[];
    manuals: { titleEn: string; kind: string }[];
  };
};

export function GaharPrint() {
  const { id = "" } = useParams();
  const { t, locale } = useSession();
  const { data, error } = useLoad<FullDevice>(`/api/devices/${id}`);
  useAutoprint();
  if (!data) return <p className="p-6">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  const device = data.device;
  return (
    <article className="print-sheet mx-auto max-w-3xl bg-white p-6 text-sm">
      <div className="no-print mb-4"><PrintButton label={t("common.print")} /></div>
      <header className="flex items-start justify-between border-b-2 border-[#1B75BC] pb-3">
        <Logo />
        <div className="text-end">
          <div className="font-bold text-[#1B75BC]">GAHAR EMS.01–EMS.06</div>
          <div>NSA Labs · Dokki – Mosadak</div>
        </div>
      </header>
      <h1 className="mt-4 text-xl font-bold">{t("gahar.title")}</h1>
      <p>{t("gahar.note")}</p>
      <h2 className="mt-4 font-bold">1. Identity · EMS.01</h2>
      <p>{device.id} · {device.nameEn} / {device.nameAr}</p>
      <p>{device.unit.code} {device.unit.nameEn} · {device.branch.nameEn}</p>
      <p>{device.manufacturer} {device.model} · {device.serialNumber}</p>
      <p>{device.status} · {device.criticality} · {device.functionality} · {device.location}</p>
      <p>{t("eq.condition")}: {device.conditionOnReceipt}</p>
      <p>{t("eq.received")}: {formatWhen(device.receivingDate, locale, false)} · {t("eq.inservice")}: {formatWhen(device.inServiceDate, locale, false)}</p>
      <p>{device.category.fields.map((field) => `${field.labelEn}: ${device.customValues.find((value) => value.fieldId === field.id)?.value ?? "—"}`).join(" · ")}</p>
      <h2 className="mt-4 font-bold">2. Reception, installation, acceptance · EMS.02</h2>
      {device.lifecycle.map((row) => <p key={row.kind + row.date}>{row.kind} · {formatWhen(row.date, locale, false)} · {row.notes} · {row.recordedBy}</p>)}
      <h2 className="mt-4 font-bold">3. Calibration · EMS.03</h2>
      {device.calibrations.map((row) => <p key={row.nextDue}>{t("ppm.last")} {formatWhen(row.lastDone, locale, false)} · {t("ppm.due")} {formatWhen(row.nextDue, locale, false)} · {row.certificatePath}</p>)}
      <h2 className="mt-4 font-bold">4. Preventive maintenance</h2>
      {device.ppmPlans.map((row) => <p key={row.frequency}>{row.frequency} · {row.responsible} · {formatWhen(row.lastDone, locale, false)} → {formatWhen(row.nextDue, locale, false)}</p>)}
      <h2 className="mt-4 font-bold">5. Failures and corrective maintenance · EMS.04</h2>
      {device.failures.map((row) => <p key={row.number}>{row.number} · {row.priority} · {row.status} · {formatWhen(row.startTime, locale)} · {row.description} · {row.correctiveAction}</p>)}
      <h2 className="mt-4 font-bold">6. Training and manuals</h2>
      {device.trainings.map((row) => <p key={row.trainedAt + row.person.nameEn}>{row.person.nameEn} · {formatWhen(row.trainedAt, locale, false)} · {row.trainerName} · {row.score} · {row.evaluation}</p>)}
      {device.manuals.map((row) => <p key={row.titleEn}>{row.kind}: {row.titleEn}</p>)}
      <h2 className="mt-4 font-bold">7. Retirement and replacement · EMS.06</h2>
      <p>{device.retirementReason || "—"} {device.retirementApprovedBy ? `· ${device.retirementApprovedBy}` : ""}</p>
      <p>{device.replacementReason || ""} {device.replacedByDeviceId || ""}</p>
      <p className="mt-2">{device.notes}</p>
      <Footer />
    </article>
  );
}

export function LabelPrint() {
  const { t } = useSession();
  const { data } = useLoad<{ labels: { id: string; nameEn: string; nameAr: string; dataUrl: string }[] }>("/api/labels");
  useAutoprint();
  return (
    <article className="bg-white p-4">
      <div className="no-print mb-4"><PrintButton label={t("common.print")} /></div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {data?.labels.map((label) => (
          <div key={label.id} className="break-inside-avoid rounded-xl border border-slate-300 p-3 text-center">
            <img src="/logo.svg" alt="" className="mx-auto h-8" />
            <img src={label.dataUrl} alt="" className="mx-auto h-32 w-32" />
            <div className="text-sm font-bold">{label.id}</div>
            <div className="text-xs">{label.nameEn}</div>
            <div className="text-xs">{label.nameAr}</div>
          </div>
        ))}
      </div>
    </article>
  );
}
