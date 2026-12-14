import { type FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Banner, Button, Card, Field, PageHeader, controlClass } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { cairoInputValue, formatWhen, fromCairoInput } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type CheckItem = { id: string; en: string; ar: string };
type Plan = {
  id: string;
  frequency: string;
  responsible: string;
  nextDue: string;
  lastDone: string | null;
  checklistJson: string;
  device: { id: string; nameEn: string; nameAr: string; unit: { nameEn: string; nameAr: string } };
  completions?: { id: string; completedAt: string; completedByName: string; notes: string; qcGate: string }[];
};

export function PpmPage() {
  const { t, locale, label, can } = useSession();
  const { data, error, reload } = useLoad<{ plans: Plan[] }>("/api/ppm");
  const devices = useLoad<{ devices: { id: string; nameEn: string; nameAr: string }[] }>(can("ppm.complete") ? "/api/devices" : null);
  const [message, setMessage] = useState("");
  const now = Date.now();
  return (
    <div>
      <PageHeader title={t("ppm.title")} />
      {error ? <Banner tone="bad">{t(`common.error.${error}`)}</Banner> : null}
      {message ? <div className="mb-3"><Banner tone="ok">{message}</Banner></div> : null}
      <div className="space-y-3">
        {data?.plans.map((plan) => {
          const overdue = new Date(plan.nextDue).getTime() < now;
          const userMaint = plan.frequency === "DAILY" || plan.frequency === "WEEKLY";
          return (
            <Card key={plan.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-brand">{plan.device.id}</div>
                  <div className="font-bold">{label(plan.device)}</div>
                  <div className="text-sm text-slate-600">{t(`freq.${plan.frequency}`)} · {t(`responsible.${plan.responsible}`)}</div>
                </div>
                {overdue ? <Badge tone="red">{t("ppm.overdue")}</Badge> : <Badge tone="blue">{t("ppm.due")}</Badge>}
              </div>
              <div className="mt-2 text-sm">{t("ppm.last")}: {formatWhen(plan.lastDone, locale)} · {t("ppm.due")}: {formatWhen(plan.nextDue, locale)}</div>
              {userMaint && can("ppm.checklist") ? <Link className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand" to={`/ppm/${plan.id}`}>{t("ppm.checklist")}</Link> : null}
              {!userMaint && can("ppm.complete") ? (
                <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => {
                  event.preventDefault();
                  const notes = String(new FormData(event.currentTarget).get("notes") ?? "");
                  void api.post(`/api/ppm/${plan.id}/complete`, { notes, checks: {}, completedAt: new Date().toISOString() })
                    .then(() => { setMessage(t("common.saved")); reload(); })
                    .catch((err: unknown) => setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`)));
                }}>
                  <input name="notes" placeholder={t("ppm.notes")} className={controlClass} />
                  <Button type="submit">{t("ppm.complete")}</Button>
                </form>
              ) : null}
              {plan.completions?.some((row) => row.qcGate === "PENDING") && can("failure.qc") ? (
                <div className="mt-2">
                  {plan.completions.filter((row) => row.qcGate === "PENDING").map((row) => (
                    <Button key={row.id} type="button" tone="outline" onClick={() => void api.post(`/api/ppm/completions/${row.id}/approve`).then(() => reload())}>{t("fail.qcApprove")}</Button>
                  ))}
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
      {can("ppm.complete") ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("ppm.add")}</h2>
          <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = Object.fromEntries(new FormData(event.currentTarget).entries());
            void api.post("/api/ppm", { ...form, anchorDate: fromCairoInput(String(form.anchorDate)) }).then(() => reload());
          }}>
            <select name="deviceId" className={controlClass}>{devices.data?.devices.map((device) => <option key={device.id} value={device.id}>{device.id} · {label(device)}</option>)}</select>
            <select name="frequency" className={controlClass}>{["DAILY", "WEEKLY", "MONTHLY", "Q3", "Q6", "Q12"].map((item) => <option key={item} value={item}>{t(`freq.${item}`)}</option>)}</select>
            <select name="responsible" className={controlClass}><option value="IN_HOUSE">{t("responsible.IN_HOUSE")}</option><option value="AGENT">{t("responsible.AGENT")}</option></select>
            <input name="anchorDate" type="datetime-local" defaultValue={cairoInputValue()} className={controlClass} />
            <Button type="submit">{t("common.create")}</Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}

export function ChecklistPage() {
  const { id = "" } = useParams();
  const { t, locale, label } = useSession();
  const { data, error, reload } = useLoad<{ plan: Plan }>(`/api/ppm/${id}`);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState("");
  if (!data) return <p className="text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  const items = JSON.parse(data.plan.checklistJson || "[]") as CheckItem[];
  return (
    <div>
      <PageHeader title={label(data.plan.device)} subtitle={`${data.plan.device.id} · ${t(`freq.${data.plan.frequency}`)}`} />
      {message ? <div className="mb-3"><Banner tone={message === t("common.saved") ? "ok" : "bad"}>{message}</Banner></div> : null}
      <p className="mb-3 text-sm text-slate-600">{t("ppm.due")}: {formatWhen(data.plan.nextDue, locale)}</p>
      <div className="space-y-2">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-start text-base font-semibold ${checks[item.id] ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white"}`}
            onClick={() => setChecks((current) => ({ ...current, [item.id]: !current[item.id] }))}
          >
            <span className={`h-6 w-6 rounded-md border ${checks[item.id] ? "bg-emerald-600" : "bg-white"}`} />
            {locale === "ar" ? item.ar : item.en}
          </button>
        ))}
      </div>
      <form className="mt-4 space-y-3" onSubmit={(event) => {
        event.preventDefault();
        void api.post(`/api/ppm/${data.plan.id}/complete`, { checks, notes: String(new FormData(event.currentTarget).get("notes") ?? ""), completedAt: new Date().toISOString() })
          .then(() => { setMessage(t("common.saved")); reload(); })
          .catch((err: unknown) => setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`)));
      }}>
        <Field label={t("ppm.notes")}><input name="notes" className={controlClass} /></Field>
        <Button type="submit" className="w-full text-base">{t("ppm.complete")}</Button>
      </form>
    </div>
  );
}
