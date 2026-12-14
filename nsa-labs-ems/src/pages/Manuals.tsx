import { type FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Banner, Button, Card, PageHeader, controlClass } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Manual = {
  id: string;
  titleEn: string;
  titleAr: string;
  kind: string;
  summaryEn: string;
  summaryAr: string;
  bodyEn: string;
  bodyAr: string;
  device: { id: string; nameEn: string; nameAr: string };
};

export function ManualList() {
  const { t, label, can } = useSession();
  const { data, reload } = useLoad<{ manuals: Manual[] }>("/api/manuals");
  const devices = useLoad<{ devices: { id: string; nameEn: string; nameAr: string }[] }>(can("manuals.edit") ? "/api/devices" : null);
  const [message, setMessage] = useState("");
  return (
    <div>
      <PageHeader title={t("man.title")} />
      {message ? <div className="mb-3"><Banner tone="ok">{message}</Banner></div> : null}
      <div className="space-y-2">
        {data?.manuals.map((manual) => (
          <Link key={manual.id} to={`/manuals/${manual.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div>
              <div className="font-bold">{label(manual)}</div>
              <div className="text-sm text-slate-600">{manual.device.id} · {label(manual.device)}</div>
            </div>
            <Badge tone="blue">{t(`manual.${manual.kind}`)}</Badge>
          </Link>
        ))}
      </div>
      {can("manuals.edit") ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("man.add")}</h2>
          <form className="mt-3 grid gap-2" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void api.post("/api/manuals", Object.fromEntries(new FormData(event.currentTarget).entries())).then(() => { setMessage(t("common.saved")); reload(); });
          }}>
            <select name="deviceId" className={controlClass}>{devices.data?.devices.map((device) => <option key={device.id} value={device.id}>{device.id} · {label(device)}</option>)}</select>
            <select name="kind" className={controlClass}>{["MANUAL", "WORK_INSTRUCTION", "VIDEO"].map((kind) => <option key={kind} value={kind}>{t(`manual.${kind}`)}</option>)}</select>
            <input name="titleEn" placeholder={t("eq.name")} required className={controlClass} />
            <input name="titleAr" placeholder="الاسم" className={controlClass} />
            <textarea name="bodyEn" placeholder={t("man.body")} className={controlClass} rows={3} />
            <textarea name="bodyAr" placeholder={t("man.body")} className={controlClass} rows={3} />
            <Button type="submit">{t("common.create")}</Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}

export function ManualDetail() {
  const { id = "" } = useParams();
  const { t, locale, label } = useSession();
  const { data, error } = useLoad<{ manual: Manual }>(`/api/manuals/${id}`);
  if (!data) return <p className="text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  const manual = data.manual;
  const body = locale === "ar" ? manual.bodyAr || manual.bodyEn : manual.bodyEn;
  return (
    <div>
      <PageHeader title={label(manual)} subtitle={`${manual.device.id} · ${label(manual.device)}`} />
      <Badge tone="blue">{t(`manual.${manual.kind}`)}</Badge>
      {manual.kind === "VIDEO" ? (
        <div className="mt-4 overflow-hidden rounded-2xl bg-slate-900 text-white">
          <div className="flex aspect-video items-center justify-center text-sm">{t("manual.VIDEO")}</div>
        </div>
      ) : null}
      <Card className="mt-4 whitespace-pre-wrap text-sm leading-7">{body}</Card>
    </div>
  );
}
