import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Badge, Banner, Button, ButtonLink, Card, Field, PageHeader, controlClass, toneFor } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { formatWhen } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Unit = { id: string; code: string; nameEn: string; nameAr: string };
type DeviceListItem = {
  id: string;
  nameEn: string;
  nameAr: string;
  model: string;
  status: string;
  criticality: string;
  functionality: string;
  location: string;
  unit: Unit;
  openFailures: number;
  nextPpm: string | null;
  nextCalibration: string | null;
};
type FieldRow = { id: string; key: string; labelEn: string; labelAr: string; fieldType: string; options: string };
type DeviceDetail = {
  device: {
    id: string;
    nameEn: string;
    nameAr: string;
    model: string;
    serialNumber: string;
    manufacturer: string;
    agent: string;
    agentPhone: string;
    engineerName: string;
    engineerPhone: string;
    receivingDate: string;
    inServiceDate: string;
    conditionOnReceipt: string;
    status: string;
    criticality: string;
    functionality: string;
    location: string;
    notes: string;
    warrantyStart: string | null;
    warrantyEnd: string | null;
    purchasePrice?: number;
    usefulLifeYears?: number;
    inHouseCostPerTest?: number | null;
    sendOutPrice?: number | null;
    testsPerMonth?: number | null;
    purchaseDate?: string;
    retirementReason: string | null;
    retirementRequestedBy: string | null;
    retiredAt: string | null;
    retirementApprovedBy: string | null;
    replacementReason: string | null;
    replacedByDeviceId: string | null;
    replacementApprovedBy: string | null;
    unit: Unit;
    category: { id: string; nameEn: string; nameAr: string; fields: FieldRow[] };
    branch: { nameEn: string; nameAr: string };
    customValues: { fieldId: string; value: string }[];
    lifecycle: { id: string; kind: string; date: string; notes: string; attachment: string; recordedBy: string }[];
    manuals: { id: string; titleEn: string; titleAr: string; kind: string }[];
    failures: { id: string; number: string; status: string; priority: string; description: string }[];
    ppmPlans: { id: string; frequency: string; nextDue: string; lastDone: string | null; responsible: string }[];
    calibrations: { id: string; nextDue: string; lastDone: string | null }[];
  };
  viewerTrained: boolean;
  qr: { url: string; dataUrl: string };
};

