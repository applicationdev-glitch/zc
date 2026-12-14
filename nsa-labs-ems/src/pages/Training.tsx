import { type FormEvent, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Banner, Button, Card, PageHeader, controlClass } from "../components/ui";
import { api } from "../lib/api";
import { cairoInputValue, formatWhen, fromCairoInput } from "../lib/format";
import { useSession, type Person } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type RecordRow = {
  id: string;
  trainedAt: string;
  trainerName: string;
  evaluation: string;
  score: number;
  person: { id: string; nameEn: string; nameAr: string };
  device: { id: string; nameEn: string; nameAr: string };
};

export function TrainingPage() {
  const { t, locale, label, can } = useSession();
  const [params] = useSearchParams();
  const person = params.get("person") ?? "";
  const device = params.get("device") ?? "";
  const { data, reload } = useLoad<{ records: RecordRow[]; people: Person[]; devices: { id: string; nameEn: string; nameAr: string }[] }>(`/api/training?person=${person}&device=${device}`);
  const [message, setMessage] = useState("");
  const missing = Boolean(person && device && data && data.records.length === 0);
  return (
    <div>
      <PageHeader title={t("train.title")} />
      {missing ? <div className="mb-3"><Banner tone="bad">{t("train.missing")}: {person} · {device}</Banner></div> : null}
      {message ? <div className="mb-3"><Banner tone="ok">{message}</Banner></div> : null}
      <div className="space-y-2">
        {data?.records.map((row) => (
          <Card key={row.id}>
            <div className="font-bold">{label(row.person)} · {row.device.id} {label(row.device)}</div>
            <div className="text-sm text-slate-600">{formatWhen(row.trainedAt, locale, false)} · {row.trainerName} · {row.score}</div>
            <div className="text-sm">{row.evaluation}</div>
          </Card>
        ))}
      </div>
      {can("training.edit") ? (
        <Card className="mt-4">
          <h2 className="font-bold">{t("train.add")}</h2>
          <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = Object.fromEntries(new FormData(event.currentTarget).entries());
            void api.post("/api/training", { ...form, trainedAt: fromCairoInput(String(form.trainedAt)) }).then(() => { setMessage(t("common.saved")); reload(); });
          }}>
            <select name="personId" className={controlClass} defaultValue={person}>{data?.people.map((item) => <option key={item.id} value={item.id}>{label(item)}</option>)}</select>
            <select name="deviceId" className={controlClass} defaultValue={device}>{data?.devices.map((item) => <option key={item.id} value={item.id}>{item.id} · {label(item)}</option>)}</select>
            <input name="trainedAt" type="datetime-local" defaultValue={cairoInputValue()} className={controlClass} />
            <input name="trainerName" placeholder={t("train.trainer")} className={controlClass} />
            <input name="evaluation" placeholder={t("train.evaluation")} className={controlClass} defaultValue="Competent" />
            <input name="score" type="number" defaultValue={90} className={controlClass} />
            <Button type="submit">{t("common.save")}</Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
