import { type FormEvent, useState } from "react";
import { Banner, Button, Card, PageHeader, controlClass } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { formatNumber, formatWhen } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Item = {
  id: string;
  sku: string;
  nameEn: string;
  nameAr: string;
  kind: string;
  lot: string;
  expiry: string | null;
  quantity: number;
  location: string;
  unitCost?: number;
  status: string;
};
type Stored = { id: string; nameEn: string; nameAr: string; location: string; status: string };

export function InventoryPage() {
  const { t, locale, label, can } = useSession();
  const { data, error, reload } = useLoad<{ partsEnabled: boolean; showCost: boolean; items: Item[]; stored: Stored[]; devices: { id: string; nameEn: string; nameAr: string }[] }>("/api/inventory");
  const [message, setMessage] = useState("");
  if (!data) return <p className="text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  return (
    <div className="space-y-4">
      <PageHeader title={t("inv.title")} />
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {!data.partsEnabled ? <Banner>{t("inv.partsOff")}</Banner> : null}
      <Card>
        <h2 className="font-bold">{t("inv.stored")}</h2>
        {data.stored.map((device) => (
          <div key={device.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
            <div><div className="font-semibold">{device.id} · {label(device)}</div><div className="text-sm text-slate-600">{device.location}</div></div>
            {can("inventory.edit") ? <Button type="button" onClick={() => void api.post(`/api/devices/${device.id}/deploy`, { location: "Bench" }).then(() => reload())}>{t("eq.deploy")}</Button> : null}
          </div>
        ))}
      </Card>
      <Card>
        <h2 className="font-bold">{t("inv.parts")}</h2>
        <div className="mt-3 space-y-3">
          {data.items.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-100 p-3">
              <div className="font-semibold">{item.sku} · {label(item)}</div>
              <div className="text-sm text-slate-600">{t(`kind.${item.kind}`)} · {t("inv.lot")} {item.lot} · {t("inv.qty")} {item.quantity} · {formatWhen(item.expiry, locale, false)}</div>
              {data.showCost ? <div className="text-sm">{t("app.sample")}: {formatNumber(item.unitCost, locale)}</div> : null}
              {can("inventory.edit") && item.quantity > 0 ? (
                <form className="mt-2 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void api.post(`/api/inventory/${item.id}/issue`, { deviceId: form.get("deviceId"), quantity: Number(form.get("quantity") || 1), note: form.get("note") })
                    .then(() => { setMessage(t("inv.issued")); reload(); })
                    .catch((err: unknown) => setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`)));
                }}>
                  <select name="deviceId" className={controlClass}>{data.devices.map((device) => <option key={device.id} value={device.id}>{device.id}</option>)}</select>
                  <input name="quantity" type="number" min={1} defaultValue={1} className={controlClass} />
                  <Button type="submit">{t("inv.issue")}</Button>
                </form>
              ) : null}
            </div>
          ))}
        </div>
      </Card>
      {can("inventory.edit") ? (
        <Card>
          <h2 className="font-bold">{t("inv.receive")}</h2>
          <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = event.currentTarget;
            void api.post("/api/inventory", Object.fromEntries(new FormData(form).entries()))
              .then(() => { setMessage(t("common.saved")); reload(); form.reset(); })
              .catch((err: unknown) => setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`)));
          }}>
            <input name="nameEn" required placeholder={t("eq.name")} className={controlClass} />
            <input name="nameAr" placeholder="الاسم" className={controlClass} />
            <select name="kind" className={controlClass}><option value="SPARE">{t("kind.SPARE")}</option><option value="CONSUMABLE">{t("kind.CONSUMABLE")}</option></select>
            <input name="lot" placeholder={t("inv.lot")} className={controlClass} />
            <input name="expiry" type="date" className={controlClass} />
            <input name="quantity" type="number" defaultValue={1} className={controlClass} />
            <input name="unitCost" type="number" placeholder={t("inv.cost")} className={controlClass} />
            <input name="location" defaultValue="Main store" className={controlClass} />
            <Button type="submit">{t("common.save")}</Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
