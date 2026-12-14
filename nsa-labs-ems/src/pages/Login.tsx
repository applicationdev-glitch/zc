import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Banner, Button, Footer, Logo } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import { useSession, type Person } from "../lib/session";

const order = ["CEO", "QC", "FINANCE", "BIOMED", "CHEMIST", "DOCTOR", "INVENTORY", "UNIT_MANAGER", "MEDICAL_DIRECTOR"];

export function LoginPage() {
  const { t, locale, setLocale, refresh, label, me } = useSession();
  const navigate = useNavigate();
  const { data, error } = useLoad<{ people: Person[] }>("/api/directory");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (error) setMessage(t(`common.error.${error}`));
  }, [error, t]);

  const people = [...(data?.people ?? [])].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || a.nameEn.localeCompare(b.nameEn));
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto flex max-w-5xl flex-col px-4 py-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <Logo />
          <button type="button" className="min-h-11 rounded-lg px-3 text-sm font-semibold text-brand" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}>
            {locale === "ar" ? t("lang.en") : t("lang.ar")}
          </button>
        </div>
        <h1 className="text-3xl font-bold text-slate-900">{t("login.title")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{t("app.tagline")}</p>
        <p className="mt-1 text-sm font-semibold text-brand">{t("app.hotline")}</p>
        <p className="mt-4 text-sm text-slate-600">{t("login.help")}</p>
        {me ? <p className="mt-3 text-sm text-slate-500">{label(me.person)} · {t(`role.${me.person.role}`)}</p> : null}
        {message ? <div className="mt-4"><Banner tone="bad">{message}</Banner></div> : null}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              disabled={busy === person.id}
              className="min-h-[88px] rounded-2xl border border-slate-200 bg-white p-4 text-start shadow-sm hover:border-brand"
              onClick={() => {
                setBusy(person.id);
                void api
                  .post("/api/session", { personId: person.id })
                  .then(() => refresh())
                  .then(() => navigate("/dashboard"))
                  .catch((err: unknown) => setMessage(t(`common.error.${err instanceof ApiError ? err.code : "server_error"}`)))
                  .finally(() => setBusy(""));
              }}
            >
              <div className="text-xs font-bold uppercase tracking-wide text-brand">{t(`role.${person.role}`)}</div>
              <div className="mt-1 text-base font-bold">{label(person)}</div>
              <div className="text-xs text-slate-500">{locale === "ar" ? person.unitAr : person.unitEn}</div>
            </button>
          ))}
        </div>
        <div className="mt-6">
          <Button tone="outline" onClick={() => navigate("/dashboard")}>{t("login.continue")}</Button>
        </div>
        <Footer />
      </div>
    </div>
  );
}
