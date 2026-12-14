import { type FormEvent, useState } from "react";
import { Banner, Button, Card, Field, PageHeader, controlClass } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type FieldRow = { id: string; key: string; labelEn: string; labelAr: string; fieldType: string };
type SettingsPayload = {
  settings: { failureFormula: string; qcMode: string; partsEnabled: boolean; reminderDays: number };
  categories: { id: string; nameEn: string; nameAr: string; fields: FieldRow[] }[];
  permissions: { role: string; permission: string; allowed: boolean }[];
  configurableRoles: string[];
  allPermissions: string[];
};

export function SettingsPage() {
  const { t, label, can, refresh } = useSession();
  const { data, reload } = useLoad<SettingsPayload>(can("settings.manage") ? "/api/settings" : null);
  const [message, setMessage] = useState("");
  if (!can("settings.manage")) return <Banner tone="bad">{t("common.denied")}</Banner>;
  if (!data) return <p className="text-sm">{t("common.loading")}</p>;
  const settings = data.settings;
  return (
    <div className="space-y-4">
      <PageHeader title={t("set.title")} />
      {message ? <Banner tone="ok">{message}</Banner> : null}
      <Card>
        <form className="grid gap-3" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void api.patch("/api/settings", {
            failureFormula: form.get("failureFormula"),
            qcMode: form.get("qcMode"),
            partsEnabled: form.get("partsEnabled") === "on",
            reminderDays: Number(form.get("reminderDays") || 7),
          }).then(() => { setMessage(t("common.saved")); void refresh(); reload(); });
        }}>
          <Field label={t("set.formula")}>
            <select name="failureFormula" defaultValue={settings.failureFormula} className={controlClass}>
              <option value="downtime_days">{t("set.formulaDays")}</option>
              <option value="down_count">{t("set.formulaCount")}</option>
            </select>
          </Field>
          <Field label={t("set.qc")}>
            <select name="qcMode" defaultValue={settings.qcMode} className={controlClass}>
              <option value="review_only">{t("set.qcReview")}</option>
              <option value="approves">{t("set.qcApprove")}</option>
            </select>
          </Field>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" name="partsEnabled" defaultChecked={settings.partsEnabled} /> {t("set.parts")}</label>
          <Field label={t("set.reminder")}><input name="reminderDays" type="number" defaultValue={settings.reminderDays} className={controlClass} /></Field>
          <Button type="submit">{t("common.save")}</Button>
        </form>
      </Card>
      <Card>
        <h2 className="font-bold">{t("set.fields")}</h2>
        {data.categories.map((category) => (
          <div key={category.id} className="mt-3">
            <div className="font-semibold">{label(category)}</div>
            {category.fields.map((field) => (
              <div key={field.id} className="mt-1 flex items-center justify-between gap-2 text-sm">
                <span>{field.key} · {localeLabel(field)}</span>
                <button type="button" className="text-red-700" onClick={() => void api.del(`/api/custom-fields/${field.id}`).then(() => reload())}>{t("set.remove")}</button>
              </div>
            ))}
          </div>
        ))}
        <form className="mt-4 grid gap-2 sm:grid-cols-2" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void api.post("/api/custom-fields", Object.fromEntries(new FormData(event.currentTarget).entries())).then(() => { setMessage(t("common.saved")); reload(); event.currentTarget.reset(); });
        }}>
          <select name="categoryId" className={controlClass}>{data.categories.map((category) => <option key={category.id} value={category.id}>{label(category)}</option>)}</select>
          <input name="key" placeholder={t("set.fieldKey")} required className={controlClass} />
          <input name="labelEn" placeholder="Label" required className={controlClass} />
          <input name="labelAr" placeholder="التسمية" className={controlClass} />
          <select name="fieldType" className={controlClass}><option value="text">text</option><option value="number">number</option><option value="date">date</option></select>
          <Button type="submit">{t("set.addField")}</Button>
        </form>
      </Card>
      {can("settings.roles") ? (
        <Card>
          <h2 className="font-bold">{t("set.roles")}</h2>
          <p className="text-sm text-slate-600">{t("set.rolesHelp")}</p>
          {data.configurableRoles.map((role) => (
            <form key={role} className="mt-4" onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              const permissions = new FormData(event.currentTarget).getAll("permission").map(String);
              void api.put(`/api/roles/${role}`, { permissions }).then(() => { setMessage(t("common.saved")); void refresh(); });
            }}>
              <div className="font-semibold">{t(`role.${role}`)}</div>
              <div className="mt-2 grid gap-1 sm:grid-cols-2">
                {data.allPermissions.map((permission) => {
                  const allowed = data.permissions.some((row) => row.role === role && row.permission === permission && row.allowed);
                  return <label key={permission} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="permission" value={permission} defaultChecked={allowed} /> {permission}</label>;
                })}
              </div>
              <Button type="submit" className="mt-2">{t("common.save")}</Button>
            </form>
          ))}
        </Card>
      ) : null}
    </div>
  );
}

function localeLabel(field: FieldRow) {
  return `${field.labelEn} / ${field.labelAr}`;
}
