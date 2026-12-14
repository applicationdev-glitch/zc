import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Banner, Card, PageHeader } from "../components/ui";
import { api } from "../lib/api";
import { formatPct } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Score = { unitId?: string; deviceId?: string; value: number | null; completed: number; total: number; downtimeDays?: number };
type Report = {
  period: { key: string; days: number };
  formula: "downtime_days" | "down_count";
  ppm: { target: number; overall: number | null; units: Score[]; devices: Score[] };
  cm: { target: number; overall: number | null; units: Score[]; devices: Score[] };
  failure: { target: number; overall: number | null; units: Score[]; devices: Score[] };
  devices: { id: string; nameEn: string; nameAr: string; unitId: string; unitEn: string; unitAr: string }[];
  units: { id: string; nameEn: string; nameAr: string }[];
};

const periods = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2026-Q3", "2026-Q4"];

export function KpiPage() {
  const { t, locale, label, can, refresh, me } = useSession();
  const [params, setParams] = useSearchParams();
  const period = params.get("period") || "2026-12";
  const { data, error, reload } = useLoad<Report>(`/api/kpis?period=${period}`);
  const [message, setMessage] = useState("");
  return (
    <div>
      <PageHeader
        title={t("kpi.title")}
        subtitle={t("kpi.subtitle")}
        actions={<Link className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-semibold" to={`/print/kpis?period=${period}`}>{t("kpi.print")}</Link>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {periods.map((item) => (
          <button key={item} type="button" className={`min-h-11 rounded-full px-3 text-sm font-semibold ${item === period ? "bg-brand text-white" : "bg-white"}`} onClick={() => setParams({ period: item })}>{item}</button>
        ))}
      </div>
      {error ? <Banner tone="bad">{t(`common.error.${error}`)}</Banner> : null}
      {message ? <div className="mb-3"><Banner tone="ok">{message}</Banner></div> : null}
      {can("settings.manage") && data ? (
        <Card className="mb-4">
          <div className="text-sm font-semibold">{t("kpi.switch")}</div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            {(["downtime_days", "down_count"] as const).map((formula) => (
              <button
                key={formula}
                type="button"
                className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${data.formula === formula ? "bg-brand text-white" : "bg-slate-100"}`}
                onClick={() => {
                  void api.patch("/api/settings", {
                    failureFormula: formula,
                    qcMode: me?.settings.qcMode ?? "review_only",
                    partsEnabled: me?.settings.partsEnabled ?? true,
                    reminderDays: me?.settings.reminderDays ?? 7,
                  }).then(() => { setMessage(t("common.saved")); void refresh(); reload(); });
                }}
              >
                {formula === "downtime_days" ? t("set.formulaDays") : t("set.formulaCount")}
              </button>
            ))}
          </div>
        </Card>
      ) : null}
      {data ? (
        <div className="space-y-4">
          <KpiBlock title={t("kpi.ppm")} formula={t("kpi.ppmFormula")} block={data.ppm} higher report={data} locale={locale} label={label} unitLabel={t("kpi.unit")} deviceLabel={t("kpi.device")} targetLabel={t("kpi.target")} overallLabel={t("kpi.overall")} />
          <KpiBlock title={t("kpi.cm")} formula={t("kpi.cmFormula")} block={data.cm} higher report={data} locale={locale} label={label} unitLabel={t("kpi.unit")} deviceLabel={t("kpi.device")} targetLabel={t("kpi.target")} overallLabel={t("kpi.overall")} />
          <KpiBlock title={t("kpi.failure")} formula={data.formula === "down_count" ? t("kpi.failCount") : t("kpi.failDays")} block={data.failure} higher={false} report={data} locale={locale} label={label} unitLabel={t("kpi.unit")} deviceLabel={t("kpi.device")} targetLabel={t("kpi.target")} overallLabel={t("kpi.overall")} />
        </div>
      ) : null}
    </div>
  );
}

function KpiBlock({
  title, formula, block, higher, report, locale, label, unitLabel, deviceLabel, targetLabel, overallLabel,
}: {
  title: string;
  formula: string;
  block: Report["ppm"];
  higher: boolean;
  report: Report;
  locale: string;
  label: (row: { nameEn: string; nameAr: string }) => string;
  unitLabel: string;
  deviceLabel: string;
  targetLabel: string;
  overallLabel: string;
}) {
  const chart = report.units.map((unit) => {
    const score = block.units.find((row) => row.unitId === unit.id);
    return { name: locale === "ar" ? unit.nameAr : unit.nameEn, value: score?.value ?? 0, empty: score?.value == null };
  });
  return (
    <Card>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{formula}</p>
      <p className="mt-1 text-sm font-semibold">{overallLabel}: {formatPct(block.overall)} · {targetLabel} {higher ? "≥" : "<"} {block.target}%</p>
      <div className="mt-3 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chart}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <ReferenceLine y={block.target} stroke="#1B75BC" />
            <Bar dataKey="value" radius={6}>
              {chart.map((row) => {
                const good = higher ? row.value >= block.target : row.value < block.target;
                return <Cell key={row.name} fill={row.empty ? "#cbd5e1" : good ? "#059669" : "#dc2626"} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th className="py-1 text-start">{unitLabel}</th><th className="text-start">{deviceLabel}</th><th className="text-start">%</th></tr></thead>
          <tbody>
            {block.devices.filter((row) => row.total > 0 || row.value !== null).map((row) => {
              const device = report.devices.find((item) => item.id === row.deviceId);
              if (!device) return null;
              return (
                <tr key={row.deviceId} className="border-t">
                  <td className="py-1">{locale === "ar" ? device.unitAr : device.unitEn}</td>
                  <td>{device.id} · {label(device)}</td>
                  <td>{formatPct(row.value)}{row.downtimeDays ? ` · ${row.downtimeDays.toFixed(1)}` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
