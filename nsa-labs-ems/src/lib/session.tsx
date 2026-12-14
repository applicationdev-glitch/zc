import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import { translate, type Locale } from "./messages";

export type Person = {
  id: string;
  nameEn: string;
  nameAr: string;
  role: string;
  unitId: string | null;
  unitEn: string;
  unitAr: string;
  email: string;
  phone: string;
};

export type Settings = {
  failureFormula: "downtime_days" | "down_count";
  qcMode: "approves" | "review_only";
  partsEnabled: boolean;
  reminderDays: number;
};

export type Me = { person: Person; permissions: string[]; settings: Settings };

type SessionValue = {
  ready: boolean;
  me: Me | null;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  refresh: () => Promise<void>;
  can: (permission: string) => boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
  label: (row?: { nameEn?: string | null; nameAr?: string | null; titleEn?: string | null; titleAr?: string | null } | null) => string;
};

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => (window.localStorage.getItem("nsa-locale") === "ar" ? "ar" : "en"));
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    window.localStorage.setItem("nsa-locale", locale);
  }, [locale]);

  const refresh = useCallback(async () => {
    try {
      setMe(await api.get<Me>("/api/me"));
    } catch {
      setMe(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<SessionValue>(
    () => ({
      ready,
      me,
      locale,
      setLocale,
      refresh,
      can: (permission) => me?.permissions.includes(permission) ?? false,
      t: (key, vars) => translate(locale, key, vars),
      label: (row) => {
        if (!row) return "";
        if (locale === "ar") return row.nameAr || row.titleAr || row.nameEn || row.titleEn || "";
        return row.nameEn || row.titleEn || row.nameAr || row.titleAr || "";
      },
    }),
    [ready, me, locale, refresh],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("session");
  return value;
}
