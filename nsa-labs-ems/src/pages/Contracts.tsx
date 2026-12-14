import { type FormEvent, useState } from "react";
import { Banner, Button, Card, PageHeader, controlClass } from "../components/ui";
import { api } from "../lib/api";
import { formatNumber, formatWhen } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Contract = {
  id: string;
  company: string;
  startDate: string;
  endDate: string;
  coverage: string;
  calibrationIncluded: boolean;
  value: number;
  status: string;
  renewalRequested: boolean;
  devices: { device: { id: string; nameEn: string; nameAr: string } }[];
};

export function ContractsPage() {
  const { t, locale, label, can } = useSession();
  const { data, reload } = useLoad<{ contracts: Contract[]; devices: { id: string; nameEn: string; nameAr: string }[] }>("/api/contracts");
  const [message, setMessage] = useState("");
  return (
    <div>
      <PageHeader title={t("con.title")} subtitle={t("app.sample")} />
      {message ? <div className="mb-3"><Banner tone="ok">{message}</Banner></div> : null}
      <div className="space-y-3">
        {data?.contracts.map((contract) => (
          <Card key={contract.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-bold">{contract.company}</div>
                <div className="text-sm text-slate-600">{formatWhen(contract.startDate, locale, false)} → {formatWhen(contract.endDate, locale, false)}</div>
                <div className="text-sm">{contract.coverage}</div>
                <div className="text-sm">{t("con.cal")}: {contract.calibrationIncluded ? t("common.yes") : t("common.no")} · {formatNumber(contract.value, locale)}</div>
                <div className="text-sm">{contract.devices.map((link) => link.device.id).join(", ")}</div>
              </div>
              <div className="text-sm font-semibold">{t(`status.${contract.status}`)}</div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {can("contracts.edit") && !contract.renewalRequested ? <Button type="button" tone="outline" onClick={() => void api.post(`/api/contracts/${contract.id}/request-renewal`).then(() => { setMessage(t("common.saved")); reload(); })}>{t("con.renew")}</Button> : null}
              {can("contracts.approve") ? <Button type="button" onClick={() => void api.post(`/api/contracts/${contract.id}/approve-renewal`).then(() => { setMessage(t("common.saved")); reload(); })}>{t("con.approve")}</Button> : null}
            </div>
          </Card>
        ))}
      </div>
      {can("contracts.edit") ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("con.add")}</h2>
          <form className="mt-3 grid gap-2" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const deviceIds = form.getAll("deviceIds").map(String);
            void api.post("/api/contracts", {
              company: form.get("company"),
              startDate: form.get("startDate"),
              endDate: form.get("endDate"),
              coverage: form.get("coverage"),
              calibrationIncluded: form.get("calibrationIncluded") === "on",
              value: Number(form.get("value") || 0),
              deviceIds,
            }).then(() => { setMessage(t("common.saved")); reload(); });
          }}>
            <input name="company" required placeholder={t("con.company")} className={controlClass} />
            <input name="coverage" placeholder={t("con.coverage")} className={controlClass} />
            <input name="startDate" type="date" required className={controlClass} />
            <input name="endDate" type="date" required className={controlClass} />
            <input name="value" type="number" placeholder={t("con.value")} className={controlClass} />
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" name="calibrationIncluded" /> {t("con.cal")}</label>
            <select name="deviceIds" multiple className={controlClass + " h-32"}>{data?.devices.map((device) => <option key={device.id} value={device.id}>{device.id} · {label(device)}</option>)}</select>
            <Button type="submit">{t("common.create")}</Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
