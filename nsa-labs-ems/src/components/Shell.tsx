import {
  Bell,
  BookOpen,
  Gauge,
  GraduationCap,
  Landmark,
  Languages,
  LayoutDashboard,
  LogOut,
  Package,
  ScrollText,
  Settings,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { NavLink, Navigate, Outlet, useSearchParams } from "react-router-dom";
import { Footer, Logo, cx } from "./ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";

const links = [
  { to: "/dashboard", key: "nav.dashboard", perm: "dashboard.view", icon: LayoutDashboard },
  { to: "/equipment", key: "nav.equipment", perm: "equipment.view", icon: Wrench },
  { to: "/failures", key: "nav.failures", perm: "failure.view", icon: TriangleAlert },
  { to: "/ppm", key: "nav.ppm", perm: "ppm.view", icon: Wrench },
  { to: "/calibration", key: "nav.calibration", perm: "calibration.view", icon: Gauge },
  { to: "/manuals", key: "nav.manuals", perm: "manuals.view", icon: BookOpen },
  { to: "/kpis", key: "nav.kpis", perm: "kpi.view", icon: LayoutDashboard },
  { to: "/training", key: "nav.training", perm: "training.view", icon: GraduationCap },
  { to: "/inventory", key: "nav.inventory", perm: "inventory.view", icon: Package },
  { to: "/contracts", key: "nav.contracts", perm: "contracts.view", icon: ScrollText },
  { to: "/finance", key: "nav.finance", perm: "finance.view", icon: Landmark },
  { to: "/alerts", key: "nav.alerts", perm: "alerts.view", icon: Bell },
  { to: "/audit", key: "nav.audit", perm: "audit.view", icon: ScrollText },
  { to: "/settings", key: "nav.settings", perm: "settings.manage", icon: Settings },
];

export function Shell() {
  const { ready, me, t, locale, setLocale, can, refresh, label } = useSession();
  const [params] = useSearchParams();
  if (!ready) return <p className="p-6 text-sm text-slate-500">{t("common.loading")}</p>;
  if (!me) return <Navigate to="/" replace />;
  const visible = links.filter((link) => can(link.perm));
  return (
    <div className="min-h-screen">
      <div className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo compact />
            <div className="hidden sm:block">
              <div className="text-sm font-bold text-brand">nsa labs</div>
              <div className="text-xs text-slate-500">{t("app.name")}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold text-brand" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}>
              <Languages className="h-4 w-4" />
              {locale === "ar" ? "EN" : "ع"}
            </button>
            <div className="text-end">
              <div className="font-semibold">{label(me.person)}</div>
              <div className="text-xs text-slate-500">{t(`role.${me.person.role}`)}</div>
            </div>
            <NavLink to="/" className="inline-flex min-h-11 items-center rounded-lg px-2 text-brand">
              {t("nav.switch")}
            </NavLink>
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-lg px-2"
              onClick={() => {
                void api.del("/api/session").then(() => refresh());
              }}
              aria-label={t("nav.signout")}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:hidden">
          {visible.map((link) => (
            <NavLink key={link.to} to={link.to} className={({ isActive }) => cx("shrink-0 rounded-full px-3 py-2 text-sm font-semibold", isActive ? "bg-brand text-white" : "bg-slate-100 text-slate-700")}>
              {t(link.key)}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <aside className="no-print hidden md:block">
          <nav className="sticky top-4 space-y-1">
            {visible.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink key={link.to} to={link.to} className={({ isActive }) => cx("flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold", isActive ? "bg-brand text-white" : "text-slate-700 hover:bg-white")}>
                  <Icon className="h-4 w-4" />
                  {t(link.key)}
                </NavLink>
              );
            })}
          </nav>
        </aside>
        <main className="min-w-0">
          {params.get("denied") ? <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{t("common.denied")}</p> : null}
          <Outlet />
          <Footer />
        </main>
      </div>
    </div>
  );
}
