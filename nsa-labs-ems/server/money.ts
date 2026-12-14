import { cairoMidnight, cairoParts, overlapDays } from "../shared/time";
import { money } from "./db";

type DeviceRow = {
  id: string;
  status: string;
  purchasePrice: number;
  purchaseDate: Date;
  usefulLifeYears: number;
  inHouseCostPerTest: number | null;
  sendOutPrice: number | null;
  testsPerMonth: number | null;
};

type FailureRow = {
  deviceId: string;
  startTime: Date;
  confirmedWorkingAt: Date | null;
  repairCost: number;
  qcGate: string;
};

type IssueRow = { deviceId: string; totalCost: number };
type ContractRow = { id: string; value: number; status: string; deviceIds: string[] };

export function buildFinance(input: {
  now: Date;
  devices: DeviceRow[];
  failures: FailureRow[];
  issues: IssueRow[];
  contracts: ContractRow[];
}) {
  const parts = cairoParts(input.now);
  const yearStart = cairoMidnight(parts.year, 1, 1);
  const ytdDays = Math.max(1 / 24, (input.now.getTime() - yearStart.getTime()) / 86400000);
  const active = input.devices.filter((device) => !["STORED", "RETIRED", "REPLACED"].includes(device.status));
  const covered = new Set(
    input.contracts.filter((contract) => contract.status !== "EXPIRED").flatMap((contract) => contract.deviceIds),
  );

  const rows = input.devices.map((device) => {
    const elapsedYears = Math.max(0, (input.now.getTime() - device.purchaseDate.getTime()) / (365.25 * 86400000));
    const annual = device.usefulLifeYears > 0 ? device.purchasePrice / device.usefulLifeYears : 0;
    const accumulated = Math.min(device.purchasePrice, annual * elapsedYears);
    const book = Math.max(0, device.purchasePrice - accumulated);
    let downtimeDays = 0;
    let repairs = 0;
    for (const failure of input.failures) {
      if (failure.deviceId !== device.id || failure.qcGate === "PENDING") continue;
      repairs += failure.repairCost;
      const end = failure.confirmedWorkingAt ?? input.now;
      downtimeDays += overlapDays(failure.startTime, end, yearStart, input.now);
    }
    const partsCost = input.issues.filter((issue) => issue.deviceId === device.id).reduce((sum, issue) => sum + issue.totalCost, 0);
    const contractAllocation = input.contracts
      .filter((contract) => contract.status !== "EXPIRED" && contract.deviceIds.includes(device.id))
      .reduce((sum, contract) => sum + contract.value / Math.max(1, contract.deviceIds.length), 0);
    const downtimeCost = annual * (downtimeDays / 365.25);
    const uptime = Math.max(0, Math.min(100, ((ytdDays - downtimeDays) / ytdDays) * 100));
    const tests = device.testsPerMonth ?? 0;
    const loaded =
      device.inHouseCostPerTest !== null && tests > 0 ? device.inHouseCostPerTest + repairs / tests : null;
    let hint: "repair" | "replace" | "send_out" = "repair";
    if (device.purchasePrice > 0 && accumulated >= device.purchasePrice - 1) hint = "replace";
    else if (device.purchasePrice > 0 && repairs > device.purchasePrice * 0.6 && downtimeDays > 15) hint = "replace";
    else if (loaded !== null && device.sendOutPrice !== null && loaded > device.sendOutPrice) hint = "send_out";
    return {
      deviceId: device.id,
      purchasePrice: money(device.purchasePrice),
      annualDepreciation: money(annual),
      accumulatedDepreciation: money(accumulated),
      bookValue: money(book),
      partsCost: money(partsCost),
      repairCost: money(repairs),
      contractAllocation: money(contractAllocation),
      totalSpend: money(partsCost + repairs + contractAllocation),
      downtimeDays: Math.round(downtimeDays * 10) / 10,
      downtimeCost: money(downtimeCost),
      uptime: Math.round(uptime * 10) / 10,
      inHouseCostPerTest: device.inHouseCostPerTest,
      sendOutPrice: device.sendOutPrice,
      testsPerMonth: device.testsPerMonth,
      hint,
      underContract: covered.has(device.id),
    };
  });

  const activeIds = new Set(active.map((device) => device.id));
  const coveredActive = [...covered].filter((id) => activeIds.has(id)).length;
  return {
    currencyNote: "sample values (EGP)",
    year: parts.year,
    underContractPct: active.length ? (coveredActive / active.length) * 100 : 0,
    coveredDevices: coveredActive,
    activeDevices: active.length,
    bookValue: money(rows.reduce((sum, row) => sum + row.bookValue, 0)),
    downtimeCost: money(rows.reduce((sum, row) => sum + row.downtimeCost, 0)),
    rows,
  };
}
