import { type FormEvent, useState } from "react";
import { Banner, Button, Card, PageHeader, controlClass } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { cairoInputValue, formatWhen, fromCairoInput } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Plan = {
  id: string;
  intervalMonths: number;
  nextDue: string;
  lastDone: string | null;
  certificatePath: string;
  device: { id: string; nameEn: string; nameAr: string };
  records: { id: string; performedAt: string; result: string; certificatePath: string }[];
};

export function CalibrationPage() {
  const { t, locale, label, can } = useSession();
  const { data, error, reload } = useLoad<{ plans: Plan[] }>("/api/calibration");
  const devices = useLoad<{ devices: { id: string; nameEn: string; nameAr: string }[] }>(can("calibration.edit") ? "/api/devices" : null);
  const [message, setMessage] = useState("");
  const now = Date.now();
  return (
    <div>
      <PageHeader title={t("cal.title")} />
      {error ? <Banner tone="bad">{t(`common.error.${error}`)}</Banner> : null}
      {message ? <div className="mb-3"><Banner tone="ok">{message}</Banner></div> : null}
      <div className="space-y-3">
        {data?.plans.map((plan) => {
          const overdue = new Date(plan.nextDue).getTime() < now;
          return (
            <Card key={plan.id}>
              <div className="font-bold">{plan.device.id} · {label(plan.device)}</div>
              <div className={`text-sm ${overdue ? "font-semibold text-red-700" : "text-slate-600"}`}>
                {t("ppm.last")}: {formatWhen(plan.lastDone, locale, false)} · {t("ppm.due")}: {formatWhen(plan.nextDue, locale, false)}
                {overdue ? ` · ${t("ppm.overdue")}` : ""}
              </div>
              {plan.certificatePath ? <a className="text-sm font-semibold text-brand" href={plan.certificatePath} target="_blank" rel="noreferrer">{t("cal.certificate")}</a> : null}
              {can("calibration.edit") ? (
                <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const file = (event.currentTarget.elements.namedItem("certificate") as HTMLInputElement).files?.[0];
                  const go = (certificatePath: string) => api.post(`/api/calibration/${plan.id}/record`, {
                    performedAt: fromCairoInput(String(form.get("performedAt") || cairoInputValue())),
                    result: String(form.get("result") || "PASS"),
                    notes: String(form.get("notes") || ""),
                    certificatePath,
                  }).then(() => { setMessage(t("common.saved")); reload(); }).catch((err: unknown) => setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`)));
                  if (file) void api.upload(file).then((row) => go(row.path));
                  else void go(plan.certificatePath);
                }}>
                  <input name="performedAt" type="datetime-local" defaultValue={cairoInputValue()} className={controlClass} />
                  <select name="result" className={controlClass}><option>PASS</option><option>FAIL</option></select>
                  <input name="notes" placeholder={t("ppm.notes")} className={controlClass} />
                  <input name="certificate" type="file" className="text-sm" />
                  <Button type="submit">{t("cal.record")}</Button>
                </form>
              ) : null}
            </Card>
          );
        })}
      </div>
      {can("calibration.edit") ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("cal.add")}</h2>
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = Object.fromEntries(new FormData(event.currentTarget).entries());
            void api.post("/api/calibration", { ...form, anchorDate: fromCairoInput(String(form.anchorDate)) }).then(() => reload());
          }}>
            <select name="deviceId" className={controlClass}>{devices.data?.devices.map((device) => <option key={device.id} value={device.id}>{device.id}</option>)}</select>
            <input name="intervalMonths" type="number" defaultValue={12} className={controlClass} />
            <input name="anchorDate" type="datetime-local" defaultValue={cairoInputValue()} className={controlClass} />
            <Button type="submit">{t("common.create")}</Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
