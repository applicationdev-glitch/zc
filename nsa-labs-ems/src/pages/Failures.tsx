import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Badge, Banner, Button, ButtonLink, Card, Field, PageHeader, controlClass, toneFor } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { cairoInputValue, formatWhen, fromCairoInput } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Failure = {
  id: string;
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
  status: string;
  confirmedWorkingAt: string | null;
  repairCost?: number;
  qcGate: string;
  qcNote: string;
  qcBy: string;
  chemistSignName: string | null;
  chemistSignAt: string | null;
  biomedSignName: string | null;
  biomedSignAt: string | null;
  doctorSignName: string | null;
  doctorSignAt: string | null;
  downtimeDays: number | null;
  escalated: boolean;
  device: { id: string; nameEn: string; nameAr: string; unit?: { nameEn: string; nameAr: string }; serialNumber?: string; model?: string };
  reportedBy?: { nameEn: string; nameAr: string };
};

export function FailureList() {
  const { t, locale, label } = useSession();
  const { data, error } = useLoad<{ failures: Failure[] }>("/api/failures");
  return (
    <div>
      <PageHeader title={t("fail.title")} actions={<ButtonLink to="/failures/new" tone="danger">{t("fail.new")}</ButtonLink>} />
      {error ? <Banner tone="bad">{t(`common.error.${error}`)}</Banner> : null}
      <div className="space-y-3">
        {data?.failures.map((failure) => (
          <Link key={failure.id} to={`/failures/${failure.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">{failure.number}</span>
              <Badge tone={toneFor(failure.priority)}>{t(`priority.${failure.priority}`)}</Badge>
              <Badge tone={toneFor(failure.status)}>{t(`status.${failure.status}`)}</Badge>
              {failure.escalated ? <Badge tone="red">{t("fail.escalated")}</Badge> : null}
              {failure.qcGate === "PENDING" ? <Badge tone="amber">{t("fail.pending")}</Badge> : null}
            </div>
            <div className="mt-1 text-sm text-slate-600">{failure.device.id} · {label(failure.device)}</div>
            <p className="mt-2 text-sm">{failure.description}</p>
            <div className="mt-2 text-xs text-slate-500">{formatWhen(failure.startTime, locale)}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function FailureNew() {
  const { t, locale, label, me } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const devices = useLoad<{ devices: { id: string; nameEn: string; nameAr: string }[] }>("/api/devices");
  const [deviceId, setDeviceId] = useState(params.get("device") ?? "");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [backup, setBackup] = useState(false);
  const [sign, setSign] = useState(true);
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  const [trained, setTrained] = useState(true);
  useEffect(() => {
    if (!deviceId) return;
    void api.get<{ trained: boolean }>(`/api/training/check?deviceId=${deviceId}`).then((row) => setTrained(row.trained)).catch(() => setTrained(true));
  }, [deviceId]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const created = await api.post<{ id: string }>("/api/failures", {
        deviceId,
        description,
        startTime: fromCairoInput((event.target as HTMLFormElement).startTime.value),
        operatorName: me ? (locale === "ar" ? me.person.nameAr : me.person.nameEn) : "",
        priority,
        immediateAction: (event.target as HTMLFormElement).immediateAction.value,
        backupAvailable: backup,
        photoPath: photo,
        signChemist: sign,
      });
      navigate(`/failures/${created.id}`);
    } catch (err) {
      setError(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`));
    }
  }
  return (
    <div>
      <PageHeader title={t("fail.new")} subtitle={t("fail.formCode")} />
      {error ? <div className="mb-3"><Banner tone="bad">{error}</Banner></div> : null}
      {!trained ? <div className="mb-3"><Banner tone="bad">{t("fail.untrained")}</Banner></div> : null}
      <Card>
        <form className="grid gap-3" onSubmit={submit}>
          <Field label={t("eq.id")}>
            <select required value={deviceId} onChange={(event) => setDeviceId(event.target.value)} className={controlClass}>
              <option value="" />
              {devices.data?.devices.map((device) => <option key={device.id} value={device.id}>{device.id} · {label(device)}</option>)}
            </select>
          </Field>
          <div>
            <div className="mb-1 text-sm font-semibold">{t("fail.quick")}</div>
            <div className="flex flex-col gap-2">
              {["fail.phrase1", "fail.phrase2", "fail.phrase3"].map((key) => (
                <button key={key} type="button" className="min-h-11 rounded-xl border border-slate-200 px-3 text-start text-sm font-semibold" onClick={() => setDescription(t(key))}>{t(key)}</button>
              ))}
            </div>
          </div>
          <Field label={t("fail.description")}><textarea required value={description} onChange={(event) => setDescription(event.target.value)} className={controlClass} rows={4} /></Field>
          <Field label={t("fail.start")}><input name="startTime" type="datetime-local" defaultValue={cairoInputValue()} className={controlClass} /></Field>
          <Field label={t("fail.priority")}>
            <select value={priority} onChange={(event) => setPriority(event.target.value)} className={controlClass}>
              {["HIGH", "MEDIUM", "LOW"].map((item) => <option key={item} value={item}>{t(`priority.${item}`)}</option>)}
            </select>
          </Field>
          <Field label={t("fail.action")}><input name="immediateAction" defaultValue={locale === "ar" ? "أوقفت التشغيل وحفظت العينات." : "Stopped the run and kept the samples safe."} className={controlClass} /></Field>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={backup} onChange={(event) => setBackup(event.target.checked)} /> {t("fail.backup")}</label>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={sign} onChange={(event) => setSign(event.target.checked)} /> {t("fail.signNow")}</label>
          <Field label={t("fail.photo")}>
            <input type="file" accept="image/*" className="text-sm" onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void api.upload(file).then((row) => setPhoto(row.path));
            }} />
          </Field>
          <Button type="submit" tone="danger" className="text-base">{t("fail.submit")}</Button>
        </form>
      </Card>
    </div>
  );
}