export function EquipmentList() {
  const { t, label, can } = useSession();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const { data, error } = useLoad<{ devices: DeviceListItem[] }>(`/api/devices?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`);
  return (
    <div>
      <PageHeader
        title={t("eq.title")}
        subtitle={t("eq.subtitle")}
        actions={
          <>
            {can("equipment.view") ? <ButtonLink to="/print/labels" tone="outline">{t("nav.labels")}</ButtonLink> : null}
            {can("equipment.edit") ? <ButtonLink to="/equipment/new">{t("eq.new")}</ButtonLink> : null}
          </>
        }
      />
      <form
        className="mb-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setParams({ q: String(form.get("q") ?? ""), status: String(form.get("status") ?? "") });
        }}
      >
        <input name="q" defaultValue={q} placeholder={t("common.search")} className={controlClass} />
        <select name="status" defaultValue={status} className={controlClass}>
          <option value="">{t("common.all")}</option>
          {["IN_SERVICE", "DOWN", "STORED", "RETIREMENT_REQUESTED", "RETIRED", "REPLACED"].map((item) => (
            <option key={item} value={item}>{t(`status.${item}`)}</option>
          ))}
        </select>
        <Button type="submit">{t("common.filter")}</Button>
      </form>
      {error ? <Banner tone="bad">{t(`common.error.${error}`)}</Banner> : null}
      {!data ? <p className="text-sm text-slate-500">{t("common.loading")}</p> : null}
      <div className="space-y-3 md:hidden">
        {data?.devices.map((device) => (
          <Link key={device.id} to={`/equipment/${device.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-bold text-brand">{device.id}</div>
            <div className="font-bold">{label(device)}</div>
            <div className="text-sm text-slate-600">{label(device.unit)} · {device.location}</div>
            <div className="mt-2"><Badge tone={toneFor(device.status)}>{t(`status.${device.status}`)}</Badge></div>
          </Link>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-start">
            <tr>
              {[t("eq.id"), t("eq.name"), t("eq.unit"), t("eq.status"), t("eq.nextPpm"), t("eq.open")].map((heading) => (
                <th key={heading} className="px-3 py-2 text-start font-semibold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.devices.map((device) => (
              <tr key={device.id} className="border-t">
                <td className="px-3 py-2 font-semibold text-brand"><Link to={`/equipment/${device.id}`}>{device.id}</Link></td>
                <td className="px-3 py-2">{label(device)}</td>
                <td className="px-3 py-2">{label(device.unit)}</td>
                <td className="px-3 py-2"><Badge tone={toneFor(device.status)}>{t(`status.${device.status}`)}</Badge></td>
                <td className="px-3 py-2">{formatWhen(device.nextPpm, "en", false)}</td>
                <td className="px-3 py-2">{device.openFailures}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EquipmentNew() {
  const { t } = useSession();
  const navigate = useNavigate();
  const directory = useLoad<{ units: Unit[]; categories: { id: string; nameEn: string; nameAr: string }[] }>("/api/directory");
  const [error, setError] = useState("");
  const { label } = useSession();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const created = await api.post<{ id: string }>("/api/devices", form);
      navigate(`/equipment/${created.id}`);
    } catch (err) {
      setError(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`));
    }
  }
  return (
    <div>
      <PageHeader title={t("eq.new")} />
      {error ? <div className="mb-3"><Banner tone="bad">{error}</Banner></div> : null}
      <Card>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
          <Field label={t("eq.id")}><input name="id" required className={controlClass} placeholder="1-1-05" /></Field>
          <Field label={t("eq.name")}><input name="nameEn" required className={controlClass} /></Field>
          <Field label={`${t("eq.name")} AR`}><input name="nameAr" className={controlClass} /></Field>
          <Field label={t("eq.category")}>
            <select name="categoryId" required className={controlClass}>{directory.data?.categories.map((row) => <option key={row.id} value={row.id}>{label(row)}</option>)}</select>
          </Field>
          <Field label={t("eq.unit")}>
            <select name="unitId" required className={controlClass}>{directory.data?.units.map((row) => <option key={row.id} value={row.id}>{row.code} · {label(row)}</option>)}</select>
          </Field>
          <Field label={t("eq.model")}><input name="model" className={controlClass} /></Field>
          <Field label={t("eq.serial")}><input name="serialNumber" className={controlClass} /></Field>
          <Field label={t("eq.maker")}><input name="manufacturer" className={controlClass} /></Field>
          <Field label={t("eq.criticality")}>
            <select name="criticality" className={controlClass}>{["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((item) => <option key={item}>{item}</option>)}</select>
          </Field>
          <Field label={t("eq.location")}><input name="location" className={controlClass} defaultValue="Bench" /></Field>
          <div className="sm:col-span-2"><Button type="submit">{t("common.create")}</Button></div>
        </form>
      </Card>
    </div>
  );
}

export function EquipmentDetail() {
  const { id = "" } = useParams();
  const { t, locale, label, can } = useSession();
  const { data, error, reload } = useLoad<DeviceDetail>(`/api/devices/${id}`);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  async function send(url: string, body: unknown, method: "post" | "patch" = "post") {
    try {
      await api[method](url, body);
      setMessage(t("common.saved"));
      reload();
    } catch (err) {
      setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`));
    }
  }
  if (!data) return <p className="text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  const device = data.device;
  const valueOf = (fieldId: string) => device.customValues.find((row) => row.fieldId === fieldId)?.value ?? "";
  return (
    <div className="nsa-stagger space-y-4">
      <PageHeader
        title={`${device.id} · ${label(device)}`}
        subtitle={`${label(device.unit)} · ${label(device.branch)}`}
        actions={
          <>
            {can("failure.report") ? <ButtonLink to={`/failures/new?device=${device.id}`} tone="danger">{t("eq.report")}</ButtonLink> : null}
            {can("gahar.export") ? <ButtonLink to={`/print/gahar/${device.id}?autoprint=1`} tone="outline">{t("eq.gahar")}</ButtonLink> : null}
          </>
        }
      />
      {message ? <Banner tone="ok">{message}</Banner> : null}
      {!data.viewerTrained && can("failure.report") ? <Banner tone="bad">{t("fail.untrained")}</Banner> : null}
      <div className="flex flex-wrap gap-2">
        <Badge tone={toneFor(device.status)}>{t(`status.${device.status}`)}</Badge>
        <Badge tone={toneFor(device.functionality)}>{t(`functionality.${device.functionality}`)}</Badge>
        <Badge tone={toneFor(device.criticality)}>{t(`criticality.${device.criticality}`)}</Badge>
      </div>
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row">
          <img src={data.qr.dataUrl} alt="" className="h-36 w-36 bg-white" />
          <div className="text-sm">
            <div className="font-semibold">{data.qr.url}</div>
            <Link className="text-brand" to={`/d/${device.id}`}>{t("scan.title")}</Link>
            <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Item k={t("eq.model")} v={device.model} />
              <Item k={t("eq.serial")} v={device.serialNumber} />
              <Item k={t("eq.maker")} v={device.manufacturer} />
              <Item k={t("eq.agent")} v={`${device.agent} · ${device.agentPhone}`} />
              <Item k={t("eq.engineer")} v={`${device.engineerName} · ${device.engineerPhone}`} />
              <Item k={t("eq.location")} v={device.location} />
              <Item k={t("eq.received")} v={formatWhen(device.receivingDate, locale, false)} />
              <Item k={t("eq.inservice")} v={formatWhen(device.inServiceDate, locale, false)} />
              <Item k={t("eq.condition")} v={device.conditionOnReceipt} />
              <Item k={t("eq.warranty")} v={`${formatWhen(device.warrantyStart, locale, false)} → ${formatWhen(device.warrantyEnd, locale, false)}`} />
            </dl>
          </div>
        </div>
      </Card>
      <Card>
        <h2 className="font-bold">{t("eq.custom")}</h2>
        <p className="mb-3 text-sm text-slate-500">{t("eq.customHelp")}</p>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const values: Record<string, string> = {};
            for (const [key, value] of form.entries()) values[key] = String(value);
            void send(`/api/devices/${device.id}/custom`, { values });
          }}
        >
          {device.category.fields.map((field) => (
            <Field key={field.id} label={locale === "ar" ? field.labelAr : field.labelEn}>
              <input name={field.id} defaultValue={valueOf(field.id)} className={controlClass} disabled={!can("equipment.edit")} />
            </Field>
          ))}
          {can("equipment.edit") && device.category.fields.length ? <div className="sm:col-span-2"><Button type="submit">{t("common.save")}</Button></div> : null}
        </form>
      </Card>
      <Card>
        <h2 className="font-bold">{t("eq.lifecycle")}</h2>
        <div className="mt-3 space-y-2">
          {device.lifecycle.map((row) => (
            <div key={row.id} className="rounded-xl bg-slate-50 p-3 text-sm">
              <div className="font-semibold">{t(`life.${row.kind}`)} · {formatWhen(row.date, locale, false)}</div>
              <div>{row.notes}</div>
              {row.attachment ? <a className="text-brand" href={row.attachment} target="_blank" rel="noreferrer">{row.attachment}</a> : null}
            </div>
          ))}
        </div>
        {can("equipment.edit") ? (
          <form
            className="mt-3 grid gap-2 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = Object.fromEntries(new FormData(event.currentTarget).entries());
              void send(`/api/devices/${device.id}/lifecycle`, form);
              event.currentTarget.reset();
            }}
          >
            <select name="kind" className={controlClass}>{["RECEPTION", "INSTALLATION", "ACCEPTANCE"].map((kind) => <option key={kind} value={kind}>{t(`life.${kind}`)}</option>)}</select>
            <input name="notes" placeholder={t("ppm.notes")} className={controlClass} />
            <Button type="submit">{t("common.save")}</Button>
          </form>
        ) : null}
      </Card>
      <Card>
        <h2 className="font-bold">{t("eq.retire")}</h2>
        <p className="text-sm text-slate-600">{device.retirementReason || device.replacementReason}</p>
        {device.retirementApprovedBy ? <p className="text-sm">{device.retirementApprovedBy} · {formatWhen(device.retiredAt, locale)}</p> : null}
        {device.replacedByDeviceId ? <p className="text-sm">{t("eq.replacedBy")}: {device.replacedByDeviceId}</p> : null}
        {(can("equipment.retire.request") || can("equipment.replace.request")) && !["RETIRED", "REPLACED"].includes(device.status) ? (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t("eq.retireReason")} className={controlClass} />
            {can("equipment.retire.request") ? <Button type="button" tone="outline" onClick={() => void send(`/api/devices/${device.id}/retirement`, { reason })}>{t("eq.requestRetire")}</Button> : null}
            {can("equipment.replace.request") ? <Button type="button" tone="outline" onClick={() => void send(`/api/devices/${device.id}/replacement`, { reason })}>{t("eq.requestReplace")}</Button> : null}
          </div>
        ) : null}
        {device.status === "RETIREMENT_REQUESTED" && can("equipment.retire.approve") ? (
          <div className="mt-3 flex gap-2">
            <Button type="button" onClick={() => void send(`/api/devices/${device.id}/retirement/decision`, { approve: true })}>{t("dash.approve")}</Button>
            <Button type="button" tone="outline" onClick={() => void send(`/api/devices/${device.id}/retirement/decision`, { approve: false })}>{t("dash.reject")}</Button>
          </div>
        ) : null}
        {device.status === "STORED" && can("inventory.edit") ? <div className="mt-3"><Button type="button" onClick={() => void send(`/api/devices/${device.id}/deploy`, { location: "Bench" })}>{t("eq.deploy")}</Button></div> : null}
      </Card>
      {can("finance.view") ? (
        <Card>
          <h2 className="font-bold">{t("eq.money")}</h2>
          <p className="text-xs text-slate-500">{t("app.sample")}</p>
          <form
            className="mt-3 grid gap-3 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send(`/api/devices/${device.id}/money`, Object.fromEntries(new FormData(event.currentTarget).entries()), "patch");
            }}
          >
            <Field label={t("eq.price")}><input name="purchasePrice" defaultValue={device.purchasePrice ?? ""} className={controlClass} disabled={!can("finance.edit")} /></Field>
            <Field label={t("eq.life")}><input name="usefulLifeYears" defaultValue={device.usefulLifeYears ?? 8} className={controlClass} disabled={!can("finance.edit")} /></Field>
            <Field label={t("eq.inhouse")}><input name="inHouseCostPerTest" defaultValue={device.inHouseCostPerTest ?? ""} className={controlClass} disabled={!can("finance.edit")} /></Field>
            <Field label={t("eq.sendout")}><input name="sendOutPrice" defaultValue={device.sendOutPrice ?? ""} className={controlClass} disabled={!can("finance.edit")} /></Field>
            <Field label={t("eq.tests")}><input name="testsPerMonth" defaultValue={device.testsPerMonth ?? ""} className={controlClass} disabled={!can("finance.edit")} /></Field>
            {can("finance.edit") ? <div className="sm:col-span-2"><Button type="submit">{t("common.save")}</Button></div> : null}
          </form>
        </Card>
      ) : null}
      <Card>
        <h2 className="font-bold">{t("scan.manuals")}</h2>
        {device.manuals.map((manual) => (
          <Link key={manual.id} className="mt-2 block font-semibold text-brand" to={`/manuals/${manual.id}`}>{label(manual)} · {t(`manual.${manual.kind}`)}</Link>
        ))}
      </Card>
      <Card>
        <h2 className="font-bold">{t("fail.title")}</h2>
        {device.failures.map((failure) => (
          <Link key={failure.id} to={`/failures/${failure.id}`} className="mt-2 block rounded-xl bg-slate-50 p-3 text-sm">
            <span className="font-semibold">{failure.number}</span> · {t(`status.${failure.status}`)} · {failure.description}
          </Link>
        ))}
      </Card>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{k}</dt>
      <dd className="font-semibold">{v || "—"}</dd>
    </div>
  );
}
