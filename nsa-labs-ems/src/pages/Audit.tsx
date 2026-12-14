import { useState } from "react";
import { PageHeader, controlClass } from "../components/ui";
import { formatWhen } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Row = { id: string; createdAt: string; actorName: string; actorRole: string; action: string; entity: string; entityId: string; detail: string };

export function AuditPage() {
  const { t, locale } = useSession();
  const [entity, setEntity] = useState("");
  const { data, error } = useLoad<{ rows: Row[] }>(`/api/audit?entity=${encodeURIComponent(entity)}`);
  return (
    <div>
      <PageHeader title={t("audit.title")} />
      <select value={entity} onChange={(event) => setEntity(event.target.value)} className={controlClass + " mb-4 max-w-xs"}>
        <option value="">{t("common.all")}</option>
        {["device", "failure", "ppm", "calibration", "inventory", "contract", "settings", "session", "training", "manual"].map((item) => <option key={item}>{item}</option>)}
      </select>
      {error ? <p className="text-sm">{t(`common.error.${error}`)}</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>{[t("audit.when"), t("audit.who"), t("audit.action"), t("audit.detail")].map((heading) => <th key={heading} className="px-3 py-2 text-start">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {data?.rows.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="px-3 py-2 whitespace-nowrap">{formatWhen(row.createdAt, locale)}</td>
                <td className="px-3 py-2">{row.actorName}<div className="text-xs text-slate-500">{t(`role.${row.actorRole}`)}</div></td>
                <td className="px-3 py-2">{row.action}<div className="text-xs text-slate-500">{row.entity} {row.entityId}</div></td>
                <td className="px-3 py-2">{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
