import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

const tones = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  ghost: "bg-transparent text-slate-700 hover:bg-slate-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
  outline: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
};

export function Button({
  tone = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones }) {
  return (
    <button
      className={cx("inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50", tones[tone], className)}
      {...props}
    />
  );
}

export function ButtonLink({
  to,
  tone = "primary",
  className,
  children,
}: {
  to: string;
  tone?: keyof typeof tones;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={cx("inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold", tones[tone], className)}>
      {children}
    </Link>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5", className)}>{children}</section>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-600">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "red" | "amber" | "green" | "blue" | "slate" }) {
  const map = {
    red: "bg-red-50 text-red-800",
    amber: "bg-amber-50 text-amber-900",
    green: "bg-emerald-50 text-emerald-800",
    blue: "bg-brand-soft text-brand-dark",
    slate: "bg-slate-100 text-slate-700",
  };
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", map[tone])}>{children}</span>;
}

export function toneFor(value: string): "red" | "amber" | "green" | "blue" | "slate" {
  if (["DOWN", "NOT_WORKING", "HIGH", "RETIRED", "REPLACED"].includes(value)) return "red";
  if (["LIMITED", "MEDIUM", "OPEN", "IN_PROGRESS", "AWAITING_SIGNOFF", "RETIREMENT_REQUESTED", "REPLACEMENT_REQUESTED", "PENDING_RENEWAL"].includes(value)) return "amber";
  if (["IN_SERVICE", "WORKING", "CLOSED", "LOW", "AVAILABLE", "ACTIVE", "PASS"].includes(value)) return "green";
  if (["CRITICAL"].includes(value)) return "blue";
  return "slate";
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export const controlClass = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/30";

export function Banner({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "bad" | "ok" }) {
  const map = { info: "bg-brand-soft text-brand-dark", bad: "bg-red-50 text-red-800", ok: "bg-emerald-50 text-emerald-800" };
  return <div className={cx("rounded-xl px-3 py-2 text-sm", map[tone])}>{children}</div>;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return <img src="/logo.svg" alt="nsa labs" className={compact ? "h-10 w-auto bg-white" : "h-16 w-auto bg-white"} />;
}

export function Footer() {
  return (
    <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-500">
      <div>NSA Diagnostic Laboratories · 15176</div>
      <div className="mt-1">facebook.com/nsa.labs · @nsa.labs</div>
      <div className="mt-1">Built by Delta Link for NSA Labs</div>
    </footer>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">{text}</p>;
}

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="no-print inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white" onClick={() => window.print()}>
      {label}
    </button>
  );
}
