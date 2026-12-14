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
      <header className="nsa-mast no-print">
        <div className="nsa-mast-inner">
          <div className="flex min-w-0 items-center gap-3">
            <Logo compact tone="inverse" />
            <p className="nsa-mast-sub hidden lg:block">{t("app.name")}</p>
          </div>
          <div className="nsa-tools text-sm sm:gap-2">
            <button type="button" className="nsa-icon-btn" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}>
              <Languages className="h-4 w-4" />
              {locale === "ar" ? "EN" : "ع"}
            </button>
            <div className="nsa-who">
              <strong>{label(me.person)}</strong>
              <span>{t(`role.${me.person.role}`)}</span>
            </div>
            <NavLink to="/" className="nsa-icon-btn">
              {t("nav.switch")}
            </NavLink>
            <button
              type="button"
              className="nsa-icon-btn"
              onClick={() => {
                void api.del("/api/session").then(() => refresh());
              }}
              aria-label={t("nav.signout")}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-3 pb-3 md:hidden">
          {visible.map((link) => (
            <NavLink key={link.to} to={link.to} className={({ isActive }) => cx("nsa-chip shrink-0", isActive && "is-active")}>
              {t(link.key)}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-4 md:grid-cols-[200px_1fr] md:gap-6 md:py-6 lg:max-w-7xl">
        <aside className="nsa-side no-print hidden md:block">
          <nav className="space-y-0.5">
            {visible.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink key={link.to} to={link.to} className={({ isActive }) => cx("nsa-navlink", isActive && "is-active")}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {t(link.key)}
                </NavLink>
              );
            })}
          </nav>
        </aside>
        <main className="min-w-0">
          {params.get("denied") ? <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{t("common.denied")}</p> : null}
          <Outlet />
          <Footer />
        </main>
      </div>
    </div>
  );
}