export function FailureDetail() {
  const { id = "" } = useParams();
  const { t, locale, label, can } = useSession();
  const { data, error, reload } = useLoad<{ failure: Failure }>(`/api/failures/${id}`);
  const [message, setMessage] = useState("");
  async function send(url: string, body: unknown) {
    try {
      await api.post(url, body);
      setMessage(t("common.saved"));
      reload();
    } catch (err) {
      setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`));
    }
  }
  if (!data) return <p className="text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  const failure = data.failure;
  return (
    <div className="space-y-4">
      <PageHeader
        title={failure.number}
        subtitle={`${failure.device.id} · ${label(failure.device)}`}
        actions={<ButtonLink to={`/print/failure/${failure.id}`} tone="outline">{t("fail.print")}</ButtonLink>}
      />
      {message ? <Banner tone="ok">{message}</Banner> : null}
      <div className="flex flex-wrap gap-2">
        <Badge tone={toneFor(failure.priority)}>{t(`priority.${failure.priority}`)}</Badge>
        <Badge tone={toneFor(failure.status)}>{t(`status.${failure.status}`)}</Badge>
        {failure.escalated ? <Badge tone="red">{t("fail.escalated")}</Badge> : null}
        {failure.qcGate === "PENDING" ? <Badge tone="amber">{t("fail.pending")}</Badge> : null}
      </div>
      <Card>
        <h2 className="font-bold">{t("fail.formCode")}</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <Item k={t("fail.description")} v={failure.description} />
          <Item k={t("fail.start")} v={formatWhen(failure.startTime, locale)} />
          <Item k={t("fail.operator")} v={failure.operatorName} />
          <Item k={t("fail.action")} v={failure.immediateAction} />
          <Item k={t("fail.backup")} v={failure.backupAvailable ? t("common.yes") : t("common.no")} />
          <Item k={t("fail.downtime")} v={failure.downtimeDays === null ? "—" : `${failure.downtimeDays.toFixed(1)} ${t("fail.days")}`} />
        </dl>
        {failure.photoPath ? <img src={failure.photoPath} alt="" className="mt-3 max-h-56 rounded-xl border" /> : null}
      </Card>
      <Card>
        <h2 className="font-bold">{t("fail.signs")}</h2>
        <ul className="mt-2 space-y-1 text-sm">
          <li>{t("role.CHEMIST")}: {failure.chemistSignName || "—"} · {formatWhen(failure.chemistSignAt, locale)}</li>
          <li>{t("role.BIOMED")}: {failure.biomedSignName || "—"} · {formatWhen(failure.biomedSignAt, locale)}</li>
          <li>{t("role.DOCTOR")}: {failure.doctorSignName || "—"} · {formatWhen(failure.doctorSignAt, locale)}</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {can("failure.sign.chemist") && !failure.chemistSignAt ? <Button type="button" onClick={() => void send(`/api/failures/${failure.id}/sign`, { role: "chemist" })}>{t("fail.signChemist")}</Button> : null}
          {can("failure.sign.doctor") ? <Button type="button" onClick={() => void send(`/api/failures/${failure.id}/sign`, { role: "doctor" })}>{t("fail.signDoctor")}</Button> : null}
        </div>
      </Card>
      {can("failure.engineer") ? (
        <Card>
          <h2 className="font-bold">{t("fail.engineer")}</h2>
          <form
            className="mt-3 grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              void send(`/api/failures/${failure.id}/engineer`, {
                reportedToManufacturer: form.reportedToManufacturer.checked,
                reportedToManufacturerAt: form.reportedWhen.value ? fromCairoInput(form.reportedWhen.value) : null,
                effectOnPatientResults: form.effect.value,
                patientResultsAction: form.effectAction.value,
                operatorsTrained: form.operatorsTrained.checked,
                ncrNeeded: form.ncrNeeded.checked,
                staffInjured: form.staffInjured.checked,
                correctiveAction: form.correctiveAction.value,
                outOfServiceLabel: form.outOfServiceLabel.checked,
                serviceReportPath: form.serviceReportPath.value,
                delayedResultsReport: form.delayedResultsReport.value,
                confirmedWorkingAt: form.confirmedWorkingAt.value ? fromCairoInput(form.confirmedWorkingAt.value) : null,
                signBiomed: form.signBiomed.checked,
              });
            }}
          >
            <Check name="reportedToManufacturer" label={t("fail.reportedMaker")} defaultChecked={failure.reportedToManufacturer} />
            <Field label={t("fail.reportedWhen")}><input name="reportedWhen" type="datetime-local" defaultValue={failure.reportedToManufacturerAt ? cairoInputValue(new Date(failure.reportedToManufacturerAt)) : ""} className={controlClass} /></Field>
            <Field label={t("fail.effect")}><textarea name="effect" defaultValue={failure.effectOnPatientResults} className={controlClass} rows={2} /></Field>
            <Field label={t("fail.effectAction")}><textarea name="effectAction" defaultValue={failure.patientResultsAction} className={controlClass} rows={2} /></Field>
            <Check name="operatorsTrained" label={t("fail.trained")} defaultChecked={Boolean(failure.operatorsTrained)} />
            <Check name="ncrNeeded" label={t("fail.ncr")} defaultChecked={Boolean(failure.ncrNeeded)} />
            <Check name="staffInjured" label={t("fail.injured")} defaultChecked={Boolean(failure.staffInjured)} />
            <Field label={t("fail.corrective")}><textarea name="correctiveAction" required defaultValue={failure.correctiveAction} className={controlClass} rows={3} /></Field>
            <Check name="outOfServiceLabel" label={t("fail.oos")} defaultChecked={failure.outOfServiceLabel} />
            <Field label={t("fail.service")}><input name="serviceReportPath" defaultValue={failure.serviceReportPath} className={controlClass} /></Field>
            <Field label={t("fail.delayed")}><textarea name="delayedResultsReport" defaultValue={failure.delayedResultsReport} className={controlClass} rows={2} /></Field>
            <Field label={t("fail.working")}><input name="confirmedWorkingAt" type="datetime-local" defaultValue={failure.confirmedWorkingAt ? cairoInputValue(new Date(failure.confirmedWorkingAt)) : cairoInputValue()} className={controlClass} /></Field>
            <Check name="signBiomed" label={t("fail.signBiomed")} defaultChecked />
            <Button type="submit">{t("fail.close")}</Button>
          </form>
        </Card>
      ) : null}
      {can("failure.patient") ? (
        <Card>
          <h2 className="font-bold">{t("fail.effect")}</h2>
          <form
            className="mt-3 grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void send(`/api/failures/${failure.id}/patient`, { effectOnPatientResults: form.get("effect"), patientResultsAction: form.get("effectAction") });
            }}
          >
            <textarea name="effect" defaultValue={failure.effectOnPatientResults} className={controlClass} rows={3} />
            <textarea name="effectAction" defaultValue={failure.patientResultsAction} className={controlClass} rows={2} />
            <Button type="submit">{t("common.save")}</Button>
          </form>
        </Card>
      ) : null}
      {can("failure.qc") ? (
        <Card>
          <h2 className="font-bold">{t("fail.qc")}</h2>
          {failure.qcBy ? <p className="text-sm text-slate-600">{failure.qcBy}: {failure.qcNote}</p> : null}
          <form className="mt-3 grid gap-2" onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            void send(`/api/failures/${failure.id}/qc`, { note: form.note.value, decision: form.decision.value });
          }}>
            <textarea name="note" placeholder={t("fail.qcNote")} className={controlClass} rows={2} />
            <select name="decision" className={controlClass}>
              <option value="approve">{t("fail.qcApprove")}</option>
              <option value="note">{t("fail.qcReview")}</option>
            </select>
            <Button type="submit">{t("common.save")}</Button>
          </form>
        </Card>
      ) : null}
      {can("failure.cost") ? (
        <Card>
          <h2 className="font-bold">{t("fail.cost")}</h2>
          <form className="mt-3 flex gap-2" onSubmit={(event) => {
            event.preventDefault();
            void send(`/api/failures/${failure.id}/cost`, { repairCost: Number(new FormData(event.currentTarget).get("repairCost")) });
          }}>
            <input name="repairCost" defaultValue={failure.repairCost ?? 0} className={controlClass} />
            <Button type="submit">{t("common.save")}</Button>
          </form>
        </Card>
      ) : null}
      <Link to={`/d/${failure.device.id}`} className="text-sm font-semibold text-brand">{t("scan.title")}</Link>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-xs text-slate-500">{k}</dt><dd className="font-semibold">{v || "—"}</dd></div>;
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" name={name} defaultChecked={defaultChecked} /> {label}</label>;
}

declare global {
  interface HTMLFormElement {
    reportedToManufacturer: HTMLInputElement;
    reportedWhen: HTMLInputElement;
    effect: HTMLTextAreaElement;
    effectAction: HTMLTextAreaElement;
    operatorsTrained: HTMLInputElement;
    ncrNeeded: HTMLInputElement;
    staffInjured: HTMLInputElement;
    correctiveAction: HTMLTextAreaElement;
    outOfServiceLabel: HTMLInputElement;
    serviceReportPath: HTMLInputElement;
    delayedResultsReport: HTMLTextAreaElement;
    confirmedWorkingAt: HTMLInputElement;
    signBiomed: HTMLInputElement;
    note: HTMLTextAreaElement;
    decision: HTMLSelectElement;
  }
}
