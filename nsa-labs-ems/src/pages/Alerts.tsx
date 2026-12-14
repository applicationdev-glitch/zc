import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Card, PageHeader } from "../components/ui";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Alert = {
  id: string;
  kind: string;
  severity: "HIGH" | "MEDIUM" | "LOW" | "INFO";
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  href: string;
  emailTo: string;
};

export function AlertsPage() {
  const { t, locale } = useSession();
  const { data, error } = useLoad<{ alerts: Alert[] }>("/api/alerts");
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <p className="text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  return (
    <div>
      <PageHeader title={t("alert.title")} />
      <div className="space-y-3">
        {data.alerts.map((alert) => {
          const title = locale === "ar" ? alert.titleAr : alert.titleEn;
          const body = locale === "ar" ? alert.bodyAr : alert.bodyEn;
          return (
            <Card key={alert.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-bold">{title}</div>
                  <p className="text-sm text-slate-600">{body}</p>
                </div>
                <Badge tone={alert.severity === "HIGH" ? "red" : alert.severity === "LOW" ? "slate" : "amber"}>{alert.severity}</Badge>
              </div>
              <div className="mt-2 flex gap-3 text-sm font-semibold">
                {alert.href ? <Link className="text-brand" to={alert.href}>{t("common.open")}</Link> : null}
                <button type="button" className="text-brand" onClick={() => setOpen(open === alert.id ? null : alert.id)}>{t("alert.email")}</button>
              </div>
              {open === alert.id ? (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                  <div className="text-xs font-semibold text-slate-500">{t("alert.notSent")}</div>
                  <div className="mt-2"><span className="font-semibold">{t("alert.to")}:</span> {alert.emailTo}</div>
                  <div><span className="font-semibold">{t("alert.subject")}:</span> {title}</div>
                  <p className="mt-2 whitespace-pre-wrap">{body}</p>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
