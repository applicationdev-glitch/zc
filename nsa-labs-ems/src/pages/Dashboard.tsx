import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Banner, Card, PageHeader, toneFor } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { formatNumber, formatPct, formatWhen } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Failure = {
  id: string;
  number: string;
  status: string;
  priority: string;
  description: string;
  startTime: string;
  device: { id: string; nameEn: string; nameAr: string };
};
type Dash = {
  tiles: { key: string; count: number; tone: string; href: string }[];
  kpis: { ppm: number | null; cm: number | null; failure: number | null; targets: { ppm: number; cm: number; failure: number } } | null;
  costs: { underContractPct: number; bookValue: number; downtimeCost: number; currencyNote: string } | null;
  approvals: {
    retirements: { id: string; nameEn: string; nameAr: string; retirementReason: string | null }[];
    replacements: { id: string; nameEn: string; nameAr: string; replacementReason: string | null }[];
    renewals: { id: string; company: string; endDate: string }[];
  };
  failures: Failure[];
};

export function DashboardPage() {
  const { t, locale, label, can } = useSession();
  const { data, error, reload } = useLoad<Dash>("/api/dashboard");
  const [message, setMessage] = useState("");
  async function act(url: string, body: unknown) {
    try {
      await api.post(url, body);
      setMessage(t("common.saved"));
      reload();
    } catch (err) {
      setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`));
    }
  }
  if (!data) return <p className="text-sm text-slate-500">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  const approvals = [
    ...data.approvals.retirements.map((row) => ({ id: row.id, title: label(row), detail: row.retirementReason, href: `/equipment/${row.id}`, approve: () => act(`/api/devices/${row.id}/retirement/decision`, { approve: true }), reject: () => act(`/api/devices/${row.id}/retirement/decision`, { approve: false }) })),
    ...data.approvals.replacements.map((row) => ({ id: row.id, title: label(row), detail: row.replacementReason, href: `/equipment/${row.id}`, approve: () => act(`/api/devices/${row.id}/replacement/decision`, { approve: true }), reject: () => act(`/api/devices/${row.id}/replacement/decision`, { approve: false }) })),
    ...data.approvals.renewals.map((row) => ({ id: row.id, title: row.company, detail: formatWhen(row.endDate, locale, false), href: "/contracts", approve: () => act(`/api/contracts/${row.id}/approve-renewal`, {}), reject: undefined as undefined | (() => void) })),
  ];
  return (
    <div>
      <PageHeader title={t("dash.title")} subtitle={t("dash.subtitle")} />
      {message ? <div className="mb-4"><Banner tone="ok">{message}</Banner></div> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {data.tiles.map((tile) => (
          <Link key={tile.key} to={tile.href} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-3xl font-bold text-brand">{tile.count}</div>
            <div className="mt-1 text-sm font-semibold text-slate-700">{t(`dash.${tile.key}`)}</div>
          </Link>
        ))}
      </div>
      {data.kpis ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("dash.kpis")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <KpiMini label={t("kpi.ppm")} value={data.kpis.ppm} target={data.kpis.targets.ppm} higher />
            <KpiMini label={t("kpi.cm")} value={data.kpis.cm} target={data.kpis.targets.cm} higher />
            <KpiMini label={t("kpi.failure")} value={data.kpis.failure} target={data.kpis.targets.failure} higher={false} />
          </div>
          {can("kpi.view") ? <Link className="mt-3 inline-block text-sm font-semibold text-brand" to="/kpis">{t("nav.kpis")}</Link> : null}
        </Card>
      ) : null}
      {data.costs ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("dash.costs")}</h2>
          <p className="text-xs text-slate-500">{data.costs.currencyNote}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Stat label={t("dash.covered")} value={formatPct(data.costs.underContractPct)} />
            <Stat label={t("dash.book")} value={formatNumber(data.costs.bookValue, locale)} />
            <Stat label={t("dash.downtimeCost")} value={formatNumber(data.costs.downtimeCost, locale)} />
          </div>
        </Card>
      ) : null}
      {approvals.length ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("dash.approvals")}</h2>
          <div className="mt-3 space-y-3">
            {approvals.map((row) => (
              <div key={row.id + row.title} className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link to={row.href} className="font-semibold text-brand">{row.title}</Link>
                  <div className="text-sm text-slate-600">{row.detail}</div>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="min-h-11 rounded-lg bg-brand px-3 text-sm font-semibold text-white" onClick={row.approve}>{t("dash.approve")}</button>
                  {row.reject ? <button type="button" className="min-h-11 rounded-lg border px-3 text-sm font-semibold" onClick={row.reject}>{t("dash.reject")}</button> : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      <Card className="mt-4">
        <h2 className="font-bold">{t("dash.recent")}</h2>
        <div className="mt-3 space-y-2">
          {data.failures.length === 0 ? <p className="text-sm text-slate-500">{t("common.empty")}</p> : null}
          {data.failures.map((failure) => (
            <Link key={failure.id} to={`/failures/${failure.id}`} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 px-3 py-3">
              <div>
                <div className="font-semibold">{failure.number} · {label(failure.device)}</div>
                <div className="text-sm text-slate-600">{failure.description}</div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge tone={toneFor(failure.status)}>{t(`status.${failure.status}`)}</Badge>
                <span className="text-xs text-slate-500">{formatWhen(failure.startTime, locale)}</span>
              </div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

function KpiMini({ label, value, target, higher }: { label: string; value: number | null; target: number; higher: boolean }) {
  const good = value === null ? false : higher ? value >= target : value < target;
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className={good ? "text-2xl font-bold text-emerald-700" : "text-2xl font-bold text-red-700"}>{formatPct(value)}</div>
      <div className="text-sm font-semibold">{label}</div>
      <div className="text-xs text-slate-500">{target}%</div>
    </div>
  );
}
