import { Link } from "react-router-dom";
import { Badge, Card, PageHeader } from "../components/ui";
import { formatNumber, formatPct } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

type Row = {
  deviceId: string;
  purchasePrice: number;
  annualDepreciation: number;
  bookValue: number;
  partsCost: number;
  repairCost: number;
  contractAllocation: number;
  totalSpend: number;
  downtimeDays: number;
  downtimeCost: number;
  uptime: number;
  inHouseCostPerTest: number | null;
  sendOutPrice: number | null;
  hint: "repair" | "replace" | "send_out";
  underContract: boolean;
};
type Finance = {
  currencyNote: string;
  underContractPct: number;
  coveredDevices: number;
  activeDevices: number;
  bookValue: number;
  downtimeCost: number;
  rows: Row[];
  devices: { id: string; nameEn: string; nameAr: string; unitEn: string; unitAr: string; status: string }[];
};

export function FinancePage() {
  const { t, locale, label } = useSession();
  const { data, error } = useLoad<Finance>("/api/finance");
  if (!data) return <p className="text-sm">{error ? t(`common.error.${error}`) : t("common.loading")}</p>;
  return (
    <div className="nsa-compose">
      <PageHeader title={t("fin.title")} subtitle={t("fin.subtitle")} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card><div className="nsa-figure is-brand">{formatPct(data.underContractPct)}</div><div className="text-sm">{t("dash.covered")} ({data.coveredDevices}/{data.activeDevices})</div></Card>
        <Card><div className="nsa-figure is-brand">{formatNumber(data.bookValue, locale)}</div><div className="text-sm">{t("dash.book")}</div></Card>
        <Card><div className="nsa-figure is-brand">{formatNumber(data.downtimeCost, locale)}</div><div className="text-sm">{t("dash.downtimeCost")}</div></Card>
      </div>
      <p className="mb-4 text-sm text-slate-600">{t("fin.rule")}</p>
      <div className="grid gap-3 xl:grid-cols-2">
        {data.rows.map((row) => {
          const device = data.devices.find((item) => item.id === row.deviceId);
          if (!device) return null;
          return (
            <Card key={row.deviceId}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link to={`/equipment/${row.deviceId}`} className="font-bold text-brand">{row.deviceId} · {label(device)}</Link>
                <Badge tone={row.hint === "repair" ? "green" : row.hint === "replace" ? "red" : "amber"}>{t(`hint.${row.hint}`)}</Badge>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <Stat k={t("fin.book")} v={formatNumber(row.bookValue, locale)} />
                <Stat k={t("fin.annual")} v={formatNumber(row.annualDepreciation, locale)} />
                <Stat k={t("fin.parts")} v={formatNumber(row.partsCost, locale)} />
                <Stat k={t("fin.repairs")} v={formatNumber(row.repairCost, locale)} />
                <Stat k={t("fin.contract")} v={formatNumber(row.contractAllocation, locale)} />
                <Stat k={t("fin.spend")} v={formatNumber(row.totalSpend, locale)} />
                <Stat k={t("fin.downDays")} v={String(row.downtimeDays)} />
                <Stat k={t("fin.downCost")} v={formatNumber(row.downtimeCost, locale)} />
                <Stat k={t("fin.uptime")} v={formatPct(row.uptime)} />
                <Stat k={t("eq.inhouse")} v={formatNumber(row.inHouseCostPerTest, locale)} />
                <Stat k={t("eq.sendout")} v={formatNumber(row.sendOutPrice, locale)} />
                <Stat k={t("con.title")} v={row.underContract ? t("common.yes") : t("common.no")} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return <div><div className="text-xs text-slate-500">{k}</div><div className="font-semibold">{v}</div></div>;
}
